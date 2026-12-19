import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {evaluatePathReplay} from '../path-replay.mjs';
const path=new URL('path-replay-reference-v1.json',import.meta.url),fixture=JSON.parse(readFileSync(path,'utf8'));
test('64 independent Fraction paths agree on holdings/cash NAV, losses, drawdown and recovery',()=>{assert.equal(fixture.cases.length,64);for(const row of fixture.cases){const r=evaluatePathReplay(row.input);for(const [key,value] of Object.entries(row.expected))assert.deepEqual(r.financialMetrics[key].exact,value,row.id+key);assert.deepEqual(r.path.map(p=>p.nav.toJSON()),row.navs);assert.deepEqual(r.path.map(p=>p.drawdown.toJSON()),row.drawdowns);assert.deepEqual(r.terminalAssets.map(p=>p.markedValue.toJSON()),row.terminalValues);assert.deepEqual(r.drawdown,row.drawdown)}});
test('independent regeneration check does not mutate its reference artifact',()=>{const before=readFileSync(path);execFileSync(process.platform==='win32'?'python':'python3',[fileURLToPath(new URL('../../../scripts/decision-lab/reference_path_replay.py',import.meta.url)),'--check']);assert.deepEqual(readFileSync(path),before)});
