"""Worked operational decisions for comparison after completing exercises.py."""
def burn_rate(good, total, target):
    return (total - good) / total / (1 - target) if total else None


def should_page(long_burn, short_burn, threshold=14.4):
    return long_burn > threshold and short_burn > threshold


def can_promote(baseline_good, baseline_total, canary_good, canary_total, target=0.99):
    if canary_total < 100 or baseline_total <= 0:
        return False
    return canary_good / canary_total >= max(target, baseline_good / baseline_total)
