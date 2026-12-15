'use client';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {Decimal,evaluateState,createStateEvidence,type StateRequest,type StateResult} from '../../../../packages/decision-lab/index.mjs';
import styles from './workbench.module.css';

type Fields={baseCurrency:string;cash:string;restrictedCash:string;assetId:string;quantity:string;price:string;decimals:string;lockedQuantity:string;collateralQuantity:string;debt:string;asOf:string};
const empty:Fields={baseCurrency:'USD',cash:'',restrictedCash:'0',assetId:'manual:asset-1',quantity:'',price:'',decimals:'18',lockedQuantity:'0',collateralQuantity:'0',debt:'',asOf:''};
const utcNow=()=>new Date().toISOString().replace(/\.\d{3}Z$/,'Z');

export function ManualWorkbench(){
 const [fields,setFields]=useState<Fields>(empty),[result,setResult]=useState<StateResult|null>(null),[request,setRequest]=useState<StateRequest|null>(null);
 const [error,setError]=useState(''),[exporting,setExporting]=useState(false),[notice,setNotice]=useState('');
 const [ready,setReady]=useState(false);
 const revision=useRef(0);
 useEffect(()=>{setFields(previous=>({...previous,asOf:utcNow()}));setReady(true)},[]);
 function edit(key:keyof Fields,value:string){revision.current++;setFields(previous=>({...previous,[key]:value}));setResult(null);setRequest(null);setError('');setNotice('Inputs changed. Recalculate to see current results.');}
 function calculate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();revision.current++;setError('');setNotice('');setResult(null);setRequest(null);
  try{
   if(!/^(0|[1-9][0-9]?)$/.test(fields.decimals))throw new Error('Quantity decimal places must be a whole number from 0 to 36.');
   const decimals=Number(fields.decimals);
   const next:StateRequest={schemaVersion:'1',modelId:'manual-state',modelVersion:'0.1.0',baseCurrency:fields.baseCurrency,dataMode:'MANUAL_HYPOTHETICAL',currentState:{schemaVersion:'1',baseCurrency:fields.baseCurrency,asOf:fields.asOf,cash:fields.cash,restrictedCash:fields.restrictedCash,assets:[{id:fields.assetId,quantity:fields.quantity,price:fields.price,decimals,lockedQuantity:fields.lockedQuantity,collateralQuantity:fields.collateralQuantity}],liabilities:[{id:'manual-debt',assetId:`currency:${fields.baseCurrency.toLowerCase()}`,quantity:fields.debt,price:'1'}]}};
   const evaluated=evaluateState(next);setRequest(next);setResult(evaluated);
  }catch(cause){setError(cause instanceof Error?cause.message:'Check the manual assumptions.');}
 }
 async function exportReport(){
  if(!request||!result||exporting)return;const exportedRevision=revision.current;setExporting(true);setError('');
  try{
   const evidence=await createStateEvidence(request,{generatedAt:utcNow()});
   if(revision.current!==exportedRevision)return;
   const blob=new Blob([JSON.stringify({reportSchemaVersion:'1',product:'RIVEXIS — Risk, Value, Execution, Analysis',request,result:evidence},null,2)],{type:'application/json'});
   const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=`rivexis-manual-state-${evidence.requestFingerprint.slice(7,19)}.json`;anchor.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
   setNotice('JSON export requested. Keep the file private; it contains your manual assumptions.');
  }catch(cause){if(revision.current===exportedRevision)setError(cause instanceof Error?cause.message:'The report could not be prepared. No export success is assumed.');}
  finally{setExporting(false)}
 }
 const display=(key:string)=>{const exact=result?.financialMetrics[key]?.exact;return exact?new Decimal(BigInt(exact.numerator),BigInt(exact.denominator)).toDecimal(2,'half-even'):'Undefined'};
 const input=(key:keyof Fields,label:string,hint?:string)=><label className={styles.field}>{label}<input name={key} value={fields[key]} onChange={event=>edit(key,event.target.value)} inputMode={key==='assetId'||key==='asOf'||key==='baseCurrency'?'text':'decimal'} autoComplete="off" required aria-describedby={hint?`hint-${key}`:undefined}/>{hint&&<small id={`hint-${key}`}>{hint}</small>}</label>;
 return <main className={styles.page}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab/pre-trade">Pre-Trade</Link><Link prefetch={false} href="/decision-lab/reverse-risk">Reverse Risk</Link><Link prefetch={false} href="/decision-lab/compare">Compare</Link><Link prefetch={false} href="/decision-lab/portfolio">Portfolio Impact</Link><Link prefetch={false} href="/">Public site</Link><Link prefetch={false} href="/workspace">Existing workspace</Link></nav></header>
  <section className={styles.intro}><p className={styles.eyebrow}>RIVEXIS — Risk, Value, Execution, Analysis</p><h1>Decision Lab</h1><p>What are you evaluating?</p><h2>Portfolio Decision Impact</h2><p>Manual balance-sheet accounting. Calculate assets, debt and equity from your own assumptions.</p></section>
  <nav className={styles.moduleLinks} aria-label="Additional manual analyses"><Link prefetch={false} href="/decision-lab/yield">Yield analysis</Link><Link prefetch={false} href="/decision-lab/exit">Exit analysis</Link><Link prefetch={false} href="/decision-lab/journal">Decision journal</Link></nav>
  <div className={styles.layout}>
   <section aria-labelledby="assumptions-title"><h2 id="assumptions-title">Your assumptions</h2><p className={styles.caption}>Hypothetical inputs · no market feed · no login required</p>
    <form onSubmit={calculate} className={styles.form} method="post">
     <fieldset disabled={!ready} className={styles.fields} aria-label="Manual financial assumptions">
     <div className={styles.pair}>{input('baseCurrency','Base currency','One currency for all values, for example USD. No FX conversion.')}{input('cash','Total cash')}</div>
     {input('assetId','Asset identifier','Use a distinct manual identity, for example manual:btc. This is not a verified token observation.')}
     <div className={styles.pair}>{input('quantity','Asset quantity')}{input('price','Assumed price per unit',`In ${fields.baseCurrency}; enter your own assumption.`)}</div>
     {input('debt','Debt value',`In ${fields.baseCurrency}, including any accrued amounts you assume.`)}
     <details className={styles.advanced}><summary>Restrictions and evidence</summary><div className={styles.form}>
      {input('restrictedCash','Restricted cash')}{input('decimals','Quantity decimal places','Whole number from 0 to 36; a manual precision assumption, not a venue rule.')}
      <div className={styles.pair}>{input('lockedQuantity','Locked asset quantity')}{input('collateralQuantity','Of which collateral quantity')}</div>
      {input('asOf','Valuation timestamp (UTC)','Labels your assumptions; does not establish a live observation. YYYY-MM-DDTHH:mm:ssZ')}
     </div></details>
     {error&&<div className="error" role="alert">{error}</div>}
     <div className={styles.actions}><button className="button" type="submit">Calculate balance sheet</button><button className="ghost" type="button" onClick={()=>{revision.current++;setFields({...empty,asOf:utcNow()});setResult(null);setRequest(null);setError('');setNotice('Manual inputs cleared. No financial inputs were saved.')}}>Clear</button></div>
     </fieldset>
     {!ready&&<p role="status" className={styles.caption}>Preparing local calculator. JavaScript is required; inputs stay disabled until ready.</p>}
    </form>
   </section>
   <section className={styles.results} aria-labelledby="results-title"><h2 id="results-title">Modeled outcome</h2>
    {!result?<p className={styles.empty}>Enter your assumptions and calculate. No result is inferred from missing values.</p>:<>
     <div className={styles.headline}><span>Net equity</span><output aria-label="Modeled net equity">{fields.baseCurrency} {display('equity')}</output></div>
     <table><caption>Manual valuation in {fields.baseCurrency}</caption><tbody>{[['assetValue','Asset value'],['cash','Cash'],['grossAssets','Gross assets, including cash'],['liabilities','Liabilities'],['availableCash','Available cash']].map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{display(key)}</td></tr>)}</tbody></table>
     <p className={styles.caption}>Pledged collateral is part of the existing asset value and is counted once. Available cash excludes the restricted balance.</p>
     <p className={styles.caption}>Assumptions as of {result.inputEvidence.asOf}. Model {result.modelId}@{result.modelVersion}. Exact fractions are retained; this view rounds to two decimals.</p>
     <p className={styles.limit}>No protocol health factor, liquidity assessment, trade recommendation or execution guarantee is implied.</p>
     <button className="ghost" type="button" onClick={()=>void exportReport()} disabled={exporting}>{exporting?'Preparing evidence…':'Export JSON evidence'}</button>
    </>}
    {notice&&<p role="status" className={styles.caption}>{notice}</p>}
   </section>
  </div>
  <footer className={styles.footer}><p>Calculations run locally and work offline after this page has loaded. This tool does not save or transmit your financial inputs. Exports contain your assumptions and are not encrypted backups.</p><p>The site’s existing service-status check is separate from these manual calculations. Other Decision Lab capabilities remain inactive until validated.</p></footer>
 </main>;
}
