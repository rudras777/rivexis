import {evaluatePortfolioImpact,evaluatePortfolioResearch,parseReturnCsvBytes,createPortfolioEvidence,type PortfolioImpactInput,type PortfolioResearchInput,type ReturnCsvOptions} from '../../../../packages/decision-lab/index.mjs';

type PortfolioRequest=PortfolioImpactInput|PortfolioResearchInput;
type Job={id:number;kind:'IMPORT'|'CALCULATE'|'EXPORT';request?:PortfolioRequest;bytes?:Uint8Array;options?:ReturnCsvOptions;generatedAt?:string;returnFile?:{bytes:Uint8Array;options:ReturnCsvOptions}};
const scope=self as unknown as {onmessage:((event:MessageEvent<Job>)=>void)|null;postMessage:(message:unknown)=>void};
let busy=false;
scope.onmessage=async event=>{
 const job=event.data;
 if(!job||!Number.isSafeInteger(job.id)||job.id<1)return;
 if(busy){scope.postMessage({id:job.id,kind:job.kind,ok:false,message:'One local job is already running. No second job was queued.'});return;}
 busy=true;
 try{
  let result:unknown;
  if(job.kind==='IMPORT'){
   if(!(job.bytes instanceof Uint8Array)||job.bytes.length<1||job.bytes.length>1048576||!job.options)throw new Error('Invalid bounded CSV context');
   result=parseReturnCsvBytes(job.bytes,job.options);
  }else if(job.kind==='CALCULATE'){
   if(!job.request||JSON.stringify(job.request).length>1048576)throw new Error('Invalid bounded request');
   if(job.request.modelId==='manual-portfolio-impact')result=evaluatePortfolioImpact(job.request);
   else if(job.request.modelId==='manual-portfolio-research')result=evaluatePortfolioResearch(job.request);
   else throw new Error('Unsupported model');
  }else if(job.kind==='EXPORT'){
   if(!job.request||JSON.stringify(job.request).length>1048576||!job.generatedAt)throw new Error('Missing or oversized export context');
   result=await createPortfolioEvidence(job.request,{generatedAt:job.generatedAt,returnFile:job.returnFile});
  }else throw new Error('Unsupported local job');
  const payload=JSON.stringify(result);
  if(payload.length>2000000)throw new Error('Evidence exceeds this page export limit');
  scope.postMessage({id:job.id,kind:job.kind,ok:true,payload});
 }catch(cause){
  const modelError=cause as {name?:string;code?:string;message?:string};
  scope.postMessage({id:job.id,kind:job.kind,ok:false,message:modelError.name==='ModelError'?modelError.message:'This local job is unavailable. Reduce the input or retry explicitly; no result is assumed.'});
 }finally{busy=false;}
};
scope.postMessage({kind:'READY'});
