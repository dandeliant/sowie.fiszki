// FilmLeaf — start aplikacji, akcje edycji, skróty, projekty
import { store } from './store.js';
import { db } from './db.js';
import * as media from './media.js';
import {
  ASPECTS, newProject, migrateProject, makeClip, clipLen, clipEnd, findTrackFor, addTrack, trackAccepts,
  kindForClip, isRangeFree, prevAdjacent, clipsOnTrack, MIN_CLIP, kfIndexAt, addKeyframe, removeKeyframe,
} from './model.js';
import { TEXT_STYLES } from './effects.js';
import { Player } from './player.js';
import { Timeline } from './timeline.js';
import { Inspector } from './inspector.js';
import { Library } from './library.js';
import { openExportDialog, renderAudioMix, encodeWav } from './exporter.js';
import { openCaptionsDialog, exportSrt } from './captions.js';
import { peakOf } from './audiofx.js';
import { $, h, icon, iconBtn, uid, toast, modal, confirmDialog, downloadBlob, safeFileName, fmtTime, isTypingTarget } from './util.js';

store.ui.magnet = localStorage.getItem('filmleaf:magnet') !== '0';
store.ui.snap = localStorage.getItem('filmleaf:snap') !== '0';
store.ui.previewQuality = +(localStorage.getItem('filmleaf:pq') || 1);

let clipboard = null;

/* ================= AKCJE ================= */
const A = {
  async importFiles(files) {
    const subs = files.filter((f) => media.detectType(f) === 'subtitles');
    const rest = files.filter((f) => { const t = media.detectType(f); return t && t !== 'subtitles'; });
    const bad = files.length - subs.length - rest.length;
    if (bad) toast(`Pominięto ${bad} plik(ów) w nieobsługiwanym formacie.`, 'warn');
    for (const s of subs) await A.importSubtitles(s);
    if (!rest.length) return [];
    const wasEmpty = store.project.clips.length === 0;
    const created = await media.importFiles(rest, (n, st, id) => library.importStatus(n, st, id));
    if (wasEmpty && created.length) {
      const firstVis = created.find((m) => m.type === 'video' || m.type === 'image');
      if (firstVis) autoAspect(firstVis);
      // pusty projekt: od razu ułóż materiał na osi czasu (jak w aplikacjach mobilnych)
      store.checkpoint('autoadd');
      for (const m of created) A.addMedia(m.id, m.type === 'audio' ? 0 : store.duration(), null, true);
      store.tidy();
      store.changed();
      player.seek(0);
      timeline.fit();
    }
    return created;
  },

  async importAndAdd(files, time, target) {
    const created = await media.importFiles(files.filter((f) => media.detectType(f) && media.detectType(f) !== 'subtitles'), (n, st, id) => library.importStatus(n, st, id));
    if (!created.length) return;
    store.checkpoint('importadd');
    let t = time ?? store.time;
    for (const m of created) {
      const c = A.addMedia(m.id, t, target === 'audio' ? null : target, true);
      if (c) t = clipEnd(c);
    }
    store.tidy();
    store.changed();
  },

  /** Dodaje medium jako klip. silent = bez osobnego punktu cofania i odświeżenia (dla operacji zbiorczych) */
  addMedia(mediaId, time, target, silent) {
    const p = store.project;
    const m = p.media[mediaId];
    if (!m) return null;
    if (m.missing) { toast('Ten plik nie jest dostępny — zaimportuj go ponownie.', 'warn'); return null; }
    const t = Math.max(0, time ?? store.time);
    const len = m.type === 'image' ? 4 : m.duration;
    const clip = makeClip(m.type, { mediaId, in: 0, out: len, start: t, name: m.name });
    const run = () => {
      let tr = null;
      if (target === 'new') tr = addTrack(p, kindForClip(m.type));
      else if (target) { const cand = store.track(target); if (cand && trackAccepts(cand, m.type) && !cand.locked) tr = cand; }
      if (!tr && (m.type === 'video' || m.type === 'image')) {
        const main = p.tracks.find((x) => x.main);
        const mainClips = clipsOnTrack(p, main.id);
        if (!mainClips.length || store.ui.magnet || isRangeFree(p, main.id, t, t + len)) {
          tr = main;
          if (!mainClips.length) clip.start = 0;
        }
      }
      if (!tr) tr = findTrackFor(p, m.type, t, len);
      clip.trackId = tr.id;
      // magnes: wstaw w miejscu głowicy — dziel klip, jeśli głowica jest w jego środku
      if (tr.main && store.ui.magnet) {
        const hit = clipsOnTrack(p, tr.id).find((c) => t > c.start + MIN_CLIP && t < clipEnd(c) - MIN_CLIP);
        if (hit) { splitClip(p, hit, t); clip.start = t - 0.0005; }
        else {
          const after = clipsOnTrack(p, tr.id).find((c) => c.start >= t - 1e-4);
          clip.start = after ? after.start - 0.0005 : store.duration();
        }
      }
      p.clips.push(clip);
    };
    if (silent) run();
    else {
      store.mutate('add', run);
      store.select(clip.id);
    }
    return clip;
  },

  addText(styleId = 'plain', time, target) {
    const st = TEXT_STYLES.find((s) => s.id === styleId) || TEXT_STYLES[0];
    const t = Math.max(0, time ?? store.time);
    const clip = makeClip('text', { start: t, in: 0, out: 3, text: { ...st.t, content: styleId === 'subtitle' ? 'Napis' : 'Twój tekst' } });
    if (styleId === 'subtitle') clip.transform.y = 0.36;
    store.mutate('addtext', (p) => {
      let tr = target && target !== 'new' ? store.track(target) : null;
      if (target === 'new') tr = addTrack(p, 'text');
      if (!tr || tr.kind !== 'text' || tr.locked) tr = findTrackFor(p, 'text', t, 3);
      clip.trackId = tr.id;
      p.clips.push(clip);
    });
    store.select(clip.id);
    inspector.focusSection('text');
  },

  addSticker(emoji, time, target) {
    const t = Math.max(0, time ?? store.time);
    const clip = makeClip('text', {
      start: t, in: 0, out: 3, name: 'Naklejka',
      text: { content: emoji, size: 220, font: 'Segoe UI Emoji', bold: false, strokeWidth: 0, bgOpacity: 0, shadow: false, glow: false, boxWidth: 1 },
    });
    clip.animIn = { type: 'pop', dur: 0.45 };
    store.mutate('sticker', (p) => {
      let tr = target && target !== 'new' ? store.track(target) : null;
      if (target === 'new') tr = addTrack(p, 'text');
      if (!tr || tr.kind !== 'text' || tr.locked) tr = findTrackFor(p, 'text', t, 3);
      clip.trackId = tr.id;
      p.clips.push(clip);
    });
    store.select(clip.id);
  },

  async importSubtitles(file) {
    const text = await file.text();
    const cues = media.parseSubtitles(text);
    if (!cues.length) { toast('Nie znaleziono napisów w pliku.', 'warn'); return; }
    const style = TEXT_STYLES.find((s) => s.id === 'subtitle').t;
    store.mutate('srt', (p) => {
      const tr = addTrack(p, 'text');
      tr.name = 'Napisy';
      for (const q of cues) {
        const c = makeClip('text', { trackId: tr.id, start: q.start, in: 0, out: q.end - q.start, text: { ...style, content: q.text, size: 58, boxWidth: 0.85 } });
        c.transform.y = 0.37;
        p.clips.push(c);
      }
    });
    toast(`Dodano ${cues.length} napisów.`, 'ok');
  },

  split() {
    const p = store.project;
    const t = store.time;
    const sel = store.selected;
    const within = (c) => t > c.start + MIN_CLIP / 2 && t < clipEnd(c) - MIN_CLIP / 2;
    let targets = sel && within(sel) ? [sel] : p.clips.filter((c) => within(c) && !store.track(c.trackId)?.locked);
    if (sel && !within(sel) && targets.length) targets = targets.filter((c) => c.trackId === sel.trackId).length ? targets.filter((c) => c.trackId === sel.trackId) : targets;
    if (!targets.length) { toast('Ustaw głowicę na klipie, który chcesz podzielić.', 'info'); return; }
    let last = null;
    store.mutate('split', (pp) => { for (const c of targets) last = splitClip(pp, c, t); });
    if (last) store.select(last.id);
  },

  deleteSelected(ripple = false) {
    const c = store.selected;
    if (!c) return;
    const tr = store.track(c.trackId);
    if (tr?.locked) { toast('Ścieżka jest zablokowana.', 'warn'); return; }
    store.mutate('delete', (p) => {
      const len = clipLen(c);
      const end = clipEnd(c);
      p.clips = p.clips.filter((x) => x.id !== c.id);
      if (ripple) for (const x of p.clips) if (x.trackId === c.trackId && x.start >= end - 1e-4) x.start -= len;
    });
    store.selectedId = null;
    store.emit('select');
  },

  duplicate() {
    const c = store.selected;
    if (!c) return;
    const d = cloneClip(c);
    d.start = store.ui.magnet && store.track(c.trackId)?.main ? clipEnd(c) - 0.0005 : clipEnd(c);
    d.transition = { type: 'none', dur: d.transition?.dur || 0.6 };
    store.mutate('dup', (p) => {
      if (!store.track(c.trackId)?.main && !isRangeFree(p, c.trackId, d.start, d.start + clipLen(d))) {
        d.trackId = findTrackFor(p, d.type, d.start, clipLen(d), false).id;
      }
      p.clips.push(d);
    });
    store.select(d.id);
  },

  copy() { if (store.selected) { clipboard = cloneClip(store.selected); toast('Skopiowano klip.', 'ok', 1500); } },
  canPaste() { return !!clipboard; },
  paste() {
    if (!clipboard) return;
    const p = store.project;
    if (clipboard.mediaId && !p.media[clipboard.mediaId]) { toast('Plik źródłowy nie jest już w projekcie.', 'warn'); return; }
    const d = cloneClip(clipboard);
    d.start = store.time;
    store.mutate('paste', (pp) => {
      const orig = store.track(d.trackId);
      if (!orig || !isRangeFree(pp, d.trackId, d.start, d.start + clipLen(d)) || orig.locked) {
        d.trackId = findTrackFor(pp, d.type, d.start, clipLen(d)).id;
      }
      pp.clips.push(d);
    });
    store.select(d.id);
  },

  /** Oddziela dźwięk filmu na osobną ścieżkę audio (do niezależnej edycji) */
  detachAudio(clip) {
    const c = clip || store.selected;
    const p = store.project;
    if (!c || c.type !== 'video' || !p.media[c.mediaId]?.hasAudio || c.muted) return;
    const a = makeClip('audio', {
      mediaId: c.mediaId, start: c.start, in: c.in, out: c.out, speed: c.speed,
      volume: c.volume, fadeIn: c.fadeIn, fadeOut: c.fadeOut, afx: structuredClone(c.afx),
      name: (p.media[c.mediaId].name || '') + ' (dźwięk)', fromClip: c.id,
    });
    store.mutate('detach', (pp) => {
      a.trackId = findTrackFor(pp, 'audio', a.start, clipLen(a)).id;
      pp.clips.push(a);
      c.muted = true;
      c.audioLink = a.id;
    });
    store.select(a.id);
    toast('Dźwięk odłączony — edytujesz go teraz osobno na ścieżce audio.', 'ok', 4000);
  },

  /** Odłączony dźwięk filmu (jeśli jest) */
  linkedAudio(v) {
    if (!v || v.type !== 'video' || !v.muted) return null;
    const p = store.project;
    return p.clips.find((x) => x.type === 'audio' && (x.id === v.audioLink || x.fromClip === v.id)) || null;
  },

  /** Przywraca dźwięk do filmu — także do wszystkich części filmu podzielonego po odłączeniu dźwięku */
  restoreAudio(v) {
    const a = A.linkedAudio(v);
    const linkId = a?.id || v.audioLink;
    store.mutate('restoreAudio', (p) => {
      const vids = p.clips.filter((x) => x.type === 'video' && (x.id === v.id || (linkId && x.audioLink === linkId)));
      const vidIds = new Set(vids.map((x) => x.id));
      p.clips = p.clips.filter((x) => !(x.type === 'audio' && (x.id === linkId || vidIds.has(x.fromClip))));
      for (const x of vids) {
        x.muted = false;
        delete x.audioLink;
        if (a) { x.volume = a.volume; x.afx = structuredClone(a.afx); } // zachowaj ustawienia dźwięku
      }
    });
    store.select(v.id);
    toast('Dźwięk wrócił do filmu.', 'ok');
  },

  async normalizeAudio(c) {
    if (!c) return;
    const buf = await media.getAudioBuffer(c.mediaId);
    if (!buf) { toast('Nie udało się odczytać dźwięku.', 'warn'); return; }
    const pk = peakOf(buf, c.in, c.out);
    if (pk < 1e-4) { toast('Ten fragment jest cichy — nie ma czego normalizować.', 'info'); return; }
    const norm = Math.max(0.1, Math.min(12, 0.95 / pk));
    store.checkpoint('norm:' + c.id);
    c.afx.norm = Math.round(norm * 100) / 100;
    store.changed();
    inspector.render();
    toast(`Normalizacja: głośność ×${c.afx.norm.toFixed(2)}`, 'ok');
  },

  async saveClipAudio(c) {
    if (!c) return;
    const p = migrateProject(structuredClone(store.project));
    const cc = p.clips.find((x) => x.id === c.id);
    cc.muted = false;
    toast('Przygotowuję plik WAV…', 'info', 1500);
    const mix = await renderAudioMix(p, clipLen(cc), { from: cc.start, filter: (x) => x.id === cc.id });
    if (!mix) { toast('Ten klip nie ma dźwięku.', 'warn'); return; }
    downloadBlob(encodeWav(mix), safeFileName((c.name || p.media[c.mediaId]?.name || 'dzwiek').replace(/\.[a-z0-9]+$/i, '')) + '.wav');
  },

  autoCaptions(clipId) { openCaptionsDialog(player, { clipId }); },
  exportSrt() { exportSrt(); },

  /** K — dodaj/usuń klatkę kluczową zaznaczonego klipu w miejscu głowicy */
  toggleKeyframe() {
    const c = store.selected;
    if (!c || c.type === 'audio') return;
    const lt = store.time - c.start;
    if (lt < 0 || lt > clipLen(c)) { toast('Ustaw głowicę na zaznaczonym klipie.', 'info'); return; }
    store.checkpoint('kf:' + c.id + ':' + Date.now());
    const i = kfIndexAt(c, lt);
    if (i >= 0) removeKeyframe(c, i); else addKeyframe(c, lt);
    store.changed();
    store.emit('transform');
  },

  async freezeFrame() {
    const c = store.selected;
    if (!c || c.type !== 'video') return;
    const t = store.time;
    if (t < c.start || t >= clipEnd(c)) { toast('Ustaw głowicę na zaznaczonym klipie.', 'info'); return; }
    player.pause();
    const r = player.els.get(c.id);
    if (!r || r.el.readyState < 2) { toast('Klatka jeszcze się nie wczytała — spróbuj ponownie.', 'warn'); return; }
    const cv = document.createElement('canvas');
    cv.width = r.el.videoWidth; cv.height = r.el.videoHeight;
    cv.getContext('2d').drawImage(r.el, 0, 0);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    const file = new File([blob], `Klatka ${fmtTime(t).replace(/:/g, '-')}.png`, { type: 'image/png' });
    const [m] = await media.importFiles([file]);
    if (!m) return;
    const FREEZE = 3;
    store.mutate('freeze', (p) => {
      const right = t > c.start + MIN_CLIP && t < clipEnd(c) - MIN_CLIP ? splitClip(p, c, t) : null;
      const tr = store.track(c.trackId);
      const img = makeClip('image', { mediaId: m.id, in: 0, out: FREEZE, trackId: c.trackId, name: 'Stop-klatka' });
      // przenieś ustawienia obrazu
      img.transform = { ...c.transform }; img.filter = c.filter; img.filterAmount = c.filterAmount;
      img.adjust = { ...c.adjust }; img.crop = { ...c.crop }; img.fit = c.fit; img.bgFill = c.bgFill;
      if (tr.main && store.ui.magnet) img.start = t - 0.0005;
      else {
        for (const x of p.clips) if (x.trackId === c.trackId && x.start >= t - 1e-4) x.start += FREEZE;
        img.start = t;
      }
      p.clips.push(img);
      if (right) right.transition = { type: 'none', dur: 0.6 };
    });
  },

  async snapshot() {
    player.pause();
    const blob = await player.snapshot();
    downloadBlob(blob, `${safeFileName(store.project.name)}_${fmtTime(store.time).replace(/:/g, '-')}.png`);
  },

  focusTransition(clipId) {
    store.select(clipId);
    library.setTab('transitions');
    inspector.focusSection('transition');
  },

  applyFilter(id) {
    const c = store.selected;
    if (!c || (c.type !== 'video' && c.type !== 'image')) { toast('Zaznacz klip wideo lub zdjęcie.', 'info'); return; }
    store.mutate('filter', () => { c.filter = id; if (!c.filterAmount) c.filterAmount = 1; }, { normalize: false });
    library.render();
  },

  applyEffect(id) {
    const c = store.selected;
    if (!c || (c.type !== 'video' && c.type !== 'image')) { toast('Zaznacz klip wideo lub zdjęcie.', 'info'); return; }
    store.mutate('effect', () => { c.effect.type = id; }, { normalize: false });
    library.render();
  },

  applyTransition(id) {
    const p = store.project;
    let c = store.selected;
    if (!c) { toast('Zaznacz klip, przed którym ma być przejście.', 'info'); return; }
    if (!prevAdjacent(p, c)) {
      const next = clipsOnTrack(p, c.trackId).find((x) => Math.abs(x.start - clipEnd(c)) < 0.05);
      if (next) c = next;
      else { toast('Przejście wymaga dwóch stykających się klipów na tej samej ścieżce.', 'warn', 4500); return; }
    }
    const target = c;
    store.mutate('trans', () => { target.transition.type = id; }, { normalize: false });
    if (store.selectedId !== target.id) store.select(target.id);
    library.render();
  },

  transitionToAll(type, dur) {
    const p = store.project;
    const trackId = store.selected?.trackId || 'main';
    let n = 0;
    store.mutate('transAll', () => {
      for (const c of clipsOnTrack(p, trackId)) if (prevAdjacent(p, c)) { c.transition = { type, dur }; n++; }
    }, { normalize: false });
    toast(n ? `Ustawiono przejście na ${n} cięciach.` : 'Brak stykających się klipów na tej ścieżce.', n ? 'ok' : 'info');
  },

  removeMedia(id) { media.removeMedia(id); },

  setAspect(id) {
    const a = ASPECTS.find((x) => x.id === id);
    if (!a) return;
    store.checkpoint('aspect');
    Object.assign(store.project.settings, { aspect: a.id, width: a.w, height: a.h });
    store.changed();
    store.emit('settings');
  },
};

function autoAspect(m) {
  if (!m.width || !m.height || store.project.clips.length) return;
  const r = m.width / m.height;
  const id = r < 0.7 ? '9:16' : r < 0.9 ? '4:5' : r < 1.15 ? '1:1' : r < 1.5 ? '4:3' : '16:9';
  if (id !== store.project.settings.aspect) {
    const a = ASPECTS.find((x) => x.id === id);
    Object.assign(store.project.settings, { aspect: a.id, width: a.w, height: a.h });
    store.emit('settings');
    toast(`Format kadru dopasowano do materiału: ${id}. Zmienisz go w ustawieniach projektu.`, 'info', 4500);
  }
}

function cloneClip(c) {
  const d = structuredClone(c);
  d.id = uid('clp');
  return d;
}

/** Dzieli klip w czasie t, zwraca prawą część */
function splitClip(p, c, t) {
  const right = cloneClip(c);
  const sp = c.speed || 1;
  const cut = c.in + (t - c.start) * sp;
  right.start = t;
  right.in = cut;
  c.out = cut;
  right.transition = { type: 'none', dur: c.transition?.dur || 0.6 };
  right.fadeIn = 0; c.fadeOut = 0;
  right.animIn = { type: 'none', dur: c.animIn.dur };
  c.animOut = { type: 'none', dur: c.animOut.dur };
  p.clips.push(right);
  return right;
}

/* ================= PROJEKTY ================= */
async function openProject(p) {
  player.pause();
  player.releaseAll();
  media.unregisterAll();
  store.project = migrateProject(p);
  store.selectedId = null;
  store.time = 0;
  store.clearHistory();
  await media.restoreMedia(store.project);
  localStorage.setItem('filmleaf:last', store.project.id);
  store.emit('settings');
  store.emit('media');
  store.emit('project', 'open');
  store.emit('select');
  store.emit('name');
  player.resize();
  store.setTime(0);
  setTimeout(() => timeline.fit(), 50);
}

async function createProject() {
  await store.saveNow();
  const p = newProject(`Projekt ${new Date().toLocaleDateString('pl-PL')}`);
  await db.saveProject(p);
  await openProject(p);
}

async function openProjectsDialog() {
  await store.saveNow();
  const list = await db.listProjects();
  const grid = h('div', { class: 'proj-grid' });
  const m = modal('Moje projekty', h('div', {},
    h('div', { class: 'modal-actions left' },
      h('button', { class: 'btn primary', onclick: async () => { m.close(); await createProject(); } }, icon('plus', 16), ' Nowy projekt')),
    grid,
    h('p', { class: 'hint' }, 'Projekty i pliki są zapisywane tylko w tej przeglądarce na tym urządzeniu (IndexedDB). Wyczyszczenie danych przeglądarki je usunie.')), { wide: true });
  if (!list.length) grid.append(h('p', { class: 'hint' }, 'Brak zapisanych projektów.'));
  for (const it of list) {
    const isCur = it.id === store.project.id;
    const card = h('div', { class: 'proj-card' + (isCur ? ' cur' : '') },
      h('div', { class: 'proj-thumb' }, it.thumb ? h('img', { src: it.thumb, alt: '' }) : icon('film', 30)),
      h('b', {}, it.name),
      h('small', {}, `${it.aspect || ''} • ${it.clips} klipów • ${new Date(it.updatedAt).toLocaleString('pl-PL')}`),
      h('div', { class: 'proj-actions' },
        h('button', { class: 'btn small', disabled: isCur, onclick: async () => { m.close(); const p = await db.loadProject(it.id); if (p) await openProject(p); } }, isCur ? 'Otwarty' : 'Otwórz'),
        h('button', { class: 'btn small ghost', title: 'Usuń projekt', onclick: async () => {
          if (!(await confirmDialog(`Usunąć projekt „${it.name}” razem z jego plikami? Tej operacji nie można cofnąć.`, 'Usuń', true))) return;
          await db.deleteProject(it.id);
          m.close();
          if (isCur) await createProject();
          openProjectsDialog();
        } }, icon('trash', 15))));
    grid.append(card);
  }
}

/* ================= UKŁAD ================= */
const app = $('#app');
const nameBtn = h('button', { class: 'proj-name', title: 'Zmień nazwę projektu' });
const saveEl = h('span', { class: 'save-state' });
const undoBtn = iconBtn('undo', 'Cofnij (Ctrl+Z)', () => store.undo());
const redoBtn = iconBtn('redo', 'Ponów (Ctrl+Y)', () => store.redo());
nameBtn.addEventListener('click', () => {
  const n = prompt('Nazwa projektu:', store.project.name);
  if (n && n.trim()) { store.checkpoint('pname'); store.project.name = n.trim().slice(0, 80); store.changed(); store.emit('name'); }
});

// Powrót do strony, z której otwarto FilmLeaf (np. Panel nauczyciela Sowich Fiszek)
const backUrl = (() => {
  try {
    const ref = document.referrer && new URL(document.referrer);
    if (ref && ref.origin === location.origin && !ref.pathname.startsWith(new URL('./', location.href).pathname)) {
      sessionStorage.setItem('filmleaf:back', ref.href);
    }
    return sessionStorage.getItem('filmleaf:back');
  } catch { return null; }
})();
const backLink = backUrl && h('a', { class: 'btn ghost back-link', href: backUrl, title: 'Wróć' },
  '←', h('span', { class: 'hide-sm' }, /teacher/i.test(backUrl) ? ' Panel nauczyciela' : ' Wróć'));

const header = h('header', { class: 'topbar' },
  backLink,
  h('a', { class: 'brand', href: './', title: 'FilmLeaf' }, icon('leaf', 22), h('span', {}, 'Film', h('b', {}, 'Leaf'))),
  nameBtn, saveEl,
  h('span', { class: 'grow' }),
  undoBtn, redoBtn,
  h('button', { class: 'btn ghost', onclick: openProjectsDialog }, icon('folder', 16), h('span', { class: 'hide-sm' }, ' Projekty')),
  h('button', { class: 'btn primary', onclick: () => openExportDialog(player) }, icon('export', 16), ' Eksportuj'));

const libEl = h('aside', { class: 'panel library' });
const canvas = h('canvas', { class: 'preview-canvas' });
const pvWrap = h('div', { class: 'preview-wrap' }, canvas);
const playBtn = iconBtn('play', 'Odtwórz / pauza (Spacja)', () => player.toggle(), 'play');
const timeEl = h('span', { class: 'pv-time' });
const pq = h('select', { class: 'pv-quality', title: 'Jakość podglądu (nie wpływa na eksport)' },
  h('option', { value: 1 }, 'Podgląd: pełny'), h('option', { value: 0.5 }, 'Podgląd: szybki'));
pq.value = store.ui.previewQuality;
pq.addEventListener('change', () => { store.ui.previewQuality = +pq.value; localStorage.setItem('filmleaf:pq', pq.value); player.resize(); });
const pvBar = h('div', { class: 'pv-bar' },
  timeEl,
  h('div', { class: 'pv-ctrls' },
    iconBtn('toStart', 'Początek (Home)', () => player.seek(0)),
    iconBtn('stepBack', 'Klatka wstecz (←)', () => player.step(-1)),
    playBtn,
    iconBtn('stepFwd', 'Klatka dalej (→)', () => player.step(1)),
    iconBtn('toEnd', 'Koniec (End)', () => player.seek(store.duration()))),
  h('div', { class: 'pv-right' }, pq, iconBtn('fullscreen', 'Pełny ekran', () => {
    if (document.fullscreenElement) document.exitFullscreen(); else pvWrap.requestFullscreen?.();
  })));
const center = h('main', { class: 'center' }, pvWrap, pvBar);
const inspEl = h('aside', { class: 'panel inspector' });
const tlEl = h('section', { class: 'timeline' });
const resizer = h('div', { class: 'tl-resizer', title: 'Przeciągnij, aby zmienić wysokość osi czasu' });
app.append(header, h('div', { class: 'workspace' }, libEl, center, inspEl), resizer, tlEl);

const savedH = +localStorage.getItem('filmleaf:tlh');
if (savedH) document.documentElement.style.setProperty('--tl-h', savedH + 'px');
resizer.addEventListener('pointerdown', (e) => {
  const y0 = e.clientY;
  const h0 = tlEl.getBoundingClientRect().height;
  const mv = (ev) => {
    const nh = Math.max(150, Math.min(innerHeight - 260, h0 - (ev.clientY - y0)));
    document.documentElement.style.setProperty('--tl-h', nh + 'px');
  };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
    localStorage.setItem('filmleaf:tlh', Math.round(tlEl.getBoundingClientRect().height));
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
});

const player = new Player(canvas, pvWrap);
const timeline = new Timeline(tlEl, player, A);
const inspector = new Inspector(inspEl, player, A);
const library = new Library(libEl, player, A);

store.on((what) => {
  if (what === 'time' || what === 'project') timeEl.innerHTML = `<b>${fmtTime(store.time, store.project.settings.fps)}</b> / ${fmtTime(store.duration(), store.project.settings.fps)}`;
  if (what === 'play') playBtn.replaceChildren(icon(player.playing ? 'pause' : 'play'));
  if (what === 'history' || what === 'project') { undoBtn.disabled = !store.undoStack.length; redoBtn.disabled = !store.redoStack.length; }
  if (what === 'name') { nameBtn.textContent = store.project.name; document.title = store.project.name + ' — FilmLeaf'; }
  if (what === 'save') {
    const s = store.saveState;
    saveEl.textContent = s === 'saved' ? '✓ Zapisano' : s === 'saving' ? 'Zapisywanie…' : s === 'error' ? '⚠ Błąd zapisu' : '•';
    saveEl.className = 'save-state ' + s;
  }
});

/* ================= SKRÓTY ================= */
window.addEventListener('keydown', (e) => {
  if (isTypingTarget(e.target) || document.querySelector('.modal-back')) return;
  const ctrl = e.ctrlKey || e.metaKey;
  const k = e.key;
  if (k === ' ') { e.preventDefault(); player.toggle(); }
  else if (ctrl && (k === 'z' || k === 'Z') && !e.shiftKey) { e.preventDefault(); store.undo(); }
  else if (ctrl && (k === 'y' || ((k === 'z' || k === 'Z') && e.shiftKey))) { e.preventDefault(); store.redo(); }
  else if (ctrl && (k === 'd' || k === 'D')) { e.preventDefault(); A.duplicate(); }
  else if (ctrl && (k === 'c' || k === 'C')) { A.copy(); }
  else if (ctrl && (k === 'v' || k === 'V')) { A.paste(); }
  else if (ctrl && (k === 'b' || k === 'B')) { e.preventDefault(); A.split(); }
  else if (!ctrl && (k === 's' || k === 'S')) { e.preventDefault(); A.split(); }
  else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); A.deleteSelected(e.shiftKey); }
  else if (k === 'ArrowLeft') { e.preventDefault(); e.shiftKey ? (player.pause(), player.seek(store.time - 1)) : player.step(-1); }
  else if (k === 'ArrowRight') { e.preventDefault(); e.shiftKey ? (player.pause(), player.seek(store.time + 1)) : player.step(1); }
  else if (k === 'Home') { e.preventDefault(); player.seek(0); }
  else if (k === 'End') { e.preventDefault(); player.seek(store.duration()); }
  else if (k === '+' || k === '=') { timeline.zoom(1.4); }
  else if (k === '-' || k === '_') { timeline.zoom(1 / 1.4); }
  else if (k === 'Escape') { store.select(null); }
  else if (!ctrl && (k === 'k' || k === 'K')) { e.preventDefault(); A.toggleKeyframe(); }
});

// pliki upuszczone gdziekolwiek na okno
window.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
window.addEventListener('drop', (e) => {
  if (e.defaultPrevented) return;
  if (e.dataTransfer?.files?.length) { e.preventDefault(); A.importFiles([...e.dataTransfer.files]); }
});

window.addEventListener('beforeunload', () => { store.saveNow(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { store.saveNow(); } });

/* ================= START ================= */
async function boot() {
  let p = null;
  try {
    const last = localStorage.getItem('filmleaf:last');
    if (last) p = await db.loadProject(last);
    if (!p) { const list = await db.listProjects(); if (list[0]) p = await db.loadProject(list[0].id); }
  } catch (e) {
    console.error(e);
    toast('Nie można otworzyć bazy projektów (tryb prywatny?). Zmiany nie zostaną zapisane.', 'error', 7000);
  }
  if (!p) p = newProject('Mój pierwszy film');
  await openProject(p);
  db.persist();
  document.body.classList.remove('booting');
  if (!('VideoEncoder' in window)) toast('Uwaga: ta przeglądarka nie obsługuje eksportu (WebCodecs). Użyj Chrome lub Edge.', 'warn', 8000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  }
}
boot();

// do debugowania w konsoli
window.FilmLeaf = { store, player, timeline, inspector, library, actions: A };
