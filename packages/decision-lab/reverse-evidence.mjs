/** Manual solver evidence; no source or protocol attestation. */
import {Decimal,requireValue} from './decimal.mjs';
import {record,canonicalSerialize,timestamp,deepFreeze} from './contracts.mjs';
import {solveLossBudget,solveCollateralTarget} from './reverse-risk.mjs';
const models=Object.freeze({'manual-loss-budget':solveLossBudget,'manual-collateral-target':solveCollateralTarget});
export function evaluateReverseRisk(request){
 requireValue(request&&typeof request==='object'&&!Array.isArray(request),'INVALID_REQUEST','A plain manual request is required');
 record(request,Object.keys(request));canonicalSerialize(request);
 requireValue(typeof request.modelId==='string'&&Object.hasOwn(models,request.modelId),'UNSUPPORTED_MODEL','Unsupported manual reverse-risk model');
 return models[request.modelId](request);
}
export function reverseEconomicRequest(request){
 evaluateReverseRisk(request);
 function normalize(value,key=''){
  if(typeof value==='string'){
   if(key==='assetId')return value.toLowerCase();
   if(!['schemaVersion','modelVersion'].includes(key)&&/^-?(?:0|[1-9]\d{0,35})(?:\.\d{1,36})?$/.test(value))return Decimal.parse(value).toJSON();
   return value;
  }
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([name,item])=>[name,normalize(item,name)]));
  return value;
 }
 return canonicalSerialize(normalize(request));
}
export async function createReverseEvidence(request,{generatedAt,cryptoProvider=globalThis.crypto}){
 const result=evaluateReverseRisk(request),time=timestamp(generatedAt),canonical=reverseEconomicRequest(request);
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; no fingerprint or export success is assumed');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
 return deepFreeze({...result,evidenceSchemaVersion:'1',requestFingerprint:`sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')}`,generatedAt:time,integrityNotice:'Local reproducibility digest, not a signature, protocol validation, source attestation or independent financial audit.'});
}
