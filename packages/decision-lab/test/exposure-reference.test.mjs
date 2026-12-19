import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {evaluateHiddenExposure} from '../hidden-exposure.mjs';
const path=new URL('exposure-reference-v1.json',import.meta.url),fixture=JSON.parse(readFileSync(path,'utf8'));
test('64 independent Fraction graph ledgers match every metric and resolved asset/liability value',()=>{assert.equal(fixture.cases.length,64);for(const row of fixture.cases){const result=evaluateHiddenExposure(row.input);for(const [key,value] of Object.entries(row.expected))assert.deepEqual(result.financialMetrics[key].exact,value,key);for(const leaf of result.exposures)for(const [key,value] of Object.entries(row.leaves[leaf.assetId]))assert.deepEqual(leaf[key].toJSON(),value,leaf.assetId+' '+key)}});
test('independent generator check neither rewrites evidence nor imports product code',()=>{const before=readFileSync(path);execFileSync(process.platform==='win32'?'python':'python3',[fileURLToPath(new URL('../../../scripts/decision-lab/reference_exposure.py',import.meta.url)),'--check']);assert.deepEqual(readFileSync(path),before)});
