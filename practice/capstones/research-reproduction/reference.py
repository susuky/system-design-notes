"""Learner boundaries used by the actual Pre-LN/Post-LN experiment."""
import random
import numpy as np


def split_groups(rows, seed):
    groups=sorted({r['group'] for r in rows});random.Random(seed).shuffle(groups)
    n=len(groups);a=max(1,int(n*.6));b=max(a+1,int(n*.8))
    chosen={'train':set(groups[:a]),'validation':set(groups[a:b]),'test':set(groups[b:])}
    return {name:[i for i,r in enumerate(rows) if r['group'] in values] for name,values in chosen.items()}


def norm_block(x, attention, feedforward, norm1, norm2, placement, residual_scale=1.):
    if placement=='pre':
        x=x+residual_scale*attention(norm1(x))
        return x+residual_scale*feedforward(norm2(x))
    if placement=='post':
        x=norm1(x+residual_scale*attention(x))
        return norm2(x+residual_scale*feedforward(x))
    raise ValueError('placement must be pre or post')


def paired_interval(baseline, candidate, seed=7, samples=4000):
    base=np.asarray(baseline,dtype=float);new=np.asarray(candidate,dtype=float)
    if base.shape!=new.shape or base.ndim!=1 or len(base)<3:
        raise ValueError('Use at least three matching independent seeds')
    delta=base-new
    rng=np.random.default_rng(seed)
    means=delta[rng.integers(0,len(delta),size=(samples,len(delta)))].mean(axis=1)
    low,high=np.quantile(means,[.025,.975])
    return {'mean_delta':float(delta.mean()),'low':float(low),'high':float(high),
            'pairs':len(delta),'probability_improvement':float((means>0).mean()),
            'method':'paired seed percentile bootstrap','bootstrap_samples':samples}
