"""Train a byte-level causal language model on local paragraphs; resume exactly.

Blank lines separate documents. Entire documents stay in one split.
--steps is the TOTAL target step, including steps loaded from --resume.
Resume restores the original documents from the checkpoint; --corpus is used
only when starting a new training run.
"""
import argparse
import json
import math
from pathlib import Path
import random
import time
import torch
from torch.nn import functional as F
from tiny_transformer import TinyTransformer, seed_everything


def load_splits(path, context=32, seed=2026):
    text = Path(path).read_text(encoding="utf-8")
    # Deduplicate exact documents before splitting; keep text visible for inspection.
    documents = list(dict.fromkeys(part.strip() for part in text.split("\n\n") if part.strip()))
    documents = [part.encode("utf-8") for part in documents if len(part.encode("utf-8")) > context]
    if len(documents) < 10:
        raise ValueError("Use at least 10 distinct blank-line-separated paragraphs, each longer than context bytes.")
    ids = list(range(len(documents)))
    random.Random(seed).shuffle(ids)
    a, b = int(len(ids) * 0.6), int(len(ids) * 0.8)
    groups = {"train": ids[:a], "validation": ids[a:b], "test": ids[b:]}
    return {key: [documents[i] for i in group] for key, group in groups.items()}, groups


def make_batch(documents, generator, batch=16, context=32, device="cpu"):
    windows = []
    for _ in range(batch):
        index = int(torch.randint(len(documents), (1,), generator=generator))
        document = documents[index]
        start = int(torch.randint(len(document) - context, (1,), generator=generator))
        windows.append(list(document[start:start + context + 1]))
    values = torch.tensor(windows, dtype=torch.long, device=device)
    return values[:, :-1], values[:, 1:]


@torch.no_grad()
def evaluate_text(model, documents, context, device):
    model.eval()
    total_loss, tokens = 0.0, 0
    for document in documents:
        # Fixed non-overlapping target windows; no stochastic validation sampling.
        for start in range(0, len(document) - context, context):
            window = torch.tensor([list(document[start:start + context + 1])], device=device)
            x, y = window[:, :-1], window[:, 1:]
            logits = model(x)
            total_loss += F.cross_entropy(logits.reshape(-1, 256), y.reshape(-1), reduction="sum").item()
            tokens += y.numel()
    loss = total_loss / tokens
    return {"loss_nats_per_byte": loss, "bits_per_byte": loss / math.log(2), "scored_bytes": tokens}


def run(corpus="sample_corpus.txt", steps=120, seed=7, device="cpu", output="runs/text", resume=None, context=32):
    torch.set_num_threads(1)
    seed_everything(seed)
    state = torch.load(resume, map_location=device) if resume else None
    if state is not None:
        splits, ids = state["documents"], state["split_document_ids"]
        corpus, seed = state["corpus"], state["seed"]
    else:
        splits, ids = load_splits(corpus, context)
    model = TinyTransformer(width=48, heads=4, layers=2, vocab=256, context=context).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.003, weight_decay=0.01)
    generator = torch.Generator().manual_seed(seed + 1)
    completed = 0
    if state is not None:
        if state["config"] != model.config:
            raise ValueError("Use the checkpoint's context and model configuration.")
        model.load_state_dict(state["model"])
        optimizer.load_state_dict(state["optimizer"])
        generator.set_state(state["batch_rng"].cpu())
        completed = state["step"]
    initial = evaluate_text(model, splits["validation"], context, device)
    history, started = [], time.perf_counter()
    for step in range(completed, steps):
        model.train()
        x, y = make_batch(splits["train"], generator, context=context, device=device)
        optimizer.zero_grad(set_to_none=True)
        logits = model(x)
        loss = F.cross_entropy(logits.reshape(-1, 256), y.reshape(-1))
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        completed = step + 1
        if completed % 20 == 0 or completed == steps:
            history.append({"step": completed, "train_loss": loss.item(),
                            "validation": evaluate_text(model, splits["validation"], context, device)})
    if device == "cuda":
        torch.cuda.synchronize()
    target = Path(output)
    target.mkdir(parents=True, exist_ok=True)
    torch.save({"config": model.config, "model": model.state_dict(), "optimizer": optimizer.state_dict(),
                "step": completed, "batch_rng": generator.get_state(), "documents": splits,
                "split_document_ids": ids, "corpus": str(corpus), "seed": seed}, target / "checkpoint.pt")
    result = {"corpus": str(corpus), "seed": seed, "torch": torch.__version__, "device": device,
              "context_bytes": context, "completed_steps": completed, "split_document_ids": ids,
              "initial_validation": initial, "validation": evaluate_text(model, splits["validation"], context, device),
              "history": history, "seconds": time.perf_counter() - started,
              "checkpoint": str(target / "checkpoint.pt")}
    (target / "results.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    return model, result, splits["test"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus", default="sample_corpus.txt")
    parser.add_argument("--steps", type=int, default=120)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--context", type=int, default=32)
    parser.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    parser.add_argument("--output", default="runs/text")
    parser.add_argument("--resume")
    parser.add_argument("--evaluate-test", action="store_true", help="evaluate reserved test documents after choosing settings")
    args = parser.parse_args()
    if args.steps < 1 or args.context < 2:
        parser.error("Use positive steps and context >= 2.")
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("CUDA is unavailable; use --device cpu.")
    model, result, test_docs = run(args.corpus, args.steps, args.seed, args.device, args.output, args.resume, args.context)
    if args.evaluate_test:
        result["test"] = evaluate_text(model, test_docs, args.context, args.device)
        Path(args.output, "results.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
