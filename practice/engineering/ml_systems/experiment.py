"""Paired-seed feature ablation with frozen train/validation/test records."""
import argparse
import json
import math
import random
import statistics
import time
from pathlib import Path
from autograd import Value, binary_cross_entropy


def dataset(seed=2026, size=320):
    rng = random.Random(seed)
    records = []
    for i in range(size):
        x, y = rng.uniform(-1, 1), rng.uniform(-1, 1)
        records.append({"id": i, "x": [x, y], "label": int(x * y > 0)})
    rng.shuffle(records)
    # Stable disjoint example IDs; optimizer seeds never change this split.
    return {"train": records[:192], "validation": records[192:256], "test": records[256:]}


def features(row, interaction=True):
    x, y = row["x"]
    return [x, y, x * y] if interaction else [x, y]


def evaluate(weights, records, interaction):
    losses, correct = [], 0
    for row in records:
        z = weights[-1] + sum(w * x for w, x in zip(weights, features(row, interaction)))
        losses.append(max(z, 0) + math.log1p(math.exp(-abs(z))) - row["label"] * z)
        correct += (z >= 0) == bool(row["label"])
    return {"loss": statistics.mean(losses), "accuracy": correct / len(records), "n": len(records)}


def train(records, seed=7, interaction=True, steps=180, learning_rate=0.6):
    init_rng = random.Random(seed)
    batch_rng = random.Random(seed + 1)
    weights = [Value(init_rng.uniform(-0.1, 0.1)) for _ in range(4 if interaction else 3)]
    history = []
    for step in range(steps):
        batch = batch_rng.sample(records, 24)
        loss = Value(0)
        for row in batch:
            z = sum((w * x for w, x in zip(weights, features(row, interaction))), weights[-1])
            loss = loss + binary_cross_entropy(z, row["label"])
        loss = loss / len(batch)
        loss.backward()
        for weight in weights:
            weight.data -= learning_rate * weight.grad
        if step == 0 or (step + 1) % 30 == 0 or step == steps - 1:
            history.append({"step": step + 1, "batch_loss": loss.data, "batch_ids": [row["id"] for row in batch]})
    return [w.data for w in weights], history


def run(seeds=(7, 11, 23, 31, 47), steps=180):
    splits, records, models = dataset(), [], {}
    for seed in seeds:
        for name, interaction in (("interaction", True), ("linear", False)):
            weights, history = train(splits["train"], seed, interaction, steps)
            models[(seed, name)] = weights
            records.append({"seed": seed, "variant": name, "history": history,
                            "validation": evaluate(weights, splits["validation"], interaction)})
    summary = {}
    for name in ("interaction", "linear"):
        losses = [r["validation"]["loss"] for r in records if r["variant"] == name]
        accuracies = [r["validation"]["accuracy"] for r in records if r["variant"] == name]
        summary[name] = {"validation_loss_mean": statistics.mean(losses),
                         "validation_loss_sd": statistics.stdev(losses) if len(losses) > 1 else 0,
                         "validation_accuracy_mean": statistics.mean(accuracies)}
    selected = min(summary, key=lambda name: summary[name]["validation_loss_mean"])
    paired = []
    for seed in seeds:
        a, b = [r for r in records if r["seed"] == seed]
        paired.append(b["validation"]["loss"] - a["validation"]["loss"])
    # Architecture is selected by validation, then test is opened once for that architecture.
    test = [evaluate(models[(seed, selected)], splits["test"], selected == "interaction") for seed in seeds]
    return {"hypothesis": "The x*y interaction lowers held-out XOR classification log loss.",
            "split_ids": {name: [r["id"] for r in rows] for name, rows in splits.items()},
            "steps": steps, "seeds": list(seeds), "runs": records, "summary": summary,
            "paired_loss_improvement": {"values": paired, "mean": statistics.mean(paired)},
            "selected_by_validation": selected,
            "selected_test": {"loss_mean": statistics.mean(r["loss"] for r in test),
                              "accuracy_mean": statistics.mean(r["accuracy"] for r in test),
                              "n_examples": len(splits["test"])}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--quick", action="store_true")
    parser.add_argument("--output", default="runs/ablation.json")
    args = parser.parse_args()
    start = time.perf_counter()
    report = run((7, 11) if args.quick else (7, 11, 23, 31, 47), 90 if args.quick else 180)
    report["wall_seconds"] = round(time.perf_counter() - start, 3)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("summary", "selected_by_validation", "selected_test", "wall_seconds")}, indent=2))
    print("Report:", output)
