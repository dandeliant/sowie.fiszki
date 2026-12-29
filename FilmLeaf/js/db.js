// FilmLeaf — trwały zapis w IndexedDB (projekty + pliki multimedialne). Nic nie trafia na serwer.

const DB_NAME = 'filmleaf';
const DB_VER = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transakcja przerwana'));
  }));
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const db = {
  async saveProject(p) {
    const rec = { id: p.id, name: p.name, updatedAt: Date.now(), data: p };
    return tx('projects', 'readwrite', (s) => reqP(s.put(rec)));
  },
  async loadProject(id) {
    const rec = await tx('projects', 'readonly', (s) => reqP(s.get(id)));
    return rec ? rec.data : null;
  },
  async listProjects() {
    const all = await tx('projects', 'readonly', (s) => reqP(s.getAll()));
    return (all || [])
      .map((r) => ({
        id: r.id, name: r.name, updatedAt: r.updatedAt,
        aspect: r.data?.settings?.aspect, clips: r.data?.clips?.length || 0,
        thumb: Object.values(r.data?.media || {}).find((m) => m.thumbs?.length)?.thumbs?.[0] || null,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async deleteProject(id) {
    const p = await this.loadProject(id);
    if (p) for (const mid of Object.keys(p.media || {})) await this.deleteBlob(mid).catch(() => {});
    return tx('projects', 'readwrite', (s) => reqP(s.delete(id)));
  },
  putBlob(id, blob) { return tx('blobs', 'readwrite', (s) => reqP(s.put(blob, id))); },
  getBlob(id) { return tx('blobs', 'readonly', (s) => reqP(s.get(id))); },
  deleteBlob(id) { return tx('blobs', 'readwrite', (s) => reqP(s.delete(id))); },
  async estimate() {
    try { return await navigator.storage.estimate(); } catch { return null; }
  },
  async persist() {
    try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch {}
    return false;
  },
};
