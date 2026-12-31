/*
 * sky.js  空・遠くの山・海・光の色
 *
 * 空は便ごとに 1 度だけ大きな絵に描いておき、走行中はそれを貼る。
 * 内陸用と海岸用の 2 枚を用意し、長いトンネルの中で入れ替える。
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const T = window.THREE;
  const D = Math.PI / 180;
  const v3 = (hex) => { const c = PG.rgb(hex); return new T.Vector3(c[0] / 255, c[1] / 255, c[2] / 255); };

  /* az = 北から時計回りの角度、el = 高さ。線路はほぼ北へ伸び、海は西(左)。 */
  const SKIES = {
    morning: {
      az: 128, el: 30, sun: '#fff1da', sunI: 2.55, sky: '#cfe4fb', ground: '#b7ad8c', hemi: 1.28,
      zen: '#3f86d0', mid: '#8cc3ee', a: '#d3e8f3', b: '#fdeed6', p: 3, fog: 0.00112,
      cloud: { cov: 0.52, soft: 0.34, amt: 0.75, l: '#ffffff', d: '#c3d6e8', st: 1.7, cu: 0.32 }, ridge: '#7fa3c4', halo: 0.5, disc: 0, night: 0, star: 0, sea: ['#1c6f97', '#4fb0bd'], snowcap: 1,
    },
    noon: {
      az: 246, el: 52, sun: '#fffaf0', sunI: 2.95, sky: '#bfe0ff', ground: '#a3b482', hemi: 1.32,
      zen: '#1e6bcb', mid: '#58adee', a: '#c6e7f7', b: '#dff2f8', p: 2, fog: 0.00098,
      cloud: { cov: 0.66, soft: 0.22, amt: 0.6, l: '#ffffff', d: '#b4cde4', st: 1.2, cu: 1 }, ridge: '#5f93c0', halo: 0.3, disc: 0, night: 0, star: 0, sea: ['#0f63a4', '#2fb4c4'], snowcap: 0,
    },
    rain: {
      az: 150, el: 60, sun: '#e4edf2', sunI: 0.62, sky: '#cfdbe2', ground: '#8b9287', hemi: 2.05,
      zen: '#77858f', mid: '#94a2aa', a: '#b3bfc3', b: '#bcc7ca', p: 1, fog: 0.0023,
      cloud: { cov: 0.36, soft: 0.6, amt: 0.85, l: '#b4bfc5', d: '#7c8992', st: 1.0, cu: 0 }, ridge: '#8b9ba4', halo: 0, disc: 0, night: 0.42, star: 0, sea: ['#4d6b76', '#7c989c'], snowcap: 0,
    },
    sunset: {
      az: -27, el: 7.5, sun: '#ffb26e', sunI: 2.75, sky: '#c7a6c6', ground: '#a87f66', hemi: 1.12,
      zen: '#44588f', mid: '#c98a92', a: '#cda3ad', b: '#ffb866', p: 4, fog: 0.00105,
      cloud: { cov: 0.5, soft: 0.3, amt: 0.95, l: '#ffc27e', d: '#8c5f82', st: 3.4, cu: 0.42 }, ridge: '#7c628c', halo: 0.62, disc: 1, night: 0.55, star: 0, sea: ['#4f5b86', '#b98a86'], snowcap: 0,
    },
    night: {
      az: 205, el: 21, sun: '#a9c0ee', sunI: 0.62, sky: '#5b72ab', ground: '#232a42', hemi: 0.62,
      zen: '#070d24', mid: '#101b3d', a: '#1a2749', b: '#31486f', p: 4, fog: 0.00118,
      cloud: { cov: 0.6, soft: 0.3, amt: 0.5, l: '#4c6190', d: '#141d3c', st: 2.4, cu: 0 }, ridge: '#0e1733', halo: 0.5, disc: 2, night: 1, star: 1, sea: ['#0a1734', '#22406a'], snowcap: 0,
    },
    dawn: {
      az: 58, el: 9, sun: '#ffd2bb', sunI: 1.35, sky: '#c4ceee', ground: '#aab3cc', hemi: 1.72,
      zen: '#5a70b2', mid: '#a3a8d6', a: '#c2cbe3', b: '#ffd3b6', p: 3, fog: 0.00185,
      cloud: { cov: 0.42, soft: 0.5, amt: 0.8, l: '#ffdccb', d: '#8f97c0', st: 2.6, cu: 0 }, ridge: '#8b95c0', halo: 0.7, disc: 0, night: 0.62, star: 0.35, sea: ['#5a6c96', '#a7a9c4'], snowcap: 1,
    },
  };
  function sunVec(p) { const a = p.az * D, e = p.el * D; return new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }

  /* 絵の縦は地平線の近くを細かくとる: el = LO + SP * v^1.7 */
  const MAP_GLSL = `
    const float LO = -.06, SP = 1.6308;
    float elOf(float v){ return LO + SP * pow(v, 1.7); }
    float vOf(float el){ return pow(clamp((el - LO) / SP, 0., 1.), 1. / 1.7); }`;

  const BAKE_FS = `
    precision highp float; varying vec2 vUv;
    uniform vec3 uSun, uZen, uMid, uA, uB, uCl, uCd, uRidge, uSunC; uniform float uP, uCov, uSoft, uAmt, uSt, uCu, uHalo, uDisc, uStar, uSea, uCap, uSeed, uNightK;
    ${PG.FOG_GLSL}
    ${MAP_GLSL}
    float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }
    float puff(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { float n = vn(p); s += a * (1. - abs(n * 2. - 1.)); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
    // 真南の継ぎ目で左右の模様がつながるように、反対の端の値へ混ぜていく
    float puffA(float az, float k, float y, float seed){ float n = puff(vec2(az * k, y) + seed); if (az > 2.4) n = mix(n, puff(vec2((az - 6.2831853) * k, y) + seed), smoothstep(2.4, 3.1415927, az)); return n; }
    // 入道雲。地平線から盛り上がる
    float cumulus(float az, float el, float seed, float hgt){
      vec2 c = vec2(cos(az), sin(az));
      float env = smoothstep(.40, .78, vn(c * 2.3 + seed)) * hgt + .012;
      float bump = (puffA(az, 7., el * 9., seed) - .45) * .11 + (puffA(az, 21., el * 26., seed) - .45) * .035;
      return env + bump * smoothstep(0., .1, env) - el;
    }
    float ridge(vec2 c, float f, float seed){ float a = .5, s = 0.; vec2 p = c * f + seed; for (int i = 0; i < 6; i++) { s += a * (1. - abs(vn(p) * 2. - 1.)); p = p * 2.07 + 3.7; a *= .48; } return s; }
    void main(){
      float az = (vUv.x - .5) * 6.2831853, el = elOf(vUv.y);
      vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
      float mu = max(dot(d, uSun), 0.);
      vec3 edge = skyEdge(d, uSun, uA, uB, uP);
      float up = max(el, 0.);
      vec3 c = mix(edge, uMid, smoothstep(.0, .34, up));
      c = mix(c, uZen, smoothstep(.2, 1.35, up));
      // 星
      if (uStar > .01) {
        vec2 q = vec2(az * cos(el) * 150., el * 150.); vec2 id = floor(q); float h = h1(id + 9.);
        float st = step(.965, h) * smoothstep(.42, .05, length(fract(q) - .5 - (vec2(h1(id + 3.), h1(id + 5.)) - .5) * .5));
        c += st * (.35 + .65 * h1(id)) * uStar * smoothstep(.02, .25, el) * mix(vec3(.8, .88, 1.), vec3(1., .9, .75), h1(id + 1.));
        float mw = fbm(vec2(cos(az), sin(az)) * 1.6 + el * 2. + 4.) * exp(-pow((el - .75 - sin(az + 1.) * .5) * 2.6, 2.));
        c += vec3(.10, .12, .2) * mw * uStar;
      }
      // 太陽のまわり
      c += uSunC * (pow(mu, 9.) * .16 + pow(mu, 60.) * .22 + pow(mu, 600.) * .35) * uHalo;
      if (uDisc > .5 && uDisc < 1.5) { float a = acos(clamp(dot(d, uSun), -1., 1.)); c = mix(c, vec3(1., .985, .88), smoothstep(.0315, .0285, a)); }
      if (uDisc > 1.5) {
        // パグの目のような、まんまるの月
        vec3 R0 = normalize(cross(uSun, vec3(0., 1., 0.))), U0 = cross(R0, uSun);
        vec2 q = vec2(dot(d, R0), dot(d, U0)) / .03;
        if (dot(d, uSun) > 0.) { float m = smoothstep(1.04, .96, length(q)); float mare = .8 * smoothstep(.46, .2, length(q - vec2(-.3, .3))) + .7 * smoothstep(.4, .16, length(q - vec2(.36, -.18))) + .6 * smoothstep(.26, .08, length(q - vec2(.16, .52))) + .5 * smoothstep(.24, .08, length(q - vec2(-.34, -.42))); c = mix(c, mix(vec3(1., .95, .76), vec3(.9, .8, .58), min(mare, 1.)), m); }
      }
      // 高い雲
      if (d.y > .0) {
        vec2 p = d.xz / (d.y + .13); p = vec2(p.x * .8, p.y / uSt) * 1.15 + uSeed;
        float n = fbm(p), n2 = fbm(p + normalize(uSun.xz + 1e-4) * vec2(1., 1. / uSt) * .16);
        float k = smoothstep(uCov, uCov + uSoft, n) * smoothstep(.015, .2, el) * uAmt; if (uDisc > .5) k *= 1. - .9 * smoothstep(.988, .9985, mu);
        float li = clamp(.62 + (n - n2) * 3.4, 0., 1.);
        vec3 cc = mix(uCd, uCl, li); cc = mix(cc, uSunC * 1.05, pow(mu, 6.) * .35 * min(uHalo, 1.));
        c = mix(c, cc, k * .92);
      }
      if (uCu > .01) for (int i = 0; i < 2; i++) {
        float fi = float(i), e = cumulus(az, el, uSeed * 1.7 + fi * 5.3, (.30 - fi * .13) * uCu);
        float k = smoothstep(.0, .012, e) * smoothstep(-.01, .05, el);
        float sh = puffA(az, 9., el * 12., 2. + fi * 3.), side = .5 + .5 * sin(az - atan(uSun.x, -uSun.z));
        float li = clamp(.42 + (sh - .45) * 1.5 + smoothstep(.12, .0, e) * .45 + el * .9 - fi * .06, 0., 1.);
        vec3 cc = mix(uCd, uCl, li); cc = mix(cc, uSunC * 1.04, pow(mu, 5.) * .35 * min(uHalo, 1.));
        c = mix(c, mix(cc, edge, smoothstep(.13, .0, el) * .75), k * (.95 - fi * .1)); side += 0.;
      }
      // 遠くの山。海の側には無い
      vec2 cc = vec2(cos(az), sin(az));
      float sea = uSea * smoothstep(.12, -.2, sin(az + .12));
      for (int j = 0; j < 3; j++) {
        float fj = float(j);
        float h = (j == 0 ? .035 + ridge(cc, 2.2, 3.) * .105 : j == 1 ? .02 + ridge(cc, 3.6, 11.) * .066 : .006 + ridge(cc, 6.5, 23.) * .036);
        float q = (az - mix(-.16, .36, uSea)) / .21, aq = abs(q); // 峠を越えると、山は右うしろへまわる
        if (j == 0) { // パグの頭の形をした山
          float dome = .168 * pow(max(0., 1. - pow(aq / 1.08, 3.2)), .5);
          h = max(h * mix(1., .4, smoothstep(2.1, 1.2, aq)), dome + (vn(vec2(az * 60., 2.)) - .5) * .003);
        } else h *= mix(1., .5, smoothstep(1.9, .9, aq));
        h *= 1. - sea;
        h -= sea * .1;
        float k = smoothstep(-.0011, .0011, h - el);
        vec3 rc = mix(edge, uRidge, (.34 + fj * .2) * smoothstep(-.03, .05 + .02 * fj, el + .012));
        if (j == 0) { float cap = smoothstep(.092, .125, el + (vn(vec2(az * 40., el * 130.)) - .5) * .035); rc = mix(rc, mix(edge, uCl, .75), cap * .8 * uCap);
          // 森の濃いところが、たれ耳と目と鼻先に見える。耳は頭の上の角から、ななめに垂れる
          vec2 e2 = vec2(aq * .21 - .194, el - .108); e2 = vec2(dot(e2, vec2(.86, .51)), dot(e2, vec2(.51, -.86))); e2.x += e2.y * e2.y * 6.;
          float er = smoothstep(1.08, .94, length(e2 / vec2(.034, .066))), ey = smoothstep(1.12, .9, length(vec2(aq * .21 - .08, el - .104) / .0175));
          float mz = smoothstep(1.08, .94, length(vec2(q * .21 / .078, (el - .052) / .044))), ns = smoothstep(1.12, .9, length(vec2(q * .21 / .023, (el - .083) / .0115)));
          rc = mix(rc, uRidge * .55, max(.55 * max(er, ey), max(.4 * mz, .75 * ns))); k = max(k, er * (1. - sea)); }
        rc *= 1. - (vn(vec2(az * 34., el * 60.) + fj * 9.) - .5) * .05;
        c = mix(c, rc, k);
      }
      // 沖の島と、遠い岬
      float isl = max(0., .016 - abs(az + 1.95) * .09) + max(0., .009 - abs(az + 2.28) * .06) + max(0., .02 - abs(az + .62) * .055);
      c = mix(c, mix(edge, uRidge, .42), smoothstep(-.0008, .0008, isl - el - .001) * uSea);
      c = mix(edge, c, smoothstep(-.012, .008, el));
      gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
    }`;

  const DOME_FS = `
    precision highp float; varying vec3 vD; uniform sampler2D tSky; uniform float uTime;
    ${MAP_GLSL}
    float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ vec3 d = normalize(vD); float az = atan(d.x, -d.z), el = asin(clamp(d.y, -1., 1.));
      vec2 uv = vec2(az / 6.2831853 + .5, vOf(el));
      vec2 dx = dFdx(uv), dy = dFdy(uv); if (abs(dx.x) > .5) dx.x -= sign(dx.x); if (abs(dy.x) > .5) dy.x -= sign(dy.x);
      vec3 c = textureGrad(tSky, uv, dx, dy).rgb;
      gl_FragColor = vec4(c + (h1(gl_FragCoord.xy) - .5) / 200., 1.); }`;

  class Sky {
    constructor(renderer, U) {
      this.r = renderer; this.U = U;
      const q = new T.PlaneGeometry(2, 2);
      this.bakeMat = new T.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: {
          uSun: { value: new T.Vector3() }, uZen: { value: null }, uMid: { value: null }, uA: { value: null }, uB: { value: null }, uCl: { value: null }, uCd: { value: null },
          uRidge: { value: null }, uSunC: { value: null }, uP: { value: 1 }, uCov: { value: 0 }, uSoft: { value: 0 }, uAmt: { value: 0 }, uSt: { value: 1 }, uCu: { value: 0 },
          uHalo: { value: 0 }, uDisc: { value: 0 }, uStar: { value: 0 }, uSea: { value: 0 }, uCap: { value: 0 }, uSeed: { value: 0 }, uNightK: { value: 0 },
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: BAKE_FS,
      });
      this.bakeScene = new T.Scene(); this.bakeScene.add(new T.Mesh(q, this.bakeMat));
      this.bakeCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.rt = [null, null];
      this.mat = new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth, uniforms: { tSky: { value: null }, uTime: U.uTime },
        vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: DOME_FS,
      });
      this.mesh = new T.Mesh(new T.BoxGeometry(2, 2, 2), this.mat);
      this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
      this.water = makeWater(U);
      this.land = makeLand(U);
    }
    /** 便の空を描く。w は絵の横幅 */
    set(name, w, seed, sideSea) {
      const p = SKIES[name], u = this.bakeMat.uniforms, U = this.U;
      this.p = p;
      const sun = sunVec(p);
      u.uSun.value.copy(sun);
      for (const [k, h] of [['uZen', p.zen], ['uMid', p.mid], ['uA', p.a], ['uB', p.b], ['uCl', p.cloud.l], ['uCd', p.cloud.d], ['uRidge', p.ridge], ['uSunC', p.sun]]) u[k].value = v3(h);
      u.uP.value = p.p; u.uCov.value = p.cloud.cov; u.uSoft.value = p.cloud.soft; u.uAmt.value = p.cloud.amt; u.uSt.value = p.cloud.st; u.uCu.value = p.cloud.cu;
      u.uHalo.value = p.halo; u.uDisc.value = p.disc; u.uStar.value = p.star; u.uCap.value = p.snowcap; u.uSeed.value = (seed || 0) * 3.7 + 1.3; u.uNightK.value = p.night;
      U.uSunDir.value.copy(sun); U.uFogA.value.copy(v3(p.a)); U.uFogB.value.copy(v3(p.b)); U.uFogP.value = p.p; U.uFogD.value = p.fog;
      U.uNight.value = p.night; U.uLit.value = p.night > 0.8 ? 0.42 : p.night > 0.4 ? 0.5 : 0;
      const m = v3(p.mid); U.uSky.value.setRGB(Math.pow(m.x, 2.2), Math.pow(m.y, 2.2), Math.pow(m.z, 2.2));
      const s = v3(p.sun); U.uSunCol.value.setRGB(Math.pow(s.x, 2.2), Math.pow(s.y, 2.2), Math.pow(s.z, 2.2)).multiplyScalar(name === 'rain' ? 0.05 : p.sunI / 2.6);
      this.w = w;
      for (let i = 0; i < 2; i++) { if (this.rt[i]) { this.rt[i].dispose(); this.rt[i] = null; } }
      this.water.material.uniforms.uDeep.value = v3(p.sea[0]); this.water.material.uniforms.uShal.value = v3(p.sea[1]); this.water.material.uniforms.uMid.value = v3(p.mid); this.water.material.uniforms.uZen.value = v3(p.zen);
      this.water.material.uniforms.uSunD.value = v3(p.sun).multiplyScalar(p.disc === 2 ? 0.55 : name === 'rain' ? 0 : 1);
      this.side = -1; this.show(sideSea ? 1 : 0);
      return p;
    }
    bake(i) {
      if (this.rt[i]) return;
      const t = new T.WebGLRenderTarget(this.w, Math.round(this.w / 4), { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping });
      this.bakeMat.uniforms.uSea.value = i;
      const r = this.r, old = r.getRenderTarget();
      r.setRenderTarget(t); r.render(this.bakeScene, this.bakeCam); r.setRenderTarget(old);
      this.rt[i] = t;
    }
    /** 0 = 内陸、1 = 海岸 */
    show(i) {
      if (this.side === i) return;
      this.side = i;
      this.bake(i);
      this.mat.uniforms.tSky.value = this.rt[i].texture;
      this.water.visible = i === 1; this.land.visible = i === 0;
    }
    follow(cam) {
      this.mesh.position.copy(cam.position);
      this.water.position.set(Math.round(cam.position.x / 50) * 50, 0, Math.round(cam.position.z / 50) * 50);
      this.land.position.set(this.water.position.x, 7.9, this.water.position.z);
    }
    dispose() { for (const t of this.rt) if (t) t.dispose(); }
  }

  /* ───────── 海 ───────── */
  function makeWater(U) {
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: Object.assign({ uDeep: { value: v3('#1c6f97') }, uShal: { value: v3('#4fb0bd') }, uMid: { value: v3('#8cc3ee') }, uZen: { value: v3('#3f86d0') }, uSunD: { value: v3('#ffffff') } }, U),
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; varying vec3 vW;
        uniform vec3 uDeep, uShal, uMid, uZen, uSunD, uSunDir, uFogA, uFogB; uniform float uTime, uFogD, uFogP, uWet, uNight;
        ${PG.FOG_GLSL}
        float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec3 ng(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f); float a = h1(i), b = h1(i + vec2(1, 0)), c = h1(i + vec2(0, 1)), d = h1(i + vec2(1, 1));
          return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
        void main(){
          vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
          vec2 p = vW.xz; float t = uTime;
          vec3 a = ng(p * .11 + vec2(t * .22, t * .1)), b = ng(p * .37 + vec2(-t * .3, t * .35)), c = ng(p * 1.3 + vec2(t * .8, -t * .5));
          float nr = 1. - smoothstep(20., 160., dist), md = 1. - smoothstep(150., 900., dist);
          vec2 g = a.yz * .11 * 1.0 * mix(.35, 1., md) + b.yz * .16 * md + c.yz * .13 * nr;
          vec3 N = normalize(vec3(-g.x, 1., -g.y));
          float nv = max(dot(N, V), 0.), fr = .03 + .97 * pow(1. - nv, 5.); fr = mix(fr, min(fr, .72), smoothstep(200., 1500., dist));
          vec3 R = reflect(-V, N); R.y = abs(R.y) + .02; R = normalize(R);
          vec3 edge = skyEdge(R, uSunDir, uFogA, uFogB, uFogP);
          vec3 sky = mix(mix(edge, uMid, smoothstep(0., .34, R.y)), uZen, smoothstep(.2, 1.2, R.y));
          vec3 col = mix(uShal, uDeep, smoothstep(.0, 1., .35 + dist / 260. + (a.x - .5) * .5));
          col = mix(col, sky, fr * .9);
          float crest = smoothstep(.74, .92, b.x * .55 + a.x * .5) * md; col = mix(col, mix(col, vec3(1.), .5), crest * .35);
          float sp = max(dot(R, uSunDir), 0.);
          float spark = step(.78, h1(floor(p * 1.4) + floor(t * 5.))) * nr;
          col += uSunD * (pow(sp, 24.) * .22 + pow(sp, 190.) * .75 + pow(sp, 60.) * spark * .5);
          float fd = dist * uFogD, ff = 1. - exp(-fd * (.35 + fd * .65));
          vec3 fc = skyEdge(-V, uSunDir, uFogA, uFogB, uFogP);
          col = mix(col, fc, ff * .8);
          gl_FragColor = vec4(col, clamp(.6 + dist / 70. + fr, 0., 1.));
        }`,
    });
    const g = new T.CircleGeometry(5200, 48); g.rotateX(-Math.PI / 2);
    const w = new T.Mesh(g, m); w.frustumCulled = false; w.renderOrder = 3;
    return w;
  }
  /* 地平線まで続く平野 */
  function makeLand(U) {
    const m = new T.ShaderMaterial({
      uniforms: Object.assign({ uCol: { value: v3('#8aa66a') }, uRiv: { value: new T.Vector4(0, 0, 0, -1) }, uRivW: { value: 0 } }, U),
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; varying vec3 vW; uniform vec3 uCol, uSunDir, uFogA, uFogB; uniform float uFogD, uFogP, uNight, uSnow, uRivW; uniform vec4 uRiv; ${PG.FOG_GLSL}
        void main(){ if (abs(dot(vW.xz - uRiv.xy, uRiv.zw)) < uRivW) discard; vec3 V = cameraPosition - vW; float dist = length(V); V /= dist; float fd = dist * uFogD, ff = 1. - exp(-fd * (.35 + fd * .65));
          vec3 c = mix(uCol, vec3(.86, .9, .97), uSnow * .85) * (1. - uNight * .72);
          gl_FragColor = vec4(mix(c, skyEdge(-V, uSunDir, uFogA, uFogB, uFogP), ff), 1.); }`,
    });
    const g = new T.CircleGeometry(5200, 32); g.rotateX(-Math.PI / 2);
    const w = new T.Mesh(g, m); w.frustumCulled = false; w.renderOrder = 1;
    return w;
  }

  Object.assign(PG, { Sky, SKIES, sunVec, v3 });
})();
