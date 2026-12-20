// FilmLeaf — rozpoznawanie mowy (Whisper, transformers.js) w osobnym wątku.
// Dźwięk nie opuszcza komputera. Biblioteka (jsDelivr) i model (Hugging Face) są pobierane przy pierwszym użyciu
// i zostają w pamięci podręcznej przeglądarki.
const TJS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const SR = 16000;

let tjs = null;
const pipes = new Map();

async function getPipe(model, device, onProgress) {
  const key = model + '|' + device;
  if (pipes.has(key)) return pipes.get(key);
  tjs ||= await import(TJS_URL);
  tjs.env.allowLocalModels = false;
  const dtype = device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8';
  const pipe = await tjs.pipeline('automatic-speech-recognition', model, { device, dtype, progress_callback: onProgress });
  pipes.set(key, pipe);
  return pipe;
}

/** Dzieli nagranie na fragmenty ≤ 28 s, tnąc w najcichszych miejscach; pomija fragmenty bez dźwięku */
function segment(audio) {
  const fr = Math.round(SR * 0.05);
  const nF = Math.ceil(audio.length / fr);
  const rms = new Float32Array(nF);
  for (let f = 0; f < nF; f++) {
    let s = 0;
    const a = f * fr, b = Math.min(audio.length, a + fr);
    for (let i = a; i < b; i++) s += audio[i] * audio[i];
    rms[f] = Math.sqrt(s / Math.max(1, b - a));
  }
  const sorted = Array.from(rms).sort((x, y) => x - y);
  const floor = sorted[Math.floor(sorted.length * 0.1)] || 0;
  const thr = Math.max(0.004, floor * 2.5);
  const segs = [];
  const maxF = Math.round(28 / 0.05), minF = Math.round(16 / 0.05);
  let s = 0;
  while (s < nF) {
    let e = nF;
    if (nF - s > maxF) {
      let best = s + maxF, bv = Infinity;
      for (let f = s + minF; f < s + maxF; f++) if (rms[f] < bv) { bv = rms[f]; best = f; }
      e = best;
    }
    let loud = 0;
    for (let f = s; f < e; f++) if (rms[f] > thr) loud++;
    if (loud >= 4) segs.push([s * fr, Math.min(audio.length, e * fr)]);
    s = e;
  }
  return segs;
}

self.onmessage = async (ev) => {
  const { id, audio, model, language, task } = ev.data;
  let device = ev.data.device || 'wasm';
  const post = (msg) => self.postMessage({ id, ...msg });
  try {
    const files = new Map();
    const onProgress = (p) => {
      if (p.status === 'progress' && p.total) {
        files.set(p.file, [p.loaded || 0, p.total]);
        let l = 0, t = 0;
        for (const [a, b] of files.values()) { l += a; t += b; }
        post({ type: 'download', loaded: l, total: t });
      }
    };
    post({ type: 'loading' });
    let pipe;
    try {
      pipe = await getPipe(model, device, onProgress);
    } catch (err) {
      if (device !== 'webgpu') throw err;
      device = 'wasm';
      files.clear();
      pipe = await getPipe(model, device, onProgress);
    }
    const segs = segment(audio);
    post({ type: 'start', device, segments: segs.length });
    const opts = { task: task || 'transcribe', return_timestamps: true };
    if (language && language !== 'auto') opts.language = language;
    for (let i = 0; i < segs.length; i++) {
      const [a, b] = segs[i];
      const off = a / SR, end = b / SR;
      const out = await pipe(audio.subarray(a, b), opts);
      const chunks = (out.chunks && out.chunks.length ? out.chunks : [{ timestamp: [0, end - off], text: out.text || '' }])
        .map((c) => {
          const s0 = off + (c.timestamp?.[0] ?? 0);
          const e0 = c.timestamp?.[1] != null ? off + c.timestamp[1] : end;
          return { start: s0, end: Math.min(end, Math.max(s0 + 0.2, e0)), text: (c.text || '').trim() };
        })
        .filter((c) => c.text);
      post({ type: 'segment', index: i, total: segs.length, chunks });
    }
    post({ type: 'done', device });
  } catch (err) {
    post({ type: 'error', message: String(err?.message || err) });
  }
};
