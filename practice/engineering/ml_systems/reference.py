"""Reference for the three starter exercises; compare after your own attempt."""
import math


def multiply_gradients(left, right, upstream):
    return right * upstream, left * upstream


def causal_attention(scores, values):
    result = []
    for i, row in enumerate(scores):
        prefix = row[:i + 1]
        maximum = max(prefix)
        weights = [math.exp(score - maximum) for score in prefix]
        total = sum(weights)
        result.append(sum(weight * value for weight, value in zip(weights, values[:i + 1])) / total)
    return result


def ring_bytes(gradient_bytes, world):
    return 2 * (world - 1) / world * gradient_bytes
