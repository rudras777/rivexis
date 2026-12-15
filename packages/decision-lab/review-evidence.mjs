/** Local replay evidence for manual review only; separate from legacy report formats. */
import {Decimal,requireValue} from './decimal.mjs';
import {record,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {evaluateManualThesis,evaluateManualOutcome} from './thesis-review.mjs';

const format='RIVEXIS_MANUAL_REVIEW_REPORT_V1';
const models=new Map([['manual-thesis-invalidation',evaluateManualThesis],['manual-outcome-comparison',evaluateManualOutcome]]);
const fields=['format','reportSchemaVersion','product','request','result','normalizedRequest','requestFingerprint','generatedAt','integrityNotice'];
export const REVIEW_EVIDENCE_LIMITS=Object.freeze({maxUtf8Bytes:200000});
export const MANUAL_REVIEW_MODELS=deepFreeze([...models.keys()].map(modelId=>({modelId,modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL'})));
function normalize(value,key=''){
 if(Array.isArray(value))return value.map(item=>normalize(item));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([name,item])=>[name,normalize(item,name)]));
 return typeof value==='string'&&['threshold','hysteresis','value'].includes(key)?Decimal.parse(value).toJSON():value;
}
function size(text){
 requireValue(typeof text==='string'&&text.length<=REVIEW_EVIDENCE_LIMITS.maxUtf8Bytes&&new TextEncoder().encode(text).length<=REVIEW_EVIDENCE_LIMITS.maxUtf8Bytes,'INPUT_LIMIT','Review evidence supports up to 200000 UTF-8 bytes; reduce the observation batch');
 return text;
}
export function evaluateManualReview(input){
 const request=ownJson(input);
 requireValue(request&&typeof request==='object'&&!Array.isArray(request),'INVALID_RECORD','Supply a manual review request');
 const calculate=models.get(request.modelId);
 requireValue(calculate,'UNSUPPORTED_MODEL','Unsupported manual review model');
 return deepFreeze({request,result:calculate(request)});
}
export function normalizedReviewRequest(input){return canonicalSerialize(normalize(evaluateManualReview(input).request));}
export async function createReviewEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}={}){
 // Own the request and compute the result before asynchronous hashing.
 const {request,result}=evaluateManualReview(input),time=timestamp(generatedAt),normalizedRequest=normalize(request);
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; manual review remains available without export');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonicalSerialize({format,evidenceSchemaVersion:'1',normalizedRequest})));
 const report=deepFreeze({format,reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,normalizedRequest,requestFingerprint:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Local SHA256 binds normalized declared inputs only. Reopening recalculates the result; neither replay nor hashing verifies sources, ownership, time, delivery or actual performance. Private unencrypted report.'});
 size(canonicalSerialize(report));return report;
}
export async function importReviewEvidence(text,{cryptoProvider=globalThis.crypto}={}){
 size(text);let report;
 try{report=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid JSON review evidence')}
 // Parsed data is still untrusted: reject unsupported structure before replay.
 report=ownJson(report);record(report,fields);
 requireValue(report.format===format&&report.reportSchemaVersion==='1','UNSUPPORTED_REPORT','Choose a version 1 manual review report');
 const fresh=await createReviewEvidence(report.request,{generatedAt:report.generatedAt,cryptoProvider});
 requireValue(canonicalSerialize(report)===canonicalSerialize(fresh),'REPORT_MISMATCH','Review evidence does not match current-model replay');
 return fresh;
}
