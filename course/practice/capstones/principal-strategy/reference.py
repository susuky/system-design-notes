"""Reference decisions for the eight-quarter Coastline platform case."""
from itertools import combinations


def npv(cost, benefits, rate):
    return -cost + sum(value / (1 + rate) ** (quarter + 1) for quarter, value in enumerate(benefits))


def select_portfolio(projects, cash_budget, capacity, rate):
    """Maximize eight-quarter NPV, respecting dependencies and EACH quarter's capacity."""
    best = (0.0, ())
    for count in range(1, len(projects) + 1):
        for selected in combinations(projects, count):
            ids = tuple(sorted(p['id'] for p in selected))
            if sum(p['cost'] for p in selected) > cash_budget:
                continue
            if any(sum(p['effort'][q] for p in selected) > limit for q, limit in enumerate(capacity)):
                continue
            if any(not set(p.get('depends', [])).issubset(ids) for p in selected):
                continue
            groups = [p['exclusive'] for p in selected if p.get('exclusive')]
            if len(groups) != len(set(groups)):
                continue
            value = sum(npv(p['cost'], p['benefits'], rate) for p in selected)
            if value > best[0] + 1e-9 or (abs(value - best[0]) <= 1e-9 and ids < best[1]):
                best = (value, ids)
    return list(best[1])


def apply_change(target, event):
    """Tenant-scoped, versioned CDC/backfill. Keep tombstones to reject old backfill."""
    key = (event['tenant'], event['id'])
    old = target.get(key)
    if old is not None:
        if event['version'] < old['version']:
            return 'stale'
        if event['version'] == old['version']:
            if old != event:
                raise ValueError('same version carries conflicting business data')
            return 'duplicate'
    target[key] = dict(event)
    return 'applied'


def cutover_blockers(metrics):
    checks = [('cdc_lag', 0), ('mismatches', 0), ('pending_outbox', 0), ('unowned_consumers', 0)]
    blocked = [key for key, maximum in checks if metrics[key] > maximum]
    if not metrics['source_fenced']:
        blocked.append('source_fenced')
    if metrics['remaining_budget'] <= 0:
        blocked.append('remaining_budget')
    return blocked


def rollback_mode(has_new_writes, reverse_lag, old_accepts_schema):
    if not old_accepts_schema:
        return 'roll-forward'
    if has_new_writes and reverse_lag > 0:
        return 'replay-first'
    return 'route-back'


def release_action(slo, windows):
    def burn(name):
        row = windows[name]
        return row['bad'] / row['total'] / (1 - slo) if row['total'] else 0.0
    month = windows['30d']
    if month['bad'] >= month['total'] * (1 - slo) - 1e-9 and month['total']:
        return 'freeze-features'
    if burn('1h') >= 14.4 - 1e-9 and burn('5m') >= 14.4 - 1e-9:
        return 'page-and-halt'
    if burn('6h') >= 6 - 1e-9 and burn('30m') >= 6 - 1e-9:
        return 'ticket-and-slow'
    return 'proceed'
