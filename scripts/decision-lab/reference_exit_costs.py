"""Independent exact filled-sale cash/expense/debt ledger; synthetic scenarios, no product imports."""
from fractions import Fraction as F
import json
def text(value):
    sign='-' if value<0 else '';value=abs(value);whole,rest=divmod(value.numerator,value.denominator);digits=''
    while rest:
        rest*=10;digit,rest=divmod(rest,value.denominator);digits+=str(digit)
    return sign+str(whole)+('.'+digits if digits else '')
def exact(value):
    return {'numerator':str(value.numerator),'denominator':str(value.denominator)}
cases=[]
for seed in range(32):
    held,locked,wanted=F(10+seed%5),F(seed%2),F(5+seed%3)
    visible=wanted/2 if seed%4==0 else wanted+1
    filled=min(wanted,visible);reference=F(100+seed);price=reference-F(seed%5-2);rate=F(seed%7,1000)
    fixed,gas,cash=F(seed%9),F(seed%3),F(seed%4)
    debt=F(20+seed);repayment=min(debt,F(seed%5*10));gross=filled*price;fee=gross*rate;expenses=fixed+gas+fee
    cost=filled*reference-gross+expenses;proceeds=gross-expenses
    request=dict(schemaVersion='1',modelId='manual-exit-costs',modelVersion='0.1.0',dataMode='MANUAL_HYPOTHETICAL',baseCurrency='USD',asOf='2026-01-01T00:00:00Z',assetId='manual:a',quantityDecimals=2,heldQuantity=text(held),lockedQuantity=text(locked),requestedQuantity=text(wanted),referencePrice=text(reference),assumedFillPrice=text(price),visibleLiquidityQuantity=text(visible),availableCash=text(cash),venueFeeFraction=text(rate),costs=[dict(id='fixed_fee',amount=text(fixed)),dict(id='gas',amount=text(gas))],debtUnit='BASE_CURRENCY',debtOutstanding=text(debt),debtSettlement=text(repayment))
    expected={k:exact(v) for k,v in dict(assumedFilledQuantity=filled,unfilledQuantity=wanted-filled,grossProceeds=gross,filledReferenceNotional=filled*reference,priceShortfall=filled*reference-gross,venueFee=fee,totalExpenses=expenses,economicExitCost=cost,economicExitCostBps=10000*cost/(filled*reference),netProceedsBeforeDebt=proceeds,proceedsAfterDebt=proceeds-repayment,conditionalEndingCash=cash+proceeds-repayment,baselineDeclaredEquity=cash+held*reference-debt,conditionalDeclaredEquity=cash+proceeds-repayment+(held-filled)*reference-(debt-repayment)).items()}
    cases.append(dict(input=request,expected=expected,state={k:exact(v) for k,v in dict(cash=cash+proceeds-repayment,heldQuantity=held-filled,baseDebt=debt-repayment).items()}))
print(json.dumps(dict(schemaVersion='1',sourceClass='SYNTHETIC_TEST',oracle='Independent Python Fraction filled-sale and expense/debt cash ledger',cases=cases),separators=(',',':')))
