"""Independent Fraction buy-and-hold ledger; no product imports or price feed."""
from fractions import Fraction as F
from pathlib import Path
from datetime import datetime, timedelta
import json
import sys

def wire(value):
    return {'numerator': str(value.numerator), 'denominator': str(value.denominator)}

def finite(value):
    # All generated inputs have at most two places; never round a reference.
    units=value*100
    assert units.denominator == 1
    sign='-' if units < 0 else ''
    units=abs(units.numerator)
    return f'{sign}{units//100}.{units%100:02d}'

def stamp(day):
    return (datetime(2026,1,1)+timedelta(days=day)).strftime('%Y-%m-%dT00:00:00Z')

cases=[]
for case in range(64):
    count=1+case%4
    assets=[{'id':f'manual:asset{j}', 'quantity':str(2+(case*3+j)%11), 'price':str(1+(case+j)%7), 'decimals':2, 'lockedQuantity':'1', 'collateralQuantity':'1'} for j in range(count)]
    returns=[[F(-2+(case+j*2+k)%6,10) for k in range(4)] for j in range(count)]
    cash=F(case%17)
    cash_return=[F(0),F(1,100),F(-2,100)][case%3]
    values=[F(a['quantity'])*F(a['price']) for a in assets]
    initial=cash+sum(values)
    navs=[initial]
    draws=[F(0)]
    peak=initial
    peak_index=0
    worst=F(0)
    worst_peak=0
    trough=0
    for k in range(4):
        values=[value*(1+returns[j][k]) for j,value in enumerate(values)]
        cash*=1+cash_return
        nav=cash+sum(values)
        navs.append(nav)
        if nav>peak:
            peak=nav
            peak_index=k+1
        draw=nav/peak-1
        draws.append(draw)
        if draw<worst:
            worst=draw
            worst_peak=peak_index
            trough=k+1
    recovery=next((i for i in range(trough+1,5) if navs[i]>=navs[worst_peak]),None) if worst else None
    pnl=navs[-1]-initial
    metrics={'initialEquity':initial,'endingEquity':navs[-1],'pricePnl':pnl,'priceLoss':max(F(0),-pnl),'cumulativeReturn':pnl/initial,'maximumDrawdown':worst,'lossAtMaximumDrawdown':navs[worst_peak]-navs[trough] if worst else F(0),'endingModeledCash':cash}
    request={'schemaVersion':'1','modelId':'manual-path-replay','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','asOf':stamp(4),'convention':'BUY_AND_HOLD_PRICE_ONLY','startAt':stamp(0),'endAt':stamp(4),'initialState':{'schemaVersion':'1','baseCurrency':'USD','asOf':stamp(0),'cash':str(case%17),'restrictedCash':str(case%17//2),'assets':assets,'liabilities':[]},'initialSource':{'label':'Synthetic holdings and cash','asOf':stamp(0)},'cashReturn':finite(cash_return),'maximumSourceAgeSeconds':31536000,'panel':{'schemaVersion':'1','modelId':'manual-aligned-returns','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','returnBasis':'PRICE_ONLY','periodSeconds':86400,'alignment':'EXACT_INTERVAL_MATCH','series':[{'assetId':a['id'],'quoteCurrency':'USD','source':{'sourceClass':'SYNTHETIC_TEST','label':'Independent synthetic price returns','asOf':stamp(4)},'observations':[{'startAt':stamp(k),'endAt':stamp(k+1),'value':finite(returns[j][k])} for k in range(4)]} for j,a in enumerate(assets)]}}
    cases.append({'id':f'fraction-replay-{case+1:02d}','input':request,'expected':{key:wire(value) for key,value in metrics.items()},'navs':[wire(v) for v in navs],'drawdowns':[wire(v) for v in draws],'terminalValues':[wire(v) for v in values],'drawdown':{'peakAt':stamp(worst_peak) if worst else None,'troughAt':stamp(trough) if worst else None,'recoveredAt':stamp(recovery) if recovery is not None else None,'recoveryStatus':'NO_DRAWDOWN' if not worst else 'RECOVERED' if recovery is not None else 'NOT_RECOVERED_IN_WINDOW','periodsToRecovery':recovery-trough if recovery is not None else None}})
payload=json.dumps({'sourceClass':'SYNTHETIC_TEST','referenceVersion':'1','method':'Independent exact Fraction recurrence over unchanged quantities, cash growth, NAV and peak/trough recovery','cases':cases},separators=(',',':'))+'\n'
target=Path(__file__).resolve().parents[2]/'packages/decision-lab/test/path-replay-reference-v1.json'
if '--check' in sys.argv:
    assert target.read_text(encoding='utf-8')==payload,'Reference vectors differ'
else:
    target.write_text(payload,encoding='utf-8',newline='\n')
