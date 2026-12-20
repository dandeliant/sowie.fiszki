// FilmLeaf — lewy panel: multimedia, audio/lektor, tekst, naklejki, filtry, efekty, przejścia
import { store } from './store.js';
import { h, icon, iconBtn, fmtDur, fmtBytes, toast, confirmDialog } from './util.js';
import { FILTERS, EFFECTS, TRANSITIONS, TEXT_STYLES, STICKERS, buildLook } from './effects.js';
import { styleChip } from './inspector.js';
import { db } from './db.js';
import { subtitleClips } from './captions.js';
import { clipEnd } from './model.js';

const TABS = [
  ['media', 'Media', 'film'],
  ['audio', 'Audio', 'music'],
  ['text', 'Tekst', 'text'],
  ['stickers', 'Naklejki', 'sticker'],
  ['filters', 'Filtry', 'filter'],
  ['effects', 'Efekty', 'sparkle'],
  ['transitions', 'Przejścia', 'transition'],
];

export class Library {
  constructor(root, player, actions) {
    this.root = root;
    this.player = player;
    this.actions = actions;
    this.tab = 'media';
    this.mediaFilter = 'all';
    this.importing = new Map();
    this.rec = null;
    this.nav = h('nav', { class: 'lib-tabs' });
    this.body = h('div', { class: 'lib-body' });
    root.append(this.nav, this.body);
    this.fileInput = h('input', { type: 'file', multiple: true, accept: 'video/*,audio/*,image/*,.srt,.vtt,.mkv,.mov', style: { display: 'none' } });
    this.fileInput.addEventListener('change', () => {
      const files = [...this.fileInput.files];
      this.fileInput.value = '';
      this.actions.importFiles(files);
    });
    root.append(this.fileInput);
    this._renderTabs();
    this.render();
    store.on((what, src) => {
      if (what === 'media') { if (this.tab === 'media' || this.tab === 'audio') this.render(); }
      else if (what === 'select') { if (['filters', 'effects', 'transitions'].includes(this.tab)) this.render(); }
      else if ((what === 'project' && src !== 'subs') && this.tab === 'text') this._refreshSubs();
    });
  }

  setTab(t) { this.tab = t; this._renderTabs(); this.render(); }

  _renderTabs() {
    this.nav.replaceChildren(...TABS.map(([id, name, ic]) => h('button', {
      class: 'lib-tab' + (this.tab === id ? ' on' : ''), title: name, onclick: () => this.setTab(id),
    }, icon(ic, 19), h('span', {}, name))));
  }

  importStatus(name, state, id) {
    if (state === 'start') this.importing.set(id, name);
    else this.importing.delete(id);
    if (this.tab === 'media' || this.tab === 'audio') this.render();
  }

  render() {
    if (!store.project) return;
    this.body.replaceChildren();
    this.body.scrollTop = 0;
    const fn = {
      media: () => this._media(), audio: () => this._audio(), text: () => this._text(), stickers: () => this._stickers(),
      filters: () => this._filters(), effects: () => this._effects(), transitions: () => this._transitions(),
    }[this.tab];
    fn && fn();
  }

  _title(t, sub) { this.body.append(h('div', { class: 'lib-title' }, h('b', {}, t), sub ? h('small', {}, sub) : null)); }

  /* ---------- Media ---------- */
  _media() {
    const p = store.project;
    this._title('Multimedia', 'Pliki zostają na Twoim urządzeniu');
    this.body.append(h('button', { class: 'btn primary block', onclick: () => { this.fileInput.accept = 'video/*,audio/*,image/*,.srt,.vtt,.mkv,.mov'; this.fileInput.click(); } }, icon('upload', 16), ' Importuj pliki'));
    const items = Object.values(p.media).sort((a, b) => b.addedAt - a.addedAt);
    const chips = h('div', { class: 'chips' }, ...[['all', 'Wszystko'], ['video', 'Wideo'], ['image', 'Zdjęcia'], ['audio', 'Audio']].map(([v, n]) =>
      h('button', { class: 'chip' + (this.mediaFilter === v ? ' on' : ''), onclick: () => { this.mediaFilter = v; this.render(); } }, n)));
    if (items.length) this.body.append(chips);
    const list = items.filter((m) => this.mediaFilter === 'all' || m.type === this.mediaFilter);
    const grid = h('div', { class: 'media-grid' });
    for (const [, name] of this.importing) grid.append(h('div', { class: 'media-item loading' }, h('div', { class: 'thumb' }, h('div', { class: 'spinner' })), h('div', { class: 'mname' }, name)));
    for (const m of list) grid.append(this._mediaItem(m));
    if (!items.length && !this.importing.size) {
      const dz = h('div', { class: 'dropzone' }, icon('upload', 28), h('b', {}, 'Przeciągnij tutaj filmy, zdjęcia i muzykę'), h('small', {}, 'MP4, MOV, WEBM, MP3, WAV, JPG, PNG…'));
      dz.addEventListener('click', () => this.fileInput.click());
      this.body.append(dz);
    } else this.body.append(grid);
    this._bindDropTarget(this.body);
    const info = h('div', { class: 'storage-info' });
    this.body.append(info);
    db.estimate().then((e) => { if (e?.quota) info.textContent = `Pamięć przeglądarki: ${fmtBytes(e.usage || 0)} z ${fmtBytes(e.quota)}`; });
  }

  _mediaItem(m) {
    const thumb = h('div', { class: 'thumb' });
    if (m.thumbs?.length) thumb.append(h('img', { src: m.thumbs[0], alt: '', draggable: 'false' }));
    else thumb.append(h('div', { class: 'aicon' }, icon('music', 26)));
    if (m.type !== 'image') thumb.append(h('span', { class: 'dur' }, fmtDur(m.duration)));
    if (m.missing) thumb.append(h('span', { class: 'miss' }, 'brak pliku'));
    const used = store.project.clips.some((c) => c.mediaId === m.id);
    const el = h('div', { class: 'media-item t-' + m.type + (used ? ' used' : ''), draggable: 'true', title: `${m.name}\nKliknij dwukrotnie lub „+”, aby dodać w miejscu głowicy. Możesz też przeciągnąć na oś czasu.` },
      thumb,
      h('div', { class: 'mname' }, m.name),
      h('button', { class: 'madd', title: 'Dodaj na oś czasu', onclick: (e) => { e.stopPropagation(); this.actions.addMedia(m.id); } }, icon('plus', 16)),
      h('button', { class: 'mdel', title: 'Usuń z projektu', onclick: async (e) => {
        e.stopPropagation();
        const n = store.project.clips.filter((c) => c.mediaId === m.id).length;
        if (await confirmDialog(n ? `Usunąć „${m.name}” i ${n} klip(y) z osi czasu?` : `Usunąć „${m.name}” z projektu?`, 'Usuń', true)) this.actions.removeMedia(m.id);
      } }, icon('close', 13)));
    el.addEventListener('dblclick', () => this.actions.addMedia(m.id));
    el.addEventListener('dragstart', (e) => { e.dataTransfer.setData('application/x-filmleaf-media', m.id); e.dataTransfer.effectAllowed = 'copy'; });
    return el;
  }

  _bindDropTarget(el) {
    el.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); el.classList.add('drop'); } });
    el.addEventListener('dragleave', () => el.classList.remove('drop'));
    el.addEventListener('drop', (e) => {
      if (!e.dataTransfer.files?.length) return;
      e.preventDefault();
      el.classList.remove('drop');
      this.actions.importFiles([...e.dataTransfer.files]);
    });
  }

  /* ---------- Audio + lektor ---------- */
  _audio() {
    this._title('Audio', 'Muzyka, efekty dźwiękowe i lektor');
    const recBtn = h('button', { class: 'btn block ' + (this.rec ? 'danger' : 'rec'), onclick: () => (this.rec ? this._stopRec() : this._startRec()) },
      icon(this.rec ? 'stop' : 'mic', 16), this.rec ? ' Zatrzymaj nagrywanie' : ' Nagraj lektora');
    this.recTime = h('span', { class: 'rec-time' }, this.rec ? '● REC' : '');
    const playAlong = h('input', { type: 'checkbox', id: 'rec-play' });
    playAlong.checked = localStorage.getItem('filmleaf:recplay') !== '0';
    playAlong.addEventListener('change', () => localStorage.setItem('filmleaf:recplay', playAlong.checked ? '1' : '0'));
    this.body.append(
      h('div', { class: 'rec-box' }, recBtn, this.recTime,
        h('label', { class: 'check' }, playAlong, ' Odtwarzaj film podczas nagrywania'),
        h('small', { class: 'hint' }, 'Nagranie trafi na ścieżkę audio w miejscu głowicy. Użyj słuchawek, by mikrofon nie zbierał dźwięku z głośników.')),
      h('button', { class: 'btn block', onclick: () => { this.fileInput.accept = 'audio/*'; this.fileInput.click(); } }, icon('music', 16), ' Importuj muzykę / dźwięki'));
    const items = Object.values(store.project.media).filter((m) => m.type === 'audio').sort((a, b) => b.addedAt - a.addedAt);
    const grid = h('div', { class: 'media-grid list' });
    for (const [, name] of this.importing) grid.append(h('div', { class: 'media-item loading' }, h('div', { class: 'thumb' }, h('div', { class: 'spinner' })), h('div', { class: 'mname' }, name)));
    for (const m of items) grid.append(this._mediaItem(m));
    if (items.length || this.importing.size) this.body.append(grid);
    else this.body.append(h('p', { class: 'hint center' }, 'Brak plików audio. Zaimportuj muzykę lub nagraj lektora.'));
    this._bindDropTarget(this.body);
  }

  async _startRec() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Ta przeglądarka nie obsługuje nagrywania dźwięku.', 'error'); return; }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      toast('Brak dostępu do mikrofonu. Zezwól na mikrofon w ustawieniach przeglądarki.', 'error', 5000);
      return;
    }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const startAt = store.time;
    mr.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const type = mr.mimeType || 'audio/webm';
      const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
      const d = new Date();
      const file = new File(chunks, `Lektor ${d.toLocaleTimeString('pl-PL').replace(/:/g, '-')}.${ext}`, { type });
      if (file.size < 500) { toast('Nagranie jest puste.', 'warn'); return; }
      await this.actions.importAndAdd([file], startAt, 'audio');
    };
    mr.start(250);
    this.rec = { mr, t0: performance.now() };
    if (localStorage.getItem('filmleaf:recplay') !== '0' && store.duration() > startAt) this.player.play();
    this.render();
    const tick = () => {
      if (!this.rec) return;
      const s = (performance.now() - this.rec.t0) / 1000;
      if (this.recTime) this.recTime.textContent = '● REC ' + fmtDur(s);
      requestAnimationFrame(tick);
    };
    tick();
  }

  _stopRec() {
    if (!this.rec) return;
    this.rec.mr.stop();
    this.rec = null;
    this.player.pause();
    this.render();
  }

  /* ---------- Tekst ---------- */
  _text() {
    this._title('Tekst', 'Kliknij styl lub przeciągnij go na oś czasu');
    this.body.append(h('button', { class: 'btn primary block', onclick: () => this.actions.addText('plain') }, icon('plus', 16), ' Dodaj tekst'));
    const grid = h('div', { class: 'style-grid big' }, ...TEXT_STYLES.map((s) => {
      const b = h('button', { class: 'style-chip', draggable: 'true', onclick: () => this.actions.addText(s.id) }, s.id === 'hand' ? 'Abc' : 'Aa');
      styleChip(b, s.t);
      b.addEventListener('dragstart', (e) => e.dataTransfer.setData('application/x-filmleaf-text', s.id));
      return h('div', { class: 'style-item' }, b, h('small', {}, s.name));
    }));
    const srt = h('input', { type: 'file', accept: '.srt,.vtt', style: { display: 'none' } });
    srt.addEventListener('change', () => { if (srt.files[0]) this.actions.importSubtitles(srt.files[0]); srt.value = ''; });
    this.subsBox = h('div', { class: 'subs-box' });
    this.body.append(
      h('div', { class: 'lib-title' }, h('b', {}, 'Napisy'), h('small', {}, 'Automatycznie z dźwięku albo z pliku')),
      h('button', { class: 'btn primary block', onclick: () => this.actions.autoCaptions() }, icon('wand', 16), ' Napisy automatyczne'),
      h('button', { class: 'btn block', onclick: () => srt.click() }, icon('subtitles', 16), ' Importuj napisy (.srt / .vtt)'),
      this.subsBox,
      srt,
      h('div', { class: 'lib-title' }, h('b', {}, 'Style tekstu'), h('small', {}, 'Kliknij styl lub przeciągnij go na oś czasu')),
      grid);
    this._refreshSubs();
  }

  /** Lista napisów do szybkiej korekty (klik w czas = przejście do napisu) */
  _refreshSubs() {
    const box = this.subsBox;
    if (!box || !box.isConnected) return;
    if (box.contains(document.activeElement)) return; // nie przerywaj pisania
    const clips = subtitleClips();
    if (!clips.length) {
      box.replaceChildren(h('p', { class: 'hint' }, 'Napisy automatyczne rozpoznają mowę z filmu (polski i ok. 100 innych języków) i wstawią je jako osobne klipy tekstowe.'));
      return;
    }
    const t2 = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };
    const rows = clips.map((c) => {
      const ta = h('textarea', { rows: 1, spellcheck: 'true' });
      ta.value = c.text.content;
      ta.addEventListener('focus', () => { this.player.pause(); this.player.seek(c.start + 0.01); });
      ta.addEventListener('input', () => {
        store.checkpoint('sub:' + c.id);
        c.text.content = ta.value;
        store.changed('subs');
        this.player.invalidate();
      });
      const del = h('button', { class: 'sub-del', title: 'Usuń napis', onclick: () => store.mutate('subDel', (p) => { p.clips = p.clips.filter((x) => x.id !== c.id); }) }, '×');
      return h('div', { class: 'sub-row' },
        h('button', { class: 'sub-time', title: 'Przejdź do napisu', onclick: () => { this.player.seek(c.start + 0.01); store.select(c.id); } }, t2(c.start), h('small', {}, t2(clipEnd(c)))),
        ta, del);
    });
    box.replaceChildren(
      h('div', { class: 'subs-head' }, h('b', {}, `${clips.length} napisów`),
        h('button', { class: 'btn small', onclick: () => this.actions.exportSrt() }, icon('download', 14), ' .srt')),
      h('div', { class: 'subs-list' }, ...rows));
  }

  /* ---------- Naklejki ---------- */
  _stickers() {
    this._title('Naklejki', 'Kliknij lub przeciągnij na oś czasu');
    for (const [cat, list] of Object.entries(STICKERS)) {
      this.body.append(h('div', { class: 'lib-sub' }, cat));
      this.body.append(h('div', { class: 'sticker-grid' }, ...list.map((em) => {
        const b = h('button', { class: 'sticker', draggable: 'true', title: 'Dodaj naklejkę', onclick: () => this.actions.addSticker(em) }, em);
        b.addEventListener('dragstart', (e) => e.dataTransfer.setData('application/x-filmleaf-sticker', em));
        return b;
      })));
    }
  }

  /* ---------- Filtry ---------- */
  _filters() {
    const c = store.selected;
    const ok = c && (c.type === 'video' || c.type === 'image');
    this._title('Filtry', ok ? 'Kliknij, aby zastosować do zaznaczonego klipu' : 'Najpierw zaznacz klip wideo lub zdjęcie');
    const src = this.player.canvas;
    const grid = h('div', { class: 'fx-grid' });
    for (const f of FILTERS) {
      const cv = h('canvas', { width: 112, height: 64 });
      const ctx = cv.getContext('2d');
      const look = buildLook({ filter: f.id, filterAmount: 1, adjust: {} }, 0.1, 0, 0);
      try {
        ctx.filter = look.filter;
        if (src.width > 2) ctx.drawImage(src, 0, 0, 112, 64);
        else { ctx.fillStyle = '#555'; ctx.fillRect(0, 0, 112, 64); }
        ctx.filter = 'none';
        ctx.globalCompositeOperation = 'overlay';
        for (const [r, g, b, a] of look.tints) { ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(0, 0, 112, 64); }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        if (look.vignette) {
          const gr = ctx.createRadialGradient(56, 32, 15, 56, 32, 64);
          gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${look.vignette * 0.9})`);
          ctx.fillStyle = gr; ctx.fillRect(0, 0, 112, 64);
        }
      } catch {}
      grid.append(h('button', { class: 'fx-item' + (ok && c.filter === f.id ? ' on' : ''), disabled: !ok, onclick: () => this.actions.applyFilter(f.id) }, cv, h('span', {}, f.name)));
    }
    this.body.append(grid);
  }

  _effects() {
    const c = store.selected;
    const ok = c && (c.type === 'video' || c.type === 'image');
    this._title('Efekty', ok ? 'Kliknij, aby zastosować do zaznaczonego klipu' : 'Najpierw zaznacz klip wideo lub zdjęcie');
    this.body.append(h('div', { class: 'tile-grid' }, ...EFFECTS.map((e) =>
      h('button', { class: 'tile' + (ok && c.effect.type === e.id ? ' on' : ''), disabled: !ok, onclick: () => this.actions.applyEffect(e.id) },
        h('span', { class: 'tile-ic' }, e.icon), h('span', {}, e.name)))));
    this.body.append(h('p', { class: 'hint' }, 'Siłę efektu ustawisz w panelu po prawej. Animacje wejścia/wyjścia i „Ken Burns” znajdziesz w sekcji „Animacja”.'));
  }

  _transitions() {
    const c = store.selected;
    this._title('Przejścia', c ? 'Kliknij, aby wstawić przed zaznaczonym klipem' : 'Zaznacz drugi z dwóch stykających się klipów');
    this.body.append(h('div', { class: 'tile-grid' }, ...TRANSITIONS.map((t) =>
      h('button', { class: 'tile' + (c && c.transition?.type === t.id ? ' on' : ''), onclick: () => this.actions.applyTransition(t.id) },
        h('span', { class: 'tile-ic tr-' + t.id }, ''), h('span', {}, t.name)))));
    this.body.append(
      h('button', { class: 'btn block', onclick: () => this.actions.transitionToAll('dissolve', 0.6) }, 'Przenikanie na wszystkich cięciach głównej ścieżki'),
      h('p', { class: 'hint' }, 'Wskazówka: na osi czasu między stykającymi się klipami pojawia się przycisk „+” — kliknij go, aby szybko dodać przejście.'));
  }
}
