import unittest
from evaluate import evaluate

class ReliableWorkerTests(unittest.TestCase):
    def test_reference_survives_faults_and_isolation(self):
        result=evaluate("reference")
        self.assertTrue(result["passed"],result["checks"])

    def test_starter_requires_real_transaction_implementation(self):
        result=evaluate("starter")
        self.assertFalse(result["passed"])
        self.assertTrue(all(not check["passed"] for check in result["checks"]))

if __name__=="__main__":
    unittest.main(verbosity=2)
