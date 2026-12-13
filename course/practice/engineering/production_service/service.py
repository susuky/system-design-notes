"""A local HTTP service with deliberate failure injection and inspectable telemetry."""
import argparse
from collections import Counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import threading
import time
from urllib.parse import urlsplit
import uuid


class ServiceState:
    def __init__(self, trace_file, latency_target_ms=100):
        self.lock = threading.Lock()
        self.trace_file = trace_file
        self.latency_target_ms = latency_target_ms
        self.delay_ms, self.fail_every, self.sequence = 10, 0, 0
        self.requests = Counter()
        self.good = self.total = 0
        self.duration_sum = 0.0
        self.buckets = {0.025: 0, 0.05: 0, 0.1: 0, 0.25: 0, 1.0: 0}
        self.inflight = 0

    def begin(self):
        with self.lock:
            self.sequence += 1
            self.inflight += 1
            return self.sequence, self.delay_ms, self.fail_every

    def finish(self, status, duration, trace):
        with self.lock:
            self.inflight -= 1
            self.requests[status] += 1
            self.total += 1
            self.good += status < 500 and duration * 1000 <= self.latency_target_ms
            self.duration_sum += duration
            for boundary in self.buckets:
                self.buckets[boundary] += duration <= boundary
            with open(self.trace_file, "a", encoding="utf-8") as stream:
                stream.write(json.dumps(trace) + "\n")

    def metrics(self):
        with self.lock:
            rows = ["# TYPE learning_requests_total counter"]
            rows.extend('learning_requests_total{route="/quote",status="%d"} %d' % item
                        for item in sorted(self.requests.items()))
            rows.extend(["# TYPE learning_request_duration_seconds histogram"])
            for boundary, count in self.buckets.items():
                rows.append('learning_request_duration_seconds_bucket{le="%s"} %d' % (boundary, count))
            rows.extend(['learning_request_duration_seconds_bucket{le="+Inf"} %d' % self.total,
                         "learning_request_duration_seconds_sum %.6f" % self.duration_sum,
                         "learning_request_duration_seconds_count %d" % self.total,
                         "learning_slo_good_total %d" % self.good,
                         "learning_slo_total %d" % self.total,
                         "learning_inflight %d" % self.inflight])
            return "\n".join(rows) + "\n"


def trace_context(header):
    match = re.fullmatch(r"00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})", header or "")
    if match and int(match.group(1), 16) and int(match.group(2), 16):
        return match.group(1), match.group(2)
    return uuid.uuid4().hex, None


def make_server(host, port, state):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def respond(self, status, body, content_type="application/json", trace_id=None):
            data = body.encode("utf-8") if isinstance(body, str) else json.dumps(body).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            if trace_id:
                self.send_header("X-Trace-Id", trace_id)
            self.end_headers()
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def do_GET(self):
            route = urlsplit(self.path).path
            if route == "/healthz":
                self.respond(200, {"status": "ready"})
                return
            if route == "/metrics":
                self.respond(200, state.metrics(), "text/plain; version=0.0.4")
                return
            if route != "/quote":
                self.respond(404, {"error": "route not found"})
                return
            started_ns, started = time.time_ns(), time.perf_counter()
            trace_id, parent_id = trace_context(self.headers.get("traceparent"))
            server_span, database_span = uuid.uuid4().hex[:16], uuid.uuid4().hex[:16]
            sequence, delay, fail_every = state.begin()
            dependency_start = time.time_ns()
            time.sleep(delay / 1000)
            dependency_end = time.time_ns()
            status = 503 if fail_every and sequence % fail_every == 0 else 200
            finished_ns = time.time_ns()
            trace = {"trace_id": trace_id, "service": "learning-checkout", "status": status,
                     "request_number": sequence, "spans": [
                         {"name": "GET /quote", "span_id": server_span, "parent_id": parent_id,
                          "start_ns": started_ns, "end_ns": finished_ns, "kind": "SERVER"},
                         {"name": "price.lookup", "span_id": database_span, "parent_id": server_span,
                          "start_ns": dependency_start, "end_ns": dependency_end, "kind": "INTERNAL"}]}
            state.finish(status, time.perf_counter() - started, trace)
            self.respond(status, {"price": 120, "currency": "TWD"} if status == 200 else
                         {"error": "pricing dependency failed"}, trace_id=trace_id)

        def do_POST(self):
            if self.path != "/fault":
                self.respond(404, {})
                return
            try:
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
                delay = int(body.get("delay_ms", 10))
                fail = int(body.get("fail_every", 0))
                if not 0 <= delay <= 5000 or not 0 <= fail <= 10000:
                    raise ValueError("delay_ms: 0..5000; fail_every: 0..10000")
                with state.lock:
                    state.delay_ms, state.fail_every = delay, fail
                self.respond(200, {"delay_ms": delay, "fail_every": fail})
            except (ValueError, TypeError):
                self.respond(400, {"error": "delay_ms: 0..5000; fail_every: 0..10000"})

    return ThreadingHTTPServer((host, port), Handler)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8090)
    parser.add_argument("--traces", default="traces.jsonl")
    parser.add_argument("--latency-target-ms", type=float, default=100)
    args = parser.parse_args()
    server = make_server(args.host, args.port, ServiceState(args.traces, args.latency_target_ms))
    print("Listening on http://%s:%d" % server.server_address, flush=True)
    try:
        server.serve_forever(poll_interval=0.1)
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
