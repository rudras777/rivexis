# Manual hidden exposure —19 December2026

Implemented kernel, evidence and interface; scoped local validation passed, final production acceptance outstanding. Full mandate PARTIAL. Current production remains Hedge releasef4653c8 / Worker8c0c1fd5. This branch is additive and has no provider, dependency, persistence, infrastructure, auth/user/protocol-math or deployed backend change. Additional expenditure INR0.

## Contract

`manual-hidden-exposure@0.1.0` accepts one explicit settlement currency and valuation time. Positive declared position values carry ASSET or LIABILITY side, stable position ID, economic root and source metadata. Exact repeated declarations of one position ID count once; conflicting duplicates fail. Distinct positions in one underlying aggregate rather than disappearing through token-based deduplication. Numeric spellings of duplicate full declarations must match exactly; conservative mismatch rejection is deliberate.

Up to64 economic nodes (ASSET leaves or COMPOSITE parents),64 qualitative dependencies,128 economic and128 operational links,64 raw/32 unique positions and64 return shocks. Explicit positive economic weight fractions sum at most1 per parent. Recursive multiplication replaces the composite parent with weighted leaves; unmapped fractions remain separately identified unknown residuals. Asset/liability/gross/net values reconcile exactly, with no intermediate floating money arithmetic. Repeated DAG paths retain every economic weight through memoized unit decomposition. Graph IDs, sources, dates, shape, accessors and fields fail closed. All economic/qualitative cycles and paths beyond8 nodes are rejected before traversal, including unused invalid graph sections. No silent depth truncation.

Protocol/stablecoin/chain/bridge/oracle/custodian dependencies have labels/source/time but no monetary weights or probability. Reachable dependencies are deduplicated per position while root economic values remain distinct. No contagion or empirical price-correlation claim. Sources are manual/unverified; future evidence fails, stale reachable evidence yields STALE, age equality stays within the declared boundary.

Asset and liability amounts remain separately visible even when signed net is zero. Economic netting neither settles debt nor changes HF, collateral eligibility, maintenance margin, liquidation domains or cross-protocol enforcement. Unknown gross exposure remains unknown even when signed residuals cancel. User supplied leaf-return shocks are independent assumptions, at least-100%; missing shock identities and unknown decomposition keep full shock P&L and terminal net value unavailable. The subtotal uses only explicitly supplied shocks. Unsupported negative-price and nonlinear derivative exposure is outside this price-return kernel; all results remain PARTIAL/STALE.

## Evidence and validation

Separate strict `RIVEXIS_MANUAL_EXPOSURE_REPORT_V1` interchange fully recalculates results and compares all report content on reopening. Financial strings normalize to exact fractions for input binding. SHA256 does not certify source, valuation, composition, dependency, time or ownership. Calculation survives unavailable hashing; export remains unavailable. Files are unencrypted and limited to200000 UTF-8 bytes. Legacy journals are unchanged.

17 focused tests pass, including64 independent Python Fraction vectors over nested and residual composition, root asset/liability values and explicit leaf shocks. Bounds/cycles, same-position dedup/conflict, repeated paths, source freshness, unknown gross/net, immutability/accessor rejection, strict tamper replay and crypto outage are covered. Initial tamper fixture used structuredClone on a live Decimal instance, losing its toJSON prototype and failing BigInt serialization before reaching importer. Corrected fixture simulates actual wire JSON via JSON.parse(JSON.stringify(report)); initial failure log retained. No validator change or assertion removal. Local strict SDK fixture and837 combined financial tests pass. These do not certify UI, deployment or external audit.

## Rollback and remaining gates

No database or backend activation. After eventual protected frontend release, revert only this additive slice through normal protected checks to f4653c8 if needed. Keep customer data and current financial kernels intact. Final full UI/Worker/private-import browser acceptance, responsive accessibility/screenshots, exact source/compiled identity, all protected CI, current free-hosting preflight and live verification remain required. No new frontend approval is needed under standing authorization, but untested changes must remain inactive.


## Interface candidate

The additive /decision-lab/exposure UI groups manual declarations into Positions, Composition, Dependencies, Sources and Shocks, preserving each row’s source assignment and independently supplied metadata on import/recalculation. Node renaming updates references atomically. Referenced nodes/sources cannot be removed before their links/positions are removed. Blank financial values stay blank. Source management and percentage conversion prepare the shared model input; no duplicated financial formula exists in the UI.

One bounded Worker follows the established10s startup/15s operation contract. Cancel/edit/file-read generations/unmount preserve ownership; report replay, hashing outage, immutable imports, malformed/size/UTF-8 bounds, hydration/no-POST and no storage/upload are tested. Results use a single paired horizontal asset/liability chart with exact shared values and bounded ratio-to-pixel conversion only. No network provider is invoked. Theme/logo/native cursor retained,16px controls and table text, no decorative cards or excess helper copy.

Chromium21 focused browser checks passed24.1s including all five editor sections at305/1440dark/light with accessibility checks. Actual local Browser example confirmedgross140/net60,leafETHassets60/liabilities24,USDassets40/liabilities16,fullshock-7.2/terminal52.8 and unverified qualitative links. Web/SDKtypes, Nextbuild, AST244 and freeze263 scoped additions passed;473 package/837 combined financial checks pass. Three-engine focused, unmount-specific, full regression and exact compiled acceptance remain separate gates. No Hidden Exposure activation yet. Existing Hedge production remains unchanged.
