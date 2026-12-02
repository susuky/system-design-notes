"""Scheduled arrival load with client-observed SLI, including queue time/timeouts."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import math
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import uuid


def percentile(values, fraction):
    ordered = sorted(values)
    return ordered[max(0, math.ceil(len(ordered) * fraction) - 1)] if ordered else 0


def summarize(samples, target=0.99, latency_ms=100):
    total = len(samples)
    good = sum(s["status"] == 200 and s["elapsed_ms"] <= latency_ms for s in samples)
    bad = total - good
    allowance = total * (1 - target)
    return {"requests": total, "good": good, "bad": bad,
            "sli": good / total if total else None,
            "budget_requests": round(allowance, 6), "remaining_budget_requests": round(allowance - bad, 6),
            "burn_rate": round(bad / allowance, 3) if allowance else None,
            "p50_ms": round(percentile([s["elapsed_ms"] for s in samples], 0.5), 2),
            "p99_ms": round(percentile([s["elapsed_ms"] for s in samples], 0.99), 2),
            "timeouts": sum(s["status"] == 0 for s in samples)}


def run(base_url, count=100, rps=20, workers=8, timeout=1, target=0.99, latency_ms=100):
    start = time.perf_counter()

    def send(index, scheduled):
        trace_id = uuid.uuid4().hex
        parent_id = uuid.uuid4().hex[:16]
        req = Request(base_url + "/quote", headers={"traceparent": "00-%s-%s-01" % (trace_id, parent_id)})
        try:
            with urlopen(req, timeout=timeout) as response:
                response.read()
                status = response.status
        except HTTPError as error:
            error.read()
            status = error.code
        except (URLError, TimeoutError, OSError):
            status = 0
        return {"index": index, "status": status, "trace_id": trace_id,
                "elapsed_ms": (time.perf_counter() - scheduled) * 1000}

    futures = []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for index in range(count):
            scheduled = start + index / rps
            wait = scheduled - time.perf_counter()
            if wait > 0:
                time.sleep(wait)
            futures.append(pool.submit(send, index, scheduled))
        samples = [future.result() for future in futures]
    result = summarize(samples, target, latency_ms)
    result.update({"offered_rps": rps, "elapsed_seconds": round(time.perf_counter() - start, 3),
                   "samples": samples})
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8090")
    parser.add_argument("--count", type=int, default=100)
    parser.add_argument("--rps", type=float, default=20)
    parser.add_argument("--workers", type=int, default=8)
    parser.add_argument("--timeout", type=float, default=1)
    parser.add_argument("--target", type=float, default=0.99)
    parser.add_argument("--latency-ms", type=float, default=100)
    parser.add_argument("--output", default="load-result.json")
    args = parser.parse_args()
    if args.count < 1 or args.rps <= 0 or args.workers < 1 or not 0 < args.target < 1:
        parser.error("count/workers/rps must be positive; target must be between 0 and 1")
    result = run(args.url, args.count, args.rps, args.workers, args.timeout, args.target, args.latency_ms)
    with open(args.output, "w", encoding="utf-8") as stream:
        json.dump(result, stream, indent=2)
    print(json.dumps({k: v for k, v in result.items() if k != "samples"}, indent=2))
