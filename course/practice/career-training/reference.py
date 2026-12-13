"""Worked implementation of the documented Release Ledger contract."""
import math
import sqlite3
from decimal import Decimal, InvalidOperation


def normalize_event(event):
    if not isinstance(event, dict):
        raise ValueError("event must be a mapping")
    schema = event.get("schema", 1)
    if type(schema) is not int or schema not in (1, 2):
        raise ValueError("unsupported schema")
    strings = {}
    for key in ("event_id", "tenant", "release"):
        value = event.get(key)
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"{key} must be nonempty")
        strings[key] = value
    if type(event.get("cost_micros")) is not int or event["cost_micros"] < 0:
        raise ValueError("cost_micros must be a nonnegative integer")
    if type(event.get("success")) is not bool:
        raise ValueError("success must be a boolean")
    value = event.get("latency_ms" if schema == 1 else "duration_us")
    if type(value) not in (int, float):
        raise ValueError("latency must be numeric")
    try:
        micros = Decimal(str(value)) * (1000 if schema == 1 else 1)
        if not micros.is_finite() or micros < 0 or micros != micros.to_integral_value():
            raise ValueError("latency must resolve to nonnegative integer microseconds")
        if micros > 9223372036854775807:
            raise ValueError("latency exceeds the storage range")
    except InvalidOperation as exc:
        raise ValueError("invalid latency") from exc
    if event["cost_micros"] > 9223372036854775807:
        raise ValueError("cost exceeds the storage range")
    return strings | {"latency_us": int(micros), "cost_micros": event["cost_micros"],
                      "success": event["success"]}


class ReleaseLedger:
    def __init__(self, path):
        self.db = sqlite3.connect(str(path))
        self.db.row_factory = sqlite3.Row
        self.db.execute("""CREATE TABLE IF NOT EXISTS events (
            event_id TEXT PRIMARY KEY, tenant TEXT NOT NULL, release TEXT NOT NULL,
            latency_us INTEGER NOT NULL, cost_micros INTEGER NOT NULL,
            success INTEGER NOT NULL)""")
        self.db.commit()

    def close(self):
        self.db.close()

    def _append(self, event):
        canonical = normalize_event(event)
        old = self.db.execute("SELECT * FROM events WHERE event_id=?",
                              (canonical["event_id"],)).fetchone()
        if old is not None:
            if dict(old) != canonical:
                raise ValueError("event_id conflicts with an existing event")
            return False
        self.db.execute("INSERT INTO events VALUES (:event_id,:tenant,:release,"
                        ":latency_us,:cost_micros,:success)", canonical)
        return True

    def append(self, event):
        with self.db:
            return self._append(event)

    def append_batch(self, events):
        with self.db:
            return sum(self._append(event) for event in events)

    def events(self):
        return [dict(row) | {"success": bool(row["success"])}
                for row in self.db.execute("SELECT * FROM events ORDER BY event_id")]

    def summarize(self, release):
        groups = {}
        for row in self.events():
            if row["release"] == release:
                groups.setdefault(row["tenant"], []).append(row)
        result = {}
        for tenant, rows in sorted(groups.items()):
            n = len(rows)
            successes = sum(row["success"] for row in rows)
            cost = sum(row["cost_micros"] for row in rows)
            latencies = sorted(row["latency_us"] for row in rows)
            result[tenant] = {
                "count": n, "successes": successes, "success_rate": successes / n,
                "p95_ms": latencies[math.ceil(.95 * n) - 1] / 1000,
                "cost_micros": cost,
                "cost_per_success_micros": cost / successes if successes else None}
        return result

    def release_gate(self, baseline, candidate, budgets):
        before, after = self.summarize(baseline), self.summarize(candidate)
        reasons = []
        for tenant in sorted(set(before) | set(after) | set(budgets)):
            if tenant not in before or tenant not in after or tenant not in budgets:
                reasons.append({"tenant": tenant, "metric": "missing"})
                continue
            b, a, policy = before[tenant], after[tenant], budgets[tenant]
            if min(b["count"], a["count"]) < policy["min_samples"]:
                reasons.append({"tenant": tenant, "metric": "samples"})
            if a["success_rate"] < max(b["success_rate"], policy["min_success_rate"]):
                reasons.append({"tenant": tenant, "metric": "quality"})
            if a["p95_ms"] > policy["p95_ms"]:
                reasons.append({"tenant": tenant, "metric": "tail"})
            ac, bc = a["cost_per_success_micros"], b["cost_per_success_micros"]
            if ac is None or bc is None or ac > bc * policy["max_cost_ratio"]:
                reasons.append({"tenant": tenant, "metric": "cost"})
        if not reasons and not budgets:
            reasons.append({"tenant": "*", "metric": "missing"})
        return {"ready": not reasons,
                "reasons": sorted(reasons, key=lambda row: (row["tenant"], row["metric"]))}

    def export_events(self):
        result = []
        for row in self.events():
            row = dict(row)
            row["schema"] = 2
            row["duration_us"] = row.pop("latency_us")
            result.append(row)
        return result
