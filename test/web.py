"""The one-file website on emulated iPhone and Android screen sizes (Chromium engine only).
Run after tools/build_web.py: python3 test/web.py path/to/index.html"""
import sys, threading, functools, pathlib, runpy
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

# reuse the stand-in database from e2e.py without running its browser test
src = (pathlib.Path(__file__).parent / 'e2e.py').read_text()
ns = {'__file__': str(pathlib.Path(__file__).parent / 'e2e.py'), '__name__': 'stub'}
exec(src.split('shots = pathlib.Path')[0], ns)
base = ns['base']
page_file = pathlib.Path(sys.argv[1]).resolve(); shots = pathlib.Path(sys.argv[2])
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
web = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(page_file.parent))); web.daemon_threads = True
threading.Thread(target=web.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{web.server_port}/'

with sync_playwright() as pw:
    # Safari's engine is not installed everywhere, so both screen sizes run on Chromium here
    engines = {'iPhone 13': pw.chromium, 'Pixel 7': pw.chromium}
    for host, friend in [('iPhone 13', 'Pixel 7'), ('Pixel 7', 'iPhone 13')]:
        errors, open_ = [], []
        def phone(name, address):
            b = engines[name].launch(); open_.append(b)
            c = b.new_context(**pw.devices[name])
            c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
            p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); p.goto(address); return p
        a = phone(host, url)
        a.click('#nav a[href="#/settings"]'); a.fill('#em', 'a@b.com'); a.fill('#pw', 'secret1'); a.click('[data-do=in]'); a.wait_for_selector('[data-do=restore]')
        a.click('#back'); a.click('text=+ New tournament'); a.fill('#name', 'Web Cup'); a.fill('#overs', '1')
        a.locator('.tn').nth(0).fill('Lions'); a.locator('.tn').nth(1).fill('Tigers'); a.click('[data-do=make]')
        a.click('[data-do=share]'); link = a.input_value('#lk'); assert link.startswith(url + '#/c/UKC1.'), link
        a.click('[data-close]'); a.locator('a.card').first.click()
        g = phone(friend, link); g.wait_for_selector('text=Web Cup'); g.locator('a.card').first.click()
        a.locator('[data-do=start]').first.click()
        for r in ['s', 'ns', 'bw']: a.click(f'[data-do=pick][data-v={r}]'); a.locator('.sheet [data-i]').first.click()
        a.click('[data-do=run][data-v="4"]'); g.wait_for_selector('.big:text("4/0")', timeout=10000)
        assert g.locator('.pad').count() == 0
        g.screenshot(path=str(shots / f'web-{friend[:3]}.png'))
        assert not errors, errors
        print(f'PASS: organiser on {host}, guest on {friend}')
        for b in open_: b.close()
