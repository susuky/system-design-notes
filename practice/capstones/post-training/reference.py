"""Readable standard-library implementation of the learner contracts."""
import math
import random


def log_softmax(logits):
    if not logits or any(not math.isfinite(x) for x in logits):
        raise ValueError('logits must be nonempty and finite')
    largest = max(logits)
    shifted = [x - largest for x in logits]
    normalizer = math.log(math.fsum(math.exp(x) for x in shifted))
    return [x - normalizer for x in shifted]


def sequence_logprob(logits, targets, response_mask):
    """Each row already predicts targets[t]; prompt/padding positions have mask 0."""
    if not (len(logits) == len(targets) == len(response_mask)):
        raise ValueError('sequence lengths differ')
    total = 0.0
    for values, target, mask in zip(logits, targets, response_mask):
        if mask not in (0, 1):
            raise ValueError('mask must contain 0 or 1')
        if not mask:
            continue
        if not isinstance(target, int) or not 0 <= target < len(values):
            raise ValueError('response target outside vocabulary')
        total += log_softmax(values)[target]
    return total


def dpo_loss_and_grad(chosen, rejected, ref_chosen, ref_rejected, beta):
    if beta <= 0 or any(not math.isfinite(x) for x in (chosen, rejected, ref_chosen, ref_rejected, beta)):
        raise ValueError('finite log probabilities and positive beta required')
    margin = beta * ((chosen - rejected) - (ref_chosen - ref_rejected))
    loss = max(-margin, 0.0) + math.log1p(math.exp(-abs(margin)))
    # d softplus(-margin) / d margin = -sigmoid(-margin).
    if margin >= 0:
        exp_neg = math.exp(-margin)
        probability_wrong = exp_neg / (1.0 + exp_neg)
    else:
        probability_wrong = 1.0 / (1.0 + math.exp(margin))
    chosen_grad = -beta * probability_wrong
    return {'loss': loss, 'margin': margin, 'chosen_grad': chosen_grad,
            'rejected_grad': -chosen_grad}


def split_groups(rows, seed):
    """Split whole source groups, stratified by slice, using 60/20/20 proportions."""
    grouped, strata = {}, {}
    for i, row in enumerate(rows):
        group, label = row['group'], row.get('slice', 'all')
        if group in strata and strata[group] != label:
            raise ValueError('one source group must have one slice')
        grouped.setdefault(group, []).append(i)
        strata[group] = label
    result = {'train': [], 'validation': [], 'test': []}
    rng = random.Random(seed)
    for label in sorted(set(strata.values())):
        groups = sorted(group for group in grouped if strata[group] == label)
        if len(groups) < 5:
            raise ValueError('at least five source groups per slice required')
        rng.shuffle(groups)
        train_end, validation_end = int(.6 * len(groups)), int(.8 * len(groups))
        for name, subset in [('train', groups[:train_end]),
                             ('validation', groups[train_end:validation_end]),
                             ('test', groups[validation_end:])]:
            result[name].extend(i for group in subset for i in grouped[group])
    return {name: sorted(indices) for name, indices in result.items()}


def paired_interval(baseline, candidate, groups, seed, samples=2000):
    """Equal source-group weight; positive delta means the candidate is better."""
    if not (len(baseline) == len(candidate) == len(groups)) or not baseline:
        raise ValueError('paired rows must have matching nonzero lengths')
    if not isinstance(samples, int) or samples < 100:
        raise ValueError('at least 100 bootstrap samples required')
    grouped = {}
    for old, new, group in zip(baseline, candidate, groups):
        if not math.isfinite(old) or not math.isfinite(new):
            raise ValueError('scores must be finite')
        grouped.setdefault(group, []).append(new - old)
    if len(grouped) < 2:
        raise ValueError('at least two independent source groups required')
    deltas = [math.fsum(grouped[g]) / len(grouped[g]) for g in sorted(grouped)]
    rng = random.Random(seed)
    draws = sorted(math.fsum(deltas[rng.randrange(len(deltas))] for _ in deltas) / len(deltas)
                   for _ in range(samples))
    def percentile(q):
        position = q * (len(draws) - 1)
        lo = int(position)
        fraction = position - lo
        return draws[lo] * (1 - fraction) + draws[min(lo + 1, len(draws) - 1)] * fraction
    return {'mean_delta': math.fsum(deltas) / len(deltas),
            'low': percentile(.025), 'high': percentile(.975),
            'groups': len(deltas), 'rows': len(groups), 'bootstrap_samples': samples}


def release_decision(report, policy):
    """Apply the published project policy; reasons have stable, documented order."""
    reasons, reject = [], False
    if report['critical_failures']:
        reasons.append('critical-failure')
        reject = True
    for label in sorted(policy['required_slices']):
        if label not in report['slices']:
            reasons.append('missing-slice:' + label)
        elif report['slices'][label]['mean_delta'] < -policy['max_slice_drop']:
            reasons.append('slice-regression:' + label)
            reject = True
        elif report['slices'][label]['low'] < -policy['max_slice_drop']:
            reasons.append('uncertain-slice:' + label)
    if report['overall']['low'] <= 0:
        reasons.append('uncertain-quality')
    if report['overall']['mean_delta'] < policy['min_gain']:
        reasons.append('small-gain')
    if report['p95_latency_ms'] > policy['max_p95_latency_ms']:
        reasons.append('latency')
    if report['cost_per_1k_requests'] > policy['max_cost_per_1k_requests']:
        reasons.append('cost')
    return {'action': 'reject' if reject else 'hold' if reasons else 'deploy', 'reasons': reasons}
