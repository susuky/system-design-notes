"""Original synthetic sequences: 60 source groups, 3 variants each."""
import numpy as np
import torch


def corpus(seed=2026,groups=60,length=13):
    rng=np.random.default_rng(seed);rows=[]
    for group in range(groups):
        for version in range(3):
            tokens=[int(rng.integers(0,16))]
            for pos in range(length-1):
                # Shared learnable transition plus source-specific stochastic variations.
                step=3 if rng.random()>.16 else int(rng.choice([1,5,7]))
                tokens.append((tokens[-1]+step)%16)
            rows.append({'group':'source-'+str(group),'version':version,'tokens':tokens})
    return rows


def validate_splits(rows,splits):
    if set(splits)!={'train','validation','test'}:raise ValueError('Three named splits are required')
    seen=set();group_owner={}
    for name,indices in splits.items():
        if not indices:raise ValueError('Empty '+name)
        for index in indices:
            if index in seen:raise ValueError('A row appeared in two splits')
            if not isinstance(index,int) or not 0<=index<len(rows):raise ValueError('Invalid row index')
            seen.add(index);group=rows[index]['group']
            if group in group_owner and group_owner[group]!=name:raise ValueError('Source group leaked across splits')
            group_owner[group]=name
    if seen!=set(range(len(rows))):raise ValueError('Every source row must be assigned')


def tensor(rows,indices):
    values=torch.tensor([rows[i]['tokens'] for i in indices],dtype=torch.long)
    return values[:,:-1],values[:,1:]
