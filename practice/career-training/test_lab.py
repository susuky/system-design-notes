"""Check the reference and the oracle's ability to detect plausible bugs."""
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch
import reference
from oracle import cases, MAX_STORAGE_INT
from run import run


class LabChecks(unittest.TestCase):
    def test_reference_and_unmodified_learner_have_different_outcomes(self):
        solved=run("reference",6)
        starter=run("learner",6)
        self.assertTrue(solved["passed"],solved)
        self.assertEqual(len(solved["checks"]),23)
        self.assertFalse(starter["passed"])
        self.assertTrue(any("NotImplementedError" in check["detail"] for check in starter["checks"]))

    def rejected(self, cls, check_id):
        module=SimpleNamespace(ReleaseLedger=cls,normalize_event=reference.normalize_event)
        with tempfile.TemporaryDirectory() as tmp:
            check=next(fn for _,name,fn in cases(module,tmp) if name==check_id)
            with self.assertRaises((AssertionError,ValueError)):
                check()

    def test_oracle_rejects_committing_each_event_in_batch(self):
        class Broken(reference.ReleaseLedger):
            def append_batch(self,events):
                return sum(self.append(event) for event in events)
        self.rejected(Broken,"batch-atomic")

    def test_oracle_rejects_filtering_failed_costs(self):
        class Broken(reference.ReleaseLedger):
            def summarize(self,release):
                result=super().summarize(release)
                for row in result.values():
                    row["cost_micros"]=0
                return result
        self.rejected(Broken,"failed-cost")

    def test_oracle_rejects_averages_presented_as_percentiles(self):
        class Broken(reference.ReleaseLedger):
            def summarize(self,release):
                result=super().summarize(release)
                for row in result.values():
                    row["p95_ms"]=10.5
                return result
        self.rejected(Broken,"tail-percentile")

    def test_oracle_rejects_releasing_with_missing_tenants(self):
        class Broken(reference.ReleaseLedger):
            def release_gate(self,*args):
                return {"ready":True,"reasons":[]}
        self.rejected(Broken,"gate-missing")

    def test_oracle_rejects_exporting_internal_schema(self):
        class Broken(reference.ReleaseLedger):
            def export_events(self):
                return self.events()
        self.rejected(Broken,"handover-roundtrip")

    def rejected_normalization(self, change, expected_check):
        """Run all 23 checks with the real reference function monkeypatched."""
        original = reference.normalize_event

        def mutated(event):
            return change(original, event)

        with patch.object(reference, "normalize_event", mutated):
            result = run("reference", 6)
        self.assertFalse(result["passed"], result)
        failed = {check["id"] for check in result["checks"] if not check["passed"]}
        self.assertIn(expected_check, failed, result)
        return failed

    def test_oracle_rejects_cost_boolean_coercion_true_and_false_independently(self):
        for accepted in (True, False):
            with self.subTest(cost=accepted):
                def mutation(original, event, accepted=accepted):
                    if isinstance(event, dict) and event.get("cost_micros") is accepted:
                        event = event | {"cost_micros": int(accepted)}
                    return original(event)
                self.rejected_normalization(mutation, "contract-reject")

    def test_oracle_rejects_cost_upper_bound_clamping(self):
        def mutation(original, event):
            if type(event.get("cost_micros")) is int and event["cost_micros"] > MAX_STORAGE_INT:
                event = event | {"cost_micros": MAX_STORAGE_INT}
            return original(event)
        self.rejected_normalization(mutation, "contract-reject")

    def test_oracle_rejects_cost_lower_bound_clamping(self):
        def mutation(original, event):
            if type(event.get("cost_micros")) is int and event["cost_micros"] < 0:
                event = event | {"cost_micros": 0}
            return original(event)
        self.rejected_normalization(mutation, "contract-reject")

    def test_oracle_rejects_rejecting_valid_cost_maximum(self):
        def mutation(original, event):
            if event.get("cost_micros") == MAX_STORAGE_INT:
                raise ValueError("off-by-one upper bound")
            return original(event)
        self.rejected_normalization(mutation, "contract-valid")

    def test_oracle_rejects_schema2_fractional_rounding(self):
        def mutation(original, event):
            value = event.get("duration_us")
            if event.get("schema") == 2 and type(value) is float and 0 < value < 2:
                event = event | {"duration_us": int(value)}
            return original(event)
        self.rejected_normalization(mutation, "mixed-schema")

    def test_oracle_rejects_schema2_upper_bound_clamping(self):
        def mutation(original, event):
            value = event.get("duration_us")
            if event.get("schema") == 2 and type(value) is int and value > MAX_STORAGE_INT:
                event = event | {"duration_us": MAX_STORAGE_INT}
            return original(event)
        self.rejected_normalization(mutation, "mixed-schema")

    def test_oracle_rejects_schema2_lower_bound_clamping(self):
        def mutation(original, event):
            value = event.get("duration_us")
            if event.get("schema") == 2 and type(value) is int and value < 0:
                event = event | {"duration_us": 0}
            return original(event)
        self.rejected_normalization(mutation, "mixed-schema")

    def test_oracle_rejects_schema2_boolean_coercion_true_and_false_independently(self):
        for accepted in (True, False):
            with self.subTest(duration_us=accepted):
                def mutation(original, event, accepted=accepted):
                    if event.get("schema") == 2 and event.get("duration_us") is accepted:
                        event = event | {"duration_us": int(accepted)}
                    return original(event)
                self.rejected_normalization(mutation, "mixed-schema")

    def test_oracle_rejects_rejecting_valid_schema2_maximum(self):
        def mutation(original, event):
            if event.get("schema") == 2 and event.get("duration_us") == MAX_STORAGE_INT:
                raise ValueError("off-by-one upper bound")
            return original(event)
        self.rejected_normalization(mutation, "mixed-schema")

    def test_oracle_rejects_schema2_unit_confusion(self):
        def mutation(original, event):
            result = original(event)
            if event.get("schema") == 2 and event.get("duration_us") == 1:
                result["latency_us"] = 1000
            return result
        self.rejected_normalization(mutation, "mixed-schema")

    def test_oracle_rejects_schema2_missing_field_fallback(self):
        def mutation(original, event):
            if event.get("schema") == 2 and "duration_us" not in event:
                event = event | {"duration_us": event["latency_ms"] * 1000}
            return original(event)
        self.rejected_normalization(mutation, "mixed-schema")

    def test_oracle_rejects_schema1_submicrosecond_truncation(self):
        def mutation(original, event):
            value = event.get("latency_ms")
            if event.get("schema", 1) == 1 and type(value) is float and 0 < value < 0.001:
                event = event | {"latency_ms": 0}
            return original(event)
        self.rejected_normalization(mutation, "contract-reject")

    def test_oracle_rejects_schema1_overflow_clamping(self):
        def mutation(original, event):
            value = event.get("latency_ms")
            if event.get("schema", 1) == 1 and type(value) is int and value * 1000 > MAX_STORAGE_INT:
                event = event | {"latency_ms": MAX_STORAGE_INT // 1000}
            return original(event)
        self.rejected_normalization(mutation, "contract-reject")


if __name__=="__main__":
    unittest.main()
