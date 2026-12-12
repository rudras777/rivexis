export class ModelError extends Error { readonly code:string; constructor(code:string,message:string); }
export function requireValue(condition:unknown,code:string,message:string):asserts condition;
export class Decimal {
  readonly n:bigint; readonly d:bigint;
  constructor(n:bigint,d?:bigint);
  static parse(value:string):Decimal;
  add(value:Decimal):Decimal; sub(value:Decimal):Decimal; mul(value:Decimal):Decimal; div(value:Decimal):Decimal;
  cmp(value:Decimal):-1|0|1; neg():Decimal; abs():Decimal;
  toJSON():{numerator:string;denominator:string};
  toDecimal(places?:number,rounding?:'floor'|'ceil'|'toward-zero'|'half-even'):string;
}
export const ZERO:Decimal, ONE:Decimal;
export function sum(values:Decimal[]):Decimal;
export function nonnegative(value:string,label:string):Decimal;
export function positive(value:string,label:string):Decimal;
export function min(a:Decimal,b:Decimal):Decimal;
export function max(a:Decimal,b:Decimal):Decimal;
export const SCHEMA_VERSION:'1';
export const STATUSES:readonly string[], DATA_MODES:readonly string[];
export function record(value:unknown,allowed:string[],required?:string[]):asserts value is Record<string,unknown>;
export function boundedList(value:unknown,maxSize:number,label:string):unknown[];
export function currency(value:unknown):string;
export function assetId(value:unknown):string;
export function timestamp(value:unknown):string;
export function deepFreeze<T>(value:T):Readonly<T>;
export function canonicalSerialize(value:unknown):string;
export type ExactMetric=Readonly<{value:string|null;exact:{numerator:string;denominator:string}|null;unit:string;method:string;status:'DEFINED'|'UNDEFINED';sourceClass:'DERIVED_CALCULATION'}>;
export function exactMetric(value:Decimal|null,unit:string,method:string):ExactMetric;
export interface ManualAssetInput {id:string;quantity:string;price:string;decimals:number;lockedQuantity?:string;collateralQuantity?:string}
export interface ManualLiabilityInput {id:string;assetId:string;quantity:string;price:string}
export interface ManualStateInput {schemaVersion:'1';baseCurrency:string;asOf:string;cash:string;restrictedCash?:string;assets:ManualAssetInput[];liabilities:ManualLiabilityInput[]}
export type Asset=Readonly<{id:string;quantity:Decimal;price:Decimal;decimals:number;lockedQuantity:Decimal;collateralQuantity:Decimal}>;
export type Liability=Readonly<{id:string;assetId:string;quantity:Decimal;price:Decimal}>;
export type State=Readonly<{schemaVersion:'1';baseCurrency:string;asOf:string;cash:Decimal;restrictedCash:Decimal;assets:readonly Asset[];liabilities:readonly Liability[]}>;
export function normalizeState(input:unknown):State;
export function stateMetrics(state:State):Readonly<Record<'assetValue'|'cash'|'restrictedCash'|'availableCash'|'grossAssets'|'liabilities'|'equity',Decimal>>;
export function stateInput(state:State):ManualStateInput;
export interface StateSnapshot {readonly wireSchemaVersion:'1';readonly state:unknown}
export function stateSnapshot(state:State):StateSnapshot;
export function restoreStateSnapshot(snapshot:unknown):State;
export type ManualAction={kind:'buy'|'sell';assetId:string;quantity:string;executionPrice:string;fee:string}|{kind:'borrow'|'repay';liabilityId:string;amount:string;fee:string};
export interface CashFlow {readonly kind:ManualAction['kind'];readonly cashDelta:Decimal;readonly assetDelta:Decimal;readonly debtDelta:Decimal;readonly feePaid:Decimal;readonly baseCurrency:string;readonly dataMode:'MANUAL_HYPOTHETICAL'}
export function transition(state:State,action:ManualAction):Readonly<{state:State;ledger:CashFlow}>;
export interface StateRequest {schemaVersion:'1';modelId:'manual-state';modelVersion:'0.1.0';baseCurrency:string;dataMode:'MANUAL_HYPOTHETICAL';currentState:ManualStateInput;displayPreferences?:Record<string,unknown>}
export interface StateResult {readonly schemaVersion:'1';readonly modelId:'manual-state';readonly modelVersion:'0.1.0';readonly status:'COMPLETE';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly beforeState:State;readonly afterState:State;readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly warnings:readonly string[];readonly unsupportedFields:readonly string[];readonly limitations:readonly string[];readonly inputEvidence:Readonly<{sourceClass:'MANUAL_HYPOTHETICAL';asOf:string;baseCurrency:string}>;readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export const MODEL_REGISTRY:Readonly<Record<string,Readonly<{version:string;schemaVersion:string;status:string;purpose:string;exclusions:readonly string[]}>>>;
export function economicRequest(request:StateRequest):string;
export function evaluateState(request:StateRequest):StateResult;
export function fingerprintRequest(request:StateRequest,cryptoProvider?:Crypto):Promise<string>;
export function createStateEvidence(request:StateRequest,options:{generatedAt:string;cryptoProvider?:Crypto}):Promise<StateResult&Readonly<{requestFingerprint:string;generatedAt:string;integrityNotice:string}>>;
export interface BudgetSnapshot {freeEntitlementVerified:boolean;commercialRightsVerified:boolean;periodId:string;measuredAt:number;resetAt:number;freeUnits:number;usedUnits:number;existingAppReserve:number;pending:Record<string,number>}
export type BudgetResult=Readonly<{status:'DISABLED'|'SUSPENDED';reason:string}>|Readonly<{status:'WARN'|'RESERVED';reason:string;snapshot:BudgetSnapshot}>;
export function reserveOptionalWork(snapshot:BudgetSnapshot|null,request:{id:string;units:number;now:number}):BudgetResult;
export interface ManualModelInput {schemaVersion:'1';modelVersion:'0.1.0';dataMode:'MANUAL_HYPOTHETICAL';baseCurrency:string;assetId:string;asOf:string}
export interface ManualModelResult {readonly schemaVersion:'1';readonly modelId:string;readonly modelVersion:'0.1.0';readonly status:'COMPLETE'|'PARTIAL';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly warnings:readonly string[];readonly excludedConstraints:readonly string[];readonly computationMethod:string;readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export type ManualFee={kind:'FIXED'|'RATE';currency:'BASE'|'QUOTE';value:string};
export type SpotInput=ManualModelInput&{modelId:'manual-spot';entryPrice:string;exitPrice:string;saleQuantity:string;lotSize:string;availableCash:string;entryFee:ManualFee;exitFee:ManualFee;entryOtherCosts:string|null;exitOtherCosts:string|null}&({quantity:string;quoteBudget?:never}|{quantity?:never;quoteBudget:string});
export type LinearInput=ManualModelInput&{modelId:'manual-linear';side:'LONG'|'SHORT';quantity:string;multiplier:string;entryPrice:string;exitPrice:string;allocatedEquity:string;entryFee:string;exitFeeRate:string;fundingPaid:string;otherCosts:string|null};
export type SizingInput=ManualModelInput&{modelId:'manual-sizing';equity:string;side:'LONG'|'SHORT';entryPrice:string;stopPrice:string;targetPrice:string;multiplier:string;fixedCosts:string;perUnitCosts:string;lotSize:string;maxExposure:string;availableCapital:string;capitalPerUnit:string}&({riskFraction:string;riskAmount?:never}|{riskFraction?:never;riskAmount:string});
export type DilutionInput=ManualModelInput&{modelId:'manual-dilution';currentCirculatingSupply:string;unlocksIntoCirculation:string;burnsFromCirculation:string;currentMarketCap:string;futureMarketCap:string;holdings:string}&({fullyDilutedSupply:string;fullyDilutedSupplyKind:'CURRENT_TOTAL'|'MAXIMUM'|'PROJECTED'}|{fullyDilutedSupply:null;fullyDilutedSupplyKind:'UNKNOWN'});
export const PRETRADE_MODELS:Readonly<Record<string,Readonly<{version:'0.1.0';purpose:string}>>>;
export function evaluateSpotRoundTrip(input:SpotInput):ManualModelResult;
export function evaluateLinearScenario(input:LinearInput):ManualModelResult;
export function evaluatePositionSizing(input:SizingInput):ManualModelResult&Readonly<{feasibility:'FEASIBLE'|'INFEASIBLE';constraintCompleteness:'PARTIAL';iterations:0;optimality:string;bindingConstraints:readonly string[]}>;
export function evaluateDilutionScenario(input:DilutionInput):ManualModelResult;
export type LossBudgetInput=ManualModelInput&{modelId:'manual-loss-budget';capital:string;riskFraction:string;adverseShockFraction:string;fixedCosts:string;variableCostRate:string;existingStressLoss:string;existingExposure:string;maxTotalExposure:string|null;availableCapital:string|null;capitalPerNotional:string;notionalLot:string};
export type CollateralTargetInput=ManualModelInput&{modelId:'manual-collateral-target';objective:'REPAY_TO_TARGET'|'ADD_COLLATERAL_TO_TARGET'|'MAX_ADDITIONAL_DEBT';weightedCollateral:string;debt:string;targetHealth:string;addedCollateralThreshold:string;availableCapital:string;fixedActionCost:string;repaymentLot:string;borrowLot:string;collateralValueLot:string;additionalBorrowCap:string|null;allowFullRepayment:boolean};
export interface ManualSolverResult {readonly schemaVersion:'1';readonly modelId:string;readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'PARTIAL'|'COMPLETE';readonly feasibility:'FEASIBLE'|'INFEASIBLE'|'UNDERDETERMINED'|'NON_CONVERGED';readonly method:string;readonly iterations:0;readonly constraintCompleteness:'PARTIAL';readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly excludedConstraints:readonly string[];readonly warnings:readonly string[];readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export function solveLossBudget(input:LossBudgetInput):ManualSolverResult;
export function solveCollateralTarget(input:CollateralTargetInput):ManualSolverResult;
export type ManualInterestTerms={convention:'SIMPLE_ACT_365F';annualRate:string;periodRate?:never;periods?:never;intervals?:never}|{convention:'COMPOUND_EXPLICIT_PERIODS';periodRate:string;periods:number;annualRate?:never;intervals?:never}|{convention:'PIECEWISE_SIMPLE_ACCRUE';intervals:{seconds:number;annualRate:string}[];annualRate?:never;periodRate?:never;periods?:never};
export function manualInterestGrowth(asOf:string,horizonAt:string,terms:ManualInterestTerms):Decimal;
export interface SequenceResult {readonly schemaVersion:'1';readonly modelId:'manual-sequence';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'COMPLETE'|'UNSUPPORTED'|'INFEASIBLE'|'INVALID';readonly beforeState:State;readonly afterState:State;readonly steps:readonly Readonly<{index:number;beforeState:StateSnapshot;afterState:StateSnapshot;cashFlow:CashFlow}>[];readonly completedSimulationSteps:number;readonly totalFees:Decimal;readonly failedStep:Readonly<{index:number;code:string;message:string}>|null;readonly limitations:readonly string[]}
export function simulateManualSequence(input:ManualStateInput,actions:readonly ManualAction[]):SequenceResult;
export interface ComparisonInput {schemaVersion:'1';modelId:'manual-strategy-comparison';modelVersion:'0.1.0';dataMode:'MANUAL_HYPOTHETICAL';baseCurrency:string;asOf:string;horizonAt:string;currentState:ManualStateInput;terminalPrices:{assetId:string;price:string}[];debtInterestTerms:{liabilityId:string;terms:ManualInterestTerms}[];requiredWithdrawal:string;minimumEndingEquity:string|null;selectedMetric:'ENDING_EQUITY'|'AVAILABLE_CASH'|'GROSS_ASSET_VALUE'|'TOTAL_WEALTH_WITH_WITHDRAWAL';candidates:{id:string;actions:ManualAction[]}[]}
export interface ComparisonRow {readonly id:string;readonly status:'COMPLETE'|'UNSUPPORTED'|'INFEASIBLE'|'INVALID'|'UNAVAILABLE';readonly path:SequenceResult;readonly endingState:StateSnapshot|null;readonly financialMetrics:Readonly<Record<string,ExactMetric>>|null;readonly objectiveMet:boolean;readonly comparisonEligible:boolean;readonly deltaVsNoAction:ExactMetric|null}
export interface ComparisonResult {readonly schemaVersion:'1';readonly modelId:'manual-strategy-comparison';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'COMPLETE'|'PARTIAL';readonly beforeState:StateSnapshot;readonly selectedMetric:ComparisonInput['selectedMetric'];readonly candidates:readonly ComparisonRow[];readonly noActionComparisonAvailable:boolean;readonly constraintCompleteness:'PARTIAL';readonly excludedConstraints:readonly string[];readonly warnings:readonly string[];readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export function compareManualSequences(input:ComparisonInput):ComparisonResult;
export function compareBorrowVsSell(input:ComparisonInput,options:{sellCandidateId:string;borrowCandidateId:string}):Readonly<{schemaVersion:'1';modelId:'manual-borrow-vs-sell';modelVersion:'0.1.0';status:'PARTIAL';comparison:ComparisonResult;breakEvenAssetPrice:ExactMetric;terminalEquityDifference:ExactMetric;breakEvenConstraints?:Readonly<{equalTerminalEquity:true;suppliedMinimumEquityMet:boolean|null;constraintCompleteness:'PARTIAL'}>|null}>;
export type ReverseRiskInput=LossBudgetInput|CollateralTargetInput;
export function evaluateReverseRisk(input:ReverseRiskInput):ManualSolverResult;
export function reverseEconomicRequest(input:ReverseRiskInput):string;
export function createReverseEvidence(input:ReverseRiskInput,options:{generatedAt:string;cryptoProvider?:Crypto}):Promise<ManualSolverResult&Readonly<{evidenceSchemaVersion:'1';requestFingerprint:string;generatedAt:string;integrityNotice:string}>>;
export type PretradeInput=SpotInput|LinearInput|SizingInput|DilutionInput;
export function evaluatePretrade(input:PretradeInput):ManualModelResult;
export function pretradeEconomicRequest(input:PretradeInput):string;
export function createPretradeEvidence(input:PretradeInput,options:{generatedAt:string;cryptoProvider?:Crypto}):Promise<ManualModelResult&Readonly<{evidenceSchemaVersion:'1';requestFingerprint:string;generatedAt:string;integrityNotice:string}>>;
export interface CashGoalPlanningInput {schemaVersion:'1';modelId:'manual-cash-goal-planning';modelVersion:'0.1.0';dataMode:'MANUAL_HYPOTHETICAL';currentState:ManualStateInput;assetId:string;requiredWithdrawal:string;saleExecutionPrice:string;saleQuantityLot:string;saleFeeFixed:string;saleFeeRate:string;liabilityId:string;borrowPrincipalLot:string;borrowFeeFixed:string;borrowFeeRate:string;borrowPrincipalCap:string|null}
export interface CashGoalCandidate {readonly id:'sell'|'borrow';readonly status:'FEASIBLE'|'INFEASIBLE'|'UNSUPPORTED'|'NO_ACTION_REQUIRED';readonly actions:readonly ManualAction[]|null;readonly afterState:StateSnapshot|null;readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly reason:Readonly<{code:string;message:string}>|null}
export interface CashGoalPlan {readonly schemaVersion:'1';readonly modelId:'manual-cash-goal-planning';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'PARTIAL';readonly beforeState:StateSnapshot;readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly candidates:readonly CashGoalCandidate[];readonly constraintCompleteness:'PARTIAL';readonly method:string;readonly iterations:0;readonly excludedConstraints:readonly string[];readonly warnings:readonly string[];readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export function planManualCashGoal(input:CashGoalPlanningInput):CashGoalPlan;
export interface BorrowSellScenarioInput {schemaVersion:'1';modelId:'manual-borrow-sell-scenario';modelVersion:'0.1.0';dataMode:'MANUAL_HYPOTHETICAL';planning:CashGoalPlanningInput;horizonAt:string;terminalPrices:ComparisonInput['terminalPrices'];debtInterestTerms:ComparisonInput['debtInterestTerms'];minimumEndingEquity:string|null;selectedMetric:ComparisonInput['selectedMetric']}
export interface BorrowSellScenarioResult {readonly schemaVersion:'1';readonly modelId:'manual-borrow-sell-scenario';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'PARTIAL';readonly plan:CashGoalPlan;readonly comparison:ComparisonResult;readonly comparisonInput:Readonly<ComparisonInput>;readonly financialMetrics:Readonly<Record<'loanMinusSale'|'breakEvenAssetPrice',ExactMetric>>;readonly breakEvenConstraints:Readonly<{equalTerminalEquity:true;suppliedMinimumEquityMet:boolean|null;constraintCompleteness:'PARTIAL'}>|null;readonly method:string;readonly inputEvidence:Readonly<{sourceClass:'MANUAL_HYPOTHETICAL';asOf:string;horizonAt:string;baseCurrency:string;assetId:string}>;readonly constraintCompleteness:'PARTIAL';readonly excludedConstraints:readonly string[];readonly warnings:readonly string[];readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export function evaluateBorrowSellScenario(input:BorrowSellScenarioInput):BorrowSellScenarioResult;
export function borrowSellEconomicRequest(input:BorrowSellScenarioInput):string;
export function createBorrowSellEvidence(input:BorrowSellScenarioInput,options:{generatedAt:string;cryptoProvider?:Crypto}):Promise<BorrowSellScenarioResult&Readonly<{evidenceSchemaVersion:'1';requestFingerprint:string;generatedAt:string;integrityNotice:string}>>;

/** Internal numerical primitives, not an imported-data or verified performance model. */
export type ExactObservation=string|Decimal;
export interface ExactInterval {readonly lower:Decimal;readonly upper:Decimal;readonly exact:boolean}
export interface RootInterval extends ExactInterval {readonly decimalPlaces:number;readonly positiveBelowPrecision:boolean;readonly method:string}
export function sampleMoments(input:readonly ExactObservation[]):Readonly<{n:number;arithmeticMean:Decimal;sampleVariance:Decimal|null;method:string}>;
export function sampleCovariance(left:readonly ExactObservation[],right:readonly ExactObservation[]):Readonly<{n:number;covariance:Decimal|null;leftVariance:Decimal|null;rightVariance:Decimal|null;correlationSquared:Decimal|null;correlationSign:-1|0|1|null;method:string}>;
export function squareRootBracket(input:ExactObservation,decimalPlaces?:number):RootInterval;
export function compoundSimpleReturns(input:readonly ExactObservation[]):Readonly<{n:number;growthFactor:Decimal;cumulativeReturn:Decimal;positiveWealthPath:boolean;method:string}>;
export function maximumDrawdown(input:readonly ExactObservation[]):Readonly<{n:number;drawdowns:readonly Decimal[];maximumDrawdown:Decimal;lossMagnitude:Decimal;peakIndex:number;troughIndex:number;recoveryIndex:number|null;method:string}>;
export function historicalTailRisk(input:readonly ExactObservation[],confidence:ExactObservation,minimumTailObservations:number):Readonly<{n:number;confidence:Decimal;effectiveTailObservations:Decimal;minimumTailObservations:number;status:'DEFINED'|'INSUFFICIENT_SAMPLE';valueAtRisk:Decimal|null;expectedShortfall:Decimal|null;method:string}>;
export function validateCovarianceMatrix(input:readonly (readonly ExactObservation[])[]):Readonly<{matrix:readonly (readonly Decimal[])[];rank:number;positiveSemidefinite:true;tolerance:Decimal;method:string}>;
export function portfolioCovarianceRisk(weights:readonly ExactObservation[],covariance:readonly (readonly ExactObservation[])[]):Readonly<{n:number;variance:Decimal;volatility:RootInterval;componentVariance:readonly Decimal[];percentageRiskContribution:readonly (Decimal|null)[];marginalVolatilityContribution:readonly (ExactInterval|null)[];componentVolatilityContribution:readonly (ExactInterval|null)[];netExposure:Decimal;grossExposure:Decimal;matrixRank:number;method:string}>;
export function exposureConcentration(weights:readonly ExactObservation[],normalization:'NONNEGATIVE_SUM_ONE'|'ABSOLUTE_GROSS'):Readonly<{normalization:'NONNEGATIVE_SUM_ONE'|'ABSOLUTE_GROSS';herfindahl:Decimal|null;effectiveCount:Decimal|null;method:string}>;

export interface SuppliedReturnSource {readonly sourceClass:'SYNTHETIC_TEST'|'USER_SUPPLIED_UNVERIFIED';readonly label:string;readonly asOf:string}
export interface ReturnInterval {readonly startAt:string;readonly endAt:string}
export interface DatedSimpleReturn extends ReturnInterval {readonly value:string}
export interface AlignedReturnInput {readonly schemaVersion:'1';readonly modelId:'manual-aligned-returns';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly baseCurrency:string;readonly returnBasis:'PRICE_ONLY'|'TOTAL_RETURN_SUPPLIED';readonly periodSeconds:number;readonly alignment:'COMMON_INTERVAL_INTERSECTION'|'EXACT_INTERVAL_MATCH';readonly series:readonly Readonly<{assetId:string;quoteCurrency:string;source:SuppliedReturnSource;observations:readonly DatedSimpleReturn[]}>[]}
export interface AlignedReturnResult {readonly schemaVersion:'1';readonly modelId:'manual-aligned-returns';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'PARTIAL'|'UNAVAILABLE';readonly baseCurrency:string;readonly returnBasis:AlignedReturnInput['returnBasis'];readonly periodSeconds:number;readonly alignment:AlignedReturnInput['alignment'];readonly n:number;readonly intervals:readonly ReturnInterval[];readonly dateRange:ReturnInterval|null;readonly gaps:readonly ReturnInterval[];readonly coverage:readonly Readonly<{assetId:string;inputRows:number;alignedRows:number;droppedIntervals:readonly ReturnInterval[];inputGaps:readonly ReturnInterval[]}>[];readonly series:readonly Readonly<{assetId:string;source:SuppliedReturnSource;values:readonly Decimal[];arithmeticMean:Decimal|null;sampleVariance:Decimal|null;growthFactor:Decimal|null;cumulativeReturn:Decimal|null;positiveWealthPath:boolean|null}>[];readonly covarianceMatrix:readonly (readonly (Decimal|null)[])[];readonly correlationSquaredMatrix:readonly (readonly (Decimal|null)[])[];readonly correlationSignMatrix:readonly (readonly (-1|0|1|null)[])[];readonly warnings:readonly string[];readonly method:string;readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export function evaluateAlignedReturns(input:AlignedReturnInput):AlignedReturnResult;
export function alignedReturnEconomicRequest(input:AlignedReturnInput):string;
export function createAlignedReturnEvidence(input:AlignedReturnInput,options:{generatedAt:string;cryptoProvider?:Crypto}):Promise<AlignedReturnResult&Readonly<{evidenceSchemaVersion:'1';requestFingerprint:string;generatedAt:string;integrityNotice:string}>>;

export type ReturnCsvOptions=Pick<AlignedReturnInput,'baseCurrency'|'returnBasis'|'periodSeconds'|'alignment'>;
export interface ReturnCsvImportReport {readonly format:'RIVEXIS_RETURN_CSV_V1';readonly recordCount:number;readonly assetCount:number;readonly utf8EncodedTextBytes:number;readonly hadLeadingBom:boolean;readonly lfRecordSeparators:number;readonly crlfRecordSeparators:number;readonly cleaning:readonly 'REMOVED_LEADING_BOM'[];readonly alignedRows:number;readonly coverage:AlignedReturnResult['coverage'];readonly gaps:AlignedReturnResult['gaps'];readonly dataUploaded:false;readonly verifiedObservation:false;readonly notice:string}
export interface ReturnCsvExportReport {readonly format:'RIVEXIS_RETURN_CSV_V1';readonly recordCount:number;readonly escapedCells:readonly Readonly<{record:number;column:string;action:'PREFIXED_APOSTROPHE'}>[];readonly financialValuesChanged:false;readonly sourceLabelsMayDiffer:boolean;readonly notice:string}
export function parseReturnCsv(text:string,options:ReturnCsvOptions):Readonly<{request:AlignedReturnInput;importReport:ReturnCsvImportReport}>;
export function exportReturnCsv(input:AlignedReturnInput):Readonly<{text:string;exportReport:ReturnCsvExportReport}>;

export interface ReturnFileImport {readonly request:AlignedReturnInput;readonly importReport:ReturnCsvImportReport&Readonly<{suppliedByteLength:number;encoding:'UTF-8_STRICT'}>}
export interface ReturnFileEvidence extends ReturnFileImport {readonly reportSchemaVersion:'1';readonly product:string;readonly result:AlignedReturnResult;readonly byteFingerprint:string;readonly requestFingerprint:string;readonly generatedAt:string;readonly integrityNotice:string}
export function parseReturnCsvBytes(input:Uint8Array,options:ReturnCsvOptions):ReturnFileImport;
export function createReturnFileEvidence(input:Uint8Array,options:ReturnCsvOptions,config:{generatedAt:string;cryptoProvider?:Crypto}):Promise<ReturnFileEvidence>;
export const SYNTHETIC_RETURN_CSV:string;

export interface PortfolioImpactInput {schemaVersion:'1';modelId:'manual-portfolio-impact';modelVersion:'0.1.0';dataMode:'MANUAL_HYPOTHETICAL';baseCurrency:string;asOf:string;currentState:ManualStateInput;actions:readonly ManualAction[];shocks:readonly Readonly<{assetId:string;fraction:string}>[]}
export interface PortfolioSummary {readonly cash:Decimal;readonly availableCash:Decimal;readonly assetValue:Decimal;readonly liabilities:Decimal;readonly equity:Decimal;readonly assets:readonly Readonly<{id:string;quantity:Decimal;value:Decimal;lockedValue:Decimal}>[];readonly debts:readonly Readonly<{id:string;assetId:string;quantity:Decimal;value:Decimal}>[];readonly weights:readonly Readonly<{id:string;kind:'CASH'|'ASSET'|'LIABILITY';value:Decimal;weight:Decimal|null}>[];readonly grossInvestedExposure:Decimal;readonly netInvestedExposure:Decimal;readonly ratiosDefined:boolean}
export interface PortfolioImpactResult {readonly schemaVersion:'1';readonly modelId:'manual-portfolio-impact';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'PARTIAL'|'INFEASIBLE'|'INVALID'|'UNSUPPORTED';readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly baseline:PortfolioSummary|StateSnapshot;readonly proposed:PortfolioSummary|null;readonly baselineStress?:PortfolioSummary;readonly proposedStress?:PortfolioSummary;readonly path:SequenceResult;readonly warnings?:readonly string[];readonly constraintCompleteness?:'PARTIAL';readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export function evaluatePortfolioImpact(input:PortfolioImpactInput):PortfolioImpactResult;

export interface PortfolioResearchInput {schemaVersion:'1';modelId:'manual-portfolio-research';modelVersion:'0.1.0';dataMode:'MANUAL_HYPOTHETICAL';baseCurrency:string;asOf:string;panel:AlignedReturnInput;weights:readonly Readonly<{assetId:string;weight:string}>[];cashWeight:string;cashReturn:string;riskFreeReturn:string;minimumAcceptableReturn:string;benchmarkAssetId:string|null;confidence:string;minimumTailObservations:number}
export interface PortfolioResearchRatios {readonly periodicSharpe:ExactInterval|null;readonly periodicSortino:ExactInterval|null;readonly downsideVariance:Decimal;readonly convention:string}
export interface PortfolioBenchmark {readonly assetId:string;readonly meanActiveReturn:Decimal;readonly trackingVariance:Decimal|null;readonly trackingError:RootInterval|null;readonly informationRatio:ExactInterval|null;readonly beta:Decimal|null;readonly periodicAlpha:Decimal|null;readonly method:string}
export interface PortfolioWealthLinking {readonly growthFactor:Decimal;readonly cumulativeReturn:Decimal;readonly positiveWealthPath:boolean;readonly wealthPath:readonly Decimal[]|null;readonly maximumDrawdown:Decimal|null;readonly drawdownPath:readonly Decimal[]|null;readonly peakAt:string|null;readonly troughAt:string|null;readonly recoveredAt:string|null}
export interface PortfolioResearchResult {readonly schemaVersion:'1';readonly modelId:'manual-portfolio-research';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'PARTIAL'|'UNAVAILABLE';readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly panel:AlignedReturnResult;readonly weights:readonly Readonly<{assetId:string;weight:Decimal}>[];readonly cashWeight:Decimal;readonly cashReturn:Decimal;readonly riskFreeReturn:Decimal;readonly minimumAcceptableReturn:Decimal;readonly benchmarkAssetId:string|null;readonly herfindahl:Decimal;readonly effectiveCount:Decimal;readonly portfolioReturns:readonly Decimal[];readonly sampleCount?:number;readonly risk:ReturnType<typeof portfolioCovarianceRisk>|null;readonly ratios:PortfolioResearchRatios|null;readonly benchmark:PortfolioBenchmark|null;readonly linking:PortfolioWealthLinking|null;readonly tail:ReturnType<typeof historicalTailRisk>|null;readonly warnings:readonly string[];readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export function evaluatePortfolioResearch(input:PortfolioResearchInput):PortfolioResearchResult;

export interface ManualLiquidityContext {schemaVersion:'1';modelVersion:'0.1.0';dataMode:'MANUAL_HYPOTHETICAL';baseCurrency:string;asOf:string;sourceLabel:string;sourceAsOf:string;maximumAgeSeconds:number}
export interface OrderbookExitInput extends ManualLiquidityContext {modelId:'manual-orderbook-exit';assetId:string;requestedQuantity:string;bids:readonly Readonly<{price:string;quantity:string}>[]}
export interface ConstantProductExitInput extends ManualLiquidityContext {modelId:'manual-constant-product-exit';inputAssetId:string;outputAssetId:string;reserveIn:string;reserveOut:string;inputQuantity:string;feeFraction:string}
export interface ManualLiquiditySource {readonly sourceClass:'MANUAL_HYPOTHETICAL';readonly sourceLabel:string;readonly sourceAsOf:string;readonly assessedAsOf:string;readonly ageSeconds:number;readonly maximumAgeSeconds:number;readonly freshness:'STALE'|'WITHIN_DECLARED_LIMIT';readonly verified:false}
export interface ManualLiquidityResult {readonly schemaVersion:'1';readonly modelVersion:'0.1.0';readonly dataMode:'MANUAL_HYPOTHETICAL';readonly status:'PARTIAL'|'STALE';readonly financialMetrics:Readonly<Record<string,ExactMetric>>;readonly source:ManualLiquiditySource;readonly warnings:readonly string[];readonly constraintCompleteness:'PARTIAL';readonly provenance:Readonly<{providerRequests:0;verifiedObservation:false}>}
export interface OrderbookExitResult extends ManualLiquidityResult {readonly modelId:'manual-orderbook-exit';readonly assetId:string;readonly liquidityOutcome:'NO_VISIBLE_DEPTH'|'PARTIAL_VISIBLE_FILL'|'FULL_VISIBLE_FILL';readonly fills:readonly Readonly<{price:Decimal;availableQuantity:Decimal;filledQuantity:Decimal;grossProceeds:Decimal}>[]}
export interface ConstantProductExitResult extends ManualLiquidityResult {readonly modelId:'manual-constant-product-exit';readonly inputAssetId:string;readonly outputAssetId:string;readonly reserves:Readonly<{before:Readonly<{input:Decimal;output:Decimal;product:Decimal}>;after:Readonly<{input:Decimal;output:Decimal;product:Decimal}>}>}
export function evaluateOrderbookExit(input:OrderbookExitInput):OrderbookExitResult;
export function evaluateConstantProductExit(input:ConstantProductExitInput):ConstantProductExitResult;
