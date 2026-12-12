import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluatePortfolioImpact} from '../portfolio-impact.mjs';
const fixture=JSON.parse(readFileSync(new URL('portfolio-impact-reference-v1.json',import.meta.url),'utf8'));
test('64 independent Fraction cash/holdings/debt/shock vectors reconcile exactly',()=>{
 assert.equal(fixture.sourceClass,'SYNTHETIC_TEST');assert.equal(fixture.cases.length,64);
 for(const {input,expected:e} of fixture.cases){const r=evaluatePortfolioImpact(input);for(const [actual,expected] of [[r.baseline.equity,e.beforeEquity],[r.proposed.equity,e.afterEquity],[r.baselineStress.equity,e.beforeStress],[r.proposedStress.equity,e.afterStress],[r.proposed.cash,e.cash],[r.proposed.liabilities,e.debt],[r.path.totalFees,e.fees]])assert.deepEqual(actual.toJSON(),expected);assert.deepEqual(r.financialMetrics.twoSidedTurnover.exact,e.turnover);}
});
