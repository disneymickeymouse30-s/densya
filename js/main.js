/*
 * main.js  画面の行き来、運転中の表示、操作、音、保存
 */
(function () {
  'use strict';
  const PG = window.PG, R = window.Rail, UI = PG.UI;
  const $ = (s, el) => (el || document).querySelector(s);
  const { clamp, clockText } = R;
  const KEY = 'pagu-shuten-1', OLD = 'neko-shuten-1'; // OLD は、題名が替わる前の記録
  const app = $('#app'), world = $('#world'), sheet = $('#sheet'), over = $('#over');
  const calm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false;

  /* ───────── 保存 ───────── */
  const save = { best: {}, mode: 'easy', bed: 0, told: 0, custom: { from: 5, to: 7, season: 'summer', sky: 'sunset', kind: '普通' }, set: { se: 0.8, bgm: 0.5, inv: 0, stopcam: 1, motion: calm ? 0 : 1, tier: -1 } };
  function take(q) { if (!q) return; Object.assign(save.set, q.set); Object.assign(save.custom, q.custom); for (const k of ['best', 'mode', 'bed', 'told']) if (q[k] !== undefined) save[k] = q[k]; if (!R.MODES[save.mode]) save.mode = 'easy'; }
  try { take(JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD) || 'null')); } catch (e) { /* 保存できない環境でも遊べる */ }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); localStorage.removeItem(OLD); } catch (e) { /* 同上 */ } };
  const paws = () => R.RUNS.reduce((n, r) => n + (save.best[r.id] ? save.best[r.id].paws : 0), 0);
  const bedId = () => (PG.BEDS[save.bed] || PG.BEDS[0]).id;

  const A = (PG.app = { screen: 'boot', stack: [], paused: false, d: null, demo: null, run: null, live: false, cam: 'cab', snd: new PG.Sound(), save, back: 'list', ready: false, pend: null });
  const snd = A.snd; snd.vol = { se: save.set.se, bgm: save.set.bgm };

  /* ───────── 部品 ───────── */
  const meter = new PG.Meter($('#meter')), watch = new PG.Watch($('#watch')), ribbon = new PG.Ribbon($('#ribbon')), glass = new PG.Glass($('#glass'));
  const lever = (A.lever = new PG.Lever($('#lever'), (n, prev) => {
    if (!A.d || !A.live) return;
    A.d.setNotch(n); snd.play('notch', { n, prev });
    if (navigator.vibrate && A.touch) try { navigator.vibrate(7); } catch (e) { /* 振動なし */ }
  }));
  lever.flip(!!save.set.inv);
  $('#b-pause').innerHTML = PG.icon('pause'); $('#b-cam').innerHTML = PG.icon('eye', 25);
  $('#b-yoshi .k-i').innerHTML = PG.HAND; $('#b-horn .k-i').innerHTML = PG.icon('horn', 25); $('#call .c-hand').innerHTML = PG.HAND;
  $('#t-sign').innerHTML = UI.sign(); $('#t-pug').innerHTML = PG.pugSVG('belly', bedId(), { zzz: true });
  const el = {}; for (const k of ['s-lab', 's-name', 's-al', 's-arr', 's-state', 's-now', 'sig', 'sig-i', 'sig-n', 'sig-d', 'memo', 'plate', 'call', 'stop', 'dist', 'unit', 'far-l', 'lim', 'nx', 'nx-d', 'nx-v', 'b-yoshi', 'b-horn', 'pug', 'glare', 'card', 'watching', 'live']) el[k] = $('#' + k);
  const gh = $('.s-line .gh'), me = $('.s-line .me'), bub = $('#pug .bub'), pugIn = $('#pug .c-in');
  const text = (n, t) => { if (n._t !== t) { n._t = t; n.textContent = t; } };
  const say = (t) => { el.live.textContent = t; };

  /* ───────── 画面 ───────── */
  function show(name, html) {
    A.screen = name; app.dataset.screen = name;
    sheet.innerHTML = html || ''; PG.softAll(sheet); sheet.scrollTop = 0;
    if (name !== 'drive') { A.live = false; glass.set(false); for (const k of ['memo', 'plate', 'call', 'stop', 'sig', 'watching']) el[k].hidden = true; }
    app.classList.toggle('night', name === 'drive' && !!A.night);
    fit();
  }
  function openOver(name, html, dim) {
    if (!A.stack.includes(name)) A.stack.push(name);
    over.innerHTML = html; PG.softAll(over); over.className = dim ? 'dim' : ''; over.hidden = false; over.scrollTop = 0;
    const f = $('.btn.main, .rb', over); if (f) f.focus({ preventScroll: true });
  }
  const DRAW = {
    howto: () => openOver('howto', UI.howto({ inv: save.set.inv })), settings: () => openOver('settings', UI.settings(save.set)),
    pause: () => openOver('pause', UI.pause({ text: `${A.run.no} ${A.run.kind}　${R.STATIONS[A.run.to].name}ゆき。もなかは、そのまま寝ています。` }), true),
  };
  function closeOver() { A.stack.pop(); const t = A.stack[A.stack.length - 1]; if (t) DRAW[t](); else { over.hidden = true; over.innerHTML = ''; } }
  function clearOver() { A.stack = []; over.hidden = true; over.innerHTML = ''; }
  const goList = () => { clearOver(); A.paused = false; A.pend = null; snd.suspend(false); snd.hush(); snd.bgm('title'); show('list', UI.list({ best: save.best, mode: save.mode, bed: save.bed, paws: paws() })); if (A.scene !== 'title') attract(); };
  const goTitle = () => { clearOver(); snd.bgm('title'); $('#t-pug').innerHTML = PG.pugSVG('belly', bedId(), { zzz: true }); show('title'); if (A.scene !== 'title') attract(); };

  /* ───────── 大きさ ───────── */
  function fit() {
    const w = app.clientWidth, h = app.clientHeight, wide = w >= h * 1.02;
    app.style.setProperty('--vh', h / 100 + 'px'); app.style.setProperty('--vw', w / 100 + 'px');
    app.classList.toggle('wide', wide); app.classList.toggle('low', wide && h < 480); A.wide = wide; A.lineW = 0;
    const b = world.getBoundingClientRect(); A.seen = b.width > 4 && b.height > 4;
    app.classList.toggle('tight', A.screen === 'drive' && b.height < 360);
    if (A.stage && A.seen) { A.stage.drop = A.screen === 'drive' && !wide ? 0.15 : 0; A.stage.shift = wide && (A.screen === 'title' || A.screen === 'boot') ? 0.2 : 0; A.stage.resize(b.width, b.height); }
    if (A.screen === 'drive') { lever.layout(); ribbon.layout(); if (glass.on) glass.layout(); }
  }
  if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(app); else window.addEventListener('resize', fit);

  /* ───────── 表紙で走る列車 ───────── */
  const SCENES = { yuki: [7060, 14], haru: [2900, 17], natsu: [7560, 18], aki: [8060, 17], yoru: [420, 16] };
  const seat = (d, x, v) => {
    d.train.x = x; d.train.v = v; d.state = 'run'; d.stateT = 0;
    d.next = d.stops.findIndex((q) => !q.pass && q.x > x + 60); if (d.next < 0) d.next = d.stops.length - 1; d.cur = Math.max(0, d.next - 1);
    d.clock = d.target.arr - (d.target.x - x) / Math.max(12, v) - 8; d.updateSignals();
  };
  A.seat = seat;
  async function attract() {
    if (!A.stage) return;
    const h = A.hour === undefined ? new Date().getHours() : A.hour, id = h >= 4 && h < 6 ? 'yuki' : h >= 6 && h < 10 ? 'haru' : h >= 10 && h < 16 ? 'natsu' : h >= 16 && h < 19 ? 'aki' : 'yoru';
    const run = R.RUNS.find((r) => r.id === id), [x, v] = SCENES[id], d = new R.Drive(A.stage.line, run, { mode: 'normal' });
    seat(d, x, v); A.scene = 'title'; A.d = d; A.demo = new R.Demo(d); A.live = false; A.paused = false;
    await A.stage.load(run, x);
  }

  /* ───────── 点呼から乗務へ ───────── */
  async function openBrief(run, back, auto) {
    clearOver(); A.paused = false; snd.suspend(false); snd.hush();
    A.run = run; A.back = back || 'list'; A.ready = false; A.pend = auto || null; A.scene = 'run'; A.demo = null; A.live = false;
    const d = (A.d = new R.Drive(A.stage.line, run, { mode: save.mode })); A.hold = true;
    snd.bgm('title'); show('brief', UI.brief({ run, stops: d.stops, mode: save.mode, back: A.back, bed: bedId() }));
    const L = $('.load'), t = (s) => { if (L.isConnected) L.textContent = s; };
    t('沿線の景色を用意しています'); if (auto) $('.sheet.brief .main').classList.add('on');
    const ok = await A.stage.load(run, d.train.x, (p) => t(`沿線の景色を用意しています ${Math.round(p * 100)}%`));
    if (!ok || A.d !== d) return;
    t(''); A.ready = true; if (A.pend) begin(A.pend);
  }
  function begin(kind) {
    if (!A.ready) { A.pend = kind; const L = $('.load'); if (L) L.textContent = 'まもなく出発します。' + L.textContent; return; }
    const d = A.d, run = A.run; A.pend = null; A.hold = false; A.live = true; A.watch = kind === 'watch'; A.demo = A.watch ? new R.Demo(d) : null;
    A.night = A.stage.P0.night > 0.8; A.cam = 'cab'; A.mel = false; A.paused = false; A.hint = ''; A.coach = new R.Coach(d); el.memo.hidden = true; A.cardOn = false; A.queue = []; A.plateT = 0; A.callT = 0; A.bubT = 0; A.doneT = 0; A.pose = ''; A.look = ''; A.cardK = ''; A.tip = null; A.lockT = 0; for (const k of ['plate', 'call']) el[k].hidden = true; bub.hidden = true;
    show('drive'); glass.set(run.weather === 'rain'); lever.sync(-4); lever.force(null); el['b-cam'] = $('#b-cam');
    $('#rib').classList.toggle('plain', !d.mode.ribbon); $('#ribbon').hidden = !d.mode.ribbon; el.card.hidden = d.mode.ribbon; el.watching.hidden = !A.watch;
    fit(); snd.bgm('drive');
    depart(); say(`${run.title}。${clockText(d.stops[0].dep)} に発車します。`);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  /* ───────── 運転中のお知らせ ───────── */
  function plate(t, sec, warn) { el.plate.hidden = true; void el.plate.offsetWidth; el.plate.textContent = PG.soft(t); el.plate.className = warn ? 'warn' : ''; el.plate.hidden = false; A.plateT = sec || 2.6; }
  function call(t, go) { const b = $('b', el.call); el.call.hidden = true; void el.call.offsetWidth; b.textContent = t; el.call.className = go ? 'go' : ''; el.call.hidden = false; A.callT = go ? 1.5 : 1.35; }
  function bubble(t, sec) { bub.hidden = true; void bub.offsetWidth; bub.textContent = t; bub.hidden = false; A.bubT = sec || 1.9; }
  function shake() { el.pug.classList.remove('jolt'); void el.pug.offsetWidth; el.pug.classList.add('jolt'); }
  /** 停車中の札。entry が無いのは始発駅 */
  function depart(entry) {
    A.stopE = entry || null; A.cardOn = true;
    el.stop.innerHTML = (entry ? UI.stopCard(entry) : UI.startCard(A.run)) + (A.d.state === 'done' ? '' : `<p class="dep"><span>発車まで<b></b></span><button class="btn small" data-act="skip">${PG.icon('skip', 18)}早送り</button></p>`);
    A.depT = $('.dep b', el.stop); A.depB = $('.dep button', el.stop); el.stop.hidden = false;
  }
  const WHY = { jerk: 'いまの、急だった', curve: 'カーブが速い', stop: 'がくん、ときた', horn: 'ふえの音…', slip: '車輪がすべった', deer: 'ブフッ' };
  const ON = {
    locked() { if (A.lockT > 0) return; A.lockT = 4; plate('発車の合図があるまで動きません', 1.8); },
    pug_stir(e) { if (A.bubT <= 0) bubble(WHY[e.why] || 'フガ…', 1.8); shake(); if (Math.random() < 0.5) snd.play('bark', { soft: true }); },
    pug_wake() { bubble('ブヒッ!?', 2.6); shake(); snd.play('bark'); plate('もなかが起きてしまいました', 2.4, true); say('もなかが起きてしまいました'); },
    confirm(e) { call(e.text + '!'); snd.play('yoshi'); el['b-yoshi'].classList.add('on'); setTimeout(() => el['b-yoshi'].classList.remove('on'), 160); say(e.text); },
    confirm_none() { snd.play('none'); },
    horn() { snd.play('horn'); },
    wave() { setTimeout(() => snd.play('kids'), 900); plate('手をふってくれました', 2.2); },
    deer_flee(e) { snd.play('deer'); if (!e.self) plate('シカがよけてくれました', 2.2); },
    deer_miss() { plate('シカの前で急ブレーキ。早めに警笛を', 2.6, true); },
    door_close() { snd.play('close'); },
    door_open() { snd.play('open'); },
    go(e) { snd.play('go'); call('発車!', true); el.stop.hidden = true; A.cardOn = false; void e; say('発車'); },
    jolt(e) { snd.play('stop', { u: e.u }); if (e.u > 1.7) shake(); },
    eb() { snd.play('eb'); },
    notice(e) { snd.play('limit'); plate(`前の列車がおくれています。${e.st.name}から先は ${e.sec} 秒おくれます`, 5.4); },
    ats(e) { snd.play('ats'); plate(e.why === 'signal' ? '信号の速度を超えました。自動でブレーキ' : '制限速度を超えました。自動でブレーキ', 3, true); },
    ats_end() { plate('ブレーキが戻りました', 1.6); },
    red() { snd.play('ats'); plate('停止信号を越えました。非常ブレーキ', 3.4, true); },
    pass_signal() { /* 札は hud() が出し替える */ },
    spot(e) { if (e.thing.kind === 'kid') { if (!A.demo) A.tip = ['踏切に、手をふる子がいます。警笛で返事を', 7]; } else if (!A.demo) A.tip = ['線路にシカ! 早めに警笛を', 7]; },
    pass(e) { plate(`${e.st.name} 通過　${UI.timeText(e.time)}`, 2.6); snd.play('limit'); },
    short(e) { plate(`停止位置まで あと ${e.d.toFixed(1)} m。もう少し前へ`, 3); },
    overrun() { plate('行きすぎました', 2.4, true); },
    skip() { snd.play('tap'); },
    arrive(e) {
      const q = e.entry, t = q.score.total; A.mel = false; A.arrT = 0; A.tip = null;
      setTimeout(() => snd.play(q.over ? 'bad' : t >= 84 ? 'good' : t >= 55 ? 'ok' : 'bad'), 350);
      depart(q); lever.go(-4); if (q.over) plate('位置を直したので 20 秒おくれます', 3);
      say(`${q.st.name}。${UI.posWord(q)}。位置 ${UI.posText(q.pos)}、時刻 ${UI.timeText(q.time)}`);
    },
    done(e) { A.result = e.result; A.doneT = save.set.stopcam ? 5.2 : 3.4; snd.play('open'); setTimeout(() => snd.play('fanfare'), 1100); if (A.d.state === 'done') depart(A.stopE); },
  };
  function finish() {
    const res = A.result, run = A.run, was = save.best[run.id], had = paws(); let isBest = false, unlocked = null;
    if (!A.watch && !run.extra) {
      if (!was || res.score > was.score) { save.best[run.id] = { score: res.score, paws: res.paws, mode: save.mode }; isBest = !!was; }
      const now = paws(); unlocked = PG.BEDS.find((b) => b.need > had && b.need <= now) || null; if (unlocked) save.bed = PG.BEDS.indexOf(unlocked); store();
    }
    const i = R.RUNS.findIndex((r) => r.id === run.id), next = i >= 0 ? R.RUNS[(i + 1) % R.RUNS.length] : null;
    snd.hush(); snd.bgm('title');
    if (A.watch) { goList(); return; }
    show('diary', UI.diary({ res, run, isBest, bed: bedId(), unlocked, next, pose: res.sleep >= 70 ? 'belly' : res.sleep >= 45 ? 'curl' : res.wakes ? 'awake' : 'down' }));
    for (let k = 0; k < res.paws; k++) setTimeout(() => { if (A.screen === 'diary') snd.play('stamp', { i: k }); }, 330 + k * 220);
    say(`もなか日誌。${res.score} 点、肉球 ${res.paws} つ`);
  }

  /* ───────── 先輩のメモ ───────── */
  // 何を言うかは rail.js の Coach が決める。ここは言いまわしだけ
  const UP = () => (save.set.inv ? '下' : '上'), DOWN = () => (save.set.inv ? '上' : '下'), NN = (c) => R.notchName(c.n);
  const MEMO = {
    ask: () => '出発信号をたしかめて「ヨシ!」。', wait: () => 'ヨシ! 合図が出たら動けます。',
    go: () => `レバーを${DOWN()}へ、1 段ずつ。急ぐと、もなかが起きます。`, more: (c) => `いい調子。${Math.round(c.v / 5) * 5} km/h くらいまで出します。`,
    coast: () => 'もう十分です。N に戻して、すべらせます。', coasting: () => 'N ですべらせます。オレンジの帯が肉球に届いたら、ブレーキ。',
    add: (c) => `少し遅いです。${NN(c)} で足しましょう。`, climb: (c) => `上り坂です。${NN(c)} で登ります。`, descend: (c) => `下り坂です。${NN(c)} でおさえます。`,
    limit: (c) => `この先、制限 ${c.v}。${NN(c)} で、ゆっくり落とします。`, early: () => '早く着きそうです。B1 で少し落とします。', release: () => 'ブレーキはもう大丈夫。N に戻します。',
    auto: () => '速すぎたので、自動でブレーキ中。N で待ちます。', red: (c) => `この先、停止信号。${NN(c)} で、手前に止まります。`, stay: () => '信号が変わるまで、ここで待ちます。',
    near: (c) => (c.n === 0 ? 'もうすぐブレーキです。N に戻して待ちます。' : 'もうすぐブレーキです。手をレバーに。'),
    brake: (c) => `ブレーキです。レバーを${UP()}へ、${NN(c)} まで。`, harder: (c) => `行きすぎそう。${NN(c)} へつよめます。`, softer: (c) => `手前で止まりそう。${NN(c)} へゆるめます。`, keep: () => 'ちょうどいい。点線の先が、骨に重なっています。',
    ease: () => 'もうすぐ。B1 へゆるめて「がくん」を消します。', soon: () => 'B1 のまま、そっと止まります。', loose: () => 'まだ手前です。N へゆるめます。', almost: (c) => `あと ${c.m.toFixed(1)} m。そのまま、すべらせます。`,
    creep: (c) => `あと ${c.m.toFixed(1)} m。P1 でそっと前へ。すぐ B1 へ。`, late: () => '行きすぎです。B2 で止めます。',
  };
  function nextLimit(d) { let b = null; for (const c of d.constraints(620)) if (c.d > 0 && c.v < Math.min(d.limit, 200) && (!b || c.d < b.d - 1 || (c.d < b.d + 1 && c.v < b.v))) { b = c; break; } return b; }

  /* ───────── 毎コマの表示 ───────── */
  function hud(d, dt) {
    const st = d.state, tg = st === 'dwell' || st === 'closing' || st === 'ready' || st === 'run' ? d.target : d.stops[d.cur], V = d.V;
    const far = d.dist, soon = st === 'run' && far < 420;
    text(el['s-lab'], st === 'done' ? '終点' : soon ? 'まもなく' : 'つぎは'); text(el['s-name'], tg.st.name); text(el['s-al'], st === 'run' || st === 'done' ? '着' : '発'); text(el['s-arr'], clockText(st === 'run' || st === 'done' ? tg.arr : d.stops[d.cur].dep)); text(el['s-now'], clockText(d.clock));
    const late = st === 'run' ? d.lateness() : 0, k = Math.abs(late) < 4 ? '' : late > 0 ? 'late' : 'early';
    text(el['s-state'], st === 'run' && k ? `${Math.abs(late) < 100 ? Math.round(Math.abs(late)) + '秒' : Math.floor(Math.abs(late) / 60) + '分'} ${late > 0 ? 'おくれ' : '早い'}` : st === 'run' ? '定刻' : 'いま'); if (el['s-state'].className !== k) el['s-state'].className = k;
    const a = d.stops[d.cur].x, L = Math.max(1, tg.x - a), W = A.lineW || (A.lineW = $('.s-line').clientWidth - 24), px = (x) => (clamp((x - a) / L, 0, 1) * W).toFixed(1);
    me.style.transform = `translateX(${px(d.train.x)}px)`; gh.style.transform = `translateX(${px(st === 'run' ? d.scheduled() : a)}px)`;
    // 速度計と残り
    const nx = st === 'done' ? null : nextLimit(d), lim = Math.round(d.limit);
    meter.update(V, lim, nx ? nx.v : null, dt || 0.016); watch.update(d.clock);
    text(el['far-l'], st === 'done' ? 'おつかれさま' : far < 0 && st === 'run' ? '行きすぎ' : st === 'run' ? 'あと' : 'つぎの駅まで'); const m = Math.abs(far);
    if (st === 'done') { text(el.dist, '終点'); text(el.unit, ''); } else { text(el.dist, m < 20 ? m.toFixed(1) : String(Math.round(m))); text(el.unit, 'm'); }
    text(el.lim, String(lim)); el.nx.hidden = !nx; if (nx) { text(el['nx-d'], `あと${Math.round(nx.d / 10) * 10}m`); text(el['nx-v'], nx.v === 0 ? '停止' : String(nx.v)); el.nx.classList.toggle('near', V > nx.v + 1 && (V * V - nx.v * nx.v) / (7.2 * Math.max(8, nx.d)) > 1); }
    // 信号
    const g = d.nextSignal(d.mode.id === 'hard' ? 0 : 430), ask = !!d.asking;
    el.sig.hidden = !g || st === 'dwell' || st === 'closing' || st === 'done' || (st === 'run' && d.target && g.x > d.target.x); if (g) { const key = g.i + g.aspect; if (A.look !== key) { A.look = key; el['sig-i'].innerHTML = PG.signalSVG(g.aspect); const v = R.ASPECT[g.aspect].v; text(el['sig-n'], R.ASPECT[g.aspect].name + (v > 0 && v < 900 ? ` ${v}` : '')); } text(el['sig-d'], `${g.name}　${Math.max(0, Math.round((g.x - d.train.x) / 10) * 10)}m`); }
    el.sig.classList.toggle('ask', ask); el['b-yoshi'].classList.toggle('ask', ask);
    lever.force(d.state === 'run' && d.force < 0 && d.force < d.notch ? d.force : null);
    if (d.mode.ribbon) { A.odd = !A.odd; if (A.odd || !dt) ribbon.draw(d, dt * 2, A.night); } else card(d);
    // もなか
    const pose = d.pug.pose; if (pose !== A.pose) { A.pose = pose; pugIn.innerHTML = PG.pugSVG(pose, bedId(), { zzz: pose === 'belly' || pose === 'curl' }); }
    const fx = clamp(-(d.lateral || 0), -1.2, 1.2) * 3.2, fr = clamp(d.train.felt || 0, -4, 3); el.pug.style.transform = save.set.motion ? `translate(${fx.toFixed(1)}px,${(Math.abs(fr) * 0.35).toFixed(1)}px) rotate(${(fx * 0.35).toFixed(2)}deg)` : '';
    // 停車の札。ホームからの景色といっしょに引っこめる
    if (A.cardOn && ((st === 'closing' && d.stateT > 2) || st === 'ready' || st === 'run')) { A.cardOn = false; el.stop.hidden = true; }
    el.watching.hidden = !A.watch || (A.wide && A.cardOn);
    if (A.cardOn && A.depT) { const w = Math.max(0, Math.ceil(d.stops[d.cur].dep - d.clock)); text(A.depT, `${Math.floor(w / 60)}:${String(w % 60).padStart(2, '0')}`); A.depB.disabled = st !== 'dwell' || d.closeAt - d.clock < 2; }
    // メモ
    const c = d.mode.hint && !A.demo ? A.coach.step(dt) : null; let h = c ? MEMO[c.id](c) : '', key = c ? c.id + c.n : '';
    lever.tip(c && c.n !== undefined && c.n !== d.notch ? c.n : null);
    if (A.tip) { A.tip[1] -= dt; h = key = A.tip[0]; if (A.tip[1] <= 0 || !d.things.some((q) => q.state === 'wait' && q.x > d.train.x)) A.tip = null; }
    if (key !== A.hint) { A.hint = key; el.memo.hidden = true; if (h) { void el.memo.offsetWidth; text(el.memo, PG.soft(h)); el.memo.hidden = false; } } else if (h) text(el.memo, PG.soft(h));
    for (const [t, n] of [['plateT', el.plate], ['callT', el.call], ['bubT', bub]]) if (A[t] > 0) { A[t] -= dt; if (A[t] <= 0) n.hidden = true; }
    if (A.lockT > 0) A.lockT -= dt;
  }
  function card(d) { const k = d.next + d.state + Math.round(d.shift); if (A.cardK === k) return; A.cardK = k; el.card.innerHTML = d.stops.slice(d.cur, d.cur + 4).map((q, i) => `<li class="${d.cur + i === d.next ? 'on' : ''}"><span>${q.st.name}</span><span>${q.pass ? '通過' : clockText(q.arr)}</span><span>${q.pass ? clockText(q.arr) : clockText(q.dep)}</span></li>`).join(''); }

  function sound(d, view, dt) {
    const run = A.run || d.run, s = d.path.s(d.train.x), f = run.dir; let bell = null;
    for (const c of R.CROSSINGS) { const q = (c - s) * f; if (q > -170 && q < 260 && (!bell || Math.abs(q) < Math.abs(bell.d))) bell = { d: q, side: 1 }; }
    snd.update({ V: d.V, u: d.train.u, x: d.train.x, n: d.effective, tunnel: R.TUNNELS.some((t) => s > t[0] && s < t[1]), bridge: R.BRIDGES.some((t) => s > t[0] && s < t[1] + 30), lateral: d.lateral || 0, rain: run.weather === 'rain', coast: s > 8000, season: run.season, night: A.stage.P0.night, bell, station: d.state !== 'run', sleep: d.pug.awake ? 0 : d.pug.depth, paused: A.paused }, dt);
    snd.duck(d.state === 'dwell');
    for (const o of A.stage.traffic.list) { if (o.was > 0 && o.rel <= 8 && o.was > 8) snd.play('pass'); o.was = o.rel; }
  }

  /* ───────── 1 コマ ───────── */
  /** 運転を dt 秒進める(描画なし) */
  function advance(dt) {
    const d = A.d, n = Math.max(1, Math.ceil(dt / 0.0168)), h = dt / n;
    for (let i = 0; i < n; i++) {
      if (A.demo) A.demo.step(h);
      d.step(h);
    }
    if (A.live) {
      if (A.demo && lever.n !== d.notch) { const p = lever.n; lever.sync(d.notch); snd.play('notch', { n: d.notch, prev: p }); }
      if (d.state === 'dwell' && !A.mel && d.clock > d.closeAt - snd.len(d.stops[d.cur].st.id) - 0.5) { A.mel = true; snd.melody(d.stops[d.cur].st.id); }
      if (A.doneT > 0) { A.doneT -= dt; if (A.doneT <= 0) { finish(); return; } }
      for (const e of d.events.splice(0)) if (ON[e.type]) ON[e.type](e);
    } else {
      d.events.length = 0;
      if (A.scene === 'title' && d.state === 'done' && d !== A.gone) { A.gone = d; setTimeout(() => { if (A.d === d && A.scene === 'title') attract(); }, 7000); }
    }
  }
  function pickView(d) {
    if (A.screen !== 'drive') return A.scene === 'title' ? 'title' : 'stop';
    if (save.set.stopcam && A.cam !== 'out' && ((d.state === 'dwell' && (d.stateT > 0.9 || (A.stopE && A.stopE.over))) || (d.state === 'closing' && d.stateT < 2) || (d.state === 'done' && A.doneT < 4.4))) return 'stop';
    return A.cam;
  }
  let last = 0, skip = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const ms = now - last; last = now; if (!A.stage || !A.d || document.hidden) return;
    const dt = Math.min(ms, 120) / 1000, d = A.d;
    if (A.screen === 'drive') lever.step(dt);
    if (!A.paused && !A.hold && !(A.screen !== 'drive' && !A.seen)) advance(dt);
    if (A.d !== d) return;
    if (A.stage.own && A.seen && !(A.paused && A.still > 3)) {
      A.still = A.paused ? (A.still || 0) + 1 : 0;
      // 紙の画面のうしろは、半分のコマ数で足りる
      skip = A.screen === 'drive' || A.screen === 'title' ? 0 : 1 - skip;
      A.lag = (A.lag || 0) + (A.paused ? 0 : dt);
      if (!skip) { const v = pickView(d); if (v !== A.viewNow) { A.viewNow = v; } A.stage.motion = save.set.motion; A.stage.update(d, A.lag, v); A.lag = 0; A.stage.render(); if (!A.stage.loading) A.stage.pace(ms); el.glare.style.opacity = A.screen === 'drive' ? A.stage.glare.toFixed(2) : 0; }
    }
    if (A.screen === 'drive') { if (!A.paused) { hud(d, dt); sound(d, A.viewNow, dt); if (glass.on) { const v = A.viewNow; $('#glass').style.visibility = v === 'cab' || v === 'pug' ? '' : 'hidden'; if (v === 'cab' || v === 'pug') glass.step(dt, d.V, A.stage.inTun); } } }
  }

  /* ───────── 操作 ───────── */
  function pauseNow() { if (A.screen !== 'drive' || A.paused || A.doneT > 0) return; A.paused = true; snd.play('tap'); snd.suspend(true); DRAW.pause(); }
  function resume() { clearOver(); A.paused = false; A.still = 0; snd.suspend(false); }
  const CAMS = ['cab', 'pug', 'out'], CAMN = { cab: '運転台', pug: 'パグの目の高さ', out: '沿線から' };
  const ACT = {
    list: goList, title: goTitle, howto: () => DRAW.howto(), settings: () => DRAW.settings(), close: closeOver, resume,
    beds: () => show('beds', UI.beds({ bed: save.bed, paws: paws() })),
    bed: (b) => { save.bed = +b.dataset.bed; store(); snd.play('bark', { soft: true }); ACT.beds(); },
    mode: (b) => { save.mode = b.dataset.mode; store(); const y = sheet.scrollTop; goList(); sheet.scrollTop = y; const q = $(`[data-mode="${save.mode}"]`); if (q) q.focus({ preventScroll: true }); },
    run: (b) => openBrief(R.RUNS.find((r) => r.id === b.dataset.run), 'list'),
    custom: () => show('custom', UI.custom(save.custom)),
    pick: (b) => { const k = b.dataset.key, v = b.dataset.val; save.custom[k] = k === 'from' || k === 'to' ? +v : v; store(); const y = sheet.scrollTop; ACT.custom(); sheet.scrollTop = y; const q = $(`[data-key="${k}"][data-val="${v}"]`); if (q) q.focus({ preventScroll: true }); },
    'custom-go': () => openBrief(UI.customRun(save.custom), 'custom'),
    start: () => begin('play'), watch: () => begin('watch'),
    again: () => openBrief(A.run, A.run.extra ? 'custom' : 'list', A.watch && A.screen === 'drive' ? 'watch' : 'play'),
    takeover: () => { A.demo = null; A.watch = false; el.watching.hidden = true; plate('ここからは自分で運転します', 2.2); },
    pause: pauseNow, cam: () => { A.cam = CAMS[(CAMS.indexOf(A.cam) + 1) % 3]; plate(CAMN[A.cam], 1.2); },
    skip: () => { if (A.d) A.d.skipWait(); },
    set: (b) => { const k = b.dataset.key; save.set[k] = +b.dataset.val; store(); apply(k); const y = over.scrollTop; DRAW.settings(); over.scrollTop = y; const q = $(`[data-key="${k}"][data-val="${b.dataset.val}"]`, over); if (q) q.focus({ preventScroll: true }); },
    wipe: (b) => { if (b.dataset.sure) { save.best = {}; save.bed = 0; store(); b.textContent = '消しました'; b.disabled = true; } else { b.dataset.sure = 1; b.textContent = '本当に消す'; b.style.background = 'var(--yellow)'; } },
  };
  function apply(k) {
    if (k === 'inv') lever.flip(!!save.set.inv);
    if (k === 'se' || k === 'bgm') snd.setVol(k, save.set[k]);
    if (k === 'tier' && A.stage) { const t = save.set.tier; A.stage.auto = t < 0; if (t >= 0) { A.stage.scale = 1; A.stage.setTier(t); fit(); } }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    wake(); const f = ACT[b.dataset.act]; if (!f) return;
    if (!['pause', 'skip', 'mode', 'bed'].includes(b.dataset.act)) snd.play(['run', 'custom', 'beds', 'list', 'title'].includes(b.dataset.act) ? 'page' : 'tap');
    if (e.detail && b.closest('#hud')) b.blur();
    f(b);
  });
  document.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.set; if (!k) return; save.set[k] = e.target.value / 100; store(); wake(); apply(k); });
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.set === 'se') snd.play('ok'); });
  function wake() { if (!snd.ctx) { snd.start(); if (snd.want) { const w = snd.want; snd.want = null; snd.bgm(w); } } else if (!A.paused) snd.start(); }
  const tapKey = (id, f) => el[id].addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); wake(); A.touch = e.pointerType === 'touch'; el[id].classList.add('on'); setTimeout(() => el[id].classList.remove('on'), 150); f(); });
  const confirmNow = () => { if (A.live && !A.paused && !A.demo) A.d.confirm(); }, hornNow = () => { if (A.live && !A.paused && !A.demo) A.d.horn(); };
  tapKey('b-yoshi', confirmNow); tapKey('b-horn', hornNow);
  for (const [id, f] of [['b-yoshi', confirmNow], ['b-horn', hornNow]]) el[id].addEventListener('click', (e) => { if (e.detail === 0) f(); }); // キーボードで押したとき
  $('#lever').addEventListener('pointerdown', (e) => { wake(); A.touch = e.pointerType === 'touch'; if (A.demo && A.live) ACT.takeover(); }, true);
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key;
    if (A.stack.length) { if (k === 'Escape' || ((k === 'p' || k === 'P') && A.stack[A.stack.length - 1] === 'pause')) { e.preventDefault(); if (A.stack[A.stack.length - 1] === 'pause') resume(); else closeOver(); } return; }
    if (A.screen !== 'drive') { if (k === 'Escape') { const b = $('.sh .rb', sheet); if (b) b.click(); } return; }
    const f = document.activeElement, onBtn = f && f.tagName === 'BUTTON' && f !== document.body; wake();
    const mv = (n) => { if (A.demo) ACT.takeover(); n(); };
    if (k === 'ArrowUp' || k === 'w' || k === 'W') mv(() => lever.nudge(-1)); else if (k === 'ArrowDown' || k === 's' || k === 'S') mv(() => lever.nudge(1));
    else if (k === ' ' && !onBtn) { if (!e.repeat) { if (A.d.state === 'dwell') A.d.skipWait(); else confirmNow(); } } else if (k === 'h' || k === 'H') { if (!e.repeat) hornNow(); }
    else if (k === 'n' || k === 'N') mv(() => lever.go(0)); else if (k === 'x' || k === 'X') mv(() => lever.go(R.NOTCH_MIN)); else if (k === 'c' || k === 'C') ACT.cam(); else if (k === 'p' || k === 'P' || k === 'Escape') pauseNow(); else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseNow(); snd.suspend(true); } else { last = performance.now(); if (!A.paused) snd.suspend(false); } });

  /* ───────── 起動 ───────── */
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function boot() {
    fit(); requestAnimationFrame(frame);
    const sample = 'パグと終点まで首輪あ', F = document.fonts;
    if (F && F.load) await Promise.race([Promise.all([F.load('900 40px Maru', sample), F.load('700 40px Maru', sample), F.load('400 40px Pop', sample), F.load('600 40px Klee', sample)]).catch(() => {}), wait(5000)]);
    const view = $('#view');
    try {
      const small = Math.min(screen.width, screen.height) < 700 || (navigator.hardwareConcurrency || 4) <= 4, t = save.set.tier;
      A.stage = new PG.Stage(view, { tier: t >= 0 ? t : small ? 1 : 2 }); A.stage.auto = t < 0;
    } catch (e) {
      $('.t-load').innerHTML = 'この端末では 3D の景色を表示できませんでした。<br>別のブラウザか、別の端末でお試しください。'; if (window.console) console.warn(e); return;
    }
    view.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (A.screen === 'drive') pauseNow(); });
    view.addEventListener('webglcontextrestored', () => { const d = A.d; if (d) A.stage.load(d.run, d.train.x); });
    fit(); await attract(); app.classList.add('lit');
    if (A.screen === 'boot') show('title');
  }
  Object.assign(A, { advance, show, openBrief, begin, attract, goList, goTitle, finish, fit, hud, ACT, pickView });
  // 公開ページが新しい版に替わったとき、保存できない環境でも記録と設定を引きつぐ
  const hot = window.claude && window.claude.hot; let up = false;
  function start(data) {
    if (up) return; up = true;
    if (data && data.save) { take(data.save); store(); lever.flip(!!save.set.inv); snd.vol = { se: save.set.se, bgm: save.set.bgm }; $('#t-pug').innerHTML = PG.pugSVG('belly', bedId(), { zzz: true }); }
    boot();
  }
  if (hot && hot.snapshot) hot.snapshot(() => ({ save }));
  if (hot && hot.ready) { try { hot.ready(start); } catch (e) { /* 下の start が受ける */ } setTimeout(start, 1500); } else start(hot && hot.data);
})();
