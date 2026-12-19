/** Supplied price-return paths with unchanged quantities; never a protocol backtest. */
import {Decimal,ZERO,ONE,sum,requireValue} from './decimal.mjs';
import {record,timestamp,assetId} from './contracts.mjs';
import {manualInput,manualOutput} from './manual-model-contract.mjs';
import {normalizeState,stateMetrics,stateSnapshot} from './state.mjs';
import {alignedReturnEconomicRequest,evaluateAlignedReturns} from './aligned-returns.mjs';

export const PATH_REPLAY_LIMITS=Object.freeze({assets:4,observationsPerAsset:64,reportUtf8Bytes:200000});
export function evaluatePathReplay(input){
 const request=manualInput(input,'manual-path-replay',['convention','startAt','endAt','initialState','initialSource','panel','cashReturn','maximumSourceAgeSeconds']);
 requireValue(request.convention==='BUY_AND_HOLD_PRICE_ONLY','UNSUPPORTED_CONVENTION','Only unchanged-quantity price-only replay is supported');
 timestamp(request.startAt);timestamp(request.endAt);
 requireValue(request.startAt<request.endAt&&request.endAt<=request.asOf,'INVALID_WINDOW','Choose a positive replay window ending no later than analysis time');
 requireValue(Number.isSafeInteger(request.maximumSourceAgeSeconds)&&request.maximumSourceAgeSeconds>=1&&request.maximumSourceAgeSeconds<=31536000,'INVALID_LIMIT','Choose source age from1 to31536000 seconds');
 record(request.initialSource,['label','asOf']);timestamp(request.initialSource.asOf);
 requireValue(typeof request.initialSource.label==='string'&&request.initialSource.label.trim().length>0&&request.initialSource.label.length<=160&&!/[\u0000-\u001f\u007f]/.test(request.initialSource.label),'INVALID_SOURCE','Supply a bounded holdings and cash source label');
 const initial=normalizeState(request.initialState),metrics=stateMetrics(initial);
 requireValue(initial.baseCurrency===request.baseCurrency&&initial.asOf===request.startAt,'CONTEXT_MISMATCH','Initial state currency and time must match the replay start');
 requireValue(initial.liabilities.length===0,'UNSUPPORTED_DEBT','Price-only replay supports debt-free long-only holdings only');
 requireValue(initial.assets.length>=1&&initial.assets.length<=PATH_REPLAY_LIMITS.assets&&metrics.equity.n>0n,'INPUT_LIMIT','Use positive initial equity and from1 to4 declared assets');
 requireValue(request.panel&&Array.isArray(request.panel.series)&&request.panel.series.length<=4&&request.panel.series.every(row=>Array.isArray(row?.observations)&&row.observations.length<=64),'INPUT_LIMIT','Replay accepts at most4 assets and64 supplied intervals per asset');
 // Validate the entire supplied panel, including rows outside the chosen window.
 // Statistics and linking below use only the explicitly selected window.
 alignedReturnEconomicRequest(request.panel);
 requireValue(request.panel.baseCurrency===request.baseCurrency&&request.panel.returnBasis==='PRICE_ONLY'&&request.panel.alignment==='EXACT_INTERVAL_MATCH','UNSUPPORTED_PANEL','Use same-currency price-only returns with exact interval matching');
 const intervalKeys=series=>series.observations.map(row=>`${row.startAt}/${row.endAt}`).join('|');
 requireValue(request.panel.series.every(series=>intervalKeys(series)===intervalKeys(request.panel.series[0])),'MISALIGNED_SAMPLE','Every supplied series must have the same explicit intervals');
 const selectedPanel={...request.panel,series:request.panel.series.map(series=>({...series,observations:series.observations.filter(row=>row.startAt>=request.startAt&&row.endAt<=request.endAt)}))};
 requireValue(selectedPanel.series.every(series=>series.observations.length>0),'MISSING_PERIOD','Every asset needs observations covering the selected window');
 const panel=evaluateAlignedReturns(selectedPanel);
 requireValue(panel.n>0&&panel.gaps.length===0&&panel.intervals[0].startAt===request.startAt&&panel.intervals.at(-1).endAt===request.endAt,'MISSING_PERIOD','The selected window must be complete and contiguous; no filling or partial periods');
 requireValue(panel.series.length===initial.assets.length&&panel.series.every((series,index)=>series.assetId===initial.assets[index].id),'UNIVERSE_MISMATCH','Supply every declared holding exactly once; no asset may be ignored');
 const cashReturn=Decimal.parse(request.cashReturn);
 requireValue(cashReturn.cmp(ONE.neg())>=0,'INVALID_RETURN','Declared periodic cash growth cannot fall below-100%');
 const source=(id,label,asOf)=>{requireValue(asOf<=request.asOf,'FUTURE_SOURCE','Source time cannot follow analysis time');const ageSeconds=(Date.parse(request.asOf)-Date.parse(asOf))/1000;return {id,label,asOf,ageSeconds,maximumAgeSeconds:request.maximumSourceAgeSeconds,status:ageSeconds>request.maximumSourceAgeSeconds?'STALE':'WITHIN_DECLARED_AGE',verified:false}};
 const sources=[source('holdings-and-cash',request.initialSource.label,request.initialSource.asOf),...panel.series.map(series=>source(series.assetId,series.source.label,series.source.asOf))];
 let assetFactors=initial.assets.map(()=>ONE),cashFactor=ONE,peak=metrics.equity,peakIndex=0,worst=ZERO,worstPeakIndex=0,troughIndex=0;
 const path=[{at:request.startAt,nav:metrics.equity,modeledCash:initial.cash,drawdown:ZERO,periodReturn:null}];
 for(let index=0;index<panel.n;index++){
  assetFactors=assetFactors.map((factor,assetIndex)=>{requireValue(factor.n!==0n,'UNSUPPORTED_ZERO_BASE','Returns after a zero-valued asset need an explicit price or corporate-action model');return factor.mul(ONE.add(panel.series[assetIndex].values[index]))});
  cashFactor=cashFactor.mul(ONE.add(cashReturn));
  const modeledCash=initial.cash.mul(cashFactor),nav=modeledCash.add(sum(initial.assets.map((asset,assetIndex)=>asset.quantity.mul(asset.price).mul(assetFactors[assetIndex]))));
  if(nav.cmp(peak)>0){peak=nav;peakIndex=index+1;}
  const drawdown=nav.div(peak).sub(ONE),previous=path.at(-1).nav;
  if(drawdown.cmp(worst)<0){worst=drawdown;worstPeakIndex=peakIndex;troughIndex=index+1;}
  path.push({at:panel.intervals[index].endAt,nav,modeledCash,drawdown,periodReturn:previous.n===0n?null:nav.div(previous).sub(ONE)});
 }
 const ending=path.at(-1),pnl=ending.nav.sub(metrics.equity),loss=pnl.n<0n?pnl.neg():ZERO,returnFraction=ending.nav.div(metrics.equity).sub(ONE);
 const terminalAssets=initial.assets.map((asset,index)=>{const price=asset.price.mul(assetFactors[index]),value=asset.quantity.mul(price);return {assetId:asset.id,quantity:asset.quantity,initialPrice:asset.price,terminalPrice:price,markedValue:value,lockedQuantity:asset.lockedQuantity,lockedMarkedValue:asset.lockedQuantity.mul(price),collateralQuantity:asset.collateralQuantity,collateralMarkedValue:asset.collateralQuantity.mul(price),weight:ending.nav.n===0n?null:value.div(ending.nav)}});
 requireValue(sum(terminalAssets.map(asset=>asset.markedValue)).add(ending.modeledCash).cmp(ending.nav)===0,'RECONCILIATION','Replay NAV did not reconcile');
 const recoveredIndex=worst.n===0n?-1:path.findIndex((point,index)=>index>troughIndex&&point.nav.cmp(path[worstPeakIndex].nav)>=0),drawdownLoss=worst.n===0n?ZERO:path[worstPeakIndex].nav.sub(path[troughIndex].nav);
 const method='Exact period-end unchanged quantities multiplied by each explicitly supplied contiguous price-return factor; separately declared constant per-period cash growth. No rebalancing, costs, external flows, calibration, annualization, execution or protocol backtest.';
 return manualOutput(request,{initialEquity:[metrics.equity,request.baseCurrency],endingEquity:[ending.nav,request.baseCurrency],pricePnl:[pnl,request.baseCurrency],priceLoss:[loss,request.baseCurrency],cumulativeReturn:[returnFraction,'fraction'],maximumDrawdown:[worst,'fraction'],lossAtMaximumDrawdown:[drawdownLoss,request.baseCurrency],endingModeledCash:[ending.modeledCash,request.baseCurrency],withdrawableLiquidity:[null,request.baseCurrency]},method,{status:sources.some(item=>item.status==='STALE')?'STALE':'PARTIAL',convention:request.convention,window:{startAt:request.startAt,endAt:request.endAt,periodSeconds:panel.periodSeconds,periods:panel.n},path,terminalAssets,initialSnapshot:stateSnapshot(initial),cash:{initialCash:initial.cash,initialRestrictedCash:initial.restrictedCash,periodicReturn:cashReturn,endingModeledCash:ending.modeledCash,endingModeledRestrictedCash:initial.restrictedCash.mul(cashFactor)},drawdown:{peakAt:worst.n===0n?null:path[worstPeakIndex].at,troughAt:worst.n===0n?null:path[troughIndex].at,recoveredAt:recoveredIndex<0?null:path[recoveredIndex].at,recoveryStatus:worst.n===0n?'NO_DRAWDOWN':recoveredIndex<0?'NOT_RECOVERED_IN_WINDOW':'RECOVERED',periodsToRecovery:recoveredIndex<0?null:recoveredIndex-troughIndex},sources,selection:panel.series.map(series=>{const supplied=request.panel.series.find(item=>assetId(item.assetId)===series.assetId);return {assetId:series.assetId,inputRows:supplied.observations.length,retainedRows:panel.n,excludedRows:supplied.observations.length-panel.n}}),warnings:['Drawdown uses supplied period endpoints; intraperiod extremes are unknown.','Supplied observations and initial holdings are unverified declarations; this is not actual portfolio performance.','Price-only marked NAV excludes all holding, custody, financing, transaction and tax costs. No net-performance claim.','Unchanged quantities allow weights to drift; constant-weight rebalancing is not assumed.','Marked NAV and modeled cash do not establish withdrawable liquidity, collateral safety or protocol liquidation.'],protocolBacktest:false,rebalanced:false,externalFlowsModeled:false,holdingCostsModeled:false});
}
