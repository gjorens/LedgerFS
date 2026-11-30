#!/usr/bin/env bash
# new-instance.sh: give this copy of LedgerFS its own Firebase project and database.
#
# Usage (run from the LedgerFS folder, the one that contains index.html):
#   scripts/new-instance.sh <project-id> "<Display name>" [region]
#   GOOGLE_CLIENT_ID=... scripts/new-instance.sh <project-id> "<Display name>"   (second run, after the console steps)
#
#   project-id  6-30 characters: lowercase letters, digits, hyphens; must be unique across all of Firebase
#               (for example: smith-ledgerfs)
#   region      Firestore location. Default northamerica-northeast2 (Toronto). It cannot be changed later.
#
# Automated here:  tools check, Firebase project, Firestore database, web app, web config written into
#                  index.html, .firebaserc, security rules deployed.
# Done by hand in the Firebase console (see docs/ROLLOUT.md): turn on Google sign-in and copy its Web
#                  client ID, add your GitHub Pages domain to Authorized domains, two-step verification.
#
# Safe to run again: existing project, database and web app are reused. index.html is backed up first.
set -euo pipefail

PROJECT_ID="${1:-}"
NAME="${2:-}"
REGION="${3:-northamerica-northeast2}"

say() { echo; echo "== $*"; }
die() { echo; echo "STOP: $*" >&2; exit 1; }

[ -n "$PROJECT_ID" ] && [ -n "$NAME" ] || die 'usage: scripts/new-instance.sh <project-id> "<Display name>" [region]'
[[ "$PROJECT_ID" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || die "project id '$PROJECT_ID' must be 6-30 characters: lowercase letters, digits or hyphens, starting with a letter"
[ -f index.html ] && [ -f firestore.rules ] && [ -f firebase.json ] || die 'run this from the LedgerFS folder (the one that contains index.html and firebase.json)'

# ---- 1. tools and sign-in -------------------------------------------------------
say "Checking the tools"
command -v node >/dev/null     || die 'Node.js is not installed. Install the LTS version from nodejs.org, then reopen Terminal.'
command -v firebase >/dev/null || die 'Firebase tools are not installed. Run: npm install -g firebase-tools   (see docs/ROLLOUT.md, "Install the tools")'
command -v gcloud >/dev/null   || die 'Google Cloud CLI (gcloud) is not installed. Install it from https://cloud.google.com/sdk/docs/install then reopen Terminal.'
command -v python3 >/dev/null  || die 'python3 is needed. Run: xcode-select --install'
firebase login:list 2>/dev/null | grep -q '@' || die 'Not signed in to Firebase. Run: firebase login   (use the Google account that will own this project)'
gcloud auth list --filter=status:ACTIVE --format='value(account)' 2>/dev/null | grep -q '@' || die 'Not signed in to Google Cloud. Run: gcloud auth login   (the same account)'
echo "Firebase and Google Cloud sign-in: OK"

# ---- 2. project -----------------------------------------------------------------
say "Firebase project $PROJECT_ID"
if firebase projects:list 2>/dev/null | grep -qw "$PROJECT_ID"; then
  echo "Project exists; using it."
else
  firebase projects:create "$PROJECT_ID" --display-name "$NAME" \
    || die "could not create $PROJECT_ID. The id may already be taken; choose another and run again."
fi

# ---- 3. Firestore database --------------------------------------------------------
say "Firestore database ($REGION)"
gcloud services enable firestore.googleapis.com --project="$PROJECT_ID" >/dev/null
if gcloud firestore databases describe --project="$PROJECT_ID" --database='(default)' >/dev/null 2>&1; then
  echo "Database exists; leaving its region as it is."
else
  gcloud firestore databases create --project="$PROJECT_ID" --location="$REGION" --type=firestore-native \
    || die 'could not create the database. If Google asks for billing or payment details, stop there: do not enter them. Tell the owner (docs/ROLLOUT.md, "If something stops").'
fi

# ---- 4. web app and its config ----------------------------------------------------
say "Web app"
APP_ID=$(firebase apps:list WEB --project="$PROJECT_ID" 2>/dev/null | grep -o '1:[0-9]*:web:[a-f0-9]*' | head -1 || true)
if [ -z "$APP_ID" ]; then
  firebase apps:create WEB "LedgerFS" --project="$PROJECT_ID" >/tmp/lfs-app.txt 2>&1 || { cat /tmp/lfs-app.txt; die 'could not create the web app'; }
  APP_ID=$(grep -o '1:[0-9]*:web:[a-f0-9]*' /tmp/lfs-app.txt | head -1 || true)
fi
[ -n "$APP_ID" ] || die 'could not find the web app id (run: firebase apps:list WEB --project '"$PROJECT_ID"')'
echo "Web app: $APP_ID"

firebase apps:sdkconfig WEB "$APP_ID" --project="$PROJECT_ID" >/tmp/lfs-config.txt 2>&1 || { cat /tmp/lfs-config.txt; die 'could not read the web config'; }

# Read the six config values from whatever format the CLI printed them in.
CONFIG_JSON=$(python3 - /tmp/lfs-config.txt <<'PY'
import json, re, sys
text = open(sys.argv[1], encoding='utf8').read()
out = {}
for key in ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId']:
    m = re.search(r'["\']?%s["\']?\s*:\s*["\']([^"\']+)["\']' % key, text)
    if not m:
        sys.exit('could not find ' + key + ' in the config output')
    out[key] = m.group(1)
print(json.dumps(out))
PY
) || die 'could not read the config values (see /tmp/lfs-config.txt)'

# ---- 5. Google client ID (only after the console step) -------------------------
say "Google sign-in client ID"
GCID="${GOOGLE_CLIENT_ID:-}"
if [ -z "$GCID" ]; then
  echo "Do this first, in the browser (it cannot be automated):"
  echo "  1. Open https://console.firebase.google.com/project/$PROJECT_ID/authentication/providers"
  echo "  2. Click Google, switch it on, choose a support email, then Save."
  echo "  3. Open the Google row again and copy the 'Web SDK configuration' > 'Web client ID'."
  echo "     It ends in .apps.googleusercontent.com"
  read -r -p "Paste the Web client ID now (or press Enter to skip for now): " GCID || true
fi
if [ -z "$GCID" ]; then
  echo "Skipped. Google sign-in will not work until you run this script again with GOOGLE_CLIENT_ID set."
fi

# ---- 6. write the config into index.html ---------------------------------------
say "Writing the config into index.html"
cp index.html /tmp/index.before-rollout.html
echo "Backup of the old index.html: /tmp/index.before-rollout.html"
python3 - "$CONFIG_JSON" "$GCID" <<'PY'
import json, re, sys
cfg = json.loads(sys.argv[1])
gcid = sys.argv[2]
path = 'index.html'
src = open(path, encoding='utf8').read()

def sub_once(pattern, replacement, text, label):
    new, n = re.subn(pattern, lambda m: replacement, text, count=1, flags=re.M)
    if n != 1:
        sys.exit('could not find the ' + label + ' line in index.html')
    return new

fb = ("const FB_CONFIG = { apiKey:'%(apiKey)s', authDomain:'%(authDomain)s', projectId:'%(projectId)s', "
      "storageBucket:'%(storageBucket)s', messagingSenderId:'%(messagingSenderId)s', appId:'%(appId)s' };") % cfg
src = sub_once(r'^const FB_CONFIG = \{.*\};$', fb, src, 'FB_CONFIG')
if gcid:
    src = sub_once(r"^const FB_GOOGLE_CLIENT_ID = '[^']*';$", "const FB_GOOGLE_CLIENT_ID = '%s';" % gcid, src, 'FB_GOOGLE_CLIENT_ID')
open(path, 'w', encoding='utf8').write(src)
print('index.html updated for project ' + cfg['projectId'])
PY

printf '{\n  "projects": {\n    "default": "%s"\n  }\n}\n' "$PROJECT_ID" > .firebaserc
echo ".firebaserc set to $PROJECT_ID"

# ---- 7. security rules -------------------------------------------------------------
say "Deploying the security rules"
firebase deploy --only firestore:rules --project "$PROJECT_ID" \
  || die 'the rules did not deploy. Read the message above; nothing else has been changed in Firebase.'

# ---- 8. what is left -----------------------------------------------------------------
say "Done with the automatic steps"
echo "Project console:   https://console.firebase.google.com/project/$PROJECT_ID/overview"
echo
echo "Still to do by hand (docs/ROLLOUT.md, section 4):"
echo "  [ ] Google sign-in is on, and its Web client ID is in index.html (re-run with GOOGLE_CLIENT_ID if it was skipped)"
echo "  [ ] Authentication > Settings > Authorized domains: add your GitHub Pages domain, <your-github-name>.github.io"
echo "  [ ] Turn on two-step verification on the Google account that owns this project"
echo "  [ ] Commit and push index.html and .firebaserc, then open the GitHub Pages address and sign in"
if [ -n "$GCID" ]; then echo; echo "Google client ID is set in index.html."; fi
