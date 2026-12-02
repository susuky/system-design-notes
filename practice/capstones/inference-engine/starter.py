"""Copy to learner.py. Keep the signatures; complete one interface at a time."""
class PagedKV:
    def __init__(self, blocks, block_size, dim):
        raise NotImplementedError('Allocate a fixed page pool, free list and per-request block tables')
    def append(self, request, keys, values):
        raise NotImplementedError('Map logical token positions to physical blocks')
    def read(self, request):
        raise NotImplementedError('Return only valid positions for this request')
    def release(self, request):
        raise NotImplementedError('Return each owned block exactly once')

def decode_batch(queries, cache, requests):
    raise NotImplementedError('Gather pages and mask ragged sequence padding')

def choose_admissions(waiting, available_blocks, block_size):
    raise NotImplementedError('Admit requests whose maximum KV footprint fits')
