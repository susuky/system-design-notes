"""Independent fixtures/assertions. Does not import or call reference.py."""
import sqlite3
from pathlib import Path

MAX_STORAGE_INT = 9223372036854775807
CONTRACT_INVALID_FIELDS = (
    ("latency_ms", -1), ("latency_ms", float("nan")),
    ("latency_ms", float("inf")), ("latency_ms", float("-inf")),
    ("latency_ms", True), ("latency_ms", False), ("latency_ms", "1"),
    ("latency_ms", 0.0001), ("latency_ms", 1.0001),
    ("latency_ms", MAX_STORAGE_INT // 1000 + 1),
    ("cost_micros", -1), ("cost_micros", 0.5), ("cost_micros", 1.0),
    ("cost_micros", True), ("cost_micros", False), ("cost_micros", "1"),
    ("cost_micros", MAX_STORAGE_INT + 1),
    ("success", 1), ("success", 0), ("success", "true"),
    ("tenant", ""), ("tenant", " "), ("event_id", " "), ("release", ""),
    ("schema", 3), ("schema", True), ("schema", False), ("schema", 1.0)
)
SCHEMA2_INVALID_DURATIONS = (
    -1, -0.5, 0.5, 1.5, True, False, "1500", None,
    float("nan"), float("inf"), float("-inf"), MAX_STORAGE_INT + 1
)


def event(id="e1", tenant="small", release="v1", latency=10, cost=100, success=True):
    return {"event_id": id, "tenant": tenant, "release": release,
            "latency_ms": latency, "cost_micros": cost, "success": success}


def rejects(fn, label=""):
    try:
        fn()
    except ValueError:
        return
    raise AssertionError(f"expected ValueError{': ' + label if label else ''}")


def check_equal(actual, expected):
    if actual != expected:
        raise AssertionError(f"expected {expected!r}; observed {actual!r}")


def cases(module, directory):
    """Yield phase, id, executable check. Each check gets an independent DB."""
    serial = 0

    def ledger():
        nonlocal serial
        serial += 1
        path = Path(directory) / f"case-{serial}.sqlite3"
        return module.ReleaseLedger(path), path

    def contract_valid():
        check_equal(module.normalize_event(event(latency=1.5)), {
            "event_id":"e1", "tenant":"small", "release":"v1", "latency_us":1500,
            "cost_micros":100, "success":True})
        check_equal(module.normalize_event(event(latency=0, cost=0, success=False))["latency_us"], 0)
        for milliseconds, micros in [(0.001, 1), (1.001, 1001),
                                     (MAX_STORAGE_INT // 1000, (MAX_STORAGE_INT // 1000) * 1000)]:
            check_equal(module.normalize_event(event(latency=milliseconds))["latency_us"], micros)
        for cost in (0, MAX_STORAGE_INT):
            check_equal(module.normalize_event(event(cost=cost))["cost_micros"], cost)

    def contract_reject():
        for key, value in CONTRACT_INVALID_FIELDS:
            rejects(lambda key=key, value=value: module.normalize_event(event() | {key:value}),
                    f"{key}={value!r}")
        for key in ("event_id", "tenant", "release", "latency_ms", "cost_micros", "success"):
            missing = event()
            del missing[key]
            rejects(lambda missing=missing: module.normalize_event(missing), f"missing {key}")

    def duplicate_idempotent():
        db, _ = ledger()
        try:
            check_equal(db.append(event()), True)
            check_equal(db.append(event()), False)
            check_equal(len(db.events()), 1)
        finally:
            db.close()

    def duplicate_conflict():
        db, _ = ledger()
        try:
            db.append(event())
            rejects(lambda: db.append(event(cost=101)))
            check_equal(db.events()[0]["cost_micros"], 100)
        finally:
            db.close()

    def batch_atomic():
        db, _ = ledger()
        try:
            db.append(event("kept"))
            rejects(lambda: db.append_batch([event("a"), event("b"), event("bad", cost=-1)]))
            check_equal([r["event_id"] for r in db.events()], ["kept"])
        finally:
            db.close()

    def restart_durable():
        db, path = ledger()
        try:
            check_equal(db.append_batch([event("b"),event("a")]), 2)
        finally:
            db.close()
        reopened = module.ReleaseLedger(path)
        try:
            check_equal([r["event_id"] for r in reopened.events()], ["a","b"])
        finally:
            reopened.close()

    def replay_after_failure():
        db, _ = ledger()
        try:
            db.append(event("existing"))
            rejects(lambda: db.append_batch([event("new"),event("existing",cost=999)]))
            check_equal(db.append_batch([event("new"),event("existing")]),1)
            check_equal(len(db.events()),2)
        finally:
            db.close()

    def tenant_isolation():
        db, _ = ledger()
        try:
            db.append_batch([event("a",tenant="large",latency=1),event("b",latency=70),event("c",release="v2",latency=999)])
            s = db.summarize("v1")
            check_equal(sorted(s),["large","small"])
            check_equal(s["small"]["p95_ms"],70)
            check_equal(s["large"]["count"],1)
        finally:
            db.close()

    def tail_percentile():
        db, _ = ledger()
        try:
            db.append_batch([event(str(i),latency=i) for i in range(1,21)])
            check_equal(db.summarize("v1")["small"]["p95_ms"],19)
        finally:
            db.close()

    def failed_cost():
        db, _ = ledger()
        try:
            db.append_batch([event("ok",cost=20),event("fail",cost=180,success=False),event("all-fail",tenant="blocked",cost=90,success=False)])
            s = db.summarize("v1")
            check_equal(s["small"], {"count":2,"successes":1,"success_rate":.5,
                                     "p95_ms":10,"cost_micros":200,"cost_per_success_micros":200})
            check_equal(s["blocked"]["cost_per_success_micros"],None)
        finally:
            db.close()

    def empty_summary():
        db, _ = ledger()
        try:
            check_equal(db.summarize("missing"),{})
        finally:
            db.close()

    def mixed_schema():
        db, _ = ledger()
        try:
            first = event("old",latency=1.5)
            second = event("new") | {"schema":2,"duration_us":1750}
            del second["latency_ms"]
            db.append_batch([first,second])
            check_equal(db.summarize("v1")["small"]["p95_ms"],1.75)
            for micros in (0, 1, 1001, MAX_STORAGE_INT):
                value = event(f"boundary-{micros}") | {"schema":2,"duration_us":micros}
                del value["latency_ms"]
                check_equal(module.normalize_event(value)["latency_us"], micros)
                check_equal(db.append(value), True)
                check_equal(next(row for row in db.events() if row["event_id"] == value["event_id"])["latency_us"], micros)
            for micros in SCHEMA2_INVALID_DURATIONS:
                invalid = event("invalid") | {"schema":2,"duration_us":micros}
                del invalid["latency_ms"]
                rejects(lambda invalid=invalid: module.normalize_event(invalid),
                        f"schema=2 duration_us={micros!r}")
            # A schema-2 consumer must not silently fall back to schema-1 units.
            rejects(lambda: module.normalize_event(event() | {"schema":2}),
                    "schema=2 missing duration_us even when latency_ms exists")
            check_equal(module.normalize_event(event(latency=999) | {"schema":2,"duration_us":1})["latency_us"], 1)
        finally:
            db.close()

    def equivalent_replay():
        db, _ = ledger()
        try:
            db.append(event(latency=1.5))
            new = event() | {"schema":2,"duration_us":1500}
            del new["latency_ms"]
            check_equal(db.append(new),False)
            rejects(lambda: db.append(new | {"duration_us":1501}))
            db.append(event("one-us",latency=0.001))
            boundary = event("one-us") | {"schema":2,"duration_us":1}
            del boundary["latency_ms"]
            check_equal(db.append(boundary),False)
            rejects(lambda: db.append(boundary | {"duration_us":0}))
            rejects(lambda: db.append(boundary | {"duration_us":2}))
        finally:
            db.close()

    def old_data_after_upgrade():
        path = Path(directory) / "old-v1.sqlite3"
        raw = sqlite3.connect(path)
        raw.execute("CREATE TABLE events(event_id TEXT PRIMARY KEY, tenant TEXT NOT NULL, release TEXT NOT NULL, latency_us INTEGER NOT NULL, cost_micros INTEGER NOT NULL, success INTEGER NOT NULL)")
        raw.execute("INSERT INTO events VALUES ('old','small','v1',2500,17,1)")
        raw.commit()
        raw.close()
        db = module.ReleaseLedger(path)
        try:
            db.append(event("new") | {"schema":2,"duration_us":3500})
            check_equal(db.summarize("v1")["small"]["cost_micros"],117)
            check_equal(len(db.events()),2)
        finally:
            db.close()

    def setup_gate(kind):
        db, path = ledger()
        rows = []
        for tenant in ("large","small"):
            rows += [event(f"{tenant}-old-{i}",tenant,latency=20,cost=100) for i in range(4)]
            if kind == "missing" and tenant == "small":
                continue
            n = 2 if kind == "samples" and tenant == "small" else 4
            for i in range(n):
                rows.append(event(f"{tenant}-new-{i}",tenant,"v2",
                    latency=60 if kind=="tail" and tenant=="small" and i==3 else 15,
                    cost=120 if kind=="cost" and tenant=="small" else 80,
                    success=not (kind=="quality" and tenant=="small" and i==0)))
        db.append_batch(rows)
        policy = {t:{"min_samples":3,"min_success_rate":.95,"p95_ms":40,"max_cost_ratio":1.0}
                  for t in ("large","small")}
        return db, policy

    def gate(kind):
        def run():
            db, policy = setup_gate(kind)
            try:
                result = db.release_gate("v1","v2",policy)
                check_equal(result["ready"], kind=="ready")
                expected=[] if kind=="ready" else [{"tenant":"small","metric":kind}]
                if kind=="quality":
                    expected=[{"tenant":"small","metric":"cost"},{"tenant":"small","metric":"quality"}]
                check_equal(result["reasons"],expected)
                if kind=="missing":
                    check_equal(db.release_gate("absent","also-absent",{})["ready"],False)
            finally:
                db.close()
        return run

    def handover_roundtrip():
        db, _ = ledger()
        other, _ = ledger()
        try:
            db.append_batch([event("z",latency=1.5),event("a",success=False,cost=9)])
            transfer = db.export_events()
            check_equal(other.append_batch(transfer),2)
            check_equal(other.events(),db.events())
            check_equal(other.summarize("v1"),db.summarize("v1"))
        finally:
            db.close()
            other.close()

    def handover_version():
        db, _ = ledger()
        try:
            db.append(event(latency=1.5))
            exported=db.export_events()
            check_equal(exported[0]["schema"],2)
            check_equal(exported[0]["duration_us"],1500)
            check_equal("latency_us" in exported[0],False)
            exported[0]["cost_micros"]=999
            check_equal(db.events()[0]["cost_micros"],100)
        finally:
            db.close()

    def handover_independent():
        source, policy = setup_gate("tail")
        target, _ = ledger()
        try:
            original=source.release_gate("v1","v2",policy)
            exported=source.export_events()
            source.close()
            source=None
            target.append_batch(exported)
            check_equal(target.release_gate("v1","v2",policy),original)
            check_equal(target.append_batch(exported),0)
        finally:
            if source is not None:
                source.close()
            target.close()

    checks = [
        (1,"contract-valid",contract_valid),(1,"contract-reject",contract_reject),
        (1,"duplicate-idempotent",duplicate_idempotent),(1,"duplicate-conflict",duplicate_conflict),
        (2,"batch-atomic",batch_atomic),(2,"restart-durable",restart_durable),(2,"replay-after-failure",replay_after_failure),
        (3,"tenant-isolation",tenant_isolation),(3,"tail-percentile",tail_percentile),(3,"failed-cost",failed_cost),(3,"empty-summary",empty_summary),
        (4,"mixed-schema",mixed_schema),(4,"equivalent-replay",equivalent_replay),(4,"old-data-after-upgrade",old_data_after_upgrade),
        *((5,f"gate-{kind}",gate(kind)) for kind in ("ready","missing","tail","quality","cost","samples")),
        (6,"handover-roundtrip",handover_roundtrip),(6,"handover-version",handover_version),(6,"handover-independent",handover_independent)
    ]
    yield from checks
