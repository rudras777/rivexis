import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {evaluateSpotRoundTrip,evaluateLinearScenario,evaluatePositionSizing,evaluateDilutionScenario} from '../index.mjs';
test('96 independent Python Fraction cases match exact pre-trade financial metrics',async()=>{
 const reference=JSON.parse(await readFile(new URL('./pretrade-reference-v1.json',import.meta.url),'utf8'));
 const models={'manual-spot':evaluateSpotRoundTrip,'manual-linear':evaluateLinearScenario,'manual-sizing':evaluatePositionSizing,'manual-dilution':evaluateDilutionScenario};
 assert.equal(reference.cases.length,96);
 for(const [index,vector] of reference.cases.entries()){
  const output=models[vector.input.modelId](vector.input);
  for(const [name,expected] of Object.entries(vector.expected))assert.deepEqual(output.financialMetrics[name].exact,expected,`case${index}:${name}`);
 }
});
