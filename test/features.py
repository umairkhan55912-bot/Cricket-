"""Upgrade from an earlier version with saved data, then the new features, organiser and guest.
Usage: python3 test/features.py OLD_WWW_FOLDER SCREENSHOT_FOLDER"""
import sys, threading, functools, pathlib, shutil, tempfile, io
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

here = pathlib.Path(__file__).resolve().parent
ns = {'__file__': str(here / 'e2e.py'), '__name__': 'stub'}
exec((here / 'e2e.py').read_text().split('shots = pathlib.Path')[0], ns)   # stand-in database only
base, tree = ns['base'], ns['tree']
old, shots = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); shots.mkdir(parents=True, exist_ok=True)
site = pathlib.Path(tempfile.mkdtemp()); shutil.copytree(old, site, dirs_exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
web = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(site))); web.daemon_threads = True
threading.Thread(target=web.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{web.server_port}/index.html'

def png(colour):
    img = Image.new('RGB', (900, 1200), colour); ImageDraw.Draw(img).ellipse((200, 150, 700, 700), fill=(240, 200, 170))
    b = io.BytesIO(); img.save(b, 'PNG'); return {'name': 'p.png', 'mimeType': 'image/png', 'buffer': b.getvalue()}

with sync_playwright() as pw:
    b = pw.chromium.launch(); errors = []
    def phone(address):
        c = b.new_context(viewport={'width': 390, 'height': 844})
        c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
        c.route('https://www.youtube-nocookie.com/**', lambda r: r.fulfill(body='<body style="background:#333;color:#fff">video placeholder', content_type='text/html'))
        p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); p.goto(address); return p
    a = phone(url)
    pick = lambda: a.locator('.sheet [data-i]').first.click()
    run = lambda r: a.click(f'[data-do=run][data-v="{r}"]')
    def openers():
        for r in ['s', 'ns', 'bw']: a.click(f'[data-do=pick][data-v={r}]'); pick()
    # ---- earlier version: account, tournament, share, a few balls
    a.click('[data-do=setup]'); a.fill('#em', 'a@b.com'); a.fill('#pw', 'secret1'); a.click('[data-do=in]'); a.wait_for_selector('[data-do=restore]')
    a.click('#back'); a.click('text=+ New tournament'); a.fill('#name', 'Old Cup'); a.fill('#overs', '1')
    for i, n in enumerate(['Lahore Lions', 'Karachi Kings']):
        a.locator('.tn').nth(i).fill(n); a.locator('.tp').nth(i).fill('Ali Raza\nBabar Shah\nFaisal Iqbal')
    a.click('[data-do=make]'); a.click('[data-do=share]'); a.wait_for_selector('#lk'); link = a.input_value('#lk'); a.click('[data-close]')
    a.locator('a.card').first.click(); a.locator('[data-do=start]').first.click(); openers(); run(4); run(1)
    a.wait_for_selector('text=Live viewers are up to date')
    tid = next(k for k in tree['tournaments']); before = str(tree['tournaments'][tid]['matches'])
    # ---- upgrade in place
    shutil.rmtree(site); shutil.copytree(here.parent / 'www', site); a.reload()
    a.wait_for_selector('.big:text("5/0")'); assert str(tree['tournaments'][tid]['matches']) == before, 'upgrade changed saved scores'
    assert a.evaluate('Sync.data.auth.email') == 'a@b.com'
    print('PASS: upgrade kept login, tournament, share link and score')
    match_url = a.url; home = match_url.split('/m/')[0]
    # ---- logo, photos, profile
    a.goto(home); a.click('[data-do=tab][data-v=teams]')
    with a.expect_file_chooser() as f: a.click('[data-do=logo][data-v="0"]')
    f.value.set_files(png((20, 90, 160))); a.wait_for_selector('img.face.logo')
    for key, col in [('0_0', (160, 30, 60)), ('0_1', (30, 120, 70)), ('1_0', (120, 80, 160))]:
        a.goto(f'{home}/p/{key}')
        with a.expect_file_chooser() as f: a.click('[data-do=photo]')
        f.value.set_files(png(col)); a.wait_for_selector('.hero img.face')
    a.goto(f'{home}/p/0_0'); a.click('[data-do=edit]'); a.fill('#pn', 'Ali Raza Khan'); a.select_option('#pr', 'All-rounder'); a.fill('#pa', 'Opens the batting.'); a.click('#ok')
    a.wait_for_selector('.hero >> text=All-rounder')
    # ---- date, video
    a.goto(match_url); a.click('[data-do=date]'); a.fill('#dt', '2026-12-12T17:00'); a.click('#ok')
    a.click('[data-do=vlink]'); a.click('.sheet >> text=YouTube'); a.fill('#yt', 'https://evil.example/x'); a.click('#ok'); a.wait_for_selector('text=not a YouTube video link')
    a.fill('#yt', 'https://youtu.be/dQw4w9WgXcQ'); a.click('#ok'); a.click('[data-do=vlive]')
    g = phone(url + '#' + link.split('#')[1]); g.wait_for_selector('text=Old Cup'); g.wait_for_selector('text=● VIDEO'); g.locator('a.card').first.click()
    g.wait_for_selector('#video iframe'); g.wait_for_selector('text=● LIVE VIDEO'); g.wait_for_selector('.player.strike')
    g.evaluate('document.querySelector("#video iframe").dataset.same = "1"')
    run(0); a.wait_for_timeout(300); run(6); g.wait_for_selector('.big:text("11/0")')
    assert g.eval_on_selector('#video iframe', 'e => e.dataset.same') == '1', 'video reloaded on a score update'
    assert g.locator('.player img.face').count() >= 1 and g.locator('.bowler').count() == 1
    assert g.locator('.pad, [data-do=photo], [data-do=vlive], [data-do=date]').count() == 0, 'guest got organiser controls'
    g.screenshot(path=str(shots / 'live.png'), full_page=True)
    a.wait_for_timeout(4000); a.evaluate('window.scrollTo(0,0)')
    a.screenshot(path=str(shots / 'organiser.png'))
    assert a.locator('#video iframe').count() == 0  # not on the organiser screen
    assert a.locator('.pad').bounding_box()['y'] + a.locator('.pad').bounding_box()['height'] <= 844, 'scoring buttons need scrolling'
    a.click('[data-do=vlive]'); g.wait_for_selector('text=MATCH VIDEO')
    # ---- finish the match, player of the match
    for _ in range(2): run(0)
    a.click('[data-do=second]'); openers(); run(6); run(6)
    g.wait_for_selector('text=won by 2 wickets')
    a.click('[data-do=potm]'); pick(); g.wait_for_selector('text=PLAYER OF THE MATCH')
    g.click('#back'); g.click('[data-do=filter][data-v=done]'); assert g.locator('a.card.match').count() == 1
    g.screenshot(path=str(shots / 'fixtures.png'))
    g.click('[data-do=tab][data-v=stats]'); g.wait_for_selector('text=Top run scorers'); g.screenshot(path=str(shots / 'stats.png'), full_page=True)
    g.locator('a.person').first.click(); g.wait_for_selector('text=Strike rate'); g.screenshot(path=str(shots / 'profile.png'), full_page=True)
    assert g.locator('[data-do=photo], [data-do=edit]').count() == 0
    t = tree['tournaments'][tid]
    assert set(t['media']) == {'t0', 'p0_0', 'p0_1', 'p1_0'}
    print('Largest picture, characters:', max(map(len, t['media'].values())))
    # ---- guest has no way to write: no token is ever sent, and the stand-in refuses
    status = g.evaluate(f'fetch("{base}/tournaments/{tid}/name.json", {{method:"PUT", body:\'"x"\'}}).then(r => r.status)')
    assert status == 401
    assert not errors, errors
    print('PASS: photos, logo, profile, date, video, scorecard, Player of the Match and stats reached the guest')
    b.close()
