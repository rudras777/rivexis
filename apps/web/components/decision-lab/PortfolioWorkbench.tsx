'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {Brand} from '../Brand';
import {Decimal,SYNTHETIC_RETURN_CSV,type ExactMetric,type ManualAction,type PortfolioImpactInput,type PortfolioResearchInput,type ReturnCsvOptions,type ReturnFileImport} from '../../../../packages/decision-lab/index.mjs';
import styles from './workbench.module.css';
import portfolio from './portfolio.module.css';

type Mode='ACCOUNTING'|'RESEARCH';
type Kind='IMPORT'|'CALCULATE'|'EXPORT';
type Request=PortfolioImpactInput|PortfolioResearchInput;
type AssetRow={key:number;id:string;quantity:string;price:string;decimals:string;lockedQuantity:string;collateralQuantity:string;shock:string};
type DebtRow={key:number;id:string;assetId:string;quantity:string;price:string;shock:string};
type Fraction={numerator:string;denominator:string};
type Interval={lower:Fraction;upper:Fraction;exact:boolean};
type Summary={cash:Fraction;availableCash:Fraction;assetValue:Fraction;liabilities:Fraction;grossInvestedExposure:Fraction;netInvestedExposure:Fraction;weights:{id:string;kind:string;value:Fraction;weight:Fraction|null}[]};
type WireResult={modelId:string;status:string;financialMetrics:Record<string,ExactMetric>;baseline?:Summary;proposed?:Summary|null;weights?:{assetId:string;weight:Fraction}[];cashWeight?:Fraction;herfindahl?:Fraction;effectiveCount?:Fraction;risk?:{volatility:Interval;percentageRiskContribution:(Fraction|null)[];componentVolatilityContribution:(Interval|null)[]}|null;warnings?:string[];path?:{failedStep?:{message:string}|null};sampleCount?:number;ratios?:{periodicSharpe:Interval|null;periodicSortino:Interval|null}|null;benchmark?:{beta:Fraction|null;periodicAlpha:Fraction|null;trackingError:Interval|null;informationRatio:Interval|null}|null;panel?:{n:number;periodSeconds:number;gaps:unknown[];series:{assetId:string;source:{label:string;sourceClass:string;asOf:string}}[];covarianceMatrix:(Fraction|null)[][];coverage:{assetId:string;inputRows:number;alignedRows:number;droppedIntervals:unknown[]}[]}};
type Analysis={request:Request;result:WireResult};
type SelectedFile={name:string;bytes:Uint8Array};
type Pending={id:number;kind:Kind;timer:ReturnType<typeof setTimeout>;success:(payload:string)=>void};
const newAsset=(key:number):AssetRow=>({key,id:'',quantity:'',price:'',decimals:'',lockedQuantity:'',collateralQuantity:'',shock:''});
const newDebt=(key:number):DebtRow=>({key,id:`debt-${key}`,assetId:'',quantity:'',price:'',shock:''});
const metricLabels:Record<string,string>={beforeEquity:'Baseline equity',proposedEquity:'Proposed equity',equityChange:'Immediate equity change',baselineStressedEquity:'Baseline after stress',proposedStressedEquity:'Proposed after stress',baselineStressPnl:'Baseline stress P&L',proposedStressPnl:'Proposed stress P&L',actionFees:'Action fees',tradedNotional:'Buy + sell notional',twoSidedTurnover:'Two-sided turnover',arithmeticMean:'Arithmetic period return',sampleVariance:'Sample period variance',cumulativeReturn:'Contiguous cumulative return',maximumDrawdown:'Maximum drawdown',historicalVar:'Historical VaR',historicalEs:'Historical expected shortfall'};
function exact(value:Fraction|null|undefined){
 if(!value)return 'Unavailable';
 if(!/^-?\d{1,1234}$/.test(value.numerator)||!/^\d{1,1234}$/.test(value.denominator))return 'Unavailable';
 const number=new Decimal(BigInt(value.numerator),BigInt(value.denominator)),display=number.toDecimal(12,'half-even');
 if(number.n!==0n&&/^-?0\.0+$/.test(display))return `${number.n<0n?'Negative':'Positive'}; magnitude <0.000000000001`;
 return display.replace(/\.?0+$/,'')||'0';
}
function interval(value:Interval|null|undefined){if(!value)return 'Unavailable';if(value.exact)return exact(value.lower);const bound=(v:Fraction,rounding:'floor'|'ceil')=>new Decimal(BigInt(v.numerator),BigInt(v.denominator)).toDecimal(12,rounding).replace(/\.?0+$/,'')||'0';return `${bound(value.lower,'floor')} … ${bound(value.upper,'ceil')}`}
function Field({id,label,value,onChange,integer=false,text=false,maxLength=75}:{id:string;label:string;value:string;onChange:(value:string)=>void;integer?:boolean;text?:boolean;maxLength?:number}){
 return <div className={styles.field}><label htmlFor={id}>{label.replace(/ — (?:asset|debt) \d+$/,'')}</label><input id={id} aria-label={label} placeholder={id==='portfolio-time'?'YYYY-MM-DDTHH:mm:ssZ':undefined} value={value} onChange={event=>onChange(event.target.value)} required inputMode={text?'text':integer?'numeric':'decimal'} maxLength={maxLength} autoComplete="off"/></div>;
}

export function PortfolioWorkbench(){
 const [mode,setMode]=useState<Mode>('ACCOUNTING'),[hydrated,setHydrated]=useState(false),[workerReady,setWorkerReady]=useState(false),[workerStarting,setWorkerStarting]=useState(true);
 const [baseCurrency,setBaseCurrency]=useState('USD'),[asOf,setAsOf]=useState(''),[cash,setCash]=useState(''),[restrictedCash,setRestrictedCash]=useState('');
 const [assets,setAssets]=useState<AssetRow[]>([newAsset(1)]),[debts,setDebts]=useState<DebtRow[]>([]);
 const [actionKind,setActionKind]=useState('NONE'),[actionAsset,setActionAsset]=useState(''),[actionDebt,setActionDebt]=useState(''),[actionQuantity,setActionQuantity]=useState(''),[actionPrice,setActionPrice]=useState(''),[actionFee,setActionFee]=useState('');
 const [file,setFile]=useState<SelectedFile|null>(null),[fileKey,setFileKey]=useState(0),[reading,setReading]=useState(false),[period,setPeriod]=useState(''),[basis,setBasis]=useState(''),[alignment,setAlignment]=useState('COMMON_INTERVAL_INTERSECTION');
 const [imported,setImported]=useState<ReturnFileImport|null>(null),[weights,setWeights]=useState<{assetId:string;weight:string}[]>([]),[cashWeight,setCashWeight]=useState(''),[cashReturn,setCashReturn]=useState(''),[riskFree,setRiskFree]=useState(''),[mar,setMar]=useState(''),[benchmark,setBenchmark]=useState(''),[confidence,setConfidence]=useState(''),[minimumTail,setMinimumTail]=useState('');
 const [analysis,setAnalysis]=useState<Analysis|null>(null),[running,setRunning]=useState<Kind|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const workerRef=useRef<Worker|null>(null),pending=useRef<Pending|null>(null),bootTimer=useRef<ReturnType<typeof setTimeout>|null>(null),readyRef=useRef(false),mounted=useRef(false),sequence=useRef(0),revision=useRef(0),rowKey=useRef(2),resultHeading=useRef<HTMLHeadingElement>(null);

 function clearBootTimer(){if(bootTimer.current!==null)clearTimeout(bootTimer.current);bootTimer.current=null;}
 function stopWorker(){clearBootTimer();workerRef.current?.terminate();workerRef.current=null;readyRef.current=false;setWorkerReady(false);}
 function bootWorker(){
  if(!mounted.current||workerRef.current)return;
  setWorkerStarting(true);setWorkerReady(false);readyRef.current=false;
  try{
   const worker=new Worker(new URL('./portfolio-worker.ts',import.meta.url),{type:'module'});workerRef.current=worker;
   worker.onmessage=event=>{
    if(!mounted.current||workerRef.current!==worker)return;
    const message=event.data as {id?:number;kind?:string;ok?:boolean;payload?:string;message?:string};
    if(message.kind==='READY'){clearBootTimer();readyRef.current=true;setWorkerReady(true);setWorkerStarting(false);return;}
    const job=pending.current;if(!job||message.id!==job.id||message.kind!==job.kind)return;
    clearTimeout(job.timer);pending.current=null;setRunning(null);
    if(message.ok!==true||typeof message.payload!=='string'||message.payload.length>2000000){setError(typeof message.message==='string'?message.message:'The local worker returned no usable result.');return;}
    try{job.success(message.payload)}catch{setError('The local result could not be read. No successful result or export is assumed.');}
   };
   worker.onerror=event=>{event.preventDefault();if(!mounted.current||workerRef.current!==worker)return;if(pending.current)clearTimeout(pending.current.timer);pending.current=null;setRunning(null);stopWorker();setWorkerStarting(false);setError('The local worker is unavailable. No result is assumed. You can restart it explicitly.');};
   bootTimer.current=setTimeout(()=>{if(workerRef.current===worker&&!readyRef.current){stopWorker();setWorkerStarting(false);setError('The local worker did not load. Reload it when page assets are available.');}},10000);
  }catch{stopWorker();setWorkerStarting(false);setError('This browser could not start the local worker. No result is assumed.');}
 }
 useEffect(()=>{mounted.current=true;setHydrated(true);bootWorker();return()=>{mounted.current=false;revision.current++;if(pending.current)clearTimeout(pending.current.timer);pending.current=null;clearBootTimer();workerRef.current?.terminate();workerRef.current=null;readyRef.current=false;}},[]);
 function invalidate(message='',clearImport=false){
  revision.current++;setAnalysis(null);setError('');setNotice(message);setReading(false);
  if(pending.current){clearTimeout(pending.current.timer);pending.current=null;setRunning(null);stopWorker();bootWorker();}
  if(clearImport){setImported(null);setWeights([]);}
 }
 function run(kind:Kind,payload:Record<string,unknown>,success:(payload:string)=>void){
  if(!workerRef.current||!readyRef.current){setError('The local worker is not ready. No computation or export has run.');return;}
  if(pending.current)return;
  const id=++sequence.current;setError('');setNotice('');setRunning(kind);
  const timer=setTimeout(()=>{if(pending.current?.id!==id)return;pending.current=null;setRunning(null);stopWorker();setWorkerStarting(false);setError('The local job exceeded its 15-second budget and was terminated. No result or export is assumed.');},15000);
  pending.current={id,kind,timer,success};
  try{workerRef.current.postMessage({id,kind,...payload})}catch{clearTimeout(timer);pending.current=null;setRunning(null);setError('The browser could not send this bounded job to its local worker.');}
 }
 const edit=(change:()=>void,clearImport=false)=>{invalidate('',clearImport);change()};
 function editAsset(key:number,field:keyof AssetRow,value:string){edit(()=>setAssets(previous=>previous.map(row=>row.key===key?{...row,[field]:value}:row)))}
 function editDebt(key:number,field:keyof DebtRow,value:string){edit(()=>setDebts(previous=>previous.map(row=>row.key===key?{...row,[field]:value}:row)))}
 function csvOptions():ReturnCsvOptions{
  if(!/^[1-9]\d{0,7}$/.test(period))throw new Error('Declare the fixed period as whole seconds.');
  return {baseCurrency,periodSeconds:Number(period),returnBasis:basis as ReturnCsvOptions['returnBasis'],alignment:alignment as ReturnCsvOptions['alignment']};
 }
 async function chooseFile(next:File|null){
  invalidate('',true);setFile(null);if(!next)return;
  if(!/\.csv$/i.test(next.name)||next.name.length>160||next.size<1||next.size>1048576){setError('Choose a nonempty UTF-8 .csv file up to 1 MiB.');return;}
  const captured=revision.current;setReading(true);
  try{const bytes=new Uint8Array(await next.arrayBuffer());if(captured!==revision.current)return;if(bytes.length!==next.size||bytes.length>1048576)throw new Error('File size changed');setFile({name:next.name,bytes});setNotice('CSV loaded.');}
  catch{if(captured===revision.current)setError('This browser could not read the local file. No upload or result is assumed.');}
  finally{if(captured===revision.current)setReading(false);}
 }
 function inspectFile(){
  invalidate('',true);
  try{if(!file)throw new Error('Choose a return CSV first.');run('IMPORT',{bytes:file.bytes,options:csvOptions()},payload=>{const parsed=JSON.parse(payload) as ReturnFileImport;setImported(parsed);setWeights(parsed.request.series.map(s=>({assetId:s.assetId,weight:''})));setNotice('CSV ready.');});}
  catch(cause){setError(cause instanceof Error?cause.message:'Local import is unavailable.');}
 }
 function example(){
  invalidate('',true);setBaseCurrency('USD');setAsOf('2026-01-05T00:00:00Z');
  if(mode==='ACCOUNTING'){
   setCash('0');setRestrictedCash('0');setDebts([]);setActionKind('NONE');setAssets(['a','b','c'].map((id,i)=>({key:rowKey.current++,id:`manual:example-${id}`,quantity:['50','30','20'][i],price:'1000',decimals:'18',lockedQuantity:'0',collateralQuantity:'0',shock:['-0.2','-0.3','-0.4'][i]})));setNotice('Hypothetical example loaded.');
  }else{
   const bytes=new TextEncoder().encode(SYNTHETIC_RETURN_CSV),options:ReturnCsvOptions={baseCurrency:'USD',periodSeconds:86400,returnBasis:'PRICE_ONLY',alignment:'COMMON_INTERVAL_INTERSECTION'};setFile({name:'synthetic-returns-v1.csv',bytes});setFileKey(key=>key+1);setPeriod('86400');setBasis('PRICE_ONLY');setAlignment('COMMON_INTERVAL_INTERSECTION');setCashWeight('0');setCashReturn('0');setRiskFree('0');setMar('0');setBenchmark('');setConfidence('0.8');setMinimumTail('1');
   run('IMPORT',{bytes,options},payload=>{const parsed=JSON.parse(payload) as ReturnFileImport;setImported(parsed);setWeights(parsed.request.series.map(s=>({assetId:s.assetId,weight:'0.5'})));setNotice('Hypothetical example loaded.');});
  }
 }
 function impactRequest():PortfolioImpactInput{
  const shockMap=new Map<string,string>();
  for(const row of [...assets,...debts]){const id=('assetId' in row?row.assetId:row.id).toLowerCase(),existing=shockMap.get(id);if(existing!==undefined&&Decimal.parse(existing).cmp(Decimal.parse(row.shock))!==0)throw new Error('The same token needs one consistent shock on assets and debts.');shockMap.set(id,row.shock);}
  let actions:ManualAction[]=[];
  if(actionKind==='buy'||actionKind==='sell')actions=[{kind:actionKind,assetId:actionAsset,quantity:actionQuantity,executionPrice:actionPrice,fee:actionFee}];
  if(actionKind==='borrow'||actionKind==='repay')actions=[{kind:actionKind,liabilityId:actionDebt,amount:actionQuantity,fee:actionFee}];
  return {schemaVersion:'1',modelId:'manual-portfolio-impact',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency,asOf,currentState:{schemaVersion:'1',baseCurrency,asOf,cash,restrictedCash,assets:assets.map(row=>{if(!/^(?:0|[1-9]\d?)$/.test(row.decimals)||Number(row.decimals)>36)throw new Error('Declare each asset precision as a whole number from 0 to 36.');return {id:row.id,quantity:row.quantity,price:row.price,decimals:Number(row.decimals),lockedQuantity:row.lockedQuantity,collateralQuantity:row.collateralQuantity};}),liabilities:debts.map(row=>({id:row.id,assetId:row.assetId,quantity:row.quantity,price:row.price}))},actions,shocks:[...shockMap].map(([assetId,fraction])=>({assetId,fraction}))};
 }
 function researchRequest():PortfolioResearchInput{
  if(!imported)throw new Error('Inspect the current return CSV first.');if(!/^[1-9]\d{0,2}$/.test(minimumTail))throw new Error('Declare the minimum effective tail count from 1 to 256.');
  return {schemaVersion:'1',modelId:'manual-portfolio-research',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency,asOf,panel:imported.request,weights,cashWeight,cashReturn,riskFreeReturn:riskFree,minimumAcceptableReturn:mar,benchmarkAssetId:benchmark||null,confidence,minimumTailObservations:Number(minimumTail)};
 }
 function calculate(event:FormEvent<HTMLFormElement>){
  event.preventDefault();invalidate();
  try{const request=mode==='ACCOUNTING'?impactRequest():researchRequest();const submitter=(event.nativeEvent as SubmitEvent).submitter;run('CALCULATE',{request},payload=>{const result=JSON.parse(payload) as WireResult;if(result.modelId!==request.modelId||!result.financialMetrics||typeof result.financialMetrics!=='object')throw new Error('Invalid worker result');setAnalysis({request,result});setNotice('Calculated.');if(submitter&&document.activeElement===submitter)resultHeading.current?.focus({preventScroll:true});});}
  catch(cause){setError(cause instanceof Error?cause.message:'The local calculation is unavailable.');}
 }
 function exportEvidence(){
  if(!analysis)return;const request=analysis.request;const returnFile=request.modelId==='manual-portfolio-research'&&file?{bytes:file.bytes,options:csvOptions()}:undefined;
  run('EXPORT',{request,generatedAt:new Date().toISOString().replace(/\.\d{3}Z$/,'Z'),returnFile},payload=>{const report=JSON.parse(payload) as {requestFingerprint?:string};if(!report.requestFingerprint||!/^[a-f0-9]{64}$/.test(report.requestFingerprint))throw new Error('No fingerprint');const url=URL.createObjectURL(new Blob([payload],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download=`rivexis-portfolio-${report.requestFingerprint.slice(0,12)}.json`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Download requested.');});
 }
 function clear(){invalidate('Cleared.',true);setBaseCurrency('USD');setAlignment('COMMON_INTERVAL_INTERSECTION');setAsOf('');setCash('');setRestrictedCash('');setAssets([newAsset(rowKey.current++)]);setDebts([]);setActionKind('NONE');setActionAsset('');setActionDebt('');setActionQuantity('');setActionPrice('');setActionFee('');setFile(null);setFileKey(key=>key+1);setPeriod('');setBasis('');setWeights([]);setCashWeight('');setCashReturn('');setRiskFree('');setMar('');setBenchmark('');setConfidence('');setMinimumTail('');}
 const result=analysis?.result;
 return <main className={`${styles.page} ${portfolio.workbench}`}>
  <header className={styles.header}><Brand/><nav aria-label="Decision Lab navigation"><Link prefetch={false} href="/decision-lab">Decision Lab</Link><Link prefetch={false} href="/decision-lab/returns">Return CSV</Link><Link prefetch={false} href="/decision-lab/hedge">Hedge comparison</Link><Link prefetch={false} href="/decision-lab/exposure">Hidden exposure</Link><Link prefetch={false} href="/decision-lab/allocation">Allocation</Link><Link prefetch={false} href="/decision-lab/replay">Path replay</Link><Link prefetch={false} href="/decision-lab/sequences">Sequences</Link><Link prefetch={false} href="/decision-lab/bootstrap">Bootstrap</Link></nav></header>
  <section className={styles.intro}><h1>Portfolio Decision Impact</h1><p>Manual portfolio stress and return analysis.</p></section>
  <div className={portfolio.mode} role="group" aria-label="Portfolio workflow"><button type="button" aria-pressed={mode==='ACCOUNTING'} onClick={()=>{invalidate();setMode('ACCOUNTING')}}>Holdings and stress</button><button type="button" aria-pressed={mode==='RESEARCH'} onClick={()=>{invalidate();setMode('RESEARCH')}}>Supplied-return research</button></div>

  {workerStarting&&<p className={styles.caption}>Preparing calculator…</p>}{hydrated&&!workerStarting&&!workerReady&&<button className="button secondary" type="button" onClick={()=>{setError('');bootWorker()}}>Restart calculator</button>}
  <form className={styles.form} method="post" onSubmit={calculate}>
   <fieldset className={styles.fields} disabled={!hydrated} aria-label="Manual portfolio assumptions">
    <div className={styles.actions}><button type="button" className="textButton" disabled={!workerReady||!!running} onClick={example}>Load worked example</button></div>
    <div className={styles.pair}><Field id="portfolio-currency" label="Base currency" value={baseCurrency} maxLength={12} text onChange={value=>edit(()=>setBaseCurrency(value),true)}/><Field id="portfolio-time" label="Assumption timestamp (UTC)" value={asOf} maxLength={20} text onChange={value=>edit(()=>setAsOf(value))}/></div>
    {mode==='ACCOUNTING'?<>
     <div className={styles.pair}><Field id="portfolio-cash" label="Cash balance" value={cash} onChange={value=>edit(()=>setCash(value))}/><Field id="portfolio-restricted" label="Restricted cash" value={restrictedCash} onChange={value=>edit(()=>setRestrictedCash(value))}/></div>
     <section aria-labelledby="portfolio-assets"><h2 id="portfolio-assets">Holdings</h2>{assets.map((row,index)=><div className={portfolio.row} key={row.key}><div className={portfolio.rowHeader}><h3>Asset {index+1}</h3>{<button type="button" aria-label={`Remove asset ${index+1}`} onClick={()=>edit(()=>setAssets(previous=>previous.filter(asset=>asset.key!==row.key)))}>Remove</button>}</div><div className={portfolio.inputs}>
      {([['id','Asset ID'],['quantity','Quantity'],['price','Valuation price'],['decimals','Quantity decimal places'],['lockedQuantity','Locked quantity'],['collateralQuantity','Collateral quantity'],['shock','Price shock fraction']] as const).map(([key,label])=><Field key={key} id={`asset-${row.key}-${key}`} label={`${label} — asset ${index+1}`} value={row[key]} integer={key==='decimals'} text={key==='id'||key==='shock'} onChange={value=>editAsset(row.key,key,value)}/>)}
     </div></div>)}<button className="button secondary" type="button" disabled={assets.length>=16} onClick={()=>edit(()=>setAssets(previous=>[...previous,newAsset(rowKey.current++)]))}>Add holding</button></section>
     <section aria-labelledby="portfolio-debts"><h2 id="portfolio-debts">Liabilities</h2>{debts.map((row,index)=><div className={portfolio.row} key={row.key}><div className={portfolio.rowHeader}><h3>Debt {index+1}</h3><button type="button" aria-label={`Remove debt ${index+1}`} onClick={()=>edit(()=>setDebts(previous=>previous.filter(debt=>debt.key!==row.key)))}>Remove</button></div><div className={portfolio.inputs}>{([['id','Liability ID'],['assetId','Debt asset ID'],['quantity','Debt quantity'],['price','Debt valuation price'],['shock','Debt asset shock fraction']] as const).map(([key,label])=><Field key={key} id={`debt-${row.key}-${key}`} label={`${label} — debt ${index+1}`} value={row[key]} text={key==='id'||key==='assetId'||key==='shock'} onChange={value=>editDebt(row.key,key,value)}/>)}</div></div>)}<button className="button secondary" type="button" disabled={debts.length>=16} onClick={()=>edit(()=>setDebts(previous=>[...previous,newDebt(rowKey.current++)]))}>Add liability</button></section>
     <section aria-labelledby="portfolio-action"><h2 id="portfolio-action">Proposed action</h2><div className={styles.field}><label htmlFor="portfolio-action-kind">Action</label><select id="portfolio-action-kind" className={styles.solverSelect} value={actionKind} onChange={event=>edit(()=>setActionKind(event.target.value))}><option value="NONE">No action</option><option value="buy">Buy</option><option value="sell">Sell</option><option value="borrow">Borrow base currency</option><option value="repay">Repay base-currency debt</option></select></div>{actionKind!=='NONE'&&<div className={portfolio.inputs}>{actionKind==='buy'||actionKind==='sell'?<><Field id="portfolio-action-asset" label="Action asset ID" value={actionAsset} text onChange={value=>edit(()=>setActionAsset(value))}/><Field id="portfolio-action-price" label="Assumed execution price" value={actionPrice} onChange={value=>edit(()=>setActionPrice(value))}/></>:<Field id="portfolio-action-debt" label="Action liability ID" value={actionDebt} text onChange={value=>edit(()=>setActionDebt(value))}/>}<Field id="portfolio-action-quantity" label={actionKind==='buy'||actionKind==='sell'?'Action quantity':'Base-currency principal'} value={actionQuantity} onChange={value=>edit(()=>setActionQuantity(value))}/><Field id="portfolio-action-fee" label="Fixed action fee (base currency)" value={actionFee} onChange={value=>edit(()=>setActionFee(value))}/></div>}</section>
    </>:<>
     <section aria-labelledby="portfolio-return-data"><h2 id="portfolio-return-data">Return data</h2><div className={styles.pair}><Field id="portfolio-period" label="Fixed period (seconds)" value={period} integer onChange={value=>edit(()=>setPeriod(value),true)}/><div className={styles.field}><label htmlFor="portfolio-basis">Supplied return definition</label><select id="portfolio-basis" className={styles.solverSelect} required value={basis} onChange={event=>edit(()=>setBasis(event.target.value),true)}><option value="">Choose a definition</option><option value="PRICE_ONLY">Price-only simple returns</option><option value="TOTAL_RETURN_SUPPLIED">Supplied total simple returns</option></select></div></div>
      <div className={styles.field}><label htmlFor="portfolio-alignment">Interval alignment</label><select id="portfolio-alignment" className={styles.solverSelect} value={alignment} onChange={event=>edit(()=>setAlignment(event.target.value),true)}><option value="COMMON_INTERVAL_INTERSECTION">Common interval intersection</option><option value="EXACT_INTERVAL_MATCH">Exact matching intervals</option></select></div>
      <div className={styles.field}><label htmlFor="portfolio-file">Local return CSV</label><input key={fileKey} id="portfolio-file" type="file" accept=".csv,text/csv" onChange={event=>chooseFile(event.target.files?.[0]??null)}/></div><button className="button secondary" type="button" disabled={!workerReady||!!running||reading||!file} onClick={inspectFile}>Inspect return file</button>

     </section>
     {imported&&<section aria-labelledby="portfolio-allocations"><h2 id="portfolio-allocations">Weights and periodic assumptions</h2><div className={portfolio.inputs}>{weights.map((row,index)=><Field key={row.assetId} id={`portfolio-weight-${index}`} label={`Weight — ${row.assetId}`} value={row.weight} onChange={value=>edit(()=>setWeights(previous=>previous.map((item,i)=>i===index?{...item,weight:value}:item)))}/>)}<Field id="portfolio-cash-weight" label="Cash weight" value={cashWeight} onChange={value=>edit(()=>setCashWeight(value))}/><Field id="portfolio-cash-return" label="Cash return per period" value={cashReturn} text onChange={value=>edit(()=>setCashReturn(value))}/><Field id="portfolio-risk-free" label="Risk-free return per period" value={riskFree} text onChange={value=>edit(()=>setRiskFree(value))}/><Field id="portfolio-mar" label="Minimum acceptable return per period" value={mar} text onChange={value=>edit(()=>setMar(value))}/><Field id="portfolio-confidence" label="Tail confidence fraction" value={confidence} onChange={value=>edit(()=>setConfidence(value))}/><Field id="portfolio-minimum-tail" label="Minimum effective tail observations" value={minimumTail} integer onChange={value=>edit(()=>setMinimumTail(value))}/></div><div className={styles.field}><label htmlFor="portfolio-benchmark">Supplied benchmark</label><select id="portfolio-benchmark" className={styles.solverSelect} value={benchmark} onChange={event=>edit(()=>setBenchmark(event.target.value))}><option value="">No benchmark supplied</option>{imported.request.series.map(s=><option key={s.assetId} value={s.assetId}>{s.assetId}</option>)}</select></div></section>}
    </>}
    <details className={`${styles.advanced} ${portfolio.detailsCopy}`}><summary>Assumptions and data</summary>
     <p>Manual scenarios, without protocol eligibility or execution validation. Fractions use 0.01 for 1%; enter an explicit zero when none is assumed.</p>
     {mode==='ACCOUNTING'?<><p>Collateral is part of holdings. No liability rows means no debt is assumed. Use namespaced asset identifiers, such as manual:asset. Base-currency debt uses currency:{baseCurrency.toLowerCase()}, price 1 and zero shock.</p><p>One immediate action is followed by simultaneous asset and debt shocks. No interest accrual or liquidation assessment.</p></>:<><p>Weights and cash sum to 1. Returns assume costless rebalancing to constant weights each period, without annualization or a forecast. Gaps are not filled; benchmark-only series share the same sample.</p>{file&&<p>{file.name} · {file.bytes.length} bytes</p>}{imported&&<p>{imported.importReport.recordCount} rows · {imported.importReport.alignedRows} common periods. Source declarations are unverified.</p>}<p>CSV: strict UTF-8, up to 1 MiB / 1024 rows, 16 series and 256 rows per series. Headers: assetId,quoteCurrency,startAt,endAt,value,sourceClass,sourceLabel,sourceAsOf. Use UTC timestamps with seconds and Z, and source class SYNTHETIC_TEST or USER_SUPPLIED_UNVERIFIED.</p></>}
     {result?.warnings&&<ul>{result.warnings.map(warning=><li key={warning}>{warning}</li>)}</ul>}
     <p>Inputs stay in this page, without automatic saving or monitoring. Offline use requires loaded page assets. JSON exports contain private, unencrypted inputs. A local hash is not source verification or an audit. Displays round to 12 places; interval bounds round outward and exact fractions remain in the report.</p>
    </details>
    <div className={styles.actions}><button className="button" type="submit" disabled={!workerReady||!!running||reading||mode==='RESEARCH'&&!imported}>Calculate portfolio</button><button className="button secondary" type="button" onClick={clear}>Clear</button>{running&&<button className="button secondary" type="button" onClick={()=>invalidate('Canceled.')}>Cancel</button>}</div>
   </fieldset>
   {error&&<p className={styles.limit} role="alert">{error}</p>}
  </form>
  <div className={portfolio.workerStatus} aria-live="polite">{running&&<p className={portfolio.context}>{running==='IMPORT'?'Reading CSV…':running==='EXPORT'?'Preparing export…':'Calculating…'}</p>}{notice&&<p className={portfolio.context} role="status">{notice}</p>}</div>
  <section className={`${styles.results} ${portfolio.results}`} aria-labelledby="portfolio-results"><h2 id="portfolio-results" ref={resultHeading} tabIndex={-1}>Portfolio comparison</h2>{!result?<p className={styles.empty}>No calculation yet.</p>:<>
   <p className={portfolio.context}>MANUAL HYPOTHETICAL · {result.status} · {analysis.request.baseCurrency} · {analysis.request.asOf}{result.panel&&<> · {result.panel.n} common periods · {result.panel.periodSeconds} seconds per period</>}</p>
   {result.path?.failedStep&&<p className={styles.limit}>Path stopped: {result.path.failedStep.message}. Later actions and proposed outcomes are not assumed.</p>}
   <div className={portfolio.resultGrid}><table className={portfolio.metricTable}><caption>{result.panel?'Returns as fractions; variance as fraction²':`${analysis.request.baseCurrency} · turnover as a fraction of initial equity`}</caption><tbody>{Object.entries(result.financialMetrics).map(([key,metric])=><tr key={key}><th scope="row" title={metric.unit}>{metricLabels[key]??key}</th><td data-metric={key}>{exact(metric.exact)}</td></tr>)}</tbody></table>
    {result.ratios&&<div><h3>Periodic ratios and benchmark</h3><table className={portfolio.metricTable}><caption>Period statistics</caption><tbody><tr><th scope="row">Period volatility</th><td data-ratio="volatility">{interval(result.risk?.volatility)}</td></tr><tr><th scope="row">HHI (including cash)</th><td>{exact(result.herfindahl)}</td></tr><tr><th scope="row">Effective allocation count</th><td>{exact(result.effectiveCount)}</td></tr><tr><th scope="row">Sharpe</th><td data-ratio="sharpe">{interval(result.ratios.periodicSharpe)}</td></tr><tr><th scope="row">Sortino</th><td data-ratio="sortino">{interval(result.ratios.periodicSortino)}</td></tr><tr><th scope="row">Beta</th><td data-ratio="beta">{exact(result.benchmark?.beta)}</td></tr><tr><th scope="row">Periodic alpha</th><td data-ratio="alpha">{exact(result.benchmark?.periodicAlpha)}</td></tr><tr><th scope="row">Tracking error</th><td>{interval(result.benchmark?.trackingError)}</td></tr><tr><th scope="row">Information ratio</th><td>{interval(result.benchmark?.informationRatio)}</td></tr></tbody></table></div>}
   </div>
   {result.proposed&&result.baseline&&<details className={styles.advanced}><summary>Holdings, liabilities and exposure</summary><div className={portfolio.tableWrap} role="region" aria-label="Before and after accounting" tabIndex={0}><table><caption>{analysis.request.baseCurrency}</caption><thead><tr><th scope="col">Measure</th><th scope="col">Baseline</th><th scope="col">Proposed</th></tr></thead><tbody>{([['cash','Cash'],['availableCash','Available cash'],['assetValue','Holdings value'],['liabilities','Liabilities'],['grossInvestedExposure','Gross invested exposure'],['netInvestedExposure','Net invested exposure']] as const).map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{exact(result.baseline![key])}</td><td>{exact(result.proposed![key])}</td></tr>)}</tbody></table></div>{([['Baseline',result.baseline],['Proposed',result.proposed]] as const).map(([label,summary])=><div className={portfolio.tableWrap} role="region" aria-label={`${label} signed weights`} tabIndex={0} key={label}><table><caption>{label} signed equity weights</caption><thead><tr><th scope="col">Position</th><th scope="col">Kind</th><th scope="col">Value</th><th scope="col">Equity weight</th></tr></thead><tbody>{summary.weights.map(row=><tr key={`${row.kind}-${row.id}`}><th scope="row">{row.id}</th><td>{row.kind}</td><td>{exact(row.value)}</td><td>{exact(row.weight)}</td></tr>)}</tbody></table></div>)}</details>}
   {result.weights&&<details className={styles.advanced}><summary>Allocation and risk contributions</summary><div className={portfolio.tableWrap} role="region" aria-label="Portfolio risk contributions" tabIndex={0}><table><caption>Declared weights and common-period covariance risk · cash has constant return</caption><thead><tr><th scope="col">Asset</th><th scope="col">Weight</th><th scope="col">Volatility contribution bounds</th><th scope="col">Risk fraction</th></tr></thead><tbody>{result.weights.map((row,i)=><tr key={row.assetId}><th scope="row">{row.assetId}</th><td>{exact(row.weight)}</td><td>{interval(result.risk?.componentVolatilityContribution[i])}</td><td>{exact(result.risk?.percentageRiskContribution[i])}</td></tr>)}<tr><th scope="row">Cash</th><td>{exact(result.cashWeight)}</td><td>Constant return; zero variance</td><td>{result.risk?.percentageRiskContribution.some(value=>value!==null)?'0':'Unavailable'}</td></tr></tbody></table></div></details>}
   {result.panel&&<details className={styles.advanced}><summary>Coverage and source limits</summary>{result.panel.coverage.map(row=><p key={row.assetId} className={styles.caption}>{row.assetId}: {row.inputRows} input / {row.alignedRows} aligned / {row.droppedIntervals.length} dropped intervals.<br/>{result.panel?.series.find(series=>series.assetId===row.assetId)?.source.label} · {result.panel?.series.find(series=>series.assetId===row.assetId)?.source.sourceClass} · declared as of {result.panel?.series.find(series=>series.assetId===row.assetId)?.source.asOf}</p>)}<p className={styles.caption}>{result.panel.gaps.length} retained gaps. No forward filling or source verification.</p><div className={portfolio.tableWrap} role="region" aria-label="Portfolio covariance matrix" tabIndex={0}><table><caption>Common-period sample covariance · fraction squared</caption><thead><tr><th scope="col">Asset</th>{result.weights?.map(row=><th scope="col" key={row.assetId}>{row.assetId}</th>)}</tr></thead><tbody>{result.panel.covarianceMatrix.map((row,i)=><tr key={i}><th scope="row">{result.weights?.[i].assetId}</th>{row.map((value,j)=><td key={j}>{exact(value)}</td>)}</tr>)}</tbody></table></div></details>}

   <button className="button secondary" type="button" onClick={exportEvidence} disabled={!!running||!workerReady}>Export JSON evidence</button>
  </>}</section>

 </main>;
}
