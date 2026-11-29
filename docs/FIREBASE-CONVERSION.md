# Converting a file-saving web app to Firebase: what we learned

This is the playbook from converting myLedger (a single-file app that saved a JSON file the user chose) into LedgerFS (Google sign-in, Firestore, sharing, live updates). It is written so the same steps can be applied to another app that saves a file the same way. Each section gives the decision, the reason, and the pitfall we hit. The code references are to `index.html` in this repository.

Read this first, then `docs/DESIGN.md` section 16 (the Store) and `docs/firestore-rules-test.md`.

---

## 1. What to decide before touching code

**Keep the data model. Change the storage.** The biggest win was to leave the screens working on the same in-memory object (`state.data`) and put a storage layer underneath. The app did not need a rewrite of its screens.

- Keep the existing file format as the import and export format. Backups stay as flat JSON files, so the user is never locked in.
- Add one storage interface (the Store) with a local backend and a cloud backend. Test the local one first (see section 3).

**Choose the plan and the region early.**
- LedgerFS started on the Spark (free) plan. Blaze (pay as you go) is needed for some services, and the brief's rule is that a budget alert is set on Blaze. Check the current plan and its limits in the Firebase console before you start a new project, since they change.
- Pick the Firestore region at setup. It cannot be changed later. We chose `northamerica-northeast2` (Toronto).
- Google sign-in is the only sign-in method. It needs no password storage in the app.

**Decide who may see what, before writing rules.** We wrote the sharing model first (owner, editor, viewer, sections, invitations by email or link, ownership transfer). The rules follow from it. Changing the model after the rules are written is expensive.

---

## 2. Firebase setup (done once, by the owner)

1. Create the project and a web app. The config object is public by design; security comes from the rules, not from hiding the config.
2. Turn on **Authentication > Google** sign-in.
3. Add your site's domain to **Authentication > Settings > Authorized domains** (for example `gjorens.github.io`). Without it sign-in fails with `auth/unauthorized-domain`.
4. Create **Firestore** in the chosen region. Start in production mode and publish the rules before real data is written.
5. Turn on two-step verification on the owning Google account.
6. Set the OAuth consent screen name (cosmetic, but users see it at sign-in).

**Pitfalls seen:**
- `auth/configuration-not-found`: the Google provider was not switched on yet.
- Google Cloud showed a billing prompt while editing OAuth origins. Do not enter payment details for this kind of app; stop at the prompt and check what it asks for.
- Google returned HTTP 400 at `gis_transform` on a second account. The cause was a password entry that timed out. Retrying worked. Tell testers to enter the password promptly.

---

## 3. Put a storage interface in front of the data first

Before any Firebase code, the app needed a storage seam. In LedgerFS this is the block between `// STORE-BEGIN` and `// STORE-END`:

- `Store.open(local)` and `Store.attach(ledgerId, backend)`: choose the backend.
- `Store.importAll(data)`: write the whole ledger (used for the first import and for restores). It also deletes documents that are no longer in the data.
- `Store.commit(data)`: compare with the last copy seen and write only the changed documents. A commit with no changes writes nothing.
- `Store.applyRemote(changes)`: apply changes that arrived from the cloud, without writing them back.
- `Store.docs()` and `Store.isCloud`: read helpers.

**Document layout.** One document per item (account, entry, recurring rule, and so on), each stored as `{ seq, json }`. The `seq` lets the app keep order and detect changes. The item's JSON is stored whole, so a change to one field rewrites one document. Groups of writes are sent in batches of at most 500 (the Firestore batch limit).

**Test the Store before the cloud.** `tests/store.test.js` runs with Node's built-in test runner against the Store block read straight out of `index.html`, so the tests check the shipped code. It has a `fakeCloud` backend, so commit, import, delete and remote-apply can be checked without Firebase. We had 17 passing tests before any cloud code existed. Keep them running.

---

## 4. Data layout in Firestore

- `ledgers/{ledgerId}/{collection}/{docId}`: `{ seq, json }`. Collections are grouped by the sections used for sharing (for example accounts, investments, general).
- `ledgers/{ledgerId}/members/{uid}`: `{ role, restricted, email, inviteId }`.
- `invites/{inviteId}`: `{ kind: email | link, ledgerId, role, email, createdBy, createdAt }`.
- `users/{uid}`: `{ email, name, defaultLedgerId, ledgers[] }` (which ledgers a person can open).

**Keep the ledger id separate from the user id.** A user can belong to several ledgers. The app chooses one by preference, then by the user's default, then from the list.

---

## 5. Security rules (write them with the model, test them with two accounts)

Rules version 2, in `firestore.rules`. The shape that worked:

- Helper functions: `signedIn`, `validRole`, `memberPath`, `isMember`, `roleOf`, `isOwner`, `canWrite`, `restrictedSections`, `sectionAllowed`, `joinAllowed`.
- **First owner bootstrap:** the first person to create a ledger becomes its owner. Set this up deliberately; a rule that lets anyone become owner is the classic hole.
- **Joining by invite:** `joinAllowed` must check that `inviteId` is present in `request.resource.data` before reading it. Reading a missing field in a rule denies the write with an unhelpful error.
- **Invites** are readable by owners, and by the invited person through their verified email.
- **Default deny** at the end.

**Known gaps we accepted (write them down):**
- The "last owner cannot be removed" check is in the app only. The rules do not enforce it. Note this for any app with the same guard.
- A section hidden from a member shows as empty, not removed from the screen.

**Test the rules.** `docs/firestore-rules-test.md` is a 37-case plan for the emulator. We could not run it in the build sandbox (no access to Google's CDN or the package registry), so it was not run. Run the emulator on a developer machine before relying on sharing. The two-account tests were done by hand on real devices.

---

## 6. Sign-in on the devices people actually use

- Use the Google Identity Services token client for the popup, then `signInWithCredential` with the token. On Safari and iPhone, the plain Firebase popup sign-in silently did nothing; the token-client route worked (version 0.3.1).
- Keep a visible sign-in state at all times. Show the signed-in email on the main screen and a Sign out button.
- A signed-out user sees nothing of the ledger. The app hides the ledger elements (`body.signed-out` styles), not just the buttons. Test this with the gate test (`tests/gate-test.py`, Playwright), which checks the signed-out screen and that there are no page errors.
- A join link opened before sign-in must survive the sign-in round trip. We store the pending join and offer it after sign-in (`offerPendingJoin`), and show which account will join.

---

## 7. Live updates and writes

- Listen with `onSnapshot` on each collection. Ignore `permission-denied` for a section the user cannot read, so a restricted member still sees the sections they may use.
- Remote changes go through `Store.applyRemote`, never back through `commit`, to avoid echo loops.
- A rare race: a live update can overwrite a local edit that is still in flight. For a single user this is low risk. For shared ledgers, reconcile on the next snapshot and say so in the notes.
- **A refused save must be reported.** A viewer's change was refused by the rules with no message, and the screen briefly showed the value before reverting. Fix: `cloudSaveFailed(e)` shows an alert and reloads from the cloud. Build this in from the start.
- **View-only lock:** disable edit buttons for viewers (`applyViewerLock`, matching button text against `EDIT_WORDS`), plus a capture-phase click guard. The rules remain the real protection; the UI lock is for clarity.

---

## 8. Backups and restore (keep the file format)

- Backup is a dated download (or the share sheet on iPhone): `ledger-YYYY-MM-DD-HHMM.json`. Never overwrite an earlier backup.
- Restore is "Open a file", which replaces the cloud ledger after a confirmation.
- Remind the owner to back up on a set schedule (a thin banner; the interval is stored in the ledger so every device agrees). Remind them to clean up old backups every six months.
- The iPhone share sheet can confirm success only by asking the person: the app cannot see where a file went. Ask them to confirm.

---

## 9. Service worker, PWA and reloading

- `sw.js` uses network-first with a cache fallback, so a new version reaches users without a hard refresh.
- The Reload button must only remove this app's own service worker registration and its own cache (`ledgerfs-cache`). The site may host other apps (myLedger lived on the same GitHub Pages site), and clearing everything would break them.

---

## 10. Things that were easy to get wrong

- **Version numbers visible on the main screen**, and a build time, so a tester can tell which copy they are running. Bump both on every change.
- **Changelog and user guide in the same version as the change.** The user guide had gone stale (it still described folder saving). Make it a rule: the guide changes with the feature.
- **Chained `.replace()` calls in edit scripts** can silently produce no file when one step returns undefined. Check the file after every scripted edit, and run a syntax check on the inline script (extract it and run `node --check`).
- **Email backfill:** owner rows created before email was stored showed an ID in the members list. Backfill the email on open.
- **Sandbox limits:** build sandboxes often cannot reach Google's CDN or the package registry, so the Firebase SDK and emulator cannot run there. Plan testing on a developer machine and on real devices from the start.
- **Git remote:** GitHub reported the repository had moved to a new capitalisation. Update the remote URL to the official one.

---

## 11. Converting another file-saving app: a checklist

1. Read the current app's data model and where it reads and writes the file. Identify the one place that holds the data object.
2. Add the Store seam in front of that object (section 3). Keep the file format for import and export.
3. Add tests for the Store against the local backend. Keep the file-format import and export tests.
4. Decide the sharing model and the rules (section 5) before writing cloud code.
5. Create the Firebase project, Google sign-in, authorized domains and the region (section 2).
6. Add the cloud backend behind the Store. Import the existing file once, using `importAll`.
7. Add sign-in, the signed-out gate, and the gate test (section 6).
8. Add live updates, refused-save reporting and the viewer lock (section 7).
9. Replace the file-saving UI with backup and restore (section 8). Remove folder and file-handle code once nothing uses it (in LedgerFS this took three cleanup steps; do it in one version if you can).
10. Test the rules in the emulator, then with two real accounts on real devices.
11. Update the user guide, the changelog and the version number in the same release.

## 12. Open items for LedgerFS (carry these over)

- Run `docs/firestore-rules-test.md` in the emulator.
- Viewer lock: test with a real viewer account.
- Milestone 7: update `PATTERNS.md` for the cloud version.
- Known limits: the last-owner check is client-side only; hidden sections show empty; the live-update race in section 7.
