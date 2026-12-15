# Local journal core — 15 December 2026

Implemented and locally verified private building block; no journal UI, persistence or activation. RIVEXIS — Risk, Value, Execution, Analysis.

`local-journal.mjs` reuses the five current manual Yield/Exit evaluators. It accepts only `RIVEXIS_MANUAL_EXTENDED_REPORT_V1`, exact version 1 and current model versions. Each imported report is recalculated, its input digest recomputed, and its complete serialized result, normalized economic inputs, provenance and notices compared to the newly generated report. Tampered results fail even when the input fingerprint matches. This checks consistency with the current model, never source authenticity or independent verification. A consistent hypothetical report remains hypothetical and unverified.

Returned snapshots are deeply frozen plain JSON with exact fractions. Imported text is never executed, arbitrary classes are not restored and saved verified flags confer no authority. Other existing formats are unsupported rather than reconstructed; legacy reports and financial models are unchanged.

`RIVEXIS_LOCAL_JOURNAL_V1` permits at most 20 revisions and 200000 UTF-8 bytes. Existing structural, depth, numeric and array limits also apply and may bind earlier. Import/export replays the entire bounded history sequentially. Economic changes create contiguous per-decision revisions while retaining old snapshots. Same-input retries, including equivalent decimal spellings, add no duplicate. Labels are immutable within a revision; a label-only retry is not an economic revision. Generation time is excluded from economic identity.

Append requires the caller's expected last revision. Conflicts and backward revision timestamps fail without changing the original history. Recording time is caller supplied, not a trusted clock or proof of creation. This is a pure conflict check, not an atomic cross-tab write, distributed lock, signed audit log or tamper-proof chain. No persistence, authentication, RLS, encryption, rules or actual-outcome verification is provided.

Mutable inputs are copied before hashing awaits. Invalid JSON, oversized UTF-8, prototype keys/accessors, unsupported models/classifications and hashing failures fail closed. No partial import is returned. No network, storage, logging, new dependency or additional expense is introduced.

Next UI/storage acceptance must include explicit import/opt-in, bounded cancellable work, download fallback, honest storage failures and account-switch/sign-out isolation before activation. No account persistence adapter is present in this slice.

Fresh validation: 11 focused journal cases, 406 full package and 770 financial tests passed. Tests cover all five replays, altered results/provenance/hashes, unsupported versions, UTF-8/depth limits, immutable revisions, idempotency, conflicts, backdating, corrupted histories, inert labels, asynchronous ownership and capacity. No new financial formula was introduced. Remote checks and production approval remain separate gates.

Accompanying CSV copy cleanup removes its decorative eyebrow, scattered hints and blanket footer. Necessary limits, conventions, precision and privacy remain in closed “Assumptions and data”; sources, timestamps, units, gaps, unavailable states and exact reports are preserved. Scoped 14px details and 96px mobile bottom clearance preserve the existing palette/fonts/logo/cursor. All 63 return-research tests passed across Chromium, Firefox and WebKit: offline/no-upload/no-storage, real export hashes, invalidation, malicious CSV, both themes, accessibility and desktop/mobile including 305px clearance. Host Browser preview observed exact synthetic results, 320px viewport/305px document with no overflow or control overlap; its blocked-upstream banner is an isolated fixture, not a production outage.

Rollback after a future authorized release: protected revert of these new exports/files/test registration and scoped CSV presentation changes. No data restore, migration, auth or infrastructure action is needed. PR175 remains independently active at b2345320102594dd45cc805158cc840ccfa18ed2.
