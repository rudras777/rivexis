import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {evaluateAllocationCandidates} from '../allocation-candidates.mjs';
const path=new URL('allocation-reference-v1.json',import.meta.url),fixture=JSON.parse(readFileSync(path,'utf8'));
test('64 independent exhaustive Fraction grids agree on fees, cash, exact variance, weights and ranking',()=>{assert.equal(fixture.cases.length,64);for(const row of fixture.cases){const r=evaluateAllocationCandidates(row.input);for(const [key,value] of Object.entries(row.expected))assert.deepEqual(r.financialMetrics[key].exact,value,key);assert.equal(r.best?.id??null,row.bestId);assert.equal(r.search.iterations,row.iterations);assert.equal(r.search.acceptedCandidates,row.acceptedCandidates);if(r.best){assert.deepEqual(r.best.actualAssetWeights.map(value=>value.weight.toJSON()),row.bestAssetWeights);assert.deepEqual(r.best.actualCashWeight.toJSON(),row.bestCashWeight)}}});
test('reference regeneration check is read-only and independent of product modules',()=>{const before=readFileSync(path);execFileSync(process.platform==='win32'?'python':'python3',[fileURLToPath(new URL('../../../scripts/decision-lab/reference_allocation.py',import.meta.url)),'--check']);assert.deepEqual(readFileSync(path),before)});
