/* Tilevale — background music. Sampled instruments (FluidR3 GM soundfont, CC BY 3.0) arranged per theme.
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
  medieval: ['dulcimer', 'acoustic_guitar_nylon', 'recorder', 'cello', 'taiko_drum', 'string_ensemble_1'],
  korean: ['koto', 'shakuhachi', 'string_ensemble_1'],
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
  newChannel();
}
const TGAIN = { fantasy: 1, medieval: 1, korean: 1 };
function newChannel(theme) { const c = M.ctx, dry = c.createGain(), wet = c.createGain(); dry.gain.value = wet.gain.value = TGAIN[theme || M.theme] || 1; dry.connect(M.bus); wet.connect(M.rev); M.cur = { dry, wet }; return M.cur; }
function fadeOut(ch) { if (!ch) return; const t = M.ctx.currentTime; for (const g of [ch.dry, ch.wet]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.35); } setTimeout(() => { try { ch.dry.disconnect(); ch.wet.disconnect(); } catch (e) {} }, 1200); }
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
  src.connect(g); g.connect(p); p.connect(M.cur.dry);
  if (o.rev !== 0) { const s = c.createGain(); s.gain.value = o.rev == null ? 0.5 : o.rev; p.connect(s); s.connect(M.cur.wet); }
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
  beat: 0.31, barBeats: 6, // eighth notes, 6/8
  ch: [['D3', 'm'], ['C3', ''], ['D3', 'm'], ['A2', 'm'], ['D3', 'm'], ['C3', ''], ['G2', ''], ['D3', 'm']],
  A: [[['D5', 2], ['E5', 1], ['F5', 2], ['G5', 1]], [['E5', 2], ['C5', 1], ['E5', 2], ['G5', 1]], [['A5', 3], ['G5', 2], ['F5', 1]], [['E5', 4], ['D5', 1], ['E5', 1]],
    [['F5', 2], ['G5', 1], ['A5', 2], ['B5', 1]], [['C6', 2], ['B5', 1], ['A5', 2], ['G5', 1]], [['B5', 2], ['A5', 1], ['G5', 2], ['E5', 1]], [['D5', 6]]],
  B: [[['A5', 3], ['F5', 3]], [['G5', 3], ['E5', 3]], [['F5', 2], ['E5', 1], ['D5', 3]], [['C5', 3], ['E5', 3]], [['A5', 2], ['B5', 1], ['C6', 3]], [['G5', 3], ['E5', 3]], [['D5', 2], ['G5', 1], ['B5', 3]], [['A5', 6]]],
  render(bar, t0, b) {
    const sec = Math.floor(bar / 8) % 4, i = bar % 8, [rs, q] = this.ch[i], r = N(rs), ch = chord(r, q);
    if (i % 2 === 0) { play('cello', N('D2'), t0, { dur: b * 12, vel: 0.13, attack: 0.6, sustain: 1, release: 1, pan: -0.3, rev: 0.5 }); play('cello', N('A2'), t0, { dur: b * 12, vel: 0.08, attack: 0.8, sustain: 1, release: 1, pan: 0.3, rev: 0.5 }); }
    // warm strings under everything
    ch.forEach((n, k) => play('string_ensemble_1', n + 12, t0, { dur: b * 6.1, vel: 0.07 - k * 0.01, attack: 0.7, release: 1.4, sustain: 1, pan: -0.25 + k * 0.25, rev: 0.7 }));
    // lute: broken chord
    const pat = [ch[0], ch[2], ch[0] + 12, ch[2], ch[1] + 12, ch[2]];
    pat.forEach((n, k) => play('acoustic_guitar_nylon', n, t0 + k * b, { dur: 1.1, vel: k === 0 ? 0.3 : 0.17, pan: -0.35, rev: 0.5 }));
    // frame drum
    if (sec >= 1) play('taiko_drum', N('C3'), t0, { dur: 0.6, vel: 0.1, pan: 0.1, rev: 0.4 });
    // melody: dulcimer (A) ; recorder (B) ; both in last section
    const A = this.A[i], B = this.B[i];
    if (sec !== 1) { let e = 0; for (const [n, d] of A) { play('dulcimer', N(n), t0 + e * b, { dur: d * b + 0.7, vel: 0.3, pan: 0.25, rev: 0.6 }); e += d; } }
    if (sec === 1 || sec === 3) { let e = 0; for (const [n, d] of B) { play('recorder', N(n) + (sec === 3 ? 0 : 0), t0 + e * b, { dur: d * b * 0.96, vel: sec === 3 ? 0.18 : 0.3, attack: 0.05, sustain: 1, release: 0.25, pan: -0.1, vib: 0.12, vibDelay: 0.4, rev: 0.5 }); e += d; } }
  },
};
/* ================= 조선 =================
   No Western samples: 가야금 & 거문고 are plucked-string models (Karplus–Strong), 해금 is a bowed model,
   장구 is synthesized. The ensemble plays heterophony on one 계면조 line over 굿거리 장단 (12/8).
   계면조 on A: 라(A) stable · 미(E) 떠는음 (wide shake) · 도(C) 꺾는음 (bends down to 시). */
const KS = {};
function ksBuffer(kind, midi) {
  const key = kind + midi; if (KS[key]) return KS[key];
  const c = M.ctx, sr = c.sampleRate, f = 440 * Math.pow(2, (midi - 69) / 12);
  const geo = kind === 'geo', T60 = geo ? 2.6 : 2.0 - Math.min(0.9, (midi - 57) * 0.03), dur = T60 + 0.4;
  const len = Math.floor(sr * dur), out = new Float32Array(len);
  const D = sr / f - 0.5, N = Math.floor(D), fr = D - N, C = (1 - fr) / (1 + fr);
  const rho = Math.pow(10, -3 / (T60 * f)), buf = new Float32Array(N + 2);
  // excitation: silk (soft, low-passed) for 가야금; hard 술대 strike for 거문고
  let lp = 0; const a = geo ? 0.32 : 0.45; const pos = Math.max(2, Math.floor(N * (geo ? 0.12 : 0.22)));
  const ex = new Float32Array(N + 2); for (let i = 0; i < N + 2; i++) { lp += a * ((Math.random() * 2 - 1) - lp); ex[i] = lp; }
  for (let i = N + 1; i >= pos; i--) ex[i] -= ex[i - pos] * 0.7; // pluck position comb
  for (let i = 0; i < N + 2; i++) buf[i] = ex[i];
  let idx = 0, prev = 0, apx = 0, apy = 0;
  for (let n = 0; n < len; n++) {
    const y0 = buf[idx], y1 = buf[(idx + 1) % (N + 1)];
    const avg = 0.5 * (y0 + y1) * rho;
    const ap = C * avg + apx - C * apy; apx = avg; apy = ap; // fractional delay
    out[n] = y0; buf[idx] = ap; idx = (idx + 1) % (N + 1);
  }
  if (geo) {
    for (let n = 0; n < len; n++) out[n] = Math.tanh(out[n] * 1.1) / 0.9; }
  // gentle body: one-pole lowpass for warmth
  let z = 0; const k = geo ? 0.12 : 0.5; for (let pass = 0; pass < (geo ? 3 : 1); pass++) { z = 0; for (let n = 0; n < len; n++) { z += k * (out[n] - z); out[n] = z; } }
  let pk = 0; for (let n = 0; n < len; n++) pk = Math.max(pk, Math.abs(out[n])); const g = 0.9 / (pk || 1);
  const ab = c.createBuffer(1, len, sr); const d = ab.getChannelData(0); for (let n = 0; n < len; n++) d[n] = out[n] * g * Math.min(1, n / (geo ? 260 : 40));
  return (KS[key] = ab);
}
function pluck(kind, midi, t, o) {
  o = o || {}; const c = M.ctx, src = c.createBufferSource(); src.buffer = ksBuffer(kind, midi); const dur = o.dur || 1;
  src.playbackRate.setValueAtTime(o.push ? Math.pow(2, -o.push / 12) : 1, t); if (o.push) src.playbackRate.exponentialRampToValueAtTime(1, t + 0.16);
  if (o.bend) { src.playbackRate.setValueAtTime(1, t + dur * 0.45); src.playbackRate.exponentialRampToValueAtTime(Math.pow(2, o.bend / 12), t + dur * 0.85); }
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vibHz || 5.5; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + 0.12); lg.gain.linearRampToValueAtTime(Math.pow(2, o.vib / 12) - 1, t + Math.max(0.3, dur * 0.8)); l.connect(lg); lg.connect(src.playbackRate); l.start(t); l.stop(t + 4); }
  const g = c.createGain(); g.gain.setValueAtTime(o.vel == null ? 0.5 : o.vel, t); if (o.damp) g.gain.setTargetAtTime(0, t + o.damp, 0.08);
  const p = c.createStereoPanner(); p.pan.value = o.pan || 0; src.connect(g); g.connect(p); p.connect(M.cur.dry);
  const w = c.createGain(); w.gain.value = o.rev == null ? 0.22 : o.rev; p.connect(w); w.connect(M.cur.wet); src.start(t); src.stop(t + 4);
}
let HWAVE = null;
function haegeumLine(notes, t0, b, o) {
  // one continuous bowed voice: legato, portamento between notes, deep vibrato on held notes
  const c = M.ctx; o = o || {};
  if (!HWAVE) { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let h = 1; h < n; h++) { const form = 1 + 1.8 * Math.exp(-Math.pow((h * 1 - 4) / 2.2, 2)); im[h] = form / h; } HWAVE = c.createPeriodicWave(re, im); }
  const osc = c.createOscillator(); osc.setPeriodicWave(HWAVE);
  const nasal = c.createBiquadFilter(); nasal.type = 'peaking'; nasal.frequency.value = 1350; nasal.Q.value = 2.2; nasal.gain.value = 9;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
  const g = c.createGain(); const p = c.createStereoPanner(); p.pan.value = o.pan || 0.25;
  osc.connect(nasal); nasal.connect(lp); lp.connect(g); g.connect(p); p.connect(M.cur.dry); const w = c.createGain(); w.gain.value = 0.28; p.connect(w); w.connect(M.cur.wet);
  const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.2; lfo.connect(lg); lg.connect(osc.frequency); lg.gain.setValueAtTime(0, t0);
  // bow noise
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 0.8; const ng = c.createGain(); ns.connect(bp); bp.connect(ng); ng.connect(p);
  let t = t0, first = true; const V = o.vel || 0.11; g.gain.setValueAtTime(0, t0); ng.gain.setValueAtTime(0, t0);
  for (const [n, len, orn] of notes) {
    const f = 440 * Math.pow(2, (N(n) - 69) / 12), dur = len * b;
    if (first) { osc.frequency.setValueAtTime(orn === 'u' ? f * 0.89 : f, t); if (orn === 'u') osc.frequency.exponentialRampToValueAtTime(f, t + 0.2); g.gain.linearRampToValueAtTime(V, t + 0.18); ng.gain.linearRampToValueAtTime(V * 0.08, t + 0.15); first = false; }
    else { osc.frequency.setValueAtTime(osc.frequency.value || f, t); osc.frequency.exponentialRampToValueAtTime(f, t + (orn === 'u' ? 0.22 : 0.1)); g.gain.linearRampToValueAtTime(V * 0.82, t + 0.04); g.gain.linearRampToValueAtTime(V, t + 0.2); } // bow change
    const depth = orn === 'v' ? f * 0.035 : f * 0.008;
    lg.gain.setValueAtTime(lg.gain.value, t); lg.gain.linearRampToValueAtTime(depth * 0.2, t + Math.min(0.2, dur * 0.3)); lg.gain.linearRampToValueAtTime(depth, t + dur * 0.85);
    if (orn === 'b') { osc.frequency.setValueAtTime(f, t + dur * 0.5); osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + dur * 0.9); }
    t += dur;
  }
  g.gain.setValueAtTime(V, t - 0.05); g.gain.linearRampToValueAtTime(0, t + 0.25); ng.gain.linearRampToValueAtTime(0, t + 0.2);
  osc.start(t0); lfo.start(t0); ns.start(t0); osc.stop(t + 0.4); lfo.stop(t + 0.4); ns.stop(t + 0.4);
}
function janggu(k, t) {
  const c = M.ctx, d = M.cur.dry;
  const kung = v => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(74, t + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.4);
    const o2 = c.createOscillator(), g2 = c.createGain(); o2.frequency.value = 196; g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(v * 0.25, t + 0.006); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o2.connect(g2); g2.connect(d); o2.start(t); o2.stop(t + 0.15); };
  const deok = (tt, v) => { const len = Math.floor(c.sampleRate * 0.09), b = c.createBuffer(1, len, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
    const s = c.createBufferSource(); s.buffer = b; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500; const rs = c.createBiquadFilter(); rs.type = 'bandpass'; rs.frequency.value = 1050; rs.Q.value = 9;
    const g = c.createGain(); g.gain.value = v; const g2 = c.createGain(); g2.gain.value = v * 1.1; s.connect(hp); hp.connect(g); s.connect(rs); rs.connect(g2); const p = c.createStereoPanner(); p.pan.value = 0.18; g.connect(p); g2.connect(p); p.connect(d); s.start(tt); };
  if (k === 'soft') { kung(0.12); return; } if (k === 'tap') { deok(t, 0.035); return; }
  if (k === 'dung') { kung(0.5); deok(t, 0.28); } else if (k === 'kung') kung(0.36); else if (k === 'gideok') { deok(t - 0.06, 0.09); deok(t, 0.24); } else if (k === 'roll') for (let q = 0; q < 4; q++) deok(t + q * 0.055, 0.06 + q * 0.025);
}
/* 평조 (G A C D E) — a slow, lyrical 세마치-feel lullaby: 대금 (shakuhachi sample, breathy) and 해금 sing,
   가야금 (koto sample) rolls softly, 거문고 marks the bar, strings hold open fifths underneath. */
const KA = [ // [note, beats, ornament]  v 농현 · u 밀어올림 · b 꺾음
  [['D5', 2, 'u'], ['E5', 1, '']], [['D5', 1.5, ''], ['C5', .5, ''], ['A4', 1, '']], [['G4', 2, ''], ['A4', 1, '']], [['C5', 3, 'v']],
  [['D5', 2, 'u'], ['E5', 1, '']], [['G5', 1.5, ''], ['E5', .5, ''], ['D5', 1, '']], [['C5', 1, ''], ['D5', 1, 'b'], ['A4', 1, '']], [['G4', 3, 'v']]];
const KB = [
  [['E5', 2, 'u'], ['G5', 1, '']], [['A5', 3, 'v']], [['G5', 1.5, ''], ['E5', .5, ''], ['D5', 1, '']], [['E5', 3, 'v']],
  [['D5', 2, ''], ['C5', 1, '']], [['A4', 1.5, ''], ['C5', .5, ''], ['D5', 1, 'u']], [['C5', 1, ''], ['A4', 1, 'b'], ['G4', 1, '']], [['G4', 3, 'v']]];
const KROOT = { A: ['G2', 'D3', 'E3', 'C3', 'G2', 'E3', 'D3', 'G2'], B: ['C3', 'A2', 'E3', 'A2', 'D3', 'A2', 'D3', 'G2'] };
const PYEONG = ['G', 'A', 'C', 'D', 'E'];
function daegeum(line, t0, b, o) {
  let e = 0; for (const [n, d, orn] of line) {
    play('shakuhachi', N(n) + (o.oct || 0), t0 + e * b, { dur: d * b * 0.97, vel: o.vel || 0.34, attack: 0.14, sustain: 1, release: 0.5, pan: o.pan || -0.12, rev: 0.6,
      vib: orn === 'v' ? 0.45 : d >= 2 ? 0.16 : 0, vibHz: orn === 'v' ? 4.6 : 5, vibDelay: 0.35, push: orn === 'u' ? 1.6 : 0, bend: orn === 'b' ? -0.9 : 0 });
    e += d;
  }
}
function geoSoft(midi, t, vel) { // 거문고: deep, round pluck
  pluck('geo', midi, t, { vel, dur: 2.2, pan: -0.28, rev: 0.3, push: 1 });
}
const KOR = {
  beat: 0.78, barBeats: 3,
  render(bar, t0, b) {
    const sec = Math.floor(bar / 8) % 4, i = bar % 8, A = sec % 2 === 0, root = N((A ? KROOT.A : KROOT.B)[i]);
    // strings: open fifth + ninth, breathing in slowly
    [root + 12, root + 19, root + 26].forEach((n, k) => play('string_ensemble_1', n, t0, { dur: b * 3.05, vel: 0.075 - k * 0.012, attack: 0.9, release: 1.6, sustain: 1, pan: -0.25 + k * 0.25, rev: 0.7 }));
    // 거문고 on the downbeat, a soft heartbeat 북
    if (i % 2 === 0 || sec >= 2) geoSoft(root, t0, 0.22);
    janggu('soft', t0); if (sec >= 1 && i % 2 === 1) janggu('tap', t0 + 2 * b);
    // 가야금: gentle rolled chord + a passing note
    const roll = [root + 12, root + 19, root + 24]; roll.forEach((n, k) => play('koto', n, t0 + 0.02 + k * 0.11, { dur: 2.2, vel: 0.17 - k * 0.025, pan: 0.3, rev: 0.55 }));
    const pass = N(PYEONG[(bar * 3 + 1) % 5] + '4'); if (i % 2 === 1) play('koto', pass, t0 + 1.5 * b, { dur: 1.6, vel: 0.11, pan: 0.35, rev: 0.6, bend: i === 7 ? -1 : 0 });
    // melody voices
    const line = (A ? KA : KB)[i];
    if (sec === 0) daegeum(line, t0, b, { vel: 0.36 });
    else if (sec === 1) { haegeumLine(line, t0, b, { pan: 0.22, vel: 0.05 }); }
    else if (sec === 2) { let e = 0; for (const [n, d, orn] of line) { play('koto', N(n), t0 + e * b, { dur: d * b + 0.8, vel: 0.34, pan: 0.05, rev: 0.5, vib: orn === 'v' ? 0.6 : 0, vibHz: 5.5, vibDelay: 0.25, bend: orn === 'b' ? -1 : 0 }); e += d; }
      if (i % 2 === 0) play('shakuhachi', root + 24, t0, { dur: b * 5.6, vel: 0.14, attack: 0.6, sustain: 1, release: 0.8, pan: -0.3, vib: 0.12, rev: 0.7 }); }
    else { daegeum(line, t0, b, { vel: 0.32 }); haegeumLine(line, t0 + b * 0.25, b, { pan: 0.3, vel: 0.035 }); }
  },
};
const SONGS = { fantasy: FAN, medieval: MED, korean: KOR };
function tick() {
  if (!M.on) return; const c = M.ctx, S = SONGS[M.theme];
  if (M.t < c.currentTime) M.t = c.currentTime + 0.1;
  while (M.t < c.currentTime + 0.8) { const barLen = S.beat * S.barBeats; try { S.render(M.bar, M.t, S.beat); } catch (e) {} M.t += barLen; M.bar++; }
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
  fadeOut(M.cur); newChannel(theme); M.theme = theme; M.bar = 0; M.t = M.ctx.currentTime + 0.3;
}
function stop() { M.on = false; clearInterval(M.timer); M.timer = 0; if (M.ctx) { fadeOut(M.cur); newChannel(); } }
async function renderOffline(theme, seconds) {
  const sr = 44100, ctx = new OfflineAudioContext(2, sr * seconds, sr); const saved = Object.assign({}, M);
  M.ctx = null; M.buf = {}; M.loading = {}; for (const k in KS) delete KS[k]; M.theme = theme; setup(ctx, ctx.destination);
  await Promise.all(THEME_INST[theme].map(loadInst));
  const S = SONGS[theme], barLen = S.beat * S.barBeats; let t = 0.1, bar = 0; while (t < seconds - 1) { S.render(bar++, t, S.beat); t += barLen; }
  const out = await ctx.startRendering(); Object.assign(M, saved); return out;
}
root.Music = { start, setTheme, stop, M, renderOffline };
})(this);
