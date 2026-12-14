'use client';
import {useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import type {LpYieldInput,RateYieldInput,YieldRateTerms} from '../../../../packages/decision-lab/index.mjs';
import {useManualJob} from './useManualJob';
import {ManualField,ManualChoice,ExpenseFields,ManualMetrics,expenseInputs,percentInput,integerInput,downloadEvidence,type ExpenseLine,type ManualWireResult,type MetricDefinition} from './ManualControls';
import styles from './workbench.module.css';
import portfolio from './portfolio.module.css';
import extended from './extended.module.css';

type Mode='RATE'|'LP';
type Request=RateYieldInput|LpYieldInput;
type Analysis={request:Request;result:ManualWireResult};
const blank={currency:'USD',asOf:'',horizon:'',capital:'',convention:'SIMPLE_ACT_365F',rate:'',frequency:'',unlocked:'',periods:'',aId:'',aQuantity:'',aInitial:'',aFinal:'',bId:'',bQuantity:'',bInitial:'',bFinal:'',feeIncome:'',rewardMode:'',rewardId:'',rewardQuantity:'',rewardUnlocked:'',rewardPrice:''};
type Form=typeof blank;
const rateMetrics:readonly MetricDefinition[]=[{key:'initialCapital',label:'Initial capital'},{key:'grossInterest',label:'Gross interest'},{key:'excludedLockedInterest',label:'Locked interest excluded'},{key:'knownCosts',label:'Known expenses'},{key:'netIncrement',label:'Net income'},{key:'netEndingCapital',label:'Ending capital'},{key:'netReturn',label:'Net return',percent:true}];
const lpMetrics:readonly MetricDefinition[]=[{key:'initialCapital',label:'Initial capital'},{key:'holdBenchmark',label:'Hold value at horizon'},{key:'lpValueBeforeIncome',label:'LP before income'},{key:'impermanentLoss',label:'Loss relative to hold',percent:true},{key:'grossFeeIncome',label:'Fee income'},{key:'unlockedRewardValue',label:'Unlocked rewards'},{key:'excludedLockedRewardValue',label:'Locked rewards excluded'},{key:'knownCosts',label:'Known expenses'},{key:'netLpValue',label:'Net LP value'},{key:'incrementVsHold',label:'Net difference vs hold'},{key:'netReturnVsInitial',label:'Net return vs initial',percent:true}];
const conventions=[['SIMPLE_ACT_365F','Simple interest'],['NOMINAL_APR_DISCRETE','Nominal APR, discrete compounding'],['EFFECTIVE_APY_WHOLE_YEARS','Effective APY, whole years'],['SUPPLIED_PERIOD_RATES','Supplied period rates']] as const;
function requestFrom(mode:Mode,form:Form,costs:ExpenseLine[],reinvest:boolean):Request{
 const common={schemaVersion:'1',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:form.currency,asOf:form.asOf,horizonAt:form.horizon,costs:expenseInputs(costs)} as const;
 if(mode==='LP'){
  if(!['NONE','SPECIFIED'].includes(form.rewardMode))throw new Error('Choose a reward assumption.');
  return {...common,modelId:'manual-lp-yield',assetA:{assetId:form.aId,quantity:form.aQuantity,initialPrice:form.aInitial,terminalPrice:form.aFinal},assetB:{assetId:form.bId,quantity:form.bQuantity,initialPrice:form.bInitial,terminalPrice:form.bFinal},feeIncome:form.feeIncome,reward:form.rewardMode==='NONE'?{assetId:`currency:${form.currency.toLowerCase()}`,quantity:'0',unlockedQuantity:'0',terminalPrice:'1'}:{assetId:form.rewardId,quantity:form.rewardQuantity,unlockedQuantity:form.rewardUnlocked,terminalPrice:form.rewardPrice}};
 }
 const convention=form.convention;
 if(convention!=='SIMPLE_ACT_365F'&&!reinvest)throw new Error('Confirm that compound earnings are available and reinvested.');
 let rate:YieldRateTerms;
 if(convention==='SIMPLE_ACT_365F')rate={convention,annualRate:percentInput(form.rate),reinvestment:'NONE'};
 else if(convention==='NOMINAL_APR_DISCRETE')rate={convention,annualRate:percentInput(form.rate),periodsPerYear:integerInput(form.frequency,'Compounding frequency',1,3650),reinvestment:'AVAILABLE_EARNINGS_REINVESTED'};
 else if(convention==='EFFECTIVE_APY_WHOLE_YEARS')rate={convention,annualYield:percentInput(form.rate),reinvestment:'AVAILABLE_EARNINGS_REINVESTED'};
 else if(convention==='SUPPLIED_PERIOD_RATES'){
  const lines=form.periods.trim()?form.periods.trim().split(/\r?\n/):[];
  if(lines.length>16)throw new Error('Use at most 16 periods.');
  const periods=lines.map(line=>{const fields=line.split(',');if(fields.length!==2)throw new Error('Each period needs duration in seconds and a percentage rate.');return {seconds:integerInput(fields[0].trim(),'Period duration',1,3153600000),rate:percentInput(fields[1].trim())};});
  rate={convention,periods,reinvestment:'AVAILABLE_EARNINGS_REINVESTED'};
 }else throw new Error('Choose a rate convention.');
 return {...common,modelId:'manual-rate-yield',principalValuation:'FLAT_BASE_CURRENCY',rewardDenomination:'BASE_CURRENCY',initialCapital:form.capital,rate,unlockedFraction:percentInput(form.unlocked)};
}
export function YieldWorkbench(){
 const [mode,setMode]=useState<Mode>('RATE'),[form,setForm]=useState<Form>({...blank}),[expenses,setExpenses]=useState<ExpenseLine[]>([{key:1,category:'other',amount:'',unknown:false}]),[reinvest,setReinvest]=useState(false),[analysis,setAnalysis]=useState<Analysis|null>(null),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const keys=useRef(1),heading=useRef<HTMLHeadingElement>(null),job=useManualJob();
 const busy=job.status==='RUNNING',ready=job.status==='IDLE';
 function edit(change:()=>void){job.invalidate();setAnalysis(null);setNotice('');setError('');change();}
 function field(key:keyof Form,label:string,options:{integer?:boolean;text?:boolean;placeholder?:string;ariaLabel?:string}={}){return <ManualField id={`yield-${key}`} label={label} value={form[key]} onChange={value=>edit(()=>setForm(previous=>({...previous,[key]:value})))} {...options}/>;}
 function clear(){edit(()=>{setForm({...blank});setExpenses([{key:++keys.current,category:'other',amount:'',unknown:false}]);setReinvest(false);});setNotice('Cleared.');}
 function example(){edit(()=>{
  if(mode==='RATE'){setForm({...blank,asOf:'2025-01-01T00:00:00Z',horizon:'2025-07-02T12:00:00Z',capital:'10000',rate:'12',unlocked:'100'});setExpenses([{key:++keys.current,category:'other',amount:'150',unknown:false}]);setReinvest(false);}
  else{setForm({...blank,asOf:'2025-01-01T00:00:00Z',horizon:'2026-01-01T00:00:00Z',aId:'manual:token-a',aQuantity:'5',aInitial:'100',aFinal:'200',bId:'manual:token-b',bQuantity:'500',bInitial:'1',bFinal:'1',feeIncome:'60',rewardMode:'NONE'});setExpenses([{key:++keys.current,category:'other',amount:'20',unknown:false}]);}
 });setNotice('Hypothetical example loaded.');}
 function calculate(event:FormEvent<HTMLFormElement>){event.preventDefault();setError('');setNotice('');setAnalysis(null);const submitter=(event.nativeEvent as SubmitEvent).submitter;
  try{const request=requestFrom(mode,form,expenses,reinvest);job.run('CALCULATE',request,payload=>{const result=JSON.parse(payload) as ManualWireResult;if(result.modelId!==request.modelId||!result.financialMetrics)throw new Error('Unexpected result');setAnalysis({request,result});setNotice('Calculated.');if(submitter&&document.activeElement===submitter)heading.current?.focus();});}
  catch(cause){setError(cause instanceof Error?cause.message:'Check the inputs.');}
 }
 function exportReport(){if(!analysis)return;setNotice('');job.run('EXPORT',analysis.request,payload=>{downloadEvidence(payload);setNotice('Download requested.');});}
 const context=analysis?`${analysis.request.modelId==='manual-lp-yield'?`${analysis.request.assetA.assetId} / ${analysis.request.assetB.assetId} · `:''}${analysis.request.baseCurrency} · ${analysis.request.asOf} → ${analysis.request.horizonAt}`:'';
 return <main className={`${styles.page} ${portfolio.workbench} ${extended.workbench}`}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/decision-lab/portfolio">Portfolio</Link></nav></header>
  <div className={styles.intro}><h1>Yield analysis</h1><p>Manual income and LP comparisons.</p></div>
  <div className={portfolio.mode} aria-label="Yield analysis mode">{(['RATE','LP'] as const).map(value=><button type="button" key={value} aria-pressed={mode===value} onClick={()=>edit(()=>setMode(value))}>{value==='RATE'?'Rate income':'LP vs hold'}</button>)}</div>
  <div className={styles.layout}><form onSubmit={calculate} className={styles.form} aria-label="Yield assumptions">
   <fieldset className={styles.fields} disabled={!job.hydrated}>
    <div className={styles.actions}><button className="textButton" type="button" disabled={!ready} onClick={example}>Load worked example</button></div>
    <section aria-labelledby="yield-context"><h2 id="yield-context">Scenario</h2><div className={styles.inputGrid}>{field('currency','Base currency',{text:true})}{field('asOf','Valuation time',{text:true,placeholder:'YYYY-MM-DDTHH:mm:ssZ'})}{field('horizon','Horizon',{text:true,placeholder:'YYYY-MM-DDTHH:mm:ssZ'})}</div></section>
    {mode==='RATE'?<section aria-labelledby="yield-rate-terms"><h2 id="yield-rate-terms">Rate terms</h2><div className={styles.inputGrid}>
     {field('capital','Initial capital')}<ManualChoice id="yield-convention" label="Rate convention" value={form.convention} onChange={value=>edit(()=>setForm(previous=>({...previous,convention:value})))} options={conventions}/>
     {form.convention!=='SUPPLIED_PERIOD_RATES'&&field('rate',form.convention==='EFFECTIVE_APY_WHOLE_YEARS'?'APY (%)':'Annual rate (%)')}
     {form.convention==='NOMINAL_APR_DISCRETE'&&field('frequency','Compounds per year',{integer:true})}
     {field('unlocked','Unlocked earnings (%)')}
    </div>{form.convention==='SUPPLIED_PERIOD_RATES'&&<div className={styles.field}><label htmlFor="yield-periods">Periods (seconds, rate %)</label><textarea id="yield-periods" required maxLength={4000} rows={5} value={form.periods} onChange={event=>edit(()=>setForm(previous=>({...previous,periods:event.target.value})))}/></div>}
    {form.convention!=='SIMPLE_ACT_365F'&&<label className={styles.unknown}><input type="checkbox" checked={reinvest} onChange={event=>edit(()=>setReinvest(event.target.checked))}/>Earnings available and reinvested each period</label>}</section>:
    <><section aria-labelledby="yield-pair"><h2 id="yield-pair">LP positions</h2>{(['a','b'] as const).map((prefix,index)=><div className={portfolio.row} key={prefix}><h3>Asset {index+1}</h3><div className={styles.inputGrid}>{field(`${prefix}Id`,'Asset ID',{ariaLabel:`Asset ID — asset ${index+1}`,text:true})}{field(`${prefix}Quantity`,'Quantity',{ariaLabel:`Quantity — asset ${index+1}`})}{field(`${prefix}Initial`,'Initial price',{ariaLabel:`Initial price — asset ${index+1}`})}{field(`${prefix}Final`,'Horizon price',{ariaLabel:`Horizon price — asset ${index+1}`})}</div></div>)}</section>
     <section aria-labelledby="yield-income"><h2 id="yield-income">Income</h2><div className={styles.inputGrid}>{field('feeIncome','Gross fees earned')}<ManualChoice id="yield-rewards" label="Rewards" value={form.rewardMode} onChange={value=>edit(()=>setForm(previous=>({...previous,rewardMode:value})))} options={[['','Choose rewards'],['NONE','No rewards'],['SPECIFIED','Supplied rewards']]}/>
     {form.rewardMode==='SPECIFIED'&&<>{field('rewardId','Reward asset ID',{text:true})}{field('rewardQuantity','Total reward quantity')}{field('rewardUnlocked','Unlocked reward quantity')}{field('rewardPrice','Reward horizon price')}</>}</div></section></>}
    <ExpenseFields rows={expenses} onChange={value=>edit(()=>setExpenses(value))} nextKey={()=>++keys.current}/>
    <details className={`${styles.advanced} ${portfolio.detailsCopy}`}><summary>Assumptions and data</summary>
     <p>Hypothetical inputs only. Amounts and prices use the declared base currency. No live rates, protocol validation or execution.</p>
     {mode==='RATE'?<p>Principal stays flat in base currency. Rates use elapsed UTC seconds and 365-day years. Compounding requires whole periods and fully unlocked reinvested earnings. Each supplied-period line contains seconds and its percentage return; periods must cover the horizon exactly.</p>:<p>Equal initial values in a 50/50 constant-product LP, with fixed liquidity. Loss relative to hold differs from total return. Supplied fees and unlocked rewards are added separately; locked rewards are excluded. No concentrated-liquidity or annualized model.</p>}
     <p>Enter each applicable expense once. Removing all expenses assumes none. Unknown expenses leave net results unavailable. Values are rounded to 6 decimal places; intervals are rounded outward. Exact fractions remain in exports.</p>
     <p>Inputs stay in this page’s memory. JSON exports contain unencrypted private assumptions; the input hash is not a source or result attestation.</p>
    </details>
    <div className={styles.actions}><button className="button" type="submit" disabled={!ready}>Calculate yield</button><button className="button secondary" type="button" onClick={clear}>Clear</button>{busy&&<button className="button secondary" type="button" onClick={()=>{edit(()=>{});setNotice('Canceled.');}}>Cancel</button>}</div>
   </fieldset>
   {(error||job.error)&&<p role="alert">{error||job.error}</p>}
   <p role="status" className={portfolio.workerStatus}>{job.status==='STARTING'?'Preparing calculator…':busy?'Calculating…':notice}</p>
   {job.status==='UNAVAILABLE'&&<button type="button" className="button secondary" onClick={()=>{setAnalysis(null);setNotice('');job.restart();}}>Restart calculator</button>}
  </form><section className={`${styles.results} ${portfolio.results}`} aria-labelledby="yield-results"><h2 id="yield-results" ref={heading} tabIndex={-1}>Results</h2>
   {analysis?<><p className={portfolio.context}>Hypothetical · Partial coverage<br/>{context}</p><ManualMetrics result={analysis.result} metrics={analysis.request.modelId==='manual-rate-yield'?rateMetrics:lpMetrics}/>{analysis.result.costCompleteness==='UNKNOWN_DECLARED_COSTS'&&<p>Net results unavailable: an expense is unknown.</p>}<div className={styles.actions}><button className="button secondary" type="button" disabled={!ready||!globalThis.crypto?.subtle} onClick={exportReport}>Export JSON evidence</button></div></>:<p className={styles.empty}>No calculation yet.</p>}
  </section></div>
 </main>;
}
