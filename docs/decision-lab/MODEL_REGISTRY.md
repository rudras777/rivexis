# Initial model governance

15 December addition: manual-thesis-invalidation@0.1.0 and manual-outcome-comparison@0.1.0 are private, locally verified building blocks only. Exact scalar thresholds, bounded immutable replay/event keys and comparable manual outcome differences; no independently verified actuals, journal/UI integration, notification or activation. See [methods and validation](THESIS_REVIEW_MODELS_20261215.md). Earlier dated status entries remain historical.

Owner: Rivexis implementation owner; independent external validator not appointed. Internal arithmetic checks are not an independent audit. Manual-state and four bounded manual Pre-Trade calculators are production-active; see MANUAL_RELEASE_20261206.md and PRETRADE_RELEASE_20261206.md. Reverse models remain inactive.

| Model | Version | Purpose / data | Method / units | Validation / exclusions | Release status |
|---|---|---|---|---|---|
| manual-state |0.1.0|Explicit manual balance-sheet state | Sum(quantity Ã— assumed base price)+cashâˆ’liabilities; base-currency exact rational amounts |30 local tests including64 independently generated Python Fraction vectors; fixed locks/fees/cash/debt constraints. No derivatives/FX/look-through/protocol eligibility | ACTIVE bounded manual UI; MANUAL_RELEASE_20261206.md |

Arithmetic conventions: [architecture](ARCHITECTURE.md). Inputs have canonical namespaced IDs and explicit base currency and UTC valuation time. Display rounding is18 places half-even, exact fractions retained. An undefined denominator raises a stable model error; missing or unsupported data is never zero. Asset and debt are independent; a collateral designation does not add value. An internal buy/borrow accounting primitive is not a complete pre-trade or multi-action product.

Independent reference procedure: `python scripts/decision-lab/reference_foundation.py` prints64deterministic cases using only Python Fraction and independently stated accounting equations. The Node test compares exact numerator/denominator, not rounded UI values. Tests also retain hand-derived35.60spot-fee and no-profit-on-borrow fixtures. There is no target-code import in the Python reference. Protocol-exact golden vectors remain covered by the frozen existing suite, not by these generic manual equations.

Versions are never silently reinterpreted in saved reports. Before changing economic semantics, add a new model version, preserve prior fixtures or state inability to reproduce, record risk review and rerun independent references and existing regressions. Later models require their own formulas, assumptions, units, data requirements, limitations, reference cases, license/dependency record and release gate. Standard public financial formulas are not asserted proprietary.

## Additive manual pre-trade registry

| Model | Version | Method and limits | Evidence | Activation |
|---|---|---|---|---|
| manual-spot |0.1.0|Single acquired batch; fixed/rate BASE/QUOTE fees; weighted illustrative partial basis; budget lot floor; no pre-existing tax lots/swap |PRETRADE_MODELS_20261206.md; boundary tests + independent Fraction reference |ACTIVE bounded manual UI; PRETRADE_RELEASE_20261206.md|
| manual-linear |0.1.0|Linear long/short, explicit multiplier and signed funding amount; no universal liquidation price or venue margin |Same dated receipt; long/short mirror and analytic-root checks|ACTIVE bounded manual UI; PRETRADE_RELEASE_20261206.md|
| manual-sizing |0.1.0|Three linear loss/exposure/capital constraints; lot floor + forward recheck; other constraints excluded |Same dated receipt;101fee monotonicity points and independent references|ACTIVE bounded manual UI; PRETRADE_RELEASE_20261206.md|
| manual-dilution |0.1.0|Conditional cap/circulation with explicit total/max/projected/unknown denominator; no prediction |Same dated receipt; independent references and supply boundaries|ACTIVE bounded manual UI; PRETRADE_RELEASE_20261206.md|

Runtime pre-trade dispatch metadata is PRETRADE_MODELS. The existing createStateEvidence adapter remains manual-state-only; no new generic trusted-report or fingerprint contract is asserted for these kernels. The four-model createPretradeEvidence adapter is independently validated and released; it retains manual provenance and a reproducibility hash, not source attestation. Other integrations require their own exact-head acceptance. Package remains private; no public SDK/API, IP license or publication is authorized.

## Additive illustrative reverse-risk registry

manual-loss-budget@0.1.0 and manual-collateral-target@0.1.0: REVERSE_RISK_20261206.md records methods, units,80independent Fraction cases,43boundary cases, limitations and rollback. VERIFIED LOCAL for stated closed forms only, no UI/deployment/active service or protocol adapter. Every result preserves PARTIAL constraint completeness and manual provenance. Neither model is accepted by the manual-state evidence adapter. Arbitrary/nonmonotone objectives and caller-claimed protocol modes are unsupported.

## Additive manual strategy registry

manual-sequence@0.1.0, manual-strategy-comparison@0.1.0 and manual-borrow-vs-sell@0.1.0: STRATEGY_COMPARISON_20261206.md records immutable primitive accounting, common-horizon manual terminal marks/interest/external flows and a narrow fixed-fee one-action break-even. VERIFIED LOCAL for32boundary tests+32independent vectors; no UI/deployment/activation or generic trusted-report adapter. Full phase7 remains PARTIAL. Current public manual-state workflow remains the sole activated V2.1 model; financial reference checks do not confer a financial audit or real-world execution feasibility.

## Manual cash-goal planner

manual-cash-goal-planning@0.1.0: CASH_GOAL_PLANNING_20261206.md. Exact fee gross-up/lot ceiling/shared-state forward verification for explicitly manual sale and base-currency loan candidates;32independent Fraction vectors. Inactive private library; PARTIAL constraints, no eligibility or transaction construction. Existing economic models unchanged.

## Consolidated manual comparison candidate

manual-borrow-sell-scenario@0.1.0 combines the existing planner and comparison kernels without new formulas, hidden ranking or protocol claims. Strict canonical evidence adapter and isolated one-asset/no-existing-debt UI; no runtime activation approval. See COMPARISON_WORKFLOW_20261207.md. It is not accepted by the manual-state evidence adapter. Earlier sole-active statements are historical: manual balance sheet and Pre-Trade are now active; Reverse Risk has a separate authorized release in progress.

## Current released manual scope

Manual balance sheet, four Pre-Trade calculators and manual Reverse Risk are deployed/active. REVERSE_RELEASE_20261206.md records18f37ed/Worker4b5f3615 and exact acceptance. Comparison remains inactive/unapproved; this model-only integration preserves released UI/evidence and passes177package/541combined cases,272independent Fraction vectors. Earlier no-UI/sole-active statements are historical. Full mandate remains PARTIAL; original baseline unchanged; additional INR0.

## Manual supplied-return alignment candidate - 7 December 2026

manual-aligned-returns@0.1.0: strict fixed-interval supplied simple-return panel with explicit intersection/exact matching, dropped/gap coverage, exact common-sample covariance and canonical source-bound evidence. ALIGNED_RETURNS_20261207.md defines limits. PARTIAL/inactive: no CSV, actual portfolio performance, benchmark, source verification, annualization or live adapter. Earlier registry counts and sole-active statements are dated history; existing active manual state/Pre-Trade/Reverse Risk remain preserved.

## Manual portfolio-impact candidate — 12 December 2026

`manual-portfolio-impact@0.1.0`: unchanged shared state/sequence accounting plus simultaneous same-token asset/debt shocks. Exact holdings, cash, liabilities, signed positive-equity weights, gross/net invested exposure and explicit two-sided turnover. Eight boundary/invariant cases and64 independent Fraction scenarios; private types. PARTIAL/inactive, no UI, benchmark, actual performance or protocol eligibility. Method, limits, cost and rollback: PORTFOLIO_IMPACT_20261212.md. Earlier sole-active/pending-comparison statements are historical: manual state, Pre-Trade, Reverse Risk and comparison are active; the separately authorized cookie release is active at44e3d43. This candidate does not alter those releases.


## Periodic research estimator candidate — 12 December2026
manual-portfolio-research@0.1.0: explicitly hypothetical constant-weight/costless-rebalance aligned returns with cash, periodic Sharpe/Sortino, benchmark beta/alpha/tracking error/information ratio, covariance parity, positive-wealth drawdown, signed empirical tails and concentration. Eleven focused cases plus32 independent Fraction scenarios. No annualization, actual performance, UI or activation; PARTIAL/inactive. PORTFOLIO_RESEARCH_20261212.md defines methods, limits and worker requirement. INR0 additional paidservices.


## Portfolio workflow and evidence candidate —12December2026

The isolated `/decision-lab/portfolio` workflow integrates the two manual portfolio models through one cancellable bounded local module Worker. `createPortfolioEvidence` binds immutable normalized economics and optional verified-matching local file receipts; six adapter tests. JSON export is unencrypted, not source attestation or a signed report. The three-case compiled existing Worker acceptance and69 three-engine portfolio checks pass. Not deployed/active. PORTFOLIO_WORKFLOW_20261212.md records scope, failures, validation, source limits and protected rollback. Existing original routes/auth/protocol math remain unchanged.

## Exit-liquidity kernel candidates —12December2026

manual-orderbook-exit@0.1.0 consumes bounded explicit descending depth with exact partial fills/VWAP; manual-constant-product-exit@0.1.0 computes a generic continuous input-fee AMM with exact reserve reconciliation. Caller-time freshness is not source verification. Eight focused cases plus64 independent Fraction vectors and strict private types. PARTIAL/inactive, no UI, executable quote or full exit-cost analysis. EXIT_LIQUIDITY_20261212.md records equations, official-document research, source/precision limits, cost and protected rollback.


## LP net-yield kernel evidence —12December2026

manual-lp-yield@0.1.0: exact equal-value50/50 constant-product versus HOLD, rigorous root bounds, gross fees, separately marked unlocked rewards and uniquely identified known/unknown costs. Eight focused tests plus32 independent terminal-inventory Fraction scenarios, private readonly SDK types. PARTIAL/inactive; no UI, market data or completed rate/yield engine. LP_YIELD_20261212.md records methods, source, exclusions, INR0 incremental services and protected rollback.


## Manual rate-yield evidence —12December2026

manual-rate-yield@0.1.0: flat-base-principal same-currency simple ACT365F APR, nominal discrete complete periods, whole-ACT365F-year APY or explicit period products; explicit reinvestment/unlocks and uniquely identified known/unknown expenses. Twelve focused cases plus32 independent Fraction scenarios, strict private SDK types. PARTIAL/inactive, no UI, actual rate, token/debt valuation or complete yield capability. YIELD_RATES_20261212.md records methods, numeric/domain limits, INR0 and protected rollback.


## Manual net-exit evidence —12December2026

manual-exit-costs@0.1.0: conditional single-asset exit with explicit locks/depth/fill/reference, percentage and unique fixed fees, separate base debt payoff, cash shortfall and exact shared-state equity reconciliation. Eleven focused cases plus32 independent Fraction ledgers, strict SDK types. PARTIAL/inactive; no UI or executable quote/protocol validation. EXIT_COSTS_20261212.md records source/scope/units/precision/exclusions, INR0 and protected rollback.


## Extended manual evidence —12December2026

Extended evidence adapter: strict immutable dispatch over five new manual exit/yield models, normalized economic input identity, local SHA256, raw replay request/exact results and generation-time exclusion. Six focused tests/negative SDK contracts;389package/753financial checks pass on this branch. No signature/source attestation/result import/UI/activation. EXTENDED_EVIDENCE_20261212.md records limits, source/privacy, INR0 and rollback.

## Manual Yield and Exit interface candidates —15December2026

The five models above now have local UI candidates at `/decision-lab/yield` and `/decision-lab/exit`, using one bounded worker per screen and the unchanged strict evidence adapter. Prior12December “no UI” entries are historical kernel receipts. Concise copy, explicit missing inputs, conditional/infeasible/stale results and exact local exports are documented in [the interface guide](MANUAL_YIELD_EXIT_UI_20261215.md). These routes remain unreleased; manual-rate yield remains flat-principal/same-currency, and LP remains equal-value50/50. Live rates, executable quotes, actual protocol withdrawals, leveraged yield and full-module completion are not activated or claimed. Additional expenditure₹0.

## Manual review evidence candidate —15December2026

`RIVEXIS_MANUAL_REVIEW_REPORT_V1` replays the two manual thesis/outcome models, retaining declared source/time, exact results and content-bound inputs without attestation. Separate format; original Yield/Exit importer and local journal remain unchanged. Eight focused evidence cases; no UI or activation. [Scope and limits](REVIEW_EVIDENCE_20261215.md). PR177 journal is now live at7b308f8; model PR178 and this evidence remain development-only. ₹0 additional services.

## Review history integration —19 December2026

`review-journal.mjs` is a bounded interchange/history adapter over the exact manual review models, not an additional financial model. Separate V1 format, full replay, immutable observation IDs, explicit criteria versions, per-decision chronological revisions.8 history tests/440 package/804 combined financial tests passed locally. No UI, persistence, source verification or activation is included; see [dated scope](REVIEW_JOURNAL_CORE_20261219.md).


## Manual hedge comparison —19 December2026

manual-hedge-comparison@0.1.0: additive manual signed linear hedge and cash-cost comparison, explicit basis/coverage/funding/margin shortfalls; exact Decimal kernel plus separate replay evidence. No venue validation or live adapter. [Contract](HEDGE_COMPARISON_20261219.md).


## Manual Hidden Exposure —19 December2026

manual-hidden-exposure@0.1.0: explicit recursive economic composition, separate qualitative dependencies, gross/net/liability/unknown residuals and conditional supplied-return shocks. Strict separate replay evidence and UI candidate. No verified adapter/protocol offset/probability. [Contract](HIDDEN_EXPOSURE_20261219.md).


## Manual Allocation Candidates — 19 December 2026

`manual-allocation-candidates@0.1.0` samples at most three debt-free long-only assets plus cash using the unchanged exact state-transition/covariance kernels. Declared costs/lots/locks/cash/weight/turnover/return/stress constraints, separate full-replay evidence and local worker-backed UI. No global optimum, global infeasibility, verified liquidity, market estimate or execution claim. [Contract and release gates](ALLOCATION_CANDIDATES_20261219.md). Development candidate; activation is recorded in exact-commit production evidence. INR0 additional services.


## Supplied price-path replay —19 December2026

`manual-path-replay@0.1.0`: exact unchanged-quantity price-return paths, declared cash growth, observed endpoint NAV/drawdown/recovery and retained restrictions. Dedicated local CSV/report workflow; no actual historical/protocol verification or cost-adjusted performance. [Contract, validation and release gates](PATH_REPLAY_20261219.md). Candidate not active until protected release and live acceptance. INR0.


## Manual sequence editor —20December2026

`manual-sequence-workbench@0.1.0`, `RIVEXIS_MANUAL_SEQUENCE_REPORT_V1`: bounded manual orchestrator over unchanged exact strategy-comparison/state kernels; two ordered paths plus no-action,8steps each, stopped-prefix and unknown-terminal handling, explicit common source and replay. [Contract](SEQUENCE_WORKBENCH_20261220.md). Development only until protected/compiled/live acceptance. No new loan/protocol/execution model or source attestation; fullV2.1PARTIAL, INR0.


## Conditional manual bootstrap research —20 December2026

`manual-bootstrap-research@0.1.0`, `RIVEXIS_MANUAL_BOOTSTRAP_REPORT_V1`: complete supplied joint-row sampling, three explicit deterministic seed batches, unchanged quantities/price-only cash-growth paths, signed horizon VaR/ES, anchored drawdown and exact histogram. Separate full replay; no source verification, crisis/serial dependence, leverage, costs, calibration, protocol, execution or forecast claim. [Contract and release gates](BOOTSTRAP_RESEARCH_20261220.md). Development candidate; exact-commit production receipt determines activation. INR0 additional services; full V2.1 PARTIAL.


## Finite allocation return-floor comparison —20December2026

`manual-allocation-curve@0.1.0` / `RIVEXIS_MANUAL_ALLOCATION_CURVE_V1`: additive nested calls to unchanged sampled Allocation, explicit2–5floors/12divisions, full replay, cost/source/empty-sample limits. No interpolation, continuous frontier, global optimum, recommendation or verified return claim. [Contract](ALLOCATION_CURVE_20261220.md). Candidate pending exact-commit protected/live acceptance, INR0. Original allocation kernels and reports unchanged.
