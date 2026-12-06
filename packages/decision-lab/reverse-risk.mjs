/** Closed-form illustrative manual solvers. No protocol/venue eligibility claim. */
import {Decimal,ZERO,ONE,positive,nonnegative,min,max,requireValue} from './decimal.mjs';
import {record,currency,assetId,timestamp,exactMetric,deepFreeze} from './contracts.mjs';
const COMMON=['schemaVersion','modelId','modelVersion','dataMode','baseCurrency','assetId','asOf'];
function validate(input,id,fields){record(input,[...COMMON,...fields]);requireValue(input.schemaVersion==='1'&&input.modelVersion==='0.1.0'&&input.modelId===id,'UNSUPPORTED_MODEL','Unsupported manual solver/version');requireValue(input.dataMode==='MANUAL_HYPOTHETICAL','UNSUPPORTED_DATA_MODE','Only explicit manual assumptions are supported');currency(input.baseCurrency);assetId(input.assetId);timestamp(input.asOf)}
function fraction(value,label){const n=nonnegative(value,label);requireValue(n.cmp(ONE)<=0,'INVALID_RATE',`${label} cannot exceed one`);return n}
function floorLot(value,lot){const steps=value.div(lot);return new Decimal(steps.n/steps.d).mul(lot)}
function ceilLot(value,lot){const steps=value.div(lot);return new Decimal((steps.n+steps.d-1n)/steps.d).mul(lot)}
function report(input,metrics,{feasibility,method,excluded,warnings=[],constraints=[],partial=true}){
 return deepFreeze({schemaVersion:'1',modelId:input.modelId,modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:partial?'PARTIAL':'COMPLETE',feasibility,method,iterations:0,tolerance:'Exact rational verification; no numerical tolerance',financialMetrics:Object.fromEntries(Object.entries(metrics).map(([key,[n,unit]])=>[key,exactMetric(n,unit,method)])),constraints,constraintCompleteness:'PARTIAL',excludedConstraints:excluded,warnings,inputEvidence:{sourceClass:'MANUAL_HYPOTHETICAL',baseCurrency:input.baseCurrency,assetId:assetId(input.assetId),asOf:input.asOf},provenance:{providerRequests:0,verifiedObservation:false},optimality:'Only the explicitly supplied monotone linear constraints; no global or real-world safety claim'});
}

export function solveLossBudget(input){
 validate(input,'manual-loss-budget',['capital','riskFraction','adverseShockFraction','fixedCosts','variableCostRate','existingStressLoss','existingExposure','maxTotalExposure','availableCapital','capitalPerNotional','notionalLot']);
 const capital=positive(input.capital,'Capital'),risk=fraction(input.riskFraction,'Risk fraction'),shock=nonnegative(input.adverseShockFraction,'Adverse shock'),fixed=nonnegative(input.fixedCosts,'Fixed costs'),variable=nonnegative(input.variableCostRate,'Variable cost rate');
 const existingLoss=nonnegative(input.existingStressLoss,'Existing stress loss'),existing=nonnegative(input.existingExposure,'Existing exposure'),lot=positive(input.notionalLot,'Notional lot'),capitalRatio=positive(input.capitalPerNotional,'Capital per notional');
 const cap=input.maxTotalExposure===null?null:nonnegative(input.maxTotalExposure,'Total exposure cap'),available=input.availableCapital===null?null:nonnegative(input.availableCapital,'Available capital');
 const budget=capital.mul(risk),remainingBudget=budget.sub(existingLoss),perNotionalLoss=shock.add(variable),limits=[];
 if(remainingBudget.cmp(fixed)<0)limits.push({name:'loss budget',value:ZERO});
 else if(perNotionalLoss.n>0n)limits.push({name:'loss budget',value:remainingBudget.sub(fixed).div(perNotionalLoss)});
 if(cap!==null)limits.push({name:'total exposure cap',value:max(ZERO,cap.sub(existing))});
 if(available!==null)limits.push({name:'available capital',value:available.cmp(fixed)>0?available.sub(fixed).div(capitalRatio.add(variable)):ZERO});
 const bound=limits.length?limits.reduce((a,b)=>min(a,b.value),limits[0].value):null;
 const candidate=bound===null?null:floorLot(bound,lot),newLoss=candidate===null?null:candidate.n>0n?candidate.mul(perNotionalLoss).add(fixed):ZERO;
 const totalLoss=newLoss===null?null:existingLoss.add(newLoss),capitalRequired=candidate===null?null:candidate.n>0n?candidate.mul(capitalRatio.add(variable)).add(fixed):ZERO;
 const riskSlack=totalLoss===null?null:budget.sub(totalLoss),exposureSlack=cap===null||candidate===null?null:cap.sub(existing).sub(candidate),capitalSlack=available===null||capitalRequired===null?null:available.sub(capitalRequired);
 if(candidate?.n>0n)requireValue(riskSlack.n>=0n&&(exposureSlack===null||exposureSlack.n>=0n)&&(capitalSlack===null||capitalSlack.n>=0n),'FORWARD_VERIFICATION_FAILED','Rounded notional failed a supplied forward constraint');
 const feasibility=candidate===null?'UNDERDETERMINED':candidate.n>0n?'FEASIBLE':'INFEASIBLE';
 const excluded=['Nonlinear portfolio loss and correlation','Concentration not encoded in supplied cap','Actual venue margin/eligibility','Execution, liquidity and shocks beyond the supplied scenario',...(cap===null?['Unknown exposure cap']:[]),...(available===null?['Unknown available capital']:[])];
 return report(input,{lossBudget:[budget,input.baseCurrency],remainingBudgetBeforeNewCosts:[remainingBudget,input.baseCurrency],maximumModeledAdditionalNotional:[candidate,input.baseCurrency],newModeledStressLoss:[newLoss,input.baseCurrency],totalModeledStressLoss:[totalLoss,input.baseCurrency],capitalRequired:[capitalRequired,input.baseCurrency],riskSlack:[riskSlack,input.baseCurrency],exposureSlack:[exposureSlack,input.baseCurrency],capitalSlack:[capitalSlack,input.baseCurrency],preLotUpperBound:[bound,input.baseCurrency]},
  {feasibility,method:'Closed-form intersection of monotone linear loss, total exposure and available-capital constraints; floor to notional lot; exact forward recheck',excluded,warnings:['Conditional modeled exposure, not a maximum safe investment. Fees apply to positive new exposure only. Existing stress loss and exposure are separately supplied.',...(shock.n===0n?['Zero adverse shock supplies no price-loss bound; only stated costs and other supplied constraints can bound exposure.']:[]),...(candidate===null?['No finite bound is supplied; no numeric position is returned.']:[])],constraints:limits.map(limit=>({name:limit.name,preLotBound:limit.value.toJSON(),limitingBeforeLotFloor:bound!==null&&limit.value.cmp(bound)===0}))});
}

export function solveCollateralTarget(input){
 validate(input,'manual-collateral-target',['objective','weightedCollateral','debt','targetHealth','addedCollateralThreshold','availableCapital','fixedActionCost','repaymentLot','borrowLot','collateralValueLot','additionalBorrowCap','allowFullRepayment']);
 requireValue(['REPAY_TO_TARGET','ADD_COLLATERAL_TO_TARGET','MAX_ADDITIONAL_DEBT'].includes(input.objective),'UNSUPPORTED_OBJECTIVE','Unsupported illustrative collateral objective');
 requireValue(typeof input.allowFullRepayment==='boolean','INVALID_FLAG','Declare whether exact full repayment is permitted by the hypothetical lot convention');
 const w=nonnegative(input.weightedCollateral,'Weighted collateral value'),debt=nonnegative(input.debt,'Debt valuation'),h=positive(input.targetHealth,'Target health'),threshold=fraction(input.addedCollateralThreshold,'Added collateral threshold');requireValue(threshold.n>0n,'INVALID_THRESHOLD','Added collateral threshold must be positive');
 const available=nonnegative(input.availableCapital,'Available capital'),fee=nonnegative(input.fixedActionCost,'Fixed action cost'),repayLot=positive(input.repaymentLot,'Repayment lot'),borrowLot=positive(input.borrowLot,'Borrow lot'),collateralLot=positive(input.collateralValueLot,'Collateral value lot');
 const cap=input.additionalBorrowCap===null?null:nonnegative(input.additionalBorrowCap,'Additional borrowing cap');
 let unrounded,candidate,afterDebt,afterWeighted,precisionValid=true,positiveBorrowFeeBlocked=false;
 if(input.objective==='REPAY_TO_TARGET'){
  unrounded=max(ZERO,debt.sub(w.div(h)));candidate=ceilLot(unrounded,repayLot);
  if(candidate.cmp(debt)>0){if(input.allowFullRepayment)candidate=debt;else precisionValid=false}
  afterDebt=precisionValid?debt.sub(candidate):null;afterWeighted=precisionValid?w:null;
 }else if(input.objective==='ADD_COLLATERAL_TO_TARGET'){
  unrounded=max(ZERO,h.mul(debt).sub(w).div(threshold));candidate=ceilLot(unrounded,collateralLot);afterDebt=debt;afterWeighted=w.add(candidate.mul(threshold));
 }else{
  unrounded=max(ZERO,w.div(h).sub(debt));candidate=floorLot(cap===null?unrounded:min(cap,unrounded),borrowLot);
  if(candidate.n>0n&&available.cmp(fee)<0){candidate=ZERO;positiveBorrowFeeBlocked=true}
  afterDebt=debt.add(candidate);afterWeighted=w;
 }
 const actionCost=candidate.n>0n?fee:ZERO,capitalRequired=input.objective==='MAX_ADDITIONAL_DEBT'?actionCost:candidate.add(actionCost),capitalSlack=available.sub(capitalRequired);
 const beforeHealth=debt.n>0n?w.div(debt):null,afterHealth=afterDebt?.n>0n?afterWeighted.div(afterDebt):null;
 const targetMet=precisionValid&&(afterDebt.n===0n||afterHealth.cmp(h)>=0),feasible=targetMet&&capitalSlack.n>=0n&&!positiveBorrowFeeBlocked;
 if(feasible&&afterDebt.n>0n)requireValue(afterWeighted.cmp(h.mul(afterDebt))>=0,'FORWARD_VERIFICATION_FAILED','Rounded collateral candidate failed its exact forward target');
 return report(input,{minimumOrMaximumUnroundedAmount:[unrounded,input.baseCurrency],candidateAmount:[precisionValid?candidate:null,input.baseCurrency],beforeIllustrativeHealth:[beforeHealth,'multiple'],afterIllustrativeHealth:[afterHealth,'multiple'],afterDebtValue:[afterDebt,input.baseCurrency],afterWeightedCollateral:[afterWeighted,input.baseCurrency],capitalRequired:[precisionValid?capitalRequired:null,input.baseCurrency],capitalSlack:[precisionValid?capitalSlack:null,input.baseCurrency],targetWeightedSlack:[afterDebt===null?null:afterWeighted.sub(h.mul(afterDebt)),input.baseCurrency]},
  {feasibility:feasible?'FEASIBLE':'INFEASIBLE',method:'Illustrative W/debt closed form; repayment and collateral rounded up, additional debt rounded down; exact target/capital recheck',excluded:['Validated protocol snapshot and oracle inputs','Protocol eligibility, modes, caps, rounding and liquidity','Gas/variable fees not in supplied fixed cost','Collateral/debt token shock attribution and correlations',...(cap===null?['Unknown actual borrow cap']:[])],warnings:['Weighted collateral, debt and thresholds are manual values in one valuation domain. This is not an Aave/Morpho adapter or a protocol liquidation calculation.','The added collateral amount is an unweighted base-currency value; it is not a token quantity. No debt or collateral asset price is inferred.',...(afterDebt?.n===0n?['No remaining debt: health is undefined, not Infinity or a guarantee of safety.']:[]),...(!precisionValid?['Required lot exceeds debt and the declared convention disallows exact full close; no candidate state is returned.']:[]),...(!targetMet?['The target is not achieved under the supplied assumptions.']:[]),...(positiveBorrowFeeBlocked?['No positive additional debt fits the separate supplied fee budget; no borrowing candidate is returned.']:[]),...(capitalSlack.n<0n?['Required action capital exceeds the supplied available capital.']:[])],constraints:[{name:'target health or no debt',satisfied:targetMet},{name:'available capital',satisfied:capitalSlack.n>=0n},{name:'declared lot convention',satisfied:precisionValid},{name:'positive borrowing fee budget',satisfied:!positiveBorrowFeeBlocked}]});
}
