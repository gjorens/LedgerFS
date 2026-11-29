# USD to CAD rate test (Playwright). Serve the app at http://localhost:8765/ first.
import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        async def ok(route):
            await route.fulfill(status=200, content_type='application/json', body=json.dumps({"amount":1.0,"base":"USD","date":"2026-11-27","rates":{"CAD":1.3712}}))
        await pg.route('https://api.frankfurter.dev/**', ok)
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_timeout(600)
        await pg.evaluate("() => { state.data = newData(); document.body.classList.remove('signed-out'); }")
        r1 = await pg.evaluate("async () => { const ok = await refreshUsdCad(true); return {ok, usdcad: state.data.settings.usdcad, asOf: state.data.settings.usdcadAsOf, source: state.data.settings.usdcadSource}; }")
        print('1 live rate fetched:', r1)
        r2 = await pg.evaluate("async () => { state.data.settings.usdcadSource = 'file'; state.data.settings.usdcad = 1.40; state.data.settings.usdcadCheckedAt = null; return await refreshUsdCad(false); }")
        print('2 file rate is not overwritten automatically:', r2 is False)
        r3 = await pg.evaluate("async () => { const ok = await refreshUsdCad(true); return {ok, usdcad: state.data.settings.usdcad, source: state.data.settings.usdcadSource}; }")
        print('3 manual update replaces the file rate:', r3)
        await pg.unroute('https://api.frankfurter.dev/**')
        await pg.route('https://api.frankfurter.dev/**', lambda route: route.abort())
        await pg.route('https://api.frankfurter.app/**', lambda route: route.abort())
        r4 = await pg.evaluate("async () => { state.data.settings.usdcad = 1.3712; state.data.settings.usdcadSource='live'; const ok = await refreshUsdCad(true); return {ok, usdcad: state.data.settings.usdcad}; }")
        print('4 blocked service keeps the last rate:', r4)
        print('errors:', errs)
        await b.close()
asyncio.run(main())
