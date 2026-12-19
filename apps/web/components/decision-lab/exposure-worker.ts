import {evaluateManualExposure,createExposureEvidence,importExposureEvidence,type HiddenExposureInput} from '../../../../packages/decision-lab/index.mjs';
export type ExposureCommand={kind:'EVALUATE';input:HiddenExposureInput;generatedAt:string}|{kind:'REPORT';text:string};
const scope=self as unknown as {onmessage:((event:MessageEvent<{id:number;command:ExposureCommand}>)=>void)|null;postMessage:(value:unknown)=>void};
let busy=false;
scope.onmessage=async({data})=>{
 if(!data||!Number.isSafeInteger(data.id)||data.id<1)return;
 if(busy){scope.postMessage({id:data.id,ok:false,message:'A exposure operation is already running.'});return;}
 busy=true;
 try{
  if(new TextEncoder().encode(JSON.stringify(data.command)).length>450000)throw new Error('Input limit');
  let payload:string;
  if(data.command.kind==='EVALUATE'){
   const evaluation=evaluateManualExposure(data.command.input);let reportText:string|null=null,exportError='';
   try{reportText=JSON.stringify(await createExposureEvidence(evaluation.request,{generatedAt:data.command.generatedAt}))}catch{exportError='Evidence export is unavailable. Calculation remains available.'}
   payload=JSON.stringify({...evaluation,reportText,exportError});
  }else if(data.command.kind==='REPORT'){
   const report=await importExposureEvidence(data.command.text);payload=JSON.stringify({request:report.request,result:report.result,reportText:JSON.stringify(report),exportError:''});
  }else throw new Error('Unsupported command');
  if(new TextEncoder().encode(payload).length>600000)throw new Error('Output limit');scope.postMessage({id:data.id,ok:true,payload});
 }catch(cause){const error=cause as {name?:string;message?:string};scope.postMessage({id:data.id,ok:false,message:error.name==='ModelError'?error.message:'Hedge analysis unavailable. Check the inputs or file.'});}
 finally{busy=false;}
};
scope.postMessage({kind:'READY'});
