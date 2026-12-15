import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateManualThesis,evaluateManualOutcome} from '../thesis-review.mjs';
const fixture=JSON.parse(readFileSync(new URL('thesis-review-reference-v1.json',import.meta.url),'utf8'));
const at=seconds=>new Date(Date.UTC(2026,0,1,0,0,seconds)).toISOString().replace('.000Z','Z');
const source=(seconds,sourceClass)=>({sourceClass,label:'Independent synthetic vector',asOf:at(seconds),modelId:'reference-scalar',modelVersion:'1'});
test('72 independent exact Fraction boundary comparisons include strict, inclusive and equality cases',()=>{
 assert.equal(fixture.comparisons.length,24);assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');
 for(const row of fixture.comparisons){const rule={id:'boundary',version:1,metricId:'reference',unit:'ratio',operator:row.operator,threshold:row.threshold,startAt:at(0),endAt:at(100),expiresAt:at(100),maximumAgeSeconds:100,confirmationSamples:1,hysteresis:'0',severity:'INFO',eventMode:'CROSSING'},observations=row.values.map((value,i)=>({id:`sample-${i}`,metricId:'reference',unit:'ratio',value,observedAt:at(i),availability:'AVAILABLE',source:source(i,'SYNTHETIC_TEST')}));const result=evaluateManualThesis({schemaVersion:'1',modelId:'manual-thesis-invalidation',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',asOf:at(2),rule,observations});assert.deepEqual(result.observations.map(o=>o.status==='BREACHED'),row.breached,`${row.operator}/${row.threshold}`);}
});
test('64 independent exact outcome differences and explicitly signed percentage errors match',()=>{
 assert.equal(fixture.outcomes.length,64);for(const row of fixture.outcomes){const metric=(value,actual)=>({definitionId:'net-cash-flow',unit:'USD',startAt:at(0),endAt:at(20),value,complete:true,source:source(actual?30:0,'SYNTHETIC_TEST')});const result=evaluateManualOutcome({schemaVersion:'1',modelId:'manual-outcome-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',asOf:at(60),modeled:metric(row.modeled,false),actual:metric(row.actual,true),percentageConvention:'ABS_MODELED_NONZERO'});assert.deepEqual(result.financialMetrics.difference.exact,row.difference);assert.deepEqual(result.financialMetrics.percentageError.exact,row.percentage);assert.equal(result.provenance.verifiedObservation,false);}
});
