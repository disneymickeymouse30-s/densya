/*
 * cab.js  運転台の部品: 速度計、マスコン、停車リボン、懐中時計、信号の札、手袋、窓の雨
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const R = window.Rail;
  const { clamp, lerp } = R;
  const INK = '#26242b', PAPER = '#fbfaf6', ORANGE = '#f0883a', SEA = '#12788f', RED = '#d23b2c';
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

  /* ───────── 小さな絵 ───────── */
  const st = (w) => `fill="none" stroke="currentColor" stroke-width="${w || 2.4}" stroke-linecap="round" stroke-linejoin="round"`;
  /** 犬の足あと。爪のあとが付く */
  const PAW = '<path d="M12 12.2C14.7 12.2 15.8 14.400 17.200 16 19 18 18.300 21.100 15.600 21.400 14.200 21.600 13.300 20.900 12 20.900S9.800 21.600 8.400 21.400C5.700 21.100 5 18 6.800 16 8.200 14.400 9.300 12.200 12 12.200Z"/>' + [[4.7, 12.4, -26], [9.2, 8.4, -8], [14.8, 8.4, 8], [19.3, 12.4, 26]].map(([x, y, a]) => { const t = `transform="translate(${x} ${y}) rotate(${a})"`; return `<ellipse rx="2.100" ry="2.800" ${t}/><path d="M-.9-3.900Q-.8-5.900 0-6.900 .8-5.900 .9-3.900Z" ${t}/>`; }).join('');
  const ICON = {
    paw: `<g fill="currentColor">${PAW}</g>`,
    pause: '<path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
    play: '<path d="M8 5.2v13.6L19 12z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    skip: '<path d="M4 6v12l8-6zM12.5 6v12l8-6z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    back: `<path d="M14.5 5L7.5 12l7 7" ${st(3)}/>`,
    gear: `<circle cx="12" cy="12" r="3.2" ${st()}/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" ${st(2.8)}/>`,
    book: `<path d="M12 6.4C9.8 4.7 6.6 4.3 3.4 4.9v13c3.2-.6 6.4-.2 8.6 1.5 2.2-1.7 5.4-2.1 8.6-1.5v-13c-3.2-.6-6.4-.2-8.6 1.5zM12 6.4v13" ${st(2.2)}/>`,
    eye: `<path d="M2.6 12C5 7.6 8.3 5.6 12 5.6s7 2 9.4 6.4c-2.4 4.4-5.7 6.4-9.4 6.4S5 16.4 2.6 12z" ${st(2.2)}/><circle cx="12" cy="12" r="3.500" fill="currentColor"/><circle cx="10.800" cy="10.700" r="1.100" fill="#fff"/>`,
    horn: `<path d="M3.4 10v4h3.2l6 4.4V5.6l-6 4.4z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M16 9.2c1 1.7 1 3.9 0 5.6M19 6.8c2 3.1 2 7.3 0 10.4" ${st()}/>`,
    again: `<path d="M19.4 12a7.4 7.4 0 1 1-2.3-5.3M17.6 2.8v4.4h-4.4" ${st(2.6)}/>`,
    list: `<path d="M4 6.4h.01M8.6 6.4H20M4 12h.01M8.6 12H20M4 17.6h.01M8.6 17.6H20" ${st(2.6)}/>`,
    bed: `<path d="M3 18.4V7M3 14.8h18v3.6M21 14.8v-1.6a3.4 3.4 0 0 0-3.4-3.4h-7v5" ${st(2.2)}/><circle cx="6.8" cy="11.4" r="1.7" fill="currentColor"/>`,
  };
  const icon = (n, s) => `<svg class="ic" viewBox="0 0 24 24" width="${s || 22}" height="${s || 22}" aria-hidden="true">${ICON[n]}</svg>`;
  /** 白手袋の指差し(左を指す) */
  const HAND = `<svg viewBox="0 0 150 92" aria-hidden="true"><g stroke="${INK}" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M104 24L148 20V78L104 74Z" fill="#2c3350"/><path d="M100 20Q110 18 116 24V74Q110 80 100 78Z" fill="#fff"/>
    <path d="M12 31C5 31 3 36 3 39.6S6 48.4 13 48.4L56 50C51 52 51 60 57 61.6 53 64 54 71 60 72 58 77 62 80.6 68 80.6L88 80C97 79.6 103 74 104 66V34C100 25 92 21 82 20.6L70 13C63 9.6 57 14 61 20.4L67 29.6Z" fill="#fff"/>
    <path d="M57 61.6H76M60 72H76M56 50H74" fill="none"/><path d="M88 34Q92 44 88 54" fill="none" stroke-width="3" opacity=".45"/></g></svg>`;

  /* ───────── 速度計 ───────── */
  const DEG = Math.PI / 180;
  const dial = (v) => (-135 + clamp(v, 0, 100) * 2.7) * DEG; // 真上が 0、右回り
  const at = (r, a, cx, cy) => [(cx + Math.sin(a) * r).toFixed(2), (cy - Math.cos(a) * r).toFixed(2)];
  const arc = (r, a, b, cx, cy) => { const p = at(r, a, cx, cy), q = at(r, b, cx, cy); return `M${p}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${q}`; };

  class Meter {
    constructor(el) {
      const cx = 100, cy = 112; let t = '';
      for (let v = 0; v <= 100; v += 5) { const a = dial(v), big = v % 20 === 0, p = at(76, a, cx, cy), q = at(big ? 64 : v % 10 ? 71 : 68, a, cx, cy); t += `<path d="M${p}L${q}" stroke-width="${big ? 4 : 2.2}"/>`; }
      let n = ''; for (let v = 0; v <= 100; v += 20) { const p = at(49, dial(v), cx, cy); if (v > 0 && v < 100) n += `<text x="${p[0]}" y="${(+p[1] + 7).toFixed(1)}">${v}</text>`; }
      el.innerHTML = `<svg viewBox="0 0 200 208" role="img" aria-label="速度計 km/h">
        <circle cx="100" cy="112" r="94" fill="${INK}"/><circle cx="100" cy="112" r="90.500" fill="#efc890"/><circle cx="100" cy="112" r="83.500" fill="${INK}"/><circle class="m-face" cx="100" cy="112" r="80"/>
        ${[1, -1].map((s) => `<g class="m-ear" transform="translate(${s < 0 ? 200 : 0} 0) scale(${s} 1)"><path d="M73 22C61 7 41 2 26 10 10 19 2 44 4 75 4.600 83 12 85 17 78 24 67 28 56 39 45 49 35 62 31 73 22Z" fill="${INK}"/><path class="ear" d="M62 20C52 11 39 9.500 30 15 18 22 11 44 11 72 18 60 24 49 35 39 43 31 53 27 62 20Z"/></g>`).join('')}
        <path class="m-over" fill="none" stroke-width="8"/><g class="m-tick" fill="none" stroke-linecap="round">${t}</g><g class="m-num" text-anchor="middle">${n}</g>
        <path class="m-next" d="M100 26L93.500 40H106.500Z"/><path class="m-lim" d="M100 22L91 42H109Z"/>
        <text class="m-v" x="100" y="182" text-anchor="middle">0</text>
        <g class="m-needle"><path d="M96 120L98.600 44Q100 40 101.400 44L104 120Z"/><path d="M95.500 118L97 132H103L104.500 118Z"/></g>
        <g transform="translate(100 112)"><circle r="13" fill="${INK}"/><g transform="translate(-7.700 -8) scale(.64)" fill="#f2a3a0">${PAW}</g></g></svg>`;
      const q = (s) => el.querySelector(s);
      this.el = el; this.needle = q('.m-needle'); this.over = q('.m-over'); this.v = q('.m-v'); this.lim = q('.m-lim'); this.next = q('.m-next'); this.svg = q('svg');
      this.a = -135; this.L = -1; this.N = -2; this.t = '';
    }
    update(V, limit, next, dt) {
      this.a = damp(this.a, dial(V) / DEG, 16, dt);
      this.needle.setAttribute('transform', `rotate(${this.a.toFixed(2)} 100 112)`);
      const t = String(Math.floor(V + 0.02)); if (t !== this.t) this.v.textContent = this.t = t;
      if (limit !== this.L) { this.L = limit; const l = Math.min(limit, 100); this.over.setAttribute('d', l < 100 ? arc(76, dial(l), dial(100), 100, 112) : ''); this.lim.setAttribute('transform', `rotate(${dial(l) / DEG} 100 112)`); }
      if (next !== this.N) { this.N = next; this.next.style.display = next === null ? 'none' : ''; if (next !== null) this.next.setAttribute('transform', `rotate(${dial(next) / DEG} 100 112)`); }
      this.el.classList.toggle('hot', V > limit + 1.5);
    }
  }

  /* ───────── 懐中時計 ───────── */
  class Watch {
    constructor(el) {
      let t = ''; for (let i = 0; i < 12; i++) { const a = i * 30 * DEG, p = at(38, a, 50, 56), q = at(i % 3 ? 34 : 31, a, 50, 56); t += `<path d="M${p}L${q}" stroke-width="${i % 3 ? 2 : 3.4}"/>`; }
      el.innerHTML = `<svg viewBox="0 0 100 104" role="img" aria-label="懐中時計"><path d="M44 8Q50-1 56 8" fill="none" stroke="${INK}" stroke-width="4"/><rect x="43" y="7" width="14" height="9" rx="3" fill="#b8b2a4" stroke="${INK}" stroke-width="3"/><circle cx="50" cy="56" r="45" fill="#d6d0c2" stroke="${INK}" stroke-width="3.400"/><circle class="w-face" cx="50" cy="56" r="39" stroke="${INK}" stroke-width="2"/><g class="w-tick" fill="none" stroke-linecap="round">${t}</g><path class="w-h" d="M50 60V36" stroke-width="5.400"/><path class="w-m" d="M50 62V25" stroke-width="3.600"/><path class="w-s" d="M50 66V21" stroke-width="1.800"/><circle cx="50" cy="56" r="3.400" fill="${RED}"/></svg>`;
      this.h = el.querySelector('.w-h'); this.m = el.querySelector('.w-m'); this.s = el.querySelector('.w-s'); this.k = -1;
    }
    update(clock) {
      const k = Math.floor(clock); if (k === this.k) return; this.k = k;
      const r = (e, a) => e.setAttribute('transform', `rotate(${a.toFixed(2)} 50 56)`);
      r(this.h, (k / 120) % 360); r(this.m, (k / 10) % 360); r(this.s, (k % 60) * 6);
    }
  }

  /* ───────── 信号の札(上から 黄・赤・黄・緑) ───────── */
  const LAMP = { R: [1], YY: [0, 2], Y: [2], YG: [0, 3], G: [3] };
  const LCOL = ['#ffc61f', '#ff4a36', '#ffc61f', '#2fe08c'];
  const signalSVG = (a) => `<svg class="sig" viewBox="0 0 26 66" aria-hidden="true"><rect x="1.500" y="1.500" width="23" height="63" rx="11.500" fill="#17161b" stroke="#fff" stroke-width="2"/>${[0, 1, 2, 3].map((i) => `<circle cx="13" cy="${11.6 + i * 14.3}" r="5.600" fill="${LAMP[a].includes(i) ? LCOL[i] : '#3b3943'}"/>`).join('')}</svg>`;

  /* ───────── マスコン ───────── */
  const ORDER = []; for (let n = R.NOTCH_MIN; n <= R.NOTCH_MAX; n++) ORDER.push(n);
  const GAP = {}; { let y = 0; for (const n of ORDER) { if (n > R.NOTCH_MIN) y += n === -7 ? 1.75 : n === 0 || n === 1 ? 1.35 : 1; GAP[n] = y; } }
  const TOTAL = GAP[R.NOTCH_MAX];

  class Lever {
    /** onNotch(n) は 1 段動くたびに呼ばれる */
    constructor(el, onNotch) {
      this.el = el; this.on = onNotch; this.n = -4; this.want = -4; this.inv = false; this.locked = false; this.t = 0;
      el.innerHTML = `<div class="lv-end lv-top"></div><div class="lv-well"><div class="lv-slot"></div><div class="lv-auto" hidden>自動</div>${ORDER.map((n) => `<span class="lv-n ${[-6, -4, -2, 1, 3].includes(n) ? 'alt ' : ''}${n < 0 ? (n === -8 ? 'eb' : 'b') : n > 0 ? 'p' : 'n'}" data-n="${n}">${R.notchName(n)}</span>`).join('')}<div class="lv-knob"><b></b></div></div><div class="lv-end lv-bot"></div>`;
      this.well = el.querySelector('.lv-well'); this.knob = el.querySelector('.lv-knob'); this.txt = el.querySelector('.lv-knob b'); this.auto = el.querySelector('.lv-auto');
      this.top = el.querySelector('.lv-top'); this.bot = el.querySelector('.lv-bot'); this.marks = [...el.querySelectorAll('.lv-n')];
      const w = this.well;
      w.setAttribute('role', 'slider'); w.setAttribute('aria-orientation', 'vertical'); w.setAttribute('aria-label', 'レバー(上下でブレーキと加速)'); w.setAttribute('aria-valuemin', R.NOTCH_MIN); w.setAttribute('aria-valuemax', R.NOTCH_MAX); w.tabIndex = 0;
      let grab = null;
      const y = (e) => e.clientY - w.getBoundingClientRect().top;
      w.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return; e.preventDefault(); w.focus({ preventScroll: true });
        try { w.setPointerCapture(e.pointerId); } catch (_) { /* 合成イベントでは取れない */ }
        const p = y(e), k = this.y(this.n); grab = { id: e.pointerId, off: Math.abs(p - k) < 30 ? p - k : 0 }; this.el.classList.add('held'); this.want = this.near(p - grab.off);
      });
      w.addEventListener('pointermove', (e) => { if (grab && e.pointerId === grab.id) this.want = this.near(y(e) - grab.off); });
      const end = (e) => { if (grab && e.pointerId === grab.id) { grab = null; this.el.classList.remove('held'); } };
      w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end); w.addEventListener('lostpointercapture', end);
      el.addEventListener('wheel', (e) => { e.preventDefault(); this.wh = (this.wh || 0) + e.deltaY; if (Math.abs(this.wh) > 38) { this.nudge(this.wh > 0 ? 1 : -1); this.wh = 0; } }, { passive: false });
      this.flip(false);
    }
    /** 画面の上下で 1 段。d = 1 で下へ */
    nudge(d) { this.want = clamp(this.want + (this.inv ? -d : d), R.NOTCH_MIN, R.NOTCH_MAX); }
    go(n) { this.want = clamp(n, R.NOTCH_MIN, R.NOTCH_MAX); }
    flip(inv) { this.inv = inv; this.top.textContent = inv ? '加速' : 'ブレーキ'; this.bot.textContent = inv ? 'ブレーキ' : '加速'; this.top.className = 'lv-end lv-top ' + (inv ? 'p' : 'b'); this.bot.className = 'lv-end lv-bot ' + (inv ? 'b' : 'p'); this.layout(); }
    layout() { this.H = this.well.clientHeight || 280; this.pad = 22; this.el.classList.toggle('thin', Math.abs(this.y(-5) - this.y(-4)) < 15); for (const m of this.marks) m.style.transform = `translateY(${this.y(+m.dataset.n).toFixed(1)}px)`; this.show(this.n, true); }
    y(n) { const k = GAP[n] / TOTAL, L = this.H - this.pad * 2; return this.pad + (this.inv ? 1 - k : k) * L; }
    near(p) { let b = 0, m = 1e9; for (const n of ORDER) { const d = Math.abs(this.y(n) - p); if (d < m) { m = d; b = n; } } return b; }
    /** 追いつくまで 1 段ずつ動かす。戻り値は新しい段(変わらなければ null) */
    step(dt) {
      this.t -= dt; if (this.want === this.n || this.t > 0) return;
      const prev = this.n, n = this.n + (this.want > this.n ? 1 : -1); this.t = 0.036; this.show(n); this.on(n, prev);
    }
    show(n, force) {
      if (n === this.n && !force && this.shown) return; this.shown = true; this.n = n;
      this.knob.style.transform = `translateY(${this.y(n).toFixed(1)}px)`; this.txt.textContent = R.notchName(n);
      this.knob.className = 'lv-knob ' + (n === -8 ? 'eb' : n < 0 ? 'b' : n > 0 ? 'p' : 'n');
      for (const m of this.marks) m.classList.toggle('on', +m.dataset.n === n);
      this.well.setAttribute('aria-valuenow', n); this.well.setAttribute('aria-valuetext', n === 0 ? '切り' : n === -8 ? '非常ブレーキ' : (n > 0 ? '加速 ' : 'ブレーキ ') + Math.abs(n));
    }
    sync(n) { this.want = n; this.show(n); }
    /** 先輩のおすすめの段に印を付ける。null で消す */
    tip(n) { if (n === this.tn) return; this.tn = n; for (const m of this.marks) m.classList.toggle('tip', +m.dataset.n === n); }
    force(n) { if (n === this.fn) return; this.fn = n; this.auto.hidden = n === null; if (n !== null) this.auto.style.transform = `translateY(${this.y(n).toFixed(1)}px)`; }
  }

  /* ───────── 停車リボン ───────── */
  const BONE = 'M-7.500-2.900H7.500A4.300 4.300 0 1 1 13.400 0 4.300 4.300 0 1 1 7.500 2.900H-7.500A4.300 4.300 0 1 1-13.400 0 4.300 4.300 0 1 1-7.500-2.900Z', BONE2 = new Path2D(BONE);
  const PAW2 = [[0, 4.4, 5.6, 4.3, 0], [-7.6, -0.6, 2.2, 2.9, -0.45], [-2.9, -4.8, 2.2, 3, -0.14], [2.9, -4.8, 2.2, 3, 0.14], [7.6, -0.6, 2.2, 2.9, 0.45], [-9.9, -4.9, 0.8, 1.7, -0.45], [-3.7, -9.6, 0.8, 1.7, -0.14], [3.7, -9.6, 0.8, 1.7, 0.14], [9.9, -4.9, 0.8, 1.7, 0.45]];

  class Ribbon {
    constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.R = 0; this.T = 0; this.hit = 0; }
    layout() {
      const b = this.c.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, 2);
      this.w = b.width; this.h = b.height; this.c.width = Math.max(1, Math.round(b.width * k)); this.c.height = Math.max(1, Math.round(b.height * k)); this.k = k;
    }
    draw(d, dt, night) {
      const g = this.g, w = this.w, h = this.h; if (!w || !h) return;
      const V = d.V, x = d.train.x, dist = d.dist, stop = d.state === 'run', n = d.effective;
      // 範囲は速さと残り距離に合わせて伸び縮みする
      let want = clamp((V * V) / 7.2 + 120, 240, 820); if (dist > 0 && dist * 1.13 < want) want = Math.max(dist * 1.13, 14);
      this.R = this.R ? damp(this.R, want, 3.2, dt) : want;
      const top = clamp(Math.max(V * 1.3, Math.min(d.limit, V + 34) * 1.12), 14, 108); this.T = this.T ? damp(this.T, top, 3.2, dt) : top;
      const L = 22, B = h - 15, X = (m) => L + (m / this.R) * (w - L - 20), Y = (v) => B - (v / this.T) * (B - 12);
      const ink = night ? '#f4ead6' : INK, rail = night ? 'rgba(244,234,214,.28)' : 'rgba(38,36,43,.2)';
      g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, w, h);
      // 目盛り
      g.strokeStyle = rail; g.lineWidth = 1; g.beginPath(); for (let v = 20; v < this.T; v += 20) { g.moveTo(L, Y(v)); g.lineTo(w, Y(v)); } g.stroke();
      g.strokeStyle = ink; g.lineWidth = 1.6; g.beginPath(); g.moveTo(L - 12, B); g.lineTo(w, B); g.stroke();
      // 制限の段(曲線と信号)
      const cons = d.constraints(this.R).filter((c) => c.d >= 0), sig = cons.filter((c) => c.kind === 'signal'), N = Math.max(24, Math.round(w / 4)), lim = [];
      for (let i = 0; i <= N; i++) { const m = (i / N) * this.R; let v = Math.min(d.path.limit(x + m), m < 1 ? 999 : 999); for (let j = sig.length - 1; j >= 0; j--) if (m >= sig[j].d) { v = Math.min(v, sig[j].v); break; } if (d.sigLimit < 900 && !d.path.signals.some((q) => q.x > x && q.x <= x + m)) v = Math.min(v, d.sigLimit); lim.push(v); }
      g.beginPath(); g.moveTo(X(0) - 14, 0); g.lineTo(X(0) - 14, Y(lim[0])); lim.forEach((v, i) => { const px = X((i / N) * this.R); if (i && lim[i - 1] !== v) g.lineTo(px, Y(lim[i - 1])); g.lineTo(px, Y(v)); }); g.lineTo(w, Y(lim[N])); g.lineTo(w, 0); g.closePath();
      g.fillStyle = night ? 'rgba(255,96,72,.2)' : 'rgba(210,59,44,.13)'; g.fill();
      // 理想のブレーキの帯
      const rain = d.rain, a1 = rain ? 1.15 : 1.4, a2 = rain ? 1.75 : 2.3, tg = cons.map((c) => [c.d, c.v]); if (dist < this.R * 1.4 && dist > 0) tg.push([dist, 0]);
      if (tg.length) {
        const env = (m, a) => { let v = 999; for (const [q, z] of tg) if (q >= m) v = Math.min(v, Math.sqrt(z * z + 7.2 * a * (q - m))); return v; }, hi = [], lo = [];
        const M = 60; for (let i = 0; i <= M; i++) { const m = Math.min(this.R, dist > 0 ? dist : 1e9) * (1 - Math.pow(1 - i / M, 1.6)), l = lim[Math.min(N, Math.round((m / this.R) * N))]; hi.push([X(m), Y(Math.min(l, env(m, a2)))]); lo.push([X(m), Y(Math.min(l, env(m, a1)))]); }
        g.beginPath(); hi.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); for (let i = lo.length - 1; i >= 0; i--) g.lineTo(lo[i][0], lo[i][1]); g.closePath(); g.fillStyle = night ? 'rgba(255,164,86,.62)' : 'rgba(240,136,58,.55)'; g.fill();
      }
      // 制限の線と札
      g.strokeStyle = night ? '#ff8a70' : RED; g.lineWidth = 2; g.setLineDash([]); g.beginPath(); lim.forEach((v, i) => { const px = X((i / N) * this.R); if (!i) { g.moveTo(L - 12, Y(v)); } else if (lim[i - 1] !== v) { g.lineTo(px, Y(lim[i - 1])); } g.lineTo(px, Y(v)); }); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 13px Maru, sans-serif'; let lx = -99;
      lim.forEach((v, i) => { if (v > 900 || (i && lim[i - 1] === v)) return; const px = i ? X((i / N) * this.R) + 15 : 62; if (px - lx < 34 || px > w - 12) return; lx = px; const py = Y(v) > 25 ? Y(v) - 12 : clamp(Y(v) + 12, 11, B - 12); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.rect(px - 12.5, py - 9, 25, 18); g.fill(); g.stroke(); g.fillStyle = INK; g.fillText(String(v), px, py + 0.5); });
      // 信号
      for (const q of d.path.signals) { const m = q.x - x; if (m < 0 || m > this.R) continue; const px = X(m); g.strokeStyle = rail; g.lineWidth = 1.4; g.beginPath(); g.moveTo(px, 8); g.lineTo(px, B); g.stroke(); const on = { R: '#ff4a36', YY: '#ffc61f', Y: '#ffc61f', YG: '#ffc61f', G: '#1fc27a' }[q.aspect]; g.fillStyle = on; g.strokeStyle = INK; g.lineWidth = 1.8; g.beginPath(); g.arc(px, 7, 4.6, 0, 7); g.fill(); g.stroke(); }
      // この先の速さ(点線)
      const acc = n > 0 ? d.train.u + R.gradeAccel(d.path.grade(x)) : -R.BRAKE[-n] * (rain && n <= -6 ? 0.6 : 1) + R.gradeAccel(d.path.grade(x)) - R.resistance(V); let end = null;
      if (stop && V > 0.5) {
        const far = acc < -0.05 ? (V * V) / (-7.2 * acc) : 1e9, reach = Math.min(far, this.R, n > 0 ? 150 : 1e9); end = far;
        g.strokeStyle = ink; g.lineWidth = 2.4; g.setLineDash([1, 6]); g.lineCap = 'round'; g.beginPath(); g.moveTo(X(0), Y(V)); for (let i = 1; i <= 40; i++) { const m = reach * (1 - Math.pow(1 - i / 40, 2)); g.lineTo(X(m), Y(Math.sqrt(Math.max(0, V * V + 7.2 * acc * m)))); } g.stroke(); g.setLineDash([]);
      }
      // 骨 = 停止位置
      if (d.target && dist < this.R * 1.02 && dist > -8) {
        const ok = end !== null && Math.abs(end - dist) < Math.max(d.mode.tol, dist * 0.06); this.hit = damp(this.hit, ok ? 1 : 0, 10, dt);
        g.save(); g.translate(X(Math.max(0, dist)), B - 1); const s = 0.86 + this.hit * 0.34; g.scale(s, s); g.lineWidth = 2.4; g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = this.hit > 0.5 ? '#35c08a' : '#fffdf6'; g.fill(BONE2); g.stroke(BONE2); g.restore();
      }
      // 肉球 = 自分
      const hot = V > d.limit + 1.5; g.save(); g.translate(X(0), clamp(Y(V), 13, B - 3)); g.lineWidth = 5; g.strokeStyle = night ? '#1f1d26' : '#fff'; g.fillStyle = hot ? RED : INK; if (night && !hot) g.fillStyle = '#ffd9a8';
      for (const pass of [0, 1]) for (const [a, b, rx, ry, r] of PAW2) { g.beginPath(); g.ellipse(a, b, rx, ry, r, 0, 7); if (pass) g.fill(); else g.stroke(); } g.restore();
    }
  }

  /* ───────── 窓の雨とワイパー ───────── */
  class Glass {
    constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.on = false; this.d = []; this.t = 0; }
    layout() { const b = this.c.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, 1.5); this.w = b.width; this.h = b.height; this.k = k; this.c.width = Math.max(1, Math.round(b.width * k)); this.c.height = Math.max(1, Math.round(b.height * k)); this.d = []; }
    set(on) { this.on = on; this.c.hidden = !on; this.d = []; if (on) this.layout(); }
    step(dt, V, dry) {
      if (!this.on || !this.w) return; const g = this.g, w = this.w, h = this.h, rate = dry ? 0 : (26 + V * 0.9) * Math.min(1.6, (w * h) / 2e5);
      this.acc = (this.acc || 0) + rate * dt;
      while (this.acc > 1) { this.acc--; if (this.d.length < 230) this.d.push({ x: Math.random() * w, y: Math.random() * h, r: 1.6 + Math.pow(Math.random(), 2.2) * 5.4, a: 0, s: Math.random() }); }
      // ワイパー。2 本が同じ向きに振れる
      const T = V > 50 ? 1.7 : 2.3; this.t += dt; const ph = (this.t / T) % 1, sw = ph < 0.62 ? 0.5 - 0.5 * Math.cos((ph / 0.62) * Math.PI * 2) : 0, a0 = this.ang || -1.25, a1 = -1.25 + sw * 2.3; this.ang = a1;
      const arms = [[w * 0.3, h * 1.06], [w * 0.8, h * 1.06]], len = Math.min(h * 0.98, w * 0.62), lo = Math.min(a0, a1) - 0.03, hi = Math.max(a0, a1) + 0.03;
      if (hi - lo > 0.065) this.d = this.d.filter((p) => !arms.some(([ax, ay]) => { const dx = p.x - ax, dy = ay - p.y, r = Math.hypot(dx, dy); if (r > len || r < len * 0.12) return false; const a = Math.atan2(dx, dy); return a > lo && a < hi; }));
      g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, w, h);
      const run = V * 0.55; for (const p of this.d) { p.a = Math.min(1, p.a + dt * 7); if (p.r > 3.4) { p.y += (12 + p.r * 5 + run) * dt * p.s; p.x += (p.x - w / 2) * 0.0016 * run * dt * 10; } }
      this.d = this.d.filter((p) => p.y < h + 8);
      for (const p of this.d) { g.globalAlpha = 0.5 * p.a; g.fillStyle = '#dfe9ec'; g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 1.18, 0, 0, 7); g.fill(); g.globalAlpha = 0.34 * p.a; g.fillStyle = '#33454d'; g.beginPath(); g.ellipse(p.x, p.y - p.r * 0.24, p.r * 0.8, p.r * 0.84, 0, 0, 7); g.fill(); g.globalAlpha = 0.9 * p.a; g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x - p.r * 0.32, p.y + p.r * 0.46, p.r * 0.24, 0, 7); g.fill(); }
      g.globalAlpha = 1; g.lineCap = 'round';
      for (const [ax, ay] of arms) { const s = Math.sin(a1), c = -Math.cos(a1); g.strokeStyle = 'rgba(28,27,33,.92)'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + s * len * 0.62, ay + c * len * 0.62); g.stroke(); g.lineWidth = 5.4; g.beginPath(); g.moveTo(ax + s * len * 0.24, ay + c * len * 0.24); g.lineTo(ax + s * len, ay + c * len); g.stroke(); }
    }
  }

  const paws = (n, max) => `<span class="paws" role="img" aria-label="肉球 ${max || 5} つのうち ${n} つ">${Array.from({ length: max || 5 }, (_, i) => `<svg class="${i < n ? 'on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><g>${PAW}</g></svg>`).join('')}</span>`;
  void lerp; void PAPER; void ORANGE; void SEA;
  Object.assign(PG, { Meter, Watch, Lever, Ribbon, Glass, icon, signalSVG, HAND, PAW, BONE, pawRow: paws });
})();
