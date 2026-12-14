/** Immediate manual holdings/action/shock accounting, not historical performance. */
import {Decimal,ZERO,ONE,sum,requireValue} from './decimal.mjs';
import {assetId,record} from './contracts.mjs';
import {normalizeState,stateMetrics,stateSnapshot} from './state.mjs';
import {simulateManualSequence} from './strategy-comparison.mjs';
import {manualInput,manualOutput} from './manual-model-contract.mjs';

export function evaluatePortfolioImpact(input){
 const request=manualInput(input,'manual-portfolio-impact',['currentState','actions','shocks']);
 const initial=normalizeState(request.currentState),baseId=`currency:${request.baseCurrency.toLowerCase()}`;
 requireValue(initial.baseCurrency===request.baseCurrency&&initial.asOf===request.asOf,'CONTEXT_MISMATCH','State currency and valuation time must match the scenario');
 const marks=new Map(initial.assets.map(a=>[a.id,a.price]));marks.set(baseId,ONE);
 for(const debt of initial.liabilities){if(marks.has(debt.assetId))requireValue(marks.get(debt.assetId).cmp(debt.price)===0,'INCONSISTENT_MARK','One asset identity requires one common manual valuation');else marks.set(debt.assetId,debt.price);}
 requireValue(Array.isArray(request.shocks)&&request.shocks.length<=128,'INPUT_LIMIT','At most 128 explicit asset shocks are supported');
 const shocks=new Map();
 for(const shock of request.shocks){record(shock,['assetId','fraction']);const id=assetId(shock.assetId),fraction=Decimal.parse(shock.fraction);requireValue(marks.has(id)&&!shocks.has(id),'INVALID_SHOCK','Use distinct identities present in the state');requireValue(fraction.cmp(ONE.neg())>=0,'INVALID_SHOCK','A price shock cannot fall below -100%');if(id===baseId)requireValue(fraction.n===0n,'UNSUPPORTED_FX','Base accounting currency stays one; FX shocks are unsupported');shocks.set(id,fraction);}
 const path=simulateManualSequence(request.currentState,request.actions);
 if(path.status!=='COMPLETE')return manualOutput(request,{},'Stop on the first infeasible, invalid or unsupported action; no later action is simulated',{status:path.status,path,baseline:stateSnapshot(initial),proposed:null});
 function summary(state,stressed){
  const price=(id,value)=>stressed?value.mul(ONE.add(shocks.get(id)??ZERO)):value;
  const assets=state.assets.map(a=>({id:a.id,quantity:a.quantity,value:a.quantity.mul(price(a.id,a.price)),lockedValue:a.lockedQuantity.mul(price(a.id,a.price))}));
  const debts=state.liabilities.map(d=>({id:d.id,assetId:d.assetId,quantity:d.quantity,value:d.quantity.mul(price(d.assetId,d.price))}));
  const assetValue=sum(assets.map(a=>a.value)),debtValue=sum(debts.map(d=>d.value)),equity=assetValue.add(state.cash).sub(debtValue),denominator=equity.n>0n?equity:null;
  const weights=[{id:'cash',kind:'CASH',value:state.cash,weight:denominator?state.cash.div(denominator):null},...assets.map(a=>({id:a.id,kind:'ASSET',value:a.value,weight:denominator?a.value.div(denominator):null})),...debts.map(d=>({id:d.id,kind:'LIABILITY',value:d.value.neg(),weight:denominator?d.value.neg().div(denominator):null}))];
  const grossAssetExposure=assetValue,nonCashDebtExposure=sum(debts.filter(d=>d.assetId!==baseId).map(d=>d.value));
  return {cash:state.cash,availableCash:state.cash.sub(state.restrictedCash),assetValue,liabilities:debtValue,equity,assets,debts,weights,grossInvestedExposure:grossAssetExposure.add(nonCashDebtExposure),netInvestedExposure:grossAssetExposure.sub(nonCashDebtExposure),ratiosDefined:!!denominator};
 }
 const baseline=summary(initial,false),proposed=summary(path.afterState,false),baselineStress=summary(initial,true),proposedStress=summary(path.afterState,true);
 const tradedNotional=sum(request.actions.filter(a=>['buy','sell'].includes(a.kind)).map(a=>Decimal.parse(a.quantity).mul(Decimal.parse(a.executionPrice)))),before=stateMetrics(initial);
 return manualOutput(request,{beforeEquity:[baseline.equity,request.baseCurrency],proposedEquity:[proposed.equity,request.baseCurrency],equityChange:[proposed.equity.sub(baseline.equity),request.baseCurrency],baselineStressedEquity:[baselineStress.equity,request.baseCurrency],proposedStressedEquity:[proposedStress.equity,request.baseCurrency],baselineStressPnl:[baselineStress.equity.sub(baseline.equity),request.baseCurrency],proposedStressPnl:[proposedStress.equity.sub(proposed.equity),request.baseCurrency],actionFees:[path.totalFees,request.baseCurrency],tradedNotional:[tradedNotional,request.baseCurrency],twoSidedTurnover:[before.equity.n>0n?tradedNotional.div(before.equity):null,'fraction of initial equity']},'Exact immutable shared buy/sell/borrow/repay accounting, followed by simultaneous explicit asset-price shocks on holdings and debts; omitted identities have explicitly unchanged marks',{baseline,proposed,baselineStress,proposedStress,path,shocks:request.shocks,warnings:['Manual same-time valuation, not observed returns, executable quotes, dynamic NAV performance, tax accounting or protocol eligibility.','Missing shock entries mean unchanged scenario marks; no market price or probability is inferred.','Cash remains in the base accounting unit. Collateral is already part of assets and is not added again. Debt principal is a liability, not a fee.','Asset, cash and liability weights use positive equity; signed weights can exceed one. Nonpositive equity makes every weight undefined. Gross invested exposure includes assets plus non-base debt exposure; net subtracts that debt.','Turnover is total buy plus sell assumed execution notional divided by initial positive equity, without a half-turnover factor. Borrow/repay principal is excluded.','No margin, liquidity, borrow cap, liquidation, collateral withdrawal, short-sale or execution feasibility is established.'],constraintCompleteness:'PARTIAL'});
}
