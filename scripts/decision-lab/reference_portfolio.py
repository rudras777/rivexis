"""Independent synthetic P08 arithmetic oracle; stdlib only, no product import/feed."""
from fractions import Fraction as F
from decimal import Decimal, localcontext, ROUND_FLOOR
from math import ceil
import json

def exact(value):
    return None if value is None else {"numerator": str(value.numerator), "denominator": str(value.denominator)}

def text(value):
    with localcontext() as context:
        context.prec = 160
        result = format(Decimal(value.numerator) / Decimal(value.denominator), "f")
    return result.rstrip("0").rstrip(".") if "." in result else result

def mean(values):
    return sum(values, F(0)) / len(values)

def covariance(left, right):
    a, b = mean(left), mean(right)
    return sum(((x-a)*(y-b) for x, y in zip(left, right)), F(0)) / (len(left)-1)

cases = []
for seed in range(32):
    size = 4 + seed % 5
    left = [F((i*5+seed) % 13-6, 100) for i in range(size)]
    right = [F(2, 100) if seed % 7 == 0 else F((i*3+seed*2) % 11-5, 100) for i in range(size)]
    va, vb, cov = covariance(left, left), covariance(right, right), covariance(left, right)
    correlation_squared = None if va == 0 or vb == 0 else cov*cov/(va*vb)
    growth = F(1)
    for value in left:
        growth *= 1+value
    wealth = [F(100+(seed*7+i*11) % 31) for i in range(size)]
    drawdowns = [value/max(wealth[:index+1])-1 for index, value in enumerate(wealth)]
    worst = min(drawdowns)
    trough = drawdowns.index(worst) if worst < 0 else 0
    peak = wealth[:trough+1].index(max(wealth[:trough+1])) if worst < 0 else 0
    recovery = next((i for i in range(trough+1, size) if wealth[i] >= wealth[peak]), None) if worst < 0 else None
    confidence = F(8, 10) if seed % 2 else F(7, 10)
    tail_mass = size*(1-confidence)
    sorted_losses = sorted(left)
    var = sorted_losses[ceil(confidence*size)-1] if tail_mass >= 1 else None
    weighted = sum((loss*max(F(0), min(F(1), tail_mass-index)) for index, loss in enumerate(reversed(sorted_losses))), F(0))
    es = weighted/tail_mass if tail_mass >= 1 else None
    # Build a PSD covariance through two independent factor columns.
    factors = [[seed % 4+1, seed % 3-1], [seed % 5-2, seed % 7+1]]
    matrix = [[sum(F(a*b, 10000) for a, b in zip(row, column)) for column in factors] for row in factors]
    weights = [F(seed % 5+1, 10), -F(seed % 3, 10)]
    risk = sum((weights[i]*matrix[i][j]*weights[j] for i in range(2) for j in range(2)), F(0))
    assert risk >= 0
    # Decimal's independently implemented sqrt is accepted only after exact bounds prove it.
    with localcontext() as context:
        context.prec = 160
        root = (Decimal(risk.numerator)/Decimal(risk.denominator)).sqrt()
        lower = F(root.quantize(Decimal("1e-36"), rounding=ROUND_FLOOR))
    upper = lower if lower*lower == risk else lower+F(1, 10**36)
    assert lower*lower <= risk <= upper*upper
    component = [weights[i]*sum((matrix[i][j]*weights[j] for j in range(2)), F(0)) for i in range(2)]
    gross = sum(map(abs, weights), F(0))
    hhi = sum(((abs(value)/gross)**2 for value in weights), F(0))
    cases.append({"input": {"left": list(map(text, left)), "right": list(map(text, right)), "wealth": list(map(text, wealth)), "confidence": text(confidence), "minimumTailObservations": 1, "weights": list(map(text, weights)), "covariance": [list(map(text, row)) for row in matrix]},
                  "expected": {"mean": exact(mean(left)), "variance": exact(va), "covariance": exact(cov), "correlationSquared": exact(correlation_squared), "growth": exact(growth), "drawdown": exact(worst), "peakIndex": peak, "troughIndex": trough, "recoveryIndex": recovery, "tailMass": exact(tail_mass), "valueAtRisk": exact(var), "expectedShortfall": exact(es), "portfolioVariance": exact(risk), "rootLower": exact(lower), "rootUpper": exact(upper), "componentVariance": list(map(exact, component)), "grossExposure": exact(gross), "netExposure": exact(sum(weights, F(0))), "herfindahl": exact(hhi), "effectiveCount": exact(1/hhi)}})

print(json.dumps({"schemaVersion": "1", "sourceClass": "SYNTHETIC_TEST", "oracle": "Python Fraction; independent Decimal sqrt with exact rational bound proof", "cases": cases}, separators=(",", ":")))
