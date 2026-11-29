// ActoMind – IndexedDB wrapper (scripts, progress, sessions, rehearsals, recordings, audio exports, TTS cache, meta).
// 🦉 Sowie Fiszki: one database per account ('actomind:<user id>', AM_UID from actomind-cloud.js) and a
// change hook (globalThis.AMCloud.changed) for the stores that are saved on the account. The hook-free
// `dbRaw` is used by actomind-cloud.js to apply changes downloaded from the account (no echo upload).

const DB_VERSION = 1;
let dbPromise = null;

export const STORES = {
  scripts: { keyPath: 'id' },
  progress: { keyPath: 'id' },
  sessions: { keyPath: 'id', indexes: ['scriptId'] },
  rehearsals: { keyPath: 'id', indexes: ['scriptId'] },
  recordings: { keyPath: 'id', indexes: ['scriptId'] },
  audioExports: { keyPath: 'id', indexes: ['scriptId'] },
  tts: { keyPath: 'key' },
  meta: { keyPath: 'key' },
};

/** Database name – separate for every Sowie Fiszki account. */
export function dbName() {
  const id = globalThis.AM_UID;
  return id ? 'actomind:' + id : 'actomind';
}

export function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('IndexedDB not available'));
    const req = indexedDB.open(dbName(), DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, def] of Object.entries(STORES)) {
        if (db.objectStoreNames.contains(name)) continue;
        const os = db.createObjectStore(name, { keyPath: def.keyPath });
        for (const ix of def.indexes || []) os.createIndex(ix, ix);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('IndexedDB blocked – close other ActoMind tabs'));
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(store, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const os = t.objectStore(store);
    let result;
    Promise.resolve(fn(os)).then((r) => { result = r; }, reject);
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transaction aborted'));
  });
}

/** Plain IndexedDB access without the account hook. */
export const dbRaw = {
  get: (store, key) => tx(store, 'readonly', (os) => promisify(os.get(key))),
  put: (store, value) => tx(store, 'readwrite', (os) => promisify(os.put(value))),
  delete: (store, key) => tx(store, 'readwrite', (os) => promisify(os.delete(key))),
  all: (store) => tx(store, 'readonly', (os) => promisify(os.getAll())),
  keys: (store) => tx(store, 'readonly', (os) => promisify(os.getAllKeys())),
  clear: (store) => tx(store, 'readwrite', (os) => promisify(os.clear())),
  count: (store) => tx(store, 'readonly', (os) => promisify(os.count())),
  byIndex: (store, index, value) => tx(store, 'readonly', (os) => promisify(os.index(index).getAll(value))),
  async putMany(store, values) {
    return tx(store, 'readwrite', (os) => Promise.all(values.map((v) => promisify(os.put(v)))));
  },
  async deleteMany(store, keys) {
    return tx(store, 'readwrite', (os) => Promise.all(keys.map((k) => promisify(os.delete(k)))));
  },
};

// ---- account hook (actomind-cloud.js): which records changed locally
const synced = (store) => { try { return !!globalThis.AMCloud?.syncs?.(store); } catch { return false; } };
function changed(store, keys) {
  if (!keys.length || !synced(store)) return;
  try { globalThis.AMCloud.changed(store, keys); } catch (e) { console.warn('ActoMind sync hook', e); }
}
const keyOf = (store, value) => value?.[STORES[store].keyPath];

export const db = {
  get: dbRaw.get,
  all: dbRaw.all,
  keys: dbRaw.keys,
  count: dbRaw.count,
  byIndex: dbRaw.byIndex,
  async put(store, value) {
    const r = await dbRaw.put(store, value);
    changed(store, [keyOf(store, value)]);
    return r;
  },
  async delete(store, key) {
    const r = await dbRaw.delete(store, key);
    changed(store, [key]);
    return r;
  },
  async clear(store) {
    const keys = synced(store) ? await dbRaw.keys(store) : [];
    const r = await dbRaw.clear(store);
    changed(store, keys);
    return r;
  },
  async deleteByIndex(store, index, value) {
    const items = await dbRaw.byIndex(store, index, value);
    const key = STORES[store].keyPath;
    const keys = items.map((it) => it[key]);
    await dbRaw.deleteMany(store, keys);
    changed(store, keys);
    return items.length;
  },
  async putMany(store, values) {
    const r = await dbRaw.putMany(store, values);
    changed(store, values.map((v) => keyOf(store, v)));
    return r;
  },
};

/** Estimate of storage usage (if supported). */
export async function storageEstimate() {
  try {
    if (navigator.storage?.estimate) return await navigator.storage.estimate();
  } catch { /* ignore */ }
  return null;
}

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) return await navigator.storage.persist();
    return true;
  } catch { return false; }
}
