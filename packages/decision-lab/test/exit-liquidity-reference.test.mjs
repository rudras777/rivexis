import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateOrderbookExit,evaluateConstantProductExit} from '../exit-liquidity.mjs';
const fixture=JSON.parse(readFileSync(new URL('exit-liquidity-reference-v1.json',import.meta.url),'utf8'));
test('64 independent Fraction depth and constant-product vectors match exact fractions',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,64);
 for(const {input,expected} of fixture.cases){const result=(input.modelId==='manual-orderbook-exit'?evaluateOrderbookExit:evaluateConstantProductExit)(input);for(const [key,value] of Object.entries(expected))assert.deepEqual(result.financialMetrics[key].exact,value,`${input.modelId}/${key}`);}
});
