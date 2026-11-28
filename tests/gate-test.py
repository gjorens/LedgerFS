"""Checks the sign-in gate of the cloud-only app (run without Firebase, so nobody can be signed in).
  python3 tests/gate-test.py http://localhost:8765/index.html
- the ledger screens are hidden and the sign-in note is shown
- there are no JavaScript errors
The full browser checks (browser-test.py) need a signed-in session and a reachable Firebase, so they are not run here.
"""
import sys
from playwright.sync_api import sync_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_timeout(1500)
    body_cls = page.evaluate("document.body.className")
    app_hidden = page.evaluate("getComputedStyle(document.getElementById('app')).display === 'none'")
    note_shown = page.evaluate("getComputedStyle(document.getElementById('gateNote')).display !== 'none'")
    browser.close()
ok = 'signed-out' in body_cls and app_hidden and note_shown and not errors
print('PASS' if ok else 'FAIL', '| signed-out class:', 'signed-out' in body_cls, '| ledger hidden:', app_hidden, '| note shown:', note_shown, '| errors:', errors)
sys.exit(0 if ok else 1)
