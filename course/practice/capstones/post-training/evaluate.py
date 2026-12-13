"""Evaluate a real imported learner module on newly generated numeric cases."""
import argparse
from datetime import datetime, timezone
import importlib
import json
from pathlib import Path
from checks import CHECKS


def evaluate(module='starter', seed=173):
    ops = importlib.import_module(module)
    checks = []
    for name, check in CHECKS:
        try:
            check(ops, seed)
            checks.append({'name': name, 'passed': True})
        except Exception as error:
            checks.append({'name': name, 'passed': False,
                           'detail': type(error).__name__ + ': ' + str(error)})
    return {'format': 'course-capstone-result', 'version': 1, 'course': 'sd',
            'project': 'post-training', 'stage': 'implementation', 'implementation': module,
            'seed': seed, 'generatedAt': datetime.now(timezone.utc).isoformat(),
            'checks': checks, 'passed': all(row['passed'] for row in checks)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--module', default='starter')
    parser.add_argument('--seed', type=int, default=173)
    parser.add_argument('--report')
    args = parser.parse_args()
    result = evaluate(args.module, args.seed)
    text = json.dumps(result, ensure_ascii=False, indent=2)
    print(text)
    if args.report:
        Path(args.report).write_text(text + '\n', encoding='utf-8')
    raise SystemExit(0 if result['passed'] else 1)
