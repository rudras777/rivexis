/** Evidence adapter only: local cryptography, no network, clock, persistence or attestation. */
import {Decimal,requireValue} from './decimal.mjs';
import {assetId,timestamp,canonicalSerialize,deepFreeze} from './contracts.mjs';
import {normalizeState,stateSnapshot} from './state.mjs';
import {ownJson} from './manual-model-contract.mjs';
import {evaluatePortfolioImpact} from './portfolio-impact.mjs';
import {evaluatePortfolioResearch} from './portfolio-research.mjs';
import {alignedReturnEconomicRequest} from './aligned-returns.mjs';
import {createReturnFileEvidence} from './return-file.mjs';

const economicDecimals=new Set(['cash','restrictedCash','quantity','price','lockedQuantity','collateralQuantity','executionPrice','amount','fee','fraction','weight','cashWeight','cashReturn','riskFreeReturn','minimumAcceptableReturn','confidence','value']);
const unordered=new Set(['assets','liabilities','weights','shocks','series']);
function normalized(value,key=''){
 if(Array.isArray(value)){
  const list=value.map(item=>normalized(item,key));
  if(unordered.has(key))list.sort((a,b)=>{const x=a.assetId??a.id,y=b.assetId??b.id;return x<y?-1:x>y?1:0});
  return list;
 }
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,normalized(item,key)]));
 if(typeof value==='string'){
  if(economicDecimals.has(key))return Decimal.parse(value).toJSON();
  if(key==='assetId'||key==='benchmarkAssetId'||key==='id'&&/^(manual:|eip155:|currency:)/.test(value))return assetId(value);
 }
 return value;
}
function evaluated(input){
 const request=ownJson(input);
 requireValue(request&&typeof request==='object'&&!Array.isArray(request),'INVALID_RECORD','A manual portfolio request is required');
 const calculate=request.modelId==='manual-portfolio-impact'?evaluatePortfolioImpact:request.modelId==='manual-portfolio-research'?evaluatePortfolioResearch:null;
 requireValue(calculate,'UNSUPPORTED_MODEL','Unsupported portfolio evidence model');
 return {request,result:calculate(request)};
}
function normalizedEconomics(request){return normalized(request.modelId==='manual-portfolio-impact'?{...request,currentState:stateSnapshot(normalizeState(request.currentState))}:request);}
export function portfolioEconomicRequest(input){const {request}=evaluated(input);return canonicalSerialize(normalizedEconomics(request));}
export async function createPortfolioEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto,returnFile}={}){
 // Capture owned economics/bytes before the first asynchronous hash.
 const {request,result}=evaluated(input),time=timestamp(generatedAt),economicRequest=normalizedEconomics(request);
 let fileInput=null;
 if(returnFile!==undefined){
  requireValue(request.modelId==='manual-portfolio-research'&&returnFile&&returnFile.bytes instanceof Uint8Array&&returnFile.bytes.length>0&&returnFile.bytes.length<=1048576,'INVALID_FILE_CONTEXT','File evidence is supported only for a bounded research CSV');
  fileInput={bytes:new Uint8Array(returnFile.bytes),options:ownJson(returnFile.options)};
 }
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; calculations remain available without evidence export');
 let fileReceipt=null;
 if(fileInput){
  const file=await createReturnFileEvidence(fileInput.bytes,fileInput.options,{generatedAt:time,cryptoProvider});
  requireValue(alignedReturnEconomicRequest(request.panel)===alignedReturnEconomicRequest(file.request),'FILE_CONTEXT_MISMATCH','The supplied file does not reproduce this research panel');
  fileReceipt={format:'RIVEXIS_RETURN_CSV_V1',byteFingerprint:file.byteFingerprint,interpretedFileFingerprint:file.requestFingerprint,importReport:file.importReport};
 }
 const canonical=canonicalSerialize({evidenceSchemaVersion:'1',economicRequest,fileReceipt});
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
 return deepFreeze({reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,economicRequest,fileReceipt,requestFingerprint:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Local SHA256 binds normalized declared economics and any owned CSV byte/import receipt. It is not source verification, a result signature, data rights, execution evidence or an independent audit. Export contains private unencrypted inputs.'});
}
