import {Decimal,requireValue} from './decimal.mjs';
import {record,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {normalizeState,stateSnapshot} from './state.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {alignedReturnEconomicRequest} from './aligned-returns.mjs';
import {evaluatePathReplay,PATH_REPLAY_LIMITS} from './path-replay.mjs';
const format='RIVEXIS_MANUAL_PATH_REPLAY_V1';
function size(text){requireValue(typeof text==='string'&&text.length<=PATH_REPLAY_LIMITS.reportUtf8Bytes&&new TextEncoder().encode(text).length<=PATH_REPLAY_LIMITS.reportUtf8Bytes,'INPUT_LIMIT','Choose replay evidence up to200000 UTF-8 bytes');return text}
export function evaluateManualPathReplay(input){const request=ownJson(input),result=evaluatePathReplay(request);return deepFreeze({request,result})}
export async function createPathReplayEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}={}){
 const {request,result}=evaluateManualPathReplay(input),time=timestamp(generatedAt),normalizedRequest={...request,initialState:stateSnapshot(normalizeState(request.initialState)).state,panel:JSON.parse(alignedReturnEconomicRequest(request.panel)),cashReturn:Decimal.parse(request.cashReturn).toJSON()};
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; replay calculation remains available without export');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonicalSerialize({format,reportSchemaVersion:'1',normalizedRequest})));
 const report=deepFreeze({format,reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,normalizedRequest,requestFingerprint:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Private unencrypted supplied-path report. Local SHA256 binds declared inputs; reopening recalculates the path. Neither hashing nor replay authenticates historical observations, source, time, ownership, performance or protocol state.'});size(canonicalSerialize(report));return report;
}
export async function importPathReplayEvidence(text,{cryptoProvider=globalThis.crypto}={}){
 size(text);let report;try{report=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid replay JSON evidence')}
 report=ownJson(report);record(report,['format','reportSchemaVersion','product','request','result','normalizedRequest','requestFingerprint','generatedAt','integrityNotice']);requireValue(report.format===format&&report.reportSchemaVersion==='1','UNSUPPORTED_REPORT','Choose a version1 manual path-replay report');
 const fresh=await createPathReplayEvidence(report.request,{generatedAt:report.generatedAt,cryptoProvider});requireValue(canonicalSerialize(fresh)===canonicalSerialize(report),'REPORT_MISMATCH','Replay evidence does not match current-model calculation');return fresh;
}
