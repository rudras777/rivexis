'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {Decimal,type HedgeComparisonInput,type HedgeComparisonResult,type HedgeMetricKey} from '../../../../packages/decision-lab/index.mjs';
import {ManualField,ManualChoice,ManualMetrics,formatMetric,percentInput,integerInput} from './ManualControls';
import {useHedgeJob} from './useHedgeJob';
import styles from './workbench.module.css';
import layout from './return-research.module.css';
import hedge from './hedge.module.css';

const costLabels={positionCosts:'Common position costs',entryFee:'Hedge entry fee',exitFee:'Hedge exit fee',fundingPaid:'Funding paid (+) / received (−)',borrowCosts:'Hedge borrow costs',rollCosts:'Expiry / roll costs',otherCosts:'Other hedge costs'} as const;
type CostKey=keyof typeof costLabels;
type Form=Omit<HedgeComparisonInput,'maximumAgeSeconds'|'positionReturn'|'hedgeReturn'>&{maximumAgeSeconds:string;positionReturn:string;hedgeReturn:string};
type Evaluation={request:HedgeComparisonInput;result:HedgeComparisonResult;reportText:string|null;exportError:string};
const blank=():Form=>({schemaVersion:'1',modelId:'manual-hedge-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',assetId:'',hedgeAssetId:'',asOf:'',horizonAt:'',sourceLabel:'',sourceAsOf:'',maximumAgeSeconds:'300',positionSide:'LONG',positionNotional:'',positionReturn:'',hedgeSide:'SHORT',hedgeNotional:'',hedgeReturn:'',allocatedMargin:'',initialMarginRequirement:'',availableCash:'',positionCosts:'',entryFee:'',exitFee:'',fundingPaid:'',borrowCosts:'',rollCosts:'',otherCosts:''});
const example=():Form=>({...blank(),assetId:'manual:eth',hedgeAssetId:'manual:eth',asOf:'2026-01-01T00:00:00Z',horizonAt:'2026-02-01T00:00:00Z',sourceLabel:'Manual worked example',sourceAsOf:'2026-01-01T00:00:00Z',positionNotional:'10000',positionReturn:'-10',hedgeNotional:'10000',hedgeReturn:'-8',allocatedMargin:'2000',initialMarginRequirement:'1500',availableCash:'2500',positionCosts:'5',entryFee:'10',exitFee:'10',fundingPaid:'20',borrowCosts:'0',rollCosts:'0',otherCosts:'0'});
function fromInput(input:HedgeComparisonInput):Form{return {...input,maximumAgeSeconds:String(input.maximumAgeSeconds),positionReturn:Decimal.parse(input.positionReturn).mul(new Decimal(100n)).toDecimal(36,'toward-zero').replace(/\.?0+$/,'')||'0',hedgeReturn:Decimal.parse(input.hedgeReturn).mul(new Decimal(100n)).toDecimal(36,'toward-zero').replace(/\.?0+$/,'')||'0'}}
function decimal(result:HedgeComparisonResult,key:HedgeMetricKey){const exact=result.financialMetrics[key].exact;return exact?new Decimal(BigInt(exact.numerator),BigInt(exact.denominator)):null}
function ComparisonChart({result,currency}:{result:HedgeComparisonResult;currency:string}){
 const rows=[{key:'unhedgedNetPnl',label:'Without hedge'},{key:'hedgedNetPnl',label:'With hedge'}] as const;
 const values=rows.map(row=>decimal(result,row.key));
 if(values.some(value=>value===null))return <p>Net comparison unavailable while costs are unknown.</p>;
 const magnitudes=values.map(value=>value!.abs()),maximum=magnitudes.reduce((a,b)=>a.cmp(b)>0?a:b);
 return <figure className={hedge.chart} aria-label={`Net scenario profit or loss in ${currency}`}><figcaption>Net scenario P&amp;L · {currency}</figcaption>{rows.map((row,index)=>{const value=values[index]!,width=maximum.n===0n?0:Number(value.abs().div(maximum).mul(new Decimal(50n)).toDecimal(5,'floor'));return <div className={hedge.chartRow} key={row.key}><div className={hedge.chartLabel}><span>{row.label}</span><output data-metric={row.key}>{formatMetric({modelId:result.modelId,status:result.status,financialMetrics:result.financialMetrics},row.key)}</output></div><div className={hedge.track} aria-hidden="true"><span className={index===1?hedge.hedgedBar:hedge.baseBar} style={{left:`${value.n<0n?50-width:50}%`,width:`${width}%`}}/></div></div>})}</figure>;
}
export function HedgeWorkbench(){
 const job=useHedgeJob(),[form,setForm]=useState<Form>(blank),[evaluation,setEvaluation]=useState<Evaluation|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[reading,setReading]=useState(false);
 const revision=useRef(0),mounted=useRef(true),heading=useRef<HTMLHeadingElement>(null),fileInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;revision.current++}},[]);
 useEffect(()=>{if(evaluation){heading.current?.focus({preventScroll:true});heading.current?.scrollIntoView({block:'start',behavior:'auto'})}},[evaluation]);
 function invalidate(clear=true){revision.current++;const canceled=job.invalidate();if(clear)setEvaluation(null);setReading(false);setError('');setNotice('');return canceled}
 function edit<K extends keyof Form>(key:K,value:Form[K]){invalidate();setForm(current=>({...current,[key]:value}))}
 function load(next:Form){invalidate();setForm(next)}
 const disabled=!job.hydrated||job.status!=='IDLE'||reading;
 function calculate(event:FormEvent){event.preventDefault();if(disabled)return;invalidate();try{const input:HedgeComparisonInput={...form,maximumAgeSeconds:integerInput(form.maximumAgeSeconds,'Maximum source age',1,31536000),positionReturn:percentInput(form.positionReturn),hedgeReturn:percentInput(form.hedgeReturn)};job.run({kind:'EVALUATE',input,generatedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z')},payload=>setEvaluation(JSON.parse(payload) as Evaluation))}catch{setError('Check the return percentages and source-age limit.')}}
 async function read(file:File|null){
  invalidate();if(!file)return;
  if(!/\.json$/i.test(file.name)||file.name.length>160||file.size<1||file.size>200000){setError('Choose a nonempty JSON file up to 200000 bytes.');return}
  const captured=revision.current;setReading(true);
  try{const bytes=await file.arrayBuffer();if(!mounted.current||captured!==revision.current)return;if(bytes.byteLength!==file.size||bytes.byteLength>200000)throw Error('File changed');const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);setReading(false);job.run({kind:'REPORT',text},payload=>{const next=JSON.parse(payload) as Evaluation;setForm(fromInput(next.request));setEvaluation(next);setNotice('Report replayed.')})}catch{if(mounted.current&&captured===revision.current){setReading(false);setError('File unavailable or invalid UTF-8. Choose it again.')}}
 }
 function download(){if(!evaluation?.reportText||disabled)return;const url=URL.createObjectURL(new Blob([evaluation.reportText],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download='rivexis-manual-hedge-v1.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Download requested.')}
 function field(key:keyof Form,label:string,text=false){return <ManualField id={`hedge-${key}`} label={label} text={text} maxLength={text?160:75} value={String(form[key]??'')} onChange={value=>edit(key,value)}/>}
 function nullable(key:CostKey|'initialMarginRequirement',label:string){return <div className={hedge.nullable}><ManualField id={`hedge-${key}`} label={label} value={form[key]??''} disabled={form[key]===null} required={form[key]!==null} onChange={value=>edit(key,value)}/><label className={styles.unknown}><input type="checkbox" checked={form[key]===null} onChange={event=>edit(key,event.target.checked?null:'')} aria-label={`Unknown ${label}`}/>Unknown</label></div>}
 const result=evaluation?.result;
 return <main className={`${styles.page} ${layout.page} ${hedge.page}`}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/decision-lab/portfolio">Portfolio</Link></nav></header>
  <section className={styles.intro}><h1>Hedge comparison</h1></section>
  <div className={layout.workspace}>
   <section aria-labelledby="hedge-inputs"><h2 id="hedge-inputs">Scenario inputs</h2><button className="button secondary" type="button" disabled={!job.hydrated} onClick={()=>load(example())}>Load worked example</button>
    <form className={styles.form} onSubmit={calculate} method="post"><fieldset className={styles.fields} disabled={!job.hydrated}>
     <h3>Position and hedge</h3><div className={styles.pair}>{field('baseCurrency','Settlement currency',true)}{field('assetId','Position asset ID',true)}</div>
     <div className={styles.pair}><ManualChoice id="hedge-positionSide" label="Position side" value={form.positionSide} onChange={value=>edit('positionSide',value as Form['positionSide'])} options={[['LONG','Long'],['SHORT','Short']]}/>{field('positionNotional','Position notional')}</div>
     {field('positionReturn','Position reference-price return (%)')}{field('hedgeAssetId','Hedge reference asset ID',true)}
     <div className={styles.pair}><ManualChoice id="hedge-hedgeSide" label="Hedge side" value={form.hedgeSide} onChange={value=>edit('hedgeSide',value as Form['hedgeSide'])} options={[['LONG','Long'],['SHORT','Short']]}/>{field('hedgeNotional','Hedge notional')}</div>{field('hedgeReturn','Hedge reference-price return (%)')}
     <h3>Cash and costs · {form.baseCurrency||'settlement currency'}</h3>{field('availableCash','Unencumbered cash')}{field('allocatedMargin','Allocated hedge capital, before entry fee')}{nullable('initialMarginRequirement','Declared initial margin requirement')}
     {(Object.keys(costLabels) as CostKey[]).map(key=><div key={key}>{nullable(key,costLabels[key])}</div>)}
     <h3>Source and horizon</h3>{field('asOf','Valuation time (UTC)',true)}{field('horizonAt','Horizon time (UTC)',true)}{field('sourceLabel','Source label',true)}{field('sourceAsOf','Source time (UTC)',true)}{field('maximumAgeSeconds','Maximum source age (seconds)')}
     <button className="button" type="submit" disabled={disabled}>Compare hedge</button>
    </fieldset></form>
    <details className={styles.advanced}><summary>Method and privacy</summary><p>Manual hypothetical linear scenarios, in one settlement currency. Enter UTC times with seconds, such as 2026-01-01T00:00:00Z. Use namespaced asset IDs, such as manual:eth. Returns refer to price changes, independently declared for each instrument; minimum −100%. Negative-price, inverse, quanto and option contracts are unsupported.</p><p>Signed notional × return, less declared costs. Positive funding is paid; negative funding is received. Common position costs apply to both alternatives. Margin allocation is a cash transfer before the entry fee, not an expense. Opening checks compare available cash and post-fee capital with your declared initial requirement.</p><p>Terminal hedge capital is theoretical, before venue liquidation. Maintenance margin, collateral eligibility, cross-margin, executable funding and expiry rolls are unverified. No probability, empirical correlation or optimal sizing is inferred. Different reference assets are never netted as a matched exposure.</p><p>Inputs remain in this page without uploads or automatic storage. Reload clears the session. Downloaded unencrypted reports are replayed on reopening; hashes do not certify a source, time or ownership. No wallet action or continuous monitoring is included.</p></details>
   </section>
   <section className={styles.results} aria-labelledby="hedge-result"><h2 id="hedge-result" ref={heading} tabIndex={-1}>Scenario comparison</h2>{result&&evaluation?<>
    <p>Manual hypothetical · <span data-hedge-status>{result.status==='STALE'?'Stale source':result.status==='INFEASIBLE'?'Declared funding shortfall':'Partial constraints'}</span></p>
    <ComparisonChart result={result} currency={evaluation.request.baseCurrency}/>
    <ManualMetrics result={{modelId:result.modelId,status:result.status,financialMetrics:result.financialMetrics}} metrics={[{key:'incrementalHedgePnl',label:'Incremental hedge P&L'},{key:'scenarioLossReduction',label:'Scenario loss reduction'},{key:'totalHedgeCosts',label:'Total hedge costs'},{key:'notionalCoverage',label:'Notional coverage',percent:true},{key:'returnDifference',label:'Reference-return difference',percent:true}]}/>
    {result.missingCosts.length>0&&<p role="status">Unknown costs: {result.missingCosts.map(key=>costLabels[key as CostKey]).join(', ')}.</p>}
    {result.coverage.relationship==='SAME_DIRECTION'&&<p>Same-direction exposure increases the position.</p>}{result.coverage.overhedged&&<p>Overhedged: opposing notional exceeds the position.</p>}{result.coverage.assetMatch==='CROSS_ASSET'&&<p>Cross-asset hedge: matched exposure is undefined.</p>}
    <h3>Declared opening funding</h3><p data-funding-status>{result.fundingAssessment.status==='DECLARED_SHORTFALL'?'Declared funding shortfall':result.fundingAssessment.status==='UNKNOWN'?'Opening funding unknown':'Declared opening inputs covered'}</p>
    {result.fundingAssessment.failures.length>0&&<ul>{result.fundingAssessment.failures.map(reason=><li key={reason}>{({ALLOCATION_EXCEEDS_AVAILABLE_CASH:'Allocation exceeds available cash.',ENTRY_FEE_EXCEEDS_ALLOCATION:'Entry fee exceeds allocated capital.',INITIAL_MARGIN_SHORTFALL:'Post-fee capital is below declared initial margin.'})[reason]}</li>)}</ul>}
    <ManualMetrics result={{modelId:result.modelId,status:result.status,financialMetrics:result.financialMetrics}} metrics={[{key:'minimumOpeningCash',label:'Minimum opening cash, including entry fee'},{key:'cashAfterAllocation',label:'Cash after allocation'},{key:'initialCapitalAfterEntryFee',label:'Hedge capital after entry fee'},{key:'declaredMarginGap',label:'Declared initial-margin gap'},{key:'theoreticalEndingHedgeAccount',label:'Terminal hedge capital, before venue liquidation'},{key:'theoreticalCapitalDeficit',label:'Theoretical capital deficit'}]}/>
    <p>Venue margin and liquidation are unverified. Results are conditional on the declared horizon and costs.</p>
    <details className={styles.advanced}><summary>Source and assumptions</summary><p>{result.assetId} / {result.hedgeAssetId} · {evaluation.request.baseCurrency}<br/>Valuation: {evaluation.request.asOf}<br/>Horizon: {result.horizonAt}</p><p>Source: {result.source.label}<br/>{result.source.asOf} · {result.source.ageSeconds}s old / {result.source.maximumAgeSeconds}s limit · {result.source.status==='STALE'?'Stale':'Within declared age'}<br/>Manual, unverified.</p><p>All displayed amounts use the settlement currency. Percentage rows use declared notional and reference returns. Full precision is retained in the report.</p></details>
    {evaluation.reportText&&<button className="button secondary" type="button" disabled={disabled} onClick={download}>Download hedge report</button>}{evaluation.exportError&&<p role="alert">{evaluation.exportError}</p>}
   </>:<p className={styles.empty}>No comparison yet.</p>}
    <div className={hedge.files}><label htmlFor="hedge-report">Open hedge report</label><input ref={fileInput} id="hedge-report" type="file" accept=".json,application/json" disabled={disabled} onChange={event=>{const file=event.target.files?.[0]??null;event.target.value='';void read(file)}}/></div>
    <div className={styles.actions}>{job.status==='RUNNING'&&<button className="button secondary" type="button" onClick={()=>{const canceled=invalidate(false);if(canceled)setEvaluation(null);setNotice(canceled?'Canceled.':'Operation already completed.')}}>Cancel</button>}{job.status==='UNAVAILABLE'&&<button className="button secondary" type="button" onClick={()=>{invalidate();job.restart()}}>Restart hedge</button>}<button className="button secondary" type="button" disabled={!job.hydrated} onClick={()=>{load(blank());if(fileInput.current)fileInput.current.value='';setNotice('Session cleared.')}}>Clear session</button></div>
    {(error||job.error)&&<p role="alert">{error||job.error}</p>}{reading&&<p role="status">Reading file…</p>}{job.status==='STARTING'&&<p role="status">Opening analysis…</p>}{job.status==='RUNNING'&&<p role="status">Calculating…</p>}{notice&&<p role="status">{notice}</p>}
   </section>
  </div>
 </main>;
}
