/** Conditional supplied-row bootstrap. No forecast, live feed or protocol model. */
import {Decimal,ZERO,ONE,sum,requireValue} from './decimal.mjs';
import {record,timestamp,deepFreeze,exactMetric} from './contracts.mjs';
import {manualInput} from './manual-model-contract.mjs';
import {normalizeState,stateMetrics,stateSnapshot} from './state.mjs';
import {alignedReturnEconomicRequest,evaluateAlignedReturns} from './aligned-returns.mjs';
import {compoundSimpleReturns,maximumDrawdown,historicalTailRisk} from './portfolio-math.mjs';
import {bootstrapIndices,BOOTSTRAP_SAMPLER} from './bootstrap-index.mjs';
export const BOOTSTRAP_LIMITS=Object.freeze({assets:4,calibrationRows:32,batches:3,pathsPerBatch:128,steps:16,minimumEffectiveTail:5,reportUtf8Bytes:200000});
const count=n=>new Decimal(BigInt(n));
function nearest(values,numerator,denominator){const sorted=[...values].sort((a,b)=>a.cmp(b)),rank=Math.ceil(sorted.length*numerator/denominator);return sorted[rank-1]}
function span(values){if(values.some(v=>v===null))return null;const sorted=[...values].sort((a,b)=>a.cmp(b));return {minimum:sorted[0],maximum:sorted.at(-1)}}
export function bootstrapHistogram(values){
 requireValue(Array.isArray(values)&&values.length>=1&&values.length<=128,'INPUT_LIMIT','Histogram requires1 to128 exact terminal values');
 const ordered=[...values].sort((a,b)=>a.cmp(b)),low=ordered[0],high=ordered.at(-1);
 if(low.cmp(high)===0)return [{lower:low,upper:high,count:values.length,upperInclusive:true}];
 const width=high.sub(low).div(count(8)),bins=Array.from({length:8},(_,i)=>({lower:low.add(width.mul(count(i))),upper:low.add(width.mul(count(i+1))),count:0,upperInclusive:i===7}));
 for(const value of values){const index=value.cmp(high)===0?7:Number(value.sub(low).div(width).toDecimal(0,'floor'));requireValue(index>=0&&index<8,'RECONCILIATION','Histogram index did not reconcile');bins[index].count++}
 requireValue(bins.reduce((n,bin)=>n+bin.count,0)===values.length,'RECONCILIATION','Histogram counts did not reconcile');return bins;
}
export async function evaluateBootstrapResearch(input,{cryptoProvider=globalThis.crypto}={}){
 const request=manualInput(input,'manual-bootstrap-research',['algorithm','sampling','convention','initialState','initialSource','panel','cashReturn','maximumSourceAgeSeconds','seeds','pathsPerBatch','steps','confidence']);
 requireValue(request.algorithm===BOOTSTRAP_SAMPLER&&request.sampling==='IID_JOINT_ROW_WITH_REPLACEMENT'&&request.convention==='POSITIVE_WEALTH_BUY_AND_HOLD_PRICE_ONLY','UNSUPPORTED_CONVENTION','Use the supported positive-wealth joint-row bootstrap convention');
 requireValue(Number.isSafeInteger(request.pathsPerBatch)&&request.pathsPerBatch>=16&&request.pathsPerBatch<=128&&Number.isSafeInteger(request.steps)&&request.steps>=1&&request.steps<=16,'INPUT_LIMIT','Use16 to128 paths per batch and1 to16 simulated intervals');
 requireValue(Array.isArray(request.seeds)&&request.seeds.length===3&&new Set(request.seeds).size===3&&request.seeds.every(seed=>Number.isSafeInteger(seed)&&seed>=0&&seed<=4294967295),'INVALID_SEED','Declare three distinct unsigned32-bit batch seeds');
 const confidence=Decimal.parse(request.confidence);requireValue(confidence.n>0n&&confidence.cmp(ONE)<0,'INVALID_CONFIDENCE','Confidence must be strictly between0and1');
 requireValue(Number.isSafeInteger(request.maximumSourceAgeSeconds)&&request.maximumSourceAgeSeconds>=1&&request.maximumSourceAgeSeconds<=31536000,'INVALID_LIMIT','Choose source age from1 to31536000 seconds');
 record(request.initialSource,['label','asOf']);timestamp(request.initialSource.asOf);requireValue(typeof request.initialSource.label==='string'&&request.initialSource.label.trim().length>0&&request.initialSource.label.length<=160&&!/[\u0000-\u001f\u007f]/.test(request.initialSource.label),'INVALID_SOURCE','Supply a bounded holdings and cash source label');
 const initial=normalizeState(request.initialState),initialEquity=stateMetrics(initial).equity;
 requireValue(initial.baseCurrency===request.baseCurrency&&initial.asOf===request.asOf,'CONTEXT_MISMATCH','Starting holdings must share the analysis currency and time');
 requireValue(initial.liabilities.length===0&&initial.assets.length>=1&&initial.assets.length<=4&&initialEquity.n>0n,'UNSUPPORTED_STATE','Use positive-equity debt-free long-only holdings of1 to4 assets');
 requireValue(request.panel&&Array.isArray(request.panel.series)&&request.panel.series.length<=4&&request.panel.series.every(s=>Array.isArray(s?.observations)&&s.observations.length<=32),'INPUT_LIMIT','Supply up to4 assets and32 calibration rows per asset');
 alignedReturnEconomicRequest(request.panel);requireValue(request.panel.baseCurrency===request.baseCurrency&&request.panel.returnBasis==='PRICE_ONLY'&&request.panel.alignment==='EXACT_INTERVAL_MATCH','UNSUPPORTED_PANEL','Use same-currency price-only exact interval matching');
 const panel=evaluateAlignedReturns(request.panel);
 requireValue(panel.n>=2&&panel.gaps.length===0&&panel.series.length===initial.assets.length&&panel.series.every((s,i)=>s.assetId===initial.assets[i].id),'CALIBRATION_COVERAGE','Every holding needs the same complete contiguous set of at least2 calibration rows');
 requireValue(panel.dateRange.endAt<=request.asOf,'FUTURE_CALIBRATION','Calibration must end no later than analysis time');
 const cashReturn=Decimal.parse(request.cashReturn);requireValue(cashReturn.cmp(ONE.neg())>0&&panel.series.every(s=>s.values.every(r=>r.cmp(ONE.neg())>0)),'UNSUPPORTED_RUIN','This positive-wealth bootstrap requires returns above-100%; no ruin rows are removed or replaced');
 const receipt=(id,label,asOf)=>{requireValue(asOf<=request.asOf,'FUTURE_SOURCE','Source time cannot follow analysis time');const ageSeconds=(Date.parse(request.asOf)-Date.parse(asOf))/1000;return {id,label,asOf,ageSeconds,maximumAgeSeconds:request.maximumSourceAgeSeconds,stale:ageSeconds>request.maximumSourceAgeSeconds,verified:false}};
 const sources=[receipt('holdings-and-cash',request.initialSource.label,request.initialSource.asOf),...panel.series.map(s=>receipt(s.assetId,s.source.label,s.source.asOf))],batches=[];
 for(const seed of request.seeds){
  const indices=await bootstrapIndices(seed,panel.n,request.pathsPerBatch*request.steps,cryptoProvider),endingValues=[],drawdowns=[];let witness=null;
  for(let pathIndex=0;pathIndex<request.pathsPerBatch;pathIndex++){
   let factors=initial.assets.map(()=>ONE),cashFactor=ONE;const nav=[initialEquity],selected=indices.slice(pathIndex*request.steps,(pathIndex+1)*request.steps);
   for(const index of selected){
    factors=factors.map((factor,i)=>compoundSimpleReturns([factor.sub(ONE),panel.series[i].values[index]]).growthFactor);
    cashFactor=compoundSimpleReturns([cashFactor.sub(ONE),cashReturn]).growthFactor;
    nav.push(initial.cash.mul(cashFactor).add(sum(initial.assets.map((asset,i)=>asset.quantity.mul(asset.price).mul(factors[i])))));
   }
   const drawdown=maximumDrawdown(nav);endingValues.push(nav.at(-1));drawdowns.push(drawdown.maximumDrawdown);
   if(pathIndex===0)witness={pathIndex:0,calibrationRowIndices:selected,points:nav.map((value,step)=>({step,nav:value,drawdown:drawdown.drawdowns[step]}))};
  }
  const losses=endingValues.map(value=>initialEquity.sub(value)),tail=historicalTailRisk(losses,confidence,5),lossCount=endingValues.filter(v=>v.cmp(initialEquity)<0).length;
  const amounts={medianEndingValue:[nearest(endingValues,1,2),request.baseCurrency],lossVaR:[tail.valueAtRisk,request.baseCurrency],tailMeanLoss:[tail.expectedShortfall,request.baseCurrency],worstDrawdown:[[...drawdowns].sort((a,b)=>a.cmp(b))[0],'fraction'],lossFrequency:[count(lossCount).div(count(request.pathsPerBatch)),'fraction']};
  batches.push({seed,pathCount:request.pathsPerBatch,endingValues,financialMetrics:Object.fromEntries(Object.entries(amounts).map(([key,[v,unit]])=>[key,exactMetric(v,unit,'Conditional IID joint-row bootstrap; signed terminal loss; nearest-rank VaR and fractional-tail ES; no clipping, costs or horizon scaling')])),tail:{status:tail.status,effectiveTailObservations:tail.effectiveTailObservations,minimumTailObservations:5},witness});
 }
 const read=(batch,key)=>{const f=batch.financialMetrics[key].exact;return f?new Decimal(BigInt(f.numerator),BigInt(f.denominator)):null};
 const result={schemaVersion:'1',modelId:'manual-bootstrap-research',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:sources.some(s=>s.stale)?'STALE':'PARTIAL',algorithm:request.algorithm,sampling:request.sampling,convention:request.convention,initialSnapshot:stateSnapshot(initial),initialEquity,calibration:{startAt:panel.dateRange.startAt,endAt:panel.dateRange.endAt,rows:panel.n,periodSeconds:panel.periodSeconds,assetIds:panel.series.map(s=>s.assetId)},simulation:{steps:request.steps,periodSeconds:panel.periodSeconds,horizonSeconds:request.steps*panel.periodSeconds,batches:3,pathsPerBatch:request.pathsPerBatch,totalPaths:3*request.pathsPerBatch,confidence,minimumEffectiveTail:5},batches,histogram:{seed:request.seeds[0],pathCount:request.pathsPerBatch,bins:bootstrapHistogram(batches[0].endingValues)},samplingSensitivity:{lossVaR:span(batches.map(b=>read(b,'lossVaR'))),tailMeanLoss:span(batches.map(b=>read(b,'tailMeanLoss'))),interpretation:'Batch ranges describe seed sensitivity, not a confidence interval or certified convergence'},sources,withdrawableLiquidity:exactMetric(null,request.baseCurrency,'Marked value does not establish executable or withdrawable liquidity'),costsModeled:false,protocolBacktest:false,rebalanced:false,provenance:{providerRequests:0,verifiedObservation:false},warnings:['Conditional resampling of supplied rows is not a forecast or a protocol-state backtest.','IID joint-row sampling preserves cross-asset row co-occurrence, not serial dependence; finite supplied rows cannot represent unseen crises.','Positive-wealth-only convention rejects-100% returns without dropping them; leverage, ruin and liquidation are not modeled.','Unchanged quantities, explicit periodic cash growth, no rebalancing, flows, costs, annualization, calibration or executable/withdrawable liquidity.','VaR and ES are signed simulated-horizon losses with a fixed minimum effective tail count of5; confidence labels do not promise safety.','All batch paths are retained; exact arithmetic/resource failures make the run unavailable instead of silently shrinking it.']};
 return deepFreeze({request,result});
}
