import math
import torch
from engine import serve
from model import TinyCausalModel


def page_mapping(ops, seed):
    generator=torch.Generator().manual_seed(seed)
    cache=ops.PagedKV(6,3,5)
    saved={}
    for rid,n in [('tenant-a',5),('tenant-b',4)]:
        k,v=[torch.randn(n,5,generator=generator,dtype=torch.float64) for _ in range(2)]
        cache.append(rid,k[:2],v[:2]);cache.append(rid,k[2:],v[2:]);saved[rid]=(k,v)
        actual=cache.read(rid)
        for a,b in zip(actual,saved[rid]):torch.testing.assert_close(a,b)
    cache.release('tenant-a')
    for a,b in zip(cache.read('tenant-b'),saved['tenant-b']):torch.testing.assert_close(a,b)
    k=torch.ones(7,5,dtype=torch.float64)*99;cache.append('tenant-c',k,-k)
    torch.testing.assert_close(cache.read('tenant-c')[0],k)
    assert not(set(cache.tables['tenant-b']) & set(cache.tables['tenant-c']))
    cache.release('tenant-b');cache.release('tenant-c');assert len(set(cache.free_blocks))==6


def ragged_attention(ops,seed):
    model=TinyCausalModel(seed);cache=ops.PagedKV(20,3,model.dim);queries=[];expected=[]
    for i,tokens in enumerate([[1],[2,3,4,5,6],[7,8,9]]):
        q,k,v=model.project(tokens);cache.append(str(i),k,v);queries.append(q[-1]);expected.append(model.full_logits(tokens)[-1])
    actual=ops.decode_batch(torch.stack(queries),cache,['0','1','2']) @ model.head
    torch.testing.assert_close(actual,torch.stack(expected),rtol=1e-9,atol=1e-9)


def continuous_parity(ops,seed):
    requests=[{'id':'long','prompt':[1,2,3],'max_new':8},{'id':'short','prompt':[2],'max_new':2},
              {'id':'late','prompt':[4,5],'max_new':4,'arrival':2}]
    result=serve(ops,requests,seed,blocks=8,block_size=3)
    model=TinyCausalModel(seed)
    for request in requests:assert result['requests'][request['id']]['tokens']==model.generate(request['prompt'],request['max_new'])
    assert any('long' in t['active'] and 'late' in t['active'] for t in result['trace'])
    assert result['metrics']['free_blocks_at_end']==8
    return result['metrics']


def lifetime(ops,seed):
    model=TinyCausalModel(seed);eos=model.generate([3,8],1)[0]
    requests=[{'id':'eos','prompt':[3,8],'max_new':7,'eos':eos},
              {'id':'cancel','prompt':[1,2],'max_new':9,'cancel_at':2},
              {'id':'queued','prompt':[2,4,6],'max_new':3},
              {'id':'large','prompt':[1]*40,'max_new':3},
              {'id':'empty-generation','prompt':[1],'max_new':0}]
    result=serve(ops,requests,seed,blocks=5,block_size=3)
    assert result['requests']['eos']['reason']=='eos'
    assert len(result['requests']['eos']['tokens'])==1
    assert result['requests']['cancel']['reason']=='cancelled'
    assert result['requests']['large']['reason']=='over-budget'
    assert result['requests']['empty-generation']['tokens']==[]
    assert result['requests']['queued']['tokens']==model.generate([2,4,6],3)
    assert max(t['used_blocks'] for t in result['trace'])<=5
    assert result['metrics']['free_blocks_at_end']==5


def allocation_failure(ops,seed):
    cache=ops.PagedKV(1,2,3);k=torch.ones(2,3,dtype=torch.float64)
    cache.append('a',k,k)
    try:cache.append('b',k,k)
    except MemoryError:pass
    else:raise AssertionError('Exceeded physical KV capacity')
    torch.testing.assert_close(cache.read('a')[0],k)
    cache.release('a');assert len(cache.free_blocks)==1


CHECKS=[('logical pages and tenant isolation',page_mapping),('ragged cache attention equals full causal model',ragged_attention),
        ('continuous arrivals and output parity',continuous_parity),('EOS cancellation admission and block recovery',lifetime),
        ('allocation failure preserves live request',allocation_failure)]
