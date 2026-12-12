/** Conditional periodic research: constant target weights, not actual dynamic performance. */
import {Decimal,ZERO,ONE,sum,nonnegative,requireValue} from './decimal.mjs';
import {record,assetId,deepFreeze} from './contracts.mjs';
import {evaluateAlignedReturns} from './aligned-returns.mjs';
import {sampleMoments,sampleCovariance,squareRootBracket,historicalTailRisk,portfolioCovarianceRisk} from './portfolio-math.mjs';
import {manualInput,manualOutput} from './manual-model-contract.mjs';

function dividedByRoot(numerator,variance){
 if(variance===null||variance.n===0n)return null;
 if(numerator.n===0n)return {lower:ZERO,upper:ZERO,exact:true};
 const root=squareRootBracket(variance);
 if(root.lower.n===0n)return null;
 const a=numerator.div(root.lower),b=numerator.div(root.upper);
 return {lower:a.cmp(b)<=0?a:b,upper:a.cmp(b)<=0?b:a,exact:root.exact};
}
function linkedWealth(values,intervals){
 let wealth=ONE,peak=ONE,worst=ZERO,peakIndex=0,troughIndex=0,recordedPeak=0;
 const path=[ONE],drawdowns=[ZERO];
 for(const [i,r] of values.entries()){
  wealth=wealth.mul(ONE.add(r));path.push(wealth);
  if(wealth.n<=0n)return {growthFactor:wealth,cumulativeReturn:wealth.sub(ONE),positiveWealthPath:false,wealthPath:null,maximumDrawdown:null,drawdownPath:null,peakAt:null,troughAt:null,recoveredAt:null};
  if(wealth.cmp(peak)>0){peak=wealth;peakIndex=i+1;}
  const dd=wealth.div(peak).sub(ONE);drawdowns.push(dd);
  if(dd.cmp(worst)<0){worst=dd;recordedPeak=peakIndex;troughIndex=i+1;}
 }
 const dates=[intervals[0].startAt,...intervals.map(r=>r.endAt)];
 let recovery=null;
 if(worst.n<0n)for(let i=troughIndex+1;i<path.length;i++)if(path[i].cmp(path[recordedPeak])>=0){recovery=dates[i];break;}
 return {growthFactor:wealth,cumulativeReturn:wealth.sub(ONE),positiveWealthPath:true,wealthPath:path,maximumDrawdown:worst,drawdownPath:drawdowns,peakAt:dates[recordedPeak],troughAt:dates[troughIndex],recoveredAt:recovery};
}

export function evaluatePortfolioResearch(input){
 const request=manualInput(input,'manual-portfolio-research',['panel','weights','cashWeight','cashReturn','riskFreeReturn','minimumAcceptableReturn','benchmarkAssetId','confidence','minimumTailObservations']);
 const panel=evaluateAlignedReturns(request.panel);
 requireValue(panel.baseCurrency===request.baseCurrency,'CONTEXT_MISMATCH','Research and supplied series must use the same declared currency');
 requireValue(panel.series.every(s=>s.source.asOf<=request.asOf),'INVALID_SOURCE_TIME','Research as-of cannot precede a supplied source declaration');
 requireValue(Array.isArray(request.weights)&&request.weights.length===panel.series.length,'INVALID_WEIGHTS','Explicitly declare one weight for every aligned series, including zero for benchmark-only series');
 const weightMap=new Map();
 for(const row of request.weights){
  record(row,['assetId','weight']);const id=assetId(row.assetId);
  requireValue(panel.series.some(s=>s.assetId===id)&&!weightMap.has(id),'INVALID_WEIGHTS','Weights must identify each distinct supplied series');
  weightMap.set(id,nonnegative(row.weight,'Long-only research weight'));
 }
 const weights=panel.series.map(s=>weightMap.get(s.assetId)),cashWeight=nonnegative(request.cashWeight,'Cash weight');
 requireValue(sum(weights).add(cashWeight).cmp(ONE)===0,'INVALID_WEIGHTS','Long-only weights plus explicit cash must sum exactly to one');
 const cashReturn=Decimal.parse(request.cashReturn),riskFree=Decimal.parse(request.riskFreeReturn),mar=Decimal.parse(request.minimumAcceptableReturn);
 requireValue(cashReturn.cmp(ONE.neg())>=0&&riskFree.cmp(ONE.neg())>=0,'UNSUPPORTED_RETURN','Cash and risk-free period returns cannot be below -100%');
 const benchmark=request.benchmarkAssetId===null?null:assetId(request.benchmarkAssetId);
 requireValue(benchmark===null||panel.series.some(s=>s.assetId===benchmark),'MISSING_BENCHMARK','Benchmark must be explicitly supplied in the same aligned panel');
 const confidence=Decimal.parse(request.confidence);
 requireValue(confidence.n>0n&&confidence.cmp(ONE)<0,'INVALID_CONFIDENCE','Confidence must be strictly between zero and one');
 requireValue(Number.isSafeInteger(request.minimumTailObservations)&&request.minimumTailObservations>=1&&request.minimumTailObservations<=256,'INVALID_SAMPLE_RULE','Declare a minimum tail count from 1 to 256');
 const hhi=sum([...weights,cashWeight].map(w=>w.mul(w)));
 const common={panel,weights:panel.series.map((s,i)=>({assetId:s.assetId,weight:weights[i]})),cashWeight,cashReturn,riskFreeReturn:riskFree,minimumAcceptableReturn:mar,benchmarkAssetId:benchmark,herfindahl:hhi,effectiveCount:ONE.div(hhi),method:'Per-period constant target weights with hypothetical costless rebalancing; cash has an explicitly supplied constant return. Exact common-interval sample estimates, no annualization or actual-performance claim.'};
 if(panel.n===0)return manualOutput(request,{},common.method,{...common,status:'UNAVAILABLE',portfolioReturns:[],risk:null,ratios:null,benchmark:null,linking:null,tail:null,warnings:['No common interval exists. No return or risk estimate is invented.']});
 const portfolioReturns=panel.intervals.map((_,i)=>sum(panel.series.map((s,j)=>s.values[i].mul(weights[j]))).add(cashWeight.mul(cashReturn)));
 const moments=sampleMoments(portfolioReturns),excess=portfolioReturns.map(r=>r.sub(riskFree)),targetExcess=portfolioReturns.map(r=>r.sub(mar));
 const expected=sum(panel.series.map((s,i)=>s.arithmeticMean.mul(weights[i]))).add(cashWeight.mul(cashReturn));
 requireValue(expected.cmp(moments.arithmeticMean)===0,'FORWARD_VERIFICATION_FAILED','Period portfolio mean disagrees with weighted component means');
 const excessMoments=sampleMoments(excess),downsideVariance=sum(targetExcess.map(r=>r.n<0n?r.mul(r):ZERO)).div(new Decimal(BigInt(panel.n)));
 const risk=panel.n>=2?portfolioCovarianceRisk(weights,panel.covarianceMatrix):null;
 if(risk)requireValue(risk.variance.cmp(moments.sampleVariance)===0,'FORWARD_VERIFICATION_FAILED','Weighted covariance risk disagrees with direct portfolio return variance');
 const ratios={periodicSharpe:dividedByRoot(excessMoments.arithmeticMean,excessMoments.sampleVariance),periodicSortino:dividedByRoot(moments.arithmeticMean.sub(mar),downsideVariance),downsideVariance,convention:'Sharpe: mean excess/sample standard deviation (n-1). Sortino: mean over MAR divided by sqrt(mean of squared negative shortfalls across all n observations). Undefined zero denominators; signed interval bounds; no annualization.'};
 let benchmarkResult=null;
 if(benchmark!==null){
  const series=panel.series.find(s=>s.assetId===benchmark).values,active=portfolioReturns.map((r,i)=>r.sub(series[i])),activeMoments=sampleMoments(active),benchmarkExcess=series.map(r=>r.sub(riskFree));
  const paired=sampleCovariance(excess,benchmarkExcess),b=sampleMoments(benchmarkExcess),beta=b.sampleVariance?.n?paired.covariance.div(b.sampleVariance):null;
  benchmarkResult={assetId:benchmark,meanActiveReturn:activeMoments.arithmeticMean,trackingVariance:activeMoments.sampleVariance,trackingError:activeMoments.sampleVariance===null?null:squareRootBracket(activeMoments.sampleVariance),informationRatio:dividedByRoot(activeMoments.arithmeticMean,activeMoments.sampleVariance),beta,periodicAlpha:beta===null?null:excessMoments.arithmeticMean.sub(beta.mul(b.arithmeticMean)),method:'Common-period excess-return beta/intercept, active sample tracking error and information ratio. Constant explicit periodic risk-free assumption; no annualized alpha and no causal attribution.'};
 }
 const linking=panel.gaps.length?null:linkedWealth(portfolioReturns,panel.intervals),tail=historicalTailRisk(portfolioReturns.map(r=>r.neg()),request.confidence,request.minimumTailObservations);
 return manualOutput(request,{arithmeticMean:[moments.arithmeticMean,'fraction per declared period'],sampleVariance:[moments.sampleVariance,'fraction squared per declared period'],cumulativeReturn:[linking?.cumulativeReturn??null,'fraction across contiguous retained periods'],maximumDrawdown:[linking?.maximumDrawdown??null,'signed fraction from preceding positive wealth peak'],historicalVar:[tail.valueAtRisk,'signed one-period loss fraction'],historicalEs:[tail.expectedShortfall,'signed one-period loss fraction']},common.method,{...common,portfolioReturns,sampleCount:panel.n,risk,ratios,benchmark:benchmarkResult,linking,tail,warnings:['Supplied source/return/currency declarations remain unverified. These are conditional research estimates, not realized portfolio performance, forecasts or recommendations.','All supplied assets, including a benchmark-only series, participate in common-interval alignment. No zero-fill, forward-fill or missing benchmark is invented.','Weights are reset every period in a hypothetical costless rebalance. This is not buy-and-hold, actual dynamic NAV, turnover/cost accounting or a historical protocol backtest. Use the separate holdings model for immediate action costs.','Risk-free, cash and MAR are explicit constant per-period assumptions at the declared series frequency. No annualized metric is produced.','Risk and ratios are undefined with inadequate samples or zero denominators; irrational ratios retain rigorous root bounds.',...(panel.gaps.length?['Retained gaps: full-window wealth linking/drawdown are unavailable.']:[]),...(linking?.positiveWealthPath===false?['Nonpositive wealth path: positive-NAV drawdown and path outputs are unavailable; the modeled wipeout is not replaced with a recovery.']:[]),...(tail.status!=='DEFINED'?['Effective tail sample is below the declared minimum; VaR/ES are unavailable.']:[])]});
}
