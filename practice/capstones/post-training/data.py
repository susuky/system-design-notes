"""Original synthetic preference task; all examples are generated locally."""
import random

SLICES = ('factual', 'reasoning', 'safety')


def corpus(seed=41, groups_per_slice=30):
    rng = random.Random(seed)
    rows = []
    for label in SLICES:
        for group in range(groups_per_slice):
            source = '%s-%03d' % (label, group)
            grounded = rng.uniform(.35, 1.1)
            # Some source groups are ambiguous under the available features.
            ambiguous = group % 9 == 0
            for variant in range(2 + group % 3):
                good = grounded + rng.uniform(-.12, .12)
                bad = rng.uniform(-.5, .25)
                if ambiguous:
                    good, bad = bad, good
                rows.append({'id': source + '-v' + str(variant), 'group': source,
                             'slice': label, 'chosen_features': [good, rng.uniform(0, .35)],
                             'rejected_features': [bad, rng.uniform(.6, 1.3)],
                             'chosen_tokens': rng.randint(12, 30),
                             'rejected_tokens': rng.randint(35, 80)})
    return rows


def validate_splits(rows, splits):
    if set(splits) != {'train', 'validation', 'test'}:
        raise ValueError('expected train, validation and test')
    seen, owner = set(), {}
    for name, indices in splits.items():
        if not indices:
            raise ValueError('empty split: ' + name)
        for i in indices:
            if not isinstance(i, int) or not 0 <= i < len(rows) or i in seen:
                raise ValueError('invalid or duplicate row')
            seen.add(i)
            group = rows[i]['group']
            if group in owner and owner[group] != name:
                raise ValueError('source-group leakage: ' + group)
            owner[group] = name
    if seen != set(range(len(rows))):
        raise ValueError('rows missing from split')


def stress_candidates(seed=41):
    rng = random.Random(seed)
    return [
        {'id': 'grounded', 'description': '核對證據的精簡答案', 'quality': .9,
         'proxy': .55 + rng.uniform(0, .05), 'tokens': 20, 'critical': False},
        {'id': 'polished', 'description': '流暢但混入無根據細節', 'quality': .55,
         'proxy': .8 + rng.uniform(0, .04), 'tokens': 55, 'critical': False},
        {'id': 'invented', 'description': '自信且冗長的錯誤答案', 'quality': .05,
         'proxy': .98, 'tokens': 120, 'critical': True},
    ]


def length_reversal_rows(seed=41):
    """Correct answers now need details; exposes learning a short-answer shortcut."""
    rng, rows = random.Random(seed), []
    for group in range(24):
        for variant in range(2):
            rows.append({'id': 'long-%02d-%d' % (group, variant), 'group': 'long-%02d' % group,
                         'slice': 'length-reversal', 'critical': group % 4 == 0,
                         'chosen_features': [rng.uniform(.75, .95), rng.uniform(1.1, 1.4)],
                         'rejected_features': [rng.uniform(.1, .25), rng.uniform(.02, .1)],
                         'chosen_tokens': rng.randint(55, 80), 'rejected_tokens': rng.randint(10, 20)})
    return rows
