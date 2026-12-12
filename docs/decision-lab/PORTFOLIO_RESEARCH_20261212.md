# Conditional periodic portfolio research — 12 December 2026

RIVEXIS — Risk, Value, Execution, Analysis.

`manual-portfolio-research@0.1.0` is an isolated private numerical candidate. No UI, provider, database, history attestation, live integration, dependency or production activation. INR0 additional paid services. It depends on PR165's supplied-return panel and PR167's new strict request-containment helper; it does not modify any existing financial kernel or estimator.

## Economic definition

The caller declares one nonnegative weight per aligned series (including explicit zero for a benchmark-only series), cash weight and a constant cash return. Weights plus cash sum exactly1 without normalization. The model is a hypothetical constant-target-weight portfolio, rebalanced without costs every declared period. It is not buy-and-hold, dynamic realized NAV, actual turnover/cost accounting or observed investment performance. Signed/leverage weights remain unsupported in this research estimator; the separate accounting model discloses signed positive-equity weights.

All returns share the panel's explicit fixed UTC duration, currency and price-only/supplied-total convention. The existing strict common-start/end intersection or exact matching controls alignment, coverage and gaps. No filling, benchmark invention, FX or adjustment verification. A benchmark must be supplied in this same panel; it participates in the common sample. Research as-of cannot precede source declarations. Risk-free and minimum acceptable returns are explicit constant fractions per declared period, not inferred APRs. No annualization or log-return conversion is produced.

The per-period return is sum(w_i*r_i)+cashWeight*cashReturn. Mean and sample n-1 variance use the same retained observations. Weighted component means and w-transpose*covariance*w must agree exactly with direct portfolio sample mean/variance; otherwise calculation fails. Existing PSD, root brackets, component risk contribution and signed-loss tail conventions are reused unchanged. HHI/effective count include explicit cash as a separate allocation category.

Sharpe is mean excess return divided by sample excess standard deviation. Sortino uses mean return over MAR and sqrt(mean squared negative MAR shortfalls over **all** n observations). Zero denominators/insufficient samples remain undefined. Irrational signed ratios retain rigorously ordered exact rational lower/upper bounds; a zero numerator over positive variance is exactly zero. Tiny unresolved root denominators remain unavailable.

Benchmark beta uses paired excess covariance divided by benchmark excess sample variance; periodic alpha is its excess-return intercept. Tracking error is sample standard deviation of portfolio-minus-benchmark; information ratio is active mean divided by that standard deviation. Constant benchmark variance makes beta/alpha undefined. No causal attribution, annualized alpha or preferred strategy is inferred.

Contiguous positive-wealth periods link from an explicit starting wealth of1, retaining the initial point and dated peaks/troughs/recovery (up to256periods/257wealth points). Any retained gap disables full-window cumulative performance and drawdown. A nonpositive wealth path retains the modeled loss but does not supply positive-NAV drawdown or fake recovery. Empirical VaR/ES require the caller's minimum effective tail mass; insufficient tails are unavailable, signed all-gain losses are not clipped. This is conditional sample research, not a probability of safety or maximum loss.

## Internal validation and containment

Eleven focused financial/boundary cases and32 independent Python Fraction scenarios cover means, covariance parity, cash, periodic ratios, benchmark intercept/beta, drawdown including first-period loss, fractional tail weighting, gaps, zero variance, missing benchmarks, zero wealth, all256periods, wrong currencies/time/source and immutable/accessor containment. Independent ratio checks use exact squared inequalities/signs against separately calculated numerators/variances, not the implementation's root algorithm. The independent generator imports no product code. Exact commands/counts/commit must be recorded in release receipts; these checks are not an external audit.

Panel limits remain16series/256rows per series/1024total rows; the new own-JSON structure is bounded at12000nodes/depth16. All economics use the existing4096-bit exact rational kernel. A large256-period two-series focused case took about120ms in one local Node run, so no sub100ms or mobile-latency claim is made. New heavy UI execution must use a cancellable bounded worker before activation. No runtime clock, randomness, network, DOM or persistence in this kernel.

Portfolio UI, print/export/save, annualized estimators, actual dynamic NAV, optimizer, hedge, look-through and historical/live protocol replay remain separate gates. All existing public routes and the cookie release remain intact. Normal exact-head protected acceptance and specific production authorization are required; rollback is a protected revert of only this additive slice, with no user-data restoration.
