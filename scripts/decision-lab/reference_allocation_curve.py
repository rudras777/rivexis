"""Independent Fraction ledger/ranking for nested return floors. No product imports."""
from fractions import Fraction as F
from pathlib import Path
import json,sys
from reference_allocation import vectors,exact

def generate():
 floors=['0.05','0.1','0.15','0.3'];cases=[]
 for base in vectors()['cases']:
  req=base['input'];n=req['gridDivisions'];initial=[F(100),F(0)];cash=F(req['currentState']['cash']);wealth=sum(initial)+cash;lot=F(req['assetTerms'][0]['tradeLot']);fixed=F(req['assetTerms'][0]['feeFixed']);rate=F(req['assetTerms'][0]['feeRate']);seen=set();candidates=[]
  for identity,units in [('baseline',None)]+[(f'grid-{i}-{j}-{n-i-j}',[i,j,n-i-j]) for i in range(n+1) for j in range(n-i+1)]:
   orders=[]
   if units is not None:
    for index,quantity in enumerate(initial):
     difference=wealth*F(units[index],n)-quantity;size=(abs(difference)//lot)*lot
     if not size:continue
     raw=(fixed+size*rate)/F('0.01');fee=F(-(-raw.numerator//raw.denominator))*F('0.01');orders.append(('buy' if difference>0 else 'sell',index,size,fee))
   orders.sort(key=lambda o:0 if o[0]=='sell' else 1);signature=tuple(orders)
   if signature in seen:continue
   seen.add(signature);balance=cash;holdings=initial[:];fees=F(0);turnover=F(0);valid=True
   for kind,index,size,fee in orders:
    balance+=(size if kind=='sell' else -size)-fee;holdings[index]+=-size if kind=='sell' else size;fees+=fee;turnover+=size
    if balance<0 or holdings[index]<0:valid=False;break
   if not valid:continue
   equity=balance+sum(holdings)
   if balance/equity>F(req['maximumCashWeight']):continue
   weights=[x/equity for x in holdings];variance=sum(weights[i]*weights[j]*F(req['covariance'][i][j]) for i in range(2) for j in range(2));net=(balance+holdings[0]*F('1.1')+holdings[1]*F('1.2'))/wealth-1
   candidates.append({'id':identity,'variance':variance,'net':net,'fees':fees,'turnover':turnover/wealth})
  points=[]
  for floor in floors:
   accepted=[r for r in candidates if r['net']>=F(floor)];accepted.sort(key=lambda r:(r['variance'],-r['net'],r['fees'],r['turnover'],r['id']));best=accepted[0] if accepted else None
   points.append({'id':best['id'] if best else None,'variance':exact(best['variance']) if best else None,'net':exact(best['net']) if best else None,'fees':exact(best['fees']) if best else None,'accepted':len(accepted)})
  cases.append({'input':req,'points':points})
 return {'sourceClass':'SYNTHETIC_TEST','floors':floors,'cases':cases}

if __name__=='__main__':
 target=Path(__file__).resolve().parents[2]/'packages/decision-lab/test/allocation-curve-reference-v1.json';text=json.dumps(generate(),separators=(',',':'))+'\n'
 if '--check' in sys.argv:assert target.read_text(encoding='utf-8')==text,'Curve reference drift'
 else:target.write_text(text,encoding='utf-8')
 print('64 independent Fraction curve ledgers: PASS')
