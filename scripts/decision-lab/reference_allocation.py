"""Independent exhaustive small-grid Fraction accounting. No product imports or market data."""
from fractions import Fraction as F
from pathlib import Path
import itertools
import json
import sys

def exact(value):
    return None if value is None else {'numerator':str(value.numerator),'denominator':str(value.denominator)}

def vectors():
    rows=[]
    for divisions,lot,costs,cash,max_cash,covariance in itertools.product([2,4],['1','3'],[('0','0'),('1','0.001')],['0','10'],['0','0.5'],[[['0.04','0'],['0','0.04']],[['0.04','0.015'],['0.015','0.09']]]):
        fixed,rate=costs;wealth=F(100)+F(cash);seen=set();candidates=[];attempts=0
        declarations=[('baseline',None)]+[(f'grid-{i}-{j}-{divisions-i-j}',[i,j,divisions-i-j]) for i in range(divisions+1) for j in range(divisions-i+1)]
        for identity,grid in declarations:
            attempts+=1;orders=[]
            if grid is not None:
                for index,current in enumerate([F(100),F(0)]):
                    target=wealth*F(grid[index],divisions);difference=target-current;quantity=(abs(difference)//F(lot))*F(lot)
                    if quantity==0:continue
                    charge=F(fixed)+quantity*F(rate);scaled=charge/F('0.01');fee=F((scaled.numerator+scaled.denominator-1)//scaled.denominator)*F('0.01')
                    orders.append(('buy' if difference>0 else 'sell',index,quantity,fee))
            orders=sorted(orders,key=lambda order:0 if order[0]=='sell' else 1)
            signature=tuple(orders)
            if signature in seen:continue
            seen.add(signature);balance=F(cash);holdings=[F(100),F(0)];fees=F(0);traded=F(0);valid=True
            for kind,index,quantity,fee in orders:
                balance+=(quantity if kind=='sell' else -quantity)-fee
                holdings[index]+=(-quantity if kind=='sell' else quantity);fees+=fee;traded+=quantity
                if balance<0 or holdings[index]<0:valid=False;break
            if not valid:continue
            equity=balance+sum(holdings);weights=[value/equity for value in holdings];cash_weight=balance/equity
            if cash_weight>F(max_cash):continue
            variance=sum(weights[i]*weights[j]*F(covariance[i][j]) for i in range(2) for j in range(2))
            ending=balance+holdings[0]*F('1.1')+holdings[1]*F('1.2');net=ending/wealth-1;turnover=traded/wealth
            candidates.append({'id':identity,'variance':variance,'net':net,'fees':fees,'turnover':turnover,'equity':equity,'cash':balance,'weights':weights,'cashWeight':cash_weight})
        candidates.sort(key=lambda row:(row['variance'],-row['net'],row['fees'],row['turnover'],row['id']))
        best=candidates[0] if candidates else None
        state={'schemaVersion':'1','baseCurrency':'USD','asOf':'2026-01-01T00:00:00Z','cash':cash,'restrictedCash':'0','assets':[{'id':'manual:a','quantity':'100','price':'1','decimals':2,'lockedQuantity':'0','collateralQuantity':'0'},{'id':'manual:b','quantity':'0','price':'1','decimals':2,'lockedQuantity':'0','collateralQuantity':'0'}],'liabilities':[]}
        request={'schemaVersion':'1','modelId':'manual-allocation-candidates','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','objective':'SAMPLED_MIN_VARIANCE','baseCurrency':'USD','asOf':state['asOf'],'horizonAt':'2026-02-01T00:00:00Z','sourceLabel':'Independent synthetic Fraction allocation','sourceAsOf':state['asOf'],'maximumAgeSeconds':300,'currentState':state,'assetTerms':[{'assetId':f'manual:{name}','buyPrice':'1','sellPrice':'1','tradeLot':lot,'feeFixed':fixed,'feeRate':rate,'maximumTradeQuantity':None,'minimumWeight':'0','maximumWeight':'1','expectedReturn':mean} for name,mean in [('a','0.1'),('b','0.2')]],'covarianceAssetIds':['manual:a','manual:b'],'covariance':covariance,'cashReturn':'0','minimumAvailableCash':'0','maximumCashWeight':max_cash,'maximumTurnover':'2','minimumExpectedNetReturn':None,'feeRoundingIncrement':'0.01','gridDivisions':divisions,'maximumResults':5,'stressScenarios':[]}
        metrics={'initialEquity':wealth,'bestPostTradeEquity':None if best is None else best['equity'],'bestAvailableCash':None if best is None else best['cash'],'bestTotalFees':None if best is None else best['fees'],'bestExecutionDrag':None if best is None else F(0),'bestVariance':None if best is None else best['variance'],'bestExpectedNetReturn':None if best is None else best['net'],'bestTurnover':None if best is None else best['turnover']}
        rows.append({'input':request,'expected':{key:exact(value) for key,value in metrics.items()},'bestId':None if best is None else best['id'],'bestAssetWeights':None if best is None else [exact(value) for value in best['weights']],'bestCashWeight':None if best is None else exact(best['cashWeight']),'iterations':attempts,'acceptedCandidates':len(candidates)})
    return {'sourceClass':'SYNTHETIC_TEST','referenceVersion':'1','method':'Independent exhaustive Python Fraction ledger and covariance ranking over small grids','cases':rows}

if __name__=='__main__':
    path=Path(__file__).resolve().parents[2]/'packages/decision-lab/test/allocation-reference-v1.json'
    text=json.dumps(vectors(),separators=(',',':'))+'\n'
    if '--check' in sys.argv:
        assert path.read_text(encoding='utf-8')==text,'Independent allocation reference drift'
    else:
        path.write_text(text,encoding='utf-8')
