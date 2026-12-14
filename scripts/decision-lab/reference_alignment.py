"""Independent manual interval-alignment oracle; synthetic Fraction data only."""
from fractions import Fraction as F
from datetime import datetime, timedelta, timezone
import json

def instant(day):return (datetime(2026,1,1,tzinfo=timezone.utc)+timedelta(days=day)).strftime('%Y-%m-%dT%H:%M:%SZ')
def decimal_hundredths(value):return ('-' if value<0 else '')+f'0.{abs(value):02d}'
def exact(value):return None if value is None else {'numerator':str(value.numerator),'denominator':str(value.denominator)}
def moments(values):
    if not values:return None,None
    mean=sum(values,F(0))/len(values)
    return mean,None if len(values)<2 else sum(((x-mean)**2 for x in values),F(0))/(len(values)-1)
cases=[]
for seed in range(32):
    size=2+seed%3
    series=[]
    for asset in range(size):
        days=[day for day in range(1,9) if (day+asset*2+seed)%(3+seed%3)!=0]
        if seed==30:days=[asset+1]
        if seed==31:days=[1]
        rows=[{'startAt':instant(day),'endAt':instant(day+1),'value':decimal_hundredths((day*7+asset*11+seed)%21-10)} for day in days]
        # Integer formatting creates exact hundredth inputs; no binary float is used.
        series.append({'assetId':f'manual:asset{asset}','quoteCurrency':'USD','source':{'sourceClass':'SYNTHETIC_TEST','label':f'Alignment oracle {seed}/{asset}','asOf':instant(20)},'observations':rows})
    panel={'schemaVersion':'1','modelId':'manual-aligned-returns','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','returnBasis':'PRICE_ONLY','periodSeconds':86400,'alignment':'COMMON_INTERVAL_INTERSECTION','series':series}
    common=set.intersection(*(set((x['startAt'],x['endAt']) for x in item['observations']) for item in series))
    intervals=sorted(common)
    aligned=[[F(next(x['value'] for x in item['observations'] if (x['startAt'],x['endAt'])==interval)) for interval in intervals] for item in series]
    n=len(intervals)
    means=[moments(values)[0] for values in aligned]
    variances=[moments(values)[1] for values in aligned]
    covariance=[[None if n<2 else sum(((a-means[i])*(b-means[j]) for a,b in zip(aligned[i],aligned[j])),F(0))/(n-1) for j in range(size)] for i in range(size)]
    contiguous=n>0 and all(intervals[i-1][1]==intervals[i][0] for i in range(1,n))
    growth=[]
    for values in aligned:
        value=F(1)
        for x in values:value*=1+x
        growth.append(value if contiguous else None)
    cases.append({'input':panel,'expected':{'n':n,'intervals':[{'startAt':a,'endAt':b} for a,b in intervals],'values':[[exact(x) for x in row] for row in aligned],'means':list(map(exact,means)),'variances':list(map(exact,variances)),'covariance':[[exact(x) for x in row] for row in covariance],'growth':list(map(exact,growth)),'dropped':[[{'startAt':x['startAt'],'endAt':x['endAt']} for x in item['observations'] if (x['startAt'],x['endAt']) not in common] for item in series]}})
print(json.dumps({'schemaVersion':'1','sourceClass':'SYNTHETIC_TEST','oracle':'Independent Python set intersection and Fraction statistics','cases':cases},separators=(',',':')))
