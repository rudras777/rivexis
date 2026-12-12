'use client';

import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {Decimal,parseReturnCsvBytes,evaluateAlignedReturns,createReturnFileEvidence,SYNTHETIC_RETURN_CSV,type ReturnCsvOptions,type ReturnFileImport,type AlignedReturnResult} from '../../../../packages/decision-lab/index.mjs';
import styles from './workbench.module.css';
import research from './return-research.module.css';

type Settings={baseCurrency:string;periodSeconds:string;returnBasis:string;alignment:string};
type Selected={name:string;size:number;bytes:Uint8Array};
type Analysis={parsed:ReturnFileImport;result:AlignedReturnResult;bytes:Uint8Array;options:ReturnCsvOptions};
const blank=():Settings=>({baseCurrency:'USD',periodSeconds:'',returnBasis:'',alignment:'COMMON_INTERVAL_INTERSECTION'});
function display(value:Decimal|null){if(value===null)return 'Unavailable';const text=value.toDecimal(12,'half-even');if(value.n!==0n&&/^-?0\.0+$/.test(text))return `${value.n<0n?'Negative':'Positive'}; magnitude <0.000000000001`;return text.replace(/\.?0+$/,'')||'0'}
export function ReturnResearchWorkbench(){
 const [settings,setSettings]=useState<Settings>(blank),[file,setFile]=useState<Selected|null>(null),[analysis,setAnalysis]=useState<Analysis|null>(null);
 const [ready,setReady]=useState(false),[reading,setReading]=useState(false),[exporting,setExporting]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[fileKey,setFileKey]=useState(0);
 const revision=useRef(0),heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{setReady(true);return()=>{revision.current++}},[]);
 function invalidate(message='Inputs changed. Analyze the current file again.'){
  revision.current++;setAnalysis(null);setReading(false);setExporting(false);setError('');setNotice(message);
 }
 function edit(key:keyof Settings,value:string){invalidate();setSettings(previous=>({...previous,[key]:value}));}
 async function choose(next:File|null){
  invalidate('');setFile(null);
  if(!next)return;
  if(!/\.csv$/i.test(next.name)||next.name.length>160||next.size<1||next.size>1048576){setError('Choose a nonempty .csv file up to 1 MiB. Its contents will be validated locally.');return;}
  const captured=revision.current;setReading(true);
  try{
   const bytes=new Uint8Array(await next.arrayBuffer());
   if(captured!==revision.current)return;
   if(bytes.length!==next.size||bytes.length>1048576)throw new Error('File size changed while reading; choose it again.');
   setFile({name:next.name,size:next.size,bytes});setNotice('File loaded into this page locally. Nothing was uploaded. Analyze this snapshot, including offline.');
  }catch{if(captured===revision.current)setError('The browser could not read this local file. No data was uploaded and no result is assumed. Choose it again when local file access is available.');}
  finally{if(captured===revision.current)setReading(false);}
 }
 function example(){invalidate('Synthetic example selected. These are invented test returns, not market history.');setFileKey(value=>value+1);setSettings({baseCurrency:'USD',periodSeconds:'86400',returnBasis:'PRICE_ONLY',alignment:'COMMON_INTERVAL_INTERSECTION'});setFile({name:'synthetic-returns-v1.csv',size:new TextEncoder().encode(SYNTHETIC_RETURN_CSV).length,bytes:new TextEncoder().encode(SYNTHETIC_RETURN_CSV)});}
 function analyze(event:FormEvent<HTMLFormElement>){
  event.preventDefault();invalidate('');const captured=revision.current;
  try{
   if(!file)throw new Error('Choose a return CSV file first.');
   if(!/^[1-9]\d{0,7}$/.test(settings.periodSeconds))throw new Error('Declare the fixed period as whole seconds from 1 to 31536000.');
   const options:ReturnCsvOptions={baseCurrency:settings.baseCurrency,returnBasis:settings.returnBasis as ReturnCsvOptions['returnBasis'],periodSeconds:Number(settings.periodSeconds),alignment:settings.alignment as ReturnCsvOptions['alignment']};
   const bytes=file.bytes;
   const parsed=parseReturnCsvBytes(bytes,options),result=evaluateAlignedReturns(parsed.request);
   if(captured!==revision.current)return;
   setAnalysis({parsed,result,bytes,options});setNotice('Local analysis complete. Source declarations remain unverified.');
   requestAnimationFrame(()=>{if(captured===revision.current){heading.current?.focus({preventScroll:true});heading.current?.scrollIntoView({block:'nearest',behavior:'instant'})}});
  }catch(cause){if(captured===revision.current)setError(cause instanceof Error?cause.message:'Import unavailable. No result is assumed.');}
  finally{if(captured===revision.current)setReading(false);}
 }
 async function exportEvidence(){
  if(!analysis||exporting)return;const captured=revision.current;setExporting(true);setError('');setNotice('');
  try{
   const report=await createReturnFileEvidence(analysis.bytes,analysis.options,{generatedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z')});
   if(captured!==revision.current)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download=`rivexis-return-research-${report.requestFingerprint.slice(0,12)}.json`;anchor.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('JSON download requested. The file contains your private supplied data.');
  }catch(cause){if(captured===revision.current)setError(cause instanceof Error?cause.message:'Evidence unavailable; no successful export is assumed.');}
  finally{if(captured===revision.current)setExporting(false);}
 }
 const result=analysis?.result;
 return <main className={styles.page}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/decision-lab/compare">Compare</Link></nav></header>
  <section className={styles.intro}><p className={styles.eyebrow}>RIVEXIS — Risk, Value, Execution, Analysis</p><h1>Return research</h1><p>Inspect your supplied return series in this browser.</p></section>
  <div className={research.workspace}><section aria-labelledby="return-input-heading"><h2 id="return-input-heading">Data and conventions</h2><form className={styles.form} method="post" onSubmit={analyze}>
   <fieldset className={styles.fields} disabled={!ready} aria-label="Local return import">
    <button className="textButton" type="button" onClick={example}>Load synthetic example</button>
    <div className={styles.pair}><div className={styles.field}><label htmlFor="return-currency">Valuation currency</label><input id="return-currency" name="baseCurrency" value={settings.baseCurrency} maxLength={12} autoComplete="off" required onChange={event=>edit('baseCurrency',event.target.value)}/></div><div className={styles.field}><label htmlFor="return-period">Fixed period (seconds)</label><input id="return-period" name="periodSeconds" value={settings.periodSeconds} inputMode="numeric" maxLength={8} required autoComplete="off" onChange={event=>edit('periodSeconds',event.target.value)} aria-describedby="return-period-hint"/><small id="return-period-hint">Declare the actual interval, e.g. 86400 for fixed UTC daily returns. No annualization.</small></div></div>
    <div className={styles.field}><label htmlFor="return-basis">Supplied return definition</label><select className={styles.solverSelect} id="return-basis" name="returnBasis" value={settings.returnBasis} required onChange={event=>edit('returnBasis',event.target.value)}><option value="">Choose a definition</option><option value="PRICE_ONLY">Price-only simple returns</option><option value="TOTAL_RETURN_SUPPLIED">Supplied total simple returns</option></select></div>
    <div className={styles.field}><label htmlFor="return-alignment">Interval alignment</label><select className={styles.solverSelect} id="return-alignment" name="alignment" value={settings.alignment} onChange={event=>edit('alignment',event.target.value)}><option value="COMMON_INTERVAL_INTERSECTION">Common interval intersection</option><option value="EXACT_INTERVAL_MATCH">Require exact matching intervals</option></select></div>
    <div className={styles.field}><label htmlFor="return-file">Return CSV file</label><input key={fileKey} id="return-file" name="returnFile" type="file" accept=".csv,text/csv" required={!file} onChange={event=>choose(event.target.files?.[0]??null)} aria-describedby="return-file-hint"/><small id="return-file-hint">UTF-8 .csv, up to 1 MiB and 1024 rows. File selection loads an in-memory snapshot; calculations then work offline. Use only data you have permission to analyze.</small>{file&&<small>Selected in memory: {file.name} · {file.size} bytes</small>}</div>
    <details className={styles.advanced}><summary>CSV format and limits</summary><p className={styles.caption}>Headers: assetId, quoteCurrency, startAt, endAt, value, sourceClass, sourceLabel, sourceAsOf. Values are simple-return fractions (0.01 = 1%). UTC timestamps require seconds and Z. Source class is SYNTHETIC_TEST or USER_SUPPLIED_UNVERIFIED. Maximum 16 assets and 256 rows per asset. Missing periods are never filled; source metadata must be consistent.</p></details>
    <div className={styles.actions}><button className="button" type="submit" disabled={reading}>{reading?'Reading locally…':'Analyze returns'}</button><button className="button secondary" type="button" onClick={()=>{invalidate('Cleared. No imported data is retained by this page.');setFile(null);setSettings(blank());setFileKey(value=>value+1)}}>Clear</button></div>
   </fieldset>{error&&<p role="alert" className={styles.limit}>{error}</p>}
  </form></section>
  <section className={`${styles.results} ${research.results}`} aria-labelledby="return-results-heading"><h2 id="return-results-heading" ref={heading} tabIndex={-1}>Common-period estimates</h2>{!result?<p className={styles.empty}>Choose supplied data and conventions, then analyze. No history or return is invented.</p>:<>
   <p className={styles.caption}>MANUAL SUPPLIED DATA · {result.status} · {result.baseCurrency}<br/>{result.n} common periods · {result.periodSeconds} seconds per period · {result.returnBasis}</p>
   <p className={styles.caption}>{result.dateRange?`${result.dateRange.startAt} → ${result.dateRange.endAt}`:'No common date range'}<br/>{analysis.parsed.importReport.recordCount} input rows · {result.gaps.length} retained gaps · {analysis.parsed.importReport.hadLeadingBom?'Leading BOM removed and reported':'No leading BOM'}</p>
   {result.series.map(asset=><section key={asset.assetId} aria-label={`${asset.assetId} estimates`} className={research.asset}><h3>{asset.assetId}</h3><p className={styles.caption}>{asset.source.label}<br/>{asset.source.sourceClass} · as of {asset.source.asOf}</p><table><caption>{asset.assetId} · fractions, no annualization</caption><tbody><tr><th scope="row">Arithmetic mean</th><td data-metric="mean">{display(asset.arithmeticMean)}</td></tr><tr><th scope="row">Sample variance (fraction²)</th><td data-metric="variance">{display(asset.sampleVariance)}</td></tr><tr><th scope="row">Contiguous cumulative return</th><td data-metric="cumulative">{display(asset.cumulativeReturn)}</td></tr></tbody></table>{asset.positiveWealthPath===false&&<p className={styles.limit}>The linked wealth path is not strictly positive.</p>}</section>)}
   <details className={styles.advanced}><summary>Coverage, covariance and method</summary>{result.coverage.map(row=><p className={styles.caption} key={row.assetId}>{row.assetId}: {row.inputRows} input / {row.alignedRows} aligned / {row.droppedIntervals.length} dropped intervals / {row.inputGaps.length} original gaps.</p>)}<div className={research.matrix} role="region" aria-label="Covariance matrix" tabIndex={0}><table><caption>Sample covariance · fraction² · common periods only</caption><thead><tr><th scope="col">Asset</th>{result.series.map(asset=><th scope="col" key={asset.assetId}>{asset.assetId}</th>)}</tr></thead><tbody>{result.covarianceMatrix.map((row,index)=><tr key={result.series[index].assetId}><th scope="row">{result.series[index].assetId}</th>{row.map((value,column)=><td key={result.series[column].assetId}>{display(value)}</td>)}</tr>)}</tbody></table></div><p className={styles.caption}>{result.method}</p><ul className={styles.caption}>{result.warnings.map(text=><li key={text}>{text}</li>)}</ul></details>
   <button className="button secondary" type="button" onClick={exportEvidence} disabled={exporting}>{exporting?'Preparing evidence…':'Export JSON evidence'}</button>
  </>}{notice&&<p role="status" className={styles.caption}>{notice}</p>}</section></div>
  <footer className={styles.footer}>Files and calculations stay in this page; no upload or saved history. New file access depends on browser support and permissions; read failures produce no estimates. Exported data are private and unencrypted. Local hashes bind inputs, not source truth. This worksheet does not reconstruct portfolio NAV, verify adjustments or provide annualized ratios or actual performance.</footer>
 </main>;
}
