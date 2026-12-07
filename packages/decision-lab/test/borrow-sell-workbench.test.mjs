import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {evaluateBorrowSellScenario,borrowSellEconomicRequest,createBorrowSellEvidence,Decimal} from '../index.mjs';
const state={schemaVersion:'1',baseCurrency:'USD',asOf:'2026-12-06T00:00:00Z',cash:'0',assets:[{id:'manual:token',quantity:'10',price:'1000',decimals:18}],liabilities:[]};
const planning={schemaVersion:'1',modelId:'manual-cash-goal-planning',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',currentState:state,assetId:'manual:token',requiredWithdrawal:'2000',saleExecutionPrice:'1000',saleQuantityLot:'0.01',saleFeeFixed:'0',saleFeeRate:'0',liabilityId:'loan',borrowPrincipalLot:'0.01',borrowFeeFixed:'0',borrowFeeRate:'0',borrowPrincipalCap:null};
const request={schemaVersion:'1',modelId:'manual-borrow-sell-scenario',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',planning,horizonAt:'2027-12-06T00:00:00Z',terminalPrices:[{assetId:'manual:token',price:'1000'}],debtInterestTerms:[{liabilityId:'loan',terms:{convention:'SIMPLE_ACT_365F',annualRate:'0.1'}}],minimumEndingEquity:null,selectedMetric:'ENDING_EQUITY'};
const exact=(metric,value)=>assert.equal(new Decimal(BigInt(metric.exact.numerator),BigInt(metric.exact.denominator)).cmp(Decimal.parse(value)),0);
test('common cash goal reproduces equal-withdrawal sale and loan outcomes with no-action retained',()=>{
 const result=evaluateBorrowSellScenario(request);
 assert.equal(result.status,'PARTIAL');assert.equal(result.provenance.providerRequests,0);
 assert.deepEqual(result.comparison.candidates.map(row=>row.id),['no-action','sell','borrow']);
 assert.equal(result.comparison.candidates[0].status,'INFEASIBLE');
 exact(result.comparison.candidates[1].financialMetrics.endingEquity,'8000');
 exact(result.comparison.candidates[2].financialMetrics.endingEquity,'7800');
 exact(result.financialMetrics.loanMinusSale,'-200');exact(result.financialMetrics.breakEvenAssetPrice,'1100');
 const higher=evaluateBorrowSellScenario({...request,terminalPrices:[{assetId:'manual:token',price:'1200'}]});
 exact(higher.comparison.candidates[1].financialMetrics.endingEquity,'9600');exact(higher.comparison.candidates[2].financialMetrics.endingEquity,'9800');
});
test('known infeasible loan is preserved in planning and never substituted by a fake comparison',()=>{
 const result=evaluateBorrowSellScenario({...request,planning:{...planning,borrowPrincipalCap:'0'}});
 assert.equal(result.plan.candidates[1].status,'INFEASIBLE');assert.equal(result.plan.candidates[1].actions,null);
 assert.deepEqual(result.comparison.candidates.map(row=>row.id),['no-action','sell']);
 assert.equal(result.financialMetrics.loanMinusSale.exact,null);assert.equal(result.financialMetrics.breakEvenAssetPrice.exact,null);
});
test('already funded objective keeps one genuine no-action path and charges no fictional fees',()=>{
 const result=evaluateBorrowSellScenario({...request,planning:{...planning,currentState:{...state,cash:'3000'},saleFeeFixed:'10',borrowFeeFixed:'10'}});
 assert.deepEqual(result.comparison.candidates.map(row=>row.id),['no-action']);
 assert.equal(result.comparison.candidates[0].status,'COMPLETE');
 assert.ok(result.plan.candidates.every(row=>row.status==='NO_ACTION_REQUIRED'));
});
test('missing marks or rates cannot manufacture comparable outcomes or break-even',()=>{
 for(const changes of [{terminalPrices:[]},{debtInterestTerms:[]}]){
  const result=evaluateBorrowSellScenario({...request,...changes});
  assert.equal(result.financialMetrics.loanMinusSale.exact,null);assert.equal(result.financialMetrics.breakEvenAssetPrice.exact,null);
  assert.ok(result.comparison.candidates.some(row=>row.status==='UNAVAILABLE'));
 }
});
test('evaluation and fingerprinting never freeze or modify caller-owned input',()=>{
 const input=structuredClone(request),before=JSON.stringify(input),result=evaluateBorrowSellScenario(input);
 borrowSellEconomicRequest(input);assert.equal(JSON.stringify(input),before);
 assert.equal(Object.isFrozen(input.planning.currentState),false);assert.equal(Object.isFrozen(input.terminalPrices),false);
 input.terminalPrices[0].price='1200';assert.equal(result.comparisonInput.terminalPrices[0].price,'1000');
 assert.ok(Object.isFrozen(result.comparisonInput.terminalPrices[0]));
});
test('economic digest normalizes exact decimals, defaults and unordered identity lists',()=>{
 const changed=structuredClone(request);changed.planning.requiredWithdrawal='2000.00';changed.planning.currentState.restrictedCash='0.00';changed.planning.currentState.assets[0].lockedQuantity='0';changed.planning.currentState.assets[0].collateralQuantity='0';changed.terminalPrices[0].price='1000.0';
 assert.equal(borrowSellEconomicRequest(changed),borrowSellEconomicRequest(request));
 assert.notEqual(borrowSellEconomicRequest({...request,planning:{...planning,borrowPrincipalCap:'0'}}),borrowSellEconomicRequest(request));
 assert.notEqual(borrowSellEconomicRequest({...request,horizonAt:'2028-12-06T00:00:00Z'}),borrowSellEconomicRequest(request));
});
test('SHA256 agrees independently and export clock stays outside the economic digest',async()=>{
 const a=await createBorrowSellEvidence(request,{generatedAt:'2026-12-06T00:01:00Z'}),b=await createBorrowSellEvidence(request,{generatedAt:'2026-12-06T00:02:00Z'});
 assert.equal(a.requestFingerprint,'sha256:'+createHash('sha256').update(borrowSellEconomicRequest(request)).digest('hex'));
 assert.equal(a.requestFingerprint,b.requestFingerprint);assert.notEqual(a.generatedAt,b.generatedAt);
 assert.equal(a.provenance.verifiedObservation,false);assert.ok(Object.isFrozen(a));
});
test('unsupported classifications, unexpected fields and unavailable hashing fail closed',async()=>{
 for(const changes of [{dataMode:'VERIFIED_OBSERVATION'},{extra:true},{modelId:'__proto__'}])assert.throws(()=>evaluateBorrowSellScenario({...request,...changes}));
 await assert.rejects(()=>createBorrowSellEvidence(request,{generatedAt:'2026-12-06T00:01:00Z',cryptoProvider:null}));
 await assert.rejects(()=>createBorrowSellEvidence(request,{generatedAt:'invalid'}));
});
test('both impossible constructors retain reasons and leave only an infeasible baseline',()=>{
 const result=evaluateBorrowSellScenario({...request,planning:{...planning,borrowPrincipalCap:'0',currentState:{...state,assets:[{...state.assets[0],lockedQuantity:'10'}]}}});
 assert.ok(result.plan.candidates.every(row=>row.status==='INFEASIBLE'&&row.reason));
 assert.equal(result.comparison.candidates.length,1);assert.equal(result.comparison.candidates[0].status,'INFEASIBLE');
 assert.equal(result.financialMetrics.breakEvenAssetPrice.exact,null);
});
test('minimum ending equity prevents a numerical difference from being reported as comparable',()=>{
 const result=evaluateBorrowSellScenario({...request,minimumEndingEquity:'7900'});
 assert.equal(result.comparison.candidates[1].comparisonEligible,true);assert.equal(result.comparison.candidates[2].comparisonEligible,false);
 assert.equal(result.financialMetrics.loanMinusSale.exact,null);
});
test('unordered marks, holdings and rate identities canonicalize without collapsing numeric IDs',()=>{
 const input=structuredClone(request);input.planning.currentState.assets.push({id:'manual:other',quantity:'1',price:'2',decimals:18});
 input.terminalPrices.push({assetId:'manual:other',price:'3'});
 input.debtInterestTerms.push({liabilityId:'2',terms:{convention:'SIMPLE_ACT_365F',annualRate:'0'}});
 const reordered=structuredClone(input);reordered.planning.currentState.assets.reverse();reordered.terminalPrices.reverse();reordered.debtInterestTerms.reverse();
 assert.equal(borrowSellEconomicRequest(input),borrowSellEconomicRequest(reordered));
 assert.match(borrowSellEconomicRequest(input),/"liabilityId":"2"/);
});
test('financial equality retains a failed minimum-equity constraint at the break-even mark',()=>{
 const result=evaluateBorrowSellScenario({...request,terminalPrices:[{assetId:'manual:token',price:'1200'}],minimumEndingEquity:'9500'});
 assert.ok(result.comparison.candidates.slice(1).every(row=>row.comparisonEligible));
 exact(result.financialMetrics.breakEvenAssetPrice,'1100');
 assert.equal(result.breakEvenConstraints.equalTerminalEquity,true);assert.equal(result.breakEvenConstraints.suppliedMinimumEquityMet,false);
});
