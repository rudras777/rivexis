import {requireValue,type PathReplayInput,type PathReplayResult,type AlignedReturnInput,type ReturnCsvImportReport} from '../../../../packages/decision-lab/index.mjs';
import {integerInput} from './ManualControls';
import type {Wire} from './exposure-form';
export type ReplayAssetForm={id:string;quantity:string;price:string;decimals:string;lockedQuantity:string;collateralQuantity:string};
export type ReplayForm={baseCurrency:string;asOf:string;startAt:string;endAt:string;cash:string;restrictedCash:string;cashReturn:string;sourceLabel:string;sourceAsOf:string;maximumSourceAgeSeconds:string;csvPeriodSeconds:string;assets:ReplayAssetForm[];panel:AlignedReturnInput|null};
export type ReplayEvaluation={request:PathReplayInput;result:Wire<PathReplayResult>;reportText:string|null;exportError:string};
export type ReplayCsv={panel:AlignedReturnInput;importReport:ReturnCsvImportReport};
export const blankReplayAsset=():ReplayAssetForm=>({id:'',quantity:'',price:'',decimals:'',lockedQuantity:'',collateralQuantity:''});
export const blankReplay=():ReplayForm=>({baseCurrency:'USD',asOf:'',startAt:'',endAt:'',cash:'',restrictedCash:'',cashReturn:'',sourceLabel:'',sourceAsOf:'',maximumSourceAgeSeconds:'86400',csvPeriodSeconds:'86400',assets:[blankReplayAsset()],panel:null});
export function replayExample():ReplayForm{
 const at=(day:number)=>`2026-01-0${day+1}T00:00:00Z`;
 return {...blankReplay(),asOf:at(3),startAt:at(0),endAt:at(3),cash:'0',restrictedCash:'0',cashReturn:'0',sourceLabel:'Manual holdings and cash assumptions',sourceAsOf:at(0),maximumSourceAgeSeconds:'31536000',assets:[{id:'manual:asset',quantity:'1',price:'100',decimals:'2',lockedQuantity:'0',collateralQuantity:'0'}],panel:{schemaVersion:'1',modelId:'manual-aligned-returns',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',returnBasis:'PRICE_ONLY',periodSeconds:86400,alignment:'EXACT_INTERVAL_MATCH',series:[{assetId:'manual:asset',quoteCurrency:'USD',source:{sourceClass:'SYNTHETIC_TEST',label:'Synthetic NAV100-120-90-108',asOf:at(3)},observations:['0.2','-0.25','0.2'].map((value,index)=>({startAt:at(index),endAt:at(index+1),value}))}]}};
}
export function attachReplayPanel(form:ReplayForm,panel:AlignedReturnInput):ReplayForm{
 const empty=form.assets.every(row=>Object.values(row).every(value=>value===''));
 const observations=panel.series[0].observations;
 return {...form,panel,asOf:form.asOf||panel.series.map(series=>series.source.asOf).sort().at(-1)!,startAt:form.startAt||observations[0].startAt,endAt:form.endAt||observations.at(-1)!.endAt,assets:empty?panel.series.map(series=>({...blankReplayAsset(),id:series.assetId})):form.assets};
}
export function replayRequest(form:ReplayForm):PathReplayInput{
 requireValue(form.panel,'MISSING_PANEL','Open a price-return CSV or load the worked example.');
 requireValue(form.panel.periodSeconds===integerInput(form.csvPeriodSeconds,'CSV interval seconds',1,31536000),'CSV_CONTEXT','Reopen the CSV after changing its interval.');
 return {schemaVersion:'1',modelId:'manual-path-replay',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:form.baseCurrency,asOf:form.asOf,convention:'BUY_AND_HOLD_PRICE_ONLY',startAt:form.startAt,endAt:form.endAt,initialSource:{label:form.sourceLabel,asOf:form.sourceAsOf},maximumSourceAgeSeconds:integerInput(form.maximumSourceAgeSeconds,'Maximum source age',1,31536000),cashReturn:form.cashReturn,panel:form.panel,initialState:{schemaVersion:'1',baseCurrency:form.baseCurrency,asOf:form.startAt,cash:form.cash,restrictedCash:form.restrictedCash,assets:form.assets.map(row=>({id:row.id,quantity:row.quantity,price:row.price,decimals:integerInput(row.decimals,'Token decimals',0,36),lockedQuantity:row.lockedQuantity,collateralQuantity:row.collateralQuantity})),liabilities:[]}};
}
export function replayFormFromRequest(input:PathReplayInput):ReplayForm{return {baseCurrency:input.baseCurrency,asOf:input.asOf,startAt:input.startAt,endAt:input.endAt,cash:input.initialState.cash,restrictedCash:input.initialState.restrictedCash??'0',cashReturn:input.cashReturn,sourceLabel:input.initialSource.label,sourceAsOf:input.initialSource.asOf,maximumSourceAgeSeconds:String(input.maximumSourceAgeSeconds),csvPeriodSeconds:String(input.panel.periodSeconds),panel:input.panel,assets:input.initialState.assets.map(row=>({id:row.id,quantity:row.quantity,price:row.price,decimals:String(row.decimals),lockedQuantity:row.lockedQuantity??'0',collateralQuantity:row.collateralQuantity??'0'}))}}
