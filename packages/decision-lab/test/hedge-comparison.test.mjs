import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateHedgeComparison} from '../hedge-comparison.mjs';
import {evaluateLinearScenario} from '../pretrade.mjs';
const base=()=>({schemaVersion:'1',modelId:'manual-hedge-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',assetId:'manual:eth',hedgeAssetId:'manual:eth',asOf:'2026-01-01T00:00:00Z',horizonAt:'2026-01-02T00:00:00Z',sourceLabel:'Manual test assumptions',sourceAsOf:'2026-01-01T00:00:00Z',maximumAgeSeconds:300,positionSide:'LONG',positionNotional:'10000',positionReturn:'-0.1',hedgeSide:'SHORT',hedgeNotional:'10000',hedgeReturn:'-0.08',positionCosts:'5',entryFee:'10',exitFee:'10',fundingPaid:'20',borrowCosts:'0',rollCosts:'0',otherCosts:'0',allocatedMargin:'2000',initialMarginRequirement:'1500',availableCash:'2500'});
const exact=(r,key,n,d='1')=>assert.deepEqual(r.financialMetrics[key].exact,{numerator:n,denominator:d});
test('basis difference and costs leave an explicit loss despite full notional coverage',()=>{
 const input=base(),copy=structuredClone(input),r=evaluateHedgeComparison(input);assert.deepEqual(input,copy);assert.equal(r.status,'PARTIAL');exact(r,'unhedgedNetPnl','-1005');exact(r,'hedgeGrossPnl','800');exact(r,'hedgedNetPnl','-245');exact(r,'incrementalHedgePnl','760');exact(r,'scenarioLossReduction','760');exact(r,'notionalCoverage','1');exact(r,'matchedAssetNetReferenceExposure','0');exact(r,'returnDifference','1','50');assert.equal(r.coverage.sameReturnAssumed,false);assert.equal(r.provenance.providerRequests,0);assert.equal(r.provenance.verifiedObservation,false);assert.equal(r.fundingAssessment.venueValidated,false);
});
test('margin is transferred once, entry fee reduces the account once and funding is signed',()=>{
 const r=evaluateHedgeComparison(base());exact(r,'minimumOpeningCash','1510');exact(r,'cashAfterAllocation','500');exact(r,'initialCapitalAfterEntryFee','1990');exact(r,'theoreticalEndingHedgeAccount','2760');assert.equal(r.fundingAssessment.status,'DECLARED_INPUTS_COVERED');
 const credit=evaluateHedgeComparison({...base(),fundingPaid:'-20'});exact(credit,'totalHedgeCosts','0');exact(credit,'hedgedNetPnl','-205');exact(credit,'theoreticalEndingHedgeAccount','2800');
});
test('same-direction, short covered positions, cross-asset and overhedge are explicit',()=>{
 const same=evaluateHedgeComparison({...base(),hedgeSide:'LONG'});assert.equal(same.coverage.relationship,'SAME_DIRECTION');exact(same,'hedgedNetPnl','-1845');
 const cross=evaluateHedgeComparison({...base(),hedgeAssetId:'manual:btc',hedgeNotional:'20000'});assert.equal(cross.coverage.assetMatch,'CROSS_ASSET');assert.equal(cross.coverage.overhedged,true);assert.equal(cross.financialMetrics.matchedAssetNetReferenceExposure.exact,null);exact(cross,'notionalCoverage','2');
 const short=evaluateHedgeComparison({...base(),positionSide:'SHORT',hedgeSide:'LONG',positionReturn:'0.1',hedgeReturn:'0.1'});exact(short,'unhedgedNetPnl','-1005');exact(short,'hedgedNetPnl','-45');
});
test('missing costs do not turn into zero; common missing cost can cancel only in incremental PnL',()=>{
 for(const key of ['entryFee','exitFee','fundingPaid','borrowCosts','rollCosts','otherCosts']){const r=evaluateHedgeComparison({...base(),[key]:null});assert.equal(r.financialMetrics.hedgedNetPnl.exact,null);assert.equal(r.financialMetrics.incrementalHedgePnl.exact,null);assert.equal(r.financialMetrics.theoreticalEndingHedgeAccount.exact,null);assert.ok(r.missingCosts.includes(key));exact(r,'unhedgedNetPnl','-1005');}
 const common=evaluateHedgeComparison({...base(),positionCosts:null});assert.equal(common.financialMetrics.unhedgedNetPnl.exact,null);assert.equal(common.financialMetrics.hedgedNetPnl.exact,null);exact(common,'incrementalHedgePnl','760');
});
test('known cash or entry shortfalls outrank unknown margin; maintenance and liquidation remain unverified',()=>{
 for(const change of [{availableCash:'1999'},{allocatedMargin:'1509'},{allocatedMargin:'9',initialMarginRequirement:null}]){const r=evaluateHedgeComparison({...base(),...change});assert.equal(r.status,'INFEASIBLE');assert.equal(r.fundingAssessment.status,'DECLARED_SHORTFALL');}
 const unknown=evaluateHedgeComparison({...base(),initialMarginRequirement:null});assert.equal(unknown.fundingAssessment.status,'UNKNOWN');assert.equal(unknown.financialMetrics.minimumOpeningCash.exact,null);
 const deficit=evaluateHedgeComparison({...base(),hedgeReturn:'1'});assert.equal(deficit.scenarioAccountState,'THEORETICAL_DEFICIT');exact(deficit,'theoreticalCapitalDeficit','8040');assert.ok(deficit.excludedConstraints.some(s=>s.includes('liquidation')));
});
test('zero-price shock, zero hedge, stale boundary and undefined outputs remain honest',()=>{
 const crash=evaluateHedgeComparison({...base(),positionReturn:'-1',hedgeReturn:'-1'});exact(crash,'hedgedNetPnl','-45');
 const zero=evaluateHedgeComparison({...base(),hedgeNotional:'0',allocatedMargin:'0',initialMarginRequirement:'0',entryFee:'0',exitFee:'0',fundingPaid:'0',borrowCosts:'0',rollCosts:'0',otherCosts:'0'});assert.equal(zero.coverage.relationship,'NO_HEDGE');exact(zero,'incrementalHedgePnl','0');exact(zero,'hedgedNetPnl','-1005');
 assert.throws(()=>evaluateHedgeComparison({...base(),hedgeNotional:'0'}),{code:'INVALID_ZERO_HEDGE'});
 assert.equal(evaluateHedgeComparison({...base(),sourceAsOf:'2025-12-31T23:55:00Z'}).source.status,'WITHIN_DECLARED_AGE');assert.equal(evaluateHedgeComparison({...base(),sourceAsOf:'2025-12-31T23:54:59Z'}).status,'STALE');
});
test('same cash-cost case agrees with the unchanged linear-contract kernel',()=>{
 const input=base(),combined=evaluateHedgeComparison(input),linear=evaluateLinearScenario({schemaVersion:'1',modelId:'manual-linear',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',assetId:'manual:eth',asOf:input.asOf,side:'SHORT',quantity:'100',multiplier:'1',entryPrice:'100',exitPrice:'92',allocatedEquity:'2000',entryFee:'10',exitFeeRate:'0',fundingPaid:'20',otherCosts:'10'});
 assert.deepEqual(combined.financialMetrics.hedgeGrossPnl.exact,linear.financialMetrics.grossPnL.exact);assert.deepEqual(combined.financialMetrics.incrementalHedgePnl.exact,linear.financialMetrics.netPnL.exact);assert.deepEqual(combined.financialMetrics.theoreticalEndingHedgeAccount.exact,linear.financialMetrics.theoreticalRemainingEquity.exact);
});
test('unsupported structures, invalid returns and accessors fail before any result',()=>{
 for(const change of [{dataMode:'VERIFIED_OBSERVATION'},{positionReturn:'-1.000000000000000000000000000000000001'},{hedgeReturn:0.1},{allocatedMargin:'-1'},{sourceAsOf:'2026-01-01T00:00:01Z'},{horizonAt:'2026-01-01T00:00:00Z'},{maximumAgeSeconds:0},{positionSide:'OPTION'},{sourceLabel:'bad\nlabel'},{marginTier:1}])assert.throws(()=>evaluateHedgeComparison({...base(),...change}));
 let touched=false;const input=base();Object.defineProperty(input,'entryFee',{enumerable:true,get(){touched=true;return '10'}});assert.throws(()=>evaluateHedgeComparison(input),{code:'INVALID_RECORD'});assert.equal(touched,false);assert.ok(Object.isFrozen(evaluateHedgeComparison(base()).fundingAssessment));
});
