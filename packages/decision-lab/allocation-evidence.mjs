import {Decimal,requireValue} from './decimal.mjs';
import {record,assetId,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {normalizeState,stateSnapshot} from './state.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {evaluateAllocationCandidates} from './allocation-candidates.mjs';
const format='RIVEXIS_MANUAL_ALLOCATION_REPORT_V1';
const decimalFields=['cashReturn','minimumAvailableCash','maximumCashWeight','maximumTurnover','minimumExpectedNetReturn','feeRoundingIncrement'];
const termFields=['buyPrice','sellPrice','tradeLot','feeFixed','feeRate','maximumTradeQuantity','minimumWeight','maximumWeight','expectedReturn'];
const normalized=value=>value===null?null:Decimal.parse(value).toJSON();
function size(text){requireValue(typeof text==='string'&&text.length<=200000&&new TextEncoder().encode(text).length<=200000,'INPUT_LIMIT','Choose allocation evidence up to200000 UTF-8 bytes');return text}
export function evaluateManualAllocation(input){const request=ownJson(input),result=evaluateAllocationCandidates(request);return deepFreeze({request,result})}
export async function createAllocationEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}={}){
 const {request,result}=evaluateManualAllocation(input),time=timestamp(generatedAt);
 const normalizedRequest={...request,...Object.fromEntries(decimalFields.map(key=>[key,normalized(request[key])])),currentState:stateSnapshot(normalizeState(request.currentState)).state,assetTerms:request.assetTerms.map(row=>({assetId:assetId(row.assetId),...Object.fromEntries(termFields.map(key=>[key,normalized(row[key])]))})),covarianceAssetIds:request.covarianceAssetIds.map(assetId),covariance:request.covariance.map(row=>row.map(normalized)),stressScenarios:request.stressScenarios.map(row=>({id:row.id,returns:row.returns.map(item=>({assetId:assetId(item.assetId),fraction:normalized(item.fraction)})),cashReturn:normalized(row.cashReturn),minimumEndingEquity:normalized(row.minimumEndingEquity)}))};
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; allocation calculation remains available without export');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonicalSerialize({format,reportSchemaVersion:'1',normalizedRequest})));
 const report=deepFreeze({format,reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,normalizedRequest,requestFingerprint:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Private unencrypted manual sampled-allocation report. Local SHA256 binds declared inputs; reopening recalculates the bounded grid. Neither hashing nor replay authenticates source, time, ownership, quotes, liquidity or performance. Sample ranking is not a global optimum, investment recommendation or executable trade.'});size(canonicalSerialize(report));return report;
}
export async function importAllocationEvidence(text,{cryptoProvider=globalThis.crypto}={}){
 size(text);let report;try{report=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid allocation JSON evidence')}
 report=ownJson(report);record(report,['format','reportSchemaVersion','product','request','result','normalizedRequest','requestFingerprint','generatedAt','integrityNotice']);requireValue(report.format===format&&report.reportSchemaVersion==='1','UNSUPPORTED_REPORT','Choose a version1 manual allocation report');
 const fresh=await createAllocationEvidence(report.request,{generatedAt:report.generatedAt,cryptoProvider});requireValue(canonicalSerialize(fresh)===canonicalSerialize(report),'REPORT_MISMATCH','Allocation evidence does not match current-model replay');return fresh;
}
