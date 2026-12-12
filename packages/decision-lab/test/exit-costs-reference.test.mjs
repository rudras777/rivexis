import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateExitCosts} from '../exit-costs.mjs';
const fixture=JSON.parse(readFileSync(new URL('exit-costs-reference-v1.json',import.meta.url),'utf8'));
test('32 independent Fraction filled-size fee/principal/residual ledgers reconcile exactly',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,32);
 for(const {input,expected,state} of fixture.cases){const r=evaluateExitCosts(input);for(const [key,value] of Object.entries(expected))assert.deepEqual(r.financialMetrics[key].exact,value,key);for(const [key,value] of Object.entries(state))assert.deepEqual(r.conditionalState[key].toJSON(),value,key);}
});
