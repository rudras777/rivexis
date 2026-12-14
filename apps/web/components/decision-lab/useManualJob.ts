'use client';
import {useEffect,useRef,useState} from 'react';
import type {ExtendedManualInput} from '../../../../packages/decision-lab/index.mjs';
type Status='STARTING'|'IDLE'|'RUNNING'|'UNAVAILABLE';
type Kind='CALCULATE'|'EXPORT';
type Pending={id:number;kind:Kind;timer:ReturnType<typeof setTimeout>;success:(payload:string)=>void};
export function useManualJob(){
 const [hydrated,setHydrated]=useState(false),[status,setStatus]=useState<Status>('STARTING'),[error,setError]=useState('');
 const mounted=useRef(false),current=useRef<Worker|null>(null),pending=useRef<Pending|null>(null),sequence=useRef(0),state=useRef<Status>('STARTING'),startup=useRef<ReturnType<typeof setTimeout>|null>(null);
 function transition(next:Status){state.current=next;if(mounted.current)setStatus(next);}
 function stop(){if(startup.current!==null)clearTimeout(startup.current);startup.current=null;if(pending.current)clearTimeout(pending.current.timer);pending.current=null;current.current?.terminate();current.current=null;}
 function unavailable(message:string){stop();transition('UNAVAILABLE');if(mounted.current)setError(message);}
 function boot(){
  if(!mounted.current||current.current)return;
  transition('STARTING');setError('');
  try{
   const worker=new Worker(new URL('./extended-worker.ts',import.meta.url),{type:'module'});current.current=worker;
   worker.onmessage=event=>{
    if(!mounted.current||current.current!==worker)return;
    const message=event.data as {id?:number;kind?:string;ok?:boolean;payload?:string;message?:string}|null;
    if(!message||typeof message!=='object'){unavailable('Calculator unavailable. Restart to try again.');return;}
    if(message.kind==='READY'){if(state.current!=='STARTING')return;if(startup.current!==null)clearTimeout(startup.current);startup.current=null;transition('IDLE');return;}
    const job=pending.current;if(!job||message.id!==job.id||message.kind!==job.kind)return;
    clearTimeout(job.timer);pending.current=null;transition('IDLE');
    if(message.ok!==true){setError(typeof message.message==='string'&&message.message.length<=4000?message.message:'Calculation unavailable.');return;}
    if(typeof message.payload!=='string'||message.payload.length>2000000){unavailable('No usable result was returned. Restart to try again.');return;}
    try{job.success(message.payload)}catch{setError('No usable result was returned.');}
   };
   worker.onerror=event=>{event.preventDefault();if(mounted.current&&current.current===worker)unavailable('Calculator unavailable. Restart to try again.');};
   startup.current=setTimeout(()=>{if(current.current===worker&&state.current==='STARTING')unavailable('Calculator could not load. Restart when page assets are available.');},10000);
  }catch{unavailable('This browser could not start the calculator.');}
 }
 useEffect(()=>{mounted.current=true;setHydrated(true);boot();return()=>{mounted.current=false;stop();state.current='UNAVAILABLE';}},[]);
 function invalidate(){if(pending.current){stop();boot();}else if(state.current!=='UNAVAILABLE')setError('');}
 function run(kind:Kind,request:ExtendedManualInput,success:(payload:string)=>void){
  if(!current.current||state.current!=='IDLE'){setError('Calculator is not ready.');return;}
  const worker=current.current,id=++sequence.current;setError('');
  const timer=setTimeout(()=>{if(pending.current?.id===id)unavailable('Calculation exceeded 15 seconds. Reduce inputs or restart.');},15000);
  pending.current={id,kind,timer,success};transition('RUNNING');
  try{worker.postMessage({id,kind,request,...(kind==='EXPORT'?{generatedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z')}: {})});}
  catch{unavailable('Calculation could not start. Restart to try again.');}
 }
 function restart(){stop();boot();}
 return {hydrated,status,error,run,invalidate,cancel:invalidate,restart};
}
