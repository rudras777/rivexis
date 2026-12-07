import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {planManualCashGoal} from '../index.mjs';
test('32 independent Fraction vectors reconcile net cash, quote fees, lot ceilings and known cap failure',async()=>{
 const reference=JSON.parse(await readFile(new URL('./cash-goal-reference-v1.json',import.meta.url),'utf8'));assert.equal(reference.cases.length,32);
 for(const [index,vector] of reference.cases.entries()){
  const result=planManualCashGoal(vector.input),observed={shortfall:result.financialMetrics.newUsableCashShortfall.exact};
  for(const row of result.candidates)observed[row.id]={status:row.status,grossAmount:row.financialMetrics.grossAmount.exact,fee:row.financialMetrics.fee.exact,availableCashAfter:row.financialMetrics.availableCashAfter?.exact??null,withdrawalSurplus:row.financialMetrics.withdrawalSurplus?.exact??null};
  assert.deepEqual(observed,vector.expected,`case${index}`);
 }
});
