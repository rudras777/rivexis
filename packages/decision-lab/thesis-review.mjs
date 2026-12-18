/** Exact manual review primitives; no feeds, storage, scheduler or delivery. */
import {Decimal,requireValue} from './decimal.mjs';
import {record,timestamp,canonicalSerialize,deepFreeze,exactMetric} from './contracts.mjs';
import {ownJson} from './manual-model-contract.mjs';
const operators=['LT','LTE','GT','GTE','EQ','NE'];
const classes=['MANUAL_HYPOTHETICAL','USER_SUPPLIED_UNVERIFIED','SYNTHETIC_TEST'];
function token(value,label){requireValue(typeof value==='string'&&/^[A-Za-z][A-Za-z0-9_:./-]{0,99}$/.test(value),'INVALID_ID',`Use an explicit ${label}`);return value;}
function id(value){requireValue(typeof value==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(value),'INVALID_ID','Use a bounded identifier');return value;}
function integer(value,min,max){requireValue(Number.isSafeInteger(value)&&value>=min&&value<=max,'INVALID_LIMIT','Use a supported whole-number limit');return value;}
function source(value,allowed=classes){
 record(value,['sourceClass','label','asOf','modelId','modelVersion']);
 requireValue(allowed.includes(value.sourceClass),'UNSUPPORTED_SOURCE','Only declared manual or unverified sources are supported');
 requireValue(typeof value.label==='string'&&value.label.trim().length>0&&value.label.length<=160&&!/[\u0000-\u001f\u007f]/.test(value.label),'INVALID_SOURCE','Supply a bounded source label');
 timestamp(value.asOf);token(value.modelId,'source model');requireValue(typeof value.modelVersion==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(value.modelVersion),'INVALID_ID','Use an explicit source model version');
}
function header(input,modelId,fields){
 const request=ownJson(input);record(request,['schemaVersion','modelId','modelVersion','dataMode','asOf',...fields]);
 requireValue(request.schemaVersion==='1'&&request.modelId===modelId&&request.modelVersion==='0.1.0','UNSUPPORTED_MODEL','Unsupported review model or version');
 requireValue(request.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Manual review does not establish a verified observation');timestamp(request.asOf);return request;
}
function compare(a,b,operator){const c=a.cmp(b);return operator==='LT'?c<0:operator==='LTE'?c<=0:operator==='GT'?c>0:operator==='GTE'?c>=0:operator==='EQ'?c===0:c!==0;}
export function evaluateManualThesis(input){
 const request=header(input,'manual-thesis-invalidation',['rule','observations']),rule=request.rule;
 record(rule,['id','version','metricId','unit','operator','threshold','startAt','endAt','expiresAt','maximumAgeSeconds','confirmationSamples','hysteresis','severity','eventMode']);
 id(rule.id);integer(rule.version,1,1000000);token(rule.metricId,'metric identifier');token(rule.unit,'unit');
 requireValue(operators.includes(rule.operator),'UNSUPPORTED_OPERATOR','Choose an explicit supported comparison');
 const threshold=Decimal.parse(rule.threshold),hysteresis=Decimal.parse(rule.hysteresis);
 requireValue(hysteresis.n>=0n&&(!['EQ','NE'].includes(rule.operator)||hysteresis.n===0n),'INVALID_HYSTERESIS','Hysteresis must be nonnegative and zero for equality comparisons');
 for(const key of ['startAt','endAt','expiresAt'])timestamp(rule[key]);
 requireValue(rule.startAt<=rule.endAt&&rule.startAt<=rule.expiresAt,'INVALID_WINDOW','Rule window and expiry must follow its start');
 integer(rule.maximumAgeSeconds,1,31536000);integer(rule.confirmationSamples,1,128);
 requireValue(['INFO','WARNING','CRITICAL'].includes(rule.severity)&&['CROSSING','REPEAT'].includes(rule.eventMode),'INVALID_RULE','Choose an explicit severity and event mode');
 const ruleIdentity=canonicalSerialize({...rule,threshold:threshold.toJSON(),hysteresis:hysteresis.toJSON()});
 requireValue(Array.isArray(request.observations)&&request.observations.length<=128,'INPUT_LIMIT','Use at most 128 observations');
 const seen=new Map(),observations=[],events=[];let orderedAt=null,confirmed=null,candidate=null,count=0,current={status:'NOT_EVALUATED',reason:'NO_OBSERVATIONS',sampleId:null,source:null};
 for(const sample of request.observations){
  record(sample,['id','metricId','unit','value','observedAt','availability','source']);id(sample.id);token(sample.metricId,'metric identifier');token(sample.unit,'unit');timestamp(sample.observedAt);source(sample.source);
  requireValue(['AVAILABLE','UNAVAILABLE','UNSUPPORTED'].includes(sample.availability),'INVALID_OBSERVATION','Declare observation availability');
  const value=sample.value===null?null:Decimal.parse(sample.value),identity=canonicalSerialize({...sample,value:value?.toJSON()??null});
  const previous=seen.get(sample.id);requireValue(previous===undefined||previous===identity,'OBSERVATION_CONFLICT','Observation identity was reused with changed evidence');seen.set(sample.id,identity);
  let status,reason,ignored=false,predicateBreached=null;
  if(previous!==undefined){status='NOT_EVALUATED';reason='DUPLICATE';ignored=true;}
  else if(sample.observedAt>request.asOf){status='NOT_EVALUATED';reason='FUTURE_OBSERVATION';ignored=true;}
  else if(orderedAt!==null&&sample.observedAt<=orderedAt){status='NOT_EVALUATED';reason='OUT_OF_ORDER';ignored=true;}
  else{
   if(orderedAt!==null&&(Date.parse(sample.observedAt)-Date.parse(orderedAt))/1000>rule.maximumAgeSeconds){candidate=null;count=0;}
   orderedAt=sample.observedAt;
   if(sample.observedAt<rule.startAt||sample.observedAt>rule.endAt||sample.observedAt>rule.expiresAt){status='NOT_EVALUATED';reason='OUTSIDE_WINDOW';}
   else if(sample.metricId!==rule.metricId||sample.unit!==rule.unit||sample.availability==='UNSUPPORTED'){status='UNSUPPORTED';reason='INCOMPATIBLE_METRIC_OR_UNIT';}
   else if(sample.source.asOf>sample.observedAt){status='UNKNOWN';reason='FUTURE_SOURCE';}
   else if(sample.availability==='UNAVAILABLE'||value===null){status='UNKNOWN';reason='MISSING_VALUE';}
   else if((Date.parse(sample.observedAt)-Date.parse(sample.source.asOf))/1000>rule.maximumAgeSeconds){status='STALE';reason='SOURCE_STALE';}
   else{
    let boundary=threshold;
    if(confirmed==='BREACHED'&&['LT','LTE'].includes(rule.operator))boundary=threshold.add(hysteresis);
    if(confirmed==='BREACHED'&&['GT','GTE'].includes(rule.operator))boundary=threshold.sub(hysteresis);
    predicateBreached=compare(value,boundary,rule.operator);const next=predicateBreached?'BREACHED':'MET';
    if(next===confirmed){candidate=null;count=0;status=confirmed;reason='CONFIRMED';}
    else{if(candidate===next)count++;else{candidate=next;count=1;}if(count<rule.confirmationSamples){status='UNKNOWN';reason='AWAITING_CONFIRMATION';}else{status=next;reason='CONFIRMED';candidate=null;count=0;}}
    if(reason==='CONFIRMED'){
     if((status==='BREACHED'&&(confirmed!=='BREACHED'||rule.eventMode==='REPEAT'))||(status==='MET'&&confirmed==='BREACHED'))events.push({idempotencyKey:canonicalSerialize([rule.id,rule.version,ruleIdentity,sample.id,identity,confirmed,status]),ruleId:rule.id,ruleVersion:rule.version,sampleId:sample.id,from:confirmed,to:status,observedAt:sample.observedAt,source:sample.source,severity:rule.severity});
     confirmed=status;
    }
   }
   if(reason!=='CONFIRMED'&&reason!=='AWAITING_CONFIRMATION'){candidate=null;count=0;}
  }
  const row={sampleId:sample.id,status,reason,ignored,observation:sample,value:value?.toJSON()??null,predicateBreached,confirmation:{candidate,samples:count,required:rule.confirmationSamples}};observations.push(row);
  if(!ignored)current={status,reason,sampleId:sample.id,source:sample.source};
 }
 if(request.asOf<rule.startAt||request.asOf>rule.endAt||request.asOf>rule.expiresAt)current={...current,status:'NOT_EVALUATED',reason:'OUTSIDE_WINDOW'};
 else if(['CONFIRMED','AWAITING_CONFIRMATION'].includes(current.reason)&&current.source&&(Date.parse(request.asOf)-Date.parse(current.source.asOf))/1000>rule.maximumAgeSeconds)current={...current,status:'STALE',reason:'CURRENT_SOURCE_STALE'};
 return deepFreeze({schemaVersion:'1',modelId:request.modelId,modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:'PARTIAL',rule,ruleIdentity,asOf:request.asOf,current,observations,events,provenance:{providerRequests:0,verifiedObservation:false,deliveryAttempted:false},method:'Exact declared-unit scalar comparisons; chronological replay; consecutive confirmation in either direction; directional hysteresis after confirmed breach; no recommendation or delivery.'});
}
function outcomeMetric(metric,allowed){
 record(metric,['definitionId','unit','startAt','endAt','value','complete','source']);token(metric.definitionId,'metric definition');token(metric.unit,'unit');timestamp(metric.startAt);timestamp(metric.endAt);
 requireValue(metric.startAt<metric.endAt&&typeof metric.complete==='boolean','INVALID_METRIC','Declare a positive horizon and completeness');source(metric.source,allowed);return metric.value===null?null:Decimal.parse(metric.value);
}
export function evaluateManualOutcome(input){
 const request=header(input,'manual-outcome-comparison',['modeled','actual','percentageConvention']);
 requireValue(['ABS_MODELED_NONZERO','NONE'].includes(request.percentageConvention),'INVALID_CONVENTION','Declare the percentage-error convention');
 const modeled=outcomeMetric(request.modeled,['MANUAL_HYPOTHETICAL','SYNTHETIC_TEST']),actual=outcomeMetric(request.actual,['USER_SUPPLIED_UNVERIFIED','SYNTHETIC_TEST']);
 let status='COMPARABLE',reason='DECLARED_COMPARABLE_DATA';
 if(['definitionId','unit','startAt','endAt'].some(key=>request.modeled[key]!==request.actual[key])){status='UNSUPPORTED';reason='INCOMPATIBLE_DEFINITION_UNIT_OR_HORIZON';}
 else if(!request.modeled.complete||!request.actual.complete||modeled===null||actual===null){status='UNKNOWN';reason='INCOMPLETE_OR_MISSING_DATA';}
 else if(request.modeled.source.asOf>request.asOf||request.actual.source.asOf>request.asOf){status='UNKNOWN';reason='FUTURE_SOURCE';}
 else if(request.actual.source.asOf<request.actual.endAt){status='UNKNOWN';reason='HORIZON_NOT_OBSERVED';}
 const difference=status==='COMPARABLE'?actual.sub(modeled):null,percentage=difference!==null&&request.percentageConvention==='ABS_MODELED_NONZERO'&&modeled.n!==0n?difference.div(modeled.abs()).mul(new Decimal(100n)):null;
 return deepFreeze({schemaVersion:'1',modelId:request.modelId,modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:status==='COMPARABLE'?'PARTIAL':status==='UNKNOWN'?'UNAVAILABLE':'UNSUPPORTED',comparisonStatus:status,reason,asOf:request.asOf,modeled:request.modeled,actual:request.actual,percentageConvention:request.percentageConvention,percentageStatus:status!=='COMPARABLE'?'NOT_COMPARABLE':request.percentageConvention==='NONE'?'DISABLED':modeled.n===0n?'ZERO_MODELED':'DEFINED',financialMetrics:{difference:exactMetric(difference,request.modeled.unit,'actual minus modeled; identical declared definition, unit and horizon'),percentageError:exactMetric(percentage,'percent of absolute modeled value','100 * (actual - modeled) / abs(modeled); undefined at zero or when disabled')},attribution:'NOT_ESTABLISHED',provenance:{providerRequests:0,verifiedObservation:false,actualSourceClass:request.actual.source.sourceClass},method:'Manual scalar review only. Declared completeness is not independently verified; no inferred cash flows, causal attribution, trading evidence or actual-performance certification.'});
}
