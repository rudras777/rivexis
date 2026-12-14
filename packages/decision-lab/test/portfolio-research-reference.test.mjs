import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Decimal} from '../decimal.mjs';
import {evaluatePortfolioResearch} from '../portfolio-research.mjs';
const fixture=JSON.parse(readFileSync(new URL('portfolio-research-reference-v1.json',import.meta.url),'utf8'));
const rational=x=>x===null?null:new Decimal(BigInt(x.numerator),BigInt(x.denominator));
function interval(result,numerator,variance){
 if(variance===null||variance.n===0n){assert.equal(result,null);return;}
 assert.ok(result);const a=result.lower,b=result.upper,n2=numerator.mul(numerator);assert.ok(a.cmp(b)<=0);
 if(numerator.n===0n){assert.equal(a.n,0n);assert.equal(b.n,0n);assert.equal(result.exact,true);return;}
 if(numerator.n>0n){assert.ok(a.n>=0n);assert.ok(a.mul(a).mul(variance).cmp(n2)<=0);assert.ok(b.mul(b).mul(variance).cmp(n2)>=0);}
 else{assert.ok(b.n<=0n);assert.ok(a.mul(a).mul(variance).cmp(n2)>=0);assert.ok(b.mul(b).mul(variance).cmp(n2)<=0);}
}
test('32 independent aligned research/benchmark/tail vectors and rigorous ratio signs reconcile',()=>{
 assert.equal(fixture.cases.length,32);assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');
 for(const {input,expected:e,expectedSample} of fixture.cases){
  const r=evaluatePortfolioResearch(input);assert.equal(r.sampleCount,expectedSample);
  const check=(x,y)=>assert.deepEqual(x===null?null:x.toJSON(),y);
  for(const [x,y] of [[r.risk.variance,e.variance],[r.ratios.downsideVariance,e.downsideVariance],[r.benchmark.meanActiveReturn,e.activeMean],[r.benchmark.trackingVariance,e.trackingVariance],[r.benchmark.beta,e.beta],[r.benchmark.periodicAlpha,e.alpha],[r.linking?.cumulativeReturn??null,e.cumulative],[r.linking?.maximumDrawdown??null,e.drawdown],[r.tail.valueAtRisk,e.var],[r.tail.expectedShortfall,e.es],[r.tail.effectiveTailObservations,e.tailMass],[r.herfindahl,e.hhi]])check(x,y);
  assert.deepEqual(r.financialMetrics.arithmeticMean.exact,e.mean);interval(r.ratios.periodicSharpe,rational(e.sharpeNumerator),rational(e.variance));interval(r.ratios.periodicSortino,rational(e.sortinoNumerator),rational(e.downsideVariance));interval(r.benchmark.informationRatio,rational(e.activeMean),rational(e.trackingVariance));
 }
});
