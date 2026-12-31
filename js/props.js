/*
 * props.js  沿線に置くもの(木、家、店、車、人、舟……)
 *
 * どれも Kit(k) を受け取り、いま置かれている場所を原点にして形を足す。
 *   k.m … ふつうの形、k.t … 看板の絵を貼る形、k.r … 乱数、k.S … 季節の色
 * 正面は +z(手前)向き。線路に向けたいときは Kit.put(..., 'track') で回す。
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const { KIND, shade, mixc } = PG;

  /* ───────── 季節の色 ───────── */
  const SEASON = {
    spring: {
      grass: ['#8dbb57', '#79ab4c', '#a3c566'], leaf: ['#7fb552', '#93c25e', '#6aa548'], cedar: ['#3d6d46', '#4a7a4c'],
      crop: '#b8c98a', soil: '#8a7256', flower: ['#f5d531', '#f7e05a'], cherry: true, bare: 0, sand: '#e8d9b0', rock: '#8f8a80',
    },
    summer: {
      grass: ['#5fa63c', '#4f9636', '#74b446'], leaf: ['#3f8f3a', '#4f9d42', '#357f36'], cedar: ['#2c5f3b', '#386b41'],
      crop: '#62b244', soil: '#7d6549', flower: ['#ffc61e', '#ffb300'], cherry: false, bare: 0, sand: '#f0e0b4', rock: '#928c80',
    },
    rainy: {
      grass: ['#579647', '#4a893f', '#68a350'], leaf: ['#3b8042', '#4a8d49', '#31733c'], cedar: ['#2a5a3f', '#336548'],
      crop: '#86b65a', soil: '#6d5a44', flower: ['#6f8fe0', '#8d78d6', '#5fa8e0', '#c78ad0'], cherry: false, bare: 0, sand: '#cfc09a', rock: '#7d7a74',
    },
    autumn: {
      grass: ['#b3a552', '#a0994c', '#c0b05c'], leaf: ['#e08a2c', '#cf4c2a', '#e8b437', '#b86a2a', '#93a046'], cedar: ['#41694a', '#4c7350'],
      crop: '#e6b84a', soil: '#8b6c49', flower: ['#d83427', '#e2483a'], cherry: false, bare: 0.05, sand: '#ecd4a6', rock: '#8d8478',
    },
    winter: {
      grass: ['#b0a684', '#a39a78', '#bdb394'], leaf: ['#8a7a66', '#93836d'], cedar: ['#355a48', '#3f6551'],
      crop: '#b5a47c', soil: '#8a7a66', flower: ['#c8384a'], cherry: false, bare: 0.9, sand: '#d9cfb8', rock: '#86847f',
    },
  };

  const WALL = ['#f4ecdc', '#e8dfd0', '#dcd6cc', '#d3dad9', '#ecd8bd', '#c9b79f', '#f7f5f0', '#e6cfc0', '#cfd6c4'];
  const ROOF = ['#4d525a', '#5f5349', '#7e4b3b', '#41607a', '#6d7175', '#3f454c', '#8a5a44', '#4f6b5c'];
  const TOWER = ['#d9d4c9', '#c4c9cc', '#b9ada0', '#e3ddd0', '#a9b3b8', '#cdbfae', '#8f9aa3', '#e9e6df'];
  const CAR = ['#f4f4f2', '#d9dbdc', '#33363c', '#b8322a', '#2f5f9a', '#7f8b52', '#e0b64a', '#8a9aa3', '#efe3cb'];
  const COAT = ['#2f4a6d', '#8a3b3b', '#3c3a40', '#c9a26a', '#5b7a5a', '#d8d2c4', '#7a5a8a', '#e08a4a', '#4c7f94', '#b85a72'];
  const SKIN = ['#f3cfae', '#eec39d', '#e2b48c'];

  const P = {};

  /* ───────── 植物 ───────── */
  P.trunk = (k, h, r, lean, col) => {
    const m = k.m;
    m.fx(KIND.PLAIN);
    m.cyl(0, -0.4, 0, r, r * 0.62, h + 0.4, 6, col || '#6d5642', { bottom: '#4d3b2d', open: true });
  };
  P.broad = (k, h, col) => {
    const { m, r, S } = k;
    const c = col || r.pick(S.leaf), w = h * r.r(0.3, 0.4), th = h * 0.36;
    P.trunk(k, h * 0.5, h * 0.028 + 0.05);
    if (S.bare && r.chance(S.bare)) return P.bare(k, h);
    m.fx(KIND.SWAY, 0.05 + h * 0.006, r() * 6);
    const o = k.near ? { fine: true, jag: 0.13 } : undefined;
    m.blob(0, th + w * 0.75, 0, w, w * 0.86, w, c, r.i(1, 999), o);
    m.blob(w * 0.55, th + w * 0.42, w * 0.2, w * 0.66, w * 0.56, w * 0.64, shade(c, 0.93), r.i(1, 999));
    m.blob(-w * 0.52, th + w * 0.5, -w * 0.25, w * 0.62, w * 0.55, w * 0.66, shade(c, 0.97), r.i(1, 999));
    if (r.chance(0.6)) m.blob(w * 0.05, th + w * 1.32, -w * 0.1, w * 0.62, w * 0.52, w * 0.6, shade(c, 1.07), r.i(1, 999));
    m.fx(KIND.PLAIN);
  };
  P.bare = (k, h) => {
    const { m, r } = k;
    const c = '#6a594b';
    for (let i = 0; i < 7; i++) {
      const t = i * 2.4 + r(), y = h * (0.36 + i * 0.05), l = h * r.r(0.22, 0.34), ex = Math.cos(t) * l, ez = Math.sin(t) * l;
      m.beam(0, y, 0, ex, y + l * 0.9, ez, 0.07, 0.07, c, [1, 1, 1, 1]);
      m.beam(ex * 0.6, y + l * 0.54, ez * 0.6, ex * 1.1 + r.r(-0.4, 0.4), y + l * 1.35, ez * 1.1 + r.r(-0.4, 0.4), 0.04, 0.04, c, [1, 1, 1, 1]);
    }
  };
  P.cedar = (k, h, col) => {
    const { m, r, S } = k;
    const c = col || r.pick(S.cedar), w = h * r.r(0.15, 0.2);
    m.fx(KIND.PLAIN);
    m.cyl(0, -0.5, 0, 0.1 + h * 0.012, 0.08, h * 0.34, 5, '#5b4536', { open: true });
    m.fx(KIND.SWAY, 0.03 + h * 0.004, r() * 6);
    const n = h > 9 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const t = i / n, y = h * (0.16 + t * 0.66), rad = w * (1.05 - t * 0.7);
      m.cyl(r.r(-0.08, 0.08), y, r.r(-0.08, 0.08), rad, rad * 0.08, h * 0.36, 7, shade(c, 0.82 + t * 0.32), { bottom: shade(c, 0.52 + t * 0.2), open: true });
    }
    m.fx(KIND.PLAIN);
  };
  P.cherry = (k, h) => {
    const { m, r, S } = k;
    if (!S.cherry) return P.broad(k, h);
    const w = h * 0.42;
    P.trunk(k, h * 0.46, h * 0.035 + 0.05, 0, '#5a4238');
    for (const s of [-1, 1]) m.beam(0, h * 0.34, 0, s * w * 0.6, h * 0.62, s * 0.4, 0.14, 0.14, '#5a4238');
    m.fx(KIND.SWAY, 0.05, r() * 6);
    const pink = ['#fbd3df', '#f7c0d2', '#ffe2ea'];
    const o = (c) => ({ top: shade(c, 1.04), low: '#dd9ab4', fine: k.near, jag: k.near ? 0.12 : 0.16 });
    for (const [x, y, z, q] of [[0, 0.78, 0, 1], [0.85, 0.62, 0.2, 0.72], [-0.85, 0.64, -0.2, 0.74], [0.1, 0.62, 0.8, 0.66], [-0.1, 0.62, -0.8, 0.66], [0.35, 0.98, -0.1, 0.56]]) {
      const c = r.pick(pink);
      m.blob(x * w, h * y, z * w, w * q * 0.78, w * q * 0.58, w * q * 0.78, c, r.i(1, 999), o(c));
    }
    m.fx(KIND.PLAIN);
  };
  P.pine = (k, h) => {
    const { m, r } = k;
    const c = r.pick(['#3c6b45', '#47764a', '#356043']);
    const lx = r.r(-0.16, 0.16) * h, lz = r.r(-0.1, 0.1) * h;
    m.fx(KIND.PLAIN);
    m.beam(0, -0.4, 0, lx * 0.4, h * 0.45, lz * 0.4, 0.3, 0.3, '#7a4f3b');
    m.beam(lx * 0.4, h * 0.45, lz * 0.4, lx, h * 0.86, lz, 0.2, 0.2, '#8a5a42');
    m.fx(KIND.SWAY, 0.05, r() * 6);
    for (const [t, dx, q] of [[0.55, 1, 0.8], [0.66, -1, 0.9], [0.8, 0.4, 0.85], [0.95, -0.1, 0.7]]) {
      const w = h * 0.24 * q;
      m.blob(lx * t + dx * w * 0.7, h * t, lz * t + r.r(-0.3, 0.3) * w, w, w * 0.36, w * 0.9, shade(c, 0.9 + t * 0.2), r.i(1, 999));
    }
    m.fx(KIND.PLAIN);
  };
  P.palm = (k, h) => {
    const { m, r } = k;
    m.fx(KIND.PLAIN);
    m.cyl(0, -0.3, 0, 0.24, 0.15, h, 6, '#8d7558', { bottom: '#6d5842', open: true });
    m.fx(KIND.SWAY, 0.12, r() * 6);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * 6.283 + r() * 0.3, cx = Math.cos(t), cz = Math.sin(t), l = 2.3, y = h - 0.35;
      const px = -cz * 0.28, pz = cx * 0.28, c = shade('#4f8f42', 0.85 + r() * 0.35);
      const A = [cx * 0.1, y, cz * 0.1], B = [cx * l * 0.55, y + 0.55, cz * l * 0.55], C = [cx * l, y - 0.5, cz * l];
      for (const s of [1, -1]) {
        m.quad(s > 0 ? [A, [B[0] + px, B[1] - 0.12, B[2] + pz], B, A] : [A, B, [B[0] - px, B[1] - 0.12, B[2] - pz], A], c);
        m.quad(s > 0 ? [B, [B[0] + px, B[1] - 0.12, B[2] + pz], C, C] : [B, C, [B[0] - px, B[1] - 0.12, B[2] - pz], [B[0] - px, B[1] - 0.12, B[2] - pz]], shade(c, 0.9));
      }
    }
    m.fx(KIND.PLAIN);
  };
  P.bush = (k, w, col) => {
    const { m, r, S } = k;
    const c = col || r.pick(S.bare > 0.5 ? S.cedar : S.leaf);
    m.fx(KIND.SWAY, 0.02, r() * 6);
    m.blob(0, w * 0.26, 0, w * 0.62, w * 0.46, w * 0.58, c, r.i(1, 999));
    m.fx(KIND.PLAIN);
  };
  P.hydrangea = (k, w) => {
    const { m, r, S } = k;
    P.bush(k, w, '#3f7f45');
    const c = r.pick(S.flower);
    m.fx(KIND.SWAY, 0.02, 1);
    for (let i = 0; i < 11; i++) {
      const t = r() * 6.283, e = 0.2 + r() * 0.8, q = w * 0.14;
      m.blob(Math.cos(t) * e * w * 0.6, w * (0.3 + (1 - e * e) * 0.42) + 0.04, Math.sin(t) * e * w * 0.56, q, q * 0.8, q, shade(c, 0.9 + r() * 0.25), r.i(1, 99), { tiny: true, jag: 0.1, low: shade(c, 0.72) });
    }
    m.fx(KIND.PLAIN);
  };
  P.sunflower = (k, h) => {
    const { m, r } = k;
    m.fx(KIND.SWAY, 0.05, r() * 6);
    const g0 = PG.rgb('#4b7d30'), g1 = PG.rgb('#6fae48');
    m.blade(0, 0, 0, 0.04, 0, 0, h, 0, g0, g1);
    for (const y of [0.3, 0.45, 0.62]) for (const s of [-1, 1]) m.blade(0, h * y - 0.07, 0.02, 0, 0.1, s * 0.4, h * y + (r() - 0.3) * 0.16, 0.12, g0, g1);
    const R = r.r(0.25, 0.32), n = 11, cx = r.r(-0.05, 0.05), cz = 0.07, ny = 0.25, nz = 0.96;
    const ring = (z, rad, col, cc) => {
      const c = m.vert(cx, h, z, 0, ny, nz, cc), b0 = m.n, N = rad.length === 2 ? n * 2 : n;
      for (let i = 0; i < N; i++) { const a = (i / N) * 6.283, q = rad.length === 2 ? rad[i % 2] : rad[0]; m.vert(cx + Math.cos(a) * q, h + Math.sin(a) * q, z - (i % 2) * 0.02, 0, ny, nz, col[i % col.length]); }
      for (let i = 0; i < N; i++) { const p = b0 + i, q = b0 + ((i + 1) % N); m.tri(c, p, q); if (rad.length === 2) m.tri(c, q, p); }
    };
    ring(cz, [R * 0.62, R], [PG.rgb('#f0a010'), PG.rgb('#ffd12e')], PG.rgb('#ffb70a'));
    ring(cz + 0.03, [R * 0.46], [PG.rgb('#7a4a22')], PG.rgb('#4f2d14'));
    m.fx(KIND.PLAIN);
  };
  /** 草むら(とがった葉を数枚) */
  P.tuft = (k, h, col, n) => {
    const { m, r } = k;
    m.fx(KIND.SWAY, 0.06 * h, r() * 6);
    const lo = shade(col, 0.6), hi = shade(col, 1.18);
    for (let i = 0; i < (n || 5); i++) {
      const t = r() * 6.283, l = h * r.r(0.6, 1.1), x = r.r(-0.16, 0.16), z = r.r(-0.16, 0.16), w = 0.045 + h * 0.05, cx = Math.cos(t), cz = Math.sin(t);
      m.blade(x, 0, z, -cz * w, cx * w, x + cx * l * 0.4, l, z + cz * l * 0.4, lo, hi);
    }
    m.fx(KIND.PLAIN);
  };
  /** 小さな花(菜の花、彼岸花など) */
  P.flowers = (k, col, h, n) => {
    const { m, r } = k;
    m.fx(KIND.SWAY, 0.05, r() * 6);
    const g0 = shade('#5f8f42', 0.7), g1 = PG.rgb('#5f8f42');
    for (let i = 0; i < (n || 4); i++) {
      const x = r.r(-0.35, 0.35), z = r.r(-0.35, 0.35), y = h * r.r(0.75, 1.1), q = 0.085 + h * 0.055, t = r() * 6;
      m.blade(x, 0, z, Math.cos(t) * 0.035, Math.sin(t) * 0.035, x, y, z, g0, g1);
      m.blob(x, y, z, q, q * 0.75, q, shade(col, 0.92 + r() * 0.2), r.i(1, 99), { tiny: true, jag: 0.16, low: shade(col, 0.8) });
    }
    m.fx(KIND.PLAIN);
  };
  /** すすき */
  P.reed = (k, h) => {
    const { m, r } = k;
    P.tuft(k, h * 0.7, '#b7a75e', 6);
    m.fx(KIND.SWAY, 0.12, r() * 6);
    const a = PG.rgb('#b9a565'), b = PG.rgb('#e2d3a8'), c = PG.rgb('#fbf3dc');
    for (let i = 0; i < 5; i++) {
      const t = r() * 6.283, cx = Math.cos(t), cz = Math.sin(t), q = h * r.r(0.8, 1.05), x = cx * q * 0.16, z = cz * q * 0.16;
      m.blade(0, 0, 0, -cz * 0.014, cx * 0.014, x, q, z, a, b);
      for (const e of [-0.5, 0, 0.5]) { const u = t + e; m.blade(x * 0.92, q * 0.86, z * 0.92, -Math.sin(u) * 0.028, Math.cos(u) * 0.028, x + Math.cos(u) * q * 0.2, q * (1.06 - Math.abs(e) * 0.14), z + Math.sin(u) * q * 0.2, b, c); }
    }
    m.fx(KIND.PLAIN);
  };
  P.rock = (k, w, col) => {
    const { m, r, S } = k;
    m.fx(KIND.GROUND, 2, 1);
    m.blob(0, w * 0.18, 0, w * r.r(0.55, 0.75), w * r.r(0.4, 0.6), w * r.r(0.5, 0.7), col || S.rock, r.i(1, 999), { jag: 0.3 });
    m.fx(KIND.PLAIN);
  };

  /* ───────── 建物 ───────── */
  P.sign = (k, key, x, y, z, w, h, o) => {
    // +z 向きの看板。o.back = 裏面も同じ絵、o.side = ±1 なら ±x 向き
    const t = k.t, uv = k.uv[key];
    if (!uv) throw new Error('看板がない: ' + key);
    const [u0, v0, u1, v1] = uv, q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    const s = o && o.side;
    t.fx(0, 0, 0, 0);
    if (!s) {
      t.quad([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], '#ffffff', q);
      if (o && o.back) { const b = z - (o.back === true ? 0.06 : o.back); t.quad([[x + w / 2, y, b], [x - w / 2, y, b], [x - w / 2, y + h, b], [x + w / 2, y + h, b]], '#ffffff', q); }
    } else if (s > 0) t.quad([[x, y, z + w / 2], [x, y, z - w / 2], [x, y + h, z - w / 2], [x, y + h, z + w / 2]], '#ffffff', q);
    else t.quad([[x, y, z - w / 2], [x, y, z + w / 2], [x, y + h, z + w / 2], [x, y + h, z - w / 2]], '#ffffff', q);
  };
  P.awning = (k, x, y, z, w, d, c1, c2) => {
    const m = k.m, n = Math.max(3, Math.round(w / 0.6));
    for (let i = 0; i < n; i++) {
      const a = x - w / 2 + (w * i) / n, b = x - w / 2 + (w * (i + 1)) / n, c = i % 2 ? c1 : c2;
      m.quad([[a, y - 0.55, z + d], [b, y - 0.55, z + d], [b, y, z], [a, y, z]], c);
      m.quad([[a, y - 0.75, z + d], [b, y - 0.75, z + d], [b, y - 0.55, z + d], [a, y - 0.55, z + d]], shade(c, 0.92));
      m.quad([[a, y, z], [b, y, z], [b, y - 0.55, z + d], [a, y - 0.55, z + d]], shade(c, 0.6));
    }
  };
  /** 2 階建ての家 */
  P.house = (k, w, d) => {
    const { m, r } = k;
    const wall = r.pick(WALL), roof = r.pick(ROOF), two = r.chance(0.78), h1 = 2.9, h = two ? 5.5 : 2.9;
    const seed = 1000 + r.i(0, 900);
    const along = w > d ? 'x' : 'z';
    m.fx(KIND.PLAIN);
    m.box(0, -1.2, 0, w + 0.1, 1.45, d + 0.1, '#a7a39b');
    if (two && r.chance(0.6)) {
      const w2 = w * r.r(0.72, 0.9), ox = (w - w2) * 0.5 * (r.chance(0.5) ? 1 : -1);
      m.box(0, 0.25, 0, w, h1 - 0.25, d, wall, { win: [Math.round(w / 2.2), 1, seed] });
      m.box(0, h1, 0, w + 0.7, 0.16, d + 0.7, roof);
      m.box(ox, h1 + 0.1, 0, w2, h - h1, d * 0.92, shade(wall, 1.03), { win: [Math.round(w2 / 2.2), 1, seed + 3] });
      if (r.chance(0.5)) m.hip(ox, h + 0.1, 0, w2, 1.5, d * 0.92, roof); else m.gable(ox, h + 0.1, 0, w2, 1.7, d * 0.92, roof, { along, wall });
      // ベランダと洗濯もの
      const bz = (d * 0.92) / 2;
      m.box(ox, h1 + 0.2, bz + 0.55, w2 * 0.62, 0.95, 0.08, '#ece9e2');
      m.box(ox, h1 + 0.12, bz + 0.3, w2 * 0.62, 0.1, 0.6, '#cfcac0');
      if (r.chance(0.6) && !k.wet) for (let i = 0; i < 3; i++) m.box(ox - w2 * 0.2 + i * w2 * 0.2, h1 + 1.0, bz + 0.5, w2 * 0.14, 0.75, 0.04, r.pick(['#ffffff', '#cfe3f0', '#f6c9c0', '#f4e3a6', '#ffffff']));
    } else {
      m.box(0, 0.25, 0, w, h - 0.25, d, wall, { win: [Math.round(w / 2.2), two ? 2 : 1, seed] });
      if (r.chance(0.35)) m.hip(0, h, 0, w, 1.8, d, roof); else m.gable(0, h, 0, w, 1.9, d, roof, { along, wall });
      if (two) m.box(0, h1 - 0.05, d / 2 + 0.4, w * 0.7, 0.12, 0.9, roof);
    }
    // 玄関
    const dx = w * r.r(-0.25, 0.25);
    m.box(dx, 0.1, d / 2 + 0.03, 1.0, 2.1, 0.1, r.pick(['#5b3b28', '#3b4a44', '#7a4b32', '#40444c']));
    m.box(dx, 2.3, d / 2 + 0.45, 1.8, 0.12, 0.95, roof);
    m.glow(dx + 0.8, 2.0, d / 2 + 0.3, 1.0, '#ffc77a');
    // 室外機、アンテナ
    m.box(-w / 2 - 0.25, 0.3, r.r(-0.3, 0.3) * d, 0.35, 0.6, 0.8, '#e4e3de');
    if (r.chance(0.5)) { m.beam(w * 0.2, h + 1, 0, w * 0.2, h + 3.4, 0, 0.05, 0.05, '#8b8f92'); m.beam(w * 0.2 - 0.6, h + 3.1, 0, w * 0.2 + 0.6, h + 3.1, 0, 0.04, 0.04, '#8b8f92'); }
  };
  /** 遠くの家。形だけ */
  P.hut = (k, w, d) => {
    const { m, r } = k, wall = r.pick(WALL), roof = r.pick(ROOF), h = r.chance(0.78) ? 5.5 : 3, along = r.chance(0.5) ? 'x' : 'z', H = 1.8, e = 0.5;
    m.fx(KIND.PLAIN); m.box(0, -1, 0, w, h + 1, d, wall, { win: [Math.round(w / 2.2), h > 4 ? 2 : 1, 1000 + r.i(0, 900)] });
    const X = along === 'x', W = X ? d : w, D = X ? w : d, q = X ? (x, y, z) => [z, h + y, -x] : (x, y, z) => [x, h + y, z], hw = W / 2, hd = D / 2, dr = (H * e) / hw, L = D + 2 * e, l = Math.hypot(hw + e, H + dr);
    m.fx(KIND.TILE);
    m.quad([q(hw + e, -dr, hd + e), q(hw + e, -dr, -hd - e), q(0, H, -hd - e), q(0, H, hd + e)], roof, [[0, 0], [L, 0], [L, l], [0, l]]);
    m.quad([q(-hw - e, -dr, -hd - e), q(-hw - e, -dr, hd + e), q(0, H, hd + e), q(0, H, -hd - e)], shade(roof, 0.9), [[L, 0], [0, 0], [0, l], [L, l]]);
    m.fx(KIND.PLAIN); m.quad([q(-hw, 0, hd), q(hw, 0, hd), q(0, H, hd), q(0, H, hd)], wall); m.quad([q(hw, 0, -hd), q(-hw, 0, -hd), q(0, H, -hd), q(0, H, -hd)], wall);
  };
  /** 塀と庭木 */
  P.garden = (k, w, d) => {
    const { m, r } = k;
    m.fx(KIND.PLAIN);
    const c = r.pick(['#c9c3b6', '#b8a992', '#d8d3c8']);
    if (r.chance(0.5)) { m.box(0, -0.6, d / 2, w, 1.7, 0.16, c, { top: shade(c, 1.1) }); } else {
      const n = Math.round(w / 1.2);
      for (let i = 0; i < n; i++) { m.fx(KIND.PLAIN); m.box(-w / 2 + (i + 0.5) * (w / n), -0.3, d / 2, (w / n) * 0.98, 1.35, 0.7, shade(r.pick(k.S.bare > 0.5 ? k.S.cedar : k.S.leaf), 0.8 + r() * 0.2), { top: r.pick(k.S.bare > 0.5 ? k.S.cedar : k.S.leaf) }); }
    }
  };
  /** 中高層の建物。style: 0 事務所、2 横長窓、3 団地、4 ガラス */
  P.block = (k, w, d, floors, style) => {
    const { m, r } = k;
    const c = r.pick(TOWER), fh = style === 3 ? 2.9 : 3.4, h = floors * fh;
    const seed = style * 1000 + r.i(0, 900), nx = Math.max(2, Math.round(w / (style === 4 ? 1.8 : style === 3 ? 3.4 : 2.6)));
    m.fx(KIND.PLAIN);
    m.box(0, -1, 0, w, 1, d, shade(c, 0.7));
    m.box(0, 0, 0, w, h, d, style === 4 ? '#7d929c' : c, { win: [nx, floors, seed], top: '#9a978f', grad: 0.9 });
    m.box(0, h, 0, w + 0.24, 0.7, d + 0.24, shade(c, 0.95), { top: '#8d8a83' });
    // 屋上
    const n = r.i(1, 3);
    for (let i = 0; i < n; i++) {
      const x = r.r(-0.3, 0.3) * w, z = r.r(-0.3, 0.3) * d;
      if (r.chance(0.4)) { m.cyl(x, h + 1.4, z, 1.1, 1.1, 1.9, 8, '#dfe3e4'); for (const [a, b] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) m.beam(x + a, h + 0.6, z + b, x + a, h + 1.5, z + b, 0.1, 0.1, '#7d8184'); }
      else m.box(x, h + 0.6, z, r.r(2, 4), r.r(1.4, 2.8), r.r(2, 3.4), shade(c, 0.85));
    }
    if (floors > 9) { m.glow(w / 2 - 0.4, h + 1.4, d / 2 - 0.4, 2.2, '#ff4a3a'); m.glow(-w / 2 + 0.4, h + 1.4, -d / 2 + 0.4, 2.2, '#ff4a3a'); }
    if (floors >= 4 && floors <= 9 && r.chance(0.6)) P.sign(k, 'tall:' + r.i(0, 11), w / 2 + 0.03, h * 0.35, d / 2 - 1.2, 1.3, 5.4, { side: 1 }), P.sign(k, 'tall:' + r.i(0, 11), -w / 2 - 0.03, h * 0.35, d / 2 - 1.2, 1.3, 5.4, { side: -1 });
  };
  /** 1 階が店の建物 */
  P.shop = (k, w, d, floors, idx) => {
    const { m, r } = k;
    const c = r.pick(WALL), seed = r.i(0, 900), h1 = 3.5;
    m.fx(KIND.PLAIN);
    m.box(0, -1, 0, w, 1.1, d, '#9c988f');
    m.box(0, 0.1, 0, w, h1, d, shade(c, 0.92), { win: [Math.max(2, Math.round(w / 2.4)), 1, 4000 + seed] });
    if (floors > 1) {
      m.box(0, h1, 0, w, (floors - 1) * 3.1, d, c, { win: [Math.round(w / 2.4), floors - 1, r.pick([0, 1000, 2000]) + seed], top: '#8f8b83' });
      m.box(0, h1 + (floors - 1) * 3.1, 0, w + 0.2, 0.5, d + 0.2, shade(c, 0.9), { top: '#8f8b83' });
    } else m.gable(0, h1 + 0.1, 0, w, 1.6, d, r.pick(ROOF), { along: 'x', wall: c });
    P.sign(k, 'shop:' + idx, 0, 2.95, d / 2 + 0.12, Math.min(w * 0.92, 6.4), Math.min(w * 0.92, 6.4) * 0.215);
    m.box(0, 2.9, d / 2 + 0.04, w * 0.96, 1.5, 0.12, shade(c, 0.7));
    const [a, b] = r.pick([['#f0883a', '#ffffff'], ['#26242b', '#ffffff'], ['#c93a2b', '#ffffff'], ['#1f8fa6', '#ffffff'], ['#4d8a45', '#f6f1e4']]);
    P.awning(k, 0, 2.86, d / 2 + 0.1, w * 0.94, 1.15, a, b);
    m.glow(0, 2.5, d / 2 + 1.2, 3.4, '#ffd49a');
    // 店先の品物
    for (let i = 0; i < 3; i++) m.box(-w * 0.3 + i * w * 0.3, 0.05, d / 2 + 0.7, w * 0.2, 0.6, 0.55, r.pick(['#b98a5a', '#8f6a45', '#c9a87a']), { top: r.pick(['#e0473a', '#f0a63a', '#6fae4e', '#f2e2a8', '#8a5fb0']) });
  };
  P.vending = (k) => {
    const m = k.m;
    m.fx(KIND.PLAIN); m.box(0, 0, 0, 1.0, 1.85, 0.75, k.r.pick(['#f4f4f2', '#c93a2b', '#2f6fb0']));
    P.sign(k, 'vend', 0, 0.06, 0.385, 0.94, 1.74);
    m.glow(0, 1.2, 0.7, 1.6, '#dff1ff');
  };
  P.bench = (k, col) => {
    const m = k.m;
    m.fx(KIND.PLAIN);
    m.box(0, 0.4, 0, 1.7, 0.08, 0.45, col || '#a8713f'); m.box(0, 0.62, -0.22, 1.7, 0.36, 0.06, col || '#a8713f');
    for (const s of [-1, 1]) m.box(s * 0.7, 0, 0, 0.08, 0.42, 0.42, '#54585c');
  };
  P.lamp = (k, h, warm) => {
    const m = k.m;
    m.fx(KIND.PLAIN); m.cyl(0, 0, 0, 0.09, 0.06, h, 6, '#5d6468', { open: true }); m.beam(0, h, 0, 0, h + 0.12, 0.9, 0.07, 0.07, '#5d6468');
    m.fx(KIND.NIGHT, 2.4); m.box(0, h + 0.02, 0.85, 0.28, 0.1, 0.55, '#fff3d0', { bottom: 1 }); m.fx(KIND.PLAIN);
    m.glow(0, h, 0.85, 4.2, warm ? '#ffbe6e' : '#dfeaff');
  };
  /** 電柱と電線(次の電柱まで) */
  P.utility = (k) => {
    const m = k.m;
    m.fx(KIND.PLAIN);
    m.cyl(0, -0.5, 0, 0.17, 0.11, 9.4, 7, '#aaa69c', { open: true });
    m.beam(-1.0, 8.3, 0, 1.0, 8.3, 0, 0.09, 0.09, '#777c80'); m.beam(-0.7, 7.5, 0, 0.7, 7.5, 0, 0.09, 0.09, '#777c80');
    if (k.r.chance(0.35)) m.cyl(0.42, 6.2, 0, 0.27, 0.27, 0.8, 8, '#8f9599');
    for (const x of [-0.9, 0.9]) m.cyl(x, 8.35, 0, 0.05, 0.05, 0.18, 5, '#e9ecec');
  };

  /* ───────── 乗りもの ───────── */
  P.car = (k, col) => {
    const { m, r } = k;
    const c = col || r.pick(CAR), kei = r.chance(0.45), L = kei ? 3.4 : 4.3, W = kei ? 1.48 : 1.7, H = kei ? 1.62 : 1.42;
    m.fx(KIND.PLAIN);
    // 前は -z
    m.box(0, 0.28, 0, W, 0.62, L, c, { grad: 0.75 });
    const y = 0.88, h = H - 0.88, a = kei ? L * 0.34 : L * 0.2, b = L * 0.42, i = 0.14;
    const F = [[-W / 2, y, b], [W / 2, y, b], [W / 2, y, -a], [-W / 2, y, -a]];
    const Tp = [[-W / 2 + i, y + h, b - 0.3], [W / 2 - i, y + h, b - 0.3], [W / 2 - i, y + h, -a + 0.45], [-W / 2 + i, y + h, -a + 0.45]];
    const gl = '#2a333b';
    m.fx(KIND.GLASS, 0);
    m.quad([F[0], F[1], Tp[1], Tp[0]], gl); m.quad([F[1], F[2], Tp[2], Tp[1]], gl); m.quad([F[2], F[3], Tp[3], Tp[2]], gl); m.quad([F[3], F[0], Tp[0], Tp[3]], gl);
    m.fx(KIND.PLAIN);
    m.quad([Tp[0], Tp[1], Tp[2], Tp[3]], c);
    for (const sx of [-1, 1]) for (const z of [-L * 0.31, L * 0.31]) m.box(sx * (W / 2 - 0.08), 0, z, 0.2, 0.56, 0.58, '#1f2125');
    m.fx(KIND.GLOW, 0.5); for (const sx of [-1, 1]) m.box(sx * W * 0.36, 0.62, L / 2, 0.3, 0.16, 0.05, '#c02a20');
    m.fx(KIND.NIGHT, 1.6); for (const sx of [-1, 1]) m.box(sx * W * 0.34, 0.56, -L / 2, 0.32, 0.18, 0.05, '#fff6dc'); m.fx(KIND.PLAIN);
  };
  P.truck = (k) => {
    const { m, r } = k;
    m.fx(KIND.PLAIN);
    m.box(0, 0.5, -1.1, 1.46, 1.35, 1.2, '#f2f2ef'); m.fx(KIND.GLASS, 0); m.box(0, 1.15, -1.1, 1.49, 0.55, 0.9, '#2a333b'); m.fx(KIND.PLAIN);
    m.box(0, 0.5, 0.6, 1.46, 0.14, 2.0, '#d8d8d4'); for (const s of [-1, 1]) m.box(s * 0.71, 0.6, 0.6, 0.05, 0.32, 2.0, '#f2f2ef'); m.box(0, 0.6, 1.58, 1.46, 0.32, 0.05, '#f2f2ef');
    for (const sx of [-1, 1]) for (const z of [-1.05, 1.0]) m.box(sx * 0.62, 0, z, 0.2, 0.56, 0.56, '#1f2125');
    for (let i = 0; i < 4; i++) m.box(r.r(-0.4, 0.4), 0.62, r.r(0, 1.2), 0.45, 0.35, 0.45, r.pick(['#b98a5a', '#6fae4e', '#e0a63a']));
  };
  /** 小舟。沖でも港でも */
  P.boat = (k, L) => {
    const { m, r } = k;
    const W = L * 0.3, c = '#f7f7f4', band = r.pick(['#1d5f8a', '#c93a2b', '#2a7a4f', '#f0883a']);
    m.fx(KIND.PLAIN);
    const sec = [[0.5, 0.42, 0.62], [0.3, 0.5, 0.6], [-0.15, 0.48, 0.7], [-0.42, 0.24, 0.98], [-0.52, 0.02, 1.15]];
    for (let i = 0; i < sec.length - 1; i++) {
      const [z0, w0, h0] = sec[i], [z1, w1, h1] = sec[i + 1], H = L * 0.16;
      for (const s of [1, -1]) {
        const a = [s * w0 * W, h0 * H, z0 * L], b = [s * w1 * W, h1 * H, z1 * L], lo0 = [s * w0 * W * 0.62, -0.3, z0 * L], lo1 = [s * w1 * W * 0.5, -0.3, z1 * L * 0.96];
        const m0 = [s * w0 * W * 0.92, h0 * H * 0.62, z0 * L], m1 = [s * w1 * W * 0.9, h1 * H * 0.66, z1 * L * 0.99];
        const Q = (p, col) => m.quad(s > 0 ? p : [p[1], p[0], p[3], p[2]], col);
        Q([lo0, lo1, m1, m0], c); Q([m0, m1, b, a], band);
      }
      m.quad([[-w0 * W, h0 * H * 0.8, z0 * L], [w0 * W, h0 * H * 0.8, z0 * L], [w1 * W, h1 * H * 0.8, z1 * L], [-w1 * W, h1 * H * 0.8, z1 * L]], '#b9a98a');
    }
    const [z0, w0, h0] = sec[0], H = L * 0.16;
    m.quad([[-w0 * W * 0.62, -0.3, z0 * L], [w0 * W * 0.62, -0.3, z0 * L], [w0 * W, h0 * H, z0 * L], [-w0 * W, h0 * H, z0 * L]], c);
    m.box(0, H * 0.5, L * 0.12, W * 0.62, L * 0.2, L * 0.2, c, { win: [2, 1, 1000 + r.i(0, 99)], top: band });
    m.beam(0, H, -L * 0.1, 0, L * 0.55, -L * 0.1, 0.09, 0.09, '#d8d8d0'); m.beam(0, L * 0.5, -L * 0.1, 0, H * 1.1, L * 0.42, 0.04, 0.04, '#8b8f92');
    m.glow(0, L * 0.56, -L * 0.1, 2.4, '#fff0c0');
  };

  /* ───────── 人 ───────── */
  P.person = (k, o) => {
    o = o || {};
    const { m, r } = k;
    const kid = o.kid || false, H = kid ? r.r(1.0, 1.25) : r.r(1.52, 1.76), q = H / 1.65;
    const coat = o.coat || r.pick(COAT), pants = r.pick(['#33363f', '#4a4f63', '#6b5a48', '#2a2a30', '#8a8478']), skin = r.pick(SKIN);
    const hair = o.old ? '#b9b6b0' : r.pick(['#241d1b', '#2f2622', '#3d2c22']);
    const skirt = !kid && r.chance(0.35);
    m.fx(KIND.PLAIN);
    for (const s of [-1, 1]) { m.box(s * 0.085 * q, 0.06, 0, 0.12 * q, 0.7 * q, 0.14 * q, skirt ? skin : pants); m.box(s * 0.085 * q, 0, 0.03, 0.13 * q, 0.08, 0.24 * q, '#2a2624'); }
    if (skirt) m.cyl(0, 0.38 * q, 0, 0.23 * q, 0.15 * q, 0.42 * q, 8, shade(coat, 0.75), { open: true });
    m.cyl(0, 0.7 * q, 0, 0.19 * q, 0.15 * q, 0.62 * q, 8, coat, { bottom: shade(coat, 0.75) });
    for (const s of [-1, 1]) m.beam(s * 0.19 * q, 1.26 * q, 0, s * 0.25 * q, 0.78 * q, 0.05, 0.09 * q, 0.1 * q, shade(coat, 0.9));
    const hy = 1.5 * q, hr = (kid ? 0.165 : 0.135) * (kid ? 1 : q) + 0.012;
    m.blob(0, hy, 0, hr, hr * 1.12, hr, skin, 3, { fine: true, smooth: true, jag: 0, top: skin, low: shade(skin, 0.86) });
    m.blob(0, hy + hr * 0.24, -hr * 0.14, hr * 1.1, hr * 1.0, hr * 1.08, hair, 4, { fine: true, smooth: true, jag: 0.03, low: hair });
    if (kid) { m.cyl(0, hy + hr * 0.5, 0, hr * 1.15, hr * 0.8, hr * 0.55, 9, '#f5c62f'); m.cyl(0, hy + hr * 0.46, 0, hr * 1.7, hr * 1.55, 0.03, 10, '#f5c62f'); m.box(0, 0.78 * q, -0.2 * q, 0.3 * q, 0.38 * q, 0.16, r.pick(['#c93a2b', '#26242b', '#8a5fb0'])); }
    else if (r.chance(0.5)) m.box(0.3 * q, 0.6 * q, 0.03, 0.1, 0.3 * q, 0.34 * q, r.pick(['#5b3b28', '#26242b', '#c9a26a', '#4c7f94']));
    if (o.umbrella) {
      const uc = r.pick(['#c93a2b', '#1f8fa6', '#f0c23a', '#26242b', '#8fc0d6', '#7a5a8a']);
      m.beam(0.2, 1.0 * q, 0.05, 0.12, 2.15, 0, 0.03, 0.03, '#d8d8d4');
      m.cyl(0.12, 1.92, 0, 0.62, 0.04, 0.3, 8, uc, { bottom: shade(uc, 0.8), open: true }); m.cyl(0.12, 1.915, 0, 0.04, 0.62, 0.02, 8, shade(uc, 0.5), { open: true });
    }
  };

  /* ───────── 風景の主役 ───────── */
  P.torii = (k, q) => {
    const m = k.m, c = '#cf3f2a';
    m.fx(KIND.PLAIN);
    for (const s of [-1, 1]) { m.cyl(s * 1.7 * q, -1.5, 0, 0.2 * q, 0.17 * q, 4.6 * q + 1.5, 8, c, { open: true }); m.cyl(s * 1.7 * q, -1.5, 0, 0.27 * q, 0.27 * q, 0.4 * q + 1.5, 8, '#26242b'); }
    m.box(0, 3.6 * q, 0, 4.3 * q, 0.3 * q, 0.24 * q, c); m.box(0, 4.5 * q, 0, 5.2 * q, 0.34 * q, 0.38 * q, c); m.box(0, 4.8 * q, 0, 5.6 * q, 0.2 * q, 0.5 * q, '#26242b'); m.box(0, 3.85 * q, 0, 0.3 * q, 0.7 * q, 0.16 * q, c);
  };
  P.shrine = (k) => {
    const m = k.m;
    m.fx(KIND.PLAIN); m.box(0, -0.8, 0, 5.4, 1.4, 4.8, '#9b968b'); m.fx(KIND.WOOD); m.box(0, 0.6, 0, 3.8, 2.5, 3.4, '#8a5a3a'); m.fx(KIND.PLAIN);
    m.box(0, 0.9, 1.75, 1.6, 1.9, 0.1, '#e9dfc6'); m.gable(0, 3.1, 0, 4.4, 2.1, 4.6, '#4a5a52', { eave: 1.0, wall: '#8a5a3a' }); m.beam(-1.6, 2.7, 2.3, 1.6, 2.7, 2.3, 0.2, 0.2, '#e6d6a2');
  };
  P.scarecrow = (k) => {
    const { m, r } = k;
    m.fx(KIND.SWAY, 0.02, 1);
    m.beam(0, 0, 0, 0, 1.9, 0, 0.07, 0.07, '#8a6a45'); m.beam(-0.8, 1.35, 0, 0.8, 1.35, 0, 0.07, 0.07, '#8a6a45');
    const c = r.pick(['#4a6fa5', '#b8433a', '#8a7a3a']);
    m.cyl(0, 0.75, 0, 0.36, 0.2, 0.7, 7, c); for (const s of [-1, 1]) m.box(s * 0.5, 1.1, 0, 0.55, 0.36, 0.16, shade(c, 0.9));
    m.blob(0, 1.7, 0, 0.2, 0.22, 0.2, '#ecdcb8', 2, { fine: true, jag: 0.05 }); m.cyl(0, 1.82, 0, 0.44, 0.03, 0.28, 9, '#d8b46a', { bottom: '#b8924a' });
    m.fx(KIND.PLAIN);
  };
  P.greenhouse = (k, L) => {
    const m = k.m, n = 8, R = 2.6;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (i / n), b = Math.PI * ((i + 1) / n), p = (t) => [Math.cos(t) * R, Math.sin(t) * R * 0.95];
      const [x0, y0] = p(a), [x1, y1] = p(b);
      m.fx(KIND.GLASS, 0.5); m.quad([[x0, y0, L / 2], [x0, y0, -L / 2], [x1, y1, -L / 2], [x1, y1, L / 2]], '#dfeae6'); m.quad([[0, 0, L / 2], [x0, y0, L / 2], [x1, y1, L / 2], [0, 0, L / 2]], '#dfeae6'); m.quad([[0, 0, -L / 2], [x1, y1, -L / 2], [x0, y0, -L / 2], [0, 0, -L / 2]], '#dfeae6');
    }
    m.fx(KIND.PLAIN);
    for (let z = -L / 2; z <= L / 2 + 0.01; z += 3) for (let i = 0; i < n; i++) { const a = Math.PI * (i / n), b = Math.PI * ((i + 1) / n); m.beam(Math.cos(a) * (R + 0.03), Math.sin(a) * (R + 0.03) * 0.95, z, Math.cos(b) * (R + 0.03), Math.sin(b) * (R + 0.03) * 0.95, z, 0.06, 0.06, '#b9c0c0', [1, 1, 1, 1]); }
  };
  /** 黒鼻岬の灯台。フォーン色の丸屋根に、黒いたれ耳 */
  P.lighthouse = (k, h) => {
    const m = k.m, FA = '#e6b274', BL = '#352d31';
    m.fx(KIND.PLAIN);
    m.cyl(0, -3, 0, 4.4, 4.2, 3.8, 14, '#cfcabd'); m.box(-6.5, -0.5, 1, 7, 3.6, 5.6, '#f6f4ee', { win: [3, 1, 1007] }); m.hip(-6.5, 3.1, 1, 7, 1.5, 5.6, FA);
    const n = 5;
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, R = (t) => 3.1 - 1.15 * t; m.cyl(0, 0.8 + a * h, 0, R(a), R(b), h / n + 0.01, 16, i === 3 ? BL : i === 1 ? FA : '#fdf6e8', { open: true }); }
    const y = 0.8 + h;
    m.cyl(0, y, 0, 2.9, 2.9, 0.35, 16, '#e9e6dd', { bottom: '#b9b5aa' }); m.cyl(0, y - 0.7, 0, 1.95, 2.9, 0.7, 16, '#d3cfc4', { open: true });
    for (let i = 0; i < 12; i++) { const t = (i / 12) * 6.283; m.beam(Math.cos(t) * 2.75, y + 0.3, Math.sin(t) * 2.75, Math.cos(t) * 2.75, y + 1.3, Math.sin(t) * 2.75, 0.07, 0.07, '#ffffff'); const u = ((i + 1) / 12) * 6.283; m.beam(Math.cos(t) * 2.75, y + 1.3, Math.sin(t) * 2.75, Math.cos(u) * 2.75, y + 1.3, Math.sin(u) * 2.75, 0.06, 0.06, '#ffffff'); }
    m.fx(KIND.GLASS, 1.6); m.cyl(0, y + 0.35, 0, 1.55, 1.55, 2.5, 12, '#ffe9a8', { open: true }); m.fx(KIND.GLOW, 1.2); m.cyl(0, y + 0.6, 0, 0.5, 0.5, 1.9, 8, '#ffd766'); m.fx(KIND.PLAIN);
    for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283; m.beam(Math.cos(t) * 1.6, y + 0.35, Math.sin(t) * 1.6, Math.cos(t) * 1.6, y + 2.85, Math.sin(t) * 1.6, 0.1, 0.1, BL); }
    // 丸屋根が頭
    m.cyl(0, y + 2.8, 0, 2.1, 2.1, 0.25, 16, BL); for (const [r0, r1, q, d] of [[2.05, 1.9, 3.05, 0.55], [1.9, 1.35, 3.6, 0.55], [1.35, 0.3, 4.15, 0.4]]) m.cyl(0, y + q, 0, r0, r1, d, 16, FA); m.cyl(0, y + 4.5, 0, 0.14, 0.1, 0.7, 8, BL);
    // たれ耳。線路から見て左右に下がる
    for (const s of [-1, 1]) { m.blob(s * 1.95, y + 3.35, 0, 0.42, 0.98, 0.78, BL, 3, { fine: true, jag: 0 }); m.blob(s * 1.62, y + 3.95, 0, 0.6, 0.36, 0.66, BL, 4, { fine: true, jag: 0 }); }
    m.glow(0, y + 1.6, 0, 16, '#ffe08a', 0);
    P.sign(k, 'cape', -6.5, 1.9, 3.85, 3.4, 1.02);
  };
  /** ささみを干す台 */
  P.jerkyRack = (k) => {
    const { m, r } = k;
    m.fx(KIND.PLAIN);
    for (const x of [-1.6, 1.6]) { m.beam(x, 0, 0.5, x, 1.7, 0, 0.07, 0.07, '#8a6a45'); m.beam(x, 0, -0.5, x, 1.7, 0, 0.07, 0.07, '#8a6a45'); }
    for (const y of [1.0, 1.65]) { m.beam(-1.8, y, 0, 1.8, y, 0, 0.05, 0.05, '#8a6a45'); for (let i = 0; i < 9; i++) { const x = -1.6 + i * 0.4; m.quad([[x - 0.12, y - 0.36, 0.03], [x + 0.12, y - 0.36, 0.03], [x + 0.14, y - 0.04, 0.03], [x - 0.14, y - 0.04, 0.03]], r.pick(['#d8a06a', '#c4814a', '#e3b57f'])); m.quad([[x + 0.12, y - 0.36, -0.02], [x - 0.12, y - 0.36, -0.02], [x - 0.14, y - 0.04, -0.02], [x + 0.14, y - 0.04, -0.02]], '#b98a5a'); } }
  };
  P.parasol = (k) => {
    const { m, r } = k;
    const [a, b] = r.pick([['#f0883a', '#ffffff'], ['#1f8fa6', '#ffffff'], ['#e0473a', '#fff3d6'], ['#f5c62f', '#ffffff']]);
    m.fx(KIND.PLAIN); m.beam(0, -0.2, 0, 0.1, 2.1, 0, 0.05, 0.05, '#e9e6dd');
    for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.283, u = ((i + 1) / 8) * 6.283, R = 1.35; const A = [0.1, 2.25, 0], B = [0.1 + Math.cos(t) * R, 1.75, Math.sin(t) * R], C = [0.1 + Math.cos(u) * R, 1.75, Math.sin(u) * R]; m.quad([A, C, B, A], i % 2 ? a : b); m.quad([A, B, C, A], shade(i % 2 ? a : b, 0.55)); }
    m.box(0.9, 0.12, 0.4, 0.7, 0.1, 1.8, r.pick(['#ffffff', '#cfe8ee', '#ffd9b8']));
  };

  Object.assign(PG, { P, SEASON, CAR_COLORS: CAR, ROOFS: ROOF, WALLS: WALL });
  void mixc;
})();
