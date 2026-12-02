"""Profile real Transformer forward/backward/optimizer operators on CPU or CUDA."""
import argparse
import json
import statistics
import time
from pathlib import Path
import torch
from torch.profiler import ProfilerActivity, profile, record_function
from tiny_transformer import TinyTransformer, batch_for, split_pairs, loss_for, seed_everything


def measure(device="cpu", batch_size=32, steps=12, backend="manual", output="runs/profile"):
    seed_everything(7)
    torch.set_num_threads(1)
    model = TinyTransformer(backend=backend).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.003)
    pairs = split_pairs()["train"]
    x, y = batch_for([pairs[i % len(pairs)] for i in range(batch_size)], device)
    def synchronize():
        if device == "cuda":
            torch.cuda.synchronize()
    def step():
        optimizer.zero_grad(set_to_none=True)
        with record_function("forward"):
            loss = loss_for(model(x), y)
        with record_function("backward"):
            loss.backward()
        with record_function("optimizer"):
            optimizer.step()
    for _ in range(5):
        step()
    synchronize()
    if device == "cuda":
        torch.cuda.reset_peak_memory_stats()
    samples = []
    for _ in range(steps):
        synchronize()
        start = time.perf_counter()
        step()
        synchronize()
        samples.append((time.perf_counter() - start) * 1000)
    activities = [ProfilerActivity.CPU]
    if device == "cuda":
        activities.append(ProfilerActivity.CUDA)
    with profile(activities=activities, record_shapes=True, profile_memory=True) as prof:
        for _ in range(3):
            step()
        synchronize()
    target = Path(output)
    target.mkdir(parents=True, exist_ok=True)
    prof.export_chrome_trace(str(target / "trace.json"))
    table = prof.key_averages().table(
        sort_by="self_cuda_time_total" if device == "cuda" else "self_cpu_time_total", row_limit=15)
    (target / "operators.txt").write_text(table, encoding="utf-8")
    median = statistics.median(samples)
    result = {"device": device, "backend": backend, "batch_size": batch_size, "steps": steps,
              "median_step_ms": median, "min_step_ms": min(samples), "max_step_ms": max(samples),
              "tokens_per_second": batch_size * 11 * 1000 / median,
              "peak_allocated_bytes": torch.cuda.max_memory_allocated() if device == "cuda" else None,
              "torch": torch.__version__, "samples_ms": samples}
    (target / "summary.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(table)
    print(json.dumps(result, indent=2))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--device", default="cpu", choices=["cpu", "cuda"])
    parser.add_argument("--batch", type=int, default=32)
    parser.add_argument("--steps", type=int, default=12)
    parser.add_argument("--backend", default="manual", choices=["manual", "sdpa"])
    parser.add_argument("--output", default="runs/profile")
    args = parser.parse_args()
    if args.batch < 1 or args.steps < 1:
        parser.error("--batch and --steps must be positive")
    if args.device == "cuda" and not torch.cuda.is_available():
        parser.error("CUDA is unavailable; use --device cpu.")
    measure(args.device, args.batch, args.steps, args.backend, args.output)
