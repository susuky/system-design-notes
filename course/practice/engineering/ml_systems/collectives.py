"""Inspectable ring all-reduce simulation and an explicit latency/bandwidth model."""
import argparse
import json


def ring_allreduce(vectors):
    world = len(vectors)
    if world < 1 or not vectors[0] or any(len(v) != len(vectors[0]) for v in vectors):
        raise ValueError("Use nonempty equal-sized vectors.")
    if len(vectors[0]) % world:
        raise ValueError("For this exercise, vector length must be divisible by world size.")
    size = len(vectors[0]) // world
    blocks = [[list(v[c * size:(c + 1) * size]) for c in range(world)] for v in vectors]
    events = []
    for step in range(world - 1):
        sent = [(rank, (rank + 1) % world, (rank - step) % world,
                 list(blocks[rank][(rank - step) % world])) for rank in range(world)]
        for src, dst, chunk, values in sent:
            blocks[dst][chunk] = [a + b for a, b in zip(blocks[dst][chunk], values)]
            events.append({"phase": "reduce_scatter", "step": step, "from": src,
                           "to": dst, "chunk": chunk, "values": values})
    for step in range(world - 1):
        sent = [(rank, (rank + 1) % world, (rank + 1 - step) % world,
                 list(blocks[rank][(rank + 1 - step) % world])) for rank in range(world)]
        for src, dst, chunk, values in sent:
            blocks[dst][chunk] = values
            events.append({"phase": "all_gather", "step": step, "from": src,
                           "to": dst, "chunk": chunk, "values": values})
    return [[x for block in rank for x in block] for rank in blocks], events


def ring_cost(gradient_bytes, world, bandwidth_gbps, latency_us):
    if gradient_bytes < 0 or world < 1 or bandwidth_gbps <= 0 or latency_us < 0:
        raise ValueError("Invalid size, rank count, bandwidth or latency.")
    sent_bytes = 2 * (world - 1) / world * gradient_bytes
    latency_seconds = 2 * (world - 1) * latency_us / 1e6
    bandwidth_seconds = sent_bytes / (bandwidth_gbps * 1e9 / 8)
    return {"sent_bytes_per_rank": sent_bytes, "communication_ms": 1000 * (latency_seconds + bandwidth_seconds),
            "latency_ms": 1000 * latency_seconds, "bandwidth_ms": 1000 * bandwidth_seconds,
            "rounds": 2 * (world - 1)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--world", type=int, default=4)
    parser.add_argument("--gradient-mib", type=float, default=400)
    parser.add_argument("--bandwidth-gbps", type=float, default=100)
    parser.add_argument("--latency-us", type=float, default=5)
    args = parser.parse_args()
    result = ring_cost(args.gradient_mib * 1024 ** 2, args.world, args.bandwidth_gbps, args.latency_us)
    result["model"] = "ring; full-duplex links, no overlap, no contention"
    print(json.dumps(result, indent=2))
    if args.world <= 8:
        values, events = ring_allreduce([[float(rank + 1)] * (args.world * 2) for rank in range(args.world)])
        print(json.dumps({"sum_at_each_rank": values, "messages": events}, indent=2))
