"""Independent LP reserve-value oracle on exact square-price scenarios; no product imports."""
from fractions import Fraction as F
import json

def exact(value):
    return {'numerator':str(value.numerator),'denominator':str(value.denominator)}

cases=[]
for seed in range(32):
    u,v,s,t=1+seed%7,2+seed%5,1+seed%11,1+seed%3
    quantity_a,quantity_b=10*v*v,10*u*u
    initial=F(quantity_a*u*u+quantity_b*v*v)
    hold=F(quantity_a*s*s+quantity_b*t*t)
    # Constant product terminal inventory: sqrt(initial token product * terminal price product).
    # These scenarios deliberately make that radical an integer, independently of IL algebra.
    lp=F(20*u*v*s*t)
    fees,cost,reward,unlocked,price=F(seed*3),F(seed%9),F(seed),F(seed//2),F(2+seed%4)
    net=lp+fees+unlocked*price-cost
    request=dict(schemaVersion='1',modelId='manual-lp-yield',modelVersion='0.1.0',dataMode='MANUAL_HYPOTHETICAL',baseCurrency='USD',asOf='2026-01-01T00:00:00Z',horizonAt='2027-01-01T00:00:00Z',assetA=dict(assetId='manual:a',quantity=str(quantity_a),initialPrice=str(u*u),terminalPrice=str(s*s)),assetB=dict(assetId='manual:b',quantity=str(quantity_b),initialPrice=str(v*v),terminalPrice=str(t*t)),feeIncome=str(fees.numerator),reward=dict(assetId='manual:reward',quantity=str(reward.numerator),unlockedQuantity=str(unlocked.numerator),terminalPrice=str(price.numerator)),costs=[dict(id='all_costs',amount=str(cost.numerator))])
    cases.append(dict(input=request,expected={key:exact(value) for key,value in dict(initial=initial,hold=hold,lp=lp,il=lp/hold-1,net=net,increment=net-hold,netReturn=net/initial-1,locked=(reward-unlocked)*price,unlocked=unlocked*price).items()}))
print(json.dumps(dict(schemaVersion='1',sourceClass='SYNTHETIC_TEST',oracle='Independent constant-product terminal inventory with exact square-price paths and Fraction cash flows',cases=cases),separators=(',',':')))
