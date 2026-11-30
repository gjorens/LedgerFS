# Rolling LedgerFS out to other people

This is for someone who wants their own LedgerFS: their own Firebase project, their own database, their own sign-in. It is written for a non-developer, and the scripts do the typing. Read section 1 first, because it decides everything else.

## 1. The one thing to understand

Each Firebase project is a separate island. Its database, its sign-in settings, its security rules and its sharing invitations all belong to that project. So:

- A person can only share a ledger with people in the **same** Firebase project.
- Each person who wants their own ledgers needs **their own project**, their own copy of the app (their own GitHub Pages site), and their own `index.html` config.
- Invited people (family, an accountant) do **not** need a Firebase project. They sign in with a Google account, open the invitation, and join the owner's project.

## 2. What it costs

The Spark (free) plan is enough for a household ledger. You do not need billing. If Firebase, Google Cloud or a script asks for payment details, stop and do not enter them; ask for help first.

## 3. Install the tools (once per computer)

Do these in Terminal, one line at a time. Do not use `sudo`.

1. **Node.js:** download the LTS version from nodejs.org and run the installer. Quit Terminal (Command-Q) and reopen it.
2. **Make global installs go to your home folder** (this avoids the "permission denied" error):
   - `mkdir -p "$HOME/.npm-global"`
   - `npm config set prefix "$HOME/.npm-global"`
   - `echo 'export PATH="$HOME/.npm-global/bin:$PATH"' >> "$HOME/.zshrc"`
   - Quit Terminal and reopen it.
3. **Firebase tools:** `npm install -g firebase-tools`, then check with `firebase --version`.
4. **Google Cloud CLI:** download the macOS installer from https://cloud.google.com/sdk/docs/install and run it. Then reopen Terminal and run `gcloud init`. Choose the same Google account you will use for Firebase.
5. **Git:** `git --version`. If it is missing, macOS will offer to install it when you run the command.

## 4. Create your instance

**4a. Make your own copy of the code.** On GitHub, open `gjorens/LedgerFS` and click **Fork**. Then, in your fork, go to Settings, then Pages, and set the source to **Deploy from a branch**, branch `main`, folder `/ (root)`. Your site will be at `https://<your-github-name>.github.io/LedgerFS/`. (Firebase only needs the `<your-github-name>.github.io` part.)

**4b. Download your copy.** Either clone it with `git clone https://github.com/<your-github-name>/LedgerFS.git`, or use the green Code button and Download ZIP into a new folder.

**4c. Run the setup script.** In Terminal, go into the LedgerFS folder (type `cd `, drag the folder into the window, press Return). Then run:

`scripts/new-instance.sh <project-id> "<Your ledger name>"`

- The project id must be unique across Firebase, for example `smith-ledgerfs`. If it says the id is taken, choose another.
- The script stops with a clear message at any step it can't complete. Read the message, fix the cause, and run the same command again. It is safe to repeat.

The script will:
- check the tools and that you are signed in,
- create the Firebase project and the Firestore database (Toronto by default),
- register the web app and copy its config into `index.html`,
- deploy the security rules.

**4d. Turn on Google sign-in.** When the script pauses, do this in the browser:
1. Open the link the script prints (Authentication, then Sign-in method).
2. Click **Google**, switch it on, pick a support email, and press Save.
3. Open the Google row again and copy the **Web client ID** (it ends in `.apps.googleusercontent.com`).
4. Paste it into the script's prompt. If you skipped it, run again with the ID set: `GOOGLE_CLIENT_ID=<the id> scripts/new-instance.sh <project-id> "<name>"`.

## 5. Finish by hand (the console steps)

- [ ] **Authorized domains:** Authentication, then Settings, then Authorized domains. Add `<your-github-name>.github.io`. Without this, sign-in fails with "unauthorized domain."
- [ ] **Two-step verification** on the Google account that owns the project (myaccount.google.com, Security). It protects the project.
- [ ] **Commit and push** `index.html` and `.firebaserc` to your fork (`git add index.html .firebaserc`, then `git commit`, then `git push`). Wait a minute for GitHub Pages to update.
- [ ] **Open your site**, sign in with your Google account, and check the header shows your email.
- [ ] **Make a backup** (File, then Backup) and keep it outside the project folder.

## 6. Invite people

On your ledger, open Settings, then Sharing. Enter their Gmail address and choose viewer or editor, or create an invitation link. They open it on their device, sign in with that Google account, and accept.

Test with a second account before you rely on it: the viewer checklist in `docs/FIREBASE-CONVERSION.md`, section 13, lists the steps we used.

## 7. Updating later

When the code changes, pull the new version into your fork (or download the ZIP again and copy the changed files, keeping your `index.html` config lines). Then:
- To change only the security rules: `scripts/deploy-rules.sh <your-project-id>`, which prints a fingerprint you can compare with the repo's copy.
- Your `index.html` config lines (`FB_CONFIG` and `FB_GOOGLE_CLIENT_ID`) are yours. Do not replace them with the owner's.

## 8. If something stops

| What you see | What to do |
|---|---|
| "Node.js is not installed" / "command not found" | Redo section 3 and reopen Terminal. |
| "permission denied" on an npm install | Redo section 3 step 2. Never use `sudo`. |
| "could not create ... id may already be taken" | Choose another project id. |
| Google asks for billing or payment details | Stop. Do not enter them. Ask for help. |
| Sign-in says "unauthorized domain" | Add your GitHub Pages domain (section 5). |
| Sign-in says "configuration-not-found" | Google sign-in is not switched on (section 4d). |
| The rules fail to deploy | Read the message. Nothing in the database has changed. |
| A person joins but sees an empty ledger | Check their role under Sharing, then reload. Report what the screen says. |

## 9. Reference

- Design and decisions: `docs/FIREBASE-CONVERSION.md` (the playbook) and `docs/DESIGN.md`.
- Rules and their 37 tests: `docs/firestore-rules-test.md`, and `tests/firestore-rules/`.
- Scripts: `scripts/new-instance.sh` (setup), `scripts/deploy-rules.sh` (rules only).
