/* Pure cricket logic: no screen or network code here. */
(function (root) {
  'use strict';
  const arr = v => !v ? [] : Array.isArray(v) ? v : Object.keys(v).sort((a, b) => a - b).map(k => v[k]);

  /* Firebase drops empty lists and null values, so restore the shape. */
  function normalize(t) {
    if (!t) return t;
    t.teams = arr(t.teams).map(x => ({ name: x.name, players: arr(x.players) }));
    t.matches = t.matches || {};
    Object.values(t.matches).forEach(m => {
      m.innings = arr(m.innings);
      m.innings.forEach(i => {
        i.balls = arr(i.balls);
        const c = i.cur || {};
        i.cur = { s: c.s ?? null, ns: c.ns ?? null, bw: c.bw ?? null };
      });
    });
    return t;
  }

  /* Circle method. With an odd number of teams one team rests each round. */
  function schedule(n, double) {
    const ids = [...Array(n).keys()];
    if (n % 2) ids.push(-1);
    const size = ids.length, out = [];
    let ring = ids.slice();
    for (let r = 0; r < size - 1; r++) {
      for (let i = 0; i < size / 2; i++) {
        let a = ring[i], b = ring[size - 1 - i];
        if (a < 0 || b < 0) continue;
        if (i === 0 && r % 2) [a, b] = [b, a];
        out.push({ round: r + 1, a, b });
      }
      ring = [ring[0], ring[size - 1], ...ring.slice(1, size - 1)];
    }
    if (double) out.push(...out.map(f => ({ round: f.round + size - 1, a: f.b, b: f.a })));
    const matches = {};
    out.forEach((f, i) => { const id = 'm' + (i + 1); matches[id] = { id, n: i + 1, ...f, innings: [] }; });
    return matches;
  }

  const BOWLER_WICKETS = ['bowled', 'caught', 'lbw', 'stumped', 'hit wicket'];
  const legal = b => b.t !== 'wd' && b.t !== 'nb' && b.d !== 'wd' && b.d !== 'nb';
  const delivery = b => b.t === 'w' ? (b.d || '') : b.t;

  /* b.t: run | wd | nb | b | lb | w.  b.r: runs off bat or runs run. */
  function ballRuns(b) {
    const d = delivery(b), r = b.r || 0;
    const pen = d === 'wd' || d === 'nb' ? 1 : 0;
    return { total: pen + r, bat: (d === 'run' || d === 'nb' || d === '') ? r : 0,
      wd: d === 'wd' ? 1 + r : 0, nb: d === 'nb' ? 1 : 0,
      b: d === 'b' ? r : 0, lb: d === 'lb' ? r : 0 };
  }

  function summary(inn) {
    const s = { runs: 0, wkts: 0, balls: 0, extras: { wd: 0, nb: 0, b: 0, lb: 0 },
      bat: {}, bowl: {}, order: [], bowlOrder: [], overs: [], fow: [], freeHit: false };
    const batter = i => { if (!s.bat[i]) { s.bat[i] = { r: 0, b: 0, f: 0, x: 0, out: null }; s.order.push(i); } return s.bat[i]; };
    const bowler = i => { if (!s.bowl[i]) { s.bowl[i] = { balls: 0, r: 0, w: 0, o: {} }; s.bowlOrder.push(i); } return s.bowl[i]; };
    (inn ? inn.balls : []).forEach(b => {
      const x = ballRuns(b), ok = legal(b), d = delivery(b);
      const over = Math.floor(s.balls / 6);
      const st = batter(b.s); batter(b.ns); const bw = bowler(b.bw);
      s.runs += x.total;
      ['wd', 'nb', 'b', 'lb'].forEach(k => s.extras[k] += x[k]);
      st.r += x.bat;
      if (d !== 'wd') st.b++;
      if (x.bat === 4) st.f++;
      if (x.bat === 6) st.x++;
      const conceded = x.bat + x.wd + x.nb;
      bw.r += conceded;
      bw.o[over] = (bw.o[over] || 0) + (x.total - x.b - x.lb);
      if (ok) { s.balls++; bw.balls++; }
      let label = b.t === 'run' ? String(b.r) : b.t === 'w' ? 'W' + (x.total ? '+' + x.total : '')
        : (b.r ? b.r : '') + b.t;
      (s.overs[over] = s.overs[over] || []).push(label);
      if (b.t === 'w') {
        s.wkts++;
        const who = batter(b.out);
        who.out = { how: b.how, bw: BOWLER_WICKETS.includes(b.how) ? b.bw : null };
        if (BOWLER_WICKETS.includes(b.how)) bw.w++;
        s.fow.push({ runs: s.runs, wkt: s.wkts, balls: s.balls, p: b.out });
      }
      if (d === 'nb') s.freeHit = true; else if (d !== 'wd') s.freeHit = false;
    });
    Object.values(s.bowl).forEach(w => {
      w.m = Object.keys(w.o).filter(o => w.o[o] === 0 && inn.balls.length &&
        s.balls >= (+o + 1) * 6 && oneBowler(inn, +o)).length;
    });
    return s;
  }
  function oneBowler(inn, over) {
    let n = 0; const set = new Set();
    for (const b of inn.balls) {
      if (Math.floor(n / 6) === over) set.add(b.bw);
      if (legal(b)) n++;
    }
    return set.size === 1;
  }

  const overs = balls => Math.floor(balls / 6) + '.' + balls % 6;
  const maxWickets = (t, team) => t.teams[team].players.length - 1;

  function inningsDone(t, m, i) {
    const inn = m.innings[i];
    if (!inn) return false;
    const s = summary(inn);
    if (inn.ended || s.balls >= t.overs * 6 || s.wkts >= maxWickets(t, inn.bat)) return true;
    return i === 1 && s.runs > summary(m.innings[0]).runs;
  }

  function result(t, m) {
    if (m.nr) return { done: true, nr: true, winner: null, kind: 'nr', text: 'No result' };
    if (m.innings.length < 2 || !inningsDone(t, m, 1)) return { done: false };
    const [x, y] = m.innings, a = summary(x), b = summary(y);
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    if (b.runs > a.runs) return { done: true, winner: y.bat, kind: 'wickets', n: maxWickets(t, y.bat) - b.wkts,
      text: t.teams[y.bat].name + ' won by ' + plural(maxWickets(t, y.bat) - b.wkts, 'wicket') };
    if (b.runs < a.runs) return { done: true, winner: x.bat, kind: 'runs', n: a.runs - b.runs,
      text: t.teams[x.bat].name + ' won by ' + plural(a.runs - b.runs, 'run') };
    return { done: true, winner: null, tie: true, kind: 'tie', text: 'Match tied' };
  }

  const status = (t, m) => result(t, m).done ? 'done' : m.innings.length ? 'live' : 'next';

  /* Win 2, tie or no result 1. A side bowled out is charged its full overs for NRR. */
  function table(t) {
    const rows = t.teams.map((x, i) => ({ i, name: x.name, p: 0, w: 0, l: 0, t: 0, nr: 0, pts: 0, rf: 0, bf: 0, ra: 0, bb: 0 }));
    Object.values(t.matches).forEach(m => {
      const r = result(t, m);
      if (!r.done) return;
      const A = rows[m.a], B = rows[m.b];
      A.p++; B.p++;
      if (r.nr) { A.nr++; B.nr++; A.pts++; B.pts++; return; }
      if (r.tie) { A.t++; B.t++; A.pts++; B.pts++; }
      else { const w = rows[r.winner], l = r.winner === m.a ? B : A; w.w++; w.pts += 2; l.l++; }
      m.innings.forEach(inn => {
        const s = summary(inn), bat = rows[inn.bat], field = inn.bat === m.a ? B : A;
        const balls = s.wkts >= maxWickets(t, inn.bat) ? t.overs * 6 : s.balls;
        bat.rf += s.runs; bat.bf += balls; field.ra += s.runs; field.bb += balls;
      });
    });
    rows.forEach(r => r.nrr = (r.bf ? r.rf * 6 / r.bf : 0) - (r.bb ? r.ra * 6 / r.bb : 0));
    return rows.sort((a, b) => b.pts - a.pts || b.nrr - a.nrr || b.w - a.w || a.name.localeCompare(b.name));
  }

  function startInnings(m, bat) { m.innings.push({ bat, balls: [], cur: { s: null, ns: null, bw: null } }); }

  /* Adds one delivery and works out who is on strike next. */
  function addBall(t, m, ball) {
    const i = m.innings.length - 1, inn = m.innings[i], c = inn.cur;
    if (inningsDone(t, m, i) || c.s === null || c.ns === null || c.bw === null) return false;
    const b = { ...ball, s: c.s, ns: c.ns, bw: c.bw };
    if (b.t === 'w' && b.out === undefined) b.out = c.s;
    inn.balls.push(b);
    let s = c.s, ns = c.ns;
    if ((b.r || 0) % 2) [s, ns] = [ns, s];
    if (b.t === 'w') { if (s === b.out) s = null; else ns = null; }
    const sum = summary(inn);
    let bw = c.bw;
    if (legal(b) && sum.balls % 6 === 0) { [s, ns] = [ns, s]; bw = null; }
    inn.cur = { s, ns, bw };
    return true;
  }

  function undo(m) {
    m.nr = false;
    let inn = m.innings[m.innings.length - 1];
    if (!inn) return;
    if (inn.ended) { inn.ended = false; return; }
    if (!inn.balls.length) { m.innings.pop(); return; }
    const b = inn.balls.pop();
    inn.cur = { s: b.s, ns: b.ns, bw: b.bw };
  }

  /* Runs added while each pair was together, in order. */
  function partnerships(inn) {
    const list = [];
    let cur = null;
    inn.balls.forEach(b => {
      if (!cur || !cur.pair.includes(b.s) || !cur.pair.includes(b.ns)) {
        if (cur) cur.open = false;
        cur = { pair: [b.s, b.ns], runs: 0, balls: 0, open: true };
        list.push(cur);
      }
      cur.runs += ballRuns(b).total;
      if (legal(b)) cur.balls++;
      if (b.t === 'w') { cur.open = false; cur = null; }
    });
    return list;
  }

  /* Tournament figures for every player who has batted or bowled. Key: "team_player". */
  function playerStats(t) {
    const all = {};
    const get = (team, p) => all[team + '_' + p] || (all[team + '_' + p] = { key: team + '_' + p, team, p, matches: new Set(),
      inns: 0, runs: 0, balls: 0, fours: 0, sixes: 0, outs: 0, hs: 0, hsOut: true, bowlBalls: 0, conceded: 0, wkts: 0, best: null });
    Object.values(t.matches).forEach(m => {
      if (m.nr) return;
      m.innings.forEach(inn => {
        const s = summary(inn), field = inn.bat === m.a ? m.b : m.a;
        Object.entries(s.bat).forEach(([p, b]) => {
          const x = get(inn.bat, +p); x.matches.add(m.id); x.inns++;
          x.runs += b.r; x.balls += b.b; x.fours += b.f; x.sixes += b.x; if (b.out) x.outs++;
          if (b.r > x.hs || (b.r === x.hs && !b.out)) { x.hs = b.r; x.hsOut = !!b.out; }
        });
        Object.entries(s.bowl).forEach(([p, b]) => {
          const x = get(field, +p); x.matches.add(m.id);
          x.bowlBalls += b.balls; x.conceded += b.r; x.wkts += b.w;
          if (!x.best || b.w > x.best.w || (b.w === x.best.w && b.r < x.best.r)) x.best = { w: b.w, r: b.r };
        });
      });
    });
    Object.values(all).forEach(x => x.matches = x.matches.size);
    return all;
  }

  /* What the score sheet of one match records for a player; null where nothing was recorded. */
  function playerInMatch(m, team, p) {
    let bat = null, bowl = null;
    m.innings.forEach(inn => {
      const s = summary(inn);
      if (inn.bat === team && s.bat[p]) bat = s.bat[p];
      if (inn.bat !== team && s.bowl[p]) bowl = s.bowl[p];
    });
    return { bat, bowl };
  }

  /* Live for guests: being scored, or marked as live video and not finished. */
  const isLive = (t, m) => status(t, m) === 'live' || (!!(m.video && m.video.live) && status(t, m) === 'next');

  /* One entry per recorded delivery, in order, with its over.ball number and the running score.
     A wide or no-ball carries the number of the delivery that is bowled again. Used for commentary and the run chart. */
  function timeline(inn) {
    const out = []; let legalN = 0, wk = 0, runs = 0;
    (inn ? inn.balls : []).forEach((b, i) => {
      const x = ballRuns(b), ok = legal(b), over = Math.floor(legalN / 6), ball = legalN % 6 + 1;
      if (ok) legalN++;
      runs += x.total; if (b.t === 'w') wk++;
      out.push({ i, over, ball, ok, runs: x.total, bat: x.bat, cum: runs, wk, balls: legalN, b });
    });
    return out;
  }
  /* Required run rate for the second innings: runs still needed per over from the balls left. */
  function chase(t, m, i) {
    if (i !== 1 || !m.innings[0]) return null;
    const target = summary(m.innings[0]).runs + 1, s = summary(m.innings[1]);
    const need = Math.max(0, target - s.runs), left = Math.max(0, t.overs * 6 - s.balls);
    return { target, need, left, rrr: left ? need * 6 / left : null, runs: s.runs };
  }
  const api = { timeline, chase, isLive, playerInMatch, partnerships, playerStats, normalize, schedule, summary, overs, inningsDone, result, status, table, startInnings, addBall, undo, maxWickets, legal };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
