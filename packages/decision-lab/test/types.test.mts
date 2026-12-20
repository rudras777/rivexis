import {Decimal,normalizeState,transition,createStateEvidence,type StateRequest} from '../index.mjs';
const input:StateRequest={schemaVersion:'1',modelId:'manual-state',modelVersion:'0.1.0',baseCurrency:'USD',dataMode:'MANUAL_HYPOTHETICAL',currentState:{schemaVersion:'1',baseCurrency:'USD',asOf:'2026-12-06T00:00:00Z',cash:'100',assets:[],liabilities:[]}};
const state=normalizeState(input.currentState);
const cash:Decimal=transition(state,{kind:'borrow',liabilityId:'loan',amount:'1',fee:'0'}).state.cash;
void cash;
void createStateEvidence(input,{generatedAt:'2026-12-06T00:00:00Z'});
// @ts-expect-error Unvalidated live mode cannot satisfy a manual request contract.
const invalid:StateRequest={...input,dataMode:'VERIFIED_OBSERVATION'};
void invalid;
// @ts-expect-error Actions cannot accept trading or wallet-signing operations.
transition(state,{kind:'sign',fee:'0'});
import {evaluateSpotRoundTrip,evaluateLinearScenario,evaluatePositionSizing,evaluateDilutionScenario,type SpotInput,type LinearInput,type SizingInput,type DilutionInput,type ManualModelResult} from '../index.mjs';
declare const spot:SpotInput,linear:LinearInput,sizing:SizingInput,dilution:DilutionInput;
const results:ManualModelResult[]=[evaluateSpotRoundTrip(spot),evaluateLinearScenario(linear),evaluatePositionSizing(sizing),evaluateDilutionScenario(dilution)];
void results;
// @ts-expect-error Quantity and quote budget are exclusive.
evaluateSpotRoundTrip({...spot,quantity:'1',quoteBudget:'100'});
// @ts-expect-error Fraction and absolute risk budget are exclusive.
evaluatePositionSizing({...sizing,riskFraction:'0.01',riskAmount:'100'});
// @ts-expect-error An inverse contract cannot be passed to a linear scenario.
evaluateLinearScenario({...linear,side:'INVERSE'});
// @ts-expect-error Financial prices must be decimal strings.
evaluateLinearScenario({...linear,entryPrice:100});
// @ts-expect-error Caller-claimed verified provenance is forbidden.
evaluateDilutionScenario({...dilution,dataMode:'VERIFIED_OBSERVATION'});
import {solveLossBudget,solveCollateralTarget,type LossBudgetInput,type CollateralTargetInput,type ManualSolverResult} from '../index.mjs';
declare const loss:LossBudgetInput,collateral:CollateralTargetInput;
const solved:ManualSolverResult[]=[solveLossBudget(loss),solveCollateralTarget(collateral)];void solved;
// @ts-expect-error Arbitrary nonmonotone objectives are not a supported solver.
solveCollateralTarget({...collateral,objective:'NONMONOTONE'});
// @ts-expect-error Missing available-capital evidence is explicit null, not optional.
solveLossBudget({...loss,availableCapital:undefined});
// @ts-expect-error Generic manual weighted collateral cannot impersonate an oracle observation.
solveCollateralTarget({...collateral,dataMode:'VERIFIED_OBSERVATION'});
import {compareManualSequences,compareBorrowVsSell,manualInterestGrowth,simulateManualSequence,type ComparisonInput,type ComparisonResult} from '../index.mjs';
declare const comparison:ComparisonInput;
const compared:ComparisonResult=compareManualSequences(comparison);void compared;
void compareBorrowVsSell(comparison,{sellCandidateId:'sell',borrowCandidateId:'borrow'});
void simulateManualSequence(input.currentState,[{kind:'borrow',liabilityId:'loan',amount:'1',fee:'0'}]);
void manualInterestGrowth(input.currentState.asOf,'2027-12-06T00:00:00Z',{convention:'SIMPLE_ACT_365F',annualRate:'0.1'});
// @ts-expect-error A period rate cannot silently stand for an annual rate.
manualInterestGrowth('2026-12-06T00:00:00Z','2027-12-06T00:00:00Z',{convention:'COMPOUND_EXPLICIT_PERIODS',annualRate:'0.1',periods:12});
// @ts-expect-error No hidden ranking score is a supported comparison metric.
compareManualSequences({...comparison,selectedMetric:'BEST_BUY_SCORE'});
// @ts-expect-error A model sequence cannot contain signing or real execution.
simulateManualSequence(input.currentState,[{kind:'sign',fee:'0'}]);
// @ts-expect-error Comparison inputs cannot impersonate verified/live observations.
compareManualSequences({...comparison,dataMode:'VERIFIED_OBSERVATION'});
import {planManualCashGoal,type CashGoalPlanningInput,type CashGoalPlan} from '../index.mjs';
declare const planning:CashGoalPlanningInput;const planned:CashGoalPlan=planManualCashGoal(planning);void planned;
// @ts-expect-error Manual cash planning cannot impersonate verified protocol evidence.
planManualCashGoal({...planning,dataMode:'VERIFIED_OBSERVATION'});
// @ts-expect-error Fees are exact decimal strings, not binary floating-point money.
planManualCashGoal({...planning,saleFeeRate:0.01});
// @ts-expect-error Unknown loan caps are explicitly null, not omitted.
planManualCashGoal({...planning,borrowPrincipalCap:undefined});
import {evaluateBorrowSellScenario,createBorrowSellEvidence,type BorrowSellScenarioInput,type BorrowSellScenarioResult} from '../index.mjs';
declare const scenario:BorrowSellScenarioInput;
const scenarioResult:BorrowSellScenarioResult=evaluateBorrowSellScenario(scenario);void scenarioResult;
void createBorrowSellEvidence(scenario,{generatedAt:'2026-12-07T00:00:00Z'});
// @ts-expect-error Caller cannot assert verified market provenance.
evaluateBorrowSellScenario({...scenario,dataMode:'VERIFIED_OBSERVATION'});
// @ts-expect-error Unknown minimum ending equity must remain explicit null.
evaluateBorrowSellScenario({...scenario,minimumEndingEquity:undefined});
// @ts-expect-error Prices must be exact financial decimal strings.
evaluateBorrowSellScenario({...scenario,terminalPrices:[{assetId:'manual:token',price:1000}]});

// Portfolio primitives retain exact internal fractions and readonly inputs/results.
import {sampleMoments,squareRootBracket,portfolioCovarianceRisk,historicalTailRisk,exposureConcentration} from '../index.mjs';
const sample=sampleMoments(['1','2'] as const);
const varianceRoot=squareRootBracket(sample.sampleVariance!);
const portfolioRisk=portfolioCovarianceRisk(['1'] as const,[['0.04']] as const);
const tail=historicalTailRisk(['0','1'] as const,'0.5',1);
const concentration=exposureConcentration(['1'] as const,'NONNEGATIVE_SUM_ONE');
void [varianceRoot,portfolioRisk,tail,concentration];
// @ts-expect-error Binary numeric observations are not financial inputs.
sampleMoments([0.1]);
// @ts-expect-error Results are immutable.
portfolioRisk.componentVariance.push(sample.arithmeticMean);
// @ts-expect-error Concentration cannot silently infer a normalization.
exposureConcentration(['1']);

import {evaluateAlignedReturns,createAlignedReturnEvidence,type AlignedReturnInput} from '../index.mjs';
const panel:AlignedReturnInput={schemaVersion:'1',modelId:'manual-aligned-returns',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',returnBasis:'PRICE_ONLY',periodSeconds:86400,alignment:'COMMON_INTERVAL_INTERSECTION',series:[{assetId:'manual:token',quoteCurrency:'USD',source:{sourceClass:'SYNTHETIC_TEST',label:'Synthetic type fixture',asOf:'2026-01-02T00:00:00Z'},observations:[{startAt:'2026-01-01T00:00:00Z',endAt:'2026-01-02T00:00:00Z',value:'0.01'}]}]};
const panelResult=evaluateAlignedReturns(panel);void createAlignedReturnEvidence(panel,{generatedAt:'2026-01-03T00:00:00Z'});
// @ts-expect-error Source declarations do not grant verified-observation classification.
evaluateAlignedReturns({...panel,dataMode:'VERIFIED_OBSERVATION'});
// @ts-expect-error A source label cannot impersonate validated protocol or provider evidence.
const verifiedReturnSource:AlignedReturnInput['series'][number]['source']={sourceClass:'VERIFIED_OBSERVATION',label:'Not verified',asOf:'2026-01-02T00:00:00Z'};
// @ts-expect-error Return results cannot be silently edited.
panelResult.covarianceMatrix[0][0]=sample.arithmeticMean;
// @ts-expect-error Forward-fill is not a supported alignment method.
evaluateAlignedReturns({...panel,alignment:'FORWARD_FILL'});

import {parseReturnCsv,exportReturnCsv,type ReturnCsvOptions} from '../index.mjs';
const csvOptions:ReturnCsvOptions={baseCurrency:'USD',returnBasis:'PRICE_ONLY',periodSeconds:86400,alignment:'COMMON_INTERVAL_INTERSECTION'};
void parseReturnCsv;void csvOptions;const csvExport=exportReturnCsv(panel);
// @ts-expect-error Raw file handles/paths are not decoded CSV text inputs.
parseReturnCsv(new Uint8Array(),csvOptions);
// @ts-expect-error CSV import cannot infer a period or alignment.
parseReturnCsv('text',{baseCurrency:'USD',returnBasis:'PRICE_ONLY'});
// @ts-expect-error Export reports are immutable.
csvExport.exportReport.escapedCells.push({record:1,column:'sourceLabel',action:'PREFIXED_APOSTROPHE'});

import {parseReturnCsvBytes,createReturnFileEvidence} from '../index.mjs';
void createReturnFileEvidence;void parseReturnCsvBytes;
// @ts-expect-error A filename is not supplied bytes and cannot trigger a file read.
parseReturnCsvBytes('data.csv',csvOptions);

import {evaluatePortfolioImpact,type PortfolioImpactInput} from '../index.mjs';
const portfolioInput:PortfolioImpactInput={schemaVersion:'1',modelId:'manual-portfolio-impact',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:'2026-01-01T00:00:00Z',currentState:{schemaVersion:'1',baseCurrency:'USD',asOf:'2026-01-01T00:00:00Z',cash:'0',assets:[],liabilities:[]},actions:[],shocks:[]};
const portfolioImpact=evaluatePortfolioImpact(portfolioInput);
// @ts-expect-error No caller-selected verified observation.
evaluatePortfolioImpact({...portfolioInput,dataMode:'VERIFIED_OBSERVATION'});
// @ts-expect-error Economic shock fractions are exact strings.
evaluatePortfolioImpact({...portfolioInput,shocks:[{assetId:'manual:token',fraction:0.1}]});
// @ts-expect-error Results and weights cannot be mutated.
portfolioImpact.proposed!.weights.push({});

import {evaluatePortfolioResearch,type PortfolioResearchInput} from '../index.mjs';
const researchInput:PortfolioResearchInput={schemaVersion:'1',modelId:'manual-portfolio-research',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:'2026-01-03T00:00:00Z',panel,weights:[{assetId:'manual:token',weight:'1'}],cashWeight:'0',cashReturn:'0',riskFreeReturn:'0',minimumAcceptableReturn:'0',benchmarkAssetId:null,confidence:'0.8',minimumTailObservations:1};
const researchResult=evaluatePortfolioResearch(researchInput);
// @ts-expect-error Benchmarks are supplied identities, never a binary selection flag.
evaluatePortfolioResearch({...researchInput,benchmarkAssetId:true});
// @ts-expect-error Economic allocation weights use exact strings.
evaluatePortfolioResearch({...researchInput,weights:[{assetId:'manual:token',weight:1}]});
// @ts-expect-error Research output cannot be silently mutated.
researchResult.portfolioReturns.push(sample.arithmeticMean);

import {createPortfolioEvidence} from '../index.mjs';
const portfolioReport=await createPortfolioEvidence(portfolioInput,{generatedAt:'2026-01-02T00:00:00Z'});
// @ts-expect-error Evidence owns an immutable request, including nested input arrays.
if(portfolioReport.request.modelId==='manual-portfolio-impact')portfolioReport.request.currentState.assets.push({id:'manual:x',quantity:'1',price:'1',decimals:18});
// @ts-expect-error Evidence cannot bind a filename instead of owned bytes.
createPortfolioEvidence(researchInput,{generatedAt:'2026-01-03T00:00:00Z',returnFile:{bytes:'private.csv',options:csvOptions}});

import {evaluateOrderbookExit,evaluateConstantProductExit,type OrderbookExitInput,type ConstantProductExitInput} from '../index.mjs';
const exitContext={schemaVersion:'1',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:'2026-01-01T00:00:00Z',sourceLabel:'Manual test',sourceAsOf:'2026-01-01T00:00:00Z',maximumAgeSeconds:60} as const;
const orderbookInput:OrderbookExitInput={...exitContext,modelId:'manual-orderbook-exit',assetId:'manual:a',requestedQuantity:'1',bids:[]};
const orderbookResult=evaluateOrderbookExit(orderbookInput);
// @ts-expect-error A hypothetical model cannot be classified live by the caller.
evaluateOrderbookExit({...orderbookInput,dataMode:'VERIFIED_OBSERVATION'});
// @ts-expect-error Fills are deeply readonly.
orderbookResult.fills.push({});
const poolInput:ConstantProductExitInput={...exitContext,modelId:'manual-constant-product-exit',inputAssetId:'manual:a',outputAssetId:'manual:b',reserveIn:'100',reserveOut:'100',inputQuantity:'1',feeFraction:'0'};
const poolResult=evaluateConstantProductExit(poolInput);
// @ts-expect-error Monetary inputs must remain explicit decimal strings.
evaluateConstantProductExit({...poolInput,inputQuantity:1});
// @ts-expect-error The returned reserve evidence cannot be overwritten.
poolResult.reserves.after.input=poolResult.reserves.before.input;
import {evaluateLpYield,type LpYieldInput} from '../index.mjs';
const lpYieldInput:LpYieldInput={schemaVersion:'1',modelId:'manual-lp-yield',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:'2026-01-01T00:00:00Z',horizonAt:'2027-01-01T00:00:00Z',assetA:{assetId:'manual:a',quantity:'1',initialPrice:'100',terminalPrice:'100'},assetB:{assetId:'manual:b',quantity:'1',initialPrice:'100',terminalPrice:'100'},feeIncome:'0',reward:{assetId:'manual:c',quantity:'0',unlockedQuantity:'0',terminalPrice:'1'},costs:[{id:'known_unknown',amount:null}]};
const lpYieldResult=evaluateLpYield(lpYieldInput);
// @ts-expect-error Hypothetical pool accounting cannot be recast as verified data.
evaluateLpYield({...lpYieldInput,dataMode:'VERIFIED_OBSERVATION'});
// @ts-expect-error Costs preserve decimal strings and explicit unknowns, never Numbers.
evaluateLpYield({...lpYieldInput,costs:[{id:'fee',amount:1}]});
// @ts-expect-error No caller mutation of frozen reward evidence.
lpYieldResult.reward.unlockedQuantity=lpYieldResult.reward.totalQuantity;
import {evaluateRateYield,type RateYieldInput} from '../index.mjs';
const rateYieldInput:RateYieldInput={schemaVersion:'1',modelId:'manual-rate-yield',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:'2026-01-01T00:00:00Z',horizonAt:'2027-01-01T00:00:00Z',principalValuation:'FLAT_BASE_CURRENCY',rewardDenomination:'BASE_CURRENCY',initialCapital:'1000',rate:{convention:'SIMPLE_ACT_365F',annualRate:'0.1',reinvestment:'NONE'},unlockedFraction:'1',costs:[]};
const rateYieldResult=evaluateRateYield(rateYieldInput);
// @ts-expect-error Nominal APR and effective APY are separate input contracts.
evaluateRateYield({...rateYieldInput,rate:{convention:'SIMPLE_ACT_365F',annualRate:'0.1',annualYield:'0.1',reinvestment:'NONE'}});
// @ts-expect-error Compounding cannot claim earnings remain unreinvested.
evaluateRateYield({...rateYieldInput,rate:{convention:'EFFECTIVE_APY_WHOLE_YEARS',annualYield:'0.1',reinvestment:'NONE'}});
// @ts-expect-error Rate evidence is deeply readonly.
rateYieldResult.rates.reinvestment=false;
import {evaluateExitCosts,type ExitCostsInput} from '../index.mjs';
const exitCostsInput:ExitCostsInput={schemaVersion:'1',modelId:'manual-exit-costs',modelVersion:'0.1.0',dataMode:'MANUAL_HYPOTHETICAL',baseCurrency:'USD',asOf:'2026-01-01T00:00:00Z',assetId:'manual:a',quantityDecimals:18,heldQuantity:'1',lockedQuantity:'0',requestedQuantity:'1',referencePrice:'100',assumedFillPrice:'100',visibleLiquidityQuantity:null,availableCash:'0',venueFeeFraction:null,costs:[],debtUnit:'BASE_CURRENCY',debtOutstanding:'0',debtSettlement:null};
const exitCostsResult=evaluateExitCosts(exitCostsInput);
// @ts-expect-error An explicitly unknown cost or decimal string cannot be a Number.
evaluateExitCosts({...exitCostsInput,venueFeeFraction:0});
// @ts-expect-error This model does not settle token-denominated debt.
evaluateExitCosts({...exitCostsInput,debtUnit:'TOKEN'});
// @ts-expect-error A hypothetical conditional state cannot be overwritten.
if(exitCostsResult.conditionalState)exitCostsResult.conditionalState.cash=ONE;
import {createExtendedEvidence,evaluateExtendedManual} from '../index.mjs';
const extendedReport=await createExtendedEvidence(exitCostsInput,{generatedAt:'2026-01-02T00:00:00Z'});
// @ts-expect-error Replay inputs are owned and immutable, including nested expense arrays.
if(extendedReport.request.modelId==='manual-exit-costs')extendedReport.request.costs.push({id:'fake',amount:'1'});
// @ts-expect-error Legacy live/portfolio models are outside this strict extended dispatcher.
evaluateExtendedManual({...exitCostsInput,modelId:'manual-portfolio-impact'});
import {createReviewEvidence,importReviewEvidence,type ManualOutcomeInput} from '../index.mjs';
declare const manualOutcome:ManualOutcomeInput;
const reviewEvidence=await createReviewEvidence(manualOutcome,{generatedAt:'2026-01-02T00:00:00Z'});
const reopenedReview=await importReviewEvidence(JSON.stringify(reviewEvidence));
// @ts-expect-error Replayed financial evidence cannot be relabeled as verified.
reopenedReview.result.provenance.verifiedObservation=true;
// @ts-expect-error Generation time is explicit and required.
createReviewEvidence(manualOutcome,{});
// @ts-expect-error Existing Yield/Exit models are not part of the new review format.
createReviewEvidence(exitCostsInput,{generatedAt:'2026-01-02T00:00:00Z'});
import {emptyReviewJournal,appendReviewRevision,type ReviewJournal} from '../index.mjs';
const reviewJournal:ReviewJournal=emptyReviewJournal();
void appendReviewRevision(reviewJournal,{decisionId:'review',label:'Review',recordedAt:'2026-01-02T00:00:00Z',expectedRevision:0,reportText:'{}'});
// @ts-expect-error Review history is immutable.
reviewJournal.revisions.push({});
// @ts-expect-error Review journals use a separate format from Yield/Exit histories.
const legacyAsReview:ReviewJournal={format:'RIVEXIS_LOCAL_JOURNAL_V1',schemaVersion:'1',revisions:[]};
void legacyAsReview;
import {evaluateHedgeComparison,type HedgeComparisonInput} from '../index.mjs';
declare const hedgeInput:HedgeComparisonInput;
const hedgeResult=evaluateHedgeComparison(hedgeInput);
// @ts-expect-error Financial return inputs are decimal strings.
evaluateHedgeComparison({...hedgeInput,positionReturn:0.1});
// @ts-expect-error No venue validation can be invented.
hedgeResult.fundingAssessment.venueValidated=true;
// @ts-expect-error No verified market data mode is accepted.
evaluateHedgeComparison({...hedgeInput,dataMode:'VERIFIED_OBSERVATION'});

import {evaluateHiddenExposure,type HiddenExposureInput,type ExposureNode} from '../index.mjs';
declare const exposureInput:HiddenExposureInput;
const exposureResult=evaluateHiddenExposure(exposureInput);
// @ts-expect-error Economic value must remain an exact decimal string.
const numericExposure:HiddenExposureInput={...exposureInput,positions:[{positionId:'position',nodeId:'token',side:'ASSET',value:100,sourceLabel:'Manual',sourceAsOf:'2026-01-01T00:00:00Z',maximumAgeSeconds:300}]};
// @ts-expect-error A composite cannot claim its own directly counted asset.
const doubleCountedNode:ExposureNode={id:'wrapper',kind:'COMPOSITE',assetId:'manual:eth',sourceLabel:'Manual',sourceAsOf:'2026-01-01T00:00:00Z',maximumAgeSeconds:300};
// @ts-expect-error Underlying exposures are immutable.
exposureResult.exposures.push({});
// @ts-expect-error Manual source cannot become verified.
exposureResult.graphSources[0].verified=true;
void numericExposure;void doubleCountedNode;

import {evaluateAllocationCandidates,type AllocationInput} from '../index.mjs';
declare const allocationInput:AllocationInput;
const allocationResult=evaluateAllocationCandidates(allocationInput);
// @ts-expect-error Covariance entries must be decimal strings, never binary floats.
evaluateAllocationCandidates({...allocationInput,covariance:[[0.04]]});
// @ts-expect-error Unsupported objectives cannot impersonate this finite-grid model.
evaluateAllocationCandidates({...allocationInput,objective:'RISK_PARITY'});
// @ts-expect-error No global optimum may be asserted.
allocationResult.search.globalOptimumClaimed=true;
// @ts-expect-error Trade candidates are immutable and read-only.
allocationResult.candidates.push({});
// @ts-expect-error Wallet/borrowing actions are outside this spot candidate contract.
const borrowAsAllocationAction:NonNullable<typeof allocationResult.best>['actions'][number]={kind:'borrow',liabilityId:'loan',amount:'10',fee:'0'};
void borrowAsAllocationAction;

import {evaluatePathReplay,type PathReplayInput} from '../index.mjs';
declare const replayInput:PathReplayInput;
const replayResult=evaluatePathReplay(replayInput);
// @ts-expect-error Cash growth must remain an exact decimal string.
evaluatePathReplay({...replayInput,cashReturn:0.01});
// @ts-expect-error This model cannot impersonate a constant-weight rebalance.
evaluatePathReplay({...replayInput,convention:'CONSTANT_WEIGHT'});
// @ts-expect-error Manual price replay is never a protocol backtest.
replayResult.protocolBacktest=true;
// @ts-expect-error Dated path output is immutable.
replayResult.path.push({});
// @ts-expect-error Declared sources cannot become verified observations.
replayResult.sources[0].verified=true;

import {evaluateSequenceWorkbench,type SequenceWorkbenchInput} from '../index.mjs';
declare const sequenceInput:SequenceWorkbenchInput;
const sequenceResult=evaluateSequenceWorkbench(sequenceInput).result;
// @ts-expect-error Decimal money is a string, never a floating point value.
evaluateSequenceWorkbench({...sequenceInput,comparison:{...sequenceInput.comparison,requiredWithdrawal:0.1}});
// @ts-expect-error Sources remain unverified.
sequenceResult.source.verified=true;
// @ts-expect-error Ordered output cannot be rewritten.
sequenceResult.plans[0].steps.push({});

import {evaluateBootstrapResearch,type BootstrapInput} from '../index.mjs';
declare const bootstrapInput:BootstrapInput;
const bootstrapResult=(await evaluateBootstrapResearch(bootstrapInput)).result;
// @ts-expect-error Financial confidence remains an exact decimal string.
evaluateBootstrapResearch({...bootstrapInput,confidence:0.95});
// @ts-expect-error The model cannot impersonate independent per-asset sampling.
evaluateBootstrapResearch({...bootstrapInput,sampling:'INDEPENDENT_ASSETS'});
// @ts-expect-error Simulated output is immutable.
bootstrapResult.batches[0].endingValues.push({});
// @ts-expect-error Hypothetical sources cannot become verified.
bootstrapResult.sources[0].verified=true;
// @ts-expect-error Bootstrap is never a protocol-state backtest.
bootstrapResult.protocolBacktest=true;

import {evaluateAllocationCurve,type AllocationCurveInput} from '../index.mjs';
declare const allocationCurveInput:AllocationCurveInput;
const allocationCurveResult=evaluateAllocationCurve(allocationCurveInput).result;
// @ts-expect-error Return floors are exact decimal strings.
evaluateAllocationCurve({...allocationCurveInput,returnFloors:[0.1,0.2]});
// @ts-expect-error Results cannot be presented as verified market observations.
allocationCurveResult.source.verified=true;
// @ts-expect-error Finite comparison cannot claim a global optimum.
allocationCurveResult.search.globalOptimumClaimed=true;
// @ts-expect-error Nested evaluations remain immutable.
allocationCurveResult.points[0].evaluation.best!.actions.push({});
