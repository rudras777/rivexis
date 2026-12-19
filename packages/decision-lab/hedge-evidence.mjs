/** Private manual hedge interchange; no authenticity or execution attestation. */
import {Decimal,requireValue} from './decimal.mjs';
import {record,assetId,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {evaluateHedgeComparison} from './hedge-comparison.mjs';
const format='RIVEXIS_MANUAL_HEDGE_REPORT_V1';
const decimals=new Set(['positionNotional','positionReturn','hedgeNotional','hedgeReturn','allocatedMargin','initialMarginRequirement','availableCash','positionCosts','entryFee','exitFee','fundingPaid','borrowCosts','rollCosts','otherCosts']);
const fields=['format','reportSchemaVersion','product','request','result','normalizedRequest','requestFingerprint','generatedAt','integrityNotice'];
function size(text){requireValue(typeof text==='string'&&text.length<=200000&&new TextEncoder().encode(text).length<=200000,'INPUT_LIMIT','Choose hedge evidence up to200000 UTF-8 bytes');return text;}
export function evaluateManualHedge(input){const request=ownJson(input),result=evaluateHedgeComparison(request);return deepFreeze({request,result});}
export async function createHedgeEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}={}){
 const {request,result}=evaluateManualHedge(input),time=timestamp(generatedAt);
 const normalizedRequest=Object.fromEntries(Object.entries(request).map(([key,value])=>[key,decimals.has(key)?value===null?null:Decimal.parse(value).toJSON():['assetId','hedgeAssetId'].includes(key)?assetId(value):value]));
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; hedge calculation remains available without export');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonicalSerialize({format,reportSchemaVersion:'1',normalizedRequest})));
 const report=deepFreeze({format,reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,normalizedRequest,requestFingerprint:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Private unencrypted manual scenario. Local SHA256 binds declared inputs; reopening recalculates results. Neither hashing nor replay authenticates sources, ownership, time, cash availability, venue margin, execution or actual performance.'});size(canonicalSerialize(report));return report;
}
export async function importHedgeEvidence(text,{cryptoProvider=globalThis.crypto}={}){
 size(text);let report;try{report=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid hedge JSON evidence')}
 report=ownJson(report);record(report,fields);requireValue(report.format===format&&report.reportSchemaVersion==='1','UNSUPPORTED_REPORT','Choose a version1 manual hedge report');
 const fresh=await createHedgeEvidence(report.request,{generatedAt:report.generatedAt,cryptoProvider});requireValue(canonicalSerialize(fresh)===canonicalSerialize(report),'REPORT_MISMATCH','Hedge evidence does not match current-model replay');return fresh;
}
