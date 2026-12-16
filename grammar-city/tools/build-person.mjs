// 🧍 Postać gracza z modelu GLB bez szkieletu → lekki plik do gry (grammar-city/models/player-*.glb).
//   node grammar-city/tools/build-person.mjs <wejście.glb> <wyjście.glb>                    — postać gracza
//   node grammar-city/tools/build-person.mjs <wejście.glb> <wyjście.glb> --npc=kobieta      — mieszkaniec (NPC_SET niżej)
// Wejście: jedna siatka z osobnych części („Dziewczyna.glb” / „Chlopiec.glb” — ten sam układ części i UV),
// postać stoi prosto, twarzą w +Z, ręce lekko odsunięte. Co robi:
//  1. tekstura: usuwa zielone tło zdjęcia z boków (rękawy, dłonie, włosy, buty), 1024×1024 JPEG + maska 512×512 PNG
//     (R = bluza, G = spodnie, B = włosy; buty — po UV) do zmiany kolorów stroju w grze;
//  2. siatka: dwie wersje (LOD) — uproszczenie QEM po krawędziach (zostają oryginalne wierzchołki, szwy UV i brzegi);
//  3. szkielet: wagi 9 kości wg części i wysokości (body, la, lf, ra, rf, ll, lk, rl, rk) — te same stawy co makePerson;
//  4. zapis GLB: pozycje / normalne / UV skwantowane, stawy i jasności w extras. Czyta go makeRealPerson w game.js.
// Tekstury przetwarza Chrome bez okna (canvas) — bez dodatkowych pakietów npm.
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
const [, , IN, OUT, OPT] = process.argv;
// Mieszkańcy miasta (paczka NPC_4): ten sam układ części, ale wzorzyste ubrania — tekstura czyszczona tylko z zielonego tła.
//  bad: zakres odcienia tła na tułowiu, box: plamy pod pachami też w innym kolorze niż kurtka, top: odcień i nasycenie
//  barwionej części stroju, hair: po czym poznać włosy (dark = jasność, grey = brak koloru, blond = odcień)
const NPC_SET = { kobieta: { bad: [49, 178], top: [30, 48, .5, .68], hair: 'dark' }, mezczyzna: { bad: [24, 178], top: [335, 14, .25, .45], hair: 'grey' },
  dziewczyna: { bad: [22, 178], box: true, top: [338, 14, .5, .7], hair: 'blond' }, chlopiec: { bad: [80, 203], top: [204, 232, .5, .7], hair: 'dark', navy: true } };
const NPC = OPT && /^--npc=/.test(OPT) ? NPC_SET[OPT.slice(6)] : null;
if (OPT && !NPC) { console.error('--npc=' + Object.keys(NPC_SET).join(' | ')); process.exit(2); }
if (!IN || !OUT) { console.error('node build-person.mjs <wejście.glb> <wyjście.glb>'); process.exit(2); }
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const LODS = NPC ? [7000, 2200, 600] : [16000, 3200];   // trójkąty: z bliska / z daleka (w tłumie mniej)
// stawy w jednostkach modelu (m), strona +X; lustrzanie −X
let J = { hip: [0.083, 0.80, -0.004], knee: [0.110, 0.46, 0.006], sh: [0.132, 1.245, 0], el: [0.197, 1.02, 0.006] };
// części po UV [u0, v0, u1, v1]
const PARTS = { head: [0, 0, .345, .163], bun: [.346, 0, .475, .065], neck: [.346, .066, .53, .163], hood: [.535, 0, .94, .125], torso: [0, .165, .452, .472],
  hem: [.455, .165, .87, .258], slR: [.455, .262, .705, .515], slL: [.706, .262, .955, .515], haR: [0, .475, .146, .578], haL: [.147, .475, .294, .578],
  thR: [.295, .475, .371, .578], thL: [.372, .475, .45, .578], pants: [0, .58, .53, 1], shoR: [.535, .53, 1, .7045], shoL: [.535, .705, 1, .88] };

// ───────── wczytanie GLB ─────────
const b = fs.readFileSync(IN), jl = b.readUInt32LE(12), g = JSON.parse(b.toString('utf8', 20, 20 + jl)), bo = 20 + jl + 8;
const acc = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], o = b.byteOffset + bo + (v.byteOffset || 0) + (a.byteOffset || 0), n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
  const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new T(b.buffer.slice(o, o + a.count * n * T.BYTES_PER_ELEMENT)); };
const pr = g.meshes[0].primitives[0], P = acc(pr.attributes.POSITION), N = acc(pr.attributes.NORMAL), UV = acc(pr.attributes.TEXCOORD_0), IDX = Uint32Array.from(acc(pr.indices));
const iv = g.bufferViews[g.images[0].bufferView], IMG = b.subarray(bo + (iv.byteOffset || 0), bo + (iv.byteOffset || 0) + iv.byteLength), VN = P.length / 3;

// ───────── 1. tekstura i maska (Chrome) ─────────
function pageCode(R) {   // działa w przeglądarce
  const S = 2048, im = document.querySelector('img'), cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0, S, S);
  const D = c.getImageData(0, 0, S, S), d = D.data, M = new Uint8ClampedArray(S * S * 4); for (let i = 3; i < M.length; i += 4) M[i] = 255;
  const lum = (r, g, b) => .299 * r + .587 * g + .114 * b, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rc = k => { const r = R[k]; return [Math.round(r[0] * S), Math.round(r[1] * S), Math.round(r[2] * S), Math.round(r[3] * S)]; };
  const med = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
  const median = (ks, f) => { const a = [[], [], []]; for (const k of ks) { const [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { const i = 4 * (y * S + x), l = lum(d[i], d[i + 1], d[i + 2]); if (l < 14 || (f && !f(d[i], d[i + 1], d[i + 2], l))) continue; a[0].push(d[i]); a[1].push(d[i + 1]); a[2].push(d[i + 2]); } } return a.map(med); };
  const chroma = (r, g, b) => { const s = r + g + b + 1; return [r / s, g / s]; };
  const put = (i, t, l, tl, w) => { for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - w) + t[k] * l / tl * w; };
  // tkanina: piksele o innym odcieniu niż dominujący → dominujący odcień, jasność przyciągnięta do średniej
  const cloth = (ks, t, m, lo = .012, hi = .035) => { const tl = lum(...t), tc = chroma(...t); for (const k of ks) { const [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), l = lum(d[i], d[i + 1], d[i + 2]); M[i + m] = 255; if (l < 10) { if (l < 4) put(i, t, tl * .8, tl, 1); continue; }
    const q = chroma(d[i], d[i + 1], d[i + 2]), e = Math.hypot(q[0] - tc[0], q[1] - tc[1]), w = ss(lo, hi, e) * ss(10, 40, l); if (w > 0) put(i, t, tl * Math.pow(l / tl, l > tl ? .12 : .4), tl, w); } } };
  const hoodie = median(['torso', 'slR', 'slL']), pants = median(['pants']);
  cloth(['torso', 'slR', 'slL', 'hood'], hoodie, 0); cloth(['pants'], pants, 1, .018, .045);
  // szyja w otworze kaptura: skóra zostaje (nie barwimy jej jak bluzy)
  const red = (r, g, b, l) => (r - g) / (l + 1);
  const skin = median(['haR', 'haL'], (r, g, b, l) => l > 110 && red(r, g, b, l) > .2), sl = lum(...skin);
  // skóra = odcień bliższy dłoniom niż bluzie (pomarańczowa bluza też jest „ciepła”)
  const dC = (r, g, b, t) => Math.hypot(chroma(r, g, b)[0] - chroma(...t)[0], chroma(r, g, b)[1] - chroma(...t)[1]), skinish = (r, g, b, l) => l > 70 && r > b && dC(r, g, b, skin) < .07 && dC(r, g, b, skin) < dC(r, g, b, hoodie) * .6;
  c.drawImage(im, 0, 0, S, S); const O = c.getImageData(0, 0, S, S).data;
  { const [x0, y0, x1, y1] = rc('hood'), w = x1 - x0; for (let y = y0; y < y1; y++) for (let x = x0 + w * .36 | 0; x < x0 + w * .64; x++) { const i = 4 * (y * S + x), l = lum(O[i], O[i + 1], O[i + 2]); if (skinish(O[i], O[i + 1], O[i + 2], l)) { for (let k = 0; k < 3; k++) d[i + k] = O[i + k]; M[i] = 0; } } }
  // ściągacz bluzy + pas spodni: klasa wiersza z mediany
  { const [x0, y0, x1, y1] = rc('hem'), hl = lum(...hoodie), pl = lum(...pants), hc = chroma(...hoodie), pc = chroma(...pants);
    for (let y = y0; y < y1; y++) { const a = [[], [], []]; for (let x = x0; x < x1 - 8; x += 4) { const i = 4 * (y * S + x); if (lum(d[i], d[i + 1], d[i + 2]) > 8) for (let k = 0; k < 3; k++) a[k].push(d[i + k]); }
      const m = a[0].length ? a.map(med) : pants, q = chroma(...m), near = (r, g, b, cc, t, tl) => 6 * Math.hypot(chroma(r, g, b)[0] - cc[0], chroma(r, g, b)[1] - cc[1]) + Math.abs(lum(r, g, b) - tl) / 255;
      const H = near(...m, hc, hoodie, hl) < near(...m, pc, pants, pl), t = H ? hoodie : pants, tl = H ? hl : pl, tc = H ? hc : pc;
      for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), l = lum(d[i], d[i + 1], d[i + 2]); M[i + (H ? 0 : 1)] = 255; if (l < 4) { put(i, t, tl * .8, tl, 1); continue; } const e = chroma(d[i], d[i + 1], d[i + 2]); const w = ss(.022, .05, Math.hypot(e[0] - tc[0], e[1] - tc[1])); if (w) put(i, t, tl * Math.pow(l / tl, .45), tl, w); } } }
  // dłonie i kciuki: zielone tło → skóra
  for (const k of ['haR', 'haL', 'thR', 'thL']) { const [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), l = lum(d[i], d[i + 1], d[i + 2]); const w = l < 8 ? 1 : Math.max(1 - ss(.13, .22, red(d[i], d[i + 1], d[i + 2], l)), ss(.06, .12, (d[i + 2] - d[i + 1]) / (l + 1))); if (w > 0) put(i, skin, sl * Math.pow(Math.max(l, 60) / sl, .35), sl, w); } }
  const hs = i => { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), q = mx - mn; let h = 0; if (q) h = mx === r ? ((g - b) / q + 6) % 6 : mx === g ? (b - r) / q + 2 : (r - g) / q + 4; return [h * 60, mx ? q / mx : 0, lum(r, g, b)]; };
  const green = (k, t, a, e, s0) => { const tl = lum(...t), [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [h, s, l] = hs(i); if (l < 6 || h < a || h > e) continue; const w = ss(s0, s0 + .08, s) * ss(0, 8, Math.min(h - a, e - h)); if (w > 0) put(i, t, l, tl, w); } };
  // szyja: kaptur po bokach zostaje (barwi się razem z bluzą), zieleń → skóra
  { const [x0, y0, x1, y1] = rc('neck'); green('neck', skin, 52, 175, .12); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [, s, l] = hs(i), r = d[i], g = d[i + 1], b = d[i + 2]; if (l > 18 && dC(r, g, b, hoodie) < dC(r, g, b, skin) * .7) M[i] = 255 * ss(.1, .2, s); } }
  // buty: jasne — neutralna biel (bez tła), ciemne (nogawka) — odcień spodni
  for (const k of ['shoR', 'shoL']) { const pl = lum(...pants), [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [h, s, l] = hs(i); if (l < 4) continue; const w = ss(70, 120, l) * .85; d[i] = d[i] * (1 - w) + l * w; d[i + 1] = d[i + 1] * (1 - w) + l * w; d[i + 2] = d[i + 2] * (1 - w) + l * .985 * w; if (l < 90 && s > .1 && h > 60 && h < 185) put(i, pants, l, pl, 1 - ss(60, 90, l)); } }
  // głowa i kok: tylko resztki zieleni → kolor włosów; maska włosów wg jasności (twarz i uszy bez barwienia)
  const hair = median(['head'], (r, g, b, l) => l < 95 && l > 22 && red(r, g, b, l) > .14);
  for (const k of ['head', 'bun']) { green(k, hair, 44, 178, .08); const [x0, y0, x1, y1] = rc(k), w = x1 - x0, H = y1 - y0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [, s, l] = hs(i), u = (x - x0) / w, f = (y - y0) / H, side = Math.abs(u - .5); let m = 1;
    if (k === 'head') { m = (1 - ss(84, 116, l)) * ss(.86, 1.06, Math.hypot((u - .5) / .165, (f - .62) / .40)); if (side < .17 && f > .42) m = 0; m *= 1 - ss(.8, .9, f); if (side > .2 && side < .33 && f > .5 && f < .82) m *= 1 - ss(.18, .3, s) * ss(90, 120, l); }
    M[i + 2] = 255 * m; } }
  // poziome smugi na bluzie i spodniach: jasność wiersza wyrównana do szerokiej średniej
  for (const [k, S0] of [['torso', 90], ['slR', 70], ['slL', 70], ['pants', 110]]) { const [x0, y0, x1, y1] = rc(k), R0 = new Float64Array(y1 - y0); for (let y = y0; y < y1; y++) { const a = []; for (let x = x0 + 20; x < x1 - 20; x += 5) { const l = lum(d[4 * (y * S + x)], d[4 * (y * S + x) + 1], d[4 * (y * S + x) + 2]); if (l > 10) a.push(l); } R0[y - y0] = a.length > 20 ? med(a) : 0; }
    const av = (c, w) => { let s = 0, n = 0; for (let q = -w; q <= w; q++) { const v = R0[c + q]; if (v) { const g = Math.exp(-2 * q * q / w / w); s += v * g; n += g; } } return n ? s / n : 0; };
    for (let y = y0; y < y1; y++) { const a = av(y - y0, 4), b = av(y - y0, S0); if (!a || !b) continue; const edge = ss(0, 60, Math.min(y - y0, y1 - 1 - y)), q = 1 + (Math.min(1.35, Math.max(.75, b / a)) - 1) * .85 * edge; for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x); for (let z = 0; z < 3; z++) d[i + z] = Math.min(255, d[i + z] * q); } } }
  // średnia jasność (liniowo) części — odniesienie przy zmianie koloru
  const lin = v => Math.pow(v / 255, 2.2), ref = [0, 0, 0], cn = [0, 0, 0]; let sh = 0, sn = 0;
  for (let i = 0; i < d.length; i += 4 * 5) { const L = .2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]); for (let k = 0; k < 3; k++) if (M[i + k] > 200) { ref[k] += L; cn[k]++; } }
  for (const k of ['shoR', 'shoL']) { const [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) { sh += lin(d[4 * (y * S + x)]); sn++; } }
  c.putImageData(D, 0, 0);
  const out = (n, src, type, q) => { const o = document.createElement('canvas'); o.width = o.height = n; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, n, n); return o.toDataURL(type, q).split(',')[1]; };
  const mc = document.createElement('canvas'); mc.width = mc.height = S; mc.getContext('2d').putImageData(new ImageData(M, S, S), 0, 0);
  return { tex: out(2048, cv, 'image/jpeg', .80), mask: out(512, mc, 'image/png'), ref: [...ref.map((v, k) => +(v / cn[k]).toFixed(4)), +(sh / sn).toFixed(4)], hoodie, pants, skin, hair };
}
function pageNpc(R, C) {   // działa w przeglądarce — mieszkańcy
  const S = 2048, im = document.querySelector('img'), cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0, S, S);
  const D = c.getImageData(0, 0, S, S), d = D.data, M = new Uint8ClampedArray(S * S * 4); for (let i = 3; i < M.length; i += 4) M[i] = 255;
  const lum = (r, g, b) => .299 * r + .587 * g + .114 * b, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rc = k => { const r = R[k]; return [Math.round(r[0] * S), Math.round(r[1] * S), Math.round(r[2] * S), Math.round(r[3] * S)]; }, med = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
  const hs = i => { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), q = mx - mn; let h = 0; if (q) h = mx === r ? ((g - b) / q + 6) % 6 : mx === g ? (b - r) / q + 2 : (r - g) / q + 4; return [h * 60, mx ? q / mx : 0, lum(r, g, b)]; };
  const inH = (h, a, b) => a <= b ? h >= a && h <= b : h >= a || h <= b;
  const median = (ks, f) => { const a = [[], [], []]; for (const k of ks) { const [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { const i = 4 * (y * S + x), h = hs(i); if (h[2] < 14 || (f && !f(...h))) continue; for (let q = 0; q < 3; q++) a[q].push(d[i + q]); } } return a.map(med); };
  // rzeczywisty prostokąt części (bez czarnego marginesu)
  const tight = k => { let [x0, y0, x1, y1] = rc(k); const on = (x, y) => lum(d[4 * (y * S + x)], d[4 * (y * S + x) + 1], d[4 * (y * S + x) + 2]) > 6, col = x => { let n = 0; for (let y = y0; y < y1; y += 6) n += on(x, y); return n > (y1 - y0) / 30; }, row = y => { let n = 0; for (let x = x0; x < x1; x += 6) n += on(x, y); return n > (x1 - x0) / 30; };
    while (x0 < x1 - 9 && !col(x0)) x0++; while (x1 > x0 + 9 && !col(x1 - 1)) x1--; while (y0 < y1 - 9 && !row(y0)) y0++; while (y1 > y0 + 9 && !row(y1 - 1)) y1--; return [x0 + 1, y0 + 1, x1 - 1, y1 - 1]; };
  // wypełnienie plam: w wierszu odbicie materiału z obu stron plamy (zostaje krata / splot)
  const inpaint = (k, isBad, grow = 9) => { const [x0, y0, x1, y1] = tight(k), w = x1 - x0, h = y1 - y0; let B = new Uint8Array(w * h), n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 4 * ((y + y0) * S + x + x0); if (isBad(...hs(i), x / w, y / h, i)) { B[y * w + x] = 1; n++; } }
    for (let p = 0; p < 2; p++) { const G = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0, run = -99; x < w; x++) { if (B[y * w + x]) { run = x; for (let q = 1; q <= grow && x - q >= 0; q++) G[y * w + x - q] = 1; } if (x - run <= grow) G[y * w + x] = 1; } const V = new Uint8Array(G); for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (G[y * w + x]) for (let q = -4; q <= 4; q++) if (y + q >= 0 && y + q < h) V[(y + q) * w + x] = 1; if (!p) B = V; }
    const src = new Uint8ClampedArray(d), at = (x, y) => 4 * ((y + y0) * S + x + x0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w;) { if (!B[y * w + x]) { x++; continue; } let e = x; while (e < w && B[y * w + e]) e++; const L = x - 1, Rr = e, len = e - x;
      for (let q = x; q < e; q++) { const a = q - L, b = Rr - q; let lx = L - (a % 60), rx = Rr + (b % 60); while (lx >= 0 && B[y * w + lx]) lx++; if (lx > L) lx = L; while (rx < w && B[y * w + rx]) rx--; if (rx < Rr) rx = Rr; const lo = L >= 0, ro = Rr < w; if (!lo && !ro) { B[y * w + q] = 2; continue; }
        const t = !lo ? 1 : !ro ? 0 : ss(0, 1, a / (a + b)), i = at(q, y), li = at(Math.max(0, lx), y), ri = at(Math.min(w - 1, rx), y); for (let z = 0; z < 3; z++) d[i + z] = src[li + z] * (1 - t) + src[ri + z] * t; } x = e; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (B[y * w + x] === 2) { let q = 1; while (y + q < h && B[(y + q) * w + x] === 2) q++; const j = at(x, Math.min(h - 1, y + q)), i = at(x, y); for (let z = 0; z < 3; z++) d[i + z] = d[j + z]; }   // cały wiersz zły → z dołu
    return n / (w * h); };
  const put = (i, t, l, tl, w) => { for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - w) + t[k] * l / tl * w; };
  const [ba, bb] = C.bad, log = {};
  log.tułów = inpaint('torso', (h, s, l, u, v) => l > 12 && Math.abs(u - .5) > .13 && v < .88 && ((s > .1 && inH(h, ba, bb)) || (C.box && Math.min(Math.abs(u - .25), Math.abs(u - .75)) < .085 && v > .18 && !(inH(h, 340, 12) && s > .55))));
  log.rękawy = ['slR', 'slL'].map(k => inpaint(k, (h, s, l) => l > 12 && s > .13 && inH(h, Math.max(ba, 52), bb)));
  log.pas = inpaint('hem', (h, s, l) => l > 20 && s > .16 && inH(h, 55, 165));
  const chromaFix = (k, t, a, b, sMin) => { const tl = lum(...t), [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [h, s, l] = hs(i); if (l < 6 || !inH(h, a, b)) continue; const w = ss(sMin, sMin + .08, s) * ss(0, 8, Math.min(h - a, b - h)); if (w > 0) put(i, t, l, tl, w); } };
  const pants = median(['pants']); chromaFix('pants', pants, 56, 188, .05);
  const shoe = median(['shoR', 'shoL'], (h, s, l) => s > .12 && !inH(h, 55, 180)); for (const k of ['shoR', 'shoL']) chromaFix(k, shoe, 48, 180, .06);
  // dłonie: zielone tło → skóra
  const red = (r, g, l) => (r - g) / (l + 1), skin = median(['haR', 'haL'], (h, s, l) => l > 70 && s > .22 && inH(h, 350, 27)), sl = lum(...skin);
  for (const k of ['haR', 'haL', 'thR', 'thL']) { const [x0, y0, x1, y1] = rc(k), top = y0 + (y1 - y0) * .13; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [h, s, l] = hs(i); if (y < top && k[0] === 'h' && !(s > .12 && inH(h, 48, 180))) continue; const w = l < 8 ? 1 : 1 - ss(.10, .19, red(d[i], d[i + 1], l)); if (w > 0) put(i, skin, sl * Math.pow(Math.max(l, sl * .5) / sl, .35), sl, w); } }
  if (C.hair === 'blond') { const hm = median(['bun', 'head'], (h, s, l) => s > .25 && h > 27 && h < 44 && l > 60 && l < 170); for (const k of ['bun', 'head']) chromaFix(k, hm, 47, 178, .1); }
  // szyja / kołnierz: tylko wyraźna zieleń
  chromaFix('neck', skin, 60, 175, .14);
  // ── maska ──
  const [ha, hb, s0, s1] = C.top;
  for (const k of ['torso', 'slR', 'slL', 'hem', 'neck', 'pants', 'haR', 'haL']) { const [x0, y0, x1, y1] = rc(k), H = y1 - y0; for (let y = y0; y < y1; y++) { const v = (y - y0) / H; if (k === 'pants' && v > .16) break; if (k[0] === 'h' && k[1] === 'a' && v > .2) break; for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [h, s, l] = hs(i); if (l < 6) continue; let w = inH(h, ha, hb) ? ss(s0, s1, s) : 0; if (C.navy && (k === 'hem' || k === 'pants')) w *= ss(46, 60, l); if (k === 'neck' || k[0] === 'h' && k[1] === 'a') w *= ss(s1, s1 + .12, s); M[i] = 255 * w; } } }
  const pl = lum(...pants), ph = (() => { const [r, g, b] = pants, s = r + g + b + 1; return [r / s, g / s]; })();
  { const [x0, y0, x1, y1] = rc('pants'); for (let y = y0; y < y1; y++) { const v = (y - y0) / (y1 - y0); if (v > .965) break; for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x); M[i + 1] = Math.max(0, 255 - M[i] * (v < .16 ? 2 : 0)); if (v < .08) { const r = d[i], g = d[i + 1], b = d[i + 2], s = r + g + b + 1, l = lum(r, g, b); M[i + 1] *= 1 - ss(.035, .07, Math.hypot(r / s - ph[0], g / s - ph[1])); } } } }
  { const [x0, y0, x1, y1] = rc('hem'); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), r = d[i], g = d[i + 1], b = d[i + 2], s = r + g + b + 1, l = lum(r, g, b); M[i + 1] = 255 * (1 - ss(.03, .06, Math.hypot(r / s - ph[0], g / s - ph[1]))) * (1 - ss(pl + 45, pl + 80, l)) * (y - y0 > (y1 - y0) * .12 ? 1 : 0) * (1 - M[i] / 255); } }
  for (const k of ['head', 'bun']) { const [x0, y0, x1, y1] = rc(k), w = x1 - x0, H = y1 - y0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * S + x), [h, s, l] = hs(i), u = (x - x0) / w, f = (y - y0) / H; let m = 1;
    if (k === 'head') { const side = Math.abs(u - .5), face = Math.hypot((u - .5) / .165, (f - .62) / .40);
      if (C.hair === 'grey') { m = 1 - ss(.17, .3, s); if (side < .13 && f > .38 && f < .62) m = 0; if (f > .93) m = 0; }
      else { m = C.hair === 'blond' ? ss(24, 31, h) * ss(.2, .3, s) : 1 - ss(84, 116, l); m *= ss(.86, 1.06, face); if (side < .17 && f > .42) m = 0; m *= 1 - ss(.74, .84, f); }
      if (side > .2 && side < .33 && f > .5 && f < .82 && C.hair !== 'grey') m *= 1 - ss(.18, .3, s) * ss(90, 120, l); }
    M[i + 2] = 255 * m; } }
  const lin = v => Math.pow(v / 255, 2.2), ref = [0, 0, 0], cn = [0, 0, 0]; let sh = 0, sn = 0;
  for (let i = 0; i < d.length; i += 4 * 5) { const L = .2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]); for (let k = 0; k < 3; k++) if (M[i + k] > 170) { ref[k] += L; cn[k]++; } }
  for (const k of ['shoR', 'shoL']) { const [x0, y0, x1, y1] = rc(k); for (let y = y0; y < y1; y += 4) for (let x = x0; x < x1; x += 4) { const i = 4 * (y * S + x); sh += .2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]); sn++; } }
  c.putImageData(D, 0, 0);
  const out = (n, src, type, q) => { const o = document.createElement('canvas'); o.width = o.height = n; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, n, n); return o.toDataURL(type, q).split(',')[1]; };
  const mc = document.createElement('canvas'); mc.width = mc.height = S; mc.getContext('2d').putImageData(new ImageData(M, S, S), 0, 0);
  return { tex: out(1024, cv, 'image/jpeg', .84), mask: out(512, mc, 'image/png'), ref: [...ref.map((v, k) => +(v / (cn[k] || 1) || .1).toFixed(4)), +(sh / sn).toFixed(4)], hoodie: [JSON.stringify(log)], pants, skin, hair: cn };
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gc-person-')), page = path.join(tmp, 'p.html');
fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><img src="data:image/jpeg;base64,${IMG.toString('base64')}"><pre id="o"></pre><script>${NPC ? pageNpc : pageCode}
onerror=m=>{document.getElementById('o').textContent='@@'+JSON.stringify({err:String(m)})+'@@'};
onload=()=>{let r;try{r=${NPC ? 'pageNpc(' + JSON.stringify(PARTS) + ',' + JSON.stringify(NPC) + ')' : 'pageCode(' + JSON.stringify(PARTS) + ')'}}catch(e){r={err:String(e.stack||e)}}document.querySelector('img').remove();document.getElementById('o').textContent='@@'+JSON.stringify(r)+'@@'}</script>`);
const dom = execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + path.join(tmp, 'prof'), '--virtual-time-budget=60000', '--dump-dom', 'file:///' + page.replace(/\\/g, '/')], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const res = /<pre id="o">@@([\s\S]*?)@@<\/pre>/.exec(dom); if (!res) { console.error('Chrome nie zwrócił tekstury:', dom.length, dom.slice(-400)); process.exit(1); }
const T = JSON.parse(res[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* profil Chrome bywa jeszcze zajęty */ }
if (T.err) { console.error(T.err); process.exit(1); }
console.log('tekstura', (T.tex.length * .75 / 1024 | 0) + ' KB', 'maska', (T.mask.length * .75 / 1024 | 0) + ' KB', 'jasności', T.ref.join(' '), 'bluza', T.hoodie.join(), 'spodnie', T.pants.join(), 'skóra', T.skin.join(), 'włosy', T.hair.join());

// ───────── część wierzchołka ─────────
const partOf = i => { const u = UV[2 * i], v = UV[2 * i + 1]; for (const k in PARTS) { const r = PARTS[k]; if (u >= r[0] && u < r[2] && v >= r[1] && v < r[3]) return k; } return 'torso'; };
const PART = Array.from({ length: VN }, (_, i) => partOf(i));

// ───────── wygładzenie siatki ubrań (fale na brzegach spodni i bluzy) i łagodniejszy profil nosa ─────────
{ const key = new Map(), id = new Uint32Array(VN); let n = 0; for (let i = 0; i < VN; i++) { const k = Math.round(P[3 * i] * 1e5) + ',' + Math.round(P[3 * i + 1] * 1e5) + ',' + Math.round(P[3 * i + 2] * 1e5); let v = key.get(k); if (v == null) key.set(k, v = n++); id[i] = v; }
  const Q = new Float64Array(n * 3), on = new Uint8Array(n), nb = Array.from({ length: n }, () => new Set()), ec = new Map(); for (let i = 0; i < VN; i++) { for (let k = 0; k < 3; k++) Q[3 * id[i] + k] = P[3 * i + k]; if (/^(pants|torso|sl|hem|hood)/.test(PART[i])) on[id[i]] = 1; }
  for (let i = 0; i < IDX.length; i += 3) for (let k = 0; k < 3; k++) { const a = id[IDX[i + k]], c = id[IDX[i + (k + 1) % 3]]; if (a === c) continue; nb[a].add(c); nb[c].add(a); const K = Math.min(a, c) * n + Math.max(a, c); ec.set(K, (ec.get(K) || 0) + 1); }
  for (const [K, c] of ec) if (c === 1) { on[Math.floor(K / n)] = 0; on[K % n] = 0; }   // brzegi części bez zmian
  const NB = nb.map(s => [...s]), pass = f => { const D = new Float64Array(n * 3); for (let v = 0; v < n; v++) if (on[v] && NB[v].length) for (let k = 0; k < 3; k++) { let s = 0; for (const u of NB[v]) s += Q[3 * u + k]; D[3 * v + k] = f * (s / NB[v].length - Q[3 * v + k]); } for (let i = 0; i < D.length; i++) Q[i] += D[i]; };
  const IT = VN > 15000 ? 110 : 26; for (let i = 0; i < IT; i++) { pass(.5); pass(-.526); }
  // nos: wysunięcie ponad policzki (|x| ≈ 0,028) zmniejszone o 30%
  const hb = [9, -9]; for (let i = 0; i < VN; i++) if (PART[i] === 'head') { hb[0] = Math.min(hb[0], P[3 * i + 1]); hb[1] = Math.max(hb[1], P[3 * i + 1]); } const hs = hb[1] - hb[0], face = {}, hv = new Set(); for (let i = 0; i < VN; i++) if (PART[i] === 'head') hv.add(id[i]);
  for (const v of hv) { const ax = Math.abs(Q[3 * v]), y = Q[3 * v + 1]; if (Q[3 * v + 2] > .02 && ax > .022 && ax < .036) { const b = Math.round(y / .006); (face[b] = face[b] || []).push(Q[3 * v + 2]); } }
  const base = y => { let s = 0, m = 0; for (let b = -2; b <= 2; b++) { const a = face[Math.round(y / .006) + b]; if (a) { s += Math.max(...a); m++; } } return m ? s / m : 9; }, sm = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
  for (const v of hv) { const x = Math.abs(Q[3 * v]), y = Q[3 * v + 1], f = (y - hb[0]) / hs; if (Q[3 * v + 2] < .04 || x > .026 || f < .26 || f > .58) continue; const e = Q[3 * v + 2] - base(y); if (e > 0) Q[3 * v + 2] -= e * .3 * sm(.026, .016, x) * sm(.26, .31, f) * sm(.58, .52, f); }
  for (let i = 0; i < VN; i++) for (let k = 0; k < 3; k++) P[3 * i + k] = Q[3 * id[i] + k];
  const A = new Float64Array(n * 3); for (let i = 0; i < IDX.length; i += 3) { const [a, c, e] = [id[IDX[i]], id[IDX[i + 1]], id[IDX[i + 2]]], u = [0, 1, 2].map(k => Q[3 * c + k] - Q[3 * a + k]), w = [0, 1, 2].map(k => Q[3 * e + k] - Q[3 * a + k]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const v of [a, c, e]) for (let k = 0; k < 3; k++) A[3 * v + k] += m[k]; }
  for (let i = 0; i < VN; i++) if (on[id[i]] || hv.has(id[i])) { const v = id[i], l = Math.hypot(A[3 * v], A[3 * v + 1], A[3 * v + 2]) || 1; for (let k = 0; k < 3; k++) N[3 * i + k] = A[3 * v + k] / l; } }

// stawy mieszkańca z wymiarów części (proporcje jak u postaci gracza: pas spodni, rękaw, dłoń)
const box = (f, y0, y1) => { const b = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < VN; i++) if (f.includes(PART[i]) && P[3 * i] > -1e-4 && P[3 * i + 1] >= y0 && P[3 * i + 1] <= y1) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], P[3 * i + k]); b[k + 3] = Math.max(b[k + 3], P[3 * i + k]); } return b; };
const slice = (f, y) => { const b = box(f, y - .03, y + .03); return [(b[0] + b[3]) / 2, y, (b[2] + b[5]) / 2]; };
const waist = box(['pants'], -9, 9)[4], KY = waist / .847;   // KY — skala wysokości pasa względem postaci gracza
if (NPC) { const sl = ['slR', 'slL'], sh = slice(sl, box(sl, -9, 9)[4] - .043), hand = box(['haR', 'haL'], -9, 9)[4], el = slice(sl, sh[1] - .54 * (sh[1] - hand)), hip = slice(['pants'], waist * .945), knee = slice(['pants'], waist * .543);
  J = { hip, knee, sh: [sh[0], sh[1], 0], el }; for (const k in J) J[k] = J[k].map(x => +x.toFixed(4)); console.log('stawy', JSON.stringify(J)); }

// staw skokowy: środek buta, 60% wysokości cholewki
{ const b = box(['shoR', 'shoL'], -9, 9), c = slice(['pants'], waist * .17); J = { ...J, ankle: [+((b[0] + b[3]) / 2).toFixed(4), +(b[4] * .6).toFixed(4), +c[2].toFixed(4)], foot: [b[2], b[5]].map(v => +v.toFixed(4)) }; }

// ───────── 3. wagi: kości 0 body, 1 la, 2 lf, 3 ra, 4 rf (la = −X), 5 ll, 6 lk, 7 rl, 8 rk, 9 lt, 10 rt (stopy), 11 klatka piersiowa, 12 głowa ─────────
const KS = J.sh[1] / 1.245, headY = (() => { let y = 9; for (let i = 0; i < VN; i++) if (PART[i] === 'head') y = Math.min(y, P[3 * i + 1]); return y; })();
J.spine = [0, +(1.0 * KS).toFixed(4), -.012]; J.head = [0, +(headY - .015).toFixed(4), -.02];
const ss = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
function weights(i) {
  const x = P[3 * i], y = P[3 * i + 1], p = PART[i], R = x > 0, w = new Float64Array(13), up = R ? 3 : 1, leg = R ? 7 : 5;
  if (p === 'pants' || p === 'hem') {
    const yy = y / KY, t = p === 'hem' ? ss(.84, .75, yy) * .55 : ss(.835, .70, yy), side = ss(-.028, .028, x), k = p === 'hem' ? 0 : ss(.515, .405, yy);
    w[0] = 1 - t; w[7] += t * side * (1 - k); w[5] += t * (1 - side) * (1 - k); w[8] += t * side * k; w[6] += t * (1 - side) * k;
  } else if (p === 'shoR' || p === 'shoL') w[R ? 10 : 9] = 1;
  else if (p === 'haR' || p === 'haL' || p === 'thR' || p === 'thL') w[up + 1] = 1;
  else if (p === 'slR' || p === 'slL') {
    const ax = J.el[0] - J.sh[0], ay = J.el[1] - J.sh[1], L = Math.hypot(ax, ay), t = ((Math.abs(x) - J.sh[0]) * ax + (y - J.sh[1]) * ay) / L;   // odległość od barku wzdłuż ramienia
    const a = .3 + .7 * ss(-.05, .035, t), e = ss(L - .05, L + .05, t); w[0] = 1 - a; w[up] = a * (1 - e); w[up + 1] = a * e;
  } else w[0] = 1;
  // tułów: miednica → klatka piersiowa → głowa (barki obracają się przeciwnie do bioder, głowa patrzy przed siebie)
  const b = w[0], h = p === 'head' || p === 'bun' ? 1 : p === 'neck' ? ss(headY - .05, headY + .03, y) : 0, c = /^(sl|hood|neck)/.test(p) ? 1 : p === 'torso' ? ss(.91, 1.12, y / KS) : 0;
  w[0] = b * (1 - h) * (1 - c); w[11] = b * (1 - h) * c; w[12] = b * h;
  return w;
}

// ───────── 2. uproszczenie siatki (QEM, zwijanie do istniejącego wierzchołka) ─────────
const pid = new Uint32Array(VN); let PN = 0; { const m = new Map(); for (let i = 0; i < VN; i++) { const k = Math.round(P[3 * i] * 1e5) + ',' + Math.round(P[3 * i + 1] * 1e5) + ',' + Math.round(P[3 * i + 2] * 1e5); let v = m.get(k); if (v == null) m.set(k, v = PN++); pid[i] = v; } }
const PP = new Float64Array(PN * 3); for (let i = 0; i < VN; i++) for (let k = 0; k < 3; k++) PP[3 * pid[i] + k] = P[3 * i + k];
function simplify(target) {
  const T = []; for (let i = 0; i < IDX.length; i += 3) { const a = IDX[i], c = IDX[i + 1], e = IDX[i + 2]; if (pid[a] !== pid[c] && pid[c] !== pid[e] && pid[a] !== pid[e]) T.push([a, c, e]); }
  const alive = new Uint8Array(T.length).fill(1), VT = Array.from({ length: PN }, () => new Set()); T.forEach((t, i) => t.forEach(v => VT[pid[v]].add(i)));
  const pt = v => [PP[3 * v], PP[3 * v + 1], PP[3 * v + 2]], sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], crs = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], len = a => Math.hypot(...a);
  const Q = Array.from({ length: PN }, () => new Float64Array(10));
  const addQ = (v, n, d, w) => { const q = Q[v], [a, c, e] = n; q[0] += w * a * a; q[1] += w * a * c; q[2] += w * a * e; q[3] += w * a * d; q[4] += w * c * c; q[5] += w * c * e; q[6] += w * c * d; q[7] += w * e * e; q[8] += w * e * d; q[9] += w * d * d; };
  const ek = (a, c) => a < c ? a * PN + c : c * PN + a, E = new Map();
  T.forEach((t, i) => { const p = t.map(v => pid[v]), n = crs(sub(pt(p[1]), pt(p[0])), sub(pt(p[2]), pt(p[0]))), l = len(n) || 1e-12, u = n.map(x => x / l), d = -dot(u, pt(p[0]));
    const w = l * (PART[t[0]] === 'head' ? 9 : /^(ha|th|neck)/.test(PART[t[0]]) ? 3 : 1);   // twarz i dłonie — więcej szczegółów
    p.forEach(v => addQ(v, u, d, w)); for (let k = 0; k < 3; k++) { const a = p[k], c = p[(k + 1) % 3], K = ek(a, c); let e = E.get(K); if (!e) E.set(K, e = { n: 0, w: new Set(), u, l }); e.n++; e.w.add(Math.min(t[k], t[(k + 1) % 3]) + '_' + Math.max(t[k], t[(k + 1) % 3])); } });
  const seamV = new Uint8Array(PN);   // 1 = szew UV / brzeg
  for (const [K, e] of E) if (e.n === 1 || e.w.size > 1) { const a = Math.floor(K / PN), c = K % PN, dv = sub(pt(c), pt(a)), n = crs(dv, e.u), l = len(n) || 1e-12, u = n.map(x => x / l); for (const v of [a, c]) { addQ(v, u, -dot(u, pt(a)), 6 * dot(dv, dv)); seamV[v] = 1; } }
  const isSeam = (a, c) => { const s = new Set(); let n = 0; for (const t of VT[a]) if (VT[c].has(t)) { n++; const q = T[t]; s.add(q.filter(v => pid[v] === a || pid[v] === c).sort((x, y) => x - y).join('_')); } return n === 1 || s.size > 1; };
  const cost = (a, c) => { const q = Q[a], r = Q[c], [x, y, z] = pt(c), s = k => q[k] + r[k]; return Math.abs(s(0) * x * x + 2 * s(1) * x * y + 2 * s(2) * x * z + 2 * s(3) * x + s(4) * y * y + 2 * s(5) * y * z + 2 * s(6) * y + s(7) * z * z + 2 * s(8) * z + s(9)) + 1e-9 * dot(sub(pt(a), pt(c)), sub(pt(a), pt(c))); };
  // kopiec
  const H = []; const up = i => { while (i) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, down = i => { for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < H.length && H[c][0] < H[m][0]) m = c; if (m === i) return; [H[m], H[i]] = [H[i], H[m]]; i = m; } };
  const push = h => { H.push(h); up(H.length - 1); }, pop = () => { const h = H[0], l = H.pop(); if (H.length) { H[0] = l; down(0); } return h; };
  const ver = new Uint32Array(PN), dead = new Uint8Array(PN);
  const cand = (a, c) => { push([cost(a, c), a, c, ver[a], ver[c]]); push([cost(c, a), c, a, ver[c], ver[a]]); };
  for (const K of E.keys()) cand(Math.floor(K / PN), K % PN);
  let n = T.length;
  while (n > target && H.length) {
    const [, a, c, va, vc] = pop(); if (dead[a] || dead[c] || ver[a] !== va || ver[c] !== vc) continue;
    if (seamV[a] && !(seamV[c] && isSeam(a, c))) continue;
    const map = new Map(); let ok = true, shared = 0; const na = new Set(), nc = new Set();
    for (const t of VT[a]) { const q = T[t]; q.forEach(v => na.add(pid[v])); if (q.some(v => pid[v] === c)) { shared++; const wa = q.find(v => pid[v] === a), wc = q.find(v => pid[v] === c); if (map.has(wa) && map.get(wa) !== wc) ok = false; map.set(wa, wc); } }
    for (const t of VT[c]) T[t].forEach(v => nc.add(pid[v]));
    let common = 0; for (const v of na) if (v !== a && v !== c && nc.has(v)) common++;
    if (!ok || !shared || common !== shared) continue;
    for (const t of VT[a]) { const q = T[t]; if (q.some(v => pid[v] === c)) continue; const wa = q.find(v => pid[v] === a); if (!map.has(wa)) { ok = false; break; }
      const p = q.map(v => pt(pid[v])), r = q.map(v => pt(pid[v] === a ? c : pid[v])), n0 = crs(sub(p[1], p[0]), sub(p[2], p[0])), n1 = crs(sub(r[1], r[0]), sub(r[2], r[0])); if (dot(n0, n1) < .25 * len(n0) * len(n1) || len(n1) < 1e-10) { ok = false; break; } }
    if (!ok) continue;
    for (const t of [...VT[a]]) { const q = T[t]; if (q.some(v => pid[v] === c)) { alive[t] = 0; n--; q.forEach(v => VT[pid[v]].delete(t)); } else { const k = q.findIndex(v => pid[v] === a); q[k] = map.get(q[k]); VT[a].delete(t); VT[c].add(t); } }
    dead[a] = 1; for (let k = 0; k < 10; k++) Q[c][k] += Q[a][k]; ver[c]++;
    const nb = new Set(); for (const t of VT[c]) T[t].forEach(v => { if (pid[v] !== c) nb.add(pid[v]); }); for (const v of nb) cand(c, v);
  }
  return T.filter((_, i) => alive[i]);
}

// ───────── 4. zapis GLB ─────────
const chunks = [], views = [], accs = []; let off = 0;
const view = (buf, target) => { const pad = (4 - off % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } views.push(Object.assign({ buffer: 0, byteOffset: off, byteLength: buf.byteLength }, target ? { target } : {})); chunks.push(Buffer.from(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength)); off += buf.byteLength; return views.length - 1; };
const accr = (arr, componentType, type, count, extra) => { accs.push(Object.assign({ bufferView: view(arr, extra && extra.idx ? 34963 : 34962), componentType, type, count }, extra && extra.a)); return accs.length - 1; };
const SC = NPC ? 2 : 1.7;   // pozycje ±1 (int16 normalizowane) → metry: węzeł ma skalę SC (musi być większa niż wzrost)
if (P.some(v => Math.abs(v) >= SC)) { console.error('Postać wyższa niż SC — zwiększ SC'); process.exit(1); }
const meshes = [], nodes = [];
LODS.forEach((target, li) => {
  const T2 = simplify(target), map = new Map(), vs = [], ix = []; for (const t of T2) for (const v of t) { let k = map.get(v); if (k == null) { map.set(v, k = vs.length); vs.push(v); } ix.push(k); }
  const n = vs.length, p = new Int16Array(n * 4), nn = new Int8Array(n * 4), uv = new Uint16Array(n * 2), jo = new Uint8Array(n * 4), we = new Uint8Array(n * 4), mn = [9, 9, 9], mx = [-9, -9, -9];
  vs.forEach((v, i) => { for (let k = 0; k < 3; k++) { p[4 * i + k] = Math.round(P[3 * v + k] / SC * 32767); mn[k] = Math.min(mn[k], p[4 * i + k]); mx[k] = Math.max(mx[k], p[4 * i + k]); nn[4 * i + k] = Math.round(N[3 * v + k] * 127); }
    uv[2 * i] = Math.round(Math.min(1, Math.max(0, UV[2 * v])) * 65535); uv[2 * i + 1] = Math.round(Math.min(1, Math.max(0, UV[2 * v + 1])) * 65535);
    const w = [...weights(v)].map((x, k) => [x, k]).sort((a, c) => c[0] - a[0]).slice(0, 4), s = w.reduce((a, c) => a + c[0], 0); let left = 255; w.forEach(([x, k], q) => { const z = q === 3 ? 0 : Math.round(x / s * 255); jo[4 * i + q] = x > 0 ? k : 0; we[4 * i + q] = z; left -= z; }); we[4 * i] += left; });
  const I = n > 65535 ? new Uint32Array(ix) : new Uint16Array(ix);
  const vp = view(p, 34962), vn = view(nn, 34962); views[vp].byteStride = 8; views[vn].byteStride = 4;
  accs.push({ bufferView: vp, componentType: 5122, normalized: true, type: 'VEC3', count: n, min: mn, max: mx }); const ap = accs.length - 1;
  accs.push({ bufferView: vn, componentType: 5120, normalized: true, type: 'VEC3', count: n }); const an = accs.length - 1;
  const at = { POSITION: ap, NORMAL: an, TEXCOORD_0: accr(uv, 5123, 'VEC2', n, { a: { normalized: true } }), JOINTS_0: accr(jo, 5121, 'VEC4', n), WEIGHTS_0: accr(we, 5121, 'VEC4', n, { a: { normalized: true } }) };
  meshes.push({ name: 'siatka' + li, primitives: [{ attributes: at, indices: accr(I, n > 65535 ? 5125 : 5123, 'SCALAR', ix.length, { idx: true }), material: 0 }] });
  nodes.push({ name: 'lod' + li, mesh: li, scale: [SC, SC, SC] });
  console.log('LOD' + li, T2.length, 'trójkątów', n, 'wierzchołków');
});
const ti = view(Buffer.from(T.tex, 'base64')), mi = view(Buffer.from(T.mask, 'base64'));
// wymiary głowy (czapki, okulary): środek i promienie części „head”, czubek włosów bez koka
const hb = { mn: [9, 9, 9], mx: [-9, -9, -9] }; let top = 0, bun = 0; for (let i = 0; i < VN; i++) { if (PART[i] === 'head') for (let k = 0; k < 3; k++) { hb.mn[k] = Math.min(hb.mn[k], P[3 * i + k]); hb.mx[k] = Math.max(hb.mx[k], P[3 * i + k]); } if (PART[i] === 'bun') bun = 1; top = Math.max(top, P[3 * i + 1]); }
const eye = +(hb.mn[1] + .515 * (hb.mx[1] - hb.mn[1])).toFixed(4);
const extras = { person: 1, joints: J, eye, ref: T.ref, height: +top.toFixed(4), head: [...hb.mn, ...hb.mx].map(x => +x.toFixed(4)), bun, bunUV: PARTS.bun };
const json = { asset: { version: '2.0', generator: 'Sowie Fiszki build-person.mjs' }, scene: 0, scenes: [{ name: 'person', nodes: nodes.map((_, i) => i), extras }], nodes, meshes,
  materials: [{ name: 'person', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: .82 }, emissiveTexture: { index: 1 }, emissiveFactor: [0, 0, 0] }],
  textures: [{ source: 0, sampler: 0 }, { source: 1, sampler: 0 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
  images: [{ name: 'kolor', mimeType: 'image/jpeg', bufferView: ti }, { name: 'maska', mimeType: 'image/png', bufferView: mi }], accessors: accs, bufferViews: views, buffers: [{ byteLength: off }], extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'] };
let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
let bin = Buffer.concat(chunks); bin = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
const head = Buffer.alloc(12); head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
const ch = (l, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(l, 0); h.writeUInt32LE(t, 4); return h; };
fs.writeFileSync(OUT, Buffer.concat([head, ch(js.length, 0x4E4F534A), js, ch(bin.length, 0x004E4942), bin]));
console.log(OUT, (fs.statSync(OUT).size / 1024 | 0) + ' KB', JSON.stringify(extras.head), 'wysokość', extras.height);
