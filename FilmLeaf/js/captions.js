// FilmLeaf — napisy automatyczne z dźwięku (Whisper w przeglądarce), edycja i eksport .srt
import { store } from './store.js';
import { renderAudioMix } from './exporter.js';
import { projectDuration, makeClip, addTrack, clipLen, clipEnd, migrateProject } from './model.js';
import { TEXT_STYLES } from './effects.js';
import { h, icon, modal, toast, fmtDur, fmtBytes, downloadBlob, safeFileName } from './util.js';

export const MODELS = [
  { id: 'onnx-community/whisper-tiny', name: 'Szybki', size: 41e6, hint: 'najszybszy, mniej dokładny' },
  { id: 'onnx-community/whisper-base', name: 'Zalecany', size: 77e6, hint: 'dobry kompromis' },
  { id: 'onnx-community/whisper-small', name: 'Dokładny', size: 250e6, hint: 'najlepszy dla polskiego, wolniejszy' },
];
const LANGS = [
  ['polish', 'Polski'], ['english', 'Angielski'], ['german', 'Niemiecki'], ['spanish', 'Hiszpański'], ['french', 'Francuski'],
  ['italian', 'Włoski'], ['russian', 'Rosyjski'], ['ukrainian', 'Ukraiński'], ['auto', 'Wykryj automatycznie'],
];
const STYLES = [['subtitle', 'Napisy (żółte)'], ['plain', 'Białe z cieniem'], ['tiktok', 'TikTok (obrys)'], ['label', 'Etykieta (białe tło)'], ['mono', 'Ciemny pasek (maszynowy)']];
const LENGTHS = [[3, 'Krótkie (do 3 słów)'], [7, 'Średnie (do 7 słów)'], [16, 'Długie (całe zdania)']];
const SUB_PREFIX = 'Napisy';

let worker = null, jobId = 0;
const getWorker = () => (worker ||= new Worker(new URL('./whisper-worker.js', import.meta.url), { type: 'module' }));
const killWorker = () => { worker?.terminate(); worker = null; };

/* ---------- obróbka wyników ---------- */
const JUNK = /amara\.org|napisy (stworzone|wykonane|przygotowane) przez|subtitles by the amara|^\s*[[(♪*].*[\])♪*]\s*$/i;

/** Dzieli segmenty na krótsze napisy (do maxWords słów), czas proporcjonalny do długości tekstu */
export function splitCues(chunks, maxWords) {
  const out = [];
  for (const ch of chunks) {
    const text = ch.text.replace(/\s+/g, ' ').trim();
    if (!text || JUNK.test(text)) continue;
    const words = text.split(' ');
    const groups = [];
    let cur = [];
    for (const w of words) {
      cur.push(w);
      const endSentence = /[.!?…]$/.test(w) && cur.length >= 2;
      if (cur.length >= maxWords || endSentence) { groups.push(cur.join(' ')); cur = []; }
    }
    if (cur.length) {
      // bardzo krótka końcówka — dołącz do poprzedniej grupy
      if (groups.length && cur.length === 1 && maxWords > 2) groups[groups.length - 1] += ' ' + cur[0];
      else groups.push(cur.join(' '));
    }
    const total = groups.reduce((s, g) => s + g.length, 0) || 1;
    const dur = Math.max(0.3, ch.end - ch.start);
    let t = ch.start;
    for (const g of groups) {
      const d = (dur * g.length) / total;
      out.push({ start: t, end: t + d, text: g });
      t += d;
    }
  }
  out.sort((a, b) => a.start - b.start);
  for (let i = 0; i < out.length; i++) {
    const q = out[i], nx = out[i + 1];
    if (nx && q.end > nx.start) q.end = nx.start;
    if (q.end - q.start < 0.35) q.end = Math.min(q.start + 0.35, nx ? Math.max(nx.start, q.start + 0.2) : q.start + 0.35);
  }
  return out.filter((q) => q.end - q.start >= 0.15);
}

/** Wstawia napisy jako klipy tekstowe na nowej ścieżce */
export function addCueClips(cues, styleId = 'subtitle', trackName = SUB_PREFIX + ' (auto)') {
  const st = TEXT_STYLES.find((s) => s.id === styleId) || TEXT_STYLES.find((s) => s.id === 'subtitle');
  const tiktok = styleId === 'tiktok';
  store.mutate('captions', (p) => {
    const tr = addTrack(p, 'text');
    tr.name = trackName;
    for (const q of cues) {
      const c = makeClip('text', {
        trackId: tr.id, start: q.start, in: 0, out: Math.max(0.2, q.end - q.start), name: 'Napis',
        text: { ...st.t, content: q.text, size: tiktok ? 74 : 58, boxWidth: 0.86, uppercase: tiktok ? true : st.t.uppercase },
      });
      c.transform.y = tiktok ? 0.2 : 0.37;
      p.clips.push(c);
    }
  });
}

/* ---------- lista napisów i .srt ---------- */
export function subtitleTracks(p = store.project) {
  const subs = p.tracks.filter((t) => t.kind === 'text' && t.name?.startsWith(SUB_PREFIX));
  return subs.length ? subs : p.tracks.filter((t) => t.kind === 'text');
}

export function subtitleClips(p = store.project) {
  const ids = new Set(subtitleTracks(p).map((t) => t.id));
  return p.clips.filter((c) => c.type === 'text' && ids.has(c.trackId)).sort((a, b) => a.start - b.start);
}

const srtTime = (t) => {
  const ms = Math.max(0, Math.round(t * 1000));
  const p2 = (n, l = 2) => String(n).padStart(l, '0');
  return `${p2(Math.floor(ms / 3600000))}:${p2(Math.floor(ms / 60000) % 60)}:${p2(Math.floor(ms / 1000) % 60)},${p2(ms % 1000, 3)}`;
};

export function exportSrt() {
  const clips = subtitleClips();
  if (!clips.length) { toast('Brak napisów do zapisania.', 'warn'); return; }
  const srt = clips.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(clipEnd(c))}\n${String(c.text.content).trim()}\n`).join('\n');
  downloadBlob(new Blob(['\ufeff' + srt], { type: 'text/plain;charset=utf-8' }), safeFileName(store.project.name) + '.srt');
}

/* ---------- okno „Napisy automatyczne” ---------- */
export function openCaptionsDialog(player, { clipId } = {}) {
  if (player?.playing) player.pause();
  const p = store.project;
  const clip = clipId ? store.clip(clipId) : null;
  const hasAudio = p.clips.some((c) => (c.type === 'video' || c.type === 'audio') && p.media[c.mediaId]?.hasAudio && !c.muted);
  if (!hasAudio && !clip) { toast('Na osi czasu nie ma klipów z dźwiękiem.', 'warn'); return; }
  const saved = JSON.parse(localStorage.getItem('filmleaf:captions') || '{}');
  const opt = {
    scope: clip ? 'clip' : 'all',
    language: saved.language || 'polish',
    translate: false,
    model: saved.model || MODELS[1].id,
    style: saved.style || 'subtitle',
    words: saved.words || 7,
  };
  const seg = (key, options, onChange) => {
    const w = h('div', { class: 'seg' });
    const draw = () => w.replaceChildren(...options.map(([v, n, title]) => h('button', { class: opt[key] === v ? 'on' : '', title: title || '', onclick: () => { opt[key] = v; draw(); onChange?.(); } }, n)));
    draw();
    return w;
  };
  const sel = (key, options) => {
    const s = h('select', {}, ...options.map(([v, n]) => h('option', { value: v }, n)));
    s.value = opt[key];
    s.addEventListener('change', () => { opt[key] = isNaN(+s.value) ? s.value : +s.value; });
    return s;
  };
  const tr = h('input', { type: 'checkbox' });
  tr.addEventListener('change', () => { opt.translate = tr.checked; });
  const modelHint = h('p', { class: 'hint' });
  const drawModelHint = () => {
    const m = MODELS.find((x) => x.id === opt.model);
    modelHint.textContent = `${m.name}: ${m.hint}. Model (≈ ${fmtBytes(m.size)}) pobiera się tylko za pierwszym razem.`;
  };
  drawModelHint();
  const body = h('div', {});
  const form = h('div', { class: 'export-form' },
    clip ? h('div', { class: 'ctl' }, h('label', {}, 'Z czego'), seg('scope', [['clip', 'Zaznaczony klip'], ['all', 'Cały film']])) : null,
    h('div', { class: 'ctl-2' },
      h('div', { class: 'ctl' }, h('label', {}, 'Język nagrania'), sel('language', LANGS)),
      h('div', { class: 'ctl' }, h('label', {}, 'Styl napisów'), sel('style', STYLES))),
    h('div', { class: 'ctl' }, h('label', {}, 'Długość napisu'), seg('words', LENGTHS)),
    h('div', { class: 'ctl' }, h('label', {}, 'Dokładność'), seg('model', MODELS.map((m) => [m.id, m.name, m.hint]), drawModelHint), modelHint),
    h('label', { class: 'check' }, tr, ' Przetłumacz napisy na angielski'),
    h('p', { class: 'hint' }, '🔒 Rozpoznawanie mowy działa na Twoim komputerze — dźwięk nie jest nigdzie wysyłany. Model pobiera się z serwisu Hugging Face. Potem możesz poprawić każdy napis.'));
  const actions = h('div', { class: 'modal-actions' });
  body.append(form, actions);
  let running = false;
  const m = modal('Napisy automatyczne', body, { onClose: () => { if (running) { killWorker(); running = false; } } });

  const run = async () => {
    localStorage.setItem('filmleaf:captions', JSON.stringify({ language: opt.language, model: opt.model, style: opt.style, words: opt.words }));
    running = true;
    const stage = h('div', { class: 'prog-stage' }, 'Przygotowanie dźwięku…');
    const bar = h('div', { class: 'progress' }, h('i'));
    const stats = h('div', { class: 'prog-stats' });
    const prev = h('div', { class: 'cap-preview' });
    const cancel = h('button', { class: 'btn', onclick: () => { killWorker(); running = false; m.close(); toast('Przerwano tworzenie napisów.', 'warn'); } }, 'Anuluj');
    body.replaceChildren(h('div', { class: 'export-run' }, stage, bar, stats, prev), h('div', { class: 'modal-actions' }, cancel));
    const setBar = (f) => { bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; };
    try {
      // 1) dźwięk 16 kHz mono (z efektami i głośnością jak w filmie)
      const pp = migrateProject(structuredClone(store.project));
      const c = opt.scope === 'clip' && clip ? pp.clips.find((x) => x.id === clip.id) : null;
      const from = c ? c.start : 0;
      const dur = c ? clipLen(c) : projectDuration(pp);
      if (c) c.muted = false;
      for (const x of pp.clips) if (x.afx) x.afx = { ...x.afx, voice: 'none', pan: 0 }; // efekty głosu utrudniają rozpoznawanie
      const mix = await renderAudioMix(pp, dur, { sr: 16000, channels: 1, from, filter: c ? (x) => x.id === c.id : null });
      if (!mix) throw new Error('Wybrany fragment nie ma dźwięku (albo jest wyciszony).');
      const audio = mix.getChannelData(0).slice();
      if (!running) return;
      // 2) rozpoznawanie w osobnym wątku
      const chunks = [];
      const id = ++jobId;
      const t0 = performance.now();
      await new Promise((resolve, reject) => {
        const w = getWorker();
        w.onerror = (e) => reject(new Error(e.message || 'Błąd modułu rozpoznawania mowy'));
        w.onmessage = (e) => {
          const d = e.data;
          if (d.id !== id) return;
          if (d.type === 'loading') stage.textContent = 'Wczytywanie modelu rozpoznawania mowy…';
          else if (d.type === 'download') {
            stage.textContent = 'Pobieranie modelu (tylko za pierwszym razem)…';
            stats.textContent = `${fmtBytes(d.loaded)} / ${fmtBytes(d.total)}`;
            setBar((0.4 * d.loaded) / d.total);
          } else if (d.type === 'start') {
            stage.textContent = 'Rozpoznawanie mowy…';
            stats.textContent = d.segments ? `Fragment 1 / ${d.segments}` : 'Nie wykryto mowy';
            setBar(0.42);
          } else if (d.type === 'segment') {
            for (const q of d.chunks) chunks.push({ ...q, start: q.start + from, end: q.end + from });
            const done = d.index + 1;
            const el = (performance.now() - t0) / 1000;
            stats.textContent = `Fragment ${done} / ${d.total} • pozostało ok. ${fmtDur((el / done) * (d.total - done))}`;
            setBar(0.42 + 0.58 * (done / d.total));
            const last = d.chunks[d.chunks.length - 1];
            if (last) prev.textContent = '„' + last.text + '”';
          } else if (d.type === 'done') resolve();
          else if (d.type === 'error') reject(new Error(d.message));
        };
        w.postMessage({ id, audio, model: opt.model, language: opt.language, task: opt.translate ? 'translate' : 'transcribe', device: 'wasm' }, [audio.buffer]);
      });
      running = false;
      // 3) napisy na osi czasu
      const cues = splitCues(chunks, opt.words);
      if (!cues.length) {
        body.replaceChildren(h('p', { class: 'warnbox' }, 'Nie rozpoznano mowy w tym fragmencie. Sprawdź, czy dźwięk nie jest wyciszony, albo wybierz inny język.'),
          h('div', { class: 'modal-actions' }, h('button', { class: 'btn', onclick: () => m.close() }, 'Zamknij')));
        return;
      }
      addCueClips(cues, opt.style);
      body.replaceChildren(h('div', { class: 'export-done' },
        h('div', { class: 'done-ic' }, icon('check', 30)),
        h('b', {}, `Gotowe: ${cues.length} napisów`),
        h('p', {}, 'Napisy są na nowej ścieżce „Napisy (auto)”. Popraw je w zakładce Tekst (lista napisów) albo kliknij napis na osi czasu.')),
        h('div', { class: 'modal-actions' },
          h('button', { class: 'btn', onclick: () => exportSrt() }, icon('download', 16), ' Pobierz .srt'),
          h('button', { class: 'btn primary', onclick: () => m.close() }, 'Zamknij')));
    } catch (e) {
      running = false;
      killWorker();
      console.error(e);
      body.replaceChildren(h('p', { class: 'warnbox' }, 'Nie udało się utworzyć napisów: ' + (e?.message || e)),
        h('p', { class: 'hint' }, 'Za pierwszym razem potrzebny jest internet (pobranie modelu). Spróbuj też modelu „Szybki”.'),
        h('div', { class: 'modal-actions' }, h('button', { class: 'btn', onclick: () => m.close() }, 'Zamknij')));
    }
  };
  actions.append(
    h('button', { class: 'btn', onclick: () => m.close() }, 'Anuluj'),
    h('button', { class: 'btn primary', onclick: run }, icon('wand', 16), ' Utwórz napisy'));
}
