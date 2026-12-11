(function () {
  'use strict';
  const E = Engine, S = Sync, M = Media, L = Lang, $ = s => document.querySelector(s);
  L.apply();
  const _ = L.t;
  /* esc() makes text safe and marks it as data (names, scores, places), so the translator never touches it. */
  const plain = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = v => L.mark(plain(v));
  function fill(el, html) { el.innerHTML = html; L.dom(el); }
  const embed = id => `<iframe src="https://www.youtube-nocookie.com/embed/${id}?playsinline=1" title="Match video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const solo = location.hash.match(/^#\/player\/([\w-]{11})$/);       // kept: the old installed app 1.5 frames this page for video
  if (solo) { document.body.className = 'solo'; document.body.innerHTML = embed(solo[1]); return; }
  let tab = 'matches', filter = 'all', live = null, handlers = {}, guestView = null;
  let pq = '', pteam = '', prole = '';
  let mtab = 'live', mtabFor = '', cinn = null;
  const pub = { list: null, seen: {}, at: 0, busy: false };

  function toast(msg) { const t = $('#toast'); t.textContent = _(msg); t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, 3500); }
  function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
  function modal(html, wire) {
    const m = $('#modal'); fill(m, `<div class="sheet">${html}<button class="alt" data-close>Cancel</button></div>`); m.hidden = false;
    m.querySelector('[data-close]').onclick = closeModal; wire(m);
  }
  function choose(title, options, done) {
    modal(`<h3>${esc(_(title))}</h3>` + options.map((o, i) => `<button class="alt" data-i="${i}">${esc(o[0])}</button>`).join(''),
      m => m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { closeModal(); done(options[b.dataset.i][1]); }));
  }
  const confirmBox = (title, done) => choose(title, [[_('Yes'), true]], done);

  /* ---------- frame: header, bottom navigation, splash ---------- */
  const ICON = {
    '': '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    guest: '<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/>',
    players: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.6-7 8-7s8 2.5 8 7"/>',
    alerts: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
  };
  const NAV = [['', 'Home'], ['guest', 'Live'], ['players', 'Players'], ['alerts', 'Alerts'], ['settings', 'Settings']];
  function nav(active) {
    const n = $('#nav'); document.body.classList.toggle('hasnav', active !== null);
    if (active === null) { n.hidden = true; n.innerHTML = ''; return; }
    n.hidden = false;
    fill(n, NAV.map(([k, name]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg><span>${name}</span></a>`).join(''));
  }
  function header(title, back, right, brand) {
    const h = $('#top');
    fill(h, (back !== null ? '<button id="back" aria-label="Back">' + (document.dir === 'rtl' ? '→' : '←') + '</button>' : '') +
      (brand ? Art.emblem(34) : '') + `<h1>${title}</h1>` + (right || ''));
    h.classList.toggle('brand', !!brand);
    if (back !== null) $('#back').onclick = () => location.replace(back);
  }
  const H = s => esc(_(s));                                // a fixed screen title
  function view(html, h, m) { video(m); fill($('#app'), html); handlers = h || {}; }
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-do]');
    if (el && handlers[el.dataset.do]) handlers[el.dataset.do](el.dataset.v);
  });

  const isAdmin = t => !t.owner || !!(S.data.auth && S.data.auth.uid === t.owner);
  const inApk = location.protocol === 'file:';                 // the old pages kept inside the APK (fallback)
  const shell = /[?&]apk=/.test(location.search);              // the website opened inside the installed app
  const fromSite = typeof UKC_FROM !== 'undefined';                // the start page wrote the latest website page into the installed app
  const saved = inApk && !fromSite;                                // the old pages stored inside the APK
  const noPick = inApk || shell;                               // the installed app cannot open the photo gallery
  const picture = (t, key) => M.safePhoto(t.media && t.media[key]);
  const initials = name => String(name).split(/\s+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase();
  const AVATAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="24" r="11" fill="currentColor"/><path d="M13 60c1-14 9-22 19-22s18 8 19 22z" fill="currentColor"/><path d="M20 19c1-8 6-12 12-12s11 4 12 12z" fill="#f5b825"/></svg>';   // original default player picture
  function face(t, key, name, size, player) {
    const src = picture(t, key);
    if (src) return `<img class="face ${size || ''}" src="${src}" alt="">`;
    return player ? `<span class="face avatar ${size || ''}" aria-hidden="true">${AVATAR}</span>` : `<span class="face ${size || ''}" aria-hidden="true">${esc(initials(name))}</span>`;
  }
  const playerFace = (t, team, p, size) => face(t, `p${+team}_${+p}`, t.teams[team].players[p], size, true);
  const logo = (t, team, size) => face(t, 't' + +team, t.teams[team].name, 'logo ' + (size || ''));
  const profile = (t, key) => (t.profiles && t.profiles[key]) || {};
  const rate = (n, d, k) => d ? (n * k / d).toFixed(1) : '-';
  const roleName = r => esc(_(r));
  const place = t => t.place ? `<span class="where"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>${esc(t.place)}</span>` : '';

  /* Saves one part of a tournament, reporting a full phone instead of failing silently. */
  function put(t, part) { try { S.save(t, part); return true; } catch (e) { toast(e.message); return false; } }

  function pickPicture(fit, done) {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.onchange = () => input.files[0] && M.shrink(input.files[0], fit).then(done, e => toast(e.message));
    pickPicture.input = input;
    input.click();
  }

  /* The result sentence, built from the recorded result so it can be shown in either language. */
  function resText(t, r) {
    if (r.kind === 'nr') return esc(_('No result'));
    if (r.kind === 'tie') return esc(_('Match tied'));
    const name = esc(t.teams[r.winner].name), unit = r.kind === 'runs' ? 'run' : 'wicket';
    if (L.get() === 'ur') return `${name} ${r.n} ${r.kind === 'runs' ? 'رنز' : 'وکٹوں'} سے کامیاب`;
    return `${name} won by ${r.n} ${unit}${r.n === 1 ? '' : 's'}`;
  }

  /* ---------- video: YouTube or Facebook ---------- */
  const vinfo = v => {
    if (!v) return null;
    const id = M.safeId(v.id); if (id) return { k: 'yt', id, url: 'https://www.youtube.com/watch?v=' + id };
    const fb = M.facebookUrl(v.fb); return fb ? { k: 'fb', url: fb } : null;
  };
  const appSite = inApk ? UKC_SITE.replace(/\/+$/, '') : null;   // the installed app shows YouTube through the website's player page
  function video(m) {
    const box = $('#video'), v = m && m.video, info = vinfo(v);
    const key = info ? [info.k, info.id || info.url, v.live ? 'L' : '', inApk ? appSite : ''].join('|') : '';
    document.body.classList.toggle('watching', !!info);
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    if (!info) { box.innerHTML = ''; return; }
    const badge = v.live ? '<span class="pill live">● LIVE VIDEO</span>' : '<span class="pill">MATCH VIDEO</span>';
    let player = '', foot;
    if (info.k === 'yt') {
      if (!inApk) player = `<div class="frame">${embed(info.id)}</div>`;
      else if (appSite) player = `<div class="frame"><iframe src="${plain(appSite)}/#/player/${info.id}" title="Match video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
      else player = '<div class="card mut">Loading video…</div>';
      foot = `<a class="small" href="${info.url}" target="_blank" rel="noopener">Video not playing? Open in YouTube</a>`;
    } else {
      player = `<div class="frame"><iframe src="${plain(M.facebookEmbed(info.url))}" title="Match video" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
      foot = `<div class="small">Facebook may not show this video inside the app (it must be public, and some live videos cannot be embedded). Use the button below to open it in Facebook.</div><a class="btn alt slim" href="${plain(info.url)}" target="_blank" rel="noopener">Video not playing? Open in Facebook</a>`;
    }
    fill(box, `${badge}${player}${foot}`);
  }

  const watchRoute = c => `#/w/${encodeURIComponent(c.db)}/${c.id}`;

  /* ---------- everything the person can see: own tournaments plus the public ones ---------- */
  function loadPub(then) {
    if (pub.busy || (pub.list && Date.now() - pub.at < 20000)) return;
    pub.busy = true;
    S.guest(pub.seen).then(list => { pub.list = list; pub.at = Date.now(); }, () => { pub.at = Date.now(); }).then(() => { pub.busy = false; then(); });
  }
  function pool() {
    const seen = new Set(), out = [];
    Object.values(S.data.tours).forEach(t => { seen.add(t.id); out.push({ t, base: '#/t/' + t.id }); });
    (pub.list || []).forEach(t => { if (!seen.has(t.id)) out.push({ t, base: watchRoute({ db: S.cfg().db, id: t.id }) }); });
    return out;
  }
  const route0 = () => location.hash.slice(2).split('/')[0];

  /* ---------- home ---------- */
  function home() {
    const mine = Object.values(S.data.tours).sort((a, b) => b.created - a.created);
    const seen = Object.entries(S.data.watched), a = S.data.auth;
    header(H('Cricket Live Pro'), null, `<a class="hbtn" href="#/alerts" aria-label="Notifications">${'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON.alerts + '</svg>'}</a><a class="hbtn" href="#/settings" aria-label="Settings">${'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON.settings + '</svg>'}</a>`, true);
    nav('');
    loadPub(() => route0() === '' && home());
    const liveNow = pool().flatMap(x => Object.values(x.t.matches).filter(m => E.isLive(x.t, m)).map(m => ({ ...x, m })));
    view(`<section class="hero-home">${Art.stadium()}<div class="heroin">${Art.emblem(72)}<h2>Cricket Live Pro</h2><p>Developed by Umair Khan</p>
        <a class="btn guest" href="#/guest">Watch as Guest<small>Live score, no login or code</small></a>
        <div class="two"><a class="btn glass" href="#/settings">${a ? esc(a.email) : 'Login'}</a><a class="btn glass" href="#/new">+ New tournament</a></div></div></section>
      ${liveNow.length ? `<h2>Live matches</h2>${liveNow.map(x => matchCard(x.t, x.m, x.base, true)).join('')}` : ''}
      <h2>My tournaments</h2>${mine.map(t => `<a class="card tcard" href="#/t/${esc(t.id)}"><b>${esc(t.name)}</b>
        <div class="mut">${t.teams.length} teams · ${+t.overs} overs · ${t.owner ? 'Shared online' : 'On this phone only'}</div>${place(t)}</a>`).join('') || '<div class="card mut">No tournaments yet.</div>'}
      <h2>Have a share link or code? (optional)</h2><div class="card">
        <label for="code">Paste the code, link or whole message you received (no login needed)</label><textarea id="code" rows="3" autocapitalize="off" spellcheck="false"></textarea>
        <button class="alt" data-do="join">Open shared tournament</button></div>
      ${seen.map(([h, n]) => `<a class="card" href="${esc(h)}"><b>${esc(n)}</b><div class="mut">Watching</div></a>`).join('')}
      <div class="credit">Developed by Umair Khan</div>`,
    { join: () => {
      const text = $('#code').value, c = Code.read(text);
      if (c) location.hash = watchRoute(c); else toast(Code.problem(text));
    } });
  }

  /* ---------- settings: language, updates, account ---------- */
  const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
  const siteBase = () => inApk ? UKC_SITE.replace(/\/+$/, '') + '/' : location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  async function latestVersion() {
    const r = await fetch(siteBase() + 'index.html?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('bad');
    const m = (await r.text()).match(/var WEB_VERSION = '(\d+\.\d+\.\d+)'/);
    if (!m) throw new Error('bad');
    return m[1];
  }
  /* Reloading keeps all tournaments: scores are saved on the phone and online first. */
  async function applyUpdate() {
    toast('Updating…');
    try { await Promise.race([S.flush(), new Promise(r => setTimeout(r, 3000))]); } catch (e) { /* the saved queue retries after reload */ }
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) { /* ignore */ }
    location.reload();
  }
  function banner(show) {
    const b = $('#upd');
    if (!show) { b.hidden = true; return; }
    fill(b, `<span>A new version is available.</span><button data-upd="go">Update now</button><button data-upd="no" class="alt">Later</button>`);
    b.hidden = false;
    b.querySelector('[data-upd=go]').onclick = () => { b.hidden = true; applyUpdate(); };
    b.querySelector('[data-upd=no]').onclick = () => b.hidden = true;
  }
  function autoCheck() {
    if (!L.auto() || !navigator.onLine) return;
    setTimeout(() => latestVersion().then(v => {
      if (cmp(v, WEB_VERSION) <= 0) return;
      if (saved) toast('A new version is available.'); else banner(true);
    }, () => {}), 3000);
  }

  function setup() {
    const c = S.cfg(), a = S.data.auth, lang = L.get();
    header(H('Settings'), '#/');
    nav('settings');
    view(`<div class="card"><b>Language</b><div class="mut">Choose the app language. Names and scores are never changed.</div>
        <div class="two"><button class="${lang === 'en' ? '' : 'alt'}" data-do="lang" data-v="en">English</button><button class="${lang === 'ur' ? '' : 'alt'}" data-do="lang" data-v="ur">اردو</button></div></div>
      <div class="card"><b>Updates</b>
        <div class="kv"><span>Installed app (APK) version</span><b>${inApk ? esc(APK_VERSION) : shell ? esc((location.search.match(/[?&]apk=([\d.]+)/) || [])[1] || APK_VERSION) : 'Website (no app)'}</b></div>
        <div class="kv"><span>Current web version</span><b>${esc(WEB_VERSION)}</b></div>
        <div class="kv"><span>Opened from</span><b>${saved ? 'Saved copy inside the app' : (fromSite || shell) ? 'Live website' : 'Website (no app)'}</b></div>
        <button data-do="upd">Check for Updates</button><div id="updres" class="mut"></div>
        <label class="sw"><input type="checkbox" id="auto" ${L.auto() ? 'checked' : ''}><span>Auto-check when app opens</span></label></div>
      <div class="card"><b>Account</b>${a ? `<div class="mut">Signed in as ${esc(a.email)}</div>
          <button data-do="restore">Load my online tournaments</button><button class="alt" data-do="out">Sign out</button>`
        : `<label for="em">Email</label><input id="em" type="email"><label for="pw">Password (6+ characters)</label><input id="pw" type="password">
          <button data-do="in">Sign in</button><button class="alt" data-do="up">Create account</button>
          <div class="mut">Viewers can stay as guests.</div>`}</div>
      <div class="card"><b>Backup</b><div class="mut">Copies all tournaments on this phone as text. Paste it somewhere safe, for example a WhatsApp chat with yourself.</div>
        <button class="alt" data-do="backup">Copy backup</button></div>
      <div class="card"><b>Online database</b><div class="mut">Already connected inside the app. Create your account or sign in below, then test.</div>
        <button class="alt" data-do="check">Test connection</button><div id="result" class="mut"></div></div>
      <div class="card" ${S.hosted() ? 'hidden' : ''}><label for="site">Viewer website (optional, leave empty)</label><input id="site" autocapitalize="off" spellcheck="false" value="${esc(c.site)}">
        <button class="alt" data-do="save">Save website</button></div>
      ${a ? `<div class="card"><b>Guest button</b><div class="mut">Publish these rules once in Firebase (Realtime Database > Rules). They let only this account choose what guests see.</div>
          <textarea id="rules" rows="6" readonly>${esc(Rules.make(a.uid))}</textarea><button data-do="copyrules">Copy rules</button></div>` : ''}
      <div class="credit"><b>Cricket Live Pro</b><br>Developed by Umair Khan</div>`,
    {
      lang: v => { L.set(v); render(); },
      upd: () => {
        const out = $('#updres'); out.textContent = _('Checking…');
        latestVersion().then(v => {
          if (cmp(v, WEB_VERSION) <= 0) { out.textContent = _('You have the latest version.') + ' (' + WEB_VERSION + ')'; return; }
          fill(out, `<div>A new version is available. (${esc(v)})</div>` + (saved
            ? `<div class="mut">The installed app keeps its own screens. The newest version is on your website.</div><a class="btn alt" href="${plain(siteBase())}" target="_blank" rel="noopener">Open the website</a>`
            : `<div class="mut">Your scores and tournaments are kept safely and the page reloads.</div><button data-do="apply">Update now</button>`));
        }, () => { out.textContent = _('Could not check. Check your internet and try again.'); });
      },
      apply: applyUpdate,
      backup: () => {
        const text = JSON.stringify({ app: 'Cricket Live Pro', saved: new Date().toISOString(), tournaments: S.data.tours });
        const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ }
        ta.remove(); toast(ok ? 'Backup copied' : 'Could not copy the backup');
      },
      save: () => { if (keep()) toast('Saved'); },
      check: () => {
        S.listAll();
        const out = $('#result'); out.textContent = _('Testing…');
        S.check().then(lines => out.innerHTML = lines.map(x => `<div>${plain(x)}</div>`).join(''), e => out.textContent = '✗ ' + e.message);
      },
      in: () => auth(false), up: () => auth(true),
      copyrules: () => { const box = $('#rules'); box.select(); document.execCommand('copy'); toast('Rules copied'); },
      out: () => { S.signOut(); setup(); },
      restore: () => S.restore().then(() => toast('Tournaments loaded'), e => toast(e.message))
    });
    $('#auto').onchange = ev => L.setAuto(ev.target.checked);
    function keep() {
      if (S.hosted()) return true;
      const site = $('#site').value.replace(/\s/g, '').replace(/\/+$/, '').replace(/^https:/i, 'https:');
      if (site && !/^https:\/\//.test(site)) { toast('Viewer website must start with https://'); return false; }
      S.data.cfg = { site }; S.store(); return true;
    }
    function auth(create) { if (keep()) S.signIn($('#em').value.trim(), $('#pw').value, create).then(() => { setup(); toast('Signed in'); return S.restore().then(S.listAll); }).catch(e => toast(e.message)); }
  }

  /* ---------- create ---------- */
  function create() {
    let n = 0;
    header(H('New tournament'), '#/');
    nav(null);
    view(`<div class="card"><label for="name">Tournament name</label><input id="name" maxlength="60">
        <label for="place">Location (city or ground, optional)</label><input id="place" maxlength="60">
        <label for="overs">Overs per innings</label><input id="overs" type="number" min="1" max="50" value="6">
        <label for="dbl">Fixtures</label><select id="dbl"><option value="">Each team plays every other once</option><option value="1">Twice (home and away)</option></select></div>
      <div id="teams"></div><button class="alt" data-do="add">+ Add team</button><button data-do="make">Create and generate schedule</button>`,
    { add, make });
    add(); add();
    function add() {
      if (n >= 16) return toast('Up to 16 teams');
      n++;
      $('#teams').insertAdjacentHTML('beforeend', `<div class="card team"><label>Team ${n} name</label><input class="tn" maxlength="40">
        <label>Players, one per line (blank = 11 numbered players)</label><textarea class="tp" rows="4"></textarea></div>`);
      L.dom($('#teams'));
    }
    function make() {
      const name = $('#name').value.trim(), overs = Number($('#overs').value), where = $('#place').value.trim();
      if (!name) return toast('Enter a tournament name');
      if (!Number.isInteger(overs) || overs < 1 || overs > 50) return toast('Overs must be 1 to 50');
      const teams = [];
      for (const card of document.querySelectorAll('.team')) {
        const tn = card.querySelector('.tn').value.trim();
        let players = card.querySelector('.tp').value.split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean);
        if (!tn && !players.length) continue;
        if (!tn) return toast('Every team needs a name');
        if (!players.length) players = Array.from({ length: 11 }, (_, i) => 'Player ' + (i + 1));
        if (players.length < 2) return toast(tn + ' needs at least 2 players');
        teams.push({ name: tn, players });
      }
      if (teams.length < 2) return toast('Add at least 2 teams');
      if (new Set(teams.map(t => t.name.toLowerCase())).size < teams.length) return toast('Team names must be different');
      const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
      const t = { id, name, overs, teams, created: Date.now(), matches: E.schedule(teams.length, !!$('#dbl').value) };
      if (where) t.place = where;
      if (put(t)) { tab = 'matches'; filter = 'all'; location.hash = '#/t/' + id; }
    }
  }

  /* ---------- tournament ---------- */
  const scoreLine = (t, m, i) => { const s = E.summary(m.innings[i]); return `${s.runs}/${s.wkts} (${E.overs(s.balls)})`; };
  function teamScore(t, m, team) {
    const i = m.innings.findIndex(x => x.bat === team);
    return i < 0 ? '' : scoreLine(t, m, i);
  }
  function matchCard(t, m, base, showTour) {
    const st = E.status(t, m), r = E.result(t, m);
    return `<a class="card match ${st}" href="${esc(base)}/m/${esc(m.id)}"><div class="row"><span class="mut">${showTour ? esc(t.name) + ' · ' : ''}Match ${+m.n}${M.when(m.when) ? ' · ' + esc(M.when(m.when)) : ''}</span>
      <span>${m.video && m.video.live ? '<span class="pill live">● VIDEO</span> ' : ''}<span class="pill ${st}">${{ next: 'UPCOMING', live: 'LIVE', done: 'RESULT' }[st]}</span></span></div>
      ${[m.a, m.b].map(x => `<div class="row side"><span class="name">${logo(t, x, 'sm')}<b>${esc(t.teams[x].name)}</b></span><b>${teamScore(t, m, x)}</b></div>`).join('')}
      ${r.done ? `<div class="result">${resText(t, r)}</div>` : ''}</a>`;
  }

  function leaders(t, base) {
    const all = Object.values(E.playerStats(t)).filter(x => t.teams[x.team] && t.teams[x.team].players[x.p] !== undefined);
    const list = (title, rows, value, detail) => `<h2>${title}</h2><div class="card">${rows.slice(0, 10).map((x, i) =>
      `<a class="person" href="${esc(base)}/p/${x.key}"><span class="rank">${i + 1}</span>${playerFace(t, x.team, x.p)}
        <span class="grow"><b>${esc(t.teams[x.team].players[x.p])}</b><span class="mut">${esc(t.teams[x.team].name)} · ${detail(x)}</span></span><span class="num">${value(x)}</span></a>`).join('') || '<div class="mut">No figures yet. They appear once matches are scored.</div>'}</div>`;
    return list('Top run scorers', all.filter(x => x.runs > 0).sort((a, b) => b.runs - a.runs || a.balls - b.balls), x => x.runs, x => 'SR ' + rate(x.runs, x.balls, 100)) +
      list('Top wicket takers', all.filter(x => x.wkts > 0).sort((a, b) => b.wkts - a.wkts || a.conceded - b.conceded), x => x.wkts, x => 'Econ ' + rate(x.conceded, x.bowlBalls, 6));
  }

  function tournament(t, base, admin, back, note) {
    header(esc(t.name), back, base.startsWith('#/w/') || admin ? '<button data-do="share">Share</button>' : '');
    nav('');
    const ms = Object.values(t.matches).sort((a, b) => a.n - b.n);
    let body = '';
    if (tab === 'matches') {
      const shown = ms.filter(m => filter === 'all' || E.status(t, m) === filter);
      if (filter === 'next') shown.sort((a, b) => (a.when || '9').localeCompare(b.when || '9') || a.n - b.n);
      let round = 0;
      body = `<div class="chips">${[['all', 'All'], ['live', 'Live'], ['next', 'Upcoming'], ['done', 'Completed']].map(([k, n]) =>
        `<button class="${filter === k ? 'on' : ''}" data-do="filter" data-v="${k}">${n}</button>`).join('')}</div>` +
        (shown.map(m => {
          const head = filter === 'all' && m.round !== round ? `<h2>Round ${round = +m.round}</h2>` : '';
          return head + matchCard(t, m, base);
        }).join('') || '<div class="card mut">No matches here.</div>');
    } else if (tab === 'table') {
      body = `<div class="card scroll"><table><tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>NR</th><th>Pts</th><th>NRR</th></tr>
        ${E.table(t).map(r => `<tr><td><a class="name" href="${esc(base)}/team/${r.i}">${logo(t, r.i, 'xs')}${esc(r.name)}</a></td><td>${r.p}</td><td>${r.w}</td><td>${r.l}</td><td>${r.t}</td><td>${r.nr}</td><td><b>${r.pts}</b></td><td>${r.nrr.toFixed(3)}</td></tr>`).join('')}</table></div>`;
    } else if (tab === 'stats') {
      body = leaders(t, base);
    } else {
      body = (admin ? `<a class="btn alt" href="${esc(base)}/photos">📷 Add player photos</a>` : '') +
        t.teams.map((x, i) => `<div class="card"><a class="name teamhead" href="${esc(base)}/team/${i}">${logo(t, i)}<b>${esc(x.name)}</b><span class="mut">Team details ›</span></a>
        ${x.players.map((p, k) => `<a class="person" href="${esc(base)}/p/${i}_${k}">${playerFace(t, i, k)}<span class="grow"><b>${esc(p)}</b><span class="mut">${roleName(profile(t, i + '_' + k).role || '')}</span></span><span class="mut">›</span></a>`).join('')}
        ${admin ? `<button class="alt" data-do="addp" data-v="${i}">Add player</button>${noPick ? '' : `<button class="alt" data-do="logo" data-v="${i}">${picture(t, 't' + i) ? 'Change' : 'Add'} team logo</button>`}` : ''}</div>`).join('') +
        (admin && t.owner ? `<button class="alt" data-do="hide">${t.hidden ? 'Show to guests' : 'Hide from guests'}</button><div class="mut">${t.hidden ? 'Not in the Guest list. People with the share link can still open it.' : 'Anyone using the Guest button can see this tournament.'}</div>` : '') +
        (admin ? '<button class="danger" data-do="del">Delete tournament</button>' : '');
    }
    view(`${note ? `<div class="card mut">${esc(_(note))}</div>` : ''}
      <div class="tourhead"><div>${place(t) || '<span class="mut">&nbsp;</span>'}<span class="mut">${t.teams.length} teams · ${+t.overs} overs</span></div>${admin ? `<button class="alt slim" data-do="place">${t.place ? 'Edit location' : 'Add location'}</button>` : ''}</div>
      <div class="tabs">${[['matches', 'Matches'], ['table', 'Table'], ['stats', 'Stats'], ['teams', 'Teams']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-do="tab" data-v="${k}">${n}</button>`).join('')}</div>${body}`,
    {
      tab: v => { tab = v; render(); },
      filter: v => { filter = v; render(); },
      share: () => share(t, base),
      place: () => modal(`<h3>Location</h3><label>Location (city or ground, optional)</label><input id="pl" maxlength="60" value="${esc(t.place || '')}"><button id="ok">Save</button>`, box => box.querySelector('#ok').onclick = () => {
        t.place = box.querySelector('#pl').value.trim(); if (!t.place) delete t.place;
        put(t, 'place'); closeModal(); render();
      }),
      addp: i => modal('<h3>Add player</h3><input id="pn" maxlength="40"><button id="ok">Add</button>', box => box.querySelector('#ok').onclick = () => {
        const v = box.querySelector('#pn').value.trim(); if (!v) return;
        t.teams[i].players.push(v); put(t, 'teams'); closeModal(); render();
      }),
      logo: i => pickPicture(true, data => { t.media = t.media || {}; t.media['t' + +i] = data; if (put(t, 'media/t' + +i)) { render(); toast('Logo saved'); } }),
      hide: () => { t.hidden = !t.hidden; put(t, 'hidden'); render(); },
      del: () => confirmBox('Delete this tournament and its online copy?', () => S.remove(t).then(() => location.hash = '#/', e => toast(e.message)))
    });
  }

  /* ---------- team details ---------- */
  function team(t, i, base, back) {
    const x = t.teams[+i];
    if (!x) { header(H('Team'), back); nav(null); return view('<div class="card">Team not found.</div>'); }
    header(esc(x.name), back); nav('');
    const row = E.table(t).find(r => r.i === +i), stats = E.playerStats(t);
    const games = Object.values(t.matches).filter(m => m.a === +i || m.b === +i).sort((a, b) => a.n - b.n);
    const top = Object.values(stats).filter(s => s.team === +i);
    const best = (arr, f) => arr.sort((a, b) => f(b) - f(a))[0];
    const bat = best(top.filter(s => s.runs > 0), s => s.runs), bowl = best(top.filter(s => s.wkts > 0), s => s.wkts);
    const lead = (label, s, val) => s ? `<a class="person" href="${esc(base)}/p/${s.key}">${playerFace(t, s.team, s.p)}<span class="grow"><b>${esc(x.players[s.p])}</b><span class="mut">${label}</span></span><span class="num">${val}</span></a>` : '';
    view(`<section class="hero">${logo(t, +i, 'xl')}<h2>${esc(x.name)}</h2>${place(t) ? `<div>${place(t)}</div>` : ''}<div>${esc(t.name)}</div></section>
      <div class="card"><div class="grid"><div><b>${row.p}</b><span>P</span></div><div><b>${row.w}</b><span>W</span></div><div><b>${row.l}</b><span>L</span></div><div><b>${row.pts}</b><span>Pts</span></div></div></div>
      ${bat || bowl ? `<h2>Top performers</h2><div class="card">${lead('Runs', bat, bat && bat.runs)}${lead('Wickets', bowl, bowl && bowl.wkts)}</div>` : ''}
      <h2>Squad</h2><div class="card">${x.players.map((p, k) => `<a class="person" href="${esc(base)}/p/${+i}_${k}">${playerFace(t, +i, k)}<span class="grow"><b>${esc(p)}</b><span class="mut">${roleName(profile(t, i + '_' + k).role || '')}</span></span><span class="mut">›</span></a>`).join('')}</div>
      <h2>Matches</h2>${games.map(m => matchCard(t, m, base)).join('') || '<div class="card mut">No matches here.</div>'}`);
  }

  /* ---------- live for guests ---------- */
  function stopGuest() { if (guestView) { clearTimeout(guestView.timer); guestView = null; } }
  function guest() {
    if (!guestView) {
      const G = guestView = { seen: {}, list: null, error: '', timer: 0 };
      const load = () => S.guest(G.seen).then(list => { G.list = list; G.error = ''; }, e => { G.error = e.message; }).then(() => {
        if (guestView !== G) return;
        G.timer = setTimeout(load, 15000);
        guest();
      });
      load();
    }
    const G = guestView;
    header(H('Live cricket'), '#/');
    nav('guest');
    if (!G.list) return view(`<div class="card">${G.error ? esc(G.error) : 'Looking for a live match…'}</div>`);
    const route = t => watchRoute({ db: S.cfg().db, id: t.id });
    const matches = status => G.list.flatMap(t => Object.values(t.matches).filter(m => E.status(t, m) === status).map(m => ({ t, m })));
    const liveNow = G.list.flatMap(t => Object.values(t.matches).filter(m => E.isLive(t, m)).map(m => ({ t, m })));
    const card = x => `<div class="mut">${esc(x.t.name)}${x.t.place ? ' · ' + esc(x.t.place) : ''}</div>${matchCard(x.t, x.m, route(x.t))}`;
    if (liveNow.length === 1) return location.replace(`${route(liveNow[0].t)}/m/${liveNow[0].m.id}`);
    if (liveNow.length) return view('<h2>Live now</h2>' + liveNow.map(card).join(''));
    const done = matches('done').sort((a, b) => (b.m.when || '').localeCompare(a.m.when || ''));
    view(`<div class="card center"><b>No live match right now</b><div class="mut">This page checks again every few seconds.</div></div>
      ${G.error ? `<div class="card mut">${esc(G.error)}</div>` : ''}
      <h2>Completed matches</h2>${done.map(card).join('') || '<div class="card mut">No completed matches yet.</div>'}
      ${G.list.length ? `<h2>Teams and player statistics</h2>${G.list.map(t => `<button class="alt" data-do="stats" data-v="${esc(t.id)}">${esc(t.name)}</button>`).join('')}` : ''}`,
    { stats: id => { tab = 'stats'; location.hash = route({ id }); } });
  }

  /* ---------- players: search and filters ---------- */
  const ROLES = ['Batter', 'Bowler', 'All-rounder', 'Wicketkeeper', 'Wicketkeeper-batter', 'Captain'];
  function playersScreen() {
    header(H('Players'), null, '', true); nav('players');
    loadPub(() => route0() === 'players' && drawList());
    const teamNames = [...new Set(pool().flatMap(x => x.t.teams.map(y => y.name)))].sort();
    view(`<input id="q" type="search" placeholder="Search players" aria-label="Search players" value="${esc(pq)}" autocomplete="off">
      <div class="two"><select id="ft" aria-label="All teams"><option value="">All teams</option>${teamNames.map(n => `<option value="${esc(n)}" ${n === pteam ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
        <select id="fr" aria-label="All roles"><option value="">All roles</option>${ROLES.map(r => `<option value="${r}" ${r === prole ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
      <div id="plist"></div>`);
    $('#q').oninput = e => { pq = e.target.value; drawList(); };
    $('#ft').onchange = e => { pteam = e.target.value; drawList(); };
    $('#fr').onchange = e => { prole = e.target.value; drawList(); };
    drawList();
  }
  function drawList() {
    const box = $('#plist'); if (!box) return;
    const q = pq.trim().toLowerCase(), rows = [];
    pool().forEach(({ t, base }) => {
      const st = E.playerStats(t);
      t.teams.forEach((tm, i) => tm.players.forEach((name, k) => {
        const key = i + '_' + k, role = profile(t, key).role || '';
        if (q && !name.toLowerCase().includes(q)) return;
        if (pteam && tm.name !== pteam) return;
        if (prole && role !== prole) return;
        rows.push({ t, base, i, k, name, role, s: st[key] });
      }));
    });
    rows.sort((a, b) => ((b.s && b.s.runs) || 0) - ((a.s && a.s.runs) || 0) || a.name.localeCompare(b.name));
    fill(box, rows.slice(0, 120).map(r => `<a class="pcard" href="${esc(r.base)}/p/${r.i}_${r.k}">${playerFace(r.t, r.i, r.k, 'lg')}
        <span class="grow"><b>${esc(r.name)}</b><span class="mut">${esc(r.t.teams[r.i].name)}</span>${r.role ? `<span class="pill">${roleName(r.role)}</span>` : ''}</span>
        <span class="mini">${r.s && r.s.runs ? `<b>${r.s.runs}</b><small>Runs</small>` : ''}${r.s && r.s.wkts ? `<b>${r.s.wkts}</b><small>Wickets</small>` : ''}</span></a>`).join('') ||
      (pool().length || pub.list ? '<div class="card mut">No players found.</div>' : '<div class="card mut">Loading…</div>'));
  }

  /* ---------- notifications: built from the matches, shown inside the app ---------- */
  function alerts() {
    header(H('Notifications'), null, '', true); nav('alerts');
    loadPub(() => route0() === 'alerts' && alerts());
    const items = [], now = Date.now();
    pool().forEach(({ t, base }) => Object.values(t.matches).forEach(m => {
      const st = E.status(t, m), r = E.result(t, m), vs = `${esc(t.teams[m.a].name)} v ${esc(t.teams[m.b].name)}`;
      const w = m.when ? Date.parse(m.when) : 0, href = `${base}/m/${m.id}`;
      if (st === 'live') {
        items.push({ o: 3e15 + m.n, href, k: 'live', head: 'Live now:', text: vs, sub: esc(t.name) });
        const last = m.innings.length ? m.innings[m.innings.length - 1].balls.slice(-1)[0] : null;
        if (last && last.t === 'w') items.push({ o: 3e15 + m.n + .5, href, k: 'wkt', head: 'Wicket!', text: vs, sub: esc(t.name) });
      }
      else if (st === 'done') items.push({ o: 2e15 + (w || m.n), href, k: 'done', head: 'Result:', text: `${vs} · ${resText(t, r)}`, sub: esc(t.name) });
      else if (w && w > now - 36e5 && w < now + 7 * 864e5) items.push({ o: 1e15 - w, href, k: 'next', head: 'Coming up:', text: vs, sub: `${esc(t.name)} · ${esc(M.when(m.when))}` });
      if (st !== 'live' && m.video && m.video.live && vinfo(m.video)) items.push({ o: 3e15 + m.n - 1, href, k: 'live', head: 'Video is live:', text: vs, sub: esc(t.name) });
    }));
    items.sort((a, b) => b.o - a.o);
    view(`<div class="card mut">Notifications appear inside the app. Push alerts on a locked phone are not included.</div>
      ${items.slice(0, 40).map(x => `<a class="card note ${x.k}" href="${esc(x.href)}"><b>${x.head}</b><div>${x.text}</div><div class="mut">${x.sub}</div></a>`).join('') || '<div class="card mut">No notifications yet.</div>'}`);
  }

  /* ---------- player profile ---------- */
  function player(t, key, admin, back, mid) {
    const [team, p] = String(key).split('_').map(Number);
    if (!t.teams[team] || t.teams[team].players[p] === undefined) { header(H('Player'), back); nav(null); return view('<div class="card">Player not found.</div>'); }
    nav(null);
    const name = t.teams[team].players[p], info = profile(t, key);
    const grid = items => `<div class="grid">${items.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>`;
    const none = text => `<div class="mut">${text}</div>`;
    const inTeam = m => m && (m.a === team || m.b === team);
    const m = inTeam(t.matches[mid]) ? t.matches[mid] : Object.values(t.matches).find(x => inTeam(x) && E.status(t, x) === 'live');
    let current = '';
    if (m) {
      const { bat, bowl } = E.playerInMatch(m, team, p);
      current = `<h2>${E.status(t, m) === 'live' ? 'Current match' : 'This match'} · Match ${+m.n}: ${esc(t.teams[m.a].name)} v ${esc(t.teams[m.b].name)}</h2>
        <div class="card"><h4>Batting</h4>${bat ? grid([['Runs', bat.r], ['Balls', bat.b], ['Fours', bat.f], ['Sixes', bat.x], ['Strike rate', rate(bat.r, bat.b, 100)], ['Status', bat.out ? 'Out' : 'Not out']]) : none('No batting recorded in this match.')}
        <h4>Bowling</h4>${bowl ? grid([['Overs', E.overs(bowl.balls)], ['Runs', bowl.r], ['Wickets', bowl.w], ['Economy', rate(bowl.r, bowl.balls, 6)]]) : none('No bowling recorded in this match.')}</div>`;
    }
    const x = E.playerStats(t)[key];
    const batted = x && x.inns > 0, bowled = x && x.best;
    header(H('Player profile'), back);
    view(`<div class="hero">${playerFace(t, team, p, 'xl')}<h2>${esc(name)}</h2><div>${logo(t, team, 'xs')} <a class="link light" href="${esc(back.replace(/\/m\/.*$/, ''))}/team/${team}">${esc(t.teams[team].name)}</a>${info.role ? ' · ' + roleName(info.role) : ''}</div>
      ${info.about ? `<p>${esc(info.about)}</p>` : ''}</div>${current}
      <h2>Tournament totals · ${esc(t.name)}</h2>
      <div class="card"><h4>Batting</h4>${batted ? grid([['Innings', x.inns], ['Runs', x.runs], ['Balls', x.balls], ['Highest', x.hs + (x.hsOut ? '' : '*')], ['Fours', x.fours], ['Sixes', x.sixes], ['Strike rate', rate(x.runs, x.balls, 100)], ['Average', x.outs ? (x.runs / x.outs).toFixed(1) : '-']]) : none('No batting recorded yet.')}
        <h4>Bowling</h4>${bowled ? grid([['Overs', E.overs(x.bowlBalls)], ['Runs', x.conceded], ['Wickets', x.wkts], ['Economy', rate(x.conceded, x.bowlBalls, 6)], ['Best', x.best.w + '/' + x.best.r], ['Average', x.wkts ? (x.conceded / x.wkts).toFixed(1) : '-']]) : none('No bowling recorded yet.')}
        ${Object.values(t.matches).some(q => q.nr && q.innings.length) ? none('Abandoned (no result) matches are not counted in totals.') : ''}</div>
      ${admin ? `${noPick ? (t.owner ? `<a class="btn" href="${esc(siteBase())}#/t/${t.id}/p/${esc(key)}" target="_blank" rel="noopener">Add photo on your website</a><div class="mut">Opens your phone's browser. Sign in there once.</div>` : '<div class="card mut">Press Share on the Teams screen first, then add photos on your website.</div>') : `<button data-do="photo">${picture(t, 'p' + key) ? 'Change' : 'Upload'} photo</button>`}<button class="alt" data-do="edit">Edit name, role and profile</button>` : ''}`,
    {
      photo: () => pickPicture(false, data => { t.media = t.media || {}; t.media['p' + key] = data; if (put(t, 'media/p' + key)) { render(); toast('Photo saved'); } }),
      edit: () => modal(`<h3>Edit player</h3><label>Name</label><input id="pn" maxlength="40" value="${esc(name)}">
        <label>Role</label><select id="pr"><option value="">Not set</option>${ROLES.map(r => `<option value="${r}" ${info.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
        <label>About (optional)</label><textarea id="pa" rows="3" maxlength="300">${esc(info.about || '')}</textarea><button id="ok">Save</button>`,
      box => box.querySelector('#ok').onclick = () => {
        const v = box.querySelector('#pn').value.trim(); if (!v) return toast('Enter a name');
        t.teams[team].players[p] = v;
        t.profiles = t.profiles || {};
        t.profiles[key] = { role: box.querySelector('#pr').value, about: box.querySelector('#pa').value.trim() };
        put(t, 'teams'); put(t, 'profiles/' + key); closeModal(); render();
      })
    });
  }

  async function share(t, base) {
    if (!base.startsWith('#/w/')) {
      if (!t.owner) {
        if (!S.cfg().db || !S.data.auth) { toast('Sign in first, then press Share again'); location.hash = '#/settings'; return; }
        try { toast('Putting tournament online…'); await S.publish(t); render(); }
        catch (e) { t.owner = t.db = undefined; delete S.data.dirty[t.id]; S.data.tours[t.id] = t; S.store(); return toast(e.message); }
      }
      base = watchRoute({ db: t.db, id: t.id });
    }
    const p = base.split('/'), code = Code.make(decodeURIComponent(p[2]), p[3]);
    const site = S.cfg().site, link = site ? `${site}/#/c/${code}` : '';
    const text = link ? `Watch ${t.name} live: ${link}` : `Watch ${t.name} live. In the Cricket Live Pro app, paste this code:\n${code}`;
    const waiting = S.data.dirty[t.id] ? `<div class="card mut">Some scores are not uploaded yet. ${plain(S.state.error)}</div>` : '';
    const main = link || code, what = link ? 'link' : 'code';
    modal(`<h3>Share live score</h3>${waiting}<label>Share ${what}</label><textarea id="lk" rows="4" readonly>${plain(main)}</textarea>
      <a class="btn" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Send on WhatsApp</a><button id="cp">Copy ${what}</button>
      ${navigator.share ? '<button class="alt" id="more">Share another way</button>' : ''}`,
    box => {
      const old = () => { box.querySelector('#lk').select(); document.execCommand('copy'); toast('Copied'); };
      box.querySelector('#cp').onclick = () => navigator.clipboard ? navigator.clipboard.writeText(main).then(() => toast('Copied'), old) : old();
      const more = box.querySelector('#more');
      if (more) more.onclick = () => navigator.share({ text }).catch(() => {});
    });
  }

  /* ---------- match ---------- */
  function scorecard(t, m, i, base) {
    const inn = m.innings[i], s = E.summary(inn), bat = t.teams[inn.bat], fieldId = inn.bat === m.a ? m.b : m.a, field = t.teams[fieldId];
    const who = (side, p) => `<a class="link" href="${esc(base)}/p/${side}_${+p}">${esc(t.teams[side].players[p])}</a>`;
    const how = o => !o ? 'not out' : o.how === 'run out' ? 'run out' : `${o.how}${o.bw !== null ? ' · b ' + who(fieldId, o.bw) : ''}`;
    const x = s.extras;
    return `<div class="card sc"><div class="sch"><span class="name">${logo(t, inn.bat, 'sm')}<b>${esc(bat.name)}</b></span><b>${scoreLine(t, m, i)}</b></div>
      <div class="scroll"><table><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>${s.order.map(p => { const b = s.bat[p]; return `<tr><td><a class="name" href="${esc(base)}/p/${inn.bat}_${+p}">${playerFace(t, inn.bat, p, 'xs')}${esc(bat.players[p])}</a><div class="mut">${how(b.out)}</div></td><td><b>${b.r}</b></td><td>${b.b}</td><td>${b.f}</td><td>${b.x}</td><td>${b.b ? (b.r * 100 / b.b).toFixed(0) : '-'}</td></tr>`; }).join('')}</table>
      </div><div class="mut xtr">Extras ${x.wd + x.nb + x.b + x.lb} (wd ${x.wd}, nb ${x.nb}, b ${x.b}, lb ${x.lb})</div>
      <div class="scroll"><table><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr>${s.bowlOrder.map(p => { const b = s.bowl[p]; return `<tr><td><a class="name" href="${esc(base)}/p/${fieldId}_${+p}">${playerFace(t, fieldId, p, 'xs')}${esc(field.players[p])}</a></td><td>${E.overs(b.balls)}</td><td>${b.m}</td><td>${b.r}</td><td><b>${b.w}</b></td><td>${b.balls ? (b.r * 6 / b.balls).toFixed(1) : '-'}</td></tr>`; }).join('')}</table></div>
      ${inn.balls.length ? `<h4>Partnerships</h4>${E.partnerships(inn).map(q => `<div class="row mut"><span>${q.pair.map(p => who(inn.bat, p)).join(' & ')}${q.open ? ' (unbroken)' : ''}</span><b>${q.runs} (${q.balls})</b></div>`).join('')}` : ''}
      ${s.fow.length ? `<div class="mut fow">Fall of wickets: ${s.fow.map(f => `${f.runs}/${f.wkt} ${who(inn.bat, f.p)} (${E.overs(f.balls)})`).join(', ')}</div>` : ''}</div>`;
  }


  /* ---------- match screens ---------- */
  function matchHead(t, m, st) {
    const when = M.when(m.when), inn = m.innings[m.innings.length - 1], bat = st === 'live' && inn ? inn.bat : -1;
    return `<section class="mhead ${st}">${Art.stadium()}<div class="mh-in">
      <div class="mh-top"><span class="pill ${st}">${{ next: 'UPCOMING', live: 'LIVE', done: 'RESULT' }[st]}</span><span class="mh-t">${esc(t.name)}${t.place ? ' · ' + esc(t.place) : ''} · Match ${+m.n}${when ? ' · ' + esc(when) : ''}</span></div>
      <div class="mh-teams">${[m.a, m.b].map(x => `<div class="mh-team ${x === bat ? 'bat' : ''}">${logo(t, x, 'lg')}<span class="tm"><b>${esc(t.teams[x].name)}</b><span class="ts">${teamScore(t, m, x)}</span></span></div>`).join('<span class="mh-v">v</span>')}</div></div></section>`;
  }
  const chipClass = lab => /^4$/.test(lab) ? 'four' : /^6$/.test(lab) ? 'six' : /^W(\+\d+)?$/.test(lab) ? 'out' : /^0$/.test(lab) ? 'dot' : /^\d*(wd|nb|b|lb)$/i.test(lab) ? 'ext' : '';
  const chipText = lab => lab === '0' ? '•' : lab;

  /* Tells the scorer, in plain words, whether other people can see this match right now. */
  function syncCard(t) {
    const err = S.state.error, waiting = !!S.data.dirty[t.id];
    if (!t.owner) return `<div class="sync bad"><b>NOT ONLINE</b><span>Only this phone can see this match. Other people will see nothing.</span><button data-do="goon">Show this match to everyone</button></div>`;
    if (!S.data.auth || S.data.auth.uid !== t.owner) return `<div class="sync bad"><b>SIGNED OUT</b><span>Scores are NOT reaching viewers. Sign in as the organiser.</span><a class="btn" href="#/settings">Sign in</a></div>`;
    if (err) return `<div class="sync bad"><b>NOT UPLOADED</b><span>${plain(err)} Scores are safe on this phone and will retry.</span><button data-do="goon">Try again now</button></div>`;
    const lst = S.state.listError ? `<span class="mut">Guest list not updated (${plain(S.state.listError)}). People with the link can still watch.</span>` : '';
    return `<div class="sync ${waiting ? 'wait' : 'ok'}"><b>${waiting ? 'UPLOADING…' : '● LIVE ONLINE'}</b><span>${waiting ? 'Sending the latest ball to viewers.' : 'Viewers, including guests, see every ball.'}</span>${lst}<button class="alt slim" data-do="diag">Test</button></div>`;
  }

  function liveTab(t, m, mid, admin, base, res, done, i, inn) {
    const A = t.teams[m.a].name, B = t.teams[m.b].name;
    let html = admin ? syncCard(t) : '';
    if (!inn) {
      html += `<div class="card"><b>${esc(A)} v ${esc(B)}</b><div class="mut">${+t.overs}-over match · not started</div>
        ${res.done ? `<div>${resText(t, res)}</div>` : ''}
        ${admin && !res.done ? `<h2>Who bats first?</h2><button data-do="start" data-v="${m.a}">${esc(A)}</button><button data-do="start" data-v="${m.b}">${esc(B)}</button><button class="danger" data-do="nr">Abandon (no result)</button>` : ''}
        ${admin && res.done ? '<button class="alt" data-do="undo">Undo no result</button>' : ''}</div>`;
    } else {
      const s = E.summary(inn), bat = t.teams[inn.bat], fieldId = inn.bat === m.a ? m.b : m.a, field = t.teams[fieldId], c = inn.cur;
      const rr = s.balls ? (s.runs * 6 / s.balls).toFixed(2) : '0.00', ch = E.chase(t, m, i);
      const chase = ch ? `<div class="chase"><div><b>${ch.target}</b><span>Target</span></div><div class="hot"><b>${ch.need}</b><span>Need</span></div><div><b>${ch.left}</b><span>Balls left</span></div><div><b>${rr}</b><span>Run rate</span></div><div class="hot"><b>${ch.rrr === null ? '-' : ch.rrr.toFixed(2)}</b><span>Required run rate</span></div>
          <div class="bar"><i style="width:${Math.min(100, Math.round(ch.runs * 100 / ch.target))}%"></i></div></div>` : '';
      const batRow = (p, strike) => {
        if (p === null) return '';
        const b = s.bat[p] || { r: 0, b: 0, f: 0, x: 0 };
        return `<a class="prow player ${strike ? 'strike' : ''}" href="${esc(base)}/p/${inn.bat}_${p}">${playerFace(t, inn.bat, p, 'lg')}<span class="pr-main"><span class="tag">${strike ? 'ON STRIKE' : 'NON-STRIKER'}</span>
          <b>${esc(bat.players[p])}${strike ? ' *' : ''}</b><small>4s ${b.f} · 6s ${b.x} · SR ${rate(b.r, b.b, 100)}</small></span><span class="pr-fig">${b.r} <small>(${b.b})</small></span></a>`;
      };
      const bowlRow = () => {
        if (c.bw === null) return '';
        const w = s.bowl[c.bw] || { balls: 0, r: 0, w: 0, m: 0 };
        return `<a class="prow bowler" href="${esc(base)}/p/${fieldId}_${c.bw}">${playerFace(t, fieldId, c.bw, 'lg')}<span class="pr-main"><span class="tag">BOWLING</span><b>${esc(field.players[c.bw])}</b>
          <small>Overs ${E.overs(w.balls)} · Maidens ${w.m || 0} · Econ ${rate(w.r, w.balls, 6)}</small></span><span class="pr-fig">${w.w}-${w.r}</span></a>`;
      };
      const pair = E.partnerships(inn).find(q => q.open);
      const recent = s.overs.map((chips, k) => [k, chips]).filter(x => x[1]).slice(-2);
      html += `<div class="score ${admin && !res.done ? 'compact' : ''}"><div class="sc-top"><div class="sc-team">${logo(t, inn.bat, 'sm')}<span><b class="tn1">${esc(bat.name)}</b><span class="ovl">Overs ${E.overs(s.balls)} · Run rate ${rr}</span></span></div>
        <div class="big">${s.runs}/${s.wkts}</div></div>${chase}
        ${res.done ? `<h3>${resText(t, res)}</h3>` : done ? '<h3>Innings complete</h3>' : `<div class="rows">${batRow(c.s, true)}${batRow(c.ns, false)}${bowlRow()}</div>
        `}
        <div class="strip">${pair && !res.done && !done ? `<span class="part">Partnership ${pair.runs} (${pair.balls})</span>` : ''}${s.freeHit && !done ? '<span class="fh">FREE HIT</span>' : ''}</div>
        <div class="recent">${recent.map(([k, chips]) => `<div class="ov"><b>Over ${k + 1}</b><span class="balls">${chips.map(x => `<span class="${chipClass(x)}">${esc(chipText(x))}</span>`).join('')}</span></div>`).join('')}</div></div>`;
      if (res.done && m.potm) {
        const [team, p] = m.potm.split('_').map(Number);
        if (t.teams[team] && t.teams[team].players[p] !== undefined)
          html += `<a class="card potm" href="${esc(base)}/p/${team}_${p}">${playerFace(t, team, p, 'lg')}<span class="grow"><span class="tag">PLAYER OF THE MATCH</span><b>${esc(t.teams[team].players[p])}</b><span class="mut">${esc(t.teams[team].name)}</span></span></a>`;
      }
      if (admin) {
        if (!done && !res.done) {
          const need = c.s === null ? 's' : c.ns === null ? 'ns' : c.bw === null ? 'bw' : null;
          if (need) html += `<button data-do="pick" data-v="${need}">${{ s: 'Choose striker', ns: 'Choose non-striker', bw: 'Choose bowler' }[need]}</button>`;
          else html += `<div class="pad">${[0, 1, 2, 3, 4, 6].map(r => `<button class="${r === 4 ? 'four' : r === 6 ? 'six' : ''}" data-do="run" data-v="${r}">${r}</button>`).join('')}
            <button class="w" data-do="wicket">W</button><button class="x" data-do="undo">Undo</button>
            <button class="x" data-do="ex" data-v="wd">Wide</button><button class="x" data-do="ex" data-v="nb">No-ball</button>
            <button class="x" data-do="ex" data-v="b">Bye</button><button class="x" data-do="ex" data-v="lb">Leg bye</button></div>
            <button class="alt" data-do="swap">Swap strike</button><button class="alt" data-do="pick" data-v="bw">Change bowler</button>`;
          if (need) html += '<button class="alt" data-do="undo">Undo</button>';
          html += '<button class="alt" data-do="end">End innings</button><button class="danger" data-do="nr">Abandon (no result)</button>';
        } else {
          if (i === 0 && !res.done) html += '<button data-do="second">Start second innings</button>';
          html += '<button class="alt" data-do="undo">Undo last action</button>';
        }
      }
    }
    if (M.safeId(m.highlights)) html += `<a class="btn alt" href="https://www.youtube.com/watch?v=${m.highlights}" target="_blank" rel="noopener">Watch highlights</a>`;
    if (admin) {
      const v = m.video, info = vinfo(v), site = info && info.k === 'fb' ? 'Facebook' : 'YouTube';
      html += `<h2>Match details and video</h2><div class="card">
        ${info ? `<div>${v.live ? '<span class="pill live">● LIVE for viewers</span>' : '<span class="pill">Video added, not marked live</span>'} <span class="pill">${site}</span></div><a class="btn alt" href="${plain(info.url)}" target="_blank" rel="noopener">Check video on ${site}</a>` : ''}
        <button class="alt" data-do="date">Set date and time</button>
        <button class="alt" data-do="vlink">${info ? 'Change video link' : 'Add video link (YouTube or Facebook)'}</button>
        ${info ? `<button class="${v.live ? 'danger' : ''}" data-do="vlive">${v.live ? 'Stop LIVE for viewers' : 'Show as LIVE to viewers'}</button><button class="alt" data-do="vremove">Remove video</button>` : ''}
        <button class="alt" data-do="hl">${m.highlights ? 'Change' : 'Add'} highlights link</button>
        ${res.done && !res.nr ? '<button data-do="potm">Choose Player of the Match</button>' : ''}
        <div class="mut">These buttons do not control the camera. Start and stop filming in your streaming app.</div></div>`;
    }
    return html;
  }

  /* Ball-by-ball text written only from what was recorded: runs, extras, wickets, how out, bowler and batter. */
  function say(e, bat, fld) {
    const b = e.b, bn = esc(bat.players[b.s]), wn = esc(fld.players[b.bw]), ur = L.get() === 'ur', n = e.runs;
    if (b.t === 'w') {
      const out = esc(bat.players[b.out]);
      if (b.how === 'run out') return ur ? `وکٹ! ${out} رن آؤٹ${n ? '، ' + n + ' رن' : ''}` : `WICKET! ${out} run out${n ? ', ' + n + ' run' + (n === 1 ? '' : 's') : ''}`;
      return ur ? `وکٹ! ${out} آؤٹ (${esc(_(b.how))})، باؤلر ${wn}` : `WICKET! ${out} ${esc(b.how)}, bowler ${wn}`;
    }
    if (b.t === 'wd') return ur ? `وائیڈ، ${n} رن` : `Wide, ${n} run${n === 1 ? '' : 's'}`;
    if (b.t === 'nb') return ur ? `نو بال، ${n} رن، اگلی گیند فری ہٹ` : `No-ball, ${n} run${n === 1 ? '' : 's'}, free hit next`;
    if (b.t === 'b') return ur ? `${wn} کی گیند، ${n} بائی` : `${wn} to ${bn}, ${n} bye${n === 1 ? '' : 's'}`;
    if (b.t === 'lb') return ur ? `${wn} کی گیند، ${n} لیگ بائی` : `${wn} to ${bn}, ${n} leg bye${n === 1 ? '' : 's'}`;
    if (n === 4) return ur ? `چوکا! ${wn} کی گیند پر ${bn}` : `${wn} to ${bn}, FOUR`;
    if (n === 6) return ur ? `چھکا! ${wn} کی گیند پر ${bn}` : `${wn} to ${bn}, SIX`;
    if (n === 0) return ur ? `${wn} کی گیند پر ${bn}، کوئی رن نہیں` : `${wn} to ${bn}, no run`;
    return ur ? `${wn} کی گیند پر ${bn}، ${n} رن` : `${wn} to ${bn}, ${n} run${n === 1 ? '' : 's'}`;
  }
  function commentary(t, m) {
    if (!m.innings.length) return '<div class="card mut">Match not started yet.</div>';
    const k = cinn === null || cinn >= m.innings.length ? m.innings.length - 1 : cinn, inn = m.innings[k];
    const bat = t.teams[inn.bat], fld = t.teams[inn.bat === m.a ? m.b : m.a], tl = E.timeline(inn);
    const overs = {};
    tl.forEach(e => (overs[e.over] = overs[e.over] || []).push(e));
    const chip = e => { const b = e.b; return b.t === 'w' ? 'W' : b.t === 'run' ? String(b.r) : b.t === 'wd' ? 'Wd' : b.t === 'nb' ? 'Nb' : b.t.toUpperCase(); };
    const picker = m.innings.length > 1 ? `<div class="chips">${m.innings.map((x, j) => `<button class="${j === k ? 'on' : ''}" data-do="minn" data-v="${j}">${esc(t.teams[x.bat].name)}</button>`).join('')}</div>` : '';
    return picker + (Object.keys(overs).map(Number).sort((x, y) => y - x).map(o => {
      const es = overs[o], runs = es.reduce((q, e) => q + e.runs, 0), wk = es.filter(e => e.b.t === 'w').length, last = es[es.length - 1];
      return `<div class="card cmo"><div class="cm-h"><b>Over ${o + 1}</b><span class="mut">${runs} ${runs === 1 ? 'run' : 'runs'}${wk ? ` · ${wk} ${wk === 1 ? 'wicket' : 'wickets'}` : ''}</span><b>${last.cum}/${last.wk}</b></div>
        ${es.slice().reverse().map(e => `<div class="cm ${chipClass(chip(e))}"><span class="cm-o">${o}.${e.ball}</span><span class="balls"><span class="${chipClass(chip(e))}">${esc(chipText(chip(e)))}</span></span><span class="cm-t">${say(e, bat, fld)}</span></div>`).join('')}</div>`;
    }).join('') || '<div class="card mut">No balls recorded yet.</div>');
  }

  function chart(t, m) {
    const W = 340, H = 170, P = 26, series = m.innings.map(inn => E.timeline(inn));
    const maxR = Math.max(10, ...series.map(tl => tl.length ? tl[tl.length - 1].cum : 0)), maxO = Math.max(1, +t.overs);
    const X = o => P + o / maxO * (W - P - 10), Y = r => H - P - r / maxR * (H - P - 12), colors = ['#17408f', '#19b36b'];
    const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${P}" x2="${W - 10}" y1="${Y(maxR * f)}" y2="${Y(maxR * f)}" stroke="#d9deea" stroke-width="1"/><text x="${P - 4}" y="${Y(maxR * f) + 4}" text-anchor="end" font-size="10" fill="#666b85">${Math.round(maxR * f)}</text>`).join('');
    const xs = [0, Math.round(maxO / 2), maxO].map(o => `<text x="${X(o)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#666b85">${o}</text>`).join('');
    const lines = series.map((tl, j) => `<polyline fill="none" stroke="${colors[j]}" stroke-width="3" stroke-linejoin="round" points="${[[0, 0]].concat(tl.map(e => [e.balls / 6, e.cum])).map(([o, r]) => X(o).toFixed(1) + ',' + Y(r).toFixed(1)).join(' ')}"/>` +
      tl.filter(e => e.b.t === 'w').map(e => `<circle cx="${X(e.balls / 6).toFixed(1)}" cy="${Y(e.cum).toFixed(1)}" r="4.5" fill="#d7263d" stroke="#fff" stroke-width="1.5"/>`).join('')).join('');
    return `<div class="card"><svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Run progression">${grid}${xs}${lines}</svg>
      <div class="legend">${m.innings.map((inn, j) => `<span><i style="background:${colors[j]}"></i>${esc(t.teams[inn.bat].name)}</span>`).join('')}<span><i class="wk"></i>Wickets</span></div></div>`;
  }
  function summaryTab(t, m, base) {
    if (!m.innings.length) return '<div class="card mut">Match not started yet.</div>';
    const res = E.result(t, m);
    let html = `<div class="resbanner ${res.done ? 'done' : ''}">${res.done && res.winner !== null && res.winner !== undefined ? `<div class="rb-w">${logo(t, res.winner, 'lg')}</div>` : ''}<div class="rb-t">${res.done ? resText(t, res) : 'Match in progress'}</div>
      <div class="rb-s">${m.innings.map((x, k) => `<span class="rb-tm">${logo(t, x.bat, 'sm')}<b>${esc(t.teams[x.bat].name)}</b><i>${scoreLine(t, m, k)}</i></span>`).join('')}</div></div>`;
    if (res.done && m.potm) {
      const [team, p] = m.potm.split('_').map(Number);
      if (t.teams[team] && t.teams[team].players[p] !== undefined)
        html += `<a class="card potm" href="${esc(base)}/p/${team}_${p}">${playerFace(t, team, p, 'lg')}<span class="grow"><span class="tag">PLAYER OF THE MATCH</span><b>${esc(t.teams[team].players[p])}</b><span class="mut">${esc(t.teams[team].name)}</span></span></a>`;
    }
    html += '<h2>Run progression</h2>' + chart(t, m) + '<h2>Top performers</h2>';
    m.innings.forEach(inn => {
      const s = E.summary(inn), fieldId = inn.bat === m.a ? m.b : m.a;
      const tb = s.order.map(p => [p, s.bat[p]]).sort((x, y) => y[1].r - x[1].r || x[1].b - y[1].b)[0];
      const tw = s.bowlOrder.map(p => [p, s.bowl[p]]).sort((x, y) => y[1].w - x[1].w || x[1].r - y[1].r)[0];
      const row = (team, p, label, fig) => `<a class="person" href="${esc(base)}/p/${team}_${p}">${playerFace(t, team, p, 'lg')}<span class="grow"><b>${esc(t.teams[team].players[p])}</b><span class="mut">${esc(t.teams[team].name)} · ${label}</span></span><span class="num">${fig}</span></a>`;
      html += `<div class="card">${tb && tb[1].r > 0 ? row(inn.bat, tb[0], 'Batting', `${tb[1].r} (${tb[1].b})`) : ''}${tw && tw[1].balls ? row(fieldId, tw[0], 'Bowling', `${tw[1].w}-${tw[1].r}`) : ''}</div>`;
    });
    return html;
  }

  function match(t, mid, admin, back, note) {
    const m = t.matches[mid];
    if (!m) { header(H('Match'), back); nav(null); return view('<div class="card">Match not found.</div>'); }
    header(`<span>Match ${+m.n}</span>`, back); nav(null);
    const base = location.hash.replace(/\/m\/m\d+$/, '') + '/m/' + mid;
    const A = t.teams[m.a].name, B = t.teams[m.b].name;
    const i = m.innings.length - 1, inn = m.innings[i], res = E.result(t, m);
    const done = inn && E.inningsDone(t, m, i);
    const save = () => { put(t, 'matches/' + mid); render(); };
    /* A started match must be visible to everyone: put the tournament online as soon as the organiser is signed in. */
    const goOnline = manual => {
      if (!S.data.auth && !manual) return toast('Not online yet: sign in so other people can see this match');
      if (!S.data.auth) return modal(`<h3>${H('Show this match to everyone')}</h3><div class="mut">${H('Sign in as the organiser first. Until then, only this phone can see the match.')}</div><a class="btn" href="#/settings">${H('Sign in')}</a>`, () => {});
      if (t.owner && S.data.auth.uid !== t.owner) return toast('Sign in with the account that created this tournament');
      if (t.owner && !manual) return;
      (t.owner ? S.resync(t) : S.publish(t)).then(() => { render(); toast(S.state.error || 'This match is now visible to everyone'); }, e => toast(e.message));
    };
    if (mtabFor !== base) { mtabFor = base; mtab = 'live'; cinn = null; }
    const st = E.status(t, m);
    let html = note ? `<div class="card mut">${esc(_(note))}</div>` : '';
    html += matchHead(t, m, st);
    const tabs = [['live', 'Live'], ['card', 'Scorecard'], ['talk', 'Commentary'], ['sum', 'Summary']];
    html += `<div class="tabs mtabs">${tabs.map(([k, n]) => `<button class="${mtab === k ? 'on' : ''}" data-do="mtab" data-v="${k}">${n}</button>`).join('')}</div>`;
    if (mtab === 'card') html += inn ? m.innings.map((x, k) => scorecard(t, m, k, base)).join('') : '<div class="card mut">Match not started yet.</div>';
    else if (mtab === 'talk') html += commentary(t, m);
    else if (mtab === 'sum') html += summaryTab(t, m, base);
    else html += liveTab(t, m, mid, admin, base, res, done, i, inn);
    const add = ball => { if (E.addBall(t, m, ball)) save(); };
    const askLink = (kind, title, done) => modal(`<h3>${title}</h3><label>${kind === 'fb' ? 'Paste the Facebook video or live link' : 'Paste the YouTube link'}</label><input id="yt" autocapitalize="off" spellcheck="false"><button id="ok">Save</button>`,
      box => box.querySelector('#ok').onclick = () => {
        const raw = box.querySelector('#yt').value;
        const val = kind === 'fb' ? M.facebookUrl(raw) : M.youtubeId(raw);
        if (!val) return toast(kind === 'fb' ? 'That is not a public Facebook video link' : 'That is not a YouTube video link');
        closeModal(); done(val); save();
      });
    view(html, {
      mtab: v => { mtab = v; render(); },
      minn: v => { cinn = +v; render(); },
      date: () => modal('<h3>Match date and time</h3><input id="dt" type="datetime-local"><button id="ok">Save</button><button class="alt" id="clear">Remove date</button>', box => {
        box.querySelector('#ok').onclick = () => {
          const d = new Date(box.querySelector('#dt').value);
          if (isNaN(d)) return toast('Choose a date and time');
          m.when = d.toISOString(); closeModal(); save();
        };
        box.querySelector('#clear').onclick = () => { delete m.when; closeModal(); save(); };
      }),
      vlink: () => choose('Choose where the video is', [[_('YouTube'), 'yt'], [_('Facebook'), 'fb']], k =>
        askLink(k, _('Match video'), val => m.video = k === 'fb' ? { fb: val, live: false } : { id: val, live: false })),
      vlive: () => { m.video.live = !m.video.live; save(); },
      vremove: () => confirmBox('Remove the video from this match?', () => { delete m.video; save(); }),
      hl: () => askLink('yt', _('Highlights video'), id => m.highlights = id),
      potm: () => choose('Player of the Match', [m.a, m.b].flatMap(team => t.teams[team].players.map((p, k) => [`${p} (${t.teams[team].name})`, team + '_' + k])), key => { m.potm = key; save(); }),
      start: v => { E.startInnings(m, +v); save(); goOnline(); },
      second: () => { E.startInnings(m, inn.bat === m.a ? m.b : m.a); save(); },
      goon: () => goOnline(true),
      diag: () => { modal('<h3>What guests see</h3><div id="dg" class="mut">Checking…</div><button id="fx" hidden>Fix it now</button>', box => {
        S.diagnose(t, mid).then(rows => {
          box.querySelector('#dg').innerHTML = rows.map(r => `<div class="dgrow ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? '✓' : '✗'}</b><span>${esc(_(r.text))}</span></div>`).join('');
          if (rows.some(r => !r.ok)) { const fx = box.querySelector('#fx'); fx.hidden = false; fx.onclick = () => { closeModal(); goOnline(true); }; }
          Lang.dom(box);
        });
      }); },
      run: v => add({ t: 'run', r: +v }),
      ex: k => {
        const title = { wd: 'Wide: extra runs run', nb: 'No-ball: runs off the bat', b: 'Byes', lb: 'Leg byes' }[k];
        const runs = k === 'b' || k === 'lb' ? [1, 2, 3, 4] : [0, 1, 2, 3, 4, 6];
        choose(title, runs.map(r => [String(r), r]), r => add({ t: k, r }));
      },
      swap: () => { [inn.cur.s, inn.cur.ns] = [inn.cur.ns, inn.cur.s]; save(); },
      undo: () => { E.undo(m); save(); },
      end: () => confirmBox('End this innings now?', () => { inn.ended = true; save(); }),
      nr: () => confirmBox('Abandon match with no result?', () => { m.nr = true; save(); }),
      pick: role => {
        const c = inn.cur, s = E.summary(inn);
        const bowling = role === 'bw', squad = bowling ? t.teams[inn.bat === m.a ? m.b : m.a].players : t.teams[inn.bat].players;
        const lastBall = inn.balls[inn.balls.length - 1];
        const list = squad.map((p, k) => [p, k]).filter(([, k]) => bowling
          ? !(lastBall && s.balls % 6 === 0 && lastBall.bw === k)
          : !(s.bat[k] && s.bat[k].out) && k !== c.s && k !== c.ns);
        choose({ s: 'Choose striker', ns: 'Choose non-striker', bw: 'Choose bowler' }[role], list, k => { c[role] = k; save(); });
      },
      wicket: () => {
        const free = E.summary(inn).freeHit, c = inn.cur, names = t.teams[inn.bat].players;
        const kinds = d => d === 'nb' || (free && d !== 'wd') ? ['run out'] : d === 'wd' ? (free ? ['run out'] : ['run out', 'stumped', 'hit wicket'])
          : ['bowled', 'caught', 'lbw', 'run out', 'stumped', 'hit wicket'];
        choose('Wicket on which delivery?', [[_('Normal ball'), ''], [_('Wide'), 'wd'], [_('No-ball'), 'nb']], d =>
          choose('How out?', kinds(d).map(k => [_(k), k]), how => {
            if (how !== 'run out') return add({ t: 'w', how, d, r: 0, out: c.s });
            choose('Who is run out?', [[names[c.s], c.s], [names[c.ns], c.ns]], out =>
              choose('Runs completed', [0, 1, 2, 3].map(r => [String(r), r]), r => add({ t: 'w', how, d, r, out })));
          }));
      }
    }, admin ? null : m);
  }

  /* ---------- routing ---------- */
  function stopLive() { if (live) { live.stop(); live = null; } }
  /* Screens inside one tournament, for both the organiser's copy and a watched copy. */
  /* One screen to add every photo: each player and team logo has its own button. */
  function photos(t, base, admin) {
    header(H('Photos'), base); nav('');
    const web = t.owner ? `${siteBase()}#/t/${t.id}/photos` : '';
    let html = '';
    if (!admin) html += '<div class="card mut">Only the organiser can add photos.</div>';
    else if (noPick) html += `<div class="card"><b>Add photos on your website</b><div class="mut">The installed app cannot open your photo gallery. Open this same page in your phone's browser (sign in there once), add the photos, and they appear here and for all viewers.</div>
      ${web ? `<a class="btn" href="${esc(web)}" target="_blank" rel="noopener">Open photo page in browser</a>` : '<div class="mut">Press Share on the Teams screen first, so this tournament is online.</div>'}</div>`;
    t.teams.forEach((x, i) => {
      html += `<div class="card"><div class="row"><span class="name">${logo(t, i)}<b>${esc(x.name)}</b></span>${admin && !noPick ? `<button class="alt slim" data-do="ph" data-v="t${i}">${picture(t, 't' + i) ? 'Change' : 'Add'} logo</button>` : ''}</div>
        ${x.players.map((p, k) => `<div class="person"><a class="name phn" href="${esc(base)}/p/${i}_${k}">${playerFace(t, i, k, 'lg')}<span class="grow"><b>${esc(p)}</b><span class="mut">${picture(t, 'p' + i + '_' + k) ? 'Photo added' : 'No photo yet'}</span></span></a>${admin && !noPick ? `<button class="alt slim" data-do="ph" data-v="p${i}_${k}">${picture(t, 'p' + i + '_' + k) ? 'Change' : 'Add photo'}</button>` : ''}</div>`).join('')}</div>`;
    });
    view(html, { ph: key => pickPicture(key[0] === 't', data => { t.media = t.media || {}; t.media[key] = data; if (put(t, 'media/' + key)) { render(); toast('Photo saved'); } }) });
  }
  function inside(t, rest, base, admin, back, note) {
    if (rest[0] === 'p') return player(t, rest[1], admin, base);
    if (rest[0] === 'm' && rest[2] === 'p') return player(t, rest[3], admin, `${base}/m/${rest[1]}`, rest[1]);
    if (rest[0] === 'photos') return photos(t, base, admin);
    if (rest[0] === 'team') return team(t, rest[1], base, base);
    return rest[0] === 'm' ? match(t, rest[1], admin, back, note) : tournament(t, base, admin, '#/', note);
  }
  function render() {
    const p = location.hash.slice(2).split('/');
    if (p[0] === 'c' || (p[0] === 'w' && !/^[a-f0-9]{24}$/.test(p[2]))) {
      const c = Code.read(location.hash);
      if (c) return location.replace(watchRoute(c));
      toast(Code.problem(location.hash)); return location.replace('#/');
    }
    if (p[0] === 'guest') { stopLive(); return guest(); }
    stopGuest();
    if (p[0] === 'w' && p[2]) {
      let dbUrl = '';
      try { dbUrl = decodeURIComponent(p[1]); } catch (e) { /* bad link */ }
      const key = dbUrl + '|' + p[2], base = `#/w/${p[1]}/${p[2]}`;
      if (!live || live.key !== key) {
        stopLive();
        const L0 = live = { key, t: undefined, note: 'Connecting…', stop: () => {} };
        L0.stop = S.watch(dbUrl, p[2], t => {
          L0.t = t;
          if (t && S.data.watched[base] !== t.name) { S.data.watched[base] = t.name; S.store(); }
          if (live === L0) render();
        }, note => { L0.note = note; if (live === L0) render(); });
        if (live !== L0) return;
      }
      if (!live.t) { header(H('Live score'), '#/'); nav(null); return view(`<div class="card">${live.t === null ? 'This tournament is no longer available.' : esc(_(live.note || 'Connecting…'))}</div>`); }
      return inside(live.t, p.slice(3), base, false, base, live.note);
    }
    stopLive();
    if (p[0] === 'new') return create();
    if (p[0] === 'setup' || p[0] === 'settings') return setup();
    if (p[0] === 'players') return playersScreen();
    if (p[0] === 'alerts') return alerts();
    if (p[0] === 't' && S.data.tours[p[1]]) {
      const t = S.data.tours[p[1]], base = '#/t/' + t.id, admin = isAdmin(t);
      const note = admin ? '' : S.data.dirty[t.id] ? 'Some scores are not uploaded yet. Sign in as the organiser to send them to viewers.' : 'View only. Sign in as the organiser to change scores.';
      return inside(t, p.slice(2), base, admin, base, note);
    }
    home();
  }
  window.addEventListener('hashchange', () => { closeModal(); window.scrollTo(0, 0); render(); });
  S.onState = () => { if (/^#\/t\/\w+\/m\//.test(location.hash) && $('#modal').hidden) render(); };
  render();
  const splash = $('#splash');
  if (splash) { fill(splash, `${Art.stadium()}<div class="splashin">${Art.emblem(96)}<h1>Cricket Live Pro</h1><p>Developed by Umair Khan</p></div>`); setTimeout(() => splash.classList.add('gone'), 1500); setTimeout(() => splash.remove(), 2200); }
  /* Pick up changes made on the organiser's other device. */
  if (S.data.auth) S.restore().then(() => { S.listAll(); if ($('#modal').hidden && /^#\/(t\/|$)|^$/.test(location.hash)) render(); }, () => {});
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js').catch(() => {});
  autoCheck();
})();
