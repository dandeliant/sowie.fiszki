// FilmLeaf — panel właściwości (prawy): klip / tekst / audio / ustawienia projektu
import { store } from './store.js';
import { h, icon, clamp, fmtDur } from './util.js';
import { FILTERS, EFFECTS, ANIM_IN, ANIM_OUT, MOTIONS, TRANSITIONS, BLENDS, FONTS, TEXT_STYLES, VOICE_FX } from './effects.js';
import {
  ASPECTS, clipLen, prevAdjacent, MIN_CLIP, transformAt, setTransformAt, kfIndexAt, addKeyframe, removeKeyframe, kfLocal,
  defaultAfx, defaultChroma,
} from './model.js';

export class Inspector {
  constructor(root, player, actions) {
    this.root = root;
    this.player = player;
    this.actions = actions;
    this.refreshers = [];
    this.open = JSON.parse(localStorage.getItem('filmleaf:sections') || '{}');
    this.focus = null;
    store.on((what, src) => {
      if (what === 'select' || what === 'media' || what === 'settings') this.render();
      else if (what === 'project' && src !== 'inspector') this.render();
      else if (what === 'transform') this.refresh();
      else if (what === 'time' && store.selected?.kf?.length) {
        // w trakcie odtwarzania najwyżej ~8 razy na sekundę
        const now = performance.now();
        if (src !== 'play' || now - (this._kfT || 0) > 120) { this._kfT = now; this.refresh(); }
      }
    });
  }

  refresh() { for (const r of this.refreshers) r(); }

  /** Zmiana właściwości klipu z punktem cofania */
  apply(key, fn, tidy = false) {
    const c = store.selected;
    if (!c) return;
    store.checkpoint(key + ':' + c.id);
    fn(c);
    if (tidy) store.tidy();
    store.changed('inspector');
    this.refresh();
  }

  focusSection(id) {
    this.focus = id;
    this.open[id] = true;
    this.render();
  }

  render() {
    if (!store.project) return;
    const scroll = this.root.scrollTop;
    this.refreshers = [];
    this.root.replaceChildren();
    const c = store.selected;
    if (!c) this._project();
    else if (c.type === 'text') this._text(c);
    else if (c.type === 'audio') this._audio(c);
    else this._visual(c);
    this.root.scrollTop = scroll;
    if (this.focus) {
      const el = this.root.querySelector(`[data-sec="${this.focus}"]`);
      if (el) { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 900); }
      this.focus = null;
    }
  }

  /* ---------- kontrolki ---------- */
  section(id, title, ic, defOpen, ...body) {
    const isOpen = this.open[id] ?? defOpen;
    const sec = h('section', { class: 'sec' + (isOpen ? ' open' : ''), dataset: { sec: id } });
    const head = h('button', { class: 'sec-head', onclick: () => {
      const o = !sec.classList.contains('open');
      sec.classList.toggle('open', o);
      this.open[id] = o;
      localStorage.setItem('filmleaf:sections', JSON.stringify(this.open));
    } }, icon(ic, 15), h('span', {}, title), h('span', { class: 'chev' }, '▾'));
    sec.append(head, h('div', { class: 'sec-body' }, ...body));
    this.root.append(sec);
    return sec;
  }

  slider(label, { get, set, min, max, step = 1, key, unit = '', tidy = false, fmt }) {
    const range = h('input', { type: 'range', min, max, step });
    const num = h('input', { type: 'number', min, max, step, class: 'num' });
    const sync = () => { const v = get(); range.value = v; num.value = fmt ? fmt(v) : Math.round(v * 100) / 100; };
    sync();
    this.refreshers.push(() => { if (document.activeElement !== num) sync(); });
    const commit = (v) => { v = clamp(+v, min, max); if (Number.isNaN(v)) return; this.apply(key, (c) => set(c, v), tidy); sync(); };
    range.addEventListener('input', () => commit(range.value));
    num.addEventListener('change', () => commit(num.value));
    range.addEventListener('dblclick', () => { /* reset w 'reset' */ });
    return h('div', { class: 'ctl' }, h('label', {}, label), h('div', { class: 'ctl-row' }, range, num, unit ? h('span', { class: 'unit' }, unit) : null));
  }

  select(label, { options, get, set, key, tidy = false }) {
    const cur = get();
    if (cur !== undefined && !options.some(([v]) => String(v) === String(cur))) options = [[cur, String(cur)], ...options];
    const sel = h('select', {}, ...options.map(([v, n]) => h('option', { value: v }, n)));
    sel.value = get();
    this.refreshers.push(() => { sel.value = get(); });
    sel.addEventListener('change', () => this.apply(key, (c) => set(c, sel.value), tidy));
    return h('div', { class: 'ctl' }, h('label', {}, label), sel);
  }

  segmented(label, { options, get, set, key, tidy = false }) {
    const wrap = h('div', { class: 'seg' });
    const draw = () => {
      wrap.replaceChildren(...options.map(([v, n, title]) => h('button', {
        class: get() === v ? 'on' : '', title: title || '',
        onclick: () => { this.apply(key, (c) => set(c, v), tidy); draw(); },
      }, n)));
    };
    draw();
    this.refreshers.push(draw);
    return h('div', { class: 'ctl' }, label ? h('label', {}, label) : null, wrap);
  }

  toggle(label, { get, set, key }) {
    const b = h('button', { class: 'tog' + (get() ? ' on' : '') }, label);
    b.addEventListener('click', () => { this.apply(key, (c) => set(c, !get())); b.classList.toggle('on', !!get()); });
    this.refreshers.push(() => b.classList.toggle('on', !!get()));
    return b;
  }

  color(label, { get, set, key }) {
    const inp = h('input', { type: 'color', value: get() });
    inp.addEventListener('input', () => this.apply(key, (c) => set(c, inp.value)));
    this.refreshers.push(() => { inp.value = get(); });
    return h('div', { class: 'ctl ctl-inline' }, h('label', {}, label), inp);
  }

  header(c, typeName, ic) {
    const p = store.project;
    const m = c.mediaId ? p.media[c.mediaId] : null;
    this.root.append(h('div', { class: 'insp-head' },
      h('div', { class: 'insp-ic' }, icon(ic, 18)),
      h('div', { class: 'insp-title' },
        h('b', {}, c.type === 'text' ? 'Tekst' : (m?.name || typeName)),
        h('small', {}, `${typeName} • ${fmtDur(clipLen(c))} • start ${fmtDur(c.start)}`)),
      h('button', { class: 'btn small ghost', title: 'Odznacz (Esc)', onclick: () => store.select(null) }, '✕')));
  }

  /* ---------- sekcje wspólne ---------- */
  _basic(c) {
    // wartości w miejscu głowicy (z klatkami kluczowymi — interpolowane); zmiana tworzy/edytuje klatkę
    const lt = () => store.time - c.start;
    const now = () => transformAt(c, lt());
    const T = (k) => ({ get: () => now()[k], key: 'tf.' + k });
    const setTf = (patch) => (cc) => setTransformAt(cc, store.time - cc.start, patch);
    const rows = [
      this._kfRow(c),
      this.slider('Skala', { ...T('scale'), get: () => Math.round(now().scale * 100), set: (cc, v) => setTf({ scale: v / 100 })(cc), min: 5, max: 400, step: 1, unit: '%' }),
      h('div', { class: 'ctl-2' },
        this.slider('Pozycja X', { ...T('x'), get: () => Math.round(now().x * 1000) / 10, set: (cc, v) => setTf({ x: v / 100 })(cc), min: -100, max: 100, step: 0.5, unit: '%' }),
        this.slider('Pozycja Y', { ...T('y'), get: () => Math.round(now().y * 1000) / 10, set: (cc, v) => setTf({ y: v / 100 })(cc), min: -100, max: 100, step: 0.5, unit: '%' })),
      this.slider('Obrót', { ...T('rotation'), get: () => Math.round(now().rotation * 10) / 10, set: (cc, v) => setTf({ rotation: v })(cc), min: -180, max: 180, step: 1, unit: '°' }),
      this.slider('Krycie', { ...T('opacity'), get: () => Math.round(now().opacity * 100), set: (cc, v) => setTf({ opacity: v / 100 })(cc), min: 0, max: 100, step: 1, unit: '%' }),
      h('div', { class: 'ctl-btns' },
        this.toggle('↔ Odbij', { get: () => c.transform.flipH, set: (c, v) => { c.transform.flipH = v; }, key: 'flipH' }),
        this.toggle('↕ Odbij', { get: () => c.transform.flipV, set: (c, v) => { c.transform.flipV = v; }, key: 'flipV' }),
        h('button', { class: 'tog', onclick: () => this.apply('center', setTf({ x: 0, y: 0 })) }, '⊕ Wyśrodkuj'),
        h('button', { class: 'tog', onclick: () => this.apply('resetTf', (c) => { c.kf = []; Object.assign(c.transform, { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipH: false, flipV: false }); }) }, '↺ Reset')),
    ];
    if (c.type !== 'text') {
      rows.push(
        this.segmented('Dopasowanie do kadru', { options: [['contain', 'Zmieść'], ['cover', 'Wypełnij']], get: () => c.fit, set: (c, v) => { c.fit = v; }, key: 'fit' }),
        this.segmented('Tło', { options: [['none', 'Brak'], ['blur', 'Rozmyte'], ['color', 'Kolor']], get: () => c.bgFill, set: (c, v) => { c.bgFill = v; }, key: 'bgFill' }),
        c.bgFill === 'color' ? this.color('Kolor tła', { get: () => c.bgColor, set: (c, v) => { c.bgColor = v; }, key: 'bgColor' }) : null,
        this.select('Tryb mieszania', { options: BLENDS, get: () => c.blend, set: (c, v) => { c.blend = v; }, key: 'blend' }),
      );
    }
    this.section('basic', 'Obraz i pozycja', 'image', true, ...rows);
  }

  /** Pasek klatek kluczowych: dodaj/usuń w miejscu głowicy, poprzednia/następna, płynność */
  _kfRow(c) {
    const lt = () => store.time - c.start;
    const inClip = () => lt() >= -1e-3 && lt() <= clipLen(c) + 1e-3;
    const tog = h('button', { class: 'tog kf-btn', title: 'Dodaj / usuń klatkę kluczową w miejscu głowicy (K)' });
    const info = h('span', { class: 'kf-info' });
    const nav = (dir) => {
      const keys = (c.kf || []).map((k) => c.start + kfLocal(c, k.t)).filter((t) => t >= c.start - 1e-3 && t <= c.start + clipLen(c) + 1e-3);
      const t = store.time;
      const target = dir < 0 ? [...keys].reverse().find((x) => x < t - 0.01) : keys.find((x) => x > t + 0.01);
      if (target !== undefined) this.player.seek(target);
    };
    const prev = h('button', { class: 'tog', title: 'Poprzednia klatka kluczowa', onclick: () => nav(-1) }, '‹');
    const next = h('button', { class: 'tog', title: 'Następna klatka kluczowa', onclick: () => nav(1) }, '›');
    const ease = this.toggle('Płynnie', { get: () => c.kfEase !== 'linear', set: (c, v) => { c.kfEase = v ? 'smooth' : 'linear'; }, key: 'kfEase' });
    const clear = h('button', { class: 'tog', title: 'Usuń wszystkie klatki kluczowe', onclick: () => this.apply('kfClear', (cc) => { const cur = transformAt(cc, lt()); cc.kf = []; Object.assign(cc.transform, cur); }) }, 'Usuń wszystkie');
    tog.addEventListener('click', () => {
      if (!inClip()) { this.player.seek(Math.min(Math.max(store.time, c.start), c.start + clipLen(c) - 0.01)); }
      this.apply('kf', (cc) => { const i = kfIndexAt(cc, lt()); if (i >= 0) removeKeyframe(cc, i); else addKeyframe(cc, lt()); });
      store.emit('transform');
    });
    const draw = () => {
      const n = c.kf?.length || 0;
      const on = kfIndexAt(c, lt()) >= 0;
      tog.classList.toggle('on', on);
      tog.replaceChildren(icon('diamond', 14), on ? ' Usuń klatkę' : ' Klatka kluczowa');
      info.textContent = n ? `${n} ${n === 1 ? 'klatka' : n < 5 ? 'klatki' : 'klatek'}` : 'animuj pozycję, skalę, obrót i krycie';
      for (const b of [prev, next, ease, clear]) b.style.display = n ? '' : 'none';
    };
    draw();
    this.refreshers.push(draw);
    return h('div', { class: 'ctl kf-row' }, h('div', { class: 'ctl-btns' }, tog, prev, next, ease, clear), info);
  }

  _chroma(c) {
    const C = (k) => ({ get: () => c.chroma[k], key: 'chroma.' + k });
    const pick = window.EyeDropper ? h('button', { class: 'tog', title: 'Wskaż kolor tła na ekranie', onclick: async () => {
      try { const r = await new window.EyeDropper().open(); this.apply('chroma.color', (cc) => { cc.chroma.color = r.sRGBHex; cc.chroma.on = true; }); this.render(); } catch {}
    } }, '💧 Pobierz z ekranu') : null;
    this.section('chroma', 'Usuń tło (green screen)', 'chroma', !!c.chroma.on,
      h('div', { class: 'ctl-btns' },
        this.toggle('Włącz usuwanie tła', { ...C('on'), set: (c, v) => { c.chroma.on = v; } }),
        h('div', { class: 'ctl ctl-inline' }, h('label', {}, 'Kolor tła'), (() => {
          const inp = h('input', { type: 'color', value: c.chroma.color });
          inp.addEventListener('input', () => this.apply('chroma.color', (cc) => { cc.chroma.color = inp.value; cc.chroma.on = true; }));
          this.refreshers.push(() => { inp.value = c.chroma.color; });
          return inp;
        })()),
        pick),
      this.slider('Tolerancja koloru', { get: () => Math.round(c.chroma.sim * 100), set: (c, v) => { c.chroma.sim = v / 100; }, min: 1, max: 90, unit: '%', key: 'chroma.sim' }),
      this.slider('Wygładzenie krawędzi', { get: () => Math.round(c.chroma.smooth * 100), set: (c, v) => { c.chroma.smooth = v / 100; }, min: 1, max: 40, unit: '%', key: 'chroma.smooth' }),
      this.slider('Usuwanie poświaty', { get: () => Math.round(c.chroma.spill * 100), set: (c, v) => { c.chroma.spill = v / 100; }, min: 0, max: 100, unit: '%', key: 'chroma.spill' }),
      h('div', { class: 'ctl-btns' }, h('button', { class: 'tog', onclick: () => this.apply('chromaReset', (cc) => { cc.chroma = defaultChroma(); }) }, '↺ Domyślne')),
      h('p', { class: 'hint' }, 'Nagraj osobę na zielonym (lub niebieskim) tle i umieść klip jako nakładkę nad innym filmem — tło zniknie.'));
  }

  _crop(c) {
    const S = (k, n) => this.slider(n, { get: () => Math.round(c.crop[k] * 100), set: (c, v) => { c.crop[k] = clamp(v / 100, 0, 0.95 - (k === 'l' ? c.crop.r : k === 'r' ? c.crop.l : k === 't' ? c.crop.b : c.crop.t)); }, min: 0, max: 90, step: 1, unit: '%', key: 'crop.' + k });
    this.section('crop', 'Kadrowanie', 'fullscreen', false,
      h('div', { class: 'ctl-2' }, S('l', 'Z lewej'), S('r', 'Z prawej')),
      h('div', { class: 'ctl-2' }, S('t', 'Z góry'), S('b', 'Z dołu')),
      h('div', { class: 'ctl-btns' }, h('button', { class: 'tog', onclick: () => this.apply('cropReset', (c) => { c.crop = { l: 0, t: 0, r: 0, b: 0 }; }) }, '↺ Bez kadrowania')));
  }

  _filters(c) {
    const A = (k, n, min = -100, max = 100) => this.slider(n, { get: () => Math.round((c.adjust[k] || 0) * 100), set: (c, v) => { c.adjust[k] = v / 100; }, min, max, step: 1, key: 'adj.' + k });
    this.section('filter', 'Filtr i korekcja', 'filter', false,
      this.select('Filtr', { options: FILTERS.map((f) => [f.id, f.name]), get: () => c.filter, set: (c, v) => { c.filter = v; }, key: 'filter' }),
      this.slider('Intensywność filtra', { get: () => Math.round(c.filterAmount * 100), set: (c, v) => { c.filterAmount = v / 100; }, min: 0, max: 100, unit: '%', key: 'filterAmount' }),
      h('div', { class: 'ctl-sub' }, 'Korekcja'),
      A('brightness', 'Jasność'), A('contrast', 'Kontrast'), A('saturation', 'Nasycenie'),
      A('temperature', 'Temperatura'), A('hue', 'Odcień'), A('blur', 'Rozmycie', 0, 100), A('vignette', 'Winieta', 0, 100),
      h('div', { class: 'ctl-btns' }, h('button', { class: 'tog', onclick: () => this.apply('adjReset', (c) => {
        c.filter = 'none'; c.filterAmount = 1;
        c.adjust = { brightness: 0, contrast: 0, saturation: 0, temperature: 0, hue: 0, blur: 0, vignette: 0 };
      }) }, '↺ Resetuj korekcję')));
  }

  _effect(c) {
    this.section('effect', 'Efekt', 'sparkle', false,
      this.select('Efekt', { options: EFFECTS.map((e) => [e.id, e.name]), get: () => c.effect.type, set: (c, v) => { c.effect.type = v; }, key: 'effect' }),
      this.slider('Siła', { get: () => Math.round(c.effect.intensity * 100), set: (c, v) => { c.effect.intensity = v / 100; }, min: 0, max: 100, unit: '%', key: 'effectI' }));
  }

  _anim(c) {
    const ins = ANIM_IN.filter((a) => !a.textOnly || c.type === 'text').map((a) => [a.id, a.name]);
    const maxD = () => Math.max(0.1, Math.min(5, clipLen(c)));
    this.section('anim', 'Animacja', 'sparkle', false,
      this.select('Wejście', { options: ins, get: () => c.animIn.type, set: (c, v) => { c.animIn.type = v; }, key: 'animIn' }),
      this.slider('Czas wejścia', { get: () => c.animIn.dur, set: (c, v) => { c.animIn.dur = Math.min(v, maxD()); }, min: 0.1, max: 5, step: 0.1, unit: 's', key: 'animInD' }),
      this.select('Wyjście', { options: ANIM_OUT.map((a) => [a.id, a.name]), get: () => c.animOut.type, set: (c, v) => { c.animOut.type = v; }, key: 'animOut' }),
      this.slider('Czas wyjścia', { get: () => c.animOut.dur, set: (c, v) => { c.animOut.dur = Math.min(v, maxD()); }, min: 0.1, max: 5, step: 0.1, unit: 's', key: 'animOutD' }),
      this.select('Ruch kamery (Ken Burns)', { options: MOTIONS.map((a) => [a.id, a.name]), get: () => c.motion, set: (c, v) => { c.motion = v; }, key: 'motion' }));
  }

  _transition(c) {
    const prev = prevAdjacent(store.project, c);
    const body = prev
      ? [
        this.select('Przejście z poprzedniego klipu', { options: TRANSITIONS.map((t) => [t.id, t.name]), get: () => c.transition.type, set: (c, v) => { c.transition.type = v; }, key: 'trans' }),
        this.slider('Czas przejścia', { get: () => c.transition.dur, set: (c, v) => { c.transition.dur = v; }, min: 0.1, max: 3, step: 0.1, unit: 's', key: 'transD' }),
        h('div', { class: 'ctl-btns' }, h('button', { class: 'tog', onclick: () => this.actions.transitionToAll(c.transition.type, c.transition.dur) }, 'Zastosuj do wszystkich cięć na ścieżce')),
      ]
      : [h('p', { class: 'hint' }, 'Przejście działa między dwoma stykającymi się klipami na tej samej ścieżce. Ustaw ten klip zaraz za innym (magnes na ścieżce głównej robi to automatycznie).')];
    this.section('transition', 'Przejście', 'transition', false, ...body);
  }

  _speed(c) {
    const presets = [0.25, 0.5, 1, 1.5, 2, 3];
    this.section('speed', 'Prędkość', 'speed', false,
      this.slider('Prędkość', { get: () => c.speed, set: (c, v) => { c.speed = v; }, min: 0.1, max: 4, step: 0.05, unit: '×', tidy: true, key: 'speed' }),
      this.segmented('', { options: presets.map((v) => [v, v + '×']), get: () => c.speed, set: (c, v) => { c.speed = v; }, key: 'speedP', tidy: true }),
      h('p', { class: 'hint' }, 'Zmiana prędkości zmienia też wysokość dźwięku (jak taśma).'));
  }

  _audioSec(c, withDetach) {
    const maxF = () => Math.max(0, clipLen(c) / 2);
    const linked = c.type === 'video' && this.actions.linkedAudio(c);
    if (linked) {
      this.section('audio', 'Dźwięk', 'volume', true,
        h('p', { class: 'hint' }, 'Dźwięk tego filmu jest odłączony na osobnej ścieżce audio — tam możesz go przycinać, przesuwać i dodawać efekty.'),
        h('div', { class: 'ctl-btns' },
          h('button', { class: 'tog', onclick: () => store.select(linked.id) }, icon('music', 14), ' Pokaż dźwięk'),
          h('button', { class: 'tog', onclick: () => this.actions.restoreAudio(c) }, '↩ Przywróć dźwięk do filmu')));
      return;
    }
    this.section('audio', 'Dźwięk', 'volume', c.type === 'audio',
      this.slider('Głośność', { get: () => Math.round(c.volume * 100), set: (c, v) => { c.volume = v / 100; }, min: 0, max: 200, unit: '%', key: 'vol' }),
      h('div', { class: 'ctl-2' },
        this.slider('Narastanie', { get: () => c.fadeIn, set: (c, v) => { c.fadeIn = Math.min(v, maxF()); }, min: 0, max: 10, step: 0.1, unit: 's', key: 'fadeIn' }),
        this.slider('Wyciszanie', { get: () => c.fadeOut, set: (c, v) => { c.fadeOut = Math.min(v, maxF()); }, min: 0, max: 10, step: 0.1, unit: 's', key: 'fadeOut' })),
      h('div', { class: 'ctl-btns' },
        this.toggle('🔇 Wycisz klip', { get: () => c.muted, set: (c, v) => { c.muted = v; }, key: 'mute' }),
        withDetach ? h('button', { class: 'tog accent', title: 'Przenosi dźwięk filmu na osobną ścieżkę, gdzie edytujesz go niezależnie od obrazu', onclick: () => this.actions.detachAudio() }, icon('detach', 14), ' Odłącz dźwięk') : null),
      h('div', { class: 'ctl-btns' },
        h('button', { class: 'tog', onclick: () => this.actions.autoCaptions(c.id) }, icon('wand', 14), ' Napisy z tego klipu'),
        h('button', { class: 'tog', onclick: () => this.actions.saveClipAudio(c) }, icon('download', 14), ' Zapisz dźwięk (WAV)')));
    this._afx(c);
  }

  /** Efekty dźwięku: korektor, efekt głosu, filtr szumów, wyrównanie, panorama, normalizacja */
  _afx(c) {
    const A = (k) => ({ get: () => c.afx[k], key: 'afx.' + k });
    const db = (k, n) => this.slider(n, { ...A(k), set: (c, v) => { c.afx[k] = v; }, min: -12, max: 12, step: 0.5, unit: 'dB' });
    this.section('afx', 'Efekty dźwięku', 'eq', false,
      this.select('Efekt głosu', { options: VOICE_FX.map((v) => [v.id, v.name]), ...A('voice'), set: (c, v) => { c.afx.voice = v; } }),
      h('div', { class: 'ctl-sub' }, 'Korektor (EQ)'),
      db('low', 'Basy'), db('mid', 'Środek'), db('high', 'Soprany'),
      h('div', { class: 'ctl-btns' },
        this.toggle('Filtr szumów', { ...A('denoise'), set: (c, v) => { c.afx.denoise = v; } }),
        this.toggle('Wyrównaj głośność', { ...A('comp'), set: (c, v) => { c.afx.comp = v; } }),
        h('button', { class: 'tog', title: 'Ustawia głośność tak, by najgłośniejsze miejsce było tuż pod maksimum', onclick: () => this.actions.normalizeAudio(c) }, 'Normalizuj')),
      this.slider('Panorama (lewo – prawo)', { get: () => Math.round(c.afx.pan * 100), set: (c, v) => { c.afx.pan = v / 100; }, min: -100, max: 100, step: 5, key: 'afx.pan' }),
      h('p', { class: 'hint', dataset: { norm: '' } }, c.afx.norm !== 1 ? `Normalizacja: ×${c.afx.norm.toFixed(2)}` : 'Efekty słychać od razu w podglądzie i trafiają do eksportu.'),
      h('div', { class: 'ctl-btns' }, h('button', { class: 'tog', onclick: () => { this.apply('afxReset', (cc) => { cc.afx = defaultAfx(); }); this.render(); } }, '↺ Bez efektów')));
  }

  _duration(c) {
    this.section('duration', 'Czas trwania', 'speed', true,
      this.slider('Czas trwania', { get: () => Math.round(clipLen(c) * 10) / 10, set: (c, v) => { c.out = c.in + Math.max(MIN_CLIP, v); }, min: 0.2, max: 120, step: 0.1, unit: 's', tidy: true, key: 'dur' }));
  }

  /* ---------- widoki ---------- */
  _visual(c) {
    const m = store.project.media[c.mediaId];
    this.header(c, c.type === 'image' ? 'Zdjęcie' : 'Wideo', c.type === 'image' ? 'image' : 'film');
    if (c.type === 'image') this._duration(c);
    this._basic(c);
    this._filters(c);
    this._effect(c);
    this._anim(c);
    this._transition(c);
    this._chroma(c);
    this._crop(c);
    if (c.type === 'video') {
      this._speed(c);
      if (m?.hasAudio) this._audioSec(c, true);
    }
  }

  _audio(c) {
    this.header(c, 'Audio', 'music');
    const src = c.fromClip && store.clip(c.fromClip);
    if (src) this.root.append(h('div', { class: 'insp-note' }, '🎬 Dźwięk odłączony od filmu. ', h('button', { class: 'linkbtn', onclick: () => store.select(src.id) }, 'Pokaż film'), ' • ', h('button', { class: 'linkbtn', onclick: () => this.actions.restoreAudio(src) }, 'Przywróć do filmu')));
    this._audioSec(c, false);
    this._speed(c);
  }

  _text(c) {
    this.header(c, 'Tekst', 'text');
    const t = c.text;
    const ta = h('textarea', { rows: 3, placeholder: 'Wpisz tekst…' });
    ta.value = t.content;
    ta.addEventListener('input', () => this.apply('txt', (c) => { c.text.content = ta.value; }));
    const styles = h('div', { class: 'style-grid' }, ...TEXT_STYLES.map((s) => {
      const b = h('button', { class: 'style-chip', title: s.name, onclick: () => { this.apply('style', (c) => { Object.assign(c.text, s.t); }); this.render(); } }, 'Aa');
      styleChip(b, s.t);
      return h('div', { class: 'style-item' }, b, h('small', {}, s.name));
    }));
    const T = (k) => ({ get: () => c.text[k], key: 'text.' + k });
    this.section('text', 'Tekst', 'text', true, ta, h('div', { class: 'ctl-sub' }, 'Style'), styles);
    this.section('font', 'Czcionka', 'text', true,
      this.select('Czcionka', { options: FONTS.map((f) => [f, f]), ...T('font'), set: (c, v) => { c.text.font = v; } }),
      this.slider('Rozmiar', { ...T('size'), set: (c, v) => { c.text.size = v; }, min: 10, max: 400, step: 1, unit: 'px' }),
      this.color('Kolor', { ...T('color'), set: (c, v) => { c.text.color = v; } }),
      h('div', { class: 'ctl-btns' },
        this.toggle('B', { ...T('bold'), set: (c, v) => { c.text.bold = v; } }),
        this.toggle('I', { ...T('italic'), set: (c, v) => { c.text.italic = v; } }),
        this.toggle('AA', { ...T('uppercase'), set: (c, v) => { c.text.uppercase = v; } })),
      this.segmented('Wyrównanie', { options: [['left', '⟸ Lewo'], ['center', '≡ Środek'], ['right', 'Prawo ⟹']], ...T('align'), set: (c, v) => { c.text.align = v; } }),
      this.slider('Odstęp liter', { ...T('letterSpacing'), set: (c, v) => { c.text.letterSpacing = v; }, min: -10, max: 40, step: 1 }),
      this.slider('Szerokość pola (zawijanie)', { get: () => Math.round(c.text.boxWidth * 100), set: (c, v) => { c.text.boxWidth = v / 100; }, min: 10, max: 100, unit: '%', key: 'text.boxWidth' }));
    this.section('stroke', 'Obrys, tło i cień', 'filter', false,
      h('div', { class: 'ctl-2' },
        this.color('Obrys', { ...T('strokeColor'), set: (c, v) => { c.text.strokeColor = v; } }),
        this.slider('Grubość obrysu', { ...T('strokeWidth'), set: (c, v) => { c.text.strokeWidth = v; }, min: 0, max: 20, step: 0.5 })),
      h('div', { class: 'ctl-2' },
        this.color('Tło', { ...T('bgColor'), set: (c, v) => { c.text.bgColor = v; } }),
        this.slider('Krycie tła', { get: () => Math.round(c.text.bgOpacity * 100), set: (c, v) => { c.text.bgOpacity = v / 100; }, min: 0, max: 100, unit: '%', key: 'text.bgOpacity' })),
      h('div', { class: 'ctl-btns' },
        this.toggle('Cień', { ...T('shadow'), set: (c, v) => { c.text.shadow = v; } }),
        this.toggle('Poświata', { ...T('glow'), set: (c, v) => { c.text.glow = v; } })));
    this._duration(c);
    this._basic(c);
    this._anim(c);
  }

  _project() {
    const p = store.project;
    const s = p.settings;
    this.root.append(h('div', { class: 'insp-head' },
      h('div', { class: 'insp-ic' }, icon('settings', 18)),
      h('div', { class: 'insp-title' }, h('b', {}, 'Ustawienia projektu'), h('small', {}, 'Zaznacz klip na osi czasu, aby go edytować'))));
    const name = h('input', { type: 'text', value: p.name, maxlength: 80 });
    name.addEventListener('change', () => { store.checkpoint('pname'); p.name = name.value.trim() || 'Bez nazwy'; store.changed('inspector'); store.emit('name'); });
    const aspects = h('div', { class: 'aspect-grid' }, ...ASPECTS.map((a) => {
      const r = a.w / a.h;
      const bw = r >= 1 ? 34 : 34 * r, bh = r >= 1 ? 34 / r : 34;
      return h('button', {
        class: 'aspect' + (s.aspect === a.id ? ' on' : ''),
        onclick: () => this.actions.setAspect(a.id),
      }, h('i', { style: { width: bw + 'px', height: bh + 'px' } }), h('b', {}, a.label), h('small', {}, a.hint));
    }));
    const fps = h('select', {}, ...[24, 25, 30, 50, 60].map((f) => h('option', { value: f }, f + ' kl/s')));
    fps.value = s.fps;
    fps.addEventListener('change', () => { store.checkpoint('fps'); s.fps = +fps.value; store.changed('inspector'); });
    const bg = h('input', { type: 'color', value: s.bg });
    bg.addEventListener('input', () => { store.checkpoint('bg'); s.bg = bg.value; store.changed('inspector'); });
    this.section('proj', 'Projekt', 'film', true,
      h('div', { class: 'ctl' }, h('label', {}, 'Nazwa'), name),
      h('div', { class: 'ctl' }, h('label', {}, 'Format kadru'), aspects),
      h('div', { class: 'ctl-2' },
        h('div', { class: 'ctl' }, h('label', {}, 'Klatki na sekundę'), fps),
        h('div', { class: 'ctl ctl-inline' }, h('label', {}, 'Kolor tła'), bg)),
      h('p', { class: 'hint' }, `Rozdzielczość: ${s.width}×${s.height} • Długość: ${fmtDur(store.duration())} • Klipy: ${p.clips.length} • Pliki: ${Object.keys(p.media).length}`));
    const keys = [
      ['Spacja', 'Odtwórz / pauza'], ['S', 'Podziel klip'], ['Delete', 'Usuń'], ['Shift+Delete', 'Usuń i zamknij lukę'],
      ['Ctrl+Z / Ctrl+Y', 'Cofnij / ponów'], ['Ctrl+D', 'Duplikuj'], ['Ctrl+C / Ctrl+V', 'Kopiuj / wklej'],
      ['← / →', 'Klatka wstecz / dalej'], ['Shift+← / →', '1 sekunda'], ['Home / End', 'Początek / koniec'],
      ['+ / −', 'Zoom osi czasu'], ['Ctrl+kółko', 'Zoom osi czasu'], ['Kółko na podglądzie', 'Skalowanie zaznaczonego'], ['K', 'Klatka kluczowa'], ['Esc', 'Odznacz'],
    ];
    this.section('keys', 'Skróty klawiszowe', 'help', false,
      h('div', { class: 'keys' }, ...keys.map(([k, d]) => h('div', {}, h('kbd', {}, k), h('span', {}, d)))));
  }
}

/** Podgląd stylu tekstu na przycisku */
export function styleChip(b, t) {
  b.style.fontFamily = `"${t.font || 'Arial'}", sans-serif`;
  b.style.fontWeight = t.bold === false ? '400' : '700';
  b.style.color = t.color || '#fff';
  if (t.bgOpacity > 0) b.style.background = t.bgColor;
  if (t.strokeWidth > 0) b.style.webkitTextStroke = `${Math.min(2, t.strokeWidth / 3)}px ${t.strokeColor}`;
  if (t.glow) b.style.textShadow = `0 0 8px ${t.color}`;
  else if (t.shadow) b.style.textShadow = '0 2px 4px rgba(0,0,0,.7)';
}
