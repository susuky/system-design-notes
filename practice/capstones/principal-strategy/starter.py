"""Implement the contracts described in README.md. Use only Python's standard library."""
def npv(cost, benefits, rate):
    raise NotImplementedError('discount quarter-end cash flows')

def select_portfolio(projects, cash_budget, capacity, rate):
    raise NotImplementedError('respect cash, quarterly capacity, dependencies and exclusivity')

def apply_change(target, event):
    raise NotImplementedError('apply tenant/version changes, including tombstones')

def cutover_blockers(metrics):
    raise NotImplementedError('return the failed gates in the documented order')

def rollback_mode(has_new_writes, reverse_lag, old_accepts_schema):
    raise NotImplementedError('choose route-back, replay-first or roll-forward')

def release_action(slo, windows):
    raise NotImplementedError('use remaining budget and paired burn windows')
