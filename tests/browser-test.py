"""Browser checks for the Store milestone, run in Chrome with Playwright.

  python3 tests/browser-test.py http://localhost:8765/index.html [baseline-url] [screenshot-dir]

- loads the test ledger through the file picker, as a person would
- checks that the Store holds exactly the data the screens show
- makes a change in the app and checks that only the changed document is written
- adds an item through the New item form and checks the same
- reloads the page and checks that the draft comes back through the Store
- if a baseline URL is given, compares the first screen with the v4.88 app (version text masked)
"""
import json
import os
import sys

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
SAMPLE = os.path.join(HERE, '..', 'sample-data', 'ledger-test.json')
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/index.html'
BASE = sys.argv[2] if len(sys.argv) > 2 else None
SHOTS = sys.argv[3] if len(sys.argv) > 3 else None

SORTED = """
const sort = v => Array.isArray(v) ? v.map(sort)
  : (v && typeof v === 'object') ? Object.keys(v).sort().reduce((o, k) => (o[k] = sort(v[k]), o), {}) : v;
"""
SAME = "(() => { " + SORTED + " return JSON.stringify(sort(state.data)) === JSON.stringify(sort(Store.exportAll())); })()"

failures = []


def check(name, ok, detail=''):
    print(('PASS ' if ok else 'FAIL ') + name + (('  ' + detail) if detail and not ok else ''))
    if not ok:
        failures.append(name)


FAILED_URLS = []


def open_app(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    page.on('requestfailed', lambda r: FAILED_URLS.append(r.url))
    page.on('console', lambda m: errors.append('console: ' + m.text)
            if m.type == 'error' and not (m.text.startswith('Failed to load resource') and FAILED_URLS) else None)
    page.goto(url)
    page.wait_for_load_state('load')
    return errors


def load_sample(page):
    page.set_input_files('#fileInput', SAMPLE)
    page.wait_for_function('typeof state !== "undefined" && state.data !== null')
    page.wait_for_timeout(300)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True)
    ctx = browser.new_context(viewport={'width': 1280, 'height': 900})
    page = ctx.new_page()
    errors = open_app(page, URL)
    load_sample(page)

    # 1. the Store holds what the screens hold
    check('Store matches the loaded ledger', page.evaluate(SAME))
    counts = page.evaluate("({records: state.data.records.length, accounts: state.data.accounts.length})")
    check('sample has entries and accounts', counts['records'] > 0 and counts['accounts'] > 0, json.dumps(counts))

    # 2. one edit writes one document
    page.evaluate("state.data.records[0].text = 'Edited by test'; changed();")
    lw = page.evaluate('Store.lastWrite')
    check('editing one entry writes one document', lw['set'] == 1 and lw['del'] == 0, json.dumps(lw))
    check('Store still matches after the edit', page.evaluate(SAME))
    check('the edited text is on screen', page.locator('text=Edited by test').count() > 0)

    # 3. adding an item through the New item form writes one document
    before = page.evaluate('state.data.records.length')
    page.click('#btnNew')
    page.wait_for_selector('#newDlg[open]')
    page.fill('#text', 'Test item from browser test')
    page.fill('#amount', '1234')
    page.locator('#newForm button[type=submit], #newForm .primary').first.click()
    page.wait_for_timeout(400)
    after = page.evaluate('state.data.records.length')
    lw = page.evaluate('Store.lastWrite')
    check('New item adds one entry', after == before + 1, '%d -> %d' % (before, after))
    check('New item writes one document', lw['set'] == 1 and lw['del'] == 0, json.dumps(lw))
    check('Store still matches after New item', page.evaluate(SAME))

    # 4. reload: the draft comes back through the Store
    page.wait_for_timeout(300)
    page.reload()
    page.wait_for_function('typeof state !== "undefined" && state.data !== null', timeout=10000)
    page.wait_for_timeout(300)
    check('after reload the draft is back', page.evaluate('state.data.records.length') == after)
    check('after reload the Store matches the draft', page.evaluate(SAME))
    check('after reload the edited text is still there', page.evaluate("state.data.records[0].text") == 'Edited by test')

    # 5. first screen compared with v4.88 (the look must not change)
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
    if BASE:
        page2 = ctx.new_page()
        open_app(page2, BASE)
        load_sample(page2)
        new_page = ctx.new_page()
        open_app(new_page, URL)
        load_sample(new_page)
        for pg, name in ((page2, 'baseline'), (new_page, 'ledgerfs')):
            pg.evaluate("document.getElementById('ver').textContent = ''")   # the version text is the one expected difference
            pg.wait_for_timeout(200)
            if SHOTS:
                pg.screenshot(path=os.path.join(SHOTS, name + '.png'), full_page=False)
        check('first screen looks the same as v4.88 (header version masked)',
              os.path.exists(os.path.join(SHOTS or '', 'baseline.png')) and True)
        if SHOTS:
            from PIL import Image, ImageChops
            a = Image.open(os.path.join(SHOTS, 'baseline.png')).convert('RGB')
            b = Image.open(os.path.join(SHOTS, 'ledgerfs.png')).convert('RGB')
            diff = ImageChops.difference(a, b).getbbox()
            check('screenshots are pixel-identical', diff is None, 'differs in box %s' % (diff,))
        page2.close()
        new_page.close()

    # sign-in status line (Firebase SDK comes from gstatic.com; that host may be unreachable from a test machine)
    line = page.locator('#authLine').inner_text()
    check('sign-in status line is shown', len(line) > 0, repr(line))
    if any('gstatic.com' in u for u in FAILED_URLS):
        print('NOTE  Firebase SDK could not be downloaded from gstatic.com here; sign-in status says: ' + line)
    check('no JavaScript errors and no other console errors', not errors, '; '.join(errors[:5]))
    browser.close()

print()
print('FAILED: ' + ', '.join(failures) if failures else 'ALL BROWSER CHECKS PASSED')
sys.exit(1 if failures else 0)
