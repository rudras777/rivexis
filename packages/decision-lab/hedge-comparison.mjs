/** Declared linear exposure scenarios only; no venue, margin or execution adapter. */
import {Decimal,ZERO,ONE,nonnegative,positive,requireValue} from './decimal.mjs';
import {assetId,timestamp} from './contracts.mjs';
import {manualInput,manualOutput} from './manual-model-contract.mjs';

const costFields=['positionCosts','entryFee','exitFee','fundingPaid','borrowCosts','rollCosts','otherCosts'];
const maximum=(a,b)=>a.cmp(b)>0?a:b;
export function evaluateHedgeComparison(input){
 const request=manualInput(input,'manual-hedge-comparison',['assetId','hedgeAssetId','horizonAt','sourceLabel','sourceAsOf','maximumAgeSeconds','positionSide','positionNotional','positionReturn','hedgeSide','hedgeNotional','hedgeReturn','allocatedMargin','initialMarginRequirement','availableCash',...costFields]);
 const coveredAsset=assetId(request.assetId),hedgeAsset=assetId(request.hedgeAssetId);
 timestamp(request.horizonAt);timestamp(request.sourceAsOf);
 requireValue(request.horizonAt>request.asOf,'INVALID_HORIZON','Horizon must follow the scenario valuation time');
 requireValue(request.sourceAsOf<=request.asOf,'FUTURE_SOURCE','Source time cannot follow the scenario valuation time');
 requireValue(Number.isSafeInteger(request.maximumAgeSeconds)&&request.maximumAgeSeconds>=1&&request.maximumAgeSeconds<=31536000,'INVALID_LIMIT','Choose a source-age limit from1 to31536000 seconds');
 requireValue(typeof request.sourceLabel==='string'&&request.sourceLabel.trim().length>0&&request.sourceLabel.length<=160&&!/[\u0000-\u001f\u007f]/.test(request.sourceLabel),'INVALID_SOURCE','Supply a source label from1 to160 characters');
 requireValue(['LONG','SHORT'].includes(request.positionSide)&&['LONG','SHORT'].includes(request.hedgeSide),'INVALID_SIDE','Choose LONG or SHORT for each exposure');
 const position=positive(request.positionNotional,'Covered position notional'),hedge=nonnegative(request.hedgeNotional,'Hedge notional'),positionReturn=Decimal.parse(request.positionReturn),hedgeReturn=Decimal.parse(request.hedgeReturn);
 requireValue(positionReturn.cmp(ONE.neg())>=0&&hedgeReturn.cmp(ONE.neg())>=0,'INVALID_RETURN','Underlying and hedge reference-price returns cannot fall below -100%');
 const allocated=nonnegative(request.allocatedMargin,'Allocated hedge account capital'),cash=nonnegative(request.availableCash,'Unencumbered cash');
 const margin=request.initialMarginRequirement===null?null:nonnegative(request.initialMarginRequirement,'Declared initial margin requirement');
 const costs=Object.fromEntries(costFields.map(key=>[key,request[key]===null?null:key==='fundingPaid'?Decimal.parse(request[key]):nonnegative(request[key],key)]));
 if(hedge.n===0n)requireValue(allocated.n===0n&&margin!==null&&margin.n===0n&&costFields.filter(key=>key!=='positionCosts').every(key=>costs[key]!==null&&costs[key].n===0n),'INVALID_ZERO_HEDGE','Zero hedge notional requires zero hedge capital, declared margin and hedge costs');
 const sign=side=>side==='LONG'?ONE:ONE.neg(),signedPosition=position.mul(sign(request.positionSide)),signedHedge=hedge.mul(sign(request.hedgeSide));
 const positionPnl=signedPosition.mul(positionReturn),hedgePnl=signedHedge.mul(hedgeReturn),hedgeCostKeys=costFields.filter(key=>key!=='positionCosts');
 const knownHedgeCosts=hedgeCostKeys.reduce((total,key)=>total.add(costs[key]??ZERO),ZERO),hedgeCostsKnown=hedgeCostKeys.every(key=>costs[key]!==null),netHedge=hedgeCostsKnown?hedgePnl.sub(knownHedgeCosts):null;
 const baseline=costs.positionCosts===null?null:positionPnl.sub(costs.positionCosts),hedged=baseline!==null&&netHedge!==null?baseline.add(netHedge):null;
 const baselineLoss=baseline===null?null:maximum(baseline.neg(),ZERO),hedgedLoss=hedged===null?null:maximum(hedged.neg(),ZERO);
 const openingMinimum=margin!==null&&costs.entryFee!==null?margin.add(costs.entryFee):null,afterEntry=costs.entryFee===null?null:allocated.sub(costs.entryFee);
 let fundingStatus='DECLARED_INPUTS_COVERED';const failures=[];
 if(allocated.cmp(cash)>0)failures.push('ALLOCATION_EXCEEDS_AVAILABLE_CASH');
 if(afterEntry!==null&&afterEntry.n<0n)failures.push('ENTRY_FEE_EXCEEDS_ALLOCATION');
 if(margin!==null&&afterEntry!==null&&afterEntry.cmp(margin)<0)failures.push('INITIAL_MARGIN_SHORTFALL');
 if(failures.length)fundingStatus='DECLARED_SHORTFALL';else if(openingMinimum===null)fundingStatus='UNKNOWN';
 const endingAccount=netHedge===null?null:allocated.add(netHedge),sameAsset=coveredAsset===hedgeAsset,ratio=hedge.div(position),opposing=request.positionSide!==request.hedgeSide;
 const age=(Date.parse(request.asOf)-Date.parse(request.sourceAsOf))/1000,stale=age>request.maximumAgeSeconds;
 const status=stale?'STALE':fundingStatus==='DECLARED_SHORTFALL'?'INFEASIBLE':'PARTIAL';
 const method='Signed declared position notional × position return plus signed linear hedge notional × hedge return, less explicit common position costs and hedge cash costs. Positive funding is paid; negative funding is received. Allocated margin is a cash transfer, never a fee.';
 return manualOutput(request,{
  positionScenarioPnl:[positionPnl,request.baseCurrency],hedgeGrossPnl:[hedgePnl,request.baseCurrency],knownHedgeCosts:[knownHedgeCosts,request.baseCurrency],totalHedgeCosts:[hedgeCostsKnown?knownHedgeCosts:null,request.baseCurrency],unhedgedNetPnl:[baseline,request.baseCurrency],hedgedNetPnl:[hedged,request.baseCurrency],incrementalHedgePnl:[netHedge,request.baseCurrency],unhedgedLoss:[baselineLoss,request.baseCurrency],hedgedLoss:[hedgedLoss,request.baseCurrency],scenarioLossReduction:[baselineLoss!==null&&hedgedLoss!==null?baselineLoss.sub(hedgedLoss):null,request.baseCurrency],notionalCoverage:[ratio,'fraction'],grossReferenceExposure:[position.add(hedge),request.baseCurrency],matchedAssetNetReferenceExposure:[sameAsset?signedPosition.add(signedHedge):null,request.baseCurrency],returnDifference:[hedgeReturn.sub(positionReturn),'fraction'],minimumOpeningCash:[openingMinimum,request.baseCurrency],allocatedHedgeCapital:[allocated,request.baseCurrency],cashAfterAllocation:[cash.sub(allocated),request.baseCurrency],initialCapitalAfterEntryFee:[afterEntry,request.baseCurrency],declaredMarginGap:[margin!==null&&afterEntry!==null?maximum(margin.sub(afterEntry),ZERO):null,request.baseCurrency],theoreticalEndingHedgeAccount:[endingAccount,request.baseCurrency],theoreticalCapitalDeficit:[endingAccount===null?null:maximum(endingAccount.neg(),ZERO),request.baseCurrency]
 },method,{status,assetId:coveredAsset,hedgeAssetId:hedgeAsset,horizonAt:request.horizonAt,source:{sourceClass:'MANUAL_HYPOTHETICAL',label:request.sourceLabel,asOf:request.sourceAsOf,ageSeconds:age,maximumAgeSeconds:request.maximumAgeSeconds,status:stale?'STALE':'WITHIN_DECLARED_AGE'},fundingAssessment:{status:fundingStatus,failures,venueValidated:false},coverage:{relationship:hedge.n===0n?'NO_HEDGE':opposing?'OPPOSING':'SAME_DIRECTION',assetMatch:sameAsset?'SAME_ASSET':'CROSS_ASSET',overhedged:opposing&&ratio.cmp(ONE)>0,sameReturnAssumed:false},missingCosts:costFields.filter(key=>costs[key]===null),scenarioAccountState:endingAccount===null?'UNKNOWN':endingAccount.n<0n?'THEORETICAL_DEFICIT':'THEORETICAL_NONNEGATIVE',constraintCompleteness:'PARTIAL',excludedConstraints:['Venue maintenance margin, liquidation timing and executable hedge availability','Inverse/quanto contracts, options and nonlinear payoffs','Empirical correlation, probabilities and optimal hedge sizing','Tax, collateral eligibility, cross-margin offsets and guaranteed funding/roll execution'],warnings:['Scenario results remain conditional even when declared opening inputs are covered. An actual venue may liquidate before the horizon.','Reference-price returns and asset identities are explicitly supplied. Same-asset instruments can diverge; cross-asset notionals are not netted into a matched exposure.','Known-cost totals exclude missing costs; full net P&L and account outcome remain undefined when required costs are unknown.','Positive theoretical account capital is not margin compliance or a guarantee of protection. No transaction, quote, market forecast or continuous monitoring is provided.']});
}
