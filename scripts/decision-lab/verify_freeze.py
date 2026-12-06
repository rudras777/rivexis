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
changes = subprocess.check_output(["git", "diff", "--name-status", BASELINE], text=True).splitlines()
errors = []
approved = 0
for line in changes:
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
errors.extend(path for path in paths if not path.startswith(allowed) and path not in registration)
if errors:
    print("Frozen-product boundary FAILED:", *errors, sep="\n")
    sys.exit(1)
print(f"Frozen-product boundary PASS: zero modified/deleted original production files; "
      f"{approved} exact owner-approved test-only exception; {len(paths)} scoped additions.")
