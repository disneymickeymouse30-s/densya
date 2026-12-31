/*
 * 実際のブラウザで操作して確かめるテスト。Playwright が要る。
 *   node tests/browser.js            全部
 *   node tests/browser.js 運転       名前に「運転」を含むものだけ
 *   SHOTS=dir node tests/browser.js  画面も撮る
 *
 * 3D の描画は時間がかかるので、操作のテストでは描画だけを代役に替える。
 * 「本物の 3D」の項目では、替えずに全部を動かす。
 */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const FAKE = `PG.TIERS=[];PG.Stage=class{constructor(){this.line=new Rail.Line();this.P0={night:0};this.traffic={list:[]};this.own={};this.glare=0;this.inTun=0;this.scale=1}resize(w,h){this.w=w;this.h=h}async load(run,x,p){this.P0={night:run.sky==='night'?1:0};if(p)p(1);return true}update(){}render(){}pace(){}setTier(t){this.tier=t}stream(){}};`;
const only = process.argv[2] || '', SHOTS = process.env.SHOTS;
const tests = [];
const test = (name, o, f) => tests.push({ name, o, f });

/** 早送り。条件 until が成り立つまで、描画せずに運転だけ進める */
const skipTo = (p, until, max) => p.evaluate(([u, m]) => {
  const A = PG.app, ok = new Function('A', 'd', 'return ' + u); let t = 0;
  while (t < m && !ok(A, A.d)) { A.lever.step(0.02); A.advance(0.02); t += 0.02; }
  return ok(A, A.d) ? t : -1;
}, [until, max || 1200]);
const state = (p) => p.evaluate(() => { const d = PG.app.d; return { screen: PG.app.screen, state: d.state, V: d.V, dist: d.dist, notch: d.notch, eff: d.effective, clock: d.clock, cur: d.cur, log: d.log.length, conf: d.confirmedSet.size, paused: PG.app.paused }; });
const start = async (p, id, mode) => { await p.click('[data-act=list]'); if (mode) await p.click(`[data-mode=${mode}]`); await p.click(`[data-run=${id}]`); await p.click('[data-act=start]'); await p.waitForFunction(() => PG.app.live); };
const shot = (p, n) => (SHOTS ? p.screenshot({ path: path.join(SHOTS, n + '.png') }) : null);

/* ───────── 操作 ───────── */
test('はじめの 3 回押しで乗務が始まる', {}, async (p) => {
  await start(p, 'haru');
  const s = await state(p); assert.equal(s.screen, 'drive'); assert.equal(s.state, 'dwell'); assert.equal(s.notch, -4);
  assert.match(await p.textContent('#stop'), /日向台ゆき/);
});
test('運転: 指でレバーを引いて走り、止めて、次の駅へ', { touch: true }, async (p) => {
  await start(p, 'haru', 'normal');
  const box = await p.locator('.lv-well').boundingBox(), knob = async () => { const b = await p.locator('.lv-knob').boundingBox(); return b.y + b.height / 2; };
  const cdp = await p.context().newCDPSession(p), x = box.x + box.width * 0.6;
  const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const mark = (n) => p.evaluate((q) => { const w = document.querySelector('.lv-well').getBoundingClientRect(); return w.top + PG.app.lever.y(q); }, n);
  const drag = async (n) => { const a = await knob(); await touch('touchStart', a); const b = await mark(n); for (let i = 1; i <= 6; i++) await touch('touchMove', a + ((b - a) * i) / 6); await p.waitForFunction((q) => PG.app.lever.n === q, n, { timeout: 4000 }); await touch('touchEnd'); };
  await p.tap('[data-act=skip]');
  assert.ok((await skipTo(p, "d.state==='ready'", 60)) >= 0);
  await p.waitForFunction(() => document.querySelector('#b-yoshi').classList.contains('ask'));
  await p.tap('#b-yoshi'); assert.equal((await state(p)).conf, 1, '出発信号を確認した');
  assert.ok((await skipTo(p, "d.state==='run'", 30)) >= 0);
  await drag(3); assert.equal((await state(p)).notch, 3);
  assert.ok((await skipTo(p, 'd.V>50', 60)) > 0, '加速する');
  await drag(0); await shot(p, 'touch-coast');
  assert.ok((await skipTo(p, 'd.V*d.V/(7.2*Math.max(1,d.dist-4))>1.75', 200)) > 0, 'ブレーキの目安まで進む');
  await drag(-3); await shot(p, 'touch-brake');
  assert.ok((await skipTo(p, 'd.V<0.01', 60)) > 0); const s = await state(p);
  assert.ok(Math.abs(s.dist) < 60 || s.log === 1, `駅の近くで止まった (${s.dist.toFixed(1)} m)`);
});
test('運転: キーボードで発車、確認、警笛、カメラ、一時停止', { w: 1280, h: 800 }, async (p) => {
  await start(p, 'haru', 'normal');
  await p.keyboard.press('Space'); assert.ok((await skipTo(p, "d.state==='ready'", 30)) >= 0);
  await p.keyboard.press('Space'); assert.equal((await state(p)).conf, 1);
  assert.ok((await skipTo(p, "d.state==='run'", 30)) >= 0);
  for (let i = 0; i < 7; i++) await p.keyboard.press('ArrowDown');
  await p.waitForFunction(() => PG.app.lever.n === 3); assert.equal((await state(p)).notch, 3);
  await p.keyboard.press('n'); await p.waitForFunction(() => PG.app.lever.n === 0);
  await p.keyboard.press('c'); assert.equal(await p.evaluate(() => PG.app.cam), 'pug');
  const before = await p.evaluate(() => PG.app.d.pug.depth); await p.keyboard.press('h'); assert.ok((await p.evaluate(() => PG.app.d.pug.depth)) < before + 0.1);
  await p.keyboard.press('p'); assert.equal((await state(p)).paused, true); assert.ok(await p.isVisible('.pause'));
  const c = (await state(p)).clock; await p.waitForTimeout(400); assert.equal((await state(p)).clock, c, '一時停止中は時間が進まない');
  await p.keyboard.press('Escape'); assert.equal((await state(p)).paused, false);
  await p.keyboard.press('x'); await p.waitForFunction(() => PG.app.lever.n === -8);
});
test('運転: レバーの向きを逆にできる', { w: 1280, h: 800 }, async (p) => {
  await p.click('[data-act=settings]'); await p.click('[data-key=inv][data-val="1"]'); await p.keyboard.press('Escape');
  await start(p, 'haru', 'normal');
  assert.equal(await p.textContent('.lv-top'), '加速');
  await p.keyboard.press('Space'); await skipTo(p, "d.state==='run'", 60);
  await p.keyboard.press('ArrowUp'); await p.waitForFunction(() => PG.app.lever.n === -3);
});
test('運転: 画面が隠れたら自動で一時停止する', {}, async (p) => {
  await start(p, 'haru');
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal((await state(p)).paused, true);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.click('[data-act=resume]'); assert.equal((await state(p)).paused, false);
});

test('運転: 急な操作でもなかが目を覚まし、また眠る', {}, async (p) => {
  await start(p, 'yoru'); await p.waitForFunction(() => PG.app.snd.S && PG.app.snd.S.bark && PG.app.snd.S.snort);
  const pug = () => p.evaluate(() => ({ cls: document.querySelector('#pug svg').getAttribute('class'), label: document.querySelector('#pug svg').getAttribute('aria-label'), bub: document.querySelector('#pug .bub').hidden ? '' : document.querySelector('#pug .bub').textContent }));
  await p.evaluate(() => { window.barks = []; const f = PG.app.snd.play; PG.app.snd.play = function (n, o) { if (n === 'bark') window.barks.push(!!(o && o.soft)); return f.call(this, n, o); }; PG.app.d.pug.drop(200, 'jerk'); });
  await p.waitForFunction(() => /awake/.test(document.querySelector('#pug svg').getAttribute('class'))); let q = await pug();
  assert.equal(q.bub, 'ブヒッ!?'); assert.match(q.label, /パグ/); assert.deepEqual(await p.evaluate(() => window.barks.filter((s) => !s).length), 1);
  const [c, bg] = await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#pug .bub')); return [s.color, s.backgroundColor]; }); assert.notEqual(c, bg); assert.match(c, /rgb\((\d{1,2}), /, '夜でも吹き出しの字が読める ' + c);
  assert.ok((await skipTo(p, 'd.pug.depth>50&&!d.pug.awake', 200)) >= 0); await p.waitForFunction(() => /curl/.test(document.querySelector('#pug svg').getAttribute('class')));
});

/* ───────── 通し ───────── */
for (const [i, id] of ['haru', 'natsu', 'tsuyu', 'aki', 'yoru', 'yuki'].entries()) {
  test(`通し: ${id} を終点まで走り、日誌と記録が残る`, { w: i % 2 ? 1280 : 390, h: i % 2 ? 800 : 844 }, async (p) => {
    await start(p, id, ['easy', 'normal', 'hard'][i % 3]);
    await p.evaluate(() => { PG.app.demo = new Rail.Demo(PG.app.d); });
    for (const q of ["d.state==='run'&&d.V>40", "d.state==='run'&&d.dist<120", "d.state==='dwell'&&d.log.length>0"]) { assert.ok((await skipTo(p, q, 900)) >= 0, q); await p.waitForTimeout(60); }
    assert.ok((await skipTo(p, "A.screen!=='drive'", 1500)) >= 0, '終点に着く');
    assert.equal(await p.getAttribute('#app', 'data-screen'), 'diary');
    const t = await p.textContent('.diary'); assert.match(t, /もなか日誌/); assert.doesNotMatch(t, /undefined|NaN|null/);
    const sv = await p.evaluate((r) => JSON.parse(localStorage.getItem('pagu-shuten-1')).best[r], id); assert.ok(sv && sv.paws >= 4, '記録 ' + JSON.stringify(sv));
    await p.waitForTimeout(1500); await shot(p, 'diary-' + id);
    await p.click('.foot [data-act=list]'); assert.equal(await p.locator(`[data-run=${id}] .paws .on`).count(), sv.paws);
  });
}
test('通し: お手本は記録に残らず、途中で交代できる', {}, async (p) => {
  await p.click('[data-act=list]'); await p.click('[data-run=haru]'); await p.click('[data-act=watch]'); await p.waitForFunction(() => PG.app.live);
  assert.ok((await skipTo(p, "d.state==='run'&&d.V>30", 90)) >= 0); assert.ok(await p.isVisible('#watching'));
  assert.ok((await skipTo(p, "A.screen==='list'", 900)) >= 0); assert.equal(await p.evaluate(() => Object.keys(PG.app.save.best).length), 0);
  await p.click('[data-run=haru]'); await p.click('[data-act=watch]'); await p.waitForFunction(() => PG.app.live); await skipTo(p, "d.state==='run'&&d.V>30", 90);
  await p.click('#watching'); assert.equal(await p.evaluate(() => PG.app.demo), null);
});
test('公開ページの版が替わっても、記録と設定を引きつぐ', {}, async (p) => {
  await p.addInitScript(() => { try { localStorage.clear(); } catch (e) { /* なくてもよい */ } window.claude = { hot: { snapshot: (f) => { window.snap = f; }, ready: (f) => setTimeout(() => f({ save: { best: { haru: { score: 90, paws: 5, mode: 'easy' } }, mode: 'hard', bed: 0, set: { inv: 1 } } }), 30) } }; });
  await p.reload(); await p.waitForFunction(() => window.PG && PG.app && PG.app.screen === 'title');
  assert.equal(await p.textContent('#lever .lv-top'), '加速'); await p.click('[data-act=list]');
  assert.equal(await p.locator('[data-run=haru] .paws .on').count(), 5); assert.equal(await p.getAttribute('[data-mode=hard]', 'aria-pressed'), 'true');
  assert.equal(await p.evaluate(() => window.snap().save.best.haru.score), 90);
});
test('題名が替わる前の記録も、そのまま残る', {}, async (p) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('neko-shuten-1', JSON.stringify({ best: { haru: { score: 88, paws: 4, mode: 'normal' } }, mode: 'normal', bed: 0, set: { inv: 0 } })); });
  await p.reload(); await p.waitForFunction(() => window.PG && PG.app && PG.app.screen === 'title'); await p.click('[data-act=list]');
  assert.equal(await p.locator('[data-run=haru] .paws .on').count(), 4); await p.click('[data-mode=hard]');
  assert.deepEqual(await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('pagu-shuten-1')); return [localStorage.getItem('neko-shuten-1'), s.best.haru.score, s.mode]; }), [null, 88, 'hard']);
});
test('通し: 臨時便を作って走る', {}, async (p) => {
  await p.click('[data-act=list]'); await p.click('[data-act=custom]');
  for (const [k, v] of [['to', 1], ['from', 3], ['season', 'winter'], ['sky', 'night'], ['kind', '普通']]) await p.click(`[data-key=${k}][data-val="${v}"]`);
  await p.click('[data-act=custom-go]'); await p.click('[data-act=start]'); await p.waitForFunction(() => PG.app.live);
  assert.equal(await p.evaluate(() => document.querySelector('#app').classList.contains('night')), true);
  await p.evaluate(() => { PG.app.demo = new Rail.Demo(PG.app.d); }); assert.ok((await skipTo(p, "A.screen==='diary'", 900)) >= 0);
  assert.doesNotMatch(await p.textContent('.diary'), /undefined|NaN|null/);
});

/* ───────── 見た目のきまり ───────── */
const SIZES = [[320, 568], [360, 740], [390, 844], [400, 700], [430, 932], [700, 760], [720, 900], [667, 375], [844, 390], [1024, 768], [1280, 800], [1920, 1080]];
for (const [w, h] of SIZES) {
  test(`見た目: ${w}×${h} で横にはみ出さず、押す所が 44px 以上ある`, { w, h, touch: w < 900 }, async (p) => {
    const check = async (tag) => {
      const bad = await p.evaluate(() => {
        const out = [], W = innerWidth, H = innerHeight, vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.01; };
        if (document.documentElement.scrollWidth > W + 1) out.push('横スクロール ' + document.documentElement.scrollWidth);
        for (const s of ['#sheet', '#over']) { const e = document.querySelector(s); if (e && vis(e) && e.scrollWidth > e.clientWidth + 1) out.push(`${s} が横にはみ出す ${e.scrollWidth}>${e.clientWidth}`); }
        for (const e of document.querySelectorAll('button')) { if (!vis(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) out.push(`小さい: ${e.textContent.trim().slice(0, 12) || e.id} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`); if (r.left < -1 || r.right > W + 1) out.push('画面の外: ' + e.textContent.trim().slice(0, 12)); if (e.scrollWidth > e.clientWidth + 2) out.push(`文字がはみ出す: ${e.textContent.trim().slice(0, 14)}`); }
        for (const e of document.querySelectorAll('#app *')) { if (!e.childNodes.length || e.closest('svg') || !vis(e)) continue; if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 12.9) out.push(`小さい字 ${f}px: ${e.textContent.trim().slice(0, 12)}`); }
        const hud = [...document.querySelectorAll('#dash > *, .strip, .corner')].filter(vis); for (const e of hud) { const r = e.getBoundingClientRect(); if (r.bottom > H + 1 || r.right > W + 1 || r.left < -1) out.push(`はみ出す: ${e.id || e.className} ${r.right.toFixed(0)},${r.bottom.toFixed(0)}`); }
        const D = ['meter', 'info', 'rib', 'btns', 'lever'].map((i) => document.getElementById(i)).filter(vis); for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) { const a = D[i].getBoundingClientRect(), b = D[j].getBoundingClientRect(), x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 2 && y > 2) out.push(`重なる: ${D[i].id} と ${D[j].id} ${x.toFixed(0)}×${y.toFixed(0)}`); }
        // 運転中の札どうしが重ならない
        const P = ['.strip', '.corner', '#sig', '#call .c-hand', '#call b', '#plate', '#memo', '#watching', '#stop', '#pug .pug'].map((q) => [q, document.querySelector(q)]).filter(([, e]) => e && vis(e) && !e.closest('[hidden]')); if (document.querySelector('.wide')) P.push(['#lever', document.querySelector('#lever')].filter(Boolean));
        if (document.querySelector('#app').dataset.screen === 'drive') for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i][1].getBoundingClientRect(), b = P[j][1].getBoundingClientRect(), x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 3 && y > 3) out.push(`重なる: ${P[i][0]} と ${P[j][0]} ${x.toFixed(0)}×${y.toFixed(0)}`); }
        for (const id of ['dist', 'lim', 's-name', 's-arr', 's-now']) { const e = document.getElementById(id); if (vis(e)) { const r = e.getBoundingClientRect(), q = (e.closest('#info') || e.closest('.strip')).getBoundingClientRect(); if (r.right > q.right + 1) out.push(`${id} が枠を出る ${r.right.toFixed(0)}>${q.right.toFixed(0)}`); } }
        return [...new Set(out)];
      });
      assert.deepEqual(bad, [], tag);
    };
    await shot(p, `${w}-1title`); await check('表紙');
    await p.click('[data-act=howto]'); await shot(p, `${w}-2howto`); await check('あそびかた'); await p.keyboard.press('Escape');
    await p.click('[data-act=settings]'); await shot(p, `${w}-3set`); await check('設定'); await p.keyboard.press('Escape');
    await p.click('[data-act=list]'); await shot(p, `${w}-4list`); await check('仕業表');
    await p.click('[data-act=beds]'); await shot(p, `${w}-5beds`); await check('寝床'); await p.click('.sh .rb');
    await p.click('[data-act=custom]'); await check('臨時便'); await p.click('.sh .rb');
    await p.click('[data-run=yuki]'); await shot(p, `${w}-6brief`); await check('点呼'); await p.click('[data-act=start]'); await p.waitForFunction(() => PG.app.live);
    await p.waitForTimeout(350); await shot(p, `${w}-7dwell`); await check('始発駅');
    await p.evaluate(() => { PG.app.demo = new Rail.Demo(PG.app.d); }); await skipTo(p, "d.state==='run'&&d.V>70&&d.nextSignal(250)", 400); await p.evaluate(() => { PG.app.demo = null; }); await p.waitForTimeout(500); await check('運転');
    await p.evaluate(() => { PG.app.d.confirm(); PG.app.d.events.push({ type: 'wave' }); }); await p.waitForTimeout(450); await shot(p, `${w}-8run`); await check('運転: 確認の声と札');
    await p.evaluate(() => { PG.app.d.events.push({ type: 'notice', sec: 55, st: Rail.STATIONS[6] }); }); await p.waitForTimeout(450); await shot(p, `${w}-8note`); await check('運転: いちばん長い知らせ');
    await p.evaluate(() => { PG.app.demo = new Rail.Demo(PG.app.d); }); await skipTo(p, "d.state==='dwell'&&d.log.length>0", 400); await p.evaluate(() => { PG.app.demo = null; PG.app.callT = PG.app.plateT = 0.01; }); await p.waitForTimeout(300); await shot(p, `${w}-8stop`); await check('停車の札');
    await p.evaluate(() => { PG.app.lockT = 0; PG.app.d.events.push({ type: 'locked' }); }); await p.waitForTimeout(300); await shot(p, `${w}-8lock`); await check('停車の札と知らせ');
    await p.click('[data-act=pause]'); await shot(p, `${w}-9pause`); await check('一時停止');
  });
}

/* ───────── 本物の 3D ───────── */
for (const [name, w, h, id] of [['スマホ', 390, 780, 'haru'], ['PC', 1100, 700, 'yoru']]) {
  test(`本物の 3D: ${name}で表紙から走り出すまで、エラーなし`, { w, h, real: true }, async (p) => {
    await p.click('[data-act=list]'); await p.click(`[data-run=${id}]`); await p.waitForFunction(() => PG.app.ready, null, { timeout: 40000 });
    await p.click('[data-act=start]'); await p.waitForFunction(() => PG.app.live);
    await p.evaluate(() => { PG.app.demo = new Rail.Demo(PG.app.d); }); await skipTo(p, "d.state==='run'&&d.V>45", 200); await p.waitForTimeout(1500);
    const g = await p.evaluate(() => ({ chunks: PG.app.stage.chunks.size, calls: PG.app.stage.calls, tris: PG.app.stage.tris })); assert.ok(g.chunks > 5 && g.tris > 20000, JSON.stringify(g)); await shot(p, 'real-' + id);
  });
}

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); return fs.createReadStream(f).pipe(r); });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const list = tests.filter((t) => new RegExp(only).test(t.name)), t0 = Date.now(); let i = 0, ng = 0;
  const run = async () => {
    while (i < list.length) {
      const { name, o, f } = list[i++], c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, hasTouch: !!o.touch, isMobile: !!o.touch }), p = await c.newPage(), errs = [], t = Date.now();
      p.setDefaultTimeout(12000);
      p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); p.on('response', (r) => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
      if (!o.real) await p.route('**/js/stage.js', (r) => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
      let err = null; try { await p.goto(url); await p.waitForFunction(() => window.PG && PG.app && PG.app.screen === 'title', null, { timeout: 40000 }); await f(p); assert.deepEqual(errs, [], 'ブラウザのエラー'); } catch (e) { err = e; ng++; await shot(p, 'fail-' + (i - 1)); }
      console.log(`${err ? '✗' : '✓'} ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)${err ? '\n    ' + String(err.message).split('\n').slice(0, 24).join('\n    ') : ''}`);
      await c.close();
    }
  };
  await Promise.all(Array.from({ length: 4 }, run)); await b.close(); srv.close();
  console.log(`${list.length - ng} / ${list.length} 通過 (${((Date.now() - t0) / 1000).toFixed(0)}s)`); process.exit(ng ? 1 : 0);
})();
