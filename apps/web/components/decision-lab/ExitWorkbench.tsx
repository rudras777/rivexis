'use client';
import {useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import type {ExitCostsInput,OrderbookExitInput,ConstantProductExitInput} from '../../../../packages/decision-lab/index.mjs';
import {useManualJob} from './useManualJob';
import {ManualField,ExpenseFields,ManualMetrics,expenseInputs,percentInput,integerInput,downloadEvidence,type ExpenseLine,type ManualWireResult,type MetricDefinition} from './ManualControls';
import styles from './workbench.module.css';
import portfolio from './portfolio.module.css';
import extended from './extended.module.css';
type Mode='COSTS'|'BOOK'|'POOL';
type Request=ExitCostsInput|OrderbookExitInput|ConstantProductExitInput;
type Analysis={request:Request;result:ManualWireResult};
const blank={currency:'USD',asOf:'',assetId:'',decimals:'',held:'',locked:'',requested:'',reference:'',fill:'',liquidity:'',cash:'',fee:'',debt:'',settlement:'',sourceLabel:'',sourceAsOf:'',maxAge:'',bids:'',outputId:'',reserveIn:'',reserveOut:''};
type Form=typeof blank;
const costMetrics:readonly MetricDefinition[]=[{key:'assumedFilledQuantity',label:'Assumed fill (asset units)'},{key:'unfilledQuantity',label:'Unfilled (asset units)'},{key:'grossProceeds',label:'Gross proceeds'},{key:'venueFee',label:'Venue fee'},{key:'knownFixedCosts',label:'Known fixed expenses'},{key:'economicExitCost',label:'Economic exit cost'},{key:'economicExitCostBps',label:'Economic cost (bps)'},{key:'netProceedsBeforeDebt',label:'Net before debt'},{key:'plannedDebtSettlement',label:'Debt principal repaid'},{key:'conditionalEndingCash',label:'Conditional ending cash'}];
const bookMetrics:readonly MetricDefinition[]=[{key:'filledQuantity',label:'Visible fill (asset units)'},{key:'unfilledQuantity',label:'Unfilled (asset units)'},{key:'grossProceeds',label:'Gross proceeds'},{key:'vwap',label:'Average price'},{key:'visibleFillFraction',label:'Visible fill',percent:true},{key:'impactVersusBestBid',label:'Impact vs best bid',percent:true}];
const poolMetrics:readonly MetricDefinition[]=[{key:'inputQuantity',label:'Input quantity'},{key:'feeQuantity',label:'Fee (input units)'},{key:'outputQuantity',label:'Output quantity'},{key:'preTradeSpot',label:'Initial price (output/input)'},{key:'averageExecutionPrice',label:'Average price (output/input)'},{key:'feeInclusivePriceImpact',label:'Fee-inclusive impact',percent:true}];
const outcomeLabels:Record<string,string>={NO_VISIBLE_DEPTH:'No visible depth',PARTIAL_VISIBLE_FILL:'Partial visible fill',FULL_VISIBLE_FILL:'Full visible fill',REQUESTED_VISIBLE_FILL:'Requested visible fill',UNKNOWN_ASSUMED_REQUESTED_FILL:'Liquidity unknown; requested fill assumed'};
export function ExitWorkbench(){
 const [mode,setMode]=useState<Mode>('COSTS'),[form,setForm]=useState<Form>({...blank}),[expenses,setExpenses]=useState<ExpenseLine[]>([{key:1,category:'gas',amount:'',unknown:false}]),[unknown,setUnknown]=useState({liquidity:false,fee:false,settlement:false}),[noDepth,setNoDepth]=useState(false),[analysis,setAnalysis]=useState<Analysis|null>(null),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const keys=useRef(1),heading=useRef<HTMLHeadingElement>(null),job=useManualJob(),ready=job.status==='IDLE',busy=job.status==='RUNNING';
 function edit(change:()=>void){job.invalidate();setAnalysis(null);setNotice('');setError('');change();}
 function field(key:keyof Form,label:string,options:{integer?:boolean;text?:boolean;disabled?:boolean;required?:boolean;placeholder?:string;maxLength?:number}={}){return <ManualField id={`exit-${key}`} label={label} value={form[key]} onChange={value=>edit(()=>setForm(previous=>({...previous,[key]:value})))} {...options}/>;}
 function unknownField(key:keyof typeof unknown,formKey:keyof Form,label:string){return <div>{field(formKey,label,{disabled:unknown[key],required:!unknown[key]})}<label className={styles.unknown}><input type="checkbox" aria-label={`Unknown ${label.toLowerCase()}`} checked={unknown[key]} onChange={event=>edit(()=>setUnknown(previous=>({...previous,[key]:event.target.checked})))}/>Unknown</label></div>;}
 function clear(){edit(()=>{setForm({...blank});setExpenses([{key:++keys.current,category:'gas',amount:'',unknown:false}]);setUnknown({liquidity:false,fee:false,settlement:false});setNoDepth(false);});setNotice('Cleared.');}
 function example(){edit(()=>{
  const context={...blank,asOf:'2026-01-01T00:00:00Z',assetId:'manual:token-a',requested:mode==='COSTS'?'10':mode==='BOOK'?'6':'100',sourceLabel:'Hypothetical example',sourceAsOf:'2026-01-01T00:00:00Z',maxAge:'300'};
  setForm(mode==='COSTS'?{...context,decimals:'18',held:'10',locked:'0',reference:'1000',fill:'980',liquidity:'10',cash:'0',fee:'0',debt:'2000',settlement:'2000'}:mode==='BOOK'?{...context,bids:'100,2\n99,3'}:{...context,outputId:'manual:token-b',reserveIn:'1000',reserveOut:'1000',fee:'0.3'});
  setUnknown({liquidity:false,fee:false,settlement:false});setNoDepth(false);setExpenses([{key:++keys.current,category:'exit',amount:'40',unknown:false},{key:++keys.current,category:'gas',amount:'10',unknown:false}]);
 });setNotice('Hypothetical example loaded.');}
 function buildRequest():Request{
  const common={schemaVersion:'1',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:form.currency,asOf:form.asOf} as const;
  if(mode==='COSTS')return {...common,modelId:'manual-exit-costs',assetId:form.assetId,quantityDecimals:integerInput(form.decimals,'Quantity decimals',0,36),heldQuantity:form.held,lockedQuantity:form.locked,requestedQuantity:form.requested,referencePrice:form.reference,assumedFillPrice:form.fill,visibleLiquidityQuantity:unknown.liquidity?null:form.liquidity,availableCash:form.cash,venueFeeFraction:unknown.fee?null:percentInput(form.fee),costs:expenseInputs(expenses),debtUnit:'BASE_CURRENCY',debtOutstanding:form.debt,debtSettlement:unknown.settlement?null:form.settlement};
  const source={sourceLabel:form.sourceLabel,sourceAsOf:form.sourceAsOf,maximumAgeSeconds:integerInput(form.maxAge,'Maximum snapshot age',1,31536000)};
  if(mode==='POOL')return {...common,...source,modelId:'manual-constant-product-exit',inputAssetId:form.assetId,outputAssetId:form.outputId,reserveIn:form.reserveIn,reserveOut:form.reserveOut,inputQuantity:form.requested,feeFraction:percentInput(form.fee)};
  const lines=form.bids.trim()?form.bids.trim().split(/\r?\n/):[];
  if(!noDepth&&lines.length===0)throw new Error('Supply bid levels or choose no visible depth.');
  if(lines.length>128)throw new Error('Use at most 128 bid levels.');
  const bids=noDepth?[]:lines.map(line=>{const fields=line.split(',');if(fields.length!==2)throw new Error('Each bid needs a price and quantity.');return {price:fields[0].trim(),quantity:fields[1].trim()};});
  return {...common,...source,modelId:'manual-orderbook-exit',assetId:form.assetId,requestedQuantity:form.requested,bids};
 }
 function calculate(event:FormEvent<HTMLFormElement>){event.preventDefault();setError('');setNotice('');setAnalysis(null);const submitter=(event.nativeEvent as SubmitEvent).submitter;
  try{const request=buildRequest();job.run('CALCULATE',request,payload=>{const result=JSON.parse(payload) as ManualWireResult;if(result.modelId!==request.modelId||!result.financialMetrics)throw new Error('Unexpected result');setAnalysis({request,result});setNotice('Calculated.');if(submitter&&document.activeElement===submitter)heading.current?.focus();});}
  catch(cause){setError(cause instanceof Error?cause.message:'Check the inputs.');}
 }
 function exportReport(){if(!analysis)return;setNotice('');job.run('EXPORT',analysis.request,payload=>{downloadEvidence(payload);setNotice('Download requested.');});}
 const result=analysis?.result,request=analysis?.request;
 return <main className={`${styles.page} ${portfolio.workbench} ${extended.workbench}`}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/decision-lab/yield">Yield</Link></nav></header>
  <div className={styles.intro}><h1>Exit analysis</h1><p>Manual exit costs and liquidity scenarios.</p></div>
  <div className={portfolio.mode} aria-label="Exit analysis mode">{([['COSTS','Net proceeds'],['BOOK','Order book'],['POOL','Constant-product pool']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={mode===value} onClick={()=>edit(()=>setMode(value))}>{label}</button>)}</div>
  <div className={styles.layout}><form className={styles.form} onSubmit={calculate} aria-label="Exit assumptions"><fieldset className={styles.fields} disabled={!job.hydrated}>
   <div className={styles.actions}><button className="textButton" type="button" disabled={!ready} onClick={example}>Load worked example</button></div>
   <section aria-labelledby="exit-context"><h2 id="exit-context">Scenario</h2><div className={styles.inputGrid}>{field('currency','Base currency',{text:true})}{field('asOf','Valuation time',{text:true,placeholder:'YYYY-MM-DDTHH:mm:ssZ'})}{field('assetId',mode==='POOL'?'Input asset ID':'Asset ID',{text:true,maxLength:160})}{field('requested',mode==='POOL'?'Input quantity':'Requested quantity')}</div></section>
   {mode==='COSTS'?<>
    <section aria-labelledby="exit-inventory"><h2 id="exit-inventory">Inventory and prices</h2><div className={styles.inputGrid}>{field('decimals','Quantity decimals',{integer:true})}{field('held','Held quantity')}{field('locked','Locked quantity')}{field('reference','Reference price')}{field('fill','Assumed fill price')}{unknownField('liquidity','liquidity','Visible liquidity')}</div></section>
    <section aria-labelledby="exit-settlement-terms"><h2 id="exit-settlement-terms">Cash and settlement</h2><div className={styles.inputGrid}>{field('cash','Available cash')}{unknownField('fee','fee','Venue fee (%)')}{field('debt','Outstanding debt')}{unknownField('settlement','settlement','Debt repayment')}</div></section>
    <ExpenseFields rows={expenses} onChange={value=>edit(()=>setExpenses(value))} nextKey={()=>++keys.current}/>
   </>:<>
    <section aria-labelledby="exit-snapshot"><h2 id="exit-snapshot">Supplied snapshot</h2><div className={styles.inputGrid}>{field('sourceLabel','Snapshot label',{text:true,maxLength:160})}{field('sourceAsOf','Snapshot time',{text:true,placeholder:'YYYY-MM-DDTHH:mm:ssZ'})}{field('maxAge','Maximum age (seconds)',{integer:true})}</div></section>
    {mode==='BOOK'?<section aria-labelledby="exit-depth"><h2 id="exit-depth">Bid levels</h2><div className={styles.field}><label htmlFor="exit-bids">Bids (price, quantity)</label><textarea id="exit-bids" rows={6} maxLength={40000} value={form.bids} disabled={noDepth} required={!noDepth} onChange={event=>edit(()=>setForm(previous=>({...previous,bids:event.target.value})))}/></div><label className={styles.unknown}><input type="checkbox" checked={noDepth} onChange={event=>edit(()=>setNoDepth(event.target.checked))}/>No visible depth</label></section>:
    <section aria-labelledby="exit-pool"><h2 id="exit-pool">Pool reserves</h2><div className={styles.inputGrid}>{field('outputId','Output asset ID',{text:true,maxLength:160})}{field('reserveIn','Input reserve')}{field('reserveOut','Output reserve')}{field('fee','Pool fee (%)')}</div></section>}
   </>}
   <details className={`${styles.advanced} ${portfolio.detailsCopy}`}><summary>Assumptions and data</summary>
    <p>Hypothetical inputs only. No live quotes, protocol validation or execution. Exact fractions remain in exports; display uses 6 places, with outward interval rounding.</p>
    {mode==='COSTS'?<p>Prices, cash, debt and expenses use the declared base currency. Enter zero explicitly where absent. Fill price includes price shortfall; do not count it again as an expense. Debt repayment is principal, not a fee. Each expense is deducted once; omitted expenses are assumed absent. Unknown fees, expenses or repayment prevent a complete result. Quantity precision and unlocked inventory are checked; ending cash is conditional on the supplied liquidity and settlement assumptions.</p>:mode==='BOOK'?<p>Supply one price, quantity pair per line, in strictly descending price order. Equal prices must be aggregated. Proceeds use only supplied visible depth; missing depth is not extrapolated. Prices and proceeds use the declared base currency. Fees, inventory restrictions and debt are excluded.</p>:<p>Continuous constant-product math with the supplied fee retained in reserves. Output is denominated in the output token; prices are output units per input unit. Base currency is context only. No fiat conversion, concentrated liquidity, token integer rounding or executable quote.</p>}
    {mode!=='COSTS'&&<p>Freshness compares your valuation and snapshot timestamps against your age limit. It does not establish current market freshness or source authenticity.</p>}
    <p>Inputs stay in this page’s memory. JSON exports contain unencrypted private assumptions; the input hash is not a source or result attestation.</p>
   </details>
   <div className={styles.actions}><button className="button" type="submit" disabled={!ready}>Calculate exit</button><button className="button secondary" type="button" onClick={clear}>Clear</button>{busy&&<button className="button secondary" type="button" onClick={()=>{edit(()=>{});setNotice('Canceled.');}}>Cancel</button>}</div>
  </fieldset>{(error||job.error)&&<p role="alert">{error||job.error}</p>}<p className={portfolio.workerStatus} role="status">{job.status==='STARTING'?'Preparing calculator…':busy?'Calculating…':notice}</p>{job.status==='UNAVAILABLE'&&<button type="button" className="button secondary" onClick={()=>{setAnalysis(null);setNotice('');job.restart();}}>Restart calculator</button>}</form>
  <section className={`${styles.results} ${portfolio.results}`} aria-labelledby="exit-results"><h2 id="exit-results" tabIndex={-1} ref={heading}>Results</h2>
   {result&&request?<><p className={portfolio.context}>Hypothetical · {result.status==='STALE'?'Stale snapshot':result.status==='INFEASIBLE'?'Infeasible':'Partial coverage'}<br/>{request.modelId==='manual-constant-product-exit'?`${request.inputAssetId} → ${request.outputAssetId}`:`${request.assetId} · ${request.baseCurrency}`}<br/>{request.asOf}</p>
    {result.source&&<p className={portfolio.context}>{result.source.sourceLabel} · {result.source.sourceAsOf}<br/>Age {result.source.ageSeconds}s / limit {result.source.maximumAgeSeconds}s</p>}
    {result.status==='STALE'&&<p role="alert">Snapshot exceeds the declared age limit.</p>}
    {(result.liquidityStatus||result.liquidityOutcome)&&<p>{outcomeLabels[result.liquidityStatus??result.liquidityOutcome??'']}</p>}
    {result.inventoryConstraint==='INSUFFICIENT_UNLOCKED_QUANTITY'&&<p role="alert">Requested quantity exceeds unlocked holdings.</p>}
    {result.cashConstraint==='INSUFFICIENT'&&<p role="alert">Insufficient cash for this settlement.</p>}
    <ManualMetrics result={result} metrics={request.modelId==='manual-exit-costs'?costMetrics:request.modelId==='manual-orderbook-exit'?bookMetrics:poolMetrics}/>
    {(result.costCompleteness==='UNKNOWN_DECLARED_COSTS'||result.cashConstraint==='UNKNOWN')&&<p>Net settlement is incomplete: an input is unknown.</p>}
    <div className={styles.actions}><button type="button" className="button secondary" disabled={!ready||!globalThis.crypto?.subtle} onClick={exportReport}>Export JSON evidence</button></div>
   </>:<p className={styles.empty}>No calculation yet.</p>}
  </section></div>
 </main>;
}
