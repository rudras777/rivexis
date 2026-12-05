# Google sign-in activation

2026-12-06: source prepared for review, not deployed or active. Owner dashboard inspection reached MFA; provider readiness is unverified. Do not expose an active button based on this document alone.

## Configuration and authorization

Use the existing Supabase project `ivszvufdonfgwjpfgwii` and existing Rivexis infrastructure. Google sign-in is separate from Gmail API access and requires only OpenID/email/profile, never Gmail, Drive, offline access or Google refresh-token scopes.

1. Inspect an existing authorized Google Cloud project and OAuth Web application before creating anything. Configure branding, audience and test/publishing status in Google Auth Platform. Creating credentials or enabling a new provider is a separate owner-approved action. Do not purchase services or request secrets in chat.
2. Google authorized JavaScript origin: `https://rivexis.rvea.info` (add the original Worker hostname only if intentionally supported). Google authorized redirect URI: `https://ivszvufdonfgwjpfgwii.supabase.co/auth/v1/callback`. Keep nonce checks and email verification checks enabled.
3. Put the OAuth client ID/secret directly into the Supabase Google provider's secure configuration. Do not put them in frontend variables, source, screenshots or logs.
4. Supabase redirect allowlist must accept the Rivexis callback `https://rivexis.rvea.info/api/v1/auth/google/callback?state=<nonce>` and, if supported, the corresponding original Worker callback. Verify exact query/glob matching in an isolated acceptance flow. Do not add broad wildcard domains. Preserve all email verification/recovery redirect entries and the Site URL.
5. Generate a dedicated random signing secret of at least 32 bytes directly into `RIVEXIS_GOOGLE_COOKIE_SECRET` in existing Edge secrets, without printing it. Leave `RIVEXIS_GOOGLE_AUTH_ENABLED` absent/false. This HMAC secret authenticates the transient cookie; it is not the Google OAuth secret. Deploy only the specifically approved reviewed API package, with rollback artifact retained.
6. After configuration is reviewed and activation is approved, set `RIVEXIS_GOOGLE_AUTH_ENABLED=true`. The frontend reads `/api/v1/auth/google/status`; no public build flag or client secret is needed. This flag means configured activation, not real-time provider availability. Provider failures retain the email option and show retry feedback.

## Acceptance before declaring active

Use an authorized isolated account and browser, never production customer fixtures. Complete Google consent and return to a clean Rivexis URL. Confirm HttpOnly session, working CSRF-protected operation, logout, refresh and exact intended destination. Verify existing email user's Google sign-in retains the same Supabase UID, reports, workspaces and authorization under the project's linking policy. An unverified/mismatched identity must not obtain a session; do not manually merge identities by email. Check cancellation, denied consent, expired/overlapping flow, reused code, provider outage and cross-tenant denial. Test both supported hostnames with a fresh flow per hostname. Existing email login, verification and recovery must still work; this feature does not repair or certify inbox delivery.

## Costs and rollback

No service was purchased. This adds two Edge requests per completed login plus an optional status request per login/signup mount and normal Supabase Auth usage; no durable worker, paid market data or email send is introduced. Existing plan quotas and Google project policy must be checked at activation; no fixed monthly bill is promised. Google branding verification and public audience availability can require owner work.

Disable `RIVEXIS_GOOGLE_AUTH_ENABLED` to stop new flows, then revert the reviewed commit/API package if needed. Retain Google-created users and identities. See [the decision and cookie contract](adr/0005-google-pkce-session-handoff.md).

Repository privacy is a separate task: owner selected keeping the public repository until GitHub Pro supports retaining protected branches. Do not remove the six enforced checks to make it private. Cloudflare and Codex GitHub Apps are installed; confirm their private repository access after a future approved plan/visibility change.
