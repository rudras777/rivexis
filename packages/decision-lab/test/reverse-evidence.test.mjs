import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {evaluateReverseRisk,reverseEconomicRequest,createReverseEvidence} from '../index.mjs';
const common={schemaVersion:'1',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',assetId:'manual:portfolio',asOf:'2026-12-06T00:00:00Z'};
const loss={...common,modelId:'manual-loss-budget',capital:'10000',riskFraction:'0.02',adverseShockFraction:'0.10',fixedCosts:'0',variableCostRate:'0',existingStressLoss:'0',existingExposure:'0',maxTotalExposure:'100000',availableCapital:'10000',capitalPerNotional:'1',notionalLot:'1'};
const collateral={...common,modelId:'manual-collateral-target',objective:'REPAY_TO_TARGET',weightedCollateral:'8000',debt:'5000',targetHealth:'2',addedCollateralThreshold:'0.8',availableCapital:'10000',fixedActionCost:'0',repaymentLot:'0.01',borrowLot:'0.01',collateralValueLot:'0.01',additionalBorrowCap:'100000',allowFullRepayment:true};
test('reverse evidence matches independent Node SHA256 and all four manual objective outcomes',async()=>{
 for(const [request,key,value] of [[loss,'maximumModeledAdditionalNotional','2000'],[collateral,'candidateAmount','1000'],[{...collateral,objective:'ADD_COLLATERAL_TO_TARGET'},'candidateAmount','2500'],[{...collateral,objective:'MAX_ADDITIONAL_DEBT',targetHealth:'1.3'},'candidateAmount','1153.84']]){
  const result=await createReverseEvidence(request,{generatedAt:'2026-12-06T00:01:00Z'});
  assert.equal(result.requestFingerprint,'sha256:'+createHash('sha256').update(reverseEconomicRequest(request)).digest('hex'));
  const [whole,fraction='']=value.split('.');
  assert.equal(result.financialMetrics[key].value,whole+'.'+fraction.padEnd(18,'0'));
  assert.equal(result.provenance.verifiedObservation,false);assert.ok(Object.isFrozen(result));
 }
});
test('canonical decimal/key order is stable while unknown constraints and objectives remain distinct',()=>{
 assert.equal(reverseEconomicRequest(loss),reverseEconomicRequest({...loss,capital:'10000.00',adverseShockFraction:'0.100'}));
 assert.notEqual(reverseEconomicRequest(loss),reverseEconomicRequest({...loss,maxTotalExposure:null}));
 assert.notEqual(reverseEconomicRequest(collateral),reverseEconomicRequest({...collateral,objective:'ADD_COLLATERAL_TO_TARGET'}));
});
test('clock is outside fingerprint and underdetermined/debt-free values remain JSON null',async()=>{
 const a=await createReverseEvidence(loss,{generatedAt:'2026-12-06T00:01:00Z'}),b=await createReverseEvidence(loss,{generatedAt:'2026-12-06T00:02:00Z'});
 assert.equal(a.requestFingerprint,b.requestFingerprint);assert.notEqual(a.generatedAt,b.generatedAt);
 const unbounded=evaluateReverseRisk({...loss,adverseShockFraction:'0',maxTotalExposure:null,availableCapital:null});
 assert.equal(unbounded.feasibility,'UNDERDETERMINED');assert.equal(unbounded.financialMetrics.maximumModeledAdditionalNotional.exact,null);
 assert.equal(evaluateReverseRisk({...collateral,debt:'0'}).financialMetrics.beforeIllustrativeHealth.exact,null);
});
test('untrusted inputs, live mode and missing hashing never create valid evidence',async()=>{
 for(const request of [{...loss,dataMode:'VERIFIED_OBSERVATION'},{...loss,extra:1},{...loss,modelId:'__proto__'},Object.assign(Object.create({}),loss)])assert.throws(()=>evaluateReverseRisk(request));
 await assert.rejects(()=>createReverseEvidence(loss,{generatedAt:'2026-12-06T00:01:00Z',cryptoProvider:null}));
 await assert.rejects(()=>createReverseEvidence(loss,{generatedAt:'invalid'}));
});
