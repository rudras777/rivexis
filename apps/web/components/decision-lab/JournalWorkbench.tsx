'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {emptyLocalJournal,type LocalJournal} from '../../../../packages/decision-lab/index.mjs';
import {useJournalJob} from './useJournalJob';
import styles from './workbench.module.css';
import layout from './return-research.module.css';
import journalStyle from './journal.module.css';
type SelectedFile={text:string;name:string};
const names:Record<string,string>={'manual-rate-yield':'Rate income','manual-lp-yield':'LP vs hold','manual-exit-costs':'Net proceeds','manual-orderbook-exit':'Order book','manual-constant-product-exit':'Constant-product pool'};
export function JournalWorkbench(){
 const job=useJournalJob(),[journal,setJournal]=useState<LocalJournal>(emptyLocalJournal),[report,setReport]=useState<SelectedFile|null>(null),[source,setSource]=useState<SelectedFile|null>(null),[decision,setDecision]=useState(''),[label,setLabel]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reading,setReading]=useState(false),[fileKey,setFileKey]=useState(0);
 const revision=useRef(0),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;revision.current++}},[]);
 function invalidate(){revision.current++;const canceled=job.invalidate();setReading(false);setError('');setNotice('');return canceled;}
 async function read(file:File|null,kind:'REPORT'|'JOURNAL'){
  invalidate();if(kind==='REPORT')setReport(null);else setSource(null);if(!file)return;
  if(!/\.json$/i.test(file.name)||file.name.length>160||file.size<1||file.size>200000){setError('Choose a nonempty JSON file up to 200000 bytes.');return;}
  const captured=revision.current;setReading(true);
  try{const bytes=await file.arrayBuffer();if(!mounted.current||captured!==revision.current)return;if(bytes.byteLength!==file.size||bytes.byteLength>200000)throw new Error('File size changed. Choose it again.');const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes),selected={text,name:file.name};if(kind==='REPORT')setReport(selected);else setSource(selected);setNotice('File loaded.');}
  catch{if(mounted.current&&captured===revision.current)setError('File unavailable or invalid UTF-8. Choose it again.');}
  finally{if(mounted.current&&captured===revision.current)setReading(false)}
 }
 const latest=[...new Map(journal.revisions.map(row=>[row.decisionId,row])).values()];
 const disabled=!job.hydrated||job.status!=='IDLE'||reading;
 function append(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(disabled||!report)return;invalidate();
  const last=latest.find(row=>row.decisionId===decision),count=journal.revisions.length;
  try{const id=decision||`decision-${crypto.randomUUID()}`;job.run({kind:'APPEND',journal,decisionId:id,label,expectedRevision:last?.revision??0,recordedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z'),reportText:report.text},payload=>{const next=JSON.parse(payload) as LocalJournal;setJournal(next);setDecision(id);setNotice(next.revisions.length===count?'Already recorded.':'Revision added to this session.');});}
  catch{setError('Revision could not start. Try again.');}
 }
 function open(){if(disabled||!source)return;invalidate();job.run({kind:'OPEN',text:source.text},payload=>{setJournal(JSON.parse(payload) as LocalJournal);setDecision('');setLabel('');setReport(null);setSource(null);setFileKey(value=>value+1);setNotice('Journal opened in this session.');})}
 function download(){if(disabled||!journal.revisions.length)return;invalidate();job.run({kind:'EXPORT',journal},payload=>{const url=URL.createObjectURL(new Blob([payload],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download='rivexis-local-journal-v1.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Download requested.');})}
 return <main className={`${styles.page} ${layout.page} ${journalStyle.page}`}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab/review">Review</Link><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/decision-lab/yield">Yield</Link><Link prefetch={false} href="/decision-lab/exit">Exit</Link></nav></header>
  <section className={styles.intro}><h1>Decision journal</h1></section>
  <div className={layout.workspace}>
   <section aria-labelledby="journal-inputs"><h2 id="journal-inputs">Add a revision</h2><form className={styles.form} method="post" onSubmit={append}><fieldset className={styles.fields} disabled={!job.hydrated}>
    <div className={styles.field}><label htmlFor="journal-decision">Decision</label><select className={styles.solverSelect} id="journal-decision" value={decision} onChange={event=>{invalidate();setDecision(event.target.value);setLabel(latest.find(row=>row.decisionId===event.target.value)?.label??'')}}><option value="">New decision</option>{latest.map(row=><option key={row.decisionId} value={row.decisionId}>{row.label}</option>)}</select></div>
    <div className={styles.field}><label htmlFor="journal-label">Decision label</label><input id="journal-label" value={label} maxLength={120} required autoComplete="off" onChange={event=>{invalidate();setLabel(event.target.value)}}/></div>
    <div className={styles.field}><label htmlFor="journal-report">Yield or Exit report</label><input key={`report-${fileKey}`} id="journal-report" type="file" accept=".json,application/json" onChange={event=>{void read(event.target.files?.[0]??null,'REPORT')}}/>{report&&<p>{report.name}</p>}</div>
    <button className="button" type="submit" disabled={disabled||!report}>Add revision</button>
   </fieldset></form>
   <section className={journalStyle.open} aria-labelledby="journal-open"><h2 id="journal-open">Open a journal</h2><div className={styles.field}><label htmlFor="journal-file">Journal file</label><input key={`journal-${fileKey}`} id="journal-file" type="file" accept=".json,application/json" disabled={!job.hydrated} onChange={event=>{void read(event.target.files?.[0]??null,'JOURNAL')}}/>{source&&<p>{source.name}</p>}</div><button className="button secondary" type="button" onClick={open} disabled={disabled||!source}>{journal.revisions.length?'Replace session from file':'Open journal'}</button></section>
   <details className={styles.advanced}><summary>Assumptions and data</summary><p>Files stay in this page. Nothing is uploaded or automatically saved. Download the journal before leaving; reloading clears this session. Opening a journal replaces the session only after every revision passes replay.</p><p>Supports Rivexis manual Yield and Exit JSON reports only: at most 20 revisions and 200000 UTF-8 bytes, subject to model limits. Every import and export reruns the current models. A replay confirms calculation consistency, not source authenticity, actual outcomes or execution. Data remain hypothetical and unverified.</p><p>Downloads are private and unencrypted. This file workflow has no account synchronization, automatic monitoring or notifications. Recording times use this device's clock. Unchanged economic inputs add no revision; previous revisions are retained.</p></details>
   </section>
   <section className={styles.results} aria-labelledby="journal-revisions"><h2 id="journal-revisions">Session revisions</h2>{journal.revisions.length?<><p>Manual hypothetical · {journal.revisions.length} of 20 revisions</p><ol className={journalStyle.revisions}>{[...journal.revisions].reverse().map(row=><li key={`${row.decisionId}:${row.revision}`}><h3>{row.label}</h3><p>{names[row.report.request.modelId]} · Revision {row.revision} · {row.report.request.baseCurrency} · {row.report.result.status}</p><p>Valuation: {row.report.request.asOf}<br/>Recorded: {row.recordedAt}</p>{'sourceAsOf' in row.report.request&&<p>Source: {row.report.request.sourceLabel}<br/>{row.report.request.sourceAsOf}</p>}</li>)}</ol><button className="button secondary" type="button" onClick={download} disabled={disabled}>Download journal</button></>:<p className={styles.empty}>No revisions yet.</p>}
   <div className={styles.actions}>{job.status==='RUNNING'&&<button className="button secondary" type="button" onClick={()=>{const canceled=invalidate();setNotice(canceled?'Canceled.':'Operation already completed.')}}>Cancel</button>}{job.status==='UNAVAILABLE'&&<button className="button secondary" type="button" onClick={()=>{invalidate();job.restart()}}>Restart journal</button>}<button className="button secondary" type="button" disabled={!job.hydrated} onClick={()=>{invalidate();setJournal(emptyLocalJournal());setReport(null);setSource(null);setDecision('');setLabel('');setFileKey(value=>value+1);setNotice('Session cleared.')}}>Clear session</button></div>
   {(error||job.error)&&<p role="alert" className={styles.limit}>{error||job.error}</p>}{reading&&<p role="status">Reading file…</p>}{job.status==='STARTING'&&<p role="status">Opening journal…</p>}{job.status==='RUNNING'&&<p role="status">Replaying…</p>}{notice&&<p role="status">{notice}</p>}
   </section>
  </div>
 </main>;
}
