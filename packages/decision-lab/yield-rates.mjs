/** Explicit flat-base-principal rate scenarios. No market APY, token rewards or protocol debt. */
import {Decimal,ZERO,ONE,nonnegative,sum,requireValue} from './decimal.mjs';
import {record,timestamp} from './contracts.mjs';
import {manualInput,manualOutput} from './manual-model-contract.mjs';
const YEAR=31536000;
function power(value,count){let answer=ONE,base=value,n=count;while(n>0){if(n%2)answer=answer.mul(base);n=Math.floor(n/2);if(n)base=base.mul(base);}return answer;}
function compounded(rate){const factor=ONE.add(Decimal.parse(rate));requireValue(factor.n>0n,'INVALID_RATE_DOMAIN','Each compound gross factor must be strictly positive');return factor;}

function growth(asOf,horizonAt,terms){
 timestamp(horizonAt);const seconds=(Date.parse(horizonAt)-Date.parse(asOf))/1000;
 requireValue(Number.isSafeInteger(seconds)&&seconds>=0&&seconds<=100*YEAR,'INVALID_HORIZON','Declare at most100 nonnegative ACT365F years');
 record(terms,['convention','annualRate','annualYield','periodsPerYear','periods','reinvestment'],['convention','reinvestment']);
 if(terms.convention==='SIMPLE_ACT_365F'){
  record(terms,['convention','annualRate','reinvestment']);requireValue(terms.reinvestment==='NONE','INVALID_REINVESTMENT','Simple interest does not reinvest earnings');
  const amount=ONE.add(Decimal.parse(terms.annualRate).mul(new Decimal(BigInt(seconds),BigInt(YEAR))));
  requireValue(amount.n>=0n,'INVALID_RATE_DOMAIN','Simple interest cannot reduce modeled principal below zero');
  return {factor:amount,seconds,completedPeriods:null,equivalentAnnualYield:null,reinvestment:false};
 }
 requireValue(terms.reinvestment==='AVAILABLE_EARNINGS_REINVESTED','INVALID_REINVESTMENT','Compounding requires explicitly available earnings reinvested each period');
 if(terms.convention==='NOMINAL_APR_DISCRETE'){
  record(terms,['convention','annualRate','periodsPerYear','reinvestment']);
  requireValue(Number.isSafeInteger(terms.periodsPerYear)&&terms.periodsPerYear>=1&&terms.periodsPerYear<=3650,'INVALID_PERIODS','Declare1–3650 compounding periods per ACT365F year');
  const numerator=BigInt(seconds)*BigInt(terms.periodsPerYear),year=BigInt(YEAR);
  requireValue(numerator%year===0n,'UNSUPPORTED_FRACTIONAL_PERIOD','Horizon must contain whole declared compounding periods');
  const count=Number(numerator/year);requireValue(count<=3650,'INPUT_LIMIT','At most3650 completed compound periods are supported');
  const perPeriod=Decimal.parse(terms.annualRate).div(new Decimal(BigInt(terms.periodsPerYear))),base=ONE.add(perPeriod);
  requireValue(base.n>0n,'INVALID_RATE_DOMAIN','One plus nominal APR per period must be positive');
  return {factor:power(base,count),seconds,completedPeriods:count,equivalentAnnualYield:power(base,terms.periodsPerYear).sub(ONE),reinvestment:true};
 }
 if(terms.convention==='EFFECTIVE_APY_WHOLE_YEARS'){
  record(terms,['convention','annualYield','reinvestment']);requireValue(seconds%YEAR===0,'UNSUPPORTED_FRACTIONAL_PERIOD','This APY model supports whole ACT365F years only; fractional powers are not approximated');
  const base=compounded(terms.annualYield),count=seconds/YEAR;
  return {factor:power(base,count),seconds,completedPeriods:count,equivalentAnnualYield:Decimal.parse(terms.annualYield),reinvestment:true};
 }
 if(terms.convention==='SUPPLIED_PERIOD_RATES'){
  record(terms,['convention','periods','reinvestment']);requireValue(Array.isArray(terms.periods)&&terms.periods.length<=64,'INPUT_LIMIT','At most64 explicitly dated-duration rate periods are supported');
  let covered=0,factor=ONE;
  for(const period of terms.periods){record(period,['seconds','rate']);requireValue(Number.isSafeInteger(period.seconds)&&period.seconds>0,'INVALID_PERIODS','Period duration must be positive whole seconds');covered+=period.seconds;requireValue(Number.isSafeInteger(covered)&&covered<=seconds,'HORIZON_MISMATCH','Rate periods cannot exceed the declared horizon');factor=factor.mul(compounded(period.rate));}
  requireValue(covered===seconds,'HORIZON_MISMATCH','Rate periods must cover the horizon exactly');
  return {factor,seconds,completedPeriods:terms.periods.length,equivalentAnnualYield:null,reinvestment:true};
 }
 requireValue(false,'UNSUPPORTED_RATE_CONVENTION','Unsupported explicit yield-rate convention');
}

export function evaluateRateYield(input){
 const request=manualInput(input,'manual-rate-yield',['horizonAt','principalValuation','rewardDenomination','initialCapital','rate','unlockedFraction','costs']);
 requireValue(request.principalValuation==='FLAT_BASE_CURRENCY'&&request.rewardDenomination==='BASE_CURRENCY','UNSUPPORTED_VALUATION','This rate model requires flat base-currency principal and same-currency earnings');
 const capital=nonnegative(request.initialCapital,'Initial capital'),unlockedFraction=nonnegative(request.unlockedFraction,'Unlocked earnings fraction');
 requireValue(unlockedFraction.cmp(ONE)<=0,'INVALID_UNLOCK','Unlocked earnings fraction cannot exceed one');
 const rates=growth(request.asOf,request.horizonAt,request.rate);
 requireValue(!rates.reinvestment||unlockedFraction.cmp(ONE)===0,'INVALID_REINVESTMENT','Compound earnings must all be explicitly available; locked earnings cannot be compounded');
 const grossInterest=capital.mul(rates.factor.sub(ONE)),availableInterest=grossInterest.n<0n?grossInterest:grossInterest.mul(unlockedFraction),lockedInterest=grossInterest.n>0n?grossInterest.sub(availableInterest):ZERO;
 requireValue(Array.isArray(request.costs)&&request.costs.length<=32,'INPUT_LIMIT','At most32 explicit cost lines are supported');
 const seen=new Set(),costs=request.costs.map(row=>{record(row,['id','amount']);requireValue(typeof row.id==='string'&&/^[a-z][a-z0-9_-]{0,63}$/.test(row.id)&&!seen.has(row.id),'INVALID_COST','Use unique expense identities and include each expense once');seen.add(row.id);return {id:row.id,amount:row.amount===null?null:nonnegative(row.amount,'Cost amount')};});
 const knownCosts=sum(costs.flatMap(c=>c.amount===null?[]:[c.amount])),complete=costs.every(c=>c.amount!==null),netIncrement=complete?availableInterest.sub(knownCosts):null;
 return manualOutput(request,{initialCapital:[capital,request.baseCurrency],grossInterest:[grossInterest,request.baseCurrency],grossEndingCapital:[capital.mul(rates.factor),request.baseCurrency],availableInterest:[availableInterest,request.baseCurrency],excludedLockedInterest:[lockedInterest,request.baseCurrency],knownCosts:[knownCosts,request.baseCurrency],netIncrement:[netIncrement,request.baseCurrency],netEndingCapital:[netIncrement?capital.add(netIncrement):null,request.baseCurrency],netReturn:[netIncrement&&capital.n>0n?netIncrement.div(capital):null,'fraction of initial capital'],equivalentAnnualYield:[rates.equivalentAnnualYield,'fraction per ACT365F year']},'Explicit simple ACT365F interest, nominal APR discrete complete periods, effective APY whole ACT365F years, or supplied period-rate product; flat principal and same-currency earnings; each declared expense deducted once',{horizonAt:request.horizonAt,rateConvention:request.rate.convention,rates,unlockedFraction,costs,costCompleteness:complete?'ALL_DECLARED_COSTS_KNOWN':'UNKNOWN_DECLARED_COSTS',constraintCompleteness:'PARTIAL',warnings:['Hypothetical rates only; no observed or guaranteed APY, price appreciation, oracle, expected rate, provider, actual claimability or liquidity evidence.','Flat base-currency principal and same-currency earnings only. Reward-token price changes, borrowing/debt principal, collateral, slashing beyond the declared rate, FX and protocol eligibility require separate models.','ACT365F is elapsed UTC seconds divided by31536000, not calendar-year inference. Fractional nominal compounding periods and fractional APY years are unsupported, never rounded into an answer.','Compounding is permitted only with explicit availability and reinvestment each period. Simple positive locked earnings are disclosed/excluded; negative interest applies in full and cannot be hidden by an unlock fraction.','Unknown declared expenses disable net outputs. Empty expenses explicitly assume no costs; enter applicable entry/claim/reinvest/exit gas, financing and taxes each once. No net annualization is inferred.','Zero capital has undefined percentage return. Signed interest and negative net returns are supported within nonnegative gross-principal domains. Numeric size remains bounded at4096bits; long/high-precision compounding can fail explicitly.']});
}
