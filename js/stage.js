/*
 * stage.js  舞台: 描画、光、カメラ、景色の先読み、天気、ほかの列車
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const T = window.THREE, R = window.Rail;
  const { clamp, lerp } = R;
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const CH = PG.CH;

  const TIERS = [
    { name: '軽い', dpr: 1, shadow: 0, ahead: 900, back: 160, dens: 0.35, sky: 2048, parts: 0.4 },
    { name: 'ふつう', dpr: 1.5, shadow: 1024, ahead: 1150, back: 240, dens: 0.7, sky: 4096, parts: 0.7 },
    { name: 'きれい', dpr: 2, shadow: 2048, ahead: 1400, back: 320, dens: 1, sky: 4096, parts: 1 },
  ];

  /* ───────── 花びら・落ち葉・雪・雨 ───────── */
  class Drift {
    constructor(kind, U, k) {
      const r = PG.rng(3), rain = kind === 'rain', n = Math.round({ rain: 2600, snow: 2400, petal: 420, leaf: 240 }[kind] * k);
      this.kind = kind;
      this.size = { rain: [34, 16, 34], snow: [44, 20, 44], petal: [56, 14, 56], leaf: [60, 16, 60] }[kind];
      const p = [], q = [];
      for (let i = 0; i < n; i++) { const a = [r(), r(), r()], b = [r(), r(), r()]; for (let e = 0; e < (rain ? 2 : 1); e++) { p.push(...a); q.push(e, b[0], b[1], b[2]); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('q', new T.BufferAttribute(new Float32Array(q), 4));
      const C = { rain: ['#c9d6dd', '#e8f0f4'], snow: ['#ffffff', '#eef3ff'], petal: ['#fbc9d8', '#fff0f4'], leaf: ['#e0772a', '#e8b437'] }[kind];
      this.u = Object.assign({ uSize: { value: new T.Vector3(...this.size) }, uVel: { value: new T.Vector3() }, uShow: { value: 1 }, uScale: { value: 600 }, uC0: { value: PG.v3(C[0]) }, uC1: { value: PG.v3(C[1]) } }, U);
      const fall = { rain: 9, snow: 1.25, petal: 0.75, leaf: 1.0 }[kind], wind = { rain: 1.6, snow: 1.1, petal: 1.3, leaf: 1.5 }[kind];
      this.mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: this.u,
        vertexShader: `attribute vec4 q; uniform vec3 uSize, uVel, uC0, uC1; uniform float uTime, uShow, uScale; varying vec4 vC; varying float vR;
          void main(){
            vec3 v = vec3(${wind.toFixed(2)}, -${fall.toFixed(2)} * (.75 + .5 * q.y), ${(wind * 0.4).toFixed(2)});
            vec3 p = position * uSize + v * uTime;
            ${rain ? '' : 'p += vec3(sin(uTime * (1. + q.z) + q.w * 6.3), sin(uTime * 1.7 + q.y * 9.) * .5, cos(uTime * (.8 + q.y) + q.z * 6.3)) * .55;'}
            p = mod(p - cameraPosition, uSize) - uSize * .5 + cameraPosition;
            ${rain ? 'vec3 rel = v - uVel; p += rel * q.x * .026;' : ''}
            vec4 e = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * e; float d = -e.z;
            float fade = smoothstep(uSize.x * .5, uSize.x * .3, length(p - cameraPosition)) * smoothstep(.5, 2.2, d) * uShow;
            vC = vec4(mix(uC0, uC1, q.w), fade * ${rain ? '(.16 + .2 * (1. - q.x))' : kind === 'snow' ? '.92' : '1.'});
            vR = q.z * 6.28 + uTime * (1.5 + q.y * 3.);
            ${rain ? '' : `gl_PointSize = clamp(${{ snow: 0.075, petal: 0.085, leaf: 0.17 }[kind]} * (.6 + q.y * .8) * uScale / max(d, .3), 1.2, 44.);`}
          }`,
        fragmentShader: rain ? 'varying vec4 vC; void main(){ gl_FragColor = vC; }'
          : kind === 'snow' ? 'uniform float uNight; varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb * (1. - uNight * .25), vC.a * smoothstep(1., .35, r)); }'
            : 'uniform float uNight; varying vec4 vC; varying float vR; void main(){ vec2 p = (gl_PointCoord - .5) * 2.; float c = cos(vR), s = sin(vR); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c); p.y /= .35 + .5 * abs(sin(vR * .7)); float r = length(p); if (r > 1. || vC.a < .1) discard; gl_FragColor = vec4(vC.rgb * (1. - uNight * .5) * (.86 + .2 * p.x), vC.a); }',
      });
      this.obj = rain ? new T.LineSegments(g, this.mat) : new T.Points(g, this.mat);
      this.obj.frustumCulled = false; this.obj.renderOrder = 8;
    }
    dispose() { this.obj.geometry.dispose(); this.mat.dispose(); }
  }

  class Stage {
    constructor(canvas, o) {
      o = o || {};
      const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }));
      r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NoToneMapping;
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
      r.setClearColor(0xcfe0ea, 1);
      this.canvas = canvas;
      this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
      this.auto = true; this.scale = 1; this.ema = 16; this.slow = 0; this.fast = 0;
      this.setTier(o.tier === undefined ? 2 : o.tier);
      this.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
      this.line = new R.Line();
      this.U = PG.makeUniforms();
      this.scene = new T.Scene();
      this.cam = new T.PerspectiveCamera(50, 1, 0.4, 6000);
      this.sky = new PG.Sky(r, this.U);
      this.scene.add(this.sky.mesh, this.sky.water, this.sky.land);
      { const a = this.line.pose(PG.RIVER[0], 0, 0), b = this.line.pose(PG.RIVER[1], 0, 0), l = Math.hypot(b.x - a.x, b.z - a.z), u = this.sky.land.material.uniforms; u.uRiv.value.set((a.x + b.x) / 2, (a.z + b.z) / 2, (b.x - a.x) / l, (b.z - a.z) / l); u.uRivW.value = l / 2; }
      this.hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1);
      this.sun = new T.DirectionalLight(0xffffff, 1);
      this.scene.add(this.hemi, this.sun, this.sun.target);
      this.chunks = new Map(); this.jobs = new Map();
      this.time = 0; this.glare = 0; this.inTun = 0; this.view = 'cab'; this.motion = 1;
      this.shake = { y: 0, vy: 0, r: 0, p: 0 };
      this.track = null; this.w = 2; this.h = 2;
      this.tmp = {}; this.v = new T.Vector3(); this.look = new T.Vector3();
      this.calls = 0;
    }
    setTier(i) {
      this.tier = clamp(i, 0, 2); const t = (this.Q = TIERS[this.tier]);
      if (this.sun) this.setupShadow();
      void t;
    }
    setupShadow() {
      const n = this.Q.shadow, s = this.sun;
      s.castShadow = !!n;
      if (!n) return;
      if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; }
      s.shadow.mapSize.set(n, n);
      const c = s.shadow.camera, w = (this.shadowW = 62);
      c.left = -w; c.right = w; c.top = w; c.bottom = -w; c.near = 1; c.far = 460; c.updateProjectionMatrix();
      s.shadow.bias = -0.0007; s.shadow.normalBias = ((2 * w) / n) * 2.7; s.shadow.radius = 2; s.shadow.intensity = 1;
    }
    resize(w, h) {
      this.w = Math.max(2, w); this.h = Math.max(2, h);
      this.r.setPixelRatio(Math.min(this.maxDpr, this.Q.dpr) * this.scale);
      this.r.setSize(this.w, this.h, false);
      this.cam.aspect = this.w / this.h;
      this.fov();
    }
    fov(want) {
      if (want) this.want = want;
      const a = this.cam.aspect, h = (this.want || 50) * Math.PI / 180;
      let v = 2 * Math.atan(Math.tan(h / 2) / a);
      v = clamp(v, 0.7, 1.12);
      this.cam.fov = (v * 180) / Math.PI;
      // 画面の中心を右や下へずらす(看板や札を避けるため)
      if (this.shift || this.dropNow) this.cam.setViewOffset(this.w, this.h, -(this.shift || 0) * this.w, -(this.dropNow || 0) * this.h, this.w, this.h); else this.cam.clearViewOffset();
      this.cam.updateProjectionMatrix();
      this.pscale = (this.h * this.r.getPixelRatio()) / (2 * Math.tan(v / 2));
    }

    /* ───────── 便の用意 ───────── */
    async load(run, x0, progress) {
      this.unload();
      const token = (this.token = {}); this.loading = true;
      this.run = run; this.dir = run.dir;
      if (!this.signs) this.signs = PG.makeSigns(this.aniso);
      const s0 = run.dir > 0 ? x0 : R.LEN - x0;
      const p = this.sky.set(run.sky, Math.min(this.Q.sky, this.r.capabilities.maxTextureSize), run.sky === 'noon' ? 2 : 1, s0 > 7600);
      const U = this.U;
      U.uSnow.value = run.weather === 'snow' ? 1 : 0; U.uWet.value = run.weather === 'rain' ? 1 : 0; U.uWind.value = run.weather === 'rain' ? 1.8 : 1;
      this.sun.color.set(p.sun); this.sun.intensity = p.sunI; this.hemi.color.set(p.sky); this.hemi.groundColor.set(p.ground); this.hemi.intensity = p.hemi; this.P0 = p;
      this.setupShadow();
      this.sc = new PG.Scenery(this.line, U, { season: run.season, weather: run.weather, night: p.night, dir: run.dir, signs: this.signs, density: this.Q.dens });
      const g = this.sc.S.grass[0]; this.sky.land.material.uniforms.uCol.value = PG.v3(g).lerp(PG.v3('#a8a596'), 0.3);
      this.own = new PG.TrainModel('fawn', this.sc, this.aniso, { own: true });
      this.other = [new PG.TrainModel('apricot', this.sc, this.aniso), new PG.TrainModel('black', this.sc, this.aniso)];
      this.lead = new PG.TrainModel('silver', this.sc, this.aniso);
      this.lead.head.visible = false; for (const t of this.other) t.tail.visible = true;
      for (const t of [this.own, this.lead, ...this.other]) { this.scene.add(t.group); t.group.visible = false; }
      this.path = new R.Path(this.line, run.dir, 85); this.pathB = new R.Path(this.line, -run.dir, 85);
      this.lampsB = new PG.Lamps(this.line, this.pathB, -run.dir, U); this.lampsB.update(); this.scene.add(this.lampsB.obj);
      this.lamps = null;
      this.drift = null;
      const dk = run.weather === 'rain' ? 'rain' : run.weather === 'snow' ? 'snow' : run.season === 'spring' ? 'petal' : run.season === 'autumn' ? 'leaf' : null;
      if (dk) { this.drift = new Drift(dk, U, this.Q.parts); this.scene.add(this.drift.obj); }
      this.gulls = new PG.Gulls(10); this.scene.add(this.gulls.obj); this.gulls.obj.visible = false;
      const wc = p.night > 0.8 ? 0.25 : p.night > 0.4 ? 0.7 : 1; this.gulls.mat.uniforms.uC.value.set(wc, wc, wc);
      this.kid = new PG.Kid(this.sc); this.deer = new PG.Deer(this.sc);
      this.scene.add(this.kid.group, this.deer.group); this.kid.group.visible = this.deer.group.visible = false;
      this.beam = null;
      if (p.night > 0.4) this.makeBeam(p.night);
      this.traffic = { i: 0, list: [], next: 0 };
      this.camS = s0; this.trackCam = null; this.view = 'cab';
      // まわりの区画を先に作る
      const ks = this.wanted(s0);
      let n = 0;
      for (const k of ks) {
        if (this.token !== token) return false;
        if (!this.chunks.has(k)) this.addChunk(this.sc.build(k));
        n++;
        if (progress) progress(n / ks.length);
        if (n % 2 === 0) await new Promise((ok) => setTimeout(ok, 0));
      }
      if (this.token !== token) return false;
      this.glare = 0; this.inTun = this.line.inTunnel(s0) ? 1 : 0; this.loading = false;
      return true;
    }
    unload() {
      this.token = null;
      for (const g of this.chunks.values()) this.dropChunk(g);
      this.chunks.clear(); this.jobs.clear();
      for (const t of [this.own, this.lead, ...(this.other || [])]) if (t) { this.scene.remove(t.group); t.dispose(); }
      this.own = this.lead = null; this.other = [];
      for (const k of ['lamps', 'lampsB', 'drift']) if (this[k]) { this.scene.remove(this[k].obj); this[k].dispose(); this[k] = null; }
      if (this.gulls) { this.scene.remove(this.gulls.obj); this.gulls.obj.geometry.dispose(); this.gulls.mat.dispose(); this.gulls = null; }
      for (const k of ['kid', 'deer']) if (this[k]) { this.scene.remove(this[k].group); this[k].group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); this[k] = null; }
      if (this.beam) { this.scene.remove(this.beam); this.beam.geometry.dispose(); this.beam.material.dispose(); this.beam = null; }
      if (this.sc) { this.sc.dispose(); this.sc = null; }
    }
    makeBeam(night) {
      // 灯台の光
      const p = [], L = 420, w = 26, n = 10;
      for (const q of [1, -1]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283; p.push(0, 0, 0, Math.cos(a) * w, Math.sin(a) * w * 0.5, L * q, Math.cos(b) * w, Math.sin(b) * w * 0.5, L * q); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uK: { value: night * 0.16 } }, vertexShader: 'varying float vZ; void main(){ vZ = abs(position.z) / 420.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vZ; uniform float uK; void main(){ gl_FragColor = vec4(vec3(1., .9, .6) * uK * pow(1. - vZ, 1.6), 1.); }' });
      this.beam = new T.Mesh(g, m); this.beam.frustumCulled = false; this.beam.renderOrder = 7;
      const o = this.line.pose(12335, -34, 0); this.beam.position.set(o.x, this.sc.gy(12335, -34) + 19.4, o.z); this.scene.add(this.beam);
    }

    /* ───────── 景色の先読み ───────── */
    wanted(s) {
      const f = this.dir, a = s - this.Q.back * f, b = s + this.Q.ahead * f, out = [];
      const k0 = Math.floor(s / CH);
      for (let k = Math.floor(Math.min(a, b) / CH); k <= Math.floor(Math.max(a, b) / CH); k++) if (k >= -3 && k <= 125) out.push(k);
      // 近い順(進む先を先に)
      return out.sort((p, q) => Math.abs(p - k0) + ((p - k0) * f < 0 ? 2.5 : 0) - (Math.abs(q - k0) + ((q - k0) * f < 0 ? 2.5 : 0)));
    }
    addChunk(g) { this.chunks.set(g.userData.k, g); this.scene.add(g); this.shadowDirty = 2; }
    dropChunk(g) { this.scene.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    stream(s, budget) {
      const k0 = Math.floor(s / CH), f = this.dir, lo = this.Q.back / CH + 2, hi = this.Q.ahead / CH + 2;
      for (const [k, g] of this.chunks) { const d = (k - k0) * f; if (d < -lo || d > hi) { this.dropChunk(g); this.chunks.delete(k); } }
      const t0 = performance.now();
      for (const k of this.wanted(s)) {
        if (this.chunks.has(k)) continue;
        let j = this.jobs.get(k); if (!j) { j = this.sc.job(k); this.jobs.set(k, j); }
        let g = null;
        do g = j.step(); while (!g && performance.now() - t0 < budget);
        if (g) { this.jobs.delete(k); this.addChunk(g); }
        if (performance.now() - t0 >= budget) return;
      }
    }

    /* ───────── 1 コマ ───────── */
    /** drive の状態を写す。view = 'cab' | 'pug' | 'out' | 'stop' | 'title' */
    update(drive, dt, view) {
      this.time += dt;
      const U = this.U, tr = drive.train, f = this.dir, path = drive.path, x = tr.x, s = path.s(x);
      U.uTime.value = this.time;
      if (!this.lamps) { this.lamps = new PG.Lamps(this.line, path, f, U); this.scene.add(this.lamps.obj); }
      this.lamps.update();
      if (view !== this.view) { this.view = view; this.trackCam = null; this.viewT = 0; }
      this.viewT = (this.viewT || 0) + dt;
      if (!this.loading) this.stream(s, this.busy ? 9 : 3.2);
      // 自分の列車
      this.own.place(this.line, f, x, this.motion * clamp(tr.v / 22, 0, 1));
      this.own.group.visible = view !== 'cab' && view !== 'pug';
      const st = drive.stops[drive.cur], door = drive.state === 'dwell' ? ss(0.2, 1.1, drive.stateT) : drive.state === 'closing' ? 1 - ss(0.8, 1.8, drive.stateT) : drive.state === 'done' ? ss(0.5, 1.4, this.viewT) : 0;
      this.own.doors(door, 0);
      if (st && this.sc.boards[st.st.id]) { const b = this.sc.boards[st.st.id]; if (drive.state === 'dwell') b.value = Math.max(b.value, ss(1.4, 8.5, drive.stateT)); else if (drive.state === 'closing' || drive.state === 'ready') b.value = 1; }
      // 先行列車
      const lx = drive.leaderX;
      this.lead.group.visible = lx !== null && lx !== undefined && lx - x < 1500 && lx - x > 30;
      if (this.lead.group.visible) this.lead.place(this.line, f, lx, 1);
      this.others(drive, dt);
      this.things(drive);
      // トンネル
      const eye = this.camera(drive, dt, view, x);
      const tun = this.line.inTunnel(eye) ? 1 : 0;
      this.glare = damp(this.glare, 0, 1.5, dt);
      if (this.inTun === 1 && !tun) this.glare = view === 'cab' || view === 'pug' ? 0.9 * (1 - this.P0.night) + 0.05 : 0;
      this.inTun = tun;
      this.sky.show(eye > 7615 ? 1 : 0);
      this.sky.follow(this.cam);
      // 前照灯
      const nose = this.line.pose(path.s(x + 0.5), -f * 1.9, 1.9, this.tmp), psi = nose.psi + (f > 0 ? 0 : Math.PI);
      U.uHeadPos.value.set(nose.x, nose.y, nose.z); U.uHeadDir.value.set(Math.sin(psi), -0.03, -Math.cos(psi)).normalize();
      U.uHead.value = damp(U.uHead.value, tun || this.line.inTunnel(s) ? 1.5 : this.P0.night > 0.8 ? 1.15 : this.P0.night > 0.4 ? 0.4 : 0, 6, dt);
      U.uDark.value = damp(U.uDark.value, tun, 6, dt);
      let bl = 0;
      for (const c of R.CROSSINGS) { const d = (c - s) * f; if (d > -70 && d < 620) bl = 1; for (const o of this.traffic.list) if (Math.abs(c - o.s) < 300) bl = 1; }
      U.uBlink.value = bl;
      // 光と影
      const k = view === 'cab' || view === 'pug' ? 1 : tun ? 0.22 : view === 'stop' ? 1.3 : 1;
      this.hemi.intensity = this.P0.hemi * k;
      this.shadowAt(eye);
      const sc = this.pscale;
      this.sc.glowMat.uniforms.uScale.value = sc; this.lamps.mat.uniforms.uScale.value = this.lampsB.mat.uniforms.uScale.value = sc;
      if (this.drift) {
        const u = this.drift.u, v = tr.v * (view === 'cab' || view === 'pug' ? 1 : 0);
        u.uScale.value = sc; u.uVel.value.set(Math.sin(psi) * v, 0, -Math.cos(psi) * v);
        const roof = Math.abs(eye - 150) < 62;
        u.uShow.value = damp(u.uShow.value, tun || roof ? 0 : 1, 9, dt); this.drift.obj.visible = u.uShow.value > 0.02;
      }
      const coast = eye > 8000; this.gulls.obj.visible = coast && this.P0.night < 0.9;
      if (coast) { const g = this.line.pose(clamp(Math.round(eye / 160) * 160 + 60 * f, 8050, 12250), -62, 0, this.tmp); this.gulls.obj.position.set(g.x, 4, g.z); this.gulls.mat.uniforms.uTime.value = this.time; }
      if (this.beam) this.beam.rotation.y = -this.time * 0.55;
    }
    /** ほかの列車。区間の中ほどで、対向列車とすれちがう */
    others(drive, dt) {
      const q = this.traffic, f = this.dir, x = drive.train.x;
      if (drive.state === 'run' && drive.next !== q.leg) {
        q.leg = drive.next; const a = drive.stops[drive.cur], b = drive.stops[drive.next], L = b.x - a.x, r = PG.rng(drive.next * 7 + drive.run.no.length);
        q.at = L > 850 ? [a.x + L * r.r(0.12, 0.3)] : []; if (L > 3200) q.at.push(a.x + L * 0.62);
      }
      if (q.at && q.at.length && x > q.at[0] && drive.state === 'run') {
        q.at.shift();
        const t = this.other.find((o) => !q.list.some((l) => l.t === o)), s = drive.path.s(x) + f * 1180;
        if (t && s > 700 && s < 11800) q.list.push({ t, xb: this.pathB.x(s), v: 18.5 });
      }
      for (const o of q.list) {
        o.xb += o.v * dt; o.s = this.pathB.s(o.xb); o.rel = (o.s - drive.path.s(x)) * f; // + なら前方
        o.t.place(this.line, -f, o.xb, 1); o.t.group.visible = true;
      }
      q.list = q.list.filter((o) => { const keep = o.rel > -420 && o.s > 330 && o.s < 11950; if (!keep) o.t.group.visible = false; return keep; });
    }
    things(drive) {
      const f = this.dir;
      this.kid.group.visible = this.deer.group.visible = false;
      for (const t of drive.things) {
        const d = t.x - drive.train.x;
        if (d > 700 || d < -160) continue;
        const s = drive.path.s(t.x), m = t.kind === 'kid' ? this.kid : this.deer, o = this.tmp;
        if (t.kind === 'kid') { const side = t.side || 1, a = this.line.pose(s + f * 4.6, side * 7.0, 0, o); m.group.position.set(a.x, this.sc.gy(s + f * 4.6, side * 7.0) + 0.02, a.z); m.group.rotation.y = -(a.psi + side * Math.PI / 2 + (f > 0 ? -side * 0.9 : side * 0.9)) + Math.PI; }
        else {
          const run = t.state === 'flee' ? t.t : 0, dd = -f * (1.9 + run * 7.5 + run * run * 3), a = this.line.pose(s + f * run * 2, dd, 0, o);
          if (run > 6) continue;
          const g = Math.abs(dd) < 4.4 ? this.line.height(s) - 0.02 : this.sc.gy(s, dd);
          m.group.position.set(a.x, g, a.z); m.group.rotation.y = -(a.psi - f * Math.PI / 2) + (run ? 0 : 0.5);
        }
        m.update(t, this.time); m.group.visible = true;
      }
    }

    /* ───────── カメラ ───────── */
    camera(drive, dt, view, x) {
      const f = this.dir, L = this.line, path = drive.path, tr = drive.train, c = this.cam, S = (v) => path.s(v);
      const drop = view === 'stop' ? this.drop || 0 : 0; if (drop !== (this.dropNow || 0)) { this.dropNow = drop; this.fov(); }
      if (view === 'cab' || view === 'pug') {
        const low = view === 'pug', ex = x - (low ? 0.35 : 1.5), a = L.pose(S(ex), -f * 1.9, 0, this.tmp);
        const psi = a.psi + (f > 0 ? 0 : Math.PI), ax = a.x, ay = a.y, az = a.z;
        const g = (L.height(S(ex + 6)) - L.height(S(ex - 6))) / 12, far = L.heading(S(ex + 26)) - a.psi;
        const cant = f * L.cant(S(ex)), V = tr.v, k = this.motion;
        // 小さな揺れ(継ぎ目、左右動)
        const h = this.shake, t = this.time, amp = clamp(V / 24, 0, 1) * k;
        h.p = damp(h.p, clamp(tr.felt || 0, -4, 3) * 0.0042 * k, 5, dt);
        const bob = (Math.sin(x * 0.503) * 0.5 + Math.sin(x * 0.251 + 1) * 0.5) * 0.0075 * amp, sway = (Math.sin(t * 2.1 + x * 0.01) * 0.6 + Math.sin(t * 3.7) * 0.4) * 0.0035 * amp;
        const ox = low ? 0.12 : -0.42, oy = low ? 1.98 : 2.62;
        c.position.set(ax + Math.cos(psi) * ox, ay + oy + bob, az + Math.sin(psi) * ox);
        c.rotation.order = 'YXZ';
        c.rotation.y = -(psi + clamp(far * 0.5, -0.09, 0.09)) + sway * 0.4;
        c.rotation.x = Math.atan(g) - (low ? 0.012 : 0.042) + h.p + bob * 0.12;
        c.rotation.z = -cant * 0.75 + sway;
        const want = low ? 62 : 50; if (this.want !== want) { this.want = want; this.fov(want); }
        c.near = 0.4; c.updateProjectionMatrix();
        return S(ex);
      }
      let p = this.trackCam;
      if (view === 'stop') {
        // ホームから、乗り降りを見る
        if (this.want !== 54) { this.want = 54; this.fov(54); }
        const st = drive.stops[drive.cur], c0 = path.x(st.st.s), side = -f, t = this.viewT, e = ss(0, 14, t), last = drive.state === 'done';
        const cx = last ? lerp(c0 + 35, c0 + 32.5, e) : lerp(c0 + 24, c0 + 13, e), cd = side * (last ? lerp(6.0, 5.4, e) : lerp(4.95, 5.35, e)), ch = PG.PLAT + (last ? lerp(1.9, 1.55, e) : 2.45);
        const a = L.pose(S(cx), cd, ch, this.tmp); c.position.set(a.x, a.y, a.z);
        const b = L.pose(S(last ? c0 + 22 : cx - 12), side * (last ? 1.6 : 3.35), last ? 2.15 : 2.0, this.tmp); this.look.set(b.x, b.y, b.z); c.up.set(0, 1, 0); c.lookAt(this.look);
        return S(cx);
      }
      if (this.want !== 52) { this.want = 52; this.fov(52); }
      if (L.inTunnel(S(x)) || L.inTunnel(S(x + 34))) {
        const a = L.pose(S(x + 20), f * 1.2, 2.5, this.tmp); c.position.set(a.x, a.y, a.z);
        const b = L.pose(S(x - 6), -f * 1.9, 2.1, this.tmp); this.look.set(b.x, b.y, b.z); c.lookAt(this.look); this.trackCam = null;
        return S(x + 20);
      }
      const seaSide = S(x) > 8000;
      if (!p || (p.kind === 'fix' && (x - 27 > p.x + 95 || p.x - x > 420)) || (p.kind === 'ride' && x > p.end)) {
        const n = (this.shotN = (this.shotN || 0) + 1), ride = view === 'title' ? n % 3 !== 0 : n % 2 === 0;
        const side = seaSide ? (n % 3 === 1 ? -1 : 1) : n % 2 ? 1 : -1;
        p = this.trackCam = ride ? { kind: 'ride', side, end: x + 420, t: 0, near: n % 4 < 2 } : { kind: 'fix', side, x: x + Math.max(70, tr.v * 4.2), t: 0, hi: n % 4 < 2 ? 1 : 0 };
        for (let i = 0; i < 6 && p.kind === 'fix'; i++) if (R.STATIONS.some((q) => Math.abs(path.x(q.s) - p.x) < 60) || L.inTunnel(S(p.x)) || L.inTunnel(S(p.x + 25))) p.x += 45;
      }
      p.t += dt;
      const nearSt = (v) => { let m = 1; for (const q of R.STATIONS) m = Math.min(m, ss(46, 74, Math.abs(path.x(q.s) - v))); return m; };
      if (p.kind === 'ride') {
        const cx = x + lerp(17, 7, ss(0, 16, p.t)), k = nearSt(cx), dd = p.side * lerp(5.0, 7.9, k), base = L.height(S(cx)), gy = this.sc.gy(S(cx), dd);
        const y = Math.max(base + lerp(6.4, 3.4, k) + Math.sin(p.t * 0.3) * 0.4, gy + 1.7);
        this.rideY = p.t < dt * 1.5 || !this.rideY ? y - base : damp(this.rideY, y - base, 1.6, dt); this.rideD = p.t < dt * 1.5 || !this.rideD ? dd : damp(this.rideD, dd, 1.6, dt);
        const a = L.pose(S(cx), this.rideD, this.rideY, this.tmp); c.position.set(a.x, a.y, a.z);
        const b = L.pose(S(x - 12), -f * 1.5, 2.2, this.tmp); this.look.set(b.x, b.y, b.z); c.lookAt(this.look);
        return S(cx);
      }
      const dd = p.side * (p.hi ? 8.1 : 7.6), base = L.height(S(p.x)), a = L.pose(S(p.x), dd, 0, this.tmp);
      c.position.set(a.x, Math.max(base + (p.hi ? 6.2 : 1.7), this.sc.gy(S(p.x), dd) + 1.6), a.z);
      const tx = clamp(p.x - 14, x - 46, x - 2), b = L.pose(S(tx), -f * 1.9, 1.9, this.tmp); this.look.set(b.x, b.y, b.z); c.lookAt(this.look);
      return S(p.x);
    }
    shadowAt() {
      const s = this.sun; if (!this.Q.shadow) return;
      const c = this.cam, d = this.v.set(0, 0, -1).applyQuaternion(c.quaternion); d.y = 0; d.normalize();
      const w = this.shadowW, back = this.view === 'cab' || this.view === 'pug' ? w * 0.8 : 26;
      const tx = c.position.x + d.x * back, ty = c.position.y - 2, tz = c.position.z + d.z * back, dir = this.U.uSunDir.value, t = (2 * w) / this.Q.shadow;
      // 影のちらつきを抑えるため、影の絵の 1 マス単位で動かす
      const rx = this._rx || (this._rx = new T.Vector3()), ry = this._ry || (this._ry = new T.Vector3());
      rx.set(0, 1, 0).cross(dir).normalize(); ry.copy(dir).cross(rx).normalize();
      const px = Math.round((tx * rx.x + ty * rx.y + tz * rx.z) / t) * t, py = Math.round((tx * ry.x + ty * ry.y + tz * ry.z) / t) * t, pz = tx * dir.x + ty * dir.y + tz * dir.z;
      s.target.position.set(rx.x * px + ry.x * py + dir.x * pz, rx.y * px + ry.y * py + dir.y * pz, rx.z * px + ry.z * py + dir.z * pz);
      s.position.copy(s.target.position).addScaledVector(dir, 230);
      s.target.updateMatrixWorld(); s.updateMatrixWorld();
    }
    render() {
      this.frame = (this.frame || 0) + 1;
      if (this.Q.shadow) { const every = this.tier === 2 ? 1 : 2; if (this.frame % every === 0 || this.shadowDirty) { this.r.shadowMap.needsUpdate = true; this.shadowDirty = Math.max(0, (this.shadowDirty || 0) - 1); } }
      this.r.render(this.scene, this.cam);
      this.calls = this.r.info.render.calls; this.tris = this.r.info.render.triangles;
    }
    /** 重いときは画素を減らし、余裕があれば戻す */
    pace(ms) {
      if (!this.auto || ms > 200) return;
      this.ema += (ms - this.ema) * 0.05;
      if (this.ema > 26) { this.slow++; this.fast = 0; } else if (this.ema < 17.5) { this.fast++; this.slow = 0; } else { this.slow = this.fast = 0; }
      if (this.slow > 50) { this.slow = 0; this.ema = 20; if (this.scale > 0.62) { this.scale *= 0.84; this.resize(this.w, this.h); } else if (this.tier > 0) { this.setTier(this.tier - 1); this.resize(this.w, this.h); } }
      if (this.fast > 700 && this.scale < 1) { this.fast = 0; this.scale = Math.min(1, this.scale * 1.12); this.resize(this.w, this.h); }
    }
  }

  Object.assign(PG, { Stage, TIERS });
})();
