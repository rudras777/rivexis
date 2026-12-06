/** Construct hypothetical accounting candidates, never transactions or loan eligibility. */
import {Decimal,ModelError,ZERO,ONE,nonnegative,positive,requireValue} from './decimal.mjs';
import {record,assetId,canonicalSerialize,exactMetric,deepFreeze} from './contracts.mjs';
import {normalizeState,stateMetrics,stateSnapshot,transition} from './state.mjs';

function rate(value,label){const n=nonnegative(value,label);requireValue(n.cmp(ONE)<0,'INVALID_RATE',`${label} must be below one`);return n}
function ceilLot(value,lot){const steps=value.div(lot);return new Decimal((steps.n+steps.d-1n)/steps.d).mul(lot)}
function operand(value){
 const text=value.toDecimal(36,'toward-zero');
 let parsed;
 try{parsed=Decimal.parse(text)}catch(cause){if(!(cause instanceof ModelError)||cause.code!=='INVALID_DECIMAL')throw cause;throw new ModelError('UNREPRESENTABLE_ACTION','Exact planned amount exceeds the existing decimal operand size; no rounded action is supplied')}
 requireValue(parsed.cmp(value)===0,'UNREPRESENTABLE_ACTION','Exact action exceeds the finite-decimal operand contract; no fee or amount is rounded implicitly');
 return text;
}

export function planManualCashGoal(input){
 record(input,['schemaVersion','modelId','modelVersion','dataMode','currentState','assetId','requiredWithdrawal','saleExecutionPrice','saleQuantityLot','saleFeeFixed','saleFeeRate','liabilityId','borrowPrincipalLot','borrowFeeFixed','borrowFeeRate','borrowPrincipalCap']);
 canonicalSerialize(input);
 requireValue(input.schemaVersion==='1'&&input.modelId==='manual-cash-goal-planning'&&input.modelVersion==='0.1.0','UNSUPPORTED_MODEL','Unsupported manual cash-goal planner/version');
 requireValue(input.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Only explicit manual assumptions are supported');
 const initial=normalizeState(input.currentState),id=assetId(input.assetId),asset=initial.assets.find(a=>a.id===id);
 requireValue(asset,'UNKNOWN_ASSET','Declare the held asset before constructing a sale candidate');
 requireValue(typeof input.liabilityId==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(input.liabilityId),'INVALID_LIABILITY','Use a declared hypothetical liability identity');
 const goal=nonnegative(input.requiredWithdrawal,'Required external withdrawal'),available=stateMetrics(initial).availableCash;
 const shortfall=goal.cmp(available)>0?goal.sub(available):ZERO;
 const price=positive(input.saleExecutionPrice,'Assumed sale execution price'),saleLot=positive(input.saleQuantityLot,'Sale quantity lot'),borrowLot=positive(input.borrowPrincipalLot,'Borrow principal lot');
 requireValue(saleLot.mul(new Decimal(10n**BigInt(asset.decimals))).d===1n,'ASSET_PRECISION','Sale lot exceeds the declared asset quantity precision');
 const saleFixed=nonnegative(input.saleFeeFixed,'Fixed quote sale fee'),saleRate=rate(input.saleFeeRate,'Quote sale fee rate'),borrowFixed=nonnegative(input.borrowFeeFixed,'Fixed base-currency loan fee'),borrowRate=rate(input.borrowFeeRate,'Principal fee rate');
 const cap=input.borrowPrincipalCap===null?null:nonnegative(input.borrowPrincipalCap,'Hypothetical loan principal cap');
 const unit=initial.baseCurrency,method='Net cash shortfall plus fixed quote fee divided by one minus supplied fee rate; sale also divides by explicit execution price; ceil to declared lot; exact shared-state forward check';
 const metric=(value,suffix=unit)=>exactMetric(value,suffix,method);
 function candidate(kind){
  if(shortfall.n===0n)return {id:kind,status:'NO_ACTION_REQUIRED',actions:[],afterState:stateSnapshot(initial),financialMetrics:{grossAmount:metric(ZERO,kind==='sell'?'base units':unit),fee:metric(ZERO),availableCashAfter:metric(available),withdrawalSurplus:metric(available.sub(goal))},reason:null};
  const fixed=kind==='sell'?saleFixed:borrowFixed,feeRate=kind==='sell'?saleRate:borrowRate;
  const amount=ceilLot(shortfall.add(fixed).div(ONE.sub(feeRate)).div(kind==='sell'?price:ONE),kind==='sell'?saleLot:borrowLot);
  const grossCash=kind==='sell'?amount.mul(price):amount,fee=fixed.add(grossCash.mul(feeRate));
  const financialMetrics={grossAmount:metric(amount,kind==='sell'?'base units':unit),grossCash:metric(grossCash),fee:metric(fee)};
  try{
   if(kind==='sell')requireValue(amount.cmp(asset.quantity.sub(asset.lockedQuantity))<=0,'INFEASIBLE','Required sale exceeds unencumbered holdings');
   if(kind==='borrow'&&cap!==null)requireValue(amount.cmp(cap)<=0,'INFEASIBLE','Required principal exceeds the supplied hypothetical cap');
   const action=kind==='sell'?{kind:'sell',assetId:id,quantity:operand(amount),executionPrice:operand(price),fee:operand(fee)}:{kind:'borrow',liabilityId:input.liabilityId,amount:operand(amount),fee:operand(fee)};
   const next=transition(initial,action),cashAfter=stateMetrics(next.state).availableCash;
   requireValue(cashAfter.cmp(goal)>=0,'FORWARD_VERIFICATION_FAILED','Rounded accounting candidate does not provide the same required usable cash');
   return {id:kind,status:'FEASIBLE',actions:[action],afterState:stateSnapshot(next.state),financialMetrics:{...financialMetrics,availableCashAfter:metric(cashAfter),withdrawalSurplus:metric(cashAfter.sub(goal))},reason:null};
  }catch(cause){
   if(!(cause instanceof ModelError))throw cause;
   if(!['INFEASIBLE','UNSUPPORTED','UNREPRESENTABLE_ACTION','INPUT_LIMIT','INVALID_DECIMAL','NUMERIC_LIMIT'].includes(cause.code))throw cause;
   return {id:kind,status:cause.code==='INFEASIBLE'?'INFEASIBLE':'UNSUPPORTED',actions:null,afterState:null,financialMetrics,reason:{code:cause.code,message:cause.message}};
  }
 }
 return deepFreeze({schemaVersion:'1',modelId:'manual-cash-goal-planning',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:'PARTIAL',beforeState:stateSnapshot(initial),financialMetrics:{requiredExternalWithdrawal:metric(goal),existingAvailableCash:metric(available),newUsableCashShortfall:metric(shortfall)},candidates:[candidate('sell'),candidate('borrow')],constraintCompleteness:'PARTIAL',method,iterations:0,inputEvidence:{sourceClass:'MANUAL_HYPOTHETICAL',baseCurrency:unit,assetId:id,asOf:initial.asOf},excludedConstraints:['Protocol/venue loan eligibility, collateral and liquidation','Actual fee schedules, gas, liquidity and execution','Tax lots and tax consequences','Future interest, terminal prices and comparison horizon belong in the separate common-horizon comparison',...(cap===null?['Unknown actual loan principal cap']:[])],warnings:['Fixed/rate fees are supplied in quote/base accounting currency and apply only to a positive new action. No spread is added to an assumed execution price.','Loan fees are assumed deducted from new principal proceeds; no upfront fee-funding or collateral rule is inferred.','FEASIBLE refers only to these supplied hypothetical accounting constraints, not a borrow or sale recommendation.','Candidates supply the same external-cash objective. Borrow principal is a liability, never income. Apply the same external withdrawal and explicit debt interest in the comparison.','No-action is not removed; the comparison engine independently retains and evaluates it.'],provenance:{providerRequests:0,verifiedObservation:false}});
}
