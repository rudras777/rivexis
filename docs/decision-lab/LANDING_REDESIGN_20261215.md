# Landing decision-intelligence redesign —15 December 2026

The owner explicitly requested replacing the landing page and revising platform-wide consent timing/placement. This is a narrow exception to the earlier V2.1 original-product freeze, not permission to redesign authenticated routes or change financial logic. Exact reviewed original-file blobs are pinned by `verify_freeze.py`; scoped new landing files are independently enumerated. RIVEXIS — Risk, Value, Execution, Analysis. Additional expenditure ₹0.

## Source inventory before editing

The repository contains 1047 source/document files in the initial `rg --files` inventory. Root architecture, engineering standards, naming registry, web instructions, current checkpoint, main branch and actual public production page were inspected. Production baseline is PR177 squash `7b308f825d87eb51660c36aceec9e682fc37af68`. New development PR178/179 is deliberately absent from this release branch. Public desktop and375px mobile before images were observed in Browser; the four screenshots mentioned in the attachment were not separately attached in this message. Actual deployed sections and their source are the comparison baseline.

| Surface | Authoritative implementation / status | Landing treatment |

|---|---|---|

| Home | `app/page.tsx`, `Home.tsx`; previous Ethereum art and three illustrations; `landing.css` | Replace Home body through isolated `components/landing`; old artwork/components/CSS retained for other consumers |

| Typography/tokens | `layout.tsx` uses installed Geist1.7.2, SIL OFL1.1; `product.css` and subsequent control/theme styles | Reuse the installed font and actual black/lime/light tokens. Scoped regular-weight headings,16–18px body, tabular metrics. No font request/dependency/global token change |

| Navigation/auth | `PublicNav`, `PublicNavigation`, `Brand`, `AuthActions` / `FeatureLink`, shared public-session query and destination sanitizer | Reused with explicit tabindex0 on the skip link for native WebKit keyboard focus. Guest feature links retain login destination; verified sessions retain workspace routes; no new auth client |

| LiquidationGuard | `/workspace`, `DeFiContext`, block-pinned Edge adapters and shared `defi-model.mjs`; Aave normal-mode and bounded Morpho | Existing route and coverage. Landing demonstrates only the educational Aave fixture, never a live wallet |

| Scenario/Defense | `/workspace/scenarios`, `/workspace/frontier`, canonical scenario/frontier; 5% budget increments, at most two actions | Canonical sensitivity and bounded selected repayment; show the collateral alternative missing the target |

| GasGuard | `/workspace/transactions`, existing supported read-only transaction workflow | Canonical withdrawal effect; explicitly no call, allowance or gas estimate was checked. No PROCEED/MODIFY/WAIT/AVOID claims |

| Other workspace views | Overview, wallets, decisions, reports, history, saved, investigations, networks, protocol-history, contracts, monitors/alerts, provider/settings/workspace management | Preserved. Do not promote monitoring records or browser polling as continuous protection |

| Legacy engine routes | Dynamic `/workspace/engines/[engine]` redirects to workspace; runtime-boundary layout says provider evidence can be UNKNOWN. `api.ts` maps B1–B5/F1–F5; retained Python runtime is not current Edge deployment | Not advertised as ten live provider engines |

| Manual Decision Lab | Root state, pre-trade, reverse-risk, compare(sale/loan), returns(CSV), portfolio, yield, exit, journal routes at released main | Editorial index labels manual/supplied/file workflows explicitly; no hidden-exposure or historical-crisis tool invented |

| Future review models | PR178 kernels / PR179 evidence are unmerged development | Omitted from marketing; no decision-invalidation or actual-outcome verification claim |

| Charts/icons/motion | Local SVG PositionCharts, ObservationChart, FrontierChart; optional official TradingView ExchangeChart; local FunctionIcon stroke family; CSS motion | New lightweight SVG examples only. No chart/animation dependency, market API, coin image, canvas, video or optional provider request |

| Consent | Global `CookieConsent`, local `cookie-consent.mjs`, existing ExchangeChart opt-in; external media only, no ads/optional analytics | Three-second eligible-visit delay; same180-day/version/storage semantics; footer access, no floating trigger |

| Backend/infrastructure | Existing Providers, same-origin bounded proxy, Supabase API47/auth/RLS/Postgres, Brevo transport, Cloudflare Worker/gateway | No migration, API/auth, credentials, resource, DNS, email or service changes |

## Implemented presentation

Decision-first hero, one interactive capital/HF frontier, position/action/constraints/scenarios/comparison workflow, risk sensitivity slider, withdrawal effects, budget/alternative comparison, twelve-entry toolkit, portfolio before/after allocation bars, typographic Risk/Value/Execution/Analysis, methodology/evidence lineage, closing CTA and grouped footer. Thin rules and typography replace cards. Shared header design and exact textured logo remain unchanged; the skip link gains explicit tabindex0. Scoped CSS supports320/375/430/768/1024/1440/1920 and existing light appearance, focus and reduced motion.

`landing-example.mjs` evaluates the existing educational snapshot and canonical model. $30000×80%/$18000 gives HF1.333;20% collateral shock gives1.066 (canonical three-place truncation),25% gives1.000. Bounded selected repayment$2100 gives1.509; adding$3000 gives1.466; withdrawing1WETH gives$27000 collateral/$18000 debt/HF1.200. No invented fee/call/balance validation. A separate manual portfolio model sells2ETH at an assumed$3000 with zero fees: ETH42→36%,BTC34%,cash18→24%,other6%; equity remains$100000. All examples are illustrative, never observed wallet data. SVG coordinates alone use Number conversions; money and displayed results retain existing exact arithmetic.

## Consent boundary

After hydration confirms no valid decision, one cleanup-bound3s timer opens the consent dialog. No first-paint gate/blur; optional external media stays off throughout. A valid stored choice never opens it; deletion/expiry/material version mismatch requires another decision. Preferences open immediately from the footer on every route. The existing180-day preference record, storage-failure in-memory fallback, cross-tab revocation, expiry, necessary auth/security data and ExchangeChart consent check remain unchanged. No optional category is preselected. Reject retains application access. When open, the dialog keeps its focus trap, inert/aria-hidden platform, Escape/outside protection and accessible policy links. Without JavaScript, public content and policies remain available and no optional widget runs.

The shared provider emits a normal-flow privacy footer on non-home routes; the landing footer contains its own preferences link to avoid duplication. Existing product footers/auth layouts are not rewritten. Policy copy names the footer link. No legal certification is claimed.

## Validation and release

Three independent landing golden/property tests reconcile all examples; dedicated zero-retry three-engine acceptance covers controls, exact route targets, source/claim boundaries, all seven widths, keyboard/focus, theme/axe and cookie withdrawal. Existing entry/consent tests are updated for deliberately replaced landing geometry/copy and footer naming, retaining auth, storage, source, focus and transaction assertions. Initial draft build lacked the new MJS declaration and was corrected before review. Initial browser run found duplicate policy-link locator exposure while the modal was open; aria-hidden now explicitly complements inert. The renamed educational-demo CTA test was updated; neither is an assertion waiver. Initial failed receipts remain separate.

Run canonical Next build and existing Worker build, full relevant regressions, freeze/secret/AST/whitespace before protected release. New landing workflow adds no artifact storage or package/service. Passing local tests is not production acceptance. Production still needs exact candidate protected checks and owner-specific release authorization; do not merge unrelated model PRs or deploy backend/database/monitor/email changes.

Rollback: protected revert of this landing/consent slice to the previous approved frontend. Existing resources, original financial models, users, sessions and data do not need restoration. Test captures are isolated fixtures; genuine Browser observations and production acceptance are recorded separately in the checkpoint.

## 18 December follow-through

The first138-case run had131 passes/7 failures: duplicate background/modal policy links in3 engines, the renamed demo CTA fixture in3 engines and WebKit skip focus. An initial hydration-ready test wait did not solve focus:30-case stress produced20 passes and10 WebKit failures. Alt+Tab also failed; that temporary experiment and diagnostic logging were removed. Diagnostics proved WebKit skipped anchors without an explicit tab index and focused the new chart button. Adding tabindex0 to the actual shared skip link restored ordinary Tab focus; the unchanged focus/Enter assertions passed. No alternate shortcut, retry, skipped case or weakened assertion is retained. Nine exact landing exceptions include this one-attribute accessibility fix and the public-document generator headline sentinel. Final integrated run and production status are recorded in the checkpoint, separately from these historical failures.

The Worker build correctly rejected the new page against its old landing-heading sentinel. Only that expected headline in `apps/web/scripts/build-worker.mjs` is updated; full HTML, SHA/build identity, anonymous-cookie exclusion, security headers, asset existence and recovery-form checks are retained. Public-document routing, deployments and infrastructure are unchanged.

## Owner steering and release prerequisite —18 December

The owner requested grouped/stacked/area/combo chart styles and then instructed: "keep making changes live when you make it". This authorizes publishing completed, validated frontend changes through the protected workflow. It does not waive security gates or authorize database/backend/email/wallet actions or spending. The landing capital view now uses paired zero-baseline columns for debt repayment versus collateral; sensitivity uses zero-baseline columns plus the HF1.000 boundary. The already-reconciled portfolio remains a100% stacked before/after allocation. Only local SVG presentation changes; exact inputs/results, three-place formatting and uncertainty remain unchanged.

The first full corrected browser run passed137/138; the Firefox three-second clock test advanced in real time while awaiting navigation, then advanced another2500ms and saw an already-eligible dialog. The test now pauses its own clock before navigation; the actual3000ms consent timer is unchanged. No timing assertion is weakened. Initial results, clock diagnosis and final acceptance are retained separately.

Required CI found GHSA-p4f5-76q4-ffq7 in the existing Vite8.3.5 development-server dependency (affected8.3.0–8.3.6). Official npm metadata confirms MIT-licensed8.3.7 with registry integrity. The smallest fixed patch and required dependency updates are a release prerequisite; lockfile structure and existing security overrides remain preserved. Do not bypass the critical audit gate or imply evidence of production exploitation. The source-controlled exact-blob freeze exceptions include only the reviewed web package/lockfile maintenance necessary for this owner-authorized frontend release. Final dependency delta, audit, builds and exact tested head belong in the checkpoint.

The normal Vite patch resolution updated PostCSS to8.5.35, which requires source-map-js1.3.0. The complete SBOM correctly rejected the prior forced1.2.2 pin. The existing root direct pin and override are upgraded together to1.3.0, retaining every other security override. No package is downgraded and the inventory is not narrowed. Reinstall succeeds, audit has no high/critical findings and the complete locked SBOM contains372 components. Twelve exact original-file exceptions now cover the landing, consent and necessary release dependency maintenance. One pre-existing moderate semver advisory remains visible under the unchanged audit policy; no new audit exception is introduced.

Rollback after the dependency patch: prefer a protected UI/consent revert that retains the Vite/source-map security updates and adjusts the public-document headline sentinel to the reverted page. An emergency existing-Worker rollback can use the prior known-good frontend artifact after verifying its identity; it requires no customer-data restore. Do not intentionally restore a vulnerable development dependency graph as the long-term source rollback.

### CI portability follow-through —18 December

Candidate9d168b4 passed all138 local three-engine checks and9 compiled-Worker checks. CI found18 screenshot writes using a workstation-relative output folder, plus a Firefox secondary-page navigation timeout. Screenshots now use Playwright testInfo.outputPath (unique existing test output directory); secondary-page public health/session requests receive the same isolated fixtures as the original page, and navigation waits for response commit followed by explicit consent hydration and unchanged UI/storage assertions. No timeout increase, retry, assertion removal or application change. CI119-pass/19-fail receipt is retained; fresh checks required.

Broader web CI374-pass/17-fail exposed obsolete orbit/hero/threshold selectors after the requested replacement. Regressions now inspect the new deterministic SVGs, independent HF/bar geometry and native header auth entries while retaining accessibility, no-network, motion, cursor and routing coverage. Two existing fake-clock financial suites now seed the explicit returning-visitor consent at their own October fixture timestamp, rather than future real-clock consent rejected on refresh; no finance timer/math/provider behavior changed. All original monitoring/stale-evidence assertions remain. Exact file blobs are recorded by the boundary guard; fresh full regressions required.
