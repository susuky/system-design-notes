"""Train a finite-completion log-linear policy with the actual DPO objective."""
import math


def policy_logs(ops, theta, row):
    features = [row['chosen_features'], row['rejected_features']]
    return ops.log_softmax([math.fsum(w * f for w, f in zip(theta, vector)) for vector in features])


def pair_loss_and_gradient(ops, theta, frozen_reference, row, beta):
    logs = policy_logs(ops, theta, row)
    refs = policy_logs(ops, frozen_reference, row)
    result = ops.dpo_loss_and_grad(logs[0], logs[1], refs[0], refs[1], beta)
    probabilities = [math.exp(x) for x in logs]
    features = [row['chosen_features'], row['rejected_features']]
    expected = [sum(p * vector[j] for p, vector in zip(probabilities, features)) for j in range(len(theta))]
    gradient = [result['chosen_grad'] * (features[0][j] - expected[j]) +
                result['rejected_grad'] * (features[1][j] - expected[j]) for j in range(len(theta))]
    return result['loss'], gradient


def train(ops, rows, beta=.5, steps=100, learning_rate=.15, reference=(0.0, .6)):
    if not rows or steps < 1 or learning_rate <= 0:
        raise ValueError('training requires rows, steps and positive learning rate')
    frozen_reference = tuple(reference)
    theta, curve = list(reference), []
    for step in range(steps):
        total, gradient = 0.0, [0.0] * len(theta)
        for row in rows:
            loss, grad = pair_loss_and_gradient(ops, theta, frozen_reference, row, beta)
            total += loss
            gradient = [a + b for a, b in zip(gradient, grad)]
        curve.append({'step': step, 'loss': total / len(rows)})
        theta = [w - learning_rate * g / len(rows) for w, g in zip(theta, gradient)]
        if any(not math.isfinite(x) for x in theta):
            raise ArithmeticError('non-finite policy weight at step ' + str(step))
    return {'weights': theta, 'reference': list(frozen_reference), 'curve': curve}


def scores(ops, theta, rows):
    # Chosen has utility 1, rejected has utility 0; exact expected utility.
    return [math.exp(policy_logs(ops, theta, row)[0]) for row in rows]


def evaluate_policy(ops, theta, reference, rows, seed, samples=2000):
    base, candidate = scores(ops, reference, rows), scores(ops, theta, rows)
    groups = [row['group'] for row in rows]
    overall = ops.paired_interval(base, candidate, groups, seed, samples)
    slices = {}
    for label in sorted(set(row['slice'] for row in rows)):
        indices = [i for i, row in enumerate(rows) if row['slice'] == label]
        slices[label] = ops.paired_interval([base[i] for i in indices], [candidate[i] for i in indices],
                                            [groups[i] for i in indices], seed, samples)
    tokens = [p * row['chosen_tokens'] + (1 - p) * row['rejected_tokens']
              for p, row in zip(candidate, rows)]
    # Explicit educational cost model; these are computed estimates, not measured GPU latency.
    latency = sorted(15 + 1.5 * count for count in tokens)
    p95 = latency[math.ceil(.95 * len(latency)) - 1]
    failures = sum(bool(row.get('critical')) and probability < .5 for row, probability in zip(rows, candidate))
    return {'overall': overall, 'slices': slices, 'critical_failures': failures,
            'p95_latency_ms': p95, 'cost_per_1k_requests': sum(tokens) / len(tokens) * 4 / 1000,
            'cost_model': {'latency_ms': '15 + 1.5 * expected_output_tokens',
                           'usd_per_million_output_tokens': 4.0,
                           'kind': 'educational-assumption'},
            'pairs': [{'id': row['id'], 'group': row['group'], 'slice': row['slice'],
                       'baseline': old, 'candidate': new} for row, old, new in zip(rows, base, candidate)]}


POLICY = {'min_gain': .02, 'max_slice_drop': .05, 'max_p95_latency_ms': 120.0,
          'max_cost_per_1k_requests': .25, 'required_slices': ['factual', 'reasoning', 'safety']}
