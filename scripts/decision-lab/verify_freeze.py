"""Reject any change to frozen tracked production files in the V2.1 baseline."""
import subprocess
import sys

BASELINE = "39ccf14f7ba371debf7b8fd65687de93313479a9"
allowed = ("packages/decision-lab/", "docs/decision-lab/", "scripts/decision-lab/",
           "apps/web/app/decision-lab/", "apps/web/components/decision-lab/")
registration = ("supabase/functions/rivexis-api/defi-decision-lab.test.mjs",
                ".github/workflows/decision-lab.yml")
changes = subprocess.check_output(["git", "diff", "--name-status", BASELINE], text=True).splitlines()
errors = [line for line in changes if not line.startswith("A\t")]
new = subprocess.check_output(["git", "ls-files", "--others", "--exclude-standard"], text=True).splitlines()
paths = [line.split("\t", 1)[1] for line in changes if line.startswith("A\t")] + new
errors.extend(path for path in paths if not path.startswith(allowed) and path not in registration)
if errors:
    print("Frozen-product boundary FAILED:", *errors, sep="\n")
    sys.exit(1)
print(f"Frozen-product boundary PASS: zero modified/deleted baseline files; {len(paths)} scoped additions.")
