# LedgerFS: project brief (for the first message of the new chat)

## 1. What this is
LedgerFS is a copy of myLedger (v4.88) that looks and works the same, but stores its data in **Firebase Firestore** instead of one JSON file in iCloud. People sign in with **Google**. Family members can share a ledger or have their own. It still makes an occasional **backup to a flat file** (local or cloud storage). Offline use is **not required** for now.

Attach these files to the new chat as the starting point: `index.html` (v4.88), `DESIGN.md`, `PATTERNS.md`, `ROADMAP.md`, `CHANGELOG.md`, `file-sharing-design.md`. Treat v4.88 as the baseline in the new `CHANGELOG.md`.

## 2. Decisions already made
- Separate project and repository (`LedgerFS`), hosted on GitHub Pages like myLedger. myLedger stays untouched and in use.
- Google sign-in through Firebase Auth. No other sign-in methods for now.
- Several people can use it: a ledger can be shared with family members or kept private.
- No offline support in the first version (Firestore's default online-only behaviour).
- A backup to a flat file is kept, in the same JSON format as myLedger (data format 7).
- Every browser storage name (localStorage, IndexedDB) starts with `ledgerfs.`, because all of the owner's GitHub Pages apps share one origin.

## 3. The key design idea: change the storage, not the screens
myLedger keeps everything in one in-memory object (`state.data`), calls `changed()` after every edit, and saves the whole object to a file. To keep every screen identical:
- Keep `state.data` exactly as it is today.
- Put all storage behind one small interface (a **Store**): `open(ledgerId)`, `onRemoteChange(callback)`, `save(changes)`, `exportAll()`, `importAll(data)`.
- On `changed()`, the Firestore Store compares the new `state.data` with the last copy it saw and writes only the documents that differ (a batch, at most 500 writes each).
- A Firestore live listener (`onSnapshot`) updates `state.data` when someone else changes something, and the screen redraws.
- Result: all the file handling goes away (file handles, the Save buttons, the share-sheet saving, the 30-second autosave, the 45-second polling, the "newer version on disk" dialogs, the browser draft). The screens stay unchanged, so improvements to myLedger's screens can still be copied across by hand.
- Write a second Store that keeps the data in memory only. The existing test file (`t4.js`) and the browser tests can then run without Firebase.

## 4. Proposed Firestore layout (to be confirmed in the design step)
- `users/{uid}`: name, email, list of ledgers the person belongs to.
- `ledgers/{ledgerId}`: name, `createdBy` (uid, never changes), settings, data format version.
- `ledgers/{ledgerId}/members/{uid}`: `role` (owner / editor / viewer), `restricted` (list of sections this member cannot open: `accounts`, `investments`), `inviteId` (the invite used to join).
- `invites/{inviteId}`: `kind` (`email` or `link`), `ledgerId`, `role`, and `email` for email invites. A link invite's id is a long random token.
- Sections, so the rules can deny them per member: **accounts** = `accounts`, `entries`, `rules`, `reconciliations`; **investments** = `portfolios`, `holdings`, `instruments`, `invDays`. Always open to members: `categories`, `vehicles`, `services`, `meta`.
- Under each ledger, one collection per kind of record, one document per record, using the app's existing ids: `accounts`, `entries`, `rules`, `reconciliations`, `categories`, `vehicles`, `services`, `portfolios`, `invDays` (one document per portfolio per day), `holdings`, `instruments`.
- Soft-deleted records stay as they are today (a `deleted` flag).
- Security rules (draft in `firestore.rules`, test plan in `docs/firestore-rules-test.md`): a person can read a ledger only if a member document exists for them; owners and editors write; viewers read only; only owners change members and roles; a member denied a section cannot read or write that section. Deploy the rules from the first milestone, not at the end.
- Sharing: an owner invites by Google email (the invitee must sign in with that verified email) or by link (anyone signed in with the link can join, at the role chosen). Joining creates the person's member document. Owners can revoke a link or invite, or remove a member at any time.
- Ownership transfer: an owner adds another person as owner (the executor, for example), and the old owner can then step down. Survivor roles are not used.
- A person who belongs to several ledgers picks one at sign-in.
- Region: choose the Toronto region (`northamerica-northeast2`) so the data stays in Canada. The region cannot be changed later.

## 5. Things to design carefully
- **Reads and cost.** A live listener reads every matching document when the app opens. A ledger with years of entries could use a large part of the free daily read quota on each open. Load only the current and previous year of entries by default, and keep older years in an archive that is loaded on request. Check the current Firebase quotas and pricing when building; they may have changed.
- **Pop-up sign-in on iPhone and iPad.** Google sign-in by pop-up or redirect behaves differently in the Home Screen app. Test this first, on real devices, before building anything else.
- **Privacy lock and sections.** myLedger's PIN lock (`settings.pin`) only hides the page. In a shared ledger, decide whether a role can be denied a section (for example, a family member who may use Accounts but not Investments or Survivor Data). Real access control has to be in the security rules, not in the screen.
- **Importing from myLedger.** A one-time import from a myLedger v7 JSON file, using the same code as "restore from backup".
- **Backup.** A *Back up now* button, plus a reminder when the last backup is older than a set number of days. It writes the same JSON format myLedger uses, to a folder the person chooses (File System Access on Mac in Chrome and Edge; the share sheet on iPhone and iPad). Reuse the existing export code.
- **Test data.** Keep the orange "test data" stripe. Use a separate test ledger, and never put real account numbers in sample files.

## 5a. Security requirements (build these in, do not leave them for the end)
How Firestore security works: Google encrypts the data in transit and at rest and runs the servers. The Firebase config in the page is public by design, so **the security rules are the only lock on the data**. The usual cause of Firebase leaks is leaving the "test mode" rules in place.
1. **Rules first.** Deny everything by default. Allow access only to a ledger's members, by role (owners manage members and roles; editors write; viewers read). Deploy the rules in the first milestone and test them with at least two accounts, including one that is not a member and must be refused.
2. **The Google account.** The owner turns on two-step verification or a passkey for the Google account that owns the Firebase project, and limits who else has admin access to the project.
3. **Account numbers.** The holdings import needs the full account number to match accounts. In Firestore, store only a one-way scrambled value (a salted hash) of the number for matching, plus the last four digits for display. Never show the full number in a list.
4. **Survivor Data.** Do not store passwords in the app or in the will. Record only where they are kept.
5. **Backups.** Firestore keeps no version history by default, and a bug or a bad rule change could overwrite many records at once. Keep the flat-file backup (section 5) and add a reminder when the last backup is old. Mention Google's paid point-in-time recovery to the owner as an option.
6. **Budget alert.** Set a budget alert on the Firebase project.
7. **Canadian region** from the start (section 4).
8. **Not end-to-end encrypted.** Google's systems and project admins can technically read the data. Browser-side encryption is possible but makes sharing, searching and key recovery much harder, so do not add it unless the owner asks. Tell the owner plainly that iCloud with Advanced Data Protection is closer to end-to-end encrypted than Firestore is.
9. Do not give legal advice; if a question comes up about what an institution allows to be stored, the owner should ask a professional.

## 6. Suggested milestones
1. **Setup (done by the owner).** Create the Firebase project, add a web app, turn on Google sign-in and Firestore (Toronto), turn on two-step verification for the owning Google account, set a budget alert (only on the Blaze plan; Spark has none), and add `gjorens.github.io` to the authorized domains. The owner pastes the web app config into the chat. This is public by design; the security comes from the rules.
2. **Store interface** and the in-memory Store. The app runs on it, unchanged. All tests pass.
3. **Sign-in and a single-user ledger** on Firestore, with the first security rules (section 5a) and import from a myLedger file. Test the iPhone and iPad sign-in here.
4. **Live updates and changed-document writes.** Remove the old file code.
5. **Sharing:** invitations (email and link), roles, section restrictions, ownership transfer, the ledger picker, and the security rules tested with two accounts (the rules are drafted in milestone 3, see section 5a and `docs/firestore-rules-test.md`).
6. **Backup and restore** to a flat file.
7. **PWA and cleanup:** its own manifest, icons and service worker; update `DESIGN.md`, `PATTERNS.md` and `CHANGELOG.md`.

## 7. Working conventions to keep
- Give every delivered change its own version number, shown in the header, with the build time in Settings > About, and a `CHANGELOG.md` entry.
- Run the tests and check screens in a browser before delivering. Deliver the changed files; the owner re-uploads them to GitHub by hand and uses Reload app on each device.
- The owner uses Brave on Mac, and Safari and the Home Screen app on iPad and iPhone.
- Keep `DESIGN.md`, `PATTERNS.md` and `ROADMAP.md` up to date as decisions are made.
- **Keep the User guide up to date.** Settings > User guide must describe every change that affects what the owner sees or does (new or moved controls, changed messages, new settings). Update it in the same version as the change.
- **Keep the Settings wording and the privacy notes accurate** when a feature changes (the privacy lock is a view lock, not encryption).

## 8. Open questions for the owner
- Decided: roles are owner, editor and viewer only. Sections accounts and investments can be hidden per member. Sharing is by email or by link, with Google sign-in required either way. Survivor roles are left out; ownership transfers by adding an owner (the executor).
- Who owns the Firebase project and any billing, and should a budget alert be set?
- Is it acceptable that the PIN hash and the data now sit in Google's cloud, and not in iCloud? (Section 5a: it is not end-to-end encrypted.)
