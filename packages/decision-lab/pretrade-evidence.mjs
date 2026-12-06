/** Local evidence adapter, deliberately separate from financial kernels. */
import {Decimal,requireValue} from './decimal.mjs';
import {record,canonicalSerialize,timestamp,deepFreeze} from './contracts.mjs';
import {evaluateSpotRoundTrip,evaluateLinearScenario,evaluatePositionSizing,evaluateDilutionScenario} from './pretrade.mjs';
const MODELS=Object.freeze({'manual-spot':evaluateSpotRoundTrip,'manual-linear':evaluateLinearScenario,'manual-sizing':evaluatePositionSizing,'manual-dilution':evaluateDilutionScenario});
export function evaluatePretrade(request){
 requireValue(request&&typeof request==='object'&&!Array.isArray(request),'INVALID_REQUEST','A plain manual request is required');record(request,Object.keys(request));canonicalSerialize(request);
 requireValue(typeof request.modelId==='string'&&Object.hasOwn(MODELS,request.modelId),'UNSUPPORTED_MODEL','Unsupported pre-trade model');return MODELS[request.modelId](request);
}
export function pretradeEconomicRequest(request){
 evaluatePretrade(request);
 function normalize(value,key=''){
  if(typeof value==='string'){
   if(['id','assetId','liabilityId'].includes(key))return value.toLowerCase();
   if(!['schemaVersion','modelVersion'].includes(key)&&/^-?(?:0|[1-9]\d{0,35})(?:\.\d{1,36})?$/.test(value))return Decimal.parse(value).toJSON();
   return value;
  }
  if(Array.isArray(value))return value.map(item=>normalize(item));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([name,item])=>[name,normalize(item,name)]));
  return value;
 }
 return canonicalSerialize(normalize(request));
}
export async function createPretradeEvidence(request,{generatedAt,cryptoProvider=globalThis.crypto}){
 const result=evaluatePretrade(request),time=timestamp(generatedAt),canonical=pretradeEconomicRequest(request);
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; no fingerprint or export success is assumed');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
 return deepFreeze({...result,evidenceSchemaVersion:'1',requestFingerprint:`sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')}`,generatedAt:time,integrityNotice:'Local reproducibility digest, not a signature, source attestation, venue validation or independent financial audit.'});
}
