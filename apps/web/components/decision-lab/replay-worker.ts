import {evaluateManualPathReplay,createPathReplayEvidence,importPathReplayEvidence,parseReturnCsvBytes,type PathReplayInput,type ReturnCsvOptions} from '../../../../packages/decision-lab/index.mjs';
export type ReplayCommand={kind:'EVALUATE';input:PathReplayInput;generatedAt:string}|{kind:'REPORT';text:string}|{kind:'IMPORT';bytes:Uint8Array;options:ReturnCsvOptions};
const scope=self as unknown as {onmessage:((event:MessageEvent<{id:number;command:ReplayCommand}>)=>void)|null;postMessage:(value:unknown)=>void};
let busy=false;
scope.onmessage=async({data})=>{
 if(!data||!Number.isSafeInteger(data.id)||data.id<1)return;
 if(busy){scope.postMessage({id:data.id,ok:false,message:'A replay operation is already running.'});return;}
 busy=true;
 try{
  let payload:string;
  if(data.command.kind==='IMPORT'){
   if(!(data.command.bytes instanceof Uint8Array)||data.command.bytes.byteLength<1||data.command.bytes.byteLength>200000)throw Error('CSV byte limit');
   const imported=parseReturnCsvBytes(data.command.bytes,data.command.options);
   if(imported.request.series.length>4||imported.request.series.some(series=>series.observations.length>64))throw Error('Replay supports up to4 assets and64 intervals per asset.');
   payload=JSON.stringify({panel:imported.request,importReport:imported.importReport});
  }else{
   if(new TextEncoder().encode(JSON.stringify(data.command)).length>450000)throw Error('Input limit');
   if(data.command.kind==='EVALUATE'){
    const evaluation=evaluateManualPathReplay(data.command.input);let reportText:string|null=null,exportError='';
    try{reportText=JSON.stringify(await createPathReplayEvidence(evaluation.request,{generatedAt:data.command.generatedAt}))}catch{exportError='Evidence export is unavailable. Calculation remains available.'}
    payload=JSON.stringify({...evaluation,reportText,exportError});
   }else if(data.command.kind==='REPORT'){
    const report=await importPathReplayEvidence(data.command.text);payload=JSON.stringify({request:report.request,result:report.result,reportText:JSON.stringify(report),exportError:''});
   }else throw Error('Unsupported command');
  }
  if(new TextEncoder().encode(payload).length>600000)throw Error('Output limit');scope.postMessage({id:data.id,ok:true,payload});
 }catch(cause){const error=cause as {name?:string;message?:string};scope.postMessage({id:data.id,ok:false,message:error.name==='ModelError'?error.message:'Replay unavailable. Check the inputs, file and supported limits.'});}
 finally{busy=false;}
};
scope.postMessage({kind:'READY'});
