"""Independent Fraction decomposition vectors. Synthetic assumptions, not market data."""
from fractions import Fraction as F
from pathlib import Path
import itertools
import json
import sys

def exact(value):
    return None if value is None else {'numerator':str(value.numerator),'denominator':str(value.denominator)}

def vectors():
    source={'sourceLabel':'Independent manual Fraction vector','sourceAsOf':'2026-01-01T00:00:00Z','maximumAgeSeconds':300}
    rows=[]
    for amount,debt,outer,inner,eth_return,usd_return in itertools.product(['100','1000'],['0','40'],['0.5','1'],['0.6','0.8'],['-0.2','0.1'],['-0.05','0']):
        root=F(outer);nested=F(inner);eth_weight=root*nested;usd_weight=root*F('0.2')+(1-root)/2;residual=1-eth_weight-usd_weight
        positions=[{'positionId':'holding','nodeId':'root','side':'ASSET','value':amount,**source}]
        if F(debt)>0:positions.append({'positionId':'debt','nodeId':'root','side':'LIABILITY','value':debt,**source})
        nodes=[{'id':name,'kind':'ASSET' if asset else 'COMPOSITE','assetId':asset,**source} for name,asset in [('root',None),('nested',None),('eth','manual:eth'),('usd','manual:usd')]]
        half_remainder=str((1-F(outer))/2) if outer=='1' else '0.25'
        links=[{'from':'root','to':'nested','weight':outer},{'from':'nested','to':'eth','weight':inner},{'from':'nested','to':'usd','weight':'0.2'}]
        if outer!='1':links.append({'from':'root','to':'usd','weight':half_remainder})
        request={'schemaVersion':'1','modelId':'manual-hidden-exposure','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','asOf':'2026-01-01T00:00:00Z','positions':positions,'nodes':nodes,'economicLinks':links,'dependencies':[],'operationalLinks':[],'shocks':[{'assetId':'manual:eth','return':eth_return},{'assetId':'manual:usd','return':usd_return}]}
        gross=F(amount)+F(debt);net=F(amount)-F(debt);pnl=net*(eth_weight*F(eth_return)+usd_weight*F(usd_return));full=pnl if residual==0 else None
        metrics={'assetValue':F(amount),'liabilityValue':F(debt),'grossValue':gross,'netValue':net,'resolvedGrossValue':gross*(eth_weight+usd_weight),'unknownGrossValue':gross*residual,'knownShockPnl':pnl,'fullShockPnl':full,'terminalNetValue':None if full is None else net+full}
        leaves={key:{'assetValue':exact(F(amount)*weight),'liabilityValue':exact(F(debt)*weight),'netValue':exact(net*weight)} for key,weight in [('manual:eth',eth_weight),('manual:usd',usd_weight)]}
        rows.append({'input':request,'expected':{key:exact(value) for key,value in metrics.items()},'leaves':leaves})
    return {'sourceClass':'SYNTHETIC_TEST','referenceVersion':'1','method':'Independent Python Fraction recursive weight and signed ledger identities','cases':rows}

if __name__=='__main__':
    target=Path(__file__).resolve().parents[2]/'packages/decision-lab/test/exposure-reference-v1.json'
    text=json.dumps(vectors(),separators=(',',':'))+'\n'
    if '--check' in sys.argv:
        assert target.read_text(encoding='utf-8')==text,'Independent exposure reference drift'
    else:
        target.write_text(text,encoding='utf-8')
