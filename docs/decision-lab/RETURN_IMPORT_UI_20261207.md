# Local return-file research workflow - 7 December 2026

RIVEXIS — Risk, Value, Execution, Analysis.

Implemented candidate, not yet fully verified/deployed/active. `/decision-lab/returns` is an isolated guest worksheet for supplied CSV simple returns. Adds one link in the already additive Decision Lab header; original baseline navigation, logo, theme, fonts, authentication, financial kernels, infrastructure and customer data remain frozen. Depends on private library PR162/163/164; none of these portfolio research additions is activated by the prior comparison release approval.

## Behavior and containment

Economic conventions start incomplete: fixed period and return definition must be declared. Valuation currency and common-interval intersection are visible controls. The synthetic example is loaded only by explicit action and is labelled invented test returns, not history. The single file chooser accepts a selected .csv up to1MiB; file bytes, not filename/URL contents, are read locally only when the user analyzes. Filenames/labels render as plain React text. Nothing uploads, saves, fetches market data or executes a formula.

The new byte adapter copies only the supplied Uint8Array view and uses fatal UTF-8 decoding with BOM preservation for the existing parser's explicit cleaning report. Invalid/empty/oversized/UTF16/overlong/surrogate encodings reject; no guessing or replacement decoding. File size is checked before and after reading. Existing16asset/256rows perasset/1024total/text/cell/precision bounds and strict CSV/alignment validation remain. See RETURN_CSV_20261207.md and ALIGNED_RETURNS_20261207.md.

Results retain source declarations, date range, common periods, frequency, input/dropped/gap coverage, exact mean/sample variance and contiguous cumulative returns. Gaps make full-window linking unavailable; insufficient samples/zero variance remain undefined. Covariance is available in an accessible bounded scroll region; no page-wide overflow is intended. No annualization, price conversion, risk-free/benchmark model, portfolio NAV, actual performance, optimizer or recommendation is inferred. Display rounds12places with an explicit tiny-nonzero indicator; JSON retains fractions.

Every edit/clear/file change invalidates previous result and export. Revision checks discard late file reads and hashes after edits/unmount. Native file/form submission is disabled until hydration; local event handlers prevent server submission. The same existing scoped styles, theme/brand and root auto-scrolling boundary apply. Pending functions are bounded local actions, not continuous monitoring.

## Evidence

JSON exports contain a local SHA256 of the exact owned byte snapshot and a second SHA256 envelope binding that digest, normalized interpreted return request, format and import report. Generation time remains outside the digest. Inputs are copied before asynchronous hashing; mutable caller buffers cannot alter the captured file. The report is deeply immutable and retains unverified source classification. Hashes do not establish source truth, rights, ownership, signature or audit. Export is announced as requested; actual file completion requires observation. Files contain private unencrypted data.

## Validation status and retained failures

The new byte/evidence layer passes14local unit/boundary tests including independent Node crypto, BOM/CRLF identity, interpretation changes and byte-view isolation. All319package tests pass. Strict web typecheck and AST checks pass. New browser cases cover actual file import, malformed/oversized/UTF8/formula files, inert markup, exact finance goldens, stale read/export cancellation, independent downloaded JSON hashes, offline/no transmission/no storage, hydration/keyboard and320/1440px/themes/axe. These browser cases are written but not yet reported as passed here.

Initial byte tests were11pass/1fail because Git's Windows checkout converted the sample fixture to CRLF while the embedded example intentionally used LF. The fixture consistency test now explicitly compares the declared normalized LF sample; separate CRLF/BOM tests retain different byte identities. No financial or byte digest assertion was removed. An attempted canonical local production build in the extra worktree failed because its node_modules junction resolves outside Turbopack's hermetic root. Existing Next documentation confirms this restriction. No config/experimental-root/dependency change was made; build/browser verification will use the existing dependency-owning checkout, plus clean remote CI. Both initial failures remain failures, not passes.

Additional spending INR0; no install or purchased service. Full mandate/Phase8 remain PARTIAL. Production merge/deployment requires the separate concrete release approval after all checks and visual QA. Rollback is a protected revert of this isolated route/link/file-evidence slice, retaining active manual balance-sheet/Pre-Trade/Reverse Risk/comparison and unused numerical libraries; no database/data/credential/DNS/wallet operation.
