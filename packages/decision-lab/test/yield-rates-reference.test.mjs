import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateRateYield} from '../yield-rates.mjs';
const fixture=JSON.parse(readFileSync(new URL('yield-rates-reference-v1.json',import.meta.url),'utf8'));
test('32 independent Fraction APR/APY/period products and expense/unlock scenarios match exact values',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,32);
 for(const {input,expected,factor} of fixture.cases){const result=evaluateRateYield(input);assert.deepEqual(result.rates.factor.toJSON(),factor);for(const [key,value] of Object.entries(expected))assert.deepEqual(result.financialMetrics[key].exact,value,`${input.rate.convention}/${key}`);}
});
