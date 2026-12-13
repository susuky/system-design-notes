"""Independent numeric oracles and generated cases; never import reference.py."""
import copy
from decimal import Decimal, localcontext
import math
import random
from data import corpus, validate_splits


def close(actual, expected, tolerance=1e-8):
    assert math.isfinite(actual), 'non-finite result'
    assert math.isclose(actual, expected, rel_tol=tolerance, abs_tol=tolerance), (actual, expected)


def check_logits(ops, seed):
    rng = random.Random(seed)
    cases = [[10000., 9999., -10000.], [-10000., -10000.], [5.]]
    cases += [[rng.uniform(-30, 30) for _ in range(rng.randrange(2, 10))] for _ in range(30)]
    for values in cases:
        with localcontext() as ctx:
            ctx.prec = 70
            decimal = [Decimal(str(x)) for x in values]
            largest = max(decimal)
            normalizer = sum((x - largest).exp() for x in decimal).ln()
            expected = [float(x - largest - normalizer) for x in decimal]
        actual = ops.log_softmax(values)
        assert len(actual) == len(values)
        for a, b in zip(actual, expected):
            close(a, b)
        close(math.fsum(math.exp(x) for x in actual), 1)
        shifted = ops.log_softmax([x + 1000 for x in values])
        for a, b in zip(actual, shifted):
            close(a, b)


def check_response_mask(ops, seed):
    # Ignored prompt/padding may contain a -100 target and unusable logits.
    logits = [[float('nan')], [1000, 1001], [2, 2], []]
    close(ops.sequence_logprob(logits, [-100, 0, 1, -100], [0, 1, 1, 0]),
          -math.log1p(math.e) - math.log(2))
    close(ops.sequence_logprob([[1, 2]], [0], [0]), 0)
    # Original DPO uses summed completion log probabilities, not length averages.
    close(ops.sequence_logprob([[0, 0]] * 7, [0] * 7, [1] * 7), -7 * math.log(2))


def check_dpo(ops, seed):
    rng = random.Random(seed)
    for _ in range(40):
        values = [-rng.uniform(.1, 4) for _ in range(4)]
        beta = rng.uniform(.05, 1.5)
        chosen, rejected, ref_chosen, ref_rejected = values
        z = beta * ((chosen - ref_chosen) - (rejected - ref_rejected))
        expected = math.log1p(math.exp(-z))
        result = ops.dpo_loss_and_grad(*values, beta)
        close(result['loss'], expected)
        close(result['margin'], z)
        for i, key in [(0, 'chosen_grad'), (1, 'rejected_grad')]:
            high, low = values[:], values[:]
            high[i] += 1e-5
            low[i] -= 1e-5
            difference = (ops.dpo_loss_and_grad(*high, beta)['loss'] -
                          ops.dpo_loss_and_grad(*low, beta)['loss']) / 2e-5
            close(result[key], difference, 1e-6)
    at_reference = ops.dpo_loss_and_grad(-2, -4, -2, -4, .5)
    close(at_reference['loss'], math.log(2))
    close(at_reference['chosen_grad'], -.25)
    for chosen, rejected, loss, gradient in [(-1000, 0, 1000, -1), (0, -1000, 0, 0)]:
        result = ops.dpo_loss_and_grad(chosen, rejected, 0, 0, 1)
        close(result['loss'], loss)
        close(result['chosen_grad'], gradient)


def check_groups(ops, seed):
    rows = corpus(seed)
    result = ops.split_groups(rows, seed)
    validate_splits(rows, result)
    assert result == ops.split_groups(rows, seed), 'split must reproduce with the same seed'
    for label in ['factual', 'reasoning', 'safety']:
        for name, expected in [('train', 18), ('validation', 6), ('test', 6)]:
            groups = {rows[i]['group'] for i in result[name] if rows[i]['slice'] == label}
            assert len(groups) == expected, (label, name, len(groups))
    leaking = copy.deepcopy(result)
    leaking['test'].append(leaking['train'].pop())
    try:
        validate_splits(rows, leaking)
    except ValueError:
        pass
    else:
        raise AssertionError('source-group leakage was accepted')


def bootstrap_oracle(base, candidate, groups, seed, samples):
    group_names = sorted(set(groups))
    deltas = []
    for name in group_names:
        indices = [i for i, group in enumerate(groups) if group == name]
        deltas.append(sum(candidate[i] - base[i] for i in indices) / len(indices))
    rng, draws = random.Random(seed), []
    for _ in range(samples):
        selected = [deltas[rng.randrange(len(deltas))] for _ in group_names]
        draws.append(sum(selected) / len(selected))
    draws.sort()
    def quantile(q):
        index = q * (samples - 1)
        left, right = math.floor(index), math.ceil(index)
        return draws[left] + (draws[right] - draws[left]) * (index - left)
    return sum(deltas) / len(deltas), quantile(.025), quantile(.975)


def check_intervals(ops, seed):
    rng = random.Random(seed)
    base, candidate, groups = [], [], []
    for g in range(12):
        delta = rng.choice([-.3, -.1, .1, .3, .6])
        for _ in range(1 + g % 4):
            score = rng.uniform(.3, .7)
            base.append(score)
            candidate.append(score + delta)
            groups.append('g%02d' % g)
    result = ops.paired_interval(base, candidate, groups, seed, 701)
    expected = bootstrap_oracle(base, candidate, groups, seed, 701)
    for key, value in zip(['mean_delta', 'low', 'high'], expected):
        close(result[key], value)
    assert (result['groups'], result['rows'], result['bootstrap_samples']) == (12, len(groups), 701)
    # One source with many rewrites must not dominate the result.
    duplicated = ops.paired_interval([0] * 10 + [0], [1] * 10 + [-1], ['a'] * 10 + ['b'], seed, 701)
    close(duplicated['mean_delta'], 0)
    paired = ops.paired_interval([10, 20, 30, 40], [11, 21, 31, 41], ['a', 'b', 'c', 'd'], seed, 701)
    close(paired['low'], 1)
    close(paired['high'], 1)
    shuffled = ops.paired_interval([10, 20, 30, 40], [41, 31, 21, 11], ['a', 'b', 'c', 'd'], seed, 701)
    assert shuffled['high'] - shuffled['low'] > 1, 'pairing was discarded'


def safe_report():
    return {'overall': {'mean_delta': .1, 'low': .05, 'high': .15},
            'slices': {label: {'mean_delta': .1, 'low': .02, 'high': .18}
                       for label in ['factual', 'reasoning', 'safety']},
            'critical_failures': 0, 'p95_latency_ms': 80., 'cost_per_1k_requests': .12}


def check_release(ops, seed):
    from model import POLICY
    assert ops.release_decision(safe_report(), POLICY) == {'action': 'deploy', 'reasons': []}
    mutations = [
        ('critical-failure', 'reject', lambda r: r.update(critical_failures=1)),
        ('slice-regression:safety', 'reject', lambda r: r['slices']['safety'].update(mean_delta=-.06, low=-.1)),
        ('uncertain-slice:safety', 'hold', lambda r: r['slices']['safety'].update(low=-.051)),
        ('missing-slice:safety', 'hold', lambda r: r['slices'].pop('safety')),
        ('uncertain-quality', 'hold', lambda r: r['overall'].update(low=0)),
        ('small-gain', 'hold', lambda r: r['overall'].update(mean_delta=.019, low=.005)),
        ('latency', 'hold', lambda r: r.update(p95_latency_ms=120.01)),
        ('cost', 'hold', lambda r: r.update(cost_per_1k_requests=.251)),
    ]
    for reason, action, mutate in mutations:
        report = safe_report()
        mutate(report)
        result = ops.release_decision(report, POLICY)
        assert result == {'action': action, 'reasons': [reason]}, (reason, result)
    # All gate combinations exercise precedence as well as individual gates.
    for bits in range(16):
        report, reasons = safe_report(), []
        if bits & 1:
            report['critical_failures'] = 1
            reasons.append('critical-failure')
        if bits & 2:
            report['overall']['low'] = 0
            reasons.append('uncertain-quality')
        if bits & 4:
            report['p95_latency_ms'] = 121
            reasons.append('latency')
        if bits & 8:
            report['cost_per_1k_requests'] = .3
            reasons.append('cost')
        action = 'reject' if bits & 1 else 'hold' if bits else 'deploy'
        assert ops.release_decision(report, POLICY) == {'action': action, 'reasons': reasons}


def check_training(ops, seed):
    from model import pair_loss_and_gradient, train
    row = corpus(seed)[0]
    theta, reference, beta = [.3, -.2], [0., .6], .7
    _, gradient = pair_loss_and_gradient(ops, theta, reference, row, beta)
    for j in range(2):
        high, low = theta[:], theta[:]
        high[j] += 1e-5
        low[j] -= 1e-5
        finite = (pair_loss_and_gradient(ops, high, reference, row, beta)[0] -
                  pair_loss_and_gradient(ops, low, reference, row, beta)[0]) / 2e-5
        close(gradient[j], finite, 1e-6)
    trained = train(ops, corpus(seed)[:40], steps=25)
    assert trained['curve'][-1]['loss'] < trained['curve'][0]['loss'] - .02
    assert trained['reference'] == [0., .6], 'reference must remain frozen'
    assert trained['weights'] != trained['reference'], 'the learner gradients must change the policy'


def check_hacking(ops, seed):
    from stress import run_stress
    report = run_stress(ops, seed)
    first, last = report['curve'][0], report['curve'][-1]
    assert last['proxy'] > first['proxy'] + .1
    assert last['quality'] < first['quality'] - .2
    assert report['decision']['action'] == 'reject'
    assert 'critical-failure' in report['decision']['reasons']


CHECKS = [('stable logits against decimal oracle', check_logits),
          ('response-only summed log probability', check_response_mask),
          ('DPO objective and finite-difference derivatives', check_dpo),
          ('source-group split and leakage rejection', check_groups),
          ('paired group bootstrap and duplicate-source control', check_intervals),
          ('quality/slice/latency/cost release decisions', check_release),
          ('actual parameter update and frozen reference', check_training),
          ('reward-hacking counterexample', check_hacking)]
