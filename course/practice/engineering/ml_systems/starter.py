"""Repair three deliberate bugs, then run check_exercises.py --solution starter."""
import math


def multiply_gradients(left, right, upstream):
    # Exercise 1: chain rule through multiplication. Fix both entries.
    return upstream, upstream


def causal_attention(scores, values):
    # Exercise 2: each row i can use columns 0..i. Fix masking and stable softmax.
    result = []
    for row in scores:
        weights = [math.exp(score) for score in row]
        total = sum(weights)
        result.append(sum(weight * value for weight, value in zip(weights, values)) / total)
    return result


def ring_bytes(gradient_bytes, world):
    # Exercise 3: count reduce-scatter AND all-gather traffic per rank.
    return gradient_bytes / world
