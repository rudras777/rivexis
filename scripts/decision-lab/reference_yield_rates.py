"""Independent exact rate/expense scenarios; stdlib only, no product import or provider."""
from fractions import Fraction as F
from datetime import datetime,timedelta,timezone
import json
YEAR=31536000
def exact(x):
    return None if x is None else {'numerator':str(x.numerator),'denominator':str(x.denominator)}
def text(value):
    sign='-' if value<0 else '';value=abs(value);whole,rest=divmod(value.numerator,value.denominator);digits=''
    while rest:
        rest*=10;digit,rest=divmod(rest,value.denominator);digits+=str(digit)
    return sign+str(whole)+('.'+digits if digits else '')
cases=[]
start=datetime(2026,1,1,tzinfo=timezone.utc)
for seed in range(32):
    capital=F(seed*37);rate=F(seed%9-4,100);seconds=YEAR//2 if seed%4==0 else YEAR*(1+seed%3)
    unlock=F(1,2) if seed%4==0 else F(1);apy=None
    if seed%4==0:
        terms=dict(convention='SIMPLE_ACT_365F',annualRate=text(rate),reinvestment='NONE');factor=1+rate*F(seconds,YEAR)
    elif seed%4==1:
        frequency=1+seed%2;terms=dict(convention='NOMINAL_APR_DISCRETE',annualRate=text(rate),periodsPerYear=frequency,reinvestment='AVAILABLE_EARNINGS_REINVESTED');factor=(1+rate/frequency)**(frequency*seconds//YEAR);apy=(1+rate/frequency)**frequency-1
    elif seed%4==2:
        terms=dict(convention='EFFECTIVE_APY_WHOLE_YEARS',annualYield=text(rate),reinvestment='AVAILABLE_EARNINGS_REINVESTED');factor=(1+rate)**(seconds//YEAR);apy=rate
    else:
        second=F(seed%7-3,100);terms=dict(convention='SUPPLIED_PERIOD_RATES',periods=[dict(seconds=100,rate=text(rate)),dict(seconds=seconds-100,rate=text(second))],reinvestment='AVAILABLE_EARNINGS_REINVESTED');factor=(1+rate)*(1+second)
    interest=capital*(factor-1);available=interest if interest<0 else interest*unlock;locked=interest-available
    costs=F(seed%7+(seed+1)%5);net=available-costs
    request=dict(schemaVersion='1',modelId='manual-rate-yield',modelVersion='0.1.0',dataMode='MANUAL_HYPOTHETICAL',baseCurrency='USD',asOf='2026-01-01T00:00:00Z',horizonAt=(start+timedelta(seconds=seconds)).strftime('%Y-%m-%dT%H:%M:%SZ'),principalValuation='FLAT_BASE_CURRENCY',rewardDenomination='BASE_CURRENCY',initialCapital=text(capital),rate=terms,unlockedFraction=text(unlock),costs=[dict(id='entry',amount=str(seed%7)),dict(id='exit',amount=str((seed+1)%5))])
    expected={key:exact(value) for key,value in dict(grossInterest=interest,grossEndingCapital=capital*factor,availableInterest=available,excludedLockedInterest=locked,knownCosts=costs,netIncrement=net,netEndingCapital=capital+net,netReturn=net/capital if capital else None,equivalentAnnualYield=apy).items()}
    cases.append(dict(input=request,expected=expected,factor=exact(factor)))
print(json.dumps(dict(schemaVersion='1',sourceClass='SYNTHETIC_TEST',oracle='Independent Python Fraction rate products, ACT365F proportions and unique expense ledger',cases=cases),separators=(',',':')))
