/* Fableway — background music. Sampled instruments (FluidR3 GM soundfont, CC BY 3.0) arranged per theme.
   Music.start(ctx, out, theme) · Music.setTheme(theme) · Music.stop() */
(function (root) {
'use strict';
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const SAMPLED = ['C', 'Eb', 'Gb', 'A'];
const nm = s => { const m = /^([A-G]b?)(\d)$/.exec(s); return NAMES.indexOf(m[1]) + 12 * (+m[2] + 1); };
const INST = {
  music_box: [5, 6], orchestral_harp: [3, 5], string_ensemble_1: [3, 4], flute: [4, 6], pizzicato_strings: [3, 4],
  dulcimer: [3, 5], acoustic_guitar_nylon: [3, 4], recorder: [5, 6], cello: [2, 3],
  koto: [3, 5], shakuhachi: [4, 5], taiko_drum: null, woodblock: null,
};
const EXTRA = { taiko_drum: ['C2', 'Gb2', 'C3'], woodblock: ['C5'] };
const THEME_INST = {
  fantasy: ['music_box', 'orchestral_harp', 'string_ensemble_1', 'flute', 'pizzicato_strings'],
  medieval: ['dulcimer', 'acoustic_guitar_nylon', 'recorder', 'cello', 'taiko_drum'],
  korean: ['koto', 'shakuhachi', 'cello', 'taiko_drum', 'woodblock'],
};
const M = { ctx: null, out: null, rev: null, bus: null, theme: 'fantasy', buf: {}, loading: {}, base: 'assets/sound/', t: 0, bar: 0, timer: 0, on: false, gen: 0 };
function notesOf(inst) { if (EXTRA[inst]) return EXTRA[inst]; const [a, b] = INST[inst]; const out = []; for (let o = a; o <= b; o++) for (const n of SAMPLED) out.push(n + o); return out; }
function loadInst(inst) {
  if (M.loading[inst]) return M.loading[inst];
  M.buf[inst] = {};
  M.loading[inst] = Promise.all(notesOf(inst).map(n => fetch(M.base + inst + '/' + n + '.mp3').then(r => r.arrayBuffer()).then(a => M.ctx.decodeAudioData(a)).then(b => { M.buf[inst][nm(n)] = b; }).catch(() => {})));
  return M.loading[inst];
}
function setup(ctx, out) {
  M.ctx = ctx; M.out = out;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.connect(out);
  M.bus = ctx.createGain(); M.bus.gain.value = 2.6; M.bus.connect(comp);
  const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * (i < 400 ? i / 400 : 1); }
  M.rev = ctx.createConvolver(); M.rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.42; M.rev.connect(rg); rg.connect(comp);
}
// play one note: opts {vel, dur, pan, rev, attack, release, bend (semitones at end), push (start this many semis below), vib (depth in semis), vibDelay, rate}
function play(inst, midi, t, o) {
  const b = M.buf[inst]; if (!b) return; o = o || {};
  let best = null, bd = 99; for (const k in b) { const d = Math.abs(midi - k); if (d < bd) { bd = d; best = +k; } } if (best == null) return;
  const c = M.ctx, src = c.createBufferSource(); src.buffer = b[best];
  const rate = Math.pow(2, (midi - best) / 12), dur = o.dur || 1;
  if (o.push) { src.playbackRate.setValueAtTime(rate * Math.pow(2, -o.push / 12), t); src.playbackRate.exponentialRampToValueAtTime(rate, t + Math.min(0.18, dur * 0.4)); } else src.playbackRate.setValueAtTime(rate, t);
  if (o.bend) { src.playbackRate.setValueAtTime(rate, t + dur * 0.55); src.playbackRate.exponentialRampToValueAtTime(rate * Math.pow(2, o.bend / 12), t + dur * 0.92); }
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vibHz || 5.3; const d0 = t + dur * (o.vibDelay == null ? 0.35 : o.vibDelay);
    lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, d0); lg.gain.linearRampToValueAtTime(rate * (Math.pow(2, o.vib / 12) - 1), t + dur * 0.95); l.connect(lg); lg.connect(src.playbackRate); l.start(t); l.stop(t + dur + 2); }
  const g = c.createGain(), v = o.vel == null ? 0.5 : o.vel, a = o.attack || 0.005, rel = o.release == null ? 0.4 : o.release;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); if (o.sustain) { g.gain.setValueAtTime(v, t + dur); } g.gain.setTargetAtTime(0, t + dur, rel / 3);
  const p = c.createStereoPanner(); p.pan.value = o.pan || 0;
  src.connect(g); g.connect(p); p.connect(M.bus);
  if (o.rev !== 0) { const s = c.createGain(); s.gain.value = o.rev == null ? 0.5 : o.rev; p.connect(s); s.connect(M.rev); }
  src.start(t); src.stop(t + dur + rel + 1.5);
}
const N = s => nm(s);
/* ---------------- compositions ---------------- */
// each theme: {beat, barBeats, bars: n, render(barIndex, t0, beat)}
const chord = (root, q) => q === 'm' ? [root, root + 3, root + 7] : [root, root + 4, root + 7];
const FAN = {
  beat: 0.62, barBeats: 3,
  A: { ch: [['C4', ''], ['A3', 'm'], ['F3', ''], ['G3', ''], ['C4', ''], ['E3', 'm'], ['F3', ''], ['C4', '']],
    mel: [[['E5', 1], ['G5', 1], ['C6', 1]], [['B5', 1.5], ['A5', .5], ['E5', 1]], [['F5', 1], ['A5', 1], ['C6', 1]], [['B5', 2], ['G5', 1]],
      [['E5', 1], ['G5', 1], ['E6', 1]], [['D6', 1], ['B5', 1], ['G5', 1]], [['A5', 1], ['F5', .5], ['A5', .5], ['B5', 1]], [['C6', 3]]] },
  B: { ch: [['A3', 'm'], ['F3', ''], ['C4', ''], ['G3', ''], ['A3', 'm'], ['F3', ''], ['G3', ''], ['C4', '']],
    mel: [[['C6', 2], ['B5', 1]], [['A5', 3]], [['G5', 2], ['E5', 1]], [['D5', 3]], [['E5', 1], ['A5', 1], ['C6', 1]], [['F6', 2], ['E6', 1]], [['D6', 1.5], ['C6', .5], ['B5', 1]], [['C6', 3]]] },
  render(bar, t0, b) {
    const sec = Math.floor(bar / 8) % 4, i = bar % 8, S = sec === 1 || sec === 3 ? this.B : this.A, [rs, q] = S.ch[i], r = N(rs), ch = chord(r, q);
    // strings pad
    ch.forEach((n, k) => play('string_ensemble_1', n + 12 * (k === 0 ? 0 : 0), t0, { dur: b * 3, vel: 0.11, attack: 0.5, release: 1.2, pan: -0.3 + k * 0.3, sustain: 1, rev: 0.6 }));
    // pizz bass
    play('pizzicato_strings', r - 12, t0, { dur: 0.6, vel: 0.42, pan: -0.15, rev: 0.3 });
    if (sec >= 2) play('pizzicato_strings', r - 5, t0 + 2 * b, { dur: 0.5, vel: 0.28, pan: -0.15, rev: 0.3 });
    // harp arpeggio (eighths)
    const arp = [ch[0], ch[1], ch[2], ch[0] + 12, ch[2], ch[1]];
    arp.forEach((n, k) => play('orchestral_harp', n + 12, t0 + k * b / 2, { dur: 1.4, vel: 0.2 + (k === 0 ? 0.08 : 0), pan: 0.35, rev: 0.55 }));
    // melody: music box (A) / flute (B) with music box sparkle
    let e = 0; for (const [n, d] of S.mel[i]) {
      if (S === this.A) { play('music_box', N(n), t0 + e * b, { dur: d * b + 0.6, vel: 0.5, pan: 0.1, rev: 0.6 }); if (sec === 2) play('flute', N(n) - 12, t0 + e * b, { dur: d * b, vel: 0.16, attack: 0.08, sustain: 1, release: 0.3, pan: -0.25, vib: 0.15 }); }
      else { play('flute', N(n), t0 + e * b, { dur: d * b * 0.98, vel: 0.3, attack: 0.07, sustain: 1, release: 0.35, pan: -0.2, vib: 0.18, vibDelay: 0.3 }); if (d >= 2) play('music_box', N(n) + 12, t0 + e * b, { dur: 1.5, vel: 0.18, pan: 0.4 }); }
      e += d;
    }
  },
};
const MED = {
  beat: 0.27, barBeats: 6, // eighth notes, 6/8
  ch: [['D3', 'm'], ['C3', ''], ['D3', 'm'], ['A2', 'm'], ['D3', 'm'], ['C3', ''], ['G2', ''], ['D3', 'm']],
  A: [[['D5', 2], ['E5', 1], ['F5', 2], ['G5', 1]], [['E5', 2], ['C5', 1], ['E5', 2], ['G5', 1]], [['A5', 3], ['G5', 2], ['F5', 1]], [['E5', 4], ['D5', 1], ['E5', 1]],
    [['F5', 2], ['G5', 1], ['A5', 2], ['B5', 1]], [['C6', 2], ['B5', 1], ['A5', 2], ['G5', 1]], [['B5', 2], ['A5', 1], ['G5', 2], ['E5', 1]], [['D5', 6]]],
  B: [[['A5', 3], ['F5', 3]], [['G5', 3], ['E5', 3]], [['F5', 2], ['E5', 1], ['D5', 3]], [['C5', 3], ['E5', 3]], [['A5', 2], ['B5', 1], ['C6', 3]], [['G5', 3], ['E5', 3]], [['D5', 2], ['G5', 1], ['B5', 3]], [['A5', 6]]],
  render(bar, t0, b) {
    const sec = Math.floor(bar / 8) % 4, i = bar % 8, [rs, q] = this.ch[i], r = N(rs), ch = chord(r, q);
    if (i % 2 === 0) { play('cello', N('D2'), t0, { dur: b * 12, vel: 0.2, attack: 0.6, sustain: 1, release: 1, pan: -0.3, rev: 0.5 }); play('cello', N('A2'), t0, { dur: b * 12, vel: 0.12, attack: 0.8, sustain: 1, release: 1, pan: 0.3, rev: 0.5 }); }
    // lute: broken chord
    const pat = [ch[0], ch[2], ch[0] + 12, ch[2], ch[1] + 12, ch[2]];
    pat.forEach((n, k) => play('acoustic_guitar_nylon', n, t0 + k * b, { dur: 0.9, vel: k === 0 ? 0.42 : 0.28, pan: -0.35, rev: 0.4 }));
    // frame drum
    play('taiko_drum', N('C3'), t0, { dur: 0.6, vel: 0.22, pan: 0.1, rev: 0.3 }); play('taiko_drum', N('Gb2'), t0 + 3 * b, { dur: 0.5, vel: 0.14, pan: 0.1, rev: 0.3 });
    if (sec >= 1) play('taiko_drum', N('C3') + 7, t0 + 5 * b, { dur: 0.3, vel: 0.08, pan: 0.2, rev: 0.2 });
    // melody: dulcimer (A) ; recorder (B) ; both in last section
    const A = this.A[i], B = this.B[i];
    if (sec !== 1) { let e = 0; for (const [n, d] of A) { play('dulcimer', N(n), t0 + e * b, { dur: d * b + 0.5, vel: 0.42, pan: 0.25, rev: 0.45 }); if (d >= 2) play('dulcimer', N(n), t0 + e * b + b / 2, { dur: 0.4, vel: 0.12, pan: 0.25 }); e += d; } }
    if (sec === 1 || sec === 3) { let e = 0; for (const [n, d] of B) { play('recorder', N(n) + (sec === 3 ? 0 : 0), t0 + e * b, { dur: d * b * 0.96, vel: sec === 3 ? 0.18 : 0.3, attack: 0.05, sustain: 1, release: 0.25, pan: -0.1, vib: 0.12, vibDelay: 0.4, rev: 0.5 }); e += d; } }
  },
};
/* 조선: 굿거리 장단 (12/8) · 계면조 on A · 가야금(koto) & 대금(shakuhachi) with 시김새
   v = 농현 (vibrato that swells), b = 꺾는음 (bend down at end), u = 미는음 (push up into the note) */
const KPHR = [
  ['dg', [['E5', 6, 'v'], ['D5', 3, 'b'], ['A4', 3, '']]],
  ['gy', [['A4', 1, ''], ['C5', 1, ''], ['D5', 1, ''], ['E5', 3, 'v'], ['D5', 2, 'u'], ['C5', 1, ''], ['A4', 3, 'v']]],
  ['dg', [['A4', 2, 'u'], ['C5', 1, ''], ['D5', 3, 'v'], ['E5', 2, 'u'], ['G5', 1, ''], ['E5', 3, 'v']]],
  ['dg', [['D5', 3, 'b'], ['C5', 3, ''], ['A4', 6, 'v']]],
  ['gy', [['E5', 1, ''], ['E5', 1, ''], ['D5', 1, ''], ['C5', 3, 'v'], ['D5', 1, ''], ['C5', 1, ''], ['A4', 1, ''], ['G4', 3, 'v']]],
  ['dg', [['A4', 6, 'v'], ['C5', 3, 'u'], ['A4', 3, 'b']]],
  ['gy', [['A4', 2, ''], ['E5', 1, ''], ['D5', 2, 'v'], ['C5', 1, ''], ['A4', 3, 'u'], ['C5', 1, ''], ['A4', 2, 'v']]],
  ['dg', [['E5', 3, 'u'], ['G5', 3, 'v'], ['E5', 3, 'b'], ['D5', 3, '']]],
  ['dg', [['C5', 3, 'v'], ['A4', 3, ''], ['C5', 2, 'u'], ['D5', 1, ''], ['A4', 3, 'v']]],
];
const KJANG = [[0, 'dung'], [2, 'gideok'], [3, 'kung'], [5, 'roll'], [6, 'kung'], [8, 'gideok'], [9, 'kung'], [11, 'roll']];
const KOR = {
  beat: 0.23, barBeats: 12,
  render(bar, t0, b) {
    // 장구
    for (const [e, k] of KJANG) {
      const t = t0 + e * b;
      const kung = v => play('taiko_drum', N('C2') + 5, t, { dur: 0.5, vel: v, pan: -0.15, rev: 0.25 });
      const deok = (tt, v) => play('woodblock', N('C5') - 7, tt, { dur: 0.12, vel: v, pan: 0.2, rev: 0.25 });
      if (k === 'dung') { kung(0.32); deok(t, 0.24); } else if (k === 'kung') kung(0.22); else if (k === 'gideok') { deok(t - 0.07, 0.09); deok(t, 0.2); } else if (k === 'roll') for (let q = 0; q < 4; q++) deok(t + q * b / 4, 0.06 + q * 0.02);
    }
    // 저음 (아쟁 느낌의 첼로)
    if (bar % 2 === 0) play('cello', N('A2'), t0, { dur: b * 24, vel: 0.17, attack: 0.9, sustain: 1, release: 1.4, vib: 0.2, vibDelay: 0.3, vibHz: 4.6, pan: -0.25, rev: 0.55 });
    else play('cello', N('E3'), t0 + 6 * b, { dur: b * 6, vel: 0.11, attack: 0.5, sustain: 1, release: 1, vib: 0.25, vibDelay: 0.2, vibHz: 4.6, pan: -0.25, rev: 0.55 });
    const [inst, notes] = KPHR[bar % KPHR.length];
    let e = 0;
    for (const [n, len, orn] of notes) {
      const t = t0 + e * b, dur = len * b, o = { dur, pan: inst === 'dg' ? 0.2 : -0.1, rev: 0.55 };
      if (orn === 'v') { o.vib = inst === 'dg' ? 0.55 : 0.8; o.vibDelay = inst === 'dg' ? 0.25 : 0.15; o.vibHz = inst === 'dg' ? 5 : 6; }
      if (orn === 'b') o.bend = -2; if (orn === 'u') o.push = 2;
      if (inst === 'dg') play('shakuhachi', N(n), t, Object.assign(o, { vel: 0.4, attack: 0.09, sustain: 1, release: 0.35 }));
      else play('koto', N(n), t, Object.assign(o, { vel: 0.55, dur: Math.max(dur, 0.9), release: 0.6 }));
      e += len;
    }
    // 가야금 accompaniment under 대금 phrases
    if (inst === 'dg') [[0, 'A3'], [3, 'E4'], [6, 'A3'], [8, 'C4'], [9, 'E4']].forEach(([q, n]) => play('koto', N(n), t0 + q * b, { dur: 1.2, vel: 0.22, pan: -0.35, rev: 0.5 }));
  },
};
const SONGS = { fantasy: FAN, medieval: MED, korean: KOR };
function tick() {
  if (!M.on) return; const c = M.ctx, S = SONGS[M.theme];
  if (M.t < c.currentTime) M.t = c.currentTime + 0.1;
  while (M.t < c.currentTime + 1.5) { const barLen = S.beat * S.barBeats; try { S.render(M.bar, M.t, S.beat); } catch (e) {} M.t += barLen; M.bar++; }
}
async function start(ctx, out, theme, base) {
  if (!M.ctx) setup(ctx, out); if (base) M.base = base;
  M.on = true; await setTheme(theme || M.theme);
  if (!M.timer) M.timer = setInterval(tick, 250);
}
async function setTheme(theme) {
  if (!SONGS[theme]) theme = 'fantasy'; const gen = ++M.gen;
  if (!M.ctx) { M.theme = theme; return; }
  await Promise.all(THEME_INST[theme].map(loadInst)); if (gen !== M.gen) return;
  M.theme = theme; M.bar = 0; M.t = M.ctx.currentTime + 0.2;
}
function stop() { M.on = false; clearInterval(M.timer); M.timer = 0; }
async function renderOffline(theme, seconds) {
  const sr = 44100, ctx = new OfflineAudioContext(2, sr * seconds, sr); const saved = Object.assign({}, M);
  M.ctx = null; M.buf = {}; M.loading = {}; setup(ctx, ctx.destination); M.theme = theme;
  await Promise.all(THEME_INST[theme].map(loadInst));
  const S = SONGS[theme], barLen = S.beat * S.barBeats; let t = 0.1, bar = 0; while (t < seconds - 1) { S.render(bar++, t, S.beat); t += barLen; }
  const out = await ctx.startRendering(); Object.assign(M, saved); return out;
}
root.Music = { start, setTheme, stop, M, renderOffline };
})(this);
