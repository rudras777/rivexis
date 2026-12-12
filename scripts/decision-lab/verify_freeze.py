"""Reject any change to frozen tracked production files in the V2.1 baseline."""
import subprocess
import sys

BASELINE = "39ccf14f7ba371debf7b8fd65687de93313479a9"
allowed = ("packages/decision-lab/", "docs/decision-lab/", "scripts/decision-lab/",
           "apps/web/app/decision-lab/", "apps/web/components/decision-lab/")
registration = ("supabase/functions/rivexis-api/defi-decision-lab.test.mjs",
                ".github/workflows/decision-lab.yml")
# Owner explicitly approved this single test-only exception on 7 December 2026.
# Pin the entire reviewed blob; this is not permission for other existing edits.
approved_test = "apps/web/e2e/institutional-completion.spec.ts"
approved_test_blob = "6034fd0e445ea46daa2c2d686fa5c40fac311b35"
# Owner explicitly requested global consent implementation and deployment on
# 7 December 2026. Exact files/blobs only; other original-product edits still fail.
approved_cookie = {'.github/workflows/ci.yml': 'e1fe18cfa41902af892e2a8919b8514efb7dc05c', 'apps/web/app/layout.tsx': 'fa2199ceb1b2c4473655622ac986703e8d65aade', 'apps/web/components/ExchangeChart.tsx': 'cabc82933b3dc166e1f0d2ba710d15ccd0a4d732', 'apps/web/e2e/browser-test.ts': '3f8944e67275aa3ffb63f33d708768749e4cc67d', 'apps/web/playwright.config.ts': 'd19e5fd5b76f4dcbfd3df9f72f4fc92b5a7317a2', 'apps/web/playwright.worker-public.config.ts': '9ea89aacd4c4a732c5bd01de71f2329157e7fc90', 'apps/web/app/cookies/page.tsx': '4b6c0e6a44e8ddbb5a25721d09baf71663c47b5e', 'apps/web/app/privacy/page.tsx': '0b46081b13596ec53f2faf76fc594cd4203bfe3f', 'apps/web/components/CookieConsent.tsx': '1cbe19c94d529271960a1656ab72d0ee9fcb7d46', 'apps/web/components/cookie-consent.module.css': '46753c01d402370f2032d6d653d2cbd41de87777', 'apps/web/e2e/consent-state.ts': '0b9bf8ecbe5c3bb0b26de1a59577db4ae17d6f0d', 'apps/web/e2e/cookie-consent.spec.ts': '304ed97d0b9045e6bf3ff59d91abccf26846eaa6', 'apps/web/lib/cookie-consent.d.mts': '9a1f41b7ab7ee8f4cc594162c485f8b3d4cbaa76', 'apps/web/lib/cookie-consent.mjs': '225481f0ad882c542becd78262fcc04df9171ff8', 'apps/web/lib/cookie-consent.test.mjs': '1dfd8b63078be389fcc0296cba179d3fca31eb37', 'docs/adr/COOKIE_CONSENT_20261207.md': 'bf28116d695599b551153814166b5bd994f914fe', 'apps/web/playwright.compatibility.config.ts': '271781dfd4c99bcff89adb161be50dded93a7de2'}
changes = subprocess.check_output(["git", "diff", "--name-status", BASELINE], text=True).splitlines()
errors = []
approved = 0
cookie_approved = set()
for line in changes:
    status, path = line.split("\t", 1)
    if status in ("M", "A") and path in approved_cookie:
        actual = subprocess.check_output(["git", "hash-object", f"--path={path}", path], text=True).strip()
        if actual == approved_cookie[path]:
            cookie_approved.add(path)
            continue
    if line == f"M\t{approved_test}":
        actual = subprocess.check_output(
            ["git", "hash-object", f"--path={approved_test}", approved_test], text=True).strip()
        if actual == approved_test_blob:
            approved += 1
            continue
    if not line.startswith("A\t"):
        errors.append(line)
new = subprocess.check_output(["git", "ls-files", "--others", "--exclude-standard"], text=True).splitlines()
paths = [line.split("\t", 1)[1] for line in changes if line.startswith("A\t")] + new
errors.extend(path for path in paths if not path.startswith(allowed) and path not in registration and path not in cookie_approved)
if errors:
    print("Frozen-product boundary FAILED:", *errors, sep="\n")
    sys.exit(1)
print(f"Frozen-product boundary PASS: no unapproved original-product changes; "
      f"{approved} exact owner-approved test-only exception; {len(cookie_approved)} exact cookie exceptions; {len(paths)} scoped additions.")
