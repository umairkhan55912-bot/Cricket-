#!/usr/bin/env python3
"""Packs the whole app into one web page that can be uploaded to any https host.
Usage: python3 tools/build_web.py OUTPUT/index.html"""
import sys, re, base64, pathlib
from build_apk import build_icon

www = pathlib.Path(__file__).resolve().parent.parent / 'www'
page = (www / 'index.html').read_text()
page = page.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + (www / 'style.css').read_text() + '</style>')
page = re.sub(r'<script src="([\w.]+)"></script>', lambda m: '<script>\n' + (www / m[1]).read_text() + '</script>', page)
icon = 'data:image/png;base64,' + base64.b64encode(build_icon()).decode()
page = page.replace(" file:;", ";").replace("img-src 'self' data: file:;", "img-src 'self' data:;").replace('frame-src https: http://127.0.0.1:*;', 'frame-src https://www.youtube-nocookie.com https://www.facebook.com https://web.facebook.com https://umairkhan55912-bot.github.io;')
assert 'file:' not in re.search(r'Content-Security-Policy" content="([^"]*)"', page)[1]
page = page.replace('<title>', f'''<meta name="theme-color" content="#07122e">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Cricket Live Pro">
<link rel="icon" href="{icon}">
<link rel="apple-touch-icon" href="{icon}">
<title>''')
import os
build = os.environ.get('WEB_BUILD_NUMBER', '')            # set by the publishing workflow so every publish gets a newer version
if build:
    assert build.isdigit(), 'WEB_BUILD_NUMBER must be a number'
    page = re.sub(r"var WEB_VERSION = '(\d+)\.(\d+)\.\d+'", lambda m: f"var WEB_VERSION = '{m[1]}.{m[2]}.{build}'", page, count=1)
out = pathlib.Path(sys.argv[1]); out.parent.mkdir(parents=True, exist_ok=True); out.write_text(page)
ver = re.search(r"var WEB_VERSION = '(\d+\.\d+\.\d+)'", page)[1]
sw = (www / 'sw.js').read_text(); sw = re.sub(r"var VERSION = '[\d.]+';", f"var VERSION = '{ver}';", sw)
(out.parent / 'sw.js').write_text(sw)
print('Built', out, 'version', ver)
