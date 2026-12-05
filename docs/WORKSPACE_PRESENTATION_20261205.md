# Workspace presentation system — 5 December 2026

## Scope and ownership

Presentation update based on the owner's complete institutional UI brief. This follows the deployed Ethereum-orbit frontend (PR146, main `3ff5d4c10dbc78f975fa02b70d7438c5cee1bcfc`). It preserves the original wordmark, current lime accent, Geist family, homepage artwork, public routes, themes and accessibility preferences.

`apps/web/app/terminal.css` now owns workspace shell, header utilities, category navigation, dropdowns, workspace scope, page headings, inspection forms and settings/analysis tabs. Conflicting definitions of those components were removed from `product.css`, `institutional-controls.css`, `workspace-refinement.css`, `controls.css` and `ethereum-orbit.css`. No additional stylesheet or runtime dependency was introduced. `controls.css` continues to own common action/focus/motion behavior; `ethereum-orbit.css` retains brand tokens and public artwork. Unrelated legacy page rules were retained to keep the change bounded.

The operational header is64px; desktop controls use40px minimums, small-screen controls44px. Dropdowns are244px with40px desktop rows and44px mobile rows, with existing pointer grace, keyboard focus recovery, Escape/outside dismissal and bounded scrolling retained. The scope selector uses a compact nonsticky context row. Layout containment isolates WebKit native-select overflow at320px with enlarged text, without paint clipping, hiding controls or changing option/keyboard behavior. The unchanged cross-browser overflow/accessibility assertion verifies this case. Content has28px desktop and16px mobile gutters,24–26px titles,16–18px section headings and tabular financial numbers. The wallet inspection form uses open alignment with coverage/address/action and nearby secondary actions. Numeric exposure columns align right without changing formatting or values.

The local24px SVG vocabulary now distinguishes gas, transfers, contracts, monitoring, history, reports and settings sections. Accessible names remain on the controls; SVGs remain decorative. Duplicate account imagery and the redundant portfolio mode caption are removed. Operational section headings use concise function names. Supported coverage, sample labels, stale/evidence details, security warnings and transaction limits are retained.

## Route inventory

| Surface | Existing implementation / treatment |
|---|---|
| Overview, wallets, contracts, networks | `OnChainWorkspace`; shared title/navigation/form geometry, function-specific title icons; existing read-only controllers preserved |
| Portfolio, scenarios, frontier, transactions, reports | `DeFiWorkspace`; open inspection form, compact controls/tabs/metrics/sections, concise headings, exact financial formatting retained |
| Settings and organization workspaces | Existing pages; compact shared headings/navigation, icon-based settings tabs; no permission or persistence changes |
| History, saved analyses, engine routes | Existing pages remain inside the shared shell; existing filters, exports, provenance and unavailable states retained |
| Legacy alerts, decisions, investigations, monitors, protocol-history and providers entries | Existing redirect/compatibility behavior retained; no duplicate application pages added |
| Public marketing, methodology, security, docs and solutions | Existing approved brand and public composition retained; shared controls remain consistent |
| Login, signup, verification, recovery, onboarding | Existing compact forms and safe state transitions retained; no auth/email configuration changes |

## Validation and limits

Local checks:329 canonical financial tests passed;24 initial focused browser cases passed; Next and Vinext production builds passed. The Worker compiler rewrites generated Next route declarations; regenerate with `npm run typecheck:web` before rerunning lint after that compiler. Lint/types then passed. Full browser acceptance and configured protected CI must be read from the final PR commit, not inferred from this initial checkpoint.

A meaningful geometry regression covers360,390,768,1024,1280,1440 and1920px: compact first content, header/scope bounds, aligned desktop fields/actions,44px mobile action targets, no page overflow, and unchanged explicitly hypothetical financial totals. Existing light-theme checks now verify the open transparent form on the real light body background and retain the axe scan rather than requiring the removed filled card.

Matched local desktop/mobile before/after captures use an isolated synthetic owner workspace and no production customer data. The six screenshots referenced in the brief were not attached; exact matching to those missing references is not claimed. Screenshot artifacts and final test counts are in task delivery evidence / the PR. UI automation does not establish real email inbox delivery, provider uptime or field Core Web Vitals.

## Release and rollback

This candidate is implemented, not deployed. Normal branch protection, six required checks and review remain in force. Production publication needs specific approval of the tested frontend PR; prior PR146 approval is not reused for this candidate. No backend, migration, RLS, Supabase auth, Cron, monitoring worker, customer email, DNS, wallet signing or transaction action is included.

Before frontend release, confirm the current production identity is still the baseline. Frontend rollback is the existing `rivexis-web` Worker version `fc611ee1-bef8-40bb-b7c3-7216ca54b8bc` (PR146), or a protected revert of this presentation commit through the same pipeline. Retain the patched dependency lock/security overrides. No database rollback is required. A rollback is an operational action requiring release authorization.

No new paid services, data subscriptions, outbound email sends, polling or provider calls are added. Expected incremental service cost from this presentation change is zero; existing traffic and CI remain subject to their existing accounts' usage and billing. Account invoices and current provider limits were not re-audited for this UI-only change.


## Rounded surfaces follow-up — 5 December 2026

The owner supplied a Groww holdings screenshot as a reference for card curvature, typography and control layout, explicitly retaining Rivexis colors and theme. The follow-up starts from deployed PR147 / `d3238de45e6cdba6b01f4f3d794daa9fe33c7c60`. Existing shared stylesheet owners remain: no new override layer, component state, dependency or font download. Bundled Geist remains the typeface; headings use500 weight, body400 and financial values retain tabular numerals and exact formatting. This does not claim Groww font licensing or pixel-identical reproduction.

Functional panels use20px corners, controls12px, inner chart/dialog groupings16px and dropdowns14px. Desktop panel padding is24px, mobile20px. Existing portfolio and overview metrics form single rounded summary surfaces using the unchanged surface/border tokens. At380px and below the portfolio metrics become one column so monetary values remain readable. Existing touch targets, keyboard navigation, reduced motion and WebKit native-select layout containment remain. No palette/color token changed.

Local evidence:61 focused Chromium product/layout/market cases, eight focused Firefox and eight focused WebKit layout/accessibility cases passed, including320px enlarged text. Types, AST lint, Next and Vinext builds passed; final compiled Worker/protected CI results belong to the tested-head PR receipt. Actual local desktop/mobile screenshots use a synthetic workspace and clearly labeled hypothetical positions. Prior PR147 screenshots provide the before baseline; none are represented as production account evidence.

The earlier candidate-only release-approval paragraph above is historical. The owner master directive already authorizes protected frontend merge and the existing deployment workflow, as confirmed during PR147 release. This follow-up proceeds through the same six required checks, review and normal squash merge; backend, migrations, auth configuration, monitoring/Cron, customer email, DNS, spending and wallet actions remain excluded. This source note is pre-release; deployed identity and live acceptance must come from the final PR/delivery receipt.

Rollback baseline is PR147/main `d3238de45e6cdba6b01f4f3d794daa9fe33c7c60`, Cloudflare build `fdeee0b0-4fb3-42b1-b68b-b737769cfc6f`, displayed Worker prefix `7e5ee967` at100%. Full Worker UUID was not obtained; locate the version by that exact build/commit before selecting it. Alternatively use a protected revert of this frontend change. Preserve dependency security pins; no database rollback is needed. No additional paid service, API request loop, notification send or recurring cost is introduced. Existing provider account limits/invoices were not re-audited for this CSS-only change.


## Clear layout, copy and native cursor — 5 December 2026

The owner clarified that curved corners alone did not implement the supplied reference: navigation needs visible gaps, no arrow chrome, lighter ordinary type, clean section organization and a normal cursor. This follow-up starts at deployed PR148/main `b5aad3864959dfc0b45c45b03ca448f148ac13d4`. The current palette, themes, original logo and bundled Geist font remain. No claim to Groww proprietary typefaces or pixel-identical reproduction is made.

Shared terminal navigation uses24px desktop category gaps, regular400-weight15px labels and an active underline in an80px desktop header; narrow screens retain64px and44px touch targets. The existing intermediate desktop rule uses smaller gaps to fit. All workspace/account/mobile chevrons and the public menu chevron are removed; Transactions uses a GasGuard icon rather than arrows. Existing labels, aria-expanded, keyboard navigation, hover grace, focus restoration and menu scroll bounds remain. Viewport-relative dropdown height allows the taller header without hiding destinations on short screens.

Cards have32px separation,28px desktop padding, readable15px panel copy,14px form labels/actions and44px controls. Wallet inspection is a single coherent rounded card. Labels and adjacent information buttons align within metric columns, including narrow screens. The existing responsive regression now checks the explicitly requested80/64px headers, actual minimum category gaps and regular navigation type while retaining no-overflow,44px mobile targets, control alignment and exact hypothetical totals. It no longer asserts the superseded64px desktop/open transparent inspection design.

The global PrecisionInteractions mount, component and CSS are removed, eliminating its pointermove listeners and overlay on every route. Existing cursor tests now require zero overlay nodes on public, login and workspace pages; native text/link/control cursor behavior remains. Repeated generic footer slogans/custody disclaimers are removed from marketing and authentication chrome and the portfolio footer. The empty portfolio coverage sentence is removed because the protocol selector already states coverage. Duplicate invented-input/sample warning rows are removed only for the exact redundant educational warning, retaining the prominent HYPOTHETICAL SAMPLE · NOT LIVE classification, raw evidence, all other warnings, source/block/freshness, unsupported states, methodology and calculation-specific limits.

Initial local checks passed68 focused Chromium and nine each Firefox/WebKit layout, enlarged-text, cursor and dropdown cases, types/lint and both compilers. A final metric-label alignment refinement is separately checked before release; exact-head full CI/results belong to the PR and delivery receipt. Screenshots are isolated synthetic account/sample evidence, not current customer positions. No financial/auth/API model, data, RLS, provider feed, dependency or backend configuration changes.

Standing owner authorization covers normal protected frontend merge and the existing automatic deployment after checks. Do not deploy duplicate resources or bypass the six required gates. No backend migration, durable monitor/Cron, customer email, auth setting, DNS, spending or wallet action is included. Expected incremental recurring service cost is zero; provider billing/limits and actual inbox delivery are not re-certified. Rollback is PR148/main `b5aad3864959dfc0b45c45b03ca448f148ac13d4`, Cloudflare build `287aaf4f-b323-47d4-a71a-bc43c5bd37f9`, displayed Worker347b9743, or a protected revert preserving dependency security pins. Locate the full Worker version by exact build/commit; no database rollback is required. This source note is pre-release; the final PR/delivery receipt must identify actual publication.

The same clarified-layout candidate includes the owner follow-up for theme-matched logo color, consistent size and placement. Brand.tsx keeps original lettering/X geometry and applies a pale-yellow SVG tint to the untouched original X, preserving source alpha and full metallic shading contrast; header widths160px/144px desktop and120px/112px mobile are vertically centered. Public/auth/footer sizes are reconciled. Static report/favicon/share exports are not regenerated. See [the current web brand treatment](BRAND_SYSTEM.md#current-web-treatment--5-december-2026).

The owner also moved the entire workspace selector into the Account dropdown beside Settings. The redundant top context row is removed; the exact existing authorized workspace list/change callback is reused. Native-select layout containment follows the selector into the bounded scrollable account menu. Regressions open Account before switching and retain pending-monitor cancellation, scoped history clearing and storage-failure switching assertions. The original separate-row geometry notes above describe superseded earlier checkpoints.
