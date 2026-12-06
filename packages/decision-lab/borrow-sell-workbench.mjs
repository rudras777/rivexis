/** One common manual accounting context; no strategy ranking or protocol adapter. */
import {Decimal,requireValue} from './decimal.mjs';
import {record,canonicalSerialize,timestamp,deepFreeze,exactMetric} from './contracts.mjs';
import {normalizeState,stateInput} from './state.mjs';
import {planManualCashGoal} from './cash-goal-planning.mjs';
import {compareManualSequences,compareBorrowVsSell} from './strategy-comparison.mjs';

export function evaluateBorrowSellScenario(input){
 record(input,['schemaVersion','modelId','modelVersion','dataMode','planning','horizonAt','terminalPrices','debtInterestTerms','minimumEndingEquity','selectedMetric']);
 // Detach the reproducible request before freezing any returned evidence.
 input=JSON.parse(canonicalSerialize(input));
 requireValue(input.schemaVersion==='1'&&input.modelId==='manual-borrow-sell-scenario'&&input.modelVersion==='0.1.0','UNSUPPORTED_MODEL','Unsupported manual comparison scenario/version');
 requireValue(input.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Only explicit manual assumptions are supported');
 const plan=planManualCashGoal(input.planning),state=input.planning.currentState;
 const candidates=plan.candidates.filter(row=>row.status==='FEASIBLE').map(row=>({id:row.id,actions:[...row.actions]}));
 const comparisonInput={schemaVersion:'1',modelId:'manual-strategy-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:state.baseCurrency,asOf:state.asOf,horizonAt:input.horizonAt,currentState:state,terminalPrices:input.terminalPrices,debtInterestTerms:input.debtInterestTerms,requiredWithdrawal:input.planning.requiredWithdrawal,minimumEndingEquity:input.minimumEndingEquity,selectedMetric:input.selectedMetric,candidates};
 const borrowSell=candidates.length===2?compareBorrowVsSell(comparisonInput,{sellCandidateId:'sell',borrowCandidateId:'borrow'}):null;
 const comparison=borrowSell?.comparison??compareManualSequences(comparisonInput);
 const missing=method=>exactMetric(null,state.baseCurrency,method);
 return deepFreeze({schemaVersion:'1',modelId:'manual-borrow-sell-scenario',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:'PARTIAL',plan,comparison,comparisonInput,financialMetrics:{loanMinusSale:borrowSell?.terminalEquityDifference??missing('No comparable positive sale and loan candidates'),breakEvenAssetPrice:borrowSell?.breakEvenAssetPrice??exactMetric(null,`${state.baseCurrency}/base unit`,'No comparable positive sale and loan candidates')},breakEvenConstraints:borrowSell?.breakEvenConstraints??null,method:'Exact cash-goal construction followed by shared immutable common-horizon comparison; equal external withdrawal; no hidden score or sorting',inputEvidence:{sourceClass:'MANUAL_HYPOTHETICAL',asOf:state.asOf,horizonAt:input.horizonAt,baseCurrency:state.baseCurrency,assetId:plan.inputEvidence.assetId},constraintCompleteness:'PARTIAL',excludedConstraints:[...new Set([...plan.excludedConstraints,...comparison.excludedConstraints])],warnings:['Infeasible planner candidates retain their reason and are not replaced with fictitious no-action paths.','No-action always remains in the comparison and may be infeasible for the common cash objective.','Use only explicitly comparable rows. Ending equity differences and a financial break-even are not a recommendation or a collateral/loan eligibility assessment.'],provenance:{providerRequests:0,verifiedObservation:false}});
}

export function borrowSellEconomicRequest(request){
 evaluateBorrowSellScenario(request);
 const order=(a,b)=>a<b?-1:a>b?1:0;
 const normalized={...request,planning:{...request.planning,currentState:stateInput(normalizeState(request.planning.currentState))},terminalPrices:[...request.terminalPrices].sort((a,b)=>order(a.assetId.toLowerCase(),b.assetId.toLowerCase())),debtInterestTerms:[...request.debtInterestTerms].sort((a,b)=>order(a.liabilityId,b.liabilityId))};
 function normalize(value,key=''){
  if(typeof value==='string'){
   if(['assetId'].includes(key))return value.toLowerCase();
   if(!['id','liabilityId','schemaVersion','modelVersion'].includes(key)&&/^-?(?:0|[1-9]\d{0,35})(?:\.\d{1,36})?$/.test(value))return Decimal.parse(value).toJSON();
   return value;
  }
  if(Array.isArray(value))return value.map(item=>normalize(item));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([name,item])=>[name,normalize(item,name)]));
  return value;
 }
 return canonicalSerialize(normalize(normalized));
}

export async function createBorrowSellEvidence(request,{generatedAt,cryptoProvider=globalThis.crypto}){
 const result=evaluateBorrowSellScenario(request),time=timestamp(generatedAt),canonical=borrowSellEconomicRequest(request);
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; no fingerprint or successful export is assumed');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
 return deepFreeze({...result,evidenceSchemaVersion:'1',requestFingerprint:`sha256:${Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')}`,generatedAt:time,integrityNotice:'Local reproducibility digest, not a signature, protocol validation, source attestation or independent financial audit.'});
}
