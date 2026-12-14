'use client';
import {Decimal,type ExactMetric} from '../../../../packages/decision-lab/index.mjs';
import styles from './workbench.module.css';
import portfolio from './portfolio.module.css';
export type ExpenseLine={key:number;category:string;amount:string;unknown:boolean};
export type MetricDefinition={key:string;label:string;percent?:boolean};
export type ManualWireResult={modelId:string;status:string;financialMetrics:Record<string,ExactMetric>;costCompleteness?:string;cashConstraint?:string;inventoryConstraint?:string;liquidityStatus?:string;liquidityOutcome?:string;source?:{sourceLabel:string;sourceAsOf:string;ageSeconds:number;maximumAgeSeconds:number;freshness:string}};
export function ManualField({id,label,ariaLabel,value,onChange,integer=false,text=false,maxLength=75,disabled=false,required=true,placeholder}:{id:string;label:string;ariaLabel?:string;value:string;onChange:(value:string)=>void;integer?:boolean;text?:boolean;maxLength?:number;disabled?:boolean;required?:boolean;placeholder?:string}){
 return <div className={styles.field}><label htmlFor={id}>{label}</label><input id={id} aria-label={ariaLabel} value={value} onChange={event=>onChange(event.target.value)} inputMode={text?'text':integer?'numeric':'decimal'} autoComplete="off" required={required} disabled={disabled} maxLength={maxLength} placeholder={placeholder}/></div>;
}
export function ManualChoice({id,label,value,onChange,options,required=true}:{id:string;label:string;value:string;onChange:(value:string)=>void;options:readonly(readonly[string,string])[];required?:boolean}){
 return <div className={styles.field}><label htmlFor={id}>{label}</label><select id={id} className={styles.solverSelect} value={value} required={required} onChange={event=>onChange(event.target.value)}>{options.map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></div>;
}
export function integerInput(value:string,label:string,minimum:number,maximum:number){if(!/^(?:0|[1-9]\d{0,9})$/.test(value))throw new Error(`${label} requires a whole number.`);const number=Number(value);if(!Number.isSafeInteger(number)||number<minimum||number>maximum)throw new Error(`${label} is outside the supported range.`);return number;}
export function percentInput(value:string){const exact=Decimal.parse(value).div(new Decimal(100n)),text=exact.toDecimal(36,'toward-zero');if(Decimal.parse(text).cmp(exact)!==0)throw new Error('Rate precision exceeds this form’s supported range.');return text;}
export function expenseInputs(rows:readonly ExpenseLine[]){return rows.map((row,index)=>({id:`${row.category}_${index+1}`,amount:row.unknown?null:row.amount}));}
const expenseCategories=[['entry','Entry'],['gas','Gas'],['exit','Exit'],['financing','Financing'],['tax','Tax'],['other','Other']] as const;
export function ExpenseFields({rows,onChange,nextKey}:{rows:ExpenseLine[];onChange:(rows:ExpenseLine[])=>void;nextKey:()=>number}){
 const update=(key:number,change:Partial<ExpenseLine>)=>onChange(rows.map(row=>row.key===key?{...row,...change}:row));
 return <section aria-labelledby="manual-expenses"><h2 id="manual-expenses">Expenses</h2>{rows.map((row,index)=><div key={row.key} className={portfolio.row}><div className={portfolio.rowHeader}><h3>Expense {index+1}</h3><button type="button" aria-label={`Remove expense ${index+1}`} onClick={()=>onChange(rows.filter(item=>item.key!==row.key))}>Remove</button></div><div className={styles.inputGrid}><ManualChoice id={`expense-${row.key}-category`} label={`Expense category ${index+1}`} value={row.category} onChange={category=>update(row.key,{category})} options={expenseCategories}/><ManualField id={`expense-${row.key}-amount`} label={`Expense amount ${index+1}`} value={row.amount} disabled={row.unknown} required={!row.unknown} onChange={amount=>update(row.key,{amount})}/></div><label className={styles.unknown}><input type="checkbox" checked={row.unknown} onChange={event=>update(row.key,{unknown:event.target.checked})} aria-label={`Unknown expense ${index+1}`}/>Unknown</label></div>)}<button className="button secondary" type="button" disabled={rows.length>=8} onClick={()=>onChange([...rows,{key:nextKey(),category:'other',amount:'',unknown:false}])}>Add expense</button></section>;
}
function number(value:ExactMetric['exact']|undefined){if(!value||typeof value.numerator!=='string'||typeof value.denominator!=='string'||! /^-?\d{1,1234}$/.test(value.numerator)||!/^[1-9]\d{0,1233}$/.test(value.denominator))return null;return new Decimal(BigInt(value.numerator),BigInt(value.denominator));}
function display(value:Decimal,rounding:'half-even'|'floor'|'ceil'){
 const text=value.toDecimal(6,rounding);if(rounding==='half-even'&&value.n!==0n&&/^-?0\.0+$/.test(text))return value.n<0n?'negative <0.000001 in magnitude':'positive <0.000001';
 return text.replace(/\.?0+$/,'')||'0';
}
export function formatMetric(result:ManualWireResult,key:string,percent=false){
 const lower=result.financialMetrics[`${key}Lower`],upper=result.financialMetrics[`${key}Upper`],scale=percent?new Decimal(100n):new Decimal(1n);
 if(lower&&upper){const a=number(lower.exact),b=number(upper.exact);if(!a||!b)return 'Unavailable';const low=display(a.mul(scale),'floor'),high=display(b.mul(scale),'ceil');return `${low===high?low:`${low} … ${high}`}${percent?'%':''}`;}
 const value=number(result.financialMetrics[key]?.exact);return value?`${display(value.mul(scale),'half-even')}${percent?'%':''}`:'Unavailable';
}
export function ManualMetrics({result,metrics}:{result:ManualWireResult;metrics:readonly MetricDefinition[]}){
 return <table className={portfolio.metricTable} aria-label="Scenario results"><tbody>{metrics.map(({key,label,percent})=><tr key={key}><th scope="row">{label}</th><td data-metric={key}>{formatMetric(result,key,percent)}</td></tr>)}</tbody></table>;
}
export function downloadEvidence(payload:string){const report=JSON.parse(payload) as {format?:string;requestFingerprint?:string};if(report.format!=='RIVEXIS_MANUAL_EXTENDED_REPORT_V1'||!report.requestFingerprint||!/^[a-f0-9]{64}$/.test(report.requestFingerprint))throw new Error('Invalid evidence');const url=URL.createObjectURL(new Blob([payload],{type:'application/json'})),anchor=document.createElement('a');anchor.href=url;anchor.download=`rivexis-decision-${report.requestFingerprint.slice(0,12)}.json`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
