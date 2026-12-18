import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createReviewEvidence} from '../review-evidence.mjs';
import {emptyReviewJournal,appendReviewRevision,importReviewJournal,exportReviewJournal} from '../review-journal.mjs';
import {importLocalJournal} from '../local-journal.mjs';
const cryptoProvider=webcrypto,at=n=>`2026-01-01T00:00:${String(n).padStart(2,'0')}Z`;
const source=n=>({sourceClass:'SYNTHETIC_TEST',label:'Independent fixture',asOf:at(n),modelId:'scalar',modelVersion:'1'});
const sample=(id,value,n)=>({id,metricId:'ratio',unit:'ratio',value,observedAt:at(n),availability:'AVAILABLE',source:source(n)});
const input=()=>({schemaVersion:'1',modelId:'manual-thesis-invalidation',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',asOf:at(20),rule:{id:'ratio',version:1,metricId:'ratio',unit:'ratio',operator:'LT',threshold:'1.3',startAt:at(0),endAt:at(59),expiresAt:at(59),maximumAgeSeconds:30,confirmationSamples:1,hysteresis:'0',severity:'WARNING',eventMode:'CROSSING'},observations:[sample('a','1.5',0),sample('b','1.29',10)]});
const report=async request=>JSON.stringify(await createReviewEvidence(request,{generatedAt:at(40),cryptoProvider}));
const options=async(request=input(),extra={})=>({decisionId:'ratio',label:'Ratio review',recordedAt:at(40),expectedRevision:0,reportText:await report(request),cryptoProvider,...extra});
const reject=(promise,code)=>assert.rejects(promise,{code});
test('roundtrip recalculates exact results, retains history and keeps legacy journal separate',async()=>{
 const first=await appendReviewRevision(emptyReviewJournal(),await options()),next=input();next.asOf=at(30);next.observations.push(sample('c','1.4',25));
 const second=await appendReviewRevision(first,await options(next,{expectedRevision:1,recordedAt:at(41)}));
 assert.equal(first.revisions.length,1);assert.equal(second.revisions.length,2);assert.ok(Object.isFrozen(second.revisions[0].report));assert.equal(second.revisions[1].report.result.current.status,'MET');
 const text=await exportReviewJournal(second,{cryptoProvider});assert.deepEqual(await importReviewJournal(text,{cryptoProvider}),second);await reject(importLocalJournal(text,{cryptoProvider}),'UNSUPPORTED_JOURNAL');
});
test('criteria version changes are explicit; identical numeric spelling is not a criteria change',async()=>{
 const first=await appendReviewRevision(emptyReviewJournal(),await options());
 const changed=input();changed.rule.threshold='1.6';await reject(appendReviewRevision(first,await options(changed,{expectedRevision:1})),'RULE_VERSION_CONFLICT');
 changed.rule.version=2;const next=await appendReviewRevision(first,await options(changed,{expectedRevision:1}));assert.equal(next.revisions[1].report.result.current.status,'BREACHED');
 const unnecessary=input();unnecessary.rule.version=2;await reject(appendReviewRevision(first,await options(unnecessary,{expectedRevision:1})),'RULE_VERSION_CONFLICT');
 const spelling=input();spelling.rule.threshold='1.300';spelling.observations[1].value='1.2900';assert.deepEqual(await appendReviewRevision(first,await options(spelling,{expectedRevision:1})),first);
});
test('reusing observation IDs, dropping or rearranging earlier evidence cannot rewrite history',async()=>{
 const first=await appendReviewRevision(emptyReviewJournal(),await options());
 for(const change of [r=>r.observations[0].value='8',r=>r.observations[0].source.label='Changed']){const r=input();change(r);await reject(appendReviewRevision(first,await options(r,{expectedRevision:1})),'OBSERVATION_CONFLICT');}
 const missing=input();missing.observations.shift();await reject(appendReviewRevision(first,await options(missing,{expectedRevision:1})),'MISSING_HISTORY');
 const reordered=input();reordered.observations.reverse();await reject(appendReviewRevision(first,await options(reordered,{expectedRevision:1})),'OBSERVATION_ORDER_CONFLICT');
});
test('conflicts, time reversal, unsupported schema, byte limits and absent hashing fail without changing history',async()=>{
 const first=await appendReviewRevision(emptyReviewJournal(),await options()),next=input();next.asOf=at(21);
 await reject(appendReviewRevision(first,await options(next)),'REVISION_CONFLICT');
 await reject(appendReviewRevision(first,await options(next,{expectedRevision:1,recordedAt:at(39)})),'OUT_OF_ORDER');
 next.asOf=at(19);await reject(appendReviewRevision(first,await options(next,{expectedRevision:1})),'OUT_OF_ORDER');
 await reject(importReviewJournal('{'),'INVALID_JSON');await reject(importReviewJournal('"'+'€'.repeat(70000)+'"'),'INPUT_LIMIT');
 await reject(exportReviewJournal({...first,schemaVersion:'2'},{cryptoProvider}),'UNSUPPORTED_JOURNAL');
 await reject(exportReviewJournal(first,{cryptoProvider:{}}),'HASH_UNAVAILABLE');assert.equal(first.revisions.length,1);
});
test('reopen checks tampered results, continuity and contiguous revision numbers',async()=>{
 const first=await appendReviewRevision(emptyReviewJournal(),await options()),text=await exportReviewJournal(first,{cryptoProvider});
 for(const change of [j=>j.revisions[0].report.result.current.status='MET',j=>j.revisions[0].report.result.provenance.verifiedObservation=true,j=>j.revisions[0].revision=2,j=>j.revisions.push(structuredClone(j.revisions[0]))]){const j=JSON.parse(text);change(j);await assert.rejects(importReviewJournal(JSON.stringify(j),{cryptoProvider}));}
});
test('input and metadata are owned before awaiting; changed caller data cannot affect saved evidence',async()=>{
 let release;const gate=new Promise(resolve=>release=resolve),delayed={subtle:{digest:async(...args)=>{await gate;return webcrypto.subtle.digest(...args)}}};
 const journal=emptyReviewJournal(),config=await options();config.cryptoProvider=delayed;const pending=appendReviewRevision(journal,config);config.label='Changed';config.reportText='{}';release();const result=await pending;assert.equal(result.revisions[0].label,'Ratio review');
});
test('twenty-revision capacity never silently drops earlier history',async()=>{
 let journal=emptyReviewJournal();
 for(let n=0;n<20;n++){const r=input();r.asOf=at(20+n);journal=await appendReviewRevision(journal,await options(r,{expectedRevision:n}));}
 const r=input();r.asOf=at(40);await reject(appendReviewRevision(journal,await options(r,{expectedRevision:20})),'INPUT_LIMIT');assert.equal(journal.revisions.length,20);
});
test('outcome history retains unknown/unverified states and cannot change model under a decision',async()=>{
 const modeled={definitionId:'net-cash',unit:'USD',value:'100',startAt:at(0),endAt:at(20),complete:true,source:source(0)},actual={...modeled,value:null,complete:false,source:source(25)};
 const outcome={schemaVersion:'1',modelId:'manual-outcome-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',asOf:at(30),modeled,actual,percentageConvention:'ABS_MODELED_NONZERO'};
 const first=await appendReviewRevision(emptyReviewJournal(),await options(outcome));assert.equal(first.revisions[0].report.result.comparisonStatus,'UNKNOWN');
 outcome.actual.value='110';outcome.actual.complete=true;outcome.asOf=at(31);const second=await appendReviewRevision(first,await options(outcome,{expectedRevision:1}));assert.deepEqual(second.revisions[1].report.result.financialMetrics.difference.exact,{numerator:'10',denominator:'1'});assert.equal(second.revisions[1].report.result.provenance.verifiedObservation,false);
 await reject(appendReviewRevision(second,await options(input(),{expectedRevision:2})),'MODEL_CONFLICT');
});
