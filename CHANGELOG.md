# LedgerFS version history

Newest first. The baseline is myLedger v4.88 (copied unchanged; its full history is in `docs/myLedger-CHANGELOG.md`). Data file format: `version: 7`, as in myLedger.

## 0.8.15 (2026-12-15)

- Period bars: a projected month that already started in the actual list no longer gets a bar at all. Bars appear only where a month begins.

## 0.8.14 (2026-12-15)

- Period bars: the opening balance appears only where a month starts. A projected month that already has actual items above it shows its name but no opening balance.
- Phone: the month name in a period bar is shortened (for example "Dec" over "2026") so the "Opening balance" label has more room.

## 0.8.13 (2026-12-15)

- Phone: the Date column is narrower and the period bar's opening balance sits under Balance, so it stays on screen.

## 0.8.12 (2026-12-15)

- Phone: the item list now fits the screen width. Each column is a percentage of the screen, not a fixed pixel width, so Amount and Balance (including the opening balance) no longer run off the page. Sideways scrolling is gone on phones; the desktop layout is unchanged.

## 0.8.11 (2026-12-15)

- Phone: the blue "Projected from recurring items" bar no longer runs off the right edge. Its text wraps to the screen width and stays visible while the ledger table scrolls sideways.

## 0.8.10 (2026-12-08)

- Portfolio value chart (Value view): the last five years with data are joined end to end on one line, with each January marked by its year. The % and $ views are unchanged.

## 0.8.9 (2026-12-06)

- Holdings import: the file is now read through one path. While a file is being read the dialog shows "Reading <file>…", and if the browser delivers no file it says so instead of staying blank.
- Holdings import: you can drag the broker CSV onto the import dialog as a fallback when the file picker does not pass the file on.

## 0.8.8 (2026-11-30)
- User guide: the monthly reconciliation section describes sealed statements, the marking rules, adjustments, undo of the last 12 statements, and the opening-balance bars.
- Code comment on the running balance updated.

## 0.8.7 (2026-11-30)
- Removed the opening-balance check in the mark step. The opening balance is always the previous statement's closing balance, so the check could never fail.

## 0.8.6 (2026-11-30)
- Fix: the reconciliation summary was blank after 0.8.4 because the ledger balance line used a variable that had been removed. Restored.

## 0.8.5 (2026-11-30)
- "Add missed item" can add a transfer. It creates both sides and ticks this account's side.

## 0.8.4 (2026-11-30)
- Fix: the reconciliation summary starts each statement from its own opening balance: the closing balance of the latest sealed statement before it, or the account's starting balance. Before, it always started from the latest sealed statement, so earlier periods showed a false difference.

## 0.8.3 (2026-11-30)
- Period bars say "Opening balance (actual)" or "(projected)", the bank's term, instead of "Balance forward".

## 0.8.2 (2026-11-30)
- Each period bar in the ledger shows the balance forward into that period, marked (actual) or (projected). The separate starting-point row now appears only before any statement is reconciled.

## 0.8.1 (2026-11-30)
- Undo: choose any of the last 12 reconciled statements from a list and undo only that one, instead of only the most recent. Card accounts show periods as "Statement date Oct 24, 2026".
- Deleting a reconciled item now asks you to undo that statement first.

## 0.8.0 (2026-11-30)
- A statement can be marked only when every item up to its closing date is ticked, and its opening balance matches the closing balance of the statement before it.
- If the ticked items differ from the statement, the app offers a prefilled reconciliation adjustment (dated the closing day) to add and tick, instead of marking with a difference.
- Each reconciled statement stores its opening balance and closing date.

## 0.7.23 (2026-11-30)
- Reconciled items cannot be deleted. The app stops and asks you to undo that statement's reconciliation (and any later ones for the account) first. This applies to a transfer if either side was reconciled.

## 0.7.22 (2026-11-30)
- Fix: the running balance after "Mark month reconciled" no longer moves when an earlier reconciled item was deleted. The balance now counts only live, reconciled items, the same as the register.
- Reconciliation: a warning line appears in the summary if a reconciled item's amount no longer matches the amount it was reconciled at. Check it before marking the month.

## Unreleased (rollout tools and documents)
- Rollout scripts: `scripts/new-instance.sh` creates a Firebase project for a new person, registers the web app, writes its config into `index.html`, and deploys the rules. `scripts/deploy-rules.sh` deploys the rules and prints a fingerprint to compare. Both stop with a message at any step they cannot finish.
- Docs: `docs/ROLLOUT.md` (setting up another person's copy, step by step). `docs/FIREBASE-CONVERSION.md` updated: rules tested (37 of 37) and deployed, viewer lock tested, cross-project limit, two-account checklist (section 13), and a handoff for converting SongTrak (section 14).
- No app code changed; version unchanged.

## 0.7.21 (2026-11-29)
- Firestore rules: header comments updated to say the rules pass all 37 test cases and are deployed. No change to the rules themselves.

## 0.7.20 (2026-11-29)
- Fix: Sharing no longer lists an invitation under "Invitations for you" once you have joined that ledger.

## 0.7.19 (2026-11-29)
- Fix: when the owner removes you from a shared ledger, the app switches to another ledger you belong to (or your own) at once, instead of keeping the old data on screen.

## 0.7.18 (2026-11-29)
- Fix: Sharing no longer fails with "Missing or insufficient permissions" after you leave a shared ledger. Leaving removes it from your list of ledgers, and Sharing skips any ledger it cannot read.

## 0.7.17 (2026-11-29)
- Fix: a section the owner hides from a person (Accounts or Investments) now shows a notice instead of its data, and the change applies at once without reopening the app.

## 0.7.16 (2026-11-29)
- Fix: accepting an invitation again (after the member row exists) no longer fails with "Missing or insufficient permissions"; it opens the shared ledger.

## 0.7.15 (2026-11-29)
- Fix: a person who opens an invitation link now joins that ledger, instead of first being given a new empty ledger of their own.
- Fix: a shared ledger that reads back empty is no longer overwritten with a blank copy. Only a ledger the person has just created is seeded.

## 0.7.14 (2026-11-29)
- The app icon shows to the left of the LedgerFS name at the top of the main screen.
- App icon: new design with a red trend line and a flame in the lower right corner, in blue and red. Icon files (icon-512, icon-192, apple-touch-icon, favicon) replaced.

## Unreleased
- Tests: `tests/firestore-rules/` holds the 37 Firestore rules cases from `docs/firestore-rules-test.md` (run against the emulator with `npm test`). The app version is unchanged.
- `.gitignore` keeps `node_modules` out of git.

## 0.7.13 (2026-11-28)
- Docs: removed three older files from `docs/` (file-sharing-design.md, myLedger-CHANGELOG.md, sign-in-test.md). They are in git history.
- Docs: removed the old myLedger readme from `docs/` (it is in git history). The repository README.md replaces it.
- Docs: README.md describes the project, its files, the docs, how to run the app and its tests.
- Added `firebase.json` so the Firestore emulator can load `firestore.rules` (for the rules test).
- Docs: `docs/PATTERNS.md` has a status note: its file-saving sections are for the other app, and the cloud version is in `docs/FIREBASE-CONVERSION.md`.
- The rate in use is printed beside the Update exchange rate button.

## 0.7.12 (2026-11-28)
- Holdings: the USD to CAD rate is fetched from Frankfurter once a day, with an Update exchange rate button. A rate from the holdings file is kept until you update.
- Without any rate, the page warns that USD values are approximate, instead of using 1.40 silently.

## 0.7.11 (2026-11-28)
- About 5 mm of clear space at the top of the page, so the top line is not blurred on iPad.

## 0.7.10 (2026-11-28)
- Accounts is offered in Privacy lock's "Tabs to lock" list. Before, it was never listed, so it could not be locked (0.7.7 only fixed the locking itself). After updating, tick Accounts and save the lock.

## 0.7.9 (2026-11-28)
- Forgot the PIN? closes every open window (such as Settings) when it signs the device out.

## 0.7.8 (2026-11-28)
- Privacy lock relocks when the browser window loses focus, which is what happens on a Mac when you switch to another app. The page stays visible, so the earlier hidden-page check did not fire.

## 0.7.7 (2026-11-28)
- Privacy lock: the Accounts page can be locked too. Before, choosing Accounts in the lock list did not hide it.
- The five-minute idle lock also closes open windows, and is no longer skipped while a window is open.

## 0.7.6 (2026-11-28)
- Docs: `docs/FIREBASE-CONVERSION.md` records what the move from a saved file to Firebase involved, with a checklist for converting another app.
- Privacy lock: sleeping the device or switching away locks the locked tabs even with a window open, and closes that window.
- Forgot the PIN? removes the lock for everyone who shares the ledger and then signs this device out, so the next person needs the Google sign-in. It is a confirmed step, and a Viewer cannot use it.

## 0.7.5 (2026-11-28)
- The Stop icon in the recurring-items help is red, like the Stop button.

## 0.7.4 (2026-11-28)
- The first recurring-items help bullet shows a blue "+ New item" chip, like the real button.

## 0.7.3 (2026-11-28)
- Header: the sign-in line, Sign out, File and Settings sit on one centred row, with Sign out beside the File icon.
- Accounts drop-down has a dark blue outline, and a dark blue rule below it.
- Settings: Backup reminders and Sharing are separate collapsible sections. Sharing explains the roles and sections before its button.
- Privacy lock: Forgot the PIN? turns the lock off without the PIN (signed-in owners and editors only), from the lock screen or Settings.
- User guide rewritten for the cloud version: sign-in, backup and restore, sharing, privacy lock and settings.
- The brief's working conventions now require the User guide to be updated with each change.

## 0.7.2 (2026-11-28)
- One backup button: File > Back up now. The header Back up button and the yellow backup banner are gone.
- A thin yellow strip reminds you when a backup is due (no button).
- Sharing moved from the header into Settings > Backup and sharing.
- Settings > Backup and sharing sets how often to remind you (every day, week, two weeks, month, or never). It is saved in the ledger, so every device agrees.

## 0.7.1 (2026-11-28)
- The File menu section is "Backup and restore": Back up now (download or share) and Restore from a backup. The old file-location text is gone.

## 0.7.0 (2026-11-28), cleanup steps 2 and 3 of 3
- Removed the folder and file-handle code (choose a folder, use a single file, autosave to a file, reconnect, newer-file prompts, and the saved file handle). The cloud ledger is the only copy; backups are downloads or share sheets.
- The File menu has no folder or location settings. Archives are downloaded or shared, and their message no longer tells you to save the ledger file.
- The "Where I keep my ledger file" setting is gone; reminders say "your backup folder".

## 0.6.7 (2026-11-28)
- The help icons sit on the text baseline. The icon design is written up in `docs/DESIGN.md` section 17 for use in all instructions.

## 0.6.6 (2026-11-28)
- The icons in the "How recurring items work" bullets are three-quarter copies of the real buttons, with their outline and shading.

## 0.6.5 (2026-11-28)
- The "How recurring items work" bullets use small inline icons (new, confirm, calendar, correct, stop) in place of button names.

## 0.6.4 (2026-11-28)
- The "How recurring items work" section is indented under Recurring items.

## 0.6.3 (2026-11-28)
- The Recurring items instructions are a list, under a "How recurring items work" heading that can be opened or closed.

## 0.6.2 (2026-11-28), cleanup step 1 of 3
- Removed the file timers (30-second auto-save and 45-second refresh), the file refresh when the page is shown, and the saved-folder restore at startup. The browser draft is still kept.

## 0.6.1 (2026-11-28)
- The Settings and file menus are no longer full-width on a computer; they match the other dialogs. Phones stay full width.

## 0.6.0 (2026-11-28), milestone 7: LedgerFS name and service worker
- The app is named **LedgerFS** everywhere: header, page title, dialogs, About, and the Home Screen name in the manifest.
- The service worker cache is named `ledgerfs-cache`, so it no longer shares a name with the old myLedger app on the same site.
- **Reload app** now clears only LedgerFS's own worker and cache, not other apps on the site.
- Archive files still use the type `myLedger-archive`, so older archive files still open.
- On an iPhone, the Home Screen name changes only after you remove the old icon and add the app again.

## 0.5.5 (2026-11-28), view only for viewers
- Viewers see edit buttons (New item, Save, Edit, Delete, Reconcile and similar) disabled and marked View only. Checkboxes are disabled too. A click on one is stopped with a message, so no change is attempted.
- Navigation, search, Back up, Sharing and Settings still work for viewers.

## 0.5.4 (2026-11-28)
- **Viewers** see a View only banner. A change a viewer tries to make is refused with a message that says why, and the ledger is reloaded from the cloud so the refused change disappears.

## 0.5.3 (2026-11-28)
- The join prompt for an invite link shows the Google account that will join.

## 0.5.2 (2026-11-28)
- **Create invite link** now shows the link. Before, the window redrew and the link was lost.

## 0.5.1 (2026-11-28)
- The Members list shows your email on your own row (earlier owner rows had no email, so they showed an ID).

## 0.5.0 (2026-11-28), sharing (milestone 5; not yet tested with two accounts)
- **Sharing button** (signed in): members with roles (owner, editor, viewer), hide Accounts or Investments per member, make someone an owner, remove, leave.
- **Invitations:** by Google email (the person sees it under Invitations for you after signing in) or by link, which opens the app with a Join prompt. Owners can revoke open invitations.
- **Ownership transfer:** make another member an owner, then step down. The app keeps at least one owner.
- **Several ledgers:** a picker in the Sharing window switches between the ledgers you belong to.
- **Rules:** creating the first owner now uses a one-time `firstOwner` flag that the app clears, so a removed creator cannot re-add themselves. Owners can list invitations for their ledger, and invitees can list invitations sent to their email.
- **Known limits:** a viewer sees a note but is not blocked in the screens. A hidden section shows as empty to that person.

## 0.4.6 (2026-11-28), backup reminders
- **Backup reminder:** a banner appears when the last backup is more than 7 days old, or when there is none yet. Its button starts a backup.
- **Cleanup reminder:** every 6 months a banner asks you to clean up old backups (weekly for 3 months, monthly for 2 years, one per year-end). Press Done to set the next one.
- The dates are saved in the ledger settings, so every device shows the same reminders.
- Reminders show when the app is open. The app cannot send notifications by itself.

## 0.4.5 (2026-11-28)
- **Backup file names** include the date and time, for example `ledger-2026-11-28-1205.json`, so an older backup is never overwritten.

## 0.4.4 (2026-11-28)
- The status line says **All changes saved to the cloud** while signed in, instead of naming a file.

## 0.4.3 (2026-11-28), cloud only (milestone 4, part 2)
- **The ledger is in the cloud only.** The app no longer loads or saves a ledger file automatically, and the folder and autosave code is switched off. Signed out, the ledger is hidden and a sign-in note is shown.
- **Back up (download)** replaces Save: it downloads a copy of the whole ledger (on iPhone and iPad, the share sheet). Open file (the file icon) still imports a file, and asks before it replaces the cloud ledger.
- **Changes are no longer marked unsaved** while signed in, so the browser does not warn when you close the page.
- The old file-handling functions are still in the file but unused. Removing them is a cleanup for later.
- `tests/gate-test.py` checks the sign-in gate. `tests/browser-test.py` needs a signed-in session and is not run here.

## 0.4.2 (2026-11-28), live updates from the cloud (milestone 4, part 1)
- **Changes from other devices appear without a reload** while the app is open (signed in). Changes you make are not written back, because the app already knows about them.
- The old file code (file handles, Save, autosave, polling) is still in the app; it is switched off while signed in. Removing it is the next part of milestone 4.

## 0.4.1 (2026-11-28), Save now is off while signed in
- **Save now** (and Save file) no longer writes a file while signed in, because the cloud ledger is already saved as you go. This stops an empty or stale file from overwriting a real `ledger.json`. Signed out, saving works as before.

## 0.4.0 (2026-11-28), milestone 3, part 2: the cloud ledger (not yet tested on the real project)
- **Signed in, the ledger lives in Firestore.** On sign-in the app opens your ledger (creating one on first sign-in, with you as owner). Every change is saved to the cloud as it is made, and the file is no longer loaded automatically.
- **Opening a file while signed in** (the one-time import from myLedger) asks first, because it replaces the cloud ledger. Start new ledger says the same.
- **Signed out:** the app works as before, on the browser draft and files, and nothing is written to the cloud.
- **Save problems** show on the main screen next to the sign-in line.
- **Security rules** are drafted in `firestore.rules`; the test plan is in `docs/firestore-rules-test.md`. They are **not yet deployed** and not yet run in the emulator.
- Tests: 15 store tests (including a fake cloud backend) and the browser checks pass. The Firestore calls themselves could not be run in this environment.

## 0.3.1 (2026-11-28), sign-in on iPhone and iPad
- **Sign-in changed:** the app now opens Google's own sign-in window and hands Firebase the result. The Firebase sign-in page is no longer used, because Safari blocks it on iPhone and iPad (the sign-in completed but the app didn't see it).
- Needs `https://gjorens.github.io` under the Web client's Authorized JavaScript origins in Google Cloud.
- Mac and iPhone use the same flow.

## 0.3.0 (2026-11-27), milestone 3, part 1: Google sign-in
- **Sign-in:** a status line under the title shows whether you are signed in, with a Sign in with Google / Sign out button. Mac and computers use a pop-up; iPhone and iPad use a redirect. Error messages name the problem and the fix.
- **Firebase** is connected for sign-in only (Auth, Google). No ledger data goes to Firebase in this version, and the file-based saving is unchanged.
- The Firebase SDK loads from Google's servers (gstatic.com). If that is blocked, the status line says so.
- Test steps for each device are in `docs/sign-in-test.md`.

## 0.2.1 (2026-11-27)
- **Version on the main screen:** the header shows the version and build time in readable type (for example "v0.2.1 · built 2026-11-27 21:40"), so it can be checked on an iPhone or iPad. Before, the build time appeared only as a hover tooltip.

## 0.2.0 (2026-11-27), milestone 2: the Store
- **Store interface** added (`Store.open`, `importAll`, `exportAll`, `commit`, `onRemoteChange`). All ledger data passes through it; the screens still work on `state.data` exactly as before.
- **In-memory backend** keeps the data as documents: one per entry, rule, account, vehicle, service, portfolio, holding, reconciliation, instrument and investment day; one `meta` document for settings, categories and archives. Unknown top-level keys are kept, not dropped.
- **Changed documents only:** each change compares the new data with the last copy and writes only the documents that differ, in batches of at most 500. Removing an early entry does not rewrite the entries after it (positions are kept stable).
- **Storage names renamed** to start with `ledgerfs.` (localStorage keys and the IndexedDB name), because GitHub Pages gives all of the owner's apps one origin and myLedger uses the same names. LedgerFS starts with no saved draft or preferences from myLedger.
- Header shows 0.2.0. Nothing else visible has changed: the first screen is pixel-identical to v4.88 (checked in Chrome).
- Tests added: `tests/store.test.js` (12 unit tests, run with `node --test tests/`) and `tests/browser-test.py` (Playwright checks in Chrome; see DESIGN.md section 12).

### Known limits in 0.2.0
- Saving still goes through the file code from myLedger (file handles, Save buttons, autosave, polling). It is removed in milestone 4.
- Failed writes are not retried yet (milestone 3).
- The service worker and manifest are still myLedger's (`sw.js` cache name `myledger-cache`, the same app name). "Reload app" unregisters every service worker on the origin, which would also remove myLedger's offline copy. Fix in milestone 7, before the PWA is installed next to myLedger.
- Empty per-portfolio day maps are not stored (the app treats a missing map the same as an empty one).
