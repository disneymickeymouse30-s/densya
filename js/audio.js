/*
 * audio.js  音。録音は使わず、すべてその場で合成する
 *
 * 発車メロディと BGM は、このゲームのために書いた曲。
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12; };

  /* 発車メロディ: "音:拍" を並べる。- は休み */
  const MELODY = {
    kubiwa: [0.21, 'G5:1 E6:1 C6:1 A5:1 D6:1 F6:1 G5:1 B5:1 D6:1 G6:1 E6:1 C6:3'],
    shiwa: [0.17, 'A4:1 C5:1 D5:1 E5:2 G5:1 E5:1 D5:1 A5:2 G5:1 E5:1 C6:1 A5:1 G5:1 A5:3'],
    taremimi: [0.19, 'D5:1 A5:1 F#5:1 D6:1 B5:1 G5:1 E5:1 C#6:1 A5:2 E6:1 F#6:1 D6:3'],
    hinata: [0.2, 'F5:1 A5:1 C6:2 A5:1 Bb5:1 D6:2 C6:1 G5:1 A5:1 Bb5:1 C6:1 F6:3'],
    anahori: [0.16, 'G5:1 -:1 G5:1 D5:2 -:1 A5:1 -:1 A5:1 E5:2 -:1 B5:1 C6:1 B5:1 A5:1 F#5:1 G5:3'],
    makio: [0.27, 'E5:2 B4:1 C#5:1 E5:2 G#5:2 F#5:1 E5:1 A5:2 G#5:1 B5:1 E5:3'],
    oteura: [0.2, 'B4:1 E5:1 G#5:1 F#5:2 C#6:1 B5:1 G#5:1 E5:1 F#5:1 A5:1 G#5:1 E6:3'],
    sasami: [0.18, 'C5:2 E5:1 G5:2 A5:1 E5:2 D5:1 F5:2 A5:1 C6:2 B5:1 G5:2 E5:1 C6:3'],
    kurohana: [0.24, 'Eb5:1 Bb5:1 G5:1 D6:2 C6:1 Ab5:1 F5:1 Bb5:2 G5:1 C6:1 D6:1 Eb6:1 Bb5:1 Eb6:4'],
  };
  /* BGM: 和音(1 小節ずつ)と旋律 */
  const SONG = {
    beat: 0.375,
    chords: [['F3', 'A3', 'C4', 'E4'], ['E3', 'G3', 'B3', 'D4'], ['D3', 'F3', 'A3', 'C4'], ['G3', 'C4', 'D4', 'F4'], ['C3', 'G3', 'B3', 'E4'], ['A3', 'C4', 'E4', 'G4'], ['D3', 'F3', 'A3', 'E4'], ['G3', 'B3', 'D4', 'F4'],
      ['F3', 'A3', 'C4', 'E4'], ['F3', 'Ab3', 'C4', 'D4'], ['E3', 'G3', 'B3', 'D4'], ['A3', 'C#4', 'E4', 'G4'], ['D3', 'F3', 'A3', 'C4'], ['G3', 'B3', 'D4', 'F4'], ['C3', 'E3', 'G3', 'A3'], ['C3', 'E3', 'Bb3', 'D4']],
    tune: ['C5:3 A4:1 E5:2', 'D5:3 B4:1 G4:2', 'A4:2 C5:1 F5:3', 'E5:2 D5:1 C5:1 D5:2', 'G5:3 E5:1 B4:2', 'C5:2 D5:1 E5:3', 'F5:2 E5:1 D5:1 A4:2', 'B4:3 -:3', 'A5:3 G5:1 E5:2', 'F5:2 D5:1 Ab4:3', 'G4:1 B4:1 D5:1 G5:3', 'E5:2 C#5:1 A4:3', 'F5:1 E5:1 D5:1 C5:3', 'B4:2 D5:1 F5:1 A5:2', 'G5:3 E5:3', '-:6'],
  };

  class Sound {
    constructor() { this.ctx = null; this.vol = { se: 0.8, bgm: 0.5 }; this.joint = 0; this.nextBell = 0; this.nextAmb = 0; this.paused = false; this.want = null; }
    /** 画面を押したときに呼ぶ。鳴らせない環境でも止まらない */
    start(ctx) {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        const c = (this.ctx = ctx || new AC({ latencyHint: 'interactive' }));
        this.build(c, !!ctx);
        if (c.state === 'suspended' && c.resume) { const p = c.resume(); if (p && p.catch) p.catch(() => {}); }
      } catch (e) { this.ctx = null; this.dead = true; }
    }
    /** 重い下ごしらえ(残響、いびき、声)は後まわしにして、はじめの一押しを待たせない。now は画面なしで書き出すとき */
    build(c, now) {
      const later = (ms, f) => { if (now) f(); else setTimeout(() => { if (c.state !== 'closed') f(); }, ms); };
      const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
      this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.knee.value = 12; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.2; this.comp.connect(c.destination);
      this.master = G(1, this.comp);
      this.se = G(this.vol.se, this.master); this.train = G(1, this.se); this.env = G(1, this.se); this.fx = G(1, this.se);
      this.music = G(this.vol.bgm, this.master); this.jingle = G(0.9, this.se);
      // 残響(トンネルと駅)
      this.rev = c.createConvolver(); this.wet = G(0.05, this.master);
      later(400, () => {
        const n = Math.floor(c.sampleRate * 1.7), ir = c.createBuffer(2, n, c.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6) * Math.exp(-i / (c.sampleRate * 0.55)); }
        this.rev.buffer = ir;
      });
      this.rev.connect(this.wet); this.se.connect(this.rev);
      this.mrev = G(0.16, this.rev); this.music.connect(this.mrev);
      // 雑音の元
      const L = c.sampleRate * 3, nb = c.createBuffer(1, L, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1;
      this.noise = nb;
      const loop = (type, f, q, to) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; const g = G(0, to); s.connect(b); b.connect(g); s.start(0, Math.random() * 2); return { b, g: g.gain, f: b.frequency, s }; };
      this.roll = loop('lowpass', 240, 0.6, this.train); this.hiss = loop('bandpass', 2100, 0.5, this.train); this.boom = loop('bandpass', 130, 1.1, this.train);
      this.squeal = loop('bandpass', 2700, 26, this.train); this.brk = loop('bandpass', 1180, 14, this.train); this.brk2 = loop('bandpass', 420, 1.2, this.train);
      this.rainN = loop('highpass', 2600, 0.4, this.env); this.rain2 = loop('bandpass', 640, 0.6, this.env); this.wave = loop('lowpass', 520, 0.4, this.env); this.cica = loop('bandpass', 5200, 5, this.env); this.wind = loop('bandpass', 340, 1.4, this.env);
      const am = (g, f, depth) => { const o = c.createOscillator(), k = G(depth); o.frequency.value = f; const m = c.createGain(); m.gain.value = 1 - depth; o.connect(k); k.connect(m.gain); o.start(); return m; };
      // セミに、うなりを付ける
      { const m = am(null, 15, 0.45); this.cica.b.disconnect(); this.cica.b.connect(m); const g = G(0, this.env); m.connect(g); this.cica.g = g.gain; }
      // もなかのいびき。4 回ぶんの寝息を焼いて、くり返す
      { const g = G(0, this.fx); this.zzz = { g: g.gain }; later(800, () => { const b = c.createBufferSource(); b.buffer = this.snore(); b.loop = true; b.connect(g); b.start(); }); }
      // 電動機とインバーター
      const osc = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
      const mf = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 900; mf.Q.value = 1.2; this.motG = G(0, this.train); mf.connect(this.motG); this.mf = mf;
      this.m1 = osc('sawtooth', 60); this.m2 = osc('triangle', 120); const g1 = G(0.5, mf), g2 = G(0.6, mf); this.m1.connect(g1); this.m2.connect(g2);
      const vf = c.createBiquadFilter(); vf.type = 'bandpass'; vf.frequency.value = 700; vf.Q.value = 0.9; this.invG = G(0, this.train); vf.connect(this.invG); this.vf = vf; this.v1 = osc('square', 310); this.v2 = osc('sawtooth', 465); const h1 = G(0.4, vf), h2 = G(0.22, vf); this.v1.connect(h1); this.v2.connect(h2);
      this.S = { clack: this.bake(0.22, (t) => Math.sin(6.283 * (96 - 190 * t) * t) * Math.exp(-t * 26) * 0.9 + (Math.random() * 2 - 1) * Math.exp(-t * 90) * 0.5 + Math.sin(6.283 * 860 * t) * Math.exp(-t * 70) * 0.22),
        bell: this.bake(0.5, (t) => (Math.sin(6.283 * 706 * t) * 0.6 + Math.sin(6.283 * 1178 * t) * 0.42 * Math.exp(-t * 4) + Math.sin(6.283 * 1822 * t) * 0.3 * Math.exp(-t * 9) + Math.sin(6.283 * 2570 * t) * 0.2 * Math.exp(-t * 14)) * Math.exp(-t * 8.5) * Math.min(1, t * 900)),
        tick: this.bake(0.05, (t) => (Math.random() * 2 - 1) * Math.exp(-t * 260) * 0.8 + Math.sin(6.283 * 1450 * t) * Math.exp(-t * 170) * 0.5 + Math.sin(6.283 * 210 * t) * Math.exp(-t * 80) * 0.6),
        thud: this.bake(0.3, (t) => Math.sin(6.283 * (88 - 70 * t) * t) * Math.exp(-t * 15) + (Math.random() * 2 - 1) * Math.exp(-t * 60) * 0.35),
        slap: this.bake(0.12, (t) => (Math.random() * 2 - 1) * Math.exp(-t * 75) * Math.min(1, t * 2500)) };
      // ブヒッ(鼻を鳴らす)と、ワフッ(かすれた声)
      later(1200, () => {
        this.S.snort = this.voice(0.3, (t) => { const k = t / 0.3; return { e: Math.min(1, t / 0.03) * Math.min(1, (0.3 - t) / 0.05), p: 120 + 90 * k, v: 0.5, n: 0.9, f: 38 + 34 * k, k: 0.95, a: 430 + 620 * k, b: 1500 + 500 * k }; });
        this.S.bark = this.voice(0.26, (t) => { const k = Math.sin(Math.PI * Math.min(1, t / 0.17)); return { e: Math.min(1, t / 0.009) * (t < 0.1 ? 1 : Math.exp(-(t - 0.1) * 26)), p: 270 + 250 * k, v: 1, n: 0.42, f: 82, k: 0.42, a: 620 + 560 * k, b: 2150 }; });
      });
    }
    bake(sec, f) { const c = this.ctx, n = Math.floor(sec * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i / c.sampleRate); return b; }
    /** パグの声。地声(p の高さ)と息を、のどの震え(f の速さ、k の深さ)で刻み、口の形(a と b の共鳴)に通す */
    voice(sec, f, rate) {
      const c = this.ctx, sr = rate || c.sampleRate, n = Math.floor(sec * sr), buf = c.createBuffer(1, n, sr), d = buf.getChannelData(0), r1 = Math.exp((-Math.PI * 210) / sr), r2 = Math.exp((-Math.PI * 420) / sr);
      let P = 0, F = 0, j = 0, a1 = 0, a2 = 0, b1 = 0, b2 = 0, top = 1e-6, q = null, ca = 0, cb = 0;
      for (let i = 0; i < n; i++) {
        if (i % 32 === 0) { q = f(i / sr); ca = 2 * r1 * Math.cos((6.283 * q.a) / sr); cb = 2 * r2 * Math.cos((6.283 * q.b) / sr); j = j * 0.7 + (Math.random() - 0.5) * 0.09; }
        if (q.e <= 0.0005) { a1 *= 0.99; a2 *= 0.99; b1 *= 0.99; b2 *= 0.99; d[i] = a1 * 0.02; continue; }
        P = (P + (q.p * (1 + j)) / sr) % 1; F = (F + (q.f * (1 + j * 1.6)) / sr) % 1;
        const x = (q.v * (Math.pow(1 - P, 3) - 0.25) + q.n * (Math.random() - 0.5)) * (1 - q.k + q.k * Math.exp(-F * 5.2) * Math.min(1, F * 26)) * q.e;
        const y = x * (1 - r1) * 2 + ca * a1 - r1 * r1 * a2; a2 = a1; a1 = y; const z = x * (1 - r2) * 2 + cb * b1 - r2 * r2 * b2; b2 = b1; b1 = z;
        d[i] = y + z * 0.5 + x * 0.03; top = Math.max(top, Math.abs(d[i]));
      }
      for (let i = 0; i < n; i++) d[i] *= 0.9 / top;
      return buf;
    }
    /** 吸って「グゥー」、吐いて「プスー」。1 回 3.4 秒。3 回目は小さく、4 回目は最後に鼻が鳴る */
    snore() {
      const T = 3.4, V = [1, 0.8, 0.42, 1], bell = (t, a, b, up, dn) => (t <= a || t >= b ? 0 : Math.min(1, (t - a) / up) * Math.min(1, (b - t) / dn));
      return this.voice(T * 4, (t) => {
        const i = Math.min(3, Math.floor(t / T)), u = t - i * T, w = V[i];
        const inn = bell(u, 0.1, 1.25, 0.45, 0.16), out = bell(u, 1.5, 2.5, 0.12, 0.8), nose = i === 3 ? bell(u, 2.75, 2.98, 0.03, 0.05) : 0;
        if (nose) return { e: nose * 0.8, p: 130, v: 0.4, n: 0.9, f: 46, k: 0.95, a: 640, b: 1500 };
        if (inn) return { e: inn * w, p: 74 + 10 * u, v: 0.5, n: 0.8, f: 23 + 6 * u, k: 0.92, a: 260 + 150 * u, b: 880 };
        return { e: out * w * 0.34, p: 100, v: 0, n: 1, f: 11, k: 0.35, a: 700, b: 2300 };
      }, 22050);
    }
    shot(buf, vol, o) {
      const c = this.ctx; if (!c || !buf) return; o = o || {};
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = o.rate || 1; g.gain.value = vol; s.connect(g);
      if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); p.connect(o.to || this.fx); } else g.connect(o.to || this.fx);
      s.start((o.at || c.currentTime) + (o.delay || 0));
    }
    /** 雑音のひと吹き(空気の抜ける音など) */
    puff(vol, dur, f, type, o) {
      const c = this.ctx; if (!c) return; o = o || {};
      const t = c.currentTime + (o.delay || 0), s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noise; b.type = type || 'highpass'; b.frequency.setValueAtTime(f, t); if (o.f2) b.frequency.exponentialRampToValueAtTime(o.f2, t + dur); b.Q.value = o.q || 0.6;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.a || 0.015)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(b); b.connect(g); g.connect(o.to || this.fx); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    }
    tone(f, at, dur, vol, o) {
      const c = this.ctx; if (!c) return; o = o || {};
      const s = c.createOscillator(), g = c.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, at); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, at + dur);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + (o.a || 0.006)); if (o.hold) g.gain.setValueAtTime(vol, at + dur * o.hold); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      s.connect(g); g.connect(o.to || this.fx); s.start(at); s.stop(at + dur + 0.03);
    }
    /** 鉄琴のような音 */
    chime(m, at, vol, o) {
      const f = hz(m), to = (o && o.to) || this.jingle, d = (o && o.d) || 1.25;
      this.tone(f, at, d, vol, { to }); this.tone(f * 2.76, at, d * 0.32, vol * 0.34, { to }); this.tone(f * 5.4, at, 0.09, vol * 0.2, { to }); this.tone(f * 2, at, d * 0.6, vol * 0.16, { to });
    }
    /** 発車メロディの長さ(秒) */
    len(id) { const [beat, q] = MELODY[id] || MELODY.kubiwa; return q.split(' ').reduce((a, n) => a + Number(n.split(':')[1]), 0) * beat; }
    /** 停車中は BGM を下げて、メロディを聞かせる */
    duck(on) { if (this.ducked === on || !this.ctx || !this.mb) return; this.ducked = on; this.mb.gain.setTargetAtTime(on ? 0.12 : this.want === 'drive' ? 0.62 : 1, this.ctx.currentTime, 0.5); }
    melody(id) {
      const c = this.ctx; if (!c) return 0;
      const [beat, s] = MELODY[id] || MELODY.kubiwa; let t = c.currentTime + 0.06;
      for (const q of s.split(' ')) { const [n, b] = q.split(':'); if (n !== '-') { this.chime(midi(n), t, 0.2, { d: Math.max(0.7, b * beat * 2.2) }); this.chime(midi(n) - 12, t + 0.004, 0.06, { d: 0.6 }); } t += b * beat; }
      return t - c.currentTime;
    }

    /* ───────── できごとの音 ───────── */
    play(name, o) {
      const c = this.ctx; if (!c || c.state === 'closed') return; o = o || {};
      const t = c.currentTime + 0.005;
      switch (name) {
        case 'notch': this.shot(this.S.tick, 0.62, { rate: o.n === 0 ? 0.72 : o.n > 0 ? 1.12 : 1 }); if (o.n < 0 && o.prev !== undefined && o.n > o.prev) this.puff(0.07 + 0.03 * (o.n - o.prev), 0.42, 2600); else if (o.n < 0) this.puff(0.04, 0.2, 1500, 'bandpass'); break;
        case 'eb': this.shot(this.S.thud, 0.5); this.puff(0.3, 1.3, 1500, 'highpass'); break;
        case 'horn': for (const [f, v] of [[369.99, 0.13], [466.16, 0.12], [554.37, 0.05]]) for (const dt of [0, 1.6]) this.tone(f + dt, t, 0.95, v * 0.7, { type: 'sawtooth', a: 0.045, hold: 0.7, to: this.hornBus() }); break;
        case 'open': this.chime(76, t, 0.15, { to: this.fx, d: 0.9 }); this.chime(72, t + 0.34, 0.15, { to: this.fx, d: 1.1 }); this.puff(0.13, 0.5, 2200); this.puff(0.09, 0.95, 520, 'bandpass', { delay: 0.12, q: 0.9 }); this.shot(this.S.thud, 0.2, { delay: 1.0 }); break;
        case 'close': for (let i = 0; i < 3; i++) this.chime(79 - i * 0, t + i * 0.26, 0.11, { to: this.fx, d: 0.24 }); this.puff(0.09, 1.0, 560, 'bandpass', { delay: 0.8, q: 0.9 }); this.puff(0.12, 0.4, 2300, 'highpass', { delay: 0.8 }); this.shot(this.S.thud, 0.36, { delay: 1.75 }); break;
        case 'go': this.tone(988, t, 0.16, 0.17); this.tone(1319, t + 0.17, 0.4, 0.17); break;
        case 'stop': this.puff(0.2, 1.25, 1900, 'highpass', { f2: 3400, a: 0.05 }); if (o.u > 0.8) this.shot(this.S.thud, clamp(o.u * 0.16, 0.1, 0.6)); break;
        case 'yoshi': this.shot(this.S.slap, 0.6); this.tone(784, t + 0.02, 0.1, 0.15, { type: 'triangle' }); this.tone(1175, t + 0.1, 0.24, 0.17, { type: 'triangle' }); break;
        case 'none': this.tone(220, t, 0.12, 0.08, { type: 'triangle' }); break;
        case 'ats': for (let i = 0; i < 6; i++) { this.tone(1046, t + i * 0.2, 0.1, 0.1, { type: 'square' }); this.tone(1318, t + i * 0.2 + 0.1, 0.1, 0.08, { type: 'square' }); } this.puff(0.2, 0.9, 1700); break;
        case 'beep': this.tone(1568, t, 0.07, 0.06, { type: 'square' }); break;
        case 'limit': this.chime(83, t, 0.1, { to: this.fx, d: 0.4 }); this.chime(79, t + 0.13, 0.1, { to: this.fx, d: 0.6 }); break;
        case 'bark': this.bark(o.soft); break;
        case 'stamp': this.shot(this.S.thud, 0.5, { rate: 1.3 }); this.shot(this.S.slap, 0.16, { rate: 0.7 }); this.tone(hz(72 + (o.i || 0) * 2), t + 0.02, 0.5, 0.09, { type: 'triangle' }); break;
        case 'good': [72, 76, 79, 84].forEach((m, i) => this.chime(m, t + i * 0.085, 0.13, { to: this.fx })); break;
        case 'ok': [72, 76].forEach((m, i) => this.chime(m, t + i * 0.1, 0.12, { to: this.fx })); break;
        case 'bad': [67, 63].forEach((m, i) => this.chime(m, t + i * 0.16, 0.12, { to: this.fx })); break;
        case 'tap': this.shot(this.S.tick, 0.5, { rate: 1.3 }); break;
        case 'page': this.puff(0.17, 0.22, 3200, 'bandpass', { f2: 1500, a: 0.05 }); break;
        case 'fanfare': ['C5', 'E5', 'G5', 'C6', '', 'A5', 'C6', 'E6'].forEach((n, i) => { if (n) this.chime(midi(n), t + i * 0.13, 0.16); }); break;
        case 'pass': this.puff(0.42, 0.9, 420, 'bandpass', { f2: 180, a: 0.18, q: 0.6 }); break;
        case 'deer': this.tone(1500, t, 0.35, 0.11, { f2: 2300, a: 0.05 }); break;
        case 'kids': [0, 0.12, 0.26].forEach((d, i) => this.tone(880 + i * 180, t + d, 0.14, 0.12, { type: 'triangle', f2: 1250 + i * 160 })); break;
        default:
      }
    }
    hornBus() { if (!this.hb) { const b = this.ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 1900; b.Q.value = 0.8; b.connect(this.fx); this.hb = b; } return this.hb; }
    /** 起きた「ブヒッ、ワフッ」。soft は、寝ぼけた鼻息だけ */
    bark(soft) {
      const r = 0.94 + Math.random() * 0.14;
      if (soft) { this.shot(this.S.snort, 0.15, { rate: r * 0.86 }); return; }
      this.shot(this.S.snort, 0.28, { rate: r }); this.shot(this.S.bark, 0.36, { rate: r, delay: 0.27 });
    }

    /* ───────── 走行中の音。毎コマ呼ぶ ─────────
     * q = {V, u, x, tunnel, bridge, lateral, rain, coast, season, night, bell:{d, side}|null, onc: 相手までの距離|null, sleep, out, n}
     */
    update(q, dt) {
      const c = this.ctx; if (!c) return;
      const now = c.currentTime, S = (p, v, k) => p.setTargetAtTime(v, now, k || 0.08), V = q.V, vr = V / 85, m = q.paused ? 0 : 1, tn = q.tunnel ? 1 : 0;
      S(this.wet.gain, tn ? 0.3 : q.station ? 0.12 : 0.05, 0.25);
      S(this.roll.g, m * Math.pow(vr, 1.35) * (0.22 + 0.26 * tn), 0.1); S(this.roll.f, 170 + V * 8.5 + tn * 260);
      S(this.hiss.g, m * Math.pow(vr, 2) * (0.03 + 0.05 * tn)); S(this.boom.g, m * (q.bridge ? 0.7 * Math.pow(vr, 1.1) : tn * 0.34 * vr)); S(this.boom.f, q.bridge ? 118 + V * 0.5 : 92);
      const lat = Math.max(0, Math.abs(q.lateral) - 0.42); S(this.squeal.g, m * Math.min(0.09, lat * 0.12) * vr, 0.25); S(this.squeal.f, 2450 + V * 6);
      const br = Math.max(0, -q.u) / 3.6, slow = clamp(1 - V / 26, 0, 1) * (V > 0.4 ? 1 : 0); S(this.brk.g, m * br * slow * 0.11, 0.1); S(this.brk.f, 980 + V * 9); S(this.brk2.g, m * br * clamp(1 - V / 55, 0, 1) * (V > 0.3 ? 0.17 : 0), 0.1);
      // 電動機。回生ブレーキでも鳴る
      const load = q.n > 0 ? clamp(q.u / 3, 0, 1) : V > 7 ? br * 0.75 : 0;
      S(this.motG.gain, m * (0.016 * Math.min(1, V / 20) + 0.07 * load * Math.min(1, V / 6 + 0.25)), 0.09); S(this.m1.frequency, 34 + V * 5.9, 0.05); S(this.m2.frequency, 68 + V * 17.7, 0.05); S(this.mf.frequency, 500 + V * 16);
      const inv = V < 5 ? 262 + V * 4 : V < 13 ? 282 + (V - 5) * 38 : V < 23 ? V * 27 : V < 38 ? V * 18 : V < 60 ? V * 11.6 : V * 9; S(this.invG.gain, m * load * 0.05 * clamp(1.5 - V / 70, 0.2, 1), 0.06); S(this.v1.frequency, inv, 0.03); S(this.v2.frequency, inv * 1.5, 0.03); S(this.vf.frequency, clamp(inv * 1.6, 500, 2600));
      // 環境
      const st = V < 1 ? 1 : 0.4, ns = q.season;
      S(this.rainN.g, m * (q.rain ? (tn ? 0 : 0.055) : 0), 0.3); S(this.rain2.g, m * (q.rain ? (tn ? 0 : 0.09) : 0), 0.3);
      S(this.wave.g, m * (q.coast && !tn ? (0.1 + 0.08 * Math.sin(now * 0.55) + 0.04 * Math.sin(now * 0.9 + 1)) * st : 0), 0.5); S(this.cica.g, m * (ns === 'summer' && !tn ? 0.1 * st * (0.75 + 0.25 * Math.sin(now * 0.31)) : 0), 0.4); S(this.wind.g, m * (ns === 'winter' && !tn ? 0.08 + 0.05 * Math.sin(now * 0.4) : 0.02 * vr), 0.6); S(this.wind.f, 300 + 90 * Math.sin(now * 0.23));
      S(this.zzz.g, m * (q.sleep > 78 ? 0.12 : 0) * (V < 45 ? 1 : 0.5), 0.5);
      if (!m) return;
      // レールの継ぎ目。25 m ごとに「タタン」
      const v = V / 3.6;
      if (v > 0.8) {
        const k = Math.floor(q.x / 25);
        if (k !== this.joint) { const back = Math.abs(k - this.joint) > 3; this.joint = k; if (!back) for (const [d, a] of [[0, 1], [2.1, 0.92], [12.4, 0.5], [14.5, 0.46], [18, 0.2], [20.1, 0.18]]) this.shot(this.S.clack, a * (0.1 + 0.19 * Math.min(1, vr)) * (tn ? 1.25 : 1), { delay: d / v, rate: 0.92 + 0.16 * Math.min(1, vr) + (d % 4.2 > 2 ? 0.03 : 0), to: this.train }); }
      }
      // 踏切
      if (q.bell && now > this.nextBell) { const d = q.bell.d, a = 1 / (1 + Math.pow(Math.abs(d) / 26, 1.7)), dop = 1 + ((d > 0 ? 1 : -1) * v) / 340 * clamp(Math.abs(d) / 14, 0, 1); this.nextBell = Math.max(now, this.nextBell) + 0.43 / dop; if (a > 0.008) this.shot(this.S.bell, 0.36 * a, { rate: dop, pan: q.bell.side * 0.4 * (1 - Math.min(1, Math.abs(d) / 60)), to: this.env }); }
      // 鳥や虫
      if (now > this.nextAmb && !tn) {
        this.nextAmb = now + 0.5 + Math.random() * 2.2; const t = now + 0.05, vol = 0.035 * (V < 1 ? 1 : 0.35), p = this.env;
        if (q.night > 0.8 || (ns === 'autumn' && q.night > 0.4)) { const f = 3900 + Math.random() * 500; for (let i = 0; i < 9; i++) this.tone(f, t + i * 0.055, 0.045, vol * 0.8, { to: p }); }
        else if (q.coast && Math.random() < 0.6) { const f = 1250 + Math.random() * 300; for (let i = 0; i < 3; i++) this.tone(f, t + i * 0.24, 0.19, vol * 0.9, { type: 'triangle', f2: f * 0.7, to: p }); }
        else if ((ns === 'spring' || ns === 'summer' || ns === 'winter') && !q.rain) { const f = 2600 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.15), t + i * 0.13, 0.09, vol, { f2: f * (0.75 + Math.random() * 0.6), to: p }); }
      }
    }
    hush() { if (this.ctx) this.update({ V: 0, u: 0, x: 0, lateral: 0, n: 0, paused: true, sleep: 0, season: '' }, 0); }

    /* ───────── BGM ───────── */
    bgm(mode) { // 'title' | 'drive' | null
      if (this.want === mode && (this.mb || !mode || !this.ctx)) return; this.want = mode; this.ducked = false; const c = this.ctx; if (!c) return;
      if (this.mt) { clearInterval(this.mt); this.mt = null; }
      if (this.mb) { const g = this.mb; g.gain.setTargetAtTime(0, c.currentTime, 0.4); setTimeout(() => g.disconnect(), 2500); this.mb = null; }
      if (!mode) return;
      const bus = (this.mb = c.createGain()); bus.gain.value = 0.0001; bus.gain.setTargetAtTime(mode === 'drive' ? 0.62 : 1, c.currentTime + 0.1, 0.6); bus.connect(this.music);
      let bar = 0, next = c.currentTime + 0.35; const B = SONG.beat * (mode === 'drive' ? 1.12 : 1);
      const tick = () => { if (this.paused2) { next = Math.max(next, c.currentTime + 0.1); return; } while (next < c.currentTime + 1.2) { this.bar(bar, next, B, bus, mode); next += B * 6; bar++; } };
      tick(); this.mt = setInterval(tick, 300);
    }
    bar(i, t, B, bus, mode) {
      const n = SONG.chords.length, ch = SONG.chords[i % n].map(midi), rep = Math.floor(i / n), sparse = mode === 'drive';
      const pl = (m, at, v, d) => { this.tone(hz(m), at, d, v, { type: 'triangle', a: 0.012, to: bus }); this.tone(hz(m) * 2, at, d * 0.5, v * 0.18, { to: bus }); };
      this.tone(hz(ch[0] - 12), t, B * 5.4, 0.13, { a: 0.03, to: bus }); if (!sparse) this.tone(hz(ch[0] - 5), t + B * 3, B * 2.6, 0.07, { a: 0.03, to: bus });
      [[1, 1], [2, 2], [3, 3], [4, 2], [5, 1]].forEach(([b, k]) => { if (!sparse || b % 2 === 1 || (i + b) % 3 === 0) pl(ch[k], t + b * B, sparse ? 0.06 : 0.046, B * 1.9); });
      // 走行中は旋律を 2 回に 1 回休む
      if (sparse && Math.floor(i / 4) % 2 === 1) return;
      if (rep % 3 === 2 && i % n < 8 && !sparse) return;
      let q = t; for (const s of SONG.tune[i % n].split(' ')) { const [nm, b] = s.split(':'); if (nm !== '-') this.chime(midi(nm), q, sparse ? 0.085 : 0.095, { to: bus, d: Math.max(0.8, b * B * 1.5) }); q += b * B; }
    }
    setVol(k, v) { this.vol[k] = v; if (!this.ctx) return; const g = k === 'bgm' ? this.music : this.se; g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
    suspend(on) { this.paused2 = on; if (!this.ctx) return; if (on) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); }
  }

  Object.assign(PG, { Sound, MELODY });
})();
