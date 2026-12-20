import test from 'node:test';
import assert from 'node:assert/strict';
import {FEATURES,searchFeatures} from './feature-index.mjs';

test('specific feature names and financial aliases resolve to existing tool routes',()=>{
  for(const [query,href] of [['bootstrap','/decision-lab/bootstrap'],['sequence comparison','/decision-lab/sequences'],['path replay','/decision-lab/replay'],['invalidation','/decision-lab/review'],['yield','/decision-lab/yield'],['slippage','/decision-lab/exit'],['csv','/decision-lab/returns'],['health factor','/workspace'],['gas fees','/workspace/transactions'],['token dilution','/decision-lab/pre-trade'],['journal','/decision-lab/journal'],['SETTINGS','/workspace/settings']]){
    assert.equal(searchFeatures(query)[0]?.href,href,query);
  }
  assert.deepEqual(searchFeatures('xxxx-no-feature'),[]);
});
test('catalog is unique, frozen, bounded and limited to fixed same-origin feature paths',()=>{
  assert.ok(Object.isFrozen(FEATURES));assert.equal(new Set(FEATURES.map(f=>f.href)).size,FEATURES.length);
  for(const feature of FEATURES){assert.ok(Object.isFrozen(feature));assert.match(feature.href,/^\/[a-z0-9/-]+$/);assert.equal(typeof feature.protectedRoute,'boolean')}
  for(const query of ['', 'a', 'risk', 'a'.repeat(10000)])assert.ok(searchFeatures(query).length<=8);
  assert.deepEqual(searchFeatures(null),[]);assert.deepEqual(searchFeatures({toString(){throw Error('Do not coerce input')}}),[]);
  assert.deepEqual(searchFeatures('<script>alert(1)</script>'),[]);
  assert.deepEqual(searchFeatures('yield'+' '.repeat(91)+'ignored'),searchFeatures('yield'));
});

test('return-floor research resolves to the existing allocation view',()=>{assert.equal(searchFeatures('return floor comparison')[0].href,'/decision-lab/allocation')});
