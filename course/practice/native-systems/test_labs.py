"""Run with python test_labs.py; includes deliberate bug mutations."""
from pathlib import Path
import tempfile
import json
import subprocess
import sys
import unittest

import fixtures
import oracle_deadline
import oracle_ir
import run


class NativeSystemsTests(unittest.TestCase):
    def test_event_model_known_boundary_and_ties(self):
        cases = fixtures.deadline_cases(5, 0)
        off = oracle_deadline.simulate(cases[0]["tasks"], False)
        on = oracle_deadline.simulate(cases[0]["tasks"], True)
        high_off = next(t for t in off["tasks"] if t["id"] == "HIGH")
        high_on = next(t for t in on["tasks"] if t["id"] == "HIGH")
        self.assertEqual((high_off["finish"], high_off["miss"]), (11, True))
        self.assertEqual((high_on["finish"], high_on["miss"]), (5, False))
        tie = oracle_deadline.simulate(cases[2]["tasks"], True)
        self.assertEqual([t["task"] for t in tie["timeline"]], ["IDLE", "EARLY", "EARLY", "A", "A", "A", "Z", "Z"])

    def test_deadlock_cli_saves_comparable_partial_execution(self):
        fixture = run.ROOT / "fixtures/two-lock-deadlock.trace"
        tasks, _ = oracle_deadline.decode(fixture.read_text(encoding="utf-8"))
        for mode in (False, True):
            expected = oracle_deadline.simulate(tasks, mode)
            self.assertEqual((expected["status"], expected["stoppedAt"]), ("deadlock", 4))
            self.assertEqual([tick["task"] for tick in expected["timeline"]], ["A", "B", "IDLE", "IDLE"])
            self.assertEqual(expected["blocked"], [
                {"id": "A", "lock": 1, "owner": "B"}, {"id": "B", "lock": 0, "owner": "A"}])
            self.assertTrue(all(task["finish"] is None and task["miss"] is None for task in expected["tasks"]))
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "deadlock-report.json"
            completed = subprocess.run([sys.executable, str(run.ROOT / "run.py"), "--lab", "deadline",
                                        "--implementation", "reference", "--fixture", str(fixture),
                                        "--inheritance", "both", "--output", str(output)],
                                       capture_output=True, text=True, encoding="utf-8")
            self.assertEqual(completed.returncode, 0, completed.stdout + completed.stderr)
            report = json.loads(output.read_text(encoding="utf-8"))
            self.assertTrue(report["passed"])
            self.assertEqual(len(report["rawCases"]), 2)
            for row in report["rawCases"]:
                self.assertEqual(row["exitCode"], 0)
                self.assertEqual(row["actual"]["status"], "deadlock")
                self.assertEqual(row["actual"]["blocked"], expected["blocked"])
                self.assertTrue(any(event["action"] == "block" for event in row["actual"]["events"]))
            source = (run.ROOT / "deadline/reference.hpp").read_text(encoding="utf-8")
            mutant = Path(temp) / "hidden-deadlock.hpp"
            mutant.write_text(source.replace('result.status="deadlock";', 'result.status="completed";'), encoding="utf-8")
            wrong, code = run.execute("deadline", source=mutant, fixture=fixture, inheritance="both")
            self.assertEqual(code, 1, wrong)
            self.assertTrue(all(not check["passed"] for check in wrong["checks"][:2]))
            self.assertEqual(wrong["rawCases"][0]["actual"]["status"], "completed")

    def test_ir_spec_corner_cases(self):
        cases, _ = fixtures.ir_cases(0, 0)
        observed = {c["name"]: oracle_ir.evaluate(c["program"], [13, 2, -5, 7]) for c in cases}
        self.assertEqual(observed["wraparound-not-undefined"]["emitted"], [-2147483648])
        self.assertEqual(observed["unused-divide-by-zero-still-traps"]["trap"], "division-by-zero")
        self.assertEqual(observed["signed-division-overflow-still-traps"]["trap"], "division-overflow")
        self.assertEqual(observed["truncation-toward-zero"]["emitted"], [-2])
        self.assertEqual(observed["store-load-alias"]["emitted"], [13, 9])
        self.assertEqual(observed["preserve-effects-before-trap"]["memory"][2], 21)
        self.assertEqual(observed["sub-order-forward"]["emitted"], [4])
        self.assertEqual(observed["sub-order-reverse"]["emitted"], [-4])
        self.assertEqual(observed["sub-wrap-min"]["emitted"], [2147483647])
        self.assertEqual(observed["sub-wrap-max"]["emitted"], [-2147483648])
        self.assertEqual(observed["sub-memory-derived"]["emitted"], [11, -11])

    def test_references_on_two_seeds(self):
        for lab in ("deadline", "ir-pass"):
            for seed in (17, 101):
                with self.subTest(lab=lab, seed=seed):
                    report, code = run.execute(lab, "reference", seed=seed, count=5)
                    self.assertEqual(code, 0, report)
                    self.assertTrue(report["passed"])
                    self.assertEqual(report["measurement"]["targetHardware"]["latencyP99"], None)

    def test_starters_fail_for_unimplemented_work(self):
        deadline, code = run.execute("deadline", "learner", count=0)
        self.assertEqual(code, 1, deadline)
        self.assertTrue(any("TODO" in c["observed"] for c in deadline["checks"] if not c["passed"]))
        ir, code = run.execute("ir-pass", "learner", count=0)
        self.assertEqual(code, 1, ir)
        self.assertTrue(all(c["passed"] for c in ir["checks"] if c["name"].endswith(":semantics")))
        self.assertTrue(any(not c["passed"] for c in ir["checks"] if c["name"].endswith(":optimization")))

    def test_wrong_donation_mutation_rejected(self):
        source = (run.ROOT / "deadline/reference.hpp").read_text(encoding="utf-8")
        self.assertIn("if (inheritance) {", source)
        mutant = source.replace("if (inheritance) {", "if (false && inheritance) {")
        with tempfile.TemporaryDirectory() as temp:
            header = Path(temp) / "wrong-donation.hpp"
            header.write_text(mutant, encoding="utf-8")
            report, code = run.execute("deadline", source=header, seed=23, count=3)
        self.assertEqual(code, 1, report)
        self.assertFalse(next(c for c in report["checks"] if c["name"] == "priority-inversion:inheritance-on")["passed"])
        self.assertFalse(next(c for c in report["checks"] if c["name"] == "inversion-deadline-difference")["passed"])

    def test_unsafe_dead_division_mutation_rejected(self):
        source = (run.ROOT / "ir-pass/reference.hpp").read_text(encoding="utf-8")
        self.assertIn('||i.op=="div";', source)
        mutant = source.replace('||i.op=="div";', ';')
        with tempfile.TemporaryDirectory() as temp:
            header = Path(temp) / "unsafe-dce.hpp"
            header.write_text(mutant, encoding="utf-8")
            report, code = run.execute("ir-pass", source=header, seed=23, count=3)
        self.assertEqual(code, 1, report)
        for name in ("unused-divide-by-zero-still-traps:semantics", "signed-division-overflow-still-traps:semantics", "unused-memory-division:semantics"):
            self.assertFalse(next(c for c in report["checks"] if c["name"] == name)["passed"])


    def test_subtraction_as_addition_mutation_rejected(self):
        source = (run.ROOT / "ir-pass/reference.hpp").read_text(encoding="utf-8")
        original = 'if(i.op=="sub")value=wrap(static_cast<std::int64_t>(a)-b);'
        replacement = 'if(i.op=="sub")value=wrap(static_cast<std::int64_t>(a)+b);'
        self.assertIn(original, source)
        with tempfile.TemporaryDirectory() as temp:
            header = Path(temp) / "sub-as-add.hpp"
            header.write_text(source.replace(original, replacement), encoding="utf-8")
            report, code = run.execute("ir-pass", source=header, seed=503, count=23)
        self.assertEqual(code, 1, report)
        for name in ("sub-order-forward", "sub-order-reverse", "sub-wrap-min", "sub-wrap-max"):
            self.assertFalse(next(c for c in report["checks"] if c["name"] == name + ":semantics")["passed"])
        generated = [c for c in report["checks"] if c["name"].startswith("generated-503-") and c["name"].endswith(":semantics")]
        self.assertEqual(len(generated), 23)
        self.assertTrue(all(not c["passed"] for c in generated))
        # This mutant only corrupts constant folding; a load-derived subtraction remains valid.
        self.assertTrue(next(c for c in report["checks"] if c["name"] == "sub-memory-derived:semantics")["passed"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

