import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {webcrypto} from 'node:crypto';
import {createExtendedEvidence} from '../extended-evidence.mjs';
import {canonicalSerialize} from '../contracts.mjs';
import {emptyLocalJournal,importExtendedReport,importLocalJournal,appendLocalRevision,exportLocalJournal} from '../local-journal.mjs';
const cryptoProvider=webcrypto,generatedAt='2026-12-15T00:00:00Z';
const rate=JSON.parse(readFileSync(new URL('yield-rates-reference-v1.json',import.meta.url),'utf8')).cases[0].input;
const report=async(input=structuredClone(rate))=>JSON.stringify(await createExtendedEvidence(input,{generatedAt,cryptoProvider}));
const options=async(extra={})=>({decisionId:'income',label:'Income scenario',recordedAt:generatedAt,expectedRevision:0,reportText:await report(),cryptoProvider,...extra});
const rejects=(promise,code)=>assert.rejects(promise,error=>error.code===code);

test('replay restores all five current manual models as frozen plain exact snapshots',async()=>{
 const vectors=[['yield-rates-reference-v1.json',0],['lp-yield-reference-v1.json',0],['exit-costs-reference-v1.json',0],['exit-liquidity-reference-v1.json',0],['exit-liquidity-reference-v1.json',1]];
 for(const [file,index] of vectors){const input=JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8')).cases[index].input,text=await report(input),replayed=await importExtendedReport(text,{cryptoProvider});assert.equal(canonicalSerialize(replayed),canonicalSerialize(JSON.parse(text)));assert.equal(replayed.result.provenance.verifiedObservation,false);assert.equal(Object.isFrozen(replayed.result),true);}
});
test('every supplied result and provenance field is checked, not just the input hash',async()=>{
 const original=JSON.parse(await report());
 for(const mutate of [r=>r.result.financialMetrics.netIncrement.value='999',r=>r.result.provenance.verifiedObservation=true,r=>r.requestFingerprint='0'.repeat(64),r=>r.economicRequest.initialCapital={numerator:'1',denominator:'1'},r=>r.integrityNotice='Verified by Rivexis',r=>r.product='Other']){const r=structuredClone(original);mutate(r);await rejects(importExtendedReport(JSON.stringify(r),{cryptoProvider}),'REPORT_MISMATCH');}
});
test('unsupported versions, formats and invented verified inputs fail closed',async()=>{
 for(const [field,value,code] of [['format','RIVEXIS_OLD','UNSUPPORTED_REPORT'],['modelVersion','99','UNSUPPORTED_MODEL'],['dataMode','VERIFIED_OBSERVATION','UNSUPPORTED_DATA_MODE']]){const r=JSON.parse(await report());if(field==='format')r[field]=value;else r.request[field]=value;await rejects(importExtendedReport(JSON.stringify(r),{cryptoProvider}),code);}
 const extra=JSON.parse(await report());extra.verified=true;await rejects(importExtendedReport(JSON.stringify(extra),{cryptoProvider}),'INVALID_FIELDS');
});
test('invalid JSON, prototype keys, oversized UTF8, deep inputs and missing secure hashing are rejected',async()=>{
 await rejects(importExtendedReport('{'), 'INVALID_JSON');await rejects(importExtendedReport('{"__proto__":{}}'),'INVALID_FIELDS');await rejects(importExtendedReport('"'+'€'.repeat(70000)+'"'),'INPUT_LIMIT');await rejects(importExtendedReport('['.repeat(20)+'0'+']'.repeat(20)),'INPUT_LIMIT');await rejects(importExtendedReport(await report(),{cryptoProvider:{}}),'HASH_UNAVAILABLE');
});
test('append and export/import retain immutable old revisions with exact-model replay',async()=>{
 const empty=emptyLocalJournal(),first=await appendLocalRevision(empty,await options());
 const changed=structuredClone(rate);changed.initialCapital='10000';const second=await appendLocalRevision(first,await options({expectedRevision:1,recordedAt:'2026-12-16T00:00:00Z',reportText:await report(changed)}));
 assert.equal(empty.revisions.length,0);assert.equal(first.revisions.length,1);assert.equal(second.revisions.length,2);assert.equal(second.revisions[0].report.request.initialCapital,'0');assert.equal(second.revisions[1].report.request.initialCapital,'10000');assert.throws(()=>second.revisions[0].report.request.initialCapital='999');
 const text=await exportLocalJournal(second,{cryptoProvider});assert.deepEqual(await importLocalJournal(text,{cryptoProvider}),second);
});
test('retry with identical economic inputs adds no duplicate even with new generation time or spelling',async()=>{
 const first=await appendLocalRevision(emptyLocalJournal(),await options());const input=structuredClone(rate);input.initialCapital='0.000';const retry=await appendLocalRevision(first,await options({expectedRevision:1,reportText:await report(input)}));assert.equal(retry.revisions.length,1);
});
test('conflicts, backdating and revision gaps fail without changing the baseline',async()=>{
 const first=await appendLocalRevision(emptyLocalJournal(),await options()),before=JSON.stringify(first);
 await rejects(appendLocalRevision(first,await options()),'REVISION_CONFLICT');await rejects(appendLocalRevision(first,await options({expectedRevision:1,recordedAt:'2026-12-14T00:00:00Z'})),'OUT_OF_ORDER');
 const corrupt=JSON.parse(before);corrupt.revisions[0].revision=2;await rejects(importLocalJournal(JSON.stringify(corrupt),{cryptoProvider}),'INVALID_REVISION');assert.equal(JSON.stringify(first),before);
});
test('journal import rejects duplicate, reversed, tampered and unknown-field histories',async()=>{
 const first=await appendLocalRevision(emptyLocalJournal(),await options()),text=await exportLocalJournal(first,{cryptoProvider});
 const duplicate=JSON.parse(text);duplicate.revisions.push({...duplicate.revisions[0],revision:2});await rejects(importLocalJournal(JSON.stringify(duplicate),{cryptoProvider}),'DUPLICATE_REVISION');
 for(const mutate of [j=>j.revisions[0].report.result.status='COMPLETE',j=>j.revisions[0].report.request.initialCapital='100']){const j=JSON.parse(text);mutate(j);await rejects(importLocalJournal(JSON.stringify(j),{cryptoProvider}),'REPORT_MISMATCH');}
 const unknown=JSON.parse(text);unknown.accountId='other';await rejects(importLocalJournal(JSON.stringify(unknown),{cryptoProvider}),'INVALID_FIELDS');
});
test('independent decisions have independent revision counters; labels remain inert plain text',async()=>{
 let journal=await appendLocalRevision(emptyLocalJournal(),await options());journal=await appendLocalRevision(journal,await options({decisionId:'other',label:'<img src=x onerror=alert(1)>'}));assert.deepEqual(journal.revisions.map(r=>r.revision),[1,1]);assert.equal(journal.revisions[1].label,'<img src=x onerror=alert(1)>');
 for(const extra of [{decisionId:'../invalid'},{label:''},{label:'x\nline'},{expectedRevision:-1},{expectedRevision:0.5}])await assert.rejects(appendLocalRevision(emptyLocalJournal(),await options(extra)));
});
test('all mutable caller data is captured before hashing awaits',async()=>{
 const initial=await appendLocalRevision(emptyLocalJournal(),await options()),input=JSON.parse(JSON.stringify(initial));
 let release;const gate=new Promise(resolve=>{release=resolve}),slow={subtle:{digest:async(...args)=>{await gate;return webcrypto.subtle.digest(...args)}}};
 const pending=exportLocalJournal(input,{cryptoProvider:slow});input.revisions[0].label='mutated';input.revisions[0].report.request.initialCapital='123';release();const exported=JSON.parse(await pending);assert.equal(exported.revisions[0].label,'Income scenario');assert.equal(exported.revisions[0].report.request.initialCapital,'0');
});
test('revision capacity and malformed imported sequences are bounded',async()=>{
 let journal=emptyLocalJournal();for(let i=0;i<20;i++)journal=await appendLocalRevision(journal,await options({decisionId:`decision-${i}`}));assert.equal(journal.revisions.length,20);await rejects(appendLocalRevision(journal,await options({decisionId:'overflow'})),'INPUT_LIMIT');
 const tooMany=JSON.parse(JSON.stringify(journal));tooMany.revisions.push(tooMany.revisions[0]);await rejects(importLocalJournal(JSON.stringify(tooMany),{cryptoProvider}),'INPUT_LIMIT');
});
