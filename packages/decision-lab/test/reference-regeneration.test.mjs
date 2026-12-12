import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
test('all ten independent Python reference generators reproduce their reviewed fixtures',()=>{
 for(const [script,fixture] of [['reference_foundation.py','reference-v1.json'],['reference_pretrade.py','pretrade-reference-v1.json'],['reference_reverse.py','reverse-reference-v1.json'],['reference_comparison.py','comparison-reference-v1.json'],['reference_cash_goal.py','cash-goal-reference-v1.json'],['reference_portfolio.py','portfolio-reference-v1.json'],['reference_alignment.py','alignment-reference-v1.json'],['reference_return_csv.py','return-csv-reference-v1.json'],['reference_portfolio_impact.py','portfolio-impact-reference-v1.json'],['reference_portfolio_research.py','portfolio-research-reference-v1.json']]){
  const path=fileURLToPath(new URL(`../../../scripts/decision-lab/${script}`,import.meta.url));
  const generated=spawnSync('python',[path],{encoding:'utf8',timeout:10_000,windowsHide:true});
  assert.equal(generated.status,0,`${script}: ${generated.error?.message??generated.stderr}`);
  assert.deepEqual(JSON.parse(generated.stdout),JSON.parse(readFileSync(new URL(fixture,import.meta.url),'utf8')),script);
 }
});
