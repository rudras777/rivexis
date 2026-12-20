/** Finite return-floor comparisons over the unchanged allocation engine. */
import {Decimal,requireValue} from './decimal.mjs';
import {deepFreeze} from './contracts.mjs';
import {manualInput} from './manual-model-contract.mjs';
import {evaluateAllocationCandidates} from './allocation-candidates.mjs';
export function evaluateAllocationCurve(input){
 const request=manualInput(input,'manual-allocation-curve',['allocation','returnFloors']);
 requireValue(request.allocation?.baseCurrency===request.baseCurrency&&request.allocation?.asOf===request.asOf,'CONTEXT_MISMATCH','Allocation and comparison must share currency and valuation time');
 requireValue(request.allocation.minimumExpectedNetReturn===null,'CONFLICTING_FLOOR','Disable the single return floor before comparing multiple floors');
 requireValue(Number.isInteger(request.allocation.gridDivisions)&&request.allocation.gridDivisions>=1&&request.allocation.gridDivisions<=12,'INPUT_LIMIT','Return-floor comparison supports1 to12 grid divisions');
 requireValue(Array.isArray(request.returnFloors)&&request.returnFloors.length>=2&&request.returnFloors.length<=5,'INPUT_LIMIT','Declare2 to5 strictly increasing return floors');
 const floors=request.returnFloors.map(Decimal.parse);requireValue(floors.every((value,i)=>i===0||value.cmp(floors[i-1])>0),'INVALID_FLOORS','Return floors must be distinct and strictly increasing');
 const points=floors.map((floor,index)=>({floor,evaluation:evaluateAllocationCandidates({...request.allocation,minimumExpectedNetReturn:request.returnFloors[index],maximumResults:1})}));
 const comparisonComplete=points.every(p=>p.evaluation.search.comparisonComplete),iterations=points.reduce((n,p)=>n+p.evaluation.search.iterations,0);
 // These assertions detect a reconciliation defect; they never repair or drop points.
 for(let i=1;i<points.length;i++){const lower=points[i-1].evaluation,upper=points[i].evaluation;requireValue(upper.search.acceptedCandidates<=lower.search.acceptedCandidates,'RECONCILIATION','Nested return-floor samples do not reconcile');if(lower.best&&upper.best)requireValue(upper.best.variance.cmp(lower.best.variance)>=0,'RECONCILIATION','Nested minimum-variance samples do not reconcile')}
 return deepFreeze({request,result:{schemaVersion:'1',modelId:'manual-allocation-curve',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',status:points.some(p=>p.evaluation.status==='STALE')?'STALE':'PARTIAL',source:points[0].evaluation.source,horizonAt:points[0].evaluation.horizonAt,points,search:{method:'NESTED_FINITE_RETURN_FLOORS',iterations,comparisonComplete,globalOptimumClaimed:false,globalFeasibility:'NOT_ESTABLISHED'},provenance:{providerRequests:0,verifiedObservation:false},warnings:['The same unchanged finite-grid allocation engine evaluates every explicit return floor; no interpolation, continuous frontier or global optimum is claimed.','No sampled pass does not establish global infeasibility. Unknown costs or liquidity remain unknown; modeled return is not calibrated performance.','Costs, locks, lots, source, covariance and all other constraints stay identical across floors. Expected net return uses initial equity; covariance variance uses actual post-cost weights.']}});
}
