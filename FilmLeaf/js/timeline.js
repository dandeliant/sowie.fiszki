// FilmLeaf — wielościeżkowa oś czasu: przeciąganie, przycinanie, przyciąganie, zoom, przejścia, upuszczanie plików
import { store } from './store.js';
import { clipLen, clipEnd, clipsOnTrack, trackAccepts, kindForClip, addTrack, MIN_CLIP, kfLocal } from './model.js';
import { afxActive } from './audiofx.js';
import * as media from './media.js';
import { h, icon, iconBtn, clamp, fmtTime, confirmDialog } from './util.js';

const HEAD_W = 136;
const SNAP_PX = 9;
const rowHeight = (tr) => (tr.main ? 72 : tr.kind === 'video' ? 56 : tr.kind === 'audio' ? 46 : 36);

export class Timeline {
  constructor(root, player, actions) {
    this.root = root;
    this.player = player;
    this.actions = actions;
    this.drag = null;
    this.contextMenu = null;
    this._build();
    store.on((what, src) => {
      if (what === 'time') this._updatePlayhead(src === 'play');
      else if (what === 'project' || what === 'media') { if (!this.drag) this.requestRender(); }
      else if (what === 'select') this._updateSelection();
      else if (what === 'history' || what === 'play') this._updateToolbar();
    });
    new ResizeObserver(() => this.render()).observe(this.scroll);
  }

  _build() {
    this.btn = {};
    const tb = h('div', { class: 'tl-toolbar' },
      this.btn.split = iconBtn('split', 'Podziel w miejscu głowicy (S)', () => this.actions.split()),
      this.btn.del = iconBtn('trash', 'Usuń (Delete)', () => this.actions.deleteSelected()),
      this.btn.dup = iconBtn('copy', 'Duplikuj (Ctrl+D)', () => this.actions.duplicate()),
      this.btn.detach = iconBtn('detach', 'Odłącz dźwięk od wideo (edytuj go osobno)', () => this.actions.detachAudio()),
      this.btn.kf = iconBtn('diamond', 'Klatka kluczowa w miejscu głowicy (K)', () => this.actions.toggleKeyframe()),
      this.btn.captions = iconBtn('wand', 'Napisy automatyczne z dźwięku', () => this.actions.autoCaptions()),
      this.btn.frame = iconBtn('camera', 'Zapisz bieżącą klatkę jako PNG', () => this.actions.snapshot()),
      h('span', { class: 'tl-sep' }),
      this.btn.magnet = iconBtn('magnet', 'Magnetyczna ścieżka główna (klipy dosuwają się do siebie)', () => {
        store.ui.magnet = !store.ui.magnet;
        localStorage.setItem('filmleaf:magnet', store.ui.magnet ? '1' : '0');
        if (store.ui.magnet) store.mutate('magnet', () => {});
        this._updateToolbar();
      }),
      this.btn.snap = iconBtn('snap', 'Przyciąganie do krawędzi i głowicy', () => {
        store.ui.snap = !store.ui.snap;
        localStorage.setItem('filmleaf:snap', store.ui.snap ? '1' : '0');
        this._updateToolbar();
      }),
      h('span', { class: 'tl-sep' }),
      h('div', { class: 'tl-add' },
        h('button', { class: 'btn small ghost', title: 'Dodaj ścieżkę nakładki wideo', onclick: () => this._addTrack('video') }, icon('layers', 15), ' Nakładka'),
        h('button', { class: 'btn small ghost', title: 'Dodaj ścieżkę tekstu', onclick: () => this._addTrack('text') }, icon('text', 15), ' Tekst'),
        h('button', { class: 'btn small ghost', title: 'Dodaj ścieżkę audio', onclick: () => this._addTrack('audio') }, icon('music', 15), ' Audio')),
      h('span', { class: 'grow' }),
      this.timeLabel = h('span', { class: 'tl-time' }, '00:00:00'),
      iconBtn('zoomOut', 'Pomniejsz oś czasu (-)', () => this.zoom(1 / 1.4)),
      this.zoomRange = h('input', {
        type: 'range', min: 0, max: 100, step: 1, class: 'tl-zoom', title: 'Powiększenie osi czasu',
        oninput: (e) => this.setPps(this._sliderToPps(+e.target.value)),
      }),
      iconBtn('zoomIn', 'Powiększ oś czasu (+)', () => this.zoom(1.4)),
      h('button', { class: 'btn small ghost', title: 'Dopasuj cały film do szerokości', onclick: () => this.fit() }, 'Dopasuj'),
    );
    this.scroll = h('div', { class: 'tl-scroll' });
    this.content = h('div', { class: 'tl-content' });
    this.rulerRow = h('div', { class: 'tl-ruler-row' },
      h('div', { class: 'tl-corner' }, h('span', {}, 'Ścieżki')),
      this.ruler = h('div', { class: 'tl-ruler' }));
    this.rows = h('div', { class: 'tl-rows' });
    this.playhead = h('div', { class: 'tl-playhead' }, h('div', { class: 'tl-playhead-cap' }));
    this.snapline = h('div', { class: 'tl-snapline' });
    this.dropline = h('div', { class: 'tl-dropline' });
    this.content.append(this.rulerRow, this.rows, this.playhead, this.snapline, this.dropline);
    this.scroll.append(this.content);
    this.root.append(tb, this.scroll);

    this.ruler.addEventListener('pointerdown', (e) => this._scrubStart(e));
    this.scroll.addEventListener('scroll', () => this._updatePlayhead());
    this.scroll.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        this.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX);
      }
    }, { passive: false });
    this._bindDrop();
    window.addEventListener('pointerdown', (e) => {
      if (this.contextMenu && !this.contextMenu.contains(e.target)) this._closeMenu();
    });
  }

  requestRender() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; if (!this.drag) this.render(); });
  }

  _addTrack(kind) {
    store.mutate('addtrack', (p) => addTrack(p, kind), { normalize: false });
  }

  /* ---------- zoom ---------- */
  _sliderToPps(v) { return 4 * Math.pow(400 / 4, v / 100); }
  _ppsToSlider(p) { return (Math.log(p / 4) / Math.log(100)) * 100; }

  setPps(pps, anchorClientX) {
    const old = store.ui.pxPerSec;
    pps = clamp(pps, 4, 400);
    const r = this.scroll.getBoundingClientRect();
    const ax = anchorClientX !== undefined ? anchorClientX - r.left - HEAD_W : (store.time * old - this.scroll.scrollLeft);
    const tAt = (this.scroll.scrollLeft + ax) / old;
    store.ui.pxPerSec = pps;
    this.render();
    this.scroll.scrollLeft = Math.max(0, tAt * pps - ax);
  }
  zoom(f, anchorClientX) { this.setPps(store.ui.pxPerSec * f, anchorClientX); }
  fit() {
    const d = Math.max(5, store.duration());
    const w = this.scroll.clientWidth - HEAD_W - 40;
    this.setPps(w / d);
    this.scroll.scrollLeft = 0;
  }

  _updateToolbar() {
    if (!store.project) return;
    const c = store.selected;
    this.btn.magnet.classList.toggle('on', !!store.ui.magnet);
    this.btn.snap.classList.toggle('on', !!store.ui.snap);
    this.btn.del.disabled = !c;
    this.btn.dup.disabled = !c;
    this.btn.detach.disabled = !(c && c.type === 'video' && store.project.media[c.mediaId]?.hasAudio && !c.muted);
    this.btn.kf.disabled = !c || c.type === 'audio';
    this.btn.split.disabled = !store.project.clips.length;
    this.zoomRange.value = this._ppsToSlider(store.ui.pxPerSec);
  }

  /* ---------- rysowanie ---------- */
  render() {
    const p = store.project;
    if (!p) return;
    const pps = store.ui.pxPerSec;
    const dur = store.duration();
    const viewW = Math.max(200, this.scroll.clientWidth - HEAD_W);
    const total = Math.max(dur + 15, viewW / pps + 2);
    this.totalSec = total;
    const laneW = Math.ceil(total * pps);
    this.laneW = laneW;
    this.content.style.width = HEAD_W + laneW + 'px';
    this._renderRuler(laneW, pps, total);

    const sel = store.selectedId;
    this.rows.replaceChildren();
    for (const tr of p.tracks) {
      const rh = rowHeight(tr);
      const lane = h('div', { class: 'tl-lane', style: { width: laneW + 'px', height: rh + 'px' } });
      lane.addEventListener('pointerdown', (e) => { if (e.target === lane) this._scrubStart(e, true); });
      const clips = clipsOnTrack(p, tr.id);
      for (const c of clips) lane.append(this._clipEl(c, tr, rh, pps, c.id === sel));
      if (tr.kind !== 'audio') {
        for (let i = 1; i < clips.length; i++) {
          const a = clips[i - 1], b = clips[i];
          if (Math.abs(clipEnd(a) - b.start) > 0.05) continue;
          const has = b.transition?.type && b.transition.type !== 'none';
          lane.append(h('button', {
            class: 'tl-trans' + (has ? ' has' : ''),
            style: { left: b.start * pps - 8 + 'px', top: rh - 19 + 'px' },
            title: has ? 'Przejście: zmień' : 'Dodaj przejście',
            onpointerdown: (e) => e.stopPropagation(),
            onclick: (e) => { e.stopPropagation(); this.actions.focusTransition(b.id); },
          }, has ? '⧓' : '+'));
        }
      }
      if (tr.main && !clips.length) {
        lane.append(h('div', { class: 'tl-empty' }, icon('upload', 16), ' Przeciągnij tutaj wideo lub zdjęcia z biblioteki albo z dysku'));
      }
      const row = h('div', { class: 'tl-row k-' + tr.kind + (tr.main ? ' main' : '') + (tr.locked ? ' locked' : ''), dataset: { track: tr.id } },
        this._headEl(tr, rh), lane);
      this.rows.append(row);
    }
    // strefa „nowa ścieżka”
    this.rows.append(h('div', { class: 'tl-row tl-newtrack', dataset: { newtrack: '1' } },
      h('div', { class: 'tl-head' }), h('div', { class: 'tl-lane', style: { width: laneW + 'px' } }, h('span', {}, '＋ upuść tutaj, aby utworzyć nową ścieżkę'))));
    this._updatePlayhead();
    this._updateToolbar();
  }

  _renderRuler(laneW, pps, total) {
    const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
    const step = steps.find((s) => s * pps >= 70) || 600;
    const minor = step / 5;
    this.ruler.style.width = laneW + 'px';
    this.ruler.style.backgroundSize = `${minor * pps}px 6px, ${step * pps}px 13px`;
    this.ruler.replaceChildren();
    const fps = store.project.settings.fps;
    for (let t = 0; t <= total; t += step) {
      const lbl = step < 1 ? fmtTime(t, fps).slice(-8) : fmtTime(t, fps).slice(0, -3);
      this.ruler.append(h('span', { class: 'tl-tick', style: { left: t * pps + 'px' } }, lbl));
    }
  }

  _headEl(tr, rh) {
    const p = store.project;
    const kindIcon = tr.kind === 'audio' ? 'music' : tr.kind === 'text' ? 'text' : tr.main ? 'film' : 'layers';
    const name = h('span', { class: 'tl-name', title: 'Kliknij dwukrotnie, aby zmienić nazwę' }, tr.name);
    name.addEventListener('dblclick', () => {
      const n = prompt('Nazwa ścieżki:', tr.name);
      if (n && n.trim()) store.mutate('rename', () => { tr.name = n.trim().slice(0, 30); }, { normalize: false });
    });
    const btns = h('div', { class: 'tl-hbtns' });
    if (tr.kind !== 'audio') {
      btns.append(iconBtn(tr.hidden ? 'eyeOff' : 'eye', tr.hidden ? 'Pokaż ścieżkę' : 'Ukryj ścieżkę', () =>
        store.mutate('hide', () => { tr.hidden = !tr.hidden; }, { normalize: false }), tr.hidden ? 'off' : ''));
    }
    if (tr.kind !== 'text') {
      btns.append(iconBtn(tr.muted ? 'mute' : 'volume', tr.muted ? 'Włącz dźwięk ścieżki' : 'Wycisz ścieżkę', () =>
        store.mutate('mute', () => { tr.muted = !tr.muted; }, { normalize: false }), tr.muted ? 'off' : ''));
    }
    btns.append(iconBtn(tr.locked ? 'lock' : 'unlock', tr.locked ? 'Odblokuj ścieżkę' : 'Zablokuj ścieżkę', () =>
      store.mutate('lock', () => { tr.locked = !tr.locked; }, { normalize: false }), tr.locked ? 'on' : ''));
    if (!tr.main) {
      btns.append(iconBtn('trash', 'Usuń ścieżkę', async () => {
        const n = p.clips.filter((c) => c.trackId === tr.id).length;
        if (n && !(await confirmDialog(`Usunąć ścieżkę „${tr.name}” razem z ${n} klipami?`, 'Usuń', true))) return;
        store.mutate('deltrack', (pp) => {
          pp.clips = pp.clips.filter((c) => c.trackId !== tr.id);
          pp.tracks = pp.tracks.filter((t) => t.id !== tr.id);
        });
      }));
    }
    return h('div', { class: 'tl-head', style: { height: rh + 'px' } },
      h('div', { class: 'tl-hname' }, icon(kindIcon, 14), name), btns);
  }

  _clipEl(c, tr, rh, pps, selected) {
    const p = store.project;
    const m = c.mediaId ? p.media[c.mediaId] : null;
    const w = Math.max(3, clipLen(c) * pps);
    const el = h('div', {
      class: `tl-clip t-${c.type}` + (selected ? ' sel' : '') + (m?.missing ? ' missing' : '') + (c.muted ? ' muted' : ''),
      dataset: { id: c.id },
      style: { left: c.start * pps + 'px', width: w + 'px' },
    });
    const innerH = rh - 6;
    if (c.type === 'video' || c.type === 'image') {
      const cv = h('canvas', { class: 'tl-thumbs' });
      el.append(cv);
      requestAnimationFrame(() => this._drawThumbs(cv, c, m, w, c.type === 'video' && m?.hasAudio ? innerH - 12 : innerH));
      if (c.type === 'video' && m?.hasAudio && !c.muted) {
        const wv = h('canvas', { class: 'tl-wave mini' });
        el.append(wv);
        requestAnimationFrame(() => this._drawWave(wv, c, m, w, 12, 'rgba(255,255,255,.75)'));
      }
    } else if (c.type === 'audio') {
      const wv = h('canvas', { class: 'tl-wave' });
      el.append(wv);
      requestAnimationFrame(() => this._drawWave(wv, c, m, w, innerH, 'rgba(180,255,220,.9)'));
    }
    let label = c.type === 'text' ? (c.text.content || '').replace(/\n/g, ' ') : c.name || m?.name || '';
    const badges = h('span', { class: 'tl-badges' });
    if ((c.speed || 1) !== 1) badges.append(h('b', {}, (+c.speed).toFixed(2).replace(/\.?0+$/, '') + '×'));
    if (c.filter !== 'none' || c.effect?.type !== 'none') badges.append(h('b', { title: 'Filtr / efekt' }, 'fx'));
    if (c.animIn?.type !== 'none' || c.animOut?.type !== 'none' || c.motion !== 'none') badges.append(h('b', { title: 'Animacja' }, '↯'));
    if (c.chroma?.on) badges.append(h('b', { title: 'Usuwanie tła (green screen)' }, 'GS'));
    if (afxActive(c.afx)) badges.append(h('b', { title: 'Efekty dźwięku' }, '♪fx'));
    if (c.fromClip) badges.append(h('b', { title: 'Dźwięk odłączony od filmu' }, '🎬'));
    if (c.muted) badges.append(icon('mute', 12));
    el.append(h('div', { class: 'tl-label' }, badges, h('span', {}, label)));
    if (c.kf?.length) {
      for (const k of c.kf) {
        const lt = kfLocal(c, k.t);
        if (lt < -1e-3 || lt > clipLen(c) + 1e-3) continue;
        const d = h('i', { class: 'tl-kf', title: 'Klatka kluczowa — kliknij, aby przejść', style: { left: lt * pps + 'px' } });
        d.addEventListener('pointerdown', (e) => { e.stopPropagation(); store.select(c.id); this.player.pause(); this.player.seek(c.start + lt); });
        el.append(d);
      }
    }
    if (m?.missing) el.append(h('div', { class: 'tl-missing' }, 'Brak pliku'));
    el.append(h('div', { class: 'tl-h l' }), h('div', { class: 'tl-h r' }));
    el.addEventListener('pointerdown', (e) => this._clipDown(e, c, tr, el));
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); store.select(c.id); this._openMenu(e, c); });
    return el;
  }

  _drawThumbs(cv, c, m, w, hgt) {
    if (!m) return;
    const imgs = media.getThumbImages(m);
    if (!imgs.length) return;
    const cw = Math.min(4000, Math.ceil(w));
    cv.width = cw; cv.height = Math.max(8, hgt);
    cv.style.height = hgt + 'px';
    const ctx = cv.getContext('2d');
    const sx = cw / w;
    const ar = (m.width || 16) / (m.height || 9);
    const tileW = clamp(hgt * ar, hgt * 0.6, hgt * 2.2);
    const pps = store.ui.pxPerSec;
    const pending = imgs.filter((i) => !i.complete);
    if (pending.length) { pending[0].addEventListener('load', () => this._drawThumbs(cv, c, m, w, hgt), { once: true }); }
    for (let x = 0; x < w; x += tileW) {
      let idx = 0;
      if (c.type === 'video' && m.duration) {
        const src = c.in + ((x + tileW / 2) / pps) * c.speed;
        idx = clamp(Math.floor((src / m.duration) * imgs.length), 0, imgs.length - 1);
      }
      const img = imgs[idx];
      if (!img.complete || !img.naturalWidth) continue;
      const iar = img.naturalWidth / img.naturalHeight;
      let sw = img.naturalWidth, sh = img.naturalHeight, ox = 0, oy = 0;
      if (iar > tileW / hgt) { sw = sh * (tileW / hgt); ox = (img.naturalWidth - sw) / 2; } else { sh = sw / (tileW / hgt); oy = (img.naturalHeight - sh) / 2; }
      ctx.drawImage(img, ox, oy, sw, sh, x * sx, 0, tileW * sx + 1, hgt);
    }
  }

  _drawWave(cv, c, m, w, hgt, color) {
    if (!m?.waveform?.data?.length) return;
    const cw = Math.min(4000, Math.ceil(w));
    cv.width = cw; cv.height = Math.max(4, hgt);
    cv.style.height = hgt + 'px';
    const ctx = cv.getContext('2d');
    const { data, perSec } = m.waveform;
    const pps = store.ui.pxPerSec;
    const sx = cw / w;
    const vol = Math.min(1.5, c.volume ?? 1);
    ctx.fillStyle = color;
    const len = clipLen(c);
    for (let x = 0; x < cw; x++) {
      const tl = x / sx / pps;
      const src = c.in + tl * c.speed;
      const v = data[Math.floor(src * perSec)] || 0;
      let g = vol;
      if (c.fadeIn > 0 && tl < c.fadeIn) g *= tl / c.fadeIn;
      if (c.fadeOut > 0 && tl > len - c.fadeOut) g *= Math.max(0, (len - tl) / c.fadeOut);
      const bh = Math.max(1, Math.min(1, v * g) * hgt * 0.95);
      ctx.fillRect(x, (hgt - bh) / 2, 1, bh);
    }
  }

  _updateSelection() {
    for (const el of this.rows.querySelectorAll('.tl-clip')) el.classList.toggle('sel', el.dataset.id === store.selectedId);
    this._updateToolbar();
  }

  _updatePlayhead(follow) {
    if (!store.project) return;
    const pps = store.ui.pxPerSec;
    const x = HEAD_W + store.time * pps;
    this.playhead.style.transform = `translateX(${x}px)`;
    this.playhead.classList.toggle('hidden', store.time * pps < this.scroll.scrollLeft - 1);
    this.timeLabel.textContent = fmtTime(store.time, store.project.settings.fps) + ' / ' + fmtTime(store.duration(), store.project.settings.fps);
    if (follow) {
      const sl = this.scroll.scrollLeft, vw = this.scroll.clientWidth - HEAD_W;
      const px = store.time * pps;
      if (px > sl + vw - 30 || px < sl) this.scroll.scrollLeft = Math.max(0, px - 60);
    }
  }

  /* ---------- przewijanie głowicą ---------- */
  _timeAt(clientX) {
    const r = this.scroll.getBoundingClientRect();
    return Math.max(0, (clientX - r.left - HEAD_W + this.scroll.scrollLeft) / store.ui.pxPerSec);
  }

  _scrubStart(e, deselect) {
    if (e.button !== 0) return;
    if (deselect) store.select(null);
    const wasPlaying = this.player.playing;
    if (wasPlaying) this.player.pause();
    const move = (ev) => this.player.seek(this._snapTime(this._timeAt(ev.clientX), null, true));
    move(e);
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  _snapPoints(excludeId, withPlayhead = false) {
    const pts = [0];
    if (withPlayhead) pts.push(store.time);
    for (const c of store.project.clips) {
      if (c.id === excludeId) continue;
      pts.push(c.start, clipEnd(c));
    }
    return pts;
  }

  _snapTime(t, excludeId, quiet) {
    if (!store.ui.snap) return t;
    const th = SNAP_PX / store.ui.pxPerSec;
    let best = null, bd = th;
    for (const pt of this._snapPoints(excludeId)) {
      const d = Math.abs(pt - t);
      if (d < bd) { bd = d; best = pt; }
    }
    if (best !== null) { if (!quiet) this._showSnap(best); return best; }
    return t;
  }

  _showSnap(t) {
    if (t === null) { this.snapline.style.display = 'none'; return; }
    this.snapline.style.display = 'block';
    this.snapline.style.transform = `translateX(${HEAD_W + t * store.ui.pxPerSec}px)`;
  }

  /* ---------- przeciąganie i przycinanie klipów ---------- */
  _clipDown(e, c, tr, el) {
    if (e.button !== 0) return;
    e.stopPropagation();
    this._closeMenu();
    store.select(c.id);
    if (tr.locked) return;
    if (this.player.playing) this.player.pause();
    const mode = e.target.classList.contains('tl-h') ? (e.target.classList.contains('l') ? 'trimL' : 'trimR') : 'move';
    const p = store.project;
    const m = c.mediaId ? p.media[c.mediaId] : null;
    const pps = store.ui.pxPerSec;
    const siblings = clipsOnTrack(p, c.trackId);
    const idx = siblings.findIndex((x) => x.id === c.id);
    const prevEnd = idx > 0 ? clipEnd(siblings[idx - 1]) : 0;
    const d = {
      mode, c, el, m, x0: e.clientX, y0: e.clientY, started: false,
      start0: c.start, in0: c.in, out0: c.out, len0: clipLen(c),
      track0: c.trackId, targetTrack: c.trackId, newTrack: false, prevEnd,
      grabOffset: e.clientX - el.getBoundingClientRect().left,
    };
    this.drag = d;
    el.setPointerCapture?.(e.pointerId);
    const move = (ev) => this._dragMove(ev, d, pps);
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      this._dragEnd(ev, d);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  _dragMove(ev, d, pps) {
    const c = d.c;
    const dx = ev.clientX - d.x0;
    if (!d.started) {
      if (Math.abs(dx) < 3 && Math.abs(ev.clientY - d.y0) < 3) return;
      d.started = true;
      store.checkpoint(null);
      d.el.classList.add('dragging');
      document.body.classList.add('dragging-clip');
    }
    const dt = dx / pps;
    const speed = c.speed || 1;
    if (d.mode === 'move') {
      let ns = Math.max(0, d.start0 + dt);
      if (store.ui.snap) {
        const th = SNAP_PX / pps;
        let best = null, bd = th, off = 0;
        for (const pt of this._snapPoints(c.id, true)) {
          if (Math.abs(pt - ns) < bd) { bd = Math.abs(pt - ns); best = pt; off = 0; }
          if (Math.abs(pt - (ns + d.len0)) < bd) { bd = Math.abs(pt - (ns + d.len0)); best = pt; off = d.len0; }
        }
        if (best !== null) { ns = best - off; this._showSnap(best); } else this._showSnap(null);
      }
      c.start = Math.max(0, ns);
      d.el.style.left = c.start * pps + 'px';
      // zmiana ścieżki
      const under = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.tl-row');
      d.newTrack = false;
      this.rows.querySelectorAll('.tl-row.drop-new').forEach((r) => r.classList.remove('drop-new'));
      if (under?.dataset.newtrack) {
        d.newTrack = true;
        under.classList.add('drop-new');
      } else if (under?.dataset.track) {
        const tr = store.track(under.dataset.track);
        if (tr && !tr.locked && trackAccepts(tr, c.type) && tr.id !== d.targetTrack) {
          d.targetTrack = tr.id;
          under.querySelector('.tl-lane').append(d.el);
        }
      }
    } else if (d.mode === 'trimL') {
      if (d.m && (c.type === 'video' || c.type === 'audio')) {
        let ns = this._snapTime(d.start0 + dt, c.id);
        ns = Math.max(ns, d.prevEnd, d.start0 - d.in0 / speed);
        ns = Math.min(ns, d.start0 + d.len0 - MIN_CLIP);
        c.start = ns;
        c.in = d.in0 + (ns - d.start0) * speed;
      } else {
        let ns = this._snapTime(d.start0 + dt, c.id);
        ns = clamp(ns, d.prevEnd, d.start0 + d.len0 - MIN_CLIP);
        c.start = ns;
        c.out = d.out0 - (ns - d.start0);
      }
      d.el.style.left = c.start * pps + 'px';
      d.el.style.width = clipLen(c) * pps + 'px';
      this.player.seek(c.start);
    } else if (d.mode === 'trimR') {
      let ne = this._snapTime(d.start0 + d.len0 + dt, c.id);
      ne = Math.max(ne, d.start0 + MIN_CLIP);
      let nout = d.in0 + (ne - d.start0) * speed;
      if (d.m && (c.type === 'video' || c.type === 'audio')) nout = Math.min(nout, d.m.duration);
      c.out = nout;
      d.el.style.width = clipLen(c) * pps + 'px';
      this.player.seek(Math.max(c.start, clipEnd(c) - 1 / (store.project.settings.fps || 30)));
    }
    this.player.sync(true);
    this.player.invalidate();
  }

  _dragEnd(ev, d) {
    this.drag = null;
    this._showSnap(null);
    document.body.classList.remove('dragging-clip');
    this.rows.querySelectorAll('.tl-row.drop-new').forEach((r) => r.classList.remove('drop-new'));
    if (!d.started) { this.render(); return; }
    const p = store.project;
    if (d.mode === 'move') {
      if (d.newTrack) d.c.trackId = addTrack(p, kindForClip(d.c.type)).id;
      else d.c.trackId = d.targetTrack;
      // magnes na głównej ścieżce: wstaw przed klipem, na którego pierwszą połowę upuszczono
      const tr = store.track(d.c.trackId);
      if (tr?.main && store.ui.magnet) {
        const others = clipsOnTrack(p, tr.id).filter((x) => x.id !== d.c.id);
        const before = others.find((x) => d.c.start < x.start + clipLen(x) / 2);
        d.c.start = before ? before.start - 0.0005 : Infinity;
        if (!before) d.c.start = others.length ? clipEnd(others[others.length - 1]) : 0;
      }
    }
    store.tidy();
    store.changed('timeline');
  }

  /* ---------- upuszczanie z biblioteki / z dysku ---------- */
  _bindDrop() {
    const sc = this.scroll;
    sc.addEventListener('dragover', (e) => {
      const types = [...(e.dataTransfer?.types || [])];
      if (!types.some((t) => t.startsWith('application/x-filmleaf') || t === 'Files')) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      const t = this._timeAt(e.clientX);
      this.dropline.style.display = 'block';
      this.dropline.style.transform = `translateX(${HEAD_W + t * store.ui.pxPerSec}px)`;
      this.rows.querySelectorAll('.tl-row.drop-hover').forEach((r) => r.classList.remove('drop-hover'));
      document.elementFromPoint(e.clientX, e.clientY)?.closest('.tl-row')?.classList.add('drop-hover');
    });
    const clear = () => {
      this.dropline.style.display = 'none';
      this.rows.querySelectorAll('.tl-row.drop-hover').forEach((r) => r.classList.remove('drop-hover'));
    };
    sc.addEventListener('dragleave', (e) => { if (!sc.contains(e.relatedTarget)) clear(); });
    sc.addEventListener('drop', async (e) => {
      e.preventDefault();
      clear();
      const t = this._timeAt(e.clientX);
      const row = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tl-row');
      const target = row?.dataset.newtrack ? 'new' : row?.dataset.track || null;
      const dt = e.dataTransfer;
      const mid = dt.getData('application/x-filmleaf-media');
      const txt = dt.getData('application/x-filmleaf-text');
      const stk = dt.getData('application/x-filmleaf-sticker');
      if (mid) this.actions.addMedia(mid, t, target);
      else if (txt) this.actions.addText(txt, t, target);
      else if (stk) this.actions.addSticker(stk, t, target);
      else if (dt.files?.length) this.actions.importAndAdd([...dt.files], t, target);
    });
  }

  /* ---------- menu kontekstowe ---------- */
  _openMenu(e, c) {
    this._closeMenu();
    const a = this.actions;
    const item = (label, fn, dis) => h('button', { class: 'ctx-item', disabled: dis, onclick: () => { this._closeMenu(); fn(); } }, label);
    const m = store.project.media[c.mediaId];
    const menu = h('div', { class: 'ctx-menu', style: { left: e.clientX + 'px', top: e.clientY + 'px' } },
      item('Podziel w miejscu głowicy', () => a.split()),
      item('Duplikuj', () => a.duplicate()),
      item('Kopiuj', () => a.copy()),
      item('Wklej w miejscu głowicy', () => a.paste(), !a.canPaste()),
      c.type === 'video' && m?.hasAudio && !c.muted ? item('Odłącz dźwięk (edytuj osobno)', () => a.detachAudio()) : null,
      c.type === 'video' && a.linkedAudio(c) ? item('Przywróć dźwięk do filmu', () => a.restoreAudio(c)) : null,
      c.type === 'audio' && c.fromClip && store.clip(c.fromClip) ? item('Przywróć dźwięk do filmu', () => a.restoreAudio(store.clip(c.fromClip))) : null,
      (c.type === 'video' || c.type === 'audio') && m?.hasAudio ? item('Napisy automatyczne z klipu', () => a.autoCaptions(c.id)) : null,
      c.type !== 'audio' ? item(c.kf?.length ? 'Klatka kluczowa (dodaj / usuń)  K' : 'Dodaj klatkę kluczową  K', () => a.toggleKeyframe()) : null,
      c.type !== 'text' && c.type !== 'audio' ? item('Zatrzymaj klatkę (3 s)', () => a.freezeFrame(), c.type !== 'video') : null,
      item('Przejdź do początku klipu', () => this.player.seek(c.start)),
      h('div', { class: 'ctx-sep' }),
      item('Usuń', () => a.deleteSelected()),
      item('Usuń i zamknij lukę', () => a.deleteSelected(true)),
    );
    document.body.append(menu);
    const r = menu.getBoundingClientRect();
    if (r.bottom > innerHeight) menu.style.top = innerHeight - r.height - 8 + 'px';
    if (r.right > innerWidth) menu.style.left = innerWidth - r.width - 8 + 'px';
    this.contextMenu = menu;
  }
  _closeMenu() { this.contextMenu?.remove(); this.contextMenu = null; }
}
