/* Tilevale — game engine (rules, tiles, scoring, bots). Pure JS, no DOM. */
(function (root) {
'use strict';
// Ports: 3 per side, clockwise. N:0,1,2  E:3,4,5  S:6,7,8  W:9,10,11
const N = [0, 1, 2], E = [3, 4, 5], S = [6, 7, 8], W = [9, 10, 11];
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const sideOf = p => Math.floor(p / 3);
const oppPort = p => { const s = sideOf(p), k = p % 3; return ((s + 2) % 4) * 3 + (2 - k); };
const rotPort = (p, r) => (p + 3 * r) % 12;

/* ---------- tile set ---------- */
// t: city/road/field/river/cloister. p: ports. c (fields): indexes of adjacent city features.
const city = (p, x) => Object.assign({ t: 'city', p }, x || {});
const road = (p, x) => Object.assign({ t: 'road', p }, x || {});
const field = (p, c) => ({ t: 'field', p, c: c || [] });
const river = p => ({ t: 'river', p });
const CLO = { t: 'cloister', p: [] };

const BASE = {
  A: { n: 2, f: [CLO, road([7]), field([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11])] },
  B: { n: 4, f: [CLO, field([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])] },
  C: { n: 1, f: [city([...N, ...E, ...S, ...W], { sh: 1 })] },
  D: { n: 4, f: [city(N), road([4, 10]), field([3, 11], [0]), field([5, 6, 7, 8, 9])] },
  E: { n: 5, f: [city(N), field([...E, ...S, ...W], [0])] },
  F: { n: 2, f: [city([...E, ...W], { sh: 1 }), field(N, [0]), field(S, [0])] },
  G: { n: 1, f: [city([...E, ...W]), field(N, [0]), field(S, [0])] },
  H: { n: 3, f: [city(E), city(W), field([...N, ...S], [0, 1])] },
  I: { n: 2, f: [city(N), city(E), field([...S, ...W], [0, 1])] },
  J: { n: 3, f: [city(N), road([4, 7]), field([5, 6]), field([3, 8, 9, 10, 11], [0])] },
  K: { n: 3, f: [city(N), road([7, 10]), field([8, 9]), field([3, 4, 5, 6, 11], [0])] },
  L: { n: 3, f: [city(N), road([4]), road([7]), road([10]), field([3, 11], [0]), field([5, 6]), field([8, 9])] },
  M: { n: 2, f: [city([...N, ...W], { sh: 1 }), field([...E, ...S], [0])] },
  N: { n: 3, f: [city([...N, ...W]), field([...E, ...S], [0])] },
  O: { n: 2, f: [city([...N, ...W], { sh: 1 }), road([4, 7]), field([5, 6]), field([3, 8], [0])] },
  P: { n: 3, f: [city([...N, ...W]), road([4, 7]), field([5, 6]), field([3, 8], [0])] },
  Q: { n: 1, f: [city([...N, ...E, ...W], { sh: 1 }), field(S, [0])] },
  R: { n: 3, f: [city([...N, ...E, ...W]), field(S, [0])] },
  S: { n: 2, f: [city([...N, ...E, ...W], { sh: 1 }), road([7]), field([6], [0]), field([8], [0])] },
  T: { n: 1, f: [city([...N, ...E, ...W]), road([7]), field([6], [0]), field([8], [0])] },
  U: { n: 8, f: [road([1, 7]), field([2, 3, 4, 5, 6]), field([8, 9, 10, 11, 0])] },
  V: { n: 9, f: [road([7, 10]), field([8, 9]), field([11, 0, 1, 2, 3, 4, 5, 6])] },
  W: { n: 4, f: [road([4]), road([7]), road([10]), field([5, 6]), field([8, 9]), field([11, 0, 1, 2, 3])] },
  X: { n: 1, f: [road([1]), road([4]), road([7]), road([10]), field([2, 3]), field([5, 6]), field([8, 9]), field([11, 0])] },
};
const RIVER = {
  RS: { n: 1, f: [river([7]), field([0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11])] },
  RL: { n: 1, f: [river([1]), field([0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])] },
  RI: { n: 2, f: [river([1, 7]), field([2, 3, 4, 5, 6]), field([8, 9, 10, 11, 0])] },
  RC: { n: 2, f: [river([7, 10]), field([8, 9]), field([11, 0, 1, 2, 3, 4, 5, 6])] },
  RB: { n: 1, f: [river([1, 7]), road([4, 10]), field([2, 3]), field([5, 6]), field([8, 9]), field([11, 0])] },
  RR: { n: 1, f: [river([7, 10]), road([1, 4]), field([8, 9]), field([11, 0, 5, 6]), field([2, 3])] },
  RT: { n: 1, f: [river([1, 7]), city(E), city(W), field([2, 6], [1]), field([8, 0], [2])] },
  RV: { n: 1, f: [river([7, 10]), city([...N, ...E]), field([8, 9]), field([11, 6], [1])] },
  RM: { n: 1, f: [river([1, 7]), CLO, road([10]), field([2, 3, 4, 5, 6]), field([8, 9]), field([11, 0])] },
  RK: { n: 1, f: [river([1, 7]), city(W), road([4]), field([8, 0], [1]), field([2, 3]), field([5, 6])] },
};
const INNS = {
  CA: { n: 2, f: [city([...N, ...E, ...S, ...W], { cat: 1 })] },
  IU: { n: 1, f: [road([1, 7], { inn: 1 }), field([2, 3, 4, 5, 6]), field([8, 9, 10, 11, 0])] },
  IV: { n: 1, f: [road([7, 10], { inn: 1 }), field([8, 9]), field([11, 0, 1, 2, 3, 4, 5, 6])] },
  ID: { n: 1, f: [city(N), road([4, 10], { inn: 1 }), field([3, 11], [0]), field([5, 6, 7, 8, 9])] },
  IJ: { n: 1, f: [city(N), road([4, 7], { inn: 1 }), field([5, 6]), field([3, 8, 9, 10, 11], [0])] },
  IW: { n: 1, f: [road([4], { inn: 1 }), road([7]), road([10]), field([5, 6]), field([8, 9]), field([11, 0, 1, 2, 3])] },
  IM: { n: 1, f: [city([...N, ...W], { sh: 1 }), road([4, 7], { inn: 1 }), field([5, 6]), field([3, 8], [0])] },
  IQ: { n: 1, f: [city([...N, ...E, ...W], { sh: 1 }), road([7], { inn: 1 }), field([6], [0]), field([8], [0])] },
  IT: { n: 1, f: [city(N), city(E), city(W), field(S, [0, 1, 2])] },
};
const DEFS = Object.assign({}, BASE, RIVER, INNS);
for (const [id, d] of Object.entries(DEFS)) {
  d.id = id;
  d.pf = new Array(12).fill(-1);
  d.f.forEach((f, i) => f.p.forEach(p => { d.pf[p] = i; }));
  d.cl = d.f.some(f => f.t === 'cloister');
  d.sides = [0, 1, 2, 3].map(s => {
    const mid = d.f[d.pf[s * 3 + 1]];
    return mid ? mid.t[0] : 'f'; // c r f (river 'r'? -> use 'w')
  }).map((ch, s) => { const mid = d.f[d.pf[s * 3 + 1]]; return mid && mid.t === 'river' ? 'w' : ch; });
}
// sanity: every port mapped
for (const d of Object.values(DEFS)) if (d.pf.includes(-1)) throw new Error('unmapped port in ' + d.id + ' ' + d.pf);

/* ---------- random ---------- */
function rng(seed) { let s = seed >>> 0 || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------- game ---------- */
const COLORS = ['blue', 'red', 'green', 'yellow', 'purple'];
function newGame(opts) {
  const o = Object.assign({ river: true, inns: true, seed: Date.now() & 0xffffffff, players: [] }, opts);
  const r = rng(o.seed);
  const deck = [];
  const add = set => { for (const [id, d] of Object.entries(set)) for (let i = 0; i < d.n; i++) deck.push(id); };
  add(BASE); if (o.inns) add(INNS);
  // remove one D as start tile when no river
  let riverDeck = [];
  if (o.river) {
    for (const [id, d] of Object.entries(RIVER)) if (id !== 'RS' && id !== 'RL') for (let i = 0; i < d.n; i++) riverDeck.push(id);
    shuffle(riverDeck, r); riverDeck.push('RL');
  } else deck.splice(deck.indexOf('D'), 1);
  shuffle(deck, r);
  const g = {
    v: 1, seed: o.seed, rs: Math.floor(r() * 1e9), opts: { river: !!o.river, inns: !!o.inns },
    board: {}, order: [], seq: 0,
    deck: riverDeck.concat(deck), riverLeft: riverDeck.length,
    players: o.players.map((p, i) => ({ id: p.id, name: p.name, bot: !!p.bot, color: p.color || COLORS[i % 5], score: 0, meeples: 7, big: o.inns ? 1 : 0, bd: {} })),
    turn: 0, cur: null, phase: 'place', last: null, log: [], placed: null, over: false, riverTurn: 0,
  };
  putTile(g, 0, 0, o.river ? 'RS' : 'D', 0);
  draw(g);
  return g;
}
function putTile(g, x, y, id, r) {
  const k = x + ',' + y;
  g.board[k] = { x, y, id, r, n: g.seq++, m: null };
  g.order.push(k);
  if (DEFS[id].f.some(f => f.t === 'river')) g.riverTurn = riverTurnAfter(g, k, g.riverTurn);
}
// rotated tile helpers
const tFeat = (t, p) => DEFS[t.id].pf[(p - 3 * t.r + 120) % 12];
const tSide = (id, r, s) => DEFS[id].sides[(s - r + 4) % 4];

function neighbors(x, y) { return DIRS.map(([dx, dy]) => [x + dx, y + dy]); }
function fits(g, x, y, id, r) {
  if (g.board[x + ',' + y]) return false;
  let any = false;
  for (let s = 0; s < 4; s++) {
    const [nx, ny] = [x + DIRS[s][0], y + DIRS[s][1]];
    const t = g.board[nx + ',' + ny];
    if (!t) continue;
    any = true;
    if (tSide(id, r, s) !== tSide(t.id, t.r, (s + 2) % 4)) return false;
  }
  if (!any) return false;
  if (DEFS[id].f.some(f => f.t === 'river')) return riverOk(g, x, y, id, r);
  return true;
}
// river: must attach via river edge to the open river end; no consecutive same-direction turns
function riverEnd(g) {
  for (const k of g.order) {
    const t = g.board[k]; const d = DEFS[t.id];
    for (const f of d.f) if (f.t === 'river') for (const p0 of f.p) {
      const p = rotPort(p0, t.r), s = sideOf(p);
      const nk = (t.x + DIRS[s][0]) + ',' + (t.y + DIRS[s][1]);
      if (!g.board[nk]) return { x: t.x + DIRS[s][0], y: t.y + DIRS[s][1], s };
    }
  }
  return null;
}
function riverTurn(id, r, inSide) {
  // returns -1 left, 1 right, 0 straight, null if not a 2-port river
  const f = DEFS[id].f.find(f => f.t === 'river');
  if (f.p.length < 2) return 0;
  const sides = f.p.map(p => sideOf(rotPort(p, r)));
  const outS = sides[0] === inSide ? sides[1] : sides[0];
  const travel = (inSide + 2) % 4; // direction of flow
  if (outS === travel) return 0;
  return outS === (travel + 1) % 4 ? 1 : -1;
}
function riverTurnAfter(g, k, prev) {
  const t = g.board[k]; const f = DEFS[t.id].f.find(f => f.t === 'river');
  if (!f || f.p.length < 2) return prev;
  // find inbound side: the river side that has a neighbor
  for (const p0 of f.p) { const s = sideOf(rotPort(p0, t.r)); if (g.board[(t.x + DIRS[s][0]) + ',' + (t.y + DIRS[s][1])]) { const tr = riverTurn(t.id, t.r, s); return tr || prev; } }
  return prev;
}
function riverOk(g, x, y, id, r) {
  const e = riverEnd(g); if (!e || e.x !== x || e.y !== y) return false;
  const inSide = (e.s + 2) % 4;
  const f = DEFS[id].f.find(f => f.t === 'river');
  if (!f.p.some(p => sideOf(rotPort(p, r)) === inSide)) return false;
  const tr = riverTurn(id, r, inSide);
  if (tr && tr === g.riverTurn) return false;
  // outgoing river must not point at an existing tile, nor into a cell touching the river elsewhere
  for (const p of f.p) { const s = sideOf(rotPort(p, r)); if (s === inSide) continue; const nx = x + DIRS[s][0], ny = y + DIRS[s][1]; if (g.board[nx + ',' + ny]) return false; }
  return true;
}
function placements(g, id) {
  id = id || g.cur; const out = [], seen = new Set();
  const isRiver = DEFS[id].f.some(f => f.t === 'river');
  const cand = [];
  if (isRiver) { const e = riverEnd(g); if (e) cand.push([e.x, e.y]); }
  else for (const k of g.order) { const t = g.board[k]; for (const [nx, ny] of neighbors(t.x, t.y)) { const kk = nx + ',' + ny; if (!g.board[kk] && !seen.has(kk)) { seen.add(kk); cand.push([nx, ny]); } } }
  for (const [x, y] of cand) for (let r = 0; r < 4; r++) if (fits(g, x, y, id, r)) out.push({ x, y, r });
  return out;
}
function draw(g) {
  while (g.deck.length) {
    const id = g.deck.shift();
    if (placements(g, id).length) { g.cur = id; g.phase = 'place'; g.drawn = false; return id; }
    g.log.push({ k: 'discard', id });
  }
  g.cur = null; return null;
}

/* ---------- feature analysis ---------- */
function analyze(g, extra) {
  // extra: optional {x,y,id,r} hypothetical tile (no mutation)
  const board = g.board;
  const get = (x, y) => (extra && extra.x === x && extra.y === y) ? extra : board[x + ',' + y];
  const keys = Object.keys(board); if (extra) keys.push(extra.x + ',' + extra.y);
  const par = {}, find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[b] = a; };
  for (const k of keys) { const t = get(...k.split(',').map(Number)); DEFS[t.id].f.forEach((f, i) => { par[k + '#' + i] = k + '#' + i; }); }
  const open = {};
  for (const k of keys) {
    const [x, y] = k.split(',').map(Number); const t = get(x, y); const d = DEFS[t.id];
    d.f.forEach((f, i) => {
      if (f.t === 'cloister') return;
      for (const p0 of f.p) {
        const p = rotPort(p0, t.r), s = sideOf(p);
        const n = get(x + DIRS[s][0], y + DIRS[s][1]);
        const me = k + '#' + i;
        if (!n) { if (f.t !== 'field') open[me] = (open[me] || 0) + 1; continue; }
        const q = oppPort(p); const j = tFeat(n, q);
        uni(me, (n.x + ',' + n.y) + '#' + j);
      }
    });
  }
  const groups = {};
  for (const k of keys) {
    const [x, y] = k.split(',').map(Number); const t = get(x, y); const d = DEFS[t.id];
    d.f.forEach((f, i) => {
      const id = k + '#' + i, root = find(id);
      const G = groups[root] || (groups[root] = { root, t: f.t, tiles: new Set(), sh: 0, open: 0, inn: false, cat: false, m: [], parts: [], cities: new Set() });
      G.tiles.add(k); G.parts.push(id);
      if (f.sh) G.sh++; if (f.inn) G.inn = true; if (f.cat) G.cat = true;
      G.open += open[id] || 0;
      if (t.m && t.m.f === i) G.m.push({ p: t.m.p, big: !!t.m.big, k });
      if (f.t === 'cloister') { G.x = x; G.y = y; }
    });
  }
  // cloisters: count neighbors
  for (const G of Object.values(groups)) if (G.t === 'cloister') {
    let c = 0; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (get(G.x + dx, G.y + dy)) c++;
    G.n = c; G.done = c === 9;
  } else G.done = (G.t === 'city' || G.t === 'road') && G.open === 0;
  // field -> city adjacency
  for (const G of Object.values(groups)) if (G.t === 'field') {
    for (const id of G.parts) { const [k, i] = id.split('#'); const t = get(...k.split(',').map(Number)); for (const ci of DEFS[t.id].f[+i].c) G.cities.add(find(k + '#' + ci)); }
  }
  return { groups, find };
}
function value(G, final) {
  const n = G.tiles.size;
  if (G.t === 'road') return G.inn ? (G.done ? 2 * n : (final ? 0 : n)) : n;
  if (G.t === 'city') { const per = G.cat ? 3 : 2; if (G.done) return per * (n + G.sh); return final ? (G.cat ? 0 : n + G.sh) : n + G.sh; }
  if (G.t === 'cloister') return G.n;
  return 0;
}
function owners(G) {
  const w = {}; for (const m of G.m) w[m.p] = (w[m.p] || 0) + (m.big ? 2 : 1);
  const mx = Math.max(0, ...Object.values(w)); return mx ? Object.keys(w).filter(p => w[p] === mx).map(Number) : [];
}

/* ---------- actions ---------- */
function spotsFor(g, x, y, id, r) {
  // meeple spots on a hypothetical (not yet placed) tile
  const k = x + ',' + y; const { groups, find } = analyze(g, { x, y, id, r, m: null });
  return DEFS[id].f.map((f, i) => ({ f, i })).filter(({ f, i }) => f.t !== 'river' && !groups[find(k + '#' + i)].m.length).map(({ i, f }) => ({ i, t: f.t }));
}
function drawTile(g) { if (g.phase !== 'place' || g.drawn) return false; g.drawn = true; return true; }
function turn(g, x, y, r, fi, big) {
  // place + optional meeple in one action
  if (g.phase !== 'place') return false;
  const P = cur(g);
  if (fi != null) { if (big ? !P.big : !P.meeples) return false; if (!spotsFor(g, x, y, g.cur, r).some(s => s.i === fi)) return false; }
  if (!place(g, x, y, r)) return false;
  return meeple(g, fi, big);
}
function meepleSpots(g, k) {
  // features on tile k where a meeple can go
  const t = g.board[k]; if (!t) return [];
  const { groups, find } = analyze(g);
  return DEFS[t.id].f.map((f, i) => ({ f, i })).filter(({ f, i }) => f.t !== 'river' && !groups[find(k + '#' + i)].m.length).map(({ i, f }) => ({ i, t: f.t }));
}
function cur(g) { return g.players[g.turn]; }
function place(g, x, y, r) {
  if (g.phase !== 'place' || !fits(g, x, y, g.cur, r)) return false;
  putTile(g, x, y, g.cur, r);
  g.placed = x + ',' + y; g.phase = 'meeple';
  const p = cur(g);
  if ((!p.meeples && !p.big) || !meepleSpots(g, g.placed).length || g.cur.startsWith('R')) {
    // river tiles: meeples allowed on non-river features too — keep simple: allowed
  }
  return true;
}
function meeple(g, fi, big) {
  // fi: feature index or null to skip
  if (g.phase !== 'meeple') return false;
  const p = cur(g), k = g.placed, t = g.board[k];
  if (fi != null) {
    if (big ? !p.big : !p.meeples) return false;
    if (!meepleSpots(g, k).some(s => s.i === fi)) return false;
    t.m = { p: g.turn, f: fi, big: !!big };
    if (big) p.big--; else p.meeples--;
  }
  const ev = scoreTurn(g);
  g.last = { k, p: g.turn, id: t.id, r: t.r, m: fi, big: !!big, ev };
  endTurn(g);
  return ev;
}
function scoreTurn(g) {
  const { groups } = analyze(g); const ev = [];
  for (const G of Object.values(groups)) {
    if (!G.done || !G.m.length || G.t === 'field') continue;
    const pts = value(G, false), win = owners(G);
    for (const pi of win) g.players[pi].score += pts, g.players[pi].bd[G.t] = (g.players[pi].bd[G.t] || 0) + pts;
    ev.push({ t: G.t, pts, win, tiles: [...G.tiles], m: G.m.map(m => m.k) });
    for (const m of G.m) { const t = g.board[m.k]; const pl = g.players[t.m.p]; if (t.m.big) pl.big++; else pl.meeples++; t.m = null; }
  }
  return ev;
}
function endTurn(g) {
  g.turn = (g.turn + 1) % g.players.length; g.placed = null;
  if (!draw(g)) finalScore(g);
}
function finalScore(g) {
  const { groups } = analyze(g); const ev = [];
  for (const G of Object.values(groups)) {
    if (!G.m.length) continue;
    let pts;
    if (G.t === 'field') { pts = 0; for (const c of G.cities) if (groups[c] && groups[c].done) pts += 3; }
    else pts = value(G, true);
    const win = owners(G);
    for (const pi of win) g.players[pi].score += pts, g.players[pi].bd[G.t] = (g.players[pi].bd[G.t] || 0) + pts;
    const ev1 = { t: G.t, pts, win, tiles: [...G.tiles], m: G.m.map(m => m.k), final: 1 };
    if (G.t === 'field') { const cs = [...G.cities].filter(c => groups[c] && groups[c].done); ev1.nc = cs.length; ev1.cities = cs.map(c => [...groups[c].tiles]); }
    ev.push(ev1);
  }
  g.over = true; g.phase = 'over'; g.final = ev; return ev;
}

/* ---------- bots ---------- */
function botMove(g, level) {
  level = level == null ? 1 : level;
  const me = g.turn, id = g.cur; const opts = placements(g, id);
  let best = null;
  const r = rng((g.seq * 7919 + me * 31) >>> 0);
  for (const pl of opts) {
    const ex = { x: pl.x, y: pl.y, id, r: pl.r, m: null };
    const { groups, find } = analyze(g, ex);
    const k = pl.x + ',' + pl.y;
    // base score: completions with my meeples vs others
    let base = 0;
    for (const G of Object.values(groups)) {
      if (!G.tiles.has(k) && !(G.t === 'cloister')) continue;
      if (!G.m.length) continue;
      const own = owners(G);
      const val = G.done ? value(G, false) : value(G, false) * 0.45;
      if (own.includes(me)) base += val; else if (own.length) base -= val * 0.6;
    }
    // meeple options
    const P = g.players[me];
    const choices = [{ fi: null, v: 0 }];
    if (P.meeples || P.big) DEFS[id].f.forEach((f, i) => {
      if (f.t === 'river') return;
      const G = groups[find(k + '#' + i)]; if (G.m.length) return;
      let v;
      if (f.t === 'field') { const late = g.deck.length < 25; v = late ? [...G.cities].filter(c => groups[c] && groups[c].done).length * 3 + [...G.cities].length * 1.2 - 3 : -2; }
      else if (G.done) v = value(G, false) + 1.5;
      else { const val = value(G, false); const prob = G.t === 'cloister' ? Math.min(1, g.deck.length / 30) : Math.max(0.15, 1 - G.open * 0.18 - (g.deck.length < 15 ? 0.3 : 0)); v = val * (0.7 + prob * 0.8) - 2.2; if (G.t === 'cloister') v = G.n * 0.6 + prob * 5 - 1.5; }
      const scarce = P.meeples <= 2 ? 1.5 : 0;
      if (P.meeples) choices.push({ fi: i, v: v - scarce, big: false });
      if (P.big) choices.push({ fi: i, v: v + (value(G, false) >= 6 ? 0.8 : -1.2) - (P.meeples ? 0 : scarce), big: true });
    });
    for (const c of choices) {
      const s = base + c.v + (level < 1 ? r() * 6 : r() * 0.5);
      if (!best || s > best.s) best = { s, x: pl.x, y: pl.y, r: pl.r, fi: c.fi, big: !!c.big };
    }
  }
  return best;
}

const api = { spotsFor, drawTile, turn, DEFS, BASE, RIVER, INNS, newGame, fits, placements, place, meeple, meepleSpots, analyze, value, owners, finalScore, botMove, draw, rotPort, sideOf, oppPort, tSide, COLORS, rng };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(this);
