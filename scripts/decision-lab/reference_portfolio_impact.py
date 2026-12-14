"""Independent exact cash/quantity/debt equations on 64 synthetic scenarios; no product import."""
from fractions import Fraction as F
import json

def text(x):
    # All generator inputs have terminating decimals with denominator factors 2/5.
    n,d=x.numerator,x.denominator
    sign='-' if n<0 else '';n=abs(n);whole,rest=divmod(n,d);digits=''
    while rest:
        rest*=10;digit,rest=divmod(rest,d);digits+=str(digit)
    return sign+str(whole)+('.'+digits if digits else '')

def exact(x):
    return {'numerator':str(x.numerator),'denominator':str(x.denominator)}

cases=[]
for seed in range(64):
    quantities=[F(2+seed%7),F(3+seed%5)]
    prices=[F(1000+seed*31,100),F(2500+seed*13,100)]
    cash=F(100+seed*23);token_debt=F(seed%4,2);cash_debt=F(seed*3)
    shocks=[F(seed%11-5,10),F(seed%9-4,10)]
    before=sum((q*p for q,p in zip(quantities,prices)),cash)-token_debt*prices[0]-cash_debt
    fee=F(seed%8,10);q=F(1,2);fill=prices[0]+F(seed%3-1,10);amount=F(seed+10)
    after_quantities=list(quantities);after_cash=cash;after_cash_debt=cash_debt
    if seed%3==0:
        action={'kind':'borrow','liabilityId':'cash-debt','amount':text(amount),'fee':text(fee)}
        after_cash+=amount-fee;after_cash_debt+=amount;turnover=F(0)
    else:
        sell=seed%3==1;direction=-1 if sell else 1
        action={'kind':'sell' if sell else 'buy','assetId':'manual:a','quantity':text(q),'executionPrice':text(fill),'fee':text(fee)}
        after_quantities[0]+=direction*q;after_cash-=direction*q*fill+fee;turnover=q*fill
    def value(qs,cash_value,debt):
        return sum((q*p for q,p in zip(qs,prices)),cash_value)-token_debt*prices[0]-debt
    def stress(qs,cash_value,debt):
        return sum((q*p*(1+s) for q,p,s in zip(qs,prices,shocks)),cash_value)-token_debt*prices[0]*(1+shocks[0])-debt
    request={'schemaVersion':'1','modelId':'manual-portfolio-impact','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','asOf':'2026-01-01T00:00:00Z','currentState':{'schemaVersion':'1','baseCurrency':'USD','asOf':'2026-01-01T00:00:00Z','cash':text(cash),'assets':[{'id':'manual:'+id,'quantity':text(q),'price':text(p),'decimals':18} for id,q,p in zip(['a','b'],quantities,prices)],'liabilities':[{'id':'token-debt','assetId':'manual:a','quantity':text(token_debt),'price':text(prices[0])},{'id':'cash-debt','assetId':'currency:usd','quantity':text(cash_debt),'price':'1'}]},'actions':[action],'shocks':[{'assetId':'manual:'+id,'fraction':text(s)} for id,s in zip(['a','b'],shocks)]}
    cases.append({'input':request,'expected':{k:exact(v) for k,v in {'beforeEquity':before,'afterEquity':value(after_quantities,after_cash,after_cash_debt),'beforeStress':stress(quantities,cash,cash_debt),'afterStress':stress(after_quantities,after_cash,after_cash_debt),'cash':after_cash,'debt':token_debt*prices[0]+after_cash_debt,'fees':fee,'turnover':turnover/before}.items()}})
print(json.dumps({'schemaVersion':'1','sourceClass':'SYNTHETIC_TEST','oracle':'Independent Python Fraction accounting and simultaneous asset/debt stress','cases':cases},separators=(',',':')))
