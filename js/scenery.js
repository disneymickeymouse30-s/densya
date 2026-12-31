/*
 * scenery.js  沿線の景色。100 m ごとの区画(chunk)を、必要になったら組み立てる
 *
 * 場所は (s, d) で表す。s = 起点からの距離、d = 線路の中心から右へ何 m(左は -)。
 * 高さは「線路面からの高さ」。レールの頭が 0。
 */
(function () {
  'use strict';
  const NK = (window.NK = window.NK || {});
  const T = window.THREE, R = window.Rail;
  const { KIND, Mesher, rng, noise2, fbm, rgb, mixc, shade, P, SEASON } = NK;
  const clamp = R.clamp, lerp = R.lerp;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const CH = 100; // 1 区画の長さ
  const EDGE = 3.35; // 線路の中心からホームの縁まで
  const PLAT = 1.05; // ホームの高さ

  /* ───────── 地形の表 ─────────
   * [s, 12 m, 40 m, 110 m, 260 m 地点の高さ, でこぼこ]。A(x) は海面からの高さ。
   */
  const A = (v) => 1000 + v;
  const LEFT = [
    [-700, -0.7, -0.7, -0.7, -0.7, 0], [1950, -0.7, -0.7, -0.7, -0.7, 0], [2200, -1.2, -1.6, -1.6, -1.6, 0.2],
    [2470, -1.6, -2.2, -2.5, -2.5, 0.3], [2532, A(1.2), A(0.8), A(0.8), A(0.8), 0], [2688, A(1.2), A(0.8), A(0.8), A(0.8), 0],
    [2750, -1.6, -2, -2, -2, 0.3], [3000, -1.5, -4, -8, -9, 0.6], [3450, -2, -6, -12, -14, 0.8], [3950, -2, -5, -10, -12, 0.8],
    [4350, -1.2, -1.3, -1.3, -1, 0.1], [5200, -1.2, -1.2, -1.2, 2, 0.2], [5450, -3, -9, -10, 14, 1.6], [5990, -4, -13, -6, 34, 2.4],
    [6270, -4, -13, -8, 30, 2.4], [6800, -3, -8, 2, 30, 2.4], [7050, -1.2, -2, 6, 34, 1.6], [7260, 1, 6, 18, 40, 2.4],
    [7940, 1, 3, A(6), A(-6), 1.5], [8030, -4, A(9), A(-2), A(-8), 1.3], [8700, -3, A(3.2), A(-2.5), A(-8), 0.8],
    [8850, -1.6, A(2.3), A(-3), A(-8), 0], [9430, -1.6, A(2.2), A(-3), A(-8), 0.1], [9700, -3, A(1.6), A(-4), A(-9), 0.8],
    [10050, -1.6, A(1.7), A(-3), A(-8), 0.15], [10850, -1.6, A(1.7), A(-3), A(-8), 0.15], [11150, -4, A(5), A(-4), A(-9), 1.6],
    [11600, -5, A(6), A(-5), A(-9), 1.6], [11652, A(-3), A(-4), A(-6), A(-9), 0], [11708, A(-3), A(-4), A(-6), A(-9), 0],
    [11780, -2, -3, A(-2), A(-9), 1], [12000, -0.8, -1, A(6), A(-8), 0.5], [12330, -0.8, -1.5, A(4), A(-8), 0.6], [12420, -2, A(4), A(-4), A(-9), 1],
    [13200, A(-3), A(-5), A(-8), A(-9), 0],
  ];
  const RIGHT = [
    [-700, -0.7, -0.7, -0.7, -0.7, 0], [1950, -0.7, -0.7, -0.7, -0.7, 0], [2200, -1.2, -1.6, -1.6, -1.6, 0.2],
    [2470, -1.6, -2.2, -2.5, -2.5, 0.3], [2532, A(1.2), A(0.8), A(0.8), A(0.8), 0], [2688, A(1.2), A(0.8), A(0.8), A(0.8), 0],
    [2750, -1, 0, 3, 6, 0.4], [3000, 0.6, 4, 10, 16, 0.6], [3450, 1, 6, 13, 22, 0.8], [3950, 0.6, 4, 10, 18, 0.8],
    [4350, -1.2, -1.2, -1.2, -1, 0.1], [5200, -1.0, -0.8, 2, 14, 0.4], [5450, 1.6, 10, 30, 60, 2.4], [5990, 3, 18, 45, 80, 3.4],
    [6800, 2.4, 14, 36, 70, 3], [7050, -0.6, 2, 18, 50, 2], [7260, 3, 14, 36, 70, 3], [7970, 3, 20, 44, 80, 3.4],
    [8700, 2.4, 12, 32, 70, 3], [8900, -0.7, 1.4, 12, 48, 0.8], [9430, -0.7, 2, 14, 50, 1], [9700, 1.6, 12, 30, 60, 2.4],
    [10150, -0.7, -0.4, 3, 26, 0.4], [10850, -0.7, 0.5, 8, 30, 0.8], [11150, 1.4, 8, 16, 26, 1.6], [11600, 1, 5, 10, 14, 1.6],
    [11652, A(-3), A(-2.5), 3, 8, 0.3], [11708, A(-3), A(-2.5), 3, 8, 0.3], [11780, 0, 1, 2, A(4), 0.8], [12000, -0.8, -0.8, A(10), A(-6), 0.5],
    [12330, -0.8, -1, A(6), A(-8), 0.6], [12420, -2, A(4), A(-4), A(-9), 1], [13200, A(-3), A(-5), A(-8), A(-9), 0],
  ];
  const OFF = [5.4, 7, 9, 12, 16, 22, 30, 40, 54, 72, 95, 125, 165, 210, 260, 330];

  const ZONE_L = [
    [1040, 'city'], [1330, 'arcade'], [1980, 'midtown'], [2490, 'river'], [2730, 'water'], [4150, 'suburb'], [5330, 'field'], [5990, 'forest'],
    [6270, 'hill'], [7255, 'forest'], [7975, 'hill'], [8830, 'cliff'], [9440, 'port'], [9960, 'shore'], [10860, 'beach'], [11640, 'cape'], [11720, 'water'], [12430, 'head'], [20000, 'sea'],
  ];
  const ZONE_R = [
    [1040, 'city'], [1330, 'arcade'], [1980, 'midtown'], [2490, 'river'], [2730, 'water'], [4150, 'suburb'], [5330, 'field'], [5990, 'forest'],
    [6270, 'hill'], [7255, 'forest'], [7975, 'hill'], [8840, 'forest'], [9440, 'town'], [9960, 'forest'], [10860, 'resort'], [11640, 'cape'], [11720, 'water'], [12430, 'head'], [20000, 'sea'],
  ];
  const zoneOf = (s, side) => { for (const z of side < 0 ? ZONE_L : ZONE_R) if (s < z[0]) return z[1]; return 'sea'; };

  class Kit {
    constructor(sc, seed) {
      this.sc = sc; this.m = new Mesher(); this.t = new Mesher().useUV(); this.r = rng(seed); this.S = sc.S; this.uv = sc.signs.uv; this.wet = sc.weather === 'rain';
    }
    /** 置き場所を決める。y を省くと地面の上 */
    put(s, d, y, rot) {
      const p = this.sc.line.pose(s, d, 0), yy = y === undefined ? this.sc.gy(s, d) : p.y + y;
      this.near = Math.abs(d) < 17;
      const a = rot === 'track' ? p.psi + (d >= 0 ? Math.PI / 2 : -Math.PI / 2) : p.psi + (rot || 0);
      this.m.at(p.x, yy, p.z, a); this.t.at(p.x, yy, p.z, a);
      return this;
    }
  }

  class Scenery {
    constructor(line, U, o) {
      this.line = line; this.U = U; this.season = o.season; this.S = SEASON[o.season]; this.weather = o.weather; this.night = o.night || 0;
      this.dir = o.dir || 1; this.density = o.density || 1;
      this.signs = o.signs;
      this.mat = NK.makeMaterial(U, { key: 'a' });
      this.matT = NK.makeMaterial(U, { map: this.signs.tex, key: 't' });
      this.boards = {}; this.pmats = []; // 駅ごとの乗り込みぐあい(0〜1)
      this.glowMat = NK.makeGlowMaterial(U);
      this.path = new R.Path(line, this.dir, 85);
      this.pathB = new R.Path(line, -this.dir, 85);
    }
    rows(s, side) {
      const t = side < 0 ? LEFT : RIGHT;
      let i = this._ri || 0;
      if (i >= t.length - 1 || t[i][0] > s || t[i + 1][0] <= s) { i = 0; while (i < t.length - 2 && t[i + 1][0] <= s) i++; this._ri = i; }
      return [t[i], t[i + 1]];
    }
    /** 線路面から見た地面の高さ */
    gh(s, d) {
      const side = d < 0 ? -1 : 1, a = Math.abs(d), base = this.line.height(s);
      const [p, q] = this.rows(s, side), t = ss(p[0], q[0], s);
      const at = (i) => { const x = p[i] > 500 ? p[i] - 1000 - base : p[i], y = q[i] > 500 ? q[i] - 1000 - base : q[i]; return x + (y - x) * t; };
      const near = s > 12190 ? at(1) * ss(12190, 12260, s) - 0.6 * (1 - ss(12190, 12260, s)) : -0.62;
      let h;
      if (a <= 5.4) h = near;
      else if (a < 12) h = lerp(near, at(1), ss(5.4, 12, a));
      else if (a < 40) h = lerp(at(1), at(2), (a - 12) / 28);
      else if (a < 110) h = lerp(at(2), at(3), (a - 40) / 70);
      else h = lerp(at(3), at(4), Math.min(1.25, (a - 110) / 150));
      const nz = lerp(p[5], q[5], t);
      if (nz > 0 && a > 6) h += (fbm(s * 0.021 + side * 9, d * 0.021) - 0.5) * 2 * nz * ss(6, 34, a) * (1 + a / 110);
      // 踏切のまわりは道の高さにそろえる
      for (const c of R.CROSSINGS) {
        const w = 1 - ss(5, 13, Math.abs(s - c));
        if (w > 0) { const road = a < 13 ? -0.1 : lerp(-0.1, h, ss(13, 40, a)); h = lerp(h, road, w); }
      }
      // トンネルの上と、入口の切り通し
      for (const [u, v] of R.TUNNELS) {
        if (s > u && s < v) {
          const over = 8.3 + Math.min(Math.min(s - u, v - s) * 0.62, 27) - Math.max(0, a - 9) * (side < 0 ? 0.42 : 0.25) + (noise2(s * 0.05, d * 0.05) - 0.5) * 2.5 * ss(0, 20, Math.min(s - u, v - s));
          h = Math.max(h, over);
        } else {
          const w = s <= u ? ss(u - 42, u, s) : 1 - ss(v, v + 42, s);
          if (w > 0) h = Math.max(h, w * Math.min(8.4, (a - 6.4) * 1.7) + (1 - w) * h);
        }
      }
      return h;
    }
    gy(s, d) { return this.line.height(s) + this.gh(s, d); }

    groundColor(s, d, h, slope) {
      const S = this.S, side = d < 0 ? -1 : 1, a = Math.abs(d), z = zoneOf(s, side), y = this.line.height(s) + h;
      const n = noise2(s * 0.03 + 5, d * 0.03), g = mixc(S.grass[0], S.grass[n > 0.5 ? 1 : 2], Math.abs(n - 0.5) * 1.6);
      let c = g, ty = 0;
      const town = { city: 1, arcade: 1, midtown: 0.8, town: 0.55, port: 0.9, resort: 0.4, suburb: 0.3 }[z] || 0;
      if (town) { const q = mixc('#a5a198', '#bdb7ab', n); c = mixc(g, q, a > 8 ? town : town * 0.4); if (town > 0.6) ty = 1; }
      if (z === 'port' && a > 14) { c = mixc('#b4b0a6', '#c3beb2', n); ty = 1; }
      if ((z === 'beach' && a > 9) || (z === 'shore' && a > 24)) { c = mixc(S.sand, shade(S.sand, 0.9), n); ty = 1; }
      if (z === 'river' || z === 'water') { if (y < 3.5) { c = mixc('#a39c8b', '#8d8676', n); ty = 1; } }
      if (z === 'forest' || z === 'hill') { c = mixc(c, S.soil, 0.25 + 0.3 * n); }
      if (slope > 0.75) { c = mixc(c, S.rock, clamp((slope - 0.75) * 1.7, 0, 0.92)); ty = slope > 1.1 ? 2 : ty; }
      if (y < 1.4 && s > 7900) { const w = clamp((1.4 - y) / 1.8, 0, 1); c = mixc(c, z === 'beach' ? '#cdbb8d' : '#7f7a6c', w); ty = 1; }
      return [c, ty];
    }

    /* ───────── 区画を組み立てる ─────────
     * 1 区画は重いので、小さな仕事に分けて少しずつ進められるようにしてある。
     */
    job(k) {
      const s0 = k * CH, s1 = s0 + CH, sc = s0 + CH / 2;
      const kit = new Kit(this, 7000 + k * 13);
      const o = this.line.pose(sc, 0, 0);
      kit.m.origin(o.x, o.y, o.z); kit.t.origin(o.x, o.y, o.z);
      const h = s0 + CH / 2, steps = [
        () => this.terrain(kit, s0, h), () => this.terrain(kit, h, s1), () => this.track(kit, s0, s1), () => this.wires(kit, s0, s1),
        ...[-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => () => this.zones(kit, s0 + (i * CH) / 4, s0 + ((i + 1) * CH) / 4, side))),
        () => this.specials(kit, s0, s1), () => this.finish(kit, k, o),
      ];
      let i = 0;
      return { k, group: null, step: () => { const g = steps[i++](); if (i >= steps.length) { return g; } return null; } };
    }
    build(k) { const j = this.job(k); let g = null; while (!g) g = j.step(); return g; }
    finish(kit, k, o) {
      const g = new T.Group();
      const add = (geo, mat) => { const me = new T.Mesh(geo, mat); me.castShadow = me.receiveShadow = true; g.add(me); return me; };
      add(kit.m.build(), this.mat);
      if (kit.t.n) add(kit.t.build(), this.matT);
      const gl = kit.m.glows.concat(kit.t.glows);
      if (gl.length) g.add(NK.glowPoints(gl, this.glowMat));
      const pe = this.people(k, o);
      if (pe) g.add(pe);
      g.position.set(o.x, o.y, o.z);
      g.userData = { k, verts: kit.m.n + kit.t.n, tris: (kit.m.m + kit.t.m) / 3 };
      g.updateMatrixWorld(true);
      g.matrixAutoUpdate = false;
      return g;
    }

    terrain(kit, s0, s1) {
      const m = kit.m, line = this.line;
      const ls = [];
      for (let s = s0; s <= s1 + 0.01; s += 5) ls.push(s);
      for (const [a, b] of R.TUNNELS) for (const c of [a, b]) if (c > s0 && c < s1) ls.push(c - 0.02, c + 0.02);
      ls.sort((a, b) => a - b);
      const cols = OFF.slice().reverse().map((v) => -v).concat(OFF);
      const mid = OFF.length - 1; // cols[mid] = -5.4, cols[mid+1] = 5.4
      const rows = ls.map((s) => {
        const p = line.pose(s, 0, 0), tun = line.inTunnel(s), end = s > 12195;
        m.at(p.x, p.y, p.z, p.psi);
        const idx = [];
        cols.forEach((d) => {
          const h = this.gh(s, d), e = 1.2;
          const dd = (this.gh(s, d + e) - this.gh(s, d - e)) / (2 * e), dsn = (this.gh(s + e, d) - this.gh(s - e, d)) / (2 * e);
          const near = R.TUNNELS.some(([a, b]) => Math.abs(s - a) < 1.6 || Math.abs(s - b) < 1.6);
          const gs = near ? 0 : clamp(dsn, -2, 2);
          const l = Math.hypot(dd, 1, gs), [c, ty] = this.groundColor(s, d, h, Math.hypot(dd, gs));
          m.fx(KIND.GROUND, ty, 1);
          idx.push(m.vert(d, h, 0, -dd / l, 1 / l, gs / l, c));
        });
        return { s, idx, tun, end };
      });
      m.fx(KIND.PLAIN);
      for (let i = 0; i < rows.length - 1; i++) {
        const a = rows[i], b = rows[i + 1], step = b.s - a.s < 0.1;
        for (let j = 0; j < cols.length - 1; j++) {
          if (j === mid && !((a.tun && b.tun) || (a.end && b.end))) continue;
          if (step && Math.max(Math.abs(cols[j]), Math.abs(cols[j + 1])) <= 9.01) continue;
          m.tri(a.idx[j], a.idx[j + 1], b.idx[j + 1]); m.tri(a.idx[j], b.idx[j + 1], b.idx[j]);
        }
      }
    }

    /** 断面を線路に沿って押し出す。prof = [[d, h], ...](左から右) */
    sweep(kit, a, b, prof, col, o) {
      o = o || {};
      const m = kit.m, line = this.line, st = o.step || 5, n = Math.max(1, Math.ceil((b - a) / st - 1e-6));
      const cols = Array.isArray(col[0]) || typeof col[0] === 'string' && col.length === prof.length - 1 && col[0][0] === '#' && Array.isArray(col) ? col : null;
      const A0 = line.pose(a, 0, 0);
      for (let j = 0; j < prof.length - 1; j++) {
        const [d0, h0] = prof[j], [d1, h1] = prof[j + 1], l = Math.hypot(d1 - d0, h1 - h0) || 1;
        const nx = (-(h1 - h0) / l) * (o.flip ? -1 : 1), ny = ((d1 - d0) / l) * (o.flip ? -1 : 1);
        const c = rgb(cols ? cols[j] : col);
        let pr = null;
        for (let i = 0; i <= n; i++) {
          const s = a + ((b - a) * i) / n, p = line.pose(s, 0, 0);
          const g = o.ground;
          m.at(p.x, o.level ? A0.y : p.y, p.z, p.psi);
          const y0 = h0 + (g ? this.gh(s, d0) : 0), y1 = h1 + (g ? this.gh(s, d1) : 0);
          if (o.fx) o.fx(m, s, d0, j, 0, i); const v0 = m.vert(d0, y0, 0, nx, ny, 0, c);
          if (o.fx) o.fx(m, s, d1, j, 1, i); const v1 = m.vert(d1, y1, 0, nx, ny, 0, c);
          if (pr) { if (o.flip) { m.tri(pr[0], v1, pr[1]); m.tri(pr[0], v0, v1); } else { m.tri(pr[0], pr[1], v1); m.tri(pr[0], v1, v0); } }
          pr = [v0, v1];
        }
      }
      m.fx(KIND.PLAIN);
    }

    track(kit, s0, s1) {
      const m = kit.m, line = this.line;
      const a = Math.max(s0, 84), b = Math.min(s1, 12192);
      if (b <= a) return;
      const cut = [a, b];
      for (const [u, v] of [...R.TUNNELS, ...R.BRIDGES]) for (const c of [u, v]) if (c > a && c < b) cut.push(c);
      cut.sort((x, y) => x - y);
      for (let i = 0; i < cut.length - 1; i++) {
        const p = cut[i], q = cut[i + 1], md = (p + q) / 2, tun = line.inTunnel(md), br = R.BRIDGES.findIndex((x) => md > x[0] && md < x[1]);
        const wood = md > 4200 && md < 8900 ? 1 : 0, ty = wood + (tun ? 2 : 0);
        const col = tun ? '#6c6862' : br >= 0 ? '#5c5a56' : md < 4200 ? '#a59d90' : md < 8900 ? '#9a8f7e' : '#aaa598';
        const fx = (me, s, d) => me.fx(KIND.BALLAST, ty, d, s - s0);
        const prof = br >= 0 ? [[-4.3, -0.17], [4.3, -0.17]] : [[-5.6, -0.66], [-4.35, -0.17], [4.35, -0.17], [5.6, -0.66]];
        this.sweep(kit, p, q, prof, col, { fx, step: 5 });
        for (const c of [-1.9, 1.9]) for (const g of [-0.5335, 0.5335]) {
          const x = c + g, w = 0.036, f = (me) => me.fx(KIND.RAIL, tun ? 1 : 0);
          this.sweep(kit, p, q, [[x - 0.066, -0.16], [x - w, -0.03], [x - w, 0], [x + w, 0], [x + w, -0.03], [x + 0.066, -0.16]], ['#6b4c39', '#8d8178', '#dfe4e8', '#8d8178', '#6b4c39'], { fx: f, step: 5 });
        }
      }
      // ケーブルの溝
      if (!line.inTunnel((a + b) / 2)) for (const sd of [-1, 1]) if (!this.nearStation((a + b) / 2, 70) && !R.BRIDGES.some(([u, v]) => b > u && a < v)) this.sweep(kit, a, b, sd < 0 ? [[-6.35, -0.6], [-6.35, -0.36], [-5.95, -0.36], [-5.95, -0.6]] : [[5.95, -0.6], [5.95, -0.36], [6.35, -0.36], [6.35, -0.6]], '#b3aea3', { step: 10 });
      // 距離標
      const km = Math.round(s0 / 1000);
      if (Math.abs(s0 - km * 1000) < 1 && km > 0) { kit.put(s0 + 1, -5.0, -0.5); m.box(0, 0, 0, 0.12, 0.9, 0.12, '#e9e6de'); P.sign(kit, 'km:' + km, 0, 0.82, 0.07, 0.42, 0.58, { back: true }); }
    }
    nearStation(s, r) { return R.STATIONS.some((q) => Math.abs(q.s - s) < r); }
    stationAt(s, r) { return R.STATIONS.find((q) => Math.abs(q.s - s) < r); }

    /* 架線柱と電線 */
    wires(kit, s0, s1) {
      const m = kit.m, line = this.line, steel = '#7f8a88';
      const poleS = (i) => i * 50 + 25;
      for (let i = Math.floor(s0 / 50); poleS(i) < s1; i++) {
        const s = poleS(i);
        if (s < s0 || s < 80 || s > 12180) continue;
        const tun = line.inTunnel(s), st = this.stationAt(s, 48), shed = st && st.look === 'terminal';
        const br = R.BRIDGES.some(([a, b]) => s > a - 3 && s < b + 3 && b - a > 100);
        const city = s < 2450;
        if (!tun && !shed && !br) {
          kit.put(s, 0, 0);
          m.fx(KIND.PLAIN);
          if (st || city) {
            const x = st ? 8.7 : 5.35, y0 = st ? -1 : -0.7;
            for (const q of [-1, 1]) m.box(q * x, y0, 0, 0.26, 7.6 - y0, 0.26, steel);
            m.box(0, 7.0, 0, x * 2 + 0.5, 0.12, 0.12, steel); m.box(0, 7.6, 0, x * 2 + 0.5, 0.12, 0.12, steel);
            const n = Math.round(x * 1.6);
            for (let j = 0; j < n; j++) { const x0 = -x + (j * 2 * x) / n, x1 = -x + ((j + 1) * 2 * x) / n; m.beam(x0, j % 2 ? 7.62 : 7.08, 0, x1, j % 2 ? 7.08 : 7.62, 0, 0.06, 0.06, steel); }
            for (const q of [-1.9, 1.9]) { m.beam(q, 7.0, 0, q, 6.15, 0, 0.06, 0.06, steel); m.cyl(q, 6.2, 0, 0.07, 0.07, 0.35, 6, '#e8ecec'); }
          } else {
            for (const q of [-1, 1]) {
              const x = q * 5.3;
              m.cyl(x, -1.4, 0, 0.17, 0.13, 9.2, 7, '#b2ada2', { open: true });
              m.beam(x, 6.5, 0, q * 1.7, 6.6, 0, 0.07, 0.07, steel); m.beam(x, 5.3, 0, q * 1.7, 5.75, 0, 0.06, 0.06, steel); m.beam(x, 7.3, 0, q * 2.4, 6.62, 0, 0.04, 0.04, steel);
              m.cyl(q * 4.7, 6.42, 0, 0.09, 0.09, 0.2, 6, '#e8ecec'); m.box(x, 7.3, 0, 0.5, 0.08, 0.08, steel); m.cyl(x + q * 0.2, 7.38, 0, 0.05, 0.05, 0.16, 5, '#e8ecec');
            }
          }
        }
        // 次の柱までの電線
        const nx = poleS(i + 1);
        if (nx > 12200) continue;
        const wire = '#3f4346', seg = 4, tn = tun || line.inTunnel(nx);
        const top = (q) => (tn ? 5.3 : 5.45 + 0.75 * q * q);
        for (const c of [-1.9, 1.9]) {
          const pt = (t, h) => { const p0 = line.pose(s, c + (i % 2 ? 0.18 : -0.18), 0), p1 = line.pose(nx, c + (i % 2 ? -0.18 : 0.18), 0); return [lerp(p0.x, p1.x, t), lerp(p0.y, p1.y, t) + h, lerp(p0.z, p1.z, t)]; };
          m.at(0, 0, 0, 0);
          const A0 = pt(0, 5.15), B0 = pt(1, 5.15);
          m.fx(tn ? KIND.INDOOR : KIND.PLAIN, 1, 0.05);
          m.beam(...A0, ...B0, 0.032, 0.032, wire, [1, 1, 1, 1]);
          if (!tn) for (let j = 0; j < seg; j++) {
            const t0 = j / seg, t1 = (j + 1) / seg;
            m.beam(...pt(t0, top(t0 * 2 - 1)), ...pt(t1, top(t1 * 2 - 1)), 0.032, 0.032, wire, [1, 1, 1, 1]);
            const tm = t0 + 0.5 / seg; m.beam(...pt(tm, 5.15), ...pt(tm, top(tm * 2 - 1)), 0.02, 0.02, wire, [1, 1, 1, 1]);
          }
          m.fx(KIND.PLAIN);
        }
        if (!tn && !st && !city && !br) for (const q of [-1, 1]) {
          m.at(0, 0, 0, 0);
          const p0 = line.pose(s, q * 5.5, 7.5), p1 = line.pose(nx, q * 5.5, 7.5), pm = [(p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - 0.45, (p0.z + p1.z) / 2];
          if (this.nearStation(nx, 48) || nx < 2450) continue;
          m.beam(p0.x, p0.y, p0.z, ...pm, 0.035, 0.035, wire, [1, 1, 1, 1]); m.beam(...pm, p1.x, p1.y, p1.z, 0.035, 0.035, wire, [1, 1, 1, 1]);
        }
      }
    }

    /* ───────── 土地の使われ方ごとの置きもの ───────── */
    zones(kit, s0, s1, side) {
      let s = s0;
      while (s < s1 - 0.01) {
        const z = zoneOf(s + 0.01, side);
        let e = s1;
        for (const q of side < 0 ? ZONE_L : ZONE_R) if (q[0] > s + 0.01) { e = Math.min(s1, q[0]); break; }
        const f = this['z_' + z];
        if (f) f.call(this, kit, s, e, side);
        s = e;
      }
    }
    /** 置いてよい場所か(駅、踏切、鉄橋、トンネル口を避ける) */
    free(s, d, half) {
      const a = Math.abs(d), h = half || 0;
      for (const q of R.STATIONS) if (Math.abs(q.s - s) < 56 + h && a - h < 19 && !(q.look === 'terminal' && a - h > 15)) return false;
      for (const c of R.CROSSINGS) if (Math.abs(c - s) < 5 + h) return false;
      for (const [u, v] of R.BRIDGES) if (s + h > u - 6 && s - h < v + 6) return false;
      for (const [u, v] of R.TUNNELS) if ((Math.abs(s - u) < 5 + h || Math.abs(s - v) < 5 + h) && a < 13 + h) return false;
      return true;
    }
    each(s0, s1, step, f) { for (let i = Math.ceil(s0 / step - 1e-6); i * step < s1 - 1e-6; i++) f(i * step, i); }

    fence(kit, s0, s1, side, d, col, h) {
      const m = kit.m, line = this.line;
      this.each(s0, s1, 3, (s) => {
        if (!this.free(s + 1.5, d * side, 1.5) || this.nearStation(s, 60)) return;
        kit.put(s, d * side, this.gh(s, d * side));
        m.fx(KIND.PLAIN); m.box(0, -0.2, 0, 0.07, h + 0.2, 0.07, col);
        const p = line.pose(s, d * side, this.gh(s, d * side)), q = line.pose(s + 3, d * side, this.gh(s + 3, d * side));
        m.at(0, 0, 0, 0);
        for (const y of [h - 0.05, h * 0.52, 0.14]) m.beam(p.x, p.y + y, p.z, q.x, q.y + y, q.z, 0.045, 0.045, col, [1, 1, 1, 1]);
      });
    }
    weeds(kit, s0, s1, side, d0, d1, n, flower) {
      const { r, S } = kit;
      const len = s1 - s0;
      for (let i = 0; i < (n * len * this.density) / 100; i++) {
        const s = r.r(s0, s1), d = side * r.r(d0, d1);
        if (!this.free(s, d, 0.5)) continue;
        kit.put(s, d, undefined, r() * 6);
        const q = r();
        if (flower && q < flower) {
          if (this.season === 'spring') P.flowers(kit, r.pick(S.flower), 0.62, 5);
          else if (this.season === 'summer') P.flowers(kit, r.pick(['#ffffff', '#ffd84a', '#f08ab0']), 0.4, 4);
          else if (this.season === 'autumn') P.flowers(kit, r.pick(S.flower), 0.5, 4);
          else if (this.season === 'rainy') P.hydrangea(kit, r.r(0.9, 1.4));
          else P.tuft(kit, 0.4, r.pick(S.grass), 4);
        } else if (this.season === 'autumn' && q > 0.9) P.reed(kit, r.r(1.1, 1.6));
        else P.tuft(kit, r.r(0.28, 0.7), r.pick(S.grass), 5);
      }
    }
    road(kit, s0, s1, side, d0, w, o) {
      o = o || {};
      const m = kit.m, y = 0.07, seg = [];
      let a = s0;
      this.each(s0, s1, 5, (s) => { if (!o.through && !this.free(s + 2.5, side * d0, 0)) { if (s > a) seg.push([a, s]); a = s + 5; } });
      if (a < s1) seg.push([a, s1]);
      for (const [p, q] of seg) {
        if (q - p < 1) continue;
        const pr = side < 0 ? [[-(d0 + w), y], [-d0, y]] : [[d0, y], [d0 + w, y]];
        this.sweep(kit, p, q, pr, o.col || '#74767a', { ground: 1, step: 10, fx: (me) => me.fx(KIND.GROUND, 1, 0.8) });
        const mid = side * (d0 + w / 2);
        if (w > 4.5) this.each(p, q - 3, 8, (s) => this.sweep(kit, s, s + 4, [[mid - 0.07, y + 0.05], [mid + 0.07, y + 0.05]], '#e9e7e0', { ground: 1, step: 4 }));
        for (const e of [d0 + 0.25, d0 + w - 0.25]) this.sweep(kit, p, q, [[side * e - 0.06, y + 0.05], [side * e + 0.06, y + 0.05]], '#dddad2', { ground: 1, step: 10 });
      }
      void m;
    }
    utility(kit, s0, s1, side, d) {
      this.each(s0, s1, CH / 3, (s) => {
        if (!this.free(s, d * side, 0.5)) return;
        kit.put(s, d * side); P.utility(kit);
        const n = s + CH / 3, m = kit.m;
        if (!this.free(n, d * side, 0.5)) return;
        const p = this.line.pose(s, 0, 0), q = this.line.pose(n, 0, 0);
        void p; void q;
        m.at(0, 0, 0, 0);
        for (const [x, y] of [[-0.9, 8.55], [0.9, 8.55], [0, 7.4]]) {
          const a = this.line.pose(s, d * side + x, this.gh(s, d * side) + y), b = this.line.pose(n, d * side + x, this.gh(n, d * side) + y);
          const c = [(a.x + b.x) / 2, (a.y + b.y) / 2 - 0.5, (a.z + b.z) / 2];
          m.beam(a.x, a.y, a.z, ...c, 0.035, 0.035, '#3a3d40', [1, 1, 1, 1]); m.beam(...c, b.x, b.y, b.z, 0.035, 0.035, '#3a3d40', [1, 1, 1, 1]);
        }
      });
    }
    /** 通り沿いに建物を並べる */
    row(kit, s0, s1, side, d, gap, f, seed) {
      // 区画をまたいでも同じ並びになるよう、25 m の升目ごとに決める
      this.each(s0, s1, gap, (s, i) => {
        const r = rng(seed * 977 + i * 31 + (side > 0 ? 7 : 0)), old = kit.r;
        kit.r = r;
        f(s + gap / 2, r, d * side);
        kit.r = old;
      });
    }

    z_city(kit, s0, s1, side) {
      const { r } = kit;
      this.fence(kit, s0, s1, side, 6.9, '#8fa39a', 1.35);
      this.weeds(kit, s0, s1, side, 6.4, 8.6, 34, 0.12);
      this.road(kit, s0, s1, side, 9.6, 6.6);
      this.sweepSafe(kit, s0, s1, side, 16.3, 18.6, 0.16, '#c2bcb0');
      this.utility(kit, s0, s1, side, 8.9);
      this.traffic(kit, s0, s1, side, 9.6, 6.6, 26);
      this.each(s0, s1, 12.5, (s) => { if (this.free(s, side * 16.9, 1) && r.chance(0.75)) { kit.put(s, side * 16.9, undefined, r() * 6); if (this.S.cherry && r.chance(0.5)) P.cherry(kit, r.r(4.6, 5.6)); else P.broad(kit, r.r(4.6, 6.2), this.season === 'autumn' ? r.pick(['#e8b437', '#dfa52c', '#f0c552']) : undefined); } });
      this.row(kit, s0, s1, side, 25.5, 14.2, (s, q, d) => {
        if (!this.free(s, d, 7)) return;
        kit.put(s, d, undefined, 'track');
        if (q.chance(0.5)) P.shop(kit, q.r(8, 12.5), 11.5, q.i(2, 5), q.i(0, 13));
        else if (q.chance(0.86)) P.block(kit, q.r(10, 13), 12.5, q.i(4, 9), q.pick([0, 2, 3, 3, 0]));
        else { for (let i = -1; i <= 1; i++) { kit.put(s + i * 3, d - side * 3, undefined, 'track'); P.car(kit); } kit.put(s, d + side * 4); P.broad(kit, 5.5); }
      }, 1);
      this.row(kit, s0, s1, side, 46, 20, (s, q, d) => { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(13, 17), 16, q.i(6, 13), q.pick([0, 2, 3, 4])); }, 2);
      this.row(kit, s0, s1, side, 76, 27, (s, q, d) => { if (q.chance(0.85)) { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(17, 23), 20, q.i(8, 21), q.pick([0, 2, 4, 4])); } }, 3);
      this.row(kit, s0, s1, side, 124, 36, (s, q, d) => { if (q.chance(0.7)) { kit.put(s, d + q.r(-8, 8), undefined, 'track'); P.block(kit, q.r(20, 28), 24, q.i(9, 26), q.pick([0, 2, 4])); } }, 4);
      this.row(kit, s0, s1, side, 190, 50, (s, q, d) => { if (q.chance(0.65)) { kit.put(s, d + q.r(-14, 14), undefined, 'track'); P.block(kit, q.r(22, 32), 28, q.i(8, 24), q.pick([0, 2])); } }, 5);
      this.walkers(kit, s0, s1, side, 17.6, 5);
    }
    sweepSafe(kit, s0, s1, side, d0, d1, y, col) {
      let a = s0;
      const go = (p, q) => { if (q - p > 1) this.sweep(kit, p, q, side < 0 ? [[-d1, y], [-d0, y], [-d0, y - 0.3]] : [[d0, y - 0.3], [d0, y], [d1, y]], col, { ground: 1, step: 10, fx: (me) => me.fx(KIND.GROUND, 1, 0.5) }); };
      this.each(s0, s1, 5, (s) => { if (!this.free(s + 2.5, side * d0, 0)) { go(a, s); a = s + 5; } });
      go(a, s1);
    }
    traffic(kit, s0, s1, side, d0, w, gap) {
      const r = kit.r;
      this.each(s0, s1, gap, (s) => {
        for (const [q, rot] of [[0.27, 0], [0.73, Math.PI]]) {
          const x = s + r.r(0, gap * 0.6), d = side * (side < 0 ? d0 + w * (1 - q) : d0 + w * q);
          if (!r.chance(0.55) || !this.free(x, d, 3)) continue;
          kit.put(x, d, this.gh(x, d) + 0.08, rot); if (r.chance(0.16)) P.truck(kit); else P.car(kit);
        }
      });
    }
    walkers(kit, s0, s1, side, d, n) {
      const r = kit.r;
      for (let i = 0; i < (n * (s1 - s0)) / 100; i++) { const s = r.r(s0, s1), x = side * (d + r.r(-0.6, 0.6)); if (this.free(s, x, 0.5)) { kit.put(s, x, this.gh(s, x) + 0.17, r() * 6.3); P.person(kit, { umbrella: kit.wet, kid: r.chance(0.12) }); } }
    }
    z_arcade(kit, s0, s1, side) {
      this.fence(kit, s0, s1, side, 6.9, '#f0883a', 1.1);
      this.weeds(kit, s0, s1, side, 6.4, 8.6, 20, 0.3);
      this.road(kit, s0, s1, side, 9.6, 6.6, { col: '#8b867e' });
      this.sweepSafe(kit, s0, s1, side, 16.3, 18.6, 0.16, '#d9c9b0');
      this.traffic(kit, s0, s1, side, 9.6, 6.6, 40);
      this.row(kit, s0, s1, side, 25, 10.4, (s, q, d) => { if (this.free(s, d, 5)) { kit.put(s, d, undefined, 'track'); P.shop(kit, 9.6, 11, q.i(1, 3), q.i(0, 13)); } }, 11);
      // 万国旗ならぬ三色旗
      const m = kit.m;
      this.each(s0, s1, 20, (s) => {
        if (!this.free(s, side * 9, 1) || !this.free(s + 20, side * 9, 1)) return;
        kit.put(s, side * 9.1); m.fx(KIND.PLAIN); m.cyl(0, 0, 0, 0.09, 0.07, 6.2, 6, '#26242b'); P.lamp(kit, 5.2, true);
        for (let i = 0; i < 12; i++) {
          const a = s + (i / 12) * 20, b = s + ((i + 1) / 12) * 20, h = (t) => 6.1 - 1.4 * (1 - Math.pow(t * 2 - 1, 2)), p = this.line.pose(a, side * 9.1, this.gh(a, side * 9.1) + h(i / 12)), q = this.line.pose(b, side * 9.1, this.gh(b, side * 9.1) + h((i + 1) / 12));
          m.at(0, 0, 0, 0); m.fx(KIND.PLAIN); m.beam(p.x, p.y, p.z, q.x, q.y, q.z, 0.03, 0.03, '#5b5750', [1, 1, 1, 1]);
          const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, mz = (p.z + q.z) / 2, c = ['#f0883a', '#ffffff', '#26242b'][i % 3], dx = (q.x - p.x) * 0.36, dz = (q.z - p.z) * 0.36;
          m.fx(KIND.SWAY, 0.06, i); m.quad([[mx - dx, my, mz - dz], [mx, my - 0.62, mz], [mx, my - 0.62, mz], [mx + dx, my, mz + dz]], c); m.quad([[mx + dx, my, mz + dz], [mx, my - 0.62, mz], [mx, my - 0.62, mz], [mx - dx, my, mz - dz]], shade(c, 0.9));
        }
        m.fx(KIND.PLAIN);
      });
      this.row(kit, s0, s1, side, 44, 17, (s, q, d) => { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(11, 15), 14, q.i(4, 9), q.pick([0, 2, 3])); }, 12);
      this.row(kit, s0, s1, side, 72, 25, (s, q, d) => { if (q.chance(0.8)) { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(15, 20), 18, q.i(6, 14), q.pick([0, 2, 3])); } }, 13);
      this.row(kit, s0, s1, side, 118, 36, (s, q, d) => { if (q.chance(0.6)) { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(18, 24), 22, q.i(6, 15), q.pick([0, 2])); } }, 14);
      this.walkers(kit, s0, s1, side, 17.6, 12);
    }
    z_midtown(kit, s0, s1, side) {
      const { r } = kit;
      this.fence(kit, s0, s1, side, 6.9, '#a3aaa6', 1.2);
      this.weeds(kit, s0, s1, side, 6.4, 8.8, 60, 0.22);
      this.road(kit, s0, s1, side, 10, 5.4);
      this.utility(kit, s0, s1, side, 9.2);
      this.traffic(kit, s0, s1, side, 10, 5.4, 38);
      this.row(kit, s0, s1, side, 23, 12.5, (s, q, d) => {
        if (!this.free(s, d, 6)) return;
        kit.put(s, d, undefined, 'track');
        if (q.chance(0.26)) P.shop(kit, 9.5, 9.5, q.i(1, 3), q.i(0, 13)); else if (q.chance(0.3)) P.block(kit, 11, 11, q.i(3, 5), 3); else { P.house(kit, q.r(8, 10.4), 8.4); kit.put(s, d - side * 6, undefined, 'track'); P.garden(kit, 11, 1); }
      }, 21);
      for (const [d, g, sd] of [[39, 13, 22], [56, 14, 23], [76, 15, 24]]) this.row(kit, s0, s1, side, d, g, (s, q, x) => { kit.put(s, x, undefined, 'track'); if (q.chance(0.72)) (d > 50 ? P.hut : P.house)(kit, q.r(8, 10), q.r(7.6, 9)); else P.block(kit, 12, 11, q.i(3, 7), q.pick([2, 3])); }, sd);
      this.row(kit, s0, s1, side, 112, 34, (s, q, d) => { if (q.chance(0.75)) { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(17, 24), 15, q.i(5, 12), 3); } }, 25);
      this.row(kit, s0, s1, side, 170, 44, (s, q, d) => { if (q.chance(0.6)) { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(20, 28), 20, q.i(6, 14), q.pick([0, 3])); } }, 26);
      this.scatter(kit, s0, s1, side, 30, 100, 14, () => P.broad(kit, r.r(4, 6.5)));
      this.walkers(kit, s0, s1, side, 16.4, 4);
    }
    scatter(kit, s0, s1, side, d0, d1, n, f, rule) {
      const r = kit.r;
      for (let i = 0; i < (n * (s1 - s0)) / 100; i++) {
        const s = r.r(s0, s1), d = side * r.r(d0, d1);
        if (!this.free(s, d, 1)) continue;
        if (rule && !rule(s, d)) continue;
        kit.put(s, d, undefined, r() * 6.28); f(s, d);
      }
    }
    z_river(kit, s0, s1, side) {
      const { r } = kit, S = this.S;
      this.weeds(kit, s0, s1, side, 6.4, 13, 130, 0.4);
      this.fence(kit, s0, s1, side, 6.6, '#ece8de', 0.95);
      this.each(s0, s1, 11, (s) => { if (this.free(s, side * 15, 3)) { kit.put(s, side * r.r(13.5, 15.5), undefined, r() * 6); if (S.cherry) P.cherry(kit, r.r(5.8, 7.2)); else P.broad(kit, r.r(5.4, 7.4)); } });
      this.road(kit, s0, s1, side, 20, 4, { col: '#c4b89c' });
      this.walkers(kit, s0, s1, side, 22, 5);
      for (const [d, g, sd] of [[34, 14, 31], [50, 14, 32], [70, 16, 33], [94, 18, 34]]) this.row(kit, s0, s1, side, d, g, (s, q, x) => { if (s > 2460) return; kit.put(s, x, undefined, 'track'); if (q.chance(0.8)) (d > 40 ? P.hut : P.house)(kit, q.r(8, 10), q.r(7.6, 9)); else P.broad(kit, 7); }, sd);
      this.row(kit, s0, s1, side, 140, 40, (s, q, d) => { if (q.chance(0.55) && s < 2440) { kit.put(s, d, undefined, 'track'); P.block(kit, q.r(17, 24), 14, q.i(4, 9), 3); } }, 35);
      this.scatter(kit, s0, s1, side, 28, 200, 22, () => P.broad(kit, r.r(5, 8)));
    }
    z_water(kit, s0, s1, side) { void kit; void s0; void s1; void side; }
    z_suburb(kit, s0, s1, side) {
      const { r } = kit, S = this.S;
      this.weeds(kit, s0, s1, side, 6.4, 10, 110, 0.42);
      this.fence(kit, s0, s1, side, 6.7, '#b9b4a8', 1.0);
      this.each(s0, s1, 9.5, (s) => { if (this.free(s, side * 12, 2) && r.chance(S.cherry ? 0.8 : 0.45)) { kit.put(s, side * r.r(11, 12.4), undefined, r() * 6); if (S.cherry) P.cherry(kit, r.r(4.8, 6.4)); else P.broad(kit, r.r(4, 6)); } });
      if (this.season === 'summer') this.each(s0, s1, 0.9, (s) => { if (this.free(s, side * 9, 0.4) && noise2(s * 0.03, side * 5) > 0.42) { kit.put(s, side * r.r(8.2, 10), undefined, side * -0.6 + r.r(-0.5, 0.5) + (this.dir < 0 ? Math.PI : 0)); P.sunflower(kit, r.r(1.4, 2.1)); } });
      this.road(kit, s0, s1, side, 14.6, 4.6);
      this.utility(kit, s0, s1, side, 14.0);
      this.traffic(kit, s0, s1, side, 14.6, 4.6, 55);
      for (const [d, g, sd] of [[26, 13.2, 41], [43, 14, 42], [61, 14, 43], [80, 15, 44], [101, 16, 45], [126, 18, 46], [156, 20, 47], [190, 24, 48]]) {
        this.row(kit, s0, s1, side, d, g, (s, q, x) => {
          if (!this.free(s, x, 6)) return;
          if (q.chance(0.1)) { kit.put(s, x); P.broad(kit, q.r(6, 8)); return; }
          kit.put(s, x, undefined, 'track');
          if (q.chance(0.07) && d > 40) P.block(kit, 15, 11, q.i(3, 5), 3); else (d > 50 ? P.hut : P.house)(kit, q.r(8, 10.2), q.r(7.6, 9));
          if (d < 50) { kit.put(s, x - side * 6.2, undefined, 'track'); P.garden(kit, g * 0.9, 1); }
        }, sd);
      }
      this.scatter(kit, s0, s1, side, 20, 200, 34, () => P.broad(kit, r.r(3.6, 7)));
      this.walkers(kit, s0, s1, side, 19.6, 4);
    }
    z_field(kit, s0, s1, side) {
      const { r, m } = kit, S = this.S;
      this.weeds(kit, s0, s1, side, 5.9, 10.5, 190, 0.5);
      // 田んぼ: 25 m × 21 m の升
      const cell = 25, wd = 21;
      this.each(s0, s1, cell, (s, i) => {
        for (let j = 0; j < 9; j++) {
          const d0 = 13 + j * (wd + 1.2), q = rng(5000 + i * 17 + j * 131 + (side > 0 ? 9 : 0)), kd = q();
          if (R.CROSSINGS.some((c) => s < c + 5 && s + cell > c - 5)) continue;
          if (this.nearStation(s + cell / 2, 70) && d0 < 34) continue;
          if (s + cell > s1 + 0.1 && s1 % CH !== 0) continue;
          const a = s + 0.7, b = s + cell - 0.7;
          let col, ty = KIND.CROP, y = 0.16, refl = 0;
          if (this.season === 'spring') { col = kd < 0.3 ? '#f0d232' : kd < 0.65 ? '#8a7256' : '#9fc364'; if (kd >= 0.3 && kd < 0.65) y = 0.08; }
          else if (this.season === 'rainy') { col = '#5d7f5a'; ty = KIND.PADDY; refl = 0.62; y = 0.05; }
          else if (this.season === 'summer') { col = mixc('#58ab3c', '#79c04e', kd); y = 0.42; }
          else if (this.season === 'autumn') { col = kd < 0.2 ? '#b99b62' : mixc('#e2ae3c', '#edc661', kd); y = kd < 0.2 ? 0.08 : 0.42; }
          else { col = '#a9976f'; y = 0.06; }
          const pr = side < 0 ? [[-(d0 + wd), y - 0.4], [-(d0 + wd), y], [-d0, y], [-d0, y - 0.4]] : [[d0, y - 0.4], [d0, y], [d0 + wd, y], [d0 + wd, y - 0.4]];
          this.sweep(kit, a, b, pr, col, { ground: 1, step: 8, fx: (me, ss2, dd) => (ty === KIND.CROP ? me.fx(KIND.CROP, dd * 0.9, ss2 - s0) : me.fx(KIND.PADDY, refl)) });
          for (const ex of [a, b]) { kit.put(ex, side * (d0 + wd / 2), this.gh(ex, side * (d0 + wd / 2)) - 0.3); m.fx(KIND.PLAIN); m.box(0, 0, 0, wd, y + 0.28, 0.1, shade(col, 0.8)); }
          if (ty === KIND.PADDY) for (let n = 0; n < (j < 3 ? 26 : 8); n++) { kit.put(q.r(a, b), side * q.r(d0 + 0.6, d0 + wd - 0.6), undefined, q() * 6); P.tuft(kit, 0.42, '#7fb84e', 3); }
          if (kd > 0.86 && j < 3 && this.season !== 'winter') { kit.put(s + q.r(5, 20), side * (d0 + q.r(5, 15)), undefined, q() * 6); P.scarecrow(kit); }
        }
      });
      this.utility(kit, s0, s1, side, 12.2);
      if (this.season === 'summer') this.each(s0, s1, 0.8, (s) => { if (this.free(s, side * 9, 0.4) && noise2(s * 0.02, side * 3) > 0.5) { kit.put(s, side * r.r(8, 10.4), undefined, side * -0.6 + r.r(-0.4, 0.4) + (this.dir < 0 ? Math.PI : 0)); P.sunflower(kit, r.r(1.5, 2.2)); } });
      this.row(kit, s0, s1, side, 92, 62, (s, q, d) => {
        const x = d + q.r(-26, 60) * side;
        kit.put(s, x, undefined, 'track');
        const t = q();
        if (t < 0.5) { P.house(kit, 11, 8.5); kit.put(s + 9, x + side * 5); P.broad(kit, 8); kit.put(s - 9, x + side * 6); P.broad(kit, 7); kit.put(s + 6, x - side * 7, undefined, 1); P.truck(kit); } else if (t < 0.75) P.greenhouse(kit, 24);
      }, 51);
      if (side > 0 && s0 <= 4760 && s1 > 4760) {
        kit.put(4760, 30, undefined, 'track'); P.torii(kit, 1); kit.put(4760, 46, undefined, 'track'); P.shrine(kit);
        for (let i = 0; i < 16; i++) { const t = (i / 16) * 6.28, x = 48 + Math.cos(t) * 11 + r.r(-2, 2), y = 4760 + Math.sin(t) * 13 + r.r(-2, 2); if (x > 40 || Math.abs(y - 4760) > 5) { kit.put(y, x); P.cedar(kit, r.r(10, 15)); } }
      }
      if (side < 0 && s0 <= 4620 && s1 > 4620) this.billboard(kit, 4620, -15, 'bill:0');
      this.scatter(kit, s0, s1, side, 200, 250, 16, () => P.broad(kit, r.r(6, 10)));
    }
    billboard(kit, s, d, key) {
      const m = kit.m;
      kit.put(s, d, undefined, d < 0 ? -0.5 : 0.5);
      m.fx(KIND.PLAIN); for (const x of [-2.4, 2.4]) m.box(x, -0.5, -0.2, 0.16, 2.6, 0.16, '#8a6a45');
      m.box(0, 1.6, -0.12, 6.4, 3.0, 0.1, '#6b4a2f'); P.sign(kit, key, 0, 1.7, 0.0, 6.2, 2.8, { back: 0.24 });
    }
    z_forest(kit, s0, s1, side) {
      const { r, m } = kit, S = this.S, hyd = this.season === 'rainy';
      this.weeds(kit, s0, s1, side, 5.9, 11, 170, hyd ? 0.42 : 0.3);
      const slopeOk = (s, d) => this.gh(s, d) < 95;
      // 近くは 1 本ずつ、遠くは森のかたまり
      const cedarish = (s, d) => fbm(s * 0.013 + 3, d * 0.016 + 9) > 0.48;
      const tree = (s, d) => { if (cedarish(s, d)) P.cedar(kit, r.r(8, 15)); else P.broad(kit, r.r(5.5, 10)); };
      this.scatter(kit, s0, s1, side, 9.5, 24, 34, tree, slopeOk);
      this.scatter(kit, s0, s1, side, 24, 70, 62, tree, slopeOk);
      const n = (s1 - s0) / 100;
      for (let i = 0; i < 95 * n; i++) {
        const s = r.r(s0, s1), d = side * r.r(66, 290), q = r.r(4.5, 9);
        kit.put(s, d); m.fx(KIND.PLAIN);
        const c = cedarish(s, d) ? r.pick(S.cedar) : r.pick(S.leaf);
        if (cedarish(s, d)) m.cyl(0, -1, 0, q * 0.62, 0.2, q * 2.3, 6, c, { bottom: shade(c, 0.55), open: true }); else m.blob(0, q * 0.55, 0, q, q * 0.82, q, S.bare > 0.5 ? '#9b8c7a' : c, r.i(1, 999));
      }
      // 左の谷には沢
      if (side < 0 && s0 >= 5330 && s1 <= 7200) {
        const c = (s) => -37 + (noise2(s * 0.012, 4) - 0.5) * 16;
        this.each(s0, s1, 5, (s) => {
          const a = c(s), b = c(s + 5), e = 2.6, p = [[s, a - e], [s, a + e], [s + 5, b + e], [s + 5, b - e]].map(([x, d]) => { const q = this.line.pose(x, d, 0); return [q.x, this.gy(x, d < a ? a : a) + 0.55, q.z]; });
          m.at(0, 0, 0, 0); m.fx(KIND.PADDY, 0.7); m.quad([p[0], p[1], p[2], p[3]], '#4f8b8a'); m.fx(KIND.PLAIN);
          for (let i = 0; i < 2; i++) { kit.put(s + r.r(0, 5), a + r.pick([-1, 1]) * r.r(2.4, 4.6)); P.rock(kit, r.r(0.8, 2)); }
        });
      }
      // 石積みの擁壁
      if (side > 0) this.each(s0, s1, 10, (s) => {
        if (this.gh(s + 5, 12) < 1 || this.nearStation(s, 75) || this.line.inTunnel(s + 5) || !this.free(s + 5, 8, 5)) return;
        this.sweep(kit, s, s + 10, [[7.0, -0.7], [7.5, 1.9], [8.3, 1.95]], '#a49e92', { step: 5, fx: (me, x, d, j, e) => me.fx(KIND.BRICK, (x - s0) * 1.1, (j ? 6 : e ? 6 : 0)) });
      });
      if (this.S.bare < 0.5 && side > 0) this.each(s0, s1, 50, (s) => { if (r.chance(0.4) && this.free(s, 14, 3)) { kit.put(s, 13.5); P.rock(kit, r.r(1.4, 2.6)); } });
      if (side > 0 && s0 >= 7960) this.utilRoad(kit, s0, s1, side);
      if (side > 0 && s0 >= 9430) this.utilRoad(kit, s0, s1, side);
    }
    utilRoad() {}
    z_hill(kit, s0, s1, side) {
      const { r, m } = kit, S = this.S;
      for (let i = 0; i < (90 * (s1 - s0)) / 100; i++) {
        const s = r.r(s0, s1), d = side * r.r(0, 260), q = r.r(4, 8);
        if (R.TUNNELS.some(([u, v]) => (s < u + 7 || s > v - 7) && Math.abs(d) < 14) || !this.line.inTunnel(s)) continue;
        kit.put(s, d); const c = r.chance(0.55) ? r.pick(S.cedar) : r.pick(S.leaf); m.fx(KIND.PLAIN);
        if (r.chance(0.5)) m.cyl(0, -1, 0, q * 0.6, 0.2, q * 2.2, 6, c, { bottom: shade(c, 0.55), open: true }); else m.blob(0, q * 0.5, 0, q, q * 0.8, q, S.bare > 0.5 ? '#9b8c7a' : c, r.i(1, 999));
      }
    }
    z_cliff(kit, s0, s1, side) {
      const { r } = kit;
      this.weeds(kit, s0, s1, side, 5.8, 13, 180, 0.4);
      this.fence(kit, s0, s1, side, 6.5, '#f4f2ec', 0.9);
      this.scatter(kit, s0, s1, side, 9, 34, 13, () => P.pine(kit, r.r(4, 7)), (s, d) => this.gy(s, d) > 4);
      this.scatter(kit, s0, s1, side, 9, 40, 26, () => P.bush(kit, r.r(0.9, 2)), (s, d) => this.gy(s, d) > 2.6);
      this.scatter(kit, s0, s1, side, 30, 70, 34, () => P.rock(kit, r.r(1.4, 4.4)), (s, d) => this.gy(s, d) < 4.5);
      this.foam(kit, s0, s1, side);
      if (s0 <= 8420 && s1 > 8420) { // 沖の岩と鳥居
        const at = (s, d, y) => { const p = this.line.pose(s, d, 0); kit.m.at(p.x, y, p.z, p.psi + 1.1); kit.t.at(p.x, y, p.z, p.psi); };
        at(8420, -118, -1.5); P.rock(kit, 15); at(8411, -109, -1.5); P.rock(kit, 8); at(8420, -118, 6.4); P.torii(kit, 0.9); at(8424, -122, 6.6); P.pine(kit, 5);
        at(8470, -170, -2); P.rock(kit, 12); at(8486, -178, -2); P.rock(kit, 7);
      }
    }
    foam(kit, s0, s1, side) {
      // 波打ちぎわ: 海面と地面がまじわる所に白い筋
      const m = kit.m;
      const shore = (s) => { let a = 14, b = 200; for (let i = 0; i < 14; i++) { const q = (a + b) / 2; if (this.gy(s, side * q) > 0.12) a = q; else b = q; } return a; };
      let pr = null;
      for (let s = s0; s <= s1 + 0.1; s += 5) {
        const e = shore(s), p = [this.line.pose(s, side * (e - 0.4), 0), this.line.pose(s, side * (e + 1.5 + noise2(s * 0.13, 2) * 2.4), 0)];
        if (pr) { m.at(0, 0, 0, 0); m.fx(KIND.FOAM); const y = 0.2, a = pr, b = p, q = [[a[0].x, y, a[0].z], [a[1].x, y - 0.06, a[1].z], [b[1].x, y - 0.06, b[1].z], [b[0].x, y, b[0].z]]; m.quad(side < 0 ? [q[1], q[0], q[3], q[2]] : q, '#f4fbfb'); m.fx(KIND.PLAIN); }
        pr = p;
      }
    }
    z_port(kit, s0, s1, side) {
      const { r, m } = kit;
      this.weeds(kit, s0, s1, side, 5.9, 11, 90, 0.35);
      this.fence(kit, s0, s1, side, 6.6, '#a9b7ba', 1.1);
      this.road(kit, s0, s1, side, 15, 5.4, { col: '#85868a' });
      this.utility(kit, s0, s1, side, 14.2);
      this.traffic(kit, s0, s1, side, 15, 5.4, 46);
      // 岸壁(海面から 2.3 m)
      this.each(s0, s1, 10, (s) => {
        const base = this.line.height(s + 5), y = 2.35 - base, dq = 58;
        this.sweep(kit, s, s + 10, [[-dq, -1.4 - base], [-dq, y], [-24, y]], ['#8f8a7e', '#bab5a9'], { step: 5, fx: (me, x, d, j) => (j ? me.fx(KIND.GROUND, 1, 0.7) : me.fx(KIND.BRICK, (x - s0) * 0.3, d * 0.3)) });
        const at = (d, yy, rot) => { const p = this.line.pose(s + 5, d, 0); m.at(p.x, yy, p.z, p.psi + (rot || 0)); kit.t.at(p.x, yy, p.z, p.psi + (rot || 0)); };
        m.fx(KIND.PLAIN); at(-dq + 0.8, 2.35); m.cyl(0, 0, 0, 0.22, 0.3, 0.5, 7, '#26242b');
        const q = rng(8800 + Math.round(s)), t = q();
        const old = kit.r; kit.r = q;
        if (t < 0.62) { at(-dq - 3.2, 0.35, q.r(-0.12, 0.12) + (q.chance(0.5) ? Math.PI : 0)); P.boat(kit, q.r(7.5, 11)); }
        if (t > 0.3 && q.chance(0.55)) { at(-49, 2.36, q() * 0.4); P.fishRack(kit); }
        if (q.chance(0.5)) { at(-46 + q.r(-3, 5), 2.36, q()); m.fx(KIND.PLAIN); for (let i = 0; i < q.i(2, 6); i++) m.box(q.r(-1.4, 1.4), i > 3 ? 0.5 : 0, q.r(-1, 1), 0.9, 0.5, 0.6, q.pick(['#1f8fa6', '#f0883a', '#e9d24a', '#dfe3e4'])); }
        if (q.chance(0.4)) { at(-52, 2.36, q() * 6); m.fx(KIND.PLAIN); m.blob(0, 0.3, 0, 1.5, 0.55, 1.1, q.pick(['#2f7f86', '#c96a3a', '#3f6fa0']), 5, { jag: 0.3 }); }
        kit.r = old;
      });
      this.row(kit, s0, s1, side, 34, 23, (s, q, d) => {
        if (!this.free(s, d, 8)) return;
        const p = this.line.pose(s, d, 0); m.at(p.x, 2.35, p.z, p.psi - Math.PI / 2); kit.t.at(p.x, 2.35, p.z, p.psi - Math.PI / 2);
        const w = q.r(15, 19), c = q.pick(['#dfe3e2', '#cfd9dc', '#e8dfcc']);
        m.fx(KIND.PLAIN); m.box(0, 0, 0, w, 4.6, 11, c, { win: [Math.round(w / 3.2), 1, 1000 + q.i(0, 99)] }); m.gable(0, 4.6, 0, w, 2, 11, q.pick(['#2f6fa0', '#3f7f86', '#a8503a', '#6b7075']), { along: 'x', wall: c });
        for (const x of [-w * 0.24, w * 0.24]) m.box(x, 0, 5.55, w * 0.32, 3.3, 0.12, '#8f979b'); P.sign(kit, 'shop:' + q.pick([0, 18, 0, 19]), 0, 3.55, 5.66, 5.2, 1.1); m.glow(0, 3.6, 6.4, 3.4, '#ffd49a');
      }, 61);
      this.walkers(kit, s0, s1, side, 21.4, 5);
      if (s0 <= 9290 && s1 > 9290) { // 防波堤と赤灯台
        for (let i = 0; i < 14; i++) { const p = this.line.pose(9290 + i * 3.4, -64 - i * 7, 0), q = this.line.pose(9290 + (i + 1) * 3.4, -64 - (i + 1) * 7, 0); m.at(0, 0, 0, 0); m.fx(KIND.PLAIN); m.beam(p.x, 0.6, p.z, q.x, 0.6, q.z, 3.4, 3, '#b9b4a8'); }
        const p = this.line.pose(9290 + 14 * 3.4, -64 - 14 * 7, 0); m.at(p.x, 2, p.z, 0); m.cyl(0, 0, 0, 2.4, 2.4, 0.5, 12, '#d8d4c8'); m.cyl(0, 0.5, 0, 1.0, 0.72, 6.4, 12, '#d0392b'); m.fx(KIND.GLASS, 1.4); m.cyl(0, 6.9, 0, 0.6, 0.6, 1.1, 8, '#ffb0a0'); m.fx(KIND.PLAIN); m.cyl(0, 8, 0, 0.8, 0.05, 0.7, 8, '#d0392b'); m.glow(0, 7.5, 0, 8, '#ff5a48');
      }
    }
    z_town(kit, s0, s1, side) {
      const { r } = kit;
      this.weeds(kit, s0, s1, side, 5.9, 9.5, 90, 0.4);
      this.fence(kit, s0, s1, side, 6.7, '#c3bdb0', 1.0);
      this.road(kit, s0, s1, side, 11, 4.4); this.utility(kit, s0, s1, side, 10.4); this.traffic(kit, s0, s1, side, 11, 4.4, 60);
      for (const [d, g, sd] of [[21.5, 11.4, 71], [36, 11.8, 72], [51, 12.2, 73], [67, 12.6, 74], [84, 13, 75], [103, 14, 76], [126, 16, 77]]) this.row(kit, s0, s1, side, d, g, (s, q, x) => { if (!this.free(s, x, 5)) return; kit.put(s, x, undefined, 'track'); if (d < 25 && q.chance(0.4)) P.shop(kit, 9, 8.4, q.i(1, 2), q.pick([0, 1, 7, 10, 14, 15, 17, 18])); else if (q.chance(0.9)) (d > 45 ? P.hut : P.house)(kit, q.r(7.4, 9.4), q.r(7, 8.2)); else P.broad(kit, 6); }, sd);
      this.scatter(kit, s0, s1, side, 18, 130, 26, () => P.broad(kit, r.r(3.6, 6.4)));
      this.scatter(kit, s0, s1, side, 135, 270, 60, () => { const q = r.r(5, 8); kit.m.fx(KIND.PLAIN); kit.m.blob(0, q * 0.5, 0, q, q * 0.8, q, this.S.bare > 0.5 ? '#9b8c7a' : r.pick(this.S.leaf), r.i(1, 999)); });
      this.walkers(kit, s0, s1, side, 16, 4);
    }
    z_shore(kit, s0, s1, side) {
      const { r, m } = kit;
      this.weeds(kit, s0, s1, side, 5.8, 13, 150, 0.4);
      this.fence(kit, s0, s1, side, 6.4, '#f4f2ec', 0.9);
      this.scatter(kit, s0, s1, side, 10, 24, 11, () => P.pine(kit, r.r(4.5, 7.5)));
      this.scatter(kit, s0, s1, side, 24, 60, 30, () => P.rock(kit, r.r(1.2, 3.4)), (s, d) => this.gy(s, d) < 3.4);
      // 消波ブロック
      this.each(s0, s1, 3.4, (s) => { const p = this.line.pose(s, side * r.r(44, 49), 0); m.at(p.x, r.r(-0.2, 0.6), p.z, r() * 6); m.fx(KIND.PLAIN); const c = '#b7b3a8'; m.cyl(0, 0, 0, 0.7, 0.42, 1.7, 6, c); for (let i = 0; i < 3; i++) { const t = i * 2.1 + 0.4; m.beam(0, 0.3, 0, Math.cos(t) * 1.5, -0.5, Math.sin(t) * 1.5, 0.85, 0.85, c); } });
      this.foam(kit, s0, s1, side);
    }
    z_beach(kit, s0, s1, side) {
      const { r, m } = kit, sum = this.season === 'summer';
      this.weeds(kit, s0, s1, side, 5.8, 11, 110, 0.35);
      this.fence(kit, s0, s1, side, 6.4, '#ffffff', 0.85);
      this.scatter(kit, s0, s1, side, 12, 19, 9, () => (r.chance(0.55) ? P.palm(kit, r.r(5, 7)) : P.pine(kit, r.r(4.5, 6.5))));
      this.row(kit, s0, s1, side, 24, 46, (s, q, d) => { if (!this.free(s, d, 7) || q.chance(0.35)) return; kit.put(s, d, undefined, 'track'); m.fx(KIND.WOOD, 0, 0); m.box(0, 0, 0, 9, 3, 6, '#c9925a', { win: [4, 1, 1000 + q.i(0, 99)] }); m.fx(KIND.PLAIN); m.box(0, 3, 0.8, 10, 0.2, 8.4, q.pick(['#f0883a', '#1f8fa6', '#ffffff'])); P.sign(kit, 'shop:' + q.pick([14, 15, 19, 1]), 0, 2.2, 3.1, 5, 1.05); m.glow(0, 2.4, 4, 3.2, '#ffd49a'); }, 81);
      if (this.season !== 'winter' && this.weather !== 'rain') this.scatter(kit, s0, s1, side, 30, 50, sum ? 26 : 5, () => { P.parasol(kit); });
      this.scatter(kit, s0, s1, side, 28, 54, sum ? 22 : 5, () => { if (this.weather !== 'rain') P.person(kit, { kid: r.chance(0.35) }); }, (s, d) => this.gy(s, d) > 0.4);
      if (r.chance(0.16)) { const s = r.r(s0, s1); kit.put(s, side * r.r(42, 48), undefined, 0.7); P.boat(kit, 6.5); }
      this.foam(kit, s0, s1, side);
    }
    z_resort(kit, s0, s1, side) {
      const { r } = kit;
      this.weeds(kit, s0, s1, side, 5.9, 9.4, 90, 0.4); this.fence(kit, s0, s1, side, 6.6, '#ffffff', 0.9);
      this.road(kit, s0, s1, side, 10.4, 6); this.traffic(kit, s0, s1, side, 10.4, 6, 40);
      this.each(s0, s1, 14, (s) => { if (this.free(s, side * 17.6, 1)) { kit.put(s, side * 17.6); if (r.chance(0.7)) P.palm(kit, r.r(5.4, 7)); else P.lamp(kit, 5, true); } });
      for (const [d, g, sd] of [[26, 15, 91], [44, 16, 92], [63, 18, 93], [88, 22, 94]]) this.row(kit, s0, s1, side, d, g, (s, q, x) => { if (!this.free(s, x, 6)) return; kit.put(s, x, undefined, 'track'); const t = q(); if (d < 30 && t < 0.4) P.shop(kit, 10, 9, q.i(1, 3), q.pick([15, 16, 18, 19, 1, 10])); else if (t < 0.78) (d > 50 ? P.hut : P.house)(kit, q.r(8.5, 10.5), 8.5); else if (d > 40) P.block(kit, 18, 12, q.i(4, 7), 3); else P.broad(kit, 6); }, sd);
      this.scatter(kit, s0, s1, side, 20, 110, 24, () => P.broad(kit, r.r(4, 7)));
      this.scatter(kit, s0, s1, side, 110, 270, 62, () => { const q = r.r(5, 9); kit.m.fx(KIND.PLAIN); kit.m.blob(0, q * 0.5, 0, q, q * 0.8, q, this.S.bare > 0.5 ? '#9b8c7a' : r.pick(this.S.leaf), r.i(1, 999)); });
    }
    z_cape(kit, s0, s1, side) {
      const { r } = kit;
      this.weeds(kit, s0, s1, side, 5.8, 22, 260, 0.35);
      if (side < 0) this.fence(kit, s0, s1, side, 6.5, '#f4f2ec', 0.9);
      this.scatter(kit, s0, s1, side, 9, 60, 14, () => P.pine(kit, r.r(3.6, 6.4)), (s, d) => this.gy(s, d) > 4);
      this.scatter(kit, s0, s1, side, 9, 90, 44, () => P.bush(kit, r.r(0.8, 2.2)), (s, d) => this.gy(s, d) > 3);
      this.scatter(kit, s0, s1, side, 12, 84, 26, () => P.rock(kit, r.r(1, 4)), (s, d) => this.gy(s, d) > -1.5);
      if (side > 0) this.scatter(kit, s0, s1, side, 60, 250, 30, () => P.broad(kit, r.r(5, 8)), (s, d) => this.gy(s, d) > 4); else this.foam(kit, s0, s1, side);
    }
    z_head(kit, s0, s1, side) {
      const { r } = kit;
      const land = (s, d) => this.gy(s, d) > 7;
      this.weeds(kit, s0, Math.min(s1, 12400), side, 5.9, 40, 330, 0.5);
      if (s0 < 12195) this.fence(kit, s0, Math.min(s1, 12195), side, 6.7, '#ffffff', 0.95);
      this.scatter(kit, s0, s1, side, 12, 90, 16, () => P.bush(kit, r.r(0.7, 1.7)), land);
      this.scatter(kit, s0, s1, side, 20, 90, 7, () => P.pine(kit, r.r(3.6, 5.6)), land);
      this.scatter(kit, s0, s1, side, 40, 130, 14, () => P.rock(kit, r.r(1.4, 4)), (s, d) => this.gy(s, d) < 10 && this.gy(s, d) > -1);
      if (side > 0) this.row(kit, s0, s1, side, 24, 16, (s, q, d) => { if (s < 12010 || s > 12230 || !this.free(s, d, 3)) return; kit.put(s, d, undefined, 'track'); if (q.chance(0.5)) P.shop(kit, 9, 8, 1, q.pick([19, 1, 15])); else P.house(kit, 9, 8); }, 101);
      this.foam(kit, s0, Math.min(s1, 12400), side);
    }

    /* ───────── とくべつな場所 ───────── */
    specials(kit, s0, s1) {
      const inside = (s) => s >= s0 && s < s1;
      for (const st of R.STATIONS) if (inside(st.s)) this.station(kit, st);
      R.CROSSINGS.forEach((c) => { if (inside(c)) this.crossing(kit, c); });
      R.TUNNELS.forEach(([a, b], i) => { this.tube(kit, Math.max(a, s0), Math.min(b, s1)); if (inside(a)) this.portal(kit, a, 1, i); if (inside(b)) this.portal(kit, b, -1, i); });
      for (let i = 0; i < 3; i++) if (inside(2520 + i * 60)) this.truss(kit, 2520 + i * 60, 60, i);
      if (s0 < NK.RIVER[1] && s1 > NK.RIVER[0]) this.riverWater(kit, Math.max(s0, NK.RIVER[0]), Math.min(s1, NK.RIVER[1]));
      if (inside(11640)) this.viaduct(kit, 11640, 11720);
      if (inside(12330)) { kit.put(12335, -34, undefined, -0.5); P.lighthouse(kit, 17); }
      if (inside(95)) this.buffer(kit, 95, 1); if (inside(12180)) this.buffer(kit, 12180, -1);
      if (inside(8800)) this.billboard(kit, 8805, 14, 'bill:1');
      for (const [p, sd] of [[this.path, this.dir], [this.pathB, -this.dir]]) this.trackSigns(kit, p, sd, inside);
      // 三毛川の先の花畑と、町の広告塔
      if (inside(300)) this.billboard(kit, 330, 8.6, 'bill:1');
    }
    trackSigns(kit, p, sd, inside) {
      const m = kit.m, face = sd > 0 ? 0 : Math.PI, side = -sd; // 進む向きの左側
      const post = (s, d, h, key, w, hh, y) => {
        if (!inside(s) || s < 90 || s > 12190) return;
        kit.put(s, d * side, -0.6, face); m.fx(KIND.PLAIN); m.box(0, 0, -0.05, 0.08, h + 0.6, 0.08, '#d9d6cc'); P.sign(kit, key, 0, y + 0.6, 0.0, w, hh); m.box(0, y + 0.62, -0.05, w * 0.94, hh * 0.94, 0.04, '#6d7175');
      };
      const signD = (s) => (this.nearStation(s, 50) ? 3.2 : 4.75);
      let prev = -999;
      for (const z of p.zones) {
        const s = p.s(z.x0);
        if (z.x0 > 230) { post(s, signD(s), 2.2, 'lim:' + z.v, 0.86, 0.68, 1.55); const q = p.s(z.x0 - 220); if (z.x0 - 220 > prev && !this.line.inTunnel(q)) post(q, signD(q), 1.7, 'pre:' + z.v, 0.8, 0.8, 0.95); }
        const nx = p.zones.find((o) => o.x0 > z.x0 && o.x0 <= z.x1 + 60);
        if (!nx && z.x1 < 12000) { const e = p.s(z.x1); post(e, signD(e), 2.2, 'limend', 0.86, 0.68, 1.55); }
        prev = z.x1;
      }
      for (const g of p.signals) this.signalPost(kit, p.s(g.x), sd, g, inside);
    }
    signalPost(kit, s, sd, g, inside) {
      if (!inside(s)) return;
      const m = kit.m, tun = this.line.inTunnel(s);
      kit.put(s, -sd * (tun ? 4.05 : 4.85), 0, sd > 0 ? 0 : Math.PI);
      m.fx(tun ? KIND.INDOOR : KIND.PLAIN, 1, 0.3);
      if (!tun) { m.cyl(0, -0.8, -0.16, 0.09, 0.08, 5.1, 7, '#c9cdca', { open: true }); m.box(0, 2.6, -0.16, 0.5, 0.06, 0.4, '#8f9599'); for (let y = 0; y < 8; y++) m.box(0.16, 0 + y * 0.35, -0.16, 0.3, 0.03, 0.03, '#9aa0a0'); }
      const y = NK.SIGNAL_Y, w = 0.62, h = 1.5;
      m.box(0, y - 0.02, -0.09, w, h, 0.1, '#17181c'); m.cyl(0, y - 0.02 - 0.0, -0.09, 0.05, 0.05, 0.02, 4, '#17181c');
      for (let i = 0; i < 4; i++) { const yy = y + 0.2 + i * 0.36; for (let q = 0; q < 6; q++) { const a = Math.PI * (q / 6), b = Math.PI * ((q + 1) / 6), R0 = 0.155; m.quad([[Math.cos(a) * R0, yy + Math.sin(a) * R0, 0.24], [Math.cos(a) * R0, yy + Math.sin(a) * R0, -0.03], [Math.cos(b) * R0, yy + Math.sin(b) * R0, -0.03], [Math.cos(b) * R0, yy + Math.sin(b) * R0, 0.24]], '#0f1013'); m.quad([[Math.cos(a) * R0, yy + Math.sin(a) * R0, -0.03], [Math.cos(a) * R0, yy + Math.sin(a) * R0, 0.24], [Math.cos(b) * R0, yy + Math.sin(b) * R0, 0.24], [Math.cos(b) * R0, yy + Math.sin(b) * R0, -0.03]], '#24262c'); } }
      m.box(0, y - 0.42, -0.08, 0.5, 0.3, 0.05, '#f4f2ec'); m.fx(KIND.PLAIN);
    }
    buffer(kit, s, f) {
      const m = kit.m;
      for (const c of [-1.9, 1.9]) {
        kit.put(s, c, 0, f > 0 ? Math.PI : 0); m.fx(KIND.PLAIN);
        for (const x of [-0.75, 0.75]) { m.beam(x, -0.2, 0, x, 1.15, 0, 0.16, 0.16, '#c93a2b'); m.beam(x, 1.0, 0, x, -0.2, -1.7, 0.14, 0.14, '#c93a2b'); }
        m.box(0, 0.75, 0.06, 2.1, 0.42, 0.24, '#f4f2ec'); P.sign(kit, 'buf', 0, 1.2, 0.05, 0.9, 0.6); m.fx(KIND.GLOW, 1.4); m.cyl(0.62, 1.42, 0, 0.09, 0.09, 0.12, 8, '#ff3b2e'); m.fx(KIND.PLAIN); m.glow(0.62, 1.5, 0.1, 1.2, '#ff3b2e', 1);
        m.fx(KIND.GROUND, 1, 0.8); m.blob(0, -0.2, -2.6, 1.9, 0.9, 1.9, '#c9b58a', 3, { jag: 0.1 }); m.fx(KIND.PLAIN);
      }
    }

    station(kit, st) {
      const { m, r } = kit, look = st.look, W = look === 'terminal' ? 6.2 : 4.6, L = 90, S = this.S;
      const roofC = { terminal: '#e9edef', arcade: '#f0883a', river: '#f4f2ec', suburb: '#6f8ea0', country: '#5d5148', mountain: '#4f5b4a', port: '#2f7f94', beach: '#ffffff', cape: '#f4f2ec' }[look];
      const postC = { terminal: '#5f7680', arcade: '#26242b', river: '#c93a2b', suburb: '#e9e6de', country: '#7a5236', mountain: '#6d4c34', port: '#e6ebec', beach: '#1f8fa6', cape: '#f0883a' }[look];
      const topC = { beach: '#cda66e', country: '#b5aa93', mountain: '#a89d88', cape: '#d6cfc0' }[look] || '#bbb6ab';
      const wood = look === 'country' || look === 'mountain' || look === 'beach';
      for (const sd of [-1, 1]) {
        kit.put(st.s, 0, 0);
        const x = sd * (EDGE + W / 2);
        m.fx(look === 'beach' ? KIND.WOOD : KIND.GROUND, look === 'beach' ? 0 : 1, 0.6);
        m.box(x, -1.6, 0, W, PLAT + 1.6, L, '#8f8b82', { top: topC, grad: 0.7 });
        // 端のスロープ
        for (const e of [-1, 1]) { const z0 = e * (L / 2), z1 = e * (L / 2 + 6), xi = sd * EDGE, xo = sd * (EDGE + W * 0.62), q = [[Math.min(xi, xo), PLAT, z0], [Math.max(xi, xo), PLAT, z0], [Math.max(xi, xo), -0.5, z1], [Math.min(xi, xo), -0.5, z1]]; m.quad(e < 0 ? q : [q[1], q[0], q[3], q[2]], '#a8a398'); for (const x9 of [xi, xo]) { const t = [[x9, -1.2, z0], [x9, PLAT, z0], [x9, -0.5, z1], [x9, -1.2, z1]]; m.quad(t, '#8a867c'); m.quad([t[3], t[2], t[1], t[0]], '#8a867c'); } }
        m.fx(KIND.PLAIN);
        const edge = (d0, w, c, y) => m.quad([[sd * d0 - w / 2, PLAT + y, L / 2], [sd * d0 + w / 2, PLAT + y, L / 2], [sd * d0 + w / 2, PLAT + y, -L / 2], [sd * d0 - w / 2, PLAT + y, -L / 2]], c);
        m.fx(KIND.GLOW, 0); // 雪をかぶらない面として描く
        edge(EDGE + 0.1, 0.18, '#f7f6f2', 0.02); edge(EDGE + 0.98, 0.34, '#f2c21e', 0.022);
        m.fx(KIND.PLAIN);
        m.box(sd * (EDGE - 0.03), PLAT - 0.28, 0, 0.1, 0.24, L, '#d9d5cb');
        // うしろの柵
        const bx = sd * (EDGE + W - 0.1);
        for (let z = -L / 2 + 1; z < L / 2; z += 3) m.box(bx, PLAT, z, 0.08, 1.15, 0.08, postC);
        m.box(bx, PLAT + 1.1, 0, 0.09, 0.09, L - 1, postC); m.box(bx, PLAT + 0.55, 0, 0.06, 0.06, L - 1, postC);
        // 上屋
        const span = look === 'terminal' ? 0 : look === 'mountain' || look === 'country' ? 22 : look === 'beach' || look === 'cape' ? 34 : 56;
        if (span) {
          const n = Math.round(span / 8), px = sd * (EDGE + W * 0.62), y = PLAT + 3.05;
          for (let i = 0; i <= n; i++) {
            const z = -span / 2 + (i * span) / n; m.fx(KIND.PLAIN); m.box(px, PLAT, z, 0.2, 3.1, 0.2, postC, { grad: 0.8 });
            m.beam(px, y, z, sd * (EDGE + 0.7), y + 0.42, z, 0.12, 0.16, postC); m.beam(px, y, z, sd * (EDGE + W), y + 0.3, z, 0.12, 0.16, postC);
            if (i % 2 === 0) for (const f of [0, 1]) { const q = f ? Math.PI : 0, p = this.line.pose(st.s, 0, 0); kit.t.at(p.x, p.y, p.z, p.psi + q); P.sign(kit, 'sv:' + st.id, (f ? -1 : 1) * px, PLAT + 1.25, (f ? -1 : 1) * z + 0.115, 0.34, 1.38); }
          }
          kit.put(st.s, 0, 0);
          const a = sd * (EDGE + 0.45), b = px, c = sd * (EDGE + W + 0.35);
          const Q = (x0, y0, x1, y1, t) => { const lo = Math.min(x0, x1) === x0, l = lo ? [x0, y0] : [x1, y1], h = lo ? [x1, y1] : [x0, y0], z = span / 2 + 0.8; m.fx(wood ? KIND.TILE : KIND.PLAIN); m.quad([[l[0], l[1] + t, z], [h[0], h[1] + t, z], [h[0], h[1] + t, -z], [l[0], l[1] + t, -z]], roofC, wood ? [[0, 0], [0, 3], [span, 3], [span, 0]] : null); m.fx(KIND.PLAIN); m.quad([[l[0], l[1], -z], [h[0], h[1], -z], [h[0], h[1], z], [l[0], l[1], z]], wood ? '#8a6242' : '#d3d6d4'); };
          Q(a, y + 0.5, b, y + 0.12, 0.14); Q(b, y + 0.12, c, y + 0.36, 0.14);
          for (const [xx, yy] of [[a, y + 0.5], [c, y + 0.36]]) m.box(xx, yy - 0.03, 0, 0.08, 0.24, span + 1.6, look === 'arcade' ? '#ffffff' : shade(roofC, 0.82));
          for (let i = 0; i < n; i++) { const z = -span / 2 + ((i + 0.5) * span) / n; m.fx(KIND.NIGHT, 2.2); m.box(sd * (EDGE + W * 0.38), y + 0.1, z, 0.16, 0.08, 1.5, '#fff6df', { bottom: 1 }); m.fx(KIND.PLAIN); m.glow(sd * (EDGE + W * 0.38), y, z, 3.4, wood ? '#ffc27a' : '#fff0d0'); }
          if (look === 'arcade') for (let i = 0; i < Math.floor(span / 1.2); i++) m.box(a, y + 0.1, -span / 2 + 0.6 + i * 1.2, 0.06, 0.42, 1.2, ['#ffffff', '#f0883a', '#ffffff', '#26242b'][i % 4]);
        }
        // 外灯
        for (const z of [-L / 2 + 5, L / 2 - 5, ...(span < 30 ? [-24, 24] : [])]) { const p = this.line.pose(st.s, 0, 0); m.at(p.x, p.y, p.z, p.psi); const lx = sd * (EDGE + W - 0.5); m.fx(KIND.PLAIN); m.cyl(lx, PLAT, z, 0.07, 0.05, 3.4, 6, postC, { open: true }); m.fx(KIND.NIGHT, 2.6); m.blob(lx, PLAT + 3.5, z, 0.2, 0.2, 0.2, '#fff3d0', 1, { fine: true, jag: 0 }); m.fx(KIND.PLAIN); m.glow(lx, PLAT + 3.5, z, 4.6, wood ? '#ffbe6e' : '#ffe9c0'); }
        // 駅名標、ベンチ、自販機、広告
        for (const z of [-21, 13]) { const xx = bx - sd * 0.22; m.fx(KIND.PLAIN); for (const q of [-1.2, 1.2]) m.box(xx + sd * 0.06, PLAT, z + q, 0.1, 2.5, 0.1, '#55595d'); m.box(xx + sd * 0.05, PLAT + 1.25, z, 0.08, 1.24, 2.82, '#55595d'); P.sign(kit, 'st:' + st.id, xx, PLAT + 1.3, z, 2.74, 1.15, { side: -sd }); m.glow(xx - sd * 0.5, PLAT + 1.9, z, 2.4, '#ffffff'); }
        const facing = (z, dx) => { const p = this.line.pose(st.s - z, sd * dx, PLAT); const a = p.psi + (sd > 0 ? Math.PI / 2 : -Math.PI / 2); m.at(p.x, p.y, p.z, a); kit.t.at(p.x, p.y, p.z, a); };
        for (const z of [-8, 3, 26]) { facing(z, EDGE + W - 0.75); P.bench(kit, wood ? '#a8713f' : r.pick(['#f0883a', '#1f8fa6', '#e9e6de'])); }
        facing(-13, EDGE + W - 0.7); P.vending(kit); facing(-14.3, EDGE + W - 0.7); P.vending(kit);
        ['ad:0', 'ad:1', 'ad:2', 'ad:3'].forEach((k, i) => { facing(-32 + i * 1.7, EDGE + W - 0.3); m.fx(KIND.PLAIN); m.box(0, 0.7, -0.08, 1.2, 1.7, 0.08, '#55595d'); P.sign(kit, k, 0, 0.76, 0, 1.1, 1.56); });
        facing(8, EDGE + W - 0.3); P.sign(kit, 'board', 0, 0.8, 0, 1.05, 1.5);
        for (let i = 0; i < 6; i++) { facing(-38 + i * 15 + 3, EDGE + W - 0.55); m.fx(KIND.PLAIN); m.box(0, 0, 0, 1.5, 0.4, 0.42, wood ? '#8a5f3c' : '#d8cdb8'); for (let j = 0; j < 5; j++) { const c = S.bare > 0.5 ? ['#c8384a', '#f4f2ec'] : ['#f28ab0', '#ffd23a', '#ffffff', '#e0473a', '#9a7ad0']; m.blob(-0.56 + j * 0.28, 0.52, 0, 0.16, 0.14, 0.16, j % 2 ? r.pick(c) : '#5f9a48', j + 1); } }
        // 停止位置の印(進む向きの左のホームだけ)
        for (const f of [1, -1]) if (sd === -f) { const s = st.s + f * (R.TRAIN_LEN / 2); kit.put(s, sd * (EDGE + 0.34), PLAT, f > 0 ? 0 : Math.PI); m.fx(KIND.PLAIN); m.cyl(0, 0, -0.05, 0.05, 0.05, 1.5, 6, '#26242b', { open: true }); m.cyl(0, 0, -0.05, 0.22, 0.16, 0.1, 8, '#26242b'); P.sign(kit, 'stop', 0, 1.0, 0, 0.62, 0.785); }
      }
      this['house_' + look] && this['house_' + look](kit, st, W);
    }
    house_terminal(kit, st) {
      // 大きなかまぼこ屋根
      const { m } = kit, RAD = 11.4, y0 = 2.4, n = 12, zA = 62, zB = -40;
      kit.put(st.s, 0, 0);
      const p = (i) => { const a = Math.PI * (i / n); return [Math.cos(a) * RAD, y0 + Math.sin(a) * RAD * 0.78]; };
      for (let i = 0; i < n; i++) {
        const [x0, h0] = p(i), [x1, h1] = p(i + 1), glass = i > 2 && i < n - 3 && i !== 5 && i !== 6;
        if (i === 5 || i === 6) { m.fx(KIND.PLAIN); }
        m.fx(glass ? KIND.GLASS : KIND.PLAIN, 0.12);
        const c = glass ? '#cfe3ea' : '#c4cbcd';
        m.quad([[x0, h0 + 0.12, zA], [x0, h0 + 0.12, zB], [x1, h1 + 0.12, zB], [x1, h1 + 0.12, zA]], c);
        m.fx(glass ? KIND.GLASS : KIND.PLAIN, 0.12); m.quad([[x1, h1, zA], [x1, h1, zB], [x0, h0, zB], [x0, h0, zA]], glass ? '#e4f0f4' : '#a9b2b5');
      }
      m.fx(KIND.PLAIN);
      for (let z = zB; z <= zA; z += 8.5) for (let i = 0; i < n; i++) { const [x0, h0] = p(i), [x1, h1] = p(i + 1); m.beam(x0 * 0.985, h0 - 0.12, z, x1 * 0.985, h1 - 0.12, z, 0.22, 0.34, '#5f7680', [1, 1, 1, 1]); }
      for (let z = zB; z <= zA; z += 8.5) for (const q of [-1, 1]) m.box(q * RAD, -1, z, 0.4, y0 + 1.2, 0.4, '#5f7680');
      for (const q of [-1, 1]) { m.box(q * RAD, -1, (zA + zB) / 2, 0.24, 2.6, zA - zB, '#b9c0c0', { top: '#8f9a9c' }); for (let z = zB + 4; z < zA; z += 12) { m.fx(KIND.NIGHT, 2.4); m.box(q * 5.4, 7.2, z, 0.3, 0.12, 2.4, '#fff6df', { bottom: 1 }); m.fx(KIND.PLAIN); m.glow(q * 5.4, 7.1, z, 4.4, '#fff0d0'); } }
      // 妻面の時計と、うしろの駅ビル
      kit.put(st.s, 0, 0); P.sign(kit, 'clock', 0, 7.2, 0.2, 1.7, 1.7, { back: true }); m.beam(0, 8.9, 0.1, 0, 11, 0.1, 0.1, 0.1, '#26242b');
      kit.put(66, 0, -0.7); P.block(kit, 44, 26, 7, 4); kit.put(82, 0, -0.7); m.fx(KIND.PLAIN); m.box(0, 0, -1, 26, 5.4, 2, '#d9d4c9', { win: [8, 1, 4007] });
      P.sign(kit, 'st:suzumi', 0, 5.7, 0.2, 5.2, 2.2); kit.put(82, 0, -0.7, Math.PI); P.sign(kit, 'st:suzumi', 0, 5.7, 2.2, 5.2, 2.2);
    }
    house_arcade(kit, st) { this.footbridge(kit, st, 34, '#f0883a', '#ffffff'); this.stationHouse(kit, st, -1, { w: 15, wall: '#f6f1e4', roof: '#26242b' }); }
    house_river(kit, st) { this.stationHouse(kit, st, 1, { w: 12, wall: '#ffffff', roof: '#c93a2b' }); }
    house_suburb(kit, st) { this.footbridge(kit, st, -33, '#e9e6de', '#8fb0c0'); this.stationHouse(kit, st, 1, { w: 16, wall: '#e9e6de', roof: '#6f8ea0', flat: 1 }); }
    house_country(kit, st) {
      this.stationHouse(kit, st, -1, { w: 11, wall: '#b98a5a', roof: '#4d525a', wood: 1 });
      const { m, r } = kit; // 砥石の山
      kit.put(st.s + 34, -10.6); m.fx(KIND.PLAIN); for (let i = 0; i < 14; i++) m.box(r.r(-1.6, 1.6), Math.floor(i / 6) * 0.42, r.r(-0.8, 0.8), 1.1, 0.4, 0.5, r.pick(['#9aa7a8', '#b3aa94', '#8d9a8c']));
    }
    house_mountain(kit, st) {
      this.stationHouse(kit, st, 1, { w: 9, wall: '#8a5a3a', roof: '#4f5b4a', wood: 1 });
      const m = kit.m; kit.put(st.s + 38, -9.4, undefined, -0.4); m.fx(KIND.PLAIN); for (const x of [-1.1, 1.1]) m.box(x, -0.4, -0.1, 0.16, 2.3, 0.16, '#6b4a2f'); P.sign(kit, 'pass', 0, 0.9, 0, 2.6, 0.78, { back: true });
    }
    house_port(kit, st) { this.stationHouse(kit, st, 1, { w: 13, wall: '#e6ebec', roof: '#2f7f94' }); this.footbridge(kit, st, 34, '#e6ebec', '#2f7f94'); }
    house_beach(kit, st) { this.stationHouse(kit, st, 1, { w: 12, wall: '#ffffff', roof: '#1f8fa6' }); }
    house_cape(kit, st) {
      this.stationHouse(kit, st, 1, { w: 15, wall: '#f6f4ee', roof: '#f0883a' });
      const m = kit.m; // 終端のホームをつなぐ広場
      kit.put(12196, 0, 0); m.fx(KIND.GROUND, 1, 0.6); m.box(0, -1.6, 0, 16.6, PLAT + 1.6, 16, '#a8a296', { top: '#d6cfc0' }); m.fx(KIND.PLAIN);
      for (const x of [-6, 6]) { kit.put(12194, x, PLAT); P.lamp(kit, 3.6, true); } kit.put(12192, 0, PLAT); for (const x of [-1.3, 1.3]) m.box(x, 0, 0, 0.1, 2.6, 0.1, '#55595d'); P.sign(kit, 'st:nekome', 0, 1.2, 0.08, 3.1, 1.3, { back: true });
      for (let i = 0; i < 4; i++) { kit.put(12196 + (i % 2) * 3, -4.5 + i * 3, PLAT); P.person(kit, { umbrella: kit.wet, kid: i === 1 }); }
    }
    stationHouse(kit, st, sd, o) {
      const { m, r } = kit, d = sd * 13.6, y = -0.6;
      const p = this.line.pose(st.s - 4, d, y), a = p.psi + (sd > 0 ? Math.PI / 2 : -Math.PI / 2);
      m.at(p.x, p.y, p.z, a); kit.t.at(p.x, p.y, p.z, a);
      m.fx(KIND.PLAIN); m.box(0, -2.4, 0, o.w + 0.6, 2.6, 8.4, '#a7a297');
      m.fx(o.wood ? KIND.WOOD : KIND.PLAIN); m.box(0, 0.2, 0, o.w, 3.6, 7.4, o.wall, { win: [Math.round(o.w / 2.6), 1, 1000 + r.i(0, 99)] }); m.fx(KIND.PLAIN);
      if (o.flat) { m.box(0, 3.8, 0, o.w + 1.8, 0.4, 9.4, o.roof); m.box(o.w * 0.22, 4.2, 0, 3, 2.6, 3, o.wall); } else m.gable(0, 3.8, 0, o.w, 2.3, 7.4, o.roof, { along: 'x', wall: o.wall, eave: 0.9 });
      P.sign(kit, 'st:' + st.id, 0, 4.2, 4.75, 3.6, 1.5); P.sign(kit, 'exit', -o.w * 0.3, 2.9, 3.78, 1.6, 0.48); m.glow(0, 3.2, 4.6, 3.6, '#ffd49a');
      for (const x of [-o.w / 2 - 2, o.w / 2 + 2]) { m.at(p.x, p.y, p.z, a); const c = Math.cos(a), s = Math.sin(a); m.at(p.x + x * c, p.y, p.z + x * s, a); kit.t.at(p.x + x * c, p.y, p.z + x * s, a); if (r.chance(0.7)) { m.fx(KIND.PLAIN); m.box(0, -2, 0, 2.6, 2.1, 2.6, '#a7a297'); m.at(p.x + x * c, p.y + 0.1, p.z + x * s, a); if (this.S.cherry) P.cherry(kit, 5); else P.broad(kit, 5); } }
    }
    footbridge(kit, st, z, c1, c2) {
      const m = kit.m; kit.put(st.s, 0, 0); const y = 6.9, X = EDGE + 3.4;
      m.fx(KIND.PLAIN); m.box(0, y, z, X * 2 + 1.6, 0.35, 2.6, '#9aa0a0', { bottom: 1 });
      for (const q of [-1.25, 1.25]) { m.box(0, y + 0.35, z + q, X * 2 + 1.6, 1.2, 0.08, c2); m.fx(KIND.GLASS, 0.6); m.box(0, y + 1.55, z + q, X * 2 + 1.6, 1.1, 0.05, '#cfe3ea'); m.fx(KIND.PLAIN); }
      m.box(0, y + 2.65, z, X * 2 + 2.4, 0.2, 3.4, c1);
      for (const s of [-1, 1]) { const dir = z > 0 ? -1 : 1; for (const q of [-0.95, 0.95]) m.box(s * X, PLAT, z + q, 0.24, y - PLAT, 0.24, c1); const n = 16; for (let i = 0; i < n; i++) m.box(s * X, y - ((i + 1) * (y - PLAT)) / n, z + dir * (1.4 + i * 0.52), 1.9, 0.36, 0.56, '#a8a49a'); for (const q of [-1, 1]) m.beam(s * X + q, y + 1.1, z + dir * 1.3, s * X + q, PLAT + 1.1, z + dir * (1.4 + n * 0.52), 0.08, 0.7, c2); }
    }

    crossing(kit, s) {
      const { m, r } = kit;
      // 道
      const y = -0.06;
      for (const sd of [-1, 1]) {
        const p = []; for (let d = 5.2; d <= 74; d += d < 20 ? 3 : 9) p.push(d);
        for (let i = 0; i < p.length - 1; i++) { const a = this.line.pose(s - 2.9, sd * p[i], 0), b = this.line.pose(s + 2.9, sd * p[i], 0), c = this.line.pose(s + 2.9, sd * p[i + 1], 0), d = this.line.pose(s - 2.9, sd * p[i + 1], 0), h0 = this.gy(s, sd * p[i]) + 0.1, h1 = this.gy(s, sd * p[i + 1]) + 0.1; m.at(0, 0, 0, 0); m.fx(KIND.GROUND, 1, 0.8); const q = [[a.x, h0, a.z], [d.x, h1, d.z], [c.x, h1, c.z], [b.x, h0, b.z]]; m.quad(sd > 0 ? q : [q[1], q[0], q[3], q[2]], '#75777b'); }
      }
      kit.put(s, 0, y); m.fx(KIND.WOOD, 0, 0);
      for (const [a, b] of [[-5.4, -2.52], [-2.34, -1.46], [-1.28, 1.28], [1.46, 2.34], [2.52, 5.4]]) m.box((a + b) / 2, -0.12, 0, b - a, 0.16, 5.6, '#8d8578');
      m.fx(KIND.PLAIN);
      for (const sd of [-1, 1]) for (const e of [-1, 1]) {
        // 警報機
        if (sd * e > 0) {
          kit.put(s - e * 3.7, sd * 6.1, -0.2, sd > 0 ? Math.PI / 2 : -Math.PI / 2);
          m.fx(KIND.PLAIN); for (let i = 0; i < 9; i++) m.cyl(0, i * 0.42, 0, 0.09, 0.09, 0.42, 7, i % 2 ? '#26242b' : '#ffd31f', { open: true });
          for (const t of [0.62, -0.62]) { m.beam(-0.55 * Math.cos(t), 3.4 - 0.55 * Math.sin(t), 0.1, 0.55 * Math.cos(t), 3.4 + 0.55 * Math.sin(t), 0.1, 0.05, 0.17, '#ffd31f'); }
          m.box(0, 2.5, 0.02, 1.15, 0.12, 0.1, '#26242b');
          for (const q of [-1, 1]) { m.fx(KIND.PLAIN); m.cyl(q * 0.42, 2.34, 0.02, 0.2, 0.2, 0.42, 8, '#26242b'); m.fx(KIND.BLINK, 0, q > 0 ? 0 : 1); for (const f of [1, -1]) { const c = [q * 0.42, 2.55, 0.02 + f * 0.24]; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, b = ((i + 1) / 8) * 6.283, R0 = 0.14; const A1 = [c[0] + Math.cos(a) * R0, c[1] + Math.sin(a) * R0, c[2]], B1 = [c[0] + Math.cos(b) * R0, c[1] + Math.sin(b) * R0, c[2]]; m.quad(f > 0 ? [c, A1, B1, c] : [c, B1, A1, c], '#ff2a1c'); } } }
          m.fx(KIND.PLAIN); m.cyl(0, 3.8, 0, 0.17, 0.1, 0.3, 8, '#8f9599');
        }
      }
      for (const sd of [-1, 1]) { // 下りた遮断かん
        kit.put(s + sd * 3.9, sd * 5.9, -0.2); m.fx(KIND.PLAIN); m.box(0, 0, 0, 0.34, 1.05, 0.34, '#ffd31f');
        for (let i = 0; i < 9; i++) m.beam(0, 0.98, sd * (i * 0.78), 0, 0.98, sd * ((i + 1) * 0.78), 0.07, 0.07, i % 2 ? '#26242b' : '#ffd31f', [1, 1, 1, 1]);
        m.box(0, 0.86, -sd * 0.5, 0.2, 0.26, 0.5, '#26242b');
      }
      for (const sd of [-1, 1]) { // 待っている車と人
        const lane = sd > 0 ? 1.4 : -1.4, d = sd * 11.4;
        kit.put(s + lane, d, this.gh(s, d) + 0.12, sd > 0 ? -Math.PI / 2 : Math.PI / 2); P.car(kit); if (r.chance(0.5)) { kit.put(s + lane, d + sd * 6, this.gh(s, d + sd * 6) + 0.12, sd > 0 ? -Math.PI / 2 : Math.PI / 2); P.car(kit); }
        kit.put(s - lane * 1.7, sd * 8.9, this.gh(s, sd * 8.9) + 0.1, sd > 0 ? Math.PI / 2 : -Math.PI / 2); P.person(kit, { umbrella: kit.wet });
      }
    }

    tube(kit, a, b) {
      if (b <= a) return;
      const n = 11, rx = 4.75, y0 = 1.4, ry = 4.9, prof = [];
      prof.push([-rx - 0.05, -0.7]); prof.push([-rx, y0]);
      for (let i = 1; i < n; i++) { const t = Math.PI * (1 - i / n); prof.push([Math.cos(t) * rx, y0 + Math.sin(t) * ry]); }
      prof.push([rx, y0]); prof.push([rx + 0.05, -0.7]);
      const lampS = 24;
      const lite = (s, d, h) => { let v = 0.028; const q = Math.round(s / lampS); for (let i = q - 1; i <= q + 1; i++) for (const sd of [-1, 1]) { const x = s - i * lampS, y = h - 4.0, z = d - sd * 4.3; v += 0.5 / (1 + (x * x) / 9 + y * y * 0.4 + z * z * 0.35); } return Math.min(0.62, v); };
      this.sweep(kit, a, b, prof, '#8f8a80', { flip: 1, step: 4, fx: (m, s, d, j, e) => { const h = prof[j + e][1], dl = Math.min(...R.TUNNELS.map(([u, v]) => (s >= u - 1 && s <= v + 1 ? Math.min(s - u, v - s) : 1e9))); m.fx(KIND.INDOOR, 1, lite(s, d, h) + 0.5 * Math.exp(-dl / 5)); } });
      this.sweep(kit, a, b, [[-4.7, -0.25], [-4.35, -0.25]], '#7f7a70', { step: 10, fx: (m) => m.fx(KIND.INDOOR, 1, 0.08) }); this.sweep(kit, a, b, [[4.35, -0.25], [4.7, -0.25]], '#7f7a70', { step: 10, fx: (m) => m.fx(KIND.INDOOR, 1, 0.08) });
      this.each(a, b, lampS, (s) => { for (const sd of [-1, 1]) { kit.put(s, sd * 3.96, 3.9); kit.m.fx(KIND.GLOW, 2.2); kit.m.box(0, 0, 0, 0.14, 0.18, 1.3, '#fff2cf', { bottom: 1 }); kit.m.fx(KIND.PLAIN); kit.m.glow(-sd * 0.2, 0.1, 0, 3.4, '#ffe2a8', 1); } });
      for (const y of [2.3, 2.7]) for (const sd of [-1, 1]) this.sweep(kit, a, b, sd < 0 ? [[-4.68, y], [-4.6, y + 0.07], [-4.6, y - 0.07]] : [[4.6, y - 0.07], [4.6, y + 0.07], [4.68, y]], '#3a3a3c', { step: 10, fx: (m) => m.fx(KIND.INDOOR, 1, 0.06) });
    }
    portal(kit, s, f, i) {
      // f = 1 なら s の小さい側が外
      const m = kit.m, rx = 4.75, y0 = 1.4, ry = 4.9, W = 9.4, H = 8.6, n = 14, col = '#a79f8f';
      const p = this.line.pose(s - f * 0.25, 0, 0), a = p.psi + (f > 0 ? 0 : Math.PI);
      m.at(p.x, p.y, p.z, a); kit.t.at(p.x, p.y, p.z, a);
      const arc = [[rx + 0.02, -1.2], [rx, y0]]; for (let q = 1; q < n; q++) { const t = Math.PI * (q / n); arc.push([Math.cos(t) * rx, y0 + Math.sin(t) * ry]); } arc.push([-rx, y0], [-rx - 0.02, -1.2]);
      const out = arc.map(([x, y], q) => { if (q === 0) return [W, -1.2]; if (q === arc.length - 1) return [-W, -1.2]; const cx = x, cy = y - 1.2, k = Math.min(W / Math.max(1e-3, Math.abs(cx)), (H - 1.2) / Math.max(1e-3, cy)); return [cx * k, 1.2 + cy * k]; });
      for (let q = 0; q < arc.length - 1; q++) { const A1 = arc[q], B1 = arc[q + 1], A2 = out[q], B2 = out[q + 1]; m.fx(KIND.BRICK, 0, 0); m.quad([[A2[0], A2[1], 0], [B2[0], B2[1], 0], [B1[0], B1[1], 0], [A1[0], A1[1], 0]], col, [A2, B2, B1, A1].map(([x, y]) => [x * 1.05 + 40, y * 1.7 + 8])); }
      // 四すみを埋める
      const corner = (sx) => { const c = [sx * W, H], q = out.filter(([x]) => x * sx > 0), top = q.filter(([, y]) => Math.abs(y - H) < 0.01), sd = q.filter(([x]) => Math.abs(Math.abs(x) - W) < 0.01); const t0 = top.reduce((u, v) => (Math.abs(v[0]) > Math.abs(u[0]) ? v : u), top[0]), s0 = sd.reduce((u, v) => (v[1] > u[1] ? v : u), sd[0]); const t = [[s0[0], s0[1], 0], [c[0], c[1], 0], [t0[0], t0[1], 0]]; const o = sx > 0 ? [t[0], t[1], t[2], t[2]] : [t[0], t[2], t[1], t[1]]; m.quad(o, col, o.map(([x, y]) => [x * 1.05 + 40, y * 1.7 + 8])); };
      corner(1); corner(-1);
      m.fx(KIND.PLAIN); m.box(0, H, -0.4, W * 2 + 0.5, 0.5, 1.4, '#8d8678');
      for (let q = 0; q < n; q++) { const t0 = Math.PI * (q / n), t1 = Math.PI * ((q + 1) / n), g = (t, k) => [Math.cos(t) * (rx + k), y0 + Math.sin(t) * (ry + k), 0.1]; m.quad([g(t0, 0), g(t0, 0.62), g(t1, 0.62), g(t1, 0)], q % 2 ? '#c2baa8' : '#b0a896'); }
      m.box(0, 6.85, 0.08, 3.6, 1.0, 0.16, '#6b6557'); P.sign(kit, 'tun:' + i, 0, 6.92, 0.2, 3.2, 0.88);
      for (const sd of [-1, 1]) { m.fx(KIND.BRICK, 0, 0); const w0 = [sd * W, -1.2, 0], w1 = [sd * (W + 1.5), -1.2, 9], w2 = [sd * (W + 1.5), 2.2, 9], w3 = [sd * W, H, 0]; const q = sd > 0 ? [w0, w1, w2, w3] : [w1, w0, w3, w2]; m.quad(sd > 0 ? [w1, w0, w3, w2] : [w0, w1, w2, w3], '#9d9585', q.map((v) => [v[2], v[1] * 1.7 + 8])); }
      m.fx(KIND.PLAIN);
    }

    truss(kit, s, L, i) {
      const m = kit.m, c = ['#f6f4ee', '#f0883a', '#3a3840'][i], c2 = shade(c, 0.86), X = 5.1, H = 7.6, n = 6, y = -0.5;
      kit.put(s + L / 2, 0, 0); m.fx(KIND.PLAIN);
      const z = (j) => L / 2 - 1 - (j * (L - 2)) / n;
      for (const q of [-1, 1]) {
        const x = q * X;
        m.beam(x, y, z(0), x, y, z(n), 0.5, 0.7, c); m.beam(x, H, z(1), x, H, z(n - 1), 0.44, 0.5, c);
        m.beam(x, y, z(0), x, H, z(1), 0.4, 0.46, c); m.beam(x, H, z(n - 1), x, y, z(n), 0.4, 0.46, c);
        for (let j = 1; j < n; j++) { m.beam(x, y, z(j), x, H, z(j), 0.3, 0.32, c2); if (j < n - 1) { if (j < n / 2) m.beam(x, H, z(j), x, y, z(j + 1), 0.24, 0.28, c2); else m.beam(x, y, z(j), x, H, z(j + 1), 0.24, 0.28, c2); } }
        m.box(q * 4.5, -0.3, 0, 0.7, 0.1, L - 1, '#8f8b82'); // 点検通路
        m.beam(q * 4.86, 0.85, z(0), q * 4.86, 0.85, z(n), 0.05, 0.05, c2);
      }
      for (let j = 1; j < n; j++) { m.beam(-X, H, z(j), X, H, z(j), 0.28, 0.36, c2); if (j < n - 1) { m.beam(-X, H, z(j), X, H, z(j + 1), 0.14, 0.14, c2); m.beam(X, H, z(j), -X, H, z(j + 1), 0.14, 0.14, c2); } }
      for (const j of [1, n - 1]) { m.beam(-X, H - 1.3, z(j), X, H - 1.3, z(j), 0.2, 0.26, c2); for (const q of [-1, 1]) m.beam(q * X, H - 2.6, z(j), q * (X - 1.7), H, z(j), 0.18, 0.2, c2); }
      for (let j = 0; j <= n; j++) m.beam(-X, y - 0.2, z(j), X, y - 0.2, z(j), 0.4, 0.7, '#5d5b58');
      for (const q of [-2.43, -1.37, 1.37, 2.43]) m.box(q, -0.95, 0, 0.26, 0.72, L - 0.6, '#6b6863');
      m.box(0, -0.3, 0, 8.6, 0.06, L, '#55534f');
      if (i === 0) { const p = this.line.pose(s - 0.2, 0, 0); kit.t.at(p.x, p.y, p.z, p.psi); P.sign(kit, 'bri:0', 0, H - 1.0, 0.0, 3.0, 0.84); m.at(p.x, p.y, p.z, p.psi); m.box(0, H - 1.1, -0.2, 3.3, 1.05, 0.12, '#26242b'); }
      if (i === 2) { const p = this.line.pose(s + L + 0.2, 0, 0); kit.t.at(p.x, p.y, p.z, p.psi + Math.PI); P.sign(kit, 'bri:0', 0, H - 1.0, 0.0, 3.0, 0.84); }
      // 橋脚
      const base = this.line.height(s);
      for (const e of i === 2 ? [0, L] : [0]) { kit.put(s + e, 0, 0); m.box(0, -base - 1, 0, 11.4, base - 0.3, 2.6, '#b5b0a4', { grad: 0.7 }); m.box(0, -1.5, 0, 12.4, 0.5, 3.4, '#c6c1b4'); }
    }
    riverWater(kit, a, b) {
      const m = kit.m, y = 2.4, W = 2600;
      m.at(0, 0, 0, 0);
      const pt = (x, d, h) => { const p = this.line.pose(x, d, 0); return [p.x, h, p.z]; };
      for (let s = a; s < b - 0.01; s += 20) for (const [d0, d1] of [[-W, -1100], [-1100, -330], [-330, -120], [-120, -40], [-40, 0], [0, 40], [40, 120], [120, 330], [330, 1100], [1100, W]]) { const e = Math.min(b, s + 20); m.fx(KIND.PADDY, 0.8); m.quad([pt(s, d0, y), pt(s, d1, y), pt(e, d1, y), pt(e, d0, y)], '#3f7d85'); }
      // 区画の外まで続く土手
      m.fx(KIND.GROUND, 0, 1);
      for (const [s, e, q] of [[NK.RIVER[0], NK.RIVER[0] + 30, 1], [NK.RIVER[1], NK.RIVER[1] - 30, -1]]) if (s >= a - 0.1 && s <= b + 0.1) for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) {
        const d0 = 325 + i * 380, d1 = d0 + 380, f = [pt(s, sd * d0, 8), pt(s, sd * d1, 8), pt(e, sd * d1, 2), pt(e, sd * d0, 2)], c = shade(this.S.grass[0], 0.9);
        m.quad(sd * q > 0 ? f : [f[1], f[0], f[3], f[2]], c);
      }
      m.fx(KIND.PLAIN);
      if (a <= 2600 && b > 2600) for (const [s, d, rot] of [[2590, -46, 1.2], [2640, 58, -1.8]]) { const p = this.line.pose(s, d, 0); m.at(p.x, y - 0.1, p.z, rot); P.boat(kit, 6); }
    }
    viaduct(kit, a, b) {
      // 岬の入り江をまたぐ白いアーチ橋
      const m = kit.m, L = b - a; kit.put((a + b) / 2, 0, 0); m.fx(KIND.PLAIN);
      m.box(0, -1.5, 0, 10.6, 1.25, L + 4, '#e9e5da', { bottom: 1 });
      for (const q of [-1, 1]) { m.box(q * 5.2, -0.3, 0, 0.3, 1.2, L + 4, '#f4f1e8'); const n = 14; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, h = (t) => -16 + Math.sin(t * Math.PI) * 14.4, zz = (t) => L / 2 - t * L; m.beam(q * 3.6, h(t0), zz(t0), q * 3.6, h(t1), zz(t1), 1.5, 1.1, '#ddd8cb'); if (i) m.box(q * 3.6, h(t0), zz(t0), 0.7, -1.5 - h(t0), 0.7, '#e4e0d4'); } }
    }

    /* 駅で待つ人。扉が開くと乗り込む */
    people(k, o) {
      const st = R.STATIONS.find((q) => Math.floor(q.s / CH) === k);
      if (!st) return null;
      const kit = new Kit(this, 9100 + k), r = kit.r, m = kit.m;
      m.origin(o.x, o.y, o.z);
      const bd = [], busy = { terminal: 26, arcade: 24, river: 14, suburb: 16, country: 6, mountain: 4, port: 12, beach: 10, cape: 10 }[st.look] * (this.night > 0.8 ? 0.4 : 1);
      const doors = []; for (let c = 0; c < 3; c++) for (const q of [2.64, 9, 15.36]) doors.push(-27 + c * 18 + q);
      for (const sd of [-1, 1]) for (let i = 0; i < busy; i++) {
        const go = r.chance(0.78), dz = r.pick(doors), dd = go ? EDGE + 1.35 + Math.floor(r() * 3) * 0.72 : EDGE + 2.6 + r() * 1.1;
        const along = go ? dz + r.pick([-1, 1]) * r.r(0.5, 1.25) : -sd * r.r(-40, 22), n0 = m.n; // 先頭より前はカメラのためにあけておく
        kit.put(st.s + along, sd * dd, PLAT, (sd > 0 ? -Math.PI / 2 : Math.PI / 2) + r.r(-0.7, 0.7) + (go ? 0 : r() * 6));
        P.person(kit, { umbrella: false, kid: r.chance(0.16), old: r.chance(0.12) });
        const p0 = this.line.pose(st.s + along, sd * dd, 0), p1 = this.line.pose(st.s + dz, sd * (EDGE - 0.7), 0);
        for (let q = n0; q < m.n; q++) bd.push(go ? p1.x - p0.x : 0, go ? p1.z - p0.z : 0, sd * this.dir < 0 && go ? 1 : 0, r.r(0, 0.02) + ((i * 7) % 10) / 10);
      }
      const g = m.build();
      g.setAttribute('bd', new T.BufferAttribute(new Float32Array(bd), 4));
      const board = this.boards[st.id] || (this.boards[st.id] = { value: 0 });
      const vhead = 'attribute vec4 bd; uniform float uBoard;';
      const vmain = `{ float t = clamp(uBoard * 1.5 - bd.w * .5, 0., 1.) * bd.z; transformed.xz += bd.xy * smoothstep(0., 1., t); transformed.y += abs(sin(t * 25.)) * .035 * step(.001, t) * step(t, .98); transformed.y -= step(.985, t) * 60.; }`;
      const mat = NK.makeMaterial(this.U, { key: 'p', extra: { uBoard: board }, vhead, vmain });
      this.pmats.push(mat);
      const me = new T.Mesh(g, mat);
      me.receiveShadow = true; me.userData.people = st.id;
      return me;
    }
    dispose() { this.mat.dispose(); this.matT.dispose(); this.glowMat.dispose(); this.pmats.forEach((m) => m.dispose()); }
  }
  NK.SIGNAL_Y = 3.55;
  NK.RIVER = [2494, 2724]; // 三毛川が横切る範囲
  Object.assign(NK, { Scenery, Kit, CH, EDGE, PLAT, zoneOf });
})();
