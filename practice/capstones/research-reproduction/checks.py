import copy
import numpy as np
import torch
from data import corpus,validate_splits
from model import Attention


def split_check(ops,seed):
    rows=corpus();splits=ops.split_groups(rows,seed);validate_splits(rows,splits)
    assert splits==ops.split_groups(rows,seed),'The same seed must reproduce the split'
    bad=copy.deepcopy(splits)
    moved=bad['train'].pop();bad['test'].append(moved)
    try:validate_splits(rows,bad)
    except ValueError:pass
    else:raise AssertionError('Group leakage was accepted')


def placement_check(ops,seed):
    torch.manual_seed(seed)
    x=torch.randn(2,4,8,dtype=torch.float64,requires_grad=True)
    attention=Attention(8).double();ff=torch.nn.Sequential(torch.nn.Linear(8,16),torch.nn.GELU(),torch.nn.Linear(16,8)).double()
    n1=torch.nn.LayerNorm(8).double();n2=torch.nn.LayerNorm(8).double()
    with torch.no_grad():
        for norm in [n1,n2]:
            norm.weight.normal_(1.,.2);norm.bias.normal_(0.,.15)
    variables=(x,*attention.parameters(),*ff.parameters(),*n1.parameters(),*n2.parameters())
    for placement in ['pre','post']:
        for scale in [0.,.5,1.]:
            if placement=='pre':
                h=x+scale*attention(n1(x));expected=h+scale*ff(n2(h))
            else:
                h=n1(x+scale*attention(x));expected=n2(h+scale*ff(h))
            actual=ops.norm_block(x,attention,ff,n1,n2,placement,scale)
            torch.testing.assert_close(actual,expected,rtol=1e-10,atol=1e-10)
            ga=torch.autograd.grad(actual.square().sum(),variables,retain_graph=True,allow_unused=True)
            ge=torch.autograd.grad(expected.square().sum(),variables,retain_graph=True)
            for actual_grad,expected_grad in zip(ga,ge):
                if actual_grad is None:actual_grad=torch.zeros_like(expected_grad)
                torch.testing.assert_close(actual_grad,expected_grad,rtol=1e-8,atol=1e-10)


def interval_check(ops,seed):
    base=[10.,20.,30.,40.,50.];candidate=[9.,19.,29.,39.,49.]
    result=ops.paired_interval(base,candidate,seed)
    for field in ['mean_delta','low','high']:np.testing.assert_allclose(result[field],1.)
    shuffled=ops.paired_interval(base,list(reversed(candidate)),seed)
    assert shuffled['high']-shuffled['low']>1,'Breaking seed pairs must widen this constructed interval'
    # Independent scalar bootstrap oracle: resample seeds, then estimate a mean.
    delta=[1.]*16+[-1.]*4;draws=[];samples=4000;rng=np.random.default_rng(seed)
    for _ in range(samples):
        indices=rng.choice(len(delta),size=len(delta),replace=True)
        draws.append(sum(delta[int(index)] for index in indices)/len(delta))
    ordered=sorted(draws)
    def percentile(q):
        position=q*(samples-1);lower=int(position);fraction=position-lower
        return ordered[lower]*(1-fraction)+ordered[min(lower+1,samples-1)]*fraction
    actual=ops.paired_interval(delta,[0.]*len(delta),seed,samples)
    for name,expected in [('mean_delta',.6),('low',percentile(.025)),('high',percentile(.975)),
                          ('probability_improvement',sum(x>0 for x in draws)/samples)]:
        np.testing.assert_allclose(actual[name],expected,rtol=1e-12,atol=1e-12)
    assert actual['pairs']==len(delta) and actual['bootstrap_samples']==samples
    try:ops.paired_interval([1.,2.],[1.,2.],seed)
    except ValueError:pass
    else:raise AssertionError('Two seeds were accepted as the project study protocol')


def causal_check(ops,seed):
    torch.manual_seed(seed);attention=Attention(8).double()
    x=torch.randn(2,6,8,dtype=torch.float64,requires_grad=True)
    before=attention(x)[:,:3];modified=x.detach().clone();modified[:,3:]+=100
    torch.testing.assert_close(before,attention(modified)[:,:3],atol=1e-10,rtol=1e-10)
    gradient=torch.autograd.grad(before.square().sum(),x)[0]
    assert float(gradient[:,3:].abs().max())==0.


CHECKS=[('source-group split and leakage rejection',split_check),
        ('normalization placement forward and backward',placement_check),
        ('paired uncertainty and mismatched-pair control',interval_check),
        ('causal model excludes future tokens',causal_check)]
