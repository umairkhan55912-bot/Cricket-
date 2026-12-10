"""The app's local page plays video through the website, for a guest. Chromium only, YouTube replaced by a stub.
Usage: python3 test/video.py SCREENSHOT_FOLDER"""
import sys, pathlib, functools, threading, tempfile, subprocess
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).resolve().parent
ns = {'__file__': str(here / 'e2e.py'), '__name__': 'stub'}
exec((here / 'e2e.py').read_text().split('shots = pathlib.Path')[0], ns)   # stand-in database only
base, tree = ns['base'], ns['tree']
shots = pathlib.Path(sys.argv[1]); shots.mkdir(parents=True, exist_ok=True)
folder = pathlib.Path(tempfile.mkdtemp())
subprocess.run([sys.executable, str(here.parent / 'tools/build_web.py'), str(folder / 'index.html')], check=True, capture_output=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
web = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(folder))); web.daemon_threads = True
threading.Thread(target=web.serve_forever, daemon=True).start()
site, app = f'http://127.0.0.1:{web.server_port}', (here.parent / 'www/index.html').as_uri()
referers = []

with sync_playwright() as pw:
    b = pw.chromium.launch(); errors = []
    def phone(address, width=390, height=844):
        c = b.new_context(viewport={'width': width, 'height': height})
        c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
        def tube(route):
            referers.append(route.request.headers.get('referer', ''))
            route.fulfill(body='<body style="background:#246;color:#fff">player stub', content_type='text/html')
        c.route('https://www.youtube-nocookie.com/**', tube)
        c.route('https://umairkhan55912-bot.github.io/**', lambda r: r.fulfill(body=(folder / 'index.html').read_text(), content_type='text/html', headers={'access-control-allow-origin': '*'}))   # your website, served from the test build
        p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); p.goto(address); return p
    a = phone(site + '/')
    pick = lambda: a.locator('.sheet [data-i]').first.click()
    a.click('#nav a[href="#/settings"]'); a.fill('#em', 'a@b.com'); a.fill('#pw', 'secret1'); a.click('[data-do=in]'); a.wait_for_selector('#rules')
    a.click('#back'); a.click('text=+ New tournament'); a.fill('#name', 'TV Cup'); a.fill('#overs', '1')
    a.locator('.tn').nth(0).fill('Lions'); a.locator('.tn').nth(1).fill('Tigers'); a.click('[data-do=make]')
    a.click('[data-do=share]'); a.wait_for_selector('#lk'); a.click('[data-close]'); a.locator('a.card').first.click()
    a.click('[data-do=vlink]'); a.click('.sheet >> text=YouTube'); a.fill('#yt', 'https://youtu.be/dQw4w9WgXcQ'); a.click('#ok'); a.click('[data-do=vlive]')
    a.wait_for_timeout(1500); assert tree['featured']['site']['url'] == site
    # video marked live before the first ball: guest still goes straight to it
    g = phone(app); g.click('text=Watch as Guest'); g.wait_for_selector('text=● LIVE VIDEO'); g.wait_for_selector('#video iframe[src="https://umairkhan55912-bot.github.io/Cricket-/#/player/dQw4w9WgXcQ"]')
    g.frame_locator('#video iframe').frame_locator('iframe').get_by_text('player stub').wait_for()
    assert referers[-1].startswith('https://umairkhan55912-bot.github.io'), referers
    assert len(g.context.pages) == 1, 'something opened outside the app'
    g.evaluate('document.querySelector("#video iframe").dataset.same = "1"')
    a.locator('[data-do=start]').first.click()
    for r in ['s', 'ns', 'bw']: a.click(f'[data-do=pick][data-v={r}]'); pick()
    a.click('[data-do=run][data-v="4"]'); g.wait_for_selector('.big:text("4/0")')
    assert g.eval_on_selector('#video iframe', 'e => e.dataset.same') == '1'
    g.screenshot(path=str(shots / 'app-video.png'))
    g.set_viewport_size({'width': 844, 'height': 390}); g.wait_for_timeout(500)
    v, m = g.locator('#video').bounding_box(), g.locator('main').bounding_box()
    assert m['x'] >= v['x'] + v['width'] - 1, 'not side by side'
    g.screenshot(path=str(shots / 'app-video-wide.png'))
    w = phone(site + '/'); w.click('text=Watch as Guest'); w.wait_for_selector('#video iframe[src^="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"]')
    assert not errors, errors
    print('PASS: app and website guests get the embedded player with live score; player request carries', referers[-1])
    # ---- Facebook: rejected links, accepted link, embed frame, fallback message and button, guests see it
    fb = 'https://www.facebook.com/watch/live/?v=1234567890'
    def facebook_check():
        c = b.new_context(viewport={'width': 390, 'height': 844}); c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
        c.route('https://www.facebook.com/**', lambda r: r.fulfill(body='<body>facebook stub', content_type='text/html'))
        p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); p.goto(site + '/'); return p
    o = facebook_check()
    o.click('#nav a[href="#/settings"]'); o.fill('#em', 'a@b.com'); o.fill('#pw', 'secret1'); o.click('[data-do=in]'); o.wait_for_selector('text=Signed in as')
    o.goto(site + '/#/'); o.click('a.tcard >> nth=0'); o.click('a.card.match >> nth=0')
    o.click('[data-do=vlink]'); o.click('.sheet >> text=Facebook')
    o.fill('#yt', 'https://evil.example/facebook.com/videos/1'); o.click('#ok'); o.wait_for_selector('text=That is not a public Facebook video link')
    o.fill('#yt', fb); o.click('#ok'); o.wait_for_selector('text=Check video on Facebook')
    o.click('[data-do=vlive]'); o.wait_for_selector('text=● LIVE for viewers')
    print('PASS: Facebook link validated, embedded, marked live, with the open-in-Facebook fallback')
    g2 = facebook_check(); g2.click('text=Watch as Guest'); g2.wait_for_selector('text=● LIVE VIDEO'); g2.wait_for_selector('#video iframe[src^="https://www.facebook.com/plugins/video.php"]')
    assert g2.locator('#video a[href="%s"]' % fb).count() == 1, 'open-in-Facebook button missing'
    g2.wait_for_selector('#video >> text=Facebook may not show this video inside the app')
    assert g2.locator('[data-do=vlink], [data-do=run]').count() == 0, 'guest must not see scorer controls'
    print('PASS: guest sees the Facebook live video with the live score, no login or code')
    assert not errors, errors
    b.close()
