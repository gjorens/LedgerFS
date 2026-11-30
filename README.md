# LedgerFS

LedgerFS is a personal ledger for bank accounts, credit cards, recurring items, monthly reconciliation and investment holdings. It is a cloud version of the myLedger app. Your data is kept in Google Cloud Firestore, you sign in with Google, and you can share a ledger with other people (as an editor or viewer, or limited to the Accounts or Investments sections).

The app is one page (`index.html`) with no build step. It runs in a browser on a Mac, an iPhone or an iPad, and it can be installed to the Home Screen.

**Current version:** shown on the main screen under the title, and in `CHANGELOG.md`.

## What is in this repository

| File or folder | What it is |
|---|---|
| `index.html` | The whole app: screens, styles and script. Version and build time are the constants `APP_VERSION` and `APP_BUILD`. |
| `firestore.rules` | Firestore security rules: who can read and change each ledger, its sections and invitations. |
| `firebase.json` | Points the Firebase emulator at the rules file. |
| `sw.js`, `manifest.webmanifest`, icons | Home Screen app support and the offline cache. |
| `sample-data/` | Sample backup files for trying the app out. |
| `tests/` | Automated tests (see below). |
| `docs/` | Design notes, the project brief, the rules test plan, and the guide for converting another app to Firebase. |
| `scripts/` | Command-line setup for a new instance: `new-instance.sh` (creates a Firebase project and deploys the rules) and `deploy-rules.sh` (rules only). |
| `CHANGELOG.md` | What changed in each version. |

## Documentation

- `docs/LedgerFS-brief.md`: the project brief, the milestones, and the working conventions.
- `docs/DESIGN.md`: design decisions, including the Store (how data is saved), icons in instructions, the privacy lock, and the USD to CAD rate.
- `docs/ROLLOUT.md`: how another person sets up their own LedgerFS (their own Firebase project and copy of the app), with the scripts.
- `docs/firestore-rules-test.md`: the 37-case plan for testing the security rules in the Firebase emulator.
- `docs/FIREBASE-CONVERSION.md`: what the move from a saved file to Firebase involved, with a checklist for converting another app.
- `docs/PATTERNS.md`: reuse notes from myLedger's file-saving version.
- `docs/ROADMAP.md`: planned work.

## Running the app

The app is served from any web server. For local testing:

```
python3 -m http.server 8765
```

Then open http://localhost:8765/index.html in a browser. Signing in needs the Firebase project and its authorised domains (see `docs/FIREBASE-CONVERSION.md`, section 2).

## Tests

- **Store tests** (no browser needed): `node --test tests/store.test.js`. These check saving, importing, deleting and applying remote changes, using the Store code from `index.html`.
- **Sign-in gate** (Playwright, with the local server running): `python3 tests/gate-test.py`. Checks the signed-out screen and that the page has no errors.
- **Privacy lock** (Playwright, with the local server running): `python3 tests/privacy-lock-test.py`. Checks the PIN lock, Forgot the PIN, and relocking on sleep and focus loss.
- **USD to CAD rate** (Playwright, with the local server running): `python3 tests/fx-rate-test.py`. Checks the daily rate, the file override and a blocked rate service.
- **Firestore rules** (37 cases, Node and Java needed): `cd tests/firestore-rules && npm install && npm test`. Runs against the Firestore emulator. See `docs/firestore-rules-test.md`.

## Privacy and security notes

- The Firebase configuration in `index.html` is public by design. Access is controlled by the security rules and by Google sign-in, not by hiding the configuration.
- Backups are plain JSON files that you keep yourself. Keep them out of this repository.
- The privacy lock hides the screen. It does not encrypt the data.
- The last owner of a ledger cannot be removed. This check is in the app only; the security rules do not enforce it yet.
- Invitations work only inside one Firebase project. Each person who keeps their own ledgers needs their own project (see `docs/ROLLOUT.md`).

## Working on the code

- Bump `APP_VERSION` and `APP_BUILD` in `index.html`, and add a `CHANGELOG.md` entry, for every change.
- Keep the User guide (Settings > User guide) up to date with each change that affects what people see or do.
- Check the script after each edit: extract the inline script and run `node --check` on it.
