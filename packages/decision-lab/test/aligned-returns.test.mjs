import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {Decimal} from '../decimal.mjs';
import {evaluateAlignedReturns,alignedReturnEconomicRequest,createAlignedReturnEvidence} from '../aligned-returns.mjs';
const time=day=>`2026-01-${String(day).padStart(2,'0')}T00:00:00Z`;
const row=(day,value)=>({startAt:time(day),endAt:time(day+1),value});
function fixture(){return {schemaVersion:'1',modelId:'manual-aligned-returns',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',returnBasis:'PRICE_ONLY',periodSeconds:86400,alignment:'COMMON_INTERVAL_INTERSECTION',series:[{assetId:'manual:a',quoteCurrency:'USD',source:{sourceClass:'SYNTHETIC_TEST',label:'Synthetic A',asOf:time(10)},observations:[row(1,'0.1'),row(2,'0.2'),row(3,'0.3')]},{assetId:'manual:b',quoteCurrency:'USD',source:{sourceClass:'USER_SUPPLIED_UNVERIFIED',label:'Supplied B; unverified',asOf:time(10)},observations:[row(1,'0.2'),row(2,'0.4'),row(3,'0.6')]}]};}
const equal=(actual,expected)=>assert.equal(actual.cmp(Decimal.parse(expected)),0);
const reject=(request,code)=>assert.throws(()=>evaluateAlignedReturns(request),error=>error.code===code);

test('aligned hand-derived panel retains exact sample means, covariance and contiguous linking',()=>{
 const result=evaluateAlignedReturns(fixture());assert.equal(result.n,3);assert.equal(result.status,'PARTIAL');equal(result.series[0].arithmeticMean,'0.2');equal(result.series[0].sampleVariance,'0.01');equal(result.covarianceMatrix[0][1],'0.02');equal(result.correlationSquaredMatrix[0][1],'1');assert.equal(result.correlationSignMatrix[0][1],1);equal(result.series[0].growthFactor,'1.716');equal(result.series[0].cumulativeReturn,'0.716');assert.deepEqual(result.dateRange,{startAt:time(1),endAt:time(4)});assert.deepEqual(result.gaps,[]);assert.equal(result.provenance.verifiedObservation,false);assert.equal(result.provenance.providerRequests,0);
});
test('intersection reports every dropped interval and uses actual common periods',()=>{
 const request=fixture();request.series[1].observations.shift();const result=evaluateAlignedReturns(request);assert.equal(result.n,2);assert.equal(result.coverage[0].inputRows,3);assert.deepEqual(result.coverage[0].droppedIntervals,[{startAt:time(1),endAt:time(2)}]);assert.deepEqual(result.coverage[1].droppedIntervals,[]);equal(result.series[0].arithmeticMean,'0.25');equal(result.covarianceMatrix[0][1],'0.01');equal(result.series[0].growthFactor,'1.56');
});
test('disjoint valid intervals return unavailable rather than invented common rows',()=>{
 const request=fixture();request.periodSeconds=43200;for(const item of request.series)item.observations=[{startAt:'2026-01-01T12:00:00Z',endAt:time(2),value:'0.1'}];request.series[1].observations=[{startAt:time(2),endAt:'2026-01-02T12:00:00Z',value:'0.2'}];const result=evaluateAlignedReturns(request);assert.equal(result.n,0);assert.equal(result.status,'UNAVAILABLE');assert.equal(result.dateRange,null);assert.equal(result.series[0].arithmeticMean,null);assert.deepEqual(result.covarianceMatrix,[[null,null],[null,null]]);
});
test('gaps are reported and cannot invent full-window cumulative performance',()=>{
 const request=fixture();request.series[1].observations.splice(1,1);const result=evaluateAlignedReturns(request);assert.equal(result.n,2);assert.deepEqual(result.gaps,[{startAt:time(2),endAt:time(3)}]);assert.equal(result.series[0].growthFactor,null);assert.equal(result.series[0].cumulativeReturn,null);assert.equal(result.series[0].positiveWealthPath,null);assert.equal(result.coverage[0].inputGaps.length,0);assert.equal(result.coverage[1].inputGaps.length,1);equal(result.covarianceMatrix[0][1],'0.04');
});
test('exact alignment rejects an unmatched interval instead of silently intersecting',()=>{
 const request=fixture();request.alignment='EXACT_INTERVAL_MATCH';request.series[1].observations.shift();reject(request,'MISALIGNED_SAMPLE');
});
test('single observation retains means but never zero-fills sample risk',()=>{
 const request=fixture();for(const item of request.series)item.observations=item.observations.slice(0,1);const result=evaluateAlignedReturns(request);assert.equal(result.n,1);equal(result.series[0].arithmeticMean,'0.1');assert.equal(result.series[0].sampleVariance,null);assert.equal(result.correlationSignMatrix[0][0],null);assert.equal(result.covarianceMatrix[0][0],null);
});
test('constant and -100 percent supplied returns preserve undefined correlation and zero wealth',()=>{
 const request=fixture();request.series[0].observations=[row(1,'-1'),row(2,'0'),row(3,'0')];request.series[1].observations.forEach(item=>item.value='0');const result=evaluateAlignedReturns(request);equal(result.series[0].growthFactor,'0');assert.equal(result.series[0].positiveWealthPath,false);equal(result.covarianceMatrix[1][1],'0');assert.equal(result.correlationSquaredMatrix[1][1],null);
});
test('inputs remain mutable and outputs are detached deeply immutable',()=>{
 const request=fixture(),before=JSON.stringify(request),result=evaluateAlignedReturns(request);assert.equal(JSON.stringify(request),before);assert.equal(Object.isFrozen(request.series[0].source),false);request.series[0].source.label='Edited';assert.equal(result.series[0].source.label,'Synthetic A');assert.ok(Object.isFrozen(result.coverage[0].droppedIntervals));assert.ok(Object.isFrozen(result.series[0].values));assert.throws(()=>result.series[0].values.push(Decimal.parse('0')));
});
test('canonical evidence normalizes numeric spelling and asset ordering without losing source identity',async()=>{
 const request=fixture(),changed=fixture();changed.series.reverse();changed.series[1].observations[0].value='0.1000';assert.equal(alignedReturnEconomicRequest(request),alignedReturnEconomicRequest(changed));
 const evidence=await createAlignedReturnEvidence(request,{generatedAt:time(11),cryptoProvider:webcrypto});assert.equal(evidence.requestFingerprint,createHash('sha256').update(alignedReturnEconomicRequest(request)).digest('hex'));const later=await createAlignedReturnEvidence(changed,{generatedAt:time(12),cryptoProvider:webcrypto});assert.equal(later.requestFingerprint,evidence.requestFingerprint);assert.notEqual(later.generatedAt,evidence.generatedAt);
 for(const edit of [r=>r.series[0].source.label='Other declared source',r=>r.series[0].source.sourceClass='USER_SUPPLIED_UNVERIFIED',r=>r.returnBasis='TOTAL_RETURN_SUPPLIED',r=>r.alignment='EXACT_INTERVAL_MATCH',r=>r.series[0].observations[0].value='0.11']){const r=fixture();edit(r);assert.notEqual(alignedReturnEconomicRequest(r),alignedReturnEconomicRequest(request));}
});
test('hashing and invalid export timestamps fail closed',async()=>{
 await assert.rejects(createAlignedReturnEvidence(fixture(),{generatedAt:time(11),cryptoProvider:{}}),error=>error.code==='HASH_UNAVAILABLE');await assert.rejects(createAlignedReturnEvidence(fixture(),{generatedAt:'2026-02-30T00:00:00Z',cryptoProvider:webcrypto}),error=>error.code==='INVALID_TIME');
});
const invalid=[
 ['UNSUPPORTED_MODEL',r=>r.modelVersion='2'],['UNSUPPORTED_DATA_MODE',r=>r.dataMode='VERIFIED_OBSERVATION'],['UNSUPPORTED_RETURN_BASIS',r=>r.returnBasis='LOG'],['UNSUPPORTED_ALIGNMENT',r=>r.alignment='FORWARD_FILL'],['UNSUPPORTED_FREQUENCY',r=>r.periodSeconds=0],['UNSUPPORTED_FREQUENCY',r=>r.periodSeconds=86400.5],['UNSUPPORTED_FREQUENCY',r=>r.periodSeconds=31536001],
 ['DUPLICATE_ASSET',r=>r.series[1].assetId=r.series[0].assetId],['INCOMPATIBLE_CURRENCY',r=>r.series[0].quoteCurrency='EUR'],['UNSUPPORTED_SOURCE',r=>r.series[0].source.sourceClass='VERIFIED_OBSERVATION'],['INVALID_SOURCE',r=>r.series[0].source.label=''],['INVALID_SOURCE',r=>r.series[0].source.label='A\nB'],['INVALID_SOURCE_TIME',r=>r.series[0].source.asOf=time(2)],
 ['OVERLAPPING_INTERVAL',r=>r.series[0].observations.reverse()],['OVERLAPPING_INTERVAL',r=>r.series[0].observations[1]={...r.series[0].observations[0]}],['INCOMPATIBLE_INTERVAL',r=>r.series[0].observations[0].endAt=time(3)],['INVALID_TIME',r=>r.series[0].observations[0].startAt='2026-01-01'],['INVALID_TIME',r=>r.series[0].observations[0].startAt='2026-02-30T00:00:00Z'],
 ['UNSUPPORTED_RETURN',r=>r.series[0].observations[0].value='-1.01'],['INVALID_DECIMAL',r=>r.series[0].observations[0].value=0.1],['INVALID_FIELDS',r=>r.series[0].observations[0].extra='Ignored?'],['INVALID_SAMPLE',r=>delete r.series[0].observations[0]],['INVALID_SAMPLE',r=>r.series.extra='Ignored?'],['INVALID_SAMPLE',r=>r.series[0].observations=[]],['INVALID_RECORD',r=>Object.defineProperty(r.series[0].source,'label',{get(){throw Error('must not execute');}})],['INPUT_LIMIT',r=>r.series=Array.from({length:17},()=>r.series[0])],['INPUT_LIMIT',r=>r.series[0].observations=Array.from({length:257},()=>row(1,'0.1'))]
];
for(const [index,[code,edit]] of invalid.entries())test(`strict input rejection ${index}: ${code}`,()=>{const request=fixture();edit(request);reject(request,code);});

test('same end time with a different start cannot bypass fixed-duration validation',()=>{
 const request=fixture();request.series[1].observations[0].startAt='2026-01-01T12:00:00Z';reject(request,'INCOMPATIBLE_INTERVAL');
});
test('total observation bound accepts1024 and rejects1280 without truncation',()=>{
 const request=fixture();const at=index=>new Date(Date.UTC(2026,0,1)+index*86400000).toISOString().replace('.000Z','Z');
 const rows=Array.from({length:256},(_,index)=>({startAt:at(index),endAt:at(index+1),value:'0'}));
 const series=index=>({assetId:`manual:asset${index}`,quoteCurrency:'USD',source:{sourceClass:'SYNTHETIC_TEST',label:'Capacity fixture',asOf:'2027-01-01T00:00:00Z'},observations:rows});
 request.series=Array.from({length:4},(_,index)=>series(index));assert.equal(evaluateAlignedReturns(request).n,256);request.series.push(series(4));reject(request,'INPUT_LIMIT');
});
test('symbol metadata and observation accessors cannot disappear from canonical evidence',()=>{
 const request=fixture();request.series[0].source[Symbol('hidden')]='value';reject(request,'INVALID_RECORD');const other=fixture();Object.defineProperty(other.series[0].observations,'0',{get(){throw Error('must not execute');}});reject(other,'INVALID_SAMPLE');
});

test('fingerprint binds dropped input observations and source as-of, not just retained results',()=>{
 const request=fixture();request.series[1].observations.shift();const changed=structuredClone(request);changed.series[0].observations[0].value='0.99';assert.deepEqual(evaluateAlignedReturns(request),evaluateAlignedReturns(changed));assert.notEqual(alignedReturnEconomicRequest(request),alignedReturnEconomicRequest(changed));const source=structuredClone(request);source.series[0].source.asOf=time(11);assert.notEqual(alignedReturnEconomicRequest(source),alignedReturnEconomicRequest(request));
});
