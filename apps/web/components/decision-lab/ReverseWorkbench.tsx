'use client';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {Decimal,evaluateReverseRisk,createReverseEvidence,type ReverseRiskInput,type ManualSolverResult,type ExactMetric} from '../../../../packages/decision-lab/index.mjs';
import styles from './workbench.module.css';

type Model='manual-loss-budget'|'manual-collateral-target';
type Fields=Record<string,string>;
type Field={key:string;label:string;hint?:string;nullable?:boolean};
const utcNow=()=>new Date().toISOString().replace(/\.\d{3}Z$/,'Z');
const empty=():Fields=>({baseCurrency:'USD',assetId:'manual:portfolio',asOf:'',objective:'REPAY_TO_TARGET',allowFullRepayment:'false'});
const examples:Record<Model,Fields>={
 'manual-loss-budget':{capital:'10000',riskFraction:'0.02',adverseShockFraction:'0.10',fixedCosts:'0',variableCostRate:'0',existingStressLoss:'0',existingExposure:'0',maxTotalExposure:'100000',availableCapital:'10000',capitalPerNotional:'1',notionalLot:'1'},
 'manual-collateral-target':{objective:'REPAY_TO_TARGET',weightedCollateral:'8000',debt:'5000',targetHealth:'2',addedCollateralThreshold:'0.8',availableCapital:'10000',fixedActionCost:'0',repaymentLot:'0.01',borrowLot:'0.01',collateralValueLot:'0.01',additionalBorrowCap:'100000',allowFullRepayment:'true'},
};
const lossFields:Field[]=[
 {key:'capital',label:'Account capital'}, {key:'riskFraction',label:'Loss budget fraction',hint:'A fraction, for example 0.02 for 2%.'},
 {key:'adverseShockFraction',label:'Adverse linear shock fraction',hint:'Zero supplies no price-loss bound.'}, {key:'fixedCosts',label:'Fixed costs for positive new exposure'},
 {key:'variableCostRate',label:'Variable costs per unit of notional'}, {key:'existingStressLoss',label:'Existing portfolio stress loss'},
 {key:'existingExposure',label:'Existing gross exposure'}, {key:'maxTotalExposure',label:'Total exposure cap',nullable:true},
 {key:'availableCapital',label:'Available capital',nullable:true}, {key:'capitalPerNotional',label:'Capital required per unit of notional',hint:'An explicit constraint, not an inferred venue margin rule.'},
 {key:'notionalLot',label:'Notional increment',hint:'The candidate is rounded down to this base-currency increment.'},
];
const collateralFields:Field[]=[
 {key:'weightedCollateral',label:'Weighted collateral value',hint:'Sum of collateral value × assumed threshold, in one valuation currency.'},
 {key:'debt',label:'Total debt value'}, {key:'targetHealth',label:'Target illustrative health ratio'},
 {key:'addedCollateralThreshold',label:'Added collateral threshold',hint:'A positive fraction no greater than 1.'},
 {key:'availableCapital',label:'Available action capital'}, {key:'fixedActionCost',label:'Fixed action cost'},
 {key:'repaymentLot',label:'Repayment value increment'}, {key:'borrowLot',label:'Borrow value increment'},
 {key:'collateralValueLot',label:'Added collateral value increment'}, {key:'additionalBorrowCap',label:'Additional borrowing cap',nullable:true},
];
const metricLabel=(key:string)=>key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase());
function display(metric:ExactMetric){
 if(!metric.exact)return 'Undefined';
 const value=new Decimal(BigInt(metric.exact.numerator),BigInt(metric.exact.denominator));
 let text=value.toDecimal(metric.unit==='multiple'?6:8,'half-even');
 if(value.n!==0n&&/^-?0\.0+$/.test(text))text=value.toDecimal(18,'half-even');
 if(value.n!==0n&&/^-?0\.0+$/.test(text))return `${value.n<0n?'Negative':'Positive'}; magnitude <0.000000000000000001`;
 if(metric.unit!=='multiple'&&value.n*100n%value.d===0n)return value.toDecimal(2);
 return text.replace(/\.?0+$/,'');
}

export function ReverseWorkbench(){
 const [model,setModel]=useState<Model>('manual-loss-budget');
 const [fields,setFields]=useState<Fields>(empty),[ready,setReady]=useState(false);
 const [request,setRequest]=useState<ReverseRiskInput|null>(null),[result,setResult]=useState<ManualSolverResult|null>(null);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[exporting,setExporting]=useState(false);
 const revision=useRef(0),outcome=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{setFields(previous=>({...previous,asOf:utcNow()}));setReady(true);return()=>{revision.current++}},[]);
 useEffect(()=>{if(result){outcome.current?.focus({preventScroll:true});outcome.current?.scrollIntoView({block:'start',behavior:'instant'})}},[result]);
 function invalidate(message='Inputs changed. Recalculate to see current results.'){
  revision.current++;setRequest(null);setResult(null);setError('');setNotice(message);
 }
 function edit(key:string,value:string){invalidate();setFields(previous=>({...previous,[key]:value}))}
 function build():ReverseRiskInput{
  const common={schemaVersion:'1' as const,modelVersion:'0.1.0' as const,dataMode:'MANUAL_HYPOTHETICAL' as const,baseCurrency:fields.baseCurrency,assetId:fields.assetId,asOf:fields.asOf};
  const nullable=(key:string)=>fields[`unknown_${key}`]==='true'?null:fields[key];
  if(model==='manual-loss-budget')return {...common,modelId:model,capital:fields.capital,riskFraction:fields.riskFraction,adverseShockFraction:fields.adverseShockFraction,fixedCosts:fields.fixedCosts,variableCostRate:fields.variableCostRate,existingStressLoss:fields.existingStressLoss,existingExposure:fields.existingExposure,maxTotalExposure:nullable('maxTotalExposure'),availableCapital:nullable('availableCapital'),capitalPerNotional:fields.capitalPerNotional,notionalLot:fields.notionalLot};
  const objective=fields.objective;
  if(!['REPAY_TO_TARGET','ADD_COLLATERAL_TO_TARGET','MAX_ADDITIONAL_DEBT'].includes(objective))throw new Error('Choose a supported illustrative objective.');
  return {...common,modelId:model,objective:objective as 'REPAY_TO_TARGET'|'ADD_COLLATERAL_TO_TARGET'|'MAX_ADDITIONAL_DEBT',weightedCollateral:fields.weightedCollateral,debt:fields.debt,targetHealth:fields.targetHealth,addedCollateralThreshold:fields.addedCollateralThreshold,availableCapital:fields.availableCapital,fixedActionCost:fields.fixedActionCost,repaymentLot:fields.repaymentLot,borrowLot:fields.borrowLot,collateralValueLot:fields.collateralValueLot,additionalBorrowCap:nullable('additionalBorrowCap'),allowFullRepayment:fields.allowFullRepayment==='true'};
 }
 function calculate(event:FormEvent){
  event.preventDefault();invalidate('');
  try{const next=build();setResult(evaluateReverseRisk(next));setRequest(next)}
  catch(cause){setError(cause instanceof Error?cause.message:'Check the manual assumptions.')}
 }
 async function exportReport(){
  if(!request||!result||exporting)return;
  const currentRevision=revision.current;setExporting(true);setError('');
  try{
   const evidence=await createReverseEvidence(request,{generatedAt:utcNow()});
   if(revision.current!==currentRevision)return;
   const blob=new Blob([JSON.stringify({reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result:evidence},null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=`rivexis-reverse-risk-${evidence.requestFingerprint.slice(7,19)}.json`;anchor.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   setNotice('JSON download requested. Keep the file private; it contains your assumptions.');
  }catch(cause){if(revision.current===currentRevision)setError(cause instanceof Error?cause.message:'Evidence unavailable; no successful export is assumed.')}
  finally{setExporting(false)}
 }
 function field({key,label,hint,nullable}:Field){
  const unknown=fields[`unknown_${key}`]==='true';
  return <div className={styles.solverField} key={key}><label className={styles.field}><span>{label}</span><input name={key} value={fields[key]??''} onChange={event=>edit(key,event.target.value)} required disabled={unknown} autoComplete="off" inputMode={['baseCurrency','assetId','asOf'].includes(key)?'text':'decimal'} aria-describedby={hint?`hint-${key}`:undefined}/>{hint&&<small id={`hint-${key}`}>{hint}</small>}</label>{nullable&&<label className={styles.solverUnknown}><input type="checkbox" aria-label={`${label} unknown`} checked={unknown} onChange={event=>edit(`unknown_${key}`,String(event.target.checked))}/>Unknown · exclude this constraint</label>}</div>;
 }
 const primaryKey=model==='manual-loss-budget'?'maximumModeledAdditionalNotional':'candidateAmount';
 const primaryLabel=model==='manual-loss-budget'?'Modeled additional notional':fields.objective==='REPAY_TO_TARGET'?'Required repayment value':fields.objective==='ADD_COLLATERAL_TO_TARGET'?'Required added collateral value':'Modeled additional debt value';
 const metric=result?.financialMetrics[primaryKey];
 return <main className={styles.page}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/workspace">Existing workspace</Link></nav></header>
  <section className={styles.intro}><p className={styles.eyebrow}>RIVEXIS — Risk, Value, Execution, Analysis</p><h1>Reverse Risk</h1><p>Explore an explicit manual loss budget or illustrative collateral target.</p></section>
  <div className={styles.layout}><section aria-labelledby="solver-assumptions"><h2 id="solver-assumptions">Your constraints</h2>
   <form method="post" onSubmit={calculate} className={styles.form} onInvalidCapture={event=>{const target=event.target;if(target instanceof HTMLElement){const details=target.closest('details');if(details)details.open=true}}}>
    <fieldset disabled={!ready} className={styles.fields} aria-label="Manual solver assumptions">
     <label className={styles.field}>Solver<select aria-label="Solver" className={styles.solverSelect} value={model} onChange={event=>{invalidate('Solver changed. Enter new assumptions.');setModel(event.target.value as Model);setFields({...empty(),asOf:utcNow()})}}><option value="manual-loss-budget">Linear loss budget</option><option value="manual-collateral-target">Illustrative collateral target</option></select></label>
     <button type="button" className="textButton" onClick={()=>{invalidate('Worked example loaded. Synthetic assumptions, not protocol observations.');setFields({...empty(),...examples[model],asOf:utcNow()})}}>Load worked example</button>
     {model==='manual-collateral-target'&&<label className={styles.field}>Objective<select aria-label="Objective" className={styles.solverSelect} value={fields.objective} onChange={event=>edit('objective',event.target.value)}><option value="REPAY_TO_TARGET">Repay to target</option><option value="ADD_COLLATERAL_TO_TARGET">Add collateral value to target</option><option value="MAX_ADDITIONAL_DEBT">Additional debt within target</option></select></label>}
     <div className={styles.solverGrid}>{(model==='manual-loss-budget'?lossFields:collateralFields).map(field)}</div>
     {model==='manual-collateral-target'&&<label className={styles.solverUnknown}><input type="checkbox" checked={fields.allowFullRepayment==='true'} onChange={event=>edit('allowFullRepayment',String(event.target.checked))}/>Allow an exact full repayment when the declared lot would exceed debt</label>}
     <details className={styles.advanced}><summary>Currency, identity and assumption time</summary><div className={styles.form}>{field({key:'baseCurrency',label:'Valuation currency',hint:'One currency for all values. No FX conversion.'})}{field({key:'assetId',label:'Manual valuation domain identity'})}{field({key:'asOf',label:'Assumption timestamp (UTC)',hint:'YYYY-MM-DDTHH:mm:ssZ. This is not a verified observation time.'})}</div></details>
     {error&&<div role="alert" className="error">{error}</div>}<div className={styles.actions}><button type="submit" className="button">Solve constraints</button><button type="button" className="ghost" onClick={()=>{invalidate('Inputs cleared. No financial assumptions were saved.');setFields({...empty(),asOf:utcNow()})}}>Clear</button></div>
    </fieldset>{!ready&&<p role="status">Preparing local solver. Inputs stay disabled until JavaScript is ready.</p>}
   </form>
  </section><section className={`${styles.results} ${styles.solverResults}`} aria-labelledby="solver-results"><h2 id="solver-results" tabIndex={-1} ref={outcome}>Modeled outcome</h2>
   {!result?<p className={styles.empty}>Enter your constraints and solve. Missing assumptions do not create an answer.</p>:<>
    <p className={styles.caption}>MANUAL HYPOTHETICAL · {result.feasibility} · constraint coverage PARTIAL</p><div className={styles.headline}><span>{primaryLabel}</span><output aria-label="Primary solver outcome">{result.feasibility==='UNDERDETERMINED'?'No finite bound':metric?display(metric):'Undefined'}</output><span>{metric?.unit}</span></div>
    {result.feasibility==='INFEASIBLE'&&<p className={styles.limit}>This candidate does not satisfy the supplied constraints. It is not an actionable solution.</p>}
    <table><caption>Illustrative values in {fields.baseCurrency}; health ratios are multiples</caption><tbody>{Object.entries(result.financialMetrics).filter(([key])=>key!==primaryKey).map(([key,value])=><tr key={key}><th scope="row">{metricLabel(key)}</th><td>{display(value)}<small>{value.unit}</small></td></tr>)}</tbody></table>
    <p className={styles.caption}>Model {result.modelId}@{result.modelVersion} · assumptions as of {request?.asOf}. Exact forward verification, {result.iterations} search iterations. View rounds values to up to 8 decimal places and ratios to 6; JSON retains exact fractions.</p>
    <details className={styles.advanced}><summary>Constraints, method and exclusions</summary><p className={styles.caption}>{result.method}</p><ul className={styles.caption}>{[...result.warnings,...result.excludedConstraints].map((text,index)=><li key={index}>{text}</li>)}</ul></details>
    <button type="button" className="ghost" disabled={exporting} onClick={()=>void exportReport()}>{exporting?'Preparing evidence…':'Export JSON evidence'}</button>
   </>}{notice&&<p role="status" className={styles.caption}>{notice}</p>}
  </section></div>
  <footer className={styles.footer}><p>Local manual calculations. No financial inputs are saved or transmitted. Existing site health checks are separate. Exports contain your assumptions and are not encrypted backups.</p><p>No protocol oracle or blockchain snapshot is validated here. These illustrative results do not establish Aave or Morpho eligibility, liquidation conditions or a safe investment amount.</p></footer>
 </main>;
}
