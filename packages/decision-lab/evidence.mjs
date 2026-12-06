/** Browser/Node evidence adapter; financial kernels do not depend on crypto. */
import {canonicalSerialize, record, exactMetric, timestamp, deepFreeze, SCHEMA_VERSION} from './contracts.mjs';
import {normalizeState, stateMetrics} from './state.mjs';
import {requireValue} from './decimal.mjs';

export const MODEL_REGISTRY = deepFreeze({
  'manual-state': {version:'0.1.0',schemaVersion:SCHEMA_VERSION,status:'INTERNAL_VALIDATION',dataModes:['MANUAL_HYPOTHETICAL'],purpose:'Manual balance-sheet accounting',limits:{assets:64,liabilities:64,decimalPlaces:36},exclusions:['Live data','Protocol liquidation','Wrapper look-through','FX inference','Trading or signing'],methodology:'Assets plus cash minus liabilities; collateral is a restriction on existing assets, not an additional asset'}
});
function normalizeRequest(request) {
  record(request,['schemaVersion','modelId','modelVersion','baseCurrency','dataMode','currentState','displayPreferences'],['schemaVersion','modelId','modelVersion','baseCurrency','dataMode','currentState']);
  requireValue(request.schemaVersion===SCHEMA_VERSION && request.modelId==='manual-state' && request.modelVersion===MODEL_REGISTRY['manual-state'].version,'UNSUPPORTED_MODEL','Unsupported model/schema version');
  requireValue(request.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','This model accepts explicitly manual assumptions only');
  const state=normalizeState(request.currentState);
  requireValue(request.baseCurrency===state.baseCurrency,'CURRENCY_MISMATCH','State and request base currencies must match');
  return {schemaVersion:SCHEMA_VERSION,modelId:request.modelId,modelVersion:request.modelVersion,baseCurrency:state.baseCurrency,dataMode:request.dataMode,currentState:state};
}
export function economicRequest(request) { return canonicalSerialize(normalizeRequest(request)); }
export function evaluateState(request) {
  const normalized=normalizeRequest(request), state=normalized.currentState, values=stateMetrics(state);
  const metrics=Object.fromEntries(Object.entries(values).map(([name,value])=>[name,exactMetric(value,state.baseCurrency,'Exact manual balance-sheet accounting')]));
  return deepFreeze({schemaVersion:SCHEMA_VERSION,modelId:normalized.modelId,modelVersion:normalized.modelVersion,status:'COMPLETE',dataMode:normalized.dataMode,beforeState:state,afterState:state,cashFlowLedger:[],financialMetrics:metrics,constraints:[],warnings:['Hypothetical valuations supplied by the user; no market or protocol observations.'],unsupportedFields:['Protocol eligibility','Execution feasibility','Automatic wrapper or FX conversion'],limitations:MODEL_REGISTRY['manual-state'].exclusions,inputEvidence:{sourceClass:'MANUAL_HYPOTHETICAL',asOf:state.asOf,baseCurrency:state.baseCurrency},roundingPolicy:{intermediate:'Exact rational; no rounding',display:'18 decimals, half-even; exact fraction retained'},computationMethod:'Deterministic cash/asset/liability accounting',provenance:{providerRequests:0,verifiedObservation:false}});
}
export async function fingerprintRequest(request, cryptoProvider=globalThis.crypto) {
  requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; no fingerprint was created');
  const bytes=new TextEncoder().encode(economicRequest(request));
  const digest=await cryptoProvider.subtle.digest('SHA-256',bytes);
  return `sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')}`;
}
export async function createStateEvidence(request,{generatedAt,cryptoProvider=globalThis.crypto}) {
  const result=evaluateState(request), requestFingerprint=await fingerprintRequest(request,cryptoProvider);
  return deepFreeze({...result,requestFingerprint,generatedAt:timestamp(generatedAt),integrityNotice:'Local reproducibility digest; not a signature, trusted source attestation or external audit.'});
}
