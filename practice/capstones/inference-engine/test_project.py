import unittest
from evaluate import evaluate

class InferenceTests(unittest.TestCase):
    def test_reference_new_shapes_and_tokens(self):
        for seed in [3,17,71]:
            result=evaluate('reference',seed)
            self.assertTrue(result['passed'],result['checks'])
    def test_starter_does_not_pass(self):
        self.assertFalse(evaluate('starter',29)['passed'])

if __name__=='__main__':unittest.main(verbosity=2)
