#!/usr/bin/env bash
# deploy-rules.sh: publish firestore.rules to a Firebase project, and print the file's fingerprint.
#
# Usage (from the LedgerFS folder):  scripts/deploy-rules.sh <project-id>
#
# Compare the printed fingerprint with the one for the repo's file (the file's SHA-256 on GitHub's
# version is the same as on a fresh download). If they match, the live rules are the repo's rules.
set -euo pipefail

PROJECT_ID="${1:-}"
[ -n "$PROJECT_ID" ] || { echo 'usage: scripts/deploy-rules.sh <project-id>' >&2; exit 1; }
[ -f firestore.rules ] && [ -f firebase.json ] || { echo 'run this from the LedgerFS folder' >&2; exit 1; }

echo "Fingerprint of firestore.rules (compare with the repo's copy):"
shasum -a 256 firestore.rules
echo
firebase deploy --only firestore:rules --project "$PROJECT_ID"
echo
echo "Check the Rules tab: https://console.firebase.google.com/project/$PROJECT_ID/firestore/databases/-default-/security/rules"
