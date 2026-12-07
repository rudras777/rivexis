import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compareBorrowVsSell} from '../index.mjs';
test('32 independent Fraction comparison cases reconcile external cash, fees, debt service and break-even',async()=>{
 const reference=JSON.parse(await readFile(new URL('./comparison-reference-v1.json',import.meta.url),'utf8'));assert.equal(reference.cases.length,32);
 for(const [index,vector] of reference.cases.entries()){
  const r=compareBorrowVsSell(vector.input,{sellCandidateId:'sell',borrowCandidateId:'borrow'}),[,sell,borrow]=r.comparison.candidates;
  assert.equal(sell.status,'COMPLETE');assert.equal(borrow.status,'COMPLETE');assert.equal(r.comparison.candidates[0].status,'INFEASIBLE');
  const observed={saleEquity:sell.financialMetrics.endingEquity.exact,loanEquity:borrow.financialMetrics.endingEquity.exact,saleWealthWithWithdrawal:sell.financialMetrics.totalWealthIncludingWithdrawal.exact,loanWealthWithWithdrawal:borrow.financialMetrics.totalWealthIncludingWithdrawal.exact,saleFee:sell.financialMetrics.actionFees.exact,loanFee:borrow.financialMetrics.actionFees.exact,loanTotalInterest:borrow.financialMetrics.interestAccruedAtTerminalMarks.exact,loanTotalDebt:borrow.financialMetrics.endingLiabilities.exact,breakEven:r.breakEvenAssetPrice.exact,loanMinusSale:r.terminalEquityDifference.exact};
  assert.deepEqual(observed,vector.expected,`case${index}`);
 }
});
