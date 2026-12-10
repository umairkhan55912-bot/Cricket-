#!/usr/bin/env python3
"""Builds a signed APK without the Android SDK: writes classes.dex, the binary
manifest, a one-icon resource table and an APK Signature Scheme v2 block.
Usage: python3 tools/build_apk.py OUTPUT.apk SIGNING_KEY.pem   (needs cryptography, pillow)"""
import sys, io, struct, hashlib, zlib, zipfile, datetime, pathlib
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent
PKG, VERSION_CODE, VERSION_NAME = 'com.umairkhan.cricket', 7, '2.0'   # same package and key as 1.0-1.5, so it installs as an update
u16 = lambda v: struct.pack('<H', v)
u32 = lambda v: struct.pack('<I', v & 0xffffffff)

# ---------------------------------------------------------------- classes.dex
def uleb(v):
    out = bytearray()
    while True:
        b = v & 0x7f; v >>= 7
        out.append(b | (0x80 if v else 0))
        if not v: return bytes(out)

def build_dex():
    MAIN, ACT = 'Lcom/umairkhan/cricket/MainActivity;', 'Landroid/app/Activity;'
    WV, WS = 'Landroid/webkit/WebView;', 'Landroid/webkit/WebSettings;'
    BUNDLE, CTX, VIEW, STR = 'Landroid/os/Bundle;', 'Landroid/content/Context;', 'Landroid/view/View;', 'Ljava/lang/String;'
    URL = 'file:///android_asset/index.html'
    M = {  # key: (class, name, return, params)
        'actInit': (ACT, '<init>', 'V', ()), 'actCreate': (ACT, 'onCreate', 'V', (BUNDLE,)),
        'actBack': (ACT, 'onBackPressed', 'V', ()), 'feature': (ACT, 'requestWindowFeature', 'Z', ('I',)),
        'content': (ACT, 'setContentView', 'V', (VIEW,)), 'wvInit': (WV, '<init>', 'V', (CTX,)),
        'settings': (WV, 'getSettings', WS, ()), 'load': (WV, 'loadUrl', 'V', (STR,)),
        'canBack': (WV, 'canGoBack', 'Z', ()), 'goBack': (WV, 'goBack', 'V', ()),
        'js': (WS, 'setJavaScriptEnabled', 'V', ('Z',)), 'dom': (WS, 'setDomStorageEnabled', 'V', ('Z',)),
        'init': (MAIN, '<init>', 'V', ()), 'create': (MAIN, 'onCreate', 'V', (BUNDLE,)),
        'back': (MAIN, 'onBackPressed', 'V', ())}
    FIELD = (MAIN, 'web', WV)
    shorty = lambda r, ps: ''.join(t if len(t) == 1 else 'L' for t in (r,) + ps)
    types = {MAIN, ACT, WV, FIELD[2]}
    for c, n, r, ps in M.values(): types |= {c, r, *ps}
    strings = set(types) | {URL, FIELD[1]} | {m[1] for m in M.values()} | {shorty(m[2], m[3]) for m in M.values()}
    strings = sorted(strings)            # all ASCII, so this is the order dex requires
    S = {s: i for i, s in enumerate(strings)}
    types = sorted(types, key=S.get); T = {t: i for i, t in enumerate(types)}
    protos = sorted({(m[2], m[3]) for m in M.values()}, key=lambda p: (T[p[0]], [T[x] for x in p[1]]))
    P = {p: i for i, p in enumerate(protos)}
    methods = sorted(M, key=lambda k: (T[M[k][0]], S[M[k][1]], P[(M[k][2], M[k][3])]))
    MI = {k: i for i, k in enumerate(methods)}

    def invoke(op, meth, *regs):
        r = list(regs) + [0] * (5 - len(regs))
        return [op | (len(regs) << 12), MI[meth], r[0] | r[1] << 4 | r[2] << 8 | r[3] << 12]
    SUPER, VIRT, DIRECT = 0x6f, 0x6e, 0x70
    RET = [0x000e]
    const4 = lambda reg, v: [0x12 | reg << 8 | v << 12]

    init = invoke(DIRECT, 'actInit', 0) + RET                       # p0 = v0
    create = (invoke(SUPER, 'actCreate', 3, 4)                      # this = v3, bundle = v4
        + const4(0, 1) + invoke(VIRT, 'feature', 3, 0)              # no title bar
        + [0x0022, T[WV]] + invoke(DIRECT, 'wvInit', 0, 3)
        + [0x005b | 0 << 8 | 3 << 12, 0]                            # this.web = v0
        + invoke(VIRT, 'settings', 0) + [0x010c]                    # v1 = settings
        + const4(2, 1) + invoke(VIRT, 'js', 1, 2) + invoke(VIRT, 'dom', 1, 2)
        + [0x011a, S[URL]] + invoke(VIRT, 'load', 0, 1)
        + invoke(VIRT, 'content', 3, 0) + RET)
    go = invoke(VIRT, 'goBack', 0) + RET                            # this = v2
    back = ([0x0054 | 0 << 8 | 2 << 12, 0] + invoke(VIRT, 'canBack', 0) + [0x010a]
        + [0x0138, 2 + len(go)] + go + invoke(SUPER, 'actBack', 2) + RET)
    code = {'init': (1, 1, 1, init), 'create': (5, 2, 2, create), 'back': (3, 1, 1, back)}  # regs, ins, outs

    ids_off = 0x70
    counts = [len(strings), len(types), len(protos), 1, len(methods), 1]
    sizes = [4, 4, 12, 8, 8, 32]
    offs, o = [], ids_off
    for n, s in zip(counts, sizes): offs.append(o); o += n * s
    data_off, data = o, bytearray()
    def here(align=1):
        while (data_off + len(data)) % align: data.append(0)
        return data_off + len(data)

    code_off = {}
    for k in ['init', 'create', 'back']:
        regs, ins, outs, insns = code[k]
        code_off[k] = here(4)
        data += struct.pack('<4H2I', regs, ins, outs, 0, 0, len(insns)) + b''.join(map(u16, insns))
    tl_off = {}
    for ps in sorted({p[1] for p in protos if p[1]}, key=lambda ps: [T[x] for x in ps]):
        tl_off[ps] = here(4)
        data += u32(len(ps)) + b''.join(u16(T[x]) for x in ps)
    str_off = []
    for s in strings:
        str_off.append(here()); data += uleb(len(s)) + s.encode('ascii') + b'\0'
    class_data_off = here()
    data += uleb(0) + uleb(1) + uleb(1) + uleb(2)       # static, instance fields; direct, virtual methods
    data += uleb(0) + uleb(0x2)                          # private field web
    data += uleb(MI['init']) + uleb(0x10001) + uleb(code_off['init'])
    prev = 0
    for k in sorted(['create', 'back'], key=MI.get):
        data += uleb(MI[k] - prev) + uleb(0x4 if k == 'create' else 0x1) + uleb(code_off[k]); prev = MI[k]
    map_off = here(4)
    entries = [(0x0000, 1, 0)] + [(t, counts[i], offs[i]) for i, t in enumerate([1, 2, 3, 4, 5, 6])]
    entries += [(0x2001, 3, code_off['init']), (0x1001, len(tl_off), min(tl_off.values())),
                (0x2002, len(strings), str_off[0]), (0x2000, 1, class_data_off), (0x1000, 1, map_off)]
    data += u32(len(entries)) + b''.join(struct.pack('<HHII', t, 0, n, off) for t, n, off in entries)
    while len(data) % 4: data.append(0)

    body = b''.join(map(u32, str_off))
    body += b''.join(u32(S[t]) for t in types)
    body += b''.join(u32(S[shorty(*p)]) + u32(T[p[0]]) + u32(tl_off.get(p[1], 0)) for p in protos)
    body += struct.pack('<HHI', T[FIELD[0]], T[FIELD[2]], S[FIELD[1]])
    body += b''.join(struct.pack('<HHI', T[M[k][0]], P[(M[k][2], M[k][3])], S[M[k][1]]) for k in methods)
    body += struct.pack('<8I', T[MAIN], 0x1, T[ACT], 0, 0xffffffff, 0, class_data_off, 0)

    size = data_off + len(data)
    head = u32(size) + u32(0x70) + u32(0x12345678) + u32(0) + u32(0) + u32(map_off)
    for n, off in zip(counts, offs): head += u32(n) + u32(off)
    head += u32(len(data)) + u32(data_off)
    rest = head + body + bytes(data)
    sig = hashlib.sha1(rest).digest()
    return b'dex\n035\0' + u32(zlib.adler32(sig + rest)) + sig + rest

# ---------------------------------------------------------- resources and XML
def chunk(kind, header, body=b''):
    return struct.pack('<HHI', kind, 8 + len(header), 8 + len(header) + len(body)) + header + body

def string_pool(strings):                              # UTF-16 pool
    offsets, blob = [], bytearray()
    for s in strings:
        offsets.append(len(blob)); blob += u16(len(s)) + s.encode('utf-16-le') + b'\0\0'
    while len(blob) % 4: blob.append(0)
    start = 28 + 4 * len(strings)
    return chunk(0x0001, struct.pack('<5I', len(strings), 0, 0, start, 0), b''.join(map(u32, offsets)) + bytes(blob))

ICON_ID, ICON_PATH = 0x7f010000, 'res/mipmap/ic.png'

def build_arsc():
    types, keys = string_pool(['mipmap']), string_pool(['ic'])
    spec = chunk(0x0202, struct.pack('<BBHI', 1, 0, 0, 1), u32(0))
    config = u32(64) + bytes(60)
    entry = struct.pack('<HHI', 8, 0, 0) + struct.pack('<HBBI', 8, 0, 0x03, 0)
    head = struct.pack('<BBHII', 1, 0, 0, 1, 8 + 12 + len(config) + 4) + config
    typ = chunk(0x0201, head, u32(0) + entry)
    name = PKG.encode('utf-16-le').ljust(256, b'\0')
    phead = u32(0x7f) + name + struct.pack('<5I', 288, 1, 288 + len(types), 1, 0)
    package = chunk(0x0200, phead, types + keys + spec + typ)
    return chunk(0x0002, u32(1), string_pool([ICON_PATH]) + package)

def build_manifest():
    R = {'label': 0x01010001, 'icon': 0x01010002, 'name': 0x01010003, 'exported': 0x01010010,
         'configChanges': 0x0101001f, 'minSdkVersion': 0x0101020c, 'versionCode': 0x0101021b,
         'versionName': 0x0101021c, 'windowSoftInputMode': 0x0101022b, 'targetSdkVersion': 0x01010270,
         'allowBackup': 0x01010280}
    ns = 'http://schemas.android.com/apk/res/android'
    S, I, B, H, REF = 0x03, 0x10, 0x12, 0x11, 0x01
    tree = ('manifest', [('versionCode', I, VERSION_CODE), ('versionName', S, VERSION_NAME), ('package', S, PKG)], [
        ('uses-sdk', [('minSdkVersion', I, 24), ('targetSdkVersion', I, 34)], []),
        ('uses-permission', [('name', S, 'android.permission.INTERNET')], []),
        ('application', [('label', S, 'Cricket Live Pro'), ('icon', REF, ICON_ID), ('allowBackup', B, 0)], [
            ('activity', [('name', S, PKG + '.MainActivity'), ('exported', B, 0xffffffff),
                          ('configChanges', H, 0x0da0), ('windowSoftInputMode', H, 0x10)], [
                ('intent-filter', [], [
                    ('action', [('name', S, 'android.intent.action.MAIN')], []),
                    ('category', [('name', S, 'android.intent.category.LAUNCHER')], [])])])])])
    pool = sorted(R, key=R.get)                        # names with resource ids come first
    def idx(s):
        if s not in pool: pool.append(s)
        return pool.index(s)
    out = bytearray()
    node = lambda kind, ext: out.extend(chunk(kind, u32(1) + u32(0xffffffff), ext))
    def element(name, attrs, kids):
        attrs = sorted(attrs, key=lambda a: R.get(a[0], 0xffffffff))
        ext = u32(0xffffffff) + u32(idx(name)) + struct.pack('<6H', 20, 20, len(attrs), 0, 0, 0)
        for an, typ, val in attrs:
            raw = idx(val) if typ == S else 0xffffffff
            ext += u32(idx(ns) if an in R else 0xffffffff) + u32(idx(an)) + u32(raw)
            ext += struct.pack('<HBBI', 8, 0, typ, (raw if typ == S else val) & 0xffffffff)
        node(0x0102, ext)
        for k in kids: element(*k)
        node(0x0103, u32(0xffffffff) + u32(idx(name)))
    node(0x0100, u32(idx('android')) + u32(idx(ns)))
    element(*tree)
    node(0x0101, u32(idx('android')) + u32(idx(ns)))
    resmap = chunk(0x0180, b'', b''.join(u32(R[n]) for n in sorted(R, key=R.get)))
    return chunk(0x0003, b'', string_pool(pool) + resmap + bytes(out))

def build_icon():
    img = Image.new('RGBA', (768, 768), (0, 0, 0, 0)); d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, 767, 767), 160, fill=(11, 31, 74))
    d.ellipse((70, 70, 698, 698), outline=(245, 184, 37), width=22)
    d.ellipse((190, 190, 578, 578), fill=(215, 38, 61))
    for dx in (-30, 30):
        d.line((384 + dx, 205, 384 + dx, 563), fill=(255, 255, 255), width=8)
        for y in range(225, 550, 36): d.line((384 + dx - 16, y - 8, 384 + dx + 16, y + 8), fill=(255, 255, 255), width=8)
    d.ellipse((540, 130, 640, 230), fill=(43, 211, 123))
    b = io.BytesIO(); img.resize((192, 192), Image.LANCZOS).save(b, 'PNG'); return b.getvalue()

# --------------------------------------------------------------- zip and sign
def build_zip():
    files = [('AndroidManifest.xml', build_manifest(), True), ('classes.dex', build_dex(), True),
             ('resources.arsc', build_arsc(), False), (ICON_PATH, build_icon(), False)]
    # assets/index.html is the start page (opens the website, or the saved copy below when offline)
    files.append(('assets/index.html', (ROOT / 'tools' / 'loader.html').read_text().replace('__APK__', VERSION_NAME).encode(), True))
    for f in sorted((ROOT / 'www').iterdir()):
        if f.suffix != '.js' or f.name != 'sw.js':
            files.append(('assets/app/' + f.name, f.read_bytes(), True))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for name, data, compress in files:
            info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED if compress else zipfile.ZIP_STORED
            if not compress:                           # stored files must start on a 4-byte boundary
                pad = -(buf.tell() + 30 + len(name)) % 4
                if pad: info.extra = struct.pack('<HH', 0xd935, pad) + bytes(pad)
            z.writestr(info, data)
    return buf.getvalue()

def load_key(path):
    p = pathlib.Path(path)
    if not p.exists():
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Umair Khan Cricket')])
        start = datetime.datetime(2026, 1, 1)
        cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
                .serial_number(x509.random_serial_number()).not_valid_before(start)
                .not_valid_after(start + datetime.timedelta(days=365 * 30)).sign(key, hashes.SHA256()))
        p.write_bytes(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                      serialization.NoEncryption()) + cert.public_bytes(serialization.Encoding.PEM))
    pem = p.read_bytes()
    return serialization.load_pem_private_key(pem, None), x509.load_pem_x509_certificate(pem[pem.index(b'-----BEGIN CERT'):])

lp = lambda b: u32(len(b)) + b                         # length-prefixed

def content_digest(sections):
    parts = []
    for s in sections:
        for i in range(0, len(s), 1 << 20):
            c = s[i:i + (1 << 20)]
            parts.append(hashlib.sha256(b'\xa5' + u32(len(c)) + c).digest())
    return hashlib.sha256(b'\x5a' + u32(len(parts)) + b''.join(parts)).digest()

def sign(apk, key, cert):
    eocd = apk.rfind(b'PK\x05\x06'); cd = struct.unpack_from('<I', apk, eocd + 16)[0]
    before, central, end = apk[:cd], apk[cd:eocd], apk[eocd:]
    digest = content_digest([before, central, end])
    der = cert.public_bytes(serialization.Encoding.DER)
    pub = key.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)
    signed = lp(lp(u32(0x0103) + lp(digest))) + lp(lp(der)) + lp(b'')
    signature = key.sign(signed, padding.PKCS1v15(), hashes.SHA256())
    signer = lp(signed) + lp(lp(u32(0x0103) + lp(signature))) + lp(pub)
    value = lp(lp(signer))
    pair = struct.pack('<QI', 4 + len(value), 0x7109871a) + value
    size = len(pair) + 8 + 16
    block = struct.pack('<Q', size) + pair + struct.pack('<Q', size) + b'APK Sig Block 42'
    end = end[:16] + u32(cd + len(block)) + end[20:]
    return before + block + central + end

if __name__ == '__main__':
    out, keyfile = sys.argv[1], sys.argv[2]
    pathlib.Path(out).write_bytes(sign(build_zip(), *load_key(keyfile)))
    print('Built', out)
