"""Cricket Live Pro: language and Urdu layout, names never translated, location, player search, notifications,
website update flow with the service worker, offline start, and the APK start page.
Chromium only, stand-in database. Usage: python3 test/pro.py"""
import sys, pathlib, functools, threading, tempfile, subprocess, shutil
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).resolve().parent
ns = {'__file__': str(here / 'e2e.py'), '__name__': 'stub'}
exec((here / 'e2e.py').read_text().split('shots = pathlib.Path')[0], ns)   # stand-in database only
base, tree = ns['base'], ns['tree']
root = here.parent
folder = pathlib.Path(tempfile.mkdtemp())
subprocess.run([sys.executable, str(root / 'tools/build_web.py'), str(folder / 'index.html')], check=True, capture_output=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'max-age=600'); super().end_headers()   # a cache that would hide updates if the app did not bypass it
web = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(folder))); web.daemon_threads = True
threading.Thread(target=web.serve_forever, daemon=True).start()
site = f'http://127.0.0.1:{web.server_port}'
ok = lambda m: print('PASS:', m)

with sync_playwright() as pw:
    b = pw.chromium.launch(); errors = []
    def ctx():
        c = b.new_context(viewport={'width': 390, 'height': 844})
        c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
        return c
    def page(c, url):
        p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: m.type == 'error' and 'ERR_' not in m.text and 'fonts' not in m.text and '401' not in m.text and errors.append(m.text))
        p.goto(url); return p

    # ---------- tournament with names that look like app words
    c = ctx(); a = page(c, site + '/')
    a.click('#nav a[href="#/settings"]'); a.fill('#em', 'a@b.com'); a.fill('#pw', 'secret1'); a.click('[data-do=in]'); a.wait_for_selector('[data-do=restore]')
    a.click('#back'); a.click('text=+ New tournament'); a.fill('#name', 'Live Cup'); a.fill('#place', 'Nowshera'); a.fill('#overs', '1')
    for i, (n, pl) in enumerate([('Home', 'Wide\nYes\nOut'), ('Players', 'Ali Raza\nBabar Shah\nFaisal Iqbal')]):
        a.locator('.tn').nth(i).fill(n); a.locator('.tp').nth(i).fill(pl)
    a.click('[data-do=make]'); a.wait_for_selector('text=Nowshera')
    a.click('[data-do=share]'); a.wait_for_selector('#lk'); a.click('[data-close]'); a.wait_for_timeout(500)
    tid = next(iter(tree['tournaments'])); assert tree['tournaments'][tid]['place'] == 'Nowshera'
    ok('location saved with the tournament and shown (Nowshera typed by the user, not built into the app)')
    a.click('[data-do=place]'); a.fill('#pl', 'Peshawar'); a.click('#ok'); a.wait_for_selector('.tourhead >> text=Peshawar')
    a.wait_for_timeout(600); assert tree['tournaments'][tid]['place'] == 'Peshawar'
    ok('location can be edited and the change reaches the database')

    # ---------- language
    assert a.evaluate('document.documentElement.dir') == 'ltr'
    a.click('#nav a[href="#/settings"]'); a.click('[data-do=lang][data-v=ur]')
    assert a.evaluate('document.documentElement.dir') == 'rtl' and a.evaluate('document.documentElement.lang') == 'ur'
    assert 'ہوم' in a.inner_text('#nav') and 'ترتیبات' in a.inner_text('#top')
    a.reload(); assert a.evaluate('document.documentElement.dir') == 'rtl', 'language not remembered'
    ok('Urdu: right-to-left, translated menu, remembered after reopening')
    a.goto(site + '/#/'); a.wait_for_selector('.tcard')
    assert a.inner_text('.tcard b') == 'Live Cup' and 'Peshawar' in a.inner_text('.tcard'), 'user text changed'
    a.click('.tcard'); a.click('[data-do=tab][data-v=teams]')
    assert [x.strip() for x in a.locator('.teamhead b').all_inner_texts()] == ['Home', 'Players']
    names = a.locator('.person .grow b').all_inner_texts()
    assert names[:3] == ['Wide', 'Yes', 'Out'], names
    assert 'ٹیمیں' in a.inner_text('.tabs') and 'میچز' in a.inner_text('.tabs')
    ok('Urdu: team, player, tournament and place names stay exactly as typed, even when they match app words')
    a.click('[data-do=tab][data-v=matches]'); a.locator('a.card.match').first.click(); a.locator('[data-do=start]').first.click()
    for r in ['s', 'ns', 'bw']: a.click(f'[data-do=pick][data-v={r}]'); a.locator('.sheet [data-i]').first.click()
    a.click('[data-do=run][data-v="4"]'); a.wait_for_selector('.big:text("4/0")')
    assert 'اوورز' in a.inner_text('.score') and a.inner_text('.score .big') == '4/0'
    ok('Urdu: live scoring screen translated, numbers untouched')
    a.click('[data-do=vlink]'); assert 'یوٹیوب' in a.inner_text('.sheet'); a.click('.sheet [data-close]')
    a.evaluate('Lang.set("en")'); a.reload(); a.wait_for_selector('.big')

    # ---------- players search, filters; notifications
    a.goto(site + '/#/players'); a.wait_for_selector('.pcard')
    assert a.locator('.pcard').count() == 6
    a.fill('#q', 'ali'); assert a.locator('.pcard').count() == 1 and 'Ali Raza' in a.inner_text('.pcard')
    a.fill('#q', ''); a.select_option('#ft', 'Home'); assert a.locator('.pcard').count() == 3
    a.select_option('#ft', ''); a.fill('#q', 'zzz'); a.wait_for_selector('text=No players found.')
    a.fill('#q', ''); a.goto(site + '/#/t/' + tid + '/p/1_0'); a.click('[data-do=edit]'); a.select_option('#pr', 'Bowler'); a.click('#ok')
    a.goto(site + '/#/players'); a.select_option('#fr', 'Bowler'); assert a.locator('.pcard').count() == 1
    ok('players: search, team filter, role filter')
    a.goto(site + '/#/alerts'); a.wait_for_selector('.note.live'); assert 'Live now' in a.inner_text('.note.live')
    ok('notifications list shows the live match')

    # ---------- website update reaches an open app (service worker, cache that says 10 minutes)
    u = ctx(); p = page(u, site + '/'); p.evaluate('navigator.serviceWorker.ready.then(() => 1)'); p.wait_for_timeout(1000)
    p.click('#nav a[href="#/settings"]'); assert '2.0.0' in p.inner_text('.card:has-text("Current web version")')
    p.fill('#em', 'a@b.com'); p.fill('#pw', 'secret1'); p.click('[data-do=in]'); p.wait_for_selector('[data-do=restore]'); p.wait_for_timeout(800)
    n_before = p.evaluate('Object.keys(Sync.data.tours).length'); assert n_before >= 1
    p.click('[data-do=upd]'); p.wait_for_selector('text=You have the latest version.')
    html = (folder / 'index.html').read_text(); (folder / 'index.html').write_text(html.replace("var WEB_VERSION = '2.0.0'", "var WEB_VERSION = '2.0.1'"))
    p.click('[data-do=upd]'); p.wait_for_selector('text=A new version is available. (2.0.1)')
    p.click('[data-do=apply]'); [p.wait_for_timeout(300) for _ in range(50) if not (lambda: (lambda: p.evaluate('typeof WEB_VERSION !== "undefined" && WEB_VERSION'))())() == '2.0.1']
    assert p.evaluate('WEB_VERSION') == '2.0.1', 'page did not update'
    assert p.evaluate('Sync.data.auth && Sync.data.auth.email') == 'a@b.com' and p.evaluate('Object.keys(Sync.data.tours).length') == n_before
    ok('Check for Updates finds a newer website version, Update now loads it, login and tournaments kept (cache could not hide it)')
    # offline start: the saved copy opens
    u.set_offline(True); p.reload(); p.wait_for_selector('text=Cricket Live Pro'); assert p.evaluate('typeof Sync') == 'object'
    u.set_offline(False)
    ok('offline: the app opens from its saved copy')
    # auto-check banner and the switch
    (folder / 'index.html').write_text(html)
    q = page(ctx(), site + '/'); (folder / 'index.html').write_text(html.replace("var WEB_VERSION = '2.0.0'", "var WEB_VERSION = '2.0.2'")); q.wait_for_selector('#upd:not([hidden])', timeout=10000); assert 'Update now' in q.inner_text('#upd')
    q.click('[data-upd=no]')
    off = ctx(); off.add_init_script('localStorage.setItem("ukc.pref", JSON.stringify({auto:false}))'); r = page(off, site + '/'); r.wait_for_timeout(4500)
    assert r.locator('#upd:not([hidden])').count() == 0
    ok('auto-check on opening shows an update banner, and stays quiet when switched off')
    (folder / 'index.html').write_text(html)

    # ---------- APK start page. Android's WebView in the app has no navigation handler, so the start page must never navigate.
    import re, time
    loader_src = (root / 'tools/loader.html').read_text()
    assert not re.search(r"location\s*\.\s*(replace|assign|href)|location\s*=|window\.open|http-equiv=.refresh|\.click\(\)", loader_src), 'start page must not navigate'
    ok('start page source contains no navigation (no location change, window.open, refresh tag)')
    apk = pathlib.Path(tempfile.mkdtemp()); (apk / 'app').mkdir()
    (apk / 'index.html').write_text(loader_src); (apk / 'old.html').write_text('<title>old page</title>')
    for f in (root / 'www').iterdir(): shutil.copy(f, apk / 'app' / f.name)
    SITE = 'https://umairkhan55912-bot.github.io/Cricket-/'
    built = (folder / 'index.html').read_text()
    cors = {'access-control-allow-origin': '*', 'content-type': 'text/html'}
    data = "localStorage.setItem('ukc.v1', JSON.stringify({tours:{x:{id:'x',name:'Saved Cup',overs:6,teams:[{name:'A',players:['p','q']},{name:'B',players:['r','s']}],matches:{},created:1}},cfg:{},auth:null,dirty:{},watched:{}}))"
    def open_start(c2, handler, wait=2500):
        c2.route(SITE + '**', handler); pg = c2.new_page(); navs = []
        pg.on('framenavigated', lambda f: f == pg.main_frame and navs.append(f.url)); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto((apk / 'index.html').as_uri()); pg.wait_for_timeout(wait); return pg, navs
    c3 = b.new_context(viewport={'width': 390, 'height': 800}); c3.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
    old = c3.new_page(); old.goto((apk / 'old.html').as_uri()); old.evaluate(data); old.close()      # data stored by the earlier pages
    pg, navs = open_start(c3, lambda r: r.fulfill(body=built, headers=cors))
    assert len(navs) == 1, navs
    assert pg.evaluate("typeof UKC_FROM !== 'undefined'") and pg.evaluate('WEB_VERSION').startswith('2.0'), 'live page not shown'
    pg.wait_for_selector('text=Saved Cup'); pg.click('#nav a[href="#/settings"]'); pg.wait_for_selector('text=Live website')
    ok('online: the latest website page is shown inside the app with no page navigation, and the earlier saved tournament (Saved Cup) is still visible')
    assert pg.evaluate("localStorage.getItem('ukc.page') !== null") and 'Saved Cup' in pg.evaluate("localStorage.getItem('ukc.v1')"); pg.close()
    pg, navs = open_start(c3, lambda r: r.abort())                                                   # same phone, now offline
    assert len(navs) == 1 and pg.evaluate("typeof UKC_FROM !== 'undefined'"); pg.wait_for_selector('text=Saved Cup')
    ok('offline after one online visit: the saved copy of the latest page opens, data still visible'); pg.close()
    c4 = b.new_context(viewport={'width': 390, 'height': 800})
    pg, navs = open_start(c4, lambda r: r.abort())                                                   # never online, nothing saved
    assert len(navs) == 1, navs; fr = [f for f in pg.frames if f.url.endswith('/app/index.html')]; assert fr, [f.url for f in pg.frames]
    fr[0].wait_for_selector('#top'); assert 'Cricket Live Pro' in fr[0].inner_text('#top') or 'Cricket Live Pro' in fr[0].inner_text('body')
    ok('first start with no internet: the copy stored inside the APK opens in a frame, no navigation'); pg.close()
    c5 = b.new_context(viewport={'width': 390, 'height': 800})
    pg, navs = open_start(c5, lambda r: r.fulfill(body='<html>GitHub is down</html>', headers=cors))
    assert len(navs) == 1 and [f for f in pg.frames if f.url.endswith('/app/index.html')]
    ok('a junk reply from the website is rejected and the saved copy opens'); pg.close()
    c6 = b.new_context(viewport={'width': 390, 'height': 800})
    def slow(r): time.sleep(9); r.fulfill(body=built, headers=cors)
    pg, navs = open_start(c6, slow, wait=7600)
    assert len(navs) == 1 and [f for f in pg.frames if f.url.endswith('/app/index.html')], 'stuck waiting for a slow website'
    ok('a website that takes 9 seconds does not leave the app stuck: the saved copy opens after 6 seconds'); pg.close()
    assert not errors, errors
    b.close()
