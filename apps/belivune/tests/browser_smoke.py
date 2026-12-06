"""Browser smoke test (optional). Needs: pip install playwright && playwright install chromium.
Serve dist first:  python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
Run:  python3 tests/browser_smoke.py   [CHROME=/path/to/chrome]"""
import json, os, sys
from playwright.sync_api import sync_playwright
U = os.environ.get('URL', 'http://127.0.0.1:4173/'); EXE = os.environ.get('CHROME')
V11 = {"version":2,"theme":"night","motion":True,"entries":[{"id":"e1","at":"2026-10-12T10:05:00Z","text":"Earlier thought"}],"sessions":[],
       "personal":{"name":"Akshay","anchor":"Be present"},"becoming":{"goal":"follow","sign":"Keep one promise","promises":{},"evidence":[]},
       "growth":{"purpose":{"value":"Patience","care":"Family","step":"Listen"},"tarot":None},"numerology":{"enabled":True,"birth":"1991-07-28"}}
ROUTES = ['today','explore','journal','me','settings','chart','numbers','tarot','journeys','purpose','plans','privacy']
fails = []
with sync_playwright() as p:
    b = p.chromium.launch(**({'executable_path': EXE} if EXE else {}))
    for lang in ['en', 'ar']:
        c = b.new_context(viewport={'width': 390, 'height': 844}, timezone_id='Asia/Kuala_Lumpur'); pg = c.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto(U + 'app.html'); pg.evaluate("v => { localStorage.clear(); localStorage.setItem('belivune-v2', JSON.stringify(v)); }", V11)
        pg.reload(); pg.wait_for_selector('section[data-route="today"]', timeout=5000)
        st = pg.evaluate("JSON.parse(localStorage.getItem('belivune-v3'))")
        if not st or st['entries'][0]['text'] != 'Earlier thought' or st['profile']['name'] != 'Akshay': fails.append(lang + ': migration')
        if pg.query_selector('.onb'): fails.append(lang + ': onboarding shown to migrated user')
        if lang == 'ar': pg.evaluate("BV.commit(s=>{s.settings.lang='ar'});BV.applySettings()")
        for r in ROUTES:
            pg.evaluate(f"BV.go('{r}')")
            try: pg.wait_for_selector(f'section[data-route="{r}"]', timeout=4000)
            except Exception: fails.append(f'{lang}:{r} did not render'); continue
            unl = pg.evaluate("[...document.querySelectorAll('#main button, .tabbar button')].filter(b=>!(b.textContent.trim()||b.getAttribute('aria-label'))).length")
            if unl: fails.append(f'{lang}:{r} {unl} unlabeled buttons')
        if lang == 'ar' and pg.evaluate("document.documentElement.dir") != 'rtl': fails.append('ar: dir not rtl')
        if errs: fails.append(f'{lang}: errors {errs[:3]}')
        c.close()
    b.close()
print('FAIL\n' + '\n'.join(fails) if fails else f'PASS browser smoke: v11 migration, {len(ROUTES)} routes × 2 languages render, no console errors, every button labelled')
sys.exit(1 if fails else 0)
