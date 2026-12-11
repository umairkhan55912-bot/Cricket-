/* Local storage, Firebase login (REST) and live database (REST + streaming). */
(function () {
  'use strict';
  const KEY = 'ukc.v1';
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
  data = Object.assign({ tours: {}, cfg: {}, auth: null, dirty: {}, watched: {} }, data || {});
  Object.values(data.tours).forEach(Engine.normalize);
  const store = () => localStorage.setItem(KEY, JSON.stringify(data));
  const hosted = () => location.protocol === 'https:' || (window.UKC_TEST && location.protocol === 'http:')
    ? (location.origin + location.pathname).replace(/(index\.html)?\/*$/, '') : '';
  const cfg = () => {
    const d = (window.UKC_TEST ? window.UKC_TEST.config : window.UKC_CONFIG) || {}, c = data.cfg;
    return { db: (d.db || c.db || '').replace(/\/+$/, ''), key: d.key || c.key || '', site: hosted() || c.site || d.site || '' };
  };
  /* Only Firebase addresses are accepted, including from shared links. */
  const validDb = u => /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.(firebaseio\.com|firebasedatabase\.app)$/.test(u) ||
    (!!window.UKC_TEST && /^http:\/\/127\.0\.0\.1:\d+$/.test(u));
  const authBase = () => window.UKC_TEST ? window.UKC_TEST.auth : 'https://identitytoolkit.googleapis.com/v1';
  const tokenBase = () => window.UKC_TEST ? window.UKC_TEST.token : 'https://securetoken.googleapis.com/v1';

  const FRIENDLY = {
    EMAIL_EXISTS: 'This email already has an account. Press Sign in.',
    INVALID_LOGIN_CREDENTIALS: 'Wrong email or password.',
    INVALID_EMAIL: 'That email address is not valid.',
    WEAK_PASSWORD: 'Password must be at least 6 characters.',
    OPERATION_NOT_ALLOWED: 'Turn on Email/Password in Firebase Authentication.',
    PASSWORD_LOGIN_DISABLED: 'Turn on Email/Password in Firebase Authentication.',
    CONFIGURATION_NOT_FOUND: 'Open Authentication in Firebase, press Get started, then turn on Email/Password.',
    'API key not valid': 'The Web API key is wrong. Copy it again from Project settings.'
  };
  const friendly = m => FRIENDLY[Object.keys(FRIENDLY).find(k => m.includes(k))] || m;
  const get = (url, opts) => fetch(url, opts).catch(() => { throw new Error('Cannot connect. Check your internet and the Database URL.'); });

  async function post(url, body, form) {
    const r = await get(url, { method: 'POST',
      headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' },
      body: form ? new URLSearchParams(body).toString() : JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(friendly((j.error && j.error.message) || 'Request failed'));
    return j;
  }
  async function signIn(email, password, create) {
    if (!cfg().key) throw new Error('Add your Firebase details in Setup first');
    const j = await post(`${authBase()}/accounts:${create ? 'signUp' : 'signInWithPassword'}?key=${encodeURIComponent(cfg().key)}`,
      { email, password, returnSecureToken: true });
    data.auth = { uid: j.localId, email: j.email, token: j.idToken, refresh: j.refreshToken, exp: Date.now() + (j.expiresIn - 60) * 1000 };
    store(); flush();
  }
  const signOut = () => { data.auth = null; store(); };
  async function token() {
    const a = data.auth;
    if (!a) throw new Error('Sign in first');
    if (Date.now() > a.exp) {
      const j = await post(`${tokenBase()}/token?key=${encodeURIComponent(cfg().key)}`,
        { grant_type: 'refresh_token', refresh_token: a.refresh }, true);
      Object.assign(a, { token: j.id_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000 });
      store();
    }
    return a.token;
  }
  async function db(base, path, method, body) {
    if (!validDb(base)) throw new Error('That is not a Firebase database address');
    const q = method || path.startsWith('users/') ? '?auth=' + encodeURIComponent(await token()) : '';
    const r = await get(`${base}/${path}.json${q}`, { method: method || 'GET', body: body === undefined ? undefined : JSON.stringify(body) });
    if (!r.ok) throw Object.assign(new Error(r.status === 401 || r.status === 403 ? 'Permission denied. Check your database rules.'
      : r.status === 404 ? 'Database not found. Check the Database URL.' : 'Database error ' + r.status), { status: r.status });
    return r.json();
  }

  /* Changes are saved on the phone first, then uploaded. Failed uploads retry. */
  let busy = false, onState = () => {};
  const state = { error: '' };
  const at = (o, path) => path.split('/').reduce((v, k) => v == null ? v : v[k], o);
  function save(t, part) {
    t.rev = (t.rev || 0) + 1;
    data.tours[t.id] = t;
    if (t.owner) {
      const d = data.dirty[t.id] = data.dirty[t.id] || {};
      d[part || '*'] = t.rev;
    }
    try { store(); } catch (e) { throw new Error('This phone has no space left for more photos'); }
    flush();
  }
  /* The public list holds only a name, the time and which match is live. Failing to
     update it must never hold back the scores themselves. */
  async function list(t) {
    if (!data.auth || data.auth.uid !== t.owner) return;
    try {
      if (t.hidden) await db(t.db, 'featured/' + t.id, 'DELETE');
      else {
        const live = Object.values(t.matches).find(m => Engine.isLive(t, m));
        await db(t.db, 'featured/' + t.id, 'PUT', { name: t.name, updated: Date.now(), live: live ? live.id : '' });
      }
      state.listError = '';
    } catch (e) { state.listError = e.message; }
  }
  const goodSite = u => typeof u === 'string' && (/^https:\/\/[a-z0-9.-]+(\/[\w.\/-]*)?$/i.test(u) || (!!window.UKC_TEST && /^http:\/\/127\.0\.0\.1:\d+$/.test(u)));
  async function announceSite() {
    const t = Object.values(data.tours).find(x => x.owner && data.auth && x.owner === data.auth.uid);
    if (!goodSite(hosted()) || !data.auth) return;
    try { await db(t ? t.db : cfg().db, 'featured/site', 'PUT', { url: hosted() }); } catch (e) { state.listError = e.message; }
  }
  async function videoSite() {
    let url = '';
    try { url = ((await db(cfg().db, 'featured/site')) || {}).url; } catch (e) { /* offline or rules not published */ }
    if (goodSite(url)) { data.videoSite = url; store(); }
    else url = data.videoSite || cfg().site;
    return goodSite(url) ? url.replace(/\/+$/, '') : '';
  }
  async function listAll() {
    await announceSite();
    for (const t of Object.values(data.tours)) if (t.owner && !data.dirty[t.id]) await list(t);
  }
  /* Everything a guest may see, newest first. 'seen' avoids downloading unchanged tournaments again. */
  async function guest(seen) {
    const base = cfg().db;
    let entries;
    try { entries = await db(base, 'featured') || {}; }
    catch (e) {
      if (e.status === 401 || e.status === 403) throw new Error('Guest viewing is not switched on yet. The organiser needs to publish the new database rules.');
      throw e;
    }
    const ids = Object.keys(entries).filter(id => /^[a-f0-9]{24}$/.test(id))
      .sort((a, b) => (entries[b].updated || 0) - (entries[a].updated || 0)).slice(0, 20);
    const out = [];
    for (const id of ids) {
      const stamp = entries[id].updated;
      if (!seen[id] || seen[id].stamp !== stamp) seen[id] = { stamp, t: Engine.normalize(await db(base, 'tournaments/' + id)) };
      if (seen[id].t) out.push(seen[id].t);
    }
    return out;
  }
  async function flush() {
    if (busy) return;
    busy = true;
    let signedOut = false;
    try {
      for (let again = true; again;) {
        again = false;
        for (const id of Object.keys(data.dirty)) {
          const t = data.tours[id], d = data.dirty[id];
          if (!t) { delete data.dirty[id]; continue; }
          if (!data.auth || data.auth.uid !== t.owner) { signedOut = true; continue; }
          for (const k of Object.keys(d)) {
            const rev = d[k];
            if (k === '*') {
              await db(t.db, 'tournaments/' + id, 'PUT', t);
              await db(t.db, `users/${t.owner}/tournaments/${id}`, 'PUT', t.name);
            } else {
              const path = /^m\d+$/.test(k) ? 'matches/' + k : k;   // 'm1' is how version 1.2 queued a match
              await db(t.db, `tournaments/${id}/${path}`, 'PUT', at(t, path) ?? null);
            }
            if (d[k] === rev) delete d[k]; else again = true;
          }
          if (!Object.keys(d).length) { delete data.dirty[id]; store(); await list(t); }
          store();
          if (data.dirty[id] && !Object.keys(d).length) again = true;
        }
      }
      state.error = signedOut ? 'You are signed out, so these scores are NOT reaching viewers. Sign in again in Settings.' : '';
    } catch (e) { state.error = e.message; }
    busy = false;
    onState();
  }
  async function publish(t) {
    if (!validDb(cfg().db)) throw new Error('Add your Firebase database address in Setup');
    await token();
    t.owner = data.auth.uid; t.db = cfg().db;
    save(t);
    while (busy) await new Promise(r => setTimeout(r, 100));
    await flush();
    if (state.error) throw new Error(state.error);
  }
  async function restore() {
    const base = cfg().db, uid = data.auth.uid;
    const list = await db(base, `users/${uid}/tournaments`, null) || {};
    for (const id of Object.keys(list)) {
      if (data.dirty[id]) continue;
      const rev = data.tours[id] && data.tours[id].rev;
      const t = await db(base, 'tournaments/' + id);
      /* never replace a copy that changed on this phone while the download was running */
      const changed = data.dirty[id] || (data.tours[id] && data.tours[id].rev) !== rev;
      if (t && !changed) data.tours[id] = Engine.normalize(t);
    }
    store();
  }
  async function remove(t) {
    if (t.owner) {
      if (!data.auth || data.auth.uid !== t.owner) throw new Error('Sign in as the organiser first');
      try { await db(t.db, 'featured/' + t.id, 'DELETE'); } catch (e) { /* older rules have no public list */ }
      await db(t.db, 'tournaments/' + t.id, 'DELETE');
      await db(t.db, `users/${t.owner}/tournaments/${t.id}`, 'DELETE');
    }
    delete data.tours[t.id]; delete data.dirty[t.id]; store();
  }

  /* Checks the database address, the rules and, when signed in, saving. */
  async function check() {
    const base = cfg().db, out = [];
    if (!base) throw new Error('Enter the Database URL first');
    await db(base, 'tournaments/connection-test');
    out.push('✓ Database found, and viewers can read');
    let open = false;
    try { await db(base, ''); open = true; } catch (e) { if (e.status !== 401 && e.status !== 403) throw e; }
    if (open) throw new Error('Your rules let anyone read everything. Paste the app rules in Firebase and press Publish.');
    if (!data.auth) { out.push('Now create an account or sign in below, then test again'); return out; }
    const path = 'tournaments/test-' + data.auth.uid;
    await db(base, path, 'PUT', { owner: data.auth.uid });
    await db(base, path, 'DELETE');
    out.push('✓ Your account can save scores. Sharing is ready.');
    try {
      await db(base, 'featured/' + 'test', 'DELETE');
      await db(base, 'featured');
      out.push('✓ The Guest button is switched on.');
    } catch (e) { out.push('✗ The Guest button is not switched on. Publish the rules shown below.'); }
    return out;
  }

  /* Looks at the database the way a guest does (no login) and says what is wrong, in plain words. */
  async function diagnose(t, mid) {
    const out = [], ok = (v, text) => out.push({ ok: v, text }), base = t.db || cfg().db;
    if (!validDb(base)) { ok(false, 'The Firebase database address is missing.'); return out; }
    if (!t.owner) { ok(false, 'This tournament is only on this phone. Nobody else can see it. Press "Show this match to everyone".'); return out; }
    ok(true, 'The tournament is marked as online.');
    if (!data.auth) ok(false, 'You are signed out. Sign in as the organiser in Settings.');
    else if (data.auth.uid !== t.owner) ok(false, 'You are signed in with a different account from the one that created this tournament.');
    else ok(true, 'You are signed in as the organiser.');
    const waiting = Object.keys(data.dirty[t.id] || {}).length;
    ok(!waiting && !state.error, waiting ? 'Some changes are waiting to upload. ' + (state.error || '') : 'Nothing is waiting to upload.');
    try {
      const f = await db(base, 'featured/' + t.id);
      if (!f) ok(false, 'The tournament is NOT in the public Guest list' + (t.hidden ? ' because it is hidden from guests (Teams > Show to guests).' : '. Press "Show this match to everyone" to fix it.'));
      else {
        ok(true, 'The tournament is in the public Guest list.');
        const live = Object.values(t.matches).find(m => Engine.isLive(t, m));
        if (live) ok(f.live === live.id, f.live === live.id ? 'The Guest list shows the live match.' : 'The Guest list does not show this live match yet.');
      }
    } catch (e) { ok(false, 'Guests cannot read the Guest list (' + e.message + '). Publish the database rules again.'); }
    try {
      const remote = await db(base, 'tournaments/' + t.id);
      if (!remote) ok(false, 'A guest finds nothing for this tournament in Firebase. Press "Show this match to everyone".');
      else {
        ok(true, 'A guest can read the tournament without logging in.');
        const m = mid && t.matches[mid], r = m && remote.matches && remote.matches[mid];
        if (m) {
          const count = x => (x && x.innings ? [].concat(x.innings) : []).reduce((n, i) => n + (i && i.balls ? Object.keys(i.balls).length : 0), 0);
          const a = count(m), b = count(r);
          ok(a === b, a === b ? `Firebase has all ${a} balls of this match.` : `Firebase has ${b} of ${a} balls. The rest are waiting to upload.`);
        }
      }
    } catch (e) { ok(false, 'Guests cannot read this tournament (' + e.message + ').'); }
    return out;
  }
  /* Marks the whole tournament as changed so it is uploaded again, including the public list. */
  function resync(t) { data.dirty[t.id] = Object.assign(data.dirty[t.id] || {}, { '*': t.rev || 1 }); store(); return flush(); }

  /* Live view: the database pushes every change to the viewer. */
  function watch(base, id, onData, onStatus) {
    if (!validDb(base) || !/^[\w-]+$/.test(id)) { onStatus('This link is not valid'); return () => {}; }
    let tree = null;
    const es = new EventSource(`${base}/tournaments/${id}.json`);
    const apply = (e, patch) => {
      const msg = JSON.parse(e.data);
      const keys = msg.path.split('/').filter(Boolean);
      const root = { r: tree };
      const set = (ks, v) => {
        let o = root, k = 'r';
        for (const next of ks) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; k = next; }
        if (v === null) delete o[k]; else o[k] = v;
      };
      if (patch) Object.keys(msg.data).forEach(p => set(keys.concat(p.split('/')), msg.data[p]));
      else set(keys, msg.data);
      tree = root.r || null;
      onData(tree && Engine.normalize(JSON.parse(JSON.stringify(tree))));
      onStatus('');
    };
    es.addEventListener('put', e => apply(e, false));
    es.addEventListener('patch', e => apply(e, true));
    es.addEventListener('cancel', () => onStatus('Access was refused by the database'));
    es.onerror = () => onStatus('Connection lost. Reconnecting…');
    return () => es.close();
  }

  window.addEventListener('online', flush);
  setInterval(() => {
    if (Object.keys(data.dirty).length) flush();
    else if (state.listError && data.auth) Object.values(data.tours).forEach(t => t.owner && list(t));
  }, 5000);
  window.Sync = { diagnose, resync, videoSite, guest, listAll, hosted, check, data, store, cfg, validDb, signIn, signOut, save, flush, publish, restore, remove, watch, state,
    set onState(f) { onState = f; } };
})();
