# Firestore rules: test plan

Status: `firestore.rules` is written but has **not been run** in the Firebase emulator yet. Before deploying it to the real project, run every case below, with the emulator, and fix anything that fails.

## Set-up
- Use the Firebase emulator (`firebase emulators:start --only firestore`) and the `@firebase/rules-unit-testing` package.
- Three accounts (fake uids and emails are fine in the emulator): **owner**, **editor** (email invite), **viewer** (link invite), and **stranger** (signed in, not a member).
- Create the ledger in two writes, not one batch: first `ledgers/L1` with `createdBy: owner`, then `ledgers/L1/members/owner` with role `owner`. A batch cannot see the ledger it creates, so the owner row would be refused.

## How to run it (on the Mac)
1. In Terminal, go to the project folder and start the emulator: `firebase emulators:start --only firestore`. Leave the window open.
2. Open a second Terminal window, go to `tests/firestore-rules` inside the project folder, and run `npm install` (first time only).
3. Run `npm test`. Each case prints `ok` or `not ok`. A failing case shows the expected and actual result.
4. Paste any failing case names into chat. The script covers all 37 cases above, with the same numbers.

Notes on the script: case 32 is run as a member who is an editor, because an owner writing a member doc is the normal path and is allowed. Case 35 expects denial because Firestore list rules must be provable for the whole query; if it fails, the rule is too loose and needs fixing, not the test.

## Cases (expected result in brackets)

### Ledger and membership
1. Owner reads `ledgers/L1` [allowed]
2. Stranger reads `ledgers/L1` [denied]
3. Stranger reads `ledgers/L1/accounts/a1` [denied]
4. Owner creates an invite for `editor@example.com` with role editor [allowed]
5. Editor (verified email matching the invite) creates `members/editor` with `inviteId` and role editor [allowed]
6. Editor creates `members/editor` with role **owner** [denied: role must match the invite]
7. Stranger creates `members/stranger` with the editor's invite id [denied: email does not match]
8. Editor with an unverified email matching the invite [denied]
9. Owner creates an invite of kind link for role viewer; viewer joins with its id [allowed]
10. Viewer joins a link invite with role editor [denied: role must match]

### Roles
11. Viewer reads `ledgers/L1/accounts/a1` [allowed]
12. Viewer writes `ledgers/L1/accounts/a1` [denied]
13. Editor writes `ledgers/L1/accounts/a1` [allowed]
14. Editor changes `ledgers/L1` name [allowed]
15. Editor changes `ledgers/L1` `createdBy` [denied]
16. Editor changes another member's role [denied]
17. Owner changes editor's role to viewer [allowed]
18. Owner deletes the viewer's member doc [allowed]
19. Viewer deletes its own member doc (leaving) [allowed]
20. Editor deletes the owner's member doc [denied]

### Ownership transfer
21. Owner creates `members/executor` with role owner [allowed]
22. Executor (now owner) changes a member's role [allowed]
23. Former owner (now editor or removed) tries to change a role [denied after the change]
24. Member who is not an owner deletes the ledger [denied]; owner deletes the ledger [allowed]

### Sections (accounts and investments)
25. Owner sets `restricted: ['investments']` on the editor's member doc [allowed]
26. Editor reads `portfolios/p1` [denied]
27. Editor writes `holdings/h1` [denied]
28. Editor reads `accounts/a1` [still allowed]
29. Editor reads `categories/c1` [allowed: general section]
30. Restricted `accounts` for the viewer: viewer reads `entries/e1` [denied]

### Unknown and default-deny
31. Any member writes `ledgers/L1/secrets/x` [denied: unknown collection]
32. Any member writes `ledgers/L1/members/x` as data (not via the members rules) [denied]
33. Any user reads or writes `users/{someone-else}` [denied]
34. A user with no auth reads anything [denied]

### Invites
35. Editor lists invites for L1 [denied: not an owner]
36. Owner lists invites with a query filtered on `ledgerId` [allowed]
37. Owner deletes an invite [allowed]; the joiner's member doc still stands (invite deletion does not remove members)

## Known gaps to check during testing
- **Last owner:** the rules do not stop the last owner from deleting their own member doc. The app must block this. Test it in the app.
- **Creator re-join:** a creator who gave up ownership could re-add themselves as owner through the bootstrap rule, if the ledger still lists them as `createdBy`. Decide whether to change `createdBy` on transfer, or drop the bootstrap rule after setup.
- **Read cost:** each data read and write calls `get()` on the member doc (and on the invite for joins). Each `get()` is billed as an extra document read. Check the usage in the Firebase console after the first real load.
- **Collection names:** the rules use the brief's names (`accounts`, `entries`, `rules`, `reconciliations`, `portfolios`, `holdings`, `instruments`, `invDays`, `categories`, `vehicles`, `services`, `meta`). The Store must write those exact names, or the rules will deny it.
