"""Export saved spans to an OTLP/HTTP JSON receiver; no package installation."""
import argparse
import json
from urllib.request import Request, urlopen


def otlp(records):
    spans = []
    for record in records:
        for span in record["spans"]:
            converted = {"traceId": record["trace_id"], "spanId": span["span_id"],
                         "name": span["name"], "kind": 2 if span["kind"] == "SERVER" else 1,
                         "startTimeUnixNano": str(span["start_ns"]), "endTimeUnixNano": str(span["end_ns"]),
                         "status": {"code": 2 if record["status"] >= 500 else 0},
                         "attributes": [{"key": "http.response.status_code",
                                         "value": {"intValue": str(record["status"])}}]}
            if span["parent_id"]:
                converted["parentSpanId"] = span["parent_id"]
            spans.append(converted)
    return {"resourceSpans": [{"resource": {"attributes": [{"key": "service.name",
                     "value": {"stringValue": "learning-checkout"}}]},
                     "scopeSpans": [{"scope": {"name": "engineering-lab"}, "spans": spans}]}]}


def export(path, endpoint):
    with open(path, encoding="utf-8") as stream:
        records = [json.loads(line) for line in stream if line.strip()]
    req = Request(endpoint, json.dumps(otlp(records)).encode("utf-8"), {"Content-Type": "application/json"})
    with urlopen(req, timeout=10) as response:
        response.read()
        return {"http_status": response.status, "requests": len(records), "spans": len(records) * 2}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", default="traces.jsonl")
    parser.add_argument("--endpoint", default="http://127.0.0.1:4318/v1/traces")
    args = parser.parse_args()
    print(json.dumps(export(args.file, args.endpoint)))
