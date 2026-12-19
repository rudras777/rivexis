import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {evaluateHedgeComparison} from '../hedge-comparison.mjs';
const file=new URL('hedge-reference-v1.json',import.meta.url),fixture=JSON.parse(readFileSync(file,'utf8'));
test('48 independent Fraction scenarios match every exact PnL, margin and coverage metric',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,48);
 for(const row of fixture.cases){const result=evaluateHedgeComparison(row.input);for(const [key,value] of Object.entries(row.expected))assert.deepEqual(result.financialMetrics[key].exact,value,`${row.input.positionSide}/${row.input.hedgeSide}/${row.input.positionReturn}/${row.input.hedgeNotional}/${row.input.fundingPaid}/${key}`)}
});
test('the independent reference regenerates without drifting or a network dependency',()=>{
 const before=readFileSync(file,'utf8');execFileSync('python',['scripts/decision-lab/reference_hedge.py','--check'],{cwd:new URL('../../../',import.meta.url)});assert.equal(readFileSync(file,'utf8'),before);
});
