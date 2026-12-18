/** Separate, bounded manual-review history; no persistence or delivery. */
import {requireValue,Decimal} from './decimal.mjs';
import {record,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {importReviewEvidence} from './review-evidence.mjs';

const format='RIVEXIS_REVIEW_JOURNAL_V1';
export const REVIEW_JOURNAL_LIMITS=Object.freeze({maxUtf8Bytes:200000,maxRevisions:20});
function parse(text){
 requireValue(typeof text==='string'&&text.length<=200000&&new TextEncoder().encode(text).length<=200000,'INPUT_LIMIT','Choose a review JSON file up to 200000 bytes');
 let value;try{value=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid review JSON')}
 return ownJson(value);
}
function serialize(value){const text=canonicalSerialize(value);requireValue(new TextEncoder().encode(text).length<=200000,'INPUT_LIMIT','Review journal capacity reached; download before starting another journal');return text;}
function normalizedRule(rule){return canonicalSerialize({...rule,version:0,threshold:Decimal.parse(rule.threshold).toJSON(),hysteresis:Decimal.parse(rule.hysteresis).toJSON()});}
function normalizedSample(sample){return canonicalSerialize({...sample,value:sample.value===null?null:Decimal.parse(sample.value).toJSON()});}
function metadata(item){
 record(item,['decisionId','revision','recordedAt','label','report']);
 requireValue(typeof item.decisionId==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(item.decisionId),'INVALID_ID','Use a bounded decision identifier');
 requireValue(Number.isSafeInteger(item.revision)&&item.revision>0,'INVALID_REVISION','Use a positive revision number');timestamp(item.recordedAt);
 requireValue(typeof item.label==='string'&&item.label.trim().length>0&&item.label.length<=120&&!/[\u0000-\u001f\u007f]/.test(item.label),'INVALID_LABEL','Use a decision label from 1 to 120 characters');
}
function continuity(previous,report,observed){
 const request=report.request;
 if(previous){
  const prior=previous.report.request;
  requireValue(prior.modelId===request.modelId,'MODEL_CONFLICT','Keep one review model per decision');
  requireValue(request.asOf>=prior.asOf,'OUT_OF_ORDER','Review time precedes the previous revision');
  if(request.modelId==='manual-thesis-invalidation'){
   requireValue(prior.rule.id===request.rule.id,'RULE_CONFLICT','Keep the rule identity for this decision');
   const changed=normalizedRule(prior.rule)!==normalizedRule(request.rule);
   requireValue(request.rule.version===prior.rule.version+(changed?1:0),'RULE_VERSION_CONFLICT','Change criteria with the next rule version; retain the version for unchanged criteria');
   const ids=new Set(request.observations.map(sample=>sample.id));
   requireValue(prior.observations.every(sample=>ids.has(sample.id)),'MISSING_HISTORY','Retain all earlier observations in the review history');
   const oldOrder=[...new Set(prior.observations.map(sample=>sample.id))],newOrder=[...new Set(request.observations.map(sample=>sample.id))];
   requireValue(oldOrder.every((id,index)=>newOrder[index]===id),'OBSERVATION_ORDER_CONFLICT','Keep earlier observation order and append new observations');
  }
 }
 if(request.modelId==='manual-thesis-invalidation')for(const sample of request.observations){
  const value=normalizedSample(sample),known=observed.get(sample.id);
  requireValue(known===undefined||known===value,'OBSERVATION_CONFLICT','An observation identifier cannot replace earlier evidence');observed.set(sample.id,value);
 }
}
export function emptyReviewJournal(){return deepFreeze({format,schemaVersion:'1',revisions:[]});}
async function validate(input,cryptoProvider){
 record(input,['format','schemaVersion','revisions']);requireValue(input.format===format&&input.schemaVersion==='1','UNSUPPORTED_JOURNAL','Choose a version 1 review journal');
 requireValue(Array.isArray(input.revisions)&&input.revisions.length<=20,'INPUT_LIMIT','Review journals support at most 20 revisions');
 const latest=new Map(),observations=new Map(),revisions=[];
 for(const item of input.revisions){
  metadata(item);const previous=latest.get(item.decisionId);
  requireValue(item.revision===(previous?.revision??0)+1,'INVALID_REVISION','Revisions must be contiguous and ordered');
  requireValue(!previous||item.recordedAt>=previous.recordedAt,'OUT_OF_ORDER','Recording time precedes the previous revision');
  const report=JSON.parse(canonicalSerialize(await importReviewEvidence(serialize(item.report),{cryptoProvider})));
  requireValue(!previous||previous.report.requestFingerprint!==report.requestFingerprint,'DUPLICATE_REVISION','Unchanged inputs are already recorded');
  const observed=observations.get(item.decisionId)??new Map();continuity(previous,report,observed);observations.set(item.decisionId,observed);
  const revision=deepFreeze({...item,report});revisions.push(revision);latest.set(item.decisionId,revision);
 }
 const result=deepFreeze({format,schemaVersion:'1',revisions});serialize(result);return result;
}
export async function importReviewJournal(text,{cryptoProvider=globalThis.crypto}={}){return validate(parse(text),cryptoProvider);}
export async function appendReviewRevision(input,{decisionId,label,recordedAt,expectedRevision,reportText,cryptoProvider=globalThis.crypto}){
 const owned=ownJson(input),item=ownJson({decisionId,label,recordedAt,revision:expectedRevision+1,report:parse(reportText)});metadata(item);
 requireValue(Number.isSafeInteger(expectedRevision)&&expectedRevision>=0,'INVALID_REVISION','Supply the last observed revision number');
 const journal=await validate(owned,cryptoProvider),report=await importReviewEvidence(serialize(item.report),{cryptoProvider});
 const last=journal.revisions.filter(row=>row.decisionId===decisionId).at(-1);
 requireValue((last?.revision??0)===expectedRevision,'REVISION_CONFLICT','Review history changed; reopen before adding a revision');
 requireValue(!last||recordedAt>=last.recordedAt,'OUT_OF_ORDER','Recording time precedes the previous revision');
 if(last?.report.requestFingerprint===report.requestFingerprint)return journal;
 return validate({...journal,revisions:[...journal.revisions,item]},cryptoProvider);
}
export async function exportReviewJournal(input,{cryptoProvider=globalThis.crypto}={}){return serialize(await validate(ownJson(input),cryptoProvider));}
