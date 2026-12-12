import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateAlignedReturns} from '../aligned-returns.mjs';
const fixture=JSON.parse(readFileSync(new URL('alignment-reference-v1.json',import.meta.url),'utf8'));
test('32 independent interval-intersection and Fraction statistical vectors reconcile',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,32);
 const exact=value=>value===null?null:value.toJSON();
 for(const {input,expected:e} of fixture.cases){
  const r=evaluateAlignedReturns(input);assert.equal(r.n,e.n);assert.deepEqual(r.intervals,e.intervals);
  assert.deepEqual(r.series.map(row=>row.values.map(exact)),e.values);assert.deepEqual(r.series.map(row=>exact(row.arithmeticMean)),e.means);assert.deepEqual(r.series.map(row=>exact(row.sampleVariance)),e.variances);assert.deepEqual(r.series.map(row=>exact(row.growthFactor)),e.growth);assert.deepEqual(r.covarianceMatrix.map(row=>row.map(exact)),e.covariance);assert.deepEqual(r.coverage.map(row=>row.droppedIntervals),e.dropped);
 }
});
