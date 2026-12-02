import importlib
import sys
import unittest
from engine import run
from scenarios import scenario,task

implementation="reference" if "--reference" in sys.argv else "starter"
if "--reference" in sys.argv:
    sys.argv.remove("--reference")
policy=importlib.import_module(implementation)

class SchedulingTests(unittest.TestCase):
    def test_core_tasks_survive_queue_pressure(self):
        result=run(policy=policy,**scenario("outage"))
        ids={item["id"] for item in result["completed"]}
        self.assertIn("payment-0",ids)
        self.assertIn("payment-1",ids)
        self.assertLessEqual(result["max_queue"],4)
    def test_earliest_deadline_within_same_priority(self):
        result=run(policy=policy,**scenario("deadline"))
        self.assertEqual(result["completed"][0]["id"],"urgent")
        self.assertEqual(result["expired"],[])
    def test_duplicate_arrivals_do_not_duplicate_effects(self):
        request=task("same",0,5,0)
        result=run([request,request,dict(request,arrival=1)],policy,capacity=1,steps=6)
        self.assertEqual([x["id"] for x in result["completed"]],["same"])
    def test_outage_has_no_processing_and_recovery_is_bounded(self):
        result=run(policy=policy,**scenario("outage"))
        for event in result["history"]:
            self.assertLessEqual(len(event["completed"]),event["capacity"])
            if event["at"]<2:
                self.assertEqual(event["completed"],[])
    def test_no_task_disappears(self):
        args=scenario("outage")
        result=run(policy=policy,**args)
        final=[x["id"] for x in result["completed"]]+result["rejected"]+result["expired"]
        self.assertEqual(sorted(final),sorted(x["id"] for x in args["arrivals"]))
        self.assertEqual(len(final),len(set(final)))
    def test_expired_task_is_never_processed(self):
        result=run([task("late",0,0,0)],policy,capacity=1,steps=4,outages=[(0,2)])
        self.assertEqual(result["completed"],[])
        self.assertEqual(result["expired"],["late"])

if __name__=="__main__":
    unittest.main(verbosity=2)
