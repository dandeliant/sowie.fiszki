/* The World of Bugs — zwierzęta (modele z brył + tekstury pasków i cętek), ich zachowanie i Dzikie Komary.
   three.js r160 (globalny THREE). Wymaga wob-world.js (WOB.M, WOB.keep, WOB.U). Zwierzęta patrzą w +z. */
(function () {
'use strict';
const T = window.THREE;
const WB = window.WOB = window.WOB || {};
const M = WB.M, keep = WB.keep;
const { clamp, rand, pick } = WB.U;

// ---------- dialogi (EN + PL) ----------
WB.ANIMALS = {
  lion: { em: '🦁', name: 'Lion', kind: 'walk', spd: 2.2, lines: [['I am a lion, the king of the savanna.', 'Jestem lwem, królem sawanny.'], ['I live in a group called a pride.', 'Żyję w grupie zwanej stadem.']] },
  giraffe: { em: '🦒', name: 'Giraffe', kind: 'walk', spd: 1.6, lines: [['I am a giraffe. I have a very long neck.', 'Jestem żyrafą. Mam bardzo długą szyję.'], ['I eat leaves from tall trees.', 'Jem liście z wysokich drzew.']] },
  zebra: { em: '🦓', name: 'Zebra', kind: 'walk', spd: 2, lines: [['I am a zebra. I have black and white stripes.', 'Jestem zebrą. Mam czarno-białe paski.'], ['Every zebra has different stripes.', 'Każda zebra ma inne paski.']] },
  elephant: { em: '🐘', name: 'Elephant', kind: 'walk', spd: 1.2, lines: [['I am an elephant. I am very big.', 'Jestem słoniem. Jestem bardzo duży.'], ['I use my long trunk to drink water.', 'Używam długiej trąby, żeby pić wodę.']] },
  cheetah: { em: '🐆', name: 'Cheetah', kind: 'walk', spd: 3, lines: [['I am a cheetah, the fastest animal on land.', 'Jestem gepardem, najszybszym zwierzęciem na lądzie.'], ['I can run 100 km/h!', 'Umiem biec 100 km/h!']] },
  rhino: { em: '🦏', name: 'Rhino', kind: 'walk', spd: 1.3, lines: [['I am a rhino. I have a big horn.', 'Jestem nosorożcem. Mam wielki róg.'], ['I eat grass and I love mud.', 'Jem trawę i uwielbiam błoto.']] },
  gorilla: { em: '🦍', name: 'Gorilla', kind: 'walk', spd: 1.2, lines: [['I am a gorilla. I live in the jungle.', 'Jestem gorylem. Mieszkam w dżungli.'], ['I am very strong and I eat fruit.', 'Jestem bardzo silny i jem owoce.']] },
  monkey: { em: '🐒', name: 'Monkey', kind: 'walk', spd: 2, lines: [['I am a monkey. I can climb trees.', 'Jestem małpą. Umiem wspinać się po drzewach.'], ['I love bananas!', 'Uwielbiam banany!']] },
  tiger: { em: '🐅', name: 'Tiger', kind: 'walk', spd: 2.2, lines: [['I am a tiger with orange fur and black stripes.', 'Jestem tygrysem o pomarańczowym futrze w czarne paski.'], ['I am a big cat and a great swimmer.', 'Jestem wielkim kotem i świetnie pływam.']] },
  crocodile: { em: '🐊', name: 'Crocodile', kind: 'walk', spd: 0.9, lines: [['I am a crocodile. I live in the water.', 'Jestem krokodylem. Mieszkam w wodzie.'], ['I have very sharp teeth!', 'Mam bardzo ostre zęby!']] },
  whale: { em: '🐋', name: 'Whale', kind: 'swim', spd: 0.12, lines: [['I am a whale, the biggest animal in the sea.', 'Jestem wielorybem, największym zwierzęciem w morzu.'], ['I breathe air at the surface.', 'Oddycham powietrzem na powierzchni.']] },
  shark: { em: '🦈', name: 'Shark', kind: 'swim', spd: 0.25, lines: [['I am a shark. I have many sharp teeth.', 'Jestem rekinem. Mam wiele ostrych zębów.'], ['I am a very good hunter.', 'Jestem bardzo dobrym myśliwym.']] },
  fish: { em: '🐟', name: 'Fish', kind: 'swim', spd: 0.45, lines: [['I am a fish. I swim in big groups.', 'Jestem rybą. Pływam w ławicach.'], ['I breathe with my gills.', 'Oddycham skrzelami.']] },
  lizard: { em: '🦎', name: 'Lizard', kind: 'walk', spd: 3.2, lines: [['I am a lizard. I like warm rocks in the sun.', 'Jestem jaszczurką. Lubię ciepłe kamienie w słońcu.'], ['I can run very fast!', 'Umiem bardzo szybko biegać!']] },
  snake: { em: '🐍', name: 'Snake', kind: 'slither', spd: 1.1, lines: [['I am a snake. I have no legs.', 'Jestem wężem. Nie mam nóg.'], ['I move by sliding on the ground.', 'Poruszam się, ślizgając po ziemi.']] },
  camel: { em: '🐫', name: 'Camel', kind: 'walk', spd: 1.5, lines: [['I am a camel. I live in the desert.', 'Jestem wielbłądem. Mieszkam na pustyni.'], ['I can go a long time without water.', 'Mogę długo wytrzymać bez wody.']] },
  rabbit: { em: '🐰', name: 'Rabbit', kind: 'hop', spd: 2.4, lines: [['I am a rabbit. I have long ears.', 'Jestem królikiem. Mam długie uszy.'], ['I love carrots and I can jump high.', 'Uwielbiam marchewki i wysoko skaczę.']] },
  frog: { em: '🐸', name: 'Frog', kind: 'hop', spd: 1.8, lines: [['I am a frog. I live near the water.', 'Jestem żabą. Mieszkam przy wodzie.'], ['I catch flies with my long tongue.', 'Łapię muchy długim językiem.']] },
  bird: { em: '🐦', name: 'Bird', kind: 'bird', spd: 1.6, lines: [['I am a bird. I can fly in the sky.', 'Jestem ptakiem. Umiem latać po niebie.'], ['I build a nest and I sing.', 'Buduję gniazdo i śpiewam.']] },
  crab: { em: '🦀', name: 'Crab', kind: 'crab', spd: 1.2, lines: [['I am a crab. I live on the beach.', 'Jestem krabem. Mieszkam na plaży.'], ['I walk sideways!', 'Chodzę bokiem!']] },
};
WB.WATER_ANIMALS = { whale: 1, shark: 1, fish: 1 };

// ---------- wspólne bryły (nie są usuwane) ----------
const kg = g => { g.userData.keep = true; return g; };
const SPH = kg(new T.SphereGeometry(1, 18, 14));
const SPHZ = kg(new T.SphereGeometry(1, 24, 16).rotateX(Math.PI / 2));   // biegun na osi z — paski tekstury wokół ciała
const CYL = kg(new T.CylinderGeometry(1, 1, 1, 10));
const LEG = kg(new T.CylinderGeometry(1, 0.72, 1, 10));                  // szerszy u góry
const TAP = kg(new T.CylinderGeometry(0.45, 1, 1, 10));                  // zwęża się ku +y
const CONE = kg(new T.ConeGeometry(1, 1, 12));
const UP = new T.Vector3(0, 1, 0);
function mk(geo, mat, sx, sy, sz, x, y, z, rx, ry, rz) {
  const m = new T.Mesh(geo, mat); m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
  m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); m.castShadow = true; return m;
}
// odcinek (walec) od punktu a w kierunku d o długości len
function seg(geo, mat, r, len, a, d) {
  const m = new T.Mesh(geo, mat); const dir = d.clone().normalize();
  m.scale.set(r, len, r); m.position.copy(a).addScaledVector(dir, len / 2); m.quaternion.setFromUnitVectors(UP, dir); m.castShadow = true; return m;
}
const EYE_W = M(0xffffff, 0.25), EYE_B = M(0x111111, 0.15), EYE_H = M(0xffffff, 0.1, { emissive: 0xffffff, emissiveIntensity: 0.8 });
function eyes(p, x, y, z, r, pupil) {
  for (const s of [-1, 1]) {
    p.add(mk(SPH, EYE_W, r, r, r, s * x, y, z));
    p.add(mk(SPH, pupil || EYE_B, r * 0.62, r * 0.62, r * 0.5, s * x + s * r * 0.05, y, z + r * 0.62));
    p.add(mk(SPH, EYE_H, r * 0.18, r * 0.18, r * 0.18, s * x + r * 0.22, y + r * 0.3, z + r * 0.95));
  }
}

// ---------- tekstury futer (paski, cętki, łaty) ----------
const _tex = {};
function patTex(key, draw) {
  if (_tex[key]) return _tex[key];
  const t = WB.canvasTex(512, 256, draw); t.wrapS = t.wrapT = T.RepeatWrapping; keep(t); _tex[key] = t; return t;
}
const _tm = {};
function texMat(key, draw, rough) {
  if (_tm[key]) return _tm[key];
  return (_tm[key] = keep(new T.MeshStandardMaterial({ map: patTex(key, draw), roughness: rough == null ? 0.88 : rough })));
}
function stripes(base, mark, n, wav, thick) {
  return (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = mark;
    for (let i = 0; i < n; i++) {
      const y0 = (i + 0.5) * h / n, th = h / n * (thick || 0.42) * rand(0.7, 1.2), ph = rand(0, 6);
      g.beginPath(); g.moveTo(0, y0);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x / w * Math.PI * 4 + ph) * wav);
      for (let x = w; x >= 0; x -= 16) g.lineTo(x, y0 + th + Math.sin(x / w * Math.PI * 4 + ph + 0.6) * wav * 0.8);
      g.closePath(); g.fill();
    }
  };
}
function spots(base, mark, n, r0, r1) {
  return (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = mark;
    for (let i = 0; i < n; i++) { const x = rand(0, w), y = rand(0, h), r = rand(r0, r1); g.beginPath(); g.ellipse(x, y, r * rand(0.8, 1.3), r, rand(0, 3), 0, 7); g.fill(); }
  };
}
function patches(base, mark) {   // łaty żyrafy: brązowe wielokąty z jasnymi przerwami
  return (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); g.fillStyle = mark;
    for (let y = 0; y < h + 40; y += 40) for (let x = (y / 40 % 2) * 22; x < w + 44; x += 44) {
      g.beginPath(); const cx = x + rand(-5, 5), cy = y + rand(-5, 5);
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + rand(-0.2, 0.2), r = rand(14, 19); const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.9; k ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.closePath(); g.fill();
    }
  };
}

// ---------- czworonóg (ogólny) ----------
function quad(p) {
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const legLen = p.legH, torsoY = legLen + p.bh * 0.55;
  const torso = mk(SPHZ, p.mat, p.bw, p.bh, p.bl, 0, torsoY, 0); body.add(torso);
  const legs = [], lx = p.bw * 0.58, lz = p.bl * 0.6, hipY = legLen + p.bh * 0.15;
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const hip = new T.Group(); hip.position.set(sx * lx, hipY, sz * lz);
    const L = hipY, lm = p.legMat || p.mat;
    hip.add(mk(LEG, lm, p.legR, L, p.legR, 0, -L / 2, 0));
    if (p.hoof != null) hip.add(mk(CYL, M(p.hoof, 0.5), p.legR * 0.8, 0.16, p.legR * 0.8, 0, -L + 0.08, 0));
    else hip.add(mk(SPH, p.pawMat || lm, p.legR * 0.95, p.legR * 0.6, p.legR * 1.25, 0, -L + p.legR * 0.45, p.legR * 0.35));
    body.add(hip); legs.push({ hip, ph: (sx * sz > 0) ? 0 : Math.PI });
  }
  const front = new T.Vector3(0, torsoY + p.bh * 0.35, p.bl * 0.8);
  const head = new T.Group();
  if (p.neck) {
    const d = new T.Vector3(0, Math.sin(p.neck.ang), Math.cos(p.neck.ang));
    body.add(seg(TAP, p.neck.mat || p.mat, p.neck.r, p.neck.len, front.clone().addScaledVector(d, -0.25), d));
    head.position.copy(front).addScaledVector(d, p.neck.len - 0.3);
  } else head.position.copy(front).add(new T.Vector3(0, p.head.h * 0.35 + (p.headY || 0), p.head.l * 0.25));
  head.rotation.x = p.headPitch || 0;
  body.add(head);
  head.add(mk(SPHZ, p.head.mat || p.mat, p.head.w, p.head.h, p.head.l, 0, 0, p.head.l * 0.35));
  const tail = new T.Group(); tail.position.set(0, torsoY + p.bh * 0.25, -p.bl * 0.92); body.add(tail);
  if (p.tail) {
    const t = p.tail, d = new T.Vector3(0, -Math.cos(t.ang), -Math.sin(t.ang));
    tail.add(seg(TAP, t.mat || p.mat, t.r, t.len, new T.Vector3(), d));
    if (t.tuft != null) tail.add(mk(SPH, M(t.tuft, 1), t.r * 2.2, t.r * 3, t.r * 2.2, d.x * t.len, d.y * t.len, d.z * t.len));
  }
  return { g, rig: { body, legs, head, tail, torsoY } };
}

// ---------- gatunki ----------
const B = {
  lion() {
    const fur = M(0xd9a441, 0.9), mane = M(0x8a4b1d, 1), light = M(0xf0d49a, 0.9);
    const q = quad({ mat: fur, bw: 0.72, bh: 0.7, bl: 1.35, legH: 0.95, legR: 0.17, head: { w: 0.5, h: 0.48, l: 0.52 }, tail: { len: 1.5, r: 0.07, ang: 0.6, tuft: 0x6a3a14 } });
    const h = q.rig.head;
    h.add(mk(SPH, mane, 0.92, 0.9, 0.55, 0, 0.02, -0.08));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; h.add(mk(SPH, mane, 0.3, 0.3, 0.32, Math.cos(a) * 0.82, Math.sin(a) * 0.78, -0.12)); }
    h.add(mk(SPHZ, light, 0.3, 0.22, 0.25, 0, -0.14, 0.5)); h.add(mk(SPH, M(0x3a2418, 0.4), 0.1, 0.07, 0.06, 0, -0.02, 0.73));
    eyes(h, 0.2, 0.12, 0.43, 0.085);
    for (const s of [-1, 1]) h.add(mk(SPH, fur, 0.15, 0.15, 0.07, s * 0.36, 0.42, 0.14));
    return q;
  },
  tiger() {
    const fur = texMat('tiger', stripes('#e5862c', '#1d140e', 14, 9, 0.32)), white = M(0xf6efe4, 0.9);
    const q = quad({ mat: fur, bw: 0.7, bh: 0.68, bl: 1.45, legH: 0.95, legR: 0.17, head: { w: 0.52, h: 0.48, l: 0.52 }, tail: { len: 1.6, r: 0.08, ang: 0.7, tuft: 0x1d140e } });
    const h = q.rig.head;
    for (const s of [-1, 1]) h.add(mk(SPH, white, 0.25, 0.2, 0.22, s * 0.2, -0.18, 0.45));
    h.add(mk(SPH, M(0xd06a7a, 0.5), 0.09, 0.07, 0.06, 0, -0.04, 0.74));
    eyes(h, 0.2, 0.12, 0.42, 0.085, M(0x2f6a1f, 0.2));
    for (const s of [-1, 1]) h.add(mk(SPH, fur, 0.15, 0.15, 0.07, s * 0.33, 0.4, 0.12));
    return q;
  },
  cheetah() {
    const fur = texMat('cheetah', spots('#e8c463', '#2a1d12', 260, 4, 8));
    const q = quad({ mat: fur, bw: 0.5, bh: 0.55, bl: 1.4, legH: 1.15, legR: 0.11, head: { w: 0.4, h: 0.37, l: 0.42 }, tail: { len: 1.7, r: 0.06, ang: 0.95, tuft: 0x1d140e } });
    const h = q.rig.head;
    h.add(mk(SPHZ, M(0xf3e2b8), 0.22, 0.16, 0.2, 0, -0.12, 0.42)); h.add(mk(SPH, M(0x2a1d12, 0.4), 0.07, 0.05, 0.05, 0, -0.03, 0.6));
    eyes(h, 0.16, 0.1, 0.36, 0.07, M(0x7a5a10, 0.2));
    for (const s of [-1, 1]) { h.add(mk(CYL, M(0x1a1208), 0.02, 0.22, 0.02, s * 0.13, -0.06, 0.45, 0.4, 0, s * 0.3)); h.add(mk(SPH, fur, 0.11, 0.11, 0.05, s * 0.26, 0.32, 0.12)); }
    return q;
  },
  zebra() {
    const fur = texMat('zebra', stripes('#f5f5f0', '#151515', 22, 7, 0.45));
    const legF = texMat('zebraLeg', stripes('#f5f5f0', '#151515', 30, 2, 0.5));
    const q = quad({ mat: fur, legMat: legF, bw: 0.6, bh: 0.68, bl: 1.35, legH: 1.35, legR: 0.13, hoof: 0x202020,
      neck: { len: 1.15, ang: 0.95, r: 0.3 }, head: { w: 0.28, h: 0.33, l: 0.72 }, headPitch: 0.8, tail: { len: 1.1, r: 0.05, ang: 0.3, tuft: 0x151515 } });
    const h = q.rig.head;
    h.add(mk(SPHZ, M(0x202020, 0.6), 0.22, 0.24, 0.3, 0, -0.04, 0.82));
    eyes(h, 0.22, 0.12, 0.3, 0.075);
    for (const s of [-1, 1]) h.add(mk(CONE, fur, 0.08, 0.32, 0.06, s * 0.15, 0.36, 0.02, -0.4, 0, s * 0.25));
    // grzywa
    const d = new T.Vector3(0, Math.sin(0.95), Math.cos(0.95));
    const mn = seg(CYL, M(0x151515, 1), 0.06, 1.25, new T.Vector3(0, q.rig.torsoY + 0.5, 1.0), d); mn.scale.x = 0.06; mn.scale.z = 0.14; q.rig.body.add(mn);
    return q;
  },
  camel() {
    const fur = M(0xcaa066, 0.95);
    const q = quad({ mat: fur, bw: 0.68, bh: 0.7, bl: 1.35, legH: 1.85, legR: 0.14, pawMat: M(0xa8824e),
      neck: { len: 1.55, ang: 0.5, r: 0.24 }, head: { w: 0.26, h: 0.3, l: 0.62 }, headPitch: -0.25, tail: { len: 0.9, r: 0.05, ang: 0.25, tuft: 0x6b4a2a } });
    for (const z of [0.45, -0.4]) q.rig.body.add(mk(SPH, fur, 0.42, 0.55, 0.45, 0, q.rig.torsoY + 0.55, z));
    const h = q.rig.head;
    h.add(mk(SPHZ, M(0xb48a52), 0.2, 0.2, 0.22, 0, -0.08, 0.82));
    eyes(h, 0.2, 0.12, 0.32, 0.075);
    for (const s of [-1, 1]) h.add(mk(SPH, fur, 0.07, 0.11, 0.05, s * 0.2, 0.26, 0.05));
    return q;
  },
  giraffe() {
    const fur = texMat('giraffe', patches('#f3e2b2', '#b8702e'));
    const q = quad({ mat: fur, bw: 0.58, bh: 0.6, bl: 1.05, legH: 2.3, legR: 0.12, hoof: 0x3a2a1a,
      neck: { len: 3.0, ang: 1.15, r: 0.21 }, head: { w: 0.24, h: 0.28, l: 0.58 }, headPitch: 0.45, tail: { len: 1.1, r: 0.04, ang: 0.2, tuft: 0x3a2a1a } });
    const h = q.rig.head;
    h.add(mk(SPHZ, M(0xe0c48a), 0.18, 0.18, 0.2, 0, -0.06, 0.66));
    eyes(h, 0.2, 0.12, 0.28, 0.07);
    for (const s of [-1, 1]) {
      h.add(mk(CYL, M(0xb8702e), 0.035, 0.32, 0.035, s * 0.09, 0.4, 0.02)); h.add(mk(SPH, M(0x3a2a1a), 0.06, 0.06, 0.06, s * 0.09, 0.57, 0.02));
      h.add(mk(SPH, fur, 0.06, 0.12, 0.04, s * 0.22, 0.25, -0.02, 0, 0, s * 0.8));
    }
    return q;
  },
  elephant() {
    const skin = M(0x9aa0a6, 0.95), ear = M(0x8c9298, 0.95), ivory = M(0xf6f0de, 0.4);
    const q = quad({ mat: skin, bw: 1.15, bh: 1.05, bl: 1.7, legH: 1.25, legR: 0.36, pawMat: M(0x8a9096), head: { w: 0.8, h: 0.82, l: 0.75 }, headY: 0.15, tail: { len: 1.0, r: 0.06, ang: 0.2, tuft: 0x444444 } });
    const h = q.rig.head;
    for (const s of [-1, 1]) { const e = mk(SPH, ear, 0.07, 0.82, 0.66, s * 0.78, 0.05, 0.05, 0, s * 0.35, 0); h.add(e); q.rig['ear' + s] = e; }
    eyes(h, 0.42, 0.18, 0.72, 0.07);
    // trąba — łańcuch segmentów
    const trunk = []; let par = h, len = 0.42, r = 0.2;
    const base = new T.Group(); base.position.set(0, -0.25, 0.82); h.add(base); par = base;
    for (let i = 0; i < 6; i++) {
      const s = new T.Group(); s.rotation.x = 0.28; par.add(s);
      s.add(mk(CYL, skin, r, len, r, 0, -len / 2, 0));
      const nx = new T.Group(); nx.position.y = -len; s.add(nx); trunk.push(s); par = nx; r *= 0.86; len *= 0.92;
    }
    q.rig.trunk = trunk;
    for (const s of [-1, 1]) { const tusk = new T.Group(); tusk.position.set(s * 0.3, -0.32, 0.7); tusk.rotation.set(-1.2, 0, 0); tusk.add(mk(CONE, ivory, 0.07, 0.75, 0.07, 0, 0.37, 0)); h.add(tusk); }
    return q;
  },
  rhino() {
    const skin = M(0x9098a0, 0.95), horn = M(0xdcd0b8, 0.6);
    const q = quad({ mat: skin, bw: 1.0, bh: 0.82, bl: 1.55, legH: 0.8, legR: 0.3, pawMat: M(0x7f878f), head: { w: 0.48, h: 0.46, l: 0.85 }, headY: -0.45, headPitch: 0.3, tail: { len: 0.7, r: 0.05, ang: 0.15, tuft: 0x444444 } });
    const h = q.rig.head;
    h.add(mk(CONE, horn, 0.17, 0.75, 0.17, 0, 0.42, 0.95, -0.35, 0, 0)); h.add(mk(CONE, horn, 0.1, 0.38, 0.1, 0, 0.38, 0.6, -0.2, 0, 0));
    eyes(h, 0.38, 0.1, 0.55, 0.06);
    for (const s of [-1, 1]) h.add(mk(CONE, skin, 0.1, 0.28, 0.07, s * 0.27, 0.48, 0.05, 0, 0, s * 0.3));
    return q;
  },
  gorilla() {
    const fur = M(0x2b2b30, 1), face = M(0x55555c, 0.7), g = new T.Group(), body = new T.Group(); g.add(body);
    const torso = mk(SPHZ, fur, 0.85, 0.95, 0.72, 0, 1.55, 0, -0.55); body.add(torso);
    body.add(mk(SPH, M(0x8a8a90, 1), 0.6, 0.45, 0.4, 0, 1.85, -0.35, -0.5));
    const head = new T.Group(); head.position.set(0, 2.35, 0.62); body.add(head);
    head.add(mk(SPH, fur, 0.46, 0.5, 0.44)); head.add(mk(SPH, fur, 0.22, 0.3, 0.3, 0, 0.32, -0.1));
    head.add(mk(SPHZ, face, 0.32, 0.25, 0.22, 0, -0.14, 0.32)); head.add(mk(SPHZ, face, 0.36, 0.08, 0.1, 0, 0.12, 0.36));
    eyes(head, 0.15, 0.04, 0.36, 0.07, M(0x3a2510, 0.2));
    for (const s of [-1, 1]) head.add(mk(SPH, face, 0.08, 0.1, 0.05, s * 0.44, 0.04, 0.05));
    const legs = [];
    for (const s of [-1, 1]) {
      const arm = new T.Group(); arm.position.set(s * 0.82, 2.0, 0.55); arm.add(mk(LEG, fur, 0.24, 2.0, 0.24, 0, -1.0, 0)); arm.add(mk(SPH, face, 0.24, 0.16, 0.3, 0, -1.95, 0.08)); body.add(arm); legs.push({ hip: arm, ph: s > 0 ? 0 : Math.PI });
      const leg = new T.Group(); leg.position.set(s * 0.5, 0.95, -0.38); leg.add(mk(LEG, fur, 0.26, 0.95, 0.26, 0, -0.47, 0)); leg.add(mk(SPH, face, 0.24, 0.14, 0.34, 0, -0.9, 0.1)); body.add(leg); legs.push({ hip: leg, ph: s > 0 ? Math.PI : 0 });
    }
    return { g, rig: { body, legs, head, tail: null } };
  },
  monkey() {
    const fur = M(0x8a5a2b, 0.95), face = M(0xe8c49a, 0.85), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, fur, 0.36, 0.4, 0.45, 0, 0.82, 0, -0.35));
    const head = new T.Group(); head.position.set(0, 1.32, 0.38); body.add(head);
    head.add(mk(SPH, fur, 0.33)); head.add(mk(SPHZ, face, 0.24, 0.22, 0.14, 0, -0.04, 0.24));
    eyes(head, 0.1, 0.04, 0.32, 0.065);
    for (const s of [-1, 1]) { head.add(mk(SPH, face, 0.11, 0.13, 0.05, s * 0.34, 0.04, 0)); }
    head.add(mk(SPH, M(0x5a3a1a), 0.05, 0.03, 0.03, 0, -0.08, 0.38));
    const legs = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const hip = new T.Group(); hip.position.set(sx * 0.24, 0.62, sz * 0.25);
      hip.add(mk(LEG, fur, 0.08, 0.62, 0.08, 0, -0.31, 0)); hip.add(mk(SPH, face, 0.09, 0.06, 0.11, 0, -0.6, 0.04));
      body.add(hip); legs.push({ hip, ph: (sx * sz > 0) ? 0 : Math.PI });
    }
    const tail = new T.Group(); tail.position.set(0, 0.7, -0.4); body.add(tail);
    for (let i = 0; i < 14; i++) { const t = i / 13, a = t * 4.2; tail.add(mk(SPH, fur, 0.06, 0.06, 0.06, 0, 0.2 + Math.sin(a) * 0.45 * t + t * 0.6, -0.15 - Math.cos(a) * 0.4 * t - t * 0.25)); }
    return { g, rig: { body, legs, head, tail } };
  },
  rabbit() {
    const fur = M(0xd8d2c8, 0.95), pink = M(0xf2b4c0, 0.8), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, fur, 0.38, 0.4, 0.52, 0, 0.55, 0, -0.25));
    const head = new T.Group(); head.position.set(0, 0.95, 0.42); body.add(head);
    head.add(mk(SPH, fur, 0.29, 0.27, 0.3));
    for (const s of [-1, 1]) { const ear = new T.Group(); ear.position.set(s * 0.1, 0.2, -0.04); ear.rotation.set(-0.2, 0, s * 0.18); ear.add(mk(SPH, fur, 0.08, 0.42, 0.05, 0, 0.4, 0)); ear.add(mk(SPH, pink, 0.05, 0.34, 0.02, 0, 0.42, 0.035)); head.add(ear); }
    eyes(head, 0.15, 0.06, 0.22, 0.065);
    head.add(mk(SPH, pink, 0.04, 0.03, 0.03, 0, -0.04, 0.3));
    body.add(mk(SPH, M(0xffffff, 1), 0.14, 0.14, 0.14, 0, 0.55, -0.52));
    const legs = [];
    for (const s of [-1, 1]) {
      const hind = new T.Group(); hind.position.set(s * 0.26, 0.35, -0.2); hind.add(mk(SPH, fur, 0.16, 0.26, 0.3, 0, 0, 0)); hind.add(mk(SPH, fur, 0.09, 0.06, 0.26, 0, -0.27, 0.12)); body.add(hind); legs.push({ hip: hind, ph: 0 });
      const fr = new T.Group(); fr.position.set(s * 0.15, 0.35, 0.3); fr.add(mk(LEG, fur, 0.06, 0.35, 0.06, 0, -0.17, 0)); body.add(fr); legs.push({ hip: fr, ph: Math.PI });
    }
    return { g, rig: { body, legs, head, tail: null } };
  },
  frog() {
    const skin = M(0x4fae5a, 0.5), belly = M(0xd8eaa0, 0.7), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, skin, 0.55, 0.34, 0.6, 0, 0.38, 0, -0.15)); body.add(mk(SPHZ, belly, 0.46, 0.22, 0.5, 0, 0.26, 0.08));
    const head = new T.Group(); head.position.set(0, 0.5, 0.35); body.add(head);
    for (const s of [-1, 1]) {
      head.add(mk(SPH, skin, 0.18, 0.18, 0.18, s * 0.26, 0.2, 0.05));
      head.add(mk(SPH, M(0xffe14a, 0.3), 0.13, 0.13, 0.1, s * 0.27, 0.22, 0.17)); head.add(mk(SPH, EYE_B, 0.07, 0.09, 0.05, s * 0.27, 0.22, 0.25));
    }
    head.add(mk(CYL, M(0x2a5a2a), 0.4, 0.015, 0.015, 0, -0.02, 0.38, 0, 0, Math.PI / 2));
    const legs = [];
    for (const s of [-1, 1]) {
      const hl = new T.Group(); hl.position.set(s * 0.45, 0.25, -0.3); hl.add(mk(SPH, skin, 0.18, 0.16, 0.36, 0, 0, 0)); hl.add(mk(SPH, skin, 0.14, 0.05, 0.3, s * 0.08, -0.17, 0.2)); body.add(hl); legs.push({ hip: hl, ph: 0 });
      const fl = new T.Group(); fl.position.set(s * 0.3, 0.25, 0.32); fl.add(mk(LEG, skin, 0.05, 0.25, 0.05, 0, -0.12, 0)); fl.add(mk(SPH, skin, 0.08, 0.03, 0.09, 0, -0.25, 0.04)); body.add(fl); legs.push({ hip: fl, ph: Math.PI });
    }
    return { g, rig: { body, legs, head, tail: null } };
  },
  lizard() {
    const skin = texMat('lizard', spots('#6fae4a', '#4f8a32', 180, 3, 7), 0.6), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, skin, 0.28, 0.18, 0.7, 0, 0.32, 0));
    const head = new T.Group(); head.position.set(0, 0.36, 0.78); body.add(head);
    head.add(mk(SPHZ, skin, 0.2, 0.14, 0.3, 0, 0, 0.12)); eyes(head, 0.13, 0.06, 0.15, 0.045);
    const tail = new T.Group(); tail.position.set(0, 0.3, -0.62); body.add(tail);
    tail.add(seg(TAP, skin, 0.17, 1.5, new T.Vector3(), new T.Vector3(0, -0.12, -1)));
    const legs = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const hip = new T.Group(); hip.position.set(sx * 0.22, 0.3, sz * 0.4);
      hip.add(seg(CYL, skin, 0.05, 0.35, new T.Vector3(), new T.Vector3(sx, -0.6, sz * 0.2))); hip.add(mk(SPH, skin, 0.07, 0.03, 0.08, sx * 0.3, -0.29, sz * 0.08));
      body.add(hip); legs.push({ hip, ph: (sx * sz > 0) ? 0 : Math.PI, yaw: true });
    }
    return { g, rig: { body, legs, head, tail } };
  },
  crocodile() {
    const skin = M(0x3f6f3a, 0.7), belly = M(0xc8c890, 0.8), tooth = M(0xffffff, 0.4), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, skin, 0.62, 0.32, 1.5, 0, 0.42, 0)); body.add(mk(SPHZ, belly, 0.55, 0.2, 1.35, 0, 0.3, 0));
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) body.add(mk(CONE, skin, 0.07, 0.12, 0.07, s * 0.2, 0.72, -1.1 + i * 0.27));
    const head = new T.Group(); head.position.set(0, 0.48, 1.35); body.add(head);
    head.add(mk(SPHZ, skin, 0.42, 0.26, 0.45, 0, 0, 0)); head.add(mk(SPHZ, skin, 0.3, 0.15, 0.85, 0, -0.06, 0.75));
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) head.add(mk(CONE, tooth, 0.03, 0.08, 0.03, s * 0.25, -0.15, 0.3 + i * 0.16, Math.PI, 0, 0));
    for (const s of [-1, 1]) { head.add(mk(SPH, skin, 0.1, 0.1, 0.1, s * 0.2, 0.22, 0.05)); }
    eyes(head, 0.2, 0.26, 0.1, 0.06, M(0x6a5a10, 0.2));
    const tail = new T.Group(); tail.position.set(0, 0.42, -1.35); body.add(tail);
    tail.add(seg(TAP, skin, 0.42, 2.3, new T.Vector3(), new T.Vector3(0, -0.06, -1))); tail.children[0].scale.x *= 0.8; tail.children[0].scale.z *= 0.55;
    const legs = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const hip = new T.Group(); hip.position.set(sx * 0.5, 0.35, sz * 0.85);
      hip.add(seg(CYL, skin, 0.1, 0.45, new T.Vector3(), new T.Vector3(sx, -0.7, 0))); hip.add(mk(SPH, skin, 0.15, 0.05, 0.18, sx * 0.3, -0.33, 0.06));
      body.add(hip); legs.push({ hip, ph: (sx * sz > 0) ? 0 : Math.PI, yaw: true });
    }
    return { g, rig: { body, legs, head, tail } };
  },
  snake() {
    const skin = texMat('snake', stripes('#6a9b3a', '#e8c43a', 26, 3, 0.18), 0.5), g = new T.Group(), body = new T.Group(); g.add(body);
    const segs = [];
    for (let i = 0; i < 14; i++) { const r = 0.27 - i * 0.014; const s = mk(SPH, skin, r, r * 0.8, r * 1.3, 0, r * 0.75, -i * 0.36); body.add(s); segs.push(s); }
    const head = new T.Group(); head.position.set(0, 0.24, 0.42); body.add(head);
    head.add(mk(SPHZ, skin, 0.27, 0.19, 0.4, 0, 0, 0.05)); eyes(head, 0.16, 0.1, 0.22, 0.07, M(0x7a5a10, 0.2));
    const tongue = mk(CYL, M(0xd8322a, 0.5), 0.015, 0.3, 0.015, 0, -0.04, 0.55, Math.PI / 2, 0, 0); head.add(tongue);
    return { g, rig: { body, legs: [], head, tail: null, segs, tongue } };
  },
  crab() {
    const shell = M(0xe0503a, 0.5), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPH, shell, 0.62, 0.28, 0.46, 0, 0.5, 0));
    const head = new T.Group(); head.position.set(0, 0.6, 0.36); body.add(head);
    for (const s of [-1, 1]) { head.add(mk(CYL, shell, 0.03, 0.3, 0.03, s * 0.15, 0.15, 0)); head.add(mk(SPH, EYE_B, 0.07, 0.07, 0.07, s * 0.15, 0.32, 0.02)); head.add(mk(SPH, EYE_H, 0.02, 0.02, 0.02, s * 0.15 + 0.02, 0.35, 0.07)); }
    const claws = [];
    for (const s of [-1, 1]) {
      const arm = new T.Group(); arm.position.set(s * 0.5, 0.5, 0.35); body.add(arm);
      arm.add(seg(CYL, shell, 0.06, 0.45, new T.Vector3(), new T.Vector3(s * 0.5, 0.1, 1)));
      const claw = new T.Group(); claw.position.set(s * 0.22, 0.05, 0.45); arm.add(claw);
      claw.add(mk(SPH, shell, 0.17, 0.13, 0.24, 0, 0, 0.1)); claw.add(mk(SPH, shell, 0.06, 0.06, 0.2, s * 0.07, 0.05, 0.32)); const pin = mk(SPH, shell, 0.05, 0.05, 0.18, s * 0.07, -0.05, 0.3); claw.add(pin); claws.push(pin);
    }
    const legs = [];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const hip = new T.Group(); hip.position.set(s * 0.5, 0.48, 0.1 - i * 0.22);
      hip.add(seg(CYL, shell, 0.035, 0.42, new T.Vector3(), new T.Vector3(s, 0.35, -0.1))); hip.add(seg(CYL, shell, 0.03, 0.55, new T.Vector3(s * 0.4, 0.14, -0.04), new T.Vector3(s * 0.3, -1, 0)));
      body.add(hip); legs.push({ hip, ph: (i + (s > 0 ? 0 : 1)) % 2 ? 0 : Math.PI, roll: s });
    }
    return { g, rig: { body, legs, head, tail: null, claws } };
  },
  bird() {
    const col = pick([0x4a90e2, 0xe8452f, 0xffc53a, 0x57b75a]), feath = M(col, 0.8), bel = M(0xf3efe0, 0.9), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, feath, 0.26, 0.28, 0.38, 0, 0.6, 0, -0.25)); body.add(mk(SPHZ, bel, 0.2, 0.22, 0.28, 0, 0.55, 0.1, -0.25));
    const head = new T.Group(); head.position.set(0, 0.92, 0.26); body.add(head);
    head.add(mk(SPH, feath, 0.21)); head.add(mk(CONE, M(0xff9a2a, 0.5), 0.07, 0.2, 0.06, 0, -0.02, 0.27, Math.PI / 2, 0, 0)); eyes(head, 0.12, 0.05, 0.14, 0.055);
    const wings = [];
    for (const s of [-1, 1]) { const w = new T.Group(); w.position.set(s * 0.22, 0.7, 0); w.add(mk(SPH, feath, 0.24, 0.05, 0.3, s * 0.2, 0, -0.05)); body.add(w); wings.push(w); }
    body.add(mk(SPH, feath, 0.14, 0.04, 0.26, 0, 0.6, -0.45, 0.35));
    const legs = [];
    for (const s of [-1, 1]) { const l = new T.Group(); l.position.set(s * 0.09, 0.36, 0.02); l.add(mk(CYL, M(0xff9a2a), 0.02, 0.36, 0.02, 0, -0.18, 0)); body.add(l); legs.push({ hip: l, ph: s > 0 ? 0 : Math.PI }); }
    return { g, rig: { body, legs, head, tail: null, wings } };
  },
  fish() {
    const col = pick([0xff8a2a, 0x4fb3d9, 0xffd23a, 0xff5f8a, 0x7a6aff]), skin = M(col, 0.35, { emissive: col, emissiveIntensity: 0.12 }), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, skin, 0.2, 0.38, 0.6));
    const tail = new T.Group(); tail.position.z = -0.55; body.add(tail);
    tail.add(mk(CONE, skin, 0.34, 0.45, 0.06, 0, 0, -0.18, -Math.PI / 2, 0, 0));
    body.add(mk(CONE, skin, 0.2, 0.3, 0.04, 0, 0.38, -0.05, 0, 0, 0));
    const head = new T.Group(); head.position.z = 0.3; body.add(head); eyes(head, 0.13, 0.08, 0.12, 0.07);
    return { g, rig: { body, legs: [], head, tail } };
  },
  shark() {
    const skin = M(0x6f8fa6, 0.45), bel = M(0xeef2f4, 0.6), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, skin, 0.55, 0.58, 2.1)); body.add(mk(SPHZ, bel, 0.45, 0.38, 1.8, 0, -0.18, 0.1));
    body.add(mk(CONE, skin, 0.42, 1.1, 0.08, 0, 0.95, -0.1, -0.25, 0, 0));
    for (const s of [-1, 1]) body.add(mk(CONE, skin, 0.3, 0.8, 0.05, s * 0.7, -0.25, 0.5, 0, 0, s * 1.9));
    const tail = new T.Group(); tail.position.z = -2.0; body.add(tail);
    tail.add(mk(CONE, skin, 0.08, 1.2, 0.4, 0, 0.45, -0.3, -0.6, 0, 0)); tail.add(mk(CONE, skin, 0.07, 0.7, 0.3, 0, -0.3, -0.2, -2.4, 0, 0));
    const head = new T.Group(); head.position.z = 1.4; body.add(head); eyes(head, 0.42, 0.12, 0.1, 0.07);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) head.add(mk(CYL, M(0x4f6f86), 0.012, 0.3, 0.012, s * 0.5, 0, -0.2 - i * 0.13));
    return { g, rig: { body, legs: [], head, tail } };
  },
  whale() {
    const skin = M(0x3a6fae, 0.5), bel = M(0xb8c8d8, 0.7), g = new T.Group(), body = new T.Group(); g.add(body);
    body.add(mk(SPHZ, skin, 1.5, 1.25, 3.8)); body.add(mk(SPHZ, bel, 1.2, 0.8, 3.2, 0, -0.5, 0.4));
    for (let i = 0; i < 6; i++) body.add(mk(CYL, M(0x9fb0c0), 0.02, 2.4, 0.02, -0.5 + i * 0.2, -1.05, 1.5, Math.PI / 2, 0, 0));
    for (const s of [-1, 1]) body.add(mk(SPH, skin, 0.9, 0.12, 0.4, s * 1.6, -0.6, 1.2, 0, s * -0.5, s * -0.5));
    const tail = new T.Group(); tail.position.z = -3.6; body.add(tail);
    for (const s of [-1, 1]) tail.add(mk(SPH, skin, 1.1, 0.12, 0.6, s * 0.9, 0, -0.4, 0, s * 0.5, 0));
    const head = new T.Group(); head.position.z = 2.5; body.add(head); eyes(head, 1.22, -0.2, 0.2, 0.1);
    head.add(mk(CYL, M(0x22405f), 1.0, 0.04, 0.04, 0, -0.45, 0.9, 0, 0, Math.PI / 2));
    return { g, rig: { body, legs: [], head, tail } };
  },
};

WB.buildAnimal = function (key) {
  const def = WB.ANIMALS[key], fn = B[key];
  if (!def || !fn) return null;
  const q = fn();
  const box = new T.Box3().setFromObject(q.g), size = box.getSize(new T.Vector3());
  return { key, def, kind: def.kind, g: q.g, rig: q.rig, h: box.max.y, r: Math.max(size.x, size.z) / 2,
    t: rand(0, 10), walk: 0, timer: rand(0, 3), moving: false, target: null, home: null, yaw: rand(0, 6.28), hop: 0, air: 0 };
};

// ---------- zachowanie ----------
function blocked(W, x, z, r) {
  if (Math.abs(x) > WB.MAPR - 4 || Math.abs(z) > WB.MAPR - 4) return true;
  for (const c of W.colliders) if ((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < (c.r + r) * (c.r + r)) return true;
  for (const b of W.boxes) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return true;
  return false;
}
WB.blocked = blocked;
function dampYaw(a, b, k) { const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; }
WB.dampYaw = dampYaw;

WB.updateAnimal = function (an, dt, W, bx, bz, by) {
  const g = an.g, rig = an.rig, def = an.def;
  an.t += dt;
  const t = an.t;
  const dxB = bx - g.position.x, dzB = bz - g.position.z, dB = Math.hypot(dxB, dzB);
  const near = dB < 8 + an.r && Math.abs(by - g.position.y) < 6;
  let mv = 0;

  if (an.kind === 'swim') {
    // pływanie po okręgu wokół „domu” w wodzie
    an.ang = (an.ang || rand(0, 6.28)) + dt * def.spd * (an.dir || 1);
    const R = an.R || 6, x = an.home.x + Math.cos(an.ang) * R, z = an.home.z + Math.sin(an.ang) * R * 0.75;
    if (W.waterSD(x, z) > -1.4) { an.dir = -(an.dir || 1); an.R = Math.max(2.5, R * 0.85); }
    else { const nx = x - g.position.x, nz = z - g.position.z; if (Math.hypot(nx, nz) > 1e-4) an.yaw = Math.atan2(nx, nz); g.position.x = x; g.position.z = z; }
    let y = an.depth;
    if (an.key === 'whale') { an.spT = (an.spT == null ? rand(4, 9) : an.spT) - dt; const up = an.spT < 2.5 ? Math.sin(clamp(an.spT / 2.5, 0, 1) * Math.PI) : 0; y = an.depth + up * 1.05; if (an.spT < 1.25 && !an.spouted) { an.spouted = true; an.spout = true; } if (an.spT <= 0) { an.spT = rand(9, 15); an.spouted = false; } }
    g.position.y = y + Math.sin(t * 1.3) * 0.12;
    g.rotation.y = an.yaw;
    if (rig.tail) rig.tail.rotation.y = Math.sin(t * (an.key === 'fish' ? 9 : 3)) * (an.key === 'whale' ? 0.12 : 0.35);
    if (an.key === 'whale' && rig.tail) rig.tail.rotation.x = Math.sin(t * 1.6) * 0.18;
    rig.body.rotation.z = Math.sin(t * 2) * 0.04;
    return;
  }

  if (near) {
    an.moving = false; an.timer = Math.max(an.timer, 1.2);
    an.yaw = dampYaw(an.yaw, Math.atan2(dxB, dzB) + (an.kind === 'crab' ? -Math.PI / 2 : 0), Math.min(1, dt * 2.5));
  } else {
    an.timer -= dt;
    if (an.timer <= 0) {
      if (an.moving) { an.moving = false; an.timer = rand(1.5, 4); }
      else {
        for (let i = 0; i < 12; i++) {
          const a = rand(0, 6.28), d = rand(3, 10), x = an.home.x + Math.sin(a) * d, z = an.home.z + Math.cos(a) * d;
          if (W.waterSD(x, z) < 1.2 || blocked(W, x, z, an.r * 0.6)) continue;
          an.target = { x, z }; an.moving = true; an.timer = rand(3, 7);
          if (an.kind === 'bird' && Math.random() < 0.35) an.air = 1;
          break;
        }
        if (!an.moving) an.timer = 1;
      }
    }
  }
  if (an.moving && an.target) {
    const tx = an.target.x - g.position.x, tz = an.target.z - g.position.z, d = Math.hypot(tx, tz);
    if (d < 0.4) { an.moving = false; an.timer = rand(1.5, 4); an.air = 0; }
    else {
      const want = Math.atan2(tx, tz);
      const sp = def.spd * (an.kind === 'bird' && an.air ? 2.5 : 1);
      const hopOk = an.kind !== 'hop' || Math.sin(an.hop) > 0.05;
      if (hopOk) {
        const nx = g.position.x + tx / d * sp * dt, nz = g.position.z + tz / d * sp * dt;
        if (blocked(W, nx, nz, an.r * 0.6) || W.waterSD(nx, nz) < 0.8) { an.moving = false; an.timer = 0.5; an.air = 0; }
        else { g.position.x = nx; g.position.z = nz; mv = 1; }
      }
      an.yaw = dampYaw(an.yaw, want + (an.kind === 'crab' ? -Math.PI / 2 : 0), Math.min(1, dt * 4));
      if (an.kind === 'hop') mv = 1;
    }
  }
  g.rotation.y = an.yaw;
  const gy = Math.max(W.H(g.position.x, g.position.z), 0.05);
  // wysokość (skoki, lot ptaka)
  let lift = 0;
  if (an.kind === 'hop' && mv) { an.hop += dt * (an.key === 'frog' ? 6 : 8); lift = Math.max(0, Math.sin(an.hop)) * (an.key === 'frog' ? 0.6 : 0.45); }
  else an.hop = 0;
  if (an.kind === 'bird') { an.fly = (an.fly || 0) + ((an.air && an.moving ? 1 : 0) - (an.fly || 0)) * Math.min(1, dt * 2); lift = an.fly * (2.5 + Math.sin(t * 2) * 0.4); }
  g.position.y = gy + lift;

  an.walk += dt * def.spd * 3.2 * (mv ? 1 : 0);
  const amp = mv ? 0.55 : 0;
  for (const L of rig.legs) {
    const s = Math.sin(an.walk + L.ph) * amp;
    if (L.roll) L.hip.rotation.z = (mv ? Math.sin(an.walk * 2 + L.ph) * 0.3 : 0) * L.roll;
    else if (L.yaw) L.hip.rotation.y = s * 0.9;
    else L.hip.rotation.x = an.kind === 'hop' ? (lift > 0.05 ? -0.6 : 0) * (L.ph ? -1 : 1) : s;
  }
  rig.body.position.y = mv && an.kind === 'walk' ? Math.abs(Math.sin(an.walk)) * 0.05 : 0;
  rig.body.scale.y = 1 + Math.sin(t * 2.2) * 0.012;
  if (rig.head) {
    const rel = near ? clamp(((Math.atan2(dxB, dzB) - an.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI, -0.8, 0.8) : Math.sin(t * 0.4) * 0.2;
    rig.head.rotation.y += (rel - rig.head.rotation.y) * Math.min(1, dt * 3);
  }
  if (rig.tail) rig.tail.rotation.y = Math.sin(t * (mv ? 5 : 1.6)) * 0.3;
  if (rig.trunk) rig.trunk.forEach((s, i) => { s.rotation.x = 0.28 + Math.sin(t * 1.4 - i * 0.5) * 0.13; s.rotation.z = Math.sin(t * 0.9 - i * 0.4) * 0.06; });
  if (rig.ear1) { rig.ear1.rotation.y = 0.35 + Math.sin(t * 1.7) * 0.15; rig['ear-1'].rotation.y = -0.35 - Math.sin(t * 1.7 + 0.5) * 0.15; }
  if (rig.wings) { const f = an.fly > 0.2 ? Math.sin(t * 22) * 0.9 : Math.sin(t * 1.5) * 0.05; rig.wings[0].rotation.z = f; rig.wings[1].rotation.z = -f; }
  if (rig.segs) {   // wąż: fala wzdłuż ciała
    const ph = t * (an.moving ? 5 : 1.4);
    rig.segs.forEach((s, i) => { s.position.x = Math.sin(ph - i * 0.55) * 0.32 * Math.min(1, i / 3 + 0.2); });
    rig.head.position.x = Math.sin(ph + 0.55) * 0.08;
    if (rig.tongue) rig.tongue.visible = Math.sin(t * 3) > 0.6;
  }
  if (rig.claws) rig.claws.forEach((c, i) => { c.rotation.y = Math.sin(t * 4 + i) * 0.25; });
};

// ---------- Dziki Komar ----------
WB.buildMosquito = function () {
  const g = new T.Group(), body = new T.Group(); g.add(body);
  const dark = M(0x2a2420, 0.45), abd = texMat('moz', stripes('#1b1816', '#e8e2d4', 9, 1, 0.22), 0.5);
  const eyeM = new T.MeshStandardMaterial({ color: 0x6a0a0a, roughness: 0.25, emissive: 0xff2010, emissiveIntensity: 0.15 });
  body.add(mk(SPHZ, dark, 0.26, 0.24, 0.32, 0, 0, 0.05));
  const ab = mk(SPHZ, abd, 0.17, 0.16, 0.72, 0, -0.14, -0.72, 0.28); body.add(ab);
  const head = new T.Group(); head.position.set(0, 0.08, 0.42); body.add(head);
  head.add(mk(SPH, dark, 0.17));
  for (const s of [-1, 1]) head.add(mk(SPH, eyeM, 0.12, 0.13, 0.11, s * 0.11, 0.03, 0.06));
  head.add(seg(CYL, M(0x1a1612, 0.4), 0.018, 0.85, new T.Vector3(0, -0.05, 0.12), new T.Vector3(0, -0.35, 1)));
  for (const s of [-1, 1]) head.add(seg(CYL, dark, 0.012, 0.42, new T.Vector3(s * 0.05, 0.08, 0.12), new T.Vector3(s * 0.4, 0.7, 0.8)));
  const wingM = new T.MeshStandardMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.38, roughness: 0.15, side: T.DoubleSide, depthWrite: false });
  const wings = [];
  for (const s of [-1, 1]) { const w = new T.Group(); w.position.set(s * 0.12, 0.2, 0.0); w.add(mk(SPH, wingM, 0.42, 0.02, 0.15, s * 0.42, 0, -0.08, 0, s * -0.35, 0)); body.add(w); wings.push(w); }
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hip = new T.Group(); hip.position.set(s * 0.15, -0.12, 0.15 - i * 0.12);
    hip.add(seg(CYL, dark, 0.012, 0.55, new T.Vector3(), new T.Vector3(s * 0.8, 0.25, (1 - i) * 0.5)));
    hip.add(seg(CYL, dark, 0.009, 0.8, new T.Vector3(s * 0.43, 0.14, (1 - i) * 0.27), new T.Vector3(s * 0.25, -1, (1 - i) * 0.3)));
    body.add(hip); legs.push(hip);
  }
  g.scale.setScalar(1.45);
  return { g, body, wings, legs, eyeM };
};
WB.animateMosquito = function (mo, t, chase) {
  const f = Math.sin(t * 75 + mo.seed) * 0.55;
  mo.parts.wings[0].rotation.z = 0.25 + f; mo.parts.wings[1].rotation.z = -0.25 - f;
  mo.parts.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 2 + i) * 0.12; });
  mo.parts.body.rotation.x = chase ? 0.25 : 0.08;
  mo.parts.eyeM.emissiveIntensity = chase ? 1.6 + Math.sin(t * 10) * 0.5 : 0.15;
};
})();
