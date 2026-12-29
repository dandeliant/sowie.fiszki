// 🔎 Słownik — silnik w osobnym wątku: data.js (5 MB) i indeks haseł nie zatrzymują strony, także na telefonie.
// Wiadomości: { id, fn, args } → { id, r } albo { id, err }; pierwsze: { load: 1 } (same pliki) i { init: opts } → { ready: { en: {...} } }.
/* global importScripts, SfDict, BOOKS */
'use strict';
let api = null;
self.onmessage = e => {
  const m = e.data || {};
  try {
    if (m.load) { importScripts('/data.js', '/data-wyd.js', '/slownik-emoji.js', '/slownik-core.js', '/distractors.js'); return; }
    if (m.init) {
      if (!self.SfDict) importScripts('/data.js', '/data-wyd.js', '/slownik-emoji.js', '/slownik-core.js', '/distractors.js');
      const o = m.init; o.emoji = self.SF_DICT_EMOJI; o.wrongs = self.generateDistractors;
      api = SfDict.engine(BOOKS, o);
      self.postMessage({ ready: api.stats(m.lang || 'en') });
      return;
    }
    self.postMessage({ id: m.id, r: api[m.fn].apply(api, m.args || []) });
  } catch (x) { self.postMessage({ id: m.id, err: String(x && x.message || x), init: !!m.init }); }
};
