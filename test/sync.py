"""A brand-new visitor taps Guest: no code, no login. Usage: python3 test/sync.py SCREENSHOT_FOLDER"""
import sys, pathlib
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).resolve().parent
ns = {'__file__': str(here / 'e2e.py'), '__name__': 'stub'}
exec((here / 'e2e.py').read_text().split('shots = pathlib.Path')[0], ns)   # stand-in database only
base, tree = ns['base'], ns['tree']
url = (here.parent / 'www/index.html').as_uri()
shots = pathlib.Path(sys.argv[1]); shots.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    b = pw.chromium.launch(); errors = []
    def phone():
        c = b.new_context(viewport={'width': 390, 'height': 844})
        c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
        p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); p.goto(url); return p
    def guest():
        g = phone(); g.click('text=Watch as Guest'); return g
    a = phone()
    pick = lambda: a.locator('.sheet [data-i]').first.click()
    run = lambda r: a.click(f'[data-do=run][data-v="{r}"]')
    def openers():
        for r in ['s', 'ns', 'bw']: a.click(f'[data-do=pick][data-v={r}]'); pick()
    def make(page, name):
        page.click('text=+ New tournament'); page.fill('#name', name); page.fill('#overs', '2'); page.click('[data-do=add]')
        for k, n in enumerate(['Lions', 'Tigers']):
            page.locator('.tn').nth(k).fill(n); page.locator('.tp').nth(k).fill(f'{n} Ali\n{n} Babar\n{n} Faisal')
        page.click('[data-do=make]')
    def signin(page):
        page.evaluate("location.hash='#/settings'"); page.fill('#em', 'a@b.com'); page.fill('#pw', 'secret1'); page.click('[data-do=in]'); page.wait_for_selector('#rules')
        page.evaluate("location.hash='#/'")
    def open_match():
        a.evaluate("location.hash='#/'"); a.locator('a.tcard').first.click(); a.click('[data-do=tab][data-v=matches]'); a.locator('a.card.match').first.click()
    def live_ids():
        return [k for k, v in tree.get('featured', {}).items() if isinstance(v, dict) and v.get('live')]

    # ---- 1. organiser who is NOT signed in: warned, and guests see nothing
    make(a, 'Offline Cup'); a.locator('a.card').first.click(); a.locator('[data-do=start]').first.click()
    try: openers()
    except Exception: a.screenshot(path='/tmp/claude-0/-home-claude/63ff973a-a715-57be-8822-ed4f09873f9f/scratchpad/s/dbg.png', full_page=True); raise
    run(4)
    a.wait_for_selector('.sync.bad:has-text("NOT ONLINE")')
    g0 = guest(); g0.wait_for_selector('text=No live match right now'); g0.wait_for_timeout(500)
    assert g0.locator('.big').count() == 0 and not live_ids()
    print('PASS: scorer who is not online gets a red NOT ONLINE warning; guests correctly see nothing')

    # ---- 2. sign in, press the button: the match becomes visible to a guest with no code or link
    signin(a); open_match(); a.wait_for_selector('.sync.bad')
    a.click('[data-do=goon]'); a.wait_for_selector('.sync.ok')
    g0.wait_for_selector('.big:text("4/0")', timeout=25000)
    print('PASS: "Show this match to everyone" publishes it; the waiting guest is moved to the live score by itself')

    # ---- 3. new tournament, never shared by hand: starting the match puts it online automatically
    a.goto(url); make(a, 'Auto Cup'); a.locator('a.card').first.click()
    a.locator('[data-do=start]').first.click(); openers()
    try: a.wait_for_selector('.sync.ok', timeout=8000)
    except Exception: a.screenshot(path='/tmp/claude-0/-home-claude/63ff973a-a715-57be-8822-ed4f09873f9f/scratchpad/s/dbg3.png', full_page=True); print(a.evaluate('JSON.stringify([Sync.state, Sync.data.auth && Sync.data.auth.uid, location.hash])')); raise
    a.wait_for_timeout(800)
    tid = [k for k, v in tree['tournaments'].items() if v.get('name') == 'Auto Cup'][0]
    assert tree['tournaments'][tid]['owner'] == 'admin1' and tid in tree['featured'] and tree['featured'][tid]['live']
    g = guest(); g.wait_for_selector('text=Live now')   # two live tournaments are listed: the guest picks Auto Cup
    g.locator('.mut:text-is("Auto Cup") + a.card').click(); g.wait_for_selector('.score .big'); g.evaluate('window.__same = 1')
    print('PASS: starting a match online-publishes the tournament and lists it as live for guests (no manual Share)')

    # ---- 4. every kind of scoring action reaches the guest, without refreshing
    steps = [('run', '0'), ('run', '1'), ('run', '2'), ('run', '3')]
    def same():
        sc = a.locator('.score .big').inner_text(); g.wait_for_function if False else None
        for _ in range(100):
            if g.locator('.score .big').inner_text() == sc: return sc
            g.wait_for_timeout(100)
        raise AssertionError(f'guest still shows {g.locator(".score .big").inner_text()} but scorer has {sc}')
    for kind, v in steps:
        a.click(f'[data-do=run][data-v="{v}"]'); got = same()
    a.click('[data-do=ex][data-v=wd]'); a.locator('.sheet [data-i]').first.click(); same()
    a.click('[data-do=ex][data-v=nb]'); a.locator('.sheet [data-i]').first.click(); same()
    run(4); same()   # the free-hit ball
    a.click('[data-do=wicket]'); pick(); pick(); w = same(); assert '/1' in w, w
    a.click('[data-do=pick][data-v=ns]'); a.locator('.sheet [data-i]').last.click(); same()
    a.click('[data-do=pick][data-v=bw]'); a.locator('.sheet [data-i]').last.click(); same()
    run(6); same(); run(1); same()
    a.click('[data-do=undo]'); u = same()
    mid = [k for k in tree['tournaments'][tid]['matches']][0]
    balls = lambda: sum(len(x.get('balls', {}) if isinstance(x.get('balls'), dict) else x.get('balls', [])) for x in (lambda i: i if isinstance(i, list) else list(i.values()))(tree['tournaments'][tid]['matches'][mid]['innings']))
    assert balls() == 9, balls()   # 10 deliveries, one undone
    assert g.evaluate('window.__same') == 1, 'guest page was reloaded'
    print('PASS: runs 0,1,2,3,4,6,1, wide, no-ball, wicket, new batter and undo all reached the guest instantly, with no refresh')

    # ---- 5. the status card and the "what do guests see" check
    a.wait_for_selector('.sync.ok'); a.click('[data-do=diag]'); a.wait_for_selector('.dgrow')
    a.wait_for_function if False else None
    for _ in range(50):
        if a.locator('.dgrow').count() >= 6: break
        a.wait_for_timeout(100)
    rows = a.locator('.dgrow.bad').count(); assert rows == 0, a.locator('#dg').inner_text()
    assert 'balls' in a.locator('#dg').inner_text()
    print('PASS: "Test what guests see" reads the database as a guest and reports every check as OK')
    a.click('[data-close]')

    # ---- 6. signed out in the middle of a match: warned instead of showing "Uploading" forever
    a.evaluate('Sync.signOut()'); run(1); a.wait_for_selector('text=not uploaded yet')
    a.evaluate('window.location.reload()'); a.wait_for_selector('text=not uploaded yet')
    print('PASS: a scorer who gets signed out is told scores are not uploaded (not "Uploading" forever), also after reopening')

    # ---- 7. sign back in: the waiting ball uploads by itself
    signin(a); open_match(); a.wait_for_selector('.sync.ok', timeout=15000)
    a.wait_for_timeout(500); same()
    print('PASS: after signing in again the waiting ball uploads and the guest catches up')
    assert not errors, errors
    b.close()
