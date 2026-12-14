import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePortfolioResearch} from '../portfolio-research.mjs';
import {Decimal} from '../decimal.mjs';
const eq=(x,v)=>assert.equal(x.cmp(Decimal.parse(v)),0);
function input(values=['0.01','0.02','0.03'],benchmark=['0.005','0.01','0.015']){
 const date=i=>new Date(Date.UTC(2026,0,i+1)).toISOString().replace('.000Z','Z');
 return {schemaVersion:'1',modelId:'manual-portfolio-research',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:'2026-02-01T00:00:00Z',panel:{schemaVersion:'1',modelId:'manual-aligned-returns',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',returnBasis:'PRICE_ONLY',periodSeconds:86400,alignment:'COMMON_INTERVAL_INTERSECTION',series:[values,benchmark].map((values,j)=>({assetId:j?'manual:benchmark':'manual:asset',quoteCurrency:'USD',source:{sourceClass:'SYNTHETIC_TEST',label:'Explicit invented test returns',asOf:'2026-02-01T00:00:00Z'},observations:values.map((value,i)=>({startAt:date(i),endAt:date(i+1),value}))}))},weights:[{assetId:'manual:asset',weight:'1'},{assetId:'manual:benchmark',weight:'0'}],cashWeight:'0',cashReturn:'0',riskFreeReturn:'0.001',minimumAcceptableReturn:'0.025',benchmarkAssetId:'manual:benchmark',confidence:'0.8',minimumTailObservations:1};
}
test('independent periodic Sharpe/beta/alpha/TE/IR goldens, no annualization',()=>{
 const r=evaluatePortfolioResearch(input());eq(r.risk.variance,'0.0001');eq(r.ratios.periodicSharpe.lower,'1.9');eq(r.ratios.periodicSharpe.upper,'1.9');eq(r.benchmark.beta,'2');eq(r.benchmark.periodicAlpha,'0.001');eq(r.benchmark.trackingError.lower,'0.005');eq(r.benchmark.informationRatio.lower,'2');assert.equal(r.financialMetrics.arithmeticMean.value,'0.020000000000000000');assert.equal(r.tail.status,'INSUFFICIENT_SAMPLE');assert.equal(r.financialMetrics.historicalVar.status,'UNDEFINED');assert.match(r.computationMethod,/no annualization/);
 const s=r.ratios.periodicSortino;assert.ok(s.lower.n<0n&&s.upper.n<0n);const numerator=Decimal.parse('-0.005');assert.ok(s.lower.mul(s.lower).mul(r.ratios.downsideVariance).cmp(numerator.mul(numerator))>=0);assert.ok(s.upper.mul(s.upper).mul(r.ratios.downsideVariance).cmp(numerator.mul(numerator))<=0);
});
test('linking retains baseline for first-period losses and peak/trough dates',()=>{
 const r=evaluatePortfolioResearch(input(['0.2','-0.25','0.2'],['0','0','0']));eq(r.linking.cumulativeReturn,'0.08');eq(r.linking.maximumDrawdown,'-0.25');assert.equal(r.linking.peakAt,'2026-01-02T00:00:00Z');assert.equal(r.linking.troughAt,'2026-01-03T00:00:00Z');assert.equal(r.linking.recoveredAt,null);
 const first=evaluatePortfolioResearch(input(['-0.1','0.1'],['0','0']));eq(first.linking.maximumDrawdown,'-0.1');assert.equal(first.linking.peakAt,'2026-01-01T00:00:00Z');
});
test('arithmetic zero and geometric loss remain distinct; constant benchmark beta undefined',()=>{
 const q=input(['0.1','-0.1'],['0','0']);q.riskFreeReturn='0';q.minimumAcceptableReturn='0';const r=evaluatePortfolioResearch(q);eq(r.ratios.periodicSharpe.lower,'0');eq(r.linking.cumulativeReturn,'-0.01');assert.equal(r.benchmark.beta,null);assert.equal(r.benchmark.periodicAlpha,null);eq(r.ratios.periodicSortino.lower,'0');
});
test('nearest-rank signed loss tail golden uses declared minimum mass',()=>{const r=evaluatePortfolioResearch(input(['0.02','0','-0.01','-0.03','-0.05'],['0','0','0','0','0']));eq(r.tail.valueAtRisk,'0.03');eq(r.tail.expectedShortfall,'0.05');eq(r.tail.effectiveTailObservations,'1');});
test('constant portfolio has undefined risk ratios; one row does not manufacture covariance',()=>{
 const r=evaluatePortfolioResearch(input(['0.01','0.01','0.01'],['0.02','0.02','0.02']));assert.equal(r.ratios.periodicSharpe,null);assert.equal(r.benchmark.informationRatio,null);assert.equal(r.benchmark.beta,null);
 const one=evaluatePortfolioResearch(input(['0.01'],['0.02']));assert.equal(one.risk,null);assert.equal(one.ratios.periodicSharpe,null);assert.equal(one.benchmark.trackingError,null);assert.equal(one.benchmark.beta,null);
});
test('explicit cash and weights produce weighted means, risk and concentration without normalization',()=>{
 const q=input();q.weights[0].weight='0.5';q.cashWeight='0.5';q.cashReturn='0.004';const r=evaluatePortfolioResearch(q);eq(r.portfolioReturns[0],'0.007');eq(r.risk.variance,'0.000025');eq(r.herfindahl,'0.5');eq(r.effectiveCount,'2');const noBenchmark=input();noBenchmark.benchmarkAssetId=null;assert.equal(evaluatePortfolioResearch(noBenchmark).benchmark,null);
});
test('common-sample gaps disable whole-window linking; empty intersection unavailable',()=>{
 const q=input();q.panel.series[1].observations.splice(1,1);const r=evaluatePortfolioResearch(q);assert.equal(r.sampleCount,2);assert.equal(r.linking,null);assert.equal(r.financialMetrics.cumulativeReturn.status,'UNDEFINED');assert.equal(r.panel.gaps.length,1);
 const empty=input();empty.panel.series[0].observations.splice(1);empty.panel.series[1].observations.shift();const e=evaluatePortfolioResearch(empty);assert.equal(e.status,'UNAVAILABLE');assert.deepEqual(e.portfolioReturns,[]);assert.equal(e.risk,null);
});
test('nonpositive wealth does not create positive-NAV drawdown or a fake recovery',()=>{const q=input(['-1','0.1'],['0','0']);const r=evaluatePortfolioResearch(q);eq(r.linking.cumulativeReturn,'-1');assert.equal(r.linking.maximumDrawdown,null);assert.equal(r.linking.wealthPath,null);assert.equal(r.financialMetrics.maximumDrawdown.status,'UNDEFINED');});
test('all256 periods retain the initial wealth point without off-by-one truncation',()=>{const a=Array(256).fill('0.001'),q=input(a,a);q.asOf='2026-12-31T00:00:00Z';for(const s of q.panel.series)s.source.asOf=q.asOf;const r=evaluatePortfolioResearch(q);assert.equal(r.sampleCount,256);assert.equal(r.linking.wealthPath.length,257);eq(r.linking.maximumDrawdown,'0');});
test('source, weight, benchmark, time, basis, sample and financial-number invalid inputs reject',()=>{
 for(const change of [q=>q.dataMode='VERIFIED_OBSERVATION',q=>q.baseCurrency='EUR',q=>q.asOf='2025-01-01T00:00:00Z',q=>q.weights[0].weight='0.8',q=>q.weights[0].weight='-0.1',q=>q.weights.pop(),q=>q.weights[1].assetId='manual:asset',q=>q.benchmarkAssetId='manual:missing',q=>q.riskFreeReturn='-1.1',q=>q.cashReturn='-1.1',q=>q.confidence='1',q=>q.minimumTailObservations=0,q=>q.cashWeight=0.1,q=>q.panel.returnBasis='INVENTED_TOTAL_RETURN']){const q=input();change(q);assert.throws(()=>evaluatePortfolioResearch(q));}
});
test('research is detached/repeatable/immutable and never executes an input accessor',()=>{const q=input(),copy=structuredClone(q),a=evaluatePortfolioResearch(q);assert.deepEqual(q,copy);assert.deepEqual(a,evaluatePortfolioResearch(q));assert.ok(Object.isFrozen(a.benchmark));assert.throws(()=>{a.portfolioReturns.push(Decimal.parse('0'))});let count=0;Object.defineProperty(q,'cashWeight',{enumerable:true,get(){count++;return '0'}});assert.throws(()=>evaluatePortfolioResearch(q));assert.equal(count,0);});
