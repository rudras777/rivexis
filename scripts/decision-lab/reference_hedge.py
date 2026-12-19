"""Independent exact Fraction hedge-scenario vectors; synthetic, never market history."""
import json
import sys
from fractions import Fraction as F
from pathlib import Path

def exact(value):
    return None if value is None else {'numerator': str(value.numerator), 'denominator': str(value.denominator)}

def vectors():
    rows=[]
    for position_side in ['LONG','SHORT']:
        for hedge_side in ['LONG','SHORT']:
            for position_return,hedge_return in [('-1','-1'),('-0.1','-0.08'),('0.1','0.12')]:
                for notional in ['5000','20000']:
                    for funding in ['-20','20']:
                        request={'schemaVersion':'1','modelId':'manual-hedge-comparison','modelVersion':'0.1.0','dataMode':'MANUAL_HYPOTHETICAL','baseCurrency':'USD','assetId':'manual:covered','hedgeAssetId':'manual:covered','asOf':'2026-01-01T00:00:00Z','horizonAt':'2026-01-02T00:00:00Z','sourceLabel':'Independent synthetic Fraction vector','sourceAsOf':'2026-01-01T00:00:00Z','maximumAgeSeconds':300,'positionSide':position_side,'positionNotional':'10000','positionReturn':position_return,'hedgeSide':hedge_side,'hedgeNotional':notional,'hedgeReturn':hedge_return,'positionCosts':'5','entryFee':'10','exitFee':'11','fundingPaid':funding,'borrowCosts':'3','rollCosts':'2','otherCosts':'1','allocatedMargin':'2000','initialMarginRequirement':'1500','availableCash':'2500'}
                        spot_sign=1 if position_side=='LONG' else -1
                        hedge_sign=1 if hedge_side=='LONG' else -1
                        spot=F(10000)*spot_sign*F(position_return)
                        hedge=F(notional)*hedge_sign*F(hedge_return)
                        costs=F(27)+F(funding)
                        unhedged=spot-F(5);increment=hedge-costs;hedged=unhedged+increment
                        before_loss=max(-unhedged,F(0));after_loss=max(-hedged,F(0))
                        expected={'positionScenarioPnl':spot,'hedgeGrossPnl':hedge,'knownHedgeCosts':costs,'totalHedgeCosts':costs,'unhedgedNetPnl':unhedged,'hedgedNetPnl':hedged,'incrementalHedgePnl':increment,'unhedgedLoss':before_loss,'hedgedLoss':after_loss,'scenarioLossReduction':before_loss-after_loss,'notionalCoverage':F(notional)/F(10000),'grossReferenceExposure':F(10000)+F(notional),'matchedAssetNetReferenceExposure':F(10000)*spot_sign+F(notional)*hedge_sign,'returnDifference':F(hedge_return)-F(position_return),'minimumOpeningCash':F(1510),'allocatedHedgeCapital':F(2000),'cashAfterAllocation':F(500),'initialCapitalAfterEntryFee':F(1990),'declaredMarginGap':F(0),'theoreticalEndingHedgeAccount':F(2000)+increment,'theoreticalCapitalDeficit':max(-F(2000)-increment,F(0))}
                        rows.append({'input':request,'expected':{key:exact(value) for key,value in expected.items()}})
    return {'referenceVersion':'1','sourceClass':'SYNTHETIC_TEST','method':'Independent Python stdlib Fraction; signed cash flow and margin-transfer identities','cases':rows}

if __name__=='__main__':
    target=Path(__file__).resolve().parents[2]/'packages/decision-lab/test/hedge-reference-v1.json'
    text=json.dumps(vectors(),separators=(',',':'))+'\n'
    if '--check' in sys.argv:
        assert target.read_text(encoding='utf-8')==text, 'Independent hedge reference drift'
    else:
        target.write_text(text,encoding='utf-8')
