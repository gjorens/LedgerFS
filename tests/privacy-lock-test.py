# Privacy lock regression test (Playwright). Needs the app served at http://localhost:8765/ (python3 -m http.server 8765).
import asyncio
from playwright.async_api import async_playwright
SETUP = """(tabs) => {
  state.data = newData();
  state.data.accounts.push({id:'a1', name:'Chequing', type:'chequing', opening:0, openDate:'2026-01-01'});
  state.data.settings.pin = {salt:'s', hash:'h', tabs};
  state.unlocked = new Set(); state.lastAct = Date.now(); lsSet(VIEW_KEY, 'accounts');
  document.body.classList.remove('signed-out'); render();
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1000,'height':800})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_timeout(600)
        await pg.evaluate(SETUP, ['accounts']); await pg.wait_for_timeout(200)
        await pg.evaluate("() => { openSettings(); }")
        print('0 Accounts is offered in the lock settings:', await pg.evaluate("() => [...document.querySelectorAll('#pinTabs input')].map(i => i.value).includes('accounts')"))
        await pg.evaluate("() => closeDialogs()")
        r = await pg.evaluate("() => ({lockShown: !!document.querySelector('#viewPage .lockbox'), acctPaneHidden: $('acctPane').hidden})")
        print('1 Accounts locked -> lock screen, account screen hidden:', r)
        # 2 Forgot, then Cancel
        await pg.click('#viewPage .lockbox button:has-text("Forgot the PIN?")'); await pg.wait_for_timeout(200)
        await pg.click('#askNo'); await pg.wait_for_timeout(200)
        print('2 Forgot then Cancel -> PIN kept:', await pg.evaluate("() => !!state.data.settings.pin"), '| lock still shown:', await pg.evaluate("() => !!document.querySelector('#viewPage .lockbox')"))
        # 3 Idle with a window open: unlock, open Settings, go idle 6 minutes
        await pg.evaluate("() => { state.unlocked.add('accounts'); render(); openSettings(); state.lastAct = Date.now() - 6*60000; }")
        await pg.wait_for_timeout(21000)
        print('3 Idle 6 min with Settings open -> window closed and locked again:', await pg.evaluate("() => ({settingsOpen: $('settingsDlg').open, lockShown: !!document.querySelector('#viewPage .lockbox')})"))
        # 4 Hidden (sleep) with a window open
        await pg.evaluate("() => { state.unlocked.add('accounts'); render(); openSettings(); }")
        await pg.evaluate("() => { Object.defineProperty(document, 'hidden', {configurable:true, get: () => true}); document.dispatchEvent(new Event('visibilitychange')); }")
        print('4 Hidden with Settings open -> window closed, locked:', await pg.evaluate("() => ({settingsOpen: $('settingsDlg').open, lockShown: !!document.querySelector('#viewPage .lockbox')})"))
        await pg.evaluate("() => Object.defineProperty(document, 'hidden', {configurable:true, get: () => false})")
        # 4b Switching to another app on a Mac: the window loses focus (blur), the page stays visible
        await pg.evaluate("() => { state.unlocked.add('accounts'); render(); openSettings(); window.dispatchEvent(new Event('blur')); }")
        print('4b Window loses focus with Settings open -> window closed, locked:', await pg.evaluate("() => ({settingsOpen: $('settingsDlg').open, lockShown: !!document.querySelector('#viewPage .lockbox')})"))
        # 5 Forgot with OK (hook returns true): PIN removed, sign-out attempted
        await pg.evaluate("() => { globalThis.__askHook = () => Promise.resolve(true); state.data.settings.pin = {salt:'s',hash:'h',tabs:['accounts']}; render(); openSettings(); $('pinForgotBtn').hidden = false; [...document.querySelectorAll('#settingsDlg details')].forEach(d => d.open = d.querySelector('summary').textContent.trim() === 'Privacy lock'); }")
        await pg.click('#pinForgotBtn'); await pg.wait_for_timeout(300)
        print('5 Forgot with OK -> PIN removed, Settings closed:', await pg.evaluate("() => ({pinGone: !state.data.settings.pin, settingsOpen: $('settingsDlg').open})"))
        print('errors:', errs)
        await b.close()
asyncio.run(main())
