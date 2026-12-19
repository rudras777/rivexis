# Manual hedge comparison — 19 December 2026

Implemented, validation in progress; not yet deployed. This additive P08.8 slice leaves the full V2.1 mandate PARTIAL. No existing financial model, authentication, user, protocol coverage, infrastructure or dependency is changed.

## Economic contract

`manual-hedge-comparison@0.1.0` uses exact bounded rational arithmetic and explicit decimal strings. Signed position notional times its independently declared reference-price return forms baseline gross P&L. Signed hedge notional times its separately declared return forms hedge gross P&L. Common position costs apply to both alternatives. Hedge costs include entry, exit, signed funding, borrowing, expiry/roll and other costs. Positive funding is paid, negative funding received. Missing costs remain null; known-cost subtotals do not make full net totals available. Incremental hedge P&L can remain defined when only the common position cost is unknown, because that identical cost cancels in the difference.

All monetary quantities use one declared settlement currency; no FX conversion is inferred. Returns below -100%, negative-price, inverse, quanto and option contracts are unsupported. Coverage is absolute hedge notional / positive covered-position notional; same-direction exposure and opposing overhedging are explicit. Different reference asset IDs have no matched net exposure. Same-asset returns are never assumed equal. No empirical correlation, probability, covariance sizing or optimal hedge ratio is inferred.

Allocated hedge capital is transferred before the entry fee, never treated as an expense. Cash must cover that allocation; allocation minus entry fee is compared with the declared initial requirement. Minimum opening cash is initial requirement plus entry fee. Terminal theoretical hedge capital is allocated capital plus net hedge P&L, before venue liquidation. Negative terminal capital produces a deficit. Maintenance margin, liquidation timing, collateral eligibility, executable funding and rolls, and cross-margin are unverified. All outputs remain PARTIAL, STALE or INFEASIBLE; covered declared inputs never imply venue feasibility or protection.

The manually declared source label, source time, valuation time, horizon, asset IDs and age limit are bound into evidence. Source age is assessed against declared valuation time, not represented as live observation. Future sources and reversed horizons fail closed; age equal to the maximum remains within the declared boundary.

## UI, ownership and evidence

`/decision-lab/hedge` is independent and available via Portfolio and the existing fixed feature-search catalog. It reuses the shared SDK and controls, retaining theme, branding and native cursor. Two signed horizontal bars compare the same net P&L measure. Currency/percentage rows stay distinct. Geometry alone converts a bounded exact ratio into a browser number; monetary calculations never use Number. No optional tracking, provider feed, fake candle, invented amount or new storage is added. Default financial fields are blank; the explicit worked example is hypothetical.

One dedicated browser Worker has startup10s and operation15s deadlines, bounded request/output sizes, cancel/edit invalidation, identity checks and unmount termination. It does not monitor anything continuously. Hydration disables native form submission. Local file reads use size/UTF-8 limits and revision ownership; clearing a session invalidates pending reads. Same-file reopening is supported by clearing the native file selection after capture. Reload clears all inputs.

`RIVEXIS_MANUAL_HEDGE_REPORT_V1` is a separate strict interchange format, not silently added to the released Yield/Exit journal. Import fully recalculates and compares the report; normalized SHA256 binds declared inputs without attesting source authenticity, recording time or ownership. Calculation survives unavailable hashing; evidence export remains unavailable. Unencrypted downloaded reports require user custody. No account synchronization is included.

## Evidence and release gates

Sixteen new Node tests include48 independent Python Fraction reference vectors across long/short signs, reference-return differences, funding and size choices, full exact metric parity, and unchanged existing linear-model parity. SDK readonly and negative-type contracts are extended. First browser run correctly rejected an example with non-namespaced asset IDs; the example was corrected to manual:eth, and failures/traces retained. First evidence test incorrectly expected the legacy importer's format error; its unchanged field validator rejects this new shape first, and the assertion now expects that actual boundary. No legacy validator was loosened.

Focused pre-typography browser run:63 passed across Chromium/Firefox/WebKit. Final full regression, compiled Worker acceptance, protected CI and live verification are required before activation. Initial receipt:456 package and820 combined financial tests passed; strict SDK and web types, Next build, AST238 and frozen-product boundary passed locally. These are scoped receipts, not an external audit or finished release claim.

The CI workload now separates all existing tests into three browser-matrix jobs plus the existing compiled workflows and40 Firefox diagnostics. The previous job finished24 seconds below its20-minute bound. No test/assertion is removed, no per-operation limit increased, no paid runner/artifact/cache/provider is added. The original isolated-workflow check is an always-running aggregate requiring literal success from model, every browser-matrix leg and compiled groups. Its gate has216 exhaustive outcome combinations; missing, skipped, timed-out or canceled groups fail. The existing six strict main protections remain intact. Compiled build identity uses the actual GitHub checkout SHA.

## Cost and rollback

Additional services/provider requests/database writes/emails/wallet actions: zero. No packages or commercial market-data rights are needed for user-entered local math. Public standard GitHub runners only, no paid fallback. Current Cloudflare Free allowance must be inspected again immediately before release; historical headroom is not reserved capacity. Existing authenticated functions and authentication-email capacity retain priority.

Rollback: protected revert of the eventual hedge release returns to main313f90b0830cac0b679e73787d1cfcb79bc34dda (Worker658f6849, automatic buildfc8913b5-8fed-4e4c-afd7-a76efb5be8a9). Do not restore or modify customer data, loosen checks, bypass branch protection or deploy an untested rollback tree. The separate report format is not a database migration.

Public official research: [CME contract P&L guidance](https://www.cmegroup.com/education/courses/introduction-to-futures/calculating-futures-contract-profit-or-loss.html), read through Browser19December. It supports the linear price-move/contract-size principle; it supplies no prices, feed license, venue-margin validation or production adapter. Numeric references are independently generated from explicit manual inputs.
