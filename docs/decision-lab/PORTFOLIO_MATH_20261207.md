# Manual portfolio numerical foundation - 7 December 2026

RIVEXIS — Risk, Value, Execution, Analysis.

Status: PARTIAL, local development only. No route, imported history, persistence, network request, monitoring, customer data or production activation. This is a bounded private numerical library, not a complete portfolio research model or performance report. Existing production mathematics and UI remain untouched.

## Contracts and conventions

- Dense samples: 1-256 observations; covariance: 1-16 assets. Decimal strings or immutable exact Decimal fractions only. No binary numeric financial inputs. Equal paired lengths are mandatory; callers must establish date alignment, frequency, currency, return definition and provenance before applying primitives. This layer does not infer them.
- Arithmetic mean and sample variance/covariance use denominator n-1; variance/covariance with n<2 are undefined. Correlation is an exact squared value with a separate sign; zero variance remains undefined.
- Simple return linking uses the product of supplied gross returns, rejecting values below -100%. A -100% observation gives zero growth, explicitly not a positive wealth path. No log, annualized, money-weighted, total-return or dynamic cash-flow performance claim.
- Drawdown uses strictly positive, already externally-flow-adjusted wealth and a preceding peak. Signed worst drawdown, first tied peak/trough and first subsequent recovery are explicit. No recovery is null.
- Historical tail risk uses signed losses, nearest-rank empirical VaR and fractional worst-tail expected shortfall with effective mass n*(1-confidence). The caller must declare minimum effective tail observations. Insufficient tails return unavailable; negative all-gain estimates are retained, not clipped. No horizon scaling or distribution assumption.
- Covariance must be exactly symmetric positive semidefinite. Exact Schur/LDL validation accepts singular PSD matrices and rejects negative pivots or nonzero cross terms at a zero pivot. No silent matrix repair, shrinkage or eigenvalue clipping.
- Portfolio variance uses supplied signed exposures without inferred NAV or normalization. Marginal/component volatility contributions use rigorous root intervals; percentage contributions may be negative and are undefined at zero variance. Ratios below bracket resolution are unavailable. Irrational roots carry checked rational lower/upper bounds, never false exactness.
- Concentration requires explicit nonnegative sum-one weights or absolute-gross normalization. Zero gross exposure is undefined. Effective count is reciprocal HHI.

All intermediate arithmetic uses the existing bounded 4096-bit rational kernel. Root precision is explicit (0-36 decimal places, default36). Resource-limit failures are explicit, not substituted values. Inputs/results are immutable; there is no new dependency, timer, provider, storage or financial execution.

## Validation and remaining gates

Local verification:233 package tests and597 combined financial tests passed, with no skipped tests. The private TypeScript contract test passed. The baseline guard passed (zero modified original production files; one inherited exact owner-approved test-only exception).

Synthetic hand-derived cases,729 symmetric-matrix comparisons against an independent principal-minor PSD criterion, and32 independently generated Python Fraction/Decimal vectors cover moments, correlation, linking, drawdown/recovery, fractional tails, risk, concentration and root bounds. The independent generator does not import product code. The shared fixture-regeneration check now covers six generators (336 total vectors across all models). Test results and source identity must be recorded separately; this document is not an external financial audit.

Still required for a complete portfolio capability: strict dated-data schema and evidence, price/return/currency alignment, missing-data policy, import validation, unit-aware annualization and further ratios, approved UI, browser acceptance, protected review and production authorization. Do not pass raw price history directly as returns or claim actual portfolio performance from these primitives.

Additional expenditure: INR0. No live data rights, provider capacity or deployment authorization is implied. Rollback is a protected revert of this additive slice; no existing users, authentication, protocol kernels, infrastructure or data restoration is involved.
