import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeState,stateMetrics,transition} from '../index.mjs';
const reference=JSON.parse(readFileSync(new URL('./reference-v1.json',import.meta.url),'utf8'));
test('64 independent Python Fraction vectors reconcile exactly with cash, debt and trade accounting',()=>{
 for(const {id,input:i,expected:e} of reference.cases){
  const state=normalizeState({schemaVersion:'1',baseCurrency:'USD',asOf:'2026-12-06T00:00:00Z',cash:i.cash,assets:[{id:'manual:reference',quantity:i.quantity,price:i.price,decimals:18}],liabilities:[{id:'debt',assetId:'currency:usd',quantity:i.debt,price:'1'}]});
  assert.deepEqual(stateMetrics(state).equity.toJSON(),e.equity,id);
  const buy=transition(state,{kind:'buy',assetId:'manual:reference',quantity:i.bought,executionPrice:i.price,fee:i.fee});
  assert.deepEqual(buy.state.cash.toJSON(),e.cashAfterBuy,id);assert.deepEqual(buy.state.assets[0].quantity.toJSON(),e.quantityAfterBuy,id);assert.deepEqual(stateMetrics(buy.state).equity.toJSON(),e.equityAfterBuy,id);
  const borrow=transition(state,{kind:'borrow',liabilityId:'new',amount:i.borrowing,fee:i.fee});
  assert.deepEqual(borrow.state.cash.toJSON(),e.cashAfterBorrow,id);assert.deepEqual(stateMetrics(borrow.state).equity.toJSON(),e.equityAfterBorrow,id);
 }
});
