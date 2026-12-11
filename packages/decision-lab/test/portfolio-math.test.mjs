import test from 'node:test';
import assert from 'node:assert/strict';
import {Decimal,sum} from '../decimal.mjs';
import {sampleMoments,sampleCovariance,squareRootBracket,compoundSimpleReturns,maximumDrawdown,historicalTailRisk,validateCovarianceMatrix,portfolioCovarianceRisk,exposureConcentration} from '../portfolio-math.mjs';
const equal=(value,expected)=>assert.equal(value.cmp(Decimal.parse(expected)),0);
test('independent sample moments and paired covariance goldens use n-1',()=>{
 const m=sampleMoments(['1','2','3']);equal(m.arithmeticMean,'2');equal(m.sampleVariance,'1');assert.equal(m.n,3);
 const c=sampleCovariance(['1','2','3'],['2','4','6']);equal(c.covariance,'2');equal(c.correlationSquared,'1');assert.equal(c.correlationSign,1);
 const reverse=sampleCovariance(['1','2','3'],['6','4','2']);equal(reverse.correlationSquared,'1');assert.equal(reverse.correlationSign,-1);
});
test('insufficient sample or zero variance keeps covariance/correlation undefined',()=>{
 const single=sampleMoments(['3']);equal(single.arithmeticMean,'3');assert.equal(single.sampleVariance,null);
 const once=sampleCovariance(['1'],['2']);assert.equal(once.covariance,null);assert.equal(once.correlationSquared,null);assert.equal(once.correlationSign,null);
 const constant=sampleCovariance(['1','2','3'],['2','2','2']);equal(constant.covariance,'0');assert.equal(constant.correlationSquared,null);assert.equal(constant.correlationSign,null);
 assert.throws(()=>sampleCovariance(['1','2'],['1']),/aligned/);
});
test('positive simple wealth links distinguish cumulative from arithmetic returns',()=>{
 const returns=['0.1','-0.1'],r=compoundSimpleReturns(returns);equal(r.growthFactor,'0.99');equal(r.cumulativeReturn,'-0.01');equal(sampleMoments(returns).arithmeticMean,'0');assert.equal(r.positiveWealthPath,true);
 const wiped=compoundSimpleReturns(['-1','0.1']);equal(wiped.cumulativeReturn,'-1');assert.equal(wiped.positiveWealthPath,false);assert.throws(()=>compoundSimpleReturns(['-1.01']),/below-100/);
});
test('drawdown golden retains first peak/trough and separately reports recovery',()=>{
 const r=maximumDrawdown(['100','120','90','108']);equal(r.maximumDrawdown,'-0.25');equal(r.lossMagnitude,'0.25');assert.equal(r.peakIndex,1);assert.equal(r.troughIndex,2);assert.equal(r.recoveryIndex,null);
 const recovered=maximumDrawdown(['100','120','90','108','120']);assert.equal(recovered.recoveryIndex,4);
 const flat=maximumDrawdown(['100','100']);equal(flat.maximumDrawdown,'0');assert.equal(flat.recoveryIndex,null);
 assert.throws(()=>maximumDrawdown(['100','0']),/positive/);assert.throws(()=>maximumDrawdown(['-100','-50']),/positive/);
});
test('nearest-rank VaR and fractional ES match independently hand-derived tail goldens',()=>{
 const losses=['-0.02','0','0.01','0.03','0.05'];const r=historicalTailRisk(losses,'0.8',1);equal(r.valueAtRisk,'0.03');equal(r.expectedShortfall,'0.05');equal(r.effectiveTailObservations,'1');assert.equal(r.status,'DEFINED');
 const fractional=historicalTailRisk(losses,'0.7',1);assert.equal(fractional.expectedShortfall.cmp(new Decimal(13n,300n)),0);
 const repeated=historicalTailRisk(['0','0.03','0.03','0.03','0.05'],'0.7',1);assert.equal(repeated.expectedShortfall.cmp(new Decimal(13n,300n)),0);
});
test('insufficient tail mass and all-gain negative losses are not clipped or invented',()=>{
 const insufficient=historicalTailRisk(['0','0.01','0.03','0.05','0.1'],'0.95',1);assert.equal(insufficient.status,'INSUFFICIENT_SAMPLE');assert.equal(insufficient.valueAtRisk,null);assert.equal(insufficient.expectedShortfall,null);
 const gains=historicalTailRisk(['-0.05','-0.04','-0.03','-0.02','-0.01'],'0.8',1);equal(gains.valueAtRisk,'-0.02');equal(gains.expectedShortfall,'-0.01');
});
test('root brackets retain exact squares and rigorous non-exact variance bounds',()=>{
 const exact=squareRootBracket('0.04');equal(exact.lower,'0.2');equal(exact.upper,'0.2');assert.equal(exact.exact,true);
 const root=squareRootBracket('0.036');assert.equal(root.exact,false);assert.equal(root.lower.toDecimal(8,'half-even'),'0.18973666');assert.equal(root.upper.toDecimal(8,'half-even'),'0.18973666');assert.ok(root.lower.mul(root.lower).cmp(Decimal.parse('0.036'))<0);assert.ok(root.upper.mul(root.upper).cmp(Decimal.parse('0.036'))>0);equal(root.upper.sub(root.lower),'0.'+'0'.repeat(35)+'1');
 const tiny=squareRootBracket(new Decimal(1n,10n**160n));assert.equal(tiny.positiveBelowPrecision,true);equal(tiny.lower,'0');assert.ok(tiny.upper.n>0n);assert.equal(tiny.exact,false);
 equal(squareRootBracket('0').upper,'0');assert.throws(()=>squareRootBracket('-1'));assert.throws(()=>squareRootBracket('1',37));assert.throws(()=>squareRootBracket(1));
});
test('supplied covariance must be symmetric and PSD without silent repair',()=>{
 assert.throws(()=>validateCovarianceMatrix([['1','0.2'],['0.3','1']]),/symmetric/);
 assert.throws(()=>validateCovarianceMatrix([['1','2'],['2','1']]),/semidefinite/);
 assert.throws(()=>validateCovarianceMatrix([['0','1'],['1','0']]),/zero PSD pivot/);
 assert.throws(()=>validateCovarianceMatrix([['1','1'],['1','0.999999999999999999999999999999999999']]),/semidefinite/);
 const singular=validateCovarianceMatrix([['1','2'],['2','4']]);assert.equal(singular.rank,1);assert.equal(singular.positiveSemidefinite,true);
 assert.equal(validateCovarianceMatrix([['0','0'],['0','1']]).rank,1);
 assert.equal(validateCovarianceMatrix([['1','1','1'],['1','1','1'],['1','1','2']]).rank,2);
});
test('portfolio covariance golden produces .036 and bounded volatility',()=>{
 const r=portfolioCovarianceRisk(['0.6','0.4'],[['0.04','0.015'],['0.015','0.09']]);equal(r.variance,'0.036');assert.equal(r.volatility.lower.toDecimal(8,'half-even'),'0.18973666');equal(sum(r.componentVariance),'0.036');equal(sum(r.percentageRiskContribution),'1');equal(r.grossExposure,'1');equal(r.netExposure,'1');
 const independent=portfolioCovarianceRisk(['0.5','0.5'],[['0.04','0'],['0','0.04']]);equal(independent.variance,'0.02');
 for(const component of r.componentVolatilityContribution){assert.equal(component.lower.toDecimal(8,'half-even'),'0.09486833');assert.equal(component.upper.toDecimal(8,'half-even'),'0.09486833');}
 const low=sum(r.componentVolatilityContribution.map(row=>row.lower)),high=sum(r.componentVolatilityContribution.map(row=>row.upper));assert.ok(low.mul(low).cmp(r.variance)<=0);assert.ok(high.mul(high).cmp(r.variance)>=0);
});
test('signed risk contributions and zero-risk ratios remain explicit',()=>{
 const r=portfolioCovarianceRisk(['1','-0.2'],[['1','0.9'],['0.9','1']]);equal(r.variance,'0.68');equal(r.componentVariance[1],'-0.14');assert.ok(r.percentageRiskContribution[1].n<0n);equal(sum(r.percentageRiskContribution),'1');equal(r.grossExposure,'1.2');equal(r.netExposure,'0.8');
 const zero=portfolioCovarianceRisk(['0','0'],[['1','0'],['0','1']]);equal(zero.variance,'0');assert.deepEqual(zero.percentageRiskContribution,[null,null]);equal(zero.volatility.lower,'0');
 assert.deepEqual(zero.marginalVolatilityContribution,[null,null]);assert.deepEqual(zero.componentVolatilityContribution,[null,null]);assert.ok(r.componentVolatilityContribution[1].upper.n<0n);
});
test('concentration uses explicit nonnegative or absolute-gross normalization',()=>{
 const long=exposureConcentration(['0.5','0.5'],'NONNEGATIVE_SUM_ONE');equal(long.herfindahl,'0.5');equal(long.effectiveCount,'2');
 const signed=exposureConcentration(['1','-1'],'ABSOLUTE_GROSS');equal(signed.herfindahl,'0.5');equal(signed.effectiveCount,'2');
 assert.equal(exposureConcentration(['0','0'],'ABSOLUTE_GROSS').effectiveCount,null);
 assert.throws(()=>exposureConcentration(['0.6','0.6'],'NONNEGATIVE_SUM_ONE'));assert.throws(()=>exposureConcentration(['2','-1'],'NONNEGATIVE_SUM_ONE'));
});
test('financial primitives are immutable and retain values beyond binary safe integers',()=>{
 const weights=['1','-0.2'],matrix=[['1','0.9'],['0.9','1']],before=JSON.stringify({weights,matrix});const result=portfolioCovarianceRisk(weights,matrix);assert.equal(JSON.stringify({weights,matrix}),before);assert.equal(Object.isFrozen(weights),false);assert.equal(Object.isFrozen(matrix[0]),false);assert.ok(Object.isFrozen(result.componentVariance));
 equal(sampleMoments(['9007199254740993','9007199254740995']).arithmeticMean,'9007199254740994');
});
test('internally derived nonterminating fractions never need decimal rounding to cross primitive boundaries',()=>{
 const third=new Decimal(1n,3n),linked=compoundSimpleReturns([third,new Decimal(-1n,4n)]);equal(linked.cumulativeReturn,'0');
 const risk=portfolioCovarianceRisk([third,third,third],[['1','0','0'],['0','1','0'],['0','0','1']]);assert.equal(risk.variance.cmp(third),0);
 equal(exposureConcentration([third,third,third],'NONNEGATIVE_SUM_ONE').effectiveCount,'3');
 const moments=sampleMoments([third,new Decimal(-1n,4n)]);assert.equal(moments.sampleVariance.cmp(new Decimal(49n,288n)),0);
 const matrix=validateCovarianceMatrix([[third,'0'],['0',third]]);assert.equal(matrix.matrix[0][0].cmp(third),0);
});
for(const value of [[],Array(2),Object.assign(['1'],{extra:'2'}),['1',2],Array(257).fill('0')])test(`reject invalid/dense/bounded samples ${value.length}`,()=>assert.throws(()=>sampleMoments(value)));
for(const [confidence,minimum] of [['0',1],['1',1],['-0.1',1],['0.8',0],['0.8',1.5],['0.8',257]])test(`reject tail convention ${confidence}/${minimum}`,()=>assert.throws(()=>historicalTailRisk(['0','1'],confidence,minimum)));

test('exact Schur validation agrees with independent principal-minor criterion on729 symmetric matrices',()=>{
 const values=[-1n,0n,1n];let tested=0;
 for(const a of values)for(const b of values)for(const c of values)for(const d of values)for(const e of values)for(const f of values){
  // Sylvester PSD criterion: every principal minor is nonnegative, including all pairs.
  const determinant=a*d*f+2n*b*c*e-a*e*e-d*c*c-f*b*b;
  const expected=[a,d,f,a*d-b*b,a*f-c*c,d*f-e*e,determinant].every(value=>value>=0n);
  const matrix=[[a,b,c],[b,d,e],[c,e,f]].map(row=>row.map(String));
  if(expected)assert.equal(validateCovarianceMatrix(matrix).positiveSemidefinite,true);
  else assert.throws(()=>validateCovarianceMatrix(matrix),error=>error.code==='NON_PSD_MATRIX');
  tested++;
 }
 assert.equal(tested,729);
});
