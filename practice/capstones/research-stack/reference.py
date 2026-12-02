"""Learner-sized primitives used by the complete Transformer training program."""
from collections import Counter
import random
import math
import torch


def group_split(documents, seed):
    groups = sorted({row["group"] for row in documents})
    parent = {group: group for group in groups}
    def root(group):
        while parent[group] != group:
            group = parent[group]
        return group
    seen = {}
    for row in documents:
        normalized = " ".join(row["text"].split())
        if normalized in seen:
            parent[root(row["group"])] = root(seen[normalized])
        seen[normalized] = row["group"]
    components = {}
    for i, row in enumerate(documents):
        components.setdefault(root(row["group"]), []).append(i)
    ordered = sorted(components)
    if len(ordered) < 3:
        raise ValueError("Need at least three independent source groups.")
    random.Random(seed).shuffle(ordered)
    train_end = max(1, int(len(ordered) * .6))
    validation_end = min(len(ordered) - 1, max(train_end + 1, int(len(ordered) * .8)))
    return {name: [index for group in chunk for index in components[group]]
            for name, chunk in (("train", ordered[:train_end]),
                                ("validation", ordered[train_end:validation_end]),
                                ("test", ordered[validation_end:]))}


def _merge(tokens, pair, replacement):
    result, index = [], 0
    while index < len(tokens):
        if index + 1 < len(tokens) and (tokens[index], tokens[index + 1]) == pair:
            result.append(replacement)
            index += 2
        else:
            result.append(tokens[index])
            index += 1
    return result


def train_bpe(texts, count):
    corpus = [list(text.encode("utf-8")) for text in texts]
    merges = []
    for _ in range(count):
        frequencies = Counter(pair for row in corpus for pair in zip(row, row[1:]))
        if not frequencies:
            break
        pair = min(frequencies, key=lambda item: (-frequencies[item], item))
        replacement = 256 + len(merges)
        merges.append(pair)
        corpus = [_merge(row, pair, replacement) for row in corpus]
    return merges


def encode(text, merges):
    tokens = list(text.encode("utf-8"))
    for i, pair in enumerate(merges):
        tokens = _merge(tokens, tuple(pair), 256 + i)
    return tokens


def decode(tokens, merges):
    vocabulary = {i: bytes([i]) for i in range(256)}
    for i, (left, right) in enumerate(merges):
        vocabulary[256 + i] = vocabulary[left] + vocabulary[right]
    return b"".join(vocabulary[token] for token in tokens).decode("utf-8")


def layer_norm(x, weight, bias, epsilon=1e-5):
    centered = x - x.mean(dim=-1, keepdim=True)
    variance = centered.square().mean(dim=-1, keepdim=True)
    return centered * torch.rsqrt(variance + epsilon) * weight + bias


def causal_attention(q, k, v, offset=0):
    scores = q @ k.transpose(-2, -1) / math.sqrt(q.shape[-1])
    visible = torch.arange(k.shape[-2], device=q.device)[None, :] <= (
        torch.arange(q.shape[-2], device=q.device)[:, None] + offset)
    weights = scores.masked_fill(~visible, float("-inf")).softmax(dim=-1)
    return weights @ v


def masked_loss(logits, targets, mask):
    log_probabilities = logits.log_softmax(dim=-1)
    losses = -log_probabilities.gather(-1, targets.unsqueeze(-1)).squeeze(-1)
    return (losses * mask).sum() / mask.sum().clamp(min=1)


@torch.no_grad()
def adamw_step(parameters, state, lr=.003, betas=(.9, .999), epsilon=1e-8, decay=.01):
    beta1, beta2 = betas
    for i, parameter in enumerate(parameters):
        if parameter.grad is None:
            continue
        item = state.setdefault(i, {"step": 0, "m": torch.zeros_like(parameter), "v": torch.zeros_like(parameter)})
        item["step"] += 1
        item["m"].mul_(beta1).add_(parameter.grad, alpha=1-beta1)
        item["v"].mul_(beta2).addcmul_(parameter.grad, parameter.grad, value=1-beta2)
        corrected_m = item["m"] / (1-beta1**item["step"])
        corrected_v = item["v"] / (1-beta2**item["step"])
        parameter.mul_(1-lr*decay)
        parameter.addcdiv_(corrected_m, corrected_v.sqrt().add_(epsilon), value=-lr)


def ddp_loss_scale(local_tokens, total_tokens, world):
    if total_tokens <= 0:
        return 0.0
    return world * local_tokens / total_tokens
