"""A brand-new visitor taps Guest: no code, no login. Usage: python3 test/photos.py SCREENSHOT_FOLDER"""
import sys, pathlib
import io
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).resolve().parent
ns = {'__file__': str(here / 'e2e.py'), '__name__': 'stub'}
exec((here / 'e2e.py').read_text().split('shots = pathlib.Path')[0], ns)   # stand-in database only
base, tree = ns['base'], ns['tree']
import threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
web = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(here.parent / 'www'))); web.daemon_threads = True
threading.Thread(target=web.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{web.server_port}/index.html'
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
    a.click('#nav a[href="#/settings"]'); a.fill('#em', 'a@b.com'); a.fill('#pw', 'secret1'); a.click('[data-do=in]'); a.wait_for_selector('#rules')
    assert "auth.uid === 'admin1'" in a.input_value('#rules')
    a.click('[data-do=check]'); a.wait_for_selector('text=The Guest button is switched on')
    a.click('#back'); a.click('text=+ New tournament'); a.fill('#name', 'City Cup'); a.fill('#overs', '1'); a.click('[data-do=add]')
    for i, n in enumerate(['Lions', 'Tigers', 'Eagles']):
        a.locator('.tn').nth(i).fill(n); a.locator('.tp').nth(i).fill(f'{n} Ali\n{n} Babar\n{n} Faisal')
    a.click('[data-do=make]'); a.click('[data-do=share]'); a.wait_for_selector('#lk'); a.click('[data-close]')
    def png(col):
        img = Image.new('RGB', (900, 1200), col); ImageDraw.Draw(img).ellipse((200, 150, 700, 700), fill=(240, 200, 170))
        bio = io.BytesIO(); img.save(bio, 'PNG'); return {'name': 'p.png', 'mimeType': 'image/png', 'buffer': bio.getvalue()}
    tid = next(k for k in tree['tournaments'] if len(k) == 24)
    a.goto(url + f'#/t/{tid}'); a.click('[data-do=tab][data-v=teams]'); a.click('text=Add player photos')
    a.wait_for_selector('[data-do=ph]'); assert a.locator('.person .face.avatar').count() == 9
    with a.expect_file_chooser() as f: a.locator('[data-do=ph][data-v="p0_1"]').click()
    f.value.set_files(png((30, 120, 70))); a.wait_for_selector('.person img.face')
    assert a.locator('.person img.face').count() == 1 and 'Photo added' in a.locator('main').inner_text()
    a.wait_for_selector('text=Photo added'); a.wait_for_timeout(1500)
    assert tree['tournaments'][tid]['media']['p0_1'].startswith('data:image'), 'photo not saved online'
    with a.expect_file_chooser() as f: a.locator('[data-do=ph][data-v="t1"]').click()
    f.value.set_files(png((20, 90, 160))); a.wait_for_selector('img.face.logo')
    a.evaluate("var s=document.getElementById('splash'); if(s) s.remove()"); a.screenshot(path=str(shots / 'photos.png'), full_page=True)
    print('PASS: Photos page: one button per player and logo, photo shows at once and is saved online')
    # the photo shows beside the name on the live scoreboard
    a.goto(url + f'#/t/{tid}'); a.click('[data-do=tab][data-v=matches]'); a.locator('a.card.match').first.click(); a.locator('[data-do=start]').first.click(); openers()
    a.wait_for_selector('.prow.strike .face')
    assert a.locator('.prow img.face, .prow .face.avatar').count() == 3
    print('PASS: scoreboard rows show the uploaded photo or the default avatar')
    # installed-app mode: no gallery, so a button opens the website page in the browser instead
    m = a.context.new_page(); m.goto(url + '?apk=2.1#/t/%s/photos' % tid)
    m.wait_for_selector('text=Add photos on your website'); assert m.locator('[data-do=ph]').count() == 0
    href = m.locator('a:has-text("Open photo page in browser")').get_attribute('href')
    assert href.endswith('#/t/%s/photos' % tid) and m.locator('a[target=_blank]').count() >= 1, href
    m.goto(url + '?apk=2.1#/t/%s/p/0_0' % tid); m.wait_for_selector('text=Add photo on your website')
    assert m.locator('input[type=file], [data-do=photo]').count() == 0
    print('PASS: installed-app mode has no dead upload button; it opens the website photo page')
    # Urdu
    a.goto(url + f'#/t/{tid}/photos'); a.evaluate("Lang.set('ur')"); a.reload(); a.wait_for_selector('[data-do=ph]')
    assert 'تصاویر' in a.locator('#top').inner_text() and 'تصویر' in a.locator('main').inner_text()
    assert a.evaluate('document.documentElement.scrollWidth') <= 390
    print('PASS: Urdu on the Photos page')
    assert not errors, errors
    b.close()
