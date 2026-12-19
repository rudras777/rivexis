import {evaluateManualReview,createReviewEvidence,importReviewEvidence,importReviewJournal,appendReviewRevision,exportReviewJournal,type ManualReviewInput,type ReviewJournal} from '../../../../packages/decision-lab/index.mjs';
export type ReviewCommand={kind:'EVALUATE';input:ManualReviewInput;generatedAt:string}|{kind:'REPORT';text:string}|{kind:'OPEN';text:string}|{kind:'EXPORT';journal:ReviewJournal}|{kind:'APPEND';journal:ReviewJournal;decisionId:string;label:string;recordedAt:string;expectedRevision:number;reportText:string};
const scope=self as unknown as {onmessage:((event:MessageEvent<{id:number;command:ReviewCommand}>)=>void)|null;postMessage:(value:unknown)=>void};
let busy=false;
scope.onmessage=async({data})=>{
 if(!data||!Number.isSafeInteger(data.id)||data.id<1)return;
 if(busy){scope.postMessage({id:data.id,ok:false,message:'A review operation is already running.'});return;}
 busy=true;
 try{
  if(new TextEncoder().encode(JSON.stringify(data.command)).length>450000)throw new Error('Input limit');
  const command=data.command;let payload:string;
  if(command.kind==='EVALUATE'){
   const evaluation=evaluateManualReview(command.input);let reportText:string|null=null,exportError='';
   try{reportText=JSON.stringify(await createReviewEvidence(evaluation.request,{generatedAt:command.generatedAt}))}
   catch{exportError='Evidence export is unavailable. Calculation remains available.'}
   payload=JSON.stringify({...evaluation,reportText,exportError});
  }else if(command.kind==='REPORT'){
   const report=await importReviewEvidence(command.text);payload=JSON.stringify({request:report.request,result:report.result,reportText:JSON.stringify(report),exportError:''});
  }else if(command.kind==='OPEN')payload=JSON.stringify(await importReviewJournal(command.text));
  else if(command.kind==='APPEND')payload=JSON.stringify(await appendReviewRevision(command.journal,command));
  else if(command.kind==='EXPORT')payload=await exportReviewJournal(command.journal);
  else throw new Error('Unsupported command');
  if(new TextEncoder().encode(payload).length>600000)throw new Error('Output limit');
  scope.postMessage({id:data.id,ok:true,payload});
 }catch(cause){const error=cause as {name?:string;message?:string};scope.postMessage({id:data.id,ok:false,message:error.name==='ModelError'?error.message:'Review unavailable. Check the inputs or file and try again.'});}
 finally{busy=false;}
};
scope.postMessage({kind:'READY'});
