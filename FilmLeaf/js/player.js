// FilmLeaf — silnik podglądu: synchronizacja <video>/<audio>, Web Audio, rysowanie, edycja na podglądzie
import { store } from './store.js';
import { computeLayers, drawFrame, hitBox } from './render.js';
import { clipEnd, fadeGain, transformAt, setTransformAt } from './model.js';
import * as media from './media.js';
import { clamp } from './util.js';
import { buildAfx, afxSig } from './audiofx.js';

const HANDLE = 9; // px (CSS) — uchwyty na podglądzie

export class Player {
  constructor(canvas, wrap) {
    this.canvas = canvas;
    this.wrap = wrap;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this._auto = 1;      // automatyczne obniżenie rozdzielczości podglądu, gdy komputer nie nadąża
    this._perf = 0;
    this._perfN = 0;
    this.playing = false;
    this.dirty = true;
    this._dirtySince = 0;
    this.els = new Map();
    this.audioCtx = null;
    this.master = null;
    this.boxes = [];
    this._layers = [];
    this._startWall = 0;
    this._startTime = 0;
    this.drag = null;
    this.guides = null;
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
    this._bindPointer();
    store.on((what) => {
      if (what === 'project' || what === 'select' || what === 'media' || what === 'transform') { this.sync(true); this.invalidate(); }
      if (what === 'settings') { this.resize(); }
    });
    new ResizeObserver(() => this.resize()).observe(wrap);
  }

  invalidate() { if (!this.dirty) this._dirtySince = performance.now(); this.dirty = true; }

  /* ---------- rozmiar podglądu ---------- */
  resize() {
    const s = store.project?.settings;
    if (!s) return;
    const r = this.wrap.getBoundingClientRect();
    const availW = Math.max(50, r.width - 16), availH = Math.max(50, r.height - 16);
    const ar = s.width / s.height;
    let cw = availW, ch = availW / ar;
    if (ch > availH) { ch = availH; cw = availH * ar; }
    this.canvas.style.width = Math.round(cw) + 'px';
    this.canvas.style.height = Math.round(ch) + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1) * (store.ui.previewQuality || 1) * this._auto;
    const iw = Math.max(2, Math.min(s.width, Math.round(cw * dpr)));
    const ih = Math.max(2, Math.round(iw / ar));
    if (this.canvas.width !== iw || this.canvas.height !== ih) { this.canvas.width = iw; this.canvas.height = ih; }
    this.invalidate();
  }

  /* ---------- odtwarzanie ---------- */
  ensureAudio() {
    if (!this.audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.audioCtx = new AC({ latencyHint: 'interactive' });
        this.master = this.audioCtx.createGain();
        this.master.connect(this.audioCtx.destination);
        for (const r of this.els.values()) this._connect(r);
      }
    }
    if (this.audioCtx?.state === 'suspended') this.audioCtx.resume();
  }

  play() {
    if (this.playing) return;
    const d = store.duration();
    if (d <= 0) return;
    if (store.time >= d - 0.02) store.setTime(0, 'player');
    this.ensureAudio();
    this.playing = true;
    this._startWall = performance.now();
    this._startTime = store.time;
    this.sync(true);
    store.emit('play');
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    for (const r of this.els.values()) r.el.pause();
    if (this._auto < 1) { this._auto = 1; this.resize(); } // zatrzymana klatka zawsze w pełnej jakości
    this._perfN = 0;
    this.sync(true);
    this.invalidate();
    store.emit('play');
  }

  toggle() { this.playing ? this.pause() : this.play(); }

  seek(t) {
    const d = store.duration();
    t = clamp(t, 0, Math.max(d, 0));
    store.setTime(t, 'player');
    if (this.playing) { this._startWall = performance.now(); this._startTime = t; }
    this.sync(true);
    this.invalidate();
  }

  step(frames) {
    const fps = store.project.settings.fps || 30;
    this.pause();
    this.seek(Math.round(store.time * fps + frames) / fps);
  }

  _loop() {
    requestAnimationFrame(this._loop);
    if (!store.project) return;
    if (this.playing) {
      const now = performance.now();
      let t = this._startTime + (now - this._startWall) / 1000;
      // zegar podąża za odtwarzanym filmem: bez przeskoków obrazu, a przy doczytywaniu — czeka
      const clk = this._mediaClock();
      if (clk?.stalled) this._stallSince ||= now; else this._stallSince = 0;
      if (clk && !(clk.stalled && now - this._stallSince > 1500)) { // po 1,5 s doczytywania — nie czekaj dłużej
        if (clk.stalled) { t = store.time; this._startTime = t; this._startWall = now; }
        else {
          const diff = clk.t - t;
          if (Math.abs(diff) > 0.5) { t = clk.t; this._startTime = t; this._startWall = now; }
          else if (Math.abs(diff) > 0.004) { const adj = diff * 0.1; this._startTime += adj; t += adj; }
        }
      }
      const d = store.duration();
      if (t >= d) {
        store.setTime(d, 'play');
        this.pause();
        return;
      }
      store.setTime(t, 'play');
      this.sync(false);
      this.render();
    } else if (this.dirty) {
      const waiting = this._anySeeking() && performance.now() - this._dirtySince < 350;
      if (!waiting) { this.dirty = false; this.render(); }
    }
  }

  /** Czas osi wg głównego odtwarzanego klipu wideo (albo audio, gdy nie ma wideo) */
  _mediaClock() {
    let best = null;
    const consider = (c, r, main) => {
      if (!r || r.el.paused) return;
      const score = (main ? 0 : 10) + c.start * 1e-6;
      if (!best || score < best.score) best = { c, r, score };
    };
    for (const L of this._layers) {
      if (L.clip.type !== 'video') continue;
      consider(L.clip, this.els.get(L.clip.id), store.track(L.clip.trackId)?.main);
    }
    if (!best) {
      for (const [id, r] of this.els) {
        if (r.g <= 0) continue;
        const c = store.clip(id);
        if (c && c.type === 'audio') consider(c, r, false);
      }
    }
    if (!best) return null;
    const el = best.r.el;
    // krótkie spadki readyState do 2 obsługuje łagodna korekta zegara; zatrzymujemy się tylko przy braku klatki
    const nearEnd = el.ended || el.currentTime > (el.duration || Infinity) - 0.2;
    if (el.seeking || (el.readyState < 2 && !nearEnd)) return { stalled: true };
    return { t: best.c.start + (el.currentTime - best.c.in) / (best.c.speed || 1) };
  }

  _anySeeking() {
    for (const L of this._layers) {
      if (L.clip.type !== 'video') continue;
      const r = this.els.get(L.clip.id);
      if (r && (r.el.seeking || r.el.readyState < 2)) return true;
    }
    return false;
  }

  /* ---------- elementy mediów ---------- */
  _getEl(c) {
    let r = this.els.get(c.id);
    if (r && r.mediaId === c.mediaId) return r;
    if (r) this._release(c.id);
    const url = media.getUrl(c.mediaId);
    if (!url) return null;
    const el = document.createElement(c.type === 'audio' ? 'audio' : 'video');
    el.preload = 'auto';
    el.playsInline = true;
    el.preservesPitch = false; // spójnie z eksportem (zmiana prędkości zmienia ton)
    el.src = url;
    el.addEventListener('seeked', () => this.invalidate());
    el.addEventListener('loadeddata', () => this.invalidate());
    el.disableRemotePlayback = true;
    r = { el, mediaId: c.mediaId, gain: null, node: null, fx: null, fxSig: '', lastUsed: performance.now(), g: -1 };
    if (this.audioCtx) this._connect(r);
    this.els.set(c.id, r);
    return r;
  }

  _connect(r) {
    if (r.node || !this.audioCtx) return;
    try {
      r.node = this.audioCtx.createMediaElementSource(r.el);
      r.gain = this.audioCtx.createGain();
      r.gain.gain.value = 0;
      r.node.connect(r.gain).connect(this.master);
      r.el.volume = 1;
      r.fxSig = '';
    } catch (e) { console.warn(e); }
  }

  /** Podłącza łańcuch efektów dźwięku klipu (przebudowa tylko po zmianie ustawień) */
  _applyFx(r, c) {
    if (!r.node || !this.audioCtx) return;
    const sig = afxSig(c.afx);
    if (sig === r.fxSig) return;
    try {
      r.node.disconnect();
      r.fx?.dispose();
      r.fx = null;
      if (sig) {
        r.fx = buildAfx(this.audioCtx, c.afx, this.audioCtx.currentTime);
        r.node.connect(r.fx.input);
        r.fx.output.connect(r.gain);
      } else r.node.connect(r.gain);
      r.fxSig = sig;
    } catch (e) { console.warn('Efekty dźwięku:', e); }
  }

  _setGain(r, g) {
    if (Math.abs(r.g - g) < 0.001) return;
    r.g = g;
    if (r.gain) r.gain.gain.setTargetAtTime(g, this.audioCtx.currentTime, 0.015);
    else r.el.volume = clamp(g, 0, 1);
  }

  _release(id) {
    const r = this.els.get(id);
    if (!r) return;
    try { r.el.pause(); } catch {}
    try { r.node?.disconnect(); r.gain?.disconnect(); r.fx?.dispose(); } catch {}
    r.el.removeAttribute('src');
    try { r.el.load(); } catch {}
    this.els.delete(id);
  }

  releaseAll() { for (const id of [...this.els.keys()]) this._release(id); }

  /** Ustawia stan wszystkich elementów <video>/<audio> zgodnie z osią czasu */
  sync(force) {
    const p = store.project;
    if (!p) return;
    const t = store.time;
    const layers = computeLayers(p, t);
    this._layers = layers;
    const want = new Map();
    for (const L of layers) if (L.clip.type === 'video') want.set(L.clip.id, { c: L.clip, visible: true });
    for (const c of p.clips) {
      if (c.type !== 'video' && c.type !== 'audio') continue;
      const m = p.media[c.mediaId];
      if (!m || m.missing) continue;
      const inRange = t >= c.start && t < clipEnd(c);
      if (inRange && !want.has(c.id)) want.set(c.id, { c, visible: false });
      else if (this.playing && !want.has(c.id) && c.start > t && c.start - t < 2.5) want.set(c.id, { c, visible: false, preload: true });
      const w = want.get(c.id);
      if (w) {
        const tr = store.track(c.trackId);
        w.audible = inRange && !w.preload && !c.muted && !(tr && tr.muted) && m.hasAudio !== false;
      }
    }
    const now = performance.now();
    for (const [, w] of want) {
      const c = w.c;
      const m = p.media[c.mediaId];
      const r = this._getEl(c);
      if (!r) continue;
      r.lastUsed = now;
      const el = r.el;
      const rate = clamp(c.speed || 1, 0.0625, 16);
      if (Math.abs(el.playbackRate - rate) > 1e-3) el.playbackRate = rate;
      const raw = c.in + (t - c.start) * (c.speed || 1);
      const mdur = m.duration || Infinity;
      const src = w.preload ? c.in : clamp(raw, 0, Math.max(0, mdur - 0.02));
      const frozen = raw < 0 || raw > mdur - 0.03;
      const shouldPlay = this.playing && !w.preload && !frozen && (w.visible || (t >= c.start && t < clipEnd(c)));
      if (shouldPlay) {
        if (el.paused) {
          if (Math.abs(el.currentTime - src) > 0.04) el.currentTime = src;
          el.play().catch(() => {});
        } else if (Math.abs(el.currentTime - src) > 0.3) {
          el.currentTime = src;
        }
      } else {
        if (!el.paused) el.pause();
        if ((force || !this.playing || w.visible || w.preload) && Math.abs(el.currentTime - src) > 0.015 && !(w.preload && el.seeking)) {
          el.currentTime = src;
        }
      }
      const g = w.audible ? (c.volume ?? 1) * fadeGain(c, t - c.start) : 0;
      if (this.audioCtx && !r.node) this._connect(r);
      this._applyFx(r, c);
      this._setGain(r, g);
    }
    for (const [id, r] of this.els) {
      if (want.has(id)) continue;
      if (!r.el.paused) r.el.pause();
      this._setGain(r, 0);
      if (now - r.lastUsed > 5000) this._release(id);
    }
  }

  _sourceFor(L) {
    const c = L.clip;
    if (c.type === 'video') {
      const r = this.els.get(c.id) || this._getEl(c);
      if (!r || r.el.readyState < 2) return null;
      return r.el;
    }
    if (c.type === 'image') return media.getBitmap(c.mediaId, () => this.invalidate());
    return null;
  }

  /* ---------- rysowanie ---------- */
  render() {
    const p = store.project;
    if (!p) return;
    const layers = this.playing ? this._layers : computeLayers(p, store.time);
    this._layers = layers;
    const W = this.canvas.width, H = this.canvas.height;
    const t0 = performance.now();
    this.boxes = drawFrame(this.ctx, W, H, p, layers, (L) => this._sourceFor(L));
    if (this.playing) this._adapt(performance.now() - t0);
    else this._drawSelection();
  }

  /** Gdy rysowanie klatki trwa za długo, obniż rozdzielczość podglądu (eksport bez zmian) */
  _adapt(ms) {
    this._perf = this._perfN ? this._perf * 0.9 + ms * 0.1 : ms;
    if (++this._perfN < 24) return;
    if (this._perf > 14 && this._auto > 0.5) { this._auto = Math.max(0.5, this._auto - 0.25); this._perfN = 0; this.resize(); }
  }

  _cssScale() { return this.canvas.width / (this.canvas.getBoundingClientRect().width || 1); }

  _drawSelection() {
    const b = this.boxes.find((x) => x.id === store.selectedId);
    const ctx = this.ctx;
    const k = this._cssScale();
    if (this.guides) {
      ctx.save();
      ctx.strokeStyle = '#ff3fa4';
      ctx.lineWidth = 1 * k;
      ctx.setLineDash([6 * k, 4 * k]);
      if (this.guides.v) { ctx.beginPath(); ctx.moveTo(this.canvas.width / 2, 0); ctx.lineTo(this.canvas.width / 2, this.canvas.height); ctx.stroke(); }
      if (this.guides.h) { ctx.beginPath(); ctx.moveTo(0, this.canvas.height / 2); ctx.lineTo(this.canvas.width, this.canvas.height / 2); ctx.stroke(); }
      ctx.restore();
    }
    if (!b) return;
    ctx.save();
    ctx.translate(b.cx, b.cy);
    ctx.rotate(b.rot);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5 * k;
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 3 * k;
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#18c29c';
    const hs = HANDLE * k;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.arc((x * b.w) / 2, (y * b.h) / 2, hs / 2, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    // uchwyt obrotu
    const ry = -b.h / 2 - 22 * k;
    ctx.beginPath(); ctx.moveTo(0, -b.h / 2); ctx.lineTo(0, ry); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, ry, hs / 2 + 1 * k, 0, Math.PI * 2); ctx.fillStyle = '#18c29c'; ctx.fill();
    ctx.restore();
  }

  /** Klatka w pełnej rozdzielczości projektu (do „Zapisz klatkę”) */
  async snapshot() {
    const p = store.project;
    const c = document.createElement('canvas');
    c.width = p.settings.width; c.height = p.settings.height;
    const layers = computeLayers(p, store.time);
    for (const L of layers) if (L.clip.type === 'image') await media.getBitmapAsync(L.clip.mediaId);
    drawFrame(c.getContext('2d'), c.width, c.height, p, layers, (L) => this._sourceFor(L));
    return new Promise((res) => c.toBlob(res, 'image/png'));
  }

  /* ---------- edycja bezpośrednio na podglądzie ---------- */
  _toCanvas(e) {
    const r = this.canvas.getBoundingClientRect();
    return [(e.clientX - r.left) * (this.canvas.width / r.width), (e.clientY - r.top) * (this.canvas.height / r.height)];
  }

  _handleAt(b, x, y) {
    const k = this._cssScale();
    const dx = x - b.cx, dy = y - b.cy;
    const cos = Math.cos(-b.rot), sin = Math.sin(-b.rot);
    const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
    const r = (HANDLE + 5) * k;
    if (Math.hypot(lx, ly - (-b.h / 2 - 22 * k)) < r) return 'rotate';
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      if (Math.hypot(lx - (sx * b.w) / 2, ly - (sy * b.h) / 2) < r) return 'scale';
    }
    return null;
  }

  _bindPointer() {
    const cv = this.canvas;
    cv.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !store.project) return;
      if (this.playing) this.pause();
      const [x, y] = this._toCanvas(e);
      const sel = this.boxes.find((b) => b.id === store.selectedId);
      let mode = sel ? this._handleAt(sel, x, y) : null;
      let box = mode ? sel : null;
      if (!box) {
        for (let i = this.boxes.length - 1; i >= 0; i--) if (hitBox(this.boxes[i], x, y)) { box = this.boxes[i]; break; }
        mode = box ? 'move' : null;
      }
      if (!box) { store.select(null); return; }
      const clip = store.clip(box.id);
      const tr = clip && store.track(clip.trackId);
      if (!clip || (tr && tr.locked)) { store.select(box.id); return; }
      store.select(box.id);
      cv.setPointerCapture(e.pointerId);
      this.drag = {
        mode, id: box.id, x0: x, y0: y, box: { ...box },
        tf: { ...transformAt(clip, store.time - clip.start) },
        d0: Math.hypot(x - box.cx, y - box.cy) || 1,
        a0: Math.atan2(y - box.cy, x - box.cx),
        started: false,
      };
    });
    cv.addEventListener('pointermove', (e) => {
      const [x, y] = this._toCanvas(e);
      if (!this.drag) {
        const sel = this.boxes.find((b) => b.id === store.selectedId);
        const hd = sel && this._handleAt(sel, x, y);
        cv.style.cursor = hd === 'rotate' ? 'grab' : hd === 'scale' ? 'nwse-resize' : this.boxes.some((b) => hitBox(b, x, y)) ? 'move' : 'default';
        return;
      }
      const d = this.drag;
      const clip = store.clip(d.id);
      if (!clip) return;
      if (!d.started) {
        if (Math.hypot(x - d.x0, y - d.y0) < 3 * this._cssScale()) return;
        d.started = true;
        store.checkpoint('pv:' + d.id + ':' + d.mode + ':' + Date.now());
      }
      const W = this.canvas.width, H = this.canvas.height;
      const lt = store.time - clip.start;
      this.guides = null;
      if (d.mode === 'move') {
        let nx = d.tf.x + (x - d.x0) / W;
        let ny = d.tf.y + (y - d.y0) / H;
        const snapPx = 8 * this._cssScale();
        const g = {};
        if (Math.abs(nx * W) < snapPx) { nx = 0; g.v = true; }
        if (Math.abs(ny * H) < snapPx) { ny = 0; g.h = true; }
        this.guides = g.v || g.h ? g : null;
        setTransformAt(clip, lt, { x: nx, y: ny });
      } else if (d.mode === 'scale') {
        const dist = Math.hypot(x - d.box.cx, y - d.box.cy);
        setTransformAt(clip, lt, { scale: clamp(d.tf.scale * (dist / d.d0), 0.05, 20) });
      } else if (d.mode === 'rotate') {
        const a = Math.atan2(y - d.box.cy, x - d.box.cx);
        let deg = d.tf.rotation + ((a - d.a0) * 180) / Math.PI;
        deg = ((deg + 540) % 360) - 180;
        for (const s of [-180, -90, 0, 90, 180]) if (Math.abs(deg - s) < 4) deg = s;
        setTransformAt(clip, lt, { rotation: Math.round(deg * 10) / 10 });
      }
      this.invalidate();
      store.emit('transform');
    });
    const end = () => {
      if (!this.drag) return;
      const started = this.drag.started;
      this.drag = null;
      this.guides = null;
      if (started) store.changed('preview');
      this.invalidate();
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', (e) => {
      const c = store.selected;
      if (!c || c.type === 'audio' || this.playing) return;
      e.preventDefault();
      store.checkpoint('wheel:' + c.id);
      const lt = store.time - c.start;
      setTransformAt(c, lt, { scale: clamp(transformAt(c, lt).scale * (e.deltaY < 0 ? 1.06 : 1 / 1.06), 0.05, 20) });
      this.invalidate();
      store.emit('transform');
      clearTimeout(this._wheelT);
      this._wheelT = setTimeout(() => store.changed('preview'), 300);
    }, { passive: false });
  }
}
