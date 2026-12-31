/*
 * gl.js  形を組み立てる道具(Mesher)と、景色ぜんぶに使う 1 つの材質
 *
 * 頂点ごとに fx = [種類, a, b, c] を持たせ、窓・積雪・枕木などの模様は
 * テクスチャではなく材質の側で描く。描画回数を減らしてスマホでも軽くするため。
 */
(function () {
  'use strict';
  const NK = (window.NK = window.NK || {});
  const T = window.THREE;

  /* ───────── 種類(fx.x) ───────── */
  const KIND = {
    PLAIN: 0, WINDOW: 1, NIGHT: 2, GLOW: 3, SWAY: 4, INDOOR: 5, GROUND: 6, BALLAST: 7, RAIL: 8, PADDY: 9, CROP: 10,
    BRICK: 11, TILE: 12, WOOD: 13, FOAM: 14, GLASS: 15, BLINK: 16,
  };

  /* ───────── 乱数とゆらぎ ───────── */
  function rng(seed) {
    let a = (seed * 2654435761) >>> 0 || 1;
    const f = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.r = (lo, hi) => lo + (hi - lo) * f();
    f.i = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  }
  function hash2(x, y) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function noise2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y) => noise2(x, y) * 0.55 + noise2(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + noise2(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

  /* ───────── 色 ───────── */
  const cache = new Map();
  function rgb(c) {
    if (typeof c !== 'string') return c;
    let v = cache.get(c);
    if (!v) {
      const n = parseInt(c.slice(1), 16);
      v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      cache.set(c, v);
    }
    return v;
  }
  const mixc = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  const shade = (c, f) => { c = rgb(c); return [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)]; };

  /* ───────── 形を足していく入れ物 ─────────
   * 置き場所は frame() で決める。その中では x = 右、y = 上、z = 手前(進む向きの反対)。
   */
  const ICO = icosphere(0), ICO1 = icosphere(1);
  const OCT = { v: [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]], f: [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]] };
  function icosphere(n) {
    const t = (1 + Math.sqrt(5)) / 2;
    let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
      .map((p) => { const l = Math.hypot(...p); return p.map((q) => q / l); });
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let k = 0; k < n; k++) {
      const mid = new Map(), nf = [];
      const m = (a, b) => {
        const key = a < b ? a * 1000 + b : b * 1000 + a;
        if (!mid.has(key)) {
          const p = [0, 1, 2].map((i) => v[a][i] + v[b][i]);
          const l = Math.hypot(...p);
          v.push(p.map((q) => q / l));
          mid.set(key, v.length - 1);
        }
        return mid.get(key);
      };
      for (const [a, b, c] of f) { const x = m(a, b), y = m(b, c), z = m(c, a); nf.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
      f = nf;
    }
    return { v, f };
  }

  class Mesher {
    constructor() {
      this.cap = 4096; this.icap = 8192; this.n = 0; this.m = 0;
      this.P = new Float32Array(this.cap * 3);
      this.N = new Int8Array(this.cap * 4);
      this.C = new Uint8Array(this.cap * 4);
      this.F = new Float32Array(this.cap * 4);
      this.UV = null;
      this.I = new Uint32Array(this.icap);
      this.ox = 0; this.oy = 0; this.oz = 0; // 全体の原点
      this.at(0, 0, 0, 0);
      this.fx(0, 0, 0, 0);
      this.ao = 255;
      this.glows = [];
    }
    useUV() { this.UV = new Float32Array(this.cap * 2); this.u = 0; this.w = 0; return this; }
    grow() {
      this.cap *= 2;
      const g = (a, k) => { const b = new a.constructor(this.cap * k); b.set(a); return b; };
      this.P = g(this.P, 3); this.N = g(this.N, 4); this.C = g(this.C, 4); this.F = g(this.F, 4);
      if (this.UV) this.UV = g(this.UV, 2);
    }
    origin(x, y, z) { this.ox = x; this.oy = y; this.oz = z; return this; }
    /** 世界座標 (x,y,z) に、右向き psi ラジアンで置く */
    at(x, y, z, psi) {
      this.fxo = x - this.ox; this.fyo = y - this.oy; this.fzo = z - this.oz;
      this.cs = Math.cos(psi); this.sn = Math.sin(psi);
      return this;
    }
    fx(k, a, b, c) { this.k = k; this.a = a || 0; this.b = b || 0; this.c = c || 0; return this; }
    vert(x, y, z, nx, ny, nz, c) {
      if (this.n >= this.cap) this.grow();
      const i = this.n++, p = i * 3, q = i * 4;
      const cs = this.cs, sn = this.sn;
      this.P[p] = this.fxo + x * cs - z * sn;
      this.P[p + 1] = this.fyo + y;
      this.P[p + 2] = this.fzo + x * sn + z * cs;
      this.N[q] = (nx * cs - nz * sn) * 127;
      this.N[q + 1] = ny * 127;
      this.N[q + 2] = (nx * sn + nz * cs) * 127;
      this.C[q] = c[0]; this.C[q + 1] = c[1]; this.C[q + 2] = c[2]; this.C[q + 3] = this.ao;
      this.F[q] = this.k; this.F[q + 1] = this.a; this.F[q + 2] = this.b; this.F[q + 3] = this.c;
      return i;
    }
    tri(a, b, c) {
      if (this.m + 3 > this.icap) { this.icap *= 2; const b2 = new Uint32Array(this.icap); b2.set(this.I); this.I = b2; }
      this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c;
    }
    /** 4 点(反時計回り)。色は 1 色か、点ごとの 4 色 */
    quad(p, col, uv) {
      const [a, b, c, d] = p;
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      let l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) {
        const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
        nx = uy * wz - uz * wy; ny = uz * wx - ux * wz; nz = ux * wy - uy * wx; l = Math.hypot(nx, ny, nz) || 1;
      }
      nx /= l; ny /= l; nz /= l;
      const many = Array.isArray(col[0]);
      const base = this.n;
      for (let i = 0; i < 4; i++) {
        const c1 = many ? col[i] : rgb(col);
        if (uv) { if (this.UV) { /* 後で入れる */ } else { this.a = uv[i][0]; this.b = uv[i][1]; } }
        const k = this.vert(p[i][0], p[i][1], p[i][2], nx, ny, nz, c1);
        if (this.UV) { this.UV[k * 2] = uv ? uv[i][0] : this.u; this.UV[k * 2 + 1] = uv ? uv[i][1] : this.w; }
      }
      this.tri(base, base + 1, base + 2); this.tri(base, base + 2, base + 3);
    }
    /** 直方体。x,z は中心、y は底。o = {top, win:[横の窓数, 縦の窓数, 種], bottom} */
    box(x, y, z, w, h, d, col, o) {
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
      const c = rgb(col), top = rgb((o && o.top) || col);
      const k = this.k, a = this.a, b = this.b, cc = this.c;
      const win = o && o.win;
      if (win) this.fx(KIND.WINDOW, 0, 0, win[2] || 1);
      const nx = win ? win[0] : 0, ny = win ? win[1] : 0, nd = win ? Math.max(1, Math.round((nx * d) / w)) : 0;
      const uvw = win ? [[0, 0], [nx, 0], [nx, ny], [0, ny]] : null;
      const uvd = win ? [[0, 0], [nd, 0], [nd, ny], [0, ny]] : null;
      const lo = shade(c, (o && o.grad) || 0.84), g4 = [lo, lo, c, c];
      this.quad([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], g4, uvw);
      this.quad([[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]], g4, uvw);
      this.quad([[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]], g4, uvd);
      this.quad([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], g4, uvd);
      if (win) this.fx(k, a, b, cc);
      this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], top);
      if (o && o.bottom) this.quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], c);
    }
    /** 切妻屋根。棟は z 方向(along = 'x' なら x 方向)。wall を渡すと妻壁も張る */
    gable(x, y, z, w, h, d, col, o) {
      o = o || {};
      const e = o.eave === undefined ? 0.5 : o.eave;
      const alongX = o.along === 'x';
      const W = alongX ? d : w, D = alongX ? w : d;
      const map = alongX ? (p) => [x + p[2], y + p[1], z - p[0]] : (p) => [x + p[0], y + p[1], z + p[2]];
      const hw = W / 2, hd = D / 2, drop = (h * e) / hw;
      const c = rgb(col), c2 = shade(col, 0.9);
      const k = this.k, a = this.a, b = this.b, cc = this.c;
      const len = Math.hypot(hw + e, h + drop);
      const L = D + 2 * e;
      if (o.tile !== false) this.fx(KIND.TILE, 0, 0, 0);
      const uv = [[0, 0], [L, 0], [L, len], [0, len]];
      const uvb = [[L, 0], [0, 0], [0, len], [L, len]];
      this.quad([map([hw + e, -drop, hd + e]), map([hw + e, -drop, -hd - e]), map([0, h, -hd - e]), map([0, h, hd + e])], c, o.tile === false ? null : uv);
      this.quad([map([-hw - e, -drop, -hd - e]), map([-hw - e, -drop, hd + e]), map([0, h, hd + e]), map([0, h, -hd - e])], c2, o.tile === false ? null : uvb);
      this.fx(k, a, b, cc);
      const t = o.thick || 0.16, cc2 = shade(col, 0.72);
      // 軒の裏(下から見えるところ)
      this.quad([map([0, h - t, hd + e]), map([0, h - t, -hd - e]), map([hw + e, -drop - t, -hd - e]), map([hw + e, -drop - t, hd + e])], cc2);
      this.quad([map([0, h - t, -hd - e]), map([0, h - t, hd + e]), map([-hw - e, -drop - t, hd + e]), map([-hw - e, -drop - t, -hd - e])], cc2);
      for (const s of [1, -1]) {
        const zf = s * (hd + e);
        const q1 = [[-hw - e, -drop - t, zf], [0, h - t, zf], [0, h, zf], [-hw - e, -drop, zf]];
        const q2 = [[0, h - t, zf], [hw + e, -drop - t, zf], [hw + e, -drop, zf], [0, h, zf]];
        for (const q of [q1, q2]) this.quad((s > 0 ? q : [q[1], q[0], q[3], q[2]]).map(map), cc2);
      }
      if (o.wall) {
        const wl = rgb(o.wall);
        const f = [[-hw, 0, hd], [hw, 0, hd], [0, h, hd], [0, h, hd]];
        this.quad(f.map(map), wl);
        this.quad([[hw, 0, -hd], [-hw, 0, -hd], [0, h, -hd], [0, h, -hd]].map(map), wl);
      }
    }
    /** 寄棟・方形の屋根 */
    hip(x, y, z, w, h, d, col, e) {
      e = e === undefined ? 0.5 : e;
      const hw = w / 2 + e, hd = d / 2 + e, r = Math.max(0, d / 2 - w / 2);
      const k = this.k, a = this.a, b = this.b, c = this.c;
      this.fx(KIND.TILE, 0, 0, 0);
      const len = Math.hypot(hw, h), dr = -0.1;
      const A = [x - hw, y + dr, z + hd], B = [x + hw, y + dr, z + hd], C = [x + hw, y + dr, z - hd], D = [x - hw, y + dr, z - hd];
      const E = [x, y + h, z + r], F = [x, y + h, z - r];
      this.quad([A, B, E, E], shade(col, 0.95), [[0, 0], [w, 0], [w / 2, len], [w / 2, len]]);
      this.quad([C, D, F, F], shade(col, 0.95), [[0, 0], [w, 0], [w / 2, len], [w / 2, len]]);
      this.quad([B, C, F, E], col, [[0, 0], [d, 0], [d, len], [0, len]]);
      this.quad([D, A, E, F], shade(col, 0.9), [[0, 0], [d, 0], [d, len], [0, len]]);
      this.fx(k, a, b, c);
      this.quad([D, C, B, A], shade(col, 0.6));
    }
    /** 円柱・円すい台 */
    cyl(x, y, z, r0, r1, h, n, col, o) {
      const c0 = rgb((o && o.bottom) || col), c1 = rgb((o && o.topc) || col);
      const base = this.n, sl = (r0 - r1) / h, il = 1 / Math.hypot(1, sl);
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * Math.PI * 2, cx = Math.cos(t), sz = Math.sin(t);
        this.vert(x + cx * r0, y, z + sz * r0, cx * il, sl * il, sz * il, c0);
        this.vert(x + cx * r1, y + h, z + sz * r1, cx * il, sl * il, sz * il, c1);
      }
      for (let i = 0; i < n; i++) { const a = base + i * 2; this.tri(a, a + 1, a + 3); this.tri(a, a + 3, a + 2); }
      if (r1 > 0.02 && !(o && o.open)) {
        const c = this.vert(x, y + h, z, 0, 1, 0, rgb((o && o.cap) || col));
        for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI * 2; this.vert(x + Math.cos(t) * r1, y + h, z + Math.sin(t) * r1, 0, 1, 0, rgb((o && o.cap) || col)); }
        for (let i = 0; i < n; i++) this.tri(c, c + 2 + i, c + 1 + i);
      }
    }
    /** ごつごつした球(木の葉、岩、雲)。下ほど暗く塗る */
    blob(x, y, z, rx, ry, rz, col, seed, o) {
      o = o || {};
      const g = o.tiny ? OCT : o.fine ? ICO1 : ICO, j = o.jag === undefined ? 0.16 : o.jag;
      const hi = rgb(o.top || shade(col, 1.12)), lo = rgb(o.low || shade(col, 0.66));
      const pts = g.v.map((v, i) => {
        const q = 1 + (hash2(i + 11, seed | 0) - 0.5) * 2 * j;
        return [v[0] * q, v[1] * q, v[2] * q];
      });
      const colAt = (q) => mixc(lo, hi, Math.min(1, Math.max(0, q[1] * 0.5 + 0.55)));
      if (o.smooth || o.tiny) {
        const base = this.n;
        pts.forEach((q, i) => {
          const v = g.v[i], l = Math.hypot(v[0] / rx, v[1] / ry, v[2] / rz);
          this.vert(x + q[0] * rx, y + q[1] * ry, z + q[2] * rz, v[0] / rx / l, v[1] / ry / l, v[2] / rz / l, colAt(q));
        });
        for (const f of g.f) this.tri(base + f[0], base + f[1], base + f[2]);
        return;
      }
      for (const f of g.f) {
        const [a, b, c] = f.map((i) => [x + pts[i][0] * rx, y + pts[i][1] * ry, z + pts[i][2] * rz]);
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        const i0 = this.vert(a[0], a[1], a[2], nx, ny, nz, colAt(pts[f[0]]));
        this.vert(b[0], b[1], b[2], nx, ny, nz, colAt(pts[f[1]]));
        this.vert(c[0], c[1], c[2], nx, ny, nz, colAt(pts[f[2]]));
        this.tri(i0, i0 + 1, i0 + 2);
      }
    }
    /** 草の葉 1 枚。3 点だけで表も裏も描く。明るさは地面とそろえる */
    blade(x, y, z, wx, wz, tx, ty, tz, c0, c1) {
      const a = this.vert(x - wx, y, z - wz, 0, 1, 0, c0), b = this.vert(x + wx, y, z + wz, 0, 1, 0, c0), c = this.vert(tx, ty, tz, 0, 1, 0, c1);
      this.tri(a, b, c); this.tri(a, c, b);
    }
    /** 2 点を結ぶ角材 */
    beam(x0, y0, z0, x1, y1, z1, w, h, col, sides) {
      let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l; dy /= l; dz /= l;
      let ax, ay, az;
      if (Math.abs(dy) > 0.95) { ax = 1; ay = 0; az = 0; } else { const m = Math.hypot(dx, dz); ax = -dz / m; ay = 0; az = dx / m; }
      const bx = ay * dz - az * dy, by = az * dx - ax * dz, bz = ax * dy - ay * dx;
      const W = w / 2, H = h / 2, c = rgb(col);
      const p = (x, y, z, s, t) => [x + ax * W * s + bx * H * t, y + ay * W * s + by * H * t, z + az * W * s + bz * H * t];
      const A = [p(x0, y0, z0, -1, -1), p(x0, y0, z0, 1, -1), p(x0, y0, z0, 1, 1), p(x0, y0, z0, -1, 1)];
      const B = [p(x1, y1, z1, -1, -1), p(x1, y1, z1, 1, -1), p(x1, y1, z1, 1, 1), p(x1, y1, z1, -1, 1)];
      const out = (q) => { this.quad(q, c); };
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        if (sides && !sides[i]) continue;
        out([A[j], A[i], B[i], B[j]]);
      }
      if (!sides) { out([A[0], A[1], A[2], A[3]]); out([B[1], B[0], B[3], B[2]]); }
    }
    glow(x, y, z, size, col, mode) {
      const c = rgb(col), cs = this.cs, sn = this.sn;
      this.glows.push(this.fxo + x * cs - z * sn, this.fyo + y, this.fzo + x * sn + z * cs, size, c[0] / 255, c[1] / 255, c[2] / 255, mode || 0);
    }
    build() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(this.P.slice(0, this.n * 3), 3));
      g.setAttribute('normal', new T.BufferAttribute(this.N.slice(0, this.n * 4), 4, true));
      g.setAttribute('color', new T.BufferAttribute(this.C.slice(0, this.n * 4), 4, true));
      g.setAttribute('fx', new T.BufferAttribute(this.F.slice(0, this.n * 4), 4));
      if (this.UV) g.setAttribute('uv', new T.BufferAttribute(this.UV.slice(0, this.n * 2), 2));
      const idx = this.n > 65535 ? this.I.slice(0, this.m) : new Uint16Array(this.I.subarray(0, this.m));
      g.setIndex(new T.BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      return g;
    }
  }

  /* ───────── 共通の材質 ───────── */

  function makeUniforms() {
    const v = (value) => ({ value });
    return {
      uTime: v(0), uNight: v(0), uLit: v(0.5), uSunDir: v(new T.Vector3(0, 1, 0)), uSky: v(new T.Color(0.6, 0.8, 1)),
      uFogA: v(new T.Vector3(1, 1, 1)), uFogB: v(new T.Vector3(1, 1, 1)), uFogD: v(0.001), uFogP: v(4),
      uHeadPos: v(new T.Vector3()), uHeadDir: v(new T.Vector3(0, 0, -1)), uHead: v(0), uSnow: v(0), uWet: v(0), uWind: v(1),
      uSunCol: v(new T.Color(1, 1, 1)), uDark: v(0), uBlink: v(0),
    };
  }

  const FOG_GLSL = `
    vec3 skyEdge(vec3 d, vec3 sun, vec3 a, vec3 b, float p){
      vec2 h = normalize(d.xz + vec2(1e-5)); vec2 s = normalize(sun.xz + vec2(1e-5));
      return mix(a, b, pow(clamp(dot(h, s) * .5 + .5, 0., 1.), p));
    }`;

  function makeMaterial(U, o) {
    o = o || {};
    const m = new T.MeshLambertMaterial({ vertexColors: true, map: o.map || null, side: o.side || T.FrontSide, transparent: !!o.transparent });
    if (o.alphaTest) m.alphaTest = o.alphaTest;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, o.extra || {});
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 fx; varying vec4 vFx; varying vec3 vW; varying vec3 vN2;
          uniform float uTime, uWind; ${o.vhead || ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vFx = fx;
          vN2 = normalize(mat3(modelMatrix) * objectNormal);
          if (fx.x > 3.5 && fx.x < 4.5) {
            vec3 w0 = (modelMatrix * vec4(position, 1.)).xyz;
            float ph = w0.x * .21 + w0.z * .17 + fx.z;
            float sw = sin(uTime * 1.7 + ph) * .6 + sin(uTime * 3.1 + ph * 1.7) * .4;
            transformed.x += sw * fx.y * uWind;
            transformed.z += cos(uTime * 1.3 + ph) * fx.y * uWind * .6;
          }
          ${o.vmain || ''}
          vW = (modelMatrix * vec4(transformed, 1.)).xyz;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec4 vFx; varying vec3 vW; varying vec3 vN2;
          uniform float uTime, uNight, uLit, uFogD, uFogP, uHead, uSnow, uWet, uDark, uBlink;
          uniform vec3 uSunDir, uSky, uFogA, uFogB, uHeadPos, uHeadDir, uSunCol;
          float kindF; float indoorF; float aoF;
          float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
            return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
          ${FOG_GLSL}`)
        .replace('#include <map_fragment>', o.map ? `
          vec4 texel = texture2D(map, vMapUv);
          if (texel.a < .3) discard;
          diffuseColor.rgb *= texel.rgb;
          float litTex = smoothstep(.93, .6, texel.a);` : 'float litTex = 0.;')
        .replace('#include <color_fragment>', `
          vec3 base = pow(vColor.rgb, vec3(2.2)) * diffuseColor.rgb;
          aoF = vColor.a;
          kindF = floor(vFx.x + .5);
          indoorF = 0.;
          vec3 glowC = vec3(0.);
          vec3 N0 = normalize(vN2);
          vec3 toCam = cameraPosition - vW;
          float camD = length(toCam);
          vec3 Vd = toCam / max(camD, .001);
          float snowK = 1.;
          if (kindF == 1.) {
            vec2 uv = vFx.yz, f = fract(uv), id = floor(uv);
            float sd = floor(vFx.w + .5), style = floor(sd / 1000.);
            sd = mod(sd, 1000.);
            vec2 w = fwidth(uv);
            float lod = clamp(max(w.x, w.y) * 1.6 - .1, 0., 1.);
            vec4 q = style < .5 ? vec4(.13, .87, .26, .86) : style < 1.5 ? vec4(.24, .76, .34, .80) : style < 2.5 ? vec4(-.2, 1.2, .34, .84)
                   : style < 3.5 ? vec4(.08, .92, .36, .90) : vec4(.035, .965, .05, .96);
            float avg = (min(q.y, 1.) - max(q.x, 0.)) * (q.w - q.z);
            float m = smoothstep(q.x - w.x, q.x + .015, f.x) * smoothstep(1. - q.y - w.x, 1. - q.y + .015, 1. - f.x)
                    * smoothstep(q.z - w.y, q.z + .02, f.y) * smoothstep(1. - q.w - w.y, 1. - q.w + .02, 1. - f.y);
            m = mix(m, avg, lod);
            float h = h21(id * 1.37 + sd * 3.1), h2 = h21(id + sd * 7.7 + 4.);
            float fr = pow(1. - abs(dot(N0, Vd)), 2.);
            vec3 glass = mix(vec3(.045, .07, .1) + h * .05, uSky * .8, .28 + .5 * fr + .12 * f.y);
            float cx = style < 1.5 ? abs(f.x - .5) : style < 2.5 ? min(abs(f.x - .33), abs(f.x - .66)) : abs(f.x - .5);
            float bar = (1. - smoothstep(.012, .02 + w.x, cx)) * (1. - lod);
            if (style > .5 && style < 1.5) {
              // 家の窓は白い枠つき
              float o = smoothstep(q.x - .05 - w.x, q.x - .035, f.x) * smoothstep(.95 - q.y - w.x, .965 - q.y, 1. - f.x)
                      * smoothstep(q.z - .055 - w.y, q.z - .04, f.y) * smoothstep(.945 - q.w - w.y, .96 - q.w, 1. - f.y);
              base = mix(base, vec3(.78, .77, .74), o * (1. - lod));
            }
            if (style > 2.5 && style < 3.5) {
              // 団地のベランダ
              float rail = smoothstep(.02, .05, f.y) * (1. - smoothstep(.33, .36, f.y));
              base = mix(base, base * 1.12 + .02, rail * (1. - lod));
              base *= 1. - .45 * (1. - smoothstep(.0, .035 + w.y, f.y)) * (1. - lod);
            }
            base = mix(base, mix(glass, base * .8 + .05, bar * .8), m);
            float lit = step(1. - uLit, h2);
            glowC = m * lit * mix(vec3(1., .74, .42), vec3(.85, .93, 1.), step(.8, h)) * (.55 + .6 * h) * uNight;
            float room = smoothstep(.2, .5, f.y);
            glowC *= mix(.65 + .5 * room, 1., lod);
            snowK = 0.;
          } else if (kindF == 2.) { glowC = base * vFx.y * uNight; }
          else if (kindF == 3.) { glowC = base * vFx.y; snowK = 0.; }
          else if (kindF == 5.) { indoorF = vFx.y; glowC = base * vFx.z; snowK = 0.; }
          else if (kindF == 6.) {
            float k = 1. - smoothstep(40., 260., camD);
            float n1 = vn(vW.xz * .09), n2 = vn(vW.xz * .55), n3 = vn(vW.xz * 3.1);
            float g = (n1 - .5) * .3 + (n2 - .5) * .22 + (n3 - .5) * .34 * k;
            if (vFx.y < .5) base *= 1. + g * vFx.z + vec3(.05, .0, -.04) * (n1 - .5) * 2.;
            else if (vFx.y < 1.5) base *= 1. + g * .5 * vFx.z;
            else { float st = vn(vec2(vW.y * 1.3 + n1 * 3., (vW.x + vW.z) * .25)); base *= .82 + st * .4 + g * .4; }
            snowK = 1.;
          } else if (kindF == 7.) {
            float sp = vFx.w / .625, fw = fwidth(sp);
            float d = min(abs(vFx.z + 1.9), abs(vFx.z - 1.9));
            float f = fract(sp);
            float tie = smoothstep(.0, .05 + fw, f) * smoothstep(.40 + fw, .36, f);
            tie = mix(tie, .37, clamp(fw * 1.4 - .15, 0., 1.)) * smoothstep(1.04, 1.0, d);
            vec2 q = vec2(vFx.z, vFx.w);
            float near = 1. - smoothstep(16., 90., camD);
            float peb = clamp((vn(q * 13.) * .55 + vn(q * 27. + 5.) * .45 - .5) * 1.9 + .5, 0., 1.);
            vec3 stone = base * mix(.92, .46 + peb * .94, near) * (.9 + .2 * vn(q * .35));
            float oil = smoothstep(.5, .1, abs(d - .0)) * .22;
            stone *= 1. - oil;
            vec3 tc = mix(vec3(.47, .455, .43), vec3(.2, .13, .085), step(.5, vFx.y - floor(vFx.y / 2.) * 2. ));
            tc *= .85 + .3 * h21(vec2(floor(sp), 3.));
            float edge = mix(1., .62 + .38 * smoothstep(.36, .30, f), near);
            base = mix(stone, tc * edge, tie);
            indoorF = step(1.5, vFx.y);
            glowC = base * indoorF * .03;
            snowK = .82 - .5 * smoothstep(.75, .4, abs(d - .53) ) ;
          } else if (kindF == 8.) {
            indoorF = vFx.y;
            vec3 r = reflect(-Vd, vec3(0., 1., 0.));
            float sp = pow(max(dot(r, uSunDir), 0.), 90.);
            float top = step(.7, N0.y);
            base = mix(base, base * .5 + uSky * .5, top * .75);
            glowC = top * (1. - indoorF) * (uSunCol * sp * 1.8) + base * indoorF * .05;
            snowK = 0.;
          } else if (kindF == 9.) {
            float fr = pow(1. - max(dot(N0, Vd), 0.), 2.2);
            float n = vn(vW.xz * 1.7 + uTime * .25) * .06;
            vec3 r = reflect(-Vd, normalize(vec3(n, 1., n)));
            float sp = pow(max(dot(r, uSunDir), 0.), 220.);
            glowC = pow(skyEdge(-Vd, uSunDir, uFogA, uFogB, uFogP), vec3(2.2)) * (.25 + .75 * fr) * vFx.y + uSunCol * sp * 1.4;
            base *= 1. - .7 * vFx.y;
          } else if (kindF == 10.) {
            float w = fwidth(vFx.y) * .8;
            float row = mix(.5 + .5 * sin(vFx.y * 6.2831), .5, clamp(w * 2. - .1, 0., 1.));
            float n = vn(vec2(vFx.y * 3., vFx.z * 2.2)), n2 = vn(vW.xz * .16);
            base *= .66 + .4 * row + .3 * (n - .5) + .22 * (n2 - .5);
          } else if (kindF == 11.) {
            vec2 uv = vFx.yz; float row = floor(uv.y); uv.x += .5 * mod(row, 2.);
            vec2 f = fract(uv), w = fwidth(uv);
            float lod = clamp(max(w.x, w.y) * 2. - .2, 0., 1.);
            float ln = smoothstep(.03, .07 + w.x, f.x) * smoothstep(.05, .11 + w.y, f.y);
            base *= mix((.74 + .26 * ln) * (.86 + .28 * h21(vec2(floor(uv.x), row))), .95, lod);
          } else if (kindF == 12.) {
            vec2 uv = vec2(vFx.y * 3.2, vFx.z * 2.8); vec2 f = fract(uv), w = fwidth(uv);
            float lod = clamp(max(w.x, w.y) * 1.8 - .2, 0., 1.);
            float t = (.72 + .34 * f.y) * (.86 + .2 * sin(f.x * 3.14159));
            base *= mix(t, .96, lod);
          } else if (kindF == 13.) {
            float w = fwidth(vFx.z * 5.); float f = fract(vFx.z * 5.);
            float lod = clamp(w * 2. - .2, 0., 1.);
            base *= mix((.7 + .3 * smoothstep(.02, .14, f)) * (.88 + .24 * h21(vec2(floor(vFx.z * 5.), floor(vFx.y * .4)))), .94, lod);
          } else if (kindF == 14.) {
            glowC = base * .35; snowK = 0.;
          } else if (kindF == 15.) {
            float fr = pow(1. - abs(dot(N0, Vd)), 2.);
            base = mix(base, uSky, .35 + .4 * fr); glowC = vec3(1., .8, .5) * vFx.y * uNight; snowK = 0.;
          } else if (kindF == 16.) {
            float on = step(0., sin(uTime * 7.4 + vFx.z * 3.14159)) * uBlink;
            glowC = base * (.06 + 2.2 * on); snowK = 0.;
          }
          glowC += base * litTex * max(uNight, uDark) * 1.25;
          float up = smoothstep(.38, .78, N0.y + (vn(vW.xz * .8) - .5) * .3);
          float sn = uSnow * up * snowK * (1. - indoorF);
          base = mix(base, vec3(.80, .86, .95), sn);
          float wetK = uWet * (1. - indoorF);
          base *= 1. - .34 * wetK * smoothstep(-.2, .6, N0.y);
          diffuseColor.rgb = base;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          float open = 1. - indoorF;
          reflectedLight.directDiffuse *= open * smoothstep(.0, .55, aoF);
          reflectedLight.indirectDiffuse *= open * aoF;
          totalEmissiveRadiance += glowC;
          if (uWet > 0.) {
            float fr = pow(1. - max(dot(N0, Vd), 0.), 3.5) * max(N0.y, 0.);
            totalEmissiveRadiance += pow(uFogA, vec3(2.2)) * fr * .5 * uWet * open;
          }
          if (uHead > 0.) {
            vec3 L = vW - uHeadPos; float ld = length(L); L /= max(ld, .01);
            float cone = smoothstep(.86, .985, dot(L, uHeadDir));
            float att = 1. / (1. + ld * ld * .0011 + ld * .02);
            totalEmissiveRadiance += base * vec3(1., .93, .78) * cone * att * uHead * (.35 + .65 * max(dot(N0, -L), 0.));
          }`)
        .replace('#include <fog_fragment>', `
          float fd = camD * uFogD;
          float ff = 1. - exp(-fd * (.35 + fd * .65));
          vec3 fc = skyEdge(-Vd, uSunDir, uFogA, uFogB, uFogP);
          ff *= 1. - max(indoorF, 0.) * .85;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff * (1. - uDark * .0));`);
    };
    m.customProgramCacheKey = () => 'nk' + (o.key || '') + (o.map ? 'm' : '');
    return m;
  }

  /** 灯りのにじみ(加算の点) */
  function makeGlowMaterial(U) {
    return new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: Object.assign({ uScale: { value: 600 } }, U),
      vertexShader: `attribute vec4 g; attribute float mode; uniform float uScale, uNight; varying vec3 vC; varying float vA;
        void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; float d = -p.z;
          gl_PointSize = clamp(g.x * uScale / max(d, 1.), 0., 260.);
          vC = g.yzw; vA = (mode > .5 ? 1. : uNight) * smoothstep(1100., 300., d) * smoothstep(1., 6., d); }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.4); float c = pow(max(0., 1. - r * 3.4), 2.);
          gl_FragColor = vec4((vC * a * .55 + c * .5) * vA, 1.); }`,
    });
  }
  function glowPoints(list, mat) {
    const n = list.length / 8, p = new Float32Array(n * 3), g = new Float32Array(n * 4), m = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p.set([list[i * 8], list[i * 8 + 1], list[i * 8 + 2]], i * 3);
      g.set([list[i * 8 + 3], list[i * 8 + 4], list[i * 8 + 5], list[i * 8 + 6]], i * 4);
      m[i] = list[i * 8 + 7];
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(p, 3));
    geo.setAttribute('g', new T.BufferAttribute(g, 4));
    geo.setAttribute('mode', new T.BufferAttribute(m, 1));
    geo.computeBoundingSphere();
    const o = new T.Points(geo, mat);
    o.renderOrder = 5;
    return o;
  }

  Object.assign(NK, { KIND, rng, hash2, noise2, fbm, rgb, mixc, shade, Mesher, makeUniforms, makeMaterial, makeGlowMaterial, glowPoints, FOG_GLSL });
})();
