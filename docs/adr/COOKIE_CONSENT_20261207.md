# Cookie consent gateway — 7 December 2026

Owner explicitly requested implementation, testing and production deployment of the global consent gateway, overriding the V2.1 original-product freeze for this narrow scope. Other Decision Lab drafts remain development-only. No financial kernel, API, authentication/session semantics, database, account records, infrastructure resource, DNS or dependency changes are included.

## Ownership and behavior

`CookieConsent` wraps the root layout, outside retained providers. The server-rendered undecided state has an inert platform and a blocking, labelled dialog; it cannot be dismissed outside or by Escape. Hydrated keyboard focus is contained and background scrolling is disabled. All decisions have equal visual weight. Reject grants core access with optional media off. Optional checkboxes default off. Settings can review, replace or withdraw a decision. `/privacy`, `/cookies`, and existing `/security` remain accessible without making a decision. Policies are descriptive product disclosures, not a compliance certification.

The permanent Cookie Settings control is shared by all routes. New policy pages retain existing typography, branding and colors. Dialog styles are scoped, support reduced motion and 320px layouts. Native cursor and existing underlying designs remain intact after a decision.

`lib/cookie-consent.mjs` owns a necessary, first-party local-storage preference (`rivexis_cookie_consent`). No account, financial or identifying values are stored. Exact schema version, explicit booleans, safe integer timestamps, a fixed lifetime and no future decision time are required. `CONSENT_DAYS` is initially 180; change here for future requirements. Bump `CONSENT_VERSION` on material purpose/provider changes. The version/TTL validation rejects incompatible records. A bounded expiry timer, focus/pageshow/visibility checks and storage events revalidate decisions. Cross-tab withdrawal removes optional frames. Storage denial uses memory for this visit and announces that preferences could not be saved. It does not block core access after a valid decision or clear authentication cookies. Browser/hostname choices are independent; no cross-domain consent synchronization or new backend records are introduced.

## Optional technology inventory and enforcement

Source inventory found one automatic optional third-party embed: `ExchangeChart` / TradingView. Its iframe and official loader are not mounted without affirmative `externalMedia` consent, even when opened. Withdrawal unmounts the frame immediately. No advertising or optional analytics loader was found in application source; no such service is added. Future optional loaders must consume this consent boundary and require a material version change before activation. Do not add auto-injected analytics at the hosting layer outside this gate.

Same-origin account/service calls, public blockchain data requested for financial functionality, CSRF, authentication, and requested operational/appearance preferences remain necessary and unchanged. External provider navigation links are user-triggered and not embedded tracking. The gateway does not promise to erase data already held by third parties or clear cross-origin cookies. Browser controls/provider processes govern that data.

## Regression strategy

Fresh-visitor tests use empty storage, exercise the actual modal and assert inert state, keyboard trap, Escape/outside blocking, policies before choice, each decision, expiry/version/corruption, storage failure, cross-tab withdrawal, authentication-cookie preservation and optional-loader network sentinels. Browser-engine matrices include Chromium/Firefox/WebKit and 320/390/1440px layouts with axe checks. JavaScript-disabled SSR keeps policy links available.

Existing product tests model an explicit returning visitor via `returningVisitorConsent`. Storage-denial legacy scenarios make an actual visible Accept decision through the test navigation fixture before continuing the original assertions. No application test mode or production consent bypass exists. Compiled Worker tests use their actual fixture origin. Decision Lab tests use the same returning-visitor fixture; all existing assertions are retained. The original freeze guard pins this owner-authorized change by exact Git blobs, preserving rejection of unrelated edits.

First Chromium run: 14 passed, 3 failed. Two assertions targeted screens inconsistent with their authenticated fixtures; explicit signed-out login fixtures and the actual Overview assertion corrected them. The JavaScript-disabled policy click stalled during animation stability; entrance animation now begins only after hydration. Original failure logs/traces are retained outside source. Corrected Chromium 17 passed. Final cross-engine, regression, build, deployment and live receipts must be recorded separately with actual commit IDs; these early results are not production evidence.

## Cost, release and rollback

No new dependency, hosted consent manager, paid runner, storage service or provider is used. Additional expenditure limit remains INR 0. Use the existing protected PR workflow and free existing Cloudflare deployment. No production database migration or auth/email activation is required.

Rollback through a protected revert of this PR returns the previous root composition and widget behavior; no data restore is needed. The local consent record can remain harmlessly unused. Since rollback removes optional gating, keep the external widget disabled if the owner requires continued non-essential blocking during rollback. Never delete user authentication or unrelated device preferences. A safer forward repair can retain gating while correcting presentation.

Cross-engine first pass: Firefox 17 passed; WebKit 15 passed / 2 failed. The existing opaque-frame isolation guard can deliberately withhold the TradingView loader on WebKit; the new test now verifies that documented fallback and never bypasses it. The fade also exposed a transient contrast failure, so the scoped entrance uses movement only. The first full regression was stopped after a returning-visitor fixture clicked an SSR button that vanished when saved consent hydrated. That fixture now waits for the explicit ready state before deciding whether a visible choice is needed. Failure evidence is retained; no assertions were disabled.

Full-regression integration findings: the always-present status role collided with existing feedback locators; consent notices now use a scoped polite live region. Returning saved decisions must not focus the transient SSR modal, so dialog focus starts only after readiness is known. Legacy navigation setup deliberately skips waiting for hydration when a test requests the document commit, preserving the delayed-JavaScript assertions. No original product assertions were removed. These corrections require new exact-head validation before release.
