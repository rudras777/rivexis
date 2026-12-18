"""Independent stdlib Fraction comparison/difference fixtures. No product imports."""
from fractions import Fraction as F
from pathlib import Path
import json
import operator

def exact(value):
    return None if value is None else {'numerator': str(value.numerator), 'denominator': str(value.denominator)}

def decimal(value):
    sign = '-' if value < 0 else ''
    value = abs(value)
    whole, rest = divmod(value.numerator, value.denominator)
    digits = ''
    while rest:
        rest *= 10
        digit, rest = divmod(rest, value.denominator)
        digits += str(digit)
    return sign + str(whole) + ('.' + digits if digits else '')

predicates = {'LT': operator.lt, 'LTE': operator.le, 'GT': operator.gt,
              'GTE': operator.ge, 'EQ': operator.eq, 'NE': operator.ne}
comparisons = []
for name, predicate in predicates.items():
    for threshold in [F(-2), F(0), F(13, 10), F(1, 10**25)]:
        epsilon = F(1, 10**30)
        values = [threshold - epsilon, threshold, threshold + epsilon]
        comparisons.append({'operator': name, 'threshold': decimal(threshold),
                            'values': list(map(decimal, values)),
                            'breached': [predicate(value, threshold) for value in values]})

outcomes = []
for seed in range(64):
    modeled = F(seed - 32, 10 ** (seed % 4))
    actual = modeled + F(seed % 11 - 5, 1000)
    difference = actual - modeled
    percentage = None if modeled == 0 else 100 * difference / abs(modeled)
    outcomes.append({'modeled': decimal(modeled), 'actual': decimal(actual),
                     'difference': exact(difference), 'percentage': exact(percentage)})

fixture = {'schemaVersion': '1', 'sourceClass': 'SYNTHETIC_TEST',
           'oracle': 'Independent Python Fraction and standard comparison operators; no JS or financial product import',
           'comparisons': comparisons, 'outcomes': outcomes}
target = Path(__file__).resolve().parents[2] / 'packages/decision-lab/test/thesis-review-reference-v1.json'
target.write_text(json.dumps(fixture, separators=(',', ':')) + '\n', encoding='utf-8')
print('Wrote24 three-point operator cases (72 comparisons) and64 exact outcome cases.')
