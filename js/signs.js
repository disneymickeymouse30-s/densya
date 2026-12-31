/*
 * signs.js  看板・標識・車体の絵(2D キャンバスに描いてテクスチャにする)
 *
 * 店名も駅名もぜんぶ架空。色はパグ(フォーン・黒・クリーム)でそろえる。
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const T = window.THREE;
  const INK = '#26242b', ORANGE = '#f0883a', WHITE = '#ffffff', SEA = '#12788f', FAWN = '#efc890', CREAM = '#fdeed4', MASK = '#443a3e', NOSE = '#1c191d', FOLD = '#a06a3a', TONGUE = '#f08f94';
  const MARU = '"Maru", "Hiragino Maru Gothic ProN", "Yu Gothic", "Noto Sans JP", sans-serif';
  const POP = '"Pop", ' + MARU;

  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function text(g, s, x, y, size, col, o) {
    o = o || {};
    g.font = (o.w || 900) + ' ' + size + 'px ' + (o.f || MARU);
    g.fillStyle = col; g.textAlign = o.a || 'center'; g.textBaseline = 'middle';
    if (o.max) { const w = g.measureText(s).width; if (w > o.max) { g.save(); g.translate(x, y); g.scale(o.max / w, 1); g.fillText(s, 0, 0); g.restore(); return; } }
    g.fillText(s, x, y);
  }
  function vtext(g, s, x, y, size, col, o) { [...s].forEach((c, i) => text(g, c, x, y + i * size * 1.04, size, col, o)); }
  /** 犬の足あと。爪のあとが付く */
  function paw(g, x, y, r, col) {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(x, y + r * 0.34, r * 0.56, r * 0.45, 0, 0, 7); g.fill();
    for (const [dx, dy, q, t] of [[-0.7, -0.04, 0.19, -0.42], [-0.27, -0.44, 0.21, -0.12], [0.27, -0.44, 0.21, 0.12], [0.7, -0.04, 0.19, 0.42]]) {
      g.save(); g.translate(x + dx * r, y + dy * r); g.rotate(t); g.beginPath(); g.ellipse(0, 0, q * r, q * r * 1.3, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(-q * r * 0.36, -q * r * 1.75); g.lineTo(0, -q * r * 2.7); g.lineTo(q * r * 0.36, -q * r * 1.75); g.closePath(); g.fill(); g.restore();
    }
  }
  /** パグの顔(24 × 24 の枠で描いた形)。(x, y) 中心、r 半径 */
  const SK = new Path2D('M3.800 9C3.800 5 7.500 2.600 12 2.600S20.200 5 20.200 9C21.800 12 21.700 16 20.200 18.300 18.600 21.200 15.600 22.400 12 22.400S5.400 21.200 3.800 18.300C2.300 16 2.200 12 3.800 9Z');
  const MZ = new Path2D('M12 11C15.600 11 18.200 14 18.200 17.200S15.400 21.800 12 21.800 5.800 20.400 5.800 17.200 8.400 11 12 11Z');
  const ER = new Path2D('M9.200 2.800C6.400.6 2.900 1.200 1.700 4 .6 6.600.2 9.400.8 11.900 3.300 12 5.100 10.300 6 8 6.800 6 7.900 4.600 9.200 2.800ZM14.800 2.800C17.600.6 21.100 1.200 22.300 4 23.400 6.600 23.800 9.400 23.200 11.900 20.700 12 18.900 10.300 18 8 17.200 6 16.100 4.600 14.800 2.800Z');
  function face(g, x, y, r) {
    g.save(); g.translate(x - r, y - r); g.scale(r / 12, r / 12); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = FAWN; g.fill(SK); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(SK);
    g.strokeStyle = FOLD; g.lineWidth = 0.8; g.beginPath(); g.moveTo(9.4, 5.4); g.quadraticCurveTo(12, 7, 14.6, 5.4); g.moveTo(10, 7.4); g.quadraticCurveTo(12, 8.8, 14, 7.4); g.stroke();
    g.fillStyle = MASK; g.fill(MZ); g.fill(ER); g.strokeStyle = INK; g.lineWidth = 0.9; g.stroke(ER);
    for (const s of [-1, 1]) { g.fillStyle = NOSE; g.beginPath(); g.arc(12 + s * 4.7, 10.9, 2.2, 0, 7); g.fill(); g.fillStyle = WHITE; g.beginPath(); g.arc(11.4 + s * 4.7, 10.2, 0.75, 0, 7); g.fill(); }
    g.fillStyle = NOSE; g.beginPath(); g.ellipse(12, 14.1, 2.3, 1.5, 0, 0, 7); g.fill();
    g.fillStyle = TONGUE; g.beginPath(); g.ellipse(12, 19.2, 1.5, 1.9, 0, 0, 7); g.fill();
    g.restore();
  }

  const SHOPS = [
    ['やきとり ささみ屋', '#1d5f8a', '#ffffff'], ['喫茶 ひなた', '#6b3f2a', '#ffe9c4'], ['首輪のにじや', '#c9527a', '#ffffff'],
    ['骨董 ほねや', '#26242b', '#f4c04a'], ['ぺちゃんこ時計店', '#f6f1e4', '#26242b'], ['ひざの上珈琲', '#355c4a', '#fbe9cf'],
    ['ほね銀行', '#12788f', '#ffffff'], ['おさんぽ商店', '#f0883a', '#ffffff'], ['いびき寝具', '#7c6bb0', '#ffffff'],
    ['あくび書店', '#f3d24b', '#3a2c1d'], ['パンのたれみみ', '#e8a15c', '#4a2a17'], ['しばふ園芸', '#4d8a45', '#ffffff'],
    ['コロッケ しっぽ亭', '#b8322a', '#fff3d6'], ['皺町薬局', '#ffffff', '#1f8a5b'], ['ゆ のんびり湯', '#2a4d86', '#ffffff'],
    ['民宿 いそのうら', '#f6f1e4', '#1d5f8a'], ['洗濯 しわのばし', '#e8e8e4', '#c0392b'], ['中華 ぶひ丸', '#c93a2b', '#ffe14d'],
    ['釣具 うきうき', '#1f8fa6', '#ffffff'], ['おみやげ 灯台屋', '#f0883a', '#26242b'],
  ];
  const TALL = ['おすわり塾', '学習塾まる', '歯科', '質 まるめ', '貸会議室', '珈琲', '算盤', '眼科ひとみ', '不動産', '麺', '骨休め整体', '写真館'];

  class Atlas {
    constructor(size) {
      this.size = size;
      this.cv = document.createElement('canvas');
      this.cv.width = this.cv.height = size;
      this.g = this.cv.getContext('2d');
      this.g.clearRect(0, 0, size, size);
      this.x = 0; this.y = 0; this.h = 0;
      this.uv = {};
    }
    add(key, w, h, draw) {
      if (this.x + w > this.size) { this.x = 0; this.y += this.h + 4; this.h = 0; }
      if (this.y + h > this.size) throw new Error('看板の台紙が足りない: ' + key);
      const g = this.g;
      g.save(); g.translate(this.x, this.y); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      draw(g, w, h);
      g.restore();
      const e = 1.2;
      this.uv[key] = [(this.x + e) / this.size, 1 - (this.y + h - e) / this.size, (this.x + w - e) / this.size, 1 - (this.y + e) / this.size];
      this.x += w + 4; this.h = Math.max(this.h, h);
    }
    texture(aniso) {
      const t = new T.CanvasTexture(this.cv);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = aniso || 4;
      t.generateMipmaps = true;
      t.minFilter = T.LinearMipmapLinearFilter;
      return t;
    }
  }
  /** 夜に光る面は alpha を下げて塗る(材質が発光とみなす) */
  const lit = (g, f) => { g.save(); f(); g.restore(); };
  function glowRect(g, x, y, w, h) {
    // すでに描いた絵の不透明度だけを下げる
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x, y, w, h); g.restore();
  }

  function makeSigns(aniso) {
    const R = window.Rail;
    const at = new Atlas(2048);
    R.STATIONS.forEach((st, i) => {
      const prev = R.STATIONS[i - 1], next = R.STATIONS[i + 1];
      at.add('st:' + st.id, 500, 210, (g, w, h) => {
        g.fillStyle = WHITE; g.fillRect(0, 0, w, h);
        text(g, st.name, w / 2, 62, 74, INK, { max: 420 });
        text(g, st.kana, w / 2, 118, 25, '#55505c', { w: 700 });
        g.fillStyle = FAWN; g.fillRect(0, 143, w, 67); g.fillStyle = INK; g.fillRect(0, 141, w, 3);
        g.fillStyle = 'rgba(255,255,255,.95)'; rr(g, 14, 155, 200, 43, 21); g.fill(); rr(g, w - 214, 155, 200, 43, 21); g.fill();
        if (prev) text(g, '◀ ' + prev.name, 114, 178, 24, INK, { max: 180 }); else text(g, '起点', 114, 178, 22, '#8a8590');
        if (next) text(g, next.name + ' ▶', w - 114, 178, 24, INK, { max: 180 }); else text(g, '終点', w - 114, 178, 22, '#8a8590');
        face(g, w / 2, 176, 30);
        g.strokeStyle = 'rgba(38,36,43,.35)'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
        glowRect(g, 0, 0, w, h);
      });
    });
    R.STATIONS.forEach((st) => {
      at.add('sv:' + st.id, 58, 236, (g, w, h) => {
        g.fillStyle = WHITE; g.fillRect(0, 0, w, h);
        g.fillStyle = FAWN; g.fillRect(0, 0, w, 16); g.fillStyle = INK; g.fillRect(0, h - 14, w, 14);
        const n = st.kana.length, sz = Math.min(38, 196 / n / 1.04);
        vtext(g, st.kana, w / 2, h / 2 - ((n - 1) * sz * 1.04) / 2 + 1, sz, INK);
        glowRect(g, 0, 0, w, h);
      });
    });
    for (const v of [30, 45, 60, 65, 70, 75, 80, 85, 95]) {
      at.add('lim:' + v, 118, 94, (g, w, h) => {
        g.fillStyle = '#ffd31f'; g.fillRect(0, 0, w, h); g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(4, 4, w - 8, h - 8);
        text(g, String(v), w / 2, h / 2 + 4, 66, INK);
      });
      at.add('pre:' + v, 118, 118, (g, w, h) => {
        g.fillStyle = WHITE; g.beginPath(); g.moveTo(w / 2, h - 3); g.lineTo(3, 3); g.lineTo(w - 3, 3); g.closePath(); g.fill();
        g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
        text(g, String(v), w / 2, 40, 46, INK);
      });
    }
    at.add('limend', 118, 94, (g, w, h) => {
      g.fillStyle = WHITE; g.fillRect(0, 0, w, h); g.fillStyle = INK;
      g.beginPath(); g.moveTo(0, h); g.lineTo(w, 0); g.lineTo(w, h); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    });
    at.add('stop', 150, 190, (g, w, h) => {
      g.fillStyle = INK; rr(g, 0, 0, w, h, 16); g.fill();
      g.fillStyle = '#ffd31f'; rr(g, 8, 8, w - 16, h - 16, 11); g.fill();
      paw(g, w / 2, 66, 46, INK);
      text(g, '3両', w / 2, 146, 50, INK);
      glowRect(g, 0, 0, w, h);
    });
    for (let i = 0; i <= 12; i++) at.add('km:' + i, 58, 80, (g, w, h) => { g.fillStyle = WHITE; g.fillRect(0, 0, w, h); g.fillStyle = MASK; g.fillRect(0, h - 16, w, 16); text(g, String(i), w / 2, 34, i > 9 ? 40 : 50, INK); });
    SHOPS.forEach(([name, bg, fg], i) => at.add('shop:' + i, 390, 84, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, w, 8); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 8, w, 8);
      text(g, name, w / 2, h / 2 + 2, 50, fg, { max: 350, f: i % 3 === 0 ? POP : MARU });
      glowRect(g, 0, 0, w, h);
    }));
    TALL.forEach((name, i) => at.add('tall:' + i, 58, 250, (g, w, h) => {
      const bg = ['#c93a2b', '#1f8fa6', '#ffffff', '#26242b', '#f0883a', '#2a7a4f'][i % 6], fg = i % 6 === 2 ? '#c93a2b' : '#ffffff';
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
      const n = [...name].length, sz = Math.min(44, 220 / n / 1.04);
      vtext(g, name, w / 2, h / 2 - ((n - 1) * sz * 1.04) / 2, sz, fg);
      glowRect(g, 0, 0, w, h);
    }));
    at.add('vend', 120, 210, (g, w, h) => {
      g.fillStyle = '#f7f7f5'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#dfe9ee'; g.fillRect(8, 10, w - 16, 104);
      const cols = ['#e0473a', '#f0a63a', '#4b8f4f', '#2f6fb0', '#7a4a8f', '#c9a27a'];
      for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { g.fillStyle = cols[(x + y * 2) % 6]; rr(g, 13 + x * 16, 16 + y * 34, 11, 22, 3); g.fill(); }
      g.fillStyle = ORANGE; g.fillRect(0, 122, w, 10); g.fillStyle = INK; g.fillRect(20, 168, w - 40, 26); g.fillRect(88, 138, 20, 20);
      glowRect(g, 8, 10, w - 16, 104);
    });
    at.add('clock', 116, 116, (g, w, h) => {
      g.fillStyle = INK; g.beginPath(); g.arc(w / 2, h / 2, 57, 0, 7); g.fill(); g.fillStyle = WHITE; g.beginPath(); g.arc(w / 2, h / 2, 50, 0, 7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 5; for (let i = 0; i < 12; i++) { const t = (i * Math.PI) / 6; g.beginPath(); g.moveTo(w / 2 + Math.cos(t) * 40, h / 2 + Math.sin(t) * 40); g.lineTo(w / 2 + Math.cos(t) * 47, h / 2 + Math.sin(t) * 47); g.stroke(); }
      g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 - 17, h / 2 - 17); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 12, h / 2 - 36); g.stroke();
      glowRect(g, 0, 0, w, h);
    });
    at.add('board', 120, 170, (g, w, h) => {
      g.fillStyle = WHITE; g.fillRect(0, 0, w, h); g.fillStyle = SEA; g.fillRect(0, 0, w, 24); text(g, '時刻表', w / 2, 13, 17, WHITE);
      for (let y = 0; y < 12; y++) { g.fillStyle = y % 2 ? '#eef3f4' : '#dbe6e9'; g.fillRect(6, 30 + y * 11, w - 12, 9); g.fillStyle = INK; for (let x = 0; x < 3 + ((y * 7) % 5); x++) g.fillRect(24 + x * 12, 33 + y * 11, 7, 3); }
    });
    // 広告(ぜんぶ架空)
    const ads = [
      ['#ffd76b', (g, w) => { face(g, w / 2, 60, 42); text(g, 'はなぺちゃ旅', w / 2, 128, 19, INK, { max: 112 }); text(g, '日帰り 780円', w / 2, 152, 13, INK); }],
      ['#bfe3ea', (g, w) => { g.fillStyle = '#1d5f8a'; g.beginPath(); g.ellipse(w / 2 - 6, 66, 38, 17, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(w / 2 + 24, 66); g.lineTo(w / 2 + 50, 48); g.lineTo(w / 2 + 50, 84); g.fill(); text(g, '御手浦 朝市', w / 2, 122, 20, INK, { max: 112 }); text(g, '毎週日曜', w / 2, 148, 14, INK); }],
      ['#26242b', (g, w) => { g.fillStyle = WHITE; g.beginPath(); g.arc(w / 2, 60, 34, 0, 7); g.fill(); g.fillStyle = '#5b3a26'; g.beginPath(); g.arc(w / 2, 61, 28, 0, 7); g.fill(); g.fillStyle = NOSE; g.beginPath(); g.arc(w / 2, 61, 21, 0, 7); g.fill(); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(w / 2 - 11, 49, 10, 0, 7); g.fill(); g.beginPath(); g.arc(w / 2 + 10, 72, 5, 0, 7); g.fill(); text(g, '黒鼻灯台', w / 2, 122, 22, WHITE); text(g, '夜間公開', w / 2, 146, 15, '#f6d873'); }],
      ['#f7c3d3', (g, w) => { for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.283; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(w / 2 + Math.cos(t) * 20, 60 + Math.sin(t) * 20, 15, 11, t, 0, 7); g.fill(); } g.fillStyle = '#e0668c'; g.beginPath(); g.arc(w / 2, 60, 8, 0, 7); g.fill(); text(g, '日向台', w / 2, 116, 22, INK); text(g, '花まつり', w / 2, 142, 20, INK); }],
    ];
    ads.forEach(([bg, f], i) => at.add('ad:' + i, 120, 170, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); f(g, w, h); glowRect(g, 0, 0, w, h); }));
    at.add('bill:0', 420, 190, (g, w, h) => { g.fillStyle = '#c93a2b'; g.fillRect(0, 0, w, h); text(g, 'ジャーキー', w / 2, 62, 66, WHITE, { f: POP, max: 380 }); text(g, '潮風で干した 笹身浜', w / 2, 140, 38, '#ffe14d', { max: 380 }); });
    at.add('bill:1', 420, 190, (g, w, h) => { g.fillStyle = '#12788f'; g.fillRect(0, 0, w, h); face(g, 82, 95, 66); text(g, '黒鼻岬へ', 280, 66, 54, WHITE, { f: POP, max: 270 }); text(g, '電車でおひるね', 280, 134, 34, '#cfeef3', { max: 256 }); });
    at.add('tun:0', 236, 66, (g, w, h) => { g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, w, h); text(g, '穴掘隧道', w / 2, h / 2 + 2, 42, INK, { max: 210 }); });
    at.add('tun:1', 236, 66, (g, w, h) => { g.fillStyle = '#d9d2c2'; g.fillRect(0, 0, w, h); text(g, '巻尾隧道', w / 2, h / 2 + 2, 42, INK, { max: 210 }); });
    at.add('bri:0', 236, 66, (g, w, h) => { g.fillStyle = WHITE; g.fillRect(0, 0, w, h); text(g, '垂耳川橋梁', w / 2, h / 2 + 2, 38, INK, { max: 210 }); });
    at.add('exit', 200, 60, (g, w, h) => { g.fillStyle = '#ffd31f'; g.fillRect(0, 0, w, h); text(g, '出口', w / 2, h / 2 + 2, 36, INK); glowRect(g, 0, 0, w, h); });
    at.add('buf', 150, 100, (g, w, h) => { g.fillStyle = '#c93a2b'; g.fillRect(0, 0, w, h); g.fillStyle = WHITE; g.fillRect(12, h / 2 - 11, w - 24, 22); });
    at.add('cape', 300, 90, (g, w, h) => { g.fillStyle = WHITE; g.fillRect(0, 0, w, h); g.fillStyle = SEA; g.fillRect(0, h - 14, w, 14); text(g, '黒鼻岬灯台', w / 2, 38, 44, INK, { max: 270 }); });
    at.add('pass', 300, 90, (g, w, h) => { g.fillStyle = '#6b4a2f'; g.fillRect(0, 0, w, h); text(g, '巻尾峠', w / 2, h / 2 + 2, 52, '#fff3d6', { max: 270 }); });
    at.add('white', 16, 16, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); });
    return { tex: at.texture(aniso), uv: at.uv, canvas: at.cv, SHOPS, TALL };
  }

  /* ───────── 89 形の車体 ───────── */
  // パグの毛色。body 毛、belly おなか、mask 顔とマスク
  const COATS = {
    fawn: { body: FAWN, belly: CREAM, mask: MASK, name: 'フォーン' },
    apricot: { body: '#e39a55', belly: '#f7d9ae', mask: '#46332c', name: 'アプリコット' },
    black: { body: '#4a4550', belly: '#6a6470', mask: '#26232b', name: 'くろ' },
    silver: { body: '#cfcac2', belly: '#ece9e3', mask: '#4b4a50', name: 'シルバー' },
  };
  /** 側面。1 両が 1 匹のパグ。先頭側に黒いマスク、うしろに巻き尾。flip = 先頭が右 */
  function sidePaint(g, w, h, c, flip) {
    g.save(); if (flip) { g.translate(w, 0); g.scale(-1, 1); }
    g.fillStyle = c.body; g.fillRect(0, 0, w, h);
    g.fillStyle = c.belly; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 150); g.bezierCurveTo(180, 118, 420, 132, 620, 138); g.bezierCurveTo(780, 142, 900, 150, w, 158); g.lineTo(w, h); g.closePath(); g.fill();
    // マスク
    g.fillStyle = c.mask; g.beginPath(); g.moveTo(0, 26); g.lineTo(208, 26); g.bezierCurveTo(206, 66, 170, 102, 118, 104); g.bezierCurveTo(100, 104, 104, 152, 0, 156); g.closePath(); g.fill();
    // 首のしわ
    g.strokeStyle = c.mask; g.globalAlpha = 0.45; g.lineWidth = 5; g.lineCap = 'round'; for (const x of [226, 246]) { g.beginPath(); g.moveTo(x, 6); g.quadraticCurveTo(x + 13, 17, x + 8, 30); g.stroke(); } g.globalAlpha = 1;
    // 巻き尾
    g.lineWidth = 15; g.strokeStyle = c.mask; const tail = () => { g.beginPath(); g.moveTo(912, 158); g.bezierCurveTo(884, 126, 912, 98, 944, 102); g.bezierCurveTo(976, 106, 974, 146, 944, 146); g.bezierCurveTo(926, 146, 922, 124, 940, 122); g.stroke(); };
    tail(); g.lineWidth = 8.5; g.strokeStyle = c.belly; tail();
    g.restore();
  }
  function windowPane(g, x, y, w, h) {
    g.fillStyle = '#1b2129'; rr(g, x - 3, y - 3, w + 6, h + 6, 7); g.fill();
    const q = g.createLinearGradient(x, y, x, y + h);
    q.addColorStop(0, '#7fa3b5'); q.addColorStop(0.55, '#4b6674'); q.addColorStop(1, '#3c4f59');
    g.save(); rr(g, x, y, w, h, 5); g.clip(); g.fillStyle = q; g.fillRect(x, y, w, h);
    g.fillStyle = '#6d5a48'; g.fillRect(x, y + h * 0.8, w, h * 0.2);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x + w * 0.2, y); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.24, y + h); g.lineTo(x, y + h); g.closePath(); g.fill();
    g.restore();
    glowRect(g, x, y, w, h);
  }
  function makeCoat(coat, aniso) {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 512;
    const g = cv.getContext('2d');
    // 上半分: 側面 18 m × 2.75 m(1024 × 170 を 2 種)。下半分: 前面
    const C = COATS[coat], side = (y0, flip) => {
      g.save(); g.translate(0, y0); g.beginPath(); g.rect(0, 0, 1024, 170); g.clip();
      sidePaint(g, 1024, 170, C, flip);
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, 160, 1024, 10);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, 1024, 5);
      const doors = [150, 512, 874];
      for (const x of doors) {
        // 扉にも体の模様を通す。枠と合わせ目だけを描く
        g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x - 38, 21, 76, 143);
        g.strokeStyle = 'rgba(30,30,36,.5)'; g.lineWidth = 3; g.lineJoin = 'miter'; g.strokeRect(x - 39.5, 19.5, 79, 150);
        g.fillStyle = INK; g.fillRect(x - 1, 21, 2, 143);
        windowPane(g, x - 32, 34, 26, 62); windowPane(g, x + 6, 34, 26, 62);
      }
      for (const x of [58, 247, 331, 415, 609, 693, 777, 966]) windowPane(g, x - 34, 36, 68, 56);
      const nx = flip ? 726 : 236; g.fillStyle = WHITE; rr(g, nx, 104, 62, 20, 4); g.fill(); text(g, '89形', nx + 31, 115, 14, INK);
      paw(g, nx + 90, 115, 11, C.mask);
      g.restore();
    };
    side(0, true); side(170, false);
    // 前面 2.8 × 3.0 m
    g.save(); g.translate(0, 342); g.beginPath(); g.rect(0, 0, 170, 170); g.clip();
    g.fillStyle = C.body; g.fillRect(0, 0, 170, 170);
    g.fillStyle = '#17191f'; rr(g, 12, 26, 146, 66, 16); g.fill();
    const q = g.createLinearGradient(0, 28, 0, 90); q.addColorStop(0, '#6f8ea0'); q.addColorStop(1, '#2d3a44');
    g.fillStyle = q; rr(g, 17, 31, 136, 56, 12); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(40, 31); g.lineTo(70, 31); g.lineTo(46, 87); g.lineTo(22, 87); g.closePath(); g.fill();
    g.fillStyle = '#17191f'; g.fillRect(83, 28, 4, 62);
    g.fillStyle = '#10131a'; rr(g, 48, 6, 74, 17, 4); g.fill(); text(g, '黒鼻岬', 85, 15, 13, '#ffcf5a'); glowRect(g, 48, 6, 74, 17);
    // 顔: 前照灯が目、まんなかに黒い鼻先。上の角に、たれ耳
    g.lineCap = g.lineJoin = 'round'; g.fillStyle = C.mask; g.beginPath(); g.moveTo(85, 95); g.bezierCurveTo(108, 95, 122, 106, 126, 122); g.bezierCurveTo(130, 140, 116, 152, 85, 152); g.bezierCurveTo(54, 152, 40, 140, 44, 122); g.bezierCurveTo(48, 106, 62, 95, 85, 95); g.fill();
    for (const x of [30, 140]) { g.fillStyle = C.mask; g.beginPath(); g.arc(x, 116, 17, 0, 7); g.fill(); g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(x, 116, 11.5, 0, 7); g.fill(); }
    g.fillStyle = NOSE; g.beginPath(); g.ellipse(85, 107, 13, 7.5, 0, 0, 7); g.fill(); g.strokeStyle = '#a99fa3'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(78, 104); g.quadraticCurveTo(83, 101.5, 89, 103); g.stroke();
    g.fillStyle = TONGUE; g.beginPath(); g.ellipse(85, 135, 8.5, 10, 0, 0, 7); g.fill();
    g.strokeStyle = NOSE; g.lineWidth = 3.4; g.beginPath(); g.moveTo(85, 114); g.lineTo(85, 122); g.moveTo(60, 125); g.quadraticCurveTo(74, 135, 85, 122); g.quadraticCurveTo(96, 135, 110, 125); g.stroke();
    for (const s of [-1, 1]) { g.save(); g.translate(85, 0); g.scale(s, 1); g.fillStyle = C.mask; g.beginPath(); g.moveTo(48, 0); g.bezierCurveTo(56, 26, 62, 62, 74, 82); g.quadraticCurveTo(80, 90, 85, 88); g.lineTo(85, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; g.beginPath(); g.moveTo(62, 8); g.quadraticCurveTo(72, 24, 76, 52); g.stroke(); g.restore(); }
    g.fillStyle = '#3a3d44'; g.fillRect(0, 150, 170, 20);
    g.restore();
    // 連結面・屋根などの無地
    g.fillStyle = '#7d838a'; g.fillRect(200, 350, 60, 60); g.fillStyle = '#2b2d33'; g.fillRect(270, 350, 60, 60); g.fillStyle = COATS[coat].body; g.fillRect(340, 350, 60, 60);
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso || 4;
    const U = (x, y, w, h) => [x / 1024, 1 - (y + h) / 512, (x + w) / 1024, 1 - y / 512];
    return { tex: t, canvas: cv, uv: { side0: U(1, 1, 1022, 168), side1: U(1, 171, 1022, 168), front: U(1, 343, 168, 168), roof: U(210, 360, 40, 40), dark: U(280, 360, 40, 40), body: U(350, 360, 40, 40) } };
  }

  Object.assign(PG, { makeSigns, makeCoat, COATS, paw2d: paw, pugFace: face, roundRect: rr, SHOPS, TALL, FONT: { MARU, POP }, INK, ORANGE, SEA });
  void lit;
})();
