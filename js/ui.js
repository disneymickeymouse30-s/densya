/*
 * ui.js  画面の文と形。HTML を組み立てて返すだけで、動きは main.js が受け持つ
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const R = window.Rail;
  const { icon, pawRow, signalSVG, HAND, PAW, BONE } = PG;
  const INK = '#26242b', FAWN = '#efc890', MASK = '#443a3e';
  const SEASON = { spring: '春', summer: '夏', rainy: '梅雨', autumn: '秋', winter: '冬' };
  const SKY = { morning: '朝', noon: '昼', sunset: '夕やけ', night: '夜', dawn: '夜明け', rain: '雨' };
  const WX = { clear: '晴れ', rain: '雨', snow: '雪' };
  const S = R.STATIONS;
  let uid = 0;

  /* ───────── 文節で折り返す ───────── */
  const JOIN = /(この|その|もう|行き|待ち|上り|下り|乗り|お|から(?=\u200b先))\u200b(?=[一-龠])/g;
  /** 「、」「。」のあとと、かなから漢字や記号に変わるところだけで行を変えてよいことにする(見えない空白をはさむ) */
  const soft = (t) => t.replace(/[、。!?](?=[^、。!?」)\s])|[ぁ-ん](?=[^ぁ-んー、。!?」)\s…])/g, '$&\u200b').replace(JOIN, '$1')
    .replace(/」(?=[ぁ-ん])/g, '」\u2060').replace(/(\d) (?=[a-zぁ-ん一-龠])|([NPB]\d?|あと) (?=[ぁ-ん\d])/g, '$1$2\u00a0');
  function softAll(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) L.push(w.currentNode);
    for (const n of L) if (n.nodeValue.length > 9 && n.parentNode.closest('p,small,span') && !n.parentNode.closest('svg,.note')) n.nodeValue = soft(n.nodeValue);
  }

  /* ───────── 便の挿し絵 ───────── */
  function vignette(run) {
    const id = 'v' + ++uid, { season, sky, weather } = run, night = sky === 'night', coast = Math.max(run.from, run.to) >= 6;
    const G = { morning: ['#86c5ee', '#eef6ea'], noon: ['#3f9ce2', '#cdeef6'], rain: ['#8b9ba3', '#cfd8d5'], sunset: ['#ee7a58', '#ffdf90'], night: ['#152048', '#4a64a0'], dawn: ['#7c81c0', '#fdd3b6'] }[sky];
    const far = { morning: '#9dc3d8', noon: '#7fb2d2', rain: '#a3b0b3', sunset: '#a4607a', night: '#26356b', dawn: '#9a92c0' }[sky];
    const land = night ? '#1f3a45' : { spring: '#8cc46a', summer: '#5fb04c', rainy: '#6f9f6d', autumn: sky === 'sunset' ? '#a9763f' : '#c9a24a', winter: '#eef2fa' }[season];
    const sea = night ? '#22396e' : sky === 'sunset' ? '#e8965f' : sky === 'dawn' ? '#a9a4d2' : '#3fa0b8';
    const win = night || sky === 'dawn' || sky === 'rain' ? '#ffe08a' : '#8fd0e6';
    let a = '', f = '';
    if (night) { for (const [x, y, r] of [[18, 14, 1.3], [40, 26, 0.9], [66, 12, 1.1], [92, 24, 1.4], [112, 10, 0.9], [146, 34, 1.1], [58, 34, 0.8], [30, 40, 0.8], [128, 44, 0.9]]) a += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`; a += '<circle cx="134" cy="24" r="12.500" fill="#ffe9a8"/><g fill="#efd28c"><circle cx="129.500" cy="20" r="2.600"/><circle cx="138" cy="27" r="3.400"/><circle cx="131" cy="30.500" r="1.700"/></g>'; }
    if (sky === 'sunset') a += '<circle cx="118" cy="57" r="15" fill="#fff4cf"/>';
    if (sky === 'dawn') a += '<circle cx="124" cy="66" r="12" fill="#fff0d2"/>';
    if (sky === 'noon') a += '<g fill="#fff"><circle cx="118" cy="50" r="13"/><circle cx="133" cy="46" r="16"/><circle cx="148" cy="52" r="13"/><circle cx="104" cy="56" r="9"/><rect x="98" y="54" width="62" height="14"/></g>';
    if (sky === 'morning') a += '<g fill="#fff" opacity=".85"><ellipse cx="122" cy="24" rx="18" ry="5"/><ellipse cx="136" cy="29" rx="16" ry="4.500"/></g>';
    // パグの顔に見える山
    a += `<path d="M4 84C5 56 28 39 56 39S107 56 108 84Z" fill="${far}"/>`;
    if (season === 'winter') a += '<path d="M27 48Q40 39 56 39T85 48Q80 53 74 49 69 56 62 51 56 57 50 51 43 56 38 49 32 53 27 48Z" fill="#fff"/>';
    a += `<g fill="${INK}" opacity="${night ? 0.34 : 0.2}"><path d="M34 45C25 37 15 41 11 49 7 57 7 65 9 71 17 69 22 63 25 56 27 51 30 48 34 45ZM78 45C87 37 97 41 101 49 105 57 105 65 103 71 95 69 90 63 87 56 85 51 82 48 78 45Z"/><circle cx="41" cy="62" r="3.600"/><circle cx="71" cy="62" r="3.600"/><path d="M56 63C66 63 72 70 72 78H40C40 70 46 63 56 63Z"/></g>`;
    if (coast) a += `<rect x="0" y="70" width="160" height="30" fill="${sea}"/><path d="M104 76h34M96 81h52M108 86h30" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="${sky === 'sunset' ? 0.75 : 0.35}"/>`;
    a += `<path d="M0 ${coast ? 88 : 76}Q44 ${coast ? 82 : 68} 84 ${coast ? 90 : 76}T160 ${coast ? 92 : 73}V120H0Z" fill="${land}"/>`;
    // 列車
    const tr = `<rect x="0" y="104" width="160" height="5" fill="#8d8578"/><path d="M0 103.500H160" stroke="${INK}" stroke-width="2"/><path d="M50 101L45 91Q45 76 58 75H164V101Z" fill="${FAWN}" stroke="${INK}" stroke-width="2.600"/><path d="M48 97H164V101H50Z" fill="#fdeed4"/><path d="M45 91Q45.500 84 49 80L60 89Q64 95 60 101H50Z" fill="${MASK}"/><g fill="${win}" stroke="${INK}" stroke-width="1.800"><path d="M50 88Q50 80 57 79.500H64V88Z"/><rect x="74" y="80" width="13" height="8" rx="1.500"/><rect x="92" y="80" width="13" height="8" rx="1.500"/><rect x="112" y="80" width="13" height="8" rx="1.500"/><rect x="132" y="80" width="13" height="8" rx="1.500"/></g><path d="M63 75.500C70 74 75 78 75.500 84 76 90 73 94 69.500 95 66 90 63.500 82 63 75.500Z" fill="${MASK}" stroke="${INK}" stroke-width="1.200"/><path d="M151 96C147 90 150 83 156 83 162 83.500 162 91 157 91.500 153.500 91.500 153 87.500 156 87" fill="none" stroke="${MASK}" stroke-width="2" stroke-linecap="round"/><circle cx="49" cy="96" r="2.400" fill="#fff6c8" stroke="${INK}" stroke-width="1.400"/><path d="M50 101L45 91Q45 76 58 75H164M50 101H164" fill="none" stroke="${INK}" stroke-width="2.600"/>`;
    const petal = (n, c, r) => { let q = ''; for (let i = 0; i < n; i++) q += `<ellipse cx="${(i * 47 + 13) % 158}" cy="${(i * 31 + 9) % 100}" rx="${r}" ry="${r * 0.66}" fill="${c}" transform="rotate(${i * 40} ${(i * 47 + 13) % 158} ${(i * 31 + 9) % 100})"/>`; return q; };
    if (season === 'spring') f = '<path d="M20 118L23 70 27 70 28 118Z" fill="#7a5241"/><g fill="#f8bdd0"><circle cx="24" cy="56" r="17"/><circle cx="8" cy="66" r="13"/><circle cx="40" cy="66" r="12"/></g><g fill="#fbd6e2"><circle cx="19" cy="52" r="9"/><circle cx="38" cy="62" r="6"/></g>' + petal(12, '#ffe3ec', 2.2);
    if (season === 'summer') f = [[15, 78, 11], [35, 90, 9], [3, 98, 8]].map(([x, y, r]) => `<path d="M${x} ${y}V120" stroke="#3f7d36" stroke-width="3"/><g transform="translate(${x} ${y})">${Array.from({ length: 10 }, (_, i) => `<ellipse cy="${-r * 0.74}" rx="${r * 0.26}" ry="${r * 0.42}" fill="#ffc91f" transform="rotate(${i * 36})"/>`).join('')}<circle r="${r * 0.5}" fill="#6d421f"/></g>`).join('');
    if (season === 'rainy') { f = [[12, 104, '#6f86d6'], [30, 110, '#a77bcb'], [0, 112, '#8fb6e8'], [46, 114, '#7f9be0']].map(([x, y, c]) => `<g fill="${c}"><circle cx="${x}" cy="${y}" r="10"/></g><g fill="#fff" opacity=".4"><circle cx="${x - 3}" cy="${y - 4}" r="2.200"/><circle cx="${x + 4}" cy="${y - 2}" r="2.200"/><circle cx="${x}" cy="${y + 3}" r="2.200"/></g>`).join(''); }
    if (weather === 'rain') f += `<path d="${Array.from({ length: 20 }, (_, i) => `M${(i * 37) % 160} ${(i * 23) % 92}l-3 11`).join('')}" stroke="#fff" stroke-width="1.400" opacity=".6"/>`;
    if (season === 'autumn') f = night ? '<g fill="none" stroke="#c9b98a" stroke-width="1.800" stroke-linecap="round"><path d="M8 120Q10 96 20 86M16 120Q17 100 30 92M4 120Q2 102 8 92"/></g><g stroke="#efe3c0" stroke-width="3.600" stroke-linecap="round"><path d="M20 86l5-6M30 92l6-5M8 92l3-7"/></g>' : '<path d="M17 120L19 84 23 84 24 120Z" fill="#6b4532"/><g fill="#d8542c"><circle cx="21" cy="76" r="14"/><circle cx="7" cy="86" r="10"/></g><g fill="#f0932f"><circle cx="34" cy="86" r="10"/><circle cx="17" cy="71" r="7"/></g>' + petal(5, '#e2622c', 2);
    if (season === 'winter') f = '<g><path d="M20 44L36 76H4Z M20 60L40 98H0Z" fill="#3c6a63"/><path d="M20 44L27 58Q20 63 13 58ZM20 60L30 79Q20 86 10 79Z" fill="#fff"/><rect x="17" y="97" width="6" height="14" fill="#6b4a38"/></g>' + (weather === 'snow' ? petal(18, '#ffffff', 1.9) : '');
    return `<svg class="vig" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${G[0]}"/><stop offset=".72" stop-color="${G[1]}"/></linearGradient></defs><rect width="160" height="120" fill="url(#${id})"/>${a}${tr}${f}</svg>`;
  }

  /* ───────── 表紙の看板 ───────── */
  const sign = () => `<svg class="sign" viewBox="0 0 640 262" role="img" aria-label="パグと終点まで">
    <path d="M112 -400V24M528 -400V24" stroke="${INK}" stroke-width="9"/><path d="M96 22h32M512 22h32" stroke="${INK}" stroke-width="13" stroke-linecap="round"/>
    <rect x="9" y="31" width="622" height="226" rx="15" fill="${INK}"/><rect x="16" y="35" width="608" height="212" rx="10" fill="#fffefa"/><path d="M16 192H624V237Q624 247 614 247H26Q16 247 16 237Z" fill="${FAWN}"/>
    <text x="320" y="121" text-anchor="middle" font-family="Pop,Maru,sans-serif" font-size="79" fill="${INK}" textLength="566">パグと終点まで</text>
    <text x="320" y="168" text-anchor="middle" font-family="Maru,sans-serif" font-weight="900" font-size="27" fill="${INK}" textLength="546">時刻どおり、ぴったり、パグを起こさずに。</text>
    <g font-family="Maru,sans-serif" font-weight="900" font-size="25" fill="${INK}"><text x="66" y="229">くびわ</text><text x="574" y="229" text-anchor="end">くろはなみさき</text></g>
    <g fill="${INK}"><path d="M52 208v24L36 220zM588 208v24l16-12z"/></g><g transform="translate(292 189) scale(2.300)" fill="${MASK}">${PAW}</g></svg>`;

  /* ───────── 仕業表 ───────── */
  const head = (t, act, extra) => `<header class="sh"><button class="rb" data-act="${act}" aria-label="もどる">${icon('back')}</button><h1>${t}</h1>${extra || ''}</header>`;
  const modeNote = { easy: '制限と信号は自動で守ります。先輩のメモつき。はじめての人はここから。', normal: '自分で速度を守ります。停車リボンは出ます。', hard: 'リボンなし。±1 m 以内。もなかも敏感です。' };
  function list(o) {
    const rows = R.RUNS.map((r) => {
      const b = o.best[r.id];
      return `<li><button class="run" data-act="run" data-run="${r.id}">${vignette(r)}<span class="run-b"><span class="run-t"><b class="no">${r.no}</b><i class="kind ${r.kind === '快速' ? 'rapid' : ''}">${r.kind}</i><span class="route">${S[r.from].name}<em>→</em>${S[r.to].name}</span></span><strong>${r.title}</strong><span class="run-m"><span>${R.clockText(r.start, false)} 発・約 ${r.min} 分</span>${b ? pawRow(b.paws) : r.id === 'haru' ? '<mark>はじめてはこれ</mark>' : '<span class="yet">未乗務</span>'}</span></span></button></li>`;
    }).join('');
    const bed = PG.BEDS[o.bed] || PG.BEDS[0];
    return `<section class="sheet list" aria-label="仕業表">${head('仕業表', 'title', `<button class="chip" data-act="beds">${icon('bed', 20)}<span>寝床</span></button>`)}
      <fieldset class="seg" aria-label="走りかた">${Object.values(R.MODES).map((m) => `<button type="button" data-act="mode" data-mode="${m.id}" aria-pressed="${m.id === o.mode}">${m.name}</button>`).join('')}</fieldset><p class="seg-n">${modeNote[o.mode]}</p>
      <ol class="runs">${rows}<li><button class="run extra" data-act="custom"><svg class="vig" viewBox="0 0 160 120" aria-hidden="true"><rect width="160" height="120" fill="#ffd31f"/><g transform="translate(44 20) scale(3)" fill="${INK}">${PAW}</g></svg><span class="run-b"><span class="run-t"><b class="no">臨時</b></span><strong>すきな便をつくる</strong><span class="run-m"><span>区間、季節、時間を自分で決める</span></span></span></button></li></ol>
      <p class="total">集めた肉球 <b>${o.paws}</b> / 30<span>いまの寝床は ${bed.name}</span></p></section>`;
  }
  function beds(o) {
    return `<section class="sheet beds" aria-label="もなかの寝床">${head('もなかの寝床', 'list')}<p class="lead">肉球を集めると、寝床がふえます。いま <b>${o.paws}</b> 個。</p><ul>${PG.BEDS.map((b, i) => {
      const ok = o.paws >= b.need;
      return `<li><button data-act="bed" data-bed="${i}" ${ok ? '' : 'disabled'} aria-pressed="${i === o.bed}">${ok ? PG.pugSVG(i % 2 ? 'curl' : 'belly', b.id) : `<span class="lock">${pawRow(1, 1)}<b>${b.need}</b></span>`}<strong>${ok ? b.name : '？'}</strong><small>${ok ? b.note : `あと ${b.need - o.paws} 個`}</small></button></li>`;
    }).join('')}</ul></section>`;
  }

  /* ───────── 臨時便 ───────── */
  const chips = (name, items, cur) => `<div class="chips" role="group">${items.map(([v, t, off]) => `<button type="button" data-act="pick" data-key="${name}" data-val="${v}" aria-pressed="${String(v) === String(cur)}" ${off ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
  function custom(c) {
    const st = (key, other) => `<div class="stations">${S.map((q, i) => `<button type="button" data-act="pick" data-key="${key}" data-val="${i}" aria-pressed="${c[key] === i}" ${c[other] === i ? 'disabled' : ''}>${q.name}</button>`).join('')}</div>`;
    const lone = c.from === c.to;
    return `<section class="sheet custom" aria-label="臨時便をつくる">${head('臨時便をつくる', 'list')}${vignette(customRun(c))}
      <h2>どこから</h2>${st('from', 'to')}<h2>どこまで</h2>${st('to', 'from')}
      <h2>季節</h2>${chips('season', Object.entries(SEASON), c.season)}<h2>時間</h2>${chips('sky', Object.entries(SKY), c.sky)}
      <h2>止まりかた</h2>${chips('kind', [['普通', '普通(全部の駅)'], ['快速', '快速(小さい駅は通過)']], c.kind)}
      <div class="foot"><button class="btn main" data-act="custom-go" ${lone ? 'disabled' : ''}>この便に乗る</button></div></section>`;
  }
  function customRun(c) {
    const dir = c.to > c.from ? 1 : -1, a = Math.min(c.from, c.to), b = Math.max(c.from, c.to), rain = c.sky === 'rain';
    const start = { morning: R.HMS(8, 20), noon: R.HMS(12, 45), sunset: R.HMS(17, 25), night: R.HMS(21, 10), dawn: R.HMS(5, 20), rain: R.HMS(10, 15) }[c.sky];
    const pass = c.kind === '快速' ? [1, 3, 4, 7].filter((i) => i > a && i < b) : [];
    const lo = S[a].s + 420, hi = S[b].s - 420, ev = [], x = [3010, 4480, 9560, 10390].filter((s) => s > lo && s < hi), deer = [6480, 8460].filter((s) => s > lo && s < hi);
    if (x.length) ev.push({ kind: 'kid', s: x[(a + b) % x.length], side: 1 });
    if (deer.length) ev.push({ kind: 'deer', s: deer[(a + b) % deer.length] });
    return { id: 'rinji', no: '9' + (a + 1) + (b + 1), title: '臨時便', kind: c.kind, dir, from: c.from, to: c.to, pass, start, season: c.season, sky: c.sky, weather: rain ? 'rain' : c.season === 'winter' ? 'snow' : 'clear', headway: 300, delay: [], note: `${SEASON[c.season]}の${SKY[c.sky]}を、${S[c.from].name}から${S[c.to].name}まで。`, events: ev, extra: true };
  }

  /* ───────── 点呼 ───────── */
  function brief(o) {
    const { run, stops, mode, back } = o, first = stops[0], last = stops[stops.length - 1];
    const wx = run.weather === 'clear' ? SEASON[run.season] + 'の' + SKY[run.sky] : SEASON[run.season] + '・' + WX[run.weather];
    return `<section class="sheet brief" aria-label="点呼">${head(`<b class="no">${run.no}</b>${run.title}`, back)}
      <p class="lead">${run.note}</p>
      <dl class="facts"><div><dt>空もよう</dt><dd>${wx}</dd></div><div><dt>種別</dt><dd>${run.kind}</dd></div><div><dt>走りかた</dt><dd>${R.MODES[mode].name}</dd></div></dl>
      <ol class="stops">${stops.map((q) => `<li class="${q.pass ? 'pass' : ''}"><span class="dot"></span><b>${q.st.name}</b><small>${q.pass ? '通過' : q.st.kana}</small><time>${q === first ? '' : q.pass ? R.clockText(q.arr) : R.clockText(q.arr) + ' 着'}</time><time>${q === last || q.pass ? '' : R.clockText(q.dep) + ' 発'}</time></li>`).join('')}</ol>
      <div class="mate">${PG.pugSVG('curl', o.bed)}<p><b>同乗するのは、パグのもなか</b>いびきをかいて寝ています。急な加速やブレーキで目を覚ますので、そっと動かしてください。</p></div>
      <div class="foot"><button class="btn main" data-act="start">${icon('paw', 24)}<span>乗務開始</span></button><button class="btn" data-act="watch">お手本を見る</button><p class="load" role="status"></p></div></section>`;
  }

  /* ───────── 停車の札 ───────── */
  const posWord = (e) => { const c = Math.abs(e.pos) * 100; return e.over ? '行きすぎ' : c <= 15 ? 'ぴたり' : c <= 35 ? 'みごと' : c <= 60 ? 'よし' : c <= 100 ? 'おしい' : 'ぎりぎり'; };
  const posText = (p) => { const c = Math.round(Math.abs(p) * 100); return c === 0 ? '0 cm' : c >= 1000 ? `${(c / 100).toFixed(0)} m ${p > 0 ? '先' : '手前'}` : `${c} cm ${p > 0 ? '先' : '手前'}`; };
  const timeText = (t) => { const s = Math.round(t); return Math.abs(s) <= 3 ? '定刻' : Math.abs(s) >= 60 ? `${Math.floor(Math.abs(s) / 60)}分${Math.abs(s) % 60}秒 ${s > 0 ? 'おくれ' : '早着'}` : `${Math.abs(s)} 秒${s > 0 ? 'おくれ' : '早着'}`; };
  const sleepWord = (d) => (d >= 78 ? 'へそ天' : d >= 48 ? 'まるまり' : d >= 24 ? 'ふせ' : '起きかけ');
  const rank = (v, a, b) => (v >= a ? 'good' : v >= b ? 'ok' : 'bad');
  const startCard = (run) => `<h2>${run.no} ${run.kind}<b class="to">${S[run.to].name}ゆき</b></h2>`;
  const stopCard = (e) => `<h2>${e.st.name}<b class="${rank(e.score.total, 84, 55)}">${posWord(e)}</b></h2><dl><div class="${rank(e.score.pos, 36, 22)}"><dt>位置</dt><dd>${posText(e.pos)}</dd></div><div class="${rank(e.score.time, 25, 18)}"><dt>時刻</dt><dd>${timeText(e.time)}</dd></div><div class="${rank(e.score.nap, 18, 11)}"><dt>もなか</dt><dd>${sleepWord(e.sleep)}</dd></div></dl>`;

  /* ───────── もなか日誌 ───────── */
  function diaryLines(res, run) {
    const c = res.count, L = [], log = res.log, by = (f) => log.slice().sort(f)[0];
    L.push({
      haru: 'まどの そとが ももいろ。はなびらを かぞえていたら、もう ねていた。', natsu: 'おひさまで うんてんだいが ほかほか。したを だして ねた。', tsuyu: 'あめの おとは、ねるのに ちょうどいい。ワイパーを みて、くびを かしげた。',
      aki: 'うみが みかんいろだった。ゆめの なかも みかんいろだった。', yoru: 'よるの でんしゃは しずか。まんまるの つきが、ビスケットに みえる。', yuki: 'ゆきの あさ。はなの あたまが つめたい。おなかの したは ぬくい。',
    }[run.id] || { spring: 'きょうは りんじの 便。はるの においが した。', summer: 'きょうは りんじの 便。あついので、のびて ねた。', rainy: 'きょうは りんじの 便。しわの あいだが しめっている。', autumn: 'きょうは りんじの 便。おちばが おやつに みえた。', winter: 'きょうは りんじの 便。しっぽまで まるく なる さむさ。' }[run.season]);
    const best = by((a, b) => Math.abs(a.pos) - Math.abs(b.pos)), late = by((a, b) => Math.abs(b.time) - Math.abs(a.time)), over = log.find((e) => e.over);
    if (over) L.push(`${over.st.name}を とおりすぎた。うしろあるきは、わたしも にがて。`);
    else if (best && Math.abs(best.pos) <= 0.15) L.push(`${best.st.name}では、とまったのに 気づかなかった。とても うまい。`);
    else if (best && Math.abs(best.pos) <= 0.6) L.push(`${best.st.name}の とまりかたが、いちばん よかった。`);
    if (res.wakes > 0) L.push(`${res.wakes}かい おこされた。おわびは ジャーキーで うけつけます。`);
    else L.push(res.sleep >= 78 ? 'へそを だして ねた。いびきは、きかなかった ことに して。' : res.sleep >= 60 ? 'まるく なって、さいごまで よく ねた。' : res.sleep >= 40 ? 'うとうと。あと すこしで いい ゆめ だったのに。' : 'ねたり おきたり。せなかが ちょっと こった。');
    if (c.deerMiss) L.push('しかの まえで、どきっと した。はやめに ふえを おねがいします。'); else if (c.deer) L.push('しかが いた。ふえで よけてくれた。しかも ねむそうだった。');
    if (c.wave) L.push('ふみきりの こに、ふえで へんじを した。たれみみが ぴくっと したけど、いい ひ。');
    if (c.red) L.push('あかい しんごうを こえた。わたしは みていないことに する。'); else if (c.ats || c.eb) L.push('きゅうに がくんと なった。あれは いやだ。');
    else if (late && Math.abs(late.time) > 15) L.push(late.time > 0 ? `${late.st.name}に ${Math.round(late.time)}びょう おくれた。ねていたから ゆるす。` : `${late.st.name}に はやく ついた。いそがなくて いいのに。`);
    else if (log.length && log.every((e) => Math.abs(e.time) <= 7)) L.push('ぜんぶの えきに、じかんどおり。おなかの とけいと ぴったり。');
    if (res.rate > 0.8) L.push('「ヨシ!」の こえが たくさん きこえた。ごはんかと おもった。');
    const end = ['きょうの ことは、わすれて ねる。', 'つぎは、まくらを もっていく。', 'つぎは、まくらを もっていく。', 'まあまあ。のびを ひとつ して、おしまい。', 'いい おひるねだった。つぎは もっと。', 'あしたも、この ひとの でんしゃで ねたい。'][res.paws];
    return L.slice(0, 5).concat(end);
  }
  function diary(o) {
    const { res, run, isBest, bed, unlocked, next, pose } = o, all = [...res.log.map((e) => ({ e, i: e.i })), ...res.passLog.map((p) => ({ p, i: p.i }))].sort((a, b) => (a.i - b.i) * run.dir);
    return `<section class="sheet diary" aria-label="もなか日誌"><header class="dh"><p>${run.no} ${run.kind}　${S[run.from].name} → ${S[run.to].name}</p><h1>もなか日誌</h1></header>
      <div class="stamp" aria-label="評価">${pawRow(res.paws)}<p><b>${res.score}</b> 点${isBest ? '<mark>自己ベスト</mark>' : ''}</p></div>
      <div class="note">${diaryLines(res, run).map((t) => `<p>${t}</p>`).join('')}<div class="d-pug">${PG.pugSVG(pose, bed)}</div></div>
      ${unlocked ? `<p class="unlock">${icon('bed', 24)}<span>新しい寝床「<b>${unlocked.name}</b>」が届きました</span><button class="chip" data-act="beds">見る</button></p>` : ''}
      <table><caption>駅ごとの記録</caption><thead><tr><th>駅</th><th>位置</th><th>時刻</th><th>もなか</th></tr></thead><tbody>${all.map(({ e, p }) => (e ? `<tr><th>${e.st.name}</th><td class="${rank(e.score.pos, 36, 22)}">${posText(e.pos)}</td><td class="${rank(e.score.time, 25, 18)}">${timeText(e.time)}</td><td class="${rank(e.score.nap, 18, 11)}">${sleepWord(e.sleep)}</td></tr>` : `<tr class="pass"><th>${S[p.i].name}</th><td>通過</td><td>${timeText(p.time)}</td><td></td></tr>`)).join('')}</tbody></table>
      <dl class="extra">${[['駅の平均', `${res.mean} 点`], ['確認・合図', `+${res.plus}`], ['急ブレーキなど', res.minus ? `-${res.minus}` : '0'], ['信号の確認', `${res.count.confirmed} / ${res.count.signals}`]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="foot"><button class="btn main" data-act="again">${icon('again', 22)}<span>もう一度</span></button>${next ? `<button class="btn" data-act="run" data-run="${next.id}"><span class="nx2"><small>つぎの便 ${next.no}</small>${next.title}</span></button>` : ''}<button class="btn" data-act="list">仕業表へ</button></div></section>`;
  }

  /* ───────── あそびかた ───────── */
  function howto(o) {
    const up = o.inv ? ['加速', 'ブレーキ'] : ['ブレーキ', '加速'];
    const lever = `<svg viewBox="0 0 150 170" aria-hidden="true"><rect x="66" y="14" width="16" height="142" rx="8" fill="${INK}"/><g font-family="Maru" font-weight="900" font-size="15">${(o.inv ? ['P4', 'P1', 'N', 'B7', '非常'] : ['非常', 'B7', 'N', 'P1', 'P4']).map((t, i) => `<text x="52" y="${[28, 58, 91, 120, 152][i]}" text-anchor="end" fill="${t === '非常' ? '#c9331f' : t === 'N' ? INK : t[0] === 'B' ? '#0d6276' : '#a34b0c'}">${t}</text>`).join('')}</g><rect x="44" y="70" width="60" height="30" rx="9" fill="#fff" stroke="${INK}" stroke-width="4" transform="translate(14 0)"/><text x="88" y="91" text-anchor="middle" font-family="Pop" font-size="17" fill="${INK}">N</text><path d="M128 62V24M120 33l8-10 8 10" fill="none" stroke="${o.inv ? '#f0883a' : '#12788f'}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M128 108v38M120 137l8 10 8-10" fill="none" stroke="${o.inv ? '#12788f' : '#f0883a'}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const ribbon = `<svg viewBox="0 0 260 130" aria-hidden="true"><rect width="260" height="130" rx="8" fill="#fffefa" stroke="${INK}" stroke-width="3"/><path d="M4 4H256V34H4Z" fill="#d23b2c" opacity=".15"/><path d="M8 34H252" stroke="#d23b2c" stroke-width="2.600"/><path d="M96 34H140Q206 62 226 110 176 62 96 34Z" fill="#f0883a" opacity=".62"/><path d="M8 110H252" stroke="${INK}" stroke-width="2.400"/><path d="M24 48H112Q190 66 226 108" fill="none" stroke="${INK}" stroke-width="3.400" stroke-dasharray="1 8" stroke-linecap="round"/><g transform="translate(12 36) scale(1)" fill="${INK}" stroke="#fffefa" stroke-width="1">${PAW}</g><path d="${BONE}" transform="translate(227 109)" fill="#35c08a" stroke="${INK}" stroke-width="2.600"/></svg>`;
    const sg = [['G', '進行', 'そのまま'], ['YG', '減速', '65 まで'], ['Y', '注意', '45 まで'], ['R', '停止', '手前で止まる']];
    const p = [['belly', 'へそ天'], ['curl', 'まるまり'], ['down', 'ふせ'], ['stir', '起きかけ'], ['awake', '起きた']];
    return `<section class="sheet howto" aria-label="あそびかた">${head('あそびかた', 'close')}
      <article><div class="pic">${lever}</div><div><h2>レバーで走る</h2><p>上が${up[0]}、下が${up[1]}。N は「なにもしない」。1 段ずつ、ゆっくり動かすのがこつです。</p></div></article>
      <article class="wide"><div class="pic">${ribbon}</div><div><h2>点線の先を、骨に合わせる</h2><p>肉球が自分、骨が止まる場所。オレンジの帯に入ったら B3 くらいから。止まる直前に B1 へゆるめると、「がくん」が消えます。</p></div></article>
      <article class="wide"><div class="pic sigs">${sg.map(([a, n, t]) => `<div>${signalSVG(a)}<b>${n}</b><small>${t}</small></div>`).join('')}</div><div><h2>信号を見て「ヨシ!」</h2><p>近づくとボタンが光ります。確認すると点が増えます。手をふる子や、線路のシカには警笛を。</p></div></article>
      <article class="wide"><div class="pic poses">${p.map(([a, n]) => `<div>${PG.pugSVG(a, 'zabuton')}<small>${n}</small></div>`).join('')}</div><div><h2>もなかを起こさない</h2><p>急な操作、カーブの出しすぎ、止まるときの「がくん」で起きます。寝相がよいほど、乗り心地がよい証拠です。</p></div></article>
      <article class="wide keys"><div><h2>キーボード</h2><dl><div><dt>↑ ↓</dt><dd>レバー</dd></div><div><dt>Space</dt><dd>確認</dd></div><div><dt>H</dt><dd>警笛</dd></div><div><dt>N</dt><dd>レバーを N へ</dd></div><div><dt>X</dt><dd>非常ブレーキ</dd></div><div><dt>C</dt><dd>カメラ</dd></div><div><dt>P</dt><dd>一時停止</dd></div></dl></div></article></section>`;
  }

  /* ───────── 設定・一時停止 ───────── */
  const seg = (key, items, cur) => `<div class="seg" role="group">${items.map(([v, t]) => `<button type="button" data-act="set" data-key="${key}" data-val="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
  const settings = (s) => `<section class="sheet settings" aria-label="設定">${head('設定', 'close')}
      <label class="row"><span>効果音</span><input type="range" min="0" max="100" step="5" value="${Math.round(s.se * 100)}" data-set="se"></label>
      <label class="row"><span>音楽</span><input type="range" min="0" max="100" step="5" value="${Math.round(s.bgm * 100)}" data-set="bgm"></label>
      <div class="row"><span>レバーの上</span>${seg('inv', [[0, 'ブレーキ'], [1, '加速']], s.inv)}</div>
      <div class="row"><span>停車中の画面</span>${seg('stopcam', [[1, 'ホームから'], [0, '運転台のまま']], s.stopcam)}</div>
      <div class="row"><span>画面のゆれ</span>${seg('motion', [[1, 'あり'], [0, 'なし']], s.motion)}</div>
      <div class="row"><span>画質</span>${seg('tier', [[-1, '自動'], [0, '軽い'], [1, 'ふつう'], [2, 'きれい']], s.tier)}</div>
      <div class="row wipe"><span>記録</span><button class="btn small" data-act="wipe">すべて消す</button></div>
      <p class="fine">記録と設定は、この端末のブラウザにだけ保存します。</p></section>`;
  const pause = (o) => `<section class="sheet pause" role="dialog" aria-label="一時停止"><h1>一時停止</h1><p>${o.text}</p><button class="btn main" data-act="resume">${icon('play', 22)}<span>つづける</span></button><button class="btn" data-act="again">はじめから</button><div class="two"><button class="btn" data-act="howto">あそびかた</button><button class="btn" data-act="settings">設定</button></div><button class="btn" data-act="list">仕業表へもどる</button></section>`;

  Object.assign(PG, { soft, softAll, UI: { vignette, sign, list, beds, custom, customRun, brief, startCard, stopCard, diary, diaryLines, howto, settings, pause, posText, timeText, sleepWord, posWord, SEASON, SKY } });
})();
