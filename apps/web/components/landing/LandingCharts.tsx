'use client';
import {useState} from 'react';
import {format} from '../../../../supabase/functions/rivexis-api/defi-model.mjs';
import styles from './landing.module.css';
type Point={shock:number;raw:string;label:string};
type Capital={capital:number;repay:string;supply:string};
// Floating-point conversion is only SVG positioning; displayed HF uses the canonical bigint model.
const value=(raw:string)=>Number(BigInt(raw)/1000000000000n)/1000000;
const y=(raw:string)=>220-value(raw)/2*180;
export function FrontierChart({points,selected,baseline,collateralHf}:{points:Capital[];selected:{capital:string;hf:string;raw:string};baseline:string;collateralHf:string}){
 const [strategy,setStrategy]=useState<'repay'|'supply'>('repay');
 const samples=points.filter(point=>[0,750,1500,2100,3000].includes(point.capital));
 return <figure className={styles.chart} aria-label="Illustrative capital versus health factor frontier">
  <div className={styles.heroMetrics}><div><span>Current HF</span><strong>{baseline}</strong></div><div><span>Modeled HF</span><strong className={styles.accent}>{strategy==='repay'?selected.hf:collateralHf}</strong></div></div>
  <div className={styles.chartTop}><span>Health factor / capital</span><div className={styles.tabs} aria-label="Frontier strategy">{(['repay','supply'] as const).map(kind=><button key={kind} type="button" aria-pressed={kind===strategy} onClick={()=>setStrategy(kind)}>{kind==='repay'?'Repay debt':'Add collateral'}</button>)}</div></div>
  <svg viewBox="0 0 520 280" role="img" aria-label={`${strategy==='repay'?'Repay debt':'Add collateral'} modeled health factor over a zero to 3000 dollar budget. ${strategy==='repay'?`Repayment at ${selected.capital} dollars has health factor ${selected.hf}.`:`Adding 3000 dollars collateral has health factor ${collateralHf}, below target.`}`}>
   {[0,1,1.5,2].map(n=>{const py=220-n/2*180;return <g key={n}><line x1="48" x2="505" y1={py} y2={py} className={n===1.5?styles.threshold:styles.grid}/><text x="0" y={py+4}>{n.toFixed(1)}</text></g>})}
   {samples.map((point,i)=><g key={point.capital}><title>{`Capital $${point.capital}: repayment HF ${format(point.repay,18,3)}, collateral HF ${format(point.supply,18,3)}`}</title>{(['repay','supply'] as const).map((kind,j)=><rect key={kind} data-series={kind} data-active={strategy===kind} x={73+i*95+j*20} y={y(point[kind])} width="16" height={220-y(point[kind])} className={styles.groupedBar}/>)}<text x={91+i*95} y="252" textAnchor="middle">${point.capital.toLocaleString('en-US')}</text></g>)}
  </svg><figcaption>Illustrative scenario · selected budget samples · target HF 1.500</figcaption><dl className={styles.inlineFacts}><div><dt>Proposed action</dt><dd>{strategy==='repay'?`Repay ${Number(selected.capital).toLocaleString('en-US')} USDC`:'Supply 1 WETH ($3,000)'}</dd></div><div><dt>Execution</dt><dd>Not simulated</dd></div></dl>
 </figure>;
}
export function SensitivityChart({points,baseline}:{points:Point[];baseline:string}){
 const [index,setIndex]=useState(4),point=points[index];
 return <figure className={styles.chart} aria-label="Illustrative collateral sensitivity">
  <div className={styles.chartTop}><span>Health factor</span><span>Liquidation boundary 1.000</span></div>
  <svg viewBox="0 0 520 270" role="img" aria-label={`Collateral-only shock ${point.shock} percent: health factor ${baseline} to ${point.label}; debt held constant.`}>
   {[0,.5,1,1.5].map(n=>{const py=210-n/1.5*170;return <g key={n}><line x1="48" x2="505" y1={py} y2={py} className={styles.grid}/><text x="0" y={py+4}>{n.toFixed(1)}</text></g>})}
   {points.map((p,i)=>{const top=210-value(p.raw)/1.5*170;return <g key={p.shock}><title>{`${p.shock}% collateral price change: HF ${p.label}`}</title><rect data-active={i===index} x={61+i*64} y={top} width="34" height={210-top} className={styles.groupedBar}/><text x={78+i*64} y="248" textAnchor="middle">{p.shock}%</text></g>})}
   <line x1="48" x2="505" y1={210-170/1.5} y2={210-170/1.5} className={styles.threshold}/>
  </svg><div className={styles.rangeLabel}><label htmlFor="collateral-shock">Collateral price change</label><output htmlFor="collateral-shock">{point.shock}% · HF {point.label}</output></div>
  <input id="collateral-shock" aria-label="Collateral price decrease" type="range" min="0" max="6" step="1" value={index} onChange={e=>setIndex(Number(e.target.value))}/>
  <figcaption>Illustrative scenario · collateral only; debt unchanged.</figcaption>
 </figure>;
}
