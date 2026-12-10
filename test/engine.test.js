const test = require('node:test'), assert = require('node:assert'), E = require('../www/engine.js');
const mk = (o = 1, n = 3) => ({ overs: o, teams: [{ name: 'A', players: Array(n).fill('p') }, { name: 'B', players: Array(n).fill('q') }], matches: E.schedule(2) });
const set = (m, s, ns, bw) => { m.innings.at(-1).cur = { s, ns, bw }; };
const play = (t, m, balls) => balls.forEach(b => {
  const c = m.innings.at(-1).cur, used = m.innings.at(-1).balls.filter(x => x.t === 'w').length;
  if (c.s === null) c.s = used + 1; if (c.ns === null) c.ns = used + 1; if (c.bw === null) c.bw = 0;
  assert.ok(E.addBall(t, m, typeof b === 'number' ? { t: 'run', r: b } : b));
});

test('schedule: every pair meets once (or twice), no team twice in a round', () => {
  for (let n = 2; n <= 16; n++) for (const dbl of [false, true]) {
    const ms = Object.values(E.schedule(n, dbl)), seen = {}, rounds = {};
    assert.strictEqual(ms.length, n * (n - 1) / 2 * (dbl ? 2 : 1));
    ms.forEach(m => {
      const k = [m.a, m.b].sort((a, b) => a - b).join('-'); seen[k] = (seen[k] || 0) + 1;
      const r = rounds[m.round] ||= new Set();
      assert.ok(!r.has(m.a) && !r.has(m.b)); r.add(m.a); r.add(m.b);
    });
    assert.ok(Object.values(seen).every(v => v === (dbl ? 2 : 1)));
  }
});

test('extras, strike, over end, undo', () => {
  const t = mk(2), m = t.matches.m1; E.startInnings(m, 0); set(m, 0, 1, 0);
  play(t, m, [1]); assert.strictEqual(m.innings[0].cur.s, 1);
  play(t, m, [{ t: 'wd', r: 0 }, { t: 'nb', r: 4 }]);
  let s = E.summary(m.innings[0]);
  assert.deepStrictEqual([s.runs, s.balls, s.freeHit], [7, 1, true]);
  assert.strictEqual(s.bat[1].r, 4); assert.strictEqual(s.bat[1].b, 1); assert.strictEqual(s.bowl[0].r, 7);
  play(t, m, [{ t: 'lb', r: 1 }, 0, 0, 0, 0]);
  s = E.summary(m.innings[0]);
  assert.deepStrictEqual([s.runs, s.balls, s.bowl[0].r, m.innings[0].cur.bw], [8, 6, 7, null]);
  E.undo(m); assert.strictEqual(E.summary(m.innings[0]).balls, 5); assert.strictEqual(m.innings[0].cur.bw, 0);
});

test('win by wickets, win by runs, tie, points and NRR', () => {
  const t = mk(), m = t.matches.m1;
  E.startInnings(m, 0); set(m, 0, 1, 0); play(t, m, [4, 0, 0, 0, 0, 0]);
  assert.ok(E.inningsDone(t, m, 0)); assert.strictEqual(E.addBall(t, m, { t: 'run', r: 1 }), false);
  E.startInnings(m, 1); set(m, 0, 1, 0); play(t, m, [6]);
  assert.strictEqual(E.result(t, m).text, 'B won by 2 wickets');
  let tb = E.table(t); assert.deepStrictEqual([tb[0].name, tb[0].pts, tb[0].nrr, tb[1].nrr], ['B', 2, 32, -32]);
  E.undo(m); play(t, m, [0, 0, 0, 0, 0, 0]); assert.strictEqual(E.result(t, m).text, 'A won by 4 runs');
  E.undo(m); play(t, m, [4]); assert.strictEqual(E.result(t, m).text, 'Match tied');
  assert.ok(E.table(t).every(r => r.pts === 1));
});

test('all out, run out of non-striker, wicket credit', () => {
  const t = mk(5), m = t.matches.m1; E.startInnings(m, 0); set(m, 0, 1, 0);
  play(t, m, [{ t: 'w', how: 'run out', out: 1, r: 1 }]);
  assert.deepStrictEqual(m.innings[0].cur, { s: null, ns: 0, bw: 0 });
  play(t, m, [{ t: 'w', how: 'bowled' }]);
  const s = E.summary(m.innings[0]); assert.deepStrictEqual([s.wkts, s.bowl[0].w], [2, 1]); assert.ok(E.inningsDone(t, m, 0));
});

test('data survives a database round trip that drops empty values', () => {
  const t = mk(), m = t.matches.m1; E.startInnings(m, 0);
  const back = JSON.parse(JSON.stringify(t)); delete back.matches.m1.innings[0].balls; delete back.matches.m1.innings[0].cur;
  E.normalize(back); assert.deepStrictEqual(back.matches.m1.innings[0].cur, { s: null, ns: null, bw: null });
  assert.strictEqual(E.summary(back.matches.m1.innings[0]).runs, 0);
});

test('partnerships and tournament player figures', () => {
  const t = mk(3, 4), m = t.matches.m1; E.startInnings(m, 0); set(m, 0, 1, 0);
  play(t, m, [4, 1, { t: 'wd', r: 0 }, { t: 'w', how: 'bowled' }, 6]);
  const p = E.partnerships(m.innings[0]);
  assert.deepStrictEqual(p.map(x => [x.runs, x.balls, x.open]), [[6, 3, false], [6, 1, true]]);
  const st = E.playerStats(t);
  assert.deepStrictEqual([st['0_0'].runs, st['0_0'].hs, st['0_0'].outs], [5, 5, 0]);
  assert.deepStrictEqual([st['0_1'].runs, st['0_1'].outs], [0, 1]);
  assert.deepStrictEqual([st['1_0'].wkts, st['1_0'].conceded, st['1_0'].bowlBalls], [1, 12, 4]);
  m.nr = true; assert.deepStrictEqual(E.playerStats(t), {});
});

test('timeline: over.ball labels, extras carry the next ball number, running score and wickets', () => {
  const t = mk(2, 5), m = { id: 'm1', n: 1, a: 0, b: 1, innings: [] };
  E.startInnings(m, 0); set(m, 0, 1, 0);
  play(t, m, [1, { t: 'wd', r: 0 }, 4, 0, { t: 'nb', r: 2 }, 6, 0, { t: 'w', how: 'bowled', d: '', r: 0 }]);
  const tl = E.timeline(m.innings[0]);
  assert.deepStrictEqual(tl.map(x => `${x.over}.${x.ball}`), ['0.1', '0.2', '0.2', '0.3', '0.4', '0.4', '0.5', '0.6']);
  assert.deepStrictEqual(tl.map(x => x.cum), [1, 2, 6, 6, 9, 15, 15, 15]);
  assert.deepStrictEqual(tl.map(x => x.ok), [true, false, true, true, false, true, true, true]);
  assert.strictEqual(tl.at(-1).wk, 1); assert.strictEqual(tl.at(-1).balls, 6);
  assert.strictEqual(tl.at(-1).cum, E.summary(m.innings[0]).runs, 'timeline total must equal the scorecard total');
});

test('chase: target, runs needed, balls left and required run rate', () => {
  const t = mk(2, 5), m = { id: 'm1', n: 1, a: 0, b: 1, innings: [] };
  E.startInnings(m, 0); set(m, 0, 1, 0); play(t, m, [6, 6, 4, 4, 0, 0, 1, 1, 1, 1, 1, 1]);   // 2 overs: 26
  m.innings[0].ended = true; E.startInnings(m, 1); set(m, 0, 1, 0); play(t, m, [4, 2, 0]);
  const c = E.chase(t, m, 1);
  assert.deepStrictEqual([c.target, c.need, c.left], [27, 21, 9]);
  assert.ok(Math.abs(c.rrr - 14) < 1e-9, 'required rate is 21 runs from 9 balls = 14.00 an over');
  assert.strictEqual(E.chase(t, m, 0), null);
});
