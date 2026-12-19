import {Decimal,requireValue} from './decimal.mjs';
import {record,assetId,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {evaluateHiddenExposure} from './hidden-exposure.mjs';
const format='RIVEXIS_MANUAL_EXPOSURE_REPORT_V1';
function size(text){requireValue(typeof text==='string'&&text.length<=200000&&new TextEncoder().encode(text).length<=200000,'INPUT_LIMIT','Choose exposure evidence up to200000 UTF-8 bytes');return text}
export function evaluateManualExposure(input){const request=ownJson(input),result=evaluateHiddenExposure(request);return deepFreeze({request,result})}
export async function createExposureEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}={}){
 const {request,result}=evaluateManualExposure(input),time=timestamp(generatedAt);
 const normalizedRequest={...request,positions:request.positions.map(row=>({...row,value:Decimal.parse(row.value).toJSON()})),nodes:request.nodes.map(row=>({...row,assetId:row.assetId===null?null:assetId(row.assetId)})),economicLinks:request.economicLinks.map(row=>({...row,weight:Decimal.parse(row.weight).toJSON()})),shocks:request.shocks.map(row=>({assetId:assetId(row.assetId),return:Decimal.parse(row.return).toJSON()}))};
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; exposure calculation remains available without export');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonicalSerialize({format,reportSchemaVersion:'1',normalizedRequest})));
 const report=deepFreeze({format,reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,normalizedRequest,requestFingerprint:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Private unencrypted manual graph. Local SHA256 binds declared inputs; reopening recalculates results. Hashing and replay do not authenticate a source, valuation, composition, dependency, time or ownership. Economic netting is not enforceable debt settlement or a protocol liquidation offset.'});size(canonicalSerialize(report));return report;
}
export async function importExposureEvidence(text,{cryptoProvider=globalThis.crypto}={}){
 size(text);let report;try{report=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid exposure JSON evidence')}
 report=ownJson(report);record(report,['format','reportSchemaVersion','product','request','result','normalizedRequest','requestFingerprint','generatedAt','integrityNotice']);requireValue(report.format===format&&report.reportSchemaVersion==='1','UNSUPPORTED_REPORT','Choose a version1 manual exposure report');
 const fresh=await createExposureEvidence(report.request,{generatedAt:report.generatedAt,cryptoProvider});requireValue(canonicalSerialize(fresh)===canonicalSerialize(report),'REPORT_MISMATCH','Exposure evidence does not match current-model replay');return fresh;
}
