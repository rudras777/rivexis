import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Decimal} from '../decimal.mjs';
import {evaluateLpYield} from '../lp-yield.mjs';
const fixture=JSON.parse(readFileSync(new URL('lp-yield-reference-v1.json',import.meta.url),'utf8'));
const value=x=>new Decimal(BigInt(x.numerator),BigInt(x.denominator));
test('32 independent terminal-inventory LP scenarios reconcile exact income/costs and rigorous intervals',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,32);
 for(const {input,expected:e} of fixture.cases){const r=evaluateLpYield(input),m=r.financialMetrics;
  for(const [key,expected] of [['initialCapital',e.initial],['holdBenchmark',e.hold],['excludedLockedRewardValue',e.locked],['unlockedRewardValue',e.unlocked]])assert.deepEqual(m[key].exact,expected);
  for(const [prefix,expected] of [['lpValueBeforeIncome',e.lp],['impermanentLoss',e.il],['netLpValue',e.net],['incrementVsHold',e.increment],['netReturnVsInitial',e.netReturn]]){assert.ok(value(m[prefix+'Lower'].exact).cmp(value(expected))<=0,`${prefix} lower`);assert.ok(value(m[prefix+'Upper'].exact).cmp(value(expected))>=0,`${prefix} upper`);assert.ok(Decimal.parse(m[prefix+'Lower'].value).cmp(value(expected))<=0,`${prefix} displayed lower`);assert.ok(Decimal.parse(m[prefix+'Upper'].value).cmp(value(expected))>=0,`${prefix} displayed upper`);}
 }
});
