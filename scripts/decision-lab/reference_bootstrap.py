"""Independent SHA counter interoperability and Fraction simulation witnesses. No network."""
from fractions import Fraction as F
from pathlib import Path
import hashlib,json,sys
root=Path(__file__).resolve().parents[2]
target=root/'packages/decision-lab/test/bootstrap-reference-v1.json'
def decimal(x):
 scaled=x*1000;assert scaled.denominator==1
 n=scaled.numerator;return ('-' if n<0 else '')+f'{abs(n)//1000}.{abs(n)%1000:03d}'.rstrip('0').rstrip('.')
def exact(x): return {'numerator':str(x.numerator),'denominator':str(x.denominator)}
def indices(seed,rows,n):
 out=[];counter=0;limit=(2**32//rows)*rows
 while len(out)<n:
  raw=hashlib.sha256(f'RIVEXIS_BOOTSTRAP_INDEX_V1|{seed}|{counter}'.encode()).digest();counter+=1
  for i in range(0,32,4):
   word=int.from_bytes(raw[i:i+4],'big')
   if word<limit:out.append(word%rows)
   if len(out)==n:break
 return out
vectors=[]
for case in range(32):
 rows=2+case%7;steps=1+case%8;paths=16 if case%2 else 32;confidence=F(3,4) if case%3 else F(19,20)
 cash=F(case%4);cash_return=F(case%3,1000)
 assets=[{'id':f'manual:asset{i}','quantity':str(i+1),'price':str(10+i*7),'decimals':2,'lockedQuantity':'0','collateralQuantity':'0'} for i in range(1+case%3)]
 returns=[[F((j*7+i*3+case)%19-9,100) for j in range(rows)] for i in range(len(assets))]
 seeds=[case*101+7,case*101+42,case*101+99]
 initial=cash+sum(F(a['quantity'])*F(a['price']) for a in assets)
 batches=[]
 for seed in seeds:
  chosen=indices(seed,rows,paths*steps);endings=[];draws=[];witness=[]
  for path in range(paths):
   values=[F(a['quantity'])*F(a['price']) for a in assets];money=cash;nav=initial;peak=initial;worst=F(0);points=[{'step':0,'nav':exact(nav),'drawdown':exact(F(0))}]
   for step,index in enumerate(chosen[path*steps:(path+1)*steps],1):
    values=[v*(1+returns[i][index]) for i,v in enumerate(values)];money*=1+cash_return;nav=money+sum(values);peak=max(peak,nav);dd=nav/peak-1;worst=min(worst,dd);points.append({'step':step,'nav':exact(nav),'drawdown':exact(dd)})
   endings.append(nav);draws.append(worst)
   if path==0:witness=points
  losses=sorted(initial-value for value in endings);mass=(1-confidence)*paths
  if mass<5:var=es=None
  else:
   rank=(confidence.numerator*paths+confidence.denominator-1)//confidence.denominator;var=losses[rank-1];remaining=mass;weighted=F(0)
   for loss in reversed(losses):
    weight=min(F(1),remaining);weighted+=loss*weight;remaining-=weight
    if remaining==0:break
   es=weighted/mass
  ordered=sorted(endings);low,high=ordered[0],ordered[-1]
  if low==high:counts=[paths]
  else:
   counts=[0]*8
   for value in endings: counts[min(7,int((value-low)*8/(high-low)))]+=1
  batches.append({'seed':seed,'indices':chosen[:steps],'firstEndings':[exact(x) for x in endings[:8]],'witness':witness,'histogramCounts':counts,'metrics':{k:None if v is None else exact(v) for k,v in {'medianEndingValue':ordered[(paths+1)//2-1],'lossVaR':var,'tailMeanLoss':es,'worstDrawdown':min(draws),'lossFrequency':F(sum(v<initial for v in endings),paths)}.items()}})
 vectors.append({'case':case,'rows':rows,'steps':steps,'pathsPerBatch':paths,'confidence':decimal(confidence),'cash':str(case%4),'cashReturn':decimal(cash_return),'assets':assets,'returns':[[decimal(v) for v in r] for r in returns],'batches':batches})
report={'version':'1','method':'Independent Python hashlib interoperability and Fraction accounting/peak/tail ledger','vectors':vectors}
text=json.dumps(report,separators=(',',':'))+'\n'
if '--check' in sys.argv:
 if target.read_text(encoding='utf-8')!=text:raise SystemExit('Reference artifact differs')
 print('32 independent bootstrap vectors: PASS')
else:target.write_text(text,encoding='utf-8',newline='\n');print('Wrote32 independent bootstrap vectors')
