# Google sign-in through the existing session boundary

Date: 2026-12-06. Status: implemented for review; inactive in production.

The existing Supabase Edge API owns Rivexis's HttpOnly session cookie and server-verified identity. Google sign-in must use that same boundary, account bridge and tenant authorization. Email/password and recovery retain their current paths. No database migration, new service or package is needed.

`POST /api/v1/auth/google/start` requires the exact allowlisted first-party origin through the existing BFF. The pinned Supabase SDK generates PKCE, with an isolated storage adapter. `persistSession:true` is required for the SDK to use that adapter; it does not enable browser storage. At launch the adapter holds only the verifier. A dedicated server-side HMAC secret authenticates a five-minute `__Host-` HttpOnly, Secure, SameSite=Lax cookie containing the verifier, nonce, origin, expiry and allowlisted return path. A later launch replaces the earlier flow; users retry from the newest tab.

Google returns through Supabase to the BFF callback. The callback checks the signed cookie, nonce, expiry and origin before exchanging a single-use Supabase code. It verifies identity with `getUser`, requires confirmed email and matching user ID, then calls the existing account bridge before issuing the existing session cookie with a new CSRF token. Provider tokens are discarded. No manual email-based account merge or membership grant is introduced. Existing Supabase identity linking policy remains authoritative and must be checked during activation, including an existing email user's UID and workspace ownership.

The callback redirects immediately to a clean first-party URL with no body, no-store and no-referrer headers. Failure/cancellation clears the transient cookie and returns generic login feedback. Existing sessions cannot be replaced by this flow. The BFF preserves both Set-Cookie headers. One-use/replay protection at exchange belongs to Supabase's PKCE endpoint, with the browser nonce/verifier binding checked first.

Activation requires the runbook's Google provider configuration, redirect allowlist and a separately generated server-only signing secret, followed by end-to-end acceptance. The status endpoint only exposes the explicit activation gate; it does not claim provider health. Until activated the entry is hidden and requests fail closed. No authentication email is sent by this integration.

Rollback: set `RIVEXIS_GOOGLE_AUTH_ENABLED=false` first; the entry disappears on the next login page load and launches/callbacks fail closed. Keep email login enabled. Revert the reviewed source commit and redeploy the previously verified API/frontend if needed; no data repair is required. Disabling Google must not delete existing Google identities or users.

References: [Supabase Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow).
