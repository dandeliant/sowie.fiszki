/* The World of Bugs — świat gry: teren, niebo, woda, roślinność, dekoracje i przeszkody.
   three.js r160 (globalny THREE z index.html). game.js woła WOB.buildWorld(theme, scene).
   Każda mapa (Unit) ma własny temat: sawanna, pustynia, łąka z rzeką, dżungla, miasto, plaża. */
(function () {
'use strict';
const T = window.THREE;
const WB = window.WOB = window.WOB || {};
const MAPR = WB.MAPR = 58;          // połowa boku planszy — Betty chodzi w ±MAPR
const EXT = MAPR + 46;              // połowa boku terenu razem z obrzeżem (wzgórza za granicą)

// ---------- narzędzia ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
let SEED = 1;
function hash(x, z) { const h = Math.sin(x * 127.1 + z * 311.7 + SEED * 74.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z) { return vnoise(x, z) * 0.55 + vnoise(x * 2.03 + 5.2, z * 2.03 + 1.3) * 0.3 + vnoise(x * 4.1 + 9.1, z * 4.1 + 3.7) * 0.15; }
WB.U = { clamp, lerp, smooth, rand, pick, vnoise, fbm };

// ---------- materiały (wspólne — nie są usuwane przy zmianie mapy) ----------
const keep = o => { o.userData.keep = true; return o; };
const _mc = new Map();
function M(col, rough, extra) {
  const r = rough == null ? 0.85 : rough, k = col + '_' + r + '_' + (extra ? JSON.stringify(extra) : '');
  let m = _mc.get(k);
  if (!m) { m = keep(new T.MeshStandardMaterial(Object.assign({ color: col, roughness: r, metalness: 0 }, extra || {}))); _mc.set(k, m); }
  return m;
}
const VC = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }));
const VC_FLAT = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: true }));
WB.M = M; WB.keep = keep;

const _c = new T.Color();
function colorize(geo, col, jit) {
  const n = geo.attributes.position.count, arr = new Float32Array(n * 3); _c.set(col);
  for (let i = 0; i < n; i++) { const k = jit ? 1 + (Math.random() - 0.5) * jit : 1; arr[i * 3] = _c.r * k; arr[i * 3 + 1] = _c.g * k; arr[i * 3 + 2] = _c.b * k; }
  geo.setAttribute('color', new T.BufferAttribute(arr, 3)); return geo;
}
function merge(parts) {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.attributes.position.count; ni += p.index ? p.index.count : p.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let vo = 0, io = 0;
  for (const p of parts) {
    const n = p.attributes.position.count;
    pos.set(p.attributes.position.array, vo * 3); nor.set(p.attributes.normal.array, vo * 3); col.set(p.attributes.color.array, vo * 3);
    if (p.index) { const a = p.index.array; for (let i = 0; i < a.length; i++) idx[io++] = a[i] + vo; }
    else for (let i = 0; i < n; i++) idx[io++] = vo + i;
    vo += n;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere();
  return g;
}
WB.merge = merge; WB.colorize = colorize;
const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
// Batch: wiele drobnych brył → jedna siatka (jedno wywołanie rysowania)
class Batch {
  constructor(mat) { this.mat = mat; this.parts = []; }
  add(geo, col, x, y, z, rx, ry, rz, sx, sy, sz, jit) {
    if (geo.attributes.uv) geo.deleteAttribute('uv');
    if (!geo.attributes.color) colorize(geo, col, jit || 0);
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _v.set(x, y, z);
    const a = sx == null ? 1 : sx; _s.set(a, sy == null ? a : sy, sz == null ? a : sz);
    _m4.compose(_v, _q, _s); geo.applyMatrix4(_m4); this.parts.push(geo); return geo;
  }
  build(group) {
    if (!this.parts.length) return null;
    const g = merge(this.parts); this.parts.forEach(p => p.dispose()); this.parts = [];
    const m = new T.Mesh(g, this.mat); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  }
}
WB.Batch = Batch;
// bryła „organiczna” (korony drzew, kamienie): ikosaedr z deterministycznym zniekształceniem
function blob(r, amp, det) {
  const g = new T.IcosahedronGeometry(r, det == null ? 1 : det), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + (hash(Math.round(x * 37) + 0.31, Math.round(y * 37) * 1.7 + Math.round(z * 37) * 3.1) - 0.5) * (amp == null ? 0.25 : amp);
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals(); return g;
}
WB.blob = blob;

// ---------- tekstury ----------
function canvasTex(w, h, draw, srgb) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb !== false) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
WB.canvasTex = canvasTex;
let _waterN = null;
function waterNormalTex() {           // kafelkowa mapa normalnych zmarszczek wody
  if (_waterN) return _waterN;
  const S = 128, data = new Uint8Array(S * S * 4), TAU = Math.PI * 2;
  const waves = [[1, 2, 0.3, 0.9], [3, -1, 1.7, 0.5], [-2, 3, 2.9, 0.45], [5, 2, 0.6, 0.25], [-4, -5, 4.1, 0.2], [7, -3, 3.3, 0.15]];
  const H = (u, v) => { let h = 0; for (const [a, b, ph, amp] of waves) h += Math.sin(TAU * (a * u + b * v) + ph) * amp; return h; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S, e = 1 / S;
    const dx = (H(u + e, v) - H(u - e, v)) * 0.6, dz = (H(u, v + e) - H(u, v - e)) * 0.6;
    const n = new T.Vector3(-dx, -dz, 1).normalize(), o = (j * S + i) * 4;
    data[o] = (n.x * 0.5 + 0.5) * 255; data[o + 1] = (n.y * 0.5 + 0.5) * 255; data[o + 2] = (n.z * 0.5 + 0.5) * 255; data[o + 3] = 255;
  }
  const t = new T.DataTexture(data, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; _waterN = keep(t); return t;
}

let _gd = null;
function groundDetail() {          // drobny szum (grudki, kamyczki) — kafelkowany, mnożony przez kolory wierzchołków
  if (_gd) return _gd;
  _gd = keep(canvasTex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = 0.86 + 0.14 * (vnoise(i * 0.09, j * 0.09) * 0.6 + Math.random() * 0.4), o = (j * w + i) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = n * 255; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,50,40' : '255,250,235'},${rand(0.08, 0.2)})`; g.beginPath(); g.arc(rand(0, w), rand(0, h), rand(0.8, 2.4), 0, 7); g.fill(); }
  }, false));
  _gd.wrapS = _gd.wrapT = T.RepeatWrapping; _gd.repeat.set(64, 64);
  return _gd;
}

// ---------- tematy map (kolejno wg Unitów) ----------
WB.THEMES = [
  { key: 'savanna', name: 'Sawanna', em: '🦁',
    sky: { top: 0x3f8fd8, hor: 0xf4dfb6, bot: 0xd9c38f, sun: 0xfff0cf }, fog: [70, 235], exposure: 1.0,
    ground: { a: 0xc9a54f, b: 0xb08d3c, c: 0x8f7a3a, sand: 0xdcc18c, under: 0x7f6a44 }, hills: 4,
    water: [{ t: 'circle', x: 28, z: -8, r: 13 }], waterCol: 0x3d8fb0,
    grass: { n: 6500, col: [0xd8b65a, 0xc7a448, 0xe2c472, 0xb9a050], h: [0.55, 1.05] }, flowers: 120,
    pollen: 0xfff0b0, animals: { lion: 2, zebra: 3, giraffe: 2, elephant: 1, cheetah: 2, rhino: 1 } },
  { key: 'desert', name: 'Pustynia', em: '🌵',
    sky: { top: 0x2f84d8, hor: 0xffe3b5, bot: 0xe7c690, sun: 0xfff3d6 }, fog: [70, 250], exposure: 1.0,
    ground: { a: 0xeacb8e, b: 0xdcb575, c: 0xc99a5e, sand: 0xe9d29e, under: 0x9c8156 }, hills: 1.6, dunes: true,
    water: [{ t: 'circle', x: -27, z: -20, r: 8.5 }], waterCol: 0x2fa0b8,
    grass: { n: 320, col: [0xb3a56a, 0x9c9a62, 0xc9b878], h: [0.35, 0.65] }, flowers: 0,
    pollen: 0xf3d9a8, animals: { lizard: 4, snake: 3, camel: 2 } },
  { key: 'meadow', name: 'Łąka i rzeka', em: '🌸',
    sky: { top: 0x4a9ae6, hor: 0xd6ecff, bot: 0xa8c79a, sun: 0xfff6e0 }, fog: [65, 230], exposure: 1.0,
    ground: { a: 0x6dbf4a, b: 0x58ab3a, c: 0x3f8f31, sand: 0xcdbd8a, under: 0x5f6b4a }, hills: 4.5,
    water: [{ t: 'river', x: -36, w: 11 }], waterCol: 0x3f9ccc,
    grass: { n: 10000, col: [0x6fc94d, 0x5cb83f, 0x83d45c, 0x4fa83a], h: [0.38, 0.75] }, flowers: 1000,
    pollen: 0xfff7c2, animals: { rabbit: 4, frog: 3, bird: 4, fish: 3 } },
  { key: 'jungle', name: 'Dżungla', em: '🌴',
    sky: { top: 0x4a9ad0, hor: 0xc7e6d6, bot: 0x5f8f5f, sun: 0xfff3d0 }, fog: [38, 175], exposure: 0.95,
    ground: { a: 0x3f8f3a, b: 0x2f7a32, c: 0x4f6f2c, sand: 0x8f7a4a, under: 0x3a4a32 }, hills: 6,
    water: [{ t: 'circle', x: 22, z: 8, r: 11 }], waterCol: 0x2f8f8a,
    grass: { n: 4500, col: [0x3f9f3f, 0x2f8f3a, 0x58b04a], h: [0.5, 0.95] }, flowers: 260,
    pollen: 0xe9ffd0, animals: { gorilla: 1, monkey: 3, tiger: 2, snake: 2, bird: 3, crocodile: 1 } },
  { key: 'city', name: 'Miasto', em: '🏙️',
    sky: { top: 0x5a96d0, hor: 0xd8e4ee, bot: 0x9aa4ac, sun: 0xfff3e0 }, fog: [70, 240], exposure: 1.0,
    ground: { a: 0x6fae4f, b: 0x5f9f45, c: 0x4f8f3d, sand: 0xbfb7a0, under: 0x5a5f55 }, hills: 0, city: true,
    water: [{ t: 'circle', x: -15, z: -15, r: 6.5 }], waterCol: 0x4a9fc8,
    grass: { n: 2200, col: [0x6fc94d, 0x5cb83f, 0x83d45c], h: [0.3, 0.55] }, flowers: 260,
    pollen: null, animals: { bird: 6, rabbit: 2, monkey: 1 } },
  { key: 'beach', name: 'Plaża i morze', em: '🏖️',
    sky: { top: 0x2f8fe0, hor: 0xcfeeff, bot: 0x9fd0e8, sun: 0xfff6e6 }, fog: [80, 280], exposure: 1.02,
    ground: { a: 0xead59a, b: 0xe0c888, c: 0xd2b878, sand: 0xf0dfae, under: 0xb8a77a }, hills: 2.5,
    water: [{ t: 'sea', x: -4 }], waterCol: 0x2aa3d6, sea: true,
    grass: { n: 520, col: [0x9fbf5a, 0xb5c86a, 0x8fae4f], h: [0.45, 0.85] }, flowers: 0,
    pollen: null, animals: { whale: 1, shark: 2, fish: 5, crab: 3 } },
];

// ---------- woda: odległość ze znakiem (ujemna = w wodzie) ----------
function makeWaterSD(shapes) {
  return function (x, z) {
    let best = 1e9;
    for (const s of shapes) {
      let d;
      if (s.t === 'circle') d = Math.hypot(x - s.x, z - s.z) - s.r + (vnoise(x * 0.16 + 3, z * 0.16) - 0.5) * 3.2;
      else if (s.t === 'river') { const cx = s.x + Math.sin(z * 0.05) * 7 + Math.sin(z * 0.13 + 1) * 2; d = Math.abs(x - cx) - s.w / 2; }
      else if (s.t === 'sea') { const shore = s.x + Math.sin(z * 0.07) * 3.5 + Math.sin(z * 0.19 + 2) * 1.2; d = shore - x; }
      else d = 1e9;
      if (d < best) best = d;
    }
    return best;
  };
}

// ---------- świat ----------
WB.buildWorld = function (theme, scene, opts) {
  opts = opts || {};
  SEED = Math.floor(Math.random() * 1000) + 1;
  const LOW = !!WB.LOW;
  const group = new T.Group(); group.name = 'world';
  const W = { theme, group, colliders: [], boxes: [], anim: [], roads: [], waterShapes: theme.water || [] };
  const sd = W.waterSD = makeWaterSD(W.waterShapes);
  const th = theme;
  // punkt startu Betty — na lądzie
  W.spawn = th.city ? { x: 0, z: 46 } : th.sea ? { x: -30, z: 42 } : { x: 0, z: MAPR - 14 };
  if (sd(W.spawn.x, W.spawn.z) < 6) W.spawn = { x: -W.spawn.x || -20, z: W.spawn.z };

  // --- wysokość terenu ---
  const heightAt = W.heightAt = function (x, z) {
    let h = 0.25 + fbm(x * 0.03, z * 0.03) * th.hills;
    if (th.dunes) h += (Math.sin(x * 0.11 + Math.sin(z * 0.045) * 2.2) * 0.5 + 0.5) * 2.3 * (0.55 + 0.45 * vnoise(x * 0.05, z * 0.05));
    if (th.city) h = 0.25;
    const e = Math.max(Math.abs(x), Math.abs(z));
    if (e > MAPR - 8 && !th.city) { const k = smooth(MAPR - 8, MAPR + 20, e); h += k * 11 * (0.55 + 0.7 * vnoise(x * 0.06 + 2, z * 0.06 + 5)); }
    const s = sd(x, z);
    if (s < 6) {
      if (s >= 0) h = lerp(0.14 + s * 0.05, h, smooth(0, 6, s));
      else h = -0.22 - 2.6 * smooth(0, 5, -s);
    }
    const ds = Math.hypot(x - W.spawn.x, z - W.spawn.z);
    if (ds < 9) h = lerp(clamp(h, 0.25, 1), h, smooth(5, 9, ds));
    return h;
  };
  W.groundY = (x, z) => heightAt(x, z);
  W.isWater = (x, z) => sd(x, z) < 0 && heightAt(x, z) < 0;

  // --- kolory terenu ---
  const GA = new T.Color(th.ground.a), GB = new T.Color(th.ground.b), GC = new T.Color(th.ground.c), GS = new T.Color(th.ground.sand), GU = new T.Color(th.ground.under);
  const tmpC = new T.Color();
  function groundColor(x, z, h, s, out) {
    const n = fbm(x * 0.07 + 3, z * 0.07 + 7);
    out.copy(GA).lerp(GB, smooth(0.35, 0.7, n));
    out.lerp(GC, clamp((vnoise(x * 0.22, z * 0.22) - 0.45) * 0.9, 0, 0.45));
    if (th.hills > 0) out.lerp(GC, clamp((h - th.hills * 0.75) / (th.hills + 4), 0, 0.35));
    if (s < 4) out.lerp(GS, smooth(4, 0.4, s));
    if (s < 0) out.lerp(GU, smooth(0, 3, -s));
    const e = Math.max(Math.abs(x), Math.abs(z));
    if (e > MAPR + 2) out.lerp(GC, clamp((e - MAPR - 2) / 30, 0, 0.5));
    return out;
  }
  W.groundColor = (x, z) => { const h = heightAt(x, z); return groundColor(x, z, h, sd(x, z), new T.Color()); };

  // --- teren ---
  {
    const seg = LOW ? 112 : 150;
    const geo = new T.PlaneGeometry(EXT * 2, EXT * 2, seg, seg); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = heightAt(x, z); p.setY(i, h);
      groundColor(x, z, h, sd(x, z), tmpC); col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const ground = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, map: groundDetail() }));
    ground.receiveShadow = true; ground.name = 'ground'; group.add(ground);
  }

  // --- woda (jedna płaszczyzna na wysokości 0 — widać ją tylko w nieckach) ---
  {
    const size = th.sea ? 1400 : EXT * 2 - 8;
    const n1 = waterNormalTex(), n2 = n1.clone(); n2.userData = {}; n2.needsUpdate = true;   // kopia nie jest „keep” — zwalniana z mapą
    n1.repeat.set(size / 9, size / 9); n2.repeat.set(size / 23, size / 23);
    const wm = new T.MeshPhysicalMaterial({ color: th.waterCol, roughness: 0.1, metalness: 0.02, transparent: true, opacity: 0.84,
      normalMap: n1, normalScale: new T.Vector2(0.55, 0.55), clearcoat: 1, clearcoatRoughness: 0.08, clearcoatNormalMap: n2,
      clearcoatNormalScale: new T.Vector2(0.35, 0.35), envMapIntensity: 1.2 });
    const water = new T.Mesh(new T.PlaneGeometry(size, size), wm); water.rotation.x = -Math.PI / 2; water.position.y = 0; water.receiveShadow = true;
    water.renderOrder = 1; water.name = 'water'; group.add(water);
    W.anim.push((dt) => { n1.offset.x += dt * 0.012; n1.offset.y += dt * 0.006; n2.offset.x -= dt * 0.005; n2.offset.y += dt * 0.009; });
    W.waterMesh = water;
  }

  // --- narzędzia rozmieszczania ---
  const H = heightAt;
  const bs = new Batch(VC), bf = new Batch(VC_FLAT);
  W.bs = bs; W.bf = bf;
  const used = [];                        // zajęte miejsca dekoracji
  const coll = (x, z, r, h) => W.colliders.push({ x, z, r, h: h == null ? 99 : h });
  const free = (x, z, r) => {
    if (Math.hypot(x - W.spawn.x, z - W.spawn.z) < 8 + r) return false;
    for (const u of used) if (Math.hypot(x - u.x, z - u.z) < u.r + r) return false;
    for (const b of W.boxes) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false;
    for (const rd of W.roads) if (x > rd.x0 - r && x < rd.x1 + r && z > rd.z0 - r && z < rd.z1 + r) return false;
    return true;
  };
  // losowy punkt na lądzie: minS — min. odległość od wody, lim — zasięg, r — promień zajęcia
  function place(r, minS, lim, maxS) {
    lim = lim == null ? MAPR - 4 : lim; minS = minS == null ? 2 : minS;
    for (let i = 0; i < 60; i++) {
      const x = rand(-lim, lim), z = rand(-lim, lim), s = sd(x, z);
      if (s < minS || (maxS != null && s > maxS)) continue;
      if (!free(x, z, r)) continue;
      used.push({ x, z, r }); return { x, z, y: H(x, z) };
    }
    return null;
  }
  // pas za granicą planszy (wzgórza z drzewami)
  function placeRim(r) {
    for (let i = 0; i < 30; i++) {
      const side = Math.floor(Math.random() * 4), a = rand(-EXT + 8, EXT - 8), d = rand(MAPR + 1, MAPR + 26);
      const x = side === 0 ? a : side === 1 ? a : side === 2 ? d : -d, z = side === 0 ? d : side === 1 ? -d : a;
      if (sd(x, z) < 2) continue;
      return { x, z, y: H(x, z) };
    }
    return null;
  }
  W.place = place; W.free = free; W.used = used;

  // ---------- budulec dekoracji ----------
  const TRUNK = 0x6b4a2b, TRUNK_D = 0x54391f;
  function trunk(x, y, z, r1, r2, h, col, lean, dir) {
    bs.add(new T.CylinderGeometry(r2, r1, h, 8), col || TRUNK, x + Math.sin(dir || 0) * (lean || 0) * h / 2, y + h / 2, z + Math.cos(dir || 0) * (lean || 0) * h / 2,
      Math.cos(dir || 0) * (lean || 0), 0, -Math.sin(dir || 0) * (lean || 0), 1, 1, 1, 0.08);
  }
  function canopy(x, y, z, r, cols, n, spread, sq) {
    for (let i = 0; i < n; i++) {
      const rr = r * rand(0.62, 1);
      bf.add(blob(rr, 0.3, 1), pick(cols), x + rand(-spread, spread), y + rand(-r * 0.25, r * 0.35), z + rand(-spread, spread),
        rand(0, 3), rand(0, 3), 0, 1, sq || 1, 1, 0.1);
    }
  }
  const T_OAK = [0x3f9a3a, 0x4fae46, 0x358a35, 0x5bb74c];
  function oak(x, z, s) {
    const y = H(x, z) - 0.15;
    trunk(x, y, z, 0.42 * s, 0.26 * s, 3.4 * s, TRUNK);
    bs.add(new T.CylinderGeometry(0.1 * s, 0.17 * s, 1.8 * s, 6), TRUNK, x + 0.55 * s, y + 3.0 * s, z, 0, 0, -0.75);
    bs.add(new T.CylinderGeometry(0.1 * s, 0.16 * s, 1.6 * s, 6), TRUNK, x - 0.45 * s, y + 3.2 * s, z + 0.2 * s, 0.2, 0, 0.7);
    canopy(x, y + 4.6 * s, z, 1.9 * s, T_OAK, 7, 1.3 * s);
    coll(x, z, 0.6 * s, y + 7 * s);
  }
  function birch(x, z, s) {
    const y = H(x, z) - 0.1, h = 5.2 * s;
    const g = new T.CylinderGeometry(0.16 * s, 0.24 * s, h, 8, 6); g.deleteAttribute('uv');
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const v = (Math.sin(p.getY(i) * 9 + p.getX(i) * 20) > 0.75) ? 0.12 : 0.88; c[i * 3] = v; c[i * 3 + 1] = v; c[i * 3 + 2] = v * 0.97; }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    bs.add(g, 0, x, y + h / 2, z);
    canopy(x, y + h * 0.88, z, 1.25 * s, [0x7cc24f, 0x8fd05a, 0x6bb545], 6, 0.7 * s, 1.35);
    coll(x, z, 0.35 * s, y + h + 1.5 * s);
  }
  function bush(x, z, s, cols) {
    const y = H(x, z);
    canopy(x, y + 0.55 * s, z, 0.85 * s, cols || [0x3f9a3a, 0x4fae46, 0x2f8a35], 4, 0.6 * s, 0.8);
  }
  function rock(x, z, s, col, sq) {
    const y = H(x, z);
    bf.add(blob(1, 0.55, 0), col || 0x8f8f8a, x, y + 0.25 * s, z, rand(0, 3), rand(0, 3), rand(0, 3), s * rand(0.9, 1.3), s * (sq || 0.7), s * rand(0.9, 1.3), 0.12);
    coll(x, z, s * 0.95, y + s * 0.9);
  }
  function acacia(x, z, s) {
    const y = H(x, z) - 0.2, dir = rand(0, 6.28);
    trunk(x, y, z, 0.32 * s, 0.22 * s, 3.2 * s, 0x7a5a34, 0.18, dir);
    const tx = x + Math.sin(dir) * 0.55 * s, tz = z + Math.cos(dir) * 0.55 * s;
    for (let k = 0; k < 3; k++) {
      const a = dir + (k - 1) * 0.9;
      bs.add(new T.CylinderGeometry(0.08 * s, 0.15 * s, 2.4 * s, 6), 0x7a5a34, tx + Math.sin(a) * 0.7 * s, y + 3.9 * s, tz + Math.cos(a) * 0.7 * s,
        Math.cos(a) * 0.65, 0, -Math.sin(a) * 0.65);
    }
    for (let i = 0; i < 8; i++) {
      const a = rand(0, 6.28), d = rand(0, 2.2) * s;
      bf.add(blob(1.5 * s, 0.3, 1), pick([0x6f8a3a, 0x5f7d32, 0x7d9a45]), tx + Math.sin(a) * d, y + 5.1 * s + rand(-0.2, 0.3) * s, tz + Math.cos(a) * d,
        0, rand(0, 3), 0, rand(0.9, 1.25), 0.32, rand(0.9, 1.25), 0.1);
    }
    coll(x, z, 0.5 * s, y + 6 * s);
  }
  function baobab(x, z, s) {
    const y = H(x, z) - 0.2;
    bs.add(new T.CylinderGeometry(0.9 * s, 1.35 * s, 5.2 * s, 10), 0x8f7a64, x, y + 2.6 * s, z, 0, 0, 0, 1, 1, 1, 0.06);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.25 + rand(-0.2, 0.2);
      bs.add(new T.CylinderGeometry(0.1 * s, 0.25 * s, 2 * s, 6), 0x8f7a64, x + Math.sin(a) * 0.8 * s, y + 5.7 * s, z + Math.cos(a) * 0.8 * s, Math.cos(a) * 0.8, 0, -Math.sin(a) * 0.8);
      bf.add(blob(0.75 * s, 0.3, 1), pick([0x6f8a3a, 0x7d9a45]), x + Math.sin(a) * 1.6 * s, y + 6.5 * s, z + Math.cos(a) * 1.6 * s, 0, 0, 0, 1, 0.55, 1);
    }
    coll(x, z, 1.3 * s, y + 7 * s);
  }
  function palm(x, z, s, lean) {
    const y = H(x, z) - 0.1, dir = rand(0, 6.28), n = 9, h = 6.4 * s, L = lean == null ? rand(0.1, 0.35) : lean;
    let px = x, pz = z, py = y;
    for (let i = 0; i < n; i++) {
      const t = i / n, seg = h / n, bend = L * t * t * 2.2;
      const nx = x + Math.sin(dir) * bend * h * 0.35, nz = z + Math.cos(dir) * bend * h * 0.35;
      bs.add(new T.CylinderGeometry(0.2 * s * (1 - t * 0.3), 0.25 * s * (1 - t * 0.3), seg * 1.05, 8), i % 2 ? 0x9a7346 : 0x86613a, (px + nx) / 2, py + seg / 2, (pz + nz) / 2,
        Math.cos(dir) * L * t * 1.4, 0, -Math.sin(dir) * L * t * 1.4);
      px = nx; pz = nz; py += seg;
    }
    // liście: łukowate pasy z listkami
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.28 + rand(-0.2, 0.2), len = rand(3, 3.8) * s;
      for (let j = 0; j < 6; j++) {
        const t = (j + 0.5) / 6, d = t * len, droop = Math.sin(t * 2.6) * 0.9 * s - t * t * 1.6 * s;
        bf.add(new T.ConeGeometry(0.42 * s * (1 - t * 0.6), 0.9 * s, 4), pick([0x3f9f3f, 0x4fae46, 0x358a35]),
          px + Math.sin(a) * d, py + droop + 0.1, pz + Math.cos(a) * d, Math.PI / 2 - 0.2 + t * 0.9, a, 0, 1, 1, 0.22);
      }
    }
    for (let k = 0; k < 3; k++) bs.add(new T.SphereGeometry(0.22 * s, 8, 6), 0x6b4a22, px + Math.sin(k * 2.1) * 0.3 * s, py - 0.25 * s, pz + Math.cos(k * 2.1) * 0.3 * s);
    coll(x, z, 0.45 * s, y + h);
  }
  function mushroom(x, z, s, red) {
    const y = H(x, z);
    bs.add(new T.CylinderGeometry(0.22 * s, 0.3 * s, 1.0 * s, 10), 0xf3ead8, x, y + 0.5 * s, z);
    const cap = new T.SphereGeometry(0.75 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
    bs.add(cap, red ? 0xd8322a : 0x9a6a3a, x, y + 0.95 * s, z, 0, 0, 0, 1, 0.62, 1);
    if (red) for (let i = 0; i < 7; i++) {
      const a = rand(0, 6.28), d = rand(0.15, 0.55) * s, hh = Math.sqrt(Math.max(0, 1 - (d / (0.75 * s)) ** 2)) * 0.46 * s;
      bs.add(new T.SphereGeometry(0.09 * s, 6, 4), 0xffffff, x + Math.sin(a) * d, y + 0.95 * s + hh, z + Math.cos(a) * d, 0, 0, 0, 1, 0.45, 1);
    }
    coll(x, z, 0.35 * s, y + 1.4 * s);
  }
  function saguaro(x, z, s) {
    const y = H(x, z) - 0.1, G = 0x4f8f45;
    bs.add(new T.CapsuleGeometry(0.42 * s, 3.6 * s, 6, 12), G, x, y + 2.1 * s, z, 0, 0, 0, 1, 1, 1, 0.05);
    const arms = Math.random() < 0.3 ? 1 : 2;
    for (let k = 0; k < arms; k++) {
      const sx = k ? -1 : 1, ah = rand(1.4, 2.4) * s, yy = y + rand(1.4, 2.2) * s;
      bs.add(new T.CapsuleGeometry(0.28 * s, 0.6 * s, 4, 10), G, x + sx * 0.55 * s, yy, z, 0, 0, Math.PI / 2);
      bs.add(new T.CapsuleGeometry(0.28 * s, ah, 4, 10), G, x + sx * 0.95 * s, yy + ah / 2, z);
    }
    if (Math.random() < 0.5) bs.add(new T.SphereGeometry(0.16 * s, 8, 6), pick([0xff8fb0, 0xfff1a0]), x, y + 4.15 * s, z);
    coll(x, z, 0.55 * s, y + 4.5 * s);
  }
  function pricklyPear(x, z, s) {
    const y = H(x, z);
    const pads = [[0, 0.55, 0, 0], [0.45, 1.25, 0.1, 0.45], [-0.4, 1.2, -0.1, -0.4], [0.1, 1.9, 0, 0.1]];
    for (const [px, py, pz, rz] of pads) bs.add(new T.SphereGeometry(0.5 * s, 12, 8), 0x5f9a4a, x + px * s, y + py * s, z + pz * s, 0, rand(0, 1), rz, 1, 1.15, 0.28);
    for (let i = 0; i < 4; i++) bs.add(new T.SphereGeometry(0.09 * s, 6, 4), 0xd8455a, x + rand(-0.5, 0.5) * s, y + rand(1.2, 2.3) * s, z + rand(-0.1, 0.1) * s);
    coll(x, z, 0.6 * s, y + 2.2 * s);
  }
  function mesa(x, z, s) {
    const y = H(x, z) - 0.5, cols = [0xc9824e, 0xd89a62, 0xb8703f, 0xe0ac74];
    let r = 4.2 * s, yy = y;
    for (let i = 0; i < 4; i++) {
      const h = rand(1.2, 2.0) * s;
      bf.add(new T.CylinderGeometry(r * 0.94, r, h, 9), cols[i % 4], x, yy + h / 2, z, 0, rand(0, 3), 0, 1, 1, rand(0.75, 1), 0.06);
      yy += h; r *= rand(0.88, 0.97);
    }
    coll(x, z, 4.2 * s, yy);
  }
  function termiteMound(x, z, s) {
    const y = H(x, z) - 0.2;
    bf.add(new T.ConeGeometry(0.9 * s, 3.2 * s, 7), 0xb8754a, x, y + 1.6 * s, z, 0, rand(0, 3), 0, 1, 1, 1, 0.1);
    bf.add(new T.ConeGeometry(0.5 * s, 2.0 * s, 6), 0xa8673f, x + 0.6 * s, y + 1.0 * s, z + 0.2 * s, 0, 0, -0.15);
    bf.add(new T.ConeGeometry(0.4 * s, 1.5 * s, 6), 0xc0825a, x - 0.5 * s, y + 0.75 * s, z - 0.3 * s, 0.15, 0, 0.1);
    coll(x, z, 1 * s, y + 3.2 * s);
  }
  function jungleTree(x, z, s) {
    const y = H(x, z) - 0.2, h = rand(9, 13) * s;
    trunk(x, y, z, 0.6 * s, 0.38 * s, h, 0x6f5a40);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + rand(-0.3, 0.3);
      bs.add(new T.ConeGeometry(0.5 * s, 2.4 * s, 4), 0x6f5a40, x + Math.sin(a) * 0.55 * s, y + 0.9 * s, z + Math.cos(a) * 0.55 * s, 0, a, 0, 0.35, 1, 1.4);
    }
    canopy(x, y + h, z, 2.8 * s, [0x1f7a34, 0x2e8b3f, 0x176b2c, 0x2f7f3a], 8, 2.4 * s, 0.7);
    // liany
    for (let k = 0; k < 3; k++) {
      const a = rand(0, 6.28), d = rand(1.2, 2.6) * s, L = rand(3, 6) * s;
      bs.add(new T.CylinderGeometry(0.05, 0.06, L, 5), 0x4f7f2f, x + Math.sin(a) * d, y + h - L / 2 - 0.4, z + Math.cos(a) * d);
    }
    coll(x, z, 0.75 * s, y + h + 2);
  }
  function bigLeaf(x, z, s) {
    const y = H(x, z);
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * 6.28 + rand(-0.2, 0.2), tilt = rand(0.5, 0.9);
      bs.add(new T.CylinderGeometry(0.03 * s, 0.04 * s, 1.2 * s, 4), 0x3f7f2f, x + Math.sin(a) * 0.3 * s, y + 0.55 * s, z + Math.cos(a) * 0.3 * s, Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
      bs.add(new T.SphereGeometry(0.75 * s, 10, 6), pick([0x2f8f3a, 0x3fa046, 0x247a30]), x + Math.sin(a) * 0.95 * s, y + 1.1 * s, z + Math.cos(a) * 0.95 * s,
        tilt * Math.cos(a), a, 0, 0.55, 0.06, 1);
    }
  }
  function giantFlower(x, z, s) {
    const y = H(x, z);
    for (let k = 0; k < 5; k++) {
      const a = k / 5 * 6.28;
      bs.add(new T.SphereGeometry(0.55 * s, 10, 6), 0xd8322a, x + Math.sin(a) * 0.55 * s, y + 0.18 * s, z + Math.cos(a) * 0.55 * s, 0, a, 0, 0.75, 0.16, 1);
      bs.add(new T.SphereGeometry(0.09 * s, 6, 4), 0xffe9d0, x + Math.sin(a) * 0.65 * s, y + 0.27 * s, z + Math.cos(a) * 0.65 * s, 0, 0, 0, 1, 0.4, 1);
    }
    bs.add(new T.CylinderGeometry(0.28 * s, 0.32 * s, 0.3 * s, 10), 0xffc43a, x, y + 0.3 * s, z);
  }
  function fence(x, z, len, dir) {
    const y = H(x, z), n = Math.max(2, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) {
      const t = i / n - 0.5, px = x + Math.cos(dir) * t * len, pz = z - Math.sin(dir) * t * len;
      bs.add(new T.BoxGeometry(0.16, 1.2, 0.16), 0x9a7346, px, H(px, pz) + 0.55, pz, 0, dir, 0);
    }
    for (const hy of [0.45, 0.9]) bs.add(new T.BoxGeometry(len, 0.1, 0.06), 0xb08550, x, y + hy, z, 0, dir, 0);
  }
  function log(x, z, s) {
    const y = H(x, z), a = rand(0, 3.14);
    bs.add(new T.CylinderGeometry(0.42 * s, 0.45 * s, 3.4 * s, 10), 0x7a5a3a, x, y + 0.38 * s, z, 0, a, Math.PI / 2);
    bs.add(new T.CylinderGeometry(0.36 * s, 0.36 * s, 0.05, 10), 0xd8b98a, x + Math.cos(a) * 1.71 * s, y + 0.38 * s, z - Math.sin(a) * 1.71 * s, 0, a, Math.PI / 2);
    coll(x, z, 1.2 * s, y + 0.9 * s);
  }
  function reeds(x, z) {
    const y = H(x, z);
    for (let i = 0; i < 5; i++) {
      const px = x + rand(-0.6, 0.6), pz = z + rand(-0.6, 0.6), h = rand(1.4, 2.3);
      bs.add(new T.CylinderGeometry(0.03, 0.04, h, 4), 0x6f8f3a, px, y + h / 2, pz, rand(-0.1, 0.1), 0, rand(-0.1, 0.1));
      if (Math.random() < 0.6) bs.add(new T.CapsuleGeometry(0.07, 0.35, 3, 6), 0x6b4423, px, y + h - 0.1, pz);
    }
  }
  function lilyPad(x, z) {
    bs.add(new T.CylinderGeometry(0.6, 0.6, 0.04, 14, 1, false, 0.4, 5.7), 0x3f9a3a, x, 0.03, z, 0, rand(0, 6), 0);
    if (Math.random() < 0.4) {
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; bs.add(new T.SphereGeometry(0.12, 6, 4), 0xffb3cf, x + Math.sin(a) * 0.12, 0.12, z + Math.cos(a) * 0.12, 0.6 * Math.cos(a), a, 0, 0.6, 0.4, 1); }
      bs.add(new T.SphereGeometry(0.06, 6, 4), 0xffe14a, x, 0.15, z);
    }
  }
  function umbrella(x, z) {
    const y = H(x, z), cols = pick([[0xe8382f, 0xffffff], [0x2f6fd0, 0xffffff], [0xffc53a, 0x3fae4f], [0xff7ab0, 0xffffff]]);
    bs.add(new T.CylinderGeometry(0.06, 0.06, 3.0, 6), 0xdddddd, x, y + 1.5, z, 0.1, 0, 0.06);
    const g = new T.ConeGeometry(2.1, 0.8, 12, 1, true).toNonIndexed(); g.deleteAttribute('uv');
    const p = g.attributes.position, c = new Float32Array(p.count * 3), A = new T.Color(cols[0]), B = new T.Color(cols[1]);
    for (let f = 0; f < p.count; f += 3) {
      const cx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, cz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3;
      const sec = Math.floor(((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2)) * 12) % 2, C = sec ? A : B;
      for (let k = 0; k < 3; k++) { c[(f + k) * 3] = C.r; c[(f + k) * 3 + 1] = C.g; c[(f + k) * 3 + 2] = C.b; }
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals();
    bs.add(g, 0, x + 0.15, y + 3.0, z + 0.1);
    const tc = pick([0x57d977, 0xffc53a, 0x8fd3ff, 0xff8fb0]);
    bs.add(new T.BoxGeometry(1.1, 0.04, 2.0), tc, x + 1.4, y + 0.06, z + 0.6, 0, rand(-0.4, 0.4), 0);
    coll(x, z, 0.3, y + 3.2);
  }
  function sandcastle(x, z) {
    const y = H(x, z) - 0.05, S = 0xe8d090;
    bs.add(new T.BoxGeometry(2.6, 1.0, 2.6), S, x, y + 0.5, z);
    for (const [dx, dz] of [[1.3, 1.3], [-1.3, 1.3], [1.3, -1.3], [-1.3, -1.3]]) {
      bs.add(new T.CylinderGeometry(0.45, 0.5, 1.7, 10), S, x + dx, y + 0.85, z + dz);
      bs.add(new T.ConeGeometry(0.55, 0.8, 10), 0xdcc07e, x + dx, y + 2.1, z + dz);
    }
    bs.add(new T.CylinderGeometry(0.7, 0.8, 2.2, 12), S, x, y + 1.6, z);
    bs.add(new T.ConeGeometry(0.85, 1.1, 12), 0xdcc07e, x, y + 3.2, z);
    bs.add(new T.BoxGeometry(0.02, 0.5, 0.36), 0xe8382f, x + 0.18, y + 4.0, z);
    bs.add(new T.CylinderGeometry(0.02, 0.02, 0.9, 4), 0x777777, x, y + 3.9, z);
    coll(x, z, 2.0, y + 3.6);
  }
  function starfish(x, z) {
    const sh = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.16 : 0.42; const px = Math.sin(a) * r, py = Math.cos(a) * r; if (i) sh.lineTo(px, py); else sh.moveTo(px, py); }
    const g = new T.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
    bs.add(g, pick([0xff8a4a, 0xff6a5a, 0xffb347]), x, H(x, z) + 0.05, z, -Math.PI / 2, rand(0, 6), 0);
  }
  function shell(x, z) {
    bs.add(new T.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), pick([0xffd8c8, 0xf6e7d0, 0xffc0b0]), x, H(x, z), z, 0, rand(0, 6), 0, 1, 0.55, 1.2);
  }
  function lifeguard(x, z) {
    const y = H(x, z);
    for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) bs.add(new T.BoxGeometry(0.16, 3.2, 0.16), 0xf3f3f3, x + dx, y + 1.6, z + dz);
    bs.add(new T.BoxGeometry(2.2, 0.15, 2.2), 0xd8d8d8, x, y + 3.2, z);
    bs.add(new T.BoxGeometry(1.7, 1.3, 1.7), 0xe8382f, x, y + 3.95, z);
    bs.add(new T.ConeGeometry(1.5, 0.7, 4), 0xffffff, x, y + 4.95, z, 0, Math.PI / 4, 0);
    bs.add(new T.BoxGeometry(0.03, 0.5, 0.7), 0xe8382f, x, y + 5.6, z + 0.35); bs.add(new T.CylinderGeometry(0.03, 0.03, 1.4, 4), 0x999999, x, y + 5.3, z);
    coll(x, z, 1.3, y + 5.5);
  }

  // ---------- dekoracje wg tematu ----------
  const k = LOW ? 0.7 : 1;
  const n = v => Math.round(v * k);
  const G = th.key;
  if (G === 'savanna') {
    for (let i = 0; i < n(15); i++) { const p = place(3.5, 3); if (p) acacia(p.x, p.z, rand(0.85, 1.2)); }
    for (let i = 0; i < 2; i++) { const p = place(4, 4); if (p) baobab(p.x, p.z, rand(0.9, 1.1)); }
    for (let i = 0; i < 6; i++) { const p = place(1.8, 3); if (p) termiteMound(p.x, p.z, rand(0.7, 1.1)); }
    for (let i = 0; i < 5; i++) { const p = place(4, 3); if (!p) continue; for (let j = 0; j < 4; j++) rock(p.x + rand(-2.5, 2.5), p.z + rand(-2.5, 2.5), rand(0.8, 2), pick([0x9a8a74, 0xa89a80, 0x8a7a66])); }
    for (let i = 0; i < n(14); i++) { const p = place(1.2, 2); if (p) bush(p.x, p.z, rand(0.7, 1.2), [0x6f8a3a, 0x7d9a45, 0x5f7d32]); }
    for (let i = 0; i < 26; i++) { const p = place(0.5, 0.2, null, 2.5); if (p) reeds(p.x, p.z); }
    for (let i = 0; i < n(18); i++) { const p = placeRim(); if (p) acacia(p.x, p.z, rand(0.9, 1.3)); }
  } else if (G === 'desert') {
    for (let i = 0; i < n(16); i++) { const p = place(1.8, 3); if (p) saguaro(p.x, p.z, rand(0.8, 1.25)); }
    for (let i = 0; i < n(9); i++) { const p = place(1.4, 3); if (p) pricklyPear(p.x, p.z, rand(0.8, 1.2)); }
    for (let i = 0; i < 4; i++) { const p = place(6, 6); if (p) mesa(p.x, p.z, rand(0.7, 1.15)); }
    for (let i = 0; i < 14; i++) { const p = place(1.5, 3); if (p) rock(p.x, p.z, rand(0.6, 1.6), pick([0xc9905e, 0xb8804e, 0xd8a070])); }
    for (let i = 0; i < 5; i++) { const s0 = W.waterShapes[0], a = i / 5 * 6.28 + rand(-0.3, 0.3), d = s0.r + rand(2.5, 4.5); const x = s0.x + Math.sin(a) * d, z = s0.z + Math.cos(a) * d; if (sd(x, z) > 1 && free(x, z, 1.5)) { used.push({ x, z, r: 1.5 }); palm(x, z, rand(0.8, 1.05)); } }
    for (let i = 0; i < 16; i++) { const p = place(0.5, 0.2, null, 2.5); if (p) reeds(p.x, p.z); }
    for (let i = 0; i < n(10); i++) { const p = placeRim(); if (p) mesa(p.x, p.z, rand(1.1, 1.8)); }
    // toczące się biegacze (kule suchych gałązek)
    for (let i = 0; i < 4; i++) {
      const tw = new T.Mesh(blob(0.7, 0.5, 1), M(0xa8875a, 1, { wireframe: true }));
      const st = { x: rand(-MAPR, MAPR), z: rand(-MAPR, MAPR), v: rand(2.5, 4.5) };
      tw.castShadow = true; group.add(tw);
      W.anim.push((dt, t) => { st.x += st.v * dt; if (st.x > MAPR + 10) { st.x = -MAPR - 10; st.z = rand(-MAPR, MAPR); }
        tw.position.set(st.x, Math.max(H(st.x, st.z), 0) + 0.7 + Math.abs(Math.sin(t * 3 + st.z)) * 0.5, st.z + Math.sin(t * 0.7 + i) * 2); tw.rotation.z -= st.v * dt / 0.7; });
    }
  } else if (G === 'meadow') {
    for (let i = 0; i < n(12); i++) { const p = place(2.8, 3); if (p) oak(p.x, p.z, rand(0.85, 1.25)); }
    for (let i = 0; i < n(8); i++) { const p = place(1.6, 3); if (p) birch(p.x, p.z, rand(0.85, 1.2)); }
    for (let i = 0; i < n(16); i++) { const p = place(1.4, 2); if (p) bush(p.x, p.z, rand(0.7, 1.3)); }
    for (let i = 0; i < 12; i++) { const p = place(1, 2); if (p) mushroom(p.x, p.z, rand(0.9, 1.7), Math.random() < 0.7); }
    for (let i = 0; i < 9; i++) { const p = place(1.2, 2); if (p) rock(p.x, p.z, rand(0.5, 1.1), pick([0x8f908a, 0x9a9b94, 0x7f8079])); }
    for (let i = 0; i < 3; i++) { const p = place(2, 3); if (p) log(p.x, p.z, rand(0.8, 1.1)); }
    for (let i = 0; i < 3; i++) { const p = place(4, 4); if (p) fence(p.x, p.z, rand(5, 9), rand(0, 3.14)); }
    for (let i = 0; i < 40; i++) { const p = place(0.5, 0.2, null, 2.2); if (p) reeds(p.x, p.z); }
    for (let i = 0; i < 26; i++) { const z = rand(-MAPR, MAPR), s0 = W.waterShapes[0]; const x = s0.x + Math.sin(z * 0.05) * 7 + Math.sin(z * 0.13 + 1) * 2 + rand(-3.5, 3.5); if (sd(x, z) < -1.2) lilyPad(x, z); }
    // drewniany mostek przez rzekę
    { const z0 = 6, s0 = W.waterShapes[0], cx = s0.x + Math.sin(z0 * 0.05) * 7 + Math.sin(z0 * 0.13 + 1) * 2, L = s0.w + 6;
      for (let i = 0; i < 14; i++) bs.add(new T.BoxGeometry(L / 14 - 0.06, 0.14, 2.6), 0xa07a4a, cx - L / 2 + (i + 0.5) * L / 14, 0.55 + Math.sin((i + 0.5) / 14 * Math.PI) * 0.7, z0, 0, 0, 0, 1, 1, 1, 0.1);
      for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) { const x = cx - L / 2 + i / 6 * L; bs.add(new T.BoxGeometry(0.14, 1.1, 0.14), 0x7a5a34, x, 0.9 + Math.sin(i / 6 * Math.PI) * 0.7, z0 + s * 1.25); }
    }
    for (let i = 0; i < n(22); i++) { const p = placeRim(); if (p) (Math.random() < 0.6 ? oak : birch)(p.x, p.z, rand(1, 1.4)); }
  } else if (G === 'jungle') {
    for (let i = 0; i < n(26); i++) { const p = place(3.2, 3); if (p) jungleTree(p.x, p.z, rand(0.85, 1.2)); }
    for (let i = 0; i < 6; i++) { const p = place(1.6, 2); if (p) palm(p.x, p.z, rand(0.9, 1.2)); }
    for (let i = 0; i < n(30); i++) { const p = place(1.4, 1.5); if (p) bigLeaf(p.x, p.z, rand(0.8, 1.4)); }
    for (let i = 0; i < 8; i++) { const p = place(1.2, 2); if (p) giantFlower(p.x, p.z, rand(0.8, 1.3)); }
    for (let i = 0; i < 6; i++) { const p = place(1, 2); if (p) mushroom(p.x, p.z, rand(0.8, 1.4), false); }
    for (let i = 0; i < 24; i++) { const p = place(0.5, 0.2, null, 2.2); if (p) reeds(p.x, p.z); }
    // wodospad nad jeziorkiem
    { const s0 = W.waterShapes[0], a = -0.6, wx = s0.x + Math.sin(a) * (s0.r + 2), wz = s0.z + Math.cos(a) * (s0.r + 2);
      for (let i = 0; i < 9; i++) bf.add(blob(1, 0.5, 0), pick([0x6f7470, 0x5f645f, 0x7f847c]), wx + rand(-4, 4), rand(1, 6), wz + rand(-1.5, 2.5), rand(0, 3), rand(0, 3), 0, rand(2, 3.2), rand(1.6, 2.6), rand(1.8, 2.8), 0.1);
      coll(wx, wz, 5, 8);
      const wtex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#bfe8ff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${rand(0.3, 0.9)})`; g.fillRect(rand(0, w), rand(0, h), rand(2, 6), rand(20, 60)); } });
      wtex.wrapS = wtex.wrapT = T.RepeatWrapping;
      const wf = new T.Mesh(new T.PlaneGeometry(3.4, 7.5), new T.MeshStandardMaterial({ map: wtex, transparent: true, opacity: 0.88, roughness: 0.2, emissive: 0x3a6f80, emissiveIntensity: 0.25, side: T.DoubleSide }));
      const tx = s0.x + Math.sin(a) * (s0.r - 0.4), tz = s0.z + Math.cos(a) * (s0.r - 0.4);
      wf.position.set(tx, 3.4, tz); wf.lookAt(s0.x, 3.4, s0.z); group.add(wf);
      W.anim.push(dt => { wtex.offset.y += dt * 1.4; });
      W.splash = { x: tx + (s0.x - tx) * 0.12, z: tz + (s0.z - tz) * 0.12 };
    }
    for (let i = 0; i < n(26); i++) { const p = placeRim(); if (p) jungleTree(p.x, p.z, rand(1, 1.4)); }
  } else if (G === 'city') {
    buildCity();
  } else if (G === 'beach') {
    for (let i = 0; i < n(12); i++) { const p = place(2, 4, null, 26); if (p) palm(p.x, p.z, rand(0.9, 1.25)); }
    for (let i = 0; i < 7; i++) { const p = place(2.4, 1.2, null, 8); if (p) umbrella(p.x, p.z); }
    { const p = place(3, 2, null, 10); if (p) sandcastle(p.x, p.z); }
    { const p = place(2, 3, null, 12); if (p) lifeguard(p.x, p.z); }
    for (let i = 0; i < 14; i++) { const p = place(0.6, 0.4, null, 10); if (p) starfish(p.x, p.z); }
    for (let i = 0; i < 22; i++) { const p = place(0.4, 0.4, null, 12); if (p) shell(p.x, p.z); }
    for (let i = 0; i < 8; i++) { const p = place(1.5, 3); if (p) rock(p.x, p.z, rand(0.7, 1.6), pick([0x8f8a80, 0x9a958a])); }
    for (let i = 0; i < 6; i++) { const z = rand(-MAPR + 8, MAPR - 8), x = rand(6, MAPR - 6); if (sd(x, z) < -4) rock(x, z, rand(1, 2.2), 0x6f6f6a); }
    for (let i = 0; i < n(14); i++) { const p = placeRim(); if (p && p.x < 0) palm(p.x, p.z, rand(1, 1.3)); }
    // żaglówka na horyzoncie
    const boat = new T.Group();
    const hull = new T.Mesh(new T.BoxGeometry(2, 1, 6), M(0xffffff, 0.5)); hull.position.y = 0.3; boat.add(hull);
    const mast = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 7, 6), M(0x8a6a4a)); mast.position.y = 4; boat.add(mast);
    const sailG = new T.BufferGeometry(); sailG.setAttribute('position', new T.Float32BufferAttribute([0, 0.8, 0.2, 0, 7.2, 0.2, 0, 0.8, -2.6], 3)); sailG.computeVertexNormals();
    const sail = new T.Mesh(sailG, M(0xfff6e6, 0.7, { side: T.DoubleSide })); boat.add(sail);
    boat.position.set(MAPR + 45, 0, -20); group.add(boat);
    W.anim.push((dt, t) => { boat.position.z = -20 + Math.sin(t * 0.03) * 40; boat.rotation.z = Math.sin(t * 1.1) * 0.05; boat.position.y = Math.sin(t * 1.3) * 0.15; });
  }

  // ---------- miasto ----------
  function buildCity() {
    const RW = 7, lines = [-30, 0, 30];
    const asphalt = M(0x3b3f46, 0.92), walk = M(0xb8b4aa, 0.9);
    const dash = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#3b3f46'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2e9c8'; g.fillRect(w / 2 - 3, 0, 6, h * 0.5); });
    dash.wrapS = dash.wrapT = T.RepeatWrapping;
    const roadMat = new T.MeshStandardMaterial({ map: dash, roughness: 0.92 });
    for (const c of lines) {
      for (const vert of [true, false]) {
        const L = (MAPR + 12) * 2;
        const tx = dash.clone(); tx.needsUpdate = true; tx.repeat.set(1, L / 8);
        const m = new T.Mesh(new T.PlaneGeometry(RW, L), roadMat.clone()); m.material.map = tx;
        m.rotation.x = -Math.PI / 2; if (!vert) m.rotation.z = Math.PI / 2;
        m.position.set(vert ? c : 0, 0.27 + (vert ? 0 : 0.005), vert ? 0 : c); m.receiveShadow = true; group.add(m);
        if (vert) W.roads.push({ x0: c - RW / 2, x1: c + RW / 2, z0: -MAPR - 12, z1: MAPR + 12 });
        else W.roads.push({ x0: -MAPR - 12, x1: MAPR + 12, z0: c - RW / 2, z1: c + RW / 2 });
        for (const s of [-1, 1]) {
          const sw = new T.Mesh(new T.BoxGeometry(vert ? 2 : L, 0.18, vert ? L : 2), walk);
          sw.position.set(vert ? c + s * (RW / 2 + 1) : 0, 0.3, vert ? 0 : c + s * (RW / 2 + 1)); sw.receiveShadow = true; group.add(sw);
        }
      }
    }
    for (const r of W.roads) { r.x0 -= 2; r.x1 += 2; r.z0 -= 2; r.z1 += 2; }   // z chodnikami
    // przejścia dla pieszych
    for (const cx of lines) for (const cz of lines) for (let i = 0; i < 5; i++) {
      bs.add(new T.BoxGeometry(0.6, 0.02, 2.4), 0xf2f2ee, cx - 1.6 + i * 0.8, 0.29, cz + 6.2); bs.add(new T.BoxGeometry(0.6, 0.02, 2.4), 0xf2f2ee, cx - 1.6 + i * 0.8, 0.29, cz - 6.2);
    }
    const win = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const gx = x * 64 + 14, gy = y * 64 + 14; g.fillStyle = '#5f7f9f'; g.fillRect(gx, gy, 36, 40);
        const gr = g.createLinearGradient(gx, gy, gx + 36, gy + 40); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(gx, gy, 36, 40);
        g.fillStyle = '#d8d8d8'; g.fillRect(gx - 2, gy + 40, 40, 4);
      }
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, 8);
    });
    win.wrapS = win.wrapT = T.RepeatWrapping;
    const pal = [0xf3d9c0, 0xc9dcef, 0xf0e6c8, 0xd9c9e8, 0xcfe6d4, 0xf2c9b8, 0xe8e8e0];
    const bmats = pal.map(c => new T.MeshStandardMaterial({ color: c, map: win, roughness: 0.75 }));
    const blocks = [[-58, -33.5], [-26.5, -3.5], [3.5, 26.5], [33.5, 58]];
    const parks = new Set(['1,1', '2,2', '0,3', '3,0']);   // 1,1 — kwartał ze stawem i fontanną
    W.parks = [];
    blocks.forEach((bx, i) => blocks.forEach((bz, j) => {
      const x0 = bx[0] + 1.5, x1 = bx[1] - 1.5, z0 = bz[0] + 1.5, z1 = bz[1] - 1.5;
      if (parks.has(i + ',' + j) || (W.spawn.x > x0 && W.spawn.x < x1 && W.spawn.z > z0 && W.spawn.z < z1)) { W.parks.push({ x0, x1, z0, z1 }); return; }
      const nx = (x1 - x0) > 18 ? 2 : 1, nz = (z1 - z0) > 18 ? 2 : 1;
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        if (Math.random() < 0.18) continue;
        if (sd(x0 + (x1 - x0) / nx * (a + 0.5), z0 + (z1 - z0) / nz * (b + 0.5)) < 12) continue;
        const cw = (x1 - x0) / nx, cd = (z1 - z0) / nz, w = cw * rand(0.62, 0.86), d = cd * rand(0.62, 0.86), h = rand(7, 27);
        const cx = x0 + cw * (a + 0.5), cz = z0 + cd * (b + 0.5);
        const geo = new T.BoxGeometry(w, h, d), uv = geo.attributes.uv;
        const fw = [d, d, w, w, w, w], fh = [h, h, d, d, h, h];   // px nx py ny pz nz
        for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
          const ii = f * 4 + v;
          if (f === 2 || f === 3) uv.setXY(ii, 0.01, 0.01); else uv.setXY(ii, uv.getX(ii) * fw[f] / 10.4, uv.getY(ii) * fh[f] / 13.2);
        }
        const m = new T.Mesh(geo, pick(bmats)); m.position.set(cx, 0.25 + h / 2, cz); m.castShadow = true; m.receiveShadow = true; group.add(m);
        bs.add(new T.BoxGeometry(w + 0.3, 0.5, d + 0.3), 0x8a8f96, cx, 0.25 + h + 0.25, cz);
        if (Math.random() < 0.7) bs.add(new T.BoxGeometry(rand(1.2, 2.4), rand(0.8, 1.6), rand(1.2, 2.4)), 0x9aa0a8, cx + rand(-w / 4, w / 4), 0.25 + h + 0.9, cz + rand(-d / 4, d / 4));
        if (Math.random() < 0.4) { bs.add(new T.CylinderGeometry(0.8, 0.8, 1.6, 10), 0x7a5a3a, cx - w / 4, 0.25 + h + 1.8, cz + d / 4); bs.add(new T.ConeGeometry(0.9, 0.6, 10), 0x5a3a2a, cx - w / 4, 0.25 + h + 2.9, cz + d / 4); }
        W.boxes.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, h: h + 0.8 });
      }
    }));
    // parki: trawniki z drzewami, ławki
    for (const p of W.parks) {
      for (let i = 0; i < 5; i++) { const x = rand(p.x0 + 2, p.x1 - 2), z = rand(p.z0 + 2, p.z1 - 2); if (free(x, z, 2.5) && sd(x, z) > 2) { used.push({ x, z, r: 2.5 }); (Math.random() < 0.5 ? oak : birch)(x, z, rand(0.8, 1.05)); } }
      for (let i = 0; i < 3; i++) { const x = rand(p.x0 + 2, p.x1 - 2), z = rand(p.z0 + 2, p.z1 - 2); if (free(x, z, 1.5) && sd(x, z) > 1.5) { used.push({ x, z, r: 1.5 }); bush(x, z, rand(0.7, 1)); } }
      { const x = (p.x0 + p.x1) / 2 + rand(-4, 4), z = p.z1 - 1.2; if (free(x, z, 1.5)) { bs.add(new T.BoxGeometry(2.2, 0.12, 0.6), 0xa0703a, x, 0.75, z); bs.add(new T.BoxGeometry(2.2, 0.5, 0.1), 0xa0703a, x, 1.05, z + 0.3); for (const s of [-1, 1]) bs.add(new T.BoxGeometry(0.1, 0.5, 0.5), 0x333333, x + s * 0.95, 0.5, z); } }
    }
    // latarnie i auta przy ulicach
    for (const c of lines) for (let t = -MAPR + 6; t < MAPR; t += 13) {
      for (const [x, z] of [[c + 5.6, t], [t, c + 5.6]]) {
        if (!(Math.abs(x) < MAPR && Math.abs(z) < MAPR)) continue;
        if (lines.some(l => Math.abs((x === c + 5.6 ? z : x) - l) < 6)) continue;
        bs.add(new T.CylinderGeometry(0.08, 0.12, 4.6, 6), 0x3a3f46, x, 0.25 + 2.3, z);
        bs.add(new T.SphereGeometry(0.28, 10, 8), 0xfff3c0, x, 0.25 + 4.7, z);
        coll(x, z, 0.3, 5);
      }
    }
    const carCols = [0xe8382f, 0x2f6fd0, 0xffc53a, 0xf3f3f3, 0x3fae4f, 0x222831];
    for (let i = 0; i < 9; i++) {
      const c = pick(lines), t = rand(-MAPR + 8, MAPR - 8), vert = Math.random() < 0.5;
      const x = vert ? c - 2 : t, z = vert ? t : c - 2;
      if (lines.some(l => Math.abs(t - l) < 8)) continue;
      const rot = vert ? 0 : Math.PI / 2, col = pick(carCols);
      bs.add(new T.BoxGeometry(1.8, 0.8, 3.8), col, x, 0.25 + 0.75, z, 0, rot, 0);
      bs.add(new T.BoxGeometry(1.6, 0.7, 2.0), col, x, 0.25 + 1.45, z, 0, rot, 0, 1, 1, 1);
      bs.add(new T.BoxGeometry(1.62, 0.5, 1.6), 0x9fc3df, x, 0.25 + 1.45, z, 0, rot, 0);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const wx = vert ? x + a * 0.85 : x + b * 1.2, wz = vert ? z + b * 1.2 : z + a * 0.85;
        bs.add(new T.CylinderGeometry(0.38, 0.38, 0.3, 10), 0x1a1a1a, wx, 0.25 + 0.38, wz, 0, rot, Math.PI / 2);
      }
      W.boxes.push({ x0: x - (vert ? 1 : 2), x1: x + (vert ? 1 : 2), z0: z - (vert ? 2 : 1), z1: z + (vert ? 2 : 1), h: 2.1 });
    }
    // fontanna w stawie
    { const s0 = W.waterShapes[0]; bs.add(new T.CylinderGeometry(1.1, 1.4, 1.2, 14), 0xd8d4c8, s0.x, 0.3, s0.z); bs.add(new T.CylinderGeometry(0.3, 0.4, 2.2, 10), 0xd8d4c8, s0.x, 1.4, s0.z); bs.add(new T.CylinderGeometry(0.9, 0.5, 0.4, 14), 0xd8d4c8, s0.x, 2.6, s0.z); coll(s0.x, s0.z, 1.4, 3); W.fountain = { x: s0.x, z: s0.z }; }
    // wysokie budynki za granicą planszy
    for (let i = 0; i < 26; i++) {
      const p = placeRim(); if (!p) continue;
      const w = rand(6, 11), h = rand(14, 40);
      const geo = new T.BoxGeometry(w, h, w), uv = geo.attributes.uv;
      for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const ii = f * 4 + v; if (f === 2 || f === 3) uv.setXY(ii, 0.01, 0.01); else uv.setXY(ii, uv.getX(ii) * w / 10.4, uv.getY(ii) * h / 13.2); }
      const m = new T.Mesh(geo, pick(bmats)); m.position.set(p.x, p.y + h / 2, p.z); group.add(m);
    }
  }

  // ---------- trawa i kwiaty (instancje, kołysane wiatrem) ----------
  const gcfg = th.grass;
  if (gcfg && gcfg.n) {
    const N = Math.round(gcfg.n * (LOW ? 0.55 : 1));
    const geo = grassTuft(7), mesh = new T.InstancedMesh(geo, windMat(), N);
    let c = 0; const col = new T.Color();
    for (let i = 0; i < N * 3 && c < N; i++) {
      const x = rand(-MAPR - 14, MAPR + 14), z = rand(-MAPR - 14, MAPR + 14), s = sd(x, z);
      if (s < (th.key === 'beach' ? 7 : 0.6)) continue;
      if (th.key === 'beach' && s < 16 && Math.random() < 0.8) continue;
      if (th.city && !W.parks.some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1)) continue;
      if (!th.city && W.roads.some(r => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)) continue;
      if (Math.hypot(x - W.spawn.x, z - W.spawn.z) < 2.5) continue;
      const h = rand(gcfg.h[0], gcfg.h[1]) * (0.7 + fbm(x * 0.1, z * 0.1) * 0.6);
      _e.set(0, rand(0, 6.28), 0); _q.setFromEuler(_e); _v.set(x, H(x, z) - 0.05, z); _s.set(rand(0.8, 1.3), h, rand(0.8, 1.3));
      _m4.compose(_v, _q, _s); mesh.setMatrixAt(c, _m4); col.set(pick(gcfg.col)).multiplyScalar(rand(0.85, 1.1)); mesh.setColorAt(c, col); c++;
    }
    mesh.count = c; mesh.receiveShadow = true; mesh.frustumCulled = false; group.add(mesh);
  }
  const nf = Math.round((th.flowers || 0) * (LOW ? 0.6 : 1));
  if (nf) {
    const variants = th.key === 'jungle' ? [0xff4a3a, 0xff8a2a, 0xff5fa0] : th.key === 'savanna' ? [0xffe14a, 0xffffff, 0xff9d3a] : [0xff6b9d, 0xffe14a, 0xffffff, 0xb07dff, 0xff9d3a];
    variants.forEach(vc => {
      const N = Math.round(nf / variants.length), geo = flowerGeo(vc), mesh = new T.InstancedMesh(geo, windMat(), N);
      let c = 0;
      for (let i = 0; i < N * 4 && c < N; i++) {
        const x = rand(-MAPR, MAPR), z = rand(-MAPR, MAPR);
        if (sd(x, z) < 1.5) continue;
        if (th.city && !W.parks.some(p => x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1)) continue;
        if (!free(x, z, 0.3) && Math.random() < 0.8) continue;
        const s = rand(0.55, 1.05) * (th.key === 'jungle' ? 1.4 : 1);
        _e.set(0, rand(0, 6.28), 0); _q.setFromEuler(_e); _v.set(x, H(x, z) - 0.03, z); _s.set(s, s, s);
        _m4.compose(_v, _q, _s); mesh.setMatrixAt(c++, _m4);
      }
      mesh.count = c; mesh.frustumCulled = false; group.add(mesh);
    });
  }
  // paprocie w dżungli
  if (th.key === 'jungle') {
    const N = LOW ? 160 : 320, mesh = new T.InstancedMesh(fernGeo(), windMat(), N);
    let c = 0;
    for (let i = 0; i < N * 3 && c < N; i++) {
      const x = rand(-MAPR - 10, MAPR + 10), z = rand(-MAPR - 10, MAPR + 10);
      if (sd(x, z) < 1 || Math.hypot(x - W.spawn.x, z - W.spawn.z) < 4) continue;
      const s = rand(0.8, 1.6);
      _e.set(0, rand(0, 6.28), 0); _q.setFromEuler(_e); _v.set(x, H(x, z) - 0.05, z); _s.set(s, s, s);
      _m4.compose(_v, _q, _s); mesh.setMatrixAt(c++, _m4);
    }
    mesh.count = c; mesh.frustumCulled = false; mesh.receiveShadow = true; group.add(mesh);
  }

  bs.build(group); bf.build(group);

  // ---------- chmury ----------
  {
    const cm = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xb8c8d8, emissiveIntensity: 0.35, flatShading: true, fog: false, transparent: true, opacity: 0.96 });
    const clouds = [];
    for (let i = 0; i < (LOW ? 8 : 13); i++) {
      const parts = []; const nb = 4 + Math.floor(Math.random() * 4);
      for (let j = 0; j < nb; j++) { const g = blob(rand(4, 7.5), 0.2, 1); colorize(g, 0xffffff); g.translate(j * 5 - nb * 2.5 + rand(-1, 1), rand(-0.6, 1.8), rand(-2.5, 2.5)); g.scale(1, 0.6, 1); parts.push(g); }
      const cl = new T.Mesh(merge(parts), cm); parts.forEach(p => p.dispose());
      cl.position.set(rand(-260, 260), rand(55, 85), rand(-260, 260)); cl.scale.setScalar(rand(0.8, 1.5)); group.add(cl); clouds.push(cl);
    }
    W.anim.push(dt => { for (const cl of clouds) { cl.position.x += dt * 1.6; if (cl.position.x > 280) cl.position.x = -280; } });
  }

  // ---------- motyle ----------
  if (['meadow', 'jungle', 'savanna', 'city'].includes(th.key)) {
    const cnt = th.key === 'meadow' ? 14 : th.key === 'jungle' ? 10 : 6;
    const wingG = new T.CircleGeometry(0.34, 10); wingG.translate(0.3, 0, 0);
    for (let i = 0; i < cnt; i++) {
      const col = pick(th.key === 'jungle' ? [0x2f6fff, 0xff7a2a, 0x3fe0c0] : [0xffd23a, 0xff8ac0, 0xffffff, 0x8fbfff, 0xff9a3a]);
      const mat = new T.MeshStandardMaterial({ color: col, roughness: 0.6, side: T.DoubleSide, emissive: col, emissiveIntensity: 0.15 });
      const b = new T.Group(), L = new T.Mesh(wingG, mat), R = new T.Mesh(wingG, mat);
      R.scale.x = -1; L.rotation.x = R.rotation.x = -Math.PI / 2; b.add(L, R);
      const body = new T.Mesh(new T.CapsuleGeometry(0.04, 0.3, 2, 6), M(0x222222)); body.rotation.x = Math.PI / 2; b.add(body);
      const st = { hx: rand(-MAPR + 6, MAPR - 6), hz: rand(-MAPR + 6, MAPR - 6), a: rand(0, 6), r: rand(3, 9), sp: rand(0.25, 0.5), ph: rand(0, 6) };
      group.add(b);
      W.anim.push((dt, t) => {
        st.a += dt * st.sp;
        const x = st.hx + Math.cos(st.a) * st.r + Math.sin(t * 0.9 + st.ph) * 1.5, z = st.hz + Math.sin(st.a * 1.3) * st.r;
        b.position.set(x, Math.max(H(x, z), 0) + 1.4 + Math.sin(t * 2.3 + st.ph) * 0.6, z);
        b.rotation.y = -st.a * 1.1;
        const f = Math.sin(t * 17 + st.ph) * 0.9; L.rotation.y = f; R.rotation.y = -f;
      });
    }
  }

  // ---------- minimapa (tło rysowane raz) ----------
  {
    const S = 200, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S), col = new T.Color();
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = -MAPR + (i + 0.5) / S * MAPR * 2, z = -MAPR + (j + 0.5) / S * MAPR * 2, s = sd(x, z), h = heightAt(x, z);
      if (s < 0 && h < 0) col.set(th.waterCol).lerp(new T.Color(0x0a3a5a), smooth(0, 6, -s) * 0.35);
      else groundColor(x, z, h, s, col);
      const o = (j * S + i) * 4; const cs = col.clone().convertLinearToSRGB();
      img.data[o] = cs.r * 255; img.data[o + 1] = cs.g * 255; img.data[o + 2] = cs.b * 255; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const k2 = S / (MAPR * 2), X = x => (x + MAPR) * k2;
    g.fillStyle = 'rgba(70,74,82,.95)';
    for (const r of W.roads) g.fillRect(X(r.x0 + 2), X(r.z0 + 2), (r.x1 - r.x0 - 4) * k2, (r.z1 - r.z0 - 4) * k2);
    g.fillStyle = 'rgba(60,64,80,.85)';
    for (const b of W.boxes) g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * k2, (b.z1 - b.z0) * k2);
    g.fillStyle = 'rgba(20,60,25,.55)';
    for (const o of W.colliders) if (o.r > 0.3 && o.r < 3) { g.beginPath(); g.arc(X(o.x), X(o.z), Math.max(1.2, o.r * k2 * 1.6), 0, 7); g.fill(); }
    W.miniBg = c;
  }

  scene.add(group);
  W.update = function (dt, t) { WIND.value = t; for (const f of W.anim) f(dt, t); };
  W.dispose = function () { scene.remove(group); disposeTree(group); };
  W.H = heightAt;
  return W;
};

// ---------- trawa, kwiaty, paprocie ----------
const WIND = { value: 0 };
function windMat() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: T.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = WIND;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hh = clamp(position.y, 0.0, 2.0);
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float wv = sin(uTime * 1.7 + ip.x * 0.32 + ip.z * 0.21) * 0.6 + sin(uTime * 2.9 + ip.x * 0.7 - ip.z * 0.5) * 0.25;
      transformed.x += wv * 0.16 * hh * hh;
      transformed.z += wv * 0.10 * hh * hh;`);
  };
  return mat;
}
function grassTuft(n) {
  const pos = [], col = [], nor = [], idx = [];
  for (let b = 0; b < n; b++) {
    const a = b / n * Math.PI * 2 + Math.random() * 0.8, off = Math.random() * 0.14, lean = 0.12 + Math.random() * 0.3;
    const ox = Math.cos(a) * off, oz = Math.sin(a) * off, dx = Math.cos(a + 0.6), dz = Math.sin(a + 0.6), wx = -dz, wz = dx;
    const h0 = 0.75 + Math.random() * 0.25, base = pos.length / 3;
    for (let k = 0; k <= 2; k++) {
      const t = k / 2, w = 0.075 * (1 - t * 0.9), bend = lean * t * t, y = t * h0;
      const cx = ox + dx * bend, cz = oz + dz * bend;
      pos.push(cx - wx * w, y, cz - wz * w, cx + wx * w, y, cz + wz * w);
      const v = 0.62 + 0.45 * t; col.push(v, v, v, v, v, v); nor.push(0, 1, 0, 0, 1, 0);
    }
    for (let k = 0; k < 2; k++) { const i = base + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
function flowerGeo(petal) {        // lekki kwiatek (~60 trójkątów): łodyżka, listek, 5 płaskich płatków, środek
  const parts = [];
  const stem = new T.CylinderGeometry(0.015, 0.02, 1, 4, 1, true); stem.translate(0, 0.5, 0); colorize(stem, 0x3f8f3a); parts.push(stem);
  const leaf = new T.CircleGeometry(0.09, 5); leaf.scale(1, 2.2, 1); leaf.rotateX(-1.1); leaf.translate(0, 0.35, 0.16); colorize(leaf, 0x4f9f3f); parts.push(leaf);
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2, p = new T.CircleGeometry(0.1, 6); p.scale(0.62, 1, 1); p.translate(0, 0.09, 0); p.rotateX(-Math.PI / 2 + 0.25); p.rotateY(a); p.translate(0, 1.0, 0);
    colorize(p, petal); parts.push(p);
  }
  const c = new T.SphereGeometry(0.05, 5, 3); c.translate(0, 1.03, 0); colorize(c, 0xffc21a); parts.push(c);
  parts.forEach(p => { if (p.attributes.uv) p.deleteAttribute('uv'); });
  const g = merge(parts); parts.forEach(p => p.dispose()); return g;
}
function fernGeo() {
  const parts = [];
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + Math.random() * 0.3;
    for (let j = 0; j < 6; j++) {
      const t = (j + 0.5) / 6, d = t * 1.1, y = Math.sin(t * 2.4) * 0.55 + 0.05;
      const l = new T.CircleGeometry(0.16 * (1 - t * 0.5), 5); l.rotateX(-Math.PI / 2); l.scale(1.6, 1, 0.55); l.rotateZ(-0.3 + t * 0.6); l.rotateY(a + Math.PI / 2);
      l.translate(Math.sin(a) * d, y, Math.cos(a) * d); colorize(l, t < 0.5 ? 0x2f8a35 : 0x4fae46); if (l.attributes.uv) l.deleteAttribute('uv'); parts.push(l);
    }
  }
  const g = merge(parts); parts.forEach(p => p.dispose()); return g;
}

function disposeTree(g) {
  g.traverse(o => {
    if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (m.userData && m.userData.keep) continue;
      for (const k of ['map', 'normalMap', 'clearcoatNormalMap']) if (m[k] && !(m[k].userData && m[k].userData.keep)) m[k].dispose();
      m.dispose();
    }
  });
}
WB.disposeTree = disposeTree;

// ---------- niebo (gradient + słońce) ----------
WB.makeSky = function (sky, sunDir) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new T.Color(sky.top) }, hor: { value: new T.Color(sky.hor) }, bot: { value: new T.Color(sky.bot) },
      sunDir: { value: sunDir.clone().normalize() }, sunCol: { value: new T.Color(sky.sun || 0xfff1d0) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = h > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 0.55, h), 0.6)) : mix(hor, bot, smoothstep(0.0, -0.2, h));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        c += sunCol * (pow(s, 900.0) * 8.0 + pow(s, 22.0) * 0.32 + pow(s, 4.0) * 0.07);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const m = new T.Mesh(new T.SphereGeometry(480, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
};
})();
