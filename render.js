/* Tilevale — tile renderer. Ground per tile is cached; sprites are drawn in one y-sorted pass. */
(function (root) {
'use strict';
const E = root.Engine;
const T = 300; // tile size in cache pixels
const IMG = {}, PAT = {};
const MEEPLES = ['m-blue', 'm-red', 'm-green', 'm-yellow', 'm-purple'];
const ROLES = ['meadow', 'cobble', 'road', 'water', 'cloister', 'inn', 'cathedral', 'well', 'b0', 'b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11'];
// Visual themes: same tiles & rules, different painted world.
const THEMES = {
  fantasy: {
    tex: { meadow: 0.62, cobble: 0.36, road: 0.22, water: 0.5 },
    build: [.46, .36, .46, .36, .46, .36, .46, .4], big: [7, 4, 0], mid: [2, 6], small: [1, 3, 5],
    flora: [[.38, 1], [.38, 1], [.38, 1], [.36, 1], [.17], [.16], [.15], [.15], [.16], [.15], [.14], [.13]],
    lm: { cloister: .56, inn: .4, cathedral: .72, well: .3 },
    c: { bank: '#efe2b8', waterU: '#7fcfc4', roadEdge: '#c8902f', roadHi: 'rgba(255,250,215,.28)', rail: '#efe8ff', railS: '#8b72d6', cityBase: '#e8defc', cityTint: 'rgba(245,238,255,.25)', wallSh: 'rgba(60,30,110,.28)', wallO: '#7d63c9', wallI: '#cdbff6', cren: '#f4f0ff', crenL: 'rgba(125,99,201,.55)', shield: ['#f27aac', '#f5c451', '#fff7d6'], glow: 'rgba(255,236,170,.45)' },
  },
  medieval: {
    tex: { meadow: 0.5, cobble: 0.3, road: 0.42, water: 0.5 },
    build: [.38, .4, .46, .44, .32, .4, .38, .4], big: [7, 3, 2], mid: [2], small: [0, 1, 4, 5, 6],
    flora: [[.38, 1], [.38, 1], [.42, 1], [.36, 1], [.16], [.15], [.15], [.16], [.13], [.16], [.14], [.13]],
    lm: { cloister: .52, inn: .42, cathedral: .74, well: .3 },
    c: { bank: '#d8c497', waterU: '#5b9fae', roadEdge: '#8a6a3e', roadHi: 'rgba(255,240,200,.18)', rail: '#d9c6a0', railS: '#6b4e2e', cityBase: '#bfa77e', cityTint: 'rgba(255,235,200,.10)', wallSh: 'rgba(60,35,10,.3)', wallO: '#5e4426', wallI: '#c8ad80', cren: '#e8d7b2', crenL: 'rgba(94,68,38,.55)', shield: ['#2f5fb0', '#f2d27a', '#fff6d6'], glow: 'rgba(255,220,150,.35)' },
  },
  korean: {
    tex: { meadow: 0.55, cobble: 0.42, road: 0.5, water: 0.5 },
    build: [.44, .42, .4, .42, .34, .4, .38, .36], big: [0, 2, 1], mid: [6, 3], small: [4, 7, 5],
    flora: [[.46, 1], [.42, 1], [.38, 1], [.38, 1], [.3, 1], [.17], [.16], [.16], [.24], [.3], [.2], [.15]],
    lm: { cloister: .54, inn: .4, cathedral: .68, well: .3 },
    c: { bank: '#e3d8bc', waterU: '#86c1ad', roadEdge: '#b19c74', roadHi: 'rgba(255,250,235,.2)', rail: '#e8e2d2', railS: '#5f584b', cityBase: '#bdb7a8', cityTint: 'rgba(255,250,240,.04)', wallSh: 'rgba(30,25,20,.32)', wallO: '#23262b', wallI: '#6a7079', cren: '#3b4048', crenL: 'rgba(255,255,255,.22)', crenSolid: 1, shield: ['#b5413a', '#e3b448', '#fff6e0'], glow: 'rgba(255,220,150,.32)' },
  },
};
let THEME = 'fantasy';
const TH = () => THEMES[THEME];
const loaded = {};
function loadImg(key, src) { return new Promise(res => { const im = new Image(); im.onload = () => { IMG[key] = im; res(); }; im.onerror = () => res(); im.src = src; }); }
function load(base, theme) {
  base = base || 'assets/'; api.base = base; theme = theme || THEME;
  const jobs = [];
  if (!loaded._m) { loaded._m = 1; for (const m of MEEPLES) jobs.push(loadImg(m, base + m + '.webp')); }
  if (!loaded[theme]) { const roles = theme === 'fantasy' ? ROLES : ROLES.concat(MEEPLES); loaded[theme] = Promise.all(roles.map(r => loadImg(theme + '/' + r, base + theme + '/' + r + '.webp'))); }
  jobs.push(loaded[theme]);
  return Promise.all(jobs);
}
async function setTheme(theme) { if (!THEMES[theme]) theme = 'fantasy'; await load(api.base, theme); THEME = theme; }
const scratch = document.createElement('canvas'); scratch.width = scratch.height = T; const sx = scratch.getContext('2d');
function pattern(ctx, name, wx, wy) {
  const p = ctx.createPattern(IMG[THEME + '/' + name], 'repeat'); const s = TH().tex[name]; const P = 512 * s;
  p.setTransform(new DOMMatrix([s, 0, 0, s, -(((wx * T) % P) + P) % P, -(((wy * T) % P) + P) % P]));
  return p;
}
/* ---------- geometry ---------- */
const C = [[0, 0], [T, 0], [T, T], [0, T]];
const NRM = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const MID = [[T / 2, 0], [T, T / 2], [T / 2, T], [0, T / 2]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k];
function portPt(p) { const s = Math.floor(p / 3), k = p % 3; const t = [0.2, 0.5, 0.8][k]; return lerp(C[s], C[(s + 1) % 4], t); }
function bulge(path, from, to, nrm, depth) { // cubic from->to bowing along nrm
  const c1 = add(lerp(from, to, 0.18), nrm, depth * 1.32), c2 = add(lerp(from, to, 0.82), nrm, depth * 1.32);
  path.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], to[0], to[1]);
}
// City outline. Every city edge occupies exactly [INS, 1-INS] of the tile edge and its wall leaves the edge
// at a right angle, so two city tiles always join seamlessly whatever their neighbours are.
const INS = 0.15, NECK = 0.05;
const NRU = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const PU = (s, t) => s === 0 ? [t, 0] : s === 1 ? [1, t] : s === 2 ? [1 - t, 1] : [0, 1 - t];
function cityShape(sides, multi) {
  const fill = new Path2D(), wall = new Path2D(); const S = [...sides].sort((a, b) => a - b);
  const sc = p => [p[0] * T, p[1] * T]; const ad = (p, n, k) => [p[0] + n[0] * k, p[1] + n[1] * k];
  const nC = S.length;
  S.forEach((s, j) => {
    const s2 = S[(j + 1) % nC]; const g = ((s2 - s + 4) % 4) || 4;
    const A = PU(s, 1 - INS), B = PU(s2, INS), A1 = ad(A, NRU[s], NECK), B1 = ad(B, NRU[s2], NECK);
    let c1, c2;
    if (g === 1) { c1 = ad(A1, NRU[s], 0.07); c2 = ad(B1, NRU[s2], 0.07); }
    else if (g === 2) { const mid = NRU[(s + 1) % 4], b = nC === 2 ? 0.17 : 0.3; c1 = ad(lerp(A1, B1, 0.3), mid, b); c2 = ad(lerp(A1, B1, 0.7), mid, b); }
    else if (g === 3) { c1 = ad(A1, NRU[s], 0.42); c2 = ad(B1, NRU[s2], 0.42); }
    else { const D = ((multi ? 0.27 : 0.35) - NECK) / 0.75; c1 = ad(A1, NRU[s], D); c2 = ad(B1, NRU[s], D); }
    if (j === 0) fill.moveTo(...sc(PU(s, INS)));
    fill.lineTo(...sc(A)); fill.lineTo(...sc(A1)); fill.bezierCurveTo(...sc(c1), ...sc(c2), ...sc(B1)); fill.lineTo(...sc(B));
    if (s2 !== s || nC === 1) { /* edge of next side continues in next iteration */ }
    wall.moveTo(...sc(A)); wall.lineTo(...sc(A1)); wall.bezierCurveTo(...sc(c1), ...sc(c2), ...sc(B1)); wall.lineTo(...sc(B));
  });
  fill.closePath();
  return { fill, wall };
}
function lineShape(sides, end) { // road/river path through mid ports
  const p = new Path2D(); let anchor;
  if (sides.length === 2) {
    const [a, b] = sides.map(s => MID[s]);
    p.moveTo(...a);
    if ((sides[0] + 2) % 4 === sides[1]) { const n = NRM[(sides[0] + 1) % 4]; const c1 = lerp(a, b, 0.35), c2 = lerp(a, b, 0.65); p.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], b[0], b[1]); anchor = lerp(a, b, 0.5); }
    else { p.quadraticCurveTo(T / 2, T / 2, b[0], b[1]); anchor = [0.25 * a[0] + 0.25 * b[0] + 0.25 * T, 0.25 * a[1] + 0.25 * b[1] + 0.25 * T]; }
  } else { const a = MID[sides[0]]; p.moveTo(...a); const c = lerp(a, end, 0.5); p.quadraticCurveTo(c[0] + NRM[sides[0]][1] * 0.03 * T, c[1] + NRM[sides[0]][0] * 0.03 * T, end[0], end[1]); anchor = lerp(a, end, 0.42); }
  return { path: p, anchor };
}
const GEOM = {};
function geom(id, r) {
  const key = id + r; if (GEOM[key]) return GEOM[key];
  const d = E.DEFS[id]; const nCity = d.f.filter(f => f.t === 'city').length;
  const roadsTerm = d.f.filter(f => f.t === 'road' && f.p.length === 1).length;
  const g = { cities: [], roads: [], rivers: [], anchors: {}, cl: d.cl, inn: null, cat: false, sh: 0, well: roadsTerm >= 3 && !d.cl };
  d.f.forEach((f, i) => {
    const ports = f.p.map(p => E.rotPort(p, r)); const sides = [...new Set(ports.map(p => Math.floor(p / 3)))].sort((a, b) => a - b);
    if (f.t === 'city') {
      const sh = cityShape(sides, nCity > 1); g.cities.push(Object.assign(sh, { i, sides, sh: f.sh, cat: f.cat }));
      let an;
      if (sides.length === 4) an = [0.5 * T, 0.7 * T];
      else if (sides.length === 3) { const m = [0, 1, 2, 3].find(s => !sides.includes(s)); an = add([T / 2, T / 2], NRM[m], -0.08 * T); }
      else if (sides.length === 2 && (sides[0] + 2) % 4 === sides[1]) an = [T / 2, T / 2];
      else { const mids = sides.map(s => MID[s]); const av = [(mids.reduce((a, b) => a + b[0], 0)) / mids.length, mids.reduce((a, b) => a + b[1], 0) / mids.length]; an = lerp(av, [T / 2, T / 2], sides.length === 2 ? 0.22 : 0.42); }
      g.anchors[i] = an; if (f.sh) g.sh++; if (f.cat) g.cat = true;
    } else if (f.t === 'road' || f.t === 'river') {
      let end = [T / 2, T / 2];
      if (sides.length === 1 && d.cl) end = add([T / 2, T / 2], NRM[sides[0]], -0.16 * T);
      const L = lineShape(sides, end); L.i = i; L.sides = sides; L.term = sides.length === 1;
      (f.t === 'road' ? g.roads : g.rivers).push(L); g.anchors[i] = (d.cl && sides.length === 1) ? lerp(MID[sides[0]], [T / 2, T / 2], 0.2) : L.anchor;
      if (f.inn) g.inn = L;
    } else if (f.t === 'cloister') g.anchors[i] = [0.5 * T, 0.6 * T];
    else if (f.t === 'field') {
      const pts = ports.map(portPt); const av = [pts.reduce((a, b) => a + b[0], 0) / pts.length, pts.reduce((a, b) => a + b[1], 0) / pts.length];
      g.anchors[i] = lerp(av, [T / 2, T / 2], pts.length >= 8 ? 0.15 : 0.32); g.fieldPts = g.fieldPts || {}; g.fieldPts[i] = av;
    }
  });
  // nudge field anchors off roads/rivers/cities
  for (const [i, a] of Object.entries(g.anchors)) {
    if (d.f[i].t !== 'field') continue;
    let p = a; for (let k = 0; k < 6 && blocked(g, p, 0.13 * T); k++) p = lerp(p, g.fieldPts[i], 0.3);
    g.anchors[i] = p;
  }
  // fields that crowd another cue move to the free-est spot inside their own area
  const near = (p, i) => Math.min(9, ...Object.entries(g.anchors).filter(([j]) => j != i && d.f[j].t !== 'river').map(([, q]) => Math.hypot(p[0] - q[0], p[1] - q[1])));
  const fports = []; d.f.forEach((f, j) => { if (f.t === 'field') for (const q of f.p) fports.push([j, portPt(E.rotPort(q, r))]); });
  for (const [i, a] of Object.entries(g.anchors)) {
    if (d.f[i].t !== 'field' || (near(a, i) >= 0.27 * T && !blocked(g, a, 0.06 * T))) continue;
    let best = a, bs = -1e9;
    for (let gx = 0.14; gx <= 0.861; gx += 0.04) for (let gy = 0.14; gy <= 0.861; gy += 0.04) {
      const c = [gx * T, gy * T]; if (blocked(g, c, 0.06 * T)) continue;
      let own = null, od = 1e9; for (const [j, q] of fports) { const dd = Math.hypot(q[0] - c[0], q[1] - c[1]); if (dd < od) { od = dd; own = j; } }
      if (own != i) continue;
      const sc = Math.min(near(c, i), 0.3 * T) - 0.15 * Math.hypot(c[0] - a[0], c[1] - a[1]); if (sc > bs) { bs = sc; best = c; }
    }
    g.anchors[i] = best;
  }
  // keep cues apart: fields give way first, then everyone nudges a little
  const ids = Object.keys(g.anchors), MIN = 0.27 * T, clamp = v => Math.min(0.86 * T, Math.max(0.14 * T, v));
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) {
      const A = g.anchors[ids[x]], B = g.anchors[ids[y]]; let dx = B[0] - A[0], dy = B[1] - A[1], dd = Math.hypot(dx, dy);
      if (dd >= MIN) continue; if (dd < 1) { dx = 1; dy = 0.3; dd = Math.hypot(dx, dy); }
      if (d.f[ids[x]].t === 'river' || d.f[ids[y]].t === 'river') continue;
      const push = (MIN - dd) + 1, ux = dx / dd, uy = dy / dd;
      const PR = { field: 3, road: 2, city: 1, cloister: 0 }; let pa = PR[d.f[ids[x]].t], pb = PR[d.f[ids[y]].t];
      const mv = (P, sgn, w) => [clamp(P[0] + sgn * ux * push * w), clamp(P[1] + sgn * uy * push * w)];
      const bad = (i, P) => d.f[i].t === 'field' && blocked(g, P, 0.04 * T);
      let wa = pa + pb ? pa / (pa + pb) : 0.5;
      if (bad(ids[x], mv(A, -1, wa))) wa = 0; else if (bad(ids[y], mv(B, 1, 1 - wa))) wa = 1;
      const nA = mv(A, -1, wa), nB = mv(B, 1, 1 - wa);
      if ((wa === 0 && bad(ids[y], nB)) || (wa === 1 && bad(ids[x], nA))) continue;
      if (Math.hypot(nA[0] - A[0], nA[1] - A[1]) + Math.hypot(nB[0] - B[0], nB[1] - B[1]) < 0.5) continue;
      g.anchors[ids[x]] = nA; g.anchors[ids[y]] = nB;
      moved = true;
    }
    if (!moved) break;
  }
  return (GEOM[key] = g);
}
function blocked(g, p, m) {
  sx.setTransform(1, 0, 0, 1, 0, 0);
  for (const c of g.cities) { if (sx.isPointInPath(c.fill, p[0], p[1])) return true; if (c.wall) { sx.lineWidth = m * 2; if (sx.isPointInStroke(c.wall, p[0], p[1])) return true; } }
  for (const L of g.roads.concat(g.rivers)) { sx.lineWidth = 0.15 * T + m * 2; if (sx.isPointInStroke(L.path, p[0], p[1])) return true; }
  if ((g.cl || g.well || g.cat) && Math.hypot(p[0] - T / 2, p[1] - T / 2) < 0.24 * T) return true;
  if (g.cl && p[0] > 0.24 * T && p[0] < 0.76 * T && p[1] > 0.06 * T && p[1] < 0.72 * T) return true;
  return false;
}
/* ---------- ground ---------- */
function drawGround(ctx, id, r, wx, wy) {
  const g = geom(id, r); const C = TH().c;
  ctx.save();
  ctx.fillStyle = pattern(ctx, 'meadow', wx, wy); ctx.fillRect(0, 0, T, T);
  // soft light variation
  const rg = ctx.createRadialGradient(T * 0.3, T * 0.25, 10, T * 0.5, T * 0.5, T * 0.8); rg.addColorStop(0, 'rgba(255,255,230,.10)'); rg.addColorStop(1, 'rgba(40,90,70,.08)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, T, T);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // rivers
  for (const L of g.rivers) {
    ctx.strokeStyle = 'rgba(60,110,80,.35)'; ctx.lineWidth = 0.34 * T; ctx.stroke(L.path);
    ctx.strokeStyle = C.bank; ctx.lineWidth = 0.3 * T; ctx.stroke(L.path);
    ctx.strokeStyle = C.waterU; ctx.lineWidth = 0.25 * T; ctx.stroke(L.path);
    ctx.strokeStyle = pattern(ctx, 'water', wx, wy); ctx.lineWidth = 0.22 * T; ctx.stroke(L.path);
    if (L.term) { const c = [T / 2, T / 2]; const rr = (E.DEFS[id].f.find(f => f.t === 'river').p[0] === 1 ? 0.3 : 0.2) * T; ctx.beginPath(); ctx.ellipse(c[0], c[1], rr + 0.03 * T, rr * 0.82 + 0.03 * T, 0, 0, 7); ctx.fillStyle = C.bank; ctx.fill(); ctx.beginPath(); ctx.ellipse(c[0], c[1], rr, rr * 0.82, 0, 0, 7); ctx.fillStyle = pattern(ctx, 'water', wx, wy); ctx.fill(); }
    ctx.setLineDash([0.04 * T, 0.11 * T]); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.012 * T; ctx.stroke(L.path); ctx.setLineDash([]);
  }
  // roads (under city so roads run into gates)
  for (const L of g.roads) {
    ctx.strokeStyle = 'rgba(90,70,20,.22)'; ctx.lineWidth = 0.2 * T; ctx.save(); ctx.translate(0, 0.012 * T); ctx.stroke(L.path); ctx.restore();
    ctx.strokeStyle = C.roadEdge; ctx.lineWidth = 0.175 * T; ctx.stroke(L.path);
    ctx.strokeStyle = pattern(ctx, 'road', wx, wy); ctx.lineWidth = 0.145 * T; ctx.stroke(L.path);
    ctx.strokeStyle = C.roadHi; ctx.lineWidth = 0.02 * T; ctx.setLineDash([0.08 * T, 0.12 * T]); ctx.stroke(L.path); ctx.setLineDash([]);
    if (g.rivers.length && L.sides.length === 2 && g.rivers[0].sides.length === 2 && (L.sides[0] + 2) % 4 === L.sides[1] && (g.rivers[0].sides[0] + 2) % 4 === g.rivers[0].sides[1]) {
      // bridge railings
      const hor = L.sides.includes(1); ctx.fillStyle = C.rail; ctx.strokeStyle = C.railS; ctx.lineWidth = 2;
      for (const sgn of [-1, 1]) { ctx.beginPath(); if (hor) ctx.roundRect(T * 0.34, T / 2 + sgn * 0.085 * T - 5, T * 0.32, 10, 5); else ctx.roundRect(T / 2 + sgn * 0.085 * T - 5, T * 0.34, 10, T * 0.32, 5); ctx.fill(); ctx.stroke(); }
    }
  }
  if (g.well) { ctx.beginPath(); ctx.arc(T / 2, T / 2, 0.13 * T, 0, 7); ctx.fillStyle = C.roadEdge; ctx.fill(); ctx.beginPath(); ctx.arc(T / 2, T / 2, 0.115 * T, 0, 7); ctx.fillStyle = pattern(ctx, 'road', wx, wy); ctx.fill(); }
  // cities
  for (const c of g.cities) {
    ctx.fillStyle = C.cityBase; ctx.fill(c.fill);
    ctx.fillStyle = pattern(ctx, 'cobble', wx, wy); ctx.fill(c.fill);
    ctx.fillStyle = C.cityTint; ctx.fill(c.fill);
    if (c.cat) { ctx.save(); ctx.clip(c.fill); const gg = ctx.createRadialGradient(T / 2, T / 2, 0, T / 2, T / 2, T * 0.6); gg.addColorStop(0, C.glow); gg.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = gg; ctx.fillRect(0, 0, T, T); ctx.restore(); }
    if (c.wall) {
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, T, T); ctx.clip(); ctx.translate(0, 0.016 * T); ctx.strokeStyle = C.wallSh; ctx.lineWidth = 0.085 * T; ctx.stroke(c.wall); ctx.restore();
      ctx.strokeStyle = C.wallO; ctx.lineWidth = 0.095 * T; ctx.stroke(c.wall);
      ctx.strokeStyle = C.wallI; ctx.lineWidth = 0.073 * T; ctx.stroke(c.wall);
      ctx.strokeStyle = pattern(ctx, 'cobble', wx + 0.37, wy + 0.11); ctx.globalAlpha = 0.55; ctx.lineWidth = 0.055 * T; ctx.stroke(c.wall); ctx.globalAlpha = 1;
      if (C.crenSolid) { ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 0.062 * T; ctx.setLineDash([0.005 * T, 0.016 * T]); ctx.stroke(c.wall); ctx.setLineDash([]); ctx.strokeStyle = C.cren; ctx.lineWidth = 0.026 * T; ctx.stroke(c.wall); ctx.strokeStyle = C.crenL; ctx.lineWidth = 0.007 * T; ctx.stroke(c.wall); }
      else { ctx.strokeStyle = C.cren; ctx.lineWidth = 0.05 * T; ctx.setLineDash([0.03 * T, 0.024 * T]); ctx.lineDashOffset = -0.012 * T; ctx.stroke(c.wall);
      ctx.strokeStyle = C.crenL; ctx.lineWidth = 0.006 * T; ctx.stroke(c.wall); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
    }
  }
  ctx.lineCap = 'round';
  // tile seam
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, T - 2, T - 2);
  ctx.strokeStyle = 'rgba(30,60,50,.10)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, T - 1, T - 1);
  ctx.restore();
}
const groundCache = new Map();
function ground(t) {
  const key = THEME + '|' + t.x + ',' + t.y + '|' + t.id + t.r;
  let c = groundCache.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = T; drawGround(c.getContext('2d'), t.id, t.r, t.x, t.y);
  groundCache.set(key, c); return c;
}
/* ---------- sprites ---------- */
const _FLORA_OLD = [['tree-pink', .38], ['tree-teal', .38], ['tree-lilac', .38], ['tree-yellow', .36], ['bush-pink', .17], ['bush-blue', .16], ['flowers', .15], ['bells', .15], ['shroom-red', .16], ['shroom-pink', .15], ['shroom-orange', .14], ['rocks', .13]];
const spriteCache = new Map();
// Decorations belong to the physical tile: generated once in the unrotated frame (seeded by tile id + its
// draw number n), then rotated with the tile — so turning or moving a tile never reshuffles its trees.
function sprites(t) {
  const n = t.n == null ? 0 : t.n, r = t.r || 0;
  const key = THEME + '|' + t.id + '|' + n + '|' + r; let L = spriteCache.get(key); if (L) return L;
  const base = baseSprites(t.id, n);
  const rot = (x, y) => { for (let i = 0; i < r; i++) [x, y] = [T - y, x]; return [x, y]; };
  L = base.map(s0 => { if (s0.n === 'cloister' || s0.n === 'well' || s0.n === 'cathedral') return Object.assign({}, s0); const [x, y] = rot(s0.x, s0.y - s0.h * 0.12); return Object.assign({}, s0, { x, y: y + s0.h * 0.12 }); });
  spriteCache.set(key, L); return L;
}
function baseSprites(id, n) {
  const t = { id, r: 0 };
  const g = geom(t.id, 0); let h0 = 0; for (const ch of id) h0 = (h0 * 31 + ch.charCodeAt(0)) | 0; const rnd = E.rng((h0 ^ (n * 2654435761)) >>> 0 || 7); let L = [];
  const pick = a => a[Math.floor(rnd() * a.length)];
  sx.setTransform(1, 0, 0, 1, 0, 0);
  // city buildings
  for (const c of g.cities) {
    // a town, not a pattern: one landmark per city piece, smaller houses around it, little gardens between
    const TB = TH(), pts = [], gx = 0.128 * T, gy = 0.098 * T, an = g.anchors[c.i];
    for (let row = 0, y = 0.13 * T; y < 1.0 * T; y += gy, row++) {
      for (let x = (row % 2 ? 0.07 : 0.155) * T; x < 0.97 * T; x += gx) {
        const p = [x + (rnd() - 0.5) * 0.06 * T, y + (rnd() - 0.5) * 0.05 * T];
        if (p[1] > 0.99 * T || !sx.isPointInPath(c.fill, p[0], p[1] - 0.02 * T)) continue;
        if (c.wall) { sx.lineWidth = 0.16 * T; if (sx.isPointInStroke(c.wall, p[0], p[1])) continue; }
        if (c.cat && Math.hypot(p[0] - T / 2, (p[1] - T * 0.58) * 1.3) < 0.27 * T) continue;
        if (Math.hypot(an[0] - p[0], an[1] - p[1]) < 0.085 * T) continue;
        pts.push(p);
      }
    }
    // landmark = point closest to the city's own centre
    let focal = -1;
    if (!c.cat && pts.length) { const cx = c.sides.length === 4 ? [T / 2, T / 2] : an; let bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - cx[0], p[1] - cx[1] - 0.06 * T); if (d < bd) { bd = d; focal = i; } }); }
    const placed = [];
    const pickNear = (p, list) => { const near = placed.filter(q => Math.hypot(q.x - p[0], q.y - p[1]) < 0.2 * T).map(q => q.bi); const ok = list.filter(i => !near.includes(i)); const L2 = ok.length ? ok : list; return L2[Math.floor(rnd() * L2.length)]; };
    pts.forEach((p, i) => {
      let bi, sc;
      if (i === focal) { bi = TB.big[Math.floor(rnd() * TB.big.length)]; sc = 0.95 + rnd() * 0.08; }
      else { const r0 = rnd(); const FL = TB.flora;
        if (r0 < 0.12 && pts.length > 3) { const trees = FL.map((f, k) => f[1] ? k : -1).filter(k => k >= 0); const fk = trees[Math.floor(rnd() * trees.length)]; L.push({ n: 'f' + fk, x: p[0], y: p[1], h: FL[fk][0] * T * 0.62, flip: rnd() < 0.5 }); return; }
        if (r0 < 0.3 && pts.length > 3) { const small = FL.map((f, k) => f[1] ? -1 : k).filter(k => k >= 0); const fk = small[Math.floor(rnd() * small.length)]; L.push({ n: 'f' + fk, x: p[0], y: p[1], h: FL[fk][0] * T * 0.8, flip: rnd() < 0.5 }); return; }
        if (r0 < 0.5) { bi = pickNear(p, TB.mid); sc = 0.62 + rnd() * 0.1; }
        else { bi = pickNear(p, TB.small); sc = 0.52 + rnd() * 0.12; } }
      placed.push({ bi, x: p[0], y: p[1] });
      L.push({ n: 'b' + bi, x: p[0], y: p[1], h: TB.build[bi] * T * sc, flip: rnd() < 0.35 });
    });
    if (c.cat) L.push({ n: 'cathedral', x: T / 2, y: T * 0.62, h: TH().lm.cathedral * T });
    if (c.sh) { // shield banner at a free point
      let p = null; for (let k = 0; k < 40 && !p; k++) { const q = [0.12 * T + rnd() * 0.76 * T, 0.12 * T + rnd() * 0.76 * T]; if (sx.isPointInPath(c.fill, q[0], q[1]) && !L.some(s => s.n === 'shield' && Math.hypot(s.x - q[0], s.y - q[1]) < 0.12 * T)) { sx.lineWidth = 0.14 * T; if (!c.wall || !sx.isPointInStroke(c.wall, q[0], q[1])) p = q; } }
      if (p) L.push({ n: 'shield', x: p[0], y: p[1], h: 0.17 * T });
    }
  }
  const LM = TH().lm;
  if (g.cl) L.push({ n: 'cloister', x: T / 2, y: T * 0.66, h: LM.cloister * T });
  if (g.well) L.push({ n: 'well', x: T / 2, y: T * 0.6, h: LM.well * T });
  if (g.inn) { const a = g.inn.anchor; let best = null; for (const dd of [[0.17, 0.2], [-0.17, 0.2], [0.2, -0.05], [-0.2, -0.05], [0, 0.24]]) { const p = [a[0] + dd[0] * T, a[1] + dd[1] * T]; if (p[0] < 0.12 * T || p[0] > 0.88 * T || p[1] < 0.3 * T || p[1] > 0.98 * T) continue; if (!blocked(g, [p[0], p[1] - 0.04 * T], 0.02 * T)) { best = p; break; } } if (!best) best = [a[0] + 0.18 * T, a[1] + 0.2 * T]; L.push({ n: 'inn', x: best[0], y: best[1], h: LM.inn * T }); }
  // flora
  const occupied = L.map(s => [s.x, s.y]);
  const want = 3 + Math.floor(rnd() * 3) - (g.cities.length ? 1 : 0);
  let placed = 0, trees = 0;
  for (let k = 0; k < 90 && placed < want; k++) {
    const p = [0.08 * T + rnd() * 0.84 * T, 0.1 * T + rnd() * 0.86 * T];
    if (blocked(g, p, 0.05 * T)) continue;
    if (occupied.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.15 * T)) continue;
    if (Object.values(g.anchors).some(a => Math.hypot(a[0] - p[0], a[1] - p[1]) < 0.11 * T)) continue;
    const FL = TH().flora; let fi = Math.floor(rnd() * FL.length); if (FL[fi][1]) { if (trees >= 2) { const small = FL.map((f, i) => f[1] ? -1 : i).filter(i => i >= 0); fi = small[Math.floor(rnd() * small.length)]; } else trees++; }
    const f = ['f' + fi, FL[fi][0]];
    L.push({ n: f[0], x: p[0], y: p[1], h: f[1] * T * (0.85 + rnd() * 0.3), flip: rnd() < 0.5 }); occupied.push(p); placed++;
  }
  return L;
}
function drawShield(ctx, x, y, h) {
  const w = h * 0.8; ctx.save(); ctx.translate(x, y - h);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h * 0.5); ctx.quadraticCurveTo(w, h * 0.85, w / 2, h); ctx.quadraticCurveTo(0, h * 0.85, 0, h * 0.5); ctx.closePath();
  ctx.translate(-w / 2, 0); ctx.restore(); ctx.save(); ctx.translate(x - w / 2, y - h);
  const path = new Path2D(`M0 0H${w}V${h * 0.5}Q${w} ${h * 0.85} ${w / 2} ${h}Q0 ${h * 0.85} 0 ${h * 0.5}Z`);
  ctx.fillStyle = 'rgba(70,40,120,.3)'; ctx.translate(2, 3); ctx.fill(path); ctx.translate(-2, -3);
  const SC = TH().c.shield; ctx.fillStyle = SC[0]; ctx.fill(path); ctx.lineWidth = Math.max(2, h * 0.09); ctx.strokeStyle = SC[1]; ctx.stroke(path);
  ctx.fillStyle = SC[2]; ctx.beginPath(); const cx = w / 2, cy = h * 0.45, R = h * 0.22; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } ctx.fill();
  ctx.restore();
}
// meeples get a soft white rim + shadow so they read clearly on any tile
function outlined(im) {
  if (im._ol) return im._ol; const pad = Math.max(3, Math.round(im.height * 0.035)), c = document.createElement('canvas'); c.width = im.width + pad * 2; c.height = im.height + pad * 2; const x = c.getContext('2d');
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.drawImage(im, pad + Math.cos(a) * pad, pad + Math.sin(a) * pad); }
  x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; x.drawImage(im, pad, pad);
  return (im._ol = { c, pad });
}
function drawSprite(ctx, s, x, y, scale, alpha) {
  const h = s.h * scale;
  if (s.n === 'shield') return drawShield(ctx, x, y, h);
  const im = IMG[THEME + '/' + s.n] || IMG[s.n]; if (!im) return;
  const w = h * im.width / im.height;
  if (s.meeple || /^m-/.test(s.n)) { const o = outlined(im), k = h / im.height, W = o.c.width * k, H = o.c.height * k;
    ctx.save(); if (alpha != null) ctx.globalAlpha = alpha; ctx.shadowColor = 'rgba(25,20,45,.45)'; ctx.shadowBlur = Math.max(3, h * 0.08); ctx.shadowOffsetY = Math.max(1, h * 0.03);
    if (s.flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(o.c, -W / 2, y - h - o.pad * k, W, H); } else ctx.drawImage(o.c, x - W / 2, y - h - o.pad * k, W, H);
    ctx.restore(); return; }
  ctx.save(); if (alpha != null) ctx.globalAlpha = alpha;
  if (s.flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(im, -w / 2, y - h, w, h); }
  else ctx.drawImage(im, x - w / 2, y - h, w, h);
  ctx.restore();
}
function drawShadow(ctx, s, x, y, scale) {
  const h = s.h * scale, im = IMG[THEME + '/' + s.n] || IMG[s.n]; const w = im ? h * im.width / im.height : h * 0.8;
  ctx.beginPath(); ctx.ellipse(x + w * 0.06, y - h * 0.01, w * 0.42, Math.max(2, w * 0.13), 0, 0, 7); ctx.fill();
}
const MEEPLE = { blue: 'm-blue', red: 'm-red', green: 'm-green', yellow: 'm-yellow', purple: 'm-purple' };
function meepleSprite(t, color, big) {
  const g = geom(t.id, t.r); const a = g.anchors[t.m.f]; const field = E.DEFS[t.id].f[t.m.f].t === 'field';
  return { n: MEEPLE[color], x: a[0], y: a[1] + 0.06 * T, h: (big ? 0.48 : 0.36) * T, meeple: true, lie: field };
}
const api = { THEMES, setTheme, get theme() { return THEME; }, T, load, IMG, geom, ground, drawGround, sprites, drawSprite, drawShadow, drawShield, meepleSprite, MEEPLE, groundCache, spriteCache };
root.Render = api;
})(this);
