# Dependency security correction - 4 December 2026

PR144's initial web gate correctly rejected a high-severity transitive WebSocket advisory. The same graph also contained a moderate minifier advisory. This correction pins only the two existing transitive packages; it does not upgrade viem, Cloudflare tooling, React, Next, protocol adapters or any direct application dependency.

| Existing package | Previous | Patched | Official advisory |
|---|---|---|---|
| ws | 8.21.0 | 8.23.0 | [GHSA-37g9-w4hg-h9qr](https://github.com/websockets/ws/security/advisories/GHSA-37g9-w4hg-h9qr) |
| terser | 5.51.2 | 5.51.3 | [GHSA-6jpm-p5cq-9q44](https://github.com/terser/terser/security/advisories/GHSA-6jpm-p5cq-9q44) |

The official advisories identify these patched versions. ws bounds automatic pong buffering; terser corrects input source-map content inclusion. No application exploit or production compromise is inferred.

## Exact graph boundary

Two exact root overrides are added while retaining every existing override. Only the version, resolved URL and integrity fields of `node_modules/ws` and `node_modules/terser` change in the lock. All377 package locations, direct package versions and remaining dependency records are preserved. The root application version and workspace manifests are unchanged. No audit exception, severity threshold or CI protection is changed.

The host npm11.13.0 attempted unrelated security-package downgrades during a targeted update. A graph assertion rejected that result and the task-owned lock attempt was discarded. The repository's already-pinned npm11.21.2 produced the two-record update. A clean install with that version confirms actual installed ws8.23.0 and terser5.51.3; a cached install alone was not accepted as installation evidence.

For this correction, use `npx --yes npm@11.21.2 ci` to reproduce the lock. Do not regenerate the entire graph or downgrade existing security overrides to accommodate an older package manager. See the existing [SBOM guidance](DEPENDENCY_SBOM_20261105.md).

## Validation and release boundary

Local full npm audit reports zero known findings and the unchanged audit gate passes. The29 audit-gate regressions and329 canonical financial tests pass. Fresh TypeScript,184-file frontend AST/lint and Next production build pass after the clean install. Exact-head Worker, compiled public documents, full browser compatibility, protected checks and automated review results are recorded separately in PR144 and the delivery evidence; this note does not predeclare their outcome.

No auth flow, wallet method, financial formula, API, database, RLS, deployment configuration, email, Cron or production resource is changed. This is a compatible dependency security correction required to release the presentation work, not a backend redevelopment. No deployment or merge is authorized by this document.

## Rollback

Prefer reverting the presentation files while retaining these dependency pins if an approved UI release needs rollback. Reverting the security commit also restores known vulnerable versions and must not be the default rollback. A protected rollback PR must preserve the patched graph, rebuild and pass the same required checks before any specifically approved deployment. No database or API rollback is required.
