/** Bounded numerical primitives; no data ingestion, annualization or performance claim. */
import {Decimal,ZERO,ONE,sum,requireValue} from './decimal.mjs';
import {boundedList,deepFreeze} from './contracts.mjs';

function denseList(values,maximum,label){
 boundedList(values,maximum,label);
 requireValue(Object.keys(values).length===values.length&&Array.from({length:values.length},(_,index)=>Object.hasOwn(values,index)).every(Boolean),'INVALID_SAMPLE','Use a dense array without extra fields or missing observations');
 return values;
}
const exactValue=value=>value instanceof Decimal?value:Decimal.parse(value);
function numbers(values,label='Observations',maximum=256){
 denseList(values,maximum,label);requireValue(values.length>0,'INSUFFICIENT_SAMPLE',`${label} must not be empty`);
 return values.map(exactValue);
}
const count=n=>new Decimal(BigInt(n));
function moments(values){
 const mean=sum(values).div(count(values.length));
 const centered=values.map(value=>value.sub(mean));
 const variance=values.length<2?null:sum(centered.map(value=>value.mul(value))).div(count(values.length-1));
 return {mean,centered,variance};
}
export function sampleMoments(input){
 const values=numbers(input),{mean,variance}=moments(values);
 return deepFreeze({n:values.length,arithmeticMean:mean,sampleVariance:variance,method:'Exact arithmetic mean; sample variance denominator n-1; undefined variance for n<2; no annualization'});
}
export function sampleCovariance(left,right){
 const a=numbers(left),b=numbers(right);requireValue(a.length===b.length,'MISALIGNED_SAMPLE','Covariance requires equal-length explicitly aligned observations; no truncation or filling');
 const x=moments(a),y=moments(b),covariance=a.length<2?null:sum(x.centered.map((value,index)=>value.mul(y.centered[index]))).div(count(a.length-1));
 const correlationSquared=covariance===null||x.variance.n===0n||y.variance.n===0n?null:covariance.mul(covariance).div(x.variance.mul(y.variance));
 if(correlationSquared)requireValue(correlationSquared.cmp(ONE)<=0,'FORWARD_VERIFICATION_FAILED','Exact covariance violates the correlation bound');
 return deepFreeze({n:a.length,covariance,leftVariance:x.variance,rightVariance:y.variance,correlationSquared,correlationSign:correlationSquared===null?null:covariance.n<0n?-1:covariance.n>0n?1:0,method:'Exact paired sample covariance, denominator n-1; squared Pearson correlation with separate sign; undefined for zero variance/insufficient sample'});
}

function integerSquareRoot(value){
 if(value<2n)return value;
 let root=1n<<BigInt(Math.ceil(value.toString(2).length/2));
 for(;;){const next=(root+value/root)/2n;if(next>=root)return root;root=next;}
}
/** Irrational results retain rigorous rational bounds rather than pretending to be exact. */
export function squareRootBracket(input,decimalPlaces=36){
 const value=typeof input==='string'?Decimal.parse(input):input;
 requireValue(value instanceof Decimal&&value.n>=0n,'INVALID_ROOT','A nonnegative exact value is required');
 requireValue(Number.isInteger(decimalPlaces)&&decimalPlaces>=0&&decimalPlaces<=36,'INVALID_PRECISION','Root precision must be an integer from0to36decimal places');
 const scale=10n**BigInt(decimalPlaces),units=integerSquareRoot(value.n*scale*scale/value.d);
 const lower=new Decimal(units,scale),exact=lower.mul(lower).cmp(value)===0,upper=exact?lower:new Decimal(units+1n,scale);
 requireValue(lower.mul(lower).cmp(value)<=0&&upper.mul(upper).cmp(value)>=0,'FORWARD_VERIFICATION_FAILED','Square-root interval failed exact forward bounds');
 return deepFreeze({lower,upper,exact,decimalPlaces,positiveBelowPrecision:value.n>0n&&lower.n===0n,method:'Integer floor square-root bracket; exact rational inequality checked; no floating-point money or false exact irrational result'});
}

export function compoundSimpleReturns(input){
 const values=numbers(input);let growth=ONE,positiveWealthPath=true;
 for(const value of values){requireValue(value.cmp(new Decimal(-1n))>=0,'UNSUPPORTED_RETURN','Cash-flow-free positive-wealth linking does not support a simple return below-100%');growth=growth.mul(ONE.add(value));if(growth.n<=0n)positiveWealthPath=false;}
 return deepFreeze({n:values.length,growthFactor:growth,cumulativeReturn:growth.sub(ONE),positiveWealthPath,method:'Product of supplied simple gross returns; cash-flow-free algebra only, not log/total/realized dynamic returns; no geometric-period or annualized estimate'});
}
export function maximumDrawdown(input){
 const wealth=numbers(input,'Positive wealth path');requireValue(wealth.every(value=>value.n>0n),'UNSUPPORTED_WEALTH','Drawdown requires explicitly positive, cash-flow-adjusted wealth observations');
 let peak=wealth[0],peakIndex=0,worst=ZERO,recordedPeak=0,troughIndex=0;
 const path=[];
 for(const [index,value] of wealth.entries()){
  if(value.cmp(peak)>0){peak=value;peakIndex=index;}
  const drawdown=value.div(peak).sub(ONE);path.push(drawdown);
  if(drawdown.cmp(worst)<0){worst=drawdown;recordedPeak=peakIndex;troughIndex=index;}
 }
 let recoveryIndex=null;
 if(worst.n<0n)for(let index=troughIndex+1;index<wealth.length;index++)if(wealth[index].cmp(wealth[recordedPeak])>=0){recoveryIndex=index;break;}
 return deepFreeze({n:wealth.length,drawdowns:path,maximumDrawdown:worst,lossMagnitude:worst.neg(),peakIndex:recordedPeak,troughIndex,recoveryIndex,method:'Signed wealth/preceding peak-1; most negative observation, first tie retained; recovery reaches the recorded peak; supplied path must already account for external flows'});
}

export function historicalTailRisk(input,confidenceInput,minimumTailObservations){
 const losses=numbers(input,'Signed one-period losses'),confidence=exactValue(confidenceInput);
 requireValue(confidence.n>0n&&confidence.cmp(ONE)<0,'INVALID_CONFIDENCE','Confidence must be strictly between0and1');
 requireValue(Number.isSafeInteger(minimumTailObservations)&&minimumTailObservations>=1&&minimumTailObservations<=256,'INVALID_SAMPLE_RULE','Declare a minimum effective tail count from1to256');
 const mass=ONE.sub(confidence).mul(count(losses.length));
 const common={n:losses.length,confidence,effectiveTailObservations:mass,minimumTailObservations,method:'Signed loss; nearest-rank empirical VaR; ES averages worst n*(1-c) observations with fractional boundary weight and consistent ties; no clipping or horizon scaling'};
 if(mass.cmp(count(minimumTailObservations))<0)return deepFreeze({...common,status:'INSUFFICIENT_SAMPLE',valueAtRisk:null,expectedShortfall:null});
 const ordered=[...losses].sort((a,b)=>a.cmp(b)),rankNumerator=confidence.n*BigInt(losses.length),rank=Number((rankNumerator+confidence.d-1n)/confidence.d);
 let remaining=mass,weighted=ZERO;
 for(let index=ordered.length-1;index>=0&&remaining.n>0n;index--){const weight=remaining.cmp(ONE)>0?ONE:remaining;weighted=weighted.add(ordered[index].mul(weight));remaining=remaining.sub(weight);}
 requireValue(remaining.n===0n,'FORWARD_VERIFICATION_FAILED','Tail weighting did not consume the declared sample mass');
 return deepFreeze({...common,status:'DEFINED',valueAtRisk:ordered[rank-1],expectedShortfall:weighted.div(mass)});
}

export function validateCovarianceMatrix(input){
 denseList(input,16,'Covariance matrix');requireValue(input.length>0,'INVALID_MATRIX','A nonempty covariance matrix is required');
 const matrix=input.map(row=>{denseList(row,16,'Covariance row');requireValue(row.length===input.length,'INVALID_MATRIX','Covariance must be square');return row.map(exactValue);});
 for(let i=0;i<matrix.length;i++)for(let j=0;j<i;j++)requireValue(matrix[i][j].cmp(matrix[j][i])===0,'ASYMMETRIC_MATRIX','Supplied covariance must be exactly symmetric; no silent repair');
 const schur=matrix.map(row=>[...row]);let rank=0;
 for(let k=0;k<matrix.length;k++){
  const pivot=schur[k][k];requireValue(pivot.n>=0n,'NON_PSD_MATRIX','Covariance must be positive semidefinite; no regularization is inferred');
  if(pivot.n===0n){requireValue(schur[k].slice(k+1).every(value=>value.n===0n),'NON_PSD_MATRIX','A zero PSD pivot requires zero remaining cross terms');continue;}
  rank++;
  for(let i=k+1;i<matrix.length;i++)for(let j=i;j<matrix.length;j++){const value=schur[i][j].sub(schur[i][k].mul(schur[j][k]).div(pivot));schur[i][j]=value;schur[j][i]=value;}
 }
 return deepFreeze({matrix,rank,positiveSemidefinite:true,tolerance:ZERO,method:'Exact rational symmetric Schur/LDL test, zero tolerance; singular PSD accepted; no eigenvalue clipping, shrinkage or invented covariance'});
}
export function portfolioCovarianceRisk(weightInput,covarianceInput){
 const weights=numbers(weightInput,'Exposure weights',16),validated=validateCovarianceMatrix(covarianceInput);
 requireValue(weights.length===validated.matrix.length,'MISALIGNED_SAMPLE','Weights and covariance must have the same explicit asset ordering');
 const marginalVariance=validated.matrix.map(row=>sum(row.map((value,index)=>value.mul(weights[index]))));
 const componentVariance=weights.map((weight,index)=>weight.mul(marginalVariance[index])),variance=sum(componentVariance);
 requireValue(variance.n>=0n,'FORWARD_VERIFICATION_FAILED','Validated PSD matrix produced a negative portfolio variance');
 const percentageRiskContribution=variance.n===0n?weights.map(()=>null):componentVariance.map(value=>value.div(variance));
 const volatility=squareRootBracket(variance);
 function perVolatility(numerator){
  if(variance.n===0n)return null;
  if(numerator.n===0n)return {lower:ZERO,upper:ZERO,exact:true};
  if(volatility.lower.n===0n)return null;
  const a=numerator.div(volatility.lower),b=numerator.div(volatility.upper);
  return {lower:a.cmp(b)<0?a:b,upper:a.cmp(b)>0?a:b,exact:volatility.exact};
 }
 return deepFreeze({n:weights.length,variance,volatility,componentVariance,percentageRiskContribution,marginalVolatilityContribution:marginalVariance.map(perVolatility),componentVolatilityContribution:componentVariance.map(perVolatility),netExposure:sum(weights),grossExposure:sum(weights.map(value=>value.abs())),matrixRank:validated.rank,method:'Exact w-transpose*Sigma*w with supplied signed exposure weights; MRC=(Sigma*w)/sigma and RC=component variance/sigma use checked root bounds; no normalization, NAV inference, annualization or optimizer; exact percentage shares may be negative, undefined at zero variance; nonzero root ratios below bracket resolution remain unavailable'});
}
export function exposureConcentration(weightInput,normalization){
 const weights=numbers(weightInput,'Exposure weights',16);requireValue(['NONNEGATIVE_SUM_ONE','ABSOLUTE_GROSS'].includes(normalization),'UNSUPPORTED_NORMALIZATION','Declare nonnegative fully invested or absolute-gross concentration');
 let fractions;
 if(normalization==='NONNEGATIVE_SUM_ONE'){requireValue(weights.every(value=>value.n>=0n)&&sum(weights).cmp(ONE)===0,'INVALID_WEIGHTS','Nonnegative concentration requires explicit weights summing exactly to1');fractions=weights;}
 else{const gross=sum(weights.map(value=>value.abs()));if(gross.n===0n)return deepFreeze({normalization,herfindahl:null,effectiveCount:null,method:'Absolute-gross concentration is undefined for zero gross exposure'});fractions=weights.map(value=>value.abs().div(gross));}
 const herfindahl=sum(fractions.map(value=>value.mul(value)));
 return deepFreeze({normalization,herfindahl,effectiveCount:ONE.div(herfindahl),method:'HHI=sum of squared fractions; effective count=1/HHI; signed exposures use explicit absolute-gross normalization, not forced net weights'});
}
