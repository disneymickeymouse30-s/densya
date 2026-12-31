'use strict';
// 走行エンジンのきまりを固定するテスト。 node --test "tests/*.test.js"
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/rail.js');

const line = new R.Line();
const DT = 1 / 60;

function play(run, mode, pilot, maxMin = 40) {
  const d = new R.Drive(line, run, { mode });
  const seen = [];
  for (let i = 0; i < maxMin * 3600 && d.state !== 'done'; i++) {
    pilot(d, DT);
    d.step(DT);
    seen.push(...d.events.splice(0));
  }
  return { d, seen, r: d.result() };
}
function demo(run, mode) {
  let a;
  return play(run, mode, (d, dt) => { a = a || new R.Demo(d); a.step(dt); });
}
const flat = { grade: 0, rain: false, drive: true };
function runTrain(n, sec, from = 0, env = flat) {
  const t = new R.Train();
  t.v = from / 3.6;
  let jolt = 0, peak = 0, time = 0;
  for (; time < sec; time += DT) {
    t.step(DT, typeof n === 'function' ? n(time, t) : n, env);
    jolt = Math.max(jolt, t.stopJolt);
    peak = Math.max(peak, Math.abs(t.jerk));
    if (t.v === 0 && time > 0.5) break;
  }
  return { t, jolt, peak, time };
}

test('線路はなめらかにつながり、自分自身と交わらない', () => {
  const pts = [];
  let prev = line.pose(-400, 0, 0);
  for (let s = -398; s < R.LEN + 600; s += 2) {
    const p = line.pose(s, 0, 0);
    const d = Math.hypot(p.x - prev.x, p.z - prev.z);
    assert.ok(Math.abs(d - 2) < 0.01, `s=${s} の間隔 ${d}`);
    assert.ok(Math.abs(p.psi - prev.psi) < 0.008, `s=${s} で向きがとぶ`);
    if (s % 50 === 0) pts.push([s, p.x, p.z]);
    prev = p;
  }
  for (const a of pts) for (const b of pts) {
    if (b[0] - a[0] < 700) continue;
    assert.ok(Math.hypot(a[1] - b[1], a[2] - b[2]) > 420, `s=${a[0]} と ${b[0]} が近すぎる`);
  }
});

test('駅はまっすぐで、ほぼ平ら。勾配は 27‰ まで', () => {
  for (const st of R.STATIONS) {
    for (let s = st.s - 45; s <= st.s + 45; s += 5) {
      assert.equal(line.curvature(s), 0, `${st.name} がカーブしている`);
      assert.ok(Math.abs(line.grade(s)) <= 6, `${st.name} の勾配 ${line.grade(s)}`);
    }
  }
  for (let s = 0; s < R.LEN; s += 5) assert.ok(Math.abs(line.grade(s)) <= 27);
});

test('駅はトンネル・鉄橋・踏切と重ならない', () => {
  for (const st of R.STATIONS) {
    for (const [a, b] of [...R.TUNNELS, ...R.BRIDGES]) assert.ok(st.s + 45 < a || st.s - 45 > b, st.name);
    for (const c of R.CROSSINGS) assert.ok(Math.abs(c - st.s) > 60, st.name);
  }
});

test('制限は最後尾が抜けるまで続く', () => {
  const p = new R.Path(line, 1, 85);
  assert.equal(p.limit(690), 75);
  assert.equal(p.limit(1000 + R.TRAIN_LEN - 1), 70);
  assert.equal(p.limit(1000 + R.TRAIN_LEN + 1), 85);
  assert.equal(p.ahead(300, 200)[0].v, 75);
  const up = new R.Path(line, -1, 85);
  assert.equal(up.limit(up.x(850)), 70);
  assert.equal(up.limit(up.x(100)), 30);
});

test('信号は並び順で、駅ごとに場内と出発がある', () => {
  for (const dir of [1, -1]) {
    const p = new R.Path(line, dir, 85);
    const xs = p.signals.map((g) => g.x);
    for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] > 150, `間隔 ${xs[i] - xs[i - 1]}`);
    assert.equal(p.signals.filter((g) => g.kind === 'home').length, 8);
    assert.equal(p.signals.filter((g) => g.kind === 'start').length, 8);
  }
});

test('加速と減速が車両の性能どおり', () => {
  const up = runTrain(4, 14);
  assert.ok(up.t.V > 36 && up.t.V < 42, `14 秒で ${up.t.V}`);
  const b7 = runTrain(-7, 60, 80), b4 = runTrain(-4, 90, 80), eb = runTrain(-8, 60, 80);
  assert.ok(eb.t.x < b7.t.x && b7.t.x < b4.t.x);
  assert.ok(b7.t.x > 200 && b7.t.x < 260, `B7 の停止距離 ${b7.t.x}`);
});

test('下り坂では惰行でも加速し、停車中は転がらない', () => {
  const down = runTrain(0, 20, 40, { grade: -26, rain: false, drive: true });
  assert.ok(down.t.V > 50);
  const hold = runTrain(0, 20, 0, { grade: -26, rain: false, drive: true });
  assert.equal(hold.t.x, 0);
});

test('雨の日は強いブレーキと P4 がすべる', () => {
  const wet = { grade: 0, rain: true, drive: true };
  assert.ok(runTrain(-7, 60, 80, wet).t.x > runTrain(-5, 60, 80, wet).t.x, 'B7 のほうが止まれない');
  assert.ok(runTrain(4, 6, 0, wet).t.V < runTrain(3, 6, 0, wet).t.V, 'P4 のほうが遅い');
});

test('止まる直前にゆるめると、衝動が小さい', () => {
  const hard = runTrain(-5, 60, 50);
  const soft = runTrain((t, tr) => (tr.V < 4 ? -1 : tr.V < 10 ? -3 : -5), 60, 50);
  assert.ok(hard.jolt > 2.5 && soft.jolt < 1.1, `${hard.jolt} / ${soft.jolt}`);
});

test('もなかは急なブレーキで起き、段階を踏めば眠り続ける', () => {
  const feel = (f) => {
    const t = new R.Train(), c = new R.Cat(1);
    t.v = 70 / 3.6;
    for (let time = 0; time < 40 && t.v > 0; time += DT) {
      t.step(DT, f(time, t), flat);
      c.step(DT, { jerk: t.jerk, lateral: 0, jolt: t.stopJolt, v: t.v });
    }
    return c;
  };
  const gentle = feel((time, t) => (t.V < 4 ? -1 : t.V < 12 ? -2 : -Math.min(4, 1 + Math.floor(time / 0.6))));
  const rough = feel(() => -8);
  assert.ok(gentle.depth > 60, `やさしい ${gentle.depth}`);
  assert.ok(rough.wakes >= 1 || rough.depth < 5, `急 ${rough.depth}`);
});

test('停車中にブレーキを替えても、もなかは揺れない', () => {
  const t = new R.Train();
  for (const n of [-1, -7, -8, -2, 0, -5]) for (let i = 0; i < 30; i++) {
    t.step(DT, n, flat);
    assert.equal(t.jerk, 0);
    assert.equal(t.stopJolt, 0);
  }
});

test('採点の境目', () => {
  assert.deepEqual(R.scoreStop(0.15, 3, 100), { pos: 40, time: 30, nap: 30, total: 100 });
  assert.equal(R.scoreStop(-0.16, 0, 0).pos, 36);
  assert.equal(R.scoreStop(2.01, 0, 0).pos, 0);
  assert.equal(R.scoreStop(0, -31, 0).time, 0);
  assert.deepEqual([0, 20, 42, 60, 76, 88, 100].map(R.pawsOf), [0, 1, 2, 3, 4, 5, 5]);
});

for (const run of R.RUNS) for (const mode of ['easy', 'normal', 'hard']) {
  test(`お手本運転で走り切れる時刻表: ${run.title} / ${mode}`, () => {
    const { d, r, seen } = demo(run, mode);
    assert.equal(d.state, 'done');
    for (const e of r.log) {
      assert.ok(Math.abs(e.pos) <= 0.35, `${e.st.name} 位置 ${e.pos}`);
      assert.ok(Math.abs(e.time) <= 9, `${e.st.name} 時刻 ${e.time}`);
    }
    assert.equal(r.count.ats + r.count.red + r.count.eb + r.count.over, 0, JSON.stringify(r.count));
    assert.ok(r.paws === 5, `点 ${r.score}`);
    assert.equal(seen.filter((e) => e.type === 'arrive').length, r.log.length);
    assert.equal(r.log.length + r.passLog.length, Math.abs(run.to - run.from));
  });
}

test('合図の前にレバーを引いても動かない', () => {
  const d = new R.Drive(line, R.RUNS[0], { mode: 'normal' });
  d.setNotch(4);
  for (let i = 0; i < 600; i++) d.step(DT);
  assert.equal(d.train.v, 0);
  assert.ok(d.events.some((e) => e.type === 'locked'));
  for (let i = 0; i < 1200; i++) d.step(DT);
  assert.equal(d.state, 'run');
  assert.ok(d.train.v > 0);
});

test('駅に気づかず走り抜けると、非常ブレーキのあと位置を直して続く', () => {
  const { r, seen } = play(Object.assign({}, R.RUNS[0], { to: 1 }), 'normal', (d) => d.setNotch(d.state === 'run' ? (d.V < 40 ? 4 : 0) : -4));
  assert.ok(seen.some((e) => e.type === 'overrun'));
  assert.equal(r.log.length, 1);
  assert.equal(r.log[0].over, true);
  assert.equal(r.log[0].score.pos, 0);
});

test('手前で止まったら知らせて、進み直せる', () => {
  const run = Object.assign({}, R.RUNS[0], { to: 1 });
  let phase = 0;
  const { r, seen } = play(run, 'normal', (d) => {
    if (d.state !== 'run') return d.setNotch(-4);
    if (phase === 0) { d.setNotch(d.V < 40 ? 4 : 0); if (d.dist < 90) phase = 1; }
    if (phase === 1) { d.setNotch(-7); if (d.V === 0 && d.dist > 2) { phase = 2; d.wait = 0; } }
    if (phase === 2) { d.wait += DT; if (d.wait > 1) phase = 3; }
    if (phase === 3) { d.setNotch(d.dist > 4 ? (d.V < 5 ? 1 : 0) : -2); }
  });
  assert.ok(seen.some((e) => e.type === 'short'));
  assert.equal(r.log.length, 1);
  assert.ok(Math.abs(r.log[0].pos) <= 1.5);
});

test('制限を大きく超えると保安装置が働く。のんびりでは先に補助が入る', () => {
  const fly = (d) => d.setNotch(d.state === 'run' ? 4 : -4);
  const n = play(R.RUNS[0], 'normal', fly, 3);
  assert.ok(n.seen.some((e) => e.type === 'ats'));
  const e = play(R.RUNS[0], 'easy', (d) => { fly(d); if (d.state === 'run') assert.ok(d.V <= d.limit + 2.5, `${d.V} > ${d.limit}`); }, 1.4);
  assert.equal(e.d.count.ats, 0);
});

test('前の列車がつかえていると、信号が段階的に変わる', () => {
  const d = new R.Drive(line, R.RUNS[4], { mode: 'normal' });
  d.leader.front = () => 3000;
  d.updateSignals();
  const sig = d.path.signals, k = sig.findIndex((g) => g.aspect === 'R');
  assert.ok(k > 3);
  assert.deepEqual([sig[k - 1].aspect, sig[k - 2].aspect, sig[k - 3].aspect], ['Y', 'YG', 'G']);
});

test('停止信号の手前で止まれず通り過ぎると、非常ブレーキと減点', () => {
  const d = new R.Drive(line, R.RUNS[0], { mode: 'normal' });
  d.leader.front = () => 900;
  for (let i = 0; i < 3600 * 3 && !d.count.red; i++) { d.force = 0; d.setNotch(d.state === 'run' ? (d.V < 30 ? 3 : 0) : -4); d.step(DT); }
  assert.equal(d.count.red, 1);
  assert.equal(d.effective, R.NOTCH_MIN);
});

test('警笛で子どもが喜び、シカがよける。鳴らしすぎは眠りをさまたげる', () => {
  const { r } = demo(R.RUNS[5], 'normal');
  assert.equal(r.count.wave, 1);
  assert.equal(r.count.deer, 1);
  const d = new R.Drive(line, R.RUNS[0], { mode: 'normal' });
  const before = d.cat.depth;
  for (let i = 0; i < 5; i++) d.horn();
  assert.ok(d.cat.depth < before - 8);
});

test('停車中の待ち時間をとばしても、発車時刻は守られる', () => {
  const d = new R.Drive(line, R.RUNS[0], { mode: 'normal' });
  const dep = d.stops[0].dep;
  assert.ok(d.skipWait());
  for (let i = 0; i < 1200 && d.state !== 'run'; i++) d.step(DT);
  assert.equal(d.state, 'run');
  assert.ok(Math.abs(d.clock - dep) < 0.1);
});

test('時刻の表示', () => {
  assert.equal(R.clockText(R.HMS(7, 5, 9)), '7:05:09');
  assert.equal(R.clockText(R.HMS(24, 1, 0)), '0:01:00');
  assert.equal(R.clockText(R.HMS(23, 59, 59), false), '23:59');
});

test('一覧に出す所要時間が、時刻表と合っている', () => {
  for (const run of R.RUNS) {
    const s = R.makePlan(line, run, R.MODES.normal.slack).stops, t = (s[s.length - 1].arr - s[0].dep) / 60;
    assert.ok(Math.abs(t - run.min) < 0.75, `${run.no}: 一覧 ${run.min} 分、時刻表 ${t.toFixed(1)} 分`);
  }
});

test('確認できるのは手前の信号だけ。停車駅の出発信号は停まってから', () => {
  const d = new R.Drive(line, R.RUNS[0], { mode: 'normal' }), a = new R.Demo(d);
  assert.equal(d.asking, null, '扉が開いているあいだは確認しない');
  let past = 0, ready = 0;
  for (let i = 0; i < 3600 * 4 && d.state !== 'done'; i++) {
    a.step(DT); d.step(DT);
    const g = d.asking;
    if (g && d.state === 'run' && g.x > d.target.x) past++;
    if (g && d.state === 'ready') { assert.equal(g.kind, 'start'); ready++; }
  }
  assert.equal(past, 0); assert.ok(ready > 0);
  const c = d.result().count;
  assert.equal(c.confirmed, c.signals, 'お手本は通過した信号をすべて確認している');
});

test('時刻表とのずれ: 定刻なら 0 に近く、出おくれると + になる', () => {
  const run = (hold) => {
    const d = new R.Drive(line, R.RUNS[0], { mode: 'normal' }), a = new R.Demo(d); let t = 0, n = 0, sum = 0;
    for (let i = 0; i < 3600 * 2; i++) {
      if (d.state === 'run' && d.cur === 0 && t < hold) { t += DT; d.setNotch(-4); } else a.step(DT);
      d.step(DT);
      if (d.state === 'run' && d.cur === 0 && d.dist < 600 && d.dist > 400) { sum += d.lateness(); n++; assert.ok(d.scheduled() >= d.stops[0].x); }
      if (d.cur > 0) break;
    }
    return sum / n;
  };
  assert.ok(Math.abs(run(0)) < 6); assert.ok(run(20) > 9);
});

/** 先輩のメモだけにしたがう初心者。読んでから手が動くまで react 秒かかる */
function novice(run, react) {
  const d = new R.Drive(line, run, { mode: 'easy' }), c = new R.Coach(d);
  let key = '', goal = null, next = 0, ask = 0, t = 0;
  for (; d.state !== 'done' && t < 2400; t += DT) {
    const a = c.step(DT), k = a ? a.id + a.n : '';
    if (k !== key) { key = k; if (a && a.n !== undefined) goal = { at: t + react, n: a.n, slow: a.id === 'go' ? 0.8 : 0.25 }; }
    if (goal && t >= goal.at && t >= next && d.notch !== goal.n) { d.setNotch(d.notch + Math.sign(goal.n - d.notch)); next = t + goal.slow; }
    if (d.asking && !ask) ask = t + 0.8;
    if (ask && t > ask) { ask = 0; if (d.asking) d.confirm(); }
    d.step(DT);
  }
  return d;
}
for (const react of [0.4, 1, 1.7]) {
  test(`先輩のメモのとおりに動かせば、反応が ${react} 秒おくれても全便でうまく止まれる`, () => {
    for (const run of R.RUNS) {
      const d = novice(run, react), r = d.result();
      assert.equal(d.state, 'done', run.id);
      assert.equal(r.wakes, 0, run.id); assert.equal(r.count.over, 0, run.id);
      for (const e of r.log) assert.ok(Math.abs(e.pos) <= 1.2 && Math.abs(e.time) <= 20, `${run.id} ${e.st.name} ${e.pos.toFixed(2)} m ${e.time.toFixed(0)} 秒`);
      assert.ok(r.paws >= 4, `${run.id} ${r.score} 点`);
    }
  });
}

test('惰行のまま止まりかけても、いつまでも進みつづけない', () => {
  const t = new R.Train(); t.v = 1 / 3.6;
  let i = 0; for (; i < 60 * 30 && t.v > 0; i++) t.step(DT, 0, { grade: 0, rain: false });
  assert.equal(t.v, 0); assert.ok(i < 60 * 12);
});

test('ブレーキを忘れても、駅を過ぎたら必ず停まって位置を直す。終点では車止めにぶつからない', () => {
  for (const mode of Object.keys(R.MODES)) for (const base of R.RUNS) {
    const d = new R.Drive(line, base, { mode }); let over = 0, t = 0;
    for (; d.state !== 'done' && t < 2400; t += DT) {
      if (d.state === 'run' && d.notch !== 3) d.setNotch(3);
      d.step(DT); assert.ok(d.train.x < d.path.end, `${mode} ${base.id} 車止めの先 ${(d.train.x - d.path.end).toFixed(1)} m`);
      const n = d.events.filter((e) => e.type === 'overrun').length; over += n; d.events.length = 0;
    }
    assert.equal(d.state, 'done', `${mode} ${base.id}`); assert.equal(d.count.over, d.log.length); assert.ok(over <= d.log.length);
  }
});

test('終点の見張りは、ふつうに止まる運転をじゃましない', () => {
  for (const mode of Object.keys(R.MODES)) for (const id of ['aki', 'yuki']) {
    const d = new R.Drive(line, R.RUNS.find((r) => r.id === id), { mode }), a = new R.Demo(d);
    for (let t = 0; d.state !== 'done' && t < 2400; t += DT) { a.step(DT); d.step(DT); if (mode !== 'easy' && d.next === d.stops.length - 1 && d.state === 'run' && d.dist < 150) assert.equal(d.force, 0, `${mode} ${id} あと ${d.dist.toFixed(0)} m`); }
    assert.equal(d.count.ats, 0); assert.ok(Math.abs(d.log[d.log.length - 1].pos) < 0.5, `${mode} ${id}`);
  }
});

test('扉が開いているあいだ、引いたときだけ「動きません」と知らせる。戻すときは知らせない', () => {
  const d = new R.Drive(line, R.RUNS[0], { mode: 'easy' }), n = () => d.events.splice(0).filter((e) => e.type === 'locked').length;
  d.setNotch(1); d.setNotch(2); assert.equal(n(), 2); d.setNotch(1); d.setNotch(0); d.setNotch(-4); assert.equal(n(), 0);
});
