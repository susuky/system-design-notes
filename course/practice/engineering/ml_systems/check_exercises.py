"""Behavioral checks for a learner's repairs. Exits nonzero until all cases pass."""
import argparse
import importlib
import math


def check(module):
    failures = []
    def attention_matches(scores, values, expected):
        actual = module.causal_attention(scores, values)
        return len(actual) == len(expected) and all(math.isclose(a, b) for a, b in zip(actual, expected))

    def attention_is_finite(scores, values):
        actual = module.causal_attention(scores, values)
        return len(actual) == len(scores) and all(math.isfinite(value) for value in actual)

    cases = [
        ("chain rule: negative input and upstream",
         lambda: module.multiply_gradients(-2, 3, 0.5) == (1.5, -1)),
        ("chain rule: zero branch", lambda: module.multiply_gradients(0, 7, 2) == (14, 0)),
        ("causal attention: future must not leak",
         lambda: attention_matches([[0, 100], [0, 0]], [2, 8], [2, 5])),
        ("softmax: large logits remain finite",
         lambda: attention_is_finite([[1000, 999], [1000, 999]], [2, 8])),
        ("ring: one rank sends zero", lambda: module.ring_bytes(1024, 1) == 0),
        ("ring: four ranks, 400 MiB", lambda: module.ring_bytes(400 * 1024 ** 2, 4) == 600 * 1024 ** 2),
    ]
    for label, case in cases:
        try:
            passed = bool(case())
        except Exception as error:
            passed = False
            label += " ({})".format(type(error).__name__)
        print(("PASS " if passed else "FAIL ") + label)
        if not passed:
            failures.append(label)
    return failures


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--solution", choices=["starter", "reference"], default="starter")
    args = parser.parse_args()
    failures = check(importlib.import_module(args.solution))
    raise SystemExit(1 if failures else 0)
