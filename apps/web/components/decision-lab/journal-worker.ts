import {importLocalJournal,appendLocalRevision,exportLocalJournal,type LocalJournal} from '../../../../packages/decision-lab/index.mjs';
export type JournalCommand={kind:'OPEN';text:string}|{kind:'EXPORT';journal:LocalJournal}|{kind:'APPEND';journal:LocalJournal;decisionId:string;label:string;recordedAt:string;expectedRevision:number;reportText:string};
const scope=self as unknown as {onmessage:((event:MessageEvent<{id:number;command:JournalCommand}>)=>void)|null;postMessage:(value:unknown)=>void};
let busy=false;
scope.onmessage=async({data})=>{
 if(!data||!Number.isSafeInteger(data.id)||data.id<1)return;
 if(busy){scope.postMessage({id:data.id,ok:false,message:'A journal operation is already running.'});return;}
 busy=true;
 try{
  if(JSON.stringify(data.command).length>450000)throw new Error('Input limit');
  const command=data.command;let result:string;
  if(command.kind==='OPEN')result=JSON.stringify(await importLocalJournal(command.text));
  else if(command.kind==='APPEND')result=JSON.stringify(await appendLocalRevision(command.journal,command));
  else if(command.kind==='EXPORT')result=await exportLocalJournal(command.journal);
  else throw new Error('Unsupported command');
  if(result.length>200000)throw new Error('Output limit');
  scope.postMessage({id:data.id,ok:true,payload:result});
 }catch(cause){const error=cause as {name?:string;message?:string};scope.postMessage({id:data.id,ok:false,message:error.name==='ModelError'?error.message:'Journal unavailable. Check the file and try again.'});}
 finally{busy=false;}
};
scope.postMessage({kind:'READY'});
