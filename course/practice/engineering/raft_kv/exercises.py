"""Fill these functions, then run python test_exercises.py.

Reference rules live in node.py and test_raft.py; try the counterexamples first.
"""


def can_vote(voted_for, candidate, candidate_term, candidate_index, local_term, local_index):
    """Return whether this term's vote may go to candidate; caller handles term changes."""
    raise NotImplementedError("Compare last-log term first, then index; one vote per term")


def commit_candidate(current_term, entry_term, replicas, cluster_size):
    """Can a leader directly advance commitIndex by counting this entry's replicas?"""
    raise NotImplementedError("Current-term entry plus strict majority")


def next_backtrack(next_index):
    """Smallest legal nextIndex is 1 because log[0] is the sentinel."""
    raise NotImplementedError("Rejecting a prefix match moves the leader's probe backward")
