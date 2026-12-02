"""Regression tests include deliberately broken learner implementations."""
import copy
import math
from pathlib import Path
import tempfile
import types
import unittest
import reference
from checks import check_dpo, check_intervals, check_release, check_response_mask
from data import corpus, validate_splits
from evaluate import evaluate
from model import POLICY
from study import study


def altered(**overrides):
    values = {name: getattr(reference, name) for name in
              ['log_softmax', 'sequence_logprob', 'dpo_loss_and_grad', 'split_groups', 'paired_interval', 'release_decision']}
    values.update(overrides)
    return types.SimpleNamespace(**values)


class PostTrainingTests(unittest.TestCase):
    def test_reference_on_three_unseen_seeds(self):
        for seed in [173, 997, 9011]:
            result = evaluate('reference', seed)
            self.assertTrue(result['passed'], result['checks'])

    def test_starter_has_real_missing_work(self):
        result = evaluate('starter')
        self.assertFalse(result['passed'])
        self.assertEqual(sum(row['passed'] for row in result['checks']), 0)

    def test_ignoring_reference_is_detected(self):
        def broken(c, r, rc, rr, beta):
            return reference.dpo_loss_and_grad(c, r, 0, 0, beta)
        with self.assertRaises(AssertionError):
            check_dpo(altered(dpo_loss_and_grad=broken), 997)

    def test_incorrect_gradient_is_detected(self):
        def broken(*args):
            result = reference.dpo_loss_and_grad(*args)
            result['chosen_grad'] *= -1
            return result
        with self.assertRaises(AssertionError):
            check_dpo(altered(dpo_loss_and_grad=broken), 997)

    def test_length_average_is_detected(self):
        def broken(logits, targets, mask):
            return reference.sequence_logprob(logits, targets, mask) / max(1, sum(mask))
        with self.assertRaises(AssertionError):
            check_response_mask(altered(sequence_logprob=broken), 997)

    def test_row_bootstrap_is_detected(self):
        def broken(base, new, groups, seed, samples=2000):
            return reference.paired_interval(base, new, ['row%05d' % i for i in range(len(groups))], seed, samples)
        with self.assertRaises(AssertionError):
            check_intervals(altered(paired_interval=broken), 997)

    def test_average_only_release_is_detected(self):
        def broken(report, policy):
            return {'action': 'deploy' if report['overall']['mean_delta'] > 0 else 'hold', 'reasons': []}
        with self.assertRaises(AssertionError):
            check_release(altered(release_decision=broken), 997)

    def test_split_leakage_and_missing_rows_rejected(self):
        rows = corpus()
        split = reference.split_groups(rows, 173)
        leaking = copy.deepcopy(split)
        leaking['test'].append(leaking['train'].pop())
        with self.assertRaises(ValueError):
            validate_splits(rows, leaking)
        missing = copy.deepcopy(split)
        missing['test'].pop()
        with self.assertRaises(ValueError):
            validate_splits(rows, missing)

    def test_group_weighting_resists_duplicate_variants(self):
        result = reference.paired_interval([0] * 101, [1] * 100 + [-1], ['same'] * 100 + ['other'], 7)
        self.assertAlmostEqual(result['mean_delta'], 0)
        self.assertEqual(result['groups'], 2)

    def test_invalid_numeric_inputs(self):
        for logits in [[], [float('inf')], [float('nan')]]:
            with self.assertRaises(ValueError):
                reference.log_softmax(logits)
        with self.assertRaises(ValueError):
            reference.dpo_loss_and_grad(-1, -2, -1, -2, 0)
        with self.assertRaises(ValueError):
            reference.paired_interval([0], [1], ['only'], 7)

    def test_policy_boundary_and_reason_order(self):
        from checks import safe_report
        report = safe_report()
        report['p95_latency_ms'] = POLICY['max_p95_latency_ms']
        report['cost_per_1k_requests'] = POLICY['max_cost_per_1k_requests']
        report['overall']['mean_delta'] = POLICY['min_gain']
        report['slices']['safety'].update(mean_delta=-.05, low=-.05)
        self.assertEqual(reference.release_decision(report, POLICY), {'action': 'deploy', 'reasons': []})

    def test_actual_training_selection_and_heldout(self):
        with tempfile.TemporaryDirectory() as directory:
            result = study('reference', seed=997, steps=35, output=directory)
            self.assertTrue(result['passed'])
            self.assertTrue(result['checks'])
            self.assertTrue(all(check['passed'] for check in result['checks']))
            self.assertEqual(len(result['candidates']), 3)
            expected = min(result['candidates'], key=lambda row: (-row['validation_quality'], row['beta']))
            self.assertEqual(result['selected_beta'], expected['beta'])
            self.assertEqual(result['heldout']['overall']['groups'], 18)
            self.assertGreater(result['heldout']['overall']['mean_delta'], .05)
            self.assertEqual(result['reward_hacking']['decision']['action'], 'reject')
            self.assertFalse(result['release_ready'])
            self.assertEqual(result['decision']['action'], 'reject')
            self.assertIn('slice-regression:length-reversal', result['decision']['reasons'])
            for name in ['protocol.json', 'results.json', 'report.md']:
                self.assertTrue((Path(directory) / name).is_file())


if __name__ == '__main__':
    unittest.main(verbosity=2)
