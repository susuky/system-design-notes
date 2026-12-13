import importlib
import sys
import unittest
from evaluate import evaluate,load

implementation="reference" if "--reference" in sys.argv else "starter"
if "--reference" in sys.argv:
    sys.argv.remove("--reference")
retrieve=importlib.import_module(implementation).retrieve

class EvaluationTests(unittest.TestCase):
    def test_user_groups_do_not_cross_splits(self):
        groups={}
        for query in load()["queries"]:
            groups.setdefault(query["user"],set()).add(query["split"])
        self.assertTrue(all(len(splits)==1 for splits in groups.values()))
    def test_tenant_boundaries(self):
        for row in evaluate(retrieve,"all")["cases"]:
            if row["slice"]=="tenant":
                with self.subTest(row=row["id"]):
                    self.assertEqual(row["actual"],row["expected"])
    def test_effective_versions_and_tombstones(self):
        for row in evaluate(retrieve,"all")["cases"]:
            if row["slice"]=="policy":
                with self.subTest(row=row["id"]):
                    self.assertEqual(row["actual"],row["expected"])
    def test_no_answer_and_empty_query(self):
        for row in evaluate(retrieve,"all")["cases"]:
            if row["slice"]=="no-answer":
                self.assertIsNone(row["actual"])
    def test_language_and_synonym_transfer(self):
        for row in evaluate(retrieve,"all")["cases"]:
            if row["slice"]=="language":
                with self.subTest(row=row["id"]):
                    self.assertEqual(row["actual"],row["expected"])
    def test_reordering_documents_does_not_change_results(self):
        data=load()
        for query in data["queries"]:
            self.assertEqual(retrieve(query,data["documents"]),retrieve(query,list(reversed(data["documents"]))))
    def test_all_declared_cases(self):
        result=evaluate(retrieve,"all")
        failed=[row["id"] for row in result["cases"] if not row["passed"]]
        self.assertEqual(failed,[])

if __name__=="__main__":
    unittest.main(verbosity=2)
