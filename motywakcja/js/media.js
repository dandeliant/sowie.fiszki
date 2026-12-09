/* =========================================================================
   media.js — przechowywanie zdjęć (tablica inspiracji) w IndexedDB.
   localStorage ma limit ok. 5 MB, dlatego obrazy trzymamy osobno.
   Kopia zapasowa JSON zawiera zdjęcia (snapshot) i odtwarza je przy imporcie.
   Gdy IndexedDB jest niedostępne (np. tryb prywatny), zdjęcia żyją tylko
   do zamknięcia karty — interfejs informuje o tym użytkownika.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});

  const DB_NAME = (global.ORGANIZER_STORAGE_KEY || 'organizer') + '-media';
  const STORE = 'images';
  const cache = new Map();
  let db = null;
  let persistent = false;
  const listeners = [];

  function open() {
    return new Promise((resolve) => {
      if (!global.indexedDB) { resolve(null); return; }
      let req;
      try { req = global.indexedDB.open(DB_NAME, 1); } catch (e) { resolve(null); return; }
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }
  const ready = open().then((d) => {
    db = d;
    persistent = !!d;
    if (!d) return;
    return new Promise((resolve) => {
      try {
        const tx = d.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => { (req.result || []).forEach((r) => cache.set(r.id, r.dataUrl)); resolve(); };
        req.onerror = () => resolve();
      } catch (e) { resolve(); }
    });
  }).then(() => listeners.forEach((fn) => fn()));

  function write(op, value) {
    if (!db) return Promise.resolve();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        if (op === 'put') tx.objectStore(STORE).put(value); else tx.objectStore(STORE).delete(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (e) { resolve(); }
    });
  }
  function put(id, dataUrl) { cache.set(id, dataUrl); return write('put', { id, dataUrl }); }
  function remove(id) { cache.delete(id); return write('delete', id); }
  function get(id) { return cache.get(id) || ''; }
  function snapshot() { const o = {}; cache.forEach((v, k) => { o[k] = v; }); return o; }
  function importSnapshot(obj) {
    Object.keys(obj || {}).forEach((k) => { if (/^data:image\/(jpeg|png|webp|gif);base64,/.test(String(obj[k]))) put(k, obj[k]); });
  }
  function onReady(fn) { listeners.push(fn); }

  /** Zmniejsza zdjęcie do maks. 800 px szerokości i zapisuje jako JPEG. */
  function compress(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('Wybrany plik nie jest obrazem.')); return; }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Nie udało się odczytać pliku.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Nie udało się wczytać obrazu.'));
        img.onload = () => {
          const scale = Math.min(1, 800 / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  Org.Media = { ready, put, remove, get, snapshot, importSnapshot, compress, onReady, isPersistent: () => persistent };
})(typeof window !== 'undefined' ? window : globalThis);
