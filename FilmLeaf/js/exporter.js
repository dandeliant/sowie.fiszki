// FilmLeaf — eksport MP4/WebM w przeglądarce: WebCodecs + Mediabunny (szybciej niż w czasie rzeczywistym)
import { store } from './store.js';
import { computeLayers, drawFrame } from './render.js';
import { projectDuration, clipLen, migrateProject } from './model.js';
import * as media from './media.js';
import { h, icon, modal, fmtDur, fmtBytes, downloadBlob, safeFileName, toast } from './util.js';

let MB = null;
const loadMB = async () => (MB ||= await import('../vendor/mediabunny.min.mjs'));

export const RESOLUTIONS = [
  [480, '480p'], [720, '720p HD'], [1080, '1080p Full HD'], [1440, '1440p 2K'], [2160, '2160p 4K'],
];

export function exportSize(s, short) {
  const k = short / Math.min(s.width, s.height);
  const even = (v) => Math.max(2, Math.round(v / 2) * 2);
  return { W: even(s.width * k), H: even(s.height * k) };
}

export const supportsWebCodecs = () => typeof window.VideoEncoder === 'function' && typeof window.VideoFrame === 'function';

/* ---------- miks audio (OfflineAudioContext) ---------- */
async function renderAudioMix(p, duration) {
  const sr = media.SAMPLE_RATE;
  const clips = p.clips.filter((c) => {
    if (c.type !== 'video' && c.type !== 'audio') return false;
    const tr = p.tracks.find((t) => t.id === c.trackId);
    const m = p.media[c.mediaId];
    return m && !m.missing && m.hasAudio && !c.muted && !(tr && tr.muted) && c.volume > 0;
  });
  if (!clips.length) return null;
  const oac = new OfflineAudioContext(2, Math.max(1, Math.ceil(duration * sr)), sr);
  let any = false;
  for (const c of clips) {
    const buf = await media.getAudioBuffer(c.mediaId);
    if (!buf) continue;
    const src = oac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = c.speed || 1;
    const g = oac.createGain();
    src.connect(g).connect(oac.destination);
    const len = clipLen(c);
    const vol = c.volume ?? 1;
    const fi = Math.min(c.fadeIn || 0, len / 2), fo = Math.min(c.fadeOut || 0, len / 2);
    g.gain.setValueAtTime(fi > 0 ? 0 : vol, c.start);
    if (fi > 0) g.gain.linearRampToValueAtTime(vol, c.start + fi);
    if (fo > 0) {
      g.gain.setValueAtTime(vol, c.start + len - fo);
      g.gain.linearRampToValueAtTime(0, c.start + len);
    }
    if (c.in < buf.duration) {
      src.start(c.start, c.in);
      src.stop(c.start + len);
      any = true;
    }
  }
  if (!any) return null;
  return await oac.startRendering();
}

/* ---------- źródła klatek ---------- */
class SinkSource {
  constructor(sink, times) { this.gen = sink.canvasesAtTimestamps(times); this.last = null; }
  async next() {
    const r = await this.gen.next();
    if (!r.done && r.value) this.last = r.value.canvas;
    return this.last;
  }
  close() { try { this.gen.return(); } catch {} }
}

class ElementSource {
  constructor(url) {
    this.el = document.createElement('video');
    this.el.muted = true; this.el.preload = 'auto'; this.el.src = url;
  }
  async init() {
    if (this.el.readyState >= 2) return;
    await new Promise((res) => { this.el.addEventListener('loadeddata', res, { once: true }); setTimeout(res, 8000); });
  }
  async next(ts) {
    const el = this.el;
    if (Math.abs(el.currentTime - ts) > 0.0005) {
      await new Promise((res) => {
        const tm = setTimeout(res, 4000);
        el.addEventListener('seeked', () => { clearTimeout(tm); res(); }, { once: true });
        el.currentTime = ts;
      });
    }
    return el.readyState >= 2 ? el : null;
  }
  close() { this.el.removeAttribute('src'); this.el.load(); }
}

async function makeSource(clip, times) {
  const blob = media.getBlob(clip.mediaId);
  if (!blob) return null;
  try {
    const input = new MB.Input({ source: new MB.BlobSource(blob), formats: MB.ALL_FORMATS });
    const track = await input.getPrimaryVideoTrack();
    if (track && (await track.canDecode())) {
      const first = await track.getFirstTimestamp();
      const sink = new MB.CanvasSink(track, { poolSize: 0 });
      return new SinkSource(sink, times.map((t) => Math.max(first, t)));
    }
  } catch (e) { console.warn('Mediabunny: przełączam na <video>', e); }
  const es = new ElementSource(media.getUrl(clip.mediaId));
  await es.init();
  return es;
}

/**
 * Eksportuje projekt. opts: {short, fps, quality, format}
 * onProgress({stage, frac, frame, frames})
 */
export async function exportProject(opts, onProgress, signal) {
  if (!supportsWebCodecs()) throw new Error('Ta przeglądarka nie obsługuje WebCodecs. Użyj aktualnego Chrome, Edge lub Opery.');
  await loadMB();
  const p = migrateProject(structuredClone(store.project));
  const duration = projectDuration(p);
  if (duration <= 0) throw new Error('Oś czasu jest pusta.');
  const { W, H } = exportSize(p.settings, opts.short);
  const fps = opts.fps;
  const N = Math.max(1, Math.round(duration * fps));
  const webm = opts.format === 'webm';

  onProgress({ stage: 'Sprawdzanie kodeków…', frac: 0 });
  const vcodec = await MB.getFirstEncodableVideoCodec(webm ? ['vp9', 'vp8', 'av1'] : ['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H });
  if (!vcodec) throw new Error(`Przeglądarka nie potrafi zakodować wideo ${W}×${H}. Wybierz niższą rozdzielczość.`);

  onProgress({ stage: 'Miksowanie dźwięku…', frac: 0.01 });
  const mix = await renderAudioMix(p, duration);
  const acodec = mix ? await MB.getFirstEncodableAudioCodec(webm ? ['opus', 'vorbis'] : ['aac', 'opus'], { numberOfChannels: 2, sampleRate: mix.sampleRate }) : null;
  if (mix && !acodec) toast('Nie można zakodować dźwięku w tej przeglądarce — film będzie bez dźwięku.', 'warn', 6000);

  const quality = { low: MB.QUALITY_MEDIUM, std: MB.QUALITY_HIGH, high: MB.QUALITY_VERY_HIGH }[opts.quality] || MB.QUALITY_HIGH;
  const output = new MB.Output({
    format: webm ? new MB.WebMOutputFormat() : new MB.Mp4OutputFormat({ fastStart: 'in-memory' }),
    target: new MB.BufferTarget(),
  });
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: false });
  const vsrc = new MB.CanvasSource(canvas, { codec: vcodec, bitrate: quality, keyFrameInterval: 2, latencyMode: 'quality' });
  output.addVideoTrack(vsrc, { frameRate: fps });
  let asrc = null;
  if (mix && acodec) {
    asrc = new MB.AudioBufferSource({ codec: acodec, bitrate: MB.QUALITY_HIGH });
    output.addAudioTrack(asrc);
  }
  output.setMetadataTags?.({ title: p.name, comment: 'Utworzono w FilmLeaf' });
  await output.start();

  // plan klatek + listy znaczników czasu dla każdego klipu wideo
  onProgress({ stage: 'Przygotowanie…', frac: 0.02 });
  const frames = new Array(N);
  const times = new Map();
  for (let i = 0; i < N; i++) {
    const layers = computeLayers(p, i / fps);
    frames[i] = layers;
    for (const L of layers) if (L.clip.type === 'video') {
      if (!times.has(L.clip.id)) times.set(L.clip.id, []);
      times.get(L.clip.id).push(L.srcTime);
    }
  }
  const sources = new Map();
  for (const [id, ts] of times) {
    const clip = p.clips.find((c) => c.id === id);
    sources.set(id, await makeSource(clip, ts));
  }
  const bitmaps = new Map();
  for (const c of p.clips) if (c.type === 'image' && !bitmaps.has(c.mediaId)) bitmaps.set(c.mediaId, await media.getBitmapAsync(c.mediaId));

  const sr = mix?.sampleRate || 48000;
  let aPos = 0;
  const addAudioUntil = async (sec) => {
    if (!asrc) return;
    const target = Math.min(mix.length, Math.ceil(sec * sr));
    while (aPos < target) {
      const n = Math.min(sr, target - aPos);
      const chunk = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
      for (let ch = 0; ch < 2; ch++) chunk.copyToChannel(mix.getChannelData(Math.min(ch, mix.numberOfChannels - 1)).subarray(aPos, aPos + n), ch);
      await asrc.add(chunk);
      aPos += n;
    }
  };

  const t0 = performance.now();
  try {
    for (let i = 0; i < N; i++) {
      if (signal?.aborted) throw new DOMException('Przerwano', 'AbortError');
      const t = i / fps;
      const layers = frames[i];
      const srcMap = new Map();
      for (const L of layers) {
        if (L.clip.type === 'video') { const s = sources.get(L.clip.id); srcMap.set(L, s ? await s.next(L.srcTime) : null); }
        else if (L.clip.type === 'image') srcMap.set(L, bitmaps.get(L.clip.mediaId));
      }
      drawFrame(ctx, W, H, p, layers, (L) => srcMap.get(L));
      await vsrc.add(t, 1 / fps);
      frames[i] = null;
      if (i % fps === 0) await addAudioUntil(t + 2);
      if (i % 3 === 0 || i === N - 1) {
        const el = (performance.now() - t0) / 1000;
        onProgress({ stage: 'Renderowanie klatek…', frac: 0.03 + 0.95 * ((i + 1) / N), frame: i + 1, frames: N, speed: (i + 1) / fps / Math.max(0.001, el), eta: (el / (i + 1)) * (N - i - 1) });
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    await addAudioUntil(duration + 1);
    onProgress({ stage: 'Zapisywanie pliku…', frac: 0.99 });
    await output.finalize();
  } catch (e) {
    try { await output.cancel(); } catch {}
    throw e;
  } finally {
    for (const s of sources.values()) s?.close();
  }
  const buf = output.target.buffer;
  return { blob: new Blob([buf], { type: webm ? 'video/webm' : 'video/mp4' }), ext: webm ? 'webm' : 'mp4', W, H, vcodec, acodec, seconds: (performance.now() - t0) / 1000 };
}

/* ---------- okno eksportu ---------- */
export function openExportDialog(player) {
  if (player.playing) player.pause();
  const p = store.project;
  const dur = projectDuration(p);
  if (dur <= 0) { toast('Najpierw dodaj coś na oś czasu.', 'warn'); return; }
  const s = p.settings;
  const projShort = Math.min(s.width, s.height);
  const saved = JSON.parse(localStorage.getItem('filmleaf:export') || '{}');
  const opt = {
    short: saved.short && saved.short <= 2160 ? saved.short : Math.min(1080, projShort),
    fps: s.fps,
    quality: saved.quality || 'std',
    format: saved.format || 'mp4',
  };
  const name = h('input', { type: 'text', value: safeFileName(p.name) });
  const seg = (key, options) => {
    const w = h('div', { class: 'seg' });
    const draw = () => w.replaceChildren(...options.map(([v, n]) => h('button', { class: opt[key] === v ? 'on' : '', onclick: () => { opt[key] = v; draw(); info(); } }, n)));
    draw();
    return w;
  };
  const infoEl = h('p', { class: 'hint' });
  const info = () => {
    const { W, H } = exportSize(s, opt.short);
    infoEl.textContent = `Plik: ${W}×${H}, ${opt.fps} kl/s, ${opt.format === 'webm' ? 'WebM (VP9/Opus)' : 'MP4 (H.264/AAC)'} • długość ${fmtDur(dur)}`;
  };
  info();
  const form = h('div', { class: 'export-form' },
    h('div', { class: 'ctl' }, h('label', {}, 'Nazwa pliku'), name),
    h('div', { class: 'ctl' }, h('label', {}, 'Rozdzielczość'), seg('short', RESOLUTIONS.map(([v, n]) => [v, n]))),
    h('div', { class: 'ctl' }, h('label', {}, 'Klatki na sekundę'), seg('fps', [[24, '24'], [25, '25'], [30, '30'], [50, '50'], [60, '60']])),
    h('div', { class: 'ctl' }, h('label', {}, 'Jakość'), seg('quality', [['low', 'Mniejszy plik'], ['std', 'Standard'], ['high', 'Wysoka']])),
    h('div', { class: 'ctl' }, h('label', {}, 'Format'), seg('format', [['mp4', 'MP4 (zalecany)'], ['webm', 'WebM']])),
    infoEl);
  const actions = h('div', { class: 'modal-actions' });
  const body = h('div', {}, form, actions);
  const ctrl = new AbortController();
  let running = false;
  let wakeLock = null;
  const m = modal('Eksport filmu', body, { onClose: () => { if (running) ctrl.abort(); wakeLock?.release?.(); } });
  if (!supportsWebCodecs()) {
    actions.append(h('p', { class: 'warnbox' }, 'Ta przeglądarka nie obsługuje WebCodecs, więc nie może zapisać filmu. Otwórz FilmLeaf w aktualnym Chrome, Edge lub Operze (komputer lub Android).'));
    return;
  }
  const start = async () => {
    localStorage.setItem('filmleaf:export', JSON.stringify({ short: opt.short, quality: opt.quality, format: opt.format }));
    running = true;
    try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {}
    const bar = h('div', { class: 'progress' }, h('i'));
    const stage = h('div', { class: 'prog-stage' }, 'Start…');
    const stats = h('div', { class: 'prog-stats' });
    const cancel = h('button', { class: 'btn', onclick: () => ctrl.abort() }, 'Anuluj');
    body.replaceChildren(h('div', { class: 'export-run' }, stage, bar, stats, h('p', { class: 'hint' }, 'Nie zamykaj tej karty. Eksport odbywa się na Twoim komputerze — nic nie jest wysyłane do internetu.')), h('div', { class: 'modal-actions' }, cancel));
    try {
      const res = await exportProject(opt, (pr) => {
        stage.textContent = pr.stage;
        bar.firstChild.style.width = Math.round(pr.frac * 100) + '%';
        if (pr.frames) stats.textContent = `Klatka ${pr.frame} / ${pr.frames} • ${pr.speed.toFixed(1)}× czasu rzeczywistego • pozostało ok. ${fmtDur(pr.eta)}`;
      }, ctrl.signal);
      running = false;
      const fname = safeFileName(name.value) + '.' + res.ext;
      const url = URL.createObjectURL(res.blob);
      body.replaceChildren(h('div', { class: 'export-done' },
        h('div', { class: 'done-ic' }, icon('check', 30)),
        h('b', {}, 'Gotowe!'),
        h('p', {}, `${fname} • ${fmtBytes(res.blob.size)} • ${res.W}×${res.H} • ${res.vcodec.toUpperCase()}${res.acodec ? ' + ' + res.acodec.toUpperCase() : ''} • ${fmtDur(res.seconds)} pracy`),
        h('video', { src: url, controls: true, class: 'done-video' })),
        h('div', { class: 'modal-actions' },
          h('button', { class: 'btn', onclick: () => { m.close(); URL.revokeObjectURL(url); } }, 'Zamknij'),
          h('button', { class: 'btn primary', onclick: () => downloadBlob(res.blob, fname) }, icon('download', 16), ' Pobierz plik')));
      downloadBlob(res.blob, fname);
    } catch (e) {
      running = false;
      if (e?.name === 'AbortError') { m.close(); toast('Eksport przerwany.', 'warn'); return; }
      console.error(e);
      body.replaceChildren(h('p', { class: 'warnbox' }, 'Eksport nie powiódł się: ' + (e?.message || e)), h('div', { class: 'modal-actions' }, h('button', { class: 'btn', onclick: () => m.close() }, 'Zamknij')));
    } finally {
      wakeLock?.release?.();
    }
  };
  actions.append(
    h('button', { class: 'btn', onclick: () => m.close() }, 'Anuluj'),
    h('button', { class: 'btn primary', onclick: start }, icon('export', 16), ' Eksportuj'));
}
