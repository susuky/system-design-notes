"""Implement the operational decisions, then run test_exercises.py."""


def burn_rate(good, total, target):
    """Return None without traffic, otherwise observed error rate / allowed error rate."""
    raise NotImplementedError("Handle no traffic explicitly; compare good/total with target")


def should_page(long_burn, short_burn, threshold=14.4):
    """Both windows must exceed the threshold: ongoing fast budget consumption."""
    raise NotImplementedError("A recovered incident should not page on the long window alone")


def can_promote(baseline_good, baseline_total, canary_good, canary_total, target=0.99):
    """Exercise policy: >=100 canary requests, meet target, and no worse than baseline."""
    raise NotImplementedError("Reject insufficient traffic before comparing ratios")
