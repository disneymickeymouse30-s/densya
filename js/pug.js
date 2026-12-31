/*
 * pug.js  もなか(パグ)と寝床。SVG を組み立てる
 *
 * 寝相が乗り心地そのもの。belly(へそ天)が最高、awake(起きた)が最低。
 * 名前のとおり、皮はフォーン色、あんこは黒。
 */
(function () {
  'use strict';
  const PG = (window.PG = window.PG || {});
  const INK = '#26242b', FAWN = '#efc890', FAWN2 = '#d9a567', CREAM = '#fdeed4', MASK = '#443a3e', NOSE = '#1c191d', FOLD = '#a06a3a', TONGUE = '#f08f94', PAD = '#4d4246';
  let uid = 0;
  const line = (w) => `stroke="${INK}" stroke-width="${w || 3.4}" stroke-linejoin="round" stroke-linecap="round"`;
  const fold = (d, w, o) => `<path d="${d}" fill="none" stroke="${FOLD}" stroke-width="${w || 2.4}" stroke-linecap="round" opacity="${o || 1}"/>`;

  const SKULL = 'M-26-11C-25-22-14-28 0-28S25-22 26-11C30-6 32 5 29 13 25 22 13 27 0 27S-25 22-29 13C-32 5-30-6-26-11Z';
  const MUZZLE = 'M0 0C7 0 12 2.400 16 7.600 20.600 13.600 18.600 22 10.500 24.400 6 25.600 2.600 24.800 0 23.200-2.600 24.800-6 25.600-10.500 24.400-18.600 22-20.600 13.600-16 7.600-12 2.400-7 0 0 0Z';
  /** たれ耳。根もとを中心に回す。lift が大きいほど持ち上がる */
  const ear = (s, lift) => `<g transform="scale(${s} 1) rotate(${lift || 0} -14 -25)"><g class="ear-f"><path d="M-9.500-27.500C-16-33-27-31.500-31.500-24.500-35.500-17-37.500-9.500-36-2.500-29-2-23.500-7-20-13.500-17-19.500-13-24-9.500-27.500Z" fill="${MASK}" ${line(3)}/><path d="M-15-26.500C-20.500-29-26-27.400-29-22.500-31.500-18-33-14-33.500-10" fill="none" stroke="#8b7c7f" stroke-width="2.200" stroke-linecap="round"/></g></g>`;

  /** 正面を向いた頭。(x, y) 中心、r 大きさ、a 傾き(度) */
  function head(x, y, r, a, o) {
    o = o || {};
    const id = 'h' + ++uid, k = r / 30;
    const eye = (s) => {
      if (o.eyes === 'open') return `<g transform="translate(${s * 13.6} -3)"><circle r="9" fill="#fffdf8" ${line(2)}/><circle class="pupil" cx="${-s * 0.9}" cy=".5" r="7.500" fill="#53341f"/><circle class="pupil" cx="${-s * 0.9}" cy=".5" r="5.600" fill="${NOSE}"/><circle cx="${-s * 0.9 - 2.6}" cy="-2.700" r="2.800" fill="#fff"/><circle cx="${-s * 0.9 + 2.6}" cy="3.400" r="1.300" fill="#fff"/></g>`;
      if (o.eyes === 'half') return `<g transform="translate(${s * 13.6} -2)"><path d="M-8.200-.6Q0-2 8.200-.6 7.400 7.200 0 7.200T-8.200-.6Z" fill="#fffdf8"/><path d="M${-s * 1 - 5.4}-1.400Q${-s}-2.200 ${-s * 1 + 5.4}-1.400 5 5.800 ${-s} 6T${-s * 1 - 5.4}-1.400Z" fill="${NOSE}"/><circle cx="${-s - 1.8}" cy="1.200" r="1.400" fill="#fff"/><path d="M-8.800-.4Q0-2.600 8.800-.4" fill="none" ${line(3.2)}/><path d="M-6.600 6.200Q0 8.800 6.600 6.200" fill="none" ${line(1.8)}/></g>`;
      return `<path d="M${s * 13.6 - 7.6}-2.600Q${s * 13.6} 5 ${s * 13.6 + 7.6}-2.600" fill="none" ${line(3)}/>`;
    };
    const q = o.tongue === undefined ? 1 : o.tongue;
    const mouth = `<path d="M0 9.600V13.200M-12 14.600C-8 18.400-2.400 17.400 0 13.200 2.400 17.400 8 18.400 12 14.600" fill="none" stroke="${NOSE}" stroke-width="2.200" stroke-linecap="round"/>${q ? `<path d="M${-3.4 * q} 16.400Q0 14.400 ${3.4 * q} 16.400C${4.6 * q} ${16.4 + 4.8 * q} ${3 * q} ${16.4 + 7.8 * q} 0 ${16.4 + 7.8 * q}S${-4.6 * q} ${16.4 + 4.8 * q} ${-3.4 * q} 16.400Z" fill="${TONGUE}" ${line(1.8)}/>${q > 1 ? `<path d="M0 18.500V${16.4 + 4.6 * q}" fill="none" stroke="#c8636d" stroke-width="1.500" stroke-linecap="round"/>` : ''}` : ''}`;
    const E = o.ears || [0, 0], back = o.earBack ? ear(1, E[0]) + ear(-1, E[1]) : '', front = o.earBack ? '' : ear(1, E[0]) + ear(-1, E[1]);
    return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><g class="${o.cls || 'hd'}"><clipPath id="${id}"><path d="${SKULL}"/></clipPath>${back}
      <path d="${SKULL}" fill="${FAWN}"/><g clip-path="url(#${id})"><path d="M-40 14Q0 40 40 14L40 40-40 40Z" fill="${FAWN2}" opacity=".6"/><ellipse cx="-14" cy="-2" rx="11" ry="10" fill="${FAWN2}" opacity=".75"/><ellipse cx="14" cy="-2" rx="11" ry="10" fill="${FAWN2}" opacity=".75"/></g>
      ${fold('M-8-19.500Q0-15 8-19.500M-6-14Q0-10.400 6-14', 2.3)}${fold('M-22.500 7.500Q-25 13-21.500 18.500M22.500 7.500Q25 13 21.500 18.500', 2.2, 0.8)}
      <path d="${MUZZLE}" fill="${MASK}"/>${o.eyes === 'open' ? fold('M-4.500-.4Q0-3 4.500-.4', 2.2) : fold('M-9.500 1.800Q-5.500-4.200 0-3.800 5.500-4.200 9.500 1.800', 2.4)}
      <path d="${SKULL}" fill="none" stroke="${INK}" stroke-width="${3.4 / k}" stroke-linejoin="round"/>
      ${eye(-1)}${eye(1)}<path d="M-5.200 3.200Q0 1 5.200 3.200 6.200 7.800 0 9.600-6.200 7.800-5.200 3.200Z" fill="${NOSE}"/><path d="M-2.800 4.200Q-.6 3.200 1.600 3.900" fill="none" stroke="#a99fa3" stroke-width="1.500" stroke-linecap="round"/>${mouth}
      <g fill="${NOSE}" opacity=".8"><circle cx="-22" cy="4" r="1.100"/><circle cx="22" cy="4" r="1.100"/></g>${front}</g></g>`;
  }
  /** 肉球の見える手足 */
  const foot = (x, y, r, a, cls, h) => `<g transform="translate(${x} ${y}) rotate(${a})"><g class="${cls || ''}"><path d="M${-r} ${h || 28}C${-r - 1.5} 10${-r - 2.4}-2${-r - 0.4}-7 ${-r * 0.7}-18 ${r * 0.7}-18 ${r + 0.4}-7 ${r + 2.4}-2 ${r + 1.5} 10 ${r} ${h || 28}" fill="${FAWN}" ${line(3)}/><g fill="${PAD}"><path d="M0-7.500C${r * 0.34}-7.500 ${r * 0.52}-3.600 ${r * 0.44}-1.600 ${r * 0.3} 1 ${-r * 0.3} 1 ${-r * 0.44}-1.600 ${-r * 0.52}-3.600 ${-r * 0.34}-7.500 0-7.500Z"/><ellipse cx="${-r * 0.56}" cy="-8.800" rx="${r * 0.17}" ry="${r * 0.23}"/><ellipse cx="${-r * 0.2}" cy="-11.800" rx="${r * 0.17}" ry="${r * 0.23}"/><ellipse cx="${r * 0.2}" cy="-11.800" rx="${r * 0.17}" ry="${r * 0.23}"/><ellipse cx="${r * 0.56}" cy="-8.800" rx="${r * 0.17}" ry="${r * 0.23}"/></g></g></g>`;
  /** 前から見た足先。爪は黒 */
  const toe = (x, w) => `<path d="M${x} 142Q${x + 1} 128 ${x + w / 2} 128T${x + w} 142Z" fill="${FAWN}" ${line(3)}/><path d="M${x + w * 0.36} 141V136M${x + w * 0.64} 141V136" fill="none" ${line(2.4)}/>`;
  const clip = (d, inner) => { const id = 'b' + ++uid; return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${FAWN}"/><g clip-path="url(#${id})">${inner}</g><path d="${d}" fill="none" ${line()}/>`; };
  /** くるんと巻いたしっぽ。(x, y) が根もと */
  const curl = (x, y, a, cls) => { const d = 'M-4 6C-10-10-2-25 13-24 27-22 28-3 15-1.500 5-1 4-13 12.500-14'; return `<g transform="translate(${x} ${y}) rotate(${a})"><g class="${cls || 'tail'}"><path d="${d}" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${FAWN}" stroke-width="9.600" stroke-linecap="round"/><path d="M-1 1C-5-9 0-19 11-19.500" fill="none" stroke="${FAWN2}" stroke-width="2.400" stroke-linecap="round"/></g></g>`; };

  // 240 × 170 の枠。足もとは y = 142
  const POSE = {
    belly() {
      const b = 'M44 108C43 80 74 63 118 63 166 63 207 82 210 111 212 135 184 143 142 143 96 144 46 142 44 108Z';
      return `${curl(206, 128, 96, 'tail')}<g class="bd">${foot(182, 78, 11.5, 30, 'kick')}${foot(152, 66, 11.5, 10)}
        ${clip(b, `<path d="M36 118Q120 152 220 116L220 156 36 156Z" fill="${FAWN2}" opacity=".6"/><ellipse cx="126" cy="86" rx="60" ry="25" fill="${CREAM}"/>`)}
        <path d="M138 90q3.400 3.400 6.800 0" fill="none" stroke="${FOLD}" stroke-width="2.600" stroke-linecap="round"/>
        ${foot(86, 70, 10.5, -30, 'paw p2', 22)}${foot(110, 66, 10.5, -8, 'paw')}</g>
        ${head(47, 105, 33, 184, { ears: [98, 86], earBack: true, tongue: 1.5 })}`;
    },
    curl() {
      const b = 'M36 112C32 72 78 49 128 51 182 53 216 82 213 115 211 139 172 144 124 144 74 144 40 140 36 112Z';
      return `${curl(180, 72, 14)}<g class="bd">${clip(b, `<path d="M30 124Q120 158 216 122L216 156 30 156Z" fill="${FAWN2}" opacity=".6"/>`)}
        ${fold('M112 66Q126 76 125 94M128 61Q144 74 142 94', 2.6, 0.55)}
        <path d="M206 128C196 104 166 98 152 116 146 126 148 138 156 143" fill="none" ${line(2.8)}/>
        <path d="M150 143Q150 130 168 130T190 142Z" fill="${FAWN}" ${line(3)}/><path d="M160 141V136M168 141V135.500" fill="none" ${line(2.4)}/>
        <path d="M66 143Q66 130 84 130H112Q126 130 126 143Z" fill="${FAWN}" ${line(3)}/><path d="M110 141.500V136M118 141.500V136.500" fill="none" ${line(2.4)}/></g>
        ${head(76, 104, 33, -9)}`;
    },
    down() {
      const b = 'M60 142C52 104 78 71 130 68 186 66 216 98 211 142Z';
      return `${curl(194, 88, 16)}<g class="bd">${clip(b, `<path d="M50 130Q130 152 216 128L216 150 50 150Z" fill="${FAWN2}" opacity=".6"/><path d="M58 96C70 124 104 124 124 98 134 112 134 132 128 150L50 150Z" fill="${CREAM}"/>`)}
        <path d="M206 134C200 108 172 102 160 120 155 130 156 138 160 142" fill="none" ${line(2.8)}/>${toe(156, 34)}${toe(56, 32)}${toe(94, 32)}</g>
        ${head(82, 88, 33, -4)}`;
    },
    stir() {
      const b = 'M60 142C52 104 78 71 130 68 186 66 216 98 211 142Z';
      return `${curl(194, 88, 8, 'tail quick')}<g class="bd">${clip(b, `<path d="M50 130Q130 152 216 128L216 150 50 150Z" fill="${FAWN2}" opacity=".6"/><path d="M58 90C70 122 106 122 126 92 136 110 134 132 128 150L50 150Z" fill="${CREAM}"/>`)}
        <path d="M206 134C200 108 172 102 160 120 155 130 156 138 160 142" fill="none" ${line(2.8)}/>${toe(156, 34)}${toe(56, 32)}${toe(94, 32)}</g>
        ${head(84, 74, 33, 6, { eyes: 'half', cls: 'hd twitch', ears: [14, 8], tongue: 0 })}`;
    },
    awake() {
      const b = 'M72 142C60 106 82 74 124 72 168 70 194 104 188 142Z';
      return `${curl(178, 104, 20, 'tail quick')}<g class="bd">${clip(b, `<path d="M60 132Q130 150 200 130L200 150 60 150Z" fill="${FAWN2}" opacity=".6"/><path d="M90 84Q92 128 118 130 146 128 148 84Z" fill="${CREAM}"/>`)}
        <path d="M188 138C184 112 164 106 154 118" fill="none" ${line(2.8)}/><path d="M97 142Q93 120 98 108M140 142Q145 120 139 108M118 142V122" fill="none" ${line(2.8)}/>${toe(88, 30)}${toe(119, 30)}</g>
        ${head(114, 56, 37, 9, { eyes: 'open', ears: [26, 26], tongue: 0 })}`;
    },
  };

  /* ───────── 寝床 ───────── */
  const BEDS = [
    { id: 'zabuton', name: 'ざぶとん', need: 0, note: 'はじめから敷いてある、いつもの一枚。' },
    { id: 'donut', name: 'ドーナツ', need: 6, note: 'あごをのせるのに、ちょうどいい高さ。' },
    { id: 'house', name: '犬小屋', need: 14, note: '表札つき。いびきが、よくひびく。' },
    { id: 'sofa', name: 'ソファ', need: 22, note: '人のものだったのは、きのうまで。' },
  ];
  const BED = {
    zabuton: [`<path d="M22 146C10 140 16 130 30 131L212 131C226 130 232 140 220 146 230 154 222 164 210 162L32 162C20 164 12 154 22 146Z" fill="#1f8fa6" ${line()}/><path d="M30 150Q120 160 212 150" fill="none" stroke="#17758a" stroke-width="5" opacity=".7"/><g stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M20 140l-9-5M19 143l-11 1M222 140l9-5M223 143l11 1"/></g><g fill="#fff" opacity=".85"><circle cx="70" cy="146" r="2.6"/><circle cx="121" cy="149" r="2.6"/><circle cx="172" cy="146" r="2.6"/></g>`, ''],
    donut: [`<path d="M10 150V126C6 102 44 90 121 90S236 102 232 126V150Z" fill="#c98a96" ${line()}/><path d="M30 150C22 122 60 112 121 112S220 122 212 150Z" fill="#f8dfe2"/>`, `<path d="M12 126C22 134 40 137 54 134 76 141 100 141 121 137 142 141 166 141 188 134 202 137 220 134 230 126 242 140 232 166 206 166 180 172 62 172 36 166 10 166 0 140 12 126Z" fill="#e9b3bb" ${line()}/><path d="M34 156Q120 166 208 156" fill="none" stroke="#c98a96" stroke-width="4.600" stroke-linecap="round" opacity=".8"/>`],
    house: [`<path d="M24 162V66L121-2 218 66V162Z" fill="#d9a566" ${line()}/><path d="M60 42H182M24 74H218M24 104H218M24 134H218" stroke="#b98448" stroke-width="3"/><path d="M46 162V96C46 60 80 42 121 42S196 60 196 96V162Z" fill="#4a3327" ${line()}/><path d="M6 68L121-10 236 68 226 78 121 8 16 78Z" fill="#c9473a" ${line()}/>`, `<path d="M20 146H222V166H20Z" fill="#c48f52" ${line()}/><g transform="translate(121 158)"><rect x="-34" y="-12" width="68" height="20" rx="4" fill="#fffdf8" ${line(2.6)}/><text y="3.600" text-anchor="middle" font-family="Pop, Maru, sans-serif" font-size="15" fill="${INK}">もなか</text></g>`],
    sofa: [`<path d="M20 150V74Q20 52 42 52H200Q222 52 222 74V150Z" fill="#4d8a7a" ${line()}/><path d="M121 54V140" stroke="#38695d" stroke-width="3"/>`, `<path d="M24 140H218V164H24Z" fill="#5fa08f" ${line()}/><path d="M121 142V163" stroke="#38695d" stroke-width="3"/><path d="M4 166V112Q4 98 17 98T30 112V166Z" fill="#5fa08f" ${line()}/><path d="M212 166V112Q212 98 225 98T238 112V166Z" fill="#5fa08f" ${line()}/>`],
  };
  // 寝床ごとの高さ合わせ
  const LIFT = { zabuton: 0, donut: -10, house: 3, sofa: -2 };

  function svg(pose, bed, o) {
    o = o || {};
    const b = BED[bed || 'zabuton'], z = o.zzz ? `<g class="zzz" fill="${o.zcol || '#fff'}" stroke="${INK}" stroke-width="5" paint-order="stroke" stroke-linejoin="round" font-family="Pop, Maru, sans-serif"><text x="${pose === 'belly' ? 74 : 112}" y="58" font-size="18">z</text><text x="${pose === 'belly' ? 88 : 126}" y="40" font-size="24">z</text><text x="${pose === 'belly' ? 106 : 144}" y="18" font-size="31">Z</text></g>` : '';
    return `<svg class="pug pug-${pose}" viewBox="0 -14 240 190" role="img" aria-label="${LABEL[pose]}">${b[0]}<g transform="translate(0 ${LIFT[bed] || 0})">${POSE[pose]()}</g>${b[1]}${z}</svg>`;
  }
  const LABEL = { belly: 'へそを出して熟睡するパグのもなか', curl: 'まるくなって眠るパグのもなか', down: 'ふせて、うとうとするパグのもなか', stir: '目を覚ましかけたパグのもなか', awake: '起きてしまったパグのもなか' };
  const POSE_NAME = { belly: 'へそ天', curl: 'まるまり', down: 'ふせ', stir: '起きかけ', awake: '起きた' };

  Object.assign(PG, { pugSVG: svg, BEDS, POSE_NAME, pugLabel: LABEL });
})();
