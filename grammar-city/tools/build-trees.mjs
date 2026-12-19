// 🌳 Drzewa z modelu GLB (4 pory roku) → lekkie pliki do gry: grammar-city/models/trees.bin + trees.png
//   node grammar-city/tools/build-trees.mjs <Drzewa.glb> <katalog wyjściowy> [--stats]
// Wejście: 4 siatki „Wiosna”, „Lato”, „Jesien”, „Zima” (kolory wierzchołków, bez tekstur) — to samo drzewo
// (wspólny szkielet: pień i gałęzie), różne liście: kwiaty, zielone liście, kolorowe liście, śnieg.
// Co robi (bez dodatkowych pakietów npm):
//  1. dzieli trójkąty na korę (brązowe) i resztę (liście, kwiaty, śnieg); kora — rury (pierścienie wierzchołków);
//  2. kora: każda rura budowana od nowa z mniejszą liczbą boków i pierścieni (3 poziomy szczegółów),
//     zimą śnieg z modelu „przyklejony” do kory jako kolor (biały od góry gałęzi);
//  3. liście: karty (2 trójkąty) z obrazkiem kępki liści — z bliska karta na każdą kępkę z modelu,
//     dalej większe karty z grup kępek i cienkich gałązek (k-średnie), skierowane na zewnątrz korony;
//     obrazki kart rysuje tu programowy rasteryzator (rzut prostokątny prawdziwych trójkątów modelu) → atlas PNG;
//  4. zapis: trees.bin (nagłówek JSON + dane binarne, karty w zwartej postaci — gra rozwija je w siatkę),
//     trees.png (atlas 1024×1024: ćwiartka na porę roku). Czyta je loadTrees w game.js.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const [, , IN, OUTDIR, OPT] = process.argv;
if (!IN || !OUTDIR) { console.error('node build-trees.mjs <Drzewa.glb> <katalog wyjściowy> [--stats]'); process.exit(2); }
const STATS = OPT === '--stats';
const SEASONS = [['Wiosna', 'spring'], ['Lato', 'summer'], ['Jesien', 'autumn'], ['Zima', 'winter']];
// poziomy szczegółów: kora (min. promień gałęzi, liczba boków, tolerancja prostowania osi) i karty liści
//  minR: cieńsze gałęzie nie są rurami (z bliska — pomijane pod liśćmi, zimą rurki; dalej — w obrazkach kart),
//  sides: boki rury dla promienia < 3 cm / < 8 cm / < 15 cm / grubszej, tol: dopuszczalne odchylenie osi przy usuwaniu pierścieni,
//  cards: ile kart liści (z bliska — po jednej na kępkę z modelu, jeśli kępek jest mniej), reps: ile różnych obrazków kart
const LOD = [
  { minR: 0.0125, winterMinR: 0, sides: [3, 5, 7, 12], tol: 0.012, cards: 2700, reps: 9, cell: 128 },   // z bliska
  { minR: 0.022, sides: [3, 4, 5, 7], tol: 0.04, cards: 150, reps: 12, cell: 64 },                     // średnio
  { minR: 0.05, sides: [3, 3, 4, 5], tol: 0.12, cards: 42, reps: 12, cell: 64 },                       // z daleka
  { minR: 0.1, sides: [3, 3, 3, 4], tol: 0.3, cards: 14, reuse: 2 },                                   // bardzo daleko (obrazki kart z LOD2)
];
const sidesFor = (L, r) => L.sides[r < 0.03 ? 0 : r < 0.08 ? 1 : r < 0.15 ? 2 : 3];
let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// ───────── wczytanie GLB ─────────
const buf = fs.readFileSync(IN), jl = buf.readUInt32LE(12), G = JSON.parse(buf.toString('utf8', 20, 20 + jl)), bo = 20 + jl + 8;
const acc = i => { const a = G.accessors[i], v = G.bufferViews[a.bufferView], o = bo + (v.byteOffset || 0) + (a.byteOffset || 0), n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType]; if (v.byteStride && v.byteStride !== n * T.BYTES_PER_ELEMENT) throw new Error('przeplatane bufory — nieobsługiwane');
  const out = new T(n * a.count); out.set(new T(buf.buffer.slice(buf.byteOffset + o, buf.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT)));
  if (T !== Float32Array && a.normalized) { const f = new Float32Array(out.length), m = T === Uint8Array ? 255 : 65535; for (let i = 0; i < out.length; i++) f[i] = out[i] / m; return f; }
  return out; };
const MESH = {};
for (const [name, id] of SEASONS) {
  const mi = G.meshes.findIndex(m => m.name === name); if (mi < 0) { console.error('Brak siatki „' + name + '”'); process.exit(1); }
  const node = G.nodes.find(n => n.mesh === mi), p = G.meshes[mi].primitives[0];
  const P = acc(p.attributes.POSITION), C = acc(p.attributes.COLOR_0), cn = G.accessors[p.attributes.COLOR_0].type === 'VEC4' ? 4 : 3;
  // węzły leżą obok siebie (translation) — drzewo w środku układu, pień w (0, 0, 0)
  if (node && node.scale) for (let i = 0; i < P.length; i++) P[i] *= node.scale[i % 3];
  const Cl = new Float32Array(P.length); for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 3; k++) Cl[3 * i + k] = C[cn * i + k];
  MESH[id] = { P, C: Cl, I: acc(p.indices) };
}

// ───────── pomocnicze ─────────
const V3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; } };
const pt = (P, v) => [P[3 * v], P[3 * v + 1], P[3 * v + 2]];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// kora: brązowa, ciemna (r ≥ g ≥ b, g/r i b/r w typowych proporcjach)
const isBark = (r, g, b) => r >= g && g >= b && r < 0.4 && g / (r + 1e-6) > 0.4 && g / (r + 1e-6) < 0.85 && b / (r + 1e-6) > 0.25;
// zgrzanie wierzchołków po pozycji
function weld(P) { const m = new Map(), w = new Int32Array(P.length / 3); for (let i = 0; i < w.length; i++) { const k = Math.round(P[3 * i] * 1e6) + "," + Math.round(P[3 * i + 1] * 1e6) + "," + Math.round(P[3 * i + 2] * 1e6); let v = m.get(k); if (v == null) m.set(k, v = m.size); w[i] = v; } return { w, n: m.size }; }
// składowe spójne listy trójkątów (indeksy trójkątów) po zgrzanych wierzchołkach
function components(I, tris, W) {
  const par = new Map(), f = x => { let r = x; while (par.get(r) !== r) r = par.get(r); while (par.get(x) !== r) { const n = par.get(x); par.set(x, r); x = n; } return r; };
  for (const t of tris) for (let k = 0; k < 3; k++) { const v = W.w[I[3 * t + k]]; if (!par.has(v)) par.set(v, v); }
  for (const t of tris) { const a = f(W.w[I[3 * t]]); for (let k = 1; k < 3; k++) { const b = f(W.w[I[3 * t + k]]); if (b !== a) par.set(b, a); } }
  const out = new Map(); for (const t of tris) { const r = f(W.w[I[3 * t]]); (out.get(r) || out.set(r, []).get(r)).push(t); }
  return [...out.values()];
}
const triArea = (P, I, t) => V3.len(V3.cross(V3.sub(pt(P, I[3 * t + 1]), pt(P, I[3 * t])), V3.sub(pt(P, I[3 * t + 2]), pt(P, I[3 * t])))) / 2;
function triColor(C, I, t) { const c = [0, 0, 0]; for (let k = 0; k < 3; k++) for (let a = 0; a < 3; a++) c[a] += C[3 * I[3 * t + k] + a] / 3; return c; }
// PCA (macierz kowariancji 3×3, wartości własne — metoda Jacobiego)
function eig3(m) {
  const a = [[m[0], m[1], m[2]], [m[1], m[3], m[4]], [m[2], m[4], m[5]]], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 30; it++) {
    let p = 0, q = 1; if (Math.abs(a[0][2]) > Math.abs(a[p][q])) { p = 0; q = 2; } if (Math.abs(a[1][2]) > Math.abs(a[p][q])) { p = 1; q = 2; }
    if (Math.abs(a[p][q]) < 1e-14) break;
    const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
    for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
  }
  return [0, 1, 2].map(i => ({ val: a[i][i], vec: [v[0][i], v[1][i], v[2][i]] })).sort((x, y) => y.val - x.val);
}
function pca(pts, wts) {
  let W = 0; const c = [0, 0, 0]; pts.forEach((p, i) => { const w = wts ? wts[i] : 1; W += w; for (let k = 0; k < 3; k++) c[k] += p[k] * w; }); for (let k = 0; k < 3; k++) c[k] /= W || 1;
  const m = [0, 0, 0, 0, 0, 0]; pts.forEach((p, i) => { const w = wts ? wts[i] : 1, d = V3.sub(p, c); m[0] += w * d[0] * d[0]; m[1] += w * d[0] * d[1]; m[2] += w * d[0] * d[2]; m[3] += w * d[1] * d[1]; m[4] += w * d[1] * d[2]; m[5] += w * d[2] * d[2]; });
  return { c, e: eig3(m.map(x => x / (W || 1))) };
}

// ───────── 1. podział: kora / liście ─────────
for (const id in MESH) {
  const M = MESH[id], nt = M.I.length / 3; M.W = weld(M.P); M.bark = []; M.fine = [];
  for (let t = 0; t < nt; t++) { const c = triColor(M.C, M.I, t); (isBark(c[0], c[1], c[2]) ? M.bark : M.fine).push(t); }
}
const REF = MESH.summer;
for (const id in MESH) { const M = MESH[id]; let s = 0; for (const t of M.bark) for (let k = 0; k < 3; k++) s += M.P[3 * M.I[3 * t + k] + 1]; console.log(id, 'kora', M.bark.length, 'reszta', M.fine.length, 'Σy kory', s.toFixed(1)); }

// ───────── 2. kora: rury (pierścienie) ─────────
// Rura: jeden otwarty brzeg (pierścień S wierzchołków) → kolejne pierścienie = odległość w grafie od brzegu.
function tubeOf(M, tris) {
  const W = M.W.w, P = M.P, C = M.C, I = M.I;
  const nb = new Map(), ec = new Map(), rep = new Map();   // sąsiedzi, licznik krawędzi, wierzchołek z pliku dla zgrzanego
  for (const t of tris) for (let k = 0; k < 3; k++) { const a = W[I[3 * t + k]], b = W[I[3 * t + (k + 1) % 3]]; rep.set(a, I[3 * t + k]);
    (nb.get(a) || nb.set(a, new Set()).get(a)).add(b); (nb.get(b) || nb.set(b, new Set()).get(b)).add(a); const K = a < b ? a + '_' + b : b + '_' + a; ec.set(K, (ec.get(K) || 0) + 1); }
  const bnd = new Set(); for (const [K, n] of ec) if (n === 1) K.split('_').forEach(x => bnd.add(+x));
  if (!bnd.size) return null;
  // pierścienie: BFS od brzegu (tylko jeden brzeg — gałąź otwarta u nasady)
  const dist = new Map(); let q = [...bnd]; q.forEach(v => dist.set(v, 0));
  for (let d = 1; q.length; d++) { const nq = []; for (const v of q) for (const u of nb.get(v)) if (!dist.has(u)) { dist.set(u, d); nq.push(u); } q = nq; }
  const rings = []; for (const [v, d] of dist) (rings[d] || (rings[d] = [])).push(v);
  const S = rings[0].length; if (S < 3 || rings.some(r => !r || r.length !== S)) return null;
  // kolejność wierzchołków w pierścieniu: po kącie wokół osi
  const cen = rings.map(r => { const c = [0, 0, 0]; r.forEach(v => { const p = pt(P, rep.get(v)); for (let k = 0; k < 3; k++) c[k] += p[k] / S; }); return c; });
  const R = rings.length; if (R < 2) return null;
  const tan = cen.map((c, k) => V3.norm(V3.sub(cen[Math.min(R - 1, k + 1)], cen[Math.max(0, k - 1)])));
  // rama przenoszona wzdłuż osi (bez skręcania)
  let N = V3.norm(V3.cross(tan[0], Math.abs(tan[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  const fr = tan.map(T => { N = V3.norm(V3.sub(N, V3.mul(T, V3.dot(N, T)))); return [N, V3.cross(T, N)]; });
  const prof = rings.map((r, k) => r.map(v => { const p = pt(P, rep.get(v)), d = V3.sub(p, cen[k]), [n, b] = fr[k]; return { a: Math.atan2(V3.dot(d, b), V3.dot(d, n)), r: V3.len(V3.sub(d, V3.mul(tan[k], V3.dot(d, tan[k])))), c: [C[3 * rep.get(v)], C[3 * rep.get(v) + 1], C[3 * rep.get(v) + 2]] }; }).sort((x, y) => x.a - y.a));
  const rad = prof.map(r => r.reduce((s, x) => s + x.r, 0) / S);
  const capped = tris.length === (R - 1) * 2 * S + (S - 2);
  if (!capped && tris.length !== (R - 1) * 2 * S) return null;
  return { S, R, cen, tan, fr, prof, rad, capped, maxR: Math.max(...rad) };
}
const tubes = [];
for (const c of components(REF.I, REF.bark, REF.W)) { const t = tubeOf(REF, c); if (!t) { console.error('Kora: część, która nie jest rurą (' + c.length + ' trójkątów)'); process.exit(1); } t.tris = c; tubes.push(t); }
{ const hist = {}; tubes.forEach(t => { const k = t.S + 'b×' + t.R + 'p'; hist[k] = (hist[k] || 0) + 1; }); console.log('rury', tubes.length, JSON.stringify(hist)); }

// korona (elipsoida z liści latem): normalne kart „na zewnątrz korony”, przyciemnienie w głębi korony
const CROWN = (() => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const t of REF.fine) for (let k = 0; k < 3; k++) { const p = pt(REF.P, REF.I[3 * t + k]); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); } }
  return { c: lo.map((x, a) => (x + hi[a]) / 2), r: lo.map((x, a) => (hi[a] - x) / 2) }; })();
const radial = p => V3.norm([0, 1, 2].map(a => (p[a] - CROWN.c[a]) / CROWN.r[a] ** 2));
const qOf = p => Math.hypot(...[0, 1, 2].map(a => (p[a] - CROWN.c[a]) / CROWN.r[a]));
const leafAO = p => (0.74 + 0.26 * ss(0.2, 0.95, qOf(p))) * (0.88 + 0.12 * ss(-0.8, 0.5, (p[1] - CROWN.c[1]) / CROWN.r[1]));
const woodAO = p => 0.68 + 0.32 * ss(0.25, 1.0, qOf(p));
console.log('korona', JSON.stringify(CROWN));

// śnieg zimą: grudki z modelu → biały kolor kory od góry gałęzi
const SNOW = MESH.winter.fine.length ? (() => {
  const M = MESH.winter, lumps = components(M.I, M.fine, M.W).map(ts => { const vs = []; ts.forEach(t => { for (let k = 0; k < 3; k++) vs.push(pt(M.P, M.I[3 * t + k])); });
    const c = V3.mul(vs.reduce((s, p) => V3.add(s, p), [0, 0, 0]), 1 / vs.length); return { c, r: Math.max(...vs.map(p => V3.len(V3.sub(p, c)))) }; });
  const col = [0, 0, 0]; M.fine.forEach(t => { const c = triColor(M.C, M.I, t); for (let a = 0; a < 3; a++) col[a] += c[a] / M.fine.length; });
  const H = 0.12, grid = new Map(), key = (x, y, z) => Math.floor(x / H) + ',' + Math.floor(y / H) + ',' + Math.floor(z / H);
  lumps.forEach(l => { const k = key(...l.c); (grid.get(k) || grid.set(k, []).get(k)).push(l); });
  const prox = p => {   // 0..1: jak blisko grudki śniegu z modelu
    let w = 0; const [i, j, k] = [Math.floor(p[0] / H), Math.floor(p[1] / H), Math.floor(p[2] / H)];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const l of grid.get((i + a) + ',' + (j + b) + ',' + (k + c)) || []) w = Math.max(w, 1 - ss(l.r * 0.7, l.r + 0.035, V3.len(V3.sub(p, l.c))));
    return w; };
  // gałązki: śnieg dookoła (od spodu trochę mniej); grubsze gałęzie — tylko z wierzchu
  return { col, prox, amount: (p, n, thin) => Math.min(1, prox(p) * 1.25) * (thin ? 0.78 + 0.22 * ss(-0.9, 0.1, n[1]) : ss(-0.25, 0.45, n[1])) };   // gałązki: śnieg dookoła (od spodu trochę mniej); grubsze gałęzie — tylko z wierzchu
})() : null;

// ───────── 3. kora — nowe rury (3 poziomy szczegółów) ─────────
// pierścienie zostawiane metodą Douglasa–Peuckera (oś + promień), boki — po kącie z profilu modelu (kształt i kolory)
function keepRings(t, tol) {
  const keep = new Set([0, t.R - 1]);
  const rec = (i, j) => { if (j - i < 2) return; let best = -1, bd = tol;
    for (let k = i + 1; k < j; k++) { const f = (k - i) / (j - i), a = t.cen[i], b = t.cen[j], ab = V3.sub(b, a), ap = V3.sub(t.cen[k], a), l2 = V3.dot(ab, ab) || 1e-12;
      const d = V3.len(V3.sub(ap, V3.mul(ab, clamp(V3.dot(ap, ab) / l2, 0, 1)))) + Math.abs(t.rad[k] - (t.rad[i] + (t.rad[j] - t.rad[i]) * f)); if (d > bd) { bd = d; best = k; } }
    if (best > 0) { keep.add(best); rec(i, best); rec(best, j); } };
  rec(0, t.R - 1); return [...keep].sort((a, b) => a - b);
}
function profAt(pr, phi) {   // promień i kolor profilu pierścienia pod kątem phi (interpolacja po obwodzie)
  const n = pr.length; let j = pr.findIndex(x => x.a >= phi); if (j < 0) j = n; const a = pr[(j - 1 + n) % n], b = pr[j % n];
  let da = b.a - a.a; if (da <= 0) da += Math.PI * 2; let f = phi - a.a; if (f < 0) f += Math.PI * 2; f = clamp(f / da, 0, 1);
  return { r: a.r + (b.r - a.r) * f, c: [0, 1, 2].map(k => a.c[k] + (b.c[k] - a.c[k]) * f) };
}
function woodGeo(L, minR, winter) {
  const pos = [], nrm = [], col = [], idx = [];
  for (const t of tubes) {
    if (t.maxR < minR) continue;
    const sd = sidesFor(L, t.maxR), rings = keepRings(t, t.maxR < 0.0125 ? Math.max(L.tol, 0.035) : L.tol), base = pos.length / 3;
    const snowR = t.cen.map((c, k) => winter && SNOW && t.maxR < 0.03 ? Math.max(SNOW.prox(V3.add(c, [0, t.rad[k] + 0.01, 0])), SNOW.prox(c)) : 0);
    for (const k of rings) {
      const [N, B] = t.fr[k];
      for (let j = 0; j < sd; j++) {
        const phi = -Math.PI + (j + 0.5) / sd * Math.PI * 2, d = V3.add(V3.mul(N, Math.cos(phi)), V3.mul(B, Math.sin(phi))), q = profAt(t.prof[k], phi);
        // na ostatnim pierścieniu gałązki zwężają się do zera (koniec gałęzi zamiast ściętej rury)
        // zimą gałązki grubsze o warstwę śniegu (inaczej z kilku metrów ich nie widać)
        // zimą cienkie gałęzie grubsze o warstwę śniegu z modelu (~2 cm; same gałązki mają 3–5 mm i z kilku metrów ich nie widać)
        const r = q.r * (k === t.R - 1 && t.maxR < 0.03 ? (winter ? 0.6 : 0.35) : 1) + (winter && t.maxR < 0.03 ? 0.017 * snowR[k] : 0), p = V3.add(t.cen[k], V3.mul(d, r));
        let c = V3.mul(q.c, woodAO(p));
        if (winter && SNOW) { const w = SNOW.amount(V3.add(p, V3.mul(d, 0.01)), d, t.maxR < 0.03); c = c.map((x, a) => x + (SNOW.col[a] * 0.92 - x) * w); }
        pos.push(...p); nrm.push(...d); col.push(...c);
      }
    }
    for (let s = 0; s + 1 < rings.length; s++) for (let j = 0; j < sd; j++) {
      const a = base + s * sd + j, b = base + s * sd + (j + 1) % sd, c = a + sd, d = b + sd;
      idx.push(a, b, d, a, d, c);
    }
    if (t.capped && t.rad[t.R - 1] > 0.015) { const e = base + (rings.length - 1) * sd; for (let j = 1; j + 1 < sd; j++) idx.push(e, e + j, e + j + 1); }
  }
  return { pos, nrm, col, idx };
}

// ───────── 4. liście — elementy i grupy ─────────
// element = kępka liści / kwiat / grudka śniegu (składowa spójna) albo cienka gałąź (rura cieńsza niż minR poziomu)
function elemOf(M, tris, kind) {
  const pts = [], w = []; let area = 0; const col = [0, 0, 0], c = [0, 0, 0];
  for (const t of tris) { const a = triArea(M.P, M.I, t) + 1e-9, tc = triColor(M.C, M.I, t); area += a; for (let k = 0; k < 3; k++) { col[k] += tc[k] * a; const p = pt(M.P, M.I[3 * t + k]); pts.push(p); w.push(a / 3); for (let q = 0; q < 3; q++) c[q] += p[q] * a / 3; } }
  return { M, tris, kind, pts, w, area, col: col.map(x => x / area), c: c.map(x => x / area) };
}
const FINE = {}; for (const id in MESH) FINE[id] = components(MESH[id].I, MESH[id].fine, MESH[id].W).map(ts => elemOf(MESH[id], ts, 'leaf'));
const TWIGEL = tubes.map(t => Object.assign(elemOf(REF, t.tris, 'wood'), { maxR: t.maxR }));
for (const id in FINE) console.log(id, 'elementów liści', FINE[id].length);
function kmeans(els, K) {
  if (els.length <= K) return els.map(e => [e]);
  const C = [els[Math.floor(rnd() * els.length)].c], d2 = els.map(e => Infinity);
  while (C.length < K) { let s = 0; els.forEach((e, i) => { const c = C[C.length - 1], d = (e.c[0] - c[0]) ** 2 + (e.c[1] - c[1]) ** 2 + (e.c[2] - c[2]) ** 2; d2[i] = Math.min(d2[i], d); s += d2[i] * e.area; });
    let r = rnd() * s; let pick = els.length - 1; for (let i = 0; i < els.length; i++) { r -= d2[i] * els[i].area; if (r <= 0) { pick = i; break; } } C.push(els[pick].c.slice()); }
  let as = new Int32Array(els.length);
  for (let it = 0; it < 12; it++) {
    els.forEach((e, i) => { let b = 0, bd = Infinity; C.forEach((c, k) => { const d = (e.c[0] - c[0]) ** 2 + (e.c[1] - c[1]) ** 2 + (e.c[2] - c[2]) ** 2; if (d < bd) { bd = d; b = k; } }); as[i] = b; });
    const S = C.map(() => [0, 0, 0, 0]); els.forEach((e, i) => { const s = S[as[i]]; for (let q = 0; q < 3; q++) s[q] += e.c[q] * e.area; s[3] += e.area; });
    S.forEach((s, k) => { if (s[3]) C[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const out = C.map(() => []); els.forEach((e, i) => out[as[i]].push(e)); return out.filter(g => g.length);
}
// grupa → karta: rama (u, v w płaszczyźnie karty, n na zewnątrz), wymiary, średni kolor
function clumpOf(els, radialFrame) {
  const pts = [], w = []; let area = 0; const col = [0, 0, 0];
  for (const e of els) { e.pts.forEach((p, i) => { pts.push(p); w.push(e.w[i]); }); area += e.area; for (let k = 0; k < 3; k++) col[k] += e.col[k] * e.area; }
  const { c, e } = pca(pts, w); let n, u;
  if (radialFrame) { n = radial(c); u = V3.norm(V3.cross(Math.abs(n[1]) > 0.94 ? [0, 0, 1] : [0, 1, 0], n)); }
  else { n = e[2].vec; if (V3.dot(n, radial(c)) < 0) n = V3.mul(n, -1); u = V3.norm(V3.sub(e[0].vec, V3.mul(n, V3.dot(e[0].vec, n)))); }
  const v = V3.cross(n, u); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of pts) { const d = V3.sub(p, c), x = V3.dot(d, u), y = V3.dot(d, v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cc = V3.add(c, V3.add(V3.mul(u, (x0 + x1) / 2), V3.mul(v, (y0 + y1) / 2)));
  return { els, c: cc, n, u, v, a: (x1 - x0) / 2 * 1.03 + 0.004, b: (y1 - y0) / 2 * 1.03 + 0.004, col: col.map(x => x / area), area };
}

// ───────── 5. obrazki kart: rasteryzacja trójkątów modelu (rzut prostokątny wzdłuż normalnej karty) ─────────
function rasterCell(cl, w, h, SS = 4) {
  const W = w * SS, H = h * SS, rgb = new Float32Array(W * H * 3), dep = new Float32Array(W * H).fill(-1e9), hit = new Uint8Array(W * H);
  for (const e of cl.els) for (const t of e.tris) {
    const M = e.M, P = [0, 1, 2].map(k => pt(M.P, M.I[3 * t + k])), Cc = [0, 1, 2].map(k => [M.C[3 * M.I[3 * t + k]], M.C[3 * M.I[3 * t + k] + 1], M.C[3 * M.I[3 * t + k] + 2]]);
    const nt = V3.norm(V3.cross(V3.sub(P[1], P[0]), V3.sub(P[2], P[0]))), sh = 0.7 + 0.3 * Math.abs(V3.dot(nt, cl.n));
    const S = P.map(p => { const d = V3.sub(p, cl.c); return [(V3.dot(d, cl.u) / cl.a * 0.5 + 0.5) * W, (0.5 - V3.dot(d, cl.v) / cl.b * 0.5) * H, V3.dot(d, cl.n)]; });
    const area = (S[1][0] - S[0][0]) * (S[2][1] - S[0][1]) - (S[2][0] - S[0][0]) * (S[1][1] - S[0][1]); if (Math.abs(area) < 1e-9) continue;
    const xa = Math.max(0, Math.floor(Math.min(S[0][0], S[1][0], S[2][0]))), xb = Math.min(W - 1, Math.ceil(Math.max(S[0][0], S[1][0], S[2][0])));
    const ya = Math.max(0, Math.floor(Math.min(S[0][1], S[1][1], S[2][1]))), yb = Math.min(H - 1, Math.ceil(Math.max(S[0][1], S[1][1], S[2][1])));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((S[1][0] - px) * (S[2][1] - py) - (S[2][0] - px) * (S[1][1] - py)) / area, w1 = ((S[2][0] - px) * (S[0][1] - py) - (S[0][0] - px) * (S[2][1] - py)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * S[0][2] + w1 * S[1][2] + w2 * S[2][2], i = y * W + x; if (z <= dep[i]) continue;
      dep[i] = z; hit[i] = 1; for (let k = 0; k < 3; k++) rgb[3 * i + k] = (w0 * Cc[0][k] + w1 * Cc[1][k] + w2 * Cc[2][k]) * sh;
    }
  }
  const out = { rgb: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let n = 0; const s = [0, 0, 0];
    for (let b = 0; b < SS; b++) for (let a = 0; a < SS; a++) { const i = (y * SS + b) * W + x * SS + a; if (hit[i]) { n++; for (let k = 0; k < 3; k++) s[k] += rgb[3 * i + k]; } }
    const o = y * w + x; out.a[o] = n / (SS * SS); if (n) for (let k = 0; k < 3; k++) out.rgb[3 * o + k] = s[k] / n; }
  return out;
}
const toSRGB = x => { x = clamp(x, 0, 1); return Math.round((x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055) * 255); };
const AW = 1024, AH = 1024, ATL = new Uint8Array(AW * AH * 4);
function putCell(x0, y0, w, h, pad, img) {   // obrazek w komórce atlasu (z marginesem)
  for (let y = 0; y < h - 2 * pad; y++) for (let x = 0; x < w - 2 * pad; x++) { const s = y * (w - 2 * pad) + x, o = ((y0 + pad + y) * AW + x0 + pad + x) * 4;
    for (let k = 0; k < 3; k++) ATL[o + k] = toSRGB(img.rgb[3 * s + k]); ATL[o + 3] = Math.round(img.a[s] * 255); }
}

// ───────── 6. składanie: pory roku × poziomy ─────────
const SC = 8, SCV = 4;   // pozycje: int16 / 32767 × SC (m); wektory połówek kart: × SCV
const q16 = (x, s) => clamp(Math.round(x / s * 32767), -32767, 32767), q8 = x => clamp(Math.round(x * 127), -127, 127);
const ARR = [];   // [nazwa, typed array]
const addArr = (name, a) => { ARR.push([name, a]); return name; };
const cells = [];   // [x, y, w, h, pad] w pikselach atlasu
const REPS = {};    // obrazki kart wg pory roku i LOD (do ponownego użycia)
const parts = {}; const woodBlocks = {};
function woodBlock(key, L, minR, winter) {
  if (woodBlocks[key]) return woodBlocks[key].id;
  const g = woodGeo(L, minR, winter), n = g.pos.length / 3;
  const P = new Int16Array(n * 3), N = new Int8Array(n * 3), C = new Uint8Array(n * 3);
  for (let i = 0; i < n * 3; i++) { P[i] = q16(g.pos[i], SC); N[i] = q8(g.nrm[i]); C[i] = toSRGB(g.col[i]); }
  const id = Object.keys(woodBlocks).length;
  woodBlocks[key] = { id, verts: n, tris: g.idx.length / 3, pos: addArr('w' + id + 'p', P), nrm: addArr('w' + id + 'n', N), col: addArr('w' + id + 'c', C), idx: addArr('w' + id + 'i', new Uint16Array(g.idx)) };
  return id;
}
// komórki atlasu: ćwiartka 512×512 na porę roku; komórki 128 px — obrazki kart z bliska, reszta po 4 komórki 64 px
SEASONS.forEach(([, id], si) => {
  const qx = (si % 2) * 512, qy = Math.floor(si / 2) * 512;
  const big = []; for (let i = 0; i < 16; i++) big.push([qx + (i % 4) * 128, qy + Math.floor(i / 4) * 128]);
  const L0cells = big.slice(0, LOD[0].reps), small = []; big.slice(LOD[0].reps).forEach(([x, y]) => { for (let k = 0; k < 4; k++) small.push([x + (k % 2) * 64, y + Math.floor(k / 2) * 64]); });
  const white = small.shift(); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) ATL.set([255, 255, 255, 255], ((white[1] + y) * AW + white[0] + x) * 4);
  if (si === 0) cells.push([white[0], white[1], 64, 64, 0]);   // biała komórka (kora) — jedna wspólna, indeks 0
  const W = id === 'winter';
  parts[id] = LOD.map((L, li) => {
    const minR = W && L.winterMinR != null ? L.winterMinR : L.minR;
    const wood = woodBlock(li + (W ? 'w' : 'b'), L, minR, W);
    // elementy do kart: liście / kwiaty / śnieg (+ dalej: gałęzie cieńsze niż minR); zimą z bliska — tylko rurki
    // zimą z bliska bez kart: gałązki są rurkami ze śniegiem w kolorze (karty z gałązkami wyglądały jak luźne patyczki)
    let els = FINE[id].slice(); if (li > 0) els = els.concat(TWIGEL.filter(e => e.maxR < minR));
    if (W && li === 0) els = [];
    const groups = li === 0 && els.length <= L.cards ? els.map(e => [e]) : kmeans(els, L.cards);
    const cl = groups.map(g => clumpOf(g, li > 0)).filter(c => c.area > 1e-5);
    if (!cl.length) return { wood, cards: 0 };
    // obrazki: reps grup o różnej jasności (kwantyle)
    // obrazki tylko z grup typowej wielkości (mała grupa powiększona do dużej karty = olbrzymie liście / płaty śniegu)
    const sz = c => c.a * c.b;
    let reps, repCell;
    if (L.reuse != null) ({ reps, repCell } = REPS[id + L.reuse]);   // te same obrazki co w bliższym LOD (karty tylko większe)
    else {
      const med = cl.map(sz).sort((a, b) => a - b)[cl.length >> 1];
      let pool = cl.filter(c => sz(c) > med * 0.6 && sz(c) < med * 1.7 && c.els.length >= 1); if (pool.length < L.reps * 2) pool = cl;
      const lum = c => 0.2126 * c.col[0] + 0.7152 * c.col[1] + 0.0722 * c.col[2], byL = pool.slice().sort((a, b) => lum(a) - lum(b));
      reps = []; for (let k = 0; k < Math.min(L.reps, byL.length); k++) reps.push(byL[Math.floor((k + 0.5) / Math.min(L.reps, byL.length) * byL.length)]);
      repCell = reps.map((r, k) => { const [x, y] = li === 0 ? L0cells[k] : small[(li - 1) * LOD[1].reps + k], cs = L.cell, pad = li === 0 ? 3 : 2;
        putCell(x, y, cs, cs, pad, rasterCell(r, cs - 2 * pad, cs - 2 * pad)); cells.push([x, y, cs, cs, pad]); return cells.length - 1; });
      REPS[id + li] = { reps, repCell };
    }
    // karty: najbliższy obrazek (kolor + proporcje), rozmiar dopasowany do grupy, kolor = grupa / obrazek × cień korony
    const n = cl.length, CEN = new Int16Array(n * 3), AU = new Int16Array(n * 3), AV = new Int16Array(n * 3), NR = new Int8Array(n * 3), CO = new Uint8Array(n * 3), CE = new Uint8Array(n);
    cl.forEach((c, i) => {
      let best = 0, bd = Infinity; reps.forEach((r, k) => { const d = Math.hypot(...[0, 1, 2].map(q => Math.log((c.col[q] + 0.01) / (r.col[q] + 0.01)))) + 0.3 * Math.abs(Math.log((c.a / c.b) / (r.a / r.b))) + (L.reuse != null ? 0 : 0.6) * Math.abs(Math.log(sz(c) / sz(r))); if (d < bd) { bd = d; best = k; } });
      const r = reps[best], k = Math.sqrt(c.a * c.b / (r.a * r.b)), flip = rnd() < 0.5 ? -1 : 1, ao = leafAO(c.c);
      const au = V3.mul(c.u, r.a * k * flip), av = V3.mul(c.v, r.b * k);
      for (let q = 0; q < 3; q++) { CEN[3 * i + q] = q16(c.c[q], SC); AU[3 * i + q] = q16(au[q], SCV); AV[3 * i + q] = q16(av[q], SCV); NR[3 * i + q] = q8(c.n[q]);
        CO[3 * i + q] = clamp(Math.round(clamp((c.col[q] + 0.004) / (r.col[q] + 0.004), 0.6, 1.5) * ao * 160), 0, 255); }
      CE[i] = repCell[best];
    });
    const pre = id + li; return { wood, cards: n, bb: li > 0 ? 1 : 0, cen: addArr(pre + 'cc', CEN), au: addArr(pre + 'cu', AU), av: addArr(pre + 'cv', AV), nrm: addArr(pre + 'cn', NR), col: addArr(pre + 'co', CO), cell: addArr(pre + 'ce', CE) };
  });
});
// lampki świąteczne zimą: punkty na cienkich gałęziach w koronie (rozłożone równomiernie)
const ANCH = (() => { const cand = []; tubes.forEach(t => { if (t.maxR < 0.008 || t.maxR > 0.06) return; for (let k = 1; k < t.R; k += 2) { const p = t.cen[k]; if (p[1] > 2.7 && p[1] < 6.6) cand.push(V3.add(p, [0, t.rad[k] + 0.02, 0])); } });
  const out = [cand[0]]; while (out.length < 16 && out.length < cand.length) { let b = null, bd = -1; for (const p of cand) { const d = Math.min(...out.map(o => V3.len(V3.sub(o, p)))); if (d > bd) { bd = d; b = p; } } out.push(b); }
  return out.map(p => p.map(x => +x.toFixed(3))); })();

// ───────── 7. atlas: dopełnienie kolorów pod przezroczystymi pikselami (bez ciemnych obwódek) i zapis PNG ─────────
for (let it = 0; it < 8; it++) {
  const src = ATL.slice();
  for (let y = 0; y < AH; y++) for (let x = 0; x < AW; x++) { const o = (y * AW + x) * 4; if (src[o + 3] || ATL[o] || ATL[o + 1] || ATL[o + 2]) continue;
    let n = 0; const s = [0, 0, 0]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= AW || Y >= AH) continue; const p = (Y * AW + X) * 4; if (src[p + 3] || src[p] || src[p + 1] || src[p + 2]) { n++; for (let k = 0; k < 3; k++) s[k] += src[p + k]; } }
    if (n) for (let k = 0; k < 3; k++) ATL[o + k] = Math.max(1, Math.round(s[k] / n)); }
}
function png(w, h, rgba) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const raw = Buffer.alloc((w * 4 + 1) * h), bpp = 4;
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 4;   // filtr Paeth
    for (let x = 0; x < w * 4; x++) { const i = (y * w * 4) + x, a = x >= bpp ? rgba[i - bpp] : 0, b = y ? rgba[i - w * 4] : 0, c = x >= bpp && y ? rgba[i - w * 4 - bpp] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      raw[y * (w * 4 + 1) + 1 + x] = (rgba[i] - (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255; } }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ───────── 8. zapis trees.bin: „GCT1”, długość JSON, JSON, dane (wyrównane do 4 bajtów) ─────────
fs.mkdirSync(OUTDIR, { recursive: true });
const arrays = {}; let off = 0; const bins = [];
for (const [name, a] of ARR) { const pad = (4 - off % 4) % 4; if (pad) { bins.push(Buffer.alloc(pad)); off += pad; } arrays[name] = [a.constructor.name.replace('Array', ''), off, a.length]; const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); bins.push(b); off += b.length; }
const meta = { v: 1, sc: SC, scv: SCV, crown: { c: CROWN.c.map(x => +x.toFixed(3)), r: CROWN.r.map(x => +x.toFixed(3)) }, atlas: [AW, AH], cells, anchors: ANCH,
  wood: Object.values(woodBlocks).sort((a, b) => a.id - b.id), parts, arrays };
let js = Buffer.from(JSON.stringify(meta)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]);
const head = Buffer.alloc(8); head.write('GCT1', 0); head.writeUInt32LE(js.length, 4);
fs.writeFileSync(path.join(OUTDIR, 'trees.bin'), Buffer.concat([head, js, ...bins]));
fs.writeFileSync(path.join(OUTDIR, 'trees.png'), png(AW, AH, ATL));
for (const id in parts) console.log(id, parts[id].map((p, li) => { const w = meta.wood[p.wood]; return 'LOD' + li + ': kora ' + w.tris + ' tr. + karty ' + p.cards + ' (' + (w.tris + 2 * p.cards) + ' tr.)'; }).join(' · '));
console.log('trees.bin', (fs.statSync(path.join(OUTDIR, 'trees.bin')).size / 1024 | 0) + ' KB', 'trees.png', (fs.statSync(path.join(OUTDIR, 'trees.png')).size / 1024 | 0) + ' KB', 'komórek', cells.length, 'lampki', ANCH.length);
