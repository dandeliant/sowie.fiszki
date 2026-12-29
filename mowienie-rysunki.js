// ═══════════════════════════════════════════════════════════════
//  🏳️ Rysunki SVG do Generatora mówienia (mowienie.html):
//  • flagi — Windows nie ma emoji flag i zamiast 🇫🇷 pokazuje litery „FR” (uproszczone herby),
//  • zegar z prawdziwą godziną — emoji 🕓 pokazuje zawsze 4:00, także przy 4:45,
//  • stół — nie ma takiego emoji; w danych jest 🟫.
//  sfFlags(tekst) → HTML: flagi (gdy system ich nie umie) i 🟫 zamienione na rysunki, reszta tekstu bez zmian (najpierw ją zabezpiecz).
//  sfFlag('FR')   → sama flaga (30 × 20) · sfClock('4:45') → tarcza zegara.
// ═══════════════════════════════════════════════════════════════
(function (root) {
  'use strict';
  const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  const O = (x, y, r, c, st) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${st ? ` stroke="${st[0]}" stroke-width="${st[1]}"` : ''}/>`;
  const bg = c => R(0, 0, 30, 20, c);
  const P = (d, c, x) => `<path d="${d}" fill="${c}"${x || ''}/>`;
  const strip = (cs, rs, vert) => { const L = cs.split(' '), q = rs || L.map(() => 1), sum = q.reduce((a, b) => a + b, 0), S = vert ? 30 : 20; let p = 0; return L.map((c, i) => { const s = q[i] / sum * S, o = vert ? R(p, 0, s + .1, 20, c) : R(0, p, 30, s + .1, c); p += s; return o; }).join(''); };
  const H = (c, r) => strip(c, r), V = (c, r) => strip(c, r, 1);
  const star = (x, y, r, c, rot) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (rot || 0) + i * Math.PI / 5, q = i % 2 ? r * .39 : r; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); } return P(d + 'Z', c); };
  const nord = (a, b, c) => bg(a) + R(8, 0, c ? 5.4 : 4, 20, b) + R(0, c ? 7.3 : 8, 30, c ? 5.4 : 4, b) + (c ? R(9.4, 0, 2.6, 20, c) + R(0, 8.7, 30, 2.6, c) : '');
  const shield = (x, y, s, c, st) => P(`M${x - 3 * s} ${y - 3.4 * s}h${6 * s}v${3.4 * s}q0 ${2.6 * s}-${3 * s} ${3.8 * s}q-${3 * s}-${1.2 * s}-${3 * s}-${3.8 * s}z`, c, st ? ` stroke="${st}" stroke-width=".5"` : '');
  const jack = (w, h) => `<svg x="0" y="0" width="${w}" height="${h}" viewBox="0 0 60 40" preserveAspectRatio="none"><rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#c8102e" stroke-width="7.5"/></svg>`;
  const moon = (x, y, r, c, back) => O(x, y, r, c) + O(x + r * .27, y, r * .8, back);
  const F = {
    PL: () => H('#fff #dc143c'), ES: () => H('#aa151b #f1bf00 #aa151b', [1, 2, 1]) + shield(9, 10, .8, '#aa151b'), FR: () => V('#0055a4 #fff #ef4135'), IT: () => V('#009246 #fff #ce2b37'),
    DE: () => H('#111 #d00 #ffce00'), GB: () => jack(30, 20), IE: () => V('#169b62 #fff #ff883e'), UA: () => H('#0057b7 #ffd700'), AT: () => H('#ed2939 #fff #ed2939'),
    GR: () => H('#0d5eaf #fff #0d5eaf #fff #0d5eaf #fff #0d5eaf #fff #0d5eaf') + R(0, 0, 11.1, 11.1, '#0d5eaf') + R(4.4, 0, 2.3, 11.1, '#fff') + R(0, 4.4, 11.1, 2.3, '#fff'),
    TR: () => bg('#e30a17') + moon(11, 10, 5, '#fff', '#e30a17') + star(17.6, 10, 2.5, '#fff', -Math.PI / 10), PT: () => V('#060 #f00', [2, 3]) + O(12, 10, 4, '#ff0') + shield(12, 10, .75, '#fff', '#f00'),
    AU: () => bg('#012169') + jack(15, 10) + star(7.5, 15, 2.4, '#fff') + star(23, 4, 1.5, '#fff') + star(23, 16, 1.5, '#fff') + star(19, 9, 1.5, '#fff') + star(27, 8, 1.5, '#fff'),
    US: () => H('#b22234 #fff #b22234 #fff #b22234 #fff #b22234 #fff #b22234 #fff #b22234 #fff #b22234') + R(0, 0, 13, 10.8, '#3c3b6e') + [1.8, 4.2, 6.6, 9].map((y, j) => [1.9, 4.2, 6.5, 8.8, 11.1].map(x => star(x + (j % 2 ? .3 : 0), y, .95, '#fff')).join('')).join(''),
    CA: () => V('#d80621 #fff #d80621', [1, 2, 1]) + P('M15 3.6l1.5 2.8 1.6-.8-.7 3.6 2-2 .5 1.3 2.4-.4-1 2.4 1 .6-4 3.2.4 1.3-3.3-.6v2.4h-.8v-2.4l-3.3.6.4-1.3-4-3.2 1-.6-1-2.4 2.4.4.5-1.3 2 2-.7-3.6 1.6.8z', '#d80621'),
    IN: () => H('#f93 #fff #138808') + O(15, 10, 2.5, 'none', ['#000080', .6]) + O(15, 10, .6, '#000080'), CH: () => bg('#d52b1e') + R(13, 4, 4, 12, '#fff') + R(9, 8, 12, 4, '#fff'), NL: () => H('#ae1c28 #fff #21468b'), BE: () => V('#111 #fae042 #ed2939'),
    DK: () => nord('#c60c30', '#fff'), NO: () => nord('#ba0c2f', '#fff', '#00205b'), SE: () => nord('#006aa7', '#fecc00'), FI: () => nord('#fff', '#003580'), IS: () => nord('#02529c', '#fff', '#dc1e35'),
    CZ: () => H('#fff #d7141a') + P('M0 0L15 10L0 20z', '#11457e'), SK: () => H('#fff #0b4ea2 #ee1c25') + shield(9, 10.6, 1.25, '#ee1c25', '#fff') + R(8.6, 7.4, .9, 5.6, '#fff') + R(7.3, 8.6, 3.5, .8, '#fff') + R(6.8, 10.3, 4.5, .8, '#fff'),
    HU: () => H('#ce2939 #fff #477050'), HR: () => H('#f00 #fff #171796') + shield(15, 9.6, 1.05, '#fff', '#f00') + [0, 1, 2, 3].map(j => [0, 1, 2, 3].map(i => ((i + j) % 2 ? '' : R(12 + i * 1.5, 6.2 + j * 1.5, 1.5, 1.5, '#f00'))).join('')).join(''),
    CN: () => bg('#ee1c25') + star(5, 5, 3, '#ff0') + star(10, 2, 1, '#ff0', .4) + star(12, 4, 1, '#ff0', .8) + star(12, 7, 1, '#ff0') + star(10, 9, 1, '#ff0', .4), JP: () => bg('#fff') + O(15, 10, 6, '#bc002d'),
    TH: () => H('#a51931 #f4f5f8 #2d2a4a #f4f5f8 #a51931', [1, 1, 2, 1, 1]), EG: () => H('#ce1126 #fff #111') + P('M15 7.4l2.6 1-.6 3.6h-4l-.6-3.6z', '#c09300'), KE: () => H('#111 #fff #b00 #fff #060', [6, 1, 6, 1, 6]) + `<ellipse cx="15" cy="10" rx="3" ry="6.2" fill="#b00" stroke="#111" stroke-width=".7"/><ellipse cx="15" cy="10" rx=".8" ry="2" fill="#fff"/>`,
    MA: () => bg('#c1272d') + star(15, 10.4, 5, '#006233') + star(15, 10.4, 2.9, '#c1272d'), MX: () => V('#006847 #fff #ce1126') + O(15, 10, 2.6, '#8a5a2b') + P('M12.2 11.4a3 3 0 0 0 5.6 0', 'none', ' stroke="#2f7d32" stroke-width="1"'), AR: () => H('#74acdf #fff #74acdf') + O(15, 10, 2, '#f6b40e'),
    BR: () => bg('#009b3a') + P('M15 2L27 10L15 18L3 10z', '#fedf00') + O(15, 10, 4.2, '#002776') + P('M11 9.2q4.4-.8 8 2', 'none', ' stroke="#fff" stroke-width=".8"'), LT: () => H('#fdb913 #006a44 #c1272d'), LV: () => H('#9e3039 #fff #9e3039', [2, 1, 2]), EE: () => H('#0072ce #111 #fff'),
    SI: () => H('#fff #005da4 #ed1c24') + shield(8, 6.7, .9, '#005da4', '#ed1c24') + P('M5.8 8.2l1.2-1.7.5.6.6-1.6.6 1.6.5-.6 1.1 1.7z', '#fff'), RO: () => V('#002b7f #fcd116 #ce1126'), BG: () => H('#fff #00966e #d62612'),
    CY: () => bg('#fff') + P('M8.5 9.6q2.5-2.6 6-2.4 4-.2 8-3-1.6 3.4-4.6 4.8-1 2.8-5.2 2.8-3.6 0-4.2-2.2z', '#d57800') + P('M10 14q4 2.4 5 2.6 1-.2 5-2.6-1.4 3-5 3.4-3.6-.4-5-3.4z', '#4e5b31'), ID: () => H('#f00 #fff'),
    KR: () => bg('#fff') + O(15, 10, 4.6, '#cd2e3a') + P('M10.4 10a4.6 4.6 0 0 0 9.2 0 2.3 2.3 0 0 0-4.6 0 2.3 2.3 0 0 1-4.6 0z', '#0047a0') + [[6, 4.5, -56], [24, 4.5, 56], [6, 15.5, 56], [24, 15.5, -56]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${R(-2.2, -1.7, 4.4, .8, '#111')}${R(-2.2, -.4, 4.4, .8, '#111')}${R(-2.2, .9, 4.4, .8, '#111')}</g>`).join(''),
    SA: () => bg('#006c35') + P('M8 6.2h14M8.6 8.4h12.8', 'none', ' stroke="#fff" stroke-width="1.3" stroke-dasharray="2.6 .7"') + P('M8.4 13.2h13.2M10 12.2v2', 'none', ' stroke="#fff" stroke-width=".8"'), TN: () => bg('#e70013') + O(15, 10, 5.2, '#fff') + moon(14.6, 10, 3.5, '#e70013', '#fff') + star(16.4, 10, 1.7, '#e70013', -Math.PI / 10),
    MG: () => bg('#fff') + R(10, 0, 20, 10, '#fc3d32') + R(10, 10, 20, 10, '#007e3a'), CU: () => H('#002a8f #fff #002a8f #fff #002a8f') + P('M0 0L16 10L0 20z', '#cf142b') + star(5.4, 10, 3, '#fff')
  };
  const sfFlag = c => (F[c] ? `<svg class="fl" viewBox="0 0 30 20" aria-hidden="true" focusable="false">${F[c]()}</svg>` : '');
  let ok = null;
  function native() {       // czy system rysuje kolorową flagę (Windows — nie, telefony i Mac — tak)
    if (ok !== null) return ok;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 28; const g = c.getContext('2d', { willReadFrequently: true });
      g.font = '22px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textBaseline = 'top'; g.fillText('\u{1F1EB}\u{1F1F7}', 0, 2);
      const d = g.getImageData(0, 0, 28, 28).data; ok = false;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 120 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 60) { ok = true; break; }
    } catch (e) { ok = true; }
    return ok;
  }
  const TABLE = '<svg class="fl ob" viewBox="0 0 30 26" aria-hidden="true" focusable="false"><path d="M5 9h3.4l-1 16H4.6zM25 9h-3.4l1 16h2.8z" fill="#8a5a33"/><path d="M8.2 11h13.6v3H8.2z" fill="#734823"/><rect x="1" y="4" width="28" height="6" rx="1.6" fill="#b9783f"/><rect x="1" y="4" width="28" height="2.4" rx="1.2" fill="#d49a5f"/></svg>';
  function sfClock(t) {
    const [h, m] = String(t).split(':').map(Number), hand = (a, l, w, c) => `<path d="M20 20L${(20 + l * Math.sin(a)).toFixed(2)} ${(20 - l * Math.cos(a)).toFixed(2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
    let d = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q = i % 3 ? 14.6 : 13.2; d += `M${(20 + 16 * Math.sin(a)).toFixed(2)} ${(20 - 16 * Math.cos(a)).toFixed(2)}L${(20 + q * Math.sin(a)).toFixed(2)} ${(20 - q * Math.cos(a)).toFixed(2)}`; }
    return `<svg class="clk" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="18.2" fill="#fff" stroke="#5b3f9e" stroke-width="2.6"/>${P(d, 'none', ' stroke="#8d86a3" stroke-width="1.5" stroke-linecap="round"')}${hand((h % 12 + m / 60) * Math.PI / 6, 8.6, 3, '#2b2140')}${hand(m * Math.PI / 30, 13.4, 2, '#d6336c')}${O(20, 20, 1.8, '#2b2140')}</svg>`;
  }
  const sfFlags = t => { const s = String(t).replace(/\u{1F7EB}/gu, TABLE); return native() ? s : s.replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, m => sfFlag([...m].map(z => String.fromCharCode(z.codePointAt(0) - 0x1F1E6 + 65)).join('')) || m); };
  const API = { sfFlag, sfFlags, sfClock, SF_FLAG_CODES: Object.keys(F) };
  Object.assign(root, API);
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
