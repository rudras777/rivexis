import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sampleMoments,sampleCovariance,squareRootBracket,compoundSimpleReturns,maximumDrawdown,historicalTailRisk,portfolioCovarianceRisk,exposureConcentration} from '../portfolio-math.mjs';
const fixture=JSON.parse(readFileSync(new URL('portfolio-reference-v1.json',import.meta.url),'utf8'));
test('32 independently generated Fraction/Decimal vectors reconcile primitive portfolio arithmetic',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,32);
 const check=(actual,expected)=>assert.deepEqual(actual===null?null:actual.toJSON(),expected);
 for(const {input:i,expected:e} of fixture.cases){
  const moments=sampleMoments(i.left),paired=sampleCovariance(i.left,i.right),growth=compoundSimpleReturns(i.left),drawdown=maximumDrawdown(i.wealth),tail=historicalTailRisk(i.left,i.confidence,i.minimumTailObservations),risk=portfolioCovarianceRisk(i.weights,i.covariance),root=squareRootBracket(risk.variance),concentration=exposureConcentration(i.weights,'ABSOLUTE_GROSS');
  for(const [actual,expected] of [[moments.arithmeticMean,e.mean],[moments.sampleVariance,e.variance],[paired.covariance,e.covariance],[paired.correlationSquared,e.correlationSquared],[growth.growthFactor,e.growth],[drawdown.maximumDrawdown,e.drawdown],[tail.effectiveTailObservations,e.tailMass],[tail.valueAtRisk,e.valueAtRisk],[tail.expectedShortfall,e.expectedShortfall],[risk.variance,e.portfolioVariance],[root.lower,e.rootLower],[root.upper,e.rootUpper],[risk.grossExposure,e.grossExposure],[risk.netExposure,e.netExposure],[concentration.herfindahl,e.herfindahl],[concentration.effectiveCount,e.effectiveCount]])check(actual,expected);
  assert.equal(drawdown.peakIndex,e.peakIndex);assert.equal(drawdown.troughIndex,e.troughIndex);assert.equal(drawdown.recoveryIndex,e.recoveryIndex);assert.deepEqual(risk.componentVariance.map(value=>value.toJSON()),e.componentVariance);
 }
});
