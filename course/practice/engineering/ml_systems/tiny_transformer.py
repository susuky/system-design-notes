"""A tiny causal Transformer learns alternating-token sequences on held-out pairs.

Python 3.9+, torch >= 2.0. Run --help for CPU/CUDA and ablation commands.
The first next-token target is excluded: one token cannot reveal its partner.
"""
import argparse
import json
import math
import random
import statistics
import time
from pathlib import Path

import torch
from torch import nn
from torch.nn import functional as F

VOCAB = 17
LENGTH = 12


def seed_everything(seed):
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def split_pairs(seed=2026):
    # Keep both (a,b) and (b,a) in ONE split to prevent reversed-pair leakage.
    groups = [(a, b) for a in range(VOCAB) for b in range(a + 1, VOCAB)]
    random.Random(seed).shuffle(groups)
    chunks = {"train": groups[:96], "validation": groups[96:116], "test": groups[116:]}
    return {name: [(a, b) for a, b in rows for a, b in ((a, b), (b, a))]
            for name, rows in chunks.items()}


def batch_for(pairs, device="cpu"):
    full = torch.tensor([[a if i % 2 == 0 else b for i in range(LENGTH + 1)]
                         for a, b in pairs], dtype=torch.long, device=device)
    return full[:, :-1], full[:, 1:]


class Attention(nn.Module):
    def __init__(self, width=32, heads=4, backend="manual"):
        super().__init__()
        if width % heads:
            raise ValueError("width must be divisible by heads")
        self.width, self.heads, self.backend = width, heads, backend
        self.qkv = nn.Linear(width, 3 * width, bias=False)
        self.output = nn.Linear(width, width, bias=False)

    def forward(self, x):
        batch, length, width = x.shape
        q, k, v = self.qkv(x).chunk(3, dim=-1)
        def heads(t):
            return t.view(batch, length, self.heads, width // self.heads).transpose(1, 2)
        q, k, v = map(heads, (q, k, v))
        if self.backend == "sdpa":
            out = F.scaled_dot_product_attention(q, k, v, is_causal=True, dropout_p=0.0)
        else:
            scores = q @ k.transpose(-2, -1) / math.sqrt(width // self.heads)
            future = torch.ones(length, length, device=x.device, dtype=torch.bool).triu(1)
            weights = scores.masked_fill(future, float("-inf")).softmax(dim=-1)
            out = weights @ v
        return self.output(out.transpose(1, 2).contiguous().view(batch, length, width))


class Block(nn.Module):
    def __init__(self, width, heads, backend, attention):
        super().__init__()
        self.norm1, self.norm2 = nn.LayerNorm(width), nn.LayerNorm(width)
        self.attention = Attention(width, heads, backend) if attention else None
        self.ffn = nn.Sequential(nn.Linear(width, 4 * width), nn.GELU(), nn.Linear(4 * width, width))

    def forward(self, x):
        if self.attention is not None:
            x = x + self.attention(self.norm1(x))
        return x + self.ffn(self.norm2(x))


class TinyTransformer(nn.Module):
    def __init__(self, width=32, heads=4, layers=2, backend="manual", attention=True, vocab=VOCAB, context=LENGTH):
        super().__init__()
        self.config = dict(width=width, heads=heads, layers=layers, backend=backend, attention=attention, vocab=vocab, context=context)
        self.tokens, self.positions = nn.Embedding(vocab, width), nn.Embedding(context, width)
        self.blocks = nn.Sequential(*[Block(width, heads, backend, attention) for _ in range(layers)])
        self.norm, self.lm_head = nn.LayerNorm(width), nn.Linear(width, vocab)

    def forward(self, tokens):
        positions = torch.arange(tokens.shape[1], device=tokens.device)
        x = self.tokens(tokens) + self.positions(positions)
        return self.lm_head(self.norm(self.blocks(x)))


def loss_for(logits, targets):
    # Position zero has no evidence of the second token. Score positions 1..T-1.
    return F.cross_entropy(logits[:, 1:].reshape(-1, logits.shape[-1]), targets[:, 1:].reshape(-1))


@torch.no_grad()
def evaluate(model, pairs, device):
    model.eval()
    x, y = batch_for(pairs, device)
    logits = model(x)
    return {"loss": loss_for(logits, y).item(),
            "accuracy": (logits[:, 1:].argmax(-1) == y[:, 1:]).float().mean().item(),
            "tokens": int(y[:, 1:].numel())}


def train(seed=7, steps=180, device="cpu", attention=True, backend="manual"):
    seed_everything(seed)
    # Small CPU kernels are faster and more repeatable with one worker thread.
    torch.set_num_threads(1)
    splits = split_pairs()
    x, y = batch_for(splits["train"], device)
    model = TinyTransformer(attention=attention, backend=backend).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.003, weight_decay=0.01)
    generator = torch.Generator(device="cpu").manual_seed(seed + 1)
    initial = evaluate(model, splits["validation"], device)
    history, start = [], time.perf_counter()
    for step in range(steps):
        model.train()
        ids = torch.randint(len(x), (32,), generator=generator).to(device)
        optimizer.zero_grad(set_to_none=True)
        loss = loss_for(model(x[ids]), y[ids])
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step == 0 or (step + 1) % 30 == 0 or step == steps - 1:
            history.append({"step": step + 1, "train_loss": loss.item(),
                            "validation": evaluate(model, splits["validation"], device)})
    if device.startswith("cuda"):
        torch.cuda.synchronize()
    result = {"seed": seed, "steps": steps, "device": device, "torch": torch.__version__,
              "config": model.config, "initial_validation": initial,
              "validation": evaluate(model, splits["validation"], device), "history": history,
              "seconds": time.perf_counter() - start,
              "parameters": sum(p.numel() for p in model.parameters()),
              "split_pair_counts": {k: len(v) for k, v in splits.items()}}
    return model, result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--device", default="cpu", choices=["cpu", "cuda"])
    parser.add_argument("--steps", type=int, default=180)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--backend", choices=["manual", "sdpa"], default="manual")
    parser.add_argument("--ablate", action="store_true", help="paired seeds 7,11,23; remove attention")
    parser.add_argument("--output", default="runs/transformer")
    args = parser.parse_args()
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("CUDA is unavailable; use --device cpu.")
    if args.steps < 1:
        parser.error("--steps must be positive")
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    reports, models = [], {}
    seeds = (7, 11, 23) if args.ablate else (args.seed,)
    variants = (True, False) if args.ablate else (True,)
    for seed in seeds:
        for attention in variants:
            model, report = train(seed, args.steps, args.device, attention, args.backend)
            name = "attention" if attention else "no_attention"
            report["variant"] = name
            reports.append(report)
            models[(seed, name)] = model
            print(json.dumps({k: report[k] for k in ("seed", "variant", "validation", "seconds")}))
    names = ["attention", "no_attention"] if args.ablate else ["attention"]
    selected = min(names, key=lambda name: statistics.mean(r["validation"]["loss"] for r in reports if r["variant"] == name))
    tests = [evaluate(models[(seed, selected)], split_pairs()["test"], args.device) for seed in seeds]
    model = models[(seeds[0], selected)]
    torch.save({"config": model.config, "state_dict": model.state_dict()},
               output / "model.pt")
    payload = {"runs": reports, "selected_by_validation": selected,
               "selected_test": tests, "scored_positions": "1..11"}
    (output / "results.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print("Selected:", selected, "test:", tests)
    print("Saved:", output / "results.json", output / "model.pt")


if __name__ == "__main__":
    main()
