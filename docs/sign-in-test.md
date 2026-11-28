# Sign-in test (LedgerFS 0.3.0)

Goal: confirm that Google sign-in works on each device you use, before any ledger data goes to Firebase.

## Before you start
- Firebase: Authentication > Sign-in method > Google is **Enabled**, and Authentication > Settings > Authorized domains lists `gjorens.github.io`.
- Open the **Pages address** of the LedgerFS repo, not a file on your computer: https://gjorens.github.io/LedgerFS/
- The header should read **v0.3.0 · built ...** and show a line below the title with the sign-in status.

## Test 1: Mac (Brave or Chrome)
1. Open the LedgerFS address. The line below the title should read **Not signed in.** with a **Sign in with Google** button.
2. Click **Sign in with Google**. A pop-up appears. Choose your Google account.
3. Expected: the line reads **Signed in as <your email>.** and the button reads **Sign out**.
4. Reload the page. You should still be signed in.
5. Click **Sign out**. The line should read **Not signed in.** again.

## Test 2: iPhone or iPad, Safari
1. Open the LedgerFS address in **Safari**.
2. Tap **Sign in with Google**. Google's sign-in window should open. Choose your account, then continue.
3. Expected: **Signed in as <your email>.**
4. Close Safari completely, reopen the address, and check that you are still signed in.

## Test 3: iPhone or iPad, Home Screen app
1. In Safari, tap Share > **Add to Home Screen** and add LedgerFS. (The icon will still say myLedger until milestone 7.)
2. Open it from the Home Screen.
3. Tap **Sign in with Google**. Note what happens: does the sign-in complete, or does it get stuck?
4. Report the result (see below). This is the main risk the brief flagged.

## If something goes wrong
Copy the **exact line** shown below the title (it includes an error code such as `auth/...`) and tell me which device and which test failed.

| Message you see | Usual fix |
|---|---|
| "not authorised for sign-in" | Add `gjorens.github.io` to Authorized domains. |
| "Google sign-in is not turned on" | Turn on Google under Authentication > Sign-in method. |
| "could not load" | Check the connection, then reload. |
| "blocked" or "cancelled" | Allow pop-ups for the site, then try again. |
| "Firebase did not accept" | Check Authentication > Sign-in method > Google is enabled and the Web client ID matches. |
| Anything else | Send me the exact text. |

## What to report
For each device: Test 1, 2 or 3, passed or failed, and the exact status line if it failed.
