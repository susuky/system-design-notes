import unittest
from unittest.mock import patch
import reference
from engine import serve
from evaluate import evaluate

class InferenceTests(unittest.TestCase):
    def test_reference_new_shapes_and_tokens(self):
        for seed in [3,17,71]:
            result=evaluate('reference',seed)
            self.assertTrue(result['passed'],result['checks'])
    def test_starter_does_not_pass(self):
        self.assertFalse(evaluate('starter',29)['passed'])
    def test_idle_scheduler_must_admit_a_fitting_request(self):
        requests=[{'id':'ready','prompt':[1,2],'max_new':3}]
        with patch.object(reference,'choose_admissions',return_value=[]):
            with self.assertRaisesRegex(ValueError,'Scheduler made no progress'):
                serve(reference,requests,blocks=2,block_size=2)
            result=evaluate('reference',29)
            self.assertFalse(result['passed'])
            failed=[c for c in result['checks'] if not c['passed']]
            self.assertTrue(any('Scheduler made no progress' in str(c) for c in failed))

    def test_future_arrival_and_zero_generation_are_not_a_scheduler_stall(self):
        result=serve(reference,[{'id':'later','arrival':4,'prompt':[1],'max_new':0}],blocks=1,block_size=2)
        self.assertEqual(result['requests']['later']['finished_tick'],4)
        self.assertEqual(result['requests']['later']['tokens'],[])
        self.assertEqual(result['metrics']['free_blocks_at_end'],1)

if __name__=='__main__':unittest.main(verbosity=2)
