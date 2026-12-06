# Account entry layout

6 December 2026: presentation follow-up to Google sign-in. The shared AuthFrame uses an open form column and a decorative desktop panel made from the existing Rivexis Ethereum artwork. Below 900px the panel is hidden. Existing wordmark geometry, metallic X texture, theme tokens, Geist typography, authentication handlers, destination handling and service-status disclosures remain intact.

Google entry is visually separated from email credentials by a labelled divider. Recovery is beside the password label; account creation and verification links have separate footer rows. The Google privacy disclosure remains available before handoff. No consent, scopes, credential, database or backend behavior changes.

The standard Google G is vendored unchanged from https://developers.google.com/static/identity/images/g-logo.png, linked by the official [Google sign-in branding guide](https://developers.google.com/identity/branding-guidelines). Its colors and aspect ratio are preserved, with the dark outlined sign-in treatment. Google branding remains Google's trademark; it is not a Rivexis asset. No new service, external runtime image request, package or subscription is introduced.

Validate account forms, show/hide password, Google fallback/privacy/destination handling, service warnings, keyboard access and responsive layouts. Fixture screenshots explicitly distinguish healthy mocked health from outages. Release through the existing protected frontend workflow; rollback with a protected revert of this presentation change. Keep PR150's working Google authentication and its backend configuration.
