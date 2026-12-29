// FilmLeaf — import i analiza multimediów (wideo, audio, zdjęcia), cache URL-i / bitmap / audio
import { uid, toast } from './util.js';
import { db } from './db.js';
import { store } from './store.js';

const urls = new Map();        // mediaId -> objectURL
const blobs = new Map();       // mediaId -> Blob
const bitmaps = new Map();     // mediaId -> ImageBitmap | 'loading'
const audioBufs = new Map();   // mediaId -> Promise<AudioBuffer|null>
const thumbImgs = new Map();   // mediaId -> HTMLImageElement[]
const bitmapWaiters = new Set();

export const SAMPLE_RATE = 48000;
let decodeCtx = null;
const getDecodeCtx = () => (decodeCtx ||= new OfflineAudioContext(2, 1, SAMPLE_RATE));

const VIDEO_EXT = /\.(mp4|m4v|mov|webm|mkv|avi|ogv|3gp)$/i;
const AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|weba)$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i;

export function detectType(file) {
  const t = file.type || '';
  if (t.startsWith('video/') || VIDEO_EXT.test(file.name)) return 'video';
  if (t.startsWith('audio/') || AUDIO_EXT.test(file.name)) return 'audio';
  if (t.startsWith('image/') || IMAGE_EXT.test(file.name)) return 'image';
  if (/\.srt$/i.test(file.name) || /\.vtt$/i.test(file.name)) return 'subtitles';
  return null;
}

export const getUrl = (id) => urls.get(id) || null;
export const getBlob = (id) => blobs.get(id) || null;

function register(id, blob) {
  blobs.set(id, blob);
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob));
}

export function unregister(id) {
  const u = urls.get(id);
  if (u) URL.revokeObjectURL(u);
  urls.delete(id); blobs.delete(id); bitmaps.delete(id); audioBufs.delete(id); thumbImgs.delete(id);
}

export function unregisterAll() { for (const id of [...urls.keys()]) unregister(id); }

/** Wczytuje bloby projektu z IndexedDB po otwarciu */
export async function restoreMedia(project) {
  let missing = 0;
  for (const m of Object.values(project.media)) {
    try {
      const b = await db.getBlob(m.id);
      if (b) { register(m.id, b); m.missing = false; } else { m.missing = true; missing++; }
    } catch { m.missing = true; missing++; }
  }
  if (missing) toast(`Brakuje ${missing} plików w pamięci przeglądarki — zaimportuj je ponownie.`, 'warn', 6000);
}

/** Bitmapa zdjęcia (synchronicznie z cache; null = jeszcze się ładuje) */
export function getBitmap(id, onReady) {
  const b = bitmaps.get(id);
  if (b && b !== 'loading') return b;
  if (onReady) bitmapWaiters.add(onReady);
  if (!b) {
    const blob = blobs.get(id);
    if (!blob) return null;
    bitmaps.set(id, 'loading');
    loadBitmap(blob).then((bmp) => {
      bitmaps.set(id, bmp);
      for (const fn of bitmapWaiters) fn();
      bitmapWaiters.clear();
    }).catch(() => bitmaps.delete(id));
  }
  return null;
}

export async function getBitmapAsync(id) {
  const b = bitmaps.get(id);
  if (b && b !== 'loading') return b;
  const blob = blobs.get(id);
  if (!blob) return null;
  const bmp = await loadBitmap(blob);
  bitmaps.set(id, bmp);
  return bmp;
}

async function loadBitmap(blob) {
  try {
    return await createImageBitmap(blob);
  } catch {
    // np. SVG — przez <img>
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || 1024; c.height = img.naturalHeight || 1024;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await createImageBitmap(c);
  }
}

/** Zdekodowane audio (48 kHz) — do miksu przy eksporcie */
export function getAudioBuffer(id) {
  if (!audioBufs.has(id)) {
    const blob = blobs.get(id);
    audioBufs.set(id, blob ? decodeAudio(blob) : Promise.resolve(null));
  }
  return audioBufs.get(id);
}

async function decodeAudio(blob) {
  try {
    const ab = await blob.arrayBuffer();
    return await getDecodeCtx().decodeAudioData(ab);
  } catch {
    return null;
  }
}

/** Miniatury jako <img> (do rysowania na osi czasu) */
export function getThumbImages(m) {
  if (!m?.thumbs?.length) return [];
  let arr = thumbImgs.get(m.id);
  if (!arr) {
    arr = m.thumbs.map((src) => { const i = new Image(); i.src = src; return i; });
    thumbImgs.set(m.id, arr);
  }
  return arr;
}

/* ---------- Analiza plików ---------- */

function waitEvent(el, ev, errEv = 'error', ms = 15000) {
  return new Promise((res, rej) => {
    const tm = setTimeout(() => { cleanup(); rej(new Error('timeout: ' + ev)); }, ms);
    const ok = () => { cleanup(); res(); };
    const bad = () => { cleanup(); rej(new Error('Nie można odczytać pliku')); };
    const cleanup = () => { clearTimeout(tm); el.removeEventListener(ev, ok); el.removeEventListener(errEv, bad); };
    el.addEventListener(ev, ok, { once: true });
    el.addEventListener(errEv, bad, { once: true });
  });
}

function peaksFrom(buf) {
  const dur = buf.duration;
  const perSec = dur > 600 ? 10 : dur > 120 ? 25 : 50;
  const n = Math.max(1, Math.ceil(dur * perSec));
  const step = buf.length / n;
  const chs = [];
  for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) chs.push(buf.getChannelData(c));
  const out = new Array(n);
  let max = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * step), b = Math.min(buf.length, Math.floor((i + 1) * step));
    let pk = 0;
    const stride = Math.max(1, Math.floor((b - a) / 200));
    for (const ch of chs) for (let j = a; j < b; j += stride) { const v = Math.abs(ch[j]); if (v > pk) pk = v; }
    out[i] = pk; if (pk > max) max = pk;
  }
  const k = max > 0 ? 1 / max : 1;
  return { perSec, data: out.map((v) => Math.round(Math.min(1, v * k) * 100) / 100) };
}

async function videoThumbs(url, duration, w, h) {
  const v = document.createElement('video');
  v.muted = true; v.preload = 'auto'; v.playsInline = true; v.src = url;
  await waitEvent(v, 'loadeddata').catch(() => {});
  const count = Math.max(1, Math.min(12, Math.round(duration / 2.5)));
  const tw = 160, th = Math.max(40, Math.round(160 * (h / w) || 90));
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const ctx = c.getContext('2d');
  const thumbs = [];
  for (let i = 0; i < count; i++) {
    const t = Math.min(duration - 0.05, (duration * (i + 0.5)) / count);
    try {
      v.currentTime = Math.max(0, t);
      await waitEvent(v, 'seeked', 'error', 8000);
      ctx.drawImage(v, 0, 0, tw, th);
      thumbs.push(c.toDataURL('image/jpeg', 0.7));
    } catch { break; }
  }
  v.removeAttribute('src'); v.load();
  return thumbs;
}

async function analyzeVideo(file, url) {
  const v = document.createElement('video');
  v.preload = 'metadata'; v.muted = true; v.src = url;
  await waitEvent(v, 'loadedmetadata');
  let duration = v.duration;
  if (!isFinite(duration)) {
    // webm z MediaRecordera: wymuś wyliczenie długości
    v.currentTime = 1e7;
    await waitEvent(v, 'seeked', 'error', 8000).catch(() => {});
    duration = v.duration;
    v.currentTime = 0;
  }
  const width = v.videoWidth, height = v.videoHeight;
  v.removeAttribute('src'); v.load();
  if (!width || !height) throw new Error('Plik nie zawiera obrazu wideo lub kodek nie jest obsługiwany przez przeglądarkę');
  const thumbs = await videoThumbs(url, duration, width, height);
  let hasAudio = false, waveform = null;
  const buf = await decodeAudio(file);
  if (buf && buf.duration > 0.05) { hasAudio = true; waveform = peaksFrom(buf); }
  return { duration, width, height, thumbs, hasAudio, waveform, _buf: buf };
}

async function analyzeAudio(file) {
  const buf = await decodeAudio(file);
  if (!buf) throw new Error('Nie można zdekodować audio');
  return { duration: buf.duration, hasAudio: true, waveform: peaksFrom(buf), thumbs: [], _buf: buf };
}

async function analyzeImage(file) {
  const bmp = await loadBitmap(file);
  const c = document.createElement('canvas');
  const tw = 160, th = Math.max(40, Math.round((160 * bmp.height) / bmp.width));
  c.width = tw; c.height = th;
  c.getContext('2d').drawImage(bmp, 0, 0, tw, th);
  return { duration: 5, width: bmp.width, height: bmp.height, thumbs: [c.toDataURL('image/jpeg', 0.75)], hasAudio: false, _bmp: bmp };
}

/**
 * Importuje pliki do projektu. Zwraca listę utworzonych opisów mediów.
 * onStatus(name, state) — do pokazywania postępu w bibliotece.
 */
export async function importFiles(files, onStatus) {
  const created = [];
  for (const file of files) {
    const type = detectType(file);
    if (!type || type === 'subtitles') continue;
    const id = uid('med');
    onStatus && onStatus(file.name, 'start', id);
    try {
      register(id, file);
      const url = urls.get(id);
      let info;
      if (type === 'video') info = await analyzeVideo(file, url);
      else if (type === 'audio') info = await analyzeAudio(file);
      else info = await analyzeImage(file);
      if (info._buf) { audioBufs.set(id, Promise.resolve(info._buf)); }
      if (info._bmp) bitmaps.set(id, info._bmp);
      delete info._buf; delete info._bmp;
      const m = { id, type, name: file.name, size: file.size, mime: file.type, addedAt: Date.now(), ...info };
      await db.putBlob(id, file);
      store.project.media[id] = m;
      created.push(m);
      onStatus && onStatus(file.name, 'done', id);
    } catch (e) {
      console.error(e);
      unregister(id);
      onStatus && onStatus(file.name, 'error', id);
      toast(`Nie udało się zaimportować „${file.name}”: ${e.message || e}`, 'error', 6000);
    }
  }
  if (created.length) { store.emit('media'); store.scheduleSave(); }
  return created;
}

/** Usuwa medium z projektu (i jego klipy) */
export async function removeMedia(id) {
  const p = store.project;
  p.clips = p.clips.filter((c) => c.mediaId !== id);
  delete p.media[id];
  unregister(id);
  await db.deleteBlob(id).catch(() => {});
  store.clearHistory(); // historia mogłaby odwoływać się do usuniętego pliku
  if (store.selectedId && !store.clip(store.selectedId)) store.selectedId = null;
  store.tidy();
  store.emit('media');
  store.changed();
}

/* ---------- Napisy SRT / VTT ---------- */
export function parseSubtitles(text) {
  const out = [];
  const blocks = text.replace(/\r/g, '').replace(/^WEBVTT.*\n/, '').split(/\n\s*\n/);
  const ts = (s) => {
    const m = /(?:(\d+):)?(\d+):(\d+)[.,](\d+)/.exec(s.trim());
    if (!m) return null;
    return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / Math.pow(10, m[4].length);
  };
  for (const b of blocks) {
    const lines = b.split('\n').filter((l) => l.trim() !== '');
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, z] = lines[i].split('-->');
    const s = ts(a), e = ts(z);
    const content = lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (s !== null && e !== null && e > s && content) out.push({ start: s, end: e, text: content });
  }
  return out;
}
