"""Compare softmax implementations and export a labelled CPU/CUDA trace.

Timing runs use torch.utils.benchmark (warmup, repeats and accelerator sync).
Profiling is a separate pass so trace collection does not enter the latency result.
"""
import argparse
from collections import Counter
from contextlib import nullcontext
from datetime import datetime, timezone
import importlib
import json
from pathlib import Path
import platform
import statistics

import torch
from torch.profiler import ProfilerActivity, profile, record_function
from torch.utils.benchmark import Timer


MODULES = ("kernel_starter", "kernel_reference", "kernel_learner",
           "kernel_cuda", "kernel_cuda_learner", "eager")
DEFAULT_SHAPES = ((17, 31), (17, 1003), (2048, 1003))


def eager(x):
    numerator = (x - x.max(dim=-1, keepdim=True).values).exp()
    return numerator / numerator.sum(dim=-1, keepdim=True)


def make_input(rows, columns, device, layout="contiguous", scale=1.0):
    # Scale the backing allocation before slicing: multiplying a view afterwards
    # would allocate a new contiguous tensor and silently stop testing its stride.
    width = columns * 2 if layout == "strided" else columns
    backing = torch.randn(rows, width, device=device).mul_(scale)
    return backing[:, ::2] if layout == "strided" else backing


def correctness_checks(operation, device):
    checks = []
    for columns in (1, 31, 129, 1003):
        for scale in (0.0, 1.0, 100.0):
            x = make_input(17, columns, device, "strided", scale)
            checks.append(compare_output(
                operation, x, "strided row %s, scale %s" % (columns, scale)))
    return checks


def compare_output(operation, x, name):
    actual, expected = operation(x), x.softmax(dim=-1)
    same_shape = actual.shape == expected.shape
    passed = same_shape and torch.allclose(actual, expected, atol=3e-6, rtol=2e-5)
    error = (actual - expected).abs().max().item() if same_shape else None
    return {
        "name": name, "passed": bool(passed),
        "detail": "maximum error %s; input stride %s" % (error, tuple(x.stride())),
        "input_shape": list(x.shape), "input_stride": list(x.stride()),
    }


def measure(operation, x, min_run_time=0.2, num_threads=1):
    measurement = Timer(
        stmt="operation(x)", globals={"operation": operation, "x": x},
        num_threads=num_threads,
    ).blocked_autorange(min_run_time=min_run_time)
    samples = len(measurement.raw_times)
    return {
        "median_ms": measurement.median * 1000,
        "iqr_ms": measurement.iqr * 1000 if samples >= 4 else None,
        "measurements": samples,
        "calls_per_measurement": measurement.number_per_run,
    }


def measure_cuda_events(operation, x, repeats=20):
    # This is a stream interval, including any gaps between submitted operations.
    # The timeline is what distinguishes GPU work from host launch delays.
    for _ in range(5):
        operation(x)
    torch.cuda.synchronize()
    start, end = (torch.cuda.Event(enable_timing=True) for _ in range(2))
    samples = []
    for _ in range(repeats):
        start.record()
        operation(x)
        end.record()
        end.synchronize()
        samples.append(start.elapsed_time(end))
    quartiles = statistics.quantiles(samples, n=4, method="inclusive")
    return {
        "median_ms": statistics.median(samples),
        "iqr_ms": quartiles[2] - quartiles[0],
        "measurements": repeats,
    }


def export_profile(operation, inputs, destination):
    destination = Path(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    cuda = inputs[0].is_cuda
    activities = [ProfilerActivity.CPU]
    if cuda:
        activities.append(ProfilerActivity.CUDA)
    # Complete warmup before recording; includes JIT compilation for custom kernels.
    for x in inputs:
        for _ in range(5):
            operation(x)
            x.softmax(dim=-1)
    if cuda:
        torch.cuda.synchronize()
    with profile(activities=activities, record_shapes=True, profile_memory=True) as prof:
        for x in inputs:
            shape = "%sx%s" % tuple(x.shape)
            layout = "contiguous" if x.is_contiguous() else "strided"
            for _ in range(3):
                with record_function("candidate/" + shape + "/" + layout):
                    operation(x)
                if cuda:
                    torch.cuda.synchronize()
                with record_function("native/" + shape + "/" + layout):
                    x.softmax(dim=-1)
                if cuda:
                    torch.cuda.synchronize()
    prof.export_chrome_trace(str(destination))
    table = destination.with_suffix(".txt")
    table.write_text(prof.key_averages(group_by_input_shape=True).table(
        sort_by="self_cpu_time_total", row_limit=30), encoding="utf-8")
    events = json.loads(destination.read_text(encoding="utf-8"))["traceEvents"]
    categories = Counter(event["cat"] for event in events if event.get("cat"))
    kernel_events = categories.get("kernel", 0)
    gpu_events = sum(categories.get(category, 0) for category in
                     ("kernel", "gpu_memcpy", "gpu_memset"))
    return {
        "trace": str(destination), "operator_table": str(table),
        "requested_activities": ["CPU", "CUDA"] if cuda else ["CPU"],
        "activities": ["CPU", "CUDA"] if gpu_events else ["CPU"],
        "captured_categories": dict(sorted(categories.items())),
        "cuda_kernel_events": kernel_events,
        "repeats_per_implementation": 3,
        "timing_source": "separate profiler pass",
    }


def run(module, device="cuda", shapes=DEFAULT_SHAPES, layout="contiguous",
        min_run_time=0.2, num_threads=1, trace=None, seed=17):
    if device == "cuda" and not torch.cuda.is_available():
        raise ValueError("CUDA is unavailable. Use --device cpu --module eager for the CPU exercise.")
    if device == "cpu" and module != "eager":
        raise ValueError("CUDA and Triton kernels require --device cuda; CPU practice uses --module eager.")
    torch.manual_seed(seed)
    operation = eager if module == "eager" else importlib.import_module(module).softmax
    checks = correctness_checks(operation, device)
    result = {
        "format": "course-capstone-result", "version": 1,
        "project": "research-stack", "course": "sd",
        "stage": "kernel" if device == "cuda" else "profiling",
        "implementation": ("learner" if module in ("kernel_learner", "kernel_cuda_learner")
                           else "starter" if module == "kernel_starter" else "reference"),
        "seed": seed, "generatedAt": datetime.now(timezone.utc).isoformat(),
        "checks": checks, "passed": all(check["passed"] for check in checks),
        "metrics": {
            "backend": module, "device_type": device,
            "device": torch.cuda.get_device_name() if device == "cuda" else platform.processor() or "CPU",
            "torch_version": torch.__version__, "dtype": "float32",
            "timing": "synchronized wall clock; profiler disabled",
            "threads": num_threads, "cases": [],
        },
    }
    if not result["passed"]:
        return result
    inputs = [make_input(rows, columns, device, layout) for rows, columns in shapes]
    # Validate the exact input shapes about to be timed, including large row counts.
    checks.extend(compare_output(operation, x, "benchmark %sx%s" % tuple(x.shape))
                  for x in inputs)
    result["passed"] = all(check["passed"] for check in checks)
    if not result["passed"]:
        return result
    for x in inputs:
        label = "%sx%s/%s" % (*x.shape, layout)
        measurements = {}
        for name, function in (("candidate", operation),
                               ("native", lambda value: value.softmax(dim=-1))):
            marker = (torch.cuda.nvtx.range(name + "/" + label)
                      if x.is_cuda else nullcontext())
            with marker:
                measurements[name] = measure(function, x, min_run_time, num_threads)
        candidate, native = measurements["candidate"], measurements["native"]
        case = {
            "input_shape": list(x.shape), "input_stride": list(x.stride()),
            "layout": layout, "candidate": candidate, "native": native,
            "speedup": native["median_ms"] / candidate["median_ms"],
        }
        if x.is_cuda:
            case["cuda_events"] = {
                "timing": "CUDA stream interval; includes inter-launch gaps",
                "candidate": measure_cuda_events(operation, x),
                "native": measure_cuda_events(lambda value: value.softmax(dim=-1), x),
            }
        result["metrics"]["cases"].append(case)
    # Keep the original summary fields for existing readers; defaults end at 2048x1003.
    last = result["metrics"]["cases"][-1]
    result["metrics"].update({
        "input_shape": last["input_shape"], "custom_ms": last["candidate"]["median_ms"],
        "native_ms": last["native"]["median_ms"], "speedup": last["speedup"],
    })
    if trace:
        original_threads = torch.get_num_threads()
        try:
            torch.set_num_threads(num_threads)
            result["profile"] = export_profile(operation, inputs, trace)
        finally:
            torch.set_num_threads(original_threads)
    return result


def shape_argument(value):
    try:
        rows, columns = map(int, value.lower().split("x"))
        if rows < 1 or columns < 1:
            raise ValueError
        return rows, columns
    except ValueError:
        raise argparse.ArgumentTypeError("Use a positive shape such as 17x31 or 2048x1003.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--module", default="kernel_starter", choices=MODULES)
    parser.add_argument("--device", default="cuda", choices=("cpu", "cuda"))
    parser.add_argument("--shapes", nargs="+", type=shape_argument, default=DEFAULT_SHAPES)
    parser.add_argument("--layout", default="contiguous", choices=("contiguous", "strided"))
    parser.add_argument("--min-run-time", type=float, default=0.2)
    parser.add_argument("--threads", type=int, default=1)
    parser.add_argument("--seed", type=int, default=17)
    parser.add_argument("--trace", help="Export Chrome trace JSON and a neighbouring operator table.")
    parser.add_argument("--report", default="runs/kernel.json")
    args = parser.parse_args()
    if args.min_run_time <= 0 or args.threads < 1:
        parser.error("--min-run-time and --threads must be positive.")
    try:
        result = run(args.module, args.device, args.shapes, args.layout,
                     args.min_run_time, args.threads, args.trace, args.seed)
    except ValueError as error:
        parser.error(str(error))
    Path(args.report).parent.mkdir(parents=True, exist_ok=True)
    Path(args.report).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0 if result["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
