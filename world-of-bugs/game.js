/* The World of Bugs — gra 3D (three.js r160, moduły: wob-world.js, wob-animals.js).
   1 Unit = 1 mapa: Betty (biedronka, model models/betty.glb) zbiera 6 baniek ze słówkami
   (na górze polskie słowo → wleć w bańkę z angielskim), potem quiz przy 📚. Zwierzęta z dialogami,
   Dzikie Komary (gonią — wpisz 3 słówka, żeby uciec), gwiazdki i zapis postępu na urządzeniu.
   Słownictwo z ../data.js (BOOKS): joinbugsteam1 / bugsteam2 / bugsteam3. */
(function () {
'use strict';
const T = window.THREE, WB = window.WOB;
const $ = id => document.getElementById(id);
if (!T || !WB || !WB.buildWorld) { const l = $('loading'); if (l) l.textContent = '😕 Nie udało się wczytać gry. Odśwież stronę.'; return; }
const { clamp, rand, pick, smooth } = WB.U;
const MAPR = WB.MAPR;
const LOW = WB.LOW = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 560 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
const FLY_H = 4.4, BUBBLES = 6;
const SUN_DIR = new T.Vector3(0.5, 0.78, 0.38).normalize();
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- podręczniki ----------
const BOOK_DEFS = [
  { id: 'joinbugsteam1', lv: 'Bugs Team 1', em: '🐛', cls: 'b1', desc: 'Szkoła, zabawki, jedzenie, rodzina, zwierzęta…' },
  { id: 'bugsteam2', lv: 'Bugs Team 2', em: '🐝', cls: 'b2', desc: 'Ubrania, dom, czynności, miasto…' },
  { id: 'bugsteam3', lv: 'Bugs Team 3', em: '🦋', cls: 'b3', desc: 'Zwierzęta, przyroda, przymiotniki…' },
];
const EMO = /\p{Extended_Pictographic}/u;
function wordObj(w) {
  const e = w[2];
  const em = (typeof e === 'string' && e.length <= 14 && EMO.test(e) && !/[a-ząćęłńóśźż]{2}/i.test(e)) ? e : '';
  return { pl: String(w[0]).trim(), en: String(w[1]).trim(), em };
}
function unitKeysOf(b) { return Object.keys(b.units || {}).filter(k => /^unit\d+$/.test(k)).sort((a, c) => (+a.slice(4)) - (+c.slice(4))); }
function unitWords(b, uk) { return ((b.units[uk] || {}).words || []).filter(w => w && w[0] && w[1]).map(wordObj); }
// angielski do wyświetlania: pierwszy wariant (/); zdania (z . ? !) zostają w całości
function cleanEN(en) { let s = String(en || '').split('/')[0].trim(); if (!/[.?!]/.test(s) && s.includes(',')) s = s.split(',')[0].trim(); return s; }
function normEN(s) { return String(s || '').toLowerCase().replace(/[’`´]/g, "'").replace(/[.!?,;:"]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(a|an|the|to) /, ''); }
function answersOf(en) {
  const out = new Set(), raw = String(en || ''), sentence = /[.?!]/.test(raw);
  for (const a of raw.split('/')) {
    const parts = sentence ? [a] : a.split(',').concat([a]);
    for (const p of parts) for (const v of [p, p.replace(/\([^)]*\)/g, ' '), p.replace(/[()]/g, '')]) { const n = normEN(v); if (n) out.add(n); }
  }
  return out;
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- postęp (gwiazdki) na urządzeniu ----------
function login() { try { return sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) { return ''; } }
const progKey = () => 'wob_progress_v2_' + (login() || 'guest');
function loadProg() { try { return JSON.parse(localStorage.getItem(progKey()) || '{}') || {}; } catch (e) { return {}; } }
function saveStars(bookId, uk, stars) {
  const p = loadProg(); p[bookId] = p[bookId] || {};
  if ((p[bookId][uk] || 0) < stars) p[bookId][uk] = stars;
  try { localStorage.setItem(progKey(), JSON.stringify(p)); } catch (e) {}
}

// ---------- stan ----------
let renderer, scene, camera, sun, hemi, sky = null, envRT = null, pmrem;
let W = null, book = null, units = [], unitIdx = 0, mission = null;
let animals = [], mosquitoes = [], bubbles = [], marker = null, arrow = null, pollen = null;
let running = false, paused = false, score = 0, combo = 0, correctTotal = 0, gameT = 0;
const talked = new Set();
window.WOB_STATS = { get score() { return score; }, get correct() { return correctTotal; } };   // game-stats.js
const clock = new T.Clock();
const key = {};
let camYaw = 0, camPitch = 0.4, camDist = 10, camDistT = 10;
const camTarget = new T.Vector3();
const tmpV = new T.Vector3();

// ---------- renderer ----------
function initThree() {
  renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: !(LOW && devicePixelRatio >= 2), powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.4 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1200);
  hemi = new T.HemisphereLight(0xdfeeff, 0x6b6a4c, 0.7); scene.add(hemi);
  sun = new T.DirectionalLight(0xfff1d6, 3.0); sun.castShadow = true;
  const S = LOW ? 1024 : 2048; sun.shadow.mapSize.set(S, S);
  const sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 220;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  pmrem = new T.PMREMGenerator(renderer);
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); sizeMini(); });
}
function setAtmosphere(th) {
  if (sky) { scene.remove(sky); sky.geometry.dispose(); sky.material.dispose(); }
  sky = WB.makeSky(th.sky, SUN_DIR); scene.add(sky);
  scene.fog = new T.Fog(th.sky.hor, th.fog[0], th.fog[1]);
  scene.background = new T.Color(th.sky.hor);
  renderer.toneMappingExposure = th.exposure || 1;
  hemi.color.set(th.sky.hor).lerp(new T.Color(0xffffff), 0.4); hemi.groundColor.set(th.ground.b).multiplyScalar(0.55);
  sun.color.set(th.sky.sun || 0xfff1d6);
  // mapa otoczenia (odbicia w pancerzu Betty, wodzie i bańkach)
  if (envRT) { envRT.dispose(); envRT = null; }
  const es = new T.Scene(), sk = WB.makeSky(th.sky, SUN_DIR); es.add(sk);
  const gnd = new T.Mesh(new T.CircleGeometry(400, 24), new T.MeshBasicMaterial({ color: th.ground.a })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -30; es.add(gnd);
  envRT = pmrem.fromScene(es, 0, 0.1, 1000); scene.environment = envRT.texture;
  sk.geometry.dispose(); sk.material.dispose(); gnd.geometry.dispose(); gnd.material.dispose();
}

// ---------- napisy (sprite) ----------
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrapText(s, max) {
  if (s.length <= max) return [s];
  const words = s.split(' '); let best = [s], bd = 1e9;
  for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), d = Math.abs(a.length - b.length); if (d < bd) { bd = d; best = [a, b]; } }
  return best;
}
function textSprite(text, o) {
  o = o || {};
  const fs = o.fs || 58, pad = fs * 0.5, font = `800 ${fs}px Nunito, system-ui, sans-serif`;
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = font;
  const lines = wrapText(String(text), o.max || 20), lh = fs * 1.2;
  const w = Math.min(1600, Math.ceil(Math.max(...lines.map(l => g.measureText(l).width)) + pad * 2)), h = Math.ceil(lines.length * lh + pad * 1.1);
  c.width = w; c.height = h; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (o.bg !== false) { roundRect(g, 4, 4, w - 8, h - 8, Math.min(h / 2 - 4, 46)); g.fillStyle = o.bg || 'rgba(8,30,44,.8)'; g.fill(); g.lineWidth = 6; g.strokeStyle = o.border || 'rgba(143,232,255,.95)'; g.stroke(); }
  else { g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,.55)'; lines.forEach((l, i) => g.strokeText(l, w / 2, pad * 0.55 + lh * (i + 0.5))); }
  g.fillStyle = o.color || '#fff'; lines.forEach((l, i) => g.fillText(l, w / 2, pad * 0.55 + lh * (i + 0.5)));
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  const hh = (o.h || 0.75) * (h / (lh + pad * 1.1)); sp.scale.set(hh * w / h, hh, 1); sp.renderOrder = 5;
  return sp;
}

// ---------- Betty ----------
const betty = { root: null, tilt: null, holder: null, pos: new T.Vector3(), vel: new T.Vector3(), yaw: 0, prevYaw: 0, fly: 0, flyHeld: false, flyLock: false,
  walkPh: 0, cooldown: 0, elytra: [], wings: [], mixer: null, legs: [], ants: [], model: null, fallback: null };
const B_S = 0.72, B_LIFT = 0.3;     // skala modelu, uniesienie ciała na nogach (jednostki modelu)
const IDQ = new T.Quaternion();
function seg(mat, r, len, a, d) {
  const m = new T.Mesh(SEG_GEO, mat), dir = d.clone().normalize();
  m.scale.set(r, len, r); m.position.copy(a).addScaledVector(dir, len / 2); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); m.castShadow = true; return m;
}
const SEG_GEO = new T.CylinderGeometry(1, 0.8, 1, 8);
function buildBettyRig() {
  const root = new T.Group(), tilt = new T.Group(), holder = new T.Group();
  root.add(tilt); tilt.add(holder);
  holder.rotation.y = Math.PI;                       // w modelu głowa jest w −z, gra patrzy w +z
  holder.scale.setScalar(B_S); holder.position.y = B_LIFT * B_S;
  scene.add(root); Object.assign(betty, { root, tilt, holder });
  const black = new T.MeshStandardMaterial({ color: 0x141214, roughness: 0.38, metalness: 0.1 });
  // 6 nóg (model ich nie ma) — chód trójpodporowy
  const SPOTS = [[-1, -0.48], [-1, 0.06], [-1, 0.58], [1, -0.48], [1, 0.06], [1, 0.58]];
  SPOTS.forEach(([s, z], i) => {
    const hip = new T.Group(); hip.position.set(s * 0.66, 0.16, z); holder.add(hip);
    const fz = z < -0.2 ? -0.22 : z > 0.3 ? 0.26 : 0.02;
    const knee = new T.Vector3(s * 0.32, 0.1, fz * 0.5), foot = new T.Vector3(s * 0.48, -0.16 - B_LIFT, fz);
    hip.add(seg(black, 0.05, knee.length(), new T.Vector3(), knee));
    hip.add(seg(black, 0.038, knee.distanceTo(foot), knee, foot.clone().sub(knee)));
    const toe = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), black); toe.position.copy(foot); hip.add(toe);
    betty.legs.push({ hip, s, grp: [0, 1, 0, 1, 0, 1][i] });
  });
  // czułki z buławkami
  for (const s of [-1, 1]) {
    const a = new T.Group(); a.position.set(s * 0.16, 0.47, -1.2); holder.add(a);
    const p1 = new T.Vector3(s * 0.12, 0.2, -0.24), p2 = new T.Vector3(s * 0.22, 0.24, -0.42);
    a.add(seg(black, 0.028, p1.length(), new T.Vector3(), p1));
    a.add(seg(black, 0.024, p1.distanceTo(p2), p1, p2.clone().sub(p1)));
    const club = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), black); club.scale.set(1, 0.8, 1.5); club.position.copy(p2); a.add(club);
    betty.ants.push(a);
  }
}
function loadBetty() {
  const done = m => { if (betty.fallback) { betty.holder.remove(betty.fallback); betty.fallback = null; } betty.holder.add(m); betty.model = m; };
  try {
    new T.GLTFLoader().load('models/betty.glb', gltf => {
      const m = gltf.scene;
      m.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        const mat = o.material;
        if (mat && /vermilion/i.test(mat.name)) o.material = new T.MeshPhysicalMaterial({ color: mat.color, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, side: T.DoubleSide, envMapIntensity: 1.3 });
        else if (mat && /silk/i.test(mat.name)) { mat.depthWrite = false; o.castShadow = false; o.renderOrder = 3; }
        else if (mat && /chitin|obsidian|eyes/i.test(mat.name)) mat.envMapIntensity = 1.2;
      });
      m.traverse(o => {
        if (/^Elytron/i.test(o.name)) betty.elytra.push({ n: o, open: o.quaternion.clone() });
        else if (/^Wing/i.test(o.name)) betty.wings.push({ n: o, s: o.scale.clone() });   // węzły Wing / Wing001 (dzieci mają nazwy siatek)
      });
      betty.mixer = new T.AnimationMixer(m);
      const clip = gltf.animations.find(a => /flight/i.test(a.name)) || gltf.animations[0];
      if (clip) betty.mixer.clipAction(clip).play();
      done(m);
    }, undefined, err => { console.warn('[WoB] betty.glb', err); fallbackBetty(); });
  } catch (e) { fallbackBetty(); }
}
function fallbackBetty() {          // gdy model się nie wczyta — prosta biedronka z brył
  if (betty.model || betty.fallback) return;
  const g = new T.Group(), red = new T.MeshPhysicalMaterial({ color: 0xd8241c, roughness: 0.3, clearcoat: 1 }), black = new T.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 });
  const body = new T.Mesh(new T.SphereGeometry(1.05, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), red); body.scale.set(1.1, 0.75, 1.25); body.position.z = 0.15; g.add(body);
  const under = new T.Mesh(new T.SphereGeometry(1, 20, 10), black); under.scale.set(1.05, 0.3, 1.25); under.position.set(0, 0.12, 0.15); g.add(under);
  const head = new T.Mesh(new T.SphereGeometry(0.5, 18, 12), black); head.position.set(0, 0.35, -1.15); g.add(head);
  for (const [x, z] of [[0.45, -0.3], [-0.45, -0.3], [0.6, 0.35], [-0.6, 0.35], [0.35, 0.9], [-0.35, 0.9]]) { const d = new T.Mesh(new T.SphereGeometry(0.17, 10, 8), black); d.position.set(x, 0.66, z); d.scale.y = 0.45; g.add(d); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  betty.holder.add(g); betty.fallback = g;
}
function placeBetty(x, z, yaw) {
  betty.pos.set(x, Math.max(W.H(x, z), 0), z); betty.vel.set(0, 0, 0); betty.yaw = betty.prevYaw = yaw; betty.fly = 0;
  betty.root.position.copy(betty.pos); betty.root.rotation.y = yaw;
  camYaw = yaw; camTarget.set(x, betty.pos.y + 1, z);
}

// ---------- kolizje ----------
function collide(x, z, y) {
  const R = 0.8;
  for (const c of W.colliders) {
    if (y + 0.1 > c.h) continue;
    const dx = x - c.x, dz = z - c.z, rr = c.r + R, d2 = dx * dx + dz * dz;
    if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001; x = c.x + dx / d * rr; z = c.z + dz / d * rr; }
  }
  for (const b of W.boxes) {
    if (y + 0.1 > b.h) continue;
    if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) {
      const a = x - (b.x0 - R), c2 = (b.x1 + R) - x, d = z - (b.z0 - R), e = (b.z1 + R) - z, m = Math.min(a, c2, d, e);
      if (m === a) x = b.x0 - R; else if (m === c2) x = b.x1 + R; else if (m === d) z = b.z0 - R; else z = b.z1 + R;
    }
  }
  const L = MAPR - 1.5;
  return [clamp(x, -L, L), clamp(z, -L, L)];
}
function obstacleTop(x, z, r) {
  let top = -1e9;
  for (const c of W.colliders) { const rr = c.r + r; if ((x - c.x) ** 2 + (z - c.z) ** 2 < rr * rr && c.h > top) top = c.h; }
  for (const b of W.boxes) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && b.h > top) top = b.h;
  return top;
}

// ---------- ruch Betty ----------
function bettyInput() {
  let f = 0, r = 0;
  if (key.w || key.arrowup) f += 1; if (key.s || key.arrowdown) f -= 1;
  if (key.d || key.arrowright) r += 1; if (key.a || key.arrowleft) r -= 1;
  f += -stickV.y; r += stickV.x;
  return [f, r];
}
function updateBetty(dt, t, live) {
  const P = betty.pos;
  let f = 0, r = 0;
  if (live) [f, r] = bettyInput();
  const flyWant = live && (betty.flyHeld || betty.flyLock);
  const mag = Math.hypot(f, r), vmax = flyWant ? 15 : 8;
  let tx = 0, tz = 0;
  if (mag > 0.05) { const k = Math.max(1, mag); f /= k; r /= k; const s = Math.sin(camYaw), c = Math.cos(camYaw); tx = s * f - c * r; tz = c * f + s * r; }
  const kk = Math.min(1, dt * (mag > 0.05 ? 6 : 7));
  betty.vel.x += (tx * vmax - betty.vel.x) * kk; betty.vel.z += (tz * vmax - betty.vel.z) * kk;
  const [nx, nz] = collide(P.x + betty.vel.x * dt, P.z + betty.vel.z * dt, P.y);
  P.x = nx; P.z = nz;
  const spd = Math.hypot(betty.vel.x, betty.vel.z);
  betty.prevYaw = betty.yaw;
  if (spd > 0.4 && mag > 0.05) betty.yaw = WB.dampYaw(betty.yaw, Math.atan2(betty.vel.x, betty.vel.z), Math.min(1, dt * 9));
  // wysokość: chodzi po terenie, lata nad nim (i nad przeszkodami), nad wodą unosi się
  const gRaw = W.H(P.x, P.z), wet = gRaw < 0.03, g0 = Math.max(gRaw, 0);
  let ty;
  if (flyWant) { ty = g0 + FLY_H; const top = obstacleTop(P.x, P.z, 2.4); if (top > ty - 0.8) ty = Math.min(top + 0.9, 36); }
  else if (wet) ty = 1.0;
  else ty = gRaw;
  const air = flyWant || wet || P.y > gRaw + 0.35;
  P.y += (ty - P.y) * Math.min(1, dt * (air ? 3.2 : 16));
  if (P.y < g0) P.y = g0;
  betty.fly += ((air ? 1 : 0) - betty.fly) * Math.min(1, dt * 5);
  betty.root.position.copy(P); betty.root.rotation.y = betty.yaw;
  // pochylenie: na ziemi wg zbocza, w locie — przechył na zakrętach
  const fb = smooth(0, 1, betty.fly);
  let yr = betty.yaw - betty.prevYaw; yr = ((yr + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const s = Math.sin(betty.yaw), c = Math.cos(betty.yaw);
  const slopeP = Math.atan2(W.H(P.x + s * 0.8, P.z + c * 0.8) - W.H(P.x - s * 0.8, P.z - c * 0.8), 1.6);
  const slopeR = Math.atan2(W.H(P.x - c * 0.7, P.z + s * 0.7) - W.H(P.x + c * 0.7, P.z - s * 0.7), 1.4);
  const tp = -slopeP * (1 - fb) + (spd / 15) * 0.22 * fb, tr = slopeR * (1 - fb) + clamp(-yr / Math.max(dt, 1e-3) * 0.09, -0.55, 0.55) * fb;
  betty.tilt.rotation.x += (tp - betty.tilt.rotation.x) * Math.min(1, dt * 8);
  betty.tilt.rotation.z += (tr - betty.tilt.rotation.z) * Math.min(1, dt * 6);
  animateBetty(dt, t, spd, fb);
}
function animateBetty(dt, t, spd, fb) {
  for (const e of betty.elytra) e.n.quaternion.copy(IDQ).slerp(e.open, fb);
  const wv = fb > 0.03;
  for (const w of betty.wings) { w.n.visible = wv; const k = Math.max(0.001, fb); w.n.scale.set(w.s.x * k, w.s.y * k, w.s.z * k); }
  if (betty.mixer && wv) betty.mixer.update(dt * 0.75);
  betty.holder.position.y = B_LIFT * B_S + Math.sin(t * 7) * 0.07 * fb + (1 - fb) * Math.sin(t * 2.2) * 0.006;
  const walk = (1 - fb) * Math.min(1, spd / 3);
  betty.walkPh += dt * spd * 2.3 * (1 - fb);
  for (const L of betty.legs) {
    const p = betty.walkPh + (L.grp ? Math.PI : 0);
    const fw = Math.cos(p) * walk, lift = Math.max(0, -Math.sin(p)) * 0.38 * walk;
    const swing = fw * (1 - fb) - 0.35 * fb, raise = lift * (1 - fb) - 0.12 * fb;
    L.hip.rotation.y = L.s * swing * 0.42; L.hip.rotation.z = L.s * raise;
  }
  betty.ants.forEach((a, i) => { a.rotation.x = Math.sin(t * 3.1 + i) * 0.1 - fb * 0.25; a.rotation.y = Math.sin(t * 1.7 + i * 2) * 0.12; });
}

// ---------- kamera ----------
function updateCamera(dt) {
  camDist += (camDistT - camDist) * Math.min(1, dt * 6);
  camTarget.lerp(tmpV.set(betty.pos.x, betty.pos.y + 1.0, betty.pos.z), Math.min(1, dt * 10));
  const cp = Math.cos(camPitch);
  const cx = camTarget.x - Math.sin(camYaw) * cp * camDist, cz = camTarget.z - Math.cos(camYaw) * cp * camDist;
  let cy = camTarget.y + Math.sin(camPitch) * camDist;
  const gmin = Math.max(W.H(cx, cz), 0) + 0.8; if (cy < gmin) cy = gmin;
  camera.position.set(cx, cy, cz); camera.lookAt(camTarget);
  if (sky) sky.position.copy(camera.position);
  sun.position.copy(betty.pos).addScaledVector(SUN_DIR, 90); sun.target.position.copy(betty.pos);
}

// ---------- efekty ----------
const DOT = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
})();
const bursts = [];
function burst(p, col, n, spd, up, grav, life, size, additive) {
  const pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) {
    pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    const a = rand(0, 6.28), e = rand(-0.4, 1);
    vel.push(new T.Vector3(Math.cos(a) * spd * rand(0.3, 1), up + e * spd * 0.7, Math.sin(a) * spd * rand(0.3, 1)));
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const mat = new T.PointsMaterial({ color: col, size: size || 0.35, map: DOT, transparent: true, depthWrite: false, blending: additive === false ? T.NormalBlending : T.AdditiveBlending });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  bursts.push({ pts, vel, t: 0, life: life || 0.9, grav: grav == null ? -6 : grav });
}
function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i]; b.t += dt; const a = b.pts.geometry.attributes.position;
    for (let k = 0; k < b.vel.length; k++) { const v = b.vel[k]; v.y += b.grav * dt; a.array[k * 3] += v.x * dt; a.array[k * 3 + 1] += v.y * dt; a.array[k * 3 + 2] += v.z * dt; }
    a.needsUpdate = true; b.pts.material.opacity = 1 - b.t / b.life;
    if (b.t >= b.life) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); }
  }
}
// strumień wody (fontanna, plusk wodospadu) — cząsteczki krążą w kółko
function makeJet(x, y, z, n, vy, spread, size) {
  const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), age = new Float32Array(n);
  for (let i = 0; i < n; i++) { age[i] = rand(0, 1.3); pos[i * 3 + 1] = -99; }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const pts = new T.Points(geo, new T.PointsMaterial({ color: 0xe8f6ff, size: size || 0.28, map: DOT, transparent: true, opacity: 0.85, depthWrite: false }));
  pts.frustumCulled = false; W.group.add(pts);
  W.anim.push(dt => {
    for (let i = 0; i < n; i++) {
      age[i] += dt;
      if (age[i] > 1.3) { age[i] = 0; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; const a = rand(0, 6.28), s = rand(0.2, 1) * spread; vel[i * 3] = Math.cos(a) * s; vel[i * 3 + 1] = vy * rand(0.75, 1.1); vel[i * 3 + 2] = Math.sin(a) * s; }
      vel[i * 3 + 1] -= 9.8 * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < 0.05) pos[i * 3 + 1] = -99;
    }
    geo.attributes.position.needsUpdate = true;
  });
}
function makePollen(col) {
  if (pollen) { scene.remove(pollen.pts); pollen.pts.geometry.dispose(); pollen.pts.material.dispose(); pollen = null; }
  if (col == null) return;
  const n = LOW ? 90 : 180, pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = rand(-26, 26); pos[i * 3 + 1] = rand(0.3, 9); pos[i * 3 + 2] = rand(-26, 26); ph[i] = rand(0, 6.28); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  const pts = new T.Points(geo, new T.PointsMaterial({ color: col, size: 0.13, map: DOT, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending }));
  pts.frustumCulled = false; scene.add(pts);
  pollen = { pts, n, ph };
}
function updatePollen(dt, t) {
  if (!pollen) return;
  const a = pollen.pts.geometry.attributes.position.array, bx = betty.pos.x, bz = betty.pos.z;
  for (let i = 0; i < pollen.n; i++) {
    a[i * 3] += Math.sin(t * 0.4 + pollen.ph[i]) * dt * 0.6 + dt * 0.35; a[i * 3 + 1] += Math.sin(t * 0.9 + pollen.ph[i] * 2) * dt * 0.25; a[i * 3 + 2] += Math.cos(t * 0.3 + pollen.ph[i]) * dt * 0.5;
    if (a[i * 3] - bx > 26) a[i * 3] -= 52; else if (a[i * 3] - bx < -26) a[i * 3] += 52;
    if (a[i * 3 + 2] - bz > 26) a[i * 3 + 2] -= 52; else if (a[i * 3 + 2] - bz < -26) a[i * 3 + 2] += 52;
  }
  pollen.pts.geometry.attributes.position.needsUpdate = true;
}
function buildArrow() {          // płaska strzałka nad Betty — wskazuje cel (czytelna z kamery za plecami)
  const sh = new T.Shape();
  sh.moveTo(0, 0.75); sh.lineTo(0.55, 0.05); sh.lineTo(0.2, 0.05); sh.lineTo(0.2, -0.55); sh.lineTo(-0.2, -0.55); sh.lineTo(-0.2, 0.05); sh.lineTo(-0.55, 0.05); sh.closePath();
  const geo = new T.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  geo.translate(0, 0, -0.05); geo.rotateX(Math.PI / 2);       // kształt leży płasko, grot w stronę +z (kierunek celu)
  const m = new T.MeshStandardMaterial({ color: 0x8fe8ff, emissive: 0x2aa8d0, emissiveIntensity: 0.8, roughness: 0.35, transparent: true, opacity: 0.92 });
  const mesh = new T.Mesh(geo, m), g = new T.Group(); mesh.scale.setScalar(1.35); g.add(mesh); g.visible = false; scene.add(g); return g;
}

// ---------- dźwięki (WebAudio, bez plików) ----------
let AC = null, muted = (() => { try { return localStorage.getItem('wob_mute') === '1'; } catch (e) { return false; } })();
function ac() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
}
function tone(freq, dur, type, vol, slide, delay) {
  const a = ac(); if (!a || muted) return;
  const t0 = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.03);
}
const SFX = {
  pop() { tone(480, 0.12, 'sine', 0.2, 1300); tone(990, 0.2, 'triangle', 0.12, 1480, 0.07); },
  wrong() { tone(200, 0.28, 'square', 0.07, 120); },
  good() { tone(660, 0.12, 'triangle', 0.14); tone(990, 0.2, 'triangle', 0.12, null, 0.09); },
  bad() { tone(240, 0.32, 'sawtooth', 0.06, 150); },
  unlock() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.12, null, i * 0.09)); },
  alert() { tone(880, 0.12, 'square', 0.045, 660); tone(880, 0.12, 'square', 0.045, 660, 0.16); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.13, null, i * 0.11)); },
  talk() { tone(740, 0.08, 'sine', 0.1, 980); },
  escape() { [784, 988, 1318].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, null, i * 0.08)); },
};
let buzzO = null, buzzG = null, buzzV = 0;
function buzzSet(v) {
  v = muted ? 0 : v;
  if (Math.abs(v - buzzV) < 0.004) return; buzzV = v;
  const a = ac(); if (!a) return;
  if (!buzzO) {
    buzzO = a.createOscillator(); buzzO.type = 'sawtooth'; buzzO.frequency.value = 540;
    const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 29; lg.gain.value = 36; lfo.connect(lg).connect(buzzO.frequency);
    const flt = a.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 950; flt.Q.value = 1.4;
    buzzG = a.createGain(); buzzG.gain.value = 0; buzzO.connect(flt).connect(buzzG).connect(a.destination); buzzO.start(); lfo.start();
  }
  buzzG.gain.setTargetAtTime(v, a.currentTime, 0.08);
}
// lektor (EN-GB i PL)
let voiceUK = null, voicePL = null;
function pickVoices() { try { const vs = speechSynthesis.getVoices();
  voiceUK = vs.find(v => /en[-_]?GB/i.test(v.lang) && /google|natural|online/i.test(v.name)) || vs.find(v => /en[-_]?GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  voicePL = vs.find(v => /^pl/i.test(v.lang) && /google|natural|online/i.test(v.name)) || vs.find(v => /^pl/i.test(v.lang)) || null; } catch (e) {} }
if ('speechSynthesis' in window) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; }
function speak(t, pl, manual) {
  try { if (!('speechSynthesis' in window) || (muted && !manual)) return; speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.lang = pl ? 'pl-PL' : 'en-GB'; const v = pl ? voicePL : voiceUK; if (v) u.voice = v; u.rate = pl ? 0.98 : 0.9; speechSynthesis.speak(u); } catch (e) {}
}
function setMuted(m) {
  muted = m; try { localStorage.setItem('wob_mute', m ? '1' : '0'); } catch (e) {}
  ['btnMute', 'pMute'].forEach(id => { const b = $(id); if (b) b.textContent = m ? '🔇' + (id === 'pMute' ? ' Dźwięk wyłączony' : '') : '🔊' + (id === 'pMute' ? ' Dźwięk włączony' : ''); });
  if (m) { buzzSet(0); try { speechSynthesis.cancel(); } catch (e) {} }
}

// ---------- komunikaty ----------
function toast(msg, ms) { const el = $('toast'); el.innerHTML = msg; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), ms || 2400); }
function scorePop(txt, bad) { const el = $('pop'); el.textContent = txt; el.className = 'on' + (bad ? ' bad' : ''); void el.offsetWidth; clearTimeout(el._t); el._t = setTimeout(() => el.className = '', 1000); }
function addScore(n, label) { score = Math.max(0, score + n); updateHUD(); scorePop((n >= 0 ? '+' : '') + n + (label ? ' ' + label : ''), n < 0); }

// ---------- zwierzęta ----------
function landSpot(minS, maxS, minSpawn) {
  for (let i = 0; i < 80; i++) {
    const x = rand(-MAPR + 6, MAPR - 6), z = rand(-MAPR + 6, MAPR - 6), s = W.waterSD(x, z);
    if (s < minS || (maxS != null && s > maxS)) continue;
    if (Math.hypot(x - W.spawn.x, z - W.spawn.z) < (minSpawn || 10)) continue;
    if (WB.blocked(W, x, z, 1.6)) continue;
    return { x, z };
  }
  return null;
}
function waterSpot(minDepth) {
  for (let i = 0; i < 120; i++) {
    const x = rand(-MAPR + 5, MAPR - 5), z = rand(-MAPR + 5, MAPR - 5);
    if (W.waterSD(x, z) < -minDepth && W.H(x, z) < -0.6) return { x, z };
  }
  return null;
}
function spawnAnimals(th, few) {
  for (const k in th.animals) {
    const n = few ? Math.min(1, th.animals[k]) : LOW ? Math.ceil(th.animals[k] / 2) : th.animals[k];
    for (let i = 0; i < n; i++) {
      const an = WB.buildAnimal(k); if (!an) continue;
      let p;
      if (WB.WATER_ANIMALS[k]) {
        p = waterSpot(k === 'whale' ? 9 : th.sea ? 4 : 2); if (!p) continue;
        an.depth = k === 'whale' ? -0.95 : k === 'shark' ? -0.6 : -0.32;
        an.R = k === 'whale' ? 11 : th.sea ? rand(3, 7) : rand(1.8, 2.8);
        an.dir = Math.random() < 0.5 ? -1 : 1;
      } else p = (k === 'crocodile' || k === 'frog') ? (landSpot(1.2, 6) || landSpot(2)) : k === 'crab' ? (landSpot(1, 9) || landSpot(1)) : landSpot(3);
      if (!p) continue;
      an.home = { x: p.x, z: p.z };
      an.g.position.set(p.x, WB.WATER_ANIMALS[k] ? an.depth : Math.max(W.H(p.x, p.z), 0), p.z);
      const lab = textSprite(an.def.em + ' ' + an.def.name, { fs: 52, h: 0.62, bg: 'rgba(20,24,16,.72)', border: 'rgba(255,214,120,.9)' });
      lab.position.y = (WB.WATER_ANIMALS[k] ? 2.2 - an.depth : an.h + 0.7); lab.visible = false; an.g.add(lab); an.label = lab;
      W.group.add(an.g); animals.push(an);
    }
  }
}

// ---------- komary ----------
function spawnMosquitoes(n) {
  for (let i = 0; i < n; i++) {
    const parts = WB.buildMosquito();
    const p = landSpot(-99, null, 32) || { x: rand(-40, 40), z: rand(-40, 0) };
    parts.g.position.set(p.x, Math.max(W.H(p.x, p.z), 0) + 3, p.z);
    W.group.add(parts.g);
    mosquitoes.push({ g: parts.g, parts, seed: rand(0, 100), state: 'wander', target: null, re: 0, cool: 3 });
  }
}
function moveMozAway(mo) {
  burst(mo.g.position, 0x555560, 26, 3, 1, -1, 0.8, 0.5, false);
  for (let i = 0; i < 30; i++) {
    const x = rand(-MAPR + 6, MAPR - 6), z = rand(-MAPR + 6, MAPR - 6);
    if (Math.hypot(x - betty.pos.x, z - betty.pos.z) > 34) { mo.g.position.set(x, Math.max(W.H(x, z), 0) + 3, z); break; }
  }
  mo.state = 'wander'; mo.cool = 5; mo.target = null;
}
function updateMosquitoes(dt, t, live) {
  let loud = 0, chasing = false;
  const by = betty.pos.y + 0.45;
  for (const mo of mosquitoes) {
    const g = mo.g.position; mo.cool -= dt; mo.re -= dt;
    const dx = betty.pos.x - g.x, dz = betty.pos.z - g.z, d = Math.hypot(dx, dz);
    if (live && mo.state === 'wander' && d < 14 && betty.cooldown <= 0 && mo.cool <= 0) { mo.state = 'chase'; SFX.alert(); }
    if (mo.state === 'chase' && (!live || d > 24 || betty.cooldown > 0)) { mo.state = 'wander'; mo.target = null; }
    let tx, tz, ty, sp;
    if (mo.state === 'chase') { tx = betty.pos.x; tz = betty.pos.z; ty = by + 0.3; sp = 6.8; chasing = true; }
    else {
      if (!mo.target || mo.re <= 0 || Math.hypot(mo.target.x - g.x, mo.target.z - g.z) < 1) { mo.target = { x: rand(-MAPR + 8, MAPR - 8), z: rand(-MAPR + 8, MAPR - 8) }; mo.re = rand(4, 8); }
      tx = mo.target.x; tz = mo.target.z; ty = Math.max(W.H(g.x, g.z), 0) + 3 + Math.sin(t * 1.3 + mo.seed) * 0.6; sp = 3.2;
    }
    const mx = tx - g.x, mz = tz - g.z, md = Math.hypot(mx, mz);
    if (md > 0.3) { g.x += mx / md * sp * dt; g.z += mz / md * sp * dt; mo.g.rotation.y = WB.dampYaw(mo.g.rotation.y, Math.atan2(mx, mz), Math.min(1, dt * 6)); }
    g.y += (ty - g.y) * Math.min(1, dt * 2.5) + Math.sin(t * 9 + mo.seed) * 0.01;
    const top = obstacleTop(g.x, g.z, 0.5); if (g.y < top + 0.8) g.y += (top + 0.8 - g.y) * Math.min(1, dt * 6);
    WB.animateMosquito(mo, t, mo.state === 'chase');
    const d3 = Math.hypot(dx, by - g.y, dz);
    if (mo.state === 'chase') loud = Math.max(loud, clamp(1 - d3 / 22, 0, 1));
    else if (d3 < 12) loud = Math.max(loud, (1 - d3 / 12) * 0.35);
    if (live && betty.cooldown <= 0 && d3 < 2.2) { startMosquito(mo); return; }
  }
  $('mozWarn').hidden = !(live && chasing);
  buzzSet(live ? loud * 0.06 : 0);
}

// ---------- bańki ze słówkami ----------
const BUB_GEO = new T.SphereGeometry(1, 32, 20);
const BEAM_GEO = new T.CylinderGeometry(0.06, 0.55, 1, 12, 1, true);
let bubMat = null, bubGold = null, beamMat = null, beamGold = null;
function bubbleMats() {
  if (bubMat) return;
  bubMat = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.34, iridescence: 1, iridescenceIOR: 1.32,
    iridescenceThicknessRange: [140, 460], clearcoat: 1, envMapIntensity: 2.2, emissive: 0x2a7a9a, emissiveIntensity: 0.18, depthWrite: false });
  bubGold = bubMat.clone(); bubGold.emissive.set(0xffb020); bubGold.emissiveIntensity = 0.55; bubGold.opacity = 0.5;
  beamMat = new T.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
  beamGold = beamMat.clone(); beamGold.color.set(0xffc53a); beamGold.opacity = 0.3;
}
function spawnBubbles(words) {
  bubbleMats();
  const pts = [];
  words.forEach((w, i) => {
    const high = i % 2 === 1;
    let p = null;
    for (let k = 0; k < 120 && !p; k++) {
      const x = rand(-MAPR + 8, MAPR - 8), z = rand(-MAPR + 8, MAPR - 8);
      if (Math.hypot(x - W.spawn.x, z - W.spawn.z) < 14) continue;
      if (pts.some(q => Math.hypot(q.x - x, q.z - z) < Math.max(8, 17 - k * 0.08))) continue;
      if (!high && W.waterSD(x, z) < 1.5) continue;
      if (WB.blocked(W, x, z, 1.8)) continue;
      p = { x, z };
    }
    if (!p) p = { x: rand(-30, 30), z: rand(-30, 20) };
    pts.push(p);
    const g0 = Math.max(W.H(p.x, p.z), 0), y = high ? g0 + FLY_H + 0.25 : g0 + 1.35;
    const g = new T.Group(); g.position.set(p.x, y, p.z);
    const sph = new T.Mesh(BUB_GEO, bubMat); sph.scale.setScalar(1.1); sph.renderOrder = 4; g.add(sph);
    const lab = textSprite(cleanEN(w.en), { fs: 60, h: 0.78, max: 18 }); lab.position.y = 1.85; g.add(lab);
    const beam = new T.Mesh(BEAM_GEO, beamMat); beam.scale.set(1, 16, 1); beam.position.y = g0 - y + 8; g.add(beam);
    W.group.add(g);
    bubbles.push({ g, sph, lab, beam, w, base: y, ph: rand(0, 6), cool: 0, alive: true, high });
  });
}
function targetBubble() { return mission && mission.target ? bubbles.find(b => b.alive && b.w === mission.target) : null; }
function nextTarget() {
  const left = bubbles.filter(b => b.alive);
  mission.hint = mission.miss = false;
  if (!left.length) { mission.target = null; unlockQuiz(); updateHUD(); return; }
  const q = mission.queue.filter(w => left.some(b => b.w === w));
  mission.target = q[0] || left[0].w;
  bubbles.forEach(b => { b.sph.material = bubMat; b.beam.material = beamMat; });
  updateHUD();
  speak(mission.target.pl, true);
}
function useHint() {
  if (!running || paused || !mission || !mission.target || mission.hint) return;
  mission.hint = true; const b = targetBubble();
  if (b) { b.sph.material = bubGold; b.beam.material = beamGold; }
  toast('💡 Złota bańka i strzałka pokazują drogę — za to słówko dostaniesz <b>+5</b> zamiast +10.', 2800);
  updateHUD();
}
function updateBubbles(dt, t, live) {
  const bx = betty.pos.x, by = betty.pos.y + 0.45, bz = betty.pos.z;
  for (const b of bubbles) {
    if (!b.alive) continue;
    b.cool -= dt;
    b.g.position.y = b.base + Math.sin(t * 1.4 + b.ph) * 0.28;
    b.sph.rotation.y += dt * 0.4; const s = 1.1 + Math.sin(t * 2.3 + b.ph) * 0.04; b.sph.scale.set(s, s * 0.97, s);
    if (!live || b.cool > 0 || !mission.target) continue;
    const d = Math.hypot(b.g.position.x - bx, b.g.position.y - by, b.g.position.z - bz);
    if (d < 1.95) hitBubble(b);
  }
}
function hitBubble(b) {
  if (b.w === mission.target) {
    b.alive = false; W.group.remove(b.g); b.lab.material.map.dispose(); b.lab.material.dispose();
    burst(b.g.position, 0x9fefff, 46, 5, 1.5, -4, 1.0, 0.42); burst(b.g.position, 0xffffff, 18, 2.5, 2, -2, 0.8, 0.6);
    SFX.pop(); if (!mission.hint && !mission.miss) correctTotal++;   // XP (game-stats.js) tylko za samodzielne trafienie za 1. razem
    const pts = mission.hint ? 5 : 10; addScore(pts, '🫧');
    mission.found.push(b.w);
    toast(`✅ <b>${esc(cleanEN(b.w.en))}</b> = ${esc(b.w.pl)}`, 1800);
    speak(cleanEN(b.w.en));
    setTimeout(() => { if (mission && running) nextTarget(); }, 1400);
    mission.target = null; updateHUD();
  } else {
    b.cool = 1.6; mission.wrong++; mission.miss = true;
    const dx = betty.pos.x - b.g.position.x, dz = betty.pos.z - b.g.position.z, d = Math.hypot(dx, dz) || 1;
    betty.vel.x = dx / d * 11; betty.vel.z = dz / d * 11;
    burst(b.g.position, 0xff8a7a, 16, 2.5, 0.5, -2, 0.6, 0.35);
    SFX.wrong();
    toast(`🫧 To jest <b>${esc(cleanEN(b.w.en))}</b> = ${esc(b.w.pl)}. Szukaj: <b>${esc(mission.target ? mission.target.pl : '')}</b>`, 2600);
    speak(cleanEN(b.w.en));
  }
}

// ---------- 📚 quiz (znacznik) ----------
function buildMarker() {
  const g = new T.Group();
  const gold = new T.MeshStandardMaterial({ color: 0xffc53a, emissive: 0xffa000, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.3 });
  const beam = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 30, 28, 1, true), new T.MeshBasicMaterial({ color: 0xffd25a, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
  beam.position.y = 15; g.add(beam);
  const ring = new T.Mesh(new T.TorusGeometry(2.1, 0.16, 12, 48), gold); ring.rotation.x = Math.PI / 2; ring.position.y = 0.35; g.add(ring);
  const ped = new T.Mesh(new T.CylinderGeometry(0.9, 1.2, 1.0, 20), new T.MeshStandardMaterial({ color: 0xd8cfb8, roughness: 0.7 })); ped.position.y = 0.5; ped.castShadow = true; ped.receiveShadow = true; g.add(ped);
  const bk = new T.Group(); bk.position.y = 2.1; g.add(bk);
  const cover = new T.Mesh(new T.BoxGeometry(1.3, 0.22, 0.95), new T.MeshStandardMaterial({ color: 0x2f6fd0, roughness: 0.5 })); bk.add(cover);
  const pages = new T.Mesh(new T.BoxGeometry(1.2, 0.16, 0.9), new T.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.9 })); pages.position.y = 0.06; bk.add(pages);
  bk.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const lab = textSprite('📚 Quiz', { fs: 64, h: 0.9, bg: 'rgba(60,40,0,.78)', border: 'rgba(255,214,90,1)' }); lab.position.y = 3.4; g.add(lab);
  let p = null;
  for (let i = 0; i < 80 && !p; i++) { const q = landSpot(3, null, 24); if (q && bubbles.every(b => Math.hypot(b.g.position.x - q.x, b.g.position.z - q.z) > 6)) p = q; }
  if (!p) p = landSpot(1, null, 12) || { x: 0, z: 0 };
  g.position.set(p.x, Math.max(W.H(p.x, p.z), 0), p.z); g.visible = false;
  W.group.add(g);
  return { g, ring, bk, x: p.x, z: p.z, on: false, auto: true };
}
function unlockQuiz() {
  if (!marker || marker.on) return;
  marker.on = true; marker.g.visible = true; SFX.unlock();
  burst(tmpV.set(marker.x, marker.g.position.y + 2, marker.z), 0xffd25a, 60, 6, 3, -3, 1.4, 0.5);
  toast('🎉 Wszystkie słówka zebrane! Leć do <b>📚 Quiz</b> — strzałka pokaże drogę.', 3200);
}

// ---------- interakcja ----------
let interact = null;
function findInteract() {
  let best = null, bd = 1e9;
  for (const an of animals) {
    const d = Math.hypot(an.g.position.x - betty.pos.x, an.g.position.z - betty.pos.z);
    an.label.visible = d < 22;
    const lim = 4.2 + an.r * 0.6;
    if (d < lim && d < bd) { bd = d; best = { type: 'animal', ref: an }; }
  }
  if (marker && marker.on) {
    const d = Math.hypot(marker.x - betty.pos.x, marker.z - betty.pos.z);
    if (d < 4.5) { best = { type: 'quiz' }; if (d < 2.2 && marker.auto) { marker.auto = false; openQuiz(); } }
    if (d > 6) marker.auto = true;
  }
  interact = best;
  const pr = $('prompt'), ab = $('btnAct');
  if (best && running && !paused) {
    pr.classList.add('on'); ab.classList.add('on');
    $('promptTxt').innerHTML = best.type === 'animal' ? `Porozmawiaj: ${best.ref.def.em} <b>${best.ref.def.name}</b>` : 'Rozwiąż <b>📚 Quiz</b>';
  } else { pr.classList.remove('on'); ab.classList.remove('on'); }
}
function tryInteract() {
  if (!running || paused || !interact) return;
  if (interact.type === 'animal') openDialogue(interact.ref); else openQuiz();
}

// ---------- HUD ----------
function updateHUD() {
  if (!mission) return;
  $('objT').innerHTML = `${esc(book.def.lv)} · ⭐ <b>${score}</b>`;
  const found = mission.found.length, tot = mission.words.length;
  $('objP').textContent = `Mapa ${unitIdx + 1}/${units.length}: ${mission.theme.name} · ${mission.unitName}`;
  const tg = mission.target;
  if (tg) {
    $('tgtLab').textContent = '🎯 Znajdź po angielsku:';
    $('tgtEm').textContent = tg.em || ''; $('tgtWord').textContent = tg.pl;
    $('tgtSay').hidden = false; $('tgtHint').hidden = mission.hint;
  } else if (marker && marker.on) {
    $('tgtLab').textContent = '📚 Wszystko zebrane!'; $('tgtEm').textContent = ''; $('tgtWord').textContent = 'Leć do quizu';
    $('tgtSay').hidden = true; $('tgtHint').hidden = true;
  } else { $('tgtLab').textContent = '🫧'; $('tgtEm').textContent = ''; $('tgtWord').textContent = '…'; $('tgtSay').hidden = true; $('tgtHint').hidden = true; }
  $('tgtCount').textContent = `${found}/${tot}`;
  const dots = $('tgtDots'); dots.innerHTML = '';
  for (let i = 0; i < tot; i++) { const s = document.createElement('i'); if (i < found) s.className = 'ok'; dots.appendChild(s); }
}

// ---------- minimapa (obraca się z kamerą) ----------
const mini = $('mini'), mg = mini.getContext('2d');
let miniPx = 150;
function sizeMini() { miniPx = Math.round(mini.getBoundingClientRect().width || 150); const d = Math.min(devicePixelRatio, 2); mini.width = miniPx * d; mini.height = miniPx * d; mg.setTransform(d, 0, 0, d, 0, 0); }
function drawMini() {
  if (!running || !W || !W.miniBg) return;
  const S = miniPx, c0 = S / 2, z = S / 2 / 34;
  const s = Math.sin(camYaw), c = Math.cos(camYaw), bx = betty.pos.x, bz = betty.pos.z;
  const toS = (x, wz) => { const rx = x - bx, rz = wz - bz; return [c0 + (-c * rx + s * rz) * z, c0 + (-(s * rx + c * rz)) * z]; };
  mg.save(); mg.clearRect(0, 0, S, S);
  mg.beginPath(); mg.arc(c0, c0, c0 - 1, 0, 7); mg.clip();
  mg.fillStyle = '#1c3a24'; mg.fillRect(0, 0, S, S);
  mg.save(); mg.translate(c0, c0); mg.transform(-c * z, -s * z, s * z, -c * z, 0, 0);
  mg.drawImage(W.miniBg, -MAPR - bx, -MAPR - bz, MAPR * 2, MAPR * 2); mg.restore();
  const dot = (x, wz, r, col, ring) => { const [px, py] = toS(x, wz); mg.beginPath(); mg.arc(px, py, r, 0, 7); mg.fillStyle = col; mg.fill(); if (ring) { mg.lineWidth = 1.5; mg.strokeStyle = ring; mg.stroke(); } return [px, py]; };
  for (const an of animals) dot(an.g.position.x, an.g.position.z, 2, 'rgba(90,58,26,.9)');
  const tg = targetBubble();
  for (const b of bubbles) if (b.alive) dot(b.g.position.x, b.g.position.z, b === tg && mission.hint ? 5 : 3.6, b === tg && mission.hint ? '#ffc53a' : '#8fe8ff', '#0b3a4a');
  if (marker && marker.on) { const [px, py] = dot(marker.x, marker.z, 6, '#ffc53a', '#5a3a00'); mg.font = '10px system-ui'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText('📚', px, py); }
  for (const mo of mosquitoes) dot(mo.g.position.x, mo.g.position.z, 3, mo.state === 'chase' ? '#ff3b30' : '#111', mo.state === 'chase' ? '#fff' : null);
  // Betty — strzałka w kierunku ruchu
  const a = betty.yaw - camYaw;
  mg.translate(c0, c0); mg.rotate(-a); mg.beginPath(); mg.moveTo(0, -7); mg.lineTo(5, 5); mg.lineTo(0, 2.5); mg.lineTo(-5, 5); mg.closePath();
  mg.fillStyle = '#e8382f'; mg.fill(); mg.lineWidth = 1.5; mg.strokeStyle = '#fff'; mg.stroke();
  mg.restore();
  mg.beginPath(); mg.arc(c0, c0, c0 - 1.5, 0, 7); mg.lineWidth = 2; mg.strokeStyle = 'rgba(255,255,255,.35)'; mg.stroke();
}

// ---------- mapa (Unit) ----------
function clearMap() {
  animals = []; mosquitoes = []; bubbles = []; marker = null; mission = null; interact = null;
  for (const b of bursts) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); } bursts.length = 0;
  if (W) { W.dispose(); W = null; }
}
function buildMapWorld(th, menu) {
  clearMap();
  W = WB.buildWorld(th, scene);
  setAtmosphere(th);
  if (W.fountain) makeJet(W.fountain.x, 3.0, W.fountain.z, LOW ? 70 : 140, 6.5, 0.9, 0.24);
  if (W.splash) makeJet(W.splash.x, 0.2, W.splash.z, LOW ? 50 : 100, 3, 2.2, 0.4);
  spawnAnimals(th, menu);
  makePollen(th.pollen);
  placeBetty(W.spawn.x, W.spawn.z, Math.atan2(-W.spawn.x, -W.spawn.z));
}
function buildMenuWorld() {
  buildMapWorld(WB.THEMES[Math.floor(Math.random() * WB.THEMES.length)], true);
  camPitch = 0.3; camDistT = camDist = 9;
}
function loadUnit(idx) {
  unitIdx = idx;
  const th = WB.THEMES[idx % WB.THEMES.length];
  $('mapLoadEm').textContent = th.em; $('mapLoadT').textContent = `Mapa ${idx + 1}: ${th.name}`;
  $('mapLoad').classList.add('on'); $('start').hidden = true; closeModals();
  running = false; paused = false;
  setTimeout(() => {
    try { buildMap(idx, th); } catch (e) { console.error(e); toast('😕 Nie udało się zbudować mapy.'); }
    $('mapLoad').classList.remove('on');
  }, 60);
}
function buildMap(idx, th) {
  buildMapWorld(th, false);
  const uk = units[idx], ud = book.data.units[uk] || {};
  const all = unitWords(book.data, uk);
  // do baniek: krótsze angielskie słowa (zdania zostają do quizu)
  const short = shuffle(all.filter(w => cleanEN(w.en).length <= 22)), long = shuffle(all.filter(w => cleanEN(w.en).length > 22));
  const seen = new Set(), words = [];
  for (const w of short.concat(long)) { const k = cleanEN(w.en).toLowerCase(); if (seen.has(k) || seen.has('pl:' + w.pl.toLowerCase())) continue; seen.add(k); seen.add('pl:' + w.pl.toLowerCase()); words.push(w); if (words.length >= BUBBLES) break; }
  mission = { uk, idx, theme: th, unitName: (ud.icon ? ud.icon + ' ' : '') + (ud.name || ('Unit ' + uk.slice(4))), all, words, queue: shuffle(words.slice()), found: [], wrong: 0, target: null, hint: false };
  spawnBubbles(words);
  spawnMosquitoes(3);
  marker = buildMarker();
  camPitch = 0.4; camDistT = camDist = 10;
  betty.cooldown = 4; combo = 0;
  running = true; paused = false;
  document.body.classList.add('playing');
  nextTarget();
  $('hint').classList.add('on'); clearTimeout($('hint')._t); $('hint')._t = setTimeout(() => $('hint').classList.remove('on'), 9000);
  toast(`${th.em} <b>Mapa ${idx + 1}: ${esc(th.name)}</b><br>Znajdź ${words.length} baniek ze słówkami!`, 3000);
}

// ---------- pętla ----------
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!W) return;
  const live = running && !paused;
  if (!paused) gameT += dt;
  const t = gameT;
  if (!paused) {
    if (!running) camYaw += dt * 0.07;
    updateBetty(dt, t, live);
    betty.cooldown = Math.max(0, betty.cooldown - dt);
    W.update(dt, t);
    for (const an of animals) {
      WB.updateAnimal(an, dt, W, betty.pos.x, betty.pos.z, betty.pos.y);
      if (an.spout) { an.spout = false; burst(tmpV.set(an.g.position.x, 0.6, an.g.position.z).addScaledVector(new T.Vector3(Math.sin(an.yaw), 0, Math.cos(an.yaw)), 1.6), 0xeaf8ff, 50, 1.2, 7, -9, 1.2, 0.45, false); }
    }
    if (running) { updateBubbles(dt, t, live); updateMosquitoes(dt, t, live); }
    if (marker && marker.on) { marker.ring.rotation.z += dt * 1.4; marker.bk.rotation.y += dt * 0.9; marker.bk.position.y = 2.1 + Math.sin(t * 2) * 0.15; }
    updateBursts(dt); updatePollen(dt, t);
    updateArrow(t);
    if (running) findInteract();
  }
  updateCamera(dt);
  renderer.render(scene, camera);
  drawMini();
}
function updateArrow(t) {
  if (!arrow) return;
  let tg = null;
  if (running && mission) {
    if (marker && marker.on) tg = marker.g.position;
    else if (mission.hint && targetBubble()) tg = targetBubble().g.position;
    else { let bd = 1e9; for (const b of bubbles) if (b.alive) { const d = Math.hypot(b.g.position.x - betty.pos.x, b.g.position.z - betty.pos.z); if (d < bd) { bd = d; tg = b.g.position; } } }
  }
  if (!tg) { arrow.visible = false; return; }
  const dx = tg.x - betty.pos.x, dz = tg.z - betty.pos.z, d = Math.hypot(dx, dz);
  arrow.visible = d > 6;
  const ay = Math.atan2(dx, dz);
  arrow.position.set(betty.pos.x + Math.sin(ay) * 1.4, betty.pos.y + 1.7 + Math.sin(t * 3) * 0.1, betty.pos.z + Math.cos(ay) * 1.4);
  arrow.rotation.y = ay;
  arrow.children.forEach(m => { m.material.color.set(mission.hint || (marker && marker.on) ? 0xffc53a : 0x8fe8ff); m.material.emissive.set(mission.hint || (marker && marker.on) ? 0xffa000 : 0x2aa8d0); });
}

// ---------- sterowanie ----------
function typing() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); }
addEventListener('keydown', e => {
  if (typing()) return;                 // nie przechwytuj klawiszy podczas pisania (spacja w komarze!)
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'escape' || k === 'p') { if (anyModal()) { if (k === 'escape' && $('htpModal').classList.contains('on')) closeHtp(); else if (k === 'escape' && $('pauseModal').classList.contains('on')) resume(); return; } if (running) pauseGame(); return; }
  if (!running || paused) return;
  key[k] = true;
  if (k === 'shift' || k === ' ') betty.flyHeld = true;
  if (k === 'f') { betty.flyLock = !betty.flyLock; syncFlyBtn(); }
  if (k === 'e' || k === 'enter') tryInteract();
  if (k === 'h') useHint();
  if (k === 'm') setMuted(!muted);
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); key[k] = false; if (k === 'shift' || k === ' ') betty.flyHeld = false; });
addEventListener('blur', () => { for (const k in key) key[k] = false; betty.flyHeld = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && running && !paused) pauseGame(); });

const cvs = $('game');
let dragging = false, lastX = 0, lastY = 0;
cvs.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; dragging = true; lastX = e.clientX; lastY = e.clientY; ac(); });
addEventListener('pointerup', e => { if (e.pointerType !== 'touch') dragging = false; });
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || !dragging) return;
  camYaw -= (e.clientX - lastX) * 0.005; camPitch = clamp(camPitch + (e.clientY - lastY) * 0.004, 0.05, 1.25); lastX = e.clientX; lastY = e.clientY;
});
cvs.addEventListener('wheel', e => { e.preventDefault(); camDistT = clamp(camDistT + e.deltaY * 0.01, 5, 24); }, { passive: false });
// dotyk: jeden palec — kamera, dwa — przybliżanie
let camTouch = null, pinch = null;
cvs.addEventListener('touchstart', e => {
  ac();
  if (e.touches.length >= 2) { const [a, b] = [e.touches[0], e.touches[1]]; pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), base: camDistT }; camTouch = null; return; }
  if (camTouch) return; const t = e.changedTouches[0]; if (t) camTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
}, { passive: true });
cvs.addEventListener('touchmove', e => {
  if (pinch && e.touches.length >= 2) { const [a, b] = [e.touches[0], e.touches[1]]; const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); camDistT = clamp(pinch.base * pinch.d / Math.max(d, 20), 5, 24); return; }
  if (!camTouch) return;
  for (const t of e.changedTouches) if (t.identifier === camTouch.id) { camYaw -= (t.clientX - camTouch.x) * 0.006; camPitch = clamp(camPitch + (t.clientY - camTouch.y) * 0.004, 0.05, 1.25); camTouch.x = t.clientX; camTouch.y = t.clientY; }
}, { passive: true });
const camEnd = e => { if (e.touches.length < 2) pinch = null; if (!camTouch) return; for (const t of e.changedTouches) if (t.identifier === camTouch.id) { camTouch = null; break; } };
cvs.addEventListener('touchend', camEnd); cvs.addEventListener('touchcancel', camEnd);
// gałka
const stick = $('stick'), nub = $('nub'); let stickId = null; const stickV = { x: 0, y: 0 };
function sMove(e) {
  const t = [...(e.changedTouches || [e])].find(x => (x.identifier ?? 'm') === stickId); if (!t) return;
  const r = stick.getBoundingClientRect(); let dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2);
  const m = Math.hypot(dx, dy), max = r.width / 2; if (m > max) { dx *= max / m; dy *= max / m; }
  nub.style.transform = `translate(${dx}px,${dy}px)`; stickV.x = dx / max; stickV.y = dy / max;
}
function sEnd() { stickId = null; stickV.x = stickV.y = 0; nub.style.transform = ''; }
stick.addEventListener('touchstart', e => { e.preventDefault(); ac(); const t = e.changedTouches[0]; stickId = t.identifier; sMove(e); }, { passive: false });
stick.addEventListener('touchmove', e => { e.preventDefault(); sMove(e); }, { passive: false });
stick.addEventListener('touchend', sEnd); stick.addEventListener('touchcancel', sEnd);
function syncFlyBtn() { $('btnFly').classList.toggle('lock', betty.flyLock); $('btnFly').textContent = betty.flyLock ? 'LĄDUJ' : 'LATAJ'; }
$('btnFly').addEventListener('click', () => { betty.flyLock = !betty.flyLock; syncFlyBtn(); });
$('btnAct').addEventListener('click', () => tryInteract());
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');

// ---------- okna ----------
function anyModal() { return !!document.querySelector('.modal.on'); }
function closeModals() { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); }
function pauseGame() { if (!running) return; paused = true; buzzSet(0); $('pauseModal').classList.add('on'); }
function resume() { closeModals(); paused = false; for (const k in key) key[k] = false; betty.flyHeld = false; }
function openHtp() { $('htpModal').classList.add('on'); }
function closeHtp() { $('htpModal').classList.remove('on'); }
$('btnPause').onclick = pauseGame;
$('btnMute').onclick = () => setMuted(!muted);
$('pResume').onclick = resume;
$('pMute').onclick = () => setMuted(!muted);
$('pHtp').onclick = openHtp;
$('pMaps').onclick = () => { closeModals(); toMenu(true); };
$('htpClose').onclick = closeHtp;
$('startHtp').onclick = openHtp;
$('tgtSay').onclick = () => { if (mission && mission.target) speak(mission.target.pl, true, true); };
$('tgtHint').onclick = useHint;
$('htpModal').addEventListener('click', e => { if (e.target === $('htpModal')) closeHtp(); });

// ---------- dialog zwierzęcia ----------
function openDialogue(an) {
  paused = true; buzzSet(0); SFX.talk();
  if (!talked.has(an.def.name)) { talked.add(an.def.name); addScore(5, 'nowy przyjaciel 🐾'); }
  $('dlgName').textContent = `${an.def.em} ${an.def.name}`;
  const wrap = $('dlgLines'); wrap.innerHTML = '';
  an.def.lines.forEach(([en, pl]) => {
    const d = document.createElement('div'); d.className = 'dlg-line';
    d.innerHTML = `<div class="en">${esc(en)}</div><div class="pl">${esc(pl)}</div><button class="spk" aria-label="Posłuchaj">🔊</button>`;
    d.querySelector('.spk').onclick = () => speak(en, false, true); wrap.appendChild(d);
  });
  $('dlgModal').classList.add('on'); speak(an.def.lines[0][0], false, true);
}
$('dlgClose').onclick = () => { $('dlgModal').classList.remove('on'); paused = false; };

// ---------- quiz ----------
let quiz = null;
function openQuiz() {
  if (!mission) return;
  paused = true; buzzSet(0);
  const base = mission.found.length >= 4 ? mission.found.slice() : mission.words.slice();
  if (base.length < 4) mission.all.forEach(w => { if (base.length < 6 && !base.includes(w)) base.push(w); });
  quiz = { list: shuffle(base).slice(0, 6), i: 0, correct: 0, results: [] };
  $('quizTitle').textContent = `📚 Quiz — mapa ${unitIdx + 1}`; $('quizSub').textContent = mission.unitName + ' · wybierz angielskie słowo';
  $('quizResult').hidden = true; $('quizFooter').hidden = true; $('quizStars').hidden = true;
  $('quizQ').hidden = false;
  renderQuizQ(); $('quizModal').classList.add('on');
}
// Złe odpowiedzi — podobne do dobrej (../distractors.js): najpierw z tego Unitu, potem z całego podręcznika; synonimy nigdy nie są „złe”.
function quizWrongs(q, correct) {
  const out = [], low = correct.toLowerCase();
  try {
    if (typeof generateDistractors !== 'function') return out;
    if (!book.pairs) book.pairs = book.words.map(w => [w.pl, w.en]);
    (generateDistractors(correct, mission.all.map(w => [w.pl, w.en]), 3, 1, { wide: book.pairs, prompt: q.pl }) || []).forEach(d => {
      const w = cleanEN(d); if (w && w.toLowerCase() !== low && !out.some(x => x.toLowerCase() === w.toLowerCase())) out.push(w);
    });
  } catch (e) { return []; }
  return out;
}
function renderQuizQ() {
  const q = quiz.list[quiz.i], correct = cleanEN(q.en);
  $('quizEm').textContent = q.em || ''; $('quizWord').textContent = q.pl;
  const opts = [correct], plLow = q.pl.toLowerCase();
  quizWrongs(q, correct).slice(0, 3).forEach(w => { if (!opts.some(o => o.toLowerCase() === w.toLowerCase())) opts.push(w); });
  let guard = 0;
  while (opts.length < 4 && guard++ < 100) { const p = pick(book.words), w = cleanEN(p.en); if (w && p.pl.toLowerCase() !== plLow && !opts.some(o => o.toLowerCase() === w.toLowerCase())) opts.push(w); }
  const box = $('quizOpts'); box.innerHTML = '';
  shuffle(opts).forEach(o => { const b = document.createElement('button'); b.className = 'opt'; b.textContent = o; b.onclick = () => answerQuiz(b, o, correct); box.appendChild(b); });
  renderProg('quizProg', quiz.results, quiz.list.length);
  speak(q.pl, true);
}
$('quizSay').onclick = () => { if (quiz && quiz.list[quiz.i]) speak(quiz.list[quiz.i].pl, true, true); };
function answerQuiz(btn, chosen, correct) {
  [...$('quizOpts').children].forEach(b => b.disabled = true);
  const ok = chosen.toLowerCase() === correct.toLowerCase(); btn.classList.add(ok ? 'good' : 'wrong');
  if (ok) { quiz.correct++; combo++; correctTotal++; addScore(10 + (combo >= 3 ? 5 : 0), combo >= 3 ? '🔥' : ''); SFX.good(); }
  else { combo = 0; SFX.bad(); [...$('quizOpts').children].forEach(b => { if (b.textContent.toLowerCase() === correct.toLowerCase()) b.classList.add('good'); }); }
  quiz.results.push(ok); renderProg('quizProg', quiz.results, quiz.list.length); speak(correct, false, true);
  setTimeout(() => { quiz.i++; if (quiz.i < quiz.list.length) { [...$('quizOpts').children].forEach(b => b.disabled = false); renderQuizQ(); } else finishQuiz(); }, ok ? 900 : 1800);
}
function finishQuiz() {
  const n = quiz.list.length, pct = Math.round(quiz.correct / n * 100), stars = pct >= 100 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0;
  $('quizQ').hidden = true;
  const r = $('quizResult'); r.hidden = false; $('quizFooter').hidden = false;
  const st = $('quizStars'); st.hidden = false; st.innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
  const last = unitIdx + 1 >= units.length;
  if (stars) {
    SFX.win(); addScore(50, 'misja! 🏆');
    saveStars(book.def.id, mission.uk, stars);
    r.innerHTML = `✅ ${quiz.correct}/${n} (${pct}%) — mapa zaliczona!` + (last ? '<br>🏆 To była ostatnia mapa tego podręcznika!' : '');
    r.style.color = '#8affc0';
    $('quizNext').hidden = false; $('quizNext').textContent = last ? '🗺️ Wszystkie mapy' : 'Następna mapa ▶';
    $('quizNext').onclick = () => { if (last) { closeModals(); toMenu(true); } else loadUnit(unitIdx + 1); };
    $('quizAgain').textContent = '🔁 Zagraj tę mapę jeszcze raz'; $('quizAgain').onclick = () => loadUnit(unitIdx);
    $('quizExit').textContent = '🗺️ Mapy'; $('quizExit').onclick = () => { closeModals(); toMenu(true); };
  } else {
    r.innerHTML = `💪 ${quiz.correct}/${n} (${pct}%) — potrzeba co najmniej 60%. Spróbuj jeszcze raz!`; r.style.color = '#ffd27a';
    $('quizNext').hidden = true;
    $('quizAgain').textContent = '🔁 Jeszcze raz'; $('quizAgain').onclick = () => openQuiz();
    $('quizExit').textContent = 'Wróć na mapę'; $('quizExit').onclick = () => { closeModals(); paused = false; };
  }
}
function renderProg(id, results, total) { const box = $(id); box.innerHTML = ''; for (let i = 0; i < total; i++) { const s = document.createElement('i'); if (results[i] === true) s.className = 'ok'; else if (results[i] === false) s.className = 'no'; box.appendChild(s); } }

// ---------- komar: wpisywanie ----------
let moz = null;
const MOZ_NEED = 3, MOZ_PENALTY = 15;
function mozPool() {
  const p = book.words.filter(w => { const e = cleanEN(w.en); return e.length <= 16 && !/[.?!]/.test(e); });
  return shuffle((p.length >= 6 ? p : book.words).slice()).slice(0, 14);
}
function startMosquito(mo) {
  paused = true; betty.cooldown = 6; buzzSet(0); SFX.alert();
  moz = { mo, list: mozPool(), ok: 0, idx: 0, fails: 0 };
  $('mozNeed').textContent = MOZ_NEED; $('mozFeed').hidden = true;
  renderMozQ(); $('mozModal').classList.add('on');
}
function renderMozQ() {
  moz.cur = moz.list[moz.idx % moz.list.length]; moz.fails = 0; moz.lock = false;
  $('mozEm').textContent = moz.cur.em || ''; $('mozWord').textContent = moz.cur.pl; $('mozInput').value = ''; $('mozFeed').hidden = true;
  $('mozHelp').hidden = true; $('mozGiveUp').hidden = true;
  renderProg('mozProg', Array(moz.ok).fill(true), MOZ_NEED);
  setTimeout(() => $('mozInput').focus(), 40);
}
function mozHelp(level) {
  const a = cleanEN(moz.cur.en), el = $('mozHelp'); el.hidden = false;
  el.innerHTML = level >= 2 ? `Odpowiedź: <b>${esc(a)}</b> — przepisz ją.` : 'Podpowiedź: <b>' + esc(a.split('').map((ch, i) => i === 0 || ch === ' ' || ch === "'" ? ch : '_').join(' ')) + '</b>';
}
function submitMoz() {
  if (!moz || moz.lock) return;      // lock: drugi Enter przed następnym słówkiem nie zalicza tego samego
  const u = normEN($('mozInput').value); if (!u) return;
  const ok = answersOf(moz.cur.en).has(u), fb = $('mozFeed'); fb.hidden = false;
  if (ok) {
    moz.ok++; moz.lock = true; if (moz.fails < 4) correctTotal++;   // po pokazaniu odpowiedzi (4 błędy) bez XP
    speak(cleanEN(moz.cur.en), false, true); addScore(5); SFX.good();
    fb.textContent = '✅ Dobrze!'; fb.style.color = '#8affc0';
    renderProg('mozProg', Array(moz.ok).fill(true), MOZ_NEED);
    if (moz.ok >= MOZ_NEED) { setTimeout(endMoz, 700); return; }
    moz.idx++; setTimeout(renderMozQ, 800);
  } else {
    moz.fails++; combo = 0; $('mozInput').value = ''; SFX.bad();
    fb.style.color = '#ffb3ae';
    fb.textContent = moz.fails >= 5 ? '❌ Nie udało się 5 razy. Przepisz odpowiedź albo się poddaj.' : `❌ Spróbuj jeszcze raz (${moz.fails}/5)`;
    if (moz.fails >= 2) mozHelp(moz.fails >= 4 ? 2 : 1);
    if (moz.fails >= 5) $('mozGiveUp').hidden = false;
    setTimeout(() => $('mozInput').focus(), 20);
  }
}
function endMoz() {
  $('mozModal').classList.remove('on'); $('mozInput').blur(); paused = false;
  moveMozAway(moz.mo); betty.cooldown = 6; SFX.escape(); addScore(20, 'ucieczka! 🐞'); moz = null;
}
function giveUpMoz() {
  if (!moz) return;
  addScore(-MOZ_PENALTY, 'poddanie 😞');
  $('mozModal').classList.remove('on'); $('mozInput').blur(); paused = false;
  moveMozAway(moz.mo); betty.cooldown = 6; moz = null;
}
$('mozSubmit').onclick = submitMoz;
$('mozGiveUp').onclick = giveUpMoz;
$('mozGiveUp').textContent = `😞 Poddaję się (−${MOZ_PENALTY} pkt)`;
$('mozInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitMoz(); } });

// ---------- menu: podręczniki i mapy ----------
function bookWordsAll(b) { const out = []; unitKeysOf(b).forEach(k => unitWords(b, k).forEach(w => out.push(w))); return out; }
function renderBooks() {
  const box = $('levels'); box.innerHTML = ''; const prog = loadProg();
  BOOK_DEFS.forEach(d => {
    const data = (typeof BOOKS !== 'undefined') && BOOKS[d.id];
    const el = document.createElement('button'); el.className = 'level ' + d.cls; el.type = 'button';
    const n = data ? unitKeysOf(data).length : 0, got = Object.values(prog[d.id] || {}).reduce((a, s) => a + s, 0);
    el.innerHTML = `<div class="em">${d.em}</div><h2>${d.lv}</h2><div class="desc">${d.desc}</div><div class="meta"><b>${n} map</b> · ★ ${got}/${n * 3}</div>`;
    el.onclick = () => { if (!data) { toast('Brak danych podręcznika.'); return; } openBook(d.id); };
    box.appendChild(el);
  });
}
function openBook(id) {
  const def = BOOK_DEFS.find(d => d.id === id), data = BOOKS[id];
  if (!def || !data) return;
  if (!book || book.def.id !== id) { book = { def, data, words: bookWordsAll(data), pairs: null }; units = unitKeysOf(data); score = 0; combo = 0; talked.clear(); updateHUD(); }
  $('booksView').hidden = true; $('unitsView').hidden = false;
  $('unitsTitle').textContent = `${def.em} ${def.lv}`;
  const prog = loadProg()[id] || {}, box = $('units'); box.innerHTML = '';
  const nextIdx = units.findIndex(u => !prog[u]);
  units.forEach((uk, i) => {
    const th = WB.THEMES[i % WB.THEMES.length], ud = data.units[uk] || {}, st = prog[uk] || 0;
    const el = document.createElement('button'); el.type = 'button'; el.className = 'unit' + (st ? ' done' : '') + (i === nextIdx ? ' next' : '');
    el.innerHTML = `<div class="u-em">${th.em}</div><div class="u-txt"><div class="u-map">Mapa ${i + 1} · ${esc(th.name)}</div><div class="u-name">${esc((ud.icon ? ud.icon + ' ' : '') + (ud.name || ('Unit ' + uk.slice(4))))}</div></div>`
      + `<div class="u-stars">${[0, 1, 2].map(k => `<span class="${k < st ? 'on' : ''}">★</span>`).join('')}</div>` + (i === nextIdx ? '<div class="u-badge">▶ Następna</div>' : '');
    el.onclick = () => { ac(); loadUnit(i); };
    box.appendChild(el);
  });
}
function toMenu(units2) {
  running = false; paused = false; document.body.classList.remove('playing'); buzzSet(0);
  $('mozWarn').hidden = true; $('prompt').classList.remove('on'); $('btnAct').classList.remove('on');
  betty.flyLock = false; betty.flyHeld = false; syncFlyBtn();
  if (arrow) arrow.visible = false;
  $('start').hidden = false;
  if (units2 && book) openBook(book.def.id); else { $('unitsView').hidden = true; $('booksView').hidden = false; renderBooks(); }
}
$('unitsBack').onclick = () => { $('unitsView').hidden = true; $('booksView').hidden = false; renderBooks(); };

// ---------- podgląd do testów (konsola) — tylko na adresie testowym (gra daje XP) ----------
if (/(^|\.)localhost$/.test(location.hostname)) WB.dbg = {
  cam(yaw, pitch, dist) { if (yaw != null) camYaw = yaw; if (pitch != null) camPitch = pitch; if (dist != null) camDist = camDistT = dist; },
  state() { return { running, paused, score, correctTotal, unitIdx, map: mission && mission.theme.key, target: mission && mission.target && mission.target.pl,
    bubbles: bubbles.filter(b => b.alive).map(b => cleanEN(b.w.en)), quiz: !!(marker && marker.on), betty: betty.pos.toArray().map(v => +v.toFixed(2)), model: !!betty.model,
    quizAns: quiz && quiz.list[quiz.i] ? cleanEN(quiz.list[quiz.i].en) : null, mozAns: moz && moz.cur ? cleanEN(moz.cur.en) : null,
    animals: animals.length, mosquitoes: mosquitoes.length, colliders: W && W.colliders.length, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; },
  tp(x, z) { betty.pos.x = x; betty.pos.z = z; betty.pos.y = Math.max(W.H(x, z), 0); },
  goTarget() { const b = targetBubble(); if (b) { betty.pos.copy(b.g.position); betty.pos.y -= 0.45; } return !!b; },
  goWrong() { const b = bubbles.find(q => q.alive && mission && q.w !== mission.target); if (b) { b.cool = 0; betty.pos.copy(b.g.position); betty.pos.y -= 0.45; } return !!b; },
  goQuiz() { if (marker) { betty.pos.set(marker.x + 3, Math.max(W.H(marker.x + 3, marker.z), 0), marker.z); } },
  mozNear() { const m = mosquitoes[0]; if (m) m.g.position.set(betty.pos.x + 3, betty.pos.y + 1, betty.pos.z); betty.cooldown = 0; m.cool = 0; },
  fly(v) { betty.flyLock = !!v; },
  goAnimal(i) { const a = animals[i || 0]; if (a) { const p = a.g.position; betty.pos.set(p.x + 3, Math.max(W.H(p.x + 3, p.z), 0), p.z); } return a && a.key; },
  load(bookId, idx) { openBook(bookId); loadUnit(idx); },
};

// ---------- start ----------
function main() {
  if (typeof BOOKS === 'undefined') { $('loading').textContent = '😕 Brak danych słówek (data.js).'; return; }
  initThree(); sizeMini(); buildBettyRig(); loadBetty(); arrow = buildArrow();
  setMuted(muted);
  try { buildMenuWorld(); } catch (e) { console.error(e); }
  renderBooks();
  $('loading').hidden = true; $('start').hidden = false;
  const qb = new URLSearchParams(location.search).get('book');
  if (qb && BOOK_DEFS.some(d => d.id === qb)) openBook(qb);
  loop();
}
main();
})();
