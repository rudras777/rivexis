'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {Decimal,evaluatePretrade,createPretradeEvidence,type PretradeInput,type ManualModelResult,type ExactMetric} from '../../../../packages/decision-lab/index.mjs';
import styles from './workbench.module.css';

type Model='manual-spot'|'manual-linear'|'manual-sizing'|'manual-dilution';
type Fields=Record<string,string>;
type Field={key:string;label:string;hint?:string;options?:readonly string[];unknown?:boolean};
const models:readonly Model[]=['manual-spot','manual-linear','manual-sizing','manual-dilution'];
const names:Record<Model,string>={'manual-spot':'Spot trade · one acquired batch','manual-linear':'Linear contract scenario','manual-sizing':'Position sizing','manual-dilution':'Conditional token dilution'};
const utcNow=()=>new Date().toISOString().replace(/\.\d{3}Z$/,'Z');
const empty=():Fields=>({baseCurrency:'USD',assetId:'manual:asset',asOf:'',amountMode:'QUANTITY',riskMode:'FRACTION'});
const examples:Record<Model,Fields>={
 'manual-spot':{quantity:'2',entryPrice:'100',exitPrice:'120',saleQuantity:'2',lotSize:'0.01',availableCash:'1000',entryFeeKind:'RATE',entryFeeCurrency:'QUOTE',entryFeeValue:'0.01',exitFeeKind:'RATE',exitFeeCurrency:'QUOTE',exitFeeValue:'0.01',entryOtherCosts:'0',exitOtherCosts:'0'},
 'manual-linear':{side:'LONG',quantity:'2',multiplier:'1',entryPrice:'100',exitPrice:'110',allocatedEquity:'1000',entryFee:'1',exitFeeRate:'0',fundingPaid:'0',otherCosts:'1'},
 'manual-sizing':{equity:'10000',riskValue:'0.01',side:'LONG',entryPrice:'100',stopPrice:'95',targetPrice:'110',multiplier:'1',fixedCosts:'0',perUnitCosts:'0',lotSize:'1',maxExposure:'100000',availableCapital:'10000',capitalPerUnit:'100'},
 'manual-dilution':{currentCirculatingSupply:'100000000',unlocksIntoCirculation:'25000000',burnsFromCirculation:'0',currentMarketCap:'100000000',futureMarketCap:'100000000',fullyDilutedSupplyKind:'MAXIMUM',fullyDilutedSupply:'200000000',holdings:'100'},
};
const primary:Record<Model,{key:string;label:string}>={'manual-spot':{key:'modeledRealizedPnL',label:'Modeled gain / loss on disposed units'},'manual-linear':{key:'netPnL',label:'Net scenario gain / loss'},'manual-sizing':{key:'quantity',label:'Quantity within the supplied constraints'},'manual-dilution':{key:'futureImpliedPrice',label:'Conditional implied price'}};
const label=(key:string)=>key.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()).replace(/Pn L/g,'P&L').replace(/F D V/g,'FDV');
function display(metric:ExactMetric){
 if(!metric.exact)return 'Undefined';
 let value=new Decimal(BigInt(metric.exact.numerator),BigInt(metric.exact.denominator));
 const percent=metric.unit==='fraction';if(percent)value=value.mul(new Decimal(100n));
 const monetary=!['fraction','multiple','base units','token units'].includes(metric.unit);
 let text=value.toDecimal(percent||metric.unit==='multiple'?6:monetary?8:18,'half-even');
 if(value.n!==0n&&/^-?0\.0+$/.test(text))text=value.toDecimal(18,'half-even');
 if(value.n!==0n&&/^-?0\.0+$/.test(text))return `${value.n<0n?'Negative':'Positive'}; magnitude <0.000000000000000001${percent?'%':''}`;
 if((monetary||percent)&&value.n*100n%value.d===0n)text=value.toDecimal(2);
 else text=text.replace(/\.?0+$/,'');
 return text+(percent?'%':'');
}

export function PretradeWorkbench(){
 const [model,setModel]=useState<Model>('manual-spot'),[fields,setFields]=useState<Fields>(empty),[ready,setReady]=useState(false);
 const [result,setResult]=useState<ManualModelResult|null>(null),[request,setRequest]=useState<PretradeInput|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[exporting,setExporting]=useState(false);
 const revision=useRef(0);
 const outcomeHeading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{setFields(previous=>({...previous,asOf:utcNow()}));setReady(true);return()=>{revision.current++}},[]);
 useEffect(()=>{if(result){outcomeHeading.current?.focus({preventScroll:true});outcomeHeading.current?.scrollIntoView({block:'start',behavior:'instant'})}},[result]);
 function invalidate(message='Inputs changed. Recalculate to see current results.'){revision.current++;setResult(null);setRequest(null);setError('');setNotice(message)}
 function edit(key:string,value:string){invalidate();setFields(previous=>({...previous,[key]:value}))}
 function choice<T extends string>(key:string,values:readonly T[]):T{const value=fields[key];if(!values.includes(value as T))throw new Error(`Choose a valid ${label(key).toLowerCase()}.`);return value as T}
 const money=(key:string)=>fields[`unknown_${key}`]==='1'?null:fields[key];
 function build():PretradeInput{
  const base={schemaVersion:'1' as const,modelVersion:'0.1.0' as const,dataMode:'MANUAL_HYPOTHETICAL' as const,baseCurrency:fields.baseCurrency,assetId:fields.assetId,asOf:fields.asOf};
  if(model==='manual-spot')return {...base,modelId:model,...(choice('amountMode',['QUANTITY','BUDGET'] as const)==='QUANTITY'?{quantity:fields.quantity}:{quoteBudget:fields.quoteBudget}),entryPrice:fields.entryPrice,exitPrice:fields.exitPrice,saleQuantity:fields.saleQuantity,lotSize:fields.lotSize,availableCash:fields.availableCash,entryFee:{kind:choice('entryFeeKind',['FIXED','RATE'] as const),currency:choice('entryFeeCurrency',['BASE','QUOTE'] as const),value:fields.entryFeeValue},exitFee:{kind:choice('exitFeeKind',['FIXED','RATE'] as const),currency:choice('exitFeeCurrency',['BASE','QUOTE'] as const),value:fields.exitFeeValue},entryOtherCosts:money('entryOtherCosts'),exitOtherCosts:money('exitOtherCosts')};
  if(model==='manual-linear')return {...base,modelId:model,side:choice('side',['LONG','SHORT'] as const),quantity:fields.quantity,multiplier:fields.multiplier,entryPrice:fields.entryPrice,exitPrice:fields.exitPrice,allocatedEquity:fields.allocatedEquity,entryFee:fields.entryFee,exitFeeRate:fields.exitFeeRate,fundingPaid:fields.fundingPaid,otherCosts:money('otherCosts')};
  if(model==='manual-sizing')return {...base,modelId:model,equity:fields.equity,...(choice('riskMode',['FRACTION','AMOUNT'] as const)==='FRACTION'?{riskFraction:fields.riskValue}:{riskAmount:fields.riskValue}),side:choice('side',['LONG','SHORT'] as const),entryPrice:fields.entryPrice,stopPrice:fields.stopPrice,targetPrice:fields.targetPrice,multiplier:fields.multiplier,fixedCosts:fields.fixedCosts,perUnitCosts:fields.perUnitCosts,lotSize:fields.lotSize,maxExposure:fields.maxExposure,availableCapital:fields.availableCapital,capitalPerUnit:fields.capitalPerUnit};
  const kind=choice('fullyDilutedSupplyKind',['CURRENT_TOTAL','MAXIMUM','PROJECTED','UNKNOWN'] as const);
  return {...base,modelId:model,currentCirculatingSupply:fields.currentCirculatingSupply,unlocksIntoCirculation:fields.unlocksIntoCirculation,burnsFromCirculation:fields.burnsFromCirculation,currentMarketCap:fields.currentMarketCap,futureMarketCap:fields.futureMarketCap,holdings:fields.holdings,...(kind==='UNKNOWN'?{fullyDilutedSupplyKind:kind,fullyDilutedSupply:null}:{fullyDilutedSupplyKind:kind,fullyDilutedSupply:fields.fullyDilutedSupply})};
 }
 function calculate(event:FormEvent){event.preventDefault();invalidate('');try{const next=build(),computed=evaluatePretrade(next);setRequest(next);setResult(computed)}catch(cause){setError(cause instanceof Error?cause.message:'Check the manual assumptions.')}}
 async function exportReport(){
  if(!request||!result||exporting)return;const captured=revision.current;setExporting(true);setError('');
  try{const evidence=await createPretradeEvidence(request,{generatedAt:utcNow()});if(revision.current!==captured)return;const url=URL.createObjectURL(new Blob([JSON.stringify({reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result:evidence},null,2)],{type:'application/json'}));const anchor=document.createElement('a');anchor.href=url;anchor.download=`rivexis-${model}-${evidence.requestFingerprint.slice(7,19)}.json`;anchor.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('JSON download requested. Keep the file private; it contains your assumptions.')}catch(cause){if(revision.current===captured)setError(cause instanceof Error?cause.message:'Evidence could not be prepared. No export success is assumed.')}finally{setExporting(false)}
 }
 const defs:Field[]=model==='manual-spot'?[
  {key:'amountMode',label:'Acquisition input',options:['QUANTITY','BUDGET']},{key:fields.amountMode==='BUDGET'?'quoteBudget':'quantity',label:fields.amountMode==='BUDGET'?'Quote budget':'Gross acquired quantity'},
  {key:'entryPrice',label:'Assumed executable entry price'},{key:'exitPrice',label:'Assumed executable exit price'},{key:'saleQuantity',label:'Gross quantity to sell'},{key:'lotSize',label:'Assumed gross lot increment',hint:'Manual convention; no venue rule is inferred.'},{key:'availableCash',label:'Available cash'},
  {key:'entryFeeKind',label:'Entry fee basis',options:['FIXED','RATE']},{key:'entryFeeCurrency',label:'Entry fee currency',options:['BASE','QUOTE']},{key:'entryFeeValue',label:'Entry fee amount or fraction',hint:'RATE uses a fraction from 0 to 1; FIXED uses units in the selected currency.'},
  {key:'exitFeeKind',label:'Exit fee basis',options:['FIXED','RATE']},{key:'exitFeeCurrency',label:'Exit fee currency',options:['BASE','QUOTE']},{key:'exitFeeValue',label:'Exit fee amount or fraction'},
  {key:'entryOtherCosts',label:'Other acquisition costs in quote currency',unknown:true},{key:'exitOtherCosts',label:'Other disposal costs in quote currency',unknown:true},
 ]:model==='manual-linear'?[
  {key:'side',label:'Direction',options:['LONG','SHORT']},{key:'quantity',label:'Base quantity'},{key:'multiplier',label:'Contract multiplier'},{key:'entryPrice',label:'Assumed entry price'},{key:'exitPrice',label:'Assumed exit price'},{key:'allocatedEquity',label:'Allocated equity'},
  {key:'entryFee',label:'Fixed entry fee'},{key:'exitFeeRate',label:'Exit fee fraction of exit notional'},{key:'fundingPaid',label:'Net funding paid',hint:'Signed cash amount. Negative means received; this is not an APR.'},{key:'otherCosts',label:'Other explicit costs',unknown:true},
 ]:model==='manual-sizing'?[
  {key:'equity',label:'Account equity'},{key:'riskMode',label:'Loss budget convention',options:['FRACTION','AMOUNT']},{key:'riskValue',label:fields.riskMode==='AMOUNT'?'Loss budget amount':'Loss budget fraction (0–1)'},{key:'side',label:'Direction',options:['LONG','SHORT']},
  {key:'entryPrice',label:'Intended entry price'},{key:'stopPrice',label:'Adverse stop scenario price'},{key:'targetPrice',label:'Favorable target scenario price'},{key:'multiplier',label:'Contract multiplier'},{key:'fixedCosts',label:'Fixed complete-scenario costs'},{key:'perUnitCosts',label:'Complete-scenario costs per unit'},
  {key:'lotSize',label:'Assumed quantity lot increment'},{key:'maxExposure',label:'Maximum gross entry exposure'},{key:'availableCapital',label:'Available capital'},{key:'capitalPerUnit',label:'Total capital required per unit',hint:'Independent supplied requirement; no exchange margin rule is inferred.'},
 ]:[
  {key:'currentCirculatingSupply',label:'Current circulating supply'},{key:'unlocksIntoCirculation',label:'Newly circulating unlocks / emissions',hint:'Exclude units already circulating.'},{key:'burnsFromCirculation',label:'Burns / removals from circulation'},{key:'currentMarketCap',label:'Current assumed market cap'},{key:'futureMarketCap',label:'Future assumed market cap'},
  {key:'fullyDilutedSupplyKind',label:'Diluted supply definition',options:['CURRENT_TOTAL','MAXIMUM','PROJECTED','UNKNOWN']},...(fields.fullyDilutedSupplyKind==='UNKNOWN'?[]:[{key:'fullyDilutedSupply',label:'Defined diluted supply'}]),{key:'holdings',label:'Your assumed holdings'},
 ];
 const field=({key,label:caption,hint,options,unknown}:Field)=><div className={styles.field} key={key}><label htmlFor={`pretrade-${key}`}>{caption}</label>{options?<select id={`pretrade-${key}`} name={key} value={fields[key]??''} required onChange={event=>edit(key,event.target.value)}><option value="">Choose…</option>{options.map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}</select>:<input id={`pretrade-${key}`} name={key} value={fields[key]??''} required disabled={unknown&&fields[`unknown_${key}`]==='1'} maxLength={160} autoComplete="off" inputMode={['baseCurrency','assetId','asOf'].includes(key)?'text':'decimal'} onChange={event=>edit(key,event.target.value)} aria-describedby={hint?`hint-${key}`:undefined}/>} {hint&&<small id={`hint-${key}`}>{hint}</small>}{unknown&&<label className={styles.unknown}><input type="checkbox" name={`unknown_${key}`} aria-label={`${caption} not known`} checked={fields[`unknown_${key}`]==='1'} onChange={event=>edit(`unknown_${key}`,event.target.checked?'1':'0')}/>Not known · exclude and mark result partial</label>}</div>;
 const mainMetric=result?.financialMetrics[primary[model].key];
 return <main className={styles.page}><header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/workspace">Existing workspace</Link></nav></header>
  <section className={styles.intro}><p className={styles.eyebrow}>RIVEXIS — Risk, Value, Execution, Analysis</p><h1>Pre-Trade</h1><p>Evaluate an explicit manual scenario. No live feed or execution.</p></section>
  <div className={styles.layout}><section aria-labelledby="pretrade-assumptions"><h2 id="pretrade-assumptions">Your assumptions</h2><form onSubmit={calculate} method="post" className={styles.form}><fieldset disabled={!ready} className={styles.fields} aria-label="Manual pre-trade assumptions">
   <div className={styles.field}><label htmlFor="pretrade-model">Calculator</label><select id="pretrade-model" name="calculator" value={model} onChange={event=>{const next=event.target.value;if(models.includes(next as Model)){invalidate('Calculator changed. Enter assumptions or load a worked example.');setModel(next as Model);setFields({...empty(),asOf:utcNow()})}}}>{models.map(value=><option key={value} value={value}>{names[value]}</option>)}</select></div>
   <button className="textButton" type="button" onClick={()=>{invalidate('Worked example loaded. These are synthetic assumptions, not market observations.');setFields({...empty(),...examples[model],asOf:utcNow()})}}>Load worked example</button>
   <div className={styles.inputGrid}>{defs.map(field)}</div><details className={styles.advanced}><summary>Currency, identity and assumption time</summary><div className={styles.form}>{field({key:'baseCurrency',label:'Base / quote currency',hint:'All cash and price inputs use this currency. No FX conversion.'})}{field({key:'assetId',label:'Manual asset identity'})}{field({key:'asOf',label:'Assumption timestamp (UTC)',hint:'YYYY-MM-DDTHH:mm:ssZ; not evidence of a live observation.'})}</div></details>
   {error&&<div className="error" role="alert">{error}</div>}<div className={styles.actions}><button className="button" type="submit">Calculate scenario</button><button className="ghost" type="button" onClick={()=>{invalidate('Inputs cleared. No financial assumptions were saved.');setFields({...empty(),asOf:utcNow()})}}>Clear</button></div>
  </fieldset>{!ready&&<p role="status">Preparing local calculator. Inputs remain disabled until JavaScript is ready.</p>}</form></section>
  <section className={`${styles.results} ${styles.pretradeResults}`} aria-labelledby="pretrade-results"><h2 id="pretrade-results" ref={outcomeHeading} tabIndex={-1}>Modeled outcome</h2>{!result?<p className={styles.empty}>Enter your assumptions and calculate. Missing values do not create a result.</p>:<>
   <p className={styles.caption}>{result.dataMode.replaceAll('_',' ')} · {result.status}{'feasibility' in result?` · ${String(result.feasibility)}`:''}</p><div className={styles.headline}><span>{primary[model].label}</span><output aria-label="Primary modeled outcome">{'feasibility' in result&&result.feasibility==='INFEASIBLE'?'No positive quantity':mainMetric?display(mainMetric):'Undefined'}</output><span>{mainMetric?.unit==='fraction'?'percent':mainMetric?.unit}</span></div>
   <table><caption>{names[model]} · manual assumptions</caption><tbody>{Object.entries(result.financialMetrics).filter(([key])=>key!==primary[model].key).map(([key,metric])=><tr key={key}><th scope="row">{label(key)}</th><td>{display(metric)} <small>{metric.unit==='fraction'?'':metric.unit}</small></td></tr>)}</tbody></table>
   <p className={styles.caption}>Model {result.modelId}@{result.modelVersion} · assumptions as of {request?.asOf}. Display: amounts and prices up to 8 decimals, ratios 6, quantities 18; tiny values retain a nonzero indicator. JSON retains exact fractions.</p>
   <details className={styles.advanced}><summary>Method and limitations</summary><p className={styles.caption}>{result.computationMethod}</p><ul className={styles.caption}>{[...result.warnings,...result.excludedConstraints].map((warning,index)=><li key={index}>{warning}</li>)}</ul></details>
   <button className="ghost" type="button" onClick={()=>void exportReport()} disabled={exporting}>{exporting?'Preparing evidence…':'Export JSON evidence'}</button>
  </>}{notice&&<p role="status" className={styles.caption}>{notice}</p>}</section></div>
  <footer className={styles.footer}><p>Local manual calculations. No financial inputs are saved or transmitted. Existing site health checks are separate. JSON exports contain your assumptions and are not encrypted backups.</p><p>Conditional models do not establish protocol eligibility, liquidity, liquidation rules, tax treatment or execution. Other Decision Lab capabilities remain inactive until validated.</p></footer>
 </main>;
}
