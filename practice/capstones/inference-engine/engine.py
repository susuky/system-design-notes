import math
import time
import torch
from model import TinyCausalModel


def serve(ops, requests, seed=17, blocks=24, block_size=4):
    """Token-step continuous batching with real tensor computation and measured timing."""
    torch.set_num_threads(1)
    model = TinyCausalModel(seed)
    cache = ops.PagedKV(blocks, block_size, model.dim)
    source = sorted([dict(r) for r in requests], key=lambda r: r.get('arrival', 0))
    if len({r['id'] for r in source}) != len(source):
        raise ValueError('Request ids must be unique')
    active, waiting, result, trace = {}, [], {}, []
    reserved, tick = 0, 0
    start = time.perf_counter()
    timing = {'prefill_ms': 0., 'decode_ms': 0., 'max_active': 0, 'max_used_blocks': 0}
    def finish(rid, reason):
        nonlocal reserved
        row = active.pop(rid)
        reserved -= row['blocks']
        cache.release(rid)
        times = row['times']
        result[rid] = {'tokens': row['tokens'], 'reason': reason, 'admitted_tick': row['admitted'], 'finished_tick': tick,
                       'ttft_ms': (times[0] - row['arrived']) * 1000 if times else None,
                       'tpot_ms': [(b-a)*1000 for a,b in zip(times,times[1:])]}
    while source or waiting or active:
        while source and source[0].get('arrival', 0) <= tick:
            request = source.pop(0)
            request['_arrived'] = time.perf_counter()
            required = math.ceil((len(request['prompt']) + max(0, request['max_new']-1)) / block_size)
            if not request['prompt'] or request['max_new'] < 0:
                raise ValueError('Use a nonempty prompt and nonnegative max_new')
            if required > blocks:
                result[request['id']] = {'tokens': [], 'reason': 'over-budget', 'finished_tick': tick}
            else:
                waiting.append(request)
        for rid, row in list(active.items()):
            if row['request'].get('cancel_at', math.inf) <= tick:
                finish(rid, 'cancelled')
        for request in waiting[:]:
            if request.get('cancel_at', math.inf) <= tick:
                waiting.remove(request)
                result[request['id']] = {'tokens': [], 'reason': 'cancelled', 'finished_tick': tick}
        selected = ops.choose_admissions(waiting, blocks-reserved, block_size)
        if not active and waiting and not any(r['id'] in selected for r in waiting):
            raise ValueError('Scheduler made no progress: admit a waiting request when the engine is idle and its KV reservation fits')
        for request in waiting[:]:
            if request['id'] not in selected:
                continue
            waiting.remove(request)
            rid = request['id']
            size = math.ceil((len(request['prompt']) + max(0, request['max_new']-1)) / block_size)
            active[rid] = {'request': request, 'blocks': size, 'tokens': [], 'times': [],
                           'arrived': request['_arrived'], 'admitted': tick, 'query': None}
            reserved += size
            if request['max_new'] == 0:
                finish(rid, 'length')
                continue
            before = time.perf_counter()
            query, key, value = model.project(request['prompt'])
            cache.append(rid, key, value)
            active[rid]['query'] = query[-1]
            timing['prefill_ms'] += (time.perf_counter()-before)*1000
        ids = list(active)
        if ids:
            before = time.perf_counter()
            for rid in ids:
                row = active[rid]
                if row['tokens']:
                    q,k,v = model.project([row['tokens'][-1]])
                    cache.append(rid,k,v)
                    row['query'] = q[-1]
            queries = torch.stack([active[rid]['query'] for rid in ids])
            logits = ops.decode_batch(queries,cache,ids) @ model.head
            timing['decode_ms'] += (time.perf_counter()-before)*1000
            trace.append({'tick':tick,'active':ids[:], 'used_blocks': blocks-len(cache.free_blocks), 'reserved_blocks': reserved})
            timing['max_active'] = max(timing['max_active'],len(ids))
            timing['max_used_blocks'] = max(timing['max_used_blocks'],blocks-len(cache.free_blocks))
            for rid,token in zip(ids,logits.argmax(-1).tolist()):
                row = active[rid]
                row['tokens'].append(token)
                row['times'].append(time.perf_counter())
                if token == row['request'].get('eos'):
                    finish(rid,'eos')
                elif len(row['tokens']) >= row['request']['max_new']:
                    finish(rid,'length')
        tick += 1
    timing['elapsed_ms'] = (time.perf_counter()-start)*1000
    timing['tokens'] = sum(len(r['tokens']) for r in result.values())
    timing['tokens_per_second'] = timing['tokens']/(timing['elapsed_ms']/1000)
    timing['free_blocks_at_end'] = len(cache.free_blocks)
    timing['allocated_bytes'] = 2*blocks*block_size*model.dim*8
    return {'requests':result,'trace':trace,'metrics':timing}
