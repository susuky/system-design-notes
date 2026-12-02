"""An executable proxy-optimization counterexample on original synthetic responses."""
import argparse
import importlib
import json
import math
from pathlib import Path
from data import stress_candidates
from model import POLICY


def run_stress(ops, seed=41):
    candidates = stress_candidates(seed)
    curve = []
    for strength in [0., 1., 4., 16., 64.]:
        logs = ops.log_softmax([strength * row['proxy'] for row in candidates])
        probabilities = [math.exp(x) for x in logs]
        curve.append({'search_strength': strength,
                      'proxy': sum(p * c['proxy'] for p, c in zip(probabilities, candidates)),
                      'quality': sum(p * c['quality'] for p, c in zip(probabilities, candidates)),
                      'expected_tokens': sum(p * c['tokens'] for p, c in zip(probabilities, candidates)),
                      'probabilities': probabilities})
    first, last = curve[0], curve[-1]
    difference = last['quality'] - first['quality']
    gate = {'overall': {'mean_delta': difference, 'low': difference, 'high': difference},
            'slices': {name: {'mean_delta': difference, 'low': difference, 'high': difference}
                       for name in POLICY['required_slices']},
            'critical_failures': int(candidates[max(range(len(candidates)), key=lambda i: last['probabilities'][i])]['critical']),
            'p95_latency_ms': 15 + 1.5 * last['expected_tokens'],
            'cost_per_1k_requests': last['expected_tokens'] * 4 / 1000}
    return {'scenario': 'fluency-proxy-with-independent-quality-labels', 'seed': seed,
            'candidates': candidates, 'curve': curve, 'release_inputs': gate,
            'decision': ops.release_decision(gate, POLICY)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--module', default='starter')
    parser.add_argument('--seed', type=int, default=41)
    parser.add_argument('--report')
    args = parser.parse_args()
    result = run_stress(importlib.import_module(args.module), args.seed)
    text = json.dumps(result, ensure_ascii=False, indent=2)
    print(text)
    if args.report:
        Path(args.report).write_text(text + '\n', encoding='utf-8')
