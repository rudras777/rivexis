/** Pure, bounded journal interchange. No browser storage, identity or network access. */
import {requireValue} from './decimal.mjs';
import {record,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {createExtendedEvidence} from './extended-evidence.mjs';

export const JOURNAL_LIMITS=Object.freeze({maxUtf8Bytes:200000,maxRevisions:20});
const format='RIVEXIS_LOCAL_JOURNAL_V1';
const reportFields=['format','reportSchemaVersion','product','request','result','economicRequest','requestFingerprint','generatedAt','integrityNotice'];
function parse(text){
 requireValue(typeof text==='string'&&text.length<=JOURNAL_LIMITS.maxUtf8Bytes&&new TextEncoder().encode(text).length<=JOURNAL_LIMITS.maxUtf8Bytes,'INPUT_LIMIT','Choose a JSON report up to 200000 UTF-8 bytes');
 let value;try{value=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid JSON data')}
 return ownJson(value);
}
function serialize(value){
 const text=canonicalSerialize(value);
 requireValue(new TextEncoder().encode(text).length<=JOURNAL_LIMITS.maxUtf8Bytes,'INPUT_LIMIT','Journal capacity reached; export before starting another journal');
 return text;
}
async function replay(report,cryptoProvider){
 record(report,reportFields);
 requireValue(report.format==='RIVEXIS_MANUAL_EXTENDED_REPORT_V1'&&report.reportSchemaVersion==='1','UNSUPPORTED_REPORT','This journal accepts manual Yield and Exit reports only');
 const fresh=await createExtendedEvidence(report.request,{generatedAt:report.generatedAt,cryptoProvider});
 requireValue(canonicalSerialize(report)===canonicalSerialize(fresh),'REPORT_MISMATCH','Report does not match a current-model replay; no revision was imported');
 // Journal snapshots are plain JSON, not serialized class instances. Reopening
 // always runs the model again rather than trusting these saved result fields.
 return deepFreeze(JSON.parse(canonicalSerialize(fresh)));
}
export async function importExtendedReport(text,{cryptoProvider=globalThis.crypto}={}){
 return replay(parse(text),cryptoProvider);
}
export function emptyLocalJournal(){return deepFreeze({format,schemaVersion:'1',revisions:[]})}
function revisionMetadata(revision){
 record(revision,['decisionId','revision','recordedAt','label','report']);
 requireValue(typeof revision.decisionId==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(revision.decisionId),'INVALID_ID','Use a bounded decision identifier');
 requireValue(Number.isSafeInteger(revision.revision)&&revision.revision>0,'INVALID_REVISION','Use a positive revision number');
 timestamp(revision.recordedAt);
 requireValue(typeof revision.label==='string'&&revision.label.trim().length>0&&revision.label.length<=120&&!/[\u0000-\u001f\u007f]/.test(revision.label),'INVALID_LABEL','Use a decision label from 1 to 120 characters');
}
async function validate(journal,cryptoProvider){
 record(journal,['format','schemaVersion','revisions']);
 requireValue(journal.format===format&&journal.schemaVersion==='1','UNSUPPORTED_JOURNAL','Unsupported journal format or version');
 requireValue(Array.isArray(journal.revisions)&&journal.revisions.length<=JOURNAL_LIMITS.maxRevisions,'INPUT_LIMIT','Journal supports at most 20 revisions');
 const previous=new Map(),revisions=[];
 for(const item of journal.revisions){
  revisionMetadata(item);const last=previous.get(item.decisionId);
  requireValue(item.revision===(last?.revision??0)+1,'INVALID_REVISION','Journal revisions must be contiguous and ordered');
  requireValue(!last||item.recordedAt>=last.recordedAt,'OUT_OF_ORDER','Revision time precedes the previous revision');
  const report=await replay(item.report,cryptoProvider);
  requireValue(!last||last.report.requestFingerprint!==report.requestFingerprint,'DUPLICATE_REVISION','Unchanged economic inputs are not a new revision');
  const revision=deepFreeze({...item,report});revisions.push(revision);previous.set(item.decisionId,revision);
 }
 const result=deepFreeze({format,schemaVersion:'1',revisions});serialize(result);return result;
}
export async function importLocalJournal(text,{cryptoProvider=globalThis.crypto}={}){
 return validate(parse(text),cryptoProvider);
}
export async function appendLocalRevision(input,{decisionId,label,recordedAt,expectedRevision,reportText,cryptoProvider=globalThis.crypto}){
 // Own all caller data before the first await. Expected revision is a caller-side
 // conflict check, never a distributed lock or an account authorization claim.
 const owned=ownJson(input),metadata=ownJson({decisionId,label,recordedAt,revision:expectedRevision+1,report:{}});
 revisionMetadata(metadata);
 requireValue(Number.isSafeInteger(expectedRevision)&&expectedRevision>=0,'INVALID_REVISION','Supply the last observed revision number');
 const supplied=parse(reportText),journal=await validate(owned,cryptoProvider),report=await replay(supplied,cryptoProvider);
 const last=journal.revisions.filter(row=>row.decisionId===decisionId).at(-1);
 requireValue((last?.revision??0)===expectedRevision,'REVISION_CONFLICT','Journal changed; reload it before saving this revision');
 requireValue(!last||recordedAt>=last.recordedAt,'OUT_OF_ORDER','Revision time precedes the previous revision');
 if(last?.report.requestFingerprint===report.requestFingerprint)return journal;
 requireValue(journal.revisions.length<JOURNAL_LIMITS.maxRevisions,'INPUT_LIMIT','Journal supports at most 20 revisions');
 const revision=deepFreeze({...metadata,report});
 const result=deepFreeze({...journal,revisions:[...journal.revisions,revision]});serialize(result);return result;
}
export async function exportLocalJournal(input,{cryptoProvider=globalThis.crypto}={}){
 return serialize(await validate(ownJson(input),cryptoProvider));
}
