"""Copy to learner.py. Each interface is called by study.py."""


def split_groups(rows, seed):
    raise NotImplementedError('Assign entire source groups to train/validation/test')


def norm_block(x, attention, feedforward, norm1, norm2, placement, residual_scale=1.):
    raise NotImplementedError('Put LayerNorm at the requested side of each residual addition')


def paired_interval(baseline, candidate, seed=7, samples=4000):
    raise NotImplementedError('Resample matched seed differences and report the actual interval')
