import unittest
from evaluate import evaluate

class ParallelTests(unittest.TestCase):
    def test_real_processes_and_independent_dense_gradients(self):
        for seed in [17,71]:
            result=evaluate('reference',seed)
            self.assertTrue(result['passed'],result['checks'])
            self.assertEqual(len(set(result['metrics']['processes'])),2)
    def test_starter_is_rejected(self):
        result=evaluate('starter',3)
        self.assertFalse(result['passed'])

if __name__=='__main__':unittest.main(verbosity=2)
