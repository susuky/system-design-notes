"""Copy to learner.py and implement each contract. Python standard library only.

The exact output keys, sign convention, masking and release policy are in README.md.
"""


def log_softmax(logits):
    raise NotImplementedError('stable log probabilities for finite logits')


def sequence_logprob(logits, targets, response_mask):
    raise NotImplementedError('sum response-token log probabilities; ignore prompt and padding')


def dpo_loss_and_grad(chosen, rejected, ref_chosen, ref_rejected, beta):
    raise NotImplementedError('DPO loss and derivatives with respect to policy log probabilities')


def split_groups(rows, seed):
    raise NotImplementedError('stratified source-group split without leakage')


def paired_interval(baseline, candidate, groups, seed, samples=2000):
    raise NotImplementedError('paired source-group bootstrap; positive means candidate improves')


def release_decision(report, policy):
    raise NotImplementedError('apply quality, slice, critical-failure, latency and cost conditions')
