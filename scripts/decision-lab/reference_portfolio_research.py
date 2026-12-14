"""Independent aligned portfolio/benchmark/tail equations; synthetic Fraction fixtures only."""
from fractions import Fraction as F
from datetime import datetime,timedelta,timezone
from math import ceil
import json

def exact(x):
    return None if x is None else {'numerator':str(x.numerator),'denominator':str(x.denominator)}
def text(x):
    n,d=x.numerator,x.denominator;sign='-' if n<0 else '';whole,rest=divmod(abs(n),d);digits=''
    while rest:
        digit,rest=divmod(rest*10,d);digits+=str(digit)
    return sign+str(whole)+('.'+digits if digits else '')
def mean(x):return sum(x,F(0))/len(x)
def cov(x,y):return sum(((a-mean(x))*(b-mean(y)) for a,b in zip(x,y)),F(0))/(len(x)-1)
def date(i):return (datetime(2026,1,1,tzinfo=timezone.utc)+timedelta(days=i)).strftime('%Y-%m-%dT%H:%M:%SZ')
cases=[]
for seed in range(32):
    n=5+seed%5;indices=list(range(n));missing=seed%4==0
    common=[i for i in indices if not(missing and i==2)]
    arrays=[[F((i*7+seed)%19-9,100) for i in indices],[F((i*3+seed*2)%17-8,100) for i in indices],[F(1,100) if seed%7==0 else F((i*5+seed)%13-6,100) for i in indices]]
    weights=[F(1,2),F(3,10),F(0)] if seed%2 else [F(3,5),F(2,5),F(0)];cash=1-sum(weights);cash_return=F(seed%3,1000);rf=F(1,1000);mar=F(seed%4,1000)
    p=[sum((w*values[i] for w,values in zip(weights,arrays)),cash*cash_return) for i in common];b=[arrays[2][i] for i in common];active=[x-y for x,y in zip(p,b)]
    downside=sum((min(x-mar,F(0))**2 for x in p),F(0))/len(p);variance=cov(p,p);tracking=cov(active,active);benchmark_variance=cov(b,b);beta=None if benchmark_variance==0 else cov(p,b)/benchmark_variance;alpha=None if beta is None else mean(p)-rf-beta*(mean(b)-rf)
    growth=None;dd=None
    if not missing:
        growth=F(1);peak=F(1);dd=F(0)
        for value in p:
            growth*=1+value;peak=max(peak,growth);dd=min(dd,growth/peak-1)
    confidence=F(4,5);mass=len(p)*(1-confidence);losses=sorted(-x for x in p);var=losses[ceil(confidence*len(p))-1] if mass>=1 else None
    es=sum((loss*max(F(0),min(F(1),mass-i)) for i,loss in enumerate(reversed(losses))),F(0))/mass if mass>=1 else None
    series=[]
    for j,id in enumerate(['a','b','benchmark']):
        rows=[{'startAt':date(i),'endAt':date(i+1),'value':text(arrays[j][i])} for i in indices if not(j==1 and missing and i==2)]
        series.append({'assetId':'manual:'+id,'quoteCurrency':'USD','source':{'sourceClass':'SYNTHETIC_TEST','label':'Independent invented reference returns','asOf':'2026-02-01T00:00:00Z'},'observations':rows})
    request={'schemaVersion':'1','modelId':'manual-portfolio-research','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','asOf':'2026-02-01T00:00:00Z','panel':{'schemaVersion':'1','modelId':'manual-aligned-returns','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','returnBasis':'PRICE_ONLY','periodSeconds':86400,'alignment':'COMMON_INTERVAL_INTERSECTION','series':series},'weights':[{'assetId':'manual:'+id,'weight':text(w)} for id,w in zip(['a','b','benchmark'],weights)],'cashWeight':text(cash),'cashReturn':text(cash_return),'riskFreeReturn':text(rf),'minimumAcceptableReturn':text(mar),'benchmarkAssetId':'manual:benchmark','confidence':text(confidence),'minimumTailObservations':1}
    expected={'mean':mean(p),'variance':variance,'downsideVariance':downside,'sharpeNumerator':mean(p)-rf,'sortinoNumerator':mean(p)-mar,'activeMean':mean(active),'trackingVariance':tracking,'beta':beta,'alpha':alpha,'cumulative':None if growth is None else growth-1,'drawdown':dd,'var':var,'es':es,'tailMass':mass,'hhi':sum((x*x for x in weights+[cash]),F(0))}
    cases.append({'input':request,'expected':{k:exact(v) for k,v in expected.items()},'expectedSample':len(p)})
print(json.dumps({'schemaVersion':'1','sourceClass':'SYNTHETIC_TEST','oracle':'Independent Python Fraction period/benchmark/cashflow-free linking and empirical fractional tail equations','cases':cases},separators=(',',':')))
