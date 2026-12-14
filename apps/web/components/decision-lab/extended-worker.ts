import {evaluateExtendedManual,createExtendedEvidence,type ExtendedManualInput} from '../../../../packages/decision-lab/index.mjs';
type Job={id:number;kind:'CALCULATE'|'EXPORT';request:ExtendedManualInput;generatedAt?:string};
const scope=self as unknown as {onmessage:((event:MessageEvent<Job>)=>void)|null;postMessage:(value:unknown)=>void};
let busy=false;
scope.onmessage=async event=>{
 const job=event.data;
 if(!job||!Number.isSafeInteger(job.id)||job.id<1)return;
 if(busy){scope.postMessage({id:job.id,kind:job.kind,ok:false,message:'A calculation is already running.'});return;}
 busy=true;
 try{
  if(!job.request||JSON.stringify(job.request).length>1048576)throw new Error('Request limit');
  let result:unknown;
  if(job.kind==='CALCULATE')result=evaluateExtendedManual(job.request).result;
  else if(job.kind==='EXPORT'&&job.generatedAt)result=await createExtendedEvidence(job.request,{generatedAt:job.generatedAt});
  else throw new Error('Unsupported job');
  const payload=JSON.stringify(result);if(payload.length>2000000)throw new Error('Result limit');
  scope.postMessage({id:job.id,kind:job.kind,ok:true,payload});
 }catch(cause){const error=cause as {name?:string;message?:string};scope.postMessage({id:job.id,kind:job.kind,ok:false,message:error.name==='ModelError'?error.message:'Calculation unavailable. Check the inputs and try again.'});}
 finally{busy=false;}
};
scope.postMessage({kind:'READY'});
