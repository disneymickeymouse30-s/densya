/*
 * cat.js  もなか(三毛猫)と寝床。SVG を組み立てる
 *
 * 寝相が乗り心地そのもの。belly(へそ天)が最高、awake(起きた)が最低。
 */
(function () {
  'use strict';
  const NK = (window.NK = window.NK || {});
  const INK = '#26242b', W = '#fffdf8', OR = '#f0883a', OR2 = '#d9702a', BK = '#3a3740', PK = '#f2a3a0', SH = '#e6ded0';
  let uid = 0;
  const line = (w) => `stroke="${INK}" stroke-width="${w || 3.4}" stroke-linejoin="round" stroke-linecap="round"`;

  /** 正面を向いた頭。(x, y) 中心、r 大きさ、a 傾き(度) */
  function head(x, y, r, a, o) {
    o = o || {};
    const id = 'h' + ++uid, k = r / 30, sw = 3.4 / k;
    const shape = 'M-28 4C-30-8-27-18-25-31-24.4-35-21-36-18-33.4-14-30-10.5-26.6-8.6-23.4-3-25 3-25 8.6-23.4 10.5-26.6 14-30 18-33.4 21-36 24.4-35 25-31 27-18 30-8 28 4 27 18 14 25.6 0 25.6S-27 18-28 4Z';
    const eye = (s) => {
      if (o.eyes === 'open') return `<g transform="translate(${s * 12} 2)"><ellipse rx="6.6" ry="7.2" fill="#ffd45e" stroke="${INK}" stroke-width="2.4"/><ellipse class="pupil" rx="2.1" ry="5.4" fill="${INK}"/><circle cx="-1.6" cy="-2.6" r="1.7" fill="#fff"/><path d="M${-s * 8} ${-9}L${s * 6} ${-11.5}" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" fill="none" transform="scale(${-1} 1)"/></g>`;
      if (o.eyes === 'half') return `<g transform="translate(${s * 12} 3)"><path d="M-7 0Q0-2.5 7 0 5 6 0 6T-7 0Z" fill="#ffd45e"/><ellipse cy="2.2" rx="2" ry="3.4" fill="${INK}"/><path d="M-7.6 0Q0-2.8 7.6 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`;
      return `<path d="M${s * 12 - 6.4} 2.4Q${s * 12} 8.6 ${s * 12 + 6.4} 2.4" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>`;
    };
    const mouth = o.mouth === 'open'
      ? `<path d="M-5.4 14.6Q0 12.6 5.4 14.6 5.8 23.4 0 23.8-5.8 23.4-5.4 14.6Z" fill="#a8413f" stroke="${INK}" stroke-width="2"/><path d="M-3 21.4Q0 18.6 3 21.4 1.6 23.2 0 23.2T-3 21.4Z" fill="${PK}"/><path d="M-3.6 14.4l1 2.6 1.2-2.8M1.4 14.2l1.2 2.8 1-2.6" fill="#fff"/>`
      : `<path d="M-5.8 14Q-3 18 0 14.4 3 18 5.8 14" fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>`;
    return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><g class="${o.cls || 'hd'}"><clipPath id="${id}"><path d="${shape}"/></clipPath>
      <path d="${shape}" fill="${W}"/><g clip-path="url(#${id})"><path d="M3-40Q6-14 12-9 21-4 34-2L36-42Z" fill="${OR}"/><path d="M12-9Q21-4 34-2L34-7Q21-9 12-9Z" fill="${OR2}" opacity=".5"/><path d="M-40-40L-40-6Q-28-2-20-8-11-15-8-40Z" fill="${BK}"/><path d="M-40 20Q0 34 40 20L40 40-40 40Z" fill="${SH}" opacity=".7"/></g>
      <path class="ear" d="M-22-29Q-21-21-18.5-17.6-14.6-20-12.4-23.4-17-27-22-29Z" fill="#8a6a68"/><path class="ear" d="M22-29Q21-21 18.5-17.6 14.6-20 12.4-23.4 17-27 22-29Z" fill="${PK}"/>
      <path d="${shape}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>
      <ellipse cx="-17" cy="11" rx="5" ry="2.8" fill="${PK}" opacity=".45"/><ellipse cx="17" cy="11" rx="5" ry="2.8" fill="${PK}" opacity=".45"/>
      ${eye(-1)}${eye(1)}<path d="M-3 8.8Q0 7.6 3 8.8 2 12.4 0 12.6-2 12.4-3 8.8Z" fill="#e2807c"/>${mouth}
      <g stroke="${INK}" stroke-width="1.5" stroke-linecap="round" opacity=".75"><path d="M-23 9L-38 5M-23 12.6L-38 13M23 9L38 5M23 12.6L38 13"/></g></g></g>`;
  }
  /** 肉球の見える手足 */
  const foot = (x, y, r, a, c, cls) => `<g transform="translate(${x} ${y}) rotate(${a})"><g class="${cls || ''}"><path d="M${-r} 26C${-r - 1} 8${-r - 2}-4${-r}-8 ${-r * 0.7}-18 ${r * 0.7}-18 ${r}-8 ${r + 2}-4 ${r + 1} 8 ${r} 26" fill="${c || W}" ${line(3)}/><g fill="${PK}"><ellipse cy="-4.6" rx="${r * 0.42}" ry="${r * 0.34}"/><circle cx="${-r * 0.5}" cy="-9.4" r="${r * 0.17}"/><circle cy="-11.4" r="${r * 0.18}"/><circle cx="${r * 0.5}" cy="-9.4" r="${r * 0.17}"/></g></g></g>`;
  const clip = (d, inner, extra) => { const id = 'b' + ++uid; return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${W}"/><g clip-path="url(#${id})">${inner}</g><path d="${d}" fill="none" ${line()}/>${extra || ''}`; };
  const tail = (d, cls) => `<g class="${cls || 'tail'}"><path d="${d}" fill="none" stroke="${INK}" stroke-width="19" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${BK}" stroke-width="12.4" stroke-linecap="round"/></g>`;

  // 240 × 170 の枠。足もとは y = 142
  const POSE = {
    belly() {
      const b = 'M48 104C46 80 76 70 112 74 150 76 196 84 206 112 210 134 184 143 142 143 96 144 52 140 48 104Z';
      return `${tail('M200 128C222 132 228 146 216 158', 'tail hang')}<g class="bd">${foot(178, 78, 10.5, 26, W, 'kick')}${foot(150, 70, 10.5, 8)}
        ${clip(b, `<path d="M130 60Q160 92 214 88L220 60Z" fill="${OR}"/><path d="M186 96Q176 126 200 150L230 150 224 90Z" fill="${BK}"/><ellipse cx="116" cy="94" rx="46" ry="20" fill="#fff6e6"/><path d="M40 128Q120 154 214 126L214 156 40 156Z" fill="${SH}" opacity=".8"/>`)}
        <path d="M128 96q3 3 6 0" fill="none" stroke="#d9a79a" stroke-width="2.4" stroke-linecap="round"/>
        ${foot(104, 74, 9.4, -14, W, 'paw')}${foot(82, 76, 9.4, -34, OR, 'paw p2')}</g>
        ${head(44, 110, 31, 196, { mouth: 'open' })}`;
    },
    curl() {
      const b = 'M36 112C34 74 78 52 126 54 178 56 212 82 210 114 208 138 170 144 124 144 74 144 38 138 36 112Z';
      return `<g class="bd">${clip(b, `<path d="M104 40Q112 78 152 86 190 90 216 74L216 40Z" fill="${OR}"/><path d="M160 150Q158 116 188 106 206 102 222 110L220 150Z" fill="${BK}"/><path d="M96 50Q74 60 66 82L36 84 40 40Z" fill="${W}"/><path d="M34 128Q120 158 212 126L212 156 34 156Z" fill="${SH}" opacity=".8"/>`)}
        <path d="M150 78Q176 88 180 112" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>
        <path d="M196 124C170 146 112 148 78 137" fill="none" stroke="${INK}" stroke-width="24" stroke-linecap="round"/><path d="M196 124C170 146 112 148 78 137" fill="none" stroke="${BK}" stroke-width="17" stroke-linecap="round"/><path d="M92 141.4C86 140.4 82 139 78 137" fill="none" stroke="${W}" stroke-width="17" stroke-linecap="round"/></g>
        ${head(72, 104, 31, -13)}`;
    },
    loaf() {
      const b = 'M58 142C48 100 74 66 126 62 184 60 214 92 210 142Z';
      return `${tail('M204 134C222 134 226 122 214 118')}<g class="bd">${clip(b, `<path d="M112 50Q124 88 166 92 194 92 220 78L220 46Z" fill="${OR}"/><path d="M168 150Q162 122 188 112L224 108 224 150Z" fill="${BK}"/><path d="M50 132Q130 150 216 130L216 150 50 150Z" fill="${SH}" opacity=".8"/>`)}
        <path d="M72 142Q76 128 90 128T108 142" fill="${W}" ${line(3)}/><path d="M176 142Q172 112 146 106" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" opacity=".5"/></g>
        ${head(80, 84, 32, -4)}`;
    },
    stir() {
      const b = 'M58 142C48 100 74 66 126 62 184 60 214 92 210 142Z';
      return `${tail('M204 134C226 132 232 112 220 100', 'tail quick')}<g class="bd">${clip(b, `<path d="M112 50Q124 88 166 92 194 92 220 78L220 46Z" fill="${OR}"/><path d="M168 150Q162 122 188 112L224 108 224 150Z" fill="${BK}"/><path d="M50 132Q130 150 216 130L216 150 50 150Z" fill="${SH}" opacity=".8"/>`)}
        <path d="M66 142Q70 128 84 128T100 142" fill="${W}" ${line(3)}/><path d="M176 142Q172 112 146 106" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" opacity=".5"/></g>
        ${head(82, 72, 32, 5, { eyes: 'half', cls: 'hd twitch' })}`;
    },
    awake() {
      const b = 'M74 142C64 112 82 76 122 74 164 72 188 104 184 142Z';
      return `${tail('M176 134C208 140 222 116 208 92', 'tail quick')}<g class="bd">${clip(b, `<path d="M126 60Q132 100 160 106L196 104 196 56Z" fill="${OR}"/><path d="M160 150Q156 126 176 118L200 118 200 150Z" fill="${BK}"/><path d="M96 92Q122 116 148 92L148 74 96 74Z" fill="#fff"/><path d="M60 134Q130 150 200 132L200 150 60 150Z" fill="${SH}" opacity=".8"/>`)}
        <path d="M98 142Q96 116 104 108M128 142Q130 118 124 110" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/><path d="M92 142Q93 131 104 131T116 142M116 142Q117 131 128 131T140 142" fill="${W}" ${line(3)}/></g>
        ${head(114, 58, 36, 0, { eyes: 'open' })}`;
    },
  };

  /* ───────── 寝床 ───────── */
  const BEDS = [
    { id: 'zabuton', name: 'ざぶとん', need: 0, note: 'はじめから敷いてある、いつもの一枚。' },
    { id: 'box', name: '段ボール箱', need: 6, note: '入れるより、入りたがる。' },
    { id: 'nabe', name: 'どなべ', need: 14, note: 'まるくなると、ちょうど一人前。' },
    { id: 'kotatsu', name: 'こたつ', need: 22, note: '冬でなくても、しまわせてくれない。' },
  ];
  const BED = {
    zabuton: [`<path d="M22 146C10 140 16 130 30 131L212 131C226 130 232 140 220 146 230 154 222 164 210 162L32 162C20 164 12 154 22 146Z" fill="#1f8fa6" ${line()}/><path d="M30 150Q120 160 212 150" fill="none" stroke="#17758a" stroke-width="5" opacity=".7"/><g stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M20 140l-9-5M19 143l-11 1M222 140l9-5M223 143l11 1"/></g><g fill="#fff" opacity=".85"><circle cx="70" cy="146" r="2.6"/><circle cx="121" cy="149" r="2.6"/><circle cx="172" cy="146" r="2.6"/></g>`, ''],
    box: [`<path d="M26 108L214 108 208 96 34 96Z" fill="#a9763f" ${line()}/>`, `<path d="M22 112L218 112 210 164 30 164Z" fill="#d9a566" ${line()}/><path d="M22 112L6 128 14 134 28 122Z" fill="#c48f52" ${line(3)}/><path d="M218 112L234 128 226 134 212 122Z" fill="#c48f52" ${line(3)}/><path d="M108 112L132 112 131 164 109 164Z" fill="#f0d9a8" opacity=".8"/><g transform="translate(60 140)" fill="#8a5c2c"><ellipse cy="4" rx="8" ry="6.6"/><circle cx="-9" cy="-3" r="3"/><circle cx="-3.4" cy="-8" r="3.2"/><circle cx="3.4" cy="-8" r="3.2"/><circle cx="9" cy="-3" r="3"/></g><path d="M160 134h34M160 143h24" stroke="#8a5c2c" stroke-width="3.4" stroke-linecap="round"/>`],
    nabe: [`<ellipse cx="121" cy="112" rx="100" ry="14" fill="#3b2f2a" ${line()}/>`, `<path d="M20 114C22 146 48 164 80 165L162 165C194 164 220 146 222 114 200 128 42 128 20 114Z" fill="#8c4a32" ${line()}/><path d="M24 126C70 140 172 140 218 126L213 137C170 150 72 150 29 137Z" fill="#e8d6b4"/><path d="M22 120C8 116 2 124 8 130 14 134 22 132 26 129M220 120C234 116 240 124 234 130 228 134 220 132 216 129" fill="#8c4a32" ${line(3)}/>`],
    kotatsu: [`<path d="M36 142L206 142 236 172 6 172Z" fill="#c9473a" ${line()}/><g fill="#f6d873" opacity=".9"><circle cx="50" cy="160" r="4.4"/><circle cx="86" cy="155" r="4.4"/><circle cx="121" cy="161" r="4.4"/><circle cx="156" cy="155" r="4.4"/><circle cx="192" cy="160" r="4.4"/></g><path d="M20 133H222V145H20Z" fill="#a8713f" ${line()}/><path d="M28 137H212" stroke="#c58f58" stroke-width="2.6" stroke-linecap="round"/>`, `<g transform="translate(214 126)"><circle r="7.6" fill="#f5a02a" ${line(2.6)}/><path d="M0-7.6q1-4 5-4" fill="none" stroke="#5d8f3a" stroke-width="2.6" stroke-linecap="round"/></g>`],
  };
  // 寝床ごとの高さ合わせ
  const LIFT = { zabuton: 0, box: -14, nabe: -14, kotatsu: -6 };

  function svg(pose, bed, o) {
    o = o || {};
    const b = BED[bed || 'zabuton'], z = o.zzz ? `<g class="zzz" fill="${o.zcol || '#fff'}" stroke="${INK}" stroke-width="5" paint-order="stroke" stroke-linejoin="round" font-family="Pop, Maru, sans-serif"><text x="${pose === 'belly' ? 74 : 112}" y="58" font-size="18">z</text><text x="${pose === 'belly' ? 88 : 126}" y="40" font-size="24">z</text><text x="${pose === 'belly' ? 106 : 144}" y="18" font-size="31">Z</text></g>` : '';
    return `<svg class="cat cat-${pose}" viewBox="0 -14 240 190" role="img" aria-label="${LABEL[pose]}">${b[0]}<g transform="translate(0 ${LIFT[bed] || 0})">${POSE[pose]()}</g>${b[1]}${z}</svg>`;
  }
  const LABEL = { belly: 'へそを出して熟睡するもなか', curl: 'まるくなって眠るもなか', loaf: '香箱を組んでうとうとするもなか', stir: '目を覚ましかけたもなか', awake: '起きてしまったもなか' };
  const POSE_NAME = { belly: 'へそ天', curl: 'まるまり', loaf: '香箱', stir: '起きかけ', awake: '起きた' };

  Object.assign(NK, { catSVG: svg, BEDS, POSE_NAME, catLabel: LABEL });
})();
