/** Narrow manual workflow over the unchanged shared sequence/terminal engine. */
import {Decimal,requireValue} from './decimal.mjs';
import {manualInput,ownJson} from './manual-model-contract.mjs';
import {record,timestamp,deepFreeze,canonicalSerialize} from './contracts.mjs';
import {compareManualSequences} from './strategy-comparison.mjs';
import {normalizeState,stateSnapshot,stateMetrics,restoreStateSnapshot} from './state.mjs';
export function evaluateSequenceWorkbench(input){
 const request=manualInput(input,'manual-sequence-workbench',['comparison','source']);
 const c=request.comparison;record(c,['schemaVersion','modelId','modelVersion','dataMode','baseCurrency','asOf','horizonAt','currentState','terminalPrices','debtInterestTerms','requiredWithdrawal','minimumEndingEquity','selectedMetric','candidates']);
 requireValue(c.baseCurrency===request.baseCurrency&&c.asOf===request.asOf,'CONTEXT_MISMATCH','Use the same currency and valuation time for every sequence');
 requireValue(c.currentState?.assets?.length>=1&&c.currentState.assets.length<=4&&c.currentState.liabilities?.length<=4&&c.debtInterestTerms?.length<=4&&c.terminalPrices?.length<=4,'INPUT_LIMIT','Use1 to4 assets and at most4 base-currency debt terms');
 requireValue(Array.isArray(c.candidates)&&c.candidates.length===2&&c.candidates.every(row=>Array.isArray(row.actions)&&row.actions.length<=8),'INPUT_LIMIT','Compare exactly two sequences of up to8 actions each');
 requireValue(c.currentState.liabilities.every(d=>d.assetId===`currency:${c.baseCurrency.toLowerCase()}`&&Decimal.parse(d.price).cmp(Decimal.parse('1'))===0),'UNSUPPORTED_DEBT','This editor supports base-currency debt only');
 requireValue(c.debtInterestTerms.every(d=>d.terms?.convention==='SIMPLE_ACT_365F'),'UNSUPPORTED_RATE','Declare a simple ACT365F annual debt rate, including an explicit zero');
 record(request.source,['label','asOf','maximumAgeSeconds']);timestamp(request.source.asOf);
 requireValue(typeof request.source.label==='string'&&request.source.label.trim().length>0&&request.source.label.length<=160&&!/[\u0000-\u001f\u007f]/.test(request.source.label),'INVALID_SOURCE','Supply a source label for the common manual assumptions');
 requireValue(Number.isSafeInteger(request.source.maximumAgeSeconds)&&request.source.maximumAgeSeconds>=1&&request.source.maximumAgeSeconds<=31536000,'INVALID_LIMIT','Declare source age from1 to31536000 seconds');
 requireValue(request.source.asOf<=request.asOf,'FUTURE_SOURCE','Source time cannot follow valuation time');
 for(const candidate of c.candidates){record(candidate,['id','actions']);for(const action of candidate.actions){record(action,['kind','assetId','liabilityId','quantity','executionPrice','amount','fee'],['kind','fee']);requireValue(typeof action.kind==='string'&&action.kind.length>=1&&action.kind.length<=40&&typeof action.fee==='string','INVALID_ACTION','Declare an action kind and explicit cash-fee string for every step')}}
 const comparison=compareManualSequences(c),ageSeconds=(Date.parse(request.asOf)-Date.parse(request.source.asOf))/1000;
 const plans=comparison.candidates.map(row=>{const actions=row.id==='no-action'?[]:c.candidates.find(item=>item.id===row.id).actions;return {id:row.id,steps:actions.map((action,index)=>{const completed=row.path.steps[index];return completed?{index,status:'COMPLETED',kind:action.kind,beforeState:completed.beforeState,afterState:completed.afterState,metrics:stateMetrics(restoreStateSnapshot(completed.afterState)),fee:completed.cashFlow.feePaid}:index===row.path.failedStep?.index?{index,status:'STOPPED',kind:action.kind,reason:row.path.failedStep.message}:{index,status:'NOT_EVALUATED',kind:action.kind}}),completedPrefix:stateSnapshot(row.path.afterState)}});
 return deepFreeze({request,result:{schemaVersion:'1',modelId:'manual-sequence-workbench',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:ageSeconds>request.source.maximumAgeSeconds?'STALE':'PARTIAL',comparison,plans,source:{...request.source,ageSeconds,verified:false},provenance:{providerRequests:0,verifiedObservation:false}}});
}
function normalize(request){
 const c=request.comparison,sorted=(rows,key)=>[...rows].sort((a,b)=>a[key]<b[key]?-1:a[key]>b[key]?1:0),money=value=>Decimal.parse(value).toJSON();
 return {...request,comparison:{...c,currentState:stateSnapshot(normalizeState(c.currentState)).state,requiredWithdrawal:money(c.requiredWithdrawal),minimumEndingEquity:c.minimumEndingEquity===null?null:money(c.minimumEndingEquity),terminalPrices:sorted(c.terminalPrices.map(row=>({...row,assetId:row.assetId.toLowerCase(),price:money(row.price)})),'assetId'),debtInterestTerms:sorted(c.debtInterestTerms.map(row=>({...row,terms:{...row.terms,annualRate:money(row.terms.annualRate)}})),'liabilityId'),candidates:c.candidates.map(row=>({...row,actions:row.actions.map(action=>Object.fromEntries(Object.entries(action).map(([key,value])=>[key,['quantity','executionPrice','amount','fee'].includes(key)&&typeof value==='string'&&/^-?(?:0|[1-9]\d{0,35})(?:\.\d{1,36})?$/.test(value)?money(value):key==='assetId'&&typeof value==='string'?value.toLowerCase():value])))}))}};
}
const format='RIVEXIS_MANUAL_SEQUENCE_REPORT_V1';
function size(text){requireValue(typeof text==='string'&&text.length<=200000&&new TextEncoder().encode(text).length<=200000,'INPUT_LIMIT','Choose sequence evidence up to200000 UTF-8 bytes')}
export async function createSequenceEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}={}){
 const {request,result}=evaluateSequenceWorkbench(input),time=timestamp(generatedAt),normalizedRequest=normalize(request);
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Evidence export is unavailable; calculation remains available');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonicalSerialize({format,normalizedRequest})));
 const report=deepFreeze({format,reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result,normalizedRequest,requestFingerprint:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Private unencrypted manual assumptions. Reopening recalculates the complete supported path. Local input binding does not attest sources, execution, loan eligibility or performance.'});size(canonicalSerialize(report));return report;
}
export async function importSequenceEvidence(text,{cryptoProvider=globalThis.crypto}={}){size(text);let raw;try{raw=JSON.parse(text)}catch{requireValue(false,'INVALID_JSON','Choose valid sequence JSON evidence')}const report=ownJson(raw);record(report,['format','reportSchemaVersion','product','request','result','normalizedRequest','requestFingerprint','generatedAt','integrityNotice']);requireValue(report.format===format&&report.reportSchemaVersion==='1','UNSUPPORTED_REPORT','Choose a version1 manual sequence report');const fresh=await createSequenceEvidence(report.request,{generatedAt:report.generatedAt,cryptoProvider});requireValue(canonicalSerialize(fresh)===canonicalSerialize(report),'REPORT_MISMATCH','Sequence evidence differs from current-model calculation');return fresh}
