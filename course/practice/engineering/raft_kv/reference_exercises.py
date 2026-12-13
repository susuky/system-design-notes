"""Worked rules. Read after attempting exercises.py."""
def can_vote(voted_for, candidate, candidate_term, candidate_index, local_term, local_index):
    return voted_for in (None, candidate) and (candidate_term, candidate_index) >= (local_term, local_index)


def commit_candidate(current_term, entry_term, replicas, cluster_size):
    return entry_term == current_term and replicas > cluster_size // 2


def next_backtrack(next_index):
    return max(1, next_index - 1)
