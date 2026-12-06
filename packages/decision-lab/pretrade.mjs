/** Manual scenarios only. Exact rational kernels; no venue, quote, oracle or execution adapter. */
import {Decimal,ZERO,ONE,nonnegative,positive,min,requireValue} from './decimal.mjs';
import {record,currency,assetId,timestamp,exactMetric,deepFreeze} from './contracts.mjs';

const COMMON=['schemaVersion','modelId','modelVersion','dataMode','baseCurrency','assetId','asOf'];
export const PRETRADE_MODELS=deepFreeze({
 'manual-spot':{version:'0.1.0',purpose:'Single acquired batch with weighted-average illustrative cost allocation'},
 'manual-linear':{version:'0.1.0',purpose:'Linear contract scenario before venue liquidation'},
 'manual-sizing':{version:'0.1.0',purpose:'Bounded lot sizing against explicit loss and capital constraints'},
 'manual-dilution':{version:'0.1.0',purpose:'Conditional circulating-supply valuation'},
});
function validate(input,id,fields,optional=[]){
 record(input,[...COMMON,...fields,...optional],[...COMMON,...fields]);
 requireValue(input.schemaVersion==='1'&&input.modelId===id&&input.modelVersion===PRETRADE_MODELS[id].version,'UNSUPPORTED_MODEL','Unsupported manual model/version');
 requireValue(input.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Only explicit manual assumptions are accepted');
 currency(input.baseCurrency);assetId(input.assetId);timestamp(input.asOf);
}
function result(input,metrics,{warnings=[],excluded=[],partial=false,method}={}){
 return deepFreeze({schemaVersion:'1',modelId:input.modelId,modelVersion:input.modelVersion,status:partial?'PARTIAL':'COMPLETE',dataMode:'MANUAL_HYPOTHETICAL',financialMetrics:Object.fromEntries(Object.entries(metrics).map(([key,[value,unit]])=>[key,exactMetric(value,unit,method)])),warnings,excludedConstraints:excluded,computationMethod:method,inputEvidence:{sourceClass:'MANUAL_HYPOTHETICAL',asOf:input.asOf,baseCurrency:input.baseCurrency,assetId:assetId(input.assetId)},provenance:{providerRequests:0,verifiedObservation:false},roundingPolicy:{intermediate:'Exact rational; no intermediate rounding',lot:'Floor only where explicitly specified',display:'18 decimals half-even; exact fractions retained'}});
}
function fraction(value,label,{allowOne=true}={}){
 const n=nonnegative(value,label);requireValue(n.cmp(ONE)<=(allowOne?0:-1),'INVALID_RATE',`${label} must be between zero and ${allowOne?'one inclusive':'one exclusive'}`);return n;
}
function floorLot(quantity,lot){const steps=quantity.div(lot);return new Decimal(steps.n/steps.d).mul(lot)}
function feeRule(input){
 record(input,['kind','currency','value']);requireValue(['FIXED','RATE'].includes(input.kind)&&['BASE','QUOTE'].includes(input.currency),'UNSUPPORTED_FEE','Choose fixed/rate and base/quote fee convention');
 const value=input.kind==='RATE'?fraction(input.value,'Fee rate'):nonnegative(input.value,'Fixed fee');return {...input,value};
}
function feeAmount(rule,q,price){return rule.kind==='FIXED'?rule.value:rule.value.mul(rule.currency==='BASE'?q:q.mul(price))}
function cost(value,label,excluded){if(value===null){excluded.push(label);return ZERO}return nonnegative(value,label)}

export function evaluateSpotRoundTrip(input){
 validate(input,'manual-spot',['entryPrice','exitPrice','saleQuantity','lotSize','availableCash','entryFee','exitFee','entryOtherCosts','exitOtherCosts'],['quantity','quoteBudget']);
 requireValue(Object.hasOwn(input,'quantity')!==Object.hasOwn(input,'quoteBudget'),'EXCLUSIVE_AMOUNT','Supply quantity or quote budget, exclusively');
 const entry=positive(input.entryPrice,'Entry price'),exit=positive(input.exitPrice,'Exit price'),lot=positive(input.lotSize,'Lot size'),cash=nonnegative(input.availableCash,'Available cash');
 const entryFee=feeRule(input.entryFee),exitFee=feeRule(input.exitFee),excluded=[];
 const entryCosts=cost(input.entryOtherCosts,'Entry other costs',excluded),exitCosts=cost(input.exitOtherCosts,'Exit other costs',excluded);
 let q;
 if(Object.hasOwn(input,'quantity')){q=positive(input.quantity,'Acquired gross quantity');requireValue(floorLot(q,lot).cmp(q)===0,'INVALID_LOT','Acquired gross quantity must be a whole lot multiple')}
 else{
  const budget=positive(input.quoteBudget,'Quote budget');requireValue(budget.cmp(cash)<=0,'INFEASIBLE','Quote budget exceeds available cash');
  const fixed=entryFee.kind==='FIXED'&&entryFee.currency==='QUOTE'?entryFee.value:ZERO;
  const rate=entryFee.kind==='RATE'&&entryFee.currency==='QUOTE'?entryFee.value:ZERO;
  requireValue(budget.cmp(entryCosts.add(fixed))>0,'INFEASIBLE','Budget does not cover acquisition costs');
  q=floorLot(budget.sub(entryCosts).sub(fixed).div(entry.mul(ONE.add(rate))),lot);
  requireValue(q.n>0n,'INFEASIBLE','Budget cannot acquire a whole lot');
 }
 const buyFee=feeAmount(entryFee,q,entry),acquired=q.sub(entryFee.currency==='BASE'?buyFee:ZERO);
 requireValue(acquired.n>0n,'INFEASIBLE','Base fee leaves no acquired quantity');
 const outlay=q.mul(entry).add(entryFee.currency==='QUOTE'?buyFee:ZERO).add(entryCosts);
 requireValue(outlay.cmp(cash)<=0,'INFEASIBLE','Acquisition exceeds available cash');
 const sold=positive(input.saleQuantity,'Gross sold quantity');requireValue(floorLot(sold,lot).cmp(sold)===0,'INVALID_LOT','Sold quantity must be a whole lot multiple');
 const saleFee=feeAmount(exitFee,sold,exit),inventoryDebit=sold.add(exitFee.currency==='BASE'?saleFee:ZERO);
 requireValue(inventoryDebit.cmp(acquired)<=0,'INFEASIBLE','Sale plus base fee exceeds acquired holdings');
 const assignedBasis=outlay.mul(inventoryDebit).div(acquired),proceeds=sold.mul(exit).sub(exitFee.currency==='QUOTE'?saleFee:ZERO).sub(exitCosts),remainingCash=cash.sub(outlay).add(proceeds);
 requireValue(remainingCash.n>=0n,'INFEASIBLE','Sale costs exceed available cash and gross proceeds');
 const remainingQuantity=acquired.sub(inventoryDebit),remainingBasis=outlay.sub(assignedBasis),pnl=proceeds.sub(assignedBasis);
 const quoteExitRate=exitFee.kind==='RATE'&&exitFee.currency==='QUOTE'?exitFee.value:ZERO,quoteExitFixed=exitFee.kind==='FIXED'&&exitFee.currency==='QUOTE'?exitFee.value:ZERO;
 const denominator=sold.mul(ONE.sub(quoteExitRate));
 const breakEven=denominator.n>0n&&!excluded.length?assignedBasis.add(quoteExitFixed).add(exitCosts).div(denominator):null;
 return result(input,{acquisitionOutlay:[outlay,input.baseCurrency],acquiredNetQuantity:[acquired,'base units'],inventoryDebit:[inventoryDebit,'base units'],saleNetProceeds:[proceeds,input.baseCurrency],assignedAcquisitionBasis:[assignedBasis,input.baseCurrency],modeledRealizedPnL:[pnl,input.baseCurrency],returnOnAssignedAcquisitionOutlay:[pnl.div(assignedBasis),'fraction'],remainingQuantity:[remainingQuantity,'base units'],remainingAcquisitionBasis:[remainingBasis,input.baseCurrency],remainingCash:[remainingCash,input.baseCurrency],remainingGrossAssetExposure:[remainingQuantity.mul(exit),input.baseCurrency],breakEvenExitPrice:[breakEven,`${input.baseCurrency}/base unit`]},
  {method:'Single acquired batch; exact weighted-average illustrative basis; entry base fee deducted from purchase and exit base fee charged additionally from inventory',partial:excluded.length>0,excluded,warnings:['Assumed executable prices include any spread/slippage. No additional spread is inferred.','Tax accounting, pre-existing lots, locked holdings, swap outputs and venue precision rules are unsupported.',...(excluded.length?['Missing other costs are excluded; P&L is partial and break-even is undefined.']:[])]});
}

export function evaluateLinearScenario(input){
 validate(input,'manual-linear',['side','quantity','multiplier','entryPrice','exitPrice','allocatedEquity','entryFee','exitFeeRate','fundingPaid','otherCosts']);
 requireValue(['LONG','SHORT'].includes(input.side),'INVALID_SIDE','Choose LONG or SHORT');
 const q=positive(input.quantity,'Quantity'),m=positive(input.multiplier,'Contract multiplier'),entry=positive(input.entryPrice,'Entry'),exit=positive(input.exitPrice,'Exit'),margin=nonnegative(input.allocatedEquity,'Allocated equity');
 const entryFee=nonnegative(input.entryFee,'Entry fee'),exitRate=fraction(input.exitFeeRate,'Exit fee rate',{allowOne:false}),funding=Decimal.parse(input.fundingPaid),excluded=[],other=cost(input.otherCosts,'Other costs',excluded);
 const units=q.mul(m),notional=units.mul(entry),direction=input.side==='LONG'?ONE:ONE.neg(),gross=units.mul(exit.sub(entry)).mul(direction),exitFee=units.mul(exit).mul(exitRate),fixed=entryFee.add(funding).add(other),net=gross.sub(fixed).sub(exitFee);
 const numerator=input.side==='LONG'?notional.add(fixed):notional.sub(fixed),denominator=units.mul(input.side==='LONG'?ONE.sub(exitRate):ONE.add(exitRate));
 const breakEven=numerator.n>0n&&!excluded.length?numerator.div(denominator):null;
 return result(input,{entryNotional:[notional,input.baseCurrency],grossPnL:[gross,input.baseCurrency],entryFee:[entryFee,input.baseCurrency],exitFee:[exitFee,input.baseCurrency],fundingPaid:[funding,input.baseCurrency],netPnL:[net,input.baseCurrency],effectiveLeverage:[margin.n>0n?notional.div(margin):null,'multiple'],returnOnAllocatedEquity:[margin.n>0n?net.div(margin):null,'fraction'],theoreticalRemainingEquity:[margin.add(net),input.baseCurrency],breakEvenExitPrice:[breakEven,`${input.baseCurrency}/base unit`]},
  {method:'Linear signed quantity × multiplier × price difference; explicitly supplied funding amount, fixed entry fee and quote-notional exit fee',partial:excluded.length>0,excluded,warnings:['Theoretical equity is before venue liquidation; actual liquidation may occur earlier. No liquidation price is calculated.','Inverse/quanto/options, margin tiers, cross-margin and stop execution are unsupported. Funding is a signed cash amount, not an annualized rate.',...(margin.n===0n?['Zero allocated equity: leverage and return on allocated equity are undefined.']:[])]});
}

export function evaluatePositionSizing(input){
 validate(input,'manual-sizing',['equity','side','entryPrice','stopPrice','targetPrice','multiplier','fixedCosts','perUnitCosts','lotSize','maxExposure','availableCapital','capitalPerUnit'],['riskFraction','riskAmount']);
 requireValue(Object.hasOwn(input,'riskFraction')!==Object.hasOwn(input,'riskAmount'),'EXCLUSIVE_BUDGET','Supply risk fraction or risk amount, exclusively');
 requireValue(['LONG','SHORT'].includes(input.side),'INVALID_SIDE','Choose LONG or SHORT');
 const equity=positive(input.equity,'Equity'),budget=Object.hasOwn(input,'riskFraction')?equity.mul(fraction(input.riskFraction,'Risk fraction')):nonnegative(input.riskAmount,'Risk amount');
 requireValue(budget.cmp(equity)<=0,'INVALID_BUDGET','Risk amount exceeds supplied account equity');
 const entry=positive(input.entryPrice,'Entry'),stop=positive(input.stopPrice,'Stop'),target=positive(input.targetPrice,'Target'),m=positive(input.multiplier,'Multiplier');
 requireValue(input.side==='LONG'?stop.cmp(entry)<0&&target.cmp(entry)>0:stop.cmp(entry)>0&&target.cmp(entry)<0,'INVALID_SCENARIO','Stop must be adverse and target favorable for the chosen side');
 const fixed=nonnegative(input.fixedCosts,'Fixed costs'),unitCost=nonnegative(input.perUnitCosts,'Per-unit costs'),lot=positive(input.lotSize,'Lot size'),maxExposure=nonnegative(input.maxExposure,'Maximum gross exposure'),capital=nonnegative(input.availableCapital,'Available capital'),capitalUnit=positive(input.capitalPerUnit,'Capital required per unit');
 const unitLoss=entry.sub(stop).abs().mul(m).add(unitCost),riskCapacity=budget.cmp(fixed)>0?budget.sub(fixed).div(unitLoss):ZERO;
 const exposureCapacity=maxExposure.div(entry.mul(m)),capitalCapacity=capital.cmp(fixed)>0?capital.sub(fixed).div(capitalUnit):ZERO;
 const q=floorLot(min(riskCapacity,min(exposureCapacity,capitalCapacity)),lot),modeledLoss=q.n>0n?q.mul(unitLoss).add(fixed):ZERO,capitalRequired=q.n>0n?q.mul(capitalUnit).add(fixed):ZERO,exposure=q.mul(entry).mul(m);
 requireValue(modeledLoss.cmp(budget)<=0&&capitalRequired.cmp(capital)<=0&&exposure.cmp(maxExposure)<=0,'FORWARD_VERIFICATION_FAILED','Rounded candidate failed its forward constraints');
 const netReward=q.n>0n?q.mul(target.sub(entry).abs().mul(m).sub(unitCost)).sub(fixed):ZERO;
 const output=result(input,{lossBudget:[budget,input.baseCurrency],quantity:[q,'base units'],perUnitModeledLoss:[unitLoss,`${input.baseCurrency}/base unit`],modeledStopLoss:[modeledLoss,input.baseCurrency],netTargetPnL:[netReward,input.baseCurrency],netRewardRisk:[modeledLoss.n>0n?netReward.div(modeledLoss):null,'multiple'],entryExposure:[exposure,input.baseCurrency],capitalRequired:[capitalRequired,input.baseCurrency],riskSlack:[budget.sub(modeledLoss),input.baseCurrency],capitalSlack:[capital.sub(capitalRequired),input.baseCurrency],exposureSlack:[maxExposure.sub(exposure),input.baseCurrency]},
  {method:'Closed-form risk/exposure/capital intersection, floor to user lot, exact forward constraint recheck',excluded:['Portfolio concentration','Actual margin and venue rules','Gap beyond supplied stop scenario','Liquidity and stop execution'],warnings:['A modeled stop loss is conditional and does not guarantee execution or cap realized losses. Fixed/per-unit costs apply separately to either complete stop or target scenario. Capital per unit is an independent supplied constraint.']});
 return deepFreeze({...output,feasibility:q.n>0n?'FEASIBLE':'INFEASIBLE',iterations:0,optimality:'Largest whole lot within the three supplied linear constraints only',bindingConstraints:[...(riskCapacity.cmp(exposureCapacity)<=0&&riskCapacity.cmp(capitalCapacity)<=0?['loss budget']:[]),...(exposureCapacity.cmp(riskCapacity)<=0&&exposureCapacity.cmp(capitalCapacity)<=0?['exposure cap']:[]),...(capitalCapacity.cmp(riskCapacity)<=0&&capitalCapacity.cmp(exposureCapacity)<=0?['capital cap']:[])],constraintCompleteness:'PARTIAL'});
}

export function evaluateDilutionScenario(input){
 validate(input,'manual-dilution',['currentCirculatingSupply','unlocksIntoCirculation','burnsFromCirculation','currentMarketCap','futureMarketCap','fullyDilutedSupply','fullyDilutedSupplyKind','holdings']);
 const current=positive(input.currentCirculatingSupply,'Current circulating supply'),unlocks=nonnegative(input.unlocksIntoCirculation,'New circulation'),burns=nonnegative(input.burnsFromCirculation,'Circulation removed'),cap=positive(input.currentMarketCap,'Current market cap'),futureCap=nonnegative(input.futureMarketCap,'Assumed future market cap'),holdings=nonnegative(input.holdings,'Holdings'),future=current.add(unlocks).sub(burns);
 requireValue(future.n>0n&&burns.cmp(current.add(unlocks))<0,'INVALID_SUPPLY','Future circulation must remain positive');
 requireValue(holdings.cmp(current)<=0,'INVALID_HOLDINGS','Holdings exceed supplied current circulation');
 const diluted=input.fullyDilutedSupply===null?null:positive(input.fullyDilutedSupply,'Defined fully diluted supply');
 requireValue(['CURRENT_TOTAL','MAXIMUM','PROJECTED','UNKNOWN'].includes(input.fullyDilutedSupplyKind)&&(diluted?input.fullyDilutedSupplyKind!=='UNKNOWN':input.fullyDilutedSupplyKind==='UNKNOWN'),'INVALID_SUPPLY_DEFINITION','Explicitly identify current total, maximum, projected or unknown diluted supply');
 if(diluted)requireValue(current.cmp(diluted)<=0&&future.cmp(diluted)<=0,'INVALID_SUPPLY','Circulating supply exceeds defined fully diluted supply');
 const currentPrice=cap.div(current),futurePrice=futureCap.div(future);
 return result(input,{futureCirculatingSupply:[future,'token units'],currentImpliedPrice:[currentPrice,`${input.baseCurrency}/token`],futureImpliedPrice:[futurePrice,`${input.baseCurrency}/token`],supplyChange:[future.div(current).sub(ONE),'fraction'],conditionalPriceChange:[futurePrice.div(currentPrice).sub(ONE),'fraction'],currentFDV:[diluted?currentPrice.mul(diluted):null,input.baseCurrency],futureFDV:[diluted?futurePrice.mul(diluted):null,input.baseCurrency],futureHoldingValue:[futurePrice.mul(holdings),input.baseCurrency]},
  {method:`Current circulation plus explicitly new unlocks/emissions minus removal; market cap divided by positive circulation; diluted supply convention:${input.fullyDilutedSupplyKind}`,warnings:['Conditional valuation, not a forecast. Only newly circulating amounts belong in unlocks; no verified schedule is inferred.','Defined fully diluted supply uses the same explicitly chosen total/max/projected convention in both scenarios. Protocol revenue does not imply tokenholder rights.'],excluded:['Verified token supply/schedule','Market-cap prediction','Tokenholder cash-flow valuation']});
}
