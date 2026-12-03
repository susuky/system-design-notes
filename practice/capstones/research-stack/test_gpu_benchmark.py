"""Regression tests for real strided inputs, honest stage labels and trace output."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import torch
import gpu_benchmark as benchmark


class BenchmarkTests(unittest.TestCase):
    def test_scaled_inputs_keep_the_stride_used_by_the_kernel(self):
        for columns in (1, 31, 129, 1003):
            for scale in (0.0, 1.0, 100.0):
                x = benchmark.make_input(17, columns, "cpu", "strided", scale)
                self.assertEqual(tuple(x.stride()), (columns * 2, 2))
                self.assertFalse(x.is_contiguous())
                self.assertEqual(tuple(x.shape), (17, columns))

    def test_strided_oracle_rejects_a_kernel_that_assumes_contiguous_rows(self):
        def wrong_layout(x):
            wrong = torch.as_strided(x, x.shape, (x.shape[1], 1))
            return wrong.softmax(dim=-1)
        checks = benchmark.correctness_checks(wrong_layout, "cpu")
        self.assertEqual(len(checks), 12)
        self.assertTrue(any(not item["passed"] for item in checks))
        self.assertTrue(all(item["input_stride"][-1] == 2 for item in checks))

    def test_eager_matches_native_on_uniform_extreme_and_awkward_inputs(self):
        checks = benchmark.correctness_checks(benchmark.eager, "cpu")
        self.assertEqual(len(checks), 12)
        self.assertTrue(all(item["passed"] for item in checks), checks)

    def test_failed_correctness_never_runs_a_performance_comparison(self):
        with patch.object(benchmark, "eager", lambda x: torch.zeros_like(x)):
            with patch.object(benchmark, "measure", side_effect=AssertionError("invalid benchmark")):
                result = benchmark.run("eager", "cpu")
        self.assertFalse(result["passed"])
        self.assertEqual(result["metrics"]["cases"], [])

    def test_large_benchmark_shape_is_checked_before_any_timing(self):
        def misses_large_rows(x):
            return x.softmax(dim=-1) if x.shape[0] == 17 else torch.zeros_like(x)
        with patch.object(benchmark, "eager", misses_large_rows):
            with patch.object(benchmark, "measure", side_effect=AssertionError("invalid benchmark")):
                result = benchmark.run("eager", "cpu", shapes=((33, 31),))
        self.assertFalse(result["passed"])
        self.assertTrue(all(item["passed"] for item in result["checks"][:12]))
        self.assertEqual(result["checks"][-1]["name"], "benchmark 33x31")
        self.assertFalse(result["checks"][-1]["passed"])
        self.assertEqual(result["metrics"]["cases"], [])

    def test_cli_exports_real_cpu_trace_and_supplemental_report(self):
        with tempfile.TemporaryDirectory() as directory:
            report, trace = Path(directory) / "result.json", Path(directory) / "trace.json"
            completed = subprocess.run([
                sys.executable, str(Path(__file__).with_name("gpu_benchmark.py")),
                "--module", "eager", "--device", "cpu", "--shapes", "3x5", "17x31",
                "--layout", "strided", "--min-run-time", "0.03",
                "--report", str(report), "--trace", str(trace),
            ], capture_output=True, text=True, timeout=180)
            self.assertEqual(completed.returncode, 0, completed.stderr)
            result = json.loads(report.read_text(encoding="utf-8"))
            self.assertTrue(result["passed"])
            self.assertEqual(result["stage"], "profiling")
            self.assertEqual(result["implementation"], "reference")
            self.assertEqual(result["metrics"]["device_type"], "cpu")
            self.assertEqual(result["profile"]["activities"], ["CPU"])
            self.assertEqual(result["profile"]["cuda_kernel_events"], 0)
            self.assertGreater(result["profile"]["captured_categories"]["cpu_op"], 0)
            self.assertEqual(len(result["metrics"]["cases"]), 2)
            self.assertEqual(len(result["checks"]), 14)
            for case in result["metrics"]["cases"]:
                self.assertEqual(case["input_stride"][-1], 2)
                self.assertNotIn("cuda_events", case)
                for name in ("candidate", "native"):
                    self.assertGreater(case[name]["median_ms"], 0)
                    self.assertGreater(case[name]["measurements"], 0)
                    self.assertGreater(case[name]["calls_per_measurement"], 0)
                    if case[name]["measurements"] < 4:
                        self.assertIsNone(case[name]["iqr_ms"])
                    else:
                        self.assertGreaterEqual(case[name]["iqr_ms"], 0)
            events = json.loads(trace.read_text(encoding="utf-8"))["traceEvents"]
            names = [event.get("name") for event in events if event.get("ph") == "X"]
            for shape in ("3x5", "17x31"):
                self.assertEqual(names.count("candidate/" + shape + "/strided"), 3)
                self.assertEqual(names.count("native/" + shape + "/strided"), 3)
            self.assertIn("aten::exp", names)
            self.assertTrue(trace.with_suffix(".txt").read_text(encoding="utf-8").strip())

    @unittest.skipUnless(torch.cuda.is_available(), "CUDA device required")
    def test_cuda_reference_report_stays_reference_and_emits_a_trace(self):
        with tempfile.TemporaryDirectory() as directory:
            trace = Path(directory) / "cuda.json"
            result = benchmark.run("kernel_cuda", "cuda", shapes=((17, 31), (17, 129)),
                                   layout="strided", min_run_time=0.03, trace=str(trace))
            self.assertTrue(result["passed"], result["checks"])
            self.assertEqual(result["stage"], "kernel")
            self.assertEqual(result["implementation"], "reference")
            self.assertEqual(result["metrics"]["device_type"], "cuda")
            self.assertGreater(result["metrics"]["custom_ms"], 0)
            self.assertTrue(trace.exists())
            self.assertIn("CUDA", result["profile"]["requested_activities"])
            events = json.loads(trace.read_text(encoding="utf-8"))["traceEvents"]
            observed_kernels = sum(event.get("cat") == "kernel" for event in events)
            self.assertEqual(result["profile"]["cuda_kernel_events"], observed_kernels)
            observed_gpu = any(event.get("cat") in ("kernel", "gpu_memcpy", "gpu_memset")
                               for event in events)
            self.assertEqual("CUDA" in result["profile"]["activities"], observed_gpu)
            for case in result["metrics"]["cases"]:
                for name in ("candidate", "native"):
                    self.assertGreater(case["cuda_events"][name]["median_ms"], 0)
                    self.assertEqual(case["cuda_events"][name]["measurements"], 20)


if __name__ == "__main__":
    torch.set_num_threads(1)
    unittest.main(verbosity=2)
