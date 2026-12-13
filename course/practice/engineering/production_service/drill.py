"""Start a real service process; load, inject failures, recover, save evidence."""
import argparse
import json
from pathlib import Path
import socket
import subprocess
import sys
import time
from urllib.request import Request, urlopen
from load import run


def post(url, body):
    req = Request(url, json.dumps(body).encode("utf-8"), {"Content-Type": "application/json"})
    with urlopen(req, timeout=2) as response:
        return json.loads(response.read().decode("utf-8"))


def drill(directory):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
    sock.close()
    base = "http://127.0.0.1:%d" % port
    trace_path = directory / "traces.jsonl"
    trace_path.write_text("", encoding="utf-8")
    with (directory / "service.log").open("w", encoding="utf-8") as stream:
        process = subprocess.Popen([sys.executable, "-u", str(Path(__file__).with_name("service.py")),
                                    "--port", str(port), "--traces", str(trace_path)], stdout=stream, stderr=stream)
        try:
            for _ in range(80):
                try:
                    with urlopen(base + "/healthz", timeout=0.2) as response:
                        response.read()
                    break
                except OSError:
                    if process.poll() is not None:
                        raise RuntimeError("service exited; see service.log")
                    time.sleep(0.05)
            else:
                raise RuntimeError("service startup timed out")
            results = {}
            for name, fault in [("baseline", {"delay_ms": 10, "fail_every": 0}),
                                ("dependency_errors", {"delay_ms": 10, "fail_every": 5}),
                                ("slow_dependency", {"delay_ms": 180, "fail_every": 0}),
                                ("recovered", {"delay_ms": 10, "fail_every": 0})]:
                post(base + "/fault", fault)
                result = run(base, count=30, rps=20, workers=8)
                results[name] = {k: v for k, v in result.items() if k != "samples"}
                (directory / (name + ".json")).write_text(json.dumps(result, indent=2), encoding="utf-8")
                print(name, json.dumps(results[name]), flush=True)
            with urlopen(base + "/metrics") as response:
                (directory / "metrics.txt").write_bytes(response.read())
            (directory / "summary.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
            return results
        finally:
            process.terminate()
            process.wait(timeout=5)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="drill-output")
    args = parser.parse_args()
    drill(args.output)
