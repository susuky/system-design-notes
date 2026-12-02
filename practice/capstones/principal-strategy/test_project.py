import copy,unittest
import reference,starter
from evaluate import evaluate
from checks import check_cdc,check_portfolios
import random

class PrincipalTests(unittest.TestCase):
    def test_reference_generated(self):
        for seed in [1147,3319,7801]:self.assertTrue(evaluate('reference',seed)['passed'])
    def test_starter_is_unfinished(self):
        r=evaluate('starter');self.assertFalse(r['passed']);self.assertEqual(sum(x['passed'] for x in r['checks']),0)
    def test_cdc_counterexample_rejects_last_arrival_wins(self):
        class Bad:
            @staticmethod
            def apply_change(target,e):target[(e['tenant'],e['id'])]=dict(e)
        with self.assertRaises(AssertionError):check_cdc(Bad,random.Random(1))
    def test_capacity_counterexample_rejects_value_only(self):
        class Bad:
            @staticmethod
            def select_portfolio(projects,*args):return sorted(p['id'] for p in projects)
        with self.assertRaises(AssertionError):check_portfolios(Bad,random.Random(1))

if __name__=='__main__':unittest.main(verbosity=2)
