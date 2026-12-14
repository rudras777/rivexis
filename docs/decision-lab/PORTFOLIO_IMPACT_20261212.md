# Manual portfolio accounting and stress — 12 December 2026

RIVEXIS — Risk, Value, Execution, Analysis.

`manual-portfolio-impact@0.1.0` is an additive private model candidate, not a production route or a complete Phase08 release. It reuses the unchanged immutable state and buy/sell/base-currency borrow/repay sequence kernels. No provider, database, dependency, authentication, wallet, infrastructure or customer-data changes. Additional paid services: INR0.

## Contract and arithmetic

`PortfolioImpactInput` supplies one explicit manual currency/time, current state, at most32 supported actions and at most128 distinct same-time asset-price shocks. The existing state has at most64 holdings and64 liabilities; the existing sequence footprint cap2048 remains. New request containment rejects sparse/extra array fields, getters without executing them, nonplain records, prototype keys, cycles/depth>16, >12000 nodes, oversized text and unsafe binary numeric fields. Economic values are exact decimal strings; the unchanged bounded4096-bit rational arithmetic applies. No intermediate money rounding.

State and scenario currency/time must agree. One identity uses one valuation price on both asset and debt sides. Base currency is valued at1 and cannot receive a nonzero FX shock. Each declared shock is at least-100%; omitted identities retain their explicitly supplied initial marks. A price can reach zero under stress without modifying the existing positive-price state schema. No historical price, probability or source verification is implied.

Baseline and proposed accounting are compared before and after the same simultaneous shocks. Equity equals cash plus marked holdings minus marked liabilities. Collateral/locked quantities are subsets of holdings, not additional assets. Every debt in a shocked token receives that same token shock. Borrowed principal increases cash and liability equally; only its explicit fee reduces initial equity. Sale proceeds use the supplied execution price, distinct from the valuation mark.

Cash/asset/liability weights use positive equity as denominator, with liabilities signed negative. Their sum is1 where defined; leverage can produce weights above1. At zero/negative equity all weights and turnover ratios are undefined. Gross invested exposure is holdings value plus non-base-currency debt value; net invested exposure subtracts that debt. Base-currency financing and cash are disclosed separately. These conventions are not margin or loan eligibility. Turnover is total assumed buy-plus-sell execution notional divided by initial positive equity (no half factor); borrowing/repayment principal is excluded.

The path stops on the first unsupported/invalid/infeasible action and does not evaluate subsequent actions. Successful accounting retains PARTIAL constraint completeness: no liquidity, margin, liquidation, borrow-cap, tax-lot, interest-horizon or protocol eligibility is established. It is immediate accounting and static stress, not dynamic realized NAV or performance.

## Validation and remaining work

Eight focused boundary/golden/invariant tests plus64 independently generated Python Fraction accounting scenarios cover cash, holdings, token/base debt, shared shocks, fees, borrow conservation, sale/buy turnover, partial-path stop, source/time/identity/precision and mutation/accessor containment. Hand-derived100000 at50/30/20% with-20/-30/-40% becomes73000. Exact whole-package run:328passed,0failed/skip; readonly TypeScript contracts pass. The generator imports no product code and retains its fixture/regeneration test. These are internal independent calculations, not an external audit.

Holdings UI, evidence export, benchmarked research, target allocation, hedge, look-through and activation are separate gates. Existing public manual tools and the deployed cookie system remain preserved; this model has no production consumer. Follow current exact-head protected gates before any release, retain earlier failure history and obtain the required concrete activation approval. Rollback only this additive slice through a protected revert; no user-data restore or auth-cookie change.
