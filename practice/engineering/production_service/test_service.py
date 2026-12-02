from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from drill import drill, post
from export_traces import export, otlp
from load import percentile, run, summarize
from service import ServiceState, make_server, trace_context


class Calculations(unittest.TestCase):
    def test_request_budget_and_percentile(self):
        samples = [{"status": 200, "elapsed_ms": 10}] * 98 + [{"status": 503, "elapsed_ms": 3}] * 2
        result = summarize(samples)
        self.assertEqual(result["good"], 98)
        self.assertEqual(result["remaining_budget_requests"], -1)
        self.assertEqual(result["burn_rate"], 2)
        self.assertEqual(percentile([1, 2, 100], .99), 100)
        self.assertIsNone(summarize([])["sli"])

    def test_timeouts_and_slow_success_are_bad_events(self):
        result = summarize([{"status": 0, "elapsed_ms": 200}, {"status": 200, "elapsed_ms": 150},
                            {"status": 200, "elapsed_ms": 9}])
        self.assertEqual(result["bad"], 2)
        self.assertEqual(result["timeouts"], 1)

    def test_trace_context_preserves_valid_parent(self):
        self.assertEqual(trace_context("00-" + "a" * 32 + "-" + "b" * 16 + "-01"), ("a" * 32, "b" * 16))
        self.assertIsNone(trace_context("00-" + "0" * 32 + "-" + "b" * 16 + "-01")[1])
        self.assertIsNone(trace_context("malformed")[1])


class RealHttp(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name) / "trace.jsonl"
        self.state = ServiceState(str(self.path))
        self.server = make_server("127.0.0.1", 0, self.state)
        self.worker = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.worker.start()
        self.base = "http://127.0.0.1:%d" % self.server.server_port

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.worker.join()
        self.temp.cleanup()

    def test_dependency_fault_recovery_and_metrics(self):
        post(self.base + "/fault", {"delay_ms": 1, "fail_every": 2})
        result = run(self.base, count=10, rps=50, workers=4)
        self.assertEqual(sum(s["status"] == 503 for s in result["samples"]), 5)
        with urlopen(self.base + "/metrics") as response:
            metrics = response.read().decode()
        self.assertIn("learning_slo_total 10", metrics)
        self.assertIn('status="503"} 5', metrics)
        post(self.base + "/fault", {"delay_ms": 1, "fail_every": 0})
        recovered = run(self.base, count=4, rps=30, workers=4)
        self.assertTrue(all(s["status"] == 200 for s in recovered["samples"]))
        records = [json.loads(line) for line in self.path.read_text().splitlines()]
        self.assertEqual(len(records), 14)
        self.assertTrue({s["trace_id"] for s in result["samples"]}.issubset({r["trace_id"] for r in records}))
        self.assertEqual(records[0]["spans"][1]["parent_id"], records[0]["spans"][0]["span_id"])

    def test_invalid_fault_does_not_change_configuration(self):
        with self.assertRaises(HTTPError) as caught:
            post(self.base + "/fault", {"delay_ms": -4})
        self.assertEqual(caught.exception.code, 400)
        self.assertEqual(self.state.delay_ms, 10)

    def test_otlp_export_reaches_http_receiver_with_correlated_spans(self):
        run(self.base, count=2, rps=30)
        received = []
        class Receiver(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass
            def do_POST(self):
                received.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b"{}")
        receiver = ThreadingHTTPServer(("127.0.0.1", 0), Receiver)
        thread = threading.Thread(target=receiver.serve_forever, daemon=True)
        thread.start()
        try:
            result = export(self.path, "http://127.0.0.1:%d/v1/traces" % receiver.server_port)
            self.assertEqual(result["spans"], 4)
            spans = received[0]["resourceSpans"][0]["scopeSpans"][0]["spans"]
            self.assertEqual(spans[1]["parentSpanId"], spans[0]["spanId"])
            self.assertEqual(spans[1]["traceId"], spans[0]["traceId"])
            self.assertLessEqual(int(spans[1]["endTimeUnixNano"]), int(spans[0]["endTimeUnixNano"]))
        finally:
            receiver.shutdown()
            receiver.server_close()
            thread.join()


class ProcessDrill(unittest.TestCase):
    def test_real_service_process_faults_and_recovers(self):
        with tempfile.TemporaryDirectory() as directory:
            results = drill(directory)
            errors = json.loads((Path(directory) / "dependency_errors.json").read_text())
            self.assertEqual(sum(s["status"] == 503 for s in errors["samples"]), 6)
            self.assertEqual(results["slow_dependency"]["bad"], 30)
            # Performance depends on host load; verify recovery's HTTP outcomes.
            recovered = json.loads((Path(directory) / "recovered.json").read_text())
            self.assertTrue(all(s["status"] == 200 for s in recovered["samples"]))
            self.assertTrue((Path(directory) / "metrics.txt").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
