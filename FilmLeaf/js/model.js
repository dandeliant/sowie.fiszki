// FilmLeaf — model projektu: ścieżki, klipy, czasy
import { uid } from './util.js';

export const ASPECTS = [
  { id: '16:9', w: 1920, h: 1080, label: '16:9', hint: 'YouTube' },
  { id: '9:16', w: 1080, h: 1920, label: '9:16', hint: 'TikTok / Reels' },
  { id: '1:1', w: 1080, h: 1080, label: '1:1', hint: 'Instagram' },
  { id: '4:5', w: 1080, h: 1350, label: '4:5', hint: 'Post' },
  { id: '4:3', w: 1440, h: 1080, label: '4:3', hint: 'Klasyczny' },
  { id: '21:9', w: 2520, h: 1080, label: '21:9', hint: 'Kinowy' },
];

export const MIN_CLIP = 0.1; // s

export function newProject(name = 'Nowy projekt') {
  return {
    id: uid('prj'),
    name,
    version: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    settings: { aspect: '16:9', width: 1920, height: 1080, fps: 30, bg: '#000000' },
    media: {},
    tracks: [
      { id: 'main', kind: 'video', name: 'Główna', main: true, muted: false, hidden: false, locked: false },
      { id: uid('trk'), kind: 'audio', name: 'Audio 1', muted: false, hidden: false, locked: false },
    ],
    clips: [],
  };
}

/** Upgrade starszych/niepełnych projektów (np. po aktualizacji aplikacji) */
export function migrateProject(p) {
  p.settings = Object.assign({ aspect: '16:9', width: 1920, height: 1080, fps: 30, bg: '#000000' }, p.settings || {});
  p.media = p.media || {};
  p.tracks = p.tracks || [];
  if (!p.tracks.some((t) => t.main)) p.tracks.unshift({ id: 'main', kind: 'video', name: 'Główna', main: true });
  p.clips = (p.clips || []).map((c) => fillClipDefaults(c));
  return p;
}

export const defaultText = () => ({
  content: 'Twój tekst',
  font: 'Arial',
  size: 80,
  color: '#ffffff',
  bold: true,
  italic: false,
  align: 'center',
  strokeColor: '#000000',
  strokeWidth: 0,
  bgColor: '#000000',
  bgOpacity: 0,
  shadow: true,
  glow: false,
  letterSpacing: 0,
  boxWidth: 0.9,
  uppercase: false,
});

/** Usuwanie tła kolorem (green screen) */
export const defaultChroma = () => ({ on: false, color: '#00d639', sim: 0.4, smooth: 0.08, spill: 0.6 });
/** Efekty dźwięku: korektor (dB), efekt głosu, filtr szumów, wyrównanie głośności, panorama, normalizacja */
export const defaultAfx = () => ({ low: 0, mid: 0, high: 0, voice: 'none', denoise: false, comp: false, pan: 0, norm: 1 });

export function fillClipDefaults(c) {
  const d = {
    id: uid('clp'), trackId: 'main', type: 'video', mediaId: null,
    start: 0, in: 0, out: 3, speed: 1,
    volume: 1, muted: false, fadeIn: 0, fadeOut: 0,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipH: false, flipV: false },
    fit: 'contain',
    crop: { l: 0, t: 0, r: 0, b: 0 },
    blend: 'source-over',
    bgFill: 'none', bgColor: '#1b1b1f',
    filter: 'none', filterAmount: 1,
    adjust: { brightness: 0, contrast: 0, saturation: 0, temperature: 0, hue: 0, blur: 0, vignette: 0 },
    effect: { type: 'none', intensity: 0.5 },
    animIn: { type: 'none', dur: 0.5 },
    animOut: { type: 'none', dur: 0.5 },
    motion: 'none',
    transition: { type: 'none', dur: 0.6 },
    kf: [], kfEase: 'smooth',
    chroma: defaultChroma(),
    afx: defaultAfx(),
    name: '',
  };
  const out = Object.assign({}, d, c);
  for (const k of ['transform', 'crop', 'adjust', 'effect', 'animIn', 'animOut', 'transition', 'chroma', 'afx']) {
    out[k] = Object.assign({}, d[k], c[k] || {});
  }
  out.kf = Array.isArray(c.kf) ? c.kf.map((k) => ({ ...k })).sort((a, b) => a.t - b.t) : [];
  if (out.type === 'text') out.text = Object.assign(defaultText(), c.text || {});
  return out;
}

export function makeClip(type, props = {}) {
  return fillClipDefaults({ ...props, type });
}

export const clipLen = (c) => Math.max(0, (c.out - c.in) / (c.speed || 1));
export const clipEnd = (c) => c.start + clipLen(c);

export function projectDuration(p) {
  let d = 0;
  for (const c of p.clips) d = Math.max(d, clipEnd(c));
  return d;
}

export const trackAccepts = (track, clipType) =>
  (track.kind === 'video' && (clipType === 'video' || clipType === 'image')) ||
  (track.kind === 'audio' && clipType === 'audio') ||
  (track.kind === 'text' && clipType === 'text');

export const kindForClip = (type) => (type === 'audio' ? 'audio' : type === 'text' ? 'text' : 'video');

export function clipsOnTrack(p, trackId) {
  return p.clips.filter((c) => c.trackId === trackId).sort((a, b) => a.start - b.start);
}

export function isRangeFree(p, trackId, start, end, ignoreId) {
  return !p.clips.some((c) => c.trackId === trackId && c.id !== ignoreId && c.start < end - 1e-4 && clipEnd(c) > start + 1e-4);
}

const KIND_NAMES = { video: 'Nakładka', audio: 'Audio', text: 'Tekst' };

/** Tworzy nową ścieżkę w sensownym miejscu (tekst na górze, nakładki nad główną, audio na dole) */
export function addTrack(p, kind) {
  const n = p.tracks.filter((t) => t.kind === kind && !t.main).length + 1;
  const tr = { id: uid('trk'), kind, name: `${KIND_NAMES[kind]} ${n}`, muted: false, hidden: false, locked: false };
  const mainIdx = p.tracks.findIndex((t) => t.main);
  if (kind === 'audio') p.tracks.push(tr);
  else if (kind === 'text') p.tracks.unshift(tr);
  else {
    // nakładka: tuż nad główną ścieżką (pod ścieżkami tekstu)
    p.tracks.splice(Math.max(0, mainIdx), 0, tr);
  }
  return tr;
}

/** Znajdź (lub utwórz) ścieżkę, na której klip zmieści się w przedziale czasu */
export function findTrackFor(p, clipType, start, len, preferMain = true) {
  const kind = kindForClip(clipType);
  const candidates = p.tracks.filter((t) => t.kind === kind && !t.locked);
  // główna ścieżka ma pierwszeństwo dla wideo/zdjęć
  candidates.sort((a, b) => (preferMain ? (b.main ? 1 : 0) - (a.main ? 1 : 0) : 0));
  if (kind === 'text') candidates.reverse(); // tekst: najpierw ścieżka najbliższa głównej
  for (const t of candidates) if (isRangeFree(p, t.id, start, start + len)) return t;
  return addTrack(p, kind);
}

/** Usuwa nakładanie klipów na ścieżce (przesuwa kolejne w prawo); na głównej z magnesem — dosuwa do siebie */
export function normalizeTrack(p, trackId, magnet = false) {
  const tr = p.tracks.find((t) => t.id === trackId);
  if (!tr) return;
  const clips = clipsOnTrack(p, trackId);
  if (tr.main && magnet) {
    let t = 0;
    for (const c of clips) { c.start = t; t = clipEnd(c); }
    return;
  }
  let prevEnd = 0;
  for (const c of clips) {
    if (c.start < 0) c.start = 0;
    if (c.start < prevEnd - 1e-6) c.start = prevEnd;
    prevEnd = clipEnd(c);
  }
}

export function normalizeAll(p, magnet) {
  for (const t of p.tracks) normalizeTrack(p, t.id, magnet);
}

/** Usuwa puste ścieżki pomocnicze (poza główną i ostatnią audio) */
export function pruneEmptyTracks(p) {
  const used = new Set(p.clips.map((c) => c.trackId));
  const audioCount = () => p.tracks.filter((t) => t.kind === 'audio').length;
  p.tracks = p.tracks.filter((t) => {
    if (t.main || used.has(t.id)) return true;
    if (t.kind === 'audio' && audioCount() <= 1) return true;
    return false;
  });
}

/** Poprzedni klip stykający się z danym (do przejść) */
export function prevAdjacent(p, clip) {
  const list = clipsOnTrack(p, clip.trackId);
  const i = list.findIndex((c) => c.id === clip.id);
  if (i <= 0) return null;
  const prev = list[i - 1];
  return Math.abs(clipEnd(prev) - clip.start) < 0.05 ? prev : null;
}

/** Czas źródłowy dla klipu w chwili t (z uchwytami poza in/out, przycięty do długości mediów) */
export function srcTimeAt(c, t, media) {
  let s = c.in + (t - c.start) * (c.speed || 1);
  if (media && media.duration) s = Math.min(Math.max(0, s), Math.max(0, media.duration - 0.02));
  return Math.max(0, s);
}

/** Mnożnik głośności z narastaniem/wyciszaniem w czasie lokalnym klipu */
export function fadeGain(c, localT) {
  const len = clipLen(c);
  let g = 1;
  if (c.fadeIn > 0 && localT < c.fadeIn) g *= Math.max(0, localT / c.fadeIn);
  if (c.fadeOut > 0 && localT > len - c.fadeOut) g *= Math.max(0, (len - localT) / c.fadeOut);
  return g;
}

/* ---------- Klatki kluczowe (pozycja, skala, obrót, krycie) ----------
   Czas klatki zapisany jako czas źródłowy (jak „in/out”), więc przycinanie i dzielenie klipu nie przesuwa animacji. */
export const KF_PROPS = ['x', 'y', 'scale', 'rotation', 'opacity'];
export const kfSrc = (c, localT) => c.in + localT * (c.speed || 1);
export const kfLocal = (c, st) => (st - c.in) / (c.speed || 1);
const kfEase = (c, q) => (c.kfEase === 'linear' ? q : (1 - Math.cos(Math.PI * q)) / 2);

/** Przekształcenie obrazu klipu w chwili lokalnej localT (z interpolacją klatek kluczowych) */
export function transformAt(c, localT) {
  const kf = c.kf;
  if (!kf || !kf.length) return c.transform;
  const st = kfSrc(c, localT);
  let a = null, b = null;
  for (const k of kf) { if (k.t <= st) a = k; else { b = k; break; } }
  if (!a) a = b;
  if (!b) b = a;
  const q = a === b || b.t === a.t ? 0 : kfEase(c, (st - a.t) / (b.t - a.t));
  const out = { ...c.transform };
  for (const p of KF_PROPS) {
    const va = a[p] ?? c.transform[p], vb = b[p] ?? c.transform[p];
    out[p] = va + (vb - va) * q;
  }
  return out;
}

/** Indeks klatki kluczowej w chwili localT (±1 klatka przy 30 kl/s) albo -1 */
export function kfIndexAt(c, localT) {
  if (!c.kf?.length) return -1;
  const st = kfSrc(c, localT), eps = 0.017 * (c.speed || 1);
  return c.kf.findIndex((k) => Math.abs(k.t - st) < eps);
}

/** Dodaje klatkę kluczową z bieżącymi wartościami w chwili localT; zwraca jej indeks */
export function addKeyframe(c, localT) {
  const cur = transformAt(c, localT);
  const k = { t: kfSrc(c, localT) };
  for (const p of KF_PROPS) k[p] = cur[p];
  const eps = 0.017 * (c.speed || 1);
  c.kf = (c.kf || []).filter((x) => Math.abs(x.t - k.t) >= eps);
  c.kf.push(k);
  c.kf.sort((x, y) => x.t - y.t);
  return c.kf.indexOf(k);
}

/** Usuwa klatkę kluczową; po usunięciu ostatniej obraz zostaje taki, jak w tej klatce */
export function removeKeyframe(c, i) {
  const k = c.kf?.[i];
  if (!k) return;
  c.kf.splice(i, 1);
  if (!c.kf.length) for (const p of KF_PROPS) c.transform[p] = k[p];
}

/** Zmiana przekształcenia: bez klatek — wprost; z klatkami — w klatce w chwili localT (tworzy ją w razie potrzeby) */
export function setTransformAt(c, localT, patch) {
  if (!c.kf?.length) { Object.assign(c.transform, patch); return; }
  let i = kfIndexAt(c, localT);
  if (i < 0) i = addKeyframe(c, localT);
  for (const [p, v] of Object.entries(patch)) {
    if (KF_PROPS.includes(p)) c.kf[i][p] = v;
    else c.transform[p] = v;
  }
}
