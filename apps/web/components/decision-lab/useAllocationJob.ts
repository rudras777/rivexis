'use client';
import {useEffect,useRef,useState} from 'react';
import type {AllocationCommand} from './allocation-worker';
type Status='STARTING'|'IDLE'|'RUNNING'|'UNAVAILABLE';
type Pending={id:number;timer:ReturnType<typeof setTimeout>;success:(payload:string)=>void};
export function useAllocationJob(){
 const [status,setStatus]=useState<Status>('STARTING'),[error,setError]=useState(''),[hydrated,setHydrated]=useState(false);
 const mounted=useRef(false),worker=useRef<Worker|null>(null),pending=useRef<Pending|null>(null),startup=useRef<ReturnType<typeof setTimeout>|null>(null),state=useRef<Status>('STARTING'),sequence=useRef(0);
 function transition(next:Status){state.current=next;if(mounted.current)setStatus(next)}
 function stop(){if(startup.current!==null)clearTimeout(startup.current);startup.current=null;if(pending.current)clearTimeout(pending.current.timer);pending.current=null;worker.current?.terminate();worker.current=null;}
 function unavailable(message:string){stop();transition('UNAVAILABLE');if(mounted.current)setError(message)}
 function boot(){
  if(!mounted.current||worker.current)return;transition('STARTING');setError('');
  try{
   const current=new Worker(new URL('./allocation-worker.ts',import.meta.url),{type:'module'});worker.current=current;
   current.onmessage=({data})=>{
    if(!mounted.current||worker.current!==current)return;
    if(!data||typeof data!=='object'){unavailable('No usable allocation response. Restart to try again.');return;}
    if(data.kind==='READY'){if(state.current!=='STARTING')return;if(startup.current!==null)clearTimeout(startup.current);startup.current=null;transition('IDLE');return;}
    const job=pending.current;if(!job||data.id!==job.id)return;
    clearTimeout(job.timer);pending.current=null;transition('IDLE');
    if(data.ok!==true){setError(typeof data.message==='string'&&data.message.length<=4000?data.message:'Allocation unavailable.');return;}
    if(typeof data.payload!=='string'||data.payload.length>600000){unavailable('No usable allocation response. Restart to try again.');return;}
    try{job.success(data.payload)}catch{setError('No usable allocation response.');}
   };
   current.onerror=event=>{event.preventDefault();if(worker.current===current)unavailable('Allocation unavailable. Restart to try again.')};
   startup.current=setTimeout(()=>{if(worker.current===current&&state.current==='STARTING')unavailable('Allocation could not load. Restart when page assets are available.')},10000);
  }catch{unavailable('This browser could not start the allocation.')}
 }
 useEffect(()=>{mounted.current=true;setHydrated(true);boot();return()=>{mounted.current=false;stop()}},[]);
 function invalidate(){const canceled=Boolean(pending.current);if(canceled){stop();boot()}else setError('');return canceled;}
 function run(command:AllocationCommand,success:(payload:string)=>void){
  if(!worker.current||state.current!=='IDLE'){setError('Allocation is not ready.');return;}
  const id=++sequence.current;setError('');pending.current={id,success,timer:setTimeout(()=>{if(pending.current?.id===id)unavailable('Allocation operation exceeded 15 seconds. Reduce inputs or restart.')},15000)};transition('RUNNING');
  try{worker.current.postMessage({id,command})}catch{unavailable('Allocation operation could not start. Restart to try again.')}
 }
 return {status,error,hydrated,run,invalidate,restart:()=>{stop();boot()}};
}
