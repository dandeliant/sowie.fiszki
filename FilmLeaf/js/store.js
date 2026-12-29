// FilmLeaf — stan aplikacji, historia (cofnij/ponów), zdarzenia, autozapis
import { debounce } from './util.js';
import { db } from './db.js';
import { normalizeAll, pruneEmptyTracks, clipEnd } from './model.js';

const listeners = new Set();
const HISTORY_MAX = 120;

export const store = {
  project: null,
  selectedId: null,
  time: 0,
  ui: {
    pxPerSec: 60,
    snap: true,
    magnet: true,
    previewQuality: 1,
  },
  undoStack: [],
  redoStack: [],
  _lastKey: null,
  _lastTime: 0,
  saveState: 'saved',

  /** Subskrypcja zmian. what: 'project' | 'select' | 'time' | 'media' | 'history' | 'save' */
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  emit(what, src) { for (const fn of listeners) { try { fn(what, src); } catch (e) { console.error(e); } } },

  get selected() { return this.project?.clips.find((c) => c.id === this.selectedId) || null; },
  clip(id) { return this.project.clips.find((c) => c.id === id) || null; },
  track(id) { return this.project.tracks.find((t) => t.id === id) || null; },

  select(id) {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.emit('select');
  },

  setTime(t, src) {
    this.time = Math.max(0, t);
    this.emit('time', src);
  },

  /* ---------- Historia ---------- */
  _snap() {
    const p = this.project;
    return JSON.stringify({ settings: p.settings, tracks: p.tracks, clips: p.clips, name: p.name });
  },
  _restore(s) {
    const o = JSON.parse(s);
    Object.assign(this.project, o);
    if (this.selectedId && !this.clip(this.selectedId)) this.selectedId = null;
  },
  /** Zapisuje punkt cofania. Ten sam key w krótkim odstępie = jedna operacja (np. przeciąganie suwaka). */
  checkpoint(key = null) {
    const now = Date.now();
    if (key && key === this._lastKey && now - this._lastTime < 1200) { this._lastTime = now; return; }
    this.undoStack.push(this._snap());
    if (this.undoStack.length > HISTORY_MAX) this.undoStack.shift();
    this.redoStack = [];
    this._lastKey = key;
    this._lastTime = now;
    this.emit('history');
  },
  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this._snap());
    this._restore(this.undoStack.pop());
    this._lastKey = null;
    this.changed('undo');
    this.emit('history');
    return true;
  },
  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this._snap());
    this._restore(this.redoStack.pop());
    this._lastKey = null;
    this.changed('redo');
    this.emit('history');
    return true;
  },
  clearHistory() { this.undoStack = []; this.redoStack = []; this._lastKey = null; this.emit('history'); },

  /** Wykonuje zmianę z punktem cofania, porządkuje ścieżki i powiadamia widoki */
  mutate(key, fn, { src, normalize = true } = {}) {
    this.checkpoint(key);
    fn(this.project);
    if (normalize) this.tidy();
    this.changed(src);
  },
  tidy() {
    normalizeAll(this.project, this.ui.magnet);
    pruneEmptyTracks(this.project);
  },
  changed(src) {
    this.project.updatedAt = Date.now();
    this.emit('project', src);
    this.scheduleSave();
  },

  /* ---------- Autozapis ---------- */
  scheduleSave() {
    this.saveState = 'dirty';
    this.emit('save');
    this._save();
  },
  _save: debounce(async function () {
    const self = store;
    if (!self.project) return;
    self.saveState = 'saving';
    self.emit('save');
    try {
      await db.saveProject(self.project);
      localStorage.setItem('filmleaf:last', self.project.id);
      self.saveState = 'saved';
    } catch (e) {
      console.error(e);
      self.saveState = 'error';
    }
    self.emit('save');
  }, 700),
  async saveNow() { this._save.flush(); },

  duration() {
    let d = 0;
    for (const c of this.project.clips) d = Math.max(d, clipEnd(c));
    return d;
  },
};
