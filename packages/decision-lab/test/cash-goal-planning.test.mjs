import test from 'node:test';
import assert from 'node:assert/strict';
import {planManualCashGoal,compareBorrowVsSell,Decimal,restoreStateSnapshot,stateMetrics} from '../index.mjs';
const state={schemaVersion:'1',baseCurrency:'USD',asOf:'2026-12-06T00:00:00Z',cash:'0',restrictedCash:'0',assets:[{id:'manual:token',quantity:'10',price:'1000',decimals:18,lockedQuantity:'0',collateralQuantity:'0'}],liabilities:[]};
const input={schemaVersion:'1',modelId:'manual-cash-goal-planning',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',currentState:state,assetId:'manual:token',requiredWithdrawal:'2000',saleExecutionPrice:'1000',saleQuantityLot:'0.01',saleFeeFixed:'0',saleFeeRate:'0',liabilityId:'loan',borrowPrincipalLot:'0.01',borrowFeeFixed:'0',borrowFeeRate:'0',borrowPrincipalCap:null};
const exact=(metric,value)=>assert.equal(new Decimal(BigInt(metric.exact.numerator),BigInt(metric.exact.denominator)).cmp(Decimal.parse(value)),0);
test('mandate cash objective constructs2unit sale and2000loan without inventing principal profit',()=>{
 const result=planManualCashGoal(input),[sale,loan]=result.candidates;
 exact(sale.financialMetrics.grossAmount,'2');exact(loan.financialMetrics.grossAmount,'2000');
 assert.equal(sale.status,'FEASIBLE');assert.equal(loan.status,'FEASIBLE');
 assert.equal(stateMetrics(restoreStateSnapshot(loan.afterState)).equity.cmp(Decimal.parse('10000')),0);
 const comparison={schemaVersion:'1',modelId:'manual-strategy-comparison',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:state.asOf,horizonAt:'2027-12-06T00:00:00Z',currentState:state,terminalPrices:[{assetId:'manual:token',price:'1000'}],debtInterestTerms:[{liabilityId:'loan',terms:{convention:'SIMPLE_ACT_365F',annualRate:'0.1'}}],requiredWithdrawal:'2000',minimumEndingEquity:null,selectedMetric:'ENDING_EQUITY',candidates:result.candidates.map(row=>({id:row.id,actions:row.actions}))};
 const constant=compareBorrowVsSell(comparison,{sellCandidateId:'sell',borrowCandidateId:'borrow'});
 exact(constant.comparison.candidates.find(row=>row.id==='sell').financialMetrics.endingEquity,'8000');
 exact(constant.comparison.candidates.find(row=>row.id==='borrow').financialMetrics.endingEquity,'7800');exact(constant.breakEvenAssetPrice,'1100');
 const higher=compareBorrowVsSell({...comparison,terminalPrices:[{assetId:'manual:token',price:'1200'}]},{sellCandidateId:'sell',borrowCandidateId:'borrow'});
 exact(higher.comparison.candidates.find(row=>row.id==='sell').financialMetrics.endingEquity,'9600');exact(higher.comparison.candidates.find(row=>row.id==='borrow').financialMetrics.endingEquity,'9800');
 assert.equal(constant.comparison.candidates[0].id,'no-action');assert.equal(constant.comparison.candidates[0].status,'INFEASIBLE');
});
test('quote fees and principal fees are grossed up then rounded conservatively and forward checked',()=>{
 const result=planManualCashGoal({...input,requiredWithdrawal:'100',saleExecutionPrice:'10',saleFeeFixed:'1',saleFeeRate:'0.01',saleQuantityLot:'0.1',borrowFeeFixed:'2',borrowFeeRate:'0.02',borrowPrincipalLot:'1',currentState:{...state,assets:[{...state.assets[0],quantity:'100'}]}});
 const [sale,loan]=result.candidates;exact(sale.financialMetrics.grossAmount,'10.3');exact(sale.financialMetrics.fee,'2.03');exact(sale.financialMetrics.withdrawalSurplus,'0.97');
 exact(loan.financialMetrics.grossAmount,'105');exact(loan.financialMetrics.fee,'4.1');exact(loan.financialMetrics.withdrawalSurplus,'0.9');
});
test('restricted cash cannot be spent and fixed fees are zero when no new action is required',()=>{
 const restricted=planManualCashGoal({...input,currentState:{...state,cash:'2000',restrictedCash:'1500'}});
 exact(restricted.financialMetrics.newUsableCashShortfall,'1500');exact(restricted.candidates[0].financialMetrics.grossAmount,'1.5');
 const funded=planManualCashGoal({...input,currentState:{...state,cash:'3000'},saleFeeFixed:'10',borrowFeeFixed:'10'});
 for(const row of funded.candidates){assert.equal(row.status,'NO_ACTION_REQUIRED');assert.deepEqual(row.actions,[]);exact(row.financialMetrics.fee,'0')}
});
test('insufficient unlocked holdings and known zero loan cap do not fabricate usable candidates',()=>{
 const result=planManualCashGoal({...input,currentState:{...state,assets:[{...state.assets[0],lockedQuantity:'9',collateralQuantity:'9'}]},borrowPrincipalCap:'0'});
 for(const row of result.candidates){assert.equal(row.status,'INFEASIBLE');assert.equal(row.actions,null);assert.equal(row.afterState,null)}
 const unknown=planManualCashGoal(input);assert.equal(unknown.candidates[1].status,'FEASIBLE');assert.equal(unknown.constraintCompleteness,'PARTIAL');assert.ok(unknown.excludedConstraints.includes('Unknown actual loan principal cap'));
});
test('a fee or amount outside existing exact finite operands is unsupported, never silently rounded',()=>{
 const result=planManualCashGoal({...input,requiredWithdrawal:'0.'+'0'.repeat(35)+'1',saleExecutionPrice:'0.'+'0'.repeat(35)+'1',saleQuantityLot:'0.000000000000000001',saleFeeRate:'0.000000000000000001',borrowPrincipalLot:'0.'+'0'.repeat(35)+'1',borrowFeeRate:'0.'+'0'.repeat(35)+'1'});
 for(const row of result.candidates){assert.equal(row.status,'UNSUPPORTED');assert.equal(row.actions,null);assert.equal(row.afterState,null)}
});
test('foreign-denominated debt identity cannot be reused as a base-currency loan',()=>{
 const result=planManualCashGoal({...input,currentState:{...state,liabilities:[{id:'loan',assetId:'manual:token',quantity:'1',price:'1000'}]}});
 assert.equal(result.candidates[0].status,'FEASIBLE');assert.equal(result.candidates[1].status,'UNSUPPORTED');assert.equal(result.candidates[1].reason.code,'UNSUPPORTED');
});
test('planning is immutable, deterministic and money remains exact beyond binary safe integers',()=>{
 const before=JSON.stringify(input),result=planManualCashGoal(input);assert.equal(JSON.stringify(input),before);assert.deepEqual(planManualCashGoal(input),result);assert.ok(Object.isFrozen(result.candidates[0].actions[0]));
 const huge=planManualCashGoal({...input,requiredWithdrawal:'9007199254740993',borrowPrincipalLot:'1'});exact(huge.candidates[1].financialMetrics.grossAmount,'9007199254740993');assert.equal(huge.candidates[0].status,'INFEASIBLE');
});
test('higher stated fees cannot lower required gross amounts over101fee points',()=>{
 let previousSale=Decimal.parse('0'),previousLoan=Decimal.parse('0');
 for(let i=0;i<=100;i++){
  const fee=new Decimal(BigInt(i),1000n).toDecimal(3),result=planManualCashGoal({...input,currentState:{...state,assets:[{...state.assets[0],quantity:'100'}]},saleFeeRate:fee,borrowFeeRate:fee});
  const values=result.candidates.map(row=>new Decimal(BigInt(row.financialMetrics.grossAmount.exact.numerator),BigInt(row.financialMetrics.grossAmount.exact.denominator)));
  assert.ok(values[0].cmp(previousSale)>=0&&values[1].cmp(previousLoan)>=0);[previousSale,previousLoan]=values;
 }
});
for(const changes of [{saleFeeRate:'1'},{borrowFeeRate:'1'},{requiredWithdrawal:'-1'},{saleQuantityLot:'0'},{liabilityId:'__proto__'},{dataMode:'VERIFIED_OBSERVATION'},{extra:'x'},{saleFeeFixed:0},{saleQuantityLot:'0.0000000000000000001'}])test(`planner rejects invalid contract ${JSON.stringify(changes)}`,()=>assert.throws(()=>planManualCashGoal({...input,...changes})));
