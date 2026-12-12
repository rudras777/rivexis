/** Containment for new manual models; existing financial contracts remain unchanged. */
import {requireValue} from './decimal.mjs';
import {record,currency,timestamp,exactMetric,deepFreeze} from './contracts.mjs';

export function ownJson(input){
 let nodes=0;
 function copy(value,depth){
  requireValue(++nodes<=12000&&depth<=16,'INPUT_LIMIT','Reduce the manual request size');
  if(value===null||typeof value==='boolean')return value;
  if(typeof value==='string'){requireValue(value.length<=4000,'INPUT_LIMIT','Manual text is too long');return value;}
  if(typeof value==='number'){requireValue(Number.isSafeInteger(value),'INVALID_NUMBER','Financial decimals must be strings');return value;}
  requireValue(value&&typeof value==='object','INVALID_RECORD','Use plain JSON data');
  const keys=Reflect.ownKeys(value);
  if(Array.isArray(value)){
   requireValue(value.length<=256&&keys.length===value.length+1,'INPUT_LIMIT','Use a bounded dense JSON array');
   return Array.from({length:value.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(value,String(i));requireValue(d&&Object.hasOwn(d,'value'),'INVALID_RECORD','Missing or accessor array entries are unsupported');return copy(d.value,depth+1);});
  }
  requireValue(Object.getPrototypeOf(value)===Object.prototype,'INVALID_RECORD','Use plain JSON records');
  const result={};
  for(const key of keys){
   requireValue(typeof key==='string'&&key.length<=100&&!['__proto__','constructor','prototype'].includes(key),'INVALID_FIELDS','Unsupported manual field');
   const descriptor=Object.getOwnPropertyDescriptor(value,key);requireValue(descriptor.enumerable&&Object.hasOwn(descriptor,'value'),'INVALID_RECORD','Accessor or hidden fields are unsupported');
   result[key]=copy(descriptor.value,depth+1);
  }
  return result;
 }
 return copy(input,0);
}
export function manualInput(input,id,fields){
 const request=ownJson(input);
 record(request,['schemaVersion','modelId','modelVersion','dataMode','baseCurrency','asOf',...fields]);
 requireValue(request.schemaVersion==='1'&&request.modelId===id&&request.modelVersion==='0.1.0','UNSUPPORTED_MODEL','Unsupported manual model/version');
 requireValue(request.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Only explicitly hypothetical inputs are supported');
 currency(request.baseCurrency);timestamp(request.asOf);return request;
}
export function manualOutput(request,amounts,method,details={}){
 return deepFreeze({schemaVersion:'1',modelId:request.modelId,modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:'PARTIAL',financialMetrics:Object.fromEntries(Object.entries(amounts).map(([key,[value,unit]])=>[key,exactMetric(value,unit,method)])),computationMethod:method,inputEvidence:{sourceClass:'MANUAL_HYPOTHETICAL',baseCurrency:request.baseCurrency,asOf:request.asOf},provenance:{providerRequests:0,verifiedObservation:false},...details});
}
