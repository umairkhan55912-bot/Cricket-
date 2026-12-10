"""Two browsers (organiser and guest) against a local stand-in for Firebase.
Run from the project folder: python3 test/e2e.py   (needs Python Playwright)"""
import json, threading, queue, pathlib, sys, functools
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

root = pathlib.Path(__file__).resolve().parent.parent
tree, listeners = {}, []

def walk(parts):
    node = tree
    for p in parts:
        node = node.get(p) if isinstance(node, dict) else None
    return node

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def parts(self): return self.path.split('?')[0].strip('/').removesuffix('.json').split('/')
    def send(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b)))
        self.end_headers(); self.wfile.write(b)
    def do_OPTIONS(self):
        self.send_response(204); self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE'); self.send_header('Access-Control-Allow-Headers', '*'); self.end_headers()
    def do_POST(self):
        self.rfile.read(int(self.headers['Content-Length']))
        self.send({'localId': 'admin1', 'email': 'a@b.com', 'idToken': 'tok', 'refreshToken': 'r', 'expiresIn': '3600'})
    def do_GET(self):
        p = self.parts()
        if p == ['']: return self.send({'error': 'Permission denied'}, 401)
        if 'text/event-stream' not in self.headers.get('Accept', ''): return self.send(walk(p))
        self.send_response(200); self.send_header('Content-Type', 'text/event-stream'); self.send_header('Access-Control-Allow-Origin', '*'); self.end_headers()
        q = queue.Queue(); listeners.append((p, q)); q.put(('/', walk(p)))
        try:
            while True:
                path, data = q.get()
                self.wfile.write(f'event: put\ndata: {json.dumps({"path": path, "data": data})}\n\n'.encode()); self.wfile.flush()
        except Exception: pass
    def write(self, value):
        if 'auth=tok' not in self.path: return self.send({'error': 'denied'}, 401)
        p = self.parts(); node = tree
        for k in p[:-1]: node = node.setdefault(k, {})
        if value is None: node.pop(p[-1], None)
        else: node[p[-1]] = value
        for lp, q in listeners:
            if p[:len(lp)] == lp: q.put(('/' + '/'.join(p[len(lp):]), value))
        self.send(value)
    def do_PUT(self): self.write(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
    def do_DELETE(self): self.write(None)

srv = ThreadingHTTPServer(('127.0.0.1', 0), H); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{srv.server_port}'
url = (root / 'www/index.html').as_uri()
shots = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root / 'test/shots'); shots.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    b = pw.chromium.launch(); errors = []
    def phone():
        c = b.new_context(viewport={'width': 390, 'height': 844})
        c.add_init_script(f'window.UKC_TEST={{auth:"{base}/auth",token:"{base}/auth",config:{{db:"{base}",key:"k"}}}}')
        p = c.new_page(); p.on('pageerror', lambda e: errors.append(str(e))); p.on('console', lambda m: m.type == 'error' and '401' not in m.text and 'ERR_TUNNEL' not in m.text and 'fonts' not in m.text and errors.append(m.text)); p.goto(url); return p
    a = phone()
    a.click('#nav a[href="#/settings"]')
    a.fill('#em', 'a@b.com'); a.fill('#pw', 'secret1'); a.click('[data-do=in]'); a.wait_for_selector('[data-do=restore]')
    a.click('[data-do=check]'); a.wait_for_selector('text=Sharing is ready')
    a.click('#back'); a.click('text=+ New tournament')
    a.fill('#name', 'Winter <Cup>'); a.fill('#overs', '1'); a.click('[data-do=add]')
    for i, n in enumerate(['Lions', 'Tigers', 'Eagles']):
        a.locator('.tn').nth(i).fill(n); a.locator('.tp').nth(i).fill(f'{n} Ali\n{n} Babar\n{n} Faisal')
    a.click('[data-do=make]'); a.wait_for_selector('text=Round 3')
    assert a.locator('a.card').count() == 3
    a.click('[data-do=share]'); a.wait_for_selector('#lk'); link = a.input_value('#lk'); a.click('[data-close]')
    assert link.startswith('UKC1.') and '%' not in link
    web = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root / 'www'))); web.daemon_threads = True
    threading.Thread(target=web.serve_forever, daemon=True).start()
    w = phone(); w.goto(f'http://127.0.0.1:{web.server_port}/index.html#/c/{link}'); w.wait_for_selector('text=Winter <Cup>')
    a.locator('a.card').first.click()
    g = phone(); g.fill('#code', 'Watch live. Paste this code:\n' + link[:30] + ' ' + link[30:]); g.click('[data-do=join]'); g.wait_for_selector('text=Winter <Cup>')
    g.locator('a.card').first.click(); g.wait_for_selector('text=not started')
    def pick(): a.locator('.sheet [data-i]').first.click()
    def openers():
        for r in ['s', 'ns', 'bw']: a.click(f'[data-do=pick][data-v={r}]'); pick()
    def run(r): a.click(f'[data-do=run][data-v="{r}"]')
    a.locator('[data-do=start]').first.click(); openers()
    run(4); run(1); a.click('[data-do=ex][data-v=wd]'); pick()
    g.wait_for_selector('.big:text("6/0")')
    assert g.locator('.pad').count() == 0, 'guest must not get scoring buttons'
    a.screenshot(path=str(shots / 'scoring.png'))
    a.click('[data-do=wicket]'); pick(); pick()
    g.wait_for_selector('.big:text("6/1")')
    a.click('[data-do=pick][data-v=s]'); pick()
    for r in [0, 0, 6]: run(r)
    g.wait_for_selector('.big:text("12/1")')
    a.click('[data-do=undo]'); g.wait_for_selector('.big:text("6/1")'); run(6)
    a.click('[data-do=second]'); openers(); run(6); run(6); run(4)
    g.wait_for_selector('text=won by 2 wickets')
    g.screenshot(path=str(shots / 'viewer.png'), full_page=True)
    g.click('#back'); g.click('[data-do=tab][data-v=table]'); g.wait_for_selector('td:text("2")')
    g.screenshot(path=str(shots / 'table.png'))
    a.reload(); a.wait_for_selector('text=won by 2 wickets')
    assert not errors, errors
    print('PASS: organiser and guest stayed in sync;', link)
    b.close()
