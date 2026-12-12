"""Independent synthetic orderbook traversal and constant-product equations. No product imports."""
from fractions import Fraction as F
import json

def exact(x):
    return {'numerator': str(x.numerator), 'denominator': str(x.denominator)} if x is not None else None

context = dict(schemaVersion='1', modelVersion='0.1.0', dataMode='MANUAL_HYPOTHETICAL', baseCurrency='USD', asOf='2026-01-01T00:01:00Z', sourceLabel='Independent synthetic liquidity', sourceAsOf='2026-01-01T00:00:00Z', maximumAgeSeconds=60)
cases = []
for seed in range(32):
    prices = [1000+seed, 999+seed, 990+seed]
    amounts = [1+seed%4, 2+seed%3, 3+seed%5]
    target = F(1+seed, 2)
    # A separate per-unit allocation representation rather than the product's level traversal.
    inventory = [F(p) for p, n in zip(prices, amounts) for _ in range(n)]
    gross = sum((p * min(F(1), max(F(0), target-i)) for i, p in enumerate(inventory)), F(0))
    filled = min(target, F(len(inventory)))
    target_text = str((seed+1)//2)+('.5' if (seed+1)%2 else '')
    request = dict(context, modelId='manual-orderbook-exit', assetId='manual:a', requestedQuantity=target_text, bids=[dict(price=str(p), quantity=str(q)) for p,q in zip(prices,amounts)])
    cases.append(dict(input=request, expected={k:exact(v) for k,v in dict(grossProceeds=gross, filledQuantity=filled, unfilledQuantity=target-filled, vwap=gross/filled, impactVersusBestBid=1-gross/filled/prices[0]).items()}))
    x, y, dx, fee = F(100+seed*7), F(2000+seed*31), F(1+seed*3), F(seed%7,1000)
    # Rearranged equation from invariant with the explicit input-side fee.
    new_effective_reserve = x+dx-dx*fee
    output = y-x*y/new_effective_reserve
    request = dict(context, modelId='manual-constant-product-exit', inputAssetId='manual:a', outputAssetId='manual:b', reserveIn=str(x.numerator), reserveOut=str(y.numerator), inputQuantity=str(dx.numerator), feeFraction='0.'+str(seed%7).zfill(3))
    cases.append(dict(input=request, expected={k:exact(v) for k,v in dict(outputQuantity=output, feeQuantity=dx*fee, effectiveInputQuantity=dx*(1-fee), preTradeSpot=y/x, averageExecutionPrice=output/dx, feeInclusivePriceImpact=1-output/dx/(y/x), postTradeSpot=(y-output)/(x+dx)).items()}))
print(json.dumps(dict(schemaVersion='1',sourceClass='SYNTHETIC_TEST',oracle='Independent Python Fraction unit-depth allocation and rearranged invariant',cases=cases),separators=(',',':')))
