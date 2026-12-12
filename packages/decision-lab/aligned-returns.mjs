/** Manual, unverified fixed-period return panel; no ingestion/provider/performance attestation. */
import {Decimal,ONE,requireValue} from './decimal.mjs';
import {record,boundedList,currency,assetId,timestamp,deepFreeze,canonicalSerialize} from './contracts.mjs';
import {sampleMoments,sampleCovariance,compoundSimpleReturns} from './portfolio-math.mjs';

function jsonRecord(value,fields){
 record(value,fields);
 requireValue(Reflect.ownKeys(value).length===Object.keys(value).length&&Object.keys(value).every(key=>Object.hasOwn(Object.getOwnPropertyDescriptor(value,key),'value')),'INVALID_RECORD','Only plain JSON data fields are supported');
}
function dense(value,maximum,label){
 boundedList(value,maximum,label);
 requireValue(value.length>0&&Reflect.ownKeys(value).length===value.length+1&&Array.from({length:value.length},(_,index)=>Object.hasOwn(value,index)&&Object.hasOwn(Object.getOwnPropertyDescriptor(value,String(index)),'value')).every(Boolean),'INVALID_SAMPLE','Use nonempty dense JSON arrays without extra fields');
 return value;
}
const compare=(a,b)=>a<b?-1:a>b?1:0;
const intervalKey=row=>`${row.startAt}/${row.endAt}`;
function gapRows(intervals){
 const gaps=[];
 for(let index=1;index<intervals.length;index++)if(intervals[index-1].endAt!==intervals[index].startAt)gaps.push({startAt:intervals[index-1].endAt,endAt:intervals[index].startAt});
 return gaps;
}
function normalizedRequest(input){
 jsonRecord(input,['schemaVersion','modelId','modelVersion','dataMode','baseCurrency','returnBasis','periodSeconds','alignment','series']);
 requireValue(input.schemaVersion==='1'&&input.modelId==='manual-aligned-returns'&&input.modelVersion==='0.1.0','UNSUPPORTED_MODEL','Unsupported manual return panel/version');
 requireValue(input.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Only explicit unverified manual return inputs are supported');
 const baseCurrency=currency(input.baseCurrency);
 requireValue(['PRICE_ONLY','TOTAL_RETURN_SUPPLIED'].includes(input.returnBasis),'UNSUPPORTED_RETURN_BASIS','Declare supplied price-only or total returns; neither is inferred');
 requireValue(Number.isSafeInteger(input.periodSeconds)&&input.periodSeconds>=1&&input.periodSeconds<=31536000,'UNSUPPORTED_FREQUENCY','Declare a fixed one-period duration from1to31536000seconds; irregular periods are unsupported');
 requireValue(['COMMON_INTERVAL_INTERSECTION','EXACT_INTERVAL_MATCH'].includes(input.alignment),'UNSUPPORTED_ALIGNMENT','Choose common-interval intersection or exact interval matching; no filling is supported');
 let total=0;
 const identities=new Set();
 const series=dense(input.series,16,'Return series').map(item=>{
  jsonRecord(item,['assetId','quoteCurrency','source','observations']);
  const id=assetId(item.assetId);
  requireValue(!identities.has(id),'DUPLICATE_ASSET','Each asset identity must be unique');identities.add(id);
  requireValue(currency(item.quoteCurrency)===baseCurrency,'INCOMPATIBLE_CURRENCY','All supplied series must declare the same valuation currency; no FX conversion is inferred');
  jsonRecord(item.source,['sourceClass','label','asOf']);
  requireValue(['SYNTHETIC_TEST','USER_SUPPLIED_UNVERIFIED'].includes(item.source.sourceClass),'UNSUPPORTED_SOURCE','Source must remain synthetic or explicitly user-supplied and unverified');
  requireValue(typeof item.source.label==='string'&&item.source.label.trim().length>0&&item.source.label.length<=160&&!/[\u0000-\u001f\u007f]/.test(item.source.label),'INVALID_SOURCE','Supply a bounded plain-text source label');
  const asOf=timestamp(item.source.asOf);
  total+=dense(item.observations,256,'Dated returns').length;
  requireValue(total<=1024,'INPUT_LIMIT','At most1024 total observations are supported');
  let previousEnd=null;
  const observations=item.observations.map(row=>{
   jsonRecord(row,['startAt','endAt','value']);
   const startAt=timestamp(row.startAt),endAt=timestamp(row.endAt);
   requireValue(Date.parse(endAt)-Date.parse(startAt)===input.periodSeconds*1000,'INCOMPATIBLE_INTERVAL','Every return must cover exactly the declared positive period');
   requireValue(previousEnd===null||compare(startAt,previousEnd)>=0,'OVERLAPPING_INTERVAL','Returns must already be ordered, unique and non-overlapping; no sorting, deduplication or cleaning is inferred');
   requireValue(compare(endAt,asOf)<=0,'INVALID_SOURCE_TIME','Source as-of cannot precede a supplied interval');
   previousEnd=endAt;
   const value=Decimal.parse(row.value);
   requireValue(value.cmp(ONE.neg())>=0,'UNSUPPORTED_RETURN','Asset simple returns below-100% are unsupported');
   return {startAt,endAt,value};
  });
  return {assetId:id,quoteCurrency:baseCurrency,source:{sourceClass:item.source.sourceClass,label:item.source.label,asOf},observations};
 }).sort((a,b)=>compare(a.assetId,b.assetId));
 return {schemaVersion:'1',modelId:'manual-aligned-returns',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency,returnBasis:input.returnBasis,periodSeconds:input.periodSeconds,alignment:input.alignment,series};
}

export function evaluateAlignedReturns(input){
 const request=normalizedRequest(input),maps=request.series.map(item=>new Map(item.observations.map(row=>[intervalKey(row),row])));
 const intervals=request.series[0].observations.filter(row=>maps.every(map=>map.has(intervalKey(row)))).map(({startAt,endAt})=>({startAt,endAt}));
 if(request.alignment==='EXACT_INTERVAL_MATCH')requireValue(request.series.every(item=>item.observations.length===intervals.length),'MISALIGNED_SAMPLE','Exact matching requires every supplied interval to exist in every series');
 const gaps=gapRows(intervals),n=intervals.length,values=maps.map(map=>intervals.map(row=>map.get(intervalKey(row)).value));
 const coverage=request.series.map(item=>({assetId:item.assetId,inputRows:item.observations.length,alignedRows:n,droppedIntervals:item.observations.filter(row=>!maps.every(map=>map.has(intervalKey(row)))).map(({startAt,endAt})=>({startAt,endAt})),inputGaps:gapRows(item.observations)}));
 const series=request.series.map((item,index)=>{
  const moments=n?sampleMoments(values[index]):null;
  const linking=n&&gaps.length===0?compoundSimpleReturns(values[index]):null;
  return {assetId:item.assetId,source:item.source,values:values[index],arithmeticMean:moments?.arithmeticMean??null,sampleVariance:moments?.sampleVariance??null,growthFactor:linking?.growthFactor??null,cumulativeReturn:linking?.cumulativeReturn??null,positiveWealthPath:linking?.positiveWealthPath??null};
 });
 const covariance=maps.map((_,left)=>maps.map((__,right)=>n?sampleCovariance(values[left],values[right]):null));
 return deepFreeze({schemaVersion:'1',modelId:'manual-aligned-returns',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:n?'PARTIAL':'UNAVAILABLE',baseCurrency:request.baseCurrency,returnBasis:request.returnBasis,periodSeconds:request.periodSeconds,alignment:request.alignment,n,intervals,dateRange:n?{startAt:intervals[0].startAt,endAt:intervals[n-1].endAt}:null,gaps,coverage,series,covarianceMatrix:covariance.map(row=>row.map(value=>value?.covariance??null)),correlationSquaredMatrix:covariance.map(row=>row.map(value=>value?.correlationSquared??null)),correlationSignMatrix:covariance.map(row=>row.map(value=>value?.correlationSign??null)),warnings:['Supplied sources, currency, adjustment and return definitions are declarations, not verified observations.','Statistics condition on the retained common periods; missingness can bias estimates. No zero returns, forward fills or benchmark are invented.','No annualization, optimizer, dynamic NAV, cash-flow attribution, actual performance, forecast or protocol-risk conclusion is produced.',...(n<2?['Fewer than two common periods: sample covariance and correlation are undefined.']:[]),...(gaps.length?['Common periods contain gaps: full-window cumulative return and growth are unavailable.']:[])],method:'Exact same-start/same-end intersection of fixed-period supplied simple returns; sample n-1 covariance; no silent cleaning or annualization; linking only across contiguous retained intervals',provenance:{providerRequests:0,verifiedObservation:false}});
}

export function alignedReturnEconomicRequest(input){return canonicalSerialize(normalizedRequest(input));}
export async function createAlignedReturnEvidence(input,{generatedAt,cryptoProvider=globalThis.crypto}){
 const result=evaluateAlignedReturns(input),time=timestamp(generatedAt),canonical=alignedReturnEconomicRequest(input);
 requireValue(cryptoProvider?.subtle,'HASH_UNAVAILABLE','Secure local hashing is unavailable; no successful evidence is assumed');
 const digest=await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
 return deepFreeze({...result,evidenceSchemaVersion:'1',requestFingerprint:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join(''),generatedAt:time,integrityNotice:'Local SHA256 digest binds normalized supplied inputs and source declarations; not source verification, a signature or financial audit.'});
}
