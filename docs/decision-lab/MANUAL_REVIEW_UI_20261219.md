# Manual decision review —19 December2026

RIVEXIS — Risk, Value, Execution, Analysis. Additive frontend candidate for `/decision-lab/review`, over the exact manual review models and separate history adapter. No change to existing financial formulas, protocol coverage, authentication, users, legacy journal, persistence or infrastructure. Additional expenditure INR0. Full V2.1 remains **PARTIAL**.

## Behavior and data ownership

Rules replay explicitly supplied scalar observations against versioned criteria. The form exposes metric/unit, breach operator, threshold, UTC window/expiry, age, confirmation, hysteresis and source identity. Missing, stale, incompatible and out-of-window states remain distinct. Output retains chronological sample states and local replay transitions. These transitions are not delivered notifications; the page provides no scheduled or continuous protection.

Outcome compares declared modeled and supplied actual metrics. Definition, unit, horizon and completeness must match before a difference is available. Amounts remain decimal strings and are evaluated by the shared exact models. Display retains tiny nonzero exact fractions rather than silently showing zero. Supplied actual data remain unverified; no actual-performance or attribution certification is made.

Blank forms contain no invented amounts, dates or observations. Explicit worked examples are manual, dated and labeled. Source-model defaults describe a manual scalar input, not a validated protocol oracle. Optional explanation stays in one collapsed disclosure; primary controls and results use16px text, theme variables, native cursor and responsive spacing. Successful review focuses the result heading. Narrow tables have keyboard access.

One module Worker owns at most one operation. Startup is bounded to10 seconds and each job to15 seconds; request and result messages are bounded to450000 and600000 UTF-8 bytes respectively. Edit, Clear, cancel, unmount and worker replacement invalidate pending work. Worker-instance/job-ID guards reject obsolete replies. A late Cancel reports completion honestly and retains the completed result/history. These timers bound local computation, not monitoring.

Reports and review history are loaded only by explicit file selection. Files must be nonempty JSON, at most200000 bytes, and valid UTF-8. Replay succeeds before replacing history. A file-read generation guard prevents Clear or unmount from restoring earlier private inputs. Existing history survives invalid or corrupted replacements. Downloads are private unencrypted JSON; nothing is automatically persisted or uploaded. Reload clears the session. Secure hashing failure disables evidence/history writes while pure calculation remains usable. See [history invariants](REVIEW_JOURNAL_CORE_20261219.md).

The new route is public manual computation, like the existing Decision Lab. It indexes no customer data and adds no account-private endpoint or database operation. The existing consent gateway and global policies apply. Existing Journal navigation and the local feature catalog gain one Review destination; no new top-level dashboard or duplicated financial chart is introduced.

## Validation and preserved failures

Fresh package440 and combined financial804 tests, readonly/negative SDK fixture, web typecheck and frontend AST233 pass. The66 focused browser checks pass across Chromium, Firefox and WebKit, including both themes at305/1440px. Compiled-Worker and full integration acceptance are tracked in the implementation checkpoint and release receipt; this document does not turn pending checks into passes.

Initial typecheck identified an overly broad modeled-source union; the example now declares its manual source class explicitly. First browser run exposed a real narrow-table keyboard-access issue; the region is now focusable and labeled. Ambiguous status locators were scoped to their exact intended message without changing assertions. The first missing-crypto fixture affected only the page realm; its Blob replacement correctly failed under existing CSP. The corrected fixture patches only its local same-origin Worker response, retaining CSP and testing the actual calculation. The subsequent56-pass/one-failure run sampled WebKit worker count before passive-effect cleanup; the test now waits within the unchanged assertion timeout for the same required zero count. Prior logs, contexts and traces are retained outside source. No assertion removal, retries, timeout increases, CSP/security waivers or production test data.

Standard commands: `npm run typecheck:web`, `npm run build:web`, `node --test packages/decision-lab/test/*.test.mjs`, `npm run test:defi`, `node node_modules/@playwright/test/cli.js test --config scripts/decision-lab/playwright.config.mts`, and compiled acceptance through `scripts/decision-lab/playwright.review-worker.config.mts` after the existing Worker build. The existing public standard CI adds the compiled review step; no paid runner, new cache/artifact upload, dependency or service.

## Release and rollback

Activate only after exact-candidate protected checks, cost preflight, compiled acceptance and review. Existing owner authorization covers validated frontend releases. Use the existing automatic deployment; do not duplicate it manually. Rollback is a normal protected revert of the additive review UI/core, preserving PR181 search, Vite security fixes, original authentication, users and all data. No migration or database restoration is involved.

Account synchronization, verified-source adapters, durable alerts/email, optimization, historical crisis, hedge and dependency workflows remain separate incomplete gates. No such capability is enabled by this manual interface, and no independent audit or legal assurance is claimed.
