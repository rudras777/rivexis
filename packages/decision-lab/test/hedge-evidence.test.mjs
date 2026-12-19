import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {evaluateManualHedge,createHedgeEvidence,importHedgeEvidence} from '../hedge-evidence.mjs';
import {importExtendedReport} from '../local-journal.mjs';
const fixture=JSON.parse(readFileSync(new URL('hedge-reference-v1.json',import.meta.url),'utf8'));
const input=()=>structuredClone(fixture.cases[0].input),config={generatedAt:'2026-01-03T00:00:00Z',cryptoProvider:webcrypto};
test('private separate-format evidence replays the whole result and retains exact losses and identity',async()=>{
 const report=await createHedgeEvidence(input(),config);assert.deepEqual(await importHedgeEvidence(JSON.stringify(report),config),report);assert.equal(report.product,'RIVEXIS — Risk, Value, Execution, Analysis');assert.equal(report.result.provenance.verifiedObservation,false);assert.ok(Object.isFrozen(report.request));await assert.rejects(importExtendedReport(JSON.stringify(report),config),{code:'INVALID_FIELDS'});
});
test('equivalent decimal spellings bind the same inputs; missing cost and source metadata remain significant',async()=>{
 const a=input(),b=input();b.positionNotional='10000.00';b.positionReturn='-1.000';const ra=await createHedgeEvidence(a,config),rb=await createHedgeEvidence(b,config);assert.equal(ra.requestFingerprint,rb.requestFingerprint);
 for(const edit of [r=>r.positionCosts=null,r=>r.sourceLabel='Another declaration',r=>r.hedgeSide='SHORT',r=>r.initialMarginRequirement=null]){const changed=input();edit(changed);assert.notEqual((await createHedgeEvidence(changed,config)).requestFingerprint,ra.requestFingerprint);}
});
test('altered PnL, margin, source classification, hash or integrity metadata cannot survive replay',async()=>{
 const original=await createHedgeEvidence(input(),config);
 for(const edit of [r=>r.result.financialMetrics.hedgedNetPnl.exact.numerator='999',r=>r.result.fundingAssessment.venueValidated=true,r=>r.result.provenance.verifiedObservation=true,r=>r.result.source.status='VERIFIED',r=>r.requestFingerprint='0'.repeat(64),r=>r.product='Verified hedge',r=>r.integrityNotice='Authentic quote',r=>r.normalizedRequest.entryFee.numerator='0']){const report=structuredClone(original);edit(report);await assert.rejects(importHedgeEvidence(JSON.stringify(report),config),{code:'REPORT_MISMATCH'});}
});
test('stale, infeasible and unknown cost cases stay conditional after export/reopen',async()=>{
 const unknown=input();unknown.fundingPaid=null;const ru=await importHedgeEvidence(JSON.stringify(await createHedgeEvidence(unknown,config)),config);assert.equal(ru.result.financialMetrics.hedgedNetPnl.exact,null);assert.equal(ru.result.status,'PARTIAL');
 const stale=input();stale.sourceAsOf='2025-12-31T23:54:59Z';assert.equal((await createHedgeEvidence(stale,config)).result.status,'STALE');
 const short=input();short.availableCash='1';assert.equal((await createHedgeEvidence(short,config)).result.status,'INFEASIBLE');
});
test('asynchronous digest owns the request before awaiting and no-crypto still permits calculation',async()=>{
 let release;const gate=new Promise(resolve=>release=resolve),cryptoProvider={subtle:{digest:async(...args)=>{await gate;return webcrypto.subtle.digest(...args)}}};const request=input(),copy=structuredClone(request),pending=createHedgeEvidence(request,{...config,cryptoProvider});request.hedgeNotional='9';request.positionCosts='999';release();const report=await pending;assert.deepEqual(report.request,copy);assert.throws(()=>{report.request.entryFee='9'});assert.equal(evaluateManualHedge(input()).result.provenance.providerRequests,0);await assert.rejects(createHedgeEvidence(input(),{...config,cryptoProvider:{}}),{code:'HASH_UNAVAILABLE'});
});
test('malformed, oversized, unsupported version/format and prototype evidence fail closed',async()=>{
 await assert.rejects(importHedgeEvidence('{',config),{code:'INVALID_JSON'});await assert.rejects(importHedgeEvidence('"'+'€'.repeat(70000)+'"',config),{code:'INPUT_LIMIT'});await assert.rejects(importHedgeEvidence('{"__proto__":{}}',config));
 const report=JSON.parse(JSON.stringify(await createHedgeEvidence(input(),config)));report.request.modelVersion='2';await assert.rejects(importHedgeEvidence(JSON.stringify(report),config),{code:'UNSUPPORTED_MODEL'});report.format='RIVEXIS_MANUAL_EXTENDED_REPORT_V1';await assert.rejects(importHedgeEvidence(JSON.stringify(report),config),{code:'UNSUPPORTED_REPORT'});
});
