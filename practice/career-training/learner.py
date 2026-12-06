"""Release Ledger: keep this file and database as the project evolves.

Implement the public functions below in order. The runner calls learner.py by
default. reference.py is a worked example; its reports are labelled reference.
All contracts and examples are in README.md. Python 3.10+, standard library only.
"""
import sqlite3


def normalize_event(event):
    """M1/M4: schema 1 milliseconds / schema 2 microseconds -> canonical dict."""
    raise NotImplementedError("M1: validate the event and normalize its units")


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

    def append(self, event):
        """M1: True if inserted, False for an equal replay; reject a conflict."""
        raise NotImplementedError("M1: insert once, preserve the event contract")

    def append_batch(self, events):
        """M2: one transaction; return inserted count; roll back on any error."""
        raise NotImplementedError("M2: make the whole batch atomic")

    def events(self):
        """Canonical events ordered by event_id. This observation API is provided."""
        return [dict(row) | {"success": bool(row["success"])}
                for row in self.db.execute("SELECT * FROM events ORDER BY event_id")]

    def summarize(self, release):
        """M3: per-tenant count, success_rate, p95_ms, cost and cost/success."""
        raise NotImplementedError("M3: retain every attempt and every tenant")

    def release_gate(self, baseline, candidate, budgets):
        """M5: {ready: bool, reasons: [{tenant, metric, ...}]} in sorted order."""
        raise NotImplementedError("M5: evaluate all tenants and all release gates")

    def export_events(self):
        """M6: portable schema-2 events; reimport into an empty ledger."""
        raise NotImplementedError("M6: make handover independently reproducible")
