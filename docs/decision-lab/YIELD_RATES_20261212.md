# Explicit manual yield rates —12December2026

RIVEXIS — Risk, Value, Execution, Analysis.

`manual-rate-yield@0.1.0` is a private partial P10 model candidate. No UI, actual rates, providers, external rewards, debt positions, database, infrastructure, new dependency or deployment/activation. Additional paid services INR0. This model extends the new Decision Lab namespace without modifying the previously released interest/state/protocol kernels. It deliberately supports flat base-currency principal and same-currency earnings only, with both assumptions explicit in the request. Token appreciation/FX, reward-token valuation, leverage, financing eligibility, actual liquidity and withdrawal rights are not inferred.

## Mutually exclusive rate contracts

Time is exact elapsed UTC seconds divided by31536000 (ACT365F), bounded to100 such years. It is not a calendar-year inference; a leap-year interval may not contain a whole ACT365F year. Rates are exact signed decimal strings, never financial Number inputs. Each contract accepts only its own listed fields, rejecting simultaneous APR/APY or undeclared conventions.

- SIMPLE_ACT_365F: gross factor1+annualRate*seconds/31536000, with reinvestment NONE and nonnegative resulting gross principal. A simple negative rate may reduce principal to zero; a factor below zero is invalid. No equivalent APY is fabricated.
- NOMINAL_APR_DISCRETE: explicit periodsPerYear n (integer1–3650), per-period factor1+APR/n>0, and N=seconds*n/31536000 exactly integral. Gross factor=(1+APR/n)^N; derived equivalent APY=(1+APR/n)^n−1. Incomplete periods are explicitly unsupported, never rounded. At most3650 completed periods; exact4096-bit numeric limits can bind sooner.
- EFFECTIVE_APY_WHOLE_YEARS: explicit annualYield with1+APY>0, and a whole ACT365F-year horizon. Gross factor=(1+APY)^wholeYears. Fractional APY powers remain unsupported, not approximated as simple interest or mislabeled nominal APR.
- SUPPLIED_PERIOD_RATES: up to64 positive whole-second duration/rate rows exactly cover the horizon. Every1+rate>0; gross factor is their product. These are period returns, not annual APRs or additive rates. No equivalent annual yield is inferred from varying supplied periods.

Compounding contracts require AVAILABLE_EARNINGS_REINVESTED and unlockedFraction exactly1. No locked/unvested earnings are automatically reinvested. Simple positive gross interest is split by explicit unlockedFraction[0,1]; locked interest is disclosed/excluded from net value. Negative interest is applied in full regardless of unlock fraction, so restricting availability cannot conceal losses. Zero elapsed time accrues no interest; an empty variable-rate path is valid only at zero horizon.

## Cash-flow accounting

Initial capital is nonnegative in the explicit base unit. Gross interest=P*(grossFactor−1). Gross ending capital=P*g. Available ending capital=P+availableInterest. Each uniquely identified nonnegative declared expense is subtracted once from available interest to obtain net increment; net ending capital=P+net increment; net return=net increment/P when P>0. Zero capital makes percentage return undefined. Negative interest, net returns and net ending values caused by expenses are disclosed; execution/funding feasibility is not established.

An expense amount null is unknown, distinct from explicit zero, and disables all net outputs. Known expenses/gross components stay available. An empty list explicitly assumes no expenses. Include applicable entry/claim/reinvest/exit gas, explicit financing cost and taxes once; the model does not estimate any of them or invent a debt-interest term. Equivalent annual yield is gross rate algebra only, not net annualized return or expected investment performance. No wall-clock, randomness or network enters the calculation.

## Internal validation and limits

Twelve focused cases and one32-vector independent Python Fraction test pass. Goldens include10000*12%*.5=600gross,450net after150cost;1000at10% annual nominal compounding or effective APY over2ACT365Fyears=1210. Monthly nominal compounding is checked exactly; varying+10%/−10% yields−1%, not zero. Tests cover signed loss/unlocks, unknown/high costs, zero capital/horizon, domain/complete-period/day-count rules, APR/APY exclusivity, wrong source/valuation/reinvestment/amount types, unique/bounded expenses, immutable/accessor containment and explicit numeric/horizon/period limits. Independent generators import no product code or financial floating point. Private SDK negative types reject mixed declarations, unreinvested compounding and result mutation.

All371 package and735 combined financial tests pass on this branch, zero skips. These counts include prior new exit/LP kernels but not the separate portfolio UI/evidence branch. Final staged scan/freeze and exact-head CI belong in the PR receipt. Internal arithmetic/reference checks are not an external audit or a claim of completed institutional assurance. Rational operations retain exact fractions within4096bits; intermediate values never round to fit. Long/high-precision compound requests may fail NUMERIC_LIMIT, including some otherwise mathematically valid daily schedules. Display is18places half-even; exact numerator/denominator remains authoritative.

## Remaining work, release and rollback

This is not a complete lending/leverage/staking simulator, variable-rate break-even solver, token-price/reward valuation, fractional-year APY engine, yield UI, evidence/journal adapter or continuous monitor. Those remain separately open requirements. No live yield/fee/price feeds or market-data display rights are activated or claimed. Manual assumptions are not observations.

Existing free public standard CI only, with no new artifact/cache/provider use. Require normal protected exact-head integrated validation, current account capacity, separate regression assessment and specific production authorization. Rollback is a protected revert of this additive model/exports/types/tests/registration/documentation, preserving all original app/auth/user data/resources and released financial calculations. No migration or user-data restoration is needed.
