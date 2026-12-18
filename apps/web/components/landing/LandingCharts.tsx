'use client';
import {useState} from 'react';
import styles from './landing.module.css';
type Point={shock:number;raw:string;label:string};
type Capital={capital:number;repay:string;supply:string};
// Floating-point conversion is only SVG positioning; displayed HF uses the canonical bigint model.
const value=(raw:string)=>Number(BigInt(raw)/1000000000000n)/1000000;
const y=(raw:string)=>220-(value(raw)-.8)/1.1*180;
export function FrontierChart({points,selected,baseline,collateralHf}:{points:Capital[];selected:{capital:string;hf:string;raw:string};baseline:string;collateralHf:string}){
 const [strategy,setStrategy]=useState<'repay'|'supply'>('repay');
 return <figure className={styles.chart} aria-label="Illustrative capital versus health factor frontier">
  <div className={styles.heroMetrics}><div><span>Current HF</span><strong>{baseline}</strong></div><div><span>Modeled HF</span><strong className={styles.accent}>{strategy==='repay'?selected.hf:collateralHf}</strong></div></div>
  <div className={styles.chartTop}><span>Health factor / capital</span><div className={styles.tabs} aria-label="Frontier strategy">{(['repay','supply'] as const).map(kind=><button key={kind} type="button" aria-pressed={kind===strategy} onClick={()=>setStrategy(kind)}>{kind==='repay'?'Repay debt':'Add collateral'}</button>)}</div></div>
  <svg viewBox="0 0 520 280" role="img" aria-label={`${strategy==='repay'?'Repay debt':'Add collateral'} modeled health factor over a zero to 3000 dollar budget. ${strategy==='repay'?`Repayment at ${selected.capital} dollars has health factor ${selected.hf}.`:`Adding 3000 dollars collateral has health factor ${collateralHf}, below target.`}`}>
   {[1,1.5].map(n=>{const py=220-(n-.8)/1.1*180;return <g key={n}><line x1="48" x2="500" y1={py} y2={py} className={styles.grid}/><text x="0" y={py+4}>{n.toFixed(1)}</text></g>})}
   <text x="48" y="262">$0</text><text x="240" y="262">$1,500</text><text x="450" y="262">$3,000</text>
   <polyline points={points.map(p=>`${48+p.capital/3000*452},${y(p[strategy])}`).join(' ')} className={styles.primaryLine}/>
   {strategy==='repay'&&<g><circle cx={48+Number(selected.capital)/3000*452} cy={y(selected.raw)} r="5" className={styles.selectedPoint}/><text x="300" y={y(selected.raw)-20} className={styles.selectedText}>${Number(selected.capital).toLocaleString('en-US')} · HF {selected.hf}</text></g>}
  </svg><figcaption>Illustrative scenario · $3,000 budget · target HF 1.500</figcaption><dl className={styles.inlineFacts}><div><dt>Proposed action</dt><dd>{strategy==='repay'?`Repay ${Number(selected.capital).toLocaleString('en-US')} USDC`:'Supply 1 WETH ($3,000)'}</dd></div><div><dt>Execution</dt><dd>Not simulated</dd></div></dl>
 </figure>;
}
export function SensitivityChart({points,baseline}:{points:Point[];baseline:string}){
 const [index,setIndex]=useState(4),point=points[index];
 return <figure className={styles.chart} aria-label="Illustrative collateral sensitivity">
  <div className={styles.chartTop}><span>Health factor</span><span>Liquidation boundary 1.000</span></div>
  <svg viewBox="0 0 520 270" role="img" aria-label={`Collateral-only shock ${point.shock} percent: health factor ${baseline} to ${point.label}; debt held constant.`}>
   {[1,1.2,1.4].map(n=>{const py=210-(n-.8)/.7*170;return <g key={n}><line x1="48" x2="500" y1={py} y2={py} className={n===1?styles.threshold:styles.grid}/><text x="0" y={py+4}>{n.toFixed(1)}</text></g>})}
   <polyline points={points.map((p,i)=>`${48+i/6*452},${210-(value(p.raw)-.8)/.7*170}`).join(' ')} className={styles.primaryLine}/>
   {points.map((p,i)=><text key={p.shock} x={48+i/6*452} y="248" textAnchor={i===6?'end':i===0?'start':'middle'}>{p.shock}%</text>)}
   <circle cx={48+index/6*452} cy={210-(value(point.raw)-.8)/.7*170} r="5" className={styles.selectedPoint}/>
  </svg><div className={styles.rangeLabel}><label htmlFor="collateral-shock">Collateral price change</label><output htmlFor="collateral-shock">{point.shock}% · HF {point.label}</output></div>
  <input id="collateral-shock" aria-label="Collateral price decrease" type="range" min="0" max="6" step="1" value={index} onChange={e=>setIndex(Number(e.target.value))}/>
  <figcaption>Illustrative scenario · collateral only; debt unchanged.</figcaption>
 </figure>;
}
