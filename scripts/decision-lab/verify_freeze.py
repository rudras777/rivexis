"""Reject any change to frozen tracked production files in the V2.1 baseline."""
import subprocess
import sys

BASELINE = "39ccf14f7ba371debf7b8fd65687de93313479a9"
allowed = ("packages/decision-lab/", "docs/decision-lab/", "scripts/decision-lab/",
           "apps/web/app/decision-lab/", "apps/web/components/decision-lab/",
           "apps/web/components/landing/", "apps/web/components/feature-search/")
registration = ("supabase/functions/rivexis-api/defi-decision-lab.test.mjs",
                ".github/workflows/decision-lab.yml", ".github/workflows/landing.yml",
                "apps/web/e2e/landing-decision.spec.ts", "apps/web/e2e/feature-search.spec.ts", "apps/web/lib/landing-example.mjs",
                "apps/web/lib/landing-example.d.mts", "apps/web/lib/landing-example.test.mjs")
# Owner explicitly approved this single test-only exception on 7 December 2026.
# Pin the entire reviewed blob; this is not permission for other existing edits.
approved_test = "apps/web/e2e/institutional-completion.spec.ts"
approved_test_blob = "6034fd0e445ea46daa2c2d686fa5c40fac311b35"
# Owner explicitly requested global consent implementation and deployment on
# 7 December 2026. Exact files/blobs only; other original-product edits still fail.
approved_cookie = {'.github/workflows/ci.yml': 'e1fe18cfa41902af892e2a8919b8514efb7dc05c', 'apps/web/app/layout.tsx': 'fa2199ceb1b2c4473655622ac986703e8d65aade', 'apps/web/components/ExchangeChart.tsx': 'cabc82933b3dc166e1f0d2ba710d15ccd0a4d732', 'apps/web/e2e/browser-test.ts': '3f8944e67275aa3ffb63f33d708768749e4cc67d', 'apps/web/playwright.config.ts': 'd19e5fd5b76f4dcbfd3df9f72f4fc92b5a7317a2', 'apps/web/playwright.worker-public.config.ts': '9ea89aacd4c4a732c5bd01de71f2329157e7fc90', 'apps/web/app/cookies/page.tsx': '4b6c0e6a44e8ddbb5a25721d09baf71663c47b5e', 'apps/web/app/privacy/page.tsx': '0b46081b13596ec53f2faf76fc594cd4203bfe3f', 'apps/web/components/CookieConsent.tsx': '1cbe19c94d529271960a1656ab72d0ee9fcb7d46', 'apps/web/components/cookie-consent.module.css': '46753c01d402370f2032d6d653d2cbd41de87777', 'apps/web/e2e/consent-state.ts': '0b9bf8ecbe5c3bb0b26de1a59577db4ae17d6f0d', 'apps/web/e2e/cookie-consent.spec.ts': '304ed97d0b9045e6bf3ff59d91abccf26846eaa6', 'apps/web/lib/cookie-consent.d.mts': '9a1f41b7ab7ee8f4cc594162c485f8b3d4cbaa76', 'apps/web/lib/cookie-consent.mjs': '225481f0ad882c542becd78262fcc04df9171ff8', 'apps/web/lib/cookie-consent.test.mjs': '1dfd8b63078be389fcc0296cba179d3fca31eb37', 'docs/adr/COOKIE_CONSENT_20261207.md': 'bf28116d695599b551153814166b5bd994f914fe', 'apps/web/playwright.compatibility.config.ts': '271781dfd4c99bcff89adb161be50dded93a7de2'}
# Owner explicitly requested the landing redesign and global consent timing/footer
# changes on 15 December 2026, with validated live releases requested on
# 18 December. Includes the required Vite critical-advisory patch only.
# Exact original-file blobs only; no broader thaw.
approved_landing = {'apps/web/app/page.tsx': '4cd10eb20c93d277ac5462130cbc5938b4291392', 'apps/web/app/cookies/page.tsx': '0b5930849a46f239a58dcbd11df433e6ce291c95', 'apps/web/components/Home.tsx': '3cab135a9a66fd0f04843ba19603a1e937cb611f', 'apps/web/components/CookieConsent.tsx': 'b2d46e5422ae6fac06dd8565413678ba97cbe5d9', 'apps/web/components/cookie-consent.module.css': 'b234c464dc5b47621c51096031d1bc6a5cf9f3f0', 'apps/web/e2e/cookie-consent.spec.ts': '4c7c10def0a3029993fdf922d00904a75948b6dc', 'apps/web/e2e/entry-experience.spec.ts': 'ba11de676e5aff633c6f2230ae88c0d42e02bccc', 'apps/web/components/PublicNav.tsx': 'db4b5887f694960b5f163513839ddfc1f349ddda', 'apps/web/scripts/build-worker.mjs': '5e7e212c0fee385386e183b15ae44a3a217d9ae6', 'apps/web/package.json': '0ec1fc4c6e3fb43a342d25746c96204150cf662a', 'package-lock.json': 'c8e8812b74d46650c0fbf2e39ed0cc8b753a1f55', 'package.json': 'a4d22aa145b5e25a9ee5c37bfb1996e50894dca4'}
# Exact landing regression fixtures: replacement charts/header selectors and accepted
# consent dated to each financial test clock; financial assertions remain intact.
approved_landing.update({'apps/web/e2e/blockchain-background.spec.ts': '0ad4c0b9d130f8dc308b222080e56137f93bd9d3', 'apps/web/e2e/bounded-monitor-lifecycle.spec.ts': '135316a492e594aa773f97d44152b0862ccca3f8', 'apps/web/e2e/institutional-completion.spec.ts': 'fda144c985b3f83bff94422d86530d96d7fcc384', 'apps/web/e2e/overview-evidence.spec.ts': 'cd4a343d88c62ef415f0ecb501523b8b1503b8bd', 'apps/web/e2e/public-entry-loading.spec.ts': '5527e9a3a560b520cd2bec3a2df67b726a67ba5f', 'apps/web/e2e/workspace-connectivity.spec.ts': '386cdd0516589b72f974468541cd8e4bdf82fcda'})

# Owner19December requested public and signed-in feature search. Header registration
# only; exact reviewed blobs. No authentication/session/API or finance changes.
approved_landing.update({'apps/web/components/PublicNav.tsx': 'ba7bc499f11bbad9a41ccf63862824f5325e5ebe', 'apps/web/components/AppShell.tsx': 'c60a4e70b315d28b9b2e2a85a82ac7027e666d05'})

changes = subprocess.check_output(["git", "diff", "--name-status", BASELINE], text=True).splitlines()
errors = []
approved = 0
cookie_approved = set()
landing_approved = set()
for line in changes:
    status, path = line.split("\t", 1)
    if status in ("M", "A") and path in approved_landing:
        actual = subprocess.check_output(["git", "hash-object", f"--path={path}", path], text=True).strip()
        if actual == approved_landing[path]:
            landing_approved.add(path)
            continue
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
errors.extend(path for path in paths if not path.startswith(allowed) and path not in registration and path not in cookie_approved and path not in landing_approved)
if errors:
    print("Frozen-product boundary FAILED:", *errors, sep="\n")
    sys.exit(1)
print(f"Frozen-product boundary PASS: no unapproved original-product changes; "
      f"{approved} exact owner-approved test-only exception; {len(cookie_approved)} exact cookie exceptions; {len(landing_approved)} exact landing exceptions; {len(paths)} scoped additions.")
