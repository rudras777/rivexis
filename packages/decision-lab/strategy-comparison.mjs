/** Immutable manual accounting paths. Never transaction construction or settlement. */
import {Decimal,ModelError,ZERO,ONE,positive,nonnegative,sum,requireValue} from './decimal.mjs';
import {record,boundedList,currency,assetId,timestamp,canonicalSerialize,exactMetric,deepFreeze} from './contracts.mjs';
import {normalizeState,stateMetrics,stateSnapshot,restoreStateSnapshot,transition} from './state.mjs';
const YEAR_SECONDS=new Decimal(31536000n);
function durationSeconds(asOf,horizonAt){timestamp(asOf);timestamp(horizonAt);const seconds=(Date.parse(horizonAt)-Date.parse(asOf))/1000;requireValue(Number.isSafeInteger(seconds)&&seconds>=0&&seconds<=3153600000,'INVALID_HORIZON','Use a nonnegative explicit UTC horizon of at most100ACT365Fyears');return seconds}
function rate(value){const r=nonnegative(value,'Manual rate');requireValue(r.cmp(ONE)<=0,'UNSUPPORTED_RATE','This manual convention supports rates from zero to one');return r}
function power(value,periods){let answer=ONE,base=value,n=periods;while(n>0){if(n%2)answer=answer.mul(base);n=Math.floor(n/2);if(n)base=base.mul(base)}return answer}
export function manualInterestGrowth(asOf,horizonAt,terms){
 const seconds=durationSeconds(asOf,horizonAt);
 record(terms,['convention','annualRate','periodRate','periods','intervals'],['convention']);
 if(terms.convention==='SIMPLE_ACT_365F'){record(terms,['convention','annualRate']);return ONE.add(rate(terms.annualRate).mul(new Decimal(BigInt(seconds))).div(YEAR_SECONDS))}
 if(terms.convention==='COMPOUND_EXPLICIT_PERIODS'){
  record(terms,['convention','periodRate','periods']);requireValue(Number.isInteger(terms.periods)&&terms.periods>=0&&terms.periods<=3650&&(seconds>0||terms.periods===0),'INVALID_PERIODS','Declare at most3650periods; a zero-time horizon has zero periods');
  return power(ONE.add(rate(terms.periodRate)),terms.periods);
 }
 if(terms.convention==='PIECEWISE_SIMPLE_ACCRUE'){
  record(terms,['convention','intervals']);let observedSeconds=0,growth=ONE;
  for(const interval of boundedList(terms.intervals,64,'Rate intervals')){
   record(interval,['seconds','annualRate']);requireValue(Number.isSafeInteger(interval.seconds)&&interval.seconds>0,'INVALID_INTERVAL','Interval seconds must be a positive safe integer');observedSeconds+=interval.seconds;requireValue(observedSeconds<=seconds,'HORIZON_MISMATCH','Rate intervals exceed the common horizon');
   growth=growth.mul(ONE.add(rate(interval.annualRate).mul(new Decimal(BigInt(interval.seconds))).div(YEAR_SECONDS)));
  }
  requireValue(observedSeconds===seconds,'HORIZON_MISMATCH','Rate intervals must cover the common horizon exactly');return growth;
 }
 throw new ModelError('UNSUPPORTED','Unsupported manual interest convention');
}
const LIMITATIONS=Object.freeze(['Manual simulation, not transaction execution, atomicity or settlement','No verified protocol eligibility, health factor, liquidity, tax lots or gas estimate','Only buy/sell/base-currency borrow/repay primitives; swaps, supplies, withdrawals of collateral, transfers and hedges are unsupported','Recursive lending/leverage optimization and zero terminal asset marks are unsupported in this state schema']);
function runSequence(initial,actions){
 let state=initial,totalFees=ZERO;const steps=[];
 for(const [index,action] of actions.entries()){
  try{const before=stateSnapshot(state),next=transition(state,action);state=next.state;totalFees=totalFees.add(next.ledger.feePaid);steps.push({index,beforeState:before,afterState:stateSnapshot(state),cashFlow:next.ledger,transactionEstimate:{sourceClass:'MANUAL_HYPOTHETICAL',fee:next.ledger.feePaid,unit:state.baseCurrency}})}
  catch(cause){if(!(cause instanceof ModelError))throw cause;return deepFreeze({schemaVersion:'1',modelId:'manual-sequence',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:cause.code==='UNSUPPORTED'?'UNSUPPORTED':cause.code==='INFEASIBLE'?'INFEASIBLE':'INVALID',beforeState:initial,afterState:state,steps,completedSimulationSteps:steps.length,totalFees,failedStep:{index,code:cause.code,message:cause.message},limitations:LIMITATIONS})}
 }
 return deepFreeze({schemaVersion:'1',modelId:'manual-sequence',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:'COMPLETE',beforeState:initial,afterState:state,steps,completedSimulationSteps:steps.length,totalFees,failedStep:null,limitations:LIMITATIONS});
}
export function simulateManualSequence(input,actions){
 canonicalSerialize({input,actions});const initial=normalizeState(input);boundedList(actions,32,'Actions');requireValue((initial.assets.length+initial.liabilities.length+actions.length)*Math.max(1,actions.length)<=2048,'INPUT_LIMIT','Reduce state/action footprint');return runSequence(initial,actions);
}
export function compareManualSequences(input){
 record(input,['schemaVersion','modelId','modelVersion','dataMode','baseCurrency','asOf','horizonAt','currentState','terminalPrices','debtInterestTerms','requiredWithdrawal','minimumEndingEquity','selectedMetric','candidates']);
 canonicalSerialize(input);requireValue(input.schemaVersion==='1'&&input.modelId==='manual-strategy-comparison'&&input.modelVersion==='0.1.0','UNSUPPORTED_MODEL','Unsupported comparison model/version');requireValue(input.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Only explicitly manual comparison assumptions are accepted');
 currency(input.baseCurrency);durationSeconds(input.asOf,input.horizonAt);const initial=normalizeState(input.currentState);requireValue(initial.baseCurrency===input.baseCurrency&&initial.asOf===input.asOf,'CONTEXT_MISMATCH','Initial state currency/time must match the common comparison context');
 requireValue(initial.liabilities.every(d=>d.assetId!==`currency:${input.baseCurrency.toLowerCase()}`||d.price.cmp(ONE)===0),'CURRENCY_MISMATCH','A debt denominated in the base accounting unit must be valued at one');
 requireValue(['ENDING_EQUITY','AVAILABLE_CASH','GROSS_ASSET_VALUE','TOTAL_WEALTH_WITH_WITHDRAWAL'].includes(input.selectedMetric),'UNSUPPORTED_METRIC','Choose an explicitly supported comparison metric');
 const withdrawal=nonnegative(input.requiredWithdrawal,'Required external withdrawal'),minimum=input.minimumEndingEquity===null?null:Decimal.parse(input.minimumEndingEquity),prices=new Map(),rates=new Map();
 for(const mark of boundedList(input.terminalPrices,128,'Terminal marks')){record(mark,['assetId','price']);const id=assetId(mark.assetId);requireValue(!prices.has(id),'DUPLICATE_ASSET','Duplicate terminal asset identity');const value=positive(mark.price,'Manual terminal price');if(id===`currency:${input.baseCurrency.toLowerCase()}`)requireValue(value.cmp(ONE)===0,'CURRENCY_MISMATCH','Base accounting cash remains one base currency unit');prices.set(id,value)}
 for(const item of boundedList(input.debtInterestTerms,64,'Debt interest terms')){record(item,['liabilityId','terms']);requireValue(typeof item.liabilityId==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(item.liabilityId)&&!rates.has(item.liabilityId),'INVALID_LIABILITY','Declare unique debt interest terms');rates.set(item.liabilityId,manualInterestGrowth(input.asOf,input.horizonAt,item.terms))}
 const ids=new Set(['no-action']);let planned=0;const candidates=boundedList(input.candidates,8,'Candidates').map(candidate=>{record(candidate,['id','actions']);requireValue(typeof candidate.id==='string'&&/^[a-z0-9][a-z0-9_-]{0,39}$/.test(candidate.id)&&!ids.has(candidate.id),'INVALID_CANDIDATE','Use unique candidate IDs; no-action is reserved');ids.add(candidate.id);boundedList(candidate.actions,32,'Actions');planned+=candidate.actions.length;return candidate});
 requireValue((initial.assets.length+initial.liabilities.length+planned)*(planned+candidates.length+1)<=2048,'INPUT_LIMIT','Reduce comparison state/action footprint');
 const markFor=id=>{if(id===`currency:${input.baseCurrency.toLowerCase()}`)return ONE;requireValue(prices.has(id),'MISSING_MARK','Every modeled asset/debt needs an explicit common terminal mark');return prices.get(id)};
 const before=stateMetrics(initial),rows=[];
 for(const candidate of [{id:'no-action',actions:[]},...candidates]){
  const path=runSequence(initial,candidate.actions);
  if(path.status!=='COMPLETE'){rows.push({id:candidate.id,status:path.status,path,endingState:null,financialMetrics:null,objectiveMet:false,comparisonEligible:false,deltaVsNoAction:null});continue}
  const after=path.afterState,cashAvailable=after.cash.sub(after.restrictedCash),cashGoalMet=cashAvailable.cmp(withdrawal)>=0,actualWithdrawal=cashGoalMet?withdrawal:ZERO;
  try{
   const assets=after.assets.map(a=>({...a,price:markFor(a.id)}));
   const liabilities=after.liabilities.map(d=>{requireValue(rates.has(d.id),'MISSING_INTEREST_TERMS','Every debt needs explicit common interest terms, including a stated zero rate');return {...d,quantity:d.quantity.mul(rates.get(d.id)),price:markFor(d.assetId)}});
   const ending={...after,asOf:input.horizonAt,cash:after.cash.sub(actualWithdrawal),assets,liabilities},values=stateMetrics(ending),wealth=values.equity.add(actualWithdrawal);
   const interest=sum(after.liabilities.map(d=>d.quantity.mul(rates.get(d.id).sub(ONE)).mul(markFor(d.assetId)))),equityGoalMet=minimum===null||values.equity.cmp(minimum)>=0,objectiveMet=cashGoalMet&&equityGoalMet;
   const amounts={endingEquity:values.equity,availableCash:values.availableCash,grossAssetValue:values.grossAssets,endingLiabilities:values.liabilities,externalWithdrawal:actualWithdrawal,totalWealthIncludingWithdrawal:wealth,wealthChangeIncludingWithdrawal:wealth.sub(before.equity),actionFees:path.totalFees,interestAccruedAtTerminalMarks:interest};
   const financialMetrics=Object.fromEntries(Object.entries(amounts).map(([key,value])=>[key,exactMetric(value,input.baseCurrency,'Common terminal manual marks; interest accrues to debt; terminal equity plus actual external withdrawal prevents borrowed principal becoming profit')]));
   rows.push({id:candidate.id,status:objectiveMet?'COMPLETE':'INFEASIBLE',path,endingState:stateSnapshot(ending),financialMetrics,objectiveMet,comparisonEligible:objectiveMet,deltaVsNoAction:null,constraints:[{name:'same required external cash',satisfied:cashGoalMet},{name:'minimum ending equity when supplied',satisfied:equityGoalMet}],selectedValue:amounts[{ENDING_EQUITY:'endingEquity',AVAILABLE_CASH:'availableCash',GROSS_ASSET_VALUE:'grossAssetValue',TOTAL_WEALTH_WITH_WITHDRAWAL:'totalWealthIncludingWithdrawal'}[input.selectedMetric]]});
  }catch(cause){if(!(cause instanceof ModelError))throw cause;rows.push({id:candidate.id,status:cause.code==='MISSING_MARK'||cause.code==='MISSING_INTEREST_TERMS'?'UNAVAILABLE':'INVALID',path,endingState:null,financialMetrics:null,objectiveMet:false,comparisonEligible:false,deltaVsNoAction:null,reason:{code:cause.code,message:cause.message}})}
 }
 const baseline=rows[0];for(const row of rows)if(row.comparisonEligible&&baseline.comparisonEligible)row.deltaVsNoAction=exactMetric(row.selectedValue.sub(baseline.selectedValue),input.baseCurrency,'User-selected common-horizon metric; no hidden ranking');
 return deepFreeze({schemaVersion:'1',modelId:'manual-strategy-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:rows.every(row=>row.status==='COMPLETE')?'COMPLETE':'PARTIAL',beforeState:stateSnapshot(initial),selectedMetric:input.selectedMetric,candidates:rows,noActionComparisonAvailable:baseline.comparisonEligible,inputEvidence:{sourceClass:'MANUAL_HYPOTHETICAL',asOf:input.asOf,horizonAt:input.horizonAt,baseCurrency:input.baseCurrency},constraintCompleteness:'PARTIAL',excludedConstraints:[...LIMITATIONS,'Only explicit terminal prices, not a price path, drawdown forecast or stress-loss distribution','Only the stated accrued-debt interest conventions; no implied funding, tax or venue model'],warnings:['No-action retains existing market and debt-interest exposure. It is infeasible for a cash goal it cannot meet.','Candidates failing a step stop that path; later simulated actions and a terminal outcome are not reported as completed.','No sorting or single best score is inferred. Incompatible or unknown outcomes have no baseline delta.'],provenance:{providerRequests:0,verifiedObservation:false}});
}

/** One beginning-of-horizon sale versus one base-currency loan; no strategy verdict. */
export function compareBorrowVsSell(input,options){
 record(options,['sellCandidateId','borrowCandidateId']);requireValue(options.sellCandidateId!==options.borrowCandidateId,'INVALID_CANDIDATE','Choose distinct sale and loan candidates');
 const comparison=compareManualSequences(input);
 const sellInput=input.candidates?.find(c=>c.id===options.sellCandidateId),borrowInput=input.candidates?.find(c=>c.id===options.borrowCandidateId);
 requireValue(sellInput?.actions?.length===1&&sellInput.actions[0].kind==='sell'&&borrowInput?.actions?.length===1&&borrowInput.actions[0].kind==='borrow','UNSUPPORTED','Break-even supports one fixed-fee sale versus one base-currency loan only');
 const sell=comparison.candidates.find(c=>c.id===options.sellCandidateId),borrow=comparison.candidates.find(c=>c.id===options.borrowCandidateId);
 const evidence={sourceClass:'MANUAL_HYPOTHETICAL',modelVersion:'0.1.0',assumption:'Fixed beginning-of-horizon cash fees and common debt accrual; changes only one terminal asset mark; no tax, collateral or venue execution inference'};
 if(!sell.comparisonEligible||!borrow.comparisonEligible)return deepFreeze({schemaVersion:'1',modelId:'manual-borrow-vs-sell',modelVersion:'0.1.0',status:'PARTIAL',comparison,breakEvenAssetPrice:exactMetric(null,`${input.baseCurrency}/base unit`,'Unavailable for incompatible/infeasible candidates'),terminalEquityDifference:exactMetric(null,input.baseCurrency,'Incompatible candidates are not compared'),inputEvidence:evidence});
 const sellState=restoreStateSnapshot(sell.endingState),borrowState=restoreStateSnapshot(borrow.endingState),id=assetId(sellInput.actions[0].assetId),sellAsset=sellState.assets.find(a=>a.id===id),borrowAsset=borrowState.assets.find(a=>a.id===id),quantityDifference=borrowAsset.quantity.sub(sellAsset.quantity);
 const sm=stateMetrics(sellState),bm=stateMetrics(borrowState),debtDifference=bm.liabilities.sub(sm.liabilities),cashDifference=borrowState.cash.sub(sellState.cash),numerator=debtDifference.sub(cashDifference);
 const breakEven=quantityDifference.n>0n&&numerator.n>0n?numerator.div(quantityDifference):null;
 let breakEvenConstraints=null;
 if(breakEven){
  const remarked=state=>({...state,assets:state.assets.map(a=>a.id===id?{...a,price:breakEven}:a),liabilities:state.liabilities.map(d=>d.assetId===id?{...d,price:breakEven}:d)});
  const sellEquity=stateMetrics(remarked(sellState)).equity,borrowEquity=stateMetrics(remarked(borrowState)).equity;
  requireValue(sellEquity.cmp(borrowEquity)===0,'FORWARD_VERIFICATION_FAILED','Algebraic break-even failed the common-state forward wealth equation');
  const minimum=input.minimumEndingEquity===null?null:Decimal.parse(input.minimumEndingEquity);
  breakEvenConstraints={equalTerminalEquity:true,suppliedMinimumEquityMet:minimum===null?null:sellEquity.cmp(minimum)>=0,constraintCompleteness:'PARTIAL'};
 }
 return deepFreeze({schemaVersion:'1',modelId:'manual-borrow-vs-sell',modelVersion:'0.1.0',status:'PARTIAL',comparison,breakEvenAssetPrice:exactMetric(breakEven,`${input.baseCurrency}/base unit`,'Additional terminal asset units × price + cash difference − debt difference =0; exact forward equality checked'),terminalEquityDifference:exactMetric(bm.equity.sub(sm.equity),input.baseCurrency,'Loan alternative terminal equity minus sale alternative under identical external withdrawal and horizon'),breakEvenConstraints,inputEvidence:evidence,warnings:['Algebraic financial break-even is not a claim that collateral, liquidity, tax, stop or venue constraints are satisfied. No buy/sell/borrow recommendation is made.']});
}
