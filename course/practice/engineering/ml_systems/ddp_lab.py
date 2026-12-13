"""Real multi-process CPU DDP: compare every parameter with centralized SGD.

Uses Gloo and a temporary file rendezvous on Windows/Linux. Two ranks see
disjoint equal-sized batches. DDP's averaged gradient must equal global mean
loss differentiation. Run: python ddp_lab.py --world 2
"""
import argparse
import datetime
import json
import tempfile
import time
from pathlib import Path
import torch
import torch.distributed as dist
import torch.multiprocessing as mp
from torch.nn.parallel import DistributedDataParallel as DDP


def worker(rank, world, rendezvous, output, uneven):
    torch.set_num_threads(1)
    dist.init_process_group("gloo", init_method=rendezvous, rank=rank, world_size=world,
                            timeout=datetime.timedelta(seconds=60))
    try:
        torch.manual_seed(19)
        model = torch.nn.Linear(3, 1, bias=True)
        central = torch.nn.Linear(3, 1, bias=True)
        central.load_state_dict(model.state_dict())
        parallel = DDP(model)
        optimizer = torch.optim.SGD(parallel.parameters(), lr=0.05)
        central_optimizer = torch.optim.SGD(central.parameters(), lr=0.05)
        x = torch.arange(24, dtype=torch.float32).view(8, 3) / 24
        y = x @ torch.tensor([[0.3], [-0.7], [0.2]]) + 0.4
        if uneven:
            local_x, local_y = (x[:3], y[:3]) if rank == 0 else (x[3:], y[3:])
        else:
            local_x, local_y = x[rank::world], y[rank::world]
        losses = []
        for _ in range(12):
            optimizer.zero_grad(set_to_none=True)
            loss = (parallel(local_x) - local_y).square().mean()
            loss = loss * (world * len(local_x) / len(x))
            loss.backward()
            optimizer.step()
            central_optimizer.zero_grad(set_to_none=True)
            central_loss = (central(x) - y).square().mean()
            central_loss.backward()
            central_optimizer.step()
            losses.append(central_loss.item())
        actual = torch.cat([p.detach().flatten() for p in parallel.parameters()])
        expected = torch.cat([p.detach().flatten() for p in central.parameters()])
        max_error = (actual - expected).abs().max().item()
        if not torch.allclose(actual, expected, atol=2e-7, rtol=1e-6):
            raise AssertionError("DDP differs from centralized SGD: {}".format(max_error))
        gathered = [torch.zeros_like(actual) for _ in range(world)]
        dist.all_gather(gathered, actual)
        if any(not torch.equal(actual, other) for other in gathered):
            raise AssertionError("Ranks have diverged.")
        payload = torch.ones(262144, dtype=torch.float32)
        dist.barrier()
        start = time.perf_counter()
        dist.all_reduce(payload, op=dist.ReduceOp.SUM)
        seconds = time.perf_counter() - start
        if not torch.all(payload == world):
            raise AssertionError("All-reduce produced a wrong sum.")
        result = {"rank": rank, "world": world, "backend": "gloo",
                  "local_examples": len(local_x), "loss_weight": world * len(local_x) / len(x), "max_parameter_error": max_error,
                  "rank_parameters_equal": True, "initial_loss": losses[0], "final_loss": losses[-1],
                  "all_reduce_payload_bytes": payload.numel() * payload.element_size(),
                  "all_reduce_ms": seconds * 1000}
        Path(output, "rank-{}.json".format(rank)).write_text(json.dumps(result, indent=2), encoding="utf-8")
    finally:
        dist.destroy_process_group()


def run(world=2, output="runs/ddp", uneven=False):
    if world not in (2, 4):
        raise ValueError("Use 2 or 4 ranks for the eight-example equal-batch exercise.")
    if uneven and world != 2:
        raise ValueError("The uneven exercise uses two ranks with 3/5 examples.")
    target = Path(output).resolve()
    target.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="ml-ddp-") as directory:
        rendezvous = (Path(directory) / "rendezvous").as_uri()
        mp.spawn(worker, args=(world, rendezvous, str(target), uneven), nprocs=world, join=True)
    reports = [json.loads((target / "rank-{}.json".format(rank)).read_text(encoding="utf-8")) for rank in range(world)]
    print(json.dumps(reports, indent=2))
    return reports


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--world", type=int, choices=[2, 4], default=2)
    parser.add_argument("--output", default="runs/ddp")
    parser.add_argument("--uneven", action="store_true", help="use 3/5 examples with weighted local means")
    args = parser.parse_args()
    run(args.world, args.output, args.uneven)
