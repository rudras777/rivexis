# Conditional net-exit accounting —12December2026

RIVEXIS — Risk, Value, Execution, Analysis.

`manual-exit-costs@0.1.0` is a private partial Exit Intelligence model. No UI, venue/protocol adapter, executable quote, transaction, new dependency, backend migration or deployment. Additional paid services INR0. The unchanged existing exact state kernel validates the declared balance subset and conditional rational snapshot; no existing financial or protocol behavior is modified.

## Supplied assumptions and constraints

The request declares one namespaced non-currency asset, quantity precision0–36, held/locked/requested size, positive reference and assumed fill prices in one base currency, visible quantity or explicit unknown, available cash excluding restrictions, explicit venue percentage fee or unknown, up to32 unique fixed expenses, base-currency debt outstanding and a planned settlement or unknown. Asset quantity inputs must exactly fit the declared precision. No actual mark, price, liquidity, fee, wallet balance, collateral restriction or payoff is fetched/inferred. Foreign-currency assets/token-denominated debt require separate validated models and are unsupported here.

Locks cannot exceed holdings. A request larger than unencumbered holdings is INFEASIBLE, without silently reducing the request. Known visible depth can limit the assumed fill and leaves a separate unfilled residual; no visible depth produces no fee/post-state claim. Unknown depth means an explicitly requested-size conditional hypothesis, never a verified full fill. All prices/balances/times remain MANUAL_HYPOTHETICAL; asOf dates the assumptions, not provider freshness or a blockchain snapshot.

Gross proceeds=assumed filled quantity*assumed fill price. Venue percentage fee=gross proceeds*declared rate[0,1]. Fixed expense IDs are unique and every cost is counted once; fixed lines must not repeat the separately supplied percentage fee. Missing categories are explicitly assumed absent; applicable gas, withdrawal/exit costs, financing and taxes must be declared. Any unknown expense/venue fee disables net proceeds/total expense/state, not silently zero. Assumed fill already incorporates price shortfall/improvement; no extra slippage deduction is invented.

Reference notional=filled quantity*reference mark. Price shortfall=reference notional−gross proceeds, signed for improvement. Economic exit cost=price shortfall+venue fee+fixed expenses. Cost basis points=economic cost/filled reference notional*10000, using only filled size. Paid expense can remain positive while signed economic cost is negative after price improvement; that is no negative venue fee.

Net proceeds before debt=gross−all expenses. Planned principal settlement is subtracted separately and cannot exceed declared debt; principal repayment is never a transaction expense. Available cash plus proceeds must fund settlement/fees. A known shortfall is INFEASIBLE; unknown cost/settlement makes funding unknown; no borrowing or successful post-state is fabricated. Signed proceeds-after-debt can expose the need for external cash, while conditional ending cash/state is available only after the modeled cash constraint passes. Unknown settlement remains unknown even with known expenses. Failed-transaction gas is unsupported.

## Shared exact accounting and precision

The existing normalized state includes only the declared asset, available cash and base debt. Restricted cash/other assets/debts are excluded, so declared equity is not whole-wallet net worth. A funded hypothetical exit reconstructs a versioned exact rational snapshot through the unchanged restore/metrics kernel, with locked residual holdings retained and debt/cash reduced together. Shared-state equity must equal baseline declared equity minus economic exit cost exactly, or calculation fails. No application/customer state is applied. Conditional snapshots are manual hypotheses, not observed balances or protocol execution evidence.

All intermediate arithmetic uses bounded reduced BigInt fractions. Percentage expenses can have more than36 fractional places after multiplication; exact wire snapshots retain them without converting/rounding back into limited input decimal strings. Quantity precision is validated; actual venue/token cash settlement rounding, tick/lot rules, margin, oracle/liquidation and collateral withdrawal feasibility remain unsupported. Display is18places half-even with authoritative exact fractions retained.

## Internal validation and limits

Eleven focused cases plus one32-vector independent Python Fraction ledger test pass. Goldens:10units@980gross9800−40fixed fee−10gas=9750before debt;2000principal payoff leaves7750cash; economic shortfall/expenses250 yields250bps on10000filled reference value. A half fill yields300bps with the same fixed expenses, preserving residual holdings. Tests cover quantity/lock/depth constraints, unknown fee/cost/settlement, funded/shortfall cases, improvement, explicit percentage fee once, overpayment, fractional-precision fees, unsupported currency/debt/price domains, unique/bounded costs, source/ownership/accessors and immutable deterministic output. Independent scenarios reconcile all cash/debt/residual metrics plus before/after equity, without importing product code or financial floating point. Private SDK negative types reject numeric money, token debt and result mutation.

All383 package and747 combined financial tests pass on this branch, zero skips. These include prior new exit-liquidity/LP/rate models but exclude the separate portfolio UI/evidence branch. Final staged scan/freeze and exact-head CI receipts belong in the candidate PR. These are internal arithmetic/invariant checks, not an external audit, actual trading proof or completed ModuleD.

## Release and rollback

Exit UI, trusted protocol snapshots, real data/rights, multi-hop or leveraged unwind, share redemptions, margin/funding schedules, journal/export and historical validation remain separate incomplete requirements. Only existing free public standard CI is used; no provider, wallet, monitor or email activation. Require current capacity, normal protected exact-head integrated checks, regression assessment and specific production approval. Rollback is a protected revert of this additive module/exports/types/tests/registration/documentation, with no original app/auth/user data, infrastructure or protocol repair.
