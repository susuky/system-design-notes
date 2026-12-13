"""Implement these three interfaces in learner.py; engine.py supplies the runner."""
import math
import torch


class PagedKV:
    def __init__(self, blocks, block_size, dim):
        self.blocks, self.block_size, self.dim = blocks, block_size, dim
        self.keys = torch.zeros(blocks, block_size, dim, dtype=torch.float64)
        self.values = torch.zeros_like(self.keys)
        self.free_blocks = list(reversed(range(blocks)))
        self.tables, self.lengths = {}, {}

    def append(self, request, keys, values):
        if keys.shape != values.shape or keys.ndim != 2 or keys.shape[1] != self.dim:
            raise ValueError('Expected matching [tokens, dim] K/V tensors')
        length = self.lengths.get(request, 0)
        table = self.tables.get(request, [])
        needed = math.ceil((length + len(keys)) / self.block_size) - len(table)
        if needed > len(self.free_blocks):
            raise MemoryError('KV block budget exhausted')
        table = self.tables.setdefault(request, [])
        table.extend(self.free_blocks.pop() for _ in range(needed))
        for offset, (key, value) in enumerate(zip(keys, values), length):
            block = table[offset // self.block_size]
            slot = offset % self.block_size
            self.keys[block, slot] = key
            self.values[block, slot] = value
        self.lengths[request] = length + len(keys)

    def read(self, request):
        length = self.lengths[request]
        table = self.tables[request]
        return (self.keys[table].reshape(-1, self.dim)[:length],
                self.values[table].reshape(-1, self.dim)[:length])

    def release(self, request):
        for block in self.tables.pop(request, []):
            self.keys[block].zero_()
            self.values[block].zero_()
            self.free_blocks.append(block)
        self.lengths.pop(request, None)


def decode_batch(queries, cache, requests):
    """One query/request; gather ragged pages and mask each request's padding."""
    pairs = [cache.read(request) for request in requests]
    maximum = max(len(k) for k, _ in pairs)
    keys = torch.zeros(len(requests), maximum, cache.dim, dtype=queries.dtype)
    values = torch.zeros_like(keys)
    valid = torch.zeros(len(requests), maximum, dtype=torch.bool)
    for row, (k, v) in enumerate(pairs):
        keys[row, :len(k)], values[row, :len(v)] = k, v
        valid[row, :len(k)] = True
    scores = torch.einsum('bd,btd->bt', queries, keys) / math.sqrt(cache.dim)
    scores.masked_fill_(~valid, -torch.inf)
    return torch.einsum('bt,btd->bd', scores.softmax(-1), values)


def choose_admissions(waiting, available_blocks, block_size):
    """Reserve the maximum cache extent of each request before admission."""
    chosen = []
    for request in waiting:
        needed = math.ceil((len(request['prompt']) + max(0, request['max_new'] - 1)) / block_size)
        if needed <= available_blocks:
            chosen.append(request['id'])
            available_blocks -= needed
    return chosen
