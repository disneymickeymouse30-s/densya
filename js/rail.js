/*
 * rail.js  線路と運転のきまり(描画も音もなし)
 *
 * ブラウザでは window.Rail、Node では require('./rail.js') で使う。
 * 長さは m、時刻は 0 時からの秒、速度は内部が m/s・表示が km/h、
 * 加速度はこの世界の慣習に合わせて km/h/s(1 秒で何 km/h 変わるか)。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Rail = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const G = 9.80665;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ───────── 路線 ───────── */

  const LINE_NAME = 'パグ目線';
  const COMPANY = '巴具ヶ浦鉄道';
  const LEN = 12300;
  const TRAIN_LEN = 54; // 18 m × 3 両

  // s は起点(首輪側)からの距離。駅の中心。
  const STATIONS = [
    { id: 'kubiwa', name: '首輪', kana: 'くびわ', roma: 'Kubiwa', s: 150, look: 'terminal' },
    { id: 'shiwa', name: '皺町', kana: 'しわまち', roma: 'Shiwamachi', s: 1180, look: 'arcade' },
    { id: 'taremimi', name: '垂耳橋', kana: 'たれみみばし', roma: 'Taremimibashi', s: 2330, look: 'river' },
    { id: 'hinata', name: '日向台', kana: 'ひなただい', roma: 'Hinatadai', s: 3700, look: 'suburb' },
    { id: 'anahori', name: '穴掘', kana: 'あなほり', roma: 'Anahori', s: 5150, look: 'country' },
    { id: 'makio', name: '巻尾峠', kana: 'まきおとうげ', roma: 'Makio-toge', s: 7050, look: 'mountain' },
    { id: 'oteura', name: '御手浦', kana: 'おてうら', roma: 'Oteura', s: 9150, look: 'port' },
    { id: 'sasami', name: '笹身浜', kana: 'ささみはま', roma: 'Sasamihama', s: 10550, look: 'beach' },
    { id: 'kurohana', name: '黒鼻岬', kana: 'くろはなみさき', roma: 'Kurohana-misaki', s: 12120, look: 'cape' },
  ];

  // 曲線: [始まり, 終わり, 半径(右が +, 左が -)]
  const CURVES = [
    [420, 700, 500], [700, 1000, -450], [1330, 1600, -600], [1700, 1950, 400],
    [2900, 3200, 500], [3260, 3500, -400], [3900, 4300, -700], [4700, 4950, 600],
    [5350, 5650, 350], [5700, 6000, -350], [6300, 6550, -350], [6600, 6850, 350],
    [7400, 7800, 900], [8000, 8300, -450], [8500, 8800, 500], [9400, 9750, -500],
    [9950, 10250, 450], [10800, 11200, 400], [11200, 11600, -400],
  ];
  const EASE = 60; // 緩和曲線の長さ

  // 高さ(標高 m)の折れ点。あいだは直線、角は丸める。
  const HEIGHTS = [
    [-600, 10], [1400, 10], [1900, 12.5], [2250, 14], [2950, 14], [3450, 23], [3950, 23],
    [4350, 19], [5400, 19], [6800, 48], [7250, 48.5], [8880, 6], [9420, 6], [9700, 9],
    [10100, 5], [10850, 5], [11450, 16], [11800, 15], [13200, 15],
  ];

  // 制限: [始まり, 終わり, km/h, 向き(省略 = 両方, 1 = 下り, -1 = 上り)]
  const LIMITS = [
    [420, 700, 75], [700, 1000, 70], [1330, 1600, 80], [1700, 1950, 65], [2900, 3200, 75],
    [3260, 3500, 65], [4700, 4950, 80], [5350, 6000, 60], [6300, 6850, 60], [7250, 8000, 75, 1],
    [8000, 8300, 70], [8300, 8800, 75], [9400, 9750, 75], [9950, 10250, 70], [10800, 11600, 65],
    [11940, 12070, 45, 1], [12070, 12300, 30, 1], [200, 380, 45, -1], [0, 200, 30, -1],
  ];

  const TUNNELS = [[6010, 6250], [7270, 7960]];
  const BRIDGES = [[2520, 2700], [11640, 11720]];
  const CROSSINGS = [560, 1450, 3010, 4480, 9560, 10390];
  const ENDS = [95, 12180]; // 車止め

  class Line {
    constructor() {
      this.len = LEN;
      this.ds = 2;
      this.s0 = -500;
      this.s1 = LEN + 700;
      const n = Math.round((this.s1 - this.s0) / this.ds) + 1;
      this.n = n;
      this.X = new Float64Array(n);
      this.Z = new Float64Array(n);
      this.Y = new Float64Array(n);
      this.P = new Float64Array(n); // 向き(ラジアン、右回りが +)
      this.K = new Float64Array(n); // 曲率 1/m
      this.R = new Float64Array(n); // 勾配 ‰
      let x = 0, z = 0, psi = 0;
      for (let i = 0; i < n; i++) {
        const s = this.s0 + i * this.ds;
        const k = curvatureOf(s);
        this.K[i] = k;
        this.P[i] = psi;
        this.X[i] = x;
        this.Z[i] = z;
        const mid = psi + k * this.ds * 0.5;
        x += Math.sin(mid) * this.ds;
        z -= Math.cos(mid) * this.ds;
        psi += k * this.ds;
      }
      // 高さは ±45 m の平均で角を丸める
      const raw = new Float64Array(n);
      for (let i = 0; i < n; i++) raw[i] = heightOf(this.s0 + i * this.ds);
      const w = 22;
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let j = -w; j <= w; j++) sum += raw[clamp(i + j, 0, n - 1)];
        this.Y[i] = sum / (2 * w + 1);
      }
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
        this.R[i] = ((this.Y[b] - this.Y[a]) / ((b - a) * this.ds)) * 1000;
      }
    }
    _at(arr, s) {
      const f = clamp((s - this.s0) / this.ds, 0, this.n - 1.001);
      const i = f | 0;
      return lerp(arr[i], arr[i + 1], f - i);
    }
    curvature(s) { return this._at(this.K, s); }
    grade(s) { return this._at(this.R, s); }
    height(s) { return this._at(this.Y, s); }
    heading(s) { return this._at(this.P, s); }
    // 線路の傾き(カント)。右カーブで右下がり = +
    cant(s) { return clamp(this.curvature(s) * 26, -0.085, 0.085); }
    /** 中心線から右へ d、上へ h ずれた点 */
    pose(s, d, h, out) {
      const o = out || {};
      const f = clamp((s - this.s0) / this.ds, 0, this.n - 1.001);
      const i = f | 0, t = f - i;
      const psi = lerp(this.P[i], this.P[i + 1], t);
      o.psi = psi;
      o.x = lerp(this.X[i], this.X[i + 1], t) + Math.cos(psi) * (d || 0);
      o.z = lerp(this.Z[i], this.Z[i + 1], t) + Math.sin(psi) * (d || 0);
      o.y = lerp(this.Y[i], this.Y[i + 1], t) + (h || 0);
      return o;
    }
    inTunnel(s) { return TUNNELS.some((t) => s > t[0] && s < t[1]); }
  }

  function curvatureOf(s) {
    for (const [a, b, r] of CURVES) {
      if (s <= a || s >= b) continue;
      const e = Math.min(EASE, (b - a) / 2);
      const t = Math.min(1, (s - a) / e, (b - s) / e);
      return t / r;
    }
    return 0;
  }
  function heightOf(s) {
    const H = HEIGHTS;
    if (s <= H[0][0]) return H[0][1];
    for (let i = 1; i < H.length; i++) {
      if (s <= H[i][0]) return lerp(H[i - 1][1], H[i][1], (s - H[i - 1][0]) / (H[i][0] - H[i - 1][0]));
    }
    return H[H.length - 1][1];
  }

  /* ───────── 走る向きに合わせた線路 ─────────
   * x は「その列車が進むほど増える」距離。下りなら x = s、上りなら x = LEN - s。
   */

  const ASPECT = {
    R: { name: '停止', v: 0 },
    YY: { name: '警戒', v: 25 },
    Y: { name: '注意', v: 45 },
    YG: { name: '減速', v: 65 },
    G: { name: '進行', v: 999 },
  };
  const NUM = ['零', '一', '二', '三', '四', '五', '六'];

  class Path {
    constructor(line, dir, vmax) {
      this.line = line;
      this.dir = dir;
      this.vmax = vmax;
      const X = (s) => (dir > 0 ? s : LEN - s);
      this.zones = LIMITS.filter((z) => !z[3] || z[3] === dir)
        .map((z) => ({ x0: Math.min(X(z[0]), X(z[1])), x1: Math.max(X(z[0]), X(z[1])), v: z[2] }))
        .sort((a, b) => a.x0 - b.x0);
      this.end = X(ENDS[dir > 0 ? 1 : 0]);
      this.stations = STATIONS.map((st, i) => ({ i, st, c: X(st.s), x: X(st.s) + TRAIN_LEN / 2 }))
        .sort((a, b) => a.c - b.c);
      // 信号: 駅の手前に場内、出口に出発、あいだを閉塞で区切る
      const sig = [];
      this.stations.forEach((a, k) => {
        if (k > 0) sig.push({ x: a.c - 150, kind: 'home', name: '場内', station: a.i });
        if (k < this.stations.length - 1) {
          sig.push({ x: a.c + 60, kind: 'start', name: '出発', station: a.i });
          const from = a.c + 60, to = this.stations[k + 1].c - 150;
          const m = Math.max(1, Math.ceil((to - from) / 560));
          for (let j = 1; j < m; j++) {
            sig.push({ x: from + ((to - from) * j) / m, kind: 'block', name: '第' + NUM[m - j] + '閉塞' });
          }
        }
      });
      sig.sort((a, b) => a.x - b.x);
      sig.forEach((g, i) => { g.i = i; g.aspect = 'G'; });
      this.signals = sig;
    }
    s(x) { return this.dir > 0 ? x : LEN - x; }
    x(s) { return this.dir > 0 ? s : LEN - s; }
    grade(x) { return this.dir * this.line.grade(this.s(x)); }
    curvature(x) { return this.dir * this.line.curvature(this.s(x)); }
    /** 先頭が x のときの制限。最後尾が抜けるまで続く */
    limit(x) {
      let v = this.vmax;
      for (const z of this.zones) {
        if (z.x0 > x) break;
        if (x <= z.x1 + TRAIN_LEN && z.v < v) v = z.v;
      }
      return v;
    }
    /** この先 range m のあいだで、いまより低くなる制限(近い順) */
    ahead(x, range) {
      const now = this.limit(x), out = [];
      for (const z of this.zones) {
        if (z.x0 <= x) continue;
        if (z.x0 > x + range) break;
        if (z.v < now) out.push({ d: z.x0 - x, v: z.v, kind: 'zone' });
      }
      return out;
    }
  }

  /* ───────── 車両 ───────── */

  const NOTCH_MAX = 4;
  const NOTCH_MIN = -8; // 非常
  const POWER = [0, 0.9, 1.6, 2.3, 3.0];
  const POWER_BASE = [0, 18, 28, 38, 45];
  const BRAKE = [0, 0.55, 1.1, 1.65, 2.2, 2.75, 3.3, 3.9, 5.2];
  const TAU_POWER = 0.8;
  const TAU_BRAKE = 0.45;

  const notchName = (n) => (n === 0 ? 'N' : n > 0 ? 'P' + n : n === NOTCH_MIN ? '非常' : 'B' + -n);
  /** 走行抵抗。止まる寸前は重くなる */
  const resistance = (V) => 0.055 + 0.0008 * V + 0.000018 * V * V + (V < 2.5 ? 0.18 * (1 - V / 2.5) : 0);
  const gradeAccel = (permil) => -(permil / 1000) * G * 3.6; // 下り坂で +

  function tractive(n, V, rain) {
    if (n <= 0) return 0;
    const b = POWER_BASE[n];
    let a = POWER[n];
    if (V > b) a *= b / V;
    if (V > 2 * b) a *= (2 * b) / V;
    if (rain && n === 4 && V < 24) a = 1.5; // 空転
    return a;
  }

  class Train {
    constructor() {
      this.x = 0;
      this.v = 0; // m/s
      this.u = 0; // いま出ている力(+ 加速, - ブレーキ) km/h/s
      this.felt = 0;
      this.jerk = 0;
      this.slip = false;
      this.stopJolt = 0;
    }
    get V() { return this.v * 3.6; }
    /** 1 コマ進める。env = {grade ‰, rain, drive: 力行してよいか} */
    step(dt, n, env) {
      const V = this.V;
      let target = 0;
      this.slip = false;
      if (n > 0) {
        target = env.drive === false ? 0 : tractive(n, V, env.rain);
        if (env.rain && n === 4 && V < 24 && env.drive !== false) this.slip = true;
      } else if (n < 0) {
        let b = BRAKE[-n];
        if (env.rain && n <= -6 && V > 6) { b = 2.5; this.slip = true; } // 滑走
        target = -b;
      }
      const tau = target < this.u ? (this.u > 0.05 ? 0.3 : TAU_BRAKE) : this.u < -0.05 ? TAU_BRAKE : TAU_POWER;
      const before = this.felt;
      this.u += (target - this.u) * (1 - Math.exp(-dt / tau));
      this.stopJolt = 0;
      this.jerk = 0;
      const ga = gradeAccel(env.grade || 0);
      const r = resistance(V);
      const dV = (this.u + ga - r) * dt;
      if (this.v <= 0) {
        // 停まっているあいだは転動しない
        if (this.u + ga <= 0 || n <= 0) { this.v = 0; this.felt = 0; return; }
      }
      // 乗っている人(とパグ)が感じる加速度。停車中にブレーキを替えても揺れない
      this.felt = this.v <= 0 ? Math.max(0, this.u) : this.u;
      this.jerk = (this.felt - before) / dt;
      const nv = V + dV;
      if (nv <= 0) {
        if (V > 0) this.stopJolt = Math.max(0, -this.u);
        this.felt = 0;
        this.x += (this.v * dt) / 2;
        this.v = 0;
      } else {
        this.x += ((V + nv) / 2 / 3.6) * dt;
        this.v = nv / 3.6;
      }
    }
  }

  /* ───────── もなか(眠りの深さ) ───────── */

  const POSES = ['awake', 'stir', 'down', 'curl', 'belly'];
  class Pug {
    constructor(sense) {
      this.sense = sense || 1;
      this.depth = 62;
      this.awake = false;
      this.awakeFor = 0;
      this.wakes = 0;
      this.sum = 0;
      this.time = 0;
      this.lastDrop = 0;
      this.onEvent = null;
    }
    get pose() {
      if (this.awake) return 'awake';
      const d = this.depth;
      return d >= 78 ? 'belly' : d >= 48 ? 'curl' : d >= 24 ? 'down' : 'stir';
    }
    drop(amount, why) {
      if (amount <= 0) return;
      const a = amount * this.sense;
      this.depth = Math.max(0, this.depth - a);
      this.lastDrop += a;
      if (this.lastDrop > 7 && this.onEvent) { this.onEvent('stir', why); this.lastDrop = 0; }
      if (this.depth <= 0 && !this.awake) {
        this.awake = true;
        this.awakeFor = 12;
        this.wakes++;
        if (this.onEvent) this.onEvent('wake', why);
      }
    }
    step(dt, o) {
      const j = Math.abs(o.jerk) - 3;
      if (j > 0) this.drop(j * 13 * dt, 'jerk');
      const lat = Math.abs(o.lateral) - 0.62;
      if (lat > 0 && o.v > 2) this.drop(lat * 26 * dt, 'curve');
      if (o.jolt > 0.95) this.drop(Math.pow(o.jolt - 0.95, 1.7) * 9, 'stop');
      this.lastDrop = Math.max(0, this.lastDrop - dt * 4);
      if (this.awake) {
        this.awakeFor -= dt;
        if (this.awakeFor <= 0) { this.awake = false; this.depth = 26; if (this.onEvent) this.onEvent('sleep'); }
      } else if (Math.abs(o.jerk) < 1.6 && lat < 0) {
        const rate = o.v > 1 ? 0.62 : 0.3;
        this.depth = Math.min(100, this.depth + rate * dt * (this.depth > 85 ? 0.6 : 1));
      }
      this.sum += this.depth * dt;
      this.time += dt;
    }
  }

  /* ───────── お手本運転 ───────── */

  /** view = {V, dStop, lim, ahead[], ga, rain, cap}。0.05 秒ごとに呼び、ノッチを返す */
  class Auto {
    constructor(cap) { this.cap = cap || 999; this.reset(); }
    reset() { this.n = -3; this.wait = 0; this.braking = false; }
    decide(view, dt) {
      this.wait -= dt;
      const { V, dStop, ga } = view;
      const top = view.rain ? 3 : 4, bot = view.rain ? -5 : -7;
      let vt = Math.min(view.lim - 1.5, this.cap);
      for (const a of view.ahead) {
        const v2 = Math.max(0, a.v - 1.5);
        vt = Math.min(vt, Math.sqrt(v2 * v2 + 7.2 * 1.55 * Math.max(0, a.d - 14)));
      }
      let want;
      const D1 = 6, V1 = 6.6;
      const plan = view.rain ? 1.55 : 1.8;
      const req = dStop > D1 + 1.5 ? Math.max(0, V * V - V1 * V1) / (7.2 * (dStop - D1))
        : (V * V) / (7.2 * Math.max(dStop, 0.06));
      if (!this.braking && V > 3 && req > plan) this.braking = true;
      if (V < 0.01) this.braking = false;
      if (this.braking && dStop < 1e6) {
        const eff = req + ga - resistance(V);
        const f = eff / 0.55;
        const cur = this.n < 0 ? -this.n : 0;
        if (this.wait <= 0) {
          let nx = cur;
          if (f > cur + 0.55) nx = cur + 1;
          else if (f < cur - 0.55) nx = cur - 1;
          if (dStop < 1.2 && V < 3) nx = Math.min(nx, 2);
          if (V < 1.1) nx = clamp(nx, 1, dStop < 0.25 ? 2 : 1);
          want = -clamp(nx, 0, -bot);
          if (this.n > 0) want = 0;
          if (want !== this.n) { this.n = want; this.wait = 0.28; }
        }
        return this.n;
      }
      const e = vt - V;
      const hold = ga - resistance(V); // + なら放っておくと加速する
      if (this.wait <= 0) {
        let t = this.n;
        if (e > 4) t = top;
        else if (e > 1.2) t = hold > 0.15 ? 0 : Math.min(top, 2);
        else if (e > -0.8) t = hold > 0.25 ? -clamp(Math.round(hold / 0.55), 1, 3) : hold < -0.5 ? 1 : 0;
        else t = -clamp(Math.round((-e * 0.35 + Math.max(0, hold)) / 0.55), 1, -bot);
        const nx = t > this.n ? this.n + 1 : t < this.n ? this.n - 1 : this.n;
        if (nx !== this.n) { this.n = nx; this.wait = nx > 0 ? 0.45 : 0.3; }
      }
      return this.n;
    }
  }

  function simSection(path, xa, xb, cap, rain, rec) {
    const tr = new Train(), au = new Auto(cap), dt = 0.05;
    tr.x = xa;
    au.n = 0;
    let t = 0;
    const out = rec ? [[0, xa]] : null;
    while (t < 900) {
      const view = {
        V: tr.V, dStop: xb - tr.x, lim: path.limit(tr.x), ahead: path.ahead(tr.x, 700),
        ga: gradeAccel(path.grade(tr.x - TRAIN_LEN / 2)), rain,
      };
      const n = au.decide(view, dt);
      tr.step(dt, n, { grade: path.grade(tr.x - TRAIN_LEN / 2), rain });
      t += dt;
      if (rec && Math.round(t / dt) % 10 === 0) out.push([t, tr.x]);
      if (tr.v === 0 && t > 5 && n <= 0) break;
    }
    if (rec) out.push([t, tr.x]);
    return { t, x: tr.x, rec: out };
  }

  /* ───────── 便 ───────── */

  const HMS = (h, m, s) => h * 3600 + m * 60 + (s || 0);

  // from / to / pass は STATIONS の番号
  const RUNS = [
    {
      id: 'haru', no: '101', title: '花とはじめての朝', kind: '普通', min: 6, dir: 1, from: 0, to: 3, pass: [],
      start: HMS(7, 12), season: 'spring', sky: 'morning', weather: 'clear', headway: 260, delay: [],
      note: 'はじめて乗る人へ。やさしい 3 区間です。',
      events: [{ kind: 'kid', s: 3010, side: -1 }],
    },
    {
      id: 'natsu', no: '322', title: 'ひまわりの昼下がり', kind: '普通', min: 7, dir: -1, from: 5, to: 2, pass: [],
      start: HMS(13, 40), season: 'summer', sky: 'noon', weather: 'clear', headway: 260, delay: [],
      note: '峠から下り坂つづき。ゆるめても加速します。',
      events: [{ kind: 'kid', s: 4480, side: 1 }],
    },
    {
      id: 'tsuyu', no: '215', title: 'あじさい雨の峠', kind: '普通', min: 8, dir: 1, from: 3, to: 6, pass: [],
      start: HMS(16, 5), season: 'rainy', sky: 'rain', weather: 'rain', headway: 260, delay: [],
      note: '線路がすべります。P4 と B6 から先は使わないのがこつ。',
      events: [{ kind: 'deer', s: 6480 }],
    },
    {
      id: 'aki', no: '417', title: '夕やけ海岸', kind: '普通', min: 7, dir: 1, from: 5, to: 8, pass: [],
      start: HMS(17, 2), season: 'autumn', sky: 'sunset', weather: 'clear', headway: 260, delay: [],
      note: '長いトンネルを抜けると海です。終点は行き止まり。',
      events: [{ kind: 'kid', s: 10390, side: 1 }],
    },
    {
      id: 'yoru', no: '530', title: '星をはこぶ終電', kind: '普通', min: 7, dir: -1, from: 8, to: 5, pass: [],
      start: HMS(23, 8), season: 'autumn', sky: 'night', weather: 'clear', headway: 170, delay: [[6, 55]],
      note: '前の列車がおくれがち。信号をよく見て。',
      events: [{ kind: 'deer', s: 8460 }],
    },
    {
      id: 'yuki', no: '801', title: '雪あかりの快速', kind: '快速', min: 15, dir: 1, from: 0, to: 8, pass: [1, 3, 4, 7],
      start: HMS(6, 34), season: 'winter', sky: 'dawn', weather: 'snow', headway: 420, delay: [],
      note: '全線 12 km。4 つの駅を通過します。',
      events: [{ kind: 'deer', s: 6480 }, { kind: 'kid', s: 9560, side: 1 }],
    },
  ];

  const MODES = {
    // slack = 時刻表の余裕(お手本の最速 × [0] + [1] 秒)
    easy: { id: 'easy', name: 'のんびり', tol: 2.0, sense: 0.6, guard: true, ribbon: true, hint: true, slack: [1.06, 6] },
    normal: { id: 'normal', name: 'いつもの', tol: 1.5, sense: 1, guard: false, ribbon: true, hint: false, slack: [1.02, 2] },
    hard: { id: 'hard', name: 'きっちり', tol: 1.0, sense: 1.35, guard: false, ribbon: false, hint: false, slack: [1, 0] },
  };

  /** 時刻表・前の列車・お手本の上限速度をまとめて作る */
  function makePlan(line, run, slack) {
    slack = slack || [1.02, 2];
    const path = new Path(line, run.dir, run.kind === '快速' ? 95 : 85);
    const rain = run.weather === 'rain';
    const all = path.stations.filter((q) => {
      const a = Math.min(run.from, run.to), b = Math.max(run.from, run.to);
      return q.i >= a && q.i <= b;
    });
    const stops = all.map((q) => ({
      i: q.i, st: q.st, c: q.c, x: q.x, pass: run.pass.includes(q.i), arr: 0, dep: 0, cap: 999,
    }));
    const dwell = 22;
    let clock = run.start;
    stops[0].arr = clock - 60;
    stops[0].dep = clock;
    const track = [[clock - 60, stops[0].x]];
    let prev = stops[0];
    for (let k = 1; k < stops.length; k++) {
      const cur = stops[k];
      if (cur.pass) continue;
      const best = simSection(path, prev.x, cur.x, 999, rain);
      const T = Math.ceil((best.t * slack[0] + slack[1]) / 5) * 5;
      // 時刻ちょうどに着く巡航速度を探す
      let lo = 30, hi = path.vmax;
      for (let it = 0; it < 9; it++) {
        const mid = (lo + hi) / 2;
        if (simSection(path, prev.x, cur.x, mid, rain).t > T) lo = mid; else hi = mid;
      }
      const good = simSection(path, prev.x, cur.x, hi, rain, true);
      cur.cap = hi;
      for (const p of good.rec) track.push([clock + p[0], p[1]]);
      for (let m = stops.indexOf(prev) + 1; m < k; m++) {
        const t = clock + timeAt(good.rec, stops[m].x);
        stops[m].arr = stops[m].dep = Math.round(t);
      }
      cur.arr = clock + T;
      clock = cur.arr + dwell;
      cur.dep = clock;
      track.push([clock, cur.x]);
      prev = cur;
    }
    return { path, stops, track, rain };
  }
  function timeAt(rec, x) {
    for (let i = 1; i < rec.length; i++) {
      if (rec[i][1] >= x) {
        const a = rec[i - 1], b = rec[i];
        return lerp(a[0], b[0], (x - a[1]) / Math.max(1e-6, b[1] - a[1]));
      }
    }
    return rec[rec.length - 1][0];
  }

  /** 前を走る列車の先頭の位置。いなければ null */
  class Leader {
    constructor(plan, run) {
      this.plan = plan;
      this.h = run.headway;
      this.delays = run.delay.map(([st, sec]) => {
        const stop = plan.stops.find((q) => q.i === st);
        return { at: stop.dep, sec, st };
      });
      this.end = plan.track[plan.track.length - 1][0];
      this.k = 0;
    }
    front(clock) {
      let t = clock + this.h;
      for (const d of this.delays) {
        if (t > d.at) t = Math.max(d.at, t - d.sec);
      }
      const tr = this.plan.track;
      if (t > this.end + 45) return null; // 側線へ入った
      if (t <= tr[0][0]) return tr[0][1];
      if (t >= this.end) return tr[tr.length - 1][1];
      while (this.k < tr.length - 2 && tr[this.k + 1][0] < t) this.k++;
      while (this.k > 0 && tr[this.k][0] > t) this.k--;
      const a = tr[this.k], b = tr[this.k + 1];
      return lerp(a[1], b[1], clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1));
    }
  }

  /* ───────── 採点 ───────── */

  function scoreStop(posM, timeS, sleep) {
    const c = Math.abs(posM) * 100, t = Math.abs(timeS);
    const pos = c <= 15 ? 40 : c <= 35 ? 36 : c <= 60 ? 30 : c <= 100 ? 22 : c <= 150 ? 14 : c <= 200 ? 8 : 0;
    const time = t <= 3 ? 30 : t <= 7 ? 25 : t <= 15 ? 18 : t <= 30 ? 9 : 0;
    const nap = Math.round(clamp(sleep, 0, 100) * 0.3);
    return { pos, time, nap, total: pos + time + nap };
  }
  const pawsOf = (score) => (score >= 88 ? 5 : score >= 76 ? 4 : score >= 60 ? 3 : score >= 42 ? 2 : score >= 20 ? 1 : 0);

  /* ───────── 1 本の乗務 ───────── */

  class Drive {
    /** opts: {mode:'easy'|'normal'|'hard'} */
    constructor(line, run, opts) {
      this.line = line;
      this.run = run;
      this.mode = MODES[(opts && opts.mode) || 'normal'];
      this.plan = makePlan(line, run, this.mode.slack);
      this.path = this.plan.path;
      this.stops = this.plan.stops.map((s) => Object.assign({}, s));
      this.rain = this.plan.rain;
      this.leader = new Leader(this.plan, run);
      this.train = new Train();
      this.train.x = this.stops[0].x;
      this.pug = new Pug(this.mode.sense);
      this.pug.onEvent = (k, why) => this.emit('pug_' + k, { why });
      this.events = [];
      this.clock = this.stops[0].dep - 17;
      this.state = 'dwell'; // dwell → closing → ready → run → (dwell … | done)
      this.stateT = 0;
      this.cur = 0;
      this.next = this.stops.findIndex((q, i) => i > 0 && !q.pass);
      this.notch = -4;
      this.force = 0;
      this.forceWhy = '';
      this.sigLimit = 999;
      this.sigAt = -1;
      this.log = [];
      this.passLog = [];
      this.count = { ats: 0, red: 0, eb: 0, over: 0, signals: 0, confirmed: 0, wave: 0, deer: 0, deerMiss: 0, energy: 0, dist: 0 };
      this.lateral = 0;
      this.warn = false;
      this.shortT = 0;
      this.lastEB = false;
      this.shift = 0;
      this.things = (run.events || []).map((e) => Object.assign({ x: this.path.x(e.s), state: 'wait', t: 0 }, e))
        .sort((a, b) => a.x - b.x);
      this.confirmedSet = new Set();
      this.hornT = -99;
      this.time = 0;
      this.updateSignals();
    }
    emit(type, data) { this.events.push(Object.assign({ type }, data)); }
    get V() { return this.train.V; }
    get target() { return this.stops[this.next]; }
    get dist() { return this.target ? this.target.x - this.train.x : 1e9; }

    setNotch(n) {
      n = clamp(Math.round(n), NOTCH_MIN, NOTCH_MAX);
      if (n === this.notch) return;
      const up = n > this.notch;
      this.notch = n;
      this.emit('notch', { n });
      if (up && n > 0 && this.state !== 'run' && this.state !== 'done') this.emit('locked');
    }
    get effective() {
      let n = this.notch;
      if (this.state !== 'run') n = Math.min(n, -4);
      if (this.force < 0) n = Math.min(n, this.force);
      return n;
    }

    updateSignals() {
      const f = this.leader.front(this.clock);
      this.leaderX = f;
      const sig = this.path.signals;
      let nextAspect = null;
      for (let i = sig.length - 1; i >= 0; i--) {
        const a = sig[i].x, b = i + 1 < sig.length ? sig[i + 1].x : 1e9;
        const occ = f !== null && f > a && f - TRAIN_LEN < b;
        let asp;
        if (occ) asp = 'R';
        else if (nextAspect === null) asp = 'Y'; // その先は車止め
        else asp = nextAspect === 'R' ? 'Y' : nextAspect === 'Y' ? 'YG' : 'G';
        sig[i].aspect = asp;
        nextAspect = asp;
      }
    }

    /** この先の制限(曲線と信号)。運転補助と保安装置が使う */
    constraints(range) {
      const x = this.train.x;
      const out = this.path.ahead(x, range);
      for (const g of this.path.signals) {
        if (g.x <= x) continue;
        if (g.x > x + range) break;
        const v = ASPECT[g.aspect].v;
        if (v < 900) out.push({ d: g.x - x - (v === 0 ? 12 : 0), v, kind: 'signal', sig: g });
      }
      out.sort((a, b) => a.d - b.d);
      return out;
    }
    get limit() { return Math.min(this.path.limit(this.train.x), this.sigLimit); }

    /** 時刻表どおりなら、いまどこにいるはずか */
    scheduled() {
      const tr = this.plan.track, t = this.clock - this.shift;
      if (t <= tr[0][0]) return tr[0][1];
      let i = this.schedK || 1;
      if (tr[i - 1][0] > t) i = 1;
      while (i < tr.length - 1 && tr[i][0] < t) i++;
      this.schedK = i;
      const a = tr[i - 1], b = tr[i];
      return lerp(a[1], b[1], clamp((t - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1));
    }
    /** 時刻表とのずれ(秒)。+ がおくれ。駅のあいだだけで意味を持つ */
    lateness() {
      const tr = this.plan.track, x = this.train.x;
      let lo = 0, hi = tr.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr[m][1] > x) hi = m; else lo = m; }
      const a = tr[lo], b = tr[hi], t = b[1] > a[1] ? lerp(a[0], b[0], clamp((x - a[1]) / (b[1] - a[1]), 0, 1)) : a[0];
      return this.clock - this.shift - t;
    }

    nextSignal(range) {
      const x = this.train.x;
      for (const g of this.path.signals) {
        if (g.x <= x + 1) continue;
        return g.x - x <= range ? g : null;
      }
      return null;
    }

    /** いま確認できる信号。停車する駅の出発信号は、停まってから */
    get asking() {
      if (this.state !== 'run' && this.state !== 'ready') return null;
      const g = this.nextSignal(260);
      if (!g || this.confirmedSet.has(g.i)) return null;
      if (this.state === 'run' && this.target && g.x > this.target.x) return null;
      return g;
    }

    /** 確認(指差喚呼) */
    confirm() {
      if (this.state === 'done') return false;
      const g = this.asking;
      if (g) {
        this.confirmedSet.add(g.i);
        this.emit('confirm', { text: g.name + '、' + ASPECT[g.aspect].name, sig: g });
        return true;
      }
      this.emit('confirm_none');
      return false;
    }

    horn() {
      this.hornT = this.time;
      this.pug.drop(2.2, 'horn');
      this.emit('horn');
      for (const t of this.things) {
        const d = t.x - this.train.x;
        if (t.state !== 'wait' || d < 0) continue;
        if (t.kind === 'kid' && d < 260) {
          t.state = 'happy'; t.t = 0; this.count.wave++;
          this.emit('wave', { thing: t });
        }
        if (t.kind === 'deer' && d < 420) {
          t.state = 'flee'; t.t = 0; this.count.deer++;
          this.emit('deer_flee', { thing: t });
        }
      }
    }

    /** 停車中の待ち時間をとばす */
    skipWait() {
      if (this.state !== 'dwell') return false;
      const goal = this.closeAt - 1.2;
      if (goal <= this.clock) return false;
      this.clock = goal;
      this.emit('skip');
      return true;
    }
    get closeAt() {
      const st = this.stops[this.cur];
      return Math.max(st.dep - 6, (this.arrivedAt || -1e9) + 9);
    }

    step(dt) {
      if (this.state === 'done') return;
      this.clock += dt;
      this.time += dt;
      this.stateT += dt;
      this.updateSignals();
      this.updateDelays();
      const st = this.stops[this.cur];
      if (this.state === 'dwell') {
        if (this.clock >= this.closeAt) { this.setState('closing'); this.emit('door_close'); }
      } else if (this.state === 'closing') {
        if (this.stateT >= 3.2) this.setState('ready');
      } else if (this.state === 'ready') {
        const g = this.nextSignal(120);
        if (this.clock >= st.dep && (!g || g.aspect !== 'R')) {
          this.setState('run');
          this.departedLate = this.clock - st.dep;
          this.emit('go', { late: this.departedLate });
        }
      }
      const tr = this.train;
      const x0 = tr.x;
      if (this.state === 'run') this.guard();
      const n = this.effective;
      const mid = tr.x - TRAIN_LEN / 2;
      tr.step(dt, n, { grade: this.path.grade(mid), rain: this.rain, drive: this.state === 'run' && !this.cut });
      const k = this.path.curvature(tr.x);
      const cant = this.path.dir * this.line.cant(this.path.s(tr.x));
      this.lateral = tr.v * tr.v * k - G * cant;
      if (tr.stopJolt > 0) this.emit('jolt', { u: tr.stopJolt });
      this.pug.step(dt, { jerk: tr.jerk, lateral: this.lateral, jolt: tr.stopJolt, v: tr.v });
      if (tr.slip && tr.v > 1) this.pug.drop(5 * dt, 'slip');
      if (n > 0 && this.state === 'run') this.count.energy += tr.u * tr.v * dt;
      this.count.dist += tr.x - x0;
      if (n === NOTCH_MIN && tr.v > 1.5 && !this.lastEB) { this.count.eb++; this.emit('eb'); }
      this.lastEB = n === NOTCH_MIN;
      if (this.state === 'run') {
        this.passSignals(x0, tr.x);
        this.checkThings(dt);
        this.checkStations(x0, tr.x, dt);
      }
    }
    setState(s) { this.state = s; this.stateT = 0; }

    updateDelays() {
      for (const d of this.leader.delays) {
        if (d.told) continue;
        // 前の列車が止まったままになったら、指令が時刻をくり下げる
        if (this.clock + this.leader.h > d.at + 14) {
          d.told = true;
          this.shift += d.sec;
          const from = this.stops.findIndex((q) => q.i === d.st);
          for (let i = Math.max(from, this.next); i < this.stops.length; i++) {
            this.stops[i].arr += d.sec;
            this.stops[i].dep += d.sec;
          }
          this.emit('notice', { sec: d.sec, st: STATIONS[d.st] });
        }
      }
    }

    /** 速度の見張り(保安装置と、のんびりの自動補助) */
    guard() {
      const V = this.V, lim = this.limit;
      this.cut = false;
      this.warn = false;
      if (this.forceWhy === 'over') return; // 行きすぎたら、停まるまで非常ブレーキ
      if (this.forceWhy === 'red') {
        if (this.train.v > 0) return;
        if (this.redT === undefined) this.redT = this.time;
        if (this.time - this.redT <= 4) return;
        this.force = 0; this.forceWhy = ''; this.redT = undefined; this.sigLimit = 25;
      }
      let over = V - lim;
      let pattern = 1e9, why = 'zone';
      const dec = this.mode.guard ? 1.9 : 2.9;
      for (const c of this.constraints(700)) {
        if (c.kind === 'zone' || c.kind === 'signal') {
          const v2 = c.v;
          const p = Math.sqrt(v2 * v2 + 7.2 * dec * Math.max(0, c.d - (this.mode.guard ? 10 : 0)));
          if (p < pattern) { pattern = p; why = c.kind; }
        }
      }
      // 終点の車止め
      const end = this.path.end - this.train.x;
      if (end < 700) pattern = Math.min(pattern, this.mode.guard ? Math.sqrt(7.2 * dec * Math.max(0, end - 10)) : Math.sqrt(7.2 * 2.6 * Math.max(0, end - 8)) - 4);
      if (this.mode.guard) {
        if (V > Math.min(lim, pattern) - 1) this.cut = true;
        if (V > Math.min(lim, pattern) + 0.6) this.force = Math.max(-5, Math.min(this.force, -3) - (V > Math.min(lim, pattern) + 4 ? 2 : 0));
        else if (V < Math.min(lim, pattern) - 1.4) this.force = 0;
        this.forceWhy = this.force ? 'assist' : '';
        return;
      }
      this.warn = over > 1.5;
      if (this.force === 0 && (over > 8 || V > pattern + 6)) {
        this.force = -7;
        this.forceWhy = 'ats';
        this.count.ats++;
        this.emit('ats', { why: over > 8 ? 'over' : why });
      } else if (this.force < 0 && this.forceWhy === 'ats' && V < Math.min(lim, pattern) - 2) {
        this.force = 0;
        this.forceWhy = '';
        this.emit('ats_end');
      }
    }

    passSignals(a, b) {
      for (const g of this.path.signals) {
        if (g.x > a && g.x <= b) {
          this.count.signals++;
          if (this.confirmedSet.has(g.i)) this.count.confirmed++;
          const asp = g.aspect;
          this.sigAt = g.i;
          if (asp === 'R') {
            this.count.red++;
            this.force = NOTCH_MIN;
            this.forceWhy = 'red';
            this.redT = undefined;
            this.sigLimit = 25;
            this.emit('red');
          } else this.sigLimit = ASPECT[asp].v;
          this.emit('pass_signal', { sig: g, aspect: asp, confirmed: this.confirmedSet.has(g.i) });
        }
      }
    }

    checkThings(dt) {
      for (const t of this.things) {
        t.t += dt;
        const d = t.x - this.train.x;
        if (t.state === 'wait' && d < 520 && !t.seen) { t.seen = true; this.emit('spot', { thing: t }); }
        if (t.kind === 'deer' && t.state === 'wait') {
          if (this.mode.guard && d < 110) {
            t.state = 'flee'; t.t = 0; this.emit('deer_flee', { thing: t, self: true });
          } else if (d < 75) {
            t.state = 'flee'; t.t = 0; this.count.deerMiss++;
            this.pug.drop(30, 'deer');
            this.emit('deer_miss', { thing: t });
          }
        }
        if (d < -20 && t.state === 'wait') t.state = 'gone';
      }
    }

    checkStations(a, b, dt) {
      // 通過駅
      for (let i = this.cur + 1; i < this.next; i++) {
        const q = this.stops[i];
        if (q.pass && q.x > a && q.x <= b) {
          const e = this.clock - q.arr;
          this.passLog.push({ i: q.i, time: e });
          this.emit('pass', { st: q.st, time: e });
        }
      }
      const q = this.target;
      if (!q) return;
      const d = q.x - this.train.x, tol = this.mode.tol;
      if (this.train.v === 0) {
        if (Math.abs(d) <= tol + 1e-6) return this.arrive(-d, false);
        if (d < -tol) return this.arrive(-d, true);
        if (d < 60) {
          this.shortT += dt;
          if (this.shortT > 0.4 && !this.shortTold) { this.shortTold = true; this.emit('short', { d }); }
        }
      } else {
        this.shortT = 0;
        if (this.train.v > 0.6) this.shortTold = false;
        if (d < -22 && this.force > NOTCH_MIN) {
          this.force = NOTCH_MIN;
          this.forceWhy = 'over';
          this.emit('overrun', { d: -d });
        }
      }
    }

    /** pos は + が行きすぎ */
    arrive(pos, over) {
      const q = this.target;
      const time = this.clock - q.arr;
      if (over) { this.count.over++; this.clock += 20; }
      const sc = scoreStop(pos, over ? time + 20 : time, this.pug.depth);
      const entry = { i: q.i, st: q.st, pos, time: over ? time + 20 : time, sleep: this.pug.depth, over, score: sc, arr: q.arr };
      this.log.push(entry);
      this.train.x = q.x + (over ? 0 : pos);
      this.force = 0;
      this.forceWhy = '';
      this.cut = false;
      this.warn = false;
      this.cur = this.next;
      this.arrivedAt = this.clock;
      this.shortTold = false;
      this.emit('arrive', { entry });
      const nx = this.stops.findIndex((p, i) => i > this.cur && !p.pass);
      if (nx < 0) {
        this.setState('done');
        this.emit('done', { result: this.result() });
      } else {
        this.next = nx;
        this.setState('dwell');
        this.emit('door_open', { st: q.st });
      }
    }

    result() {
      const c = this.count;
      const mean = this.log.reduce((s, e) => s + e.score.total, 0) / Math.max(1, this.log.length);
      const rate = c.signals ? Math.min(1, c.confirmed / c.signals) : 0;
      const plus = Math.round(rate * 6) + Math.min(4, (c.wave + c.deer) * 2);
      const minus = c.ats * 5 + c.red * 15 + c.eb * 4 + c.deerMiss * 6;
      const score = clamp(Math.round(mean + plus - minus), 0, 100);
      return {
        score, paws: pawsOf(score), mean: Math.round(mean), plus, minus, rate,
        sleep: Math.round(this.pug.sum / Math.max(1, this.pug.time)), wakes: this.pug.wakes,
        count: Object.assign({}, c), log: this.log.slice(), passLog: this.passLog.slice(),
        best: this.log.reduce((m, e) => Math.min(m, Math.abs(e.pos)), 99),
      };
    }

    /** お手本運転が見る景色 */
    autoView() {
      const tr = this.train;
      const ahead = this.constraints(700).map((c) => (c.v === 0 ? { d: c.d - 6, v: 0 } : c));
      return {
        V: tr.V, dStop: this.dist, lim: this.limit, ahead,
        ga: gradeAccel(this.path.grade(tr.x - TRAIN_LEN / 2)), rain: this.rain,
      };
    }
  }

  /* ───────── 先輩のメモ(初心者への助言) ───────── */

  const SOFT = 5.5; // この速さから B1 で止める
  /** react 秒後に k 段へ動かし、最後は B1 で止めたとき、停止位置の何 m 手前で止まるか(- は行きすぎ) */
  function foresee(d, k, react) {
    const s = d.train, t = new Train(), goal = d.target.x, dt = 0.1;
    t.x = s.x; t.v = s.v; t.u = s.u;
    let n = d.effective, at = react;
    for (let q = 0; q < 90 && t.v > 0 && t.x < goal + 45; q += dt) {
      if (q >= at) {
        const want = k < -1 && t.V <= SOFT ? -1 : k;
        if (n !== want) { n += n < want ? 1 : -1; at = q + 0.2; }
      }
      t.step(dt, n, { grade: d.path.grade(t.x - TRAIN_LEN / 2), rain: d.rain });
    }
    return goal - t.x - (t.V * t.V) / 12; // 打ち切ったときは、残った速さの分も行きすぎに数える
  }
  /**
   * 読んで手を動かすまでのおくれ(react 秒)を見込んで、いま言うことを決める。
   * おくれは乗る人ごとに測り、のんびりした人には早めに言う。
   * 返すのは {id, n: すすめる段, v: 速さ, m: 距離}。言うことがなければ null
   */
  const STOPPING = ['brake', 'harder', 'softer', 'ease', 'soon', 'loose', 'keep', 'late', 'almost', 'creep'];
  class Coach {
    constructor(drive) { this.d = drive; this.leg = -1; this.brake = false; this.up = true; this.now = null; this.shown = 0; this.t = 0; this.react = 1; this.ask = null; }
    /** すすめてから、その向きへ手が動くまでの時間 */
    watch() {
      const q = this.ask, d = this.d; if (!q) return;
      const t = d.time - q.t;
      if (d.notch !== q.from) { if ((d.notch - q.from) * (q.n - q.from) > 0) this.react = lerp(this.react, clamp(t, 0.3, 2.4), 0.4); this.ask = null; } else if (t > 4) this.ask = null;
    }
    /** 毎コマ呼ぶ。ことばがちらつかないよう、しばらくは同じものを返す */
    step(dt) {
      this.shown += dt; this.t -= dt; this.watch();
      if (this.t > 0) return this.now;
      this.t = 0.2;
      const a = this.look(), b = this.now, key = (q) => (q ? q.id + (q.n === undefined ? '' : q.n) : '');
      if (key(a) === key(b)) { this.now = a; return a; }
      const hurry = !a || !b || ['brake', 'near', 'ease', 'auto', 'ask', 'red', 'limit'].includes(a.id);
      // まだ手が動いていないうちは、言いなおさない。読みなおすと、もっとおくれる
      const n = this.d.notch, q = this.ask, same = a && b && STOPPING.includes(a.id) === STOPPING.includes(b.id);
      const wait = q && same && a.n !== undefined && (a.n - n) * (q.n - n) > 0 ? this.react + 0.6 : hurry ? 0.5 : 1.7;
      if (this.shown < wait) return this.now;
      this.shown = 0;
      if (a && a.n !== undefined && a.n !== n && !(q && (a.n - n) * (q.n - n) > 0)) this.ask = { t: this.d.time, from: n, n: a.n };
      return (this.now = a);
    }
    look() {
      const d = this.d, tr = d.train, V = d.V, n = d.notch, dist = d.dist;
      if (d.state === 'ready') return { id: d.asking ? 'ask' : 'wait' };
      if (d.state !== 'run') return null;
      if (this.leg !== d.next) { this.leg = d.next; this.brake = false; this.up = true; }
      const red = d.constraints(500).find((c) => c.v === 0 && c.d < dist);
      if (tr.v === 0 && n <= 0) return red && red.d < 60 ? { id: 'stay' } : dist < 90 ? { id: 'creep', n: 1, m: dist } : { id: 'go', n: 1 };
      if (red && (V * V) / (7.2 * Math.max(4, red.d - V / 3)) > 1.1) return { id: 'red', n: -3 };
      if (!this.brake && V > 1 && dist < 900) {
        const f = foresee(d, V > 14 ? -3 : -1, this.react + 0.3), room = V > 14 ? 5 : 1;
        if (f < room) this.brake = true;
        else if (d.force >= 0 && V > 14 && f < room + (V / 3.6) * 3.2) { const c = this.cruise(V, n, dist); return c && c.id === 'limit' ? c : n > 0 ? { id: 'near', n: 0 } : { id: 'near' }; }
      }
      return this.brake ? this.stop(V, n, dist) : d.force < 0 ? { id: 'auto', n: 0 } : this.cruise(V, n, dist);
    }
    /** 駅に止める */
    stop(V, n, dist) {
      const d = this.d, a = resistance(V) - gradeAccel(d.path.grade(d.train.x - TRAIN_LEN / 2)) - d.train.u, later = V - Math.max(0, a) * this.react;
      if (dist < -0.3) return { id: 'late', n: -2 };
      const best = (lo, hi) => { let k = hi, m = 1e9; for (let q = hi; q >= lo; q--) { const e = Math.abs(foresee(d, q, this.react)); if (e < m - 0.15) { m = e; k = q; } } return k; };
      if (later > SOFT) {
        if (n > -2 && later > 12) return { id: 'brake', n: best(-5, -2) };
        const e = foresee(d, n, 0);
        if (n < 0 && Math.abs(e) < Math.max(0.8, dist * 0.05)) return { id: 'keep', n };
        const k = best(-6, -1);
        if (k === n) return { id: 'keep', n };
        // 早くかけすぎた。いったん惰行に戻す
        if (k === -1 && dist > 60 && foresee(d, -1, this.react) > 30) { this.brake = false; return { id: 'release', n: 0 }; }
        return { id: k < n ? 'harder' : 'softer', n: k };
      }
      // 止まるまぎわ
      const e = foresee(d, -1, n === -1 ? 0 : this.react);
      if (n < -1) return e > -0.45 ? { id: 'ease', n: -1 } : { id: 'keep', n };
      if (n === -1) return e < -0.55 && V > 1.2 ? { id: 'harder', n: -2 } : e > 0.9 && V > 1.4 ? { id: 'loose', n: 0 } : { id: 'soon', n };
      return e < 0.8 ? { id: 'ease', n: -1 } : n > 0 && V > 4 ? { id: 'loose', n: 0 } : { id: V < 2 && n === 0 ? 'creep' : 'almost', n: V < 2 && n === 0 ? 1 : n, m: dist };
    }
    /** 駅と駅のあいだ */
    cruise(V, n, dist) {
      const d = this.d, tr = d.train, lim = d.limit, late = d.lateness();
      let vt = Math.min(d.path.vmax - 4, lim - 4, d.target.cap + (late > 2 ? Math.min(14, late * 0.8) : late < -5 ? Math.max(-20, late * 0.5) : 0));
      for (const c of d.constraints(600)) {
        if (c.v <= 0) continue;
        const v = c.v - 2, run = Math.max(6, c.d - (V / 3.6) * 1.5 - 8);
        if (V > v + 1 && (V * V - v * v) / (7.2 * run) > 0.95) return { id: 'limit', n: (V * V - v * v) / (7.2 * run) > 1.5 ? -3 : -2, v: c.v };
        vt = Math.min(vt, Math.sqrt(v * v + 7.2 * 0.85 * run));
      }
      const hold = resistance(V) - gradeAccel(d.path.grade(tr.x - TRAIN_LEN / 2)), top = d.rain ? 3 : 4; // + なら放っておくと遅くなる
      if (this.up && V + Math.max(0, tr.u) * this.react >= vt) this.up = false;
      if (!this.up && V < vt - 9 && dist > (V * V) / 11 + V * 3.4) this.up = true;
      if (this.up) {
        const k = Math.min(top, (vt - V < 10 ? 2 : 3) + (hold > 0.55 ? 1 : 0));
        if (n <= 0) return V < 4 ? { id: 'go', n: 1 } : { id: hold > 0.35 ? 'climb' : 'add', n: k };
        return { id: V < 12 && n < 3 ? 'go' : 'more', n: n < k ? n + 1 : n, v: vt };
      }
      if (late < -12 && V > vt + 6 && V > 26 && dist > 300) return { id: 'early', n: -1 };
      let k = 0;
      if (hold > 0.35) { while (k < top && tractive(k, V, d.rain) < hold) k++; if (V > vt + 2) k--; } else if (hold < -0.1 && V > vt - 3) k = -clamp(Math.round((-hold + Math.max(0, V - vt) * 0.12) / 0.55), 1, 3); else if (V > lim - 1.5) k = -1;
      if (k === n) return n === 0 && d.count.dist < 1600 ? { id: 'coasting', n: 0 } : null;
      if (n > 0 && k <= 0) return { id: 'coast', n: 0 };
      if (n < 0 && k >= 0) return { id: 'release', n: 0 };
      return k > 0 ? { id: 'climb', n: k } : { id: 'descend', n: k };
    }
  }

  /** Drive にお手本運転を付けて走らせる */
  class Demo {
    constructor(drive) { this.d = drive; this.auto = new Auto(); this.acc = 0; this.leg = -1; }
    step(dt) {
      const d = this.d;
      if (d.state !== 'run') { this.auto.reset(); this.auto.n = d.notch < 0 ? d.notch : -3; if (d.notch !== -4) d.setNotch(-4); return; }
      if (this.leg !== d.next) { this.leg = d.next; this.auto.reset(); this.auto.n = 0; }
      this.acc += dt;
      if (this.acc < 0.05) return;
      const q = d.target;
      // 残り時間から、ちょうど着く巡航速度を決め直す
      this.auto.cap = q.cap;
      const late = d.departedLate || 0;
      if (late > 2) this.auto.cap = Math.min(d.path.vmax, q.cap + late * 0.8);
      if (d.shift && d.stops[d.next].arr - d.clock > 0) {
        const left = d.stops[d.next].arr - d.clock;
        const need = (Math.max(30, d.dist) / Math.max(12, left - 14)) * 3.6;
        this.auto.cap = clamp(need, 28, d.path.vmax);
      }
      const n = this.auto.decide(d.autoView(), this.acc);
      this.acc = 0;
      if (n !== d.notch) d.setNotch(n);
      const g = d.asking;
      if (g && g.x - d.train.x < 150) d.confirm();
      for (const t of d.things) if (t.state === 'wait' && t.x - d.train.x < 230 && t.x > d.train.x) d.horn();
    }
  }

  const clockText = (t, sec) => {
    t = Math.max(0, Math.floor(t + 1e-6)) % 86400;
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h + ':' + p(m) + (sec === false ? '' : ':' + p(s));
  };

  return {
    G, LEN, TRAIN_LEN, LINE_NAME, COMPANY, STATIONS, CURVES, LIMITS, TUNNELS, BRIDGES, CROSSINGS, ENDS, RUNS, MODES, ASPECT,
    POSES, NOTCH_MAX, NOTCH_MIN, POWER, BRAKE, Line, Path, Train, Pug, Auto, Drive, Demo, Coach, foresee, Leader, makePlan, simSection,
    scoreStop, pawsOf, notchName, clockText, clamp, lerp, gradeAccel, resistance, tractive, HMS,
  };
});
