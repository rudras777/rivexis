/** Local byte boundary and evidence; supplied bytes remain unverified observations. */
import {requireValue} from './decimal.mjs';
import {canonicalSerialize,deepFreeze,timestamp} from './contracts.mjs';
import {parseReturnCsv} from './return-csv.mjs';
import {evaluateAlignedReturns,alignedReturnEconomicRequest} from './aligned-returns.mjs';
function snapshot(input){
 requireValue(input instanceof Uint8Array,'INVALID_FILE_BYTES','Supply CSV bytes as Uint8Array, not a path or URL');
 requireValue(input.byteLength>0&&input.byteLength<=1048576,'FILE_LIMIT','CSV file must contain1to1048576bytes');
 return new Uint8Array(input);
}
function decode(bytes){
 try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}
 catch{requireValue(false,'INVALID_UTF8','CSV must use valid UTF-8; no encoding guessing or replacement decoding');}
}
function parseSnapshot(bytes,options){
 const parsed=parseReturnCsv(decode(bytes),options);
 return deepFreeze({...parsed,importReport:{...parsed.importReport,suppliedByteLength:bytes.length,encoding:'UTF-8_STRICT'}});
}
export function parseReturnCsvBytes(input,options){return parseSnapshot(snapshot(input),options);}
function returnFileEvidencePayload(parsed,byteFingerprint){
 requireValue(typeof byteFingerprint==='string'&&/^[a-f0-9]{64}$/.test(byteFingerprint),'INVALID_FINGERPRINT','A SHA256 byte fingerprint is required');
 return canonicalSerialize({evidenceSchemaVersion:'1',format:'RIVEXIS_RETURN_CSV_V1',byteFingerprint,request:JSON.parse(alignedReturnEconomicRequest(parsed.request)),importReport:parsed.importReport});
}
export async function createReturnFileEvidence(input,options,{generatedAt,cryptoProvider=globalThis.crypto}){
 const bytes=snapshot(input),parsed=parseSnapshot(bytes,options),result=evaluateAlignedReturns(parsed.request),time=timestamp(generatedAt);
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; no successful export is assumed');
 const digest=async value=>Array.from(new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',value)),byte=>byte.toString(16).padStart(2,'0')).join('');
 const byteFingerprint=await digest(bytes);
 const requestFingerprint=await digest(new TextEncoder().encode(returnFileEvidencePayload(parsed,byteFingerprint)));
 return deepFreeze({reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',...parsed,result,byteFingerprint,requestFingerprint,generatedAt:time,integrityNotice:'Local digests bind the supplied byte snapshot, normalized return inputs and import report. Not a signature, source verification, ownership/license proof, financial audit or actual portfolio performance.'});
}
