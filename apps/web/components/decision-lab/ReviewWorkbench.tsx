'use client';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {emptyReviewJournal,type ManualReviewInput,type ManualReviewResult,type ManualThesisInput,type ManualThesisRule,type ManualThesisObservation,type ManualReviewSource,type ManualOutcomeInput,type ManualOutcomeMetric,type ExactMetric,type ReviewJournal} from '../../../../packages/decision-lab/index.mjs';
import {useReviewJob} from './useReviewJob';
import styles from './workbench.module.css';
import layout from './return-research.module.css';
import review from './review.module.css';

type Mode='RULE'|'OUTCOME';
type Evaluation={request:ManualReviewInput;result:ManualReviewResult;reportText:string|null;exportError:string};
const source=():ManualReviewSource=>({sourceClass:'MANUAL_HYPOTHETICAL',label:'',asOf:'',modelId:'manual-scalar',modelVersion:'1'});
const observation=(id:string,metricId='',unit=''):ManualThesisObservation=>({id,metricId,unit,value:'',observedAt:'',availability:'AVAILABLE',source:source()});
const metric=():ManualOutcomeMetric=>({definitionId:'',unit:'',startAt:'',endAt:'',value:'',complete:false,source:source()});
function blank(mode:Mode):ManualReviewInput{
 const header={schemaVersion:'1' as const,modelVersion:'0.1.0' as const,dataMode:'MANUAL_HYPOTHETICAL' as const,asOf:''};
 return mode==='RULE'?{...header,modelId:'manual-thesis-invalidation',rule:{id:'',version:1,metricId:'',unit:'',operator:'LT',threshold:'',startAt:'',endAt:'',expiresAt:'',maximumAgeSeconds:3600,confirmationSamples:1,hysteresis:'0',severity:'WARNING',eventMode:'CROSSING'},observations:[observation('sample-1')]}:{...header,modelId:'manual-outcome-comparison',modeled:metric() as ManualOutcomeInput['modeled'],actual:{...metric(),source:{...source(),sourceClass:'USER_SUPPLIED_UNVERIFIED'}},percentageConvention:'ABS_MODELED_NONZERO'};
}
const time=(n:number)=>`2026-01-01T00:00:${String(n).padStart(2,'0')}Z`;
function example(mode:Mode):ManualReviewInput{
 const request=blank(mode);
 if(request.modelId==='manual-thesis-invalidation')return {...request,asOf:time(30),rule:{...request.rule,id:'ratio',metricId:'health-factor',unit:'ratio',threshold:'1.3',startAt:time(0),endAt:time(59),expiresAt:time(59),maximumAgeSeconds:30},observations:['1.5','1.3','1.29'].map((value,index)=>({...observation(`sample-${index+1}`,'health-factor','ratio'),value,observedAt:time(index*10),source:{...source(),label:'Manual worked example',asOf:time(index*10)}}))};
 const common={definitionId:'net-cash-flow',unit:'USD',startAt:time(0),endAt:time(20),complete:true};
 return {...request,asOf:time(30),modeled:{...common,value:'100',source:{...source(),sourceClass:'MANUAL_HYPOTHETICAL',label:'Manual modeled amount',asOf:time(0)}},actual:{...common,value:'110',source:{...source(),sourceClass:'USER_SUPPLIED_UNVERIFIED',label:'Unverified supplied outcome',asOf:time(25)}}};
}
function Field({id,label,value,onChange,required=true,numeric=false}:{id:string;label:string;value:string;onChange:(value:string)=>void;required?:boolean;numeric?:boolean}){return <div className={styles.field}><label htmlFor={id}>{label}</label><input id={id} value={value} onChange={event=>onChange(event.target.value)} autoComplete="off" required={required} maxLength={160} inputMode={numeric?'decimal':undefined}/></div>}
function Select({id,label,value,onChange,children}:{id:string;label:string;value:string;onChange:(value:string)=>void;children:ReactNode}){return <div className={styles.field}><label htmlFor={id}>{label}</label><select id={id} className={styles.solverSelect} value={value} onChange={event=>onChange(event.target.value)}>{children}</select></div>}
function SourceFields({id,value,change,kind}:{id:string;value:ManualReviewSource;change:(next:ManualReviewSource)=>void;kind:'OBSERVATION'|'MODELED'|'ACTUAL'}){
 return <><Field id={`${id}-label`} label="Source label" value={value.label} onChange={label=>change({...value,label})}/><Field id={`${id}-time`} label="Source time (UTC)" value={value.asOf} onChange={asOf=>change({...value,asOf})}/><Select id={`${id}-class`} label="Source classification" value={value.sourceClass} onChange={sourceClass=>change({...value,sourceClass:sourceClass as ManualReviewSource['sourceClass']})}>{kind!=='ACTUAL'&&<option value="MANUAL_HYPOTHETICAL">Manual hypothetical</option>}{kind!=='MODELED'&&<option value="USER_SUPPLIED_UNVERIFIED">Supplied, unverified</option>}<option value="SYNTHETIC_TEST">Synthetic test</option></Select><div className={styles.pair}><Field id={`${id}-model`} label="Source model" value={value.modelId} onChange={modelId=>change({...value,modelId})}/><Field id={`${id}-version`} label="Source version" value={value.modelVersion} onChange={modelVersion=>change({...value,modelVersion})}/></div></>;
}
const states:Record<string,string>={MET:'Not breached',BREACHED:'Breached',UNKNOWN:'Unknown',STALE:'Stale',UNSUPPORTED:'Unsupported',NOT_EVALUATED:'Not evaluated',COMPARABLE:'Comparable'};
function nextObservation(input:ManualThesisInput){let n=1;const ids=new Set(input.observations.map(row=>row.id));while(ids.has(`sample-${n}`))n++;return observation(`sample-${n}`,input.rule.metricId,input.rule.unit);}
function amount(metric:ExactMetric){if(metric.value===null)return 'Unavailable';if(metric.exact?.numerator!=='0'&&/^-?0(?:\.0+)?$/.test(metric.value))return `${metric.exact?.numerator}/${metric.exact?.denominator}`;return metric.value.replace(/(?:\.0+|(\.\d*?[1-9])0+)$/,'$1');}
function download(text:string,name:string){const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

export function ReviewWorkbench(){
 const job=useReviewJob(),[mode,setMode]=useState<Mode>('RULE'),[request,setRequest]=useState<ManualReviewInput>(()=>blank('RULE')),[evaluation,setEvaluation]=useState<Evaluation|null>(null),[journal,setJournal]=useState<ReviewJournal>(emptyReviewJournal),[decision,setDecision]=useState(''),[label,setLabel]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reading,setReading]=useState(false),[fileKey,setFileKey]=useState(0);
 const revision=useRef(0),mounted=useRef(true),resultHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;revision.current++}},[]);
 useEffect(()=>{if(evaluation){resultHeading.current?.focus({preventScroll:true});resultHeading.current?.scrollIntoView({block:'start',behavior:'auto'})}},[evaluation]);
 function invalidate(clear=true){revision.current++;const canceled=job.invalidate();if(clear)setEvaluation(null);setReading(false);setError('');setNotice('');return canceled;}
 function edit(next:ManualReviewInput){invalidate();setRequest(next)}
 function rule(change:Partial<ManualThesisRule>){if(request.modelId==='manual-thesis-invalidation')edit({...request,rule:{...request.rule,...change}})}
 function sample(index:number,change:Partial<ManualThesisObservation>){if(request.modelId==='manual-thesis-invalidation')edit({...request,observations:request.observations.map((item,i)=>i===index?{...item,...change}:item)})}
 function outcome(side:'modeled'|'actual',change:Partial<ManualOutcomeMetric>){if(request.modelId==='manual-outcome-comparison')edit({...request,[side]:{...request[side],...change}} as ManualOutcomeInput)}
 const disabled=!job.hydrated||job.status!=='IDLE'||reading;
 const latest=[...new Map(journal.revisions.map(row=>[row.decisionId,row])).values()];
 function calculate(event:FormEvent){event.preventDefault();if(disabled)return;invalidate();job.run({kind:'EVALUATE',input:request,generatedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z')},payload=>setEvaluation(JSON.parse(payload) as Evaluation));}
 function load(next:ManualReviewInput){invalidate();setMode(next.modelId==='manual-thesis-invalidation'?'RULE':'OUTCOME');setRequest(next)}
 async function read(file:File|null,kind:'REPORT'|'OPEN'){
  invalidate();if(!file)return;
  if(!/\.json$/i.test(file.name)||file.name.length>160||file.size<1||file.size>200000){setError('Choose a nonempty JSON file up to 200000 bytes.');return;}
  const captured=revision.current;setReading(true);
  try{
   const bytes=await file.arrayBuffer();if(!mounted.current||captured!==revision.current)return;
   if(bytes.byteLength!==file.size||bytes.byteLength>200000)throw new Error('File size changed');
   const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);setReading(false);
   job.run({kind,text},payload=>{if(kind==='REPORT'){const next=JSON.parse(payload) as Evaluation;setRequest(next.request);setMode(next.request.modelId==='manual-thesis-invalidation'?'RULE':'OUTCOME');setEvaluation(next);setNotice('Report replayed.');}else{const next=JSON.parse(payload) as ReviewJournal;setJournal(next);setDecision('');setLabel('');setNotice('Review history opened in this session.');}});
  }catch{if(mounted.current&&captured===revision.current){setReading(false);setError('File unavailable or invalid UTF-8. Choose it again.');}}
 }
 function append(){
  if(disabled||!evaluation?.reportText)return;invalidate(false);const previous=latest.find(row=>row.decisionId===decision),count=journal.revisions.length;
  try{const id=decision||`review-${crypto.randomUUID()}`;job.run({kind:'APPEND',journal,decisionId:id,label,expectedRevision:previous?.revision??0,recordedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z'),reportText:evaluation.reportText},payload=>{const next=JSON.parse(payload) as ReviewJournal;setJournal(next);setDecision(id);setNotice(next.revisions.length===count?'Already recorded.':'Revision added to this session.');});}catch{setError('Revision could not start. Try again.');}
 }
 return <main className={`${styles.page} ${layout.page} ${review.page}`}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/decision-lab/journal">Journal</Link></nav></header>
  <section className={styles.intro}><h1>Decision review</h1></section>
  <div className={review.tabs} aria-label="Review type">{(['RULE','OUTCOME'] as const).map(kind=><button type="button" key={kind} aria-pressed={mode===kind} disabled={!job.hydrated} onClick={()=>{load(blank(kind));setDecision('');setLabel('')}}>{kind==='RULE'?'Rules':'Outcome'}</button>)}</div>
  <div className={layout.workspace}>
   <section aria-labelledby="review-inputs"><h2 id="review-inputs">{mode==='RULE'?'Rule and observations':'Modeled and supplied outcome'}</h2>
    <button className="button secondary" type="button" disabled={!job.hydrated} onClick={()=>{load(example(mode));setDecision('');setLabel('')}}>Load worked example</button>
    <form className={styles.form} onSubmit={calculate} method="post"><fieldset className={styles.fields} disabled={!job.hydrated}>
     <Field id="review-time" label="Review time (UTC)" value={request.asOf} onChange={asOf=>edit({...request,asOf})}/>
     {request.modelId==='manual-thesis-invalidation'?<>
      <div className={styles.pair}><Field id="rule-id" label="Rule ID" value={request.rule.id} onChange={id=>rule({id})}/><Field id="rule-version" label="Rule version" value={String(request.rule.version||'')} onChange={version=>rule({version:Number(version)})}/></div>
      <div className={styles.pair}><Field id="rule-metric" label="Metric ID" value={request.rule.metricId} onChange={metricId=>rule({metricId})}/><Field id="rule-unit" label="Unit" value={request.rule.unit} onChange={unit=>rule({unit})}/></div>
      <div className={styles.pair}><Select id="rule-operator" label="Breach when" value={request.rule.operator} onChange={operator=>rule({operator:operator as ManualThesisRule['operator']})}>{[['LT','Below'],['LTE','At or below'],['GT','Above'],['GTE','At or above'],['EQ','Equal to'],['NE','Different from']].map(([v,n])=><option key={v} value={v}>{n}</option>)}</Select><Field id="rule-threshold" label="Threshold" numeric value={request.rule.threshold} onChange={threshold=>rule({threshold})}/></div>
      <Field id="rule-start" label="Window start (UTC)" value={request.rule.startAt} onChange={startAt=>rule({startAt})}/><Field id="rule-end" label="Window end (UTC)" value={request.rule.endAt} onChange={endAt=>rule({endAt})}/><Field id="rule-expiry" label="Rule expiry (UTC)" value={request.rule.expiresAt} onChange={expiresAt=>rule({expiresAt})}/>
      <div className={styles.pair}><Field id="rule-age" label="Maximum source age (seconds)" value={String(request.rule.maximumAgeSeconds||'')} onChange={maximumAgeSeconds=>rule({maximumAgeSeconds:Number(maximumAgeSeconds)})}/><Field id="rule-confirmations" label="Confirmation samples" value={String(request.rule.confirmationSamples||'')} onChange={confirmationSamples=>rule({confirmationSamples:Number(confirmationSamples)})}/></div>
      <Field id="rule-hysteresis" label="Recovery hysteresis" numeric value={request.rule.hysteresis} onChange={hysteresis=>rule({hysteresis})}/>
      <div className={styles.pair}><Select id="rule-severity" label="Severity" value={request.rule.severity} onChange={severity=>rule({severity:severity as ManualThesisRule['severity']})}>{['INFO','WARNING','CRITICAL'].map(v=><option key={v}>{v}</option>)}</Select><Select id="rule-events" label="Replay events" value={request.rule.eventMode} onChange={eventMode=>rule({eventMode:eventMode as ManualThesisRule['eventMode']})}><option value="CROSSING">State changes</option><option value="REPEAT">Each confirmed breach</option></Select></div>
      <h2>Observations</h2>{request.observations.map((item,index)=><fieldset className={review.group} key={index}><legend>Observation {index+1}</legend><div className={styles.fields}>
       <Field id={`sample-${index}-id`} label="Observation ID" value={item.id} onChange={id=>sample(index,{id})}/><div className={styles.pair}><Field id={`sample-${index}-metric`} label="Observed metric ID" value={item.metricId} onChange={metricId=>sample(index,{metricId})}/><Field id={`sample-${index}-unit`} label="Observed unit" value={item.unit} onChange={unit=>sample(index,{unit})}/></div>
       <Select id={`sample-${index}-availability`} label="Availability" value={item.availability} onChange={availability=>sample(index,{availability:availability as ManualThesisObservation['availability'],value:availability==='AVAILABLE'?'':null})}>{['AVAILABLE','UNAVAILABLE','UNSUPPORTED'].map(v=><option key={v}>{v}</option>)}</Select>
       {item.availability==='AVAILABLE'&&<Field id={`sample-${index}-value`} label="Observed value" numeric value={item.value??''} onChange={value=>sample(index,{value})}/>}
       <Field id={`sample-${index}-observed`} label="Observation time (UTC)" value={item.observedAt} onChange={observedAt=>sample(index,{observedAt})}/><SourceFields id={`sample-${index}-source`} kind="OBSERVATION" value={item.source} change={source=>sample(index,{source})}/>
       <button className="button secondary" type="button" onClick={()=>edit({...request,observations:request.observations.filter((_,i)=>i!==index)})}>Remove observation {index+1}</button>
      </div></fieldset>)}
      <button className="button secondary" type="button" disabled={request.observations.length>=128} onClick={()=>edit({...request,observations:[...request.observations,nextObservation(request)]})}>Add observation</button>
     </>:<>
      {(['modeled','actual'] as const).map(side=>{const item=request[side];return <fieldset className={review.group} key={side}><legend>{side==='modeled'?'Modeled':'Supplied actual'}</legend><div className={styles.fields}>
       <Field id={`${side}-definition`} label="Metric definition ID" value={item.definitionId} onChange={definitionId=>outcome(side,{definitionId})}/><Field id={`${side}-unit`} label="Unit" value={item.unit} onChange={unit=>outcome(side,{unit})}/><Field id={`${side}-value`} label="Amount" numeric required={item.complete} value={item.value??''} onChange={value=>outcome(side,{value:value||null})}/><Field id={`${side}-start`} label="Horizon start (UTC)" value={item.startAt} onChange={startAt=>outcome(side,{startAt})}/><Field id={`${side}-end`} label="Horizon end (UTC)" value={item.endAt} onChange={endAt=>outcome(side,{endAt})}/>
       <Select id={`${side}-complete`} label="Completeness" value={item.complete?'COMPLETE':'INCOMPLETE'} onChange={value=>outcome(side,{complete:value==='COMPLETE'})}><option value="COMPLETE">Declared complete</option><option value="INCOMPLETE">Incomplete</option></Select><SourceFields id={`${side}-source`} kind={side==='modeled'?'MODELED':'ACTUAL'} value={item.source} change={source=>outcome(side,{source})}/>
      </div></fieldset>})}
      <Select id="outcome-convention" label="Percentage comparison" value={request.percentageConvention} onChange={percentageConvention=>edit({...request,percentageConvention:percentageConvention as ManualOutcomeInput['percentageConvention']})}><option value="ABS_MODELED_NONZERO">Difference / absolute modeled amount</option><option value="NONE">Disabled</option></Select>
     </>}
     <button className="button" type="submit" disabled={disabled}>Review decision</button>
    </fieldset></form>
    <details className={styles.advanced}><summary>Method and privacy</summary><p>Manual hypothetical review only. Sources and supplied outcomes are unverified. Times must use UTC with seconds, for example 2026-01-01T00:00:00Z. Rule replay uses chronological observations, consecutive confirmation, explicit freshness and hysteresis. State changes are local replay events, not delivered alerts or continuous monitoring.</p><p>Outcome differences require identical definitions, units and horizons with declared complete inputs. Percentage error uses the absolute nonzero modeled amount. Missing or incompatible data remain unavailable. No source, actual performance, execution or causal attribution is certified.</p><p>Inputs and history stay in this page, without uploads or automatic storage. Download before leaving; reload clears the session. Private unencrypted files support at most20 revisions and200000 UTF-8 bytes, with model limits. Reopening recalculates every report. Hashing proves neither source authenticity nor ownership or time.</p><p>Keep observation IDs and earlier observations unchanged when adding a revision. Changed rule criteria require the next version. Recording times use this device clock. No account synchronization, background monitoring, emails or wallet actions are included.</p></details>
   </section>
   <section className={styles.results} aria-labelledby="review-result"><h2 id="review-result" ref={resultHeading} tabIndex={-1}>Review result</h2>{evaluation?<>
    <p>Manual hypothetical · {evaluation.result.asOf}</p>
    {evaluation.result.modelId==='manual-thesis-invalidation'?<>
     <div className={styles.headline}><span>Rule state</span><output data-review-state>{states[evaluation.result.current.status]}</output></div><p>{evaluation.result.current.reason.replaceAll('_',' ').toLowerCase()}</p>
     {evaluation.result.current.source&&<p>Source: {evaluation.result.current.source.label}<br/>{evaluation.result.current.source.asOf} · {evaluation.result.current.source.sourceClass.replaceAll('_',' ').toLowerCase()}</p>}
     <div className={review.table} role="region" aria-label="Replay table" tabIndex={0}><table><caption>Chronological replay</caption><thead><tr><th scope="col">Observation</th><th scope="col">State</th><th scope="col">Reason</th><th scope="col">Observed / source time</th></tr></thead><tbody>{evaluation.result.observations.map((row,index)=><tr key={index}><th scope="row">{row.sampleId}</th><td>{states[row.status]}</td><td>{row.reason.replaceAll('_',' ').toLowerCase()}</td><td>{row.observation.observedAt}<br/>{row.observation.source.asOf}</td></tr>)}</tbody></table></div>
     <h3>Replay transitions</h3>{evaluation.result.events.length?<ol>{evaluation.result.events.map((event,index)=><li key={index}>{states[event.to]} · {event.sampleId} · {event.observedAt}</li>)}</ol>:<p>No transitions.</p>}
    </>:<><div className={styles.headline}><span>Comparison</span><output data-review-state>{states[evaluation.result.comparisonStatus]}</output></div><p>{evaluation.result.reason.replaceAll('_',' ').toLowerCase()}</p><table><tbody><tr><th scope="row">Actual minus modeled</th><td data-metric="difference">{amount(evaluation.result.financialMetrics.difference)} {evaluation.result.modeled.unit}</td></tr><tr><th scope="row">Percentage error</th><td data-metric="percentageError">{amount(evaluation.result.financialMetrics.percentageError)}{evaluation.result.financialMetrics.percentageError.value!==null?'%':''}</td></tr></tbody></table><p>Modeled source: {evaluation.result.modeled.source.label}<br/>{evaluation.result.modeled.source.asOf}</p><p>Supplied actual source: {evaluation.result.actual.source.label}<br/>{evaluation.result.actual.source.asOf} · Unverified</p></>}
    {evaluation.reportText&&<button className="button secondary" type="button" disabled={disabled} onClick={()=>{download(evaluation.reportText!,'rivexis-manual-review-v1.json');setNotice('Download requested.')}}>Download review</button>}{evaluation.exportError&&<p role="alert">{evaluation.exportError}</p>}
   </>:<p className={styles.empty}>No review yet.</p>}
   <div className={review.history}><h2>Review history</h2><div className={styles.fields}>
    <Select id="review-decision" label="Decision" value={decision} onChange={value=>{invalidate(false);setDecision(value);setLabel(latest.find(row=>row.decisionId===value)?.label??'')}}><option value="">New decision</option>{latest.map(row=><option value={row.decisionId} key={row.decisionId}>{row.label}</option>)}</Select><Field id="review-label" label="Decision label" required={false} value={label} onChange={value=>{invalidate(false);setLabel(value)}}/>
    <button className="button secondary" type="button" disabled={disabled||!evaluation?.reportText||!label.trim()} onClick={append}>Add revision</button>
    {journal.revisions.length?<><ol className={review.revisions}>{[...journal.revisions].reverse().map(row=><li key={`${row.decisionId}:${row.revision}`}><h3>{row.label}</h3><p>Revision {row.revision} · {row.report.request.modelId==='manual-thesis-invalidation'?'Rules':'Outcome'}<br/>{row.recordedAt}</p><button className="button secondary" type="button" disabled={disabled} onClick={()=>{load(row.report.request);setDecision(row.decisionId);setLabel(row.label)}}>Load revision {row.revision}</button></li>)}</ol><button className="button secondary" type="button" disabled={disabled} onClick={()=>{invalidate(false);job.run({kind:'EXPORT',journal},text=>{download(text,'rivexis-review-journal-v1.json');setNotice('Download requested.')})}}>Download review history</button></>:<p>No revisions yet.</p>}
    <div className={styles.field}><label htmlFor="review-report">Open review report</label><input key={`report-${fileKey}`} id="review-report" type="file" accept=".json,application/json" disabled={disabled} onChange={event=>{void read(event.target.files?.[0]??null,'REPORT')}}/></div><div className={styles.field}><label htmlFor="review-history">{journal.revisions.length?'Replace history from file':'Open review history'}</label><input key={`history-${fileKey}`} id="review-history" type="file" accept=".json,application/json" disabled={disabled} onChange={event=>{void read(event.target.files?.[0]??null,'OPEN')}}/></div>
   </div></div>
   <div className={styles.actions}>{job.status==='RUNNING'&&<button className="button secondary" type="button" onClick={()=>{const canceled=invalidate(false);if(canceled)setEvaluation(null);setNotice(canceled?'Canceled.':'Operation already completed.')}}>Cancel</button>}{job.status==='UNAVAILABLE'&&<button className="button secondary" type="button" onClick={()=>{invalidate();job.restart()}}>Restart review</button>}<button className="button secondary" type="button" disabled={!job.hydrated} onClick={()=>{invalidate();setRequest(blank(mode));setJournal(emptyReviewJournal());setDecision('');setLabel('');setFileKey(n=>n+1);setNotice('Session cleared.')}}>Clear session</button></div>
   {(error||job.error)&&<p role="alert">{error||job.error}</p>}{reading&&<p role="status">Reading file…</p>}{job.status==='STARTING'&&<p role="status">Opening review…</p>}{job.status==='RUNNING'&&<p role="status">Replaying…</p>}{notice&&<p role="status">{notice}</p>}
   </section>
  </div>
 </main>;
}
