# Manual thesis and outcome review — 15 December 2026

Private P11 building blocks, implemented and locally verified without UI, journal integration, persistence, activation or delivery. RIVEXIS — Risk, Value, Execution, Analysis. Existing financial models, users, reports, authentication, infrastructure and lockfile are unchanged. Additional expenditure ₹0; no new dependency or provider.

## Thesis rules

`manual-thesis-invalidation@0.1.0` compares caller-declared scalars; it does not calculate or validate protocol health factors, prices, APR, positions, oracle/block identity or source authenticity. Only MANUAL_HYPOTHETICAL mode is accepted. Sources are manual, user-supplied-unverified or synthetic-test; verified classification is rejected. Original observations and source labels/timestamps/declared model versions are retained immutably.

Rules require identity/version, literal metric/unit, operator/threshold, UTC target start/end/expiry, maximum source age, confirmation sample count, hysteresis, severity and crossing/repeat mode. LT/LTE/GT/GTE/EQ/NE use exact rationals without display rounding or an undocumented epsilon. No unit, currency, percentage or period conversion is inferred. MET means the supplied invalidation criterion is false; it does not mean safe or recommend an action.

Observation states are MET/BREACHED/UNKNOWN/STALE/UNSUPPORTED/NOT_EVALUATED with reasons. Missing/unavailable values and future source timestamps never become MET. Freshness is checked at observation time and current state additionally ages at caller evaluation time. Age equal to the maximum is allowed; greater age is stale. Window/expiry boundaries are inclusive. Expired/out-of-window current states are NOT_EVALUATED. Times are declared inputs, not trusted server-clock evidence.

Chronology is preserved, never silently sorted. Same-time/backdated and future observations are ignored without replacing accepted state. Identical observation IDs with equivalent decimal spelling deduplicate; changed evidence under a reused ID in the same batch rejects the request. At most128 samples are accepted. No subscriptions or ongoing process exists.

Confirmation requires consecutive eligible samples for both breach and recovery. Pending confirmation is UNKNOWN with progress counts. Missing/stale/unsupported observations and gaps greater than maximum source age reset progress; ignored duplicates/out-of-order entries do not advance it. Last confirmed state is retained internally for hysteresis; unknown data never manufactures recovery. This is sample-count confirmation, not proof of uninterrupted coverage.

After confirmed LT breach, recovery requires value≥threshold+hysteresis; LTE requires value>that boundary. GT/GTE use threshold−hysteresis with inverse strictness. EQ/NE require zero hysteresis. Crossing mode records confirmed breach entry and recovery; repeat mode also records each new confirmed-breach sample. Initial MET emits no event.

Idempotency keys include rule ID/version, normalized full rule identity, observation ID/normalized full evidence and transition. Equivalent decimal spelling retains the key; changed criteria/evidence cannot collide merely by reusing IDs. These are canonical data keys, not signatures, ownership proof or a transaction-safe outbox. Cross-call version history is not enforced; future persistence must validate immutable history and increment rule versions. Events retain observation timestamp, severity and source/model metadata; root asOf is the declared replay time. They are not alerts, queued messages or deliveries. Aging alone creates no event.

## Outcome comparisons

`manual-outcome-comparison@0.1.0` compares one scalar only when definitions, units and start/end horizons match, both sides declare complete values and sources are not from the future. Actual evidence must reach horizon end. Missing/incomplete data disables differences; mismatched definitions/units/horizons are UNSUPPORTED. Completeness remains a caller declaration, not independently verified evidence.

Difference is exactly actual−modeled. Optional percentage error is explicitly100×(actual−modeled)/abs(modeled), including negative modeled values. Zero modeled value leaves percentage undefined; NONE disables it. Exact fractions accompany18-place half-even display strings under the existing financial contract. Root statuses are PARTIAL/UNAVAILABLE/UNSUPPORTED; separate comparisonStatus distinguishes comparable/unknown/unsupported data. COMPARABLE never establishes independent verification.

Actual sources are user-supplied-unverified or synthetic-test. No transaction reconstruction, realized portfolio accounting, profit certification, FX conversion, causal attribution or execution-cost/assumption-error decomposition is inferred. Attribution remains NOT_ESTABLISHED. This is not the complete actual-outcome verification module.

## Validation and containment

Fresh local acceptance:18 focused/reference cases,424 package and788 financial tests passed. Independent Python Fraction fixtures cover72 exact operator boundary comparisons and64 outcome differences/percentage errors. Focused tests cover mandate goldens, all states, confirmation/hysteresis, chronology, duplicates/conflicts, edited rules, aging, limits, immutability, accessor/prototype rejection, source restrictions and comparability failures. Canonical Next build/typecheck and AST223 passed. This slice adds no UI and claims no new screenshots or browser workflow acceptance.

Separate journal PR177 at0ed105aede50dac52ae6c8c633ba4bdda2e5f2b1 now has all9 applicable protected checks passing; conditional public skipped, not passed. Its isolated job genuinely passed639 three-engine cases,406 package,4 portfolio compiled,24 Yield/Exit compiled,7 journal compiled and40 diagnostic checks. Existing gates passed390 cases per browser. These are PR177 receipts, not tests of this later source. PR177 remains undeployed; production is b234532 with manual Yield/Exit/CSV/portfolio prerequisites active.

The new models remain absent from the existing five-model report importer and journal UI. Existing files remain compatible. Next work needs versioned evidence/replay, bounded cancellable UI integration, explicit user-managed rules, old/new review and account-isolated opt-in storage where authorized. Scheduled monitoring, database changes, customer notifications and wallet actions remain inactive.

Use protected PRs. Do not alter PR177's tested release head by merging this development before validating a resulting new head and obtaining its release authorization. Rollback is a protected revert of these new exports/tests/docs; no customer-data restore or infrastructure change is involved.
