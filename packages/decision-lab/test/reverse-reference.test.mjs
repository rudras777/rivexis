import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {solveLossBudget,solveCollateralTarget} from '../index.mjs';
test('80 independent Python Fraction reverse-risk vectors match exact candidate and forward constraints',async()=>{
 const reference=JSON.parse(await readFile(new URL('./reverse-reference-v1.json',import.meta.url),'utf8'));
 assert.equal(reference.cases.length,80);
 for(const [index,vector] of reference.cases.entries()){
  const r=vector.input.modelId==='manual-loss-budget'?solveLossBudget(vector.input):solveCollateralTarget(vector.input);
  assert.equal(r.feasibility,'FEASIBLE',`case${index}`);
  for(const [name,expected] of Object.entries(vector.expected))assert.deepEqual(r.financialMetrics[name].exact,expected,`case${index}:${name}`);
 }
});
