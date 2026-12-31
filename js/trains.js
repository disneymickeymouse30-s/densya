/*
 * trains.js  動くもの: 89 形電車、信号の灯り、手をふる子、シカ、カモメ
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const T = window.THREE, R = window.Rail;
  const { KIND, Mesher, rng, shade, P } = PG;

  const CAR = 18, BODY = 17.62, HW = 1.4, Y0 = 0.95, Y1 = 3.55;
  const DOOR_U = [150 / 1024, 0.5, 874 / 1024];

  /** 1 両。kind: 'front' 先頭(-z 向き)、'mid'、'rear' 最後尾 */
  function carGeometry(coat, kind) {
    const t = new Mesher().useUV(), W = '#ffffff', uv = coat.uv;
    t.at(0, 0, 0, 0); t.fx(0);
    const Q = (u, a, b) => [[u[0] + (u[2] - u[0]) * a, u[1]], [u[0] + (u[2] - u[0]) * b, u[1]], [u[0] + (u[2] - u[0]) * b, u[3]], [u[0] + (u[2] - u[0]) * a, u[3]]];
    const flat = (u) => { const x = (u[0] + u[2]) / 2, y = (u[1] + u[3]) / 2; return [[x, y], [x, y], [x, y], [x, y]]; };
    const roof = flat(uv.roof), dark = flat(uv.dark), body = flat(uv.body);
    const zf = -BODY / 2, zr = BODY / 2;
    const taperF = kind === 'front', taperR = kind === 'rear';
    // 1 両が 1 匹のパグ。最後尾だけは、顔のある側が頭になるように左右の絵を入れかえる
    const n = 12, sideR = taperR ? uv.side1 : uv.side0, sideL = taperR ? uv.side0 : uv.side1;
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, za = zf + BODY * a, zb = zf + BODY * b;
      t.quad([[HW, Y0, zb], [HW, Y0, za], [HW, Y1, za], [HW, Y1, zb]], W, Q(sideR, 1 - b, 1 - a));
      t.quad([[-HW, Y0, za], [-HW, Y0, zb], [-HW, Y1, zb], [-HW, Y1, za]], W, Q(sideL, a, b));
    }
    // 屋根
    const prof = [[HW, Y1], [HW * 0.93, Y1 + 0.17], [HW * 0.72, Y1 + 0.3], [0, Y1 + 0.38], [-HW * 0.72, Y1 + 0.3], [-HW * 0.93, Y1 + 0.17], [-HW, Y1]];
    for (let i = 0; i < 6; i++) { const [x0, y0] = prof[i], [x1, y1] = prof[i + 1]; t.quad([[x0, y0, zr], [x0, y0, zf], [x1, y1, zf], [x1, y1, zr]], i === 0 || i === 5 ? W : '#dfe2e4', i === 0 || i === 5 ? body : roof); }
    // 前面と連結面
    const face = (z, s, front) => {
      const cols = front ? [[-HW, 0.42], [-HW * 0.62, 0.06], [HW * 0.62, 0.06], [HW, 0.42]] : [[-HW, 0], [HW, 0]];
      const yb = front ? Y0 - 0.16 : Y0, yt = Y1 + 0.36;
      for (let i = 0; i < cols.length - 1; i++) {
        const [xa, da] = cols[i], [xb, db] = cols[i + 1];
        const A = [s * xa, yb, z + s * (0.42 - da)], B = [s * xb, yb, z + s * (0.42 - db)];
        const top = (p, x) => [p[0], yt - 0.3 * Math.pow(Math.abs(x) / HW, 4), p[2] - s * (front ? 0.12 : 0)];
        if (front) {
          const ua = (xa / HW) * 0.5 + 0.5, ub = (xb / HW) * 0.5 + 0.5;
          t.quad([A, B, top(B, xb), top(A, xa)], W, Q(uv.front, ua, ub));
        } else t.quad([[s * xa, yb, z], [s * xb, yb, z], [s * xb, yt - 0.3, z], [s * xa, yt - 0.3, z]], '#cfd2d4', body);
      }
      if (front) { // 前面と側面のすき間をふさぐ
        const zz = z + s * 0;
        for (const q of [-1, 1]) { const o = [[q * HW, Y0, zz], [q * HW, Y0, z + s * 0.0]]; void o; }
        t.quad([[-HW, Y1 + 0.02, z], [HW, Y1 + 0.02, z], [HW * 0.7, Y1 + 0.33, z + s * 0.24], [-HW * 0.7, Y1 + 0.33, z + s * 0.24]].map((p) => [s * p[0], p[1], p[2]]), W, body);
      } else { t.fx(0); for (const q of [-1, 1]) void q; boxUV(t, 0, Y0 + 0.05, z + s * 0.1, 1.25, 2.15, 0.34, '#ffffff', dark); }
    };
    face(zr, 1, taperR); face(zf, -1, taperF);
    // 床下
    boxUV(t, 0, Y0 - 0.12, 0, 2.5, 0.12, BODY - 0.1, '#8d9196', dark);
    const r = rng(kind.length * 7);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) boxUV(t, s * 0.92, 0.36, -3.4 + i * 1.7, 0.7, 0.52, r.r(0.9, 1.5), i % 2 ? '#c9ccd0' : '#9da1a6', dark);
    for (const z of [-6.2, 6.2]) {
      for (const s of [-1, 1]) {
        boxUV(t, s * 0.82, 0.42, z, 0.18, 0.3, 2.7, '#a7abb0', dark);
        for (const q of [-1.05, 1.05]) wheel(t, s * 0.62, 0.43, z + q, 0.43, s, dark, roof);
      }
      boxUV(t, 0, 0.5, z, 1.5, 0.24, 1.1, '#8d9196', dark);
    }
    if (taperF || taperR) { const z = taperF ? zf : zr, s = taperF ? -1 : 1; boxUV(t, 0, 0.34, z + s * 0.1, 2.3, 0.55, 0.3, '#c9ccd0', dark); boxUV(t, 0, 0.72, z + s * 0.5, 0.3, 0.26, 0.5, '#9da1a6', dark); }
    // 屋根の上
    for (const z of [-4.6, 4.2]) boxUV(t, 0, Y1 + 0.3, z, 1.7, 0.34, 3.4, '#ffffff', roof);
    if (kind === 'mid') {
      boxUV(t, 0, Y1 + 0.34, 0, 1.3, 0.16, 1.5, '#9aa0a4', roof);
      const L = (a, b) => { beamUV(t, a, b, 0.07, '#8d9499', roof); };
      for (const x of [-0.5, 0.5]) { L([x, Y1 + 0.5, 0.6], [x * 0.7, Y1 + 1.02, -0.72]); L([x * 0.7, Y1 + 1.02, -0.72], [x * 0.8, 5.08, 0.3]); }
      L([-0.86, 5.1, 0.3], [0.86, 5.1, 0.3]); L([-0.86, 5.1, 0.02], [0.86, 5.1, 0.02]);
    }
    return t.build();
  }
  function boxUV(t, x, y, z, w, h, d, col, uv) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h, lo = shade(col, 0.7);
    t.quad([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], [lo, lo, PG.rgb(col), PG.rgb(col)], uv); t.quad([[x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]], [lo, lo, PG.rgb(col), PG.rgb(col)], uv);
    t.quad([[x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]], [lo, lo, PG.rgb(col), PG.rgb(col)], uv); t.quad([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], [lo, lo, PG.rgb(col), PG.rgb(col)], uv);
    t.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], col, uv);
  }
  function beamUV(t, a, b, w, col, uv) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, h = w / 2;
    const ax = Math.abs(d[0] / l) > 0.9 ? [0, 0, 1] : [1, 0, 0];
    const up = [ax[1] * d[2] - ax[2] * d[1], ax[2] * d[0] - ax[0] * d[2], ax[0] * d[1] - ax[1] * d[0]].map((v) => v / l);
    const p = (o, s, q) => [o[0] + ax[0] * h * s + up[0] * h * q, o[1] + ax[1] * h * s + up[1] * h * q, o[2] + ax[2] * h * s + up[2] * h * q];
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [s, q] = c[i], [s2, q2] = c[(i + 1) % 4]; const f = [p(a, s, q), p(b, s, q), p(b, s2, q2), p(a, s2, q2)]; t.quad(f, col, uv); t.quad([f[1], f[0], f[3], f[2]], col, uv); }
  }
  function wheel(t, x, y, z, r, s, dark, rim) {
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, A = [Math.cos(a) * r, Math.sin(a) * r], B = [Math.cos(b) * r, Math.sin(b) * r], xo = x + s * 0.07, xi = x - s * 0.07;
      const f = [[xo, y, z], [xo, y + A[1], z - s * A[0]], [xo, y + B[1], z - s * B[0]], [xo, y, z]];
      t.quad(f, '#b9bdc1', rim);
      const g = [[xo, y + A[1], z - s * A[0]], [xi, y + A[1], z - s * A[0]], [xi, y + B[1], z - s * B[0]], [xo, y + B[1], z - s * B[0]]]; t.quad(g, '#8d9196', dark);
    }
  }
  /** 前照灯・尾灯 */
  function lampGeometry(end, red) {
    const m = new Mesher(), z = end * (BODY / 2 + 0.44), y = Y0 - 0.16 + 3.12 * (1 - 116 / 170);
    m.at(0, 0, 0, 0); m.fx(KIND.GLOW, red ? 1.5 : 1.7);
    for (const s of [-1, 1]) {
      const x = s * HW * 0.647, c = red ? '#ff2a1c' : '#fff4d2', q = red ? 0.075 : 0.155, yy = red ? y - 0.3 : y, n = 10;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283; const A = [x + Math.cos(a) * q, yy + Math.sin(a) * q, z], B = [x + Math.cos(b) * q, yy + Math.sin(b) * q, z], C = [x, yy, z]; m.quad(end > 0 ? [C, A, B, C] : [C, B, A, C], c); }
      m.glow(x, yy, z + end * 0.1, red ? 1.3 : 4.2, red ? '#ff3a28' : '#ffe9b8', 1);
    }
    return m;
  }
  /** 開いた扉の中。横幅を uDoor で広げる */
  function doorGeometry() {
    const m = new Mesher(), bd = [];
    m.at(0, 0, 0, 0);
    const zr = BODY / 2, w = 0.64, x = HW + 0.014;
    for (const s of [1, -1]) for (const u of DOOR_U) {
      const zc = zr - u * BODY, X = s * x;
      const q = (y0, y1, c0, c1, k) => {
        m.fx(k ? KIND.GLOW : KIND.GLOW, 0.42);
        const f = [[X, y0, zc + s * w], [X, y0, zc - s * w], [X, y1, zc - s * w], [X, y1, zc + s * w]], n0 = m.n;
        m.quad(f, [PG.rgb(c0), PG.rgb(c0), PG.rgb(c1), PG.rgb(c1)]);
        for (let i = n0; i < m.n; i++) bd.push(zc, s);
      };
      q(1.05, 1.35, '#8c7a62', '#c9b48e'); q(1.35, 1.9, '#d8c49a', '#efe0ba'); q(1.9, 2.72, '#8fb0b8', '#cfe2e2'); q(2.72, 3.16, '#f3e8cc', '#fff8e4');
    }
    const g = m.build();
    g.setAttribute('bd', new T.BufferAttribute(new Float32Array(bd), 2));
    return g;
  }

  const coats = {};
  class TrainModel {
    /** o = {own: 自分の列車か} */
    constructor(name, sc, aniso, o) {
      const U = sc.U;
      const coat = coats[name] || (coats[name] = PG.makeCoat(name, aniso));
      this.o = o || {};
      this.group = new T.Group(); this.cars = []; this.uDoor = { value: new T.Vector2(0, 0) };
      const mat = PG.makeMaterial(U, { map: coat.tex, key: 't' });
      this.mats = [mat];
      const geo = coat.geo || (coat.geo = { front: carGeometry(coat, 'front'), mid: carGeometry(coat, 'mid'), rear: carGeometry(coat, 'rear') });
      const doorMat = this.o.own ? PG.makeMaterial(U, { key: 'd', extra: { uDoor: this.uDoor }, vhead: 'attribute vec2 bd; uniform vec2 uDoor;', vmain: 'float dO = bd.y > 0. ? uDoor.x : uDoor.y; transformed.z = mix(bd.x, transformed.z, dO); if (dO < .01) transformed = vec3(0., 1.5, 0.);' }) : null;
      if (doorMat) this.mats.push(doorMat);
      const lm = (m) => { const g = new T.Group(); g.add(new T.Mesh(m.build(), sc.mat)); g.add(PG.glowPoints(m.glows, sc.glowMat)); return g; };
      ['front', 'mid', 'rear'].forEach((k) => {
        const c = new T.Group(), b = new T.Mesh(geo[k], mat);
        b.castShadow = b.receiveShadow = true; c.add(b);
        if (doorMat) c.add(new T.Mesh(doorGeometry(), doorMat));
        if (k === 'front') { this.head = lm(lampGeometry(-1, false)); c.add(this.head); }
        if (k === 'rear') { this.tail = lm(lampGeometry(1, true)); c.add(this.tail); }
        this.cars.push(c); this.group.add(c);
      });
      this.p = {}; this.q = {};
    }
    /** 先頭が x にいる。dir の向きに走る */
    place(line, dir, x, roll) {
      const S = (v) => (dir > 0 ? v : R.LEN - v), d = -dir * 1.9;
      this.x = x;
      this.cars.forEach((c, i) => {
        const xc = x - CAR * (i + 0.5), a = line.pose(S(xc + 6.2), d, 0, this.p), ax = a.x, ay = a.y, az = a.z, b = line.pose(S(xc - 6.2), d, 0, this.q);
        c.position.set((ax + b.x) / 2, (ay + b.y) / 2, (az + b.z) / 2);
        const dx = ax - b.x, dy = ay - b.y, dz = az - b.z, h = Math.hypot(dx, dz);
        c.rotation.order = 'YXZ';
        c.rotation.y = Math.atan2(-dx, -dz);
        c.rotation.x = Math.atan2(dy, h);
        c.rotation.z = -dir * line.cant(S(xc)) * 0.8 + (roll || 0) * Math.sin(x * 0.05 + i * 2) * 0.006;
      });
    }
    doors(l, r) { this.uDoor.value.set(r, l); }
    dispose() { this.mats.forEach((m) => m.dispose()); this.group.traverse((o) => { if (o.isPoints) o.geometry.dispose(); }); }
  }

  /* ───────── 信号の灯り ───────── */
  // 上から 黄・赤・黄・緑。警戒は黄 2 つ、減速は黄と緑
  const LIT = { R: [2], YY: [3, 1], Y: [1], YG: [3, 0], G: [0] };
  const LC = { 0: [0.25, 1, 0.55], 1: [1, 0.72, 0.12], 2: [1, 0.16, 0.1], 3: [1, 0.72, 0.12] };
  class Lamps {
    constructor(line, path, dir, U) {
      const sig = path.signals, n = sig.length * 2;
      this.sig = sig; this.pos = [];
      const p = new Float32Array(n * 3), col = new Float32Array(n * 3);
      this.base = sig.map((g) => {
        const s = path.s(g.x), tun = line.inTunnel(s), o = line.pose(s, -dir * (tun ? 4.05 : 4.85), 0), psi = o.psi + (dir > 0 ? 0 : Math.PI);
        // 手前(+z)へ 0.05 出す
        return [o.x - Math.sin(psi) * 0.05, o.y + PG.SIGNAL_Y + 0.2, o.z + Math.cos(psi) * 0.05, psi];
      });
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('col', new T.BufferAttribute(col, 3));
      const nr = new Float32Array(n * 2); this.base.forEach((b, i) => { for (let k = 0; k < 2; k++) { nr[(i * 2 + k) * 2] = -Math.sin(b[3]); nr[(i * 2 + k) * 2 + 1] = Math.cos(b[3]); } });
      g.setAttribute('nr', new T.BufferAttribute(nr, 2));
      this.geo = g; this.dir = dir;
      this.mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.NormalBlending, uniforms: Object.assign({ uScale: { value: 600 }, uFar: { value: 1200 } }, U),
        vertexShader: 'attribute vec3 col; attribute vec2 nr; uniform float uScale, uFar; varying vec3 vC; varying float vS; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; float d = max(-p.z, .5); float px = .30 * uScale / d; vS = max(px * 3.2, 7.5); gl_PointSize = vS; vC = col; vS = clamp(px * 1.05, 3.1, 1e4) / vS; gl_Position.z -= .0004 * gl_Position.w; vec2 tc = cameraPosition.xz - position.xz; if (col.r + col.g < .1 || dot(tc, nr) < 0. || d > uFar) gl_Position = vec4(2., 2., 2., 1.); }',
        fragmentShader: 'varying vec3 vC; varying float vS; void main(){ float r = length(gl_PointCoord - .5) * 2.; float core = smoothstep(vS, vS * .8, r); float halo = pow(max(0., 1. - r), 2.) * .55; vec3 c = mix(vC, vec3(1.), .55 * smoothstep(vS * .9, 0., r)); gl_FragColor = vec4(c, max(core, halo)); }',
      });
      this.obj = new T.Points(g, this.mat); this.obj.frustumCulled = false; this.obj.renderOrder = 6;
      this.last = '';
    }
    update() {
      const key = this.sig.map((g) => g.aspect).join('');
      if (key === this.last) return;
      this.last = key;
      const p = this.geo.attributes.position.array, c = this.geo.attributes.col.array;
      this.sig.forEach((g, i) => {
        const L = LIT[g.aspect], b = this.base[i];
        for (let k = 0; k < 2; k++) {
          const j = (i * 2 + k) * 3;
          if (k >= L.length) { p[j] = p[j + 1] = p[j + 2] = 0; c[j] = c[j + 1] = c[j + 2] = 0; continue; }
          p[j] = b[0]; p[j + 1] = b[1] + L[k] * 0.36; p[j + 2] = b[2]; const q = LC[L[k]]; c[j] = q[0]; c[j + 1] = q[1]; c[j + 2] = q[2];
        }
      });
      this.geo.attributes.position.needsUpdate = this.geo.attributes.col.needsUpdate = true;
    }
    dispose() { this.geo.dispose(); this.mat.dispose(); }
  }

  /* ───────── 手をふる子とシカ ───────── */
  function kit(sc, seed) { const k = new PG.Kit(sc, seed); k.m.at(0, 0, 0, 0); k.t.at(0, 0, 0, 0); return k; }
  class Kid {
    constructor(sc) {
      this.group = new T.Group();
      const k = kit(sc, 77); k.m.at(0, 0, 0, 0); P.person(k, { kid: true, coat: '#f0883a' }); k.m.at(0.6, 0, 0.2, 0.3); P.person(k, { coat: '#4c7f94' });
      this.group.add(new T.Mesh(k.m.build(), sc.mat));
      const a = kit(sc, 78); a.m.beam(0, 0, 0, 0, 0.46, 0, 0.075, 0.075, '#f0883a'); a.m.blob(0, 0.5, 0, 0.06, 0.07, 0.06, '#f3cfae', 2, { fine: true, jag: 0 });
      this.arm = new T.Mesh(a.m.build(), sc.mat); this.arm.position.set(0.15, 0.88, 0.02); this.group.add(this.arm);
      this.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    }
    update(th, time) { const h = th.state === 'happy'; this.arm.rotation.z = -0.25 + Math.sin(time * (h ? 14 : 7)) * (h ? 0.75 : 0.5); this.group.children[0].position.y = h ? Math.abs(Math.sin(time * 9)) * 0.16 : 0; this.arm.position.y = 0.88 + this.group.children[0].position.y; }
  }
  class Deer {
    constructor(sc) {
      this.group = new T.Group(); this.legs = [];
      const k = kit(sc, 5), m = k.m, c = '#9c6b42', w = '#efe2cc';
      m.fx(KIND.PLAIN);
      m.blob(0, 1.02, 0.02, 0.27, 0.3, 0.62, c, 3, { fine: true, smooth: true, jag: 0.03, low: shade(c, 0.75) });
      m.beam(0, 1.12, -0.46, 0, 1.62, -0.74, 0.2, 0.22, c); m.blob(0, 1.72, -0.86, 0.12, 0.13, 0.22, c, 4, { fine: true, smooth: true, jag: 0 }); m.blob(0, 1.68, -1.05, 0.07, 0.07, 0.08, '#3a2a1e', 4, { fine: true, smooth: true, jag: 0 });
      for (const s of [-1, 1]) { m.cyl(s * 0.13, 1.8, -0.76, 0.06, 0.01, 0.2, 5, c); m.beam(s * 0.06, 1.82, -0.78, s * 0.2, 2.16, -0.7, 0.035, 0.035, '#d8c3a0'); m.beam(s * 0.2, 2.16, -0.7, s * 0.16, 2.36, -0.84, 0.03, 0.03, '#d8c3a0'); m.beam(s * 0.15, 2.04, -0.74, s * 0.24, 2.12, -0.9, 0.03, 0.03, '#d8c3a0'); }
      m.blob(0, 1.06, 0.62, 0.13, 0.15, 0.1, w, 2, { fine: true, smooth: true, jag: 0 });
      for (const [x, z] of [[-0.12, 0.2], [0.12, 0.05], [-0.1, -0.15], [0.14, 0.34]]) m.blob(x * 1.5, 1.22, z, 0.045, 0.03, 0.045, w, 1);
      m.fx(KIND.NIGHT, 3); for (const s of [-1, 1]) m.blob(s * 0.115, 1.765, -0.93, 0.03, 0.03, 0.03, '#ffe08a', 6, { jag: 0 }); // 夜は目が光る
      this.body = new T.Mesh(m.build(), sc.mat); this.group.add(this.body); this.group.scale.setScalar(1.3);
      for (const [x, z] of [[-0.15, -0.4], [0.15, -0.4], [-0.15, 0.42], [0.15, 0.42]]) { const l = new Mesher(); l.at(0, 0, 0, 0); l.fx(KIND.PLAIN); l.beam(0, 0, 0, 0, -0.84, 0, 0.085, 0.1, shade(c, 0.86)); l.box(0, -0.92, 0, 0.09, 0.1, 0.12, '#3a2a1e'); const q = new T.Mesh(l.build(), sc.mat); q.position.set(x, 0.92, z); this.legs.push(q); this.group.add(q); }
      this.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    }
    update(th, time) {
      const run = th.state === 'flee', t = run ? th.t : 0;
      this.legs.forEach((l, i) => { l.rotation.x = run ? Math.sin(time * 15 + (i < 2 ? 0 : 2.4) + (i % 2) * 0.5) * 0.85 : 0; });
      this.body.position.y = run ? Math.abs(Math.sin(time * 7.5)) * 0.22 : Math.sin(time * 1.4) * 0.01;
      return t;
    }
  }
  /** カモメ。海の上をゆっくり回る */
  class Gulls {
    constructor(n) {
      const p = [], a = [], r = rng(12);
      for (let i = 0; i < n; i++) {
        const o = [r.r(-60, 60), r.r(9, 26), r.r(-60, 60), r() * 6.28, r.r(12, 30), r.r(0.7, 1.2)];
        for (const s of [-1, 1]) for (const [x, y, z] of [[0, 0, -0.32], [0, 0, 0.3], [s * 1.0, 1, 0.12]]) { p.push(x, y, z); a.push(...o); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
      const ib = new T.InterleavedBuffer(new Float32Array(a), 6); g.setAttribute('o', new T.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('q', new T.InterleavedBufferAttribute(ib, 3, 3));
      this.mat = new T.ShaderMaterial({
        side: T.DoubleSide, uniforms: { uTime: { value: 0 }, uC: { value: new T.Vector3(1, 1, 1) } },
        vertexShader: 'attribute vec3 o, q; uniform float uTime; varying float vS; void main(){ float t = uTime * .22 * q.z + q.x; vec3 c = o + vec3(cos(t) * q.y, sin(t * 1.7) * 1.5, sin(t) * q.y); float f = sin(uTime * 6. * q.z + q.x * 3.) * smoothstep(-.3, .6, sin(uTime * .7 + q.x)); vec3 p = position; p.y *= f * .5 + .12; float a = -t; p = vec3(p.x * cos(a) - p.z * sin(a), p.y, p.x * sin(a) + p.z * cos(a)); vS = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(c + p, 1.); }',
        fragmentShader: 'varying float vS; uniform vec3 uC; void main(){ gl_FragColor = vec4(mix(uC, uC * .55, smoothstep(.55, .9, vS)), 1.); }',
      });
      this.obj = new T.Mesh(g, this.mat); this.obj.frustumCulled = false;
    }
  }

  Object.assign(PG, { TrainModel, Lamps, Kid, Deer, Gulls, CAR_LEN: CAR });
})();
