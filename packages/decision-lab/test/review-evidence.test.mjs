import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,webcrypto} from 'node:crypto';
import {createReviewEvidence,importReviewEvidence,evaluateManualReview,normalizedReviewRequest,MANUAL_REVIEW_MODELS} from '../review-evidence.mjs';
import {importExtendedReport} from '../local-journal.mjs';
import {canonicalSerialize} from '../contracts.mjs';
const at=n=>`2026-01-01T00:00:${String(n).padStart(2,'0')}Z`;
const source=(n=0,sourceClass='SYNTHETIC_TEST')=>({sourceClass,label:'Synthetic review fixture',asOf:at(n),modelId:'fixture-scalar',modelVersion:'1'});
const sample=(id,value,n)=>({id,metricId:'health-factor',unit:'ratio',value,observedAt:at(n),availability:'AVAILABLE',source:source(n)});
const thesis=()=>({schemaVersion:'1',modelId:'manual-thesis-invalidation',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',asOf:at(30),rule:{id:'hf',version:1,metricId:'health-factor',unit:'ratio',operator:'LT',threshold:'1.3',startAt:at(0),endAt:at(59),expiresAt:at(59),maximumAgeSeconds:30,confirmationSamples:1,hysteresis:'0',severity:'WARNING',eventMode:'CROSSING'},observations:[sample('a','1.5',0),sample('b','1.3',10),sample('c','1.29',20)]});
const metric=(value,actual)=>({definitionId:'net-cash-flow',unit:'USD',startAt:at(0),endAt:at(20),value,complete:true,source:source(actual?25:0)});
const outcome=()=>({schemaVersion:'1',modelId:'manual-outcome-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',asOf:at(30),modeled:metric('100',false),actual:metric('110',true),percentageConvention:'ABS_MODELED_NONZERO'});
const config={generatedAt:at(40),cryptoProvider:webcrypto};
const serialize=JSON.stringify;

test('both separate-format reports replay, preserve mandate goldens and independently bind inputs',async()=>{
 assert.equal(MANUAL_REVIEW_MODELS.length,2);
 for(const input of [thesis(),outcome()]){
  const report=await createReviewEvidence(input,config),reopened=await importReviewEvidence(serialize(report),config);
  assert.deepEqual(reopened,report);assert.deepEqual(report.request,input);assert.equal(report.result.provenance.verifiedObservation,false);
  const hash=createHash('sha256').update(canonicalSerialize({format:report.format,evidenceSchemaVersion:'1',normalizedRequest:JSON.parse(normalizedReviewRequest(input))})).digest('hex');
  assert.equal(report.requestFingerprint,hash);assert.ok(Object.isFrozen(reopened.result));
  await assert.rejects(importExtendedReport(serialize(report),config));
 }
 const t=await createReviewEvidence(thesis(),config);assert.deepEqual(t.result.observations.map(row=>row.status),['MET','MET','BREACHED']);
 const o=await createReviewEvidence(outcome(),config);assert.deepEqual(o.result.financialMetrics.difference.exact,{numerator:'10',denominator:'1'});assert.equal(o.result.attribution,'NOT_ESTABLISHED');
});
test('decimal spelling normalizes while chronology, source identity, rule version and asOf remain bound',async()=>{
 const a=thesis(),b=thesis();b.rule.threshold='1.300';b.rule.hysteresis='0.00';b.observations[2].value='1.2900';
 assert.equal(normalizedReviewRequest(a),normalizedReviewRequest(b));
 const original=normalizedReviewRequest(a);
 for(const edit of [r=>r.observations.reverse(),r=>r.observations[0].source.label='Other source',r=>r.rule.version++,r=>r.asOf=at(31),r=>r.rule.threshold='1.4']){const r=thesis();edit(r);assert.notEqual(normalizedReviewRequest(r),original);}
 const one=await createReviewEvidence(a,config),two=await createReviewEvidence(a,{...config,generatedAt:at(41)});assert.equal(one.requestFingerprint,two.requestFingerprint);
});
test('changed results, events, provenance, hash, normalized inputs and unsupported fields are rejected',async()=>{
 const original=await createReviewEvidence(thesis(),config);
 for(const edit of [r=>r.result.current.status='MET',r=>r.result.events=[],r=>r.result.provenance.verifiedObservation=true,r=>r.requestFingerprint='0'.repeat(64),r=>r.normalizedRequest.asOf=at(31),r=>r.integrityNotice='Verified',r=>r.extra=true]){
  const report=structuredClone(original);edit(report);await assert.rejects(importReviewEvidence(serialize(report),config));
 }
 const o=structuredClone(await createReviewEvidence(outcome(),config));o.result.financialMetrics.difference.exact.numerator='999';await assert.rejects(importReviewEvidence(serialize(o),config),{code:'REPORT_MISMATCH'});
});
test('a newly hashed edited request cannot authenticate an old result',async()=>{
 const original=structuredClone(await createReviewEvidence(thesis(),config)),edited=thesis();edited.rule.threshold='1.6';
 const fresh=await createReviewEvidence(edited,config);original.request=fresh.request;original.normalizedRequest=fresh.normalizedRequest;original.requestFingerprint=fresh.requestFingerprint;
 await assert.rejects(importReviewEvidence(serialize(original),config),{code:'REPORT_MISMATCH'});
 // A fully recomputed report is allowed: local replay is not a signature.
 assert.deepEqual(await importReviewEvidence(serialize(fresh),config),fresh);
});
test('unknown, stale, unsupported and incomplete outcomes survive export without becoming safe or verified',async()=>{
 const stale=thesis();stale.rule.maximumAgeSeconds=1;assert.equal((await importReviewEvidence(serialize(await createReviewEvidence(stale,config)),config)).result.current.status,'STALE');
 const unknown=thesis();unknown.observations.at(-1).value=null;assert.equal((await createReviewEvidence(unknown,config)).result.current.status,'UNKNOWN');
 const mismatch=outcome();mismatch.actual.unit='EUR';const m=await importReviewEvidence(serialize(await createReviewEvidence(mismatch,config)),config);assert.equal(m.result.comparisonStatus,'UNSUPPORTED');assert.equal(m.result.financialMetrics.difference.exact,null);
 const missing=outcome();missing.actual.complete=false;const u=await createReviewEvidence(missing,config);assert.equal(u.result.status,'UNAVAILABLE');assert.equal(u.result.financialMetrics.percentageError.exact,null);
});
test('request ownership is established before awaiting hashing; nested output is immutable',async()=>{
 let release;const gate=new Promise(resolve=>{release=resolve});
 const cryptoProvider={subtle:{digest:async(...args)=>{await gate;return webcrypto.subtle.digest(...args)}}};
 const input=thesis(),copy=structuredClone(input),pending=createReviewEvidence(input,{...config,cryptoProvider});input.observations[2].value='9';input.rule.threshold='9';release();
 const report=await pending;assert.deepEqual(report.request,copy);assert.throws(()=>{report.result.events[0].source.label='Changed'});
});
test('no crypto, unknown model/version/format, verified input, accessors and malformed JSON fail honestly',async()=>{
 assert.equal(evaluateManualReview(thesis()).result.current.status,'BREACHED');
 await assert.rejects(createReviewEvidence(thesis(),{...config,cryptoProvider:{}}),{code:'HASH_UNAVAILABLE'});
 await assert.rejects(createReviewEvidence(thesis(),{...config,generatedAt:'bad'}),{code:'INVALID_TIME'});
 for(const modelId of ['constructor','__proto__','manual-rate-yield'])assert.throws(()=>evaluateManualReview({...thesis(),modelId}),{code:'UNSUPPORTED_MODEL'});
 const bad=thesis();bad.observations[0].source.sourceClass='VERIFIED_OBSERVATION';assert.throws(()=>evaluateManualReview(bad),{code:'UNSUPPORTED_SOURCE'});
 const getter=thesis();let calls=0;Object.defineProperty(getter,'modelId',{enumerable:true,get(){calls++;return 'manual-thesis-invalidation'}});assert.throws(()=>evaluateManualReview(getter));assert.equal(calls,0);
 await assert.rejects(importReviewEvidence('{',config),{code:'INVALID_JSON'});
 const report=structuredClone(await createReviewEvidence(thesis(),config));report.reportSchemaVersion='2';await assert.rejects(importReviewEvidence(serialize(report),config),{code:'UNSUPPORTED_REPORT'});
 report.reportSchemaVersion='1';report.request.modelVersion='2';await assert.rejects(importReviewEvidence(serialize(report),config),{code:'UNSUPPORTED_MODEL'});
});
test('UTF-8 byte, structural and report output limits fail closed without shrinking source calculations',async()=>{
 await assert.rejects(importReviewEvidence(' '.repeat(200001),config),{code:'INPUT_LIMIT'});
 await assert.rejects(importReviewEvidence('"'+'é'.repeat(100000)+'"',config),{code:'INPUT_LIMIT'});
 const deep='['.repeat(18)+'0'+']'.repeat(18);await assert.rejects(importReviewEvidence(deep,config),{code:'INPUT_LIMIT'});
 const large=thesis();large.observations=Array.from({length:128},(_,i)=>({...sample(`s${i}`,i%2?'1':'2',0),observedAt:new Date(Date.UTC(2026,0,1,0,0,i)).toISOString().replace('.000Z','Z'),source:{...source(),label:'é'.repeat(150)}}));
 large.asOf='2026-01-01T00:03:00Z';large.rule.endAt=large.asOf;large.rule.expiresAt=large.asOf;
 assert.equal(evaluateManualReview(large).result.observations.length,128);
 await assert.rejects(createReviewEvidence(large,config),{code:'INPUT_LIMIT'});
});
