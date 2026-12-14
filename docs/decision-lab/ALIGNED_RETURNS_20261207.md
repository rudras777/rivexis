# Manual dated-return alignment - 7 December 2026

RIVEXIS — Risk, Value, Execution, Analysis.

Status: PARTIAL, private development candidate. No route, upload, live feed, storage, portfolio-performance claim or activation. Depends on the separately reviewed numerical foundation in PR162. No existing production financial kernel or UI changes.

## Input and evidence contract

`manual-aligned-returns@0.1.0` accepts MANUAL_HYPOTHETICAL only. Source declarations are SYNTHETIC_TEST or USER_SUPPLIED_UNVERIFIED; neither becomes a verified observation. Each supplied series declares a namespaced unique asset, matching quote currency, source label/as-of and explicit UTC-second start/end intervals with decimal-string simple returns. The caller declares PRICE_ONLY or TOTAL_RETURN_SUPPLIED; this code cannot verify distributions, adjustment, costs, FX, legal rights or source accuracy. Supplied total returns are not reconstructed here.

Each observation covers exactly the same declared positive fixed period (1-31,536,000 seconds). Irregular periods, annualization and log returns are unsupported. Inputs must be ordered, non-overlapping and unique; no sorting, deduplication, filling, truncation or automatic cleaning occurs. Bounds:16series,256rows each,1024totalrows. Plain JSON data, dense arrays, strict fields and the existing exact decimal/4096-bit arithmetic limits apply. Dates, currencies, source timing, return bounds and unsupported classifications fail explicitly. No float financial inputs are accepted.

COMMON_INTERVAL_INTERSECTION keeps only identical start AND end intervals shared by every series. EXACT_INTERVAL_MATCH rejects any unmatched interval. Empty intersection yields UNAVAILABLE, null date range and unavailable statistics, never invented zero returns. One common row permits a mean but sample risk remains undefined. Every series reports input/aligned counts, dropped intervals and original gaps. The retained panel reports date range and gaps. All input rows, including dropped values, remain bound into the evidence fingerprint.

Means and n-1 covariance/correlation use only common, equal-duration periods through the existing exact numerical primitives. The matrix asset order is explicit and deterministic by normalized ID. Correlation retains an exact squared value and separate sign; zero variance stays undefined. Contiguous retained intervals permit cash-flow-free simple linking. Any retained gap makes full-window growth/cumulative return unavailable; conditional sample moments remain labelled as such. A -100% return gives zero linked growth and an explicit nonpositive-wealth-path flag. No dynamic portfolio NAV or realized performance is inferred.

Canonical SHA256 evidence binds schema/model, all normalized decimal inputs, ordered intervals, source declarations, currency, return basis, period and alignment. Asset-list order and decimal spelling do not change identity. Caller-supplied generation time is separate and is not a provider clock or freshness assertion. Evidence also inherits the canonical serializer limit of12,000nodes/200,000characters; exceeding an export bound fails explicitly even if the numerical panel fits its row limits. Hashing failure rejects evidence creation; a local hash is neither attestation, signature nor audit. Inputs are detached; returned data are deeply immutable.

## Validation, limits and release

Hand-derived panel cases, missing-period/invalid-input boundary tests and32 independently generated Python set-intersection/Fraction vectors cover alignment, sample estimates, covariance, linking and coverage. Seven reference generators now reconcile368 synthetic vectors across the library. Local checks passed275package/639combined financial tests with zero skips, including private TypeScript contracts. Precise source/remote results are recorded in PR/checkpoint evidence.

Still unimplemented: CSV parsing/formula-safe export, price-to-return derivation, irregular/business-day calendars, risk-free/benchmark alignment, annualized ratios, actual holdings/NAV, performance attribution, portfolio UI and approved production activation. No external input is transmitted; no credentials, purchases, new dependencies or infrastructure changes. Additional expenditure INR0. Rollback is a protected revert of this additive model/registration slice, with no existing-product or customer-data restoration.
