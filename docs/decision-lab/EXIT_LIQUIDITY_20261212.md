# Hypothetical exit-liquidity kernels —12December2026

RIVEXIS — Risk, Value, Execution, Analysis.

Two private version0.1.0 numerical candidates extend the frozen existing product. No UI, integration, network feed, database, dependency, production deployment or activation. Additional paid services INR0. These are partial exit-analysis building blocks, not completed ModuleD or executable quotes. Full exit costs, locked inventory, funding/debt settlement, user workflow and evidence adapter remain separate requirements.

## Supplied orderbook

`manual-orderbook-exit` consumes up to128 explicitly supplied unique descending bids. Each strictly positive level has an exact decimal quote price and available asset quantity. Quote prices/proceeds are in the caller's base accounting currency; the sold asset must differ from that currency. No FX conversion is inferred. Requested quantity must be positive. Duplicate prices must be aggregated by the caller; unordered/nonpositive levels fail closed rather than being silently corrected.

Depth is consumed once in descending-price order. Filled quantity is bounded by visible depth, residual quantity remains unfilled and gross proceeds are the sum of exact fill quantity times its price. VWAP divides gross by actual filled quantity. Impact compares that VWAP to the first supplied bid and excludes every fee. An empty book has zero visible fill/proceeds and undefined VWAP/impact, not invented liquidity. Full visible fill remains PARTIAL overall: inventory, trading eligibility, latency, queue position and actual execution are not established. Residual notional is not extrapolated at a last price. No fees, gas, tax, withdrawals or debt settlement are deducted or assumed known.

Hand-derived checks:2 units at100 plus2 at99 yield398 gross/99.5VWAP; a request for6 with only2@100+3@99 fills5, leaves1, yields497/99.4. No half-volume convention or duplicated level is used.

## Generic continuous constant-product pool

`manual-constant-product-exit` requires two distinct asset identities, positive input/output reserves, positive full input quantity and an explicit fee fraction in[0,1). No default fee is inferred. Effective input is dx*(1-f); output is y*dx*(1-f)/(x+dx*(1-f)). The full input, including retained input-side fee, enters the modeled reserve. Output reserve declines only by modeled output. Zero fee preserves the exact invariant; positive fee increases or preserves it. Output is strictly less than output reserve.

Pretrade spot is y/x; average execution is output/full input; fee-inclusive impact is1-average/pretrade spot. This is neither slippage tolerance nor an additional fee to deduct again. Metrics retain token quantity or output-per-input units. Base currency is contextual only: no token-to-fiat valuation is invented. After-reserve prices are reserve ratios, not protocol oracles. The1000/1000 reserves,100input,0.003fee golden yields exact997000/10997output,0.3input-token fee and1100post input reserve.

This is continuous rational arithmetic with explicit input-side retained fees. Real token integer rounding, tick/lot sizes, concentrated liquidity, transfer-tax/rebasing tokens, order routing, allowance, MEV, multi-hop paths and venue-specific constraints are unsupported. This is not a Uniswap SDK adaptation or an executable Uniswap quote. Official Uniswap v2 mathematics was read through Browser at [Swapping](https://developers.uniswap.org/docs/protocols/v2/concepts/swapping) and [Understanding Returns](https://developers.uniswap.org/docs/protocols/v2/concepts/understanding-returns) on12December2026. Only independently implemented standard equations are used; no source-code copy, scraping, market-data extraction or commercial display entitlement is asserted. The docs' example fees are not product defaults.

## Snapshots, containment and validation

Both callers supply a source label, source-as-of timestamp, analysis timestamp and maximum age1–31536000seconds. Future source timestamps reject. Age equal to the maximum is within the declared limit; greater is STALE. This compares caller declarations, not the current wall clock or source authenticity. All input/output source classes remain MANUAL_HYPOTHETICAL; verifiedObservation=false/providerRequests=0. STALE arithmetic stays labeled stale rather than masquerading as a current quote. No output status is COMPLETE.

The unchanged strict manual containment helper owns bounded plain JSON without running getters, rejects unexpected/prototype/accessor fields and financial Number inputs, and output evidence is deeply immutable. Existing4096-bit reduced rational arithmetic preserves exact fractions with no intermediate rounding. Stable errors handle invalid amounts, fee, identity, depth, source/time or resource limits. Financial input strings permit36 integer and36 fractional digits.

Eight focused cases plus one64-vector independent reference test cover exact goldens, empty/partial depth, freshness boundaries, input/fee monotonicity, reserve conservation/invariants, negative/zero/duplicate/unsorted/oversized requests, pair/currency consistency, repeatability, immutable ownership and zero accessor execution. Reference generation uses Python Fraction, no product imports or financial floating point: separate per-unit depth allocation and a rearranged invariant. SDK negative types reject live classifications, numeric financial inputs and mutable result evidence. Final package/financial counts and exact tested head belong in the candidate PR/receipt; internal reference checks are not an external audit.

## Release and rollback

Use only existing free public standard CI; do not activate a paid venue, API, data feed or audit. No provider rights or capacity are inferred from these pure models. Current protected checks, unresolved regression assessment, feature-specific approval and any later UI/adapter validation are required before release. Rollback is a protected revert of this additive module, tests, declaration exports, registrations and scoped documentation; no customer-data repair or infrastructure change. Existing Aave/Morpho oracle/liquidation math, protocol coverage, cookie consent and released manual workflows remain intact.
