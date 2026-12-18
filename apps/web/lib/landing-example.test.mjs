import test from 'node:test';
import assert from 'node:assert/strict';
import {landingExample} from './landing-example.mjs';
test('landing goldens reconcile fixed collateral, debt, threshold, repayment and withdrawal',()=>{
 const e=landingExample();assert.equal(e.classification,'Illustrative scenario');assert.equal(e.baseline.raw,'1333333333333333333');
 assert.equal(e.sensitivity[4].raw,'1066666666666666666');assert.equal(e.sensitivity[5].raw,'1000000000000000000');assert.equal(e.sensitivity[6].label,'0.933');
 assert.equal(e.selected.capital,'2100');assert.equal(e.selected.raw,'1509433962264150943');assert.equal(e.selected.feasibility,'MODELED_ONLY');assert.equal(e.selected.execution,'NOT_SIMULATED');
 assert.deepEqual(e.withdrawal,{quantity:'1 WETH',collateral:'27000',debt:'18000',hf:'1.200'});
 assert.deepEqual(e.comparison.map(x=>[x.action,x.capital,x.hf]),[['Repay debt',2100,'1.509'],['Add collateral',3000,'1.466'],['Hold position',0,'1.333']]);
});
test('every plotted point has coherent monotonicity and endpoints; illustration never invents a live block',()=>{
 const e=landingExample();assert.equal(e.capital.length,21);assert.equal(e.sensitivity.length,7);
 for(let i=1;i<e.capital.length;i++){assert.ok(BigInt(e.capital[i].repay)>BigInt(e.capital[i-1].repay));assert.ok(BigInt(e.capital[i].supply)>BigInt(e.capital[i-1].supply));assert.equal(e.capital[i].capital-e.capital[i-1].capital,150);}
 for(let i=1;i<e.sensitivity.length;i++)assert.ok(BigInt(e.sensitivity[i].raw)<BigInt(e.sensitivity[i-1].raw));
 assert.equal(e.capital[20].repay,'1600000000000000000');assert.equal(e.capital[20].supply,'1466666666666666666');assert.equal(e.capital[0].repay,e.baseline.raw);
});
test('portfolio sale conserves equity and shifts six percentage points from ETH to cash',()=>{
 const e=landingExample();assert.deepEqual(e.portfolio.before.map(x=>x.percent),['42','34','18','6']);assert.deepEqual(e.portfolio.after.map(x=>x.percent),['36','34','24','6']);
 for(const entries of [e.portfolio.before,e.portfolio.after])assert.equal(entries.reduce((sum,x)=>sum+Number(x.percent),0),100);
});
