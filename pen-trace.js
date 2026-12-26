/* ✍️ PO ŚLADZIE — pióro pokazuje literę, uczeń powtarza (tryb „Po śladzie” w app.html; wczytywany przy pierwszym wejściu).
   Litery = MyTracingFont.ttf (pismo Daniela) zapisane jako kreski: kolejność i kierunek pisania. Jednostki jak w kroju:
   wysokość „a” = 100, linia pisma y = 0, w górę ujemne. „!” po punkcie = ostry narożnik, „|” = oderwanie pióra.
   Znaki polskie: PLM (kreska / kropka / ogonek po literze); inne języki — znak ogólny nad literą (MARK).
   window.PenTrace = { can(słowo), create(host, {word, onDone, onProgress}) }. Rysunki, dźwięki i wyłączniki: NM.lib z app.html. */
window.PenTrace = (() => {
"use strict";
const F = {
  'a': [136, '68,-88 56,-97 40,-100 22,-92 10,-72 6,-50 10,-28 22,-9 40,-1 57,-7 68,-22 74,-45 74.5,-70 74.5,-101! 74.5,-65 74.5,-30 80,-10 96,-1 112,-8 126,-23 136,-39'],
  'b': [84, '6,-212 6,-120 6,-30 10,-10 26,-1 44,-6 56,-22 62,-50 60,-74 54,-95 44,-107! 57,-97 71,-97 87,-108'],
  'c': [82, '64,-88 54,-97 41,-100 22,-92 10,-72 6,-50 10,-28 22,-9 41,-1 58,-7 72,-20 82,-39'],
  'd': [139, '70,-88 58,-97 43,-100 24,-93 11,-73 6,-50 11,-27 24,-8 43,-1 59,-7 70,-22 75.5,-45 76,-80 76,-212! 76,-120 76,-30 81,-10 97,-1 113,-8 127,-23 138,-40'],
  'e': [86, '8,-40 24,-43 40,-54 52,-70 57,-85 54,-97 43,-100 26,-92 12,-72 6,-50 10,-28 22,-9 43,-1 62,-7 78,-20 87,-39'],
  'f': [74, '20,-81 36,-108 52,-138 68,-168 75,-192 70,-207 56,-213 43,-207 37,-192 36.500,-160 36.500,0 36.500,88|2,-42 16,-32 36,-29 58,-32 73,-40'],
  'g': [94, '66,-88 54,-97 38,-100 20,-92 10,-72 6,-50 10,-28 20,-9 37,-1 53,-6 65,-20 70.500,-45 71,-70 71,-100! 71,-40 71,70 67,90 53,97 39,90 34,74 40,54 56,22 75,-6 95,-40'],
  'h': [129, '6,-212 6,-100 6,-2! 6,-60 10,-80 22,-94 42,-100 58,-95 67,-80 69,-60 69,-25 74,-8 90,-1 106,-8 120,-22 130,-41'],
  'i': [101, '0,-38 38,-100! 38,-60 38,-30 43,-9 61,-1 78,-8 90,-20 99,-39|38,-143'],
  'j': [70, '0,-40 42,-101! 42,-30 42,70 38,90 25,97 12,90 7,74 12,54 28,22 48,-7 69,-38|42,-143'],
  'k': [85, '6,-212 6,-100 6,-2|52,-105 30,-79 7,-54! 21,-48 34,-36 44,-14 52,-3 60,-1 72,-10 85,-38'],
  'l': [74, '6,-212 6,-100 6,-30 11,-10 28,-1 46,-8 60,-21 73,-41'],
  'ł': [74, '6,-212 6,-100 6,-30 11,-10 28,-1 46,-8 60,-21 73,-41|-21,-213 33,-213'],
  'm': [206, '2,-43 26,-83 35,-96 43,-99 47,-92 48,-70 48,-2! 48,-60 52,-80 62,-95 78,-100 91,-94 96,-78 97,-55 97,-2! 97,-60 101,-80 110,-95 125,-100 137,-94 142,-78 143,-55 143,-25 148,-8 166,-1 182,-8 195,-22 206,-41'],
  'n': [164, '3,-44 26,-83 35,-96 43,-99 47,-92 48,-70 48,-2! 48,-60 52,-80 64,-95 82,-100 95,-94 100,-78 101,-55 101,-25 106,-8 124,-1 141,-8 154,-22 164,-41'],
  'o': [84, '40,-100 22,-93 10,-74 6,-50 10,-26 22,-7 40,-1 57,-7 68,-26 72,-50 68,-74 57,-93 40,-100'],
  'p': [159, '3,-43 22,-82 29,-94 35,-96 38.500,-88 39,-60 39,95! 39,-50 42,-78 54,-94 75,-100 89,-94 95,-78 96,-55 96,-25 101,-8 120,-1 136,-8 148,-22 159,-42'],
  'q': [94, '66,-88 54,-97 38,-100 20,-92 10,-72 6,-50 10,-28 20,-9 37,-1 53,-6 65,-20 70.500,-45 71,-70 71,-100! 71,0 71,95! 71,40 75,8 84,-18 95,-40'],
  'r': [113, '2,-43 18,-80 28,-95 37,-100 45,-95 48,-82 48,-60 48,-2! 48,-60 52,-80 62,-94 72,-97 82,-93 94,-92 112,-102'],
  's': [94, '3,-44 22,-70 43,-99! 58,-88 74,-68 82,-45 77,-20 66,-5 54,-1 40,-6 28,-22'],
  't': [74, '6,-212 6,-100 6,-30 11,-10 28,-1 46,-8 60,-22 73,-39|-21,-162 33,-162'],
  'u': [164, '3,-43 42,-101! 42,-60 42,-30 46,-8 64,-1 82,-6 96,-20 102,-42 102,-70 102,-100! 102,-60 102,-30 108,-9 124,-1 142,-8 154,-21 163,-39'],
  'v': [114, '2,-43 38,-101! 38,-60 38,-30 43,-9 58,-1 74,-7 86,-22 91,-48 89,-70 84,-89 74,-100! 86,-92 99,-92 113,-102'],
  'w': [160, '2,-42 38,-101! 38,-60 38,-30 41,-6 56,-1 72,-7 81,-22 83.500,-45 83.500,-100! 83.500,-45 86,-22 94,-5 106,-1 122,-7 133,-22 137,-48 135,-70 130,-90 119,-100! 131,-92 145,-92 159,-102'],
  'x': [124, '14,-71 24,-93 36,-100 48,-94 57,-74 69,-40 80,-12 92,-1 106,-8 124,-42|115,-103 104,-95 92,-93 77,-98 68,-92 61,-72 51,-42 40,-12 28,-1 14,-12 1,-40'],
  'y': [115, '3,-44 36,-101! 36,-60 36,-30 40,-7 58,-1 74,-6 88,-20 94,-42 94,-70 94,-100! 94,-30 94,70 89,90 76,97 62,90 57,74 63,54 80,22 98,-7 119,-37'],
  'z': [86, '-2,-84 12,-97 27,-100 44,-97 69,-100! 38,-52 2,-1! 18,-15 30,-14 42,-4 54,-1 68,-10 85,-36'],
  'A': [181, '5,-37 18,-12 36,-1 52,-10 66,-38 78,-80 98,-150 118,-215! 119,-60 119,-25 124,-9 144,-1 160,-8 182,-43|74,-63 119,-63'],
  'B': [154, '51,-212 51,-100 51,-30 47,-8 36,-1 22,-7 6,-26|7,-182 24,-203 51,-212 82,-208 104,-190 111,-168 103,-141 84,-121 68,-115 51,-115! 74,-115 101,-107 122,-88 131,-58 128,-28 115,-7 97,-1 78,-8 63,-18 51,-23'],
  'C': [94, '86,-178 70,-203 50,-213 29,-203 14,-172 7,-130 6,-100 8,-65 15,-35 30,-12 52,-1 74,-9 91,-39'],
  'D': [154, '63,-212 63,-100 63,-36 57,-16 45,-4 27,-1 10,-7 8,-21 16,-34 32,-36 46,-30 58,-17 72,-6 90,-1 108,-5 126,-25 139,-60 143,-105 137,-145 121,-180 95,-204 63,-213 35,-209 9,-189'],
  'E': [104, '83,-185 72,-206 53,-213 34,-206 18,-188 12,-160 18,-134 41,-111! 22,-97 8,-75 6,-50 14,-24 32,-6 52,-1 78,-9 104,-38'],
  'F': [121, '75,-212 75,-100 75,-25 71,-6 60,-1 48,-6 30,-23|14,-159 7,-172 7,-190 14,-206 32,-213 60,-213 115,-213|45,-105 105,-105'],
  'G': [123, '87,-180 74,-203 53,-213 32,-202 15,-170 7,-130 7,-85 14,-45 26,-15 46,-1 66,-12 80,-42 90,-75 94,-103! 94,-30 94,70 90,88 74,97 58,90 54,74 60,54 80,22 98,-6 121,-41'],
  'H': [180, '5,-198 18,-210 32,-212 44,-209 58,-212! 57,-100 57,-20 53,-4 44,-1 36,-6 36,-18 46,-39 70,-76 104,-136 134,-186 140,-203 131,-212 122,-207 121,-190 121,-60 121,-25 126,-8 144,-1 160,-8 181,-38'],
  'I': [79, '7,-198 20,-210 34,-212 46,-209 61,-212! 61,-100 61,-25 57,-7 43,-1 28,-7 6,-37'],
  'J': [84, '5,-200 18,-210 30,-212 42,-210 57,-212! 57,-60 57,70 52,90 37,97 23,90 18,76 24,54 42,24 62,-10 84,-46'],
  'K': [188, '5,-197 18,-209 30,-211 42,-209 57,-212! 57,-100 57,-20 52,-4 42,-1 28,-7 5,-34|156,-191 148,-207 137,-212 126,-205 100,-170 72,-132 57,-116! 74,-111 92,-99 108,-75 121,-44 133,-17 145,-3 155,-1 170,-10 189,-39'],
  'L': [123, '96,-186 85,-206 72,-213 58,-206 51,-190 50,-160 50,-60 50,-28 42,-8 26,-1 12,-5 7,-16 13,-27 30,-28 48,-20 66,-8 86,-1 104,-7 123,-39'],
  'Ł': [124, '95,-186 84,-206 71,-213 57,-206 50,-190 49,-160 49,-60 49,-28 41,-8 25,-1 12,-5 7,-16 13,-27 30,-28 47,-20 65,-8 85,-1 103,-7 122,-38|26,-101 72,-101'],
  'M': [248, '2,-38 18,-14 37,-1 52,-8 64,-34 90,-125 117,-215! 117,-60 117,-1! 150,-105 186,-215! 186,-60 186,-25 191,-8 208,-1 226,-8 248,-40'],
  'N': [154, '4,-36 18,-12 35,-1 46,-8 50,-25 50,-100 50,-212! 84,-108 117,0! 117,-100 117,-190 121,-206 132,-213 142,-208 150,-192'],
  'O': [126, '55,-213 36,-204 18,-173 8,-130 6,-107 8,-82 18,-40 36,-10 55,-1 75,-10 93,-40 103,-82 105,-107 103,-130 93,-173 75,-204 55,-213'],
  'P': [129, '51,-212 51,-100 51,-25 47,-6 36,-1 24,-7 5,-35|9,-186 26,-204 51,-212 80,-207 104,-188 113,-160 106,-132 88,-113 68,-107 51,-106'],
  'Q': [126, '55,-213 36,-204 18,-173 8,-130 6,-107 8,-82 18,-40 36,-10 55,-1 75,-10 93,-40 103,-82 105,-107 103,-130 93,-173 75,-204 55,-213|56,-48 72,-38 86,-16 100,-1 122,-12'],
  'R': [179, '50,-212 50,-100 50,-25 46,-5 34,-1 22,-6 7,-23|8,-184 26,-204 50,-212 78,-207 101,-189 110,-160 102,-133 84,-114 68,-107 50,-106! 73,-105 91,-83 103,-57 114,-26 126,-6 139,-1 155,-8 179,-42'],
  'S': [100, '72,-177 62,-204 43,-213 24,-203 10,-178 10,-152 24,-134 50,-113 72,-90 84,-62 83,-30 68,-8 46,-1 22,-10 2,-41'],
  'T': [121, '75,-212 75,-100 75,-25 71,-5 61,-1 48,-6 31,-22|14,-159 7,-173 7,-190 14,-206 32,-213 60,-213 115,-213'],
  'U': [194, '10,-188 24,-206 41,-213 51,-206 54,-190 54,-120 54,-30 59,-8 74,-1 90,-6 106,-20 120,-43 130,-70 131,-110 131,-212! 131,-100 131,-30 136,-9 152,-1 170,-8 191,-40'],
  'V': [165, '1,-176 14,-203 30,-213 42,-208 48,-192 62,-100 78,2! 96,-100 115,-213! 126,-202 142,-197 156,-203 165,-212'],
  'W': [245, '6,-176 20,-204 37,-213 48,-208 54,-190 68,-95 83,2! 101,-95 119,-213! 139,-100 158,2! 177,-95 195,-213! 206,-202 220,-197 234,-203 245,-212'],
  'X': [161, '1,-176 16,-204 32,-213 44,-206 55,-175 78,-98 104,-20 114,-5 125,-1 140,-9 159,-40|165,-212 156,-203 142,-197 126,-202 115,-213! 97,-155 78,-98 50,-16 42,-4 30,-1 16,-10 0,-42'],
  'Y': [156, '5,-184 22,-206 38,-213 49,-207 52,-190 52,-120 52,-30 57,-8 75,-1 91,-5 105,-20 120,-43 127,-70 128,-110 128,-212! 128,-60 128,70 123,90 110,97 96,90 90,74 96,52 114,18 132,-9 154,-41'],
  'Z': [131, '6,-178 14,-203 32,-213 52,-208 74,-200 94,-202 118,-213! 62,-104 8,-1! 22,-14 42,-19 62,-13 80,-3 96,-1 112,-9 130,-38'],
  '0': [126, '55,-213 36,-204 18,-173 8,-130 6,-107 8,-82 18,-40 36,-10 55,-1 75,-10 93,-40 103,-82 105,-107 103,-130 93,-173 75,-204 55,-213'],
  '1': [84, '8,-169 52,-213! 52,-100 52,-2'],
  '2': [124, '16,-187 32,-205 60,-213 88,-204 104,-180 105,-155 92,-126 56,-75 10,-4! 26,-9 42,-10 60,-6 80,-1 94,-4 107,-17'],
  '3': [126, '12,-188 30,-206 56,-213 84,-205 100,-185 100,-158 86,-136 62,-121! 86,-106 104,-78 106,-50 98,-22 80,-5 56,-1 30,-9 8,-38'],
  '4': [126, '54,-212 32,-140 9,-67! 102,-67|82,-112 82,-60 82,-2'],
  '5': [133, '11,-212 8,-170 6,-128! 24,-141 50,-146 78,-140 102,-115 113,-80 108,-42 90,-13 56,-1 28,-11 6,-33|11,-212 40,-205 70,-205 104,-212'],
  '6': [125, '95,-212 62,-206 36,-188 19,-158 9,-110 6,-65 14,-28 32,-7 55,-1 80,-9 99,-32 105,-65 98,-100 80,-121 56,-127 32,-118 8,-98'],
  '7': [119, '7,-198 20,-210 36,-212 58,-205 80,-200 104,-212! 68,-105 33,-2|38,-106 94,-106'],
  '8': [126, '56,-213 34,-206 18,-185 17,-160 30,-140 56,-127 84,-110 102,-82 104,-55 92,-24 76,-6 55,-1 34,-6 14,-28 6,-60 11,-90 28,-112 56,-127 82,-140 94,-160 93,-186 78,-206 56,-213'],
  '9': [126, '104,-158 95,-190 78,-206 55,-213 30,-204 12,-182 6,-150 13,-118 32,-94 57,-87 82,-96 99,-116 105,-150! 103,-100 94,-52 74,-20 48,-6 14,-1'],
  'ß': [90, '6,0 6,-90 8,-172 18,-203 38,-213 58,-204 64,-182 54,-158 42,-138 46,-120 66,-98 77,-66 70,-26 50,-2 28,-7'],
  '-': [98, '22,-50 77,-50'],
  "'": [56, '14,-212 6,-184'],
  '!': [42, '20,-212 20,-48|20,-6'],
  '?': [117, '32,-187 42,-206 62,-213 84,-202 96,-180 88,-160 62,-140 34,-118 20,-94 22,-70 38,-52 58,-47 82,-54 100,-76|59,-6'],
  '.': [52, '26,-6'],
  ',': [61, '36,-10 20,21'],
  ':': [51, '26,-94|26,-6'],
};
const PLM = { ć: '53,-155 26,-134', ń: '97,-154 71,-132.5', ó: '53,-155 26,-134', ś: '77,-154 51,-132.5', ź: '64,-156 39,-135', ż: '37,-143', Ć: '69,-246 44,-225', Ń: '104,-246 79,-225', Ó: '70,-247.5 44,-226', Ś: '69,-246 44,-225', Ź: '99,-248 74,-228', Ż: '68,-239', ą: '96,1 94,10 89,20 88,30 89,40 93,45 103,50 122,39', ę: '38,-1 38,10 36,20 35,30 36,40 39,45 47,50 68,41', Ą: '140,0 139,10 137,20 136,30 136,40 139,45 150,50 170,40', Ę: '49,2 46,10 42,20 41,30 42,40 45,45 55,50 75,40' };
const MID = { a: 38, c: 38, e: 32, i: 38, n: 60, o: 40, u: 72, y: 72, s: 52, z: 45 };   // środek litery bez łącznika — tam stoi znak nad literą
const MARK = {   // inne języki; c = środek, y = przesunięcie (wielkie litery −91)
  '\u0301': (c, y) => [[c + 13, y - 156], [c - 13, y - 134]], '\u0300': (c, y) => [[c - 13, y - 156], [c + 13, y - 134]],
  '\u0302': (c, y) => [[c - 17, y - 134], [c, y - 156, 1], [c + 17, y - 134]], '\u030c': (c, y) => [[c - 17, y - 156], [c, y - 134, 1], [c + 17, y - 156]],
  '\u0303': (c, y) => [[c - 22, y - 138], [c - 10, y - 151], [c + 8, y - 139], [c + 22, y - 152]],
  '\u030a': (c, y) => [[c, y - 158], [c - 11, y - 147], [c, y - 136], [c + 11, y - 147], [c, y - 158]],
  '\u0327': c => [[c + 2, 1], [c - 1, 11, 1], [c + 12, 19], [c + 7, 32], [c - 9, 33]]
};
const norm = w => String(w || '').normalize('NFC').replace(/[\u2018\u2019\u02bc`´]/g, "'").replace(/[\u2010-\u2015]/g, '-').replace(/\u2026/g, '...');
// gładka krzywa przez punkty (Catmull-Rom), potem równe odstępy co 2 jednostki
function curve(P) {
  if (P.length < 3) return P; const Q = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P[P.length - 1][0] - P[P.length - 2][0], 2 * P[P.length - 1][1] - P[P.length - 2][1]]], R = [P[0]];
  for (let i = 1; i < Q.length - 2; i++) {
    const p = Q.slice(i - 1, i + 3), t = [0]; for (let j = 0; j < 3; j++) t.push(t[j] + Math.sqrt(Math.max(1e-4, Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]))));
    for (let s = 1; s <= 12; s++) { const u = t[1] + (t[2] - t[1]) * s / 12, L = (a, b, ta, tb) => [((tb - u) * a[0] + (u - ta) * b[0]) / (tb - ta), ((tb - u) * a[1] + (u - ta) * b[1]) / (tb - ta)], a1 = L(p[0], p[1], t[0], t[1]), a2 = L(p[1], p[2], t[1], t[2]), a3 = L(p[2], p[3], t[2], t[3]); R.push(L(L(a1, a2, t[0], t[2]), L(a2, a3, t[1], t[3]), t[1], t[2])); }
  }
  return R;
}
function stroke(P) {
  let out = [], seg = []; P.forEach(p => { seg.push(p); if (p[2]) { out = out.concat(curve(seg)); seg = [p]; } }); if (seg.length > 1 || !out.length) out = out.concat(curve(seg)); if (out.length < 2) return out.map(p => ({ x: p[0], y: p[1] }));
  const R = [{ x: out[0][0], y: out[0][1] }]; let left = 2; for (let i = 1; i < out.length; i++) { let [ax, ay] = out[i - 1]; const [bx, by] = out[i]; let d = Math.hypot(bx - ax, by - ay); while (d >= left) { ax += (bx - ax) * left / d; ay += (by - ay) * left / d; d -= left; left = 2; R.push({ x: ax, y: ay }); } left -= d; }
  const e = out[out.length - 1], q = R[R.length - 1]; if (Math.hypot(e[0] - q.x, e[1] - q.y) > .6) R.push({ x: e[0], y: e[1] }); return R;
}
const parse = t => t.split('|').map(k => k.split(' ').map(p => { const c = p.endsWith('!'), [x, y] = p.replace('!', '').split(',').map(Number); return c ? [x, y, 1] : [x, y]; })), cache = {};
function glyph(ch) {
  if (ch in cache) return cache[ch]; let g = null, b = ch, marks = []; if (!F[ch]) { const d = [...ch.normalize('NFD')]; b = d[0]; marks = d.slice(1); }
  if (F[b]) {
    let P = parse(F[b][1]); const up = b !== b.toLowerCase(); let ok = true;
    if (PLM[ch]) P.push(...parse(PLM[ch])); else if (marks.length) { if (b === 'i' || b === 'j') P = P.filter(s => s.length > 1); const X = P[0].map(p => p[0]), c = MID[b] || (Math.min(...X) + Math.max(...X)) / 2, y = up ? -91 : 0; marks.forEach(m => { if (m === '\u0308') P.push([[c - 15, y - 145]], [[c + 15, y - 145]]); else if (MARK[m]) P.push(MARK[m](c, y)); else ok = false; }); }
    if (ok) g = { ch, w: F[b][0], s: P.map(stroke) };
  }
  return cache[ch] = g;
}
const glyphSvg = ch => { const g = glyph(ch), X = g.s.flat().map(p => p.x), a = Math.min(...X) - 12, b = Math.max(...X) + 12, low = /[a-ząćęłńóśźż]/.test(ch) && !/[bdfhkltł]/.test(ch), t = low ? (/[aceęąmnorsuvwxz]/.test(ch) ? -128 : -172) : -258, e = /[fgjpqyąęĄĘç]/.test(ch) ? 110 : 16; return '<svg viewBox="' + a + ' ' + t + ' ' + (b - a) + ' ' + (e - t) + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">' + g.s.map(s => '<path d="M' + s.filter((_, i) => i % 3 === 0 || i === s.length - 1).map(p => p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join('L') + (s.length === 1 ? 'h.1' : '') + '"/>').join('') + '</svg>'; };
const can = w => { const c = [...norm(w)].filter(x => /[\p{L}\p{N}]/u.test(x)); return c.length > 0 && c.every(x => glyph(x)); };
const seen = new Set();   // litery już pokazane w tej sesji — następnym razem od razu „Teraz Ty”
const UPY = 213, LOWY = 97;   // najwyższa i najniższa linia kroju

function create(host, o) {
  const { $, $$, h, an, wait, sleep, clamp, snd, ART, PI, rectOf, GSTAR, live } = NM.lib, id = NM.lib.RUN, pick = a => a[Math.random() * a.length | 0], word = norm(o.word);
  const box = h('<div class="tr"><div class="lcs" role="group" aria-label="Litery słówka"></div><div class="tr-p"><div class="drop"></div><div class="paper under"></div><div class="paper main"><canvas aria-label="Pole do pisania po śladzie"></canvas><div class="nm-stars" aria-hidden="true"></div></div><i class="sdot" aria-hidden="true"><b></b></i></div>'
  + '<div class="tr-o">' + ART.owl() + '<div class="ow-b" aria-live="polite"></div></div><div class="tools"><button type="button" class="btn shw">✒️ Pokaż literę</button><button type="button" class="btn ghost slw" aria-pressed="false">🐢 Powoli</button><button type="button" class="btn ghost agn">↺ Od nowa</button><button type="button" class="btn ghost nxt">Pomiń ▶</button></div></div>');
  host.append(box);
  const cv = $('canvas', box), cx = cv.getContext('2d'), hostP = $('.tr-p', box), pen = h(ART.pen()), dot = $('.sdot', box), chips = $('.lcs', box), bShow = $('.shw', box), bSlow = $('.slw', box), bNext = $('.nxt', box);
  hostP.append(pen); pen.classList.add('pw');
  let TOP = UPY + 5, SPAN = 320, W, H, D, u, fit, cam, low = 0, wordW, L, ci, si, s, cur, mode = 'off', slow = false, faults, shown, counted, tk = 0, lastSnd = 0;
  const C = n => getComputedStyle(box).getPropertyValue(n).trim();
  const tell = t => { const b = $('.tr-o .ow-b', box); if (b.textContent === t) return; b.textContent = t; an(b, [{ transform: 'scale(.94)', opacity: .3 }, { transform: 'none', opacity: 1 }], 200); };
  const X = x => W / 2 + (x - cam) * u, BY = () => (H - SPAN * u) / 2 + TOP * u + low, Y = y => BY() + y * u;
  const alive = k => k === tk && live(id);

  // ── pióro ──
  const penAt = (x, y, up, ms = 0) => { pen.style.transition = 'transform ' + ms + 'ms cubic-bezier(.4,0,.2,1)'; pen.classList.toggle('up', !!up); pen.style.transform = 'translate(' + (x - pen.clientWidth * .0286) + 'px,' + (y - pen.clientHeight * .971 - (up ? 9 : 0)) + 'px) rotate(' + (up ? 24 : 19) + 'deg)'; };
  const rest = ms => penAt(W - Math.min(150, W * .3), H - 16, true, ms === undefined ? 450 : ms);
  const frames = (ms, f) => new Promise(r => { const k = tk, t0 = performance.now(); const g = t => { if (!alive(k)) return r(false); const p = clamp((t - t0) / (ms || 1)); f(p); p < 1 ? requestAnimationFrame(g) : r(true); }; requestAnimationFrame(g); });

  // ── słowo i kamera ──
  function size() { W = cv.clientWidth; H = cv.clientHeight; if (!W) return false; D = Math.min(2.5, devicePixelRatio || 1); cv.width = W * D; cv.height = H * D; const top = (H - 14) / SPAN; fit = Math.min(top, (W - 44) / wordW); u = fit < .5 ? Math.min(top, .8) : fit; return true; }
  function setup() {
    tk++; let x = 0; L = []; [...word].forEach(ch => { const g = glyph(ch); if (!g) { x += /\s/.test(ch) ? 79 : 0; return; } L.push({ ...g, x, s: g.s.map(P => P.map(p => ({ x: p.x + x, y: p.y }))), ink: [], ok: false, miss: 0 }); x += g.w; }); L.forEach(l => l.turn = l.s.map(turns)); wordW = x;
    const Y0 = Math.min(...L.flatMap(l => l.s.flat().map(p => p.y))); TOP = Math.max(UPY, -Y0) + 6; SPAN = TOP + LOWY + 8; if (!size()) return; ci = si = s = faults = 0; cur = null; shown = null; mode = 'write'; low = 0; cam = camFor(0);
    $('.nm-stars', box).innerHTML = '';
    chips.innerHTML = ''; L.forEach((l, i) => { const b = h('<button type="button" class="lc" aria-label="Litera ' + l.ch.replace('"', '') + ': pokaż, jak napisać">' + glyphSvg(l.ch) + '<i></i></button>'); b.onclick = () => pickLetter(i); chips.append(b); });
    box.classList.remove('fin'); ui(); paint(); rest(0); prog();
  }
  const prog = () => { if (o.onProgress) o.onProgress(L.filter(l => l.ok).length / L.length); };
  // miejsca, w których kreska zawraca (np. dół laski w „b”)
  const turns = P => { const R = []; for (let i = 5; i < P.length - 5; i++) { const a = P[i - 4], b = P[i], c = P[i + 4], q = ((b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y)) / ((Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - b.x, c.y - b.y)) || 1); if (q < -.35 && (!R.length || i - R[R.length - 1] > 8)) R.push(i); } return R.concat(P.length - 1); };
  const camFor = i => { const half = W / 2 / u, m = 26; return wordW + m * 2 <= half * 2 ? wordW / 2 : clamp(L[i].x + Math.min(L[i].w, 110) / 2, half - m, wordW - half + m); };
  async function camTo(c, z, ms, o = 0) { const c0 = cam, u0 = u, l0 = low; if (Math.abs(c - c0) < .5 && Math.abs(z - u0) < .001 && l0 === o) return true; dot.hidden = true; if (!NM.lib.MOTION) ms = 1; return frames(ms, p => { const e = p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2; cam = c0 + (c - c0) * e; u = u0 + (z - u0) * e; low = l0 + (o - l0) * e; paint(); }); }
  function ui() {
    [...chips.children].forEach((b, i) => { b.classList.toggle('ok', L[i].ok); b.classList.toggle('on', mode !== 'done' && i === ci); b.setAttribute('aria-current', mode !== 'done' && i === ci); });
    const c = chips.children[ci]; if (c && chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: c.offsetLeft - chips.clientWidth / 2 + 24, behavior: NM.lib.MOTION ? 'smooth' : 'auto' });
    bShow.hidden = mode === 'done'; bShow.disabled = mode === 'show'; bShow.textContent = L[ci].miss || seen.has(L[ci].ch) ? '✒️ Pokaż jeszcze raz' : '✒️ Pokaż literę'; bNext.hidden = counted; bSlow.hidden = mode === 'done'; spot();
  }
  // zielona kropka: tu zaczyna się (albo dalej idzie) kreska
  function spot() { const on = mode === 'write' && !cur && L && !L[ci].ok; dot.hidden = !on; if (!on) return; const l = L[ci], p = l.s[si][s]; dot.style.transform = 'translate(' + X(p.x) + 'px,' + Y(p.y) + 'px)'; dot.firstChild.textContent = l.s.length > 1 && s === 0 ? si + 1 : ''; }

  // ── rysowanie ──
  const line = P => { P.forEach((p, i) => i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y)); if (P.length === 1) cx.lineTo(P[0].x + .1, P[0].y); };
  const inkW = (a, b) => 8.6 + 3.4 * clamp((b.y - a.y) / (Math.hypot(b.x - a.x, b.y - a.y) || 1), -.6, 1);
  function ink(P, col, al = 1) {
    cx.strokeStyle = cx.fillStyle = col; cx.globalAlpha = al; const n = P.length; if (!n) return;
    if (n < 3) { cx.beginPath(); cx.arc(P[n - 1].x, P[n - 1].y, 7.5, 0, 7); cx.fill(); cx.globalAlpha = 1; return; }
    if (al < 1) { cx.lineWidth = 11; cx.beginPath(); line(P); cx.stroke(); cx.globalAlpha = 1; return; }
    for (let i = 1; i < n; i++) { const a = P[i - 1], b = P[i], p = P[i - 2] || a; cx.lineWidth = b.w; cx.beginPath(); cx.moveTo((p.x + a.x) / 2, (p.y + a.y) / 2); cx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2); if (i === n - 1) cx.lineTo(b.x, b.y); cx.stroke(); }
  }
  let guide = 1, red = null, redA = 0;
  function paint() {
    if (!W) return; cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
    // siatka i cztery linie, jak w zeszycie
    cx.strokeStyle = C('--rule'); cx.lineWidth = 1; cx.globalAlpha = .55; const g = 62 * u, x0 = ((W / 2 - cam * u) % g + g) % g; cx.beginPath(); for (let x = x0 - g; x < W + g; x += g) { cx.moveTo(x, Y(-UPY)); cx.lineTo(x, Y(LOWY)); } cx.stroke(); cx.globalAlpha = 1;
    [[-UPY, 0], [-100, 1], [0, 2], [LOWY, 0]].forEach(([y, t]) => { cx.strokeStyle = C(t === 2 ? '--marg' : '--rule'); cx.lineWidth = t === 2 ? 2.2 : 1.6; cx.setLineDash(t === 1 ? [7, 6] : []); cx.beginPath(); cx.moveTo(0, Y(y)); cx.lineTo(W, Y(y)); cx.stroke(); }); cx.setLineDash([]);
    cx.setTransform(D * u, 0, 0, D * u, D * (W / 2 - cam * u), D * BY()); cx.lineCap = cx.lineJoin = 'round'; const lab = C('--lab'), pin = C('--pin');
    if (guide > 0) {
      cx.strokeStyle = lab; cx.globalAlpha = .17 * guide; cx.lineWidth = 14; cx.beginPath(); L.forEach((l, i) => { if (i !== ci && !l.ok) l.s.forEach(line); }); cx.stroke();
      const l = L[ci]; if (!l.ok) { cx.globalAlpha = .1 * guide; cx.lineWidth = 34; cx.beginPath(); l.s.forEach(line); cx.stroke(); cx.globalAlpha = .24 * guide; cx.lineWidth = 14; cx.beginPath(); l.s.forEach(line); cx.stroke(); }
      cx.globalAlpha = 1;
    }
    L.forEach((l, i) => l.ink.forEach(P => ink(P, pin, shown && i === ci ? .22 : 1)));
    if (mode === 'write' && guide > 0 && !L[ci].ok) { const P = L[ci].s[si]; if (P.length > 8) { cx.strokeStyle = lab; cx.globalAlpha = .85; cx.lineWidth = 2.4; cx.setLineDash([.1, 8]); cx.beginPath(); const e = L[ci].turn[si].find(t => t > s + 7) || P.length - 1; line(P.slice(s, e + 1)); cx.stroke(); cx.setLineDash([]); arrow(P, Math.min(e, s + 19), lab); cx.globalAlpha = 1; } }
    if (shown) shown.forEach(P => ink(P.p, lab, P.a));
    if (cur) ink(cur.p, cur.bad ? C('--red') : pin); if (red) ink(red, C('--red'), Math.min(.99, redA));
    spot();
  }
  function arrow(P, i, col) { const a = P[Math.max(0, i - 4)], b = P[i], t = Math.atan2(b.y - a.y, b.x - a.x); cx.save(); cx.translate(b.x, b.y); cx.rotate(t); cx.fillStyle = col; cx.strokeStyle = C('--pf'); cx.lineWidth = 2.5; cx.beginPath(); cx.moveTo(11, 0); cx.lineTo(-6, -9); cx.lineTo(-2, 0); cx.lineTo(-6, 9); cx.closePath(); cx.stroke(); cx.fill(); cx.restore(); }

  // ── wzorzec: jedna kreska piórem, wolniej na zakrętach ──
  function pace(P, v) { const T = [0]; for (let i = 1; i < P.length; i++) { const a = P[Math.max(0, i - 5)], b = P[i], c = P[Math.min(P.length - 1, i + 5)]; let t = Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x)); if (t > PI) t = 2 * PI - t; const e = Math.min(i, P.length - i) * 2; T.push(T[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y) / (v * Math.min(1, .4 + e / 40) / (1 + t * .9)) * 1000); } return T; }
  async function drawStroke(P, v, out) {
    const p0 = P[0]; dot.hidden = true; penAt(X(p0.x), Y(p0.y), true, 260); await sleep(270); return P.length < 8 ? (penAt(X(p0.x), Y(p0.y), false, 80), await sleep(110), out.push(...P.map(p => ({ ...p, w: 9 }))), paint(), snd.pen(), await sleep(140), true) : run();
    async function run() { penAt(X(p0.x), Y(p0.y), false, 90); await sleep(100); const T = pace(P, v), all = T[T.length - 1]; let i = 0; return frames(all, p => { const t = p * all; while (i < P.length && T[i] <= t) { out.push({ ...P[i], w: i ? inkW(P[i - 1], P[i]) : 9 }); i++; } const q = P[Math.max(0, i - 1)]; penAt(X(q.x), Y(q.y)); paint(); if (performance.now() - lastSnd > 95) { lastSnd = performance.now(); snd.pen(); } }); }
  }
  const speed = () => slow ? 105 : L[ci].miss ? 140 : 225;
  async function show(after) {
    if (mode === 'done' || !live(id)) return; const k = ++tk, l = L[ci]; mode = 'show'; cur = null; red = null; guide = 1; shown = []; seen.add(l.ch); ui(); paint(); if (!after) tell('Popatrz, jak pisze pióro.');
    if (!await camTo(camFor(ci), u, 420)) return;
    for (const P of l.s) { const o = { p: [], a: 1 }; shown.push(o); if (!await drawStroke(P, speed(), o.p) || !alive(k)) return; }
    await sleep(slow || l.miss ? 650 : 420); if (!alive(k)) return; rest(); if (!await frames(NM.lib.MOTION ? 380 : 1, p => { shown.forEach(o => o.a = .99 * (1 - p)); paint(); })) return;
    shown = null; mode = 'write'; ui(); paint(); tell(l.miss ? 'Teraz Ty, powoli. Zacznij od zielonej kropki.' : si || s ? 'Teraz Ty. Pisz dalej od zielonej kropki.' : 'Teraz Ty! Zacznij od zielonej kropki.');
  }
  const stopShow = () => { tk++; shown = null; mode = 'write'; ui(); paint(); };
  function pickLetter(i) { if (!live(id)) return; tk++; const l = L[i], back = mode === 'done'; cur = red = null; shown = null; if (back) { mode = 'write'; $('.nm-stars', box).innerHTML = ''; box.classList.remove('fin'); u = fit < .5 ? Math.min((H - 14) / SPAN, .8) : fit; low = 0; cam = camFor(i); guide = 1; } if (l.ok) { l.ok = false; l.ink = []; l.miss = 0; } if (i !== ci || back || !l.ink.length) { if (i !== ci) L[ci].ink = L[ci].ok ? L[ci].ink : []; ci = i; si = s = 0; } mode = 'write'; show(); }

  // ── pisanie ──
  const tol = () => clamp(25 / u, 19, 34) * (1 + .2 * Math.min(3, L[ci].miss)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function down(p) {
    if (mode === 'show') stopShow(); if (mode !== 'write' || red) return; const P = L[ci].s[si], t = tol(); let at = -1; for (let j = s; j <= Math.min(P.length - 1, s + (s ? 34 : 6)); j++) if (dist(P[j], p) <= t * 1.15) { at = j; break; }
    cur = { p: [{ ...p, w: 9 }], off: 0, len: 0, bad: at < 0 }; if (at >= 0) s = at; if (P.length < 8 && !cur.bad) cur.full = true; penAt(X(p.x), Y(p.y)); snd.pen(); paint();
  }
  function move(p) {
    if (!cur || mode !== 'write') return; const q = cur.p[cur.p.length - 1], d = dist(p, q); if (d * u < 2) return; const l = L[ci], P = l.s[si], t = tol();
    cur.p.push({ ...p, w: q.w + (clamp(12.5 - d * u * .3, 6.5, 12) - q.w) * .3 }); cur.len += d; penAt(X(p.x), Y(p.y)); if (performance.now() - lastSnd > 95) { lastSnd = performance.now(); snd.pen(); }
    if (cur.bad) { if (cur.len > 30) return fault('start'); return paint(); }
    if (P.length >= 8) { const lim = Math.min(P.length - 1, s + Math.ceil((d * 1.4 + 26) / 2)); let b = s, bc = 1e9; for (let j = s; j <= lim; j++) { const c = dist(P[j], p) + (j - s) * .24; if (c < bc) { bc = c; b = j; } } if (dist(P[b], p) <= t) { s = b; cur.off = 0; } else cur.off += d; if (s >= P.length - 1 - Math.min(9, P.length * .1)) cur.full = true; }
    if (cur.full) { if (cur.off > t * 1.2) return up(); } else if (cur.off > 24) { const a = cur.p[Math.max(0, cur.p.length - 6)], b = P[Math.min(P.length - 1, s + 6)], c = P[Math.max(0, Math.min(s, P.length - 7))]; return fault((p.x - a.x) * (b.x - c.x) + (p.y - a.y) * (b.y - c.y) < -.25 * Math.hypot(p.x - a.x, p.y - a.y) * Math.hypot(b.x - c.x, b.y - c.y) ? 'dir' : 'off'); }
    paint();
  }
  function up() {
    if (!cur) return; const c = cur; cur = null; const l = L[ci]; if (c.bad) { tell('Zacznij od zielonej kropki.'); an(dot.firstChild, [{ scale: 1 }, { scale: 1.7 }, { scale: 1 }], { duration: 420, fill: 'none' }); rest(); return paint(); }
    if (c.full) { l.ink.push(c.p); si++; s = 0; return si < l.s.length ? (tell(l.s[si].length < 8 ? 'Świetnie! Jeszcze kropka.' : 'Dobrze! Teraz kreska numer ' + (si + 1) + '.'), snd.tick(), rest(), paint()) : letterOk(); }
    if (c.len > 16) l.ink.push(c.p); tell('Pisz dalej od zielonej kropki.'); rest(); paint();
  }
  async function fault(kind) {
    const l = L[ci]; red = cur.p; redA = .99; cur = null; l.miss++; faults++; s = 0; l.ink.length = Math.min(l.ink.length, si); mode = 'busy'; const k = ++tk; snd.bad(); box.classList.add('oops'); ui(); paint();
    tell({ start: 'Zaczynamy od zielonej kropki. Zobacz jeszcze raz.', dir: 'Ta kreska idzie w drugą stronę. Zobacz jeszcze raz.', off: 'Ślad uciekł trochę w bok. Zobacz jeszcze raz.' }[kind]); rest(); await sleep(380); if (!alive(k)) return;
    await frames(NM.lib.MOTION ? 420 : 1, p => { redA = .99 * (1 - p); paint(); }); box.classList.remove('oops'); if (!alive(k)) { red = null; return; } red = null; show(true);
  }
  const PRAISE = ['Ładnie!', 'Świetnie!', 'Bardzo dobrze!', 'Pięknie!'];
  async function letterOk() {
    const l = L[ci]; l.ok = true; snd.good(); prog(); const b = chips.children[ci]; an(b, [{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.12)' }, { transform: 'none' }], { duration: 340, fill: 'none' });
    let n = L.findIndex((x, i) => i > ci && !x.ok); if (n < 0) n = L.findIndex(x => !x.ok); if (n < 0) return finish(); ci = n; si = s = 0; mode = 'busy'; const k = ++tk; ui(); rest(); tell(pick(PRAISE) + ' Teraz litera „' + L[n].ch + '”.');
    if (!await camTo(camFor(n), u, 460) || !alive(k)) return; if (!seen.has(L[n].ch)) { await sleep(NM.lib.MOTION ? 250 : 0); if (alive(k)) show(true); } else { mode = 'write'; ui(); paint(); }
  }
  async function finish() {
    mode = 'done'; const k = ++tk; dot.hidden = true; cur = null; ui(); penAt(W - 60, H + 6, true, 500); const z = Math.min(fit, (H - 54) / SPAN); chips.scrollTo({ left: 0, behavior: NM.lib.MOTION ? 'smooth' : 'auto' }); await camTo(wordW / 2, z, 600, (H - SPAN * z) / 2); if (!alive(k)) return; if (!await frames(NM.lib.MOTION ? 260 : 1, p => { guide = 1 - p; paint(); })) return; box.classList.add('fin');
    const n = !faults ? 3 : faults <= 2 ? 2 : 1; tell(['Brawo, całe słówko napisane!', 'Bardzo ładnie napisane słówko!', 'Pięknie! Każda litera od razu dobrze.'][n - 1]);
    for (let i = 0; i < n; i++) { const e = h('<span class="gs">' + GSTAR() + '</span>'); $('.nm-stars', box).append(e); an(e, [{ transform: 'scale(2.6) rotate(-50deg)', opacity: 0 }, { transform: 'scale(1) rotate(' + (i * 9 - 9) + 'deg)', opacity: 1 }], { duration: 230, easing: 'ease-in' }); await wait(230); if (!alive(k)) return; snd.pin(); } if (!counted) { counted = true; ui(); prog(); if (o.onDone) o.onDone({ faults, stars: n, letters: L.length }); } else snd.good();
  }

  // ── zdarzenia ──
  const pt = e => { const r = rectOf(cv); return { x: (e.clientX - r.left - W / 2) / u + cam, y: (e.clientY - r.top - BY()) / u }; };
  cv.onpointerdown = e => { if (e.button) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} down(pt(e)); };
  cv.onpointermove = e => { if (cur) (e.getCoalescedEvents ? [...e.getCoalescedEvents(), e] : [e]).forEach(x => cur && move(pt(x))); };
  cv.onpointerup = cv.onpointercancel = up;
  bShow.onclick = () => show(); bSlow.onclick = () => { slow = !slow; bSlow.setAttribute('aria-pressed', slow); snd.key(); if (mode === 'show' || mode === 'write') show(); };
  $('.agn', box).onclick = () => { setup(); snd.slide(); show(); };
  bNext.onclick = () => { if (o.onSkip) o.onSkip(); };
  const first = () => { const k = tk; setTimeout(() => { if (alive(k) && mode === 'write' && !cur) seen.has(L[0].ch) ? tell('Zacznij od zielonej kropki.') : show(); }, 550); };
  const ro = new ResizeObserver(() => { if (!live(id)) return ro.disconnect(); if (cv.clientWidth && Math.abs(cv.clientWidth - W) > 1) { if (!L || !W) { setup(); first(); return; } tk++; shown = red = cur = null; size(); low = 0; if (mode !== 'done') mode = 'write'; cam = mode === 'done' ? wordW / 2 : camFor(ci); if (mode === 'done') u = fit; ui(); paint(); rest(0); } }); setup(); first(); ro.observe(cv);
  return { redraw: () => L && paint(), destroy: () => { tk++; ro.disconnect(); }, end: () => { counted = true; ui(); }, state: () => ({ mode, ci, si, s, faults, miss: L.map(l => l.miss), ok: L.map(l => l.ok), u, fit, cam, W, H, by: BY(), L }) };
}
return { can, create, glyph };
})();
