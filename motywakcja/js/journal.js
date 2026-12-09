/* =========================================================================
   journal.js — dziennik refleksji: nastrój, wersje w innych językach
   (wpisywane ręcznie), eksport TXT i HTML do druku.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store;

  const MOODS = [
    { value: 1, label: 'Ciężko' },
    { value: 2, label: 'Nie najlepiej' },
    { value: 3, label: 'W porządku' },
    { value: 4, label: 'Dobrze' },
    { value: 5, label: 'Świetnie' }
  ];
  const TRANSLATION_LANGS = ['en', 'de', 'fr', 'ru', 'es'];

  function normalizeEntry(e) {
    e = e && typeof e === 'object' ? e : {};
    const tr = {};
    if (e.translations && typeof e.translations === 'object') {
      TRANSLATION_LANGS.forEach((l) => { const v = String(e.translations[l] || '').trim(); if (v) tr[l] = v.slice(0, 50000); });
    }
    const mood = Number(e.mood);
    return {
      id: String(e.id || U.uid('jr')).slice(0, 80),
      date: Number(e.date) > 0 ? Number(e.date) : (typeof e.date === 'string' && !isNaN(Date.parse(e.date)) ? Date.parse(e.date) : Date.now()),
      content: String(e.content || '').slice(0, 100000),
      mood: mood >= 1 && mood <= 5 ? mood : null,
      translations: tr,
      editedAt: Number(e.editedAt) > 0 ? Number(e.editedAt) : null
    };
  }
  S.registerSection({
    key: 'journal',
    defaults: () => [],
    normalize: (raw) => (Array.isArray(raw) ? raw.filter((x) => x && typeof x === 'object').map(normalizeEntry) : []),
    merge: (state, incoming, report) => {
      const ids = new Set(state.journal.map((j) => j.id));
      const add = incoming.journal.filter((j) => !ids.has(j.id));
      state.journal.push(...add);
      state.journal.sort((a, b) => b.date - a.date);
      report.journal = add.length;
    }
  });
  S.registerTrashType('journal', 'journal', normalizeEntry);

  const list = () => S.get().journal;
  const get = (id) => list().find((j) => j.id === id) || null;
  const moodLabel = (v) => (MOODS.find((m) => m.value === v) || {}).label || '';

  function save(input) {
    const content = String(input.content || '').trim();
    if (!content) throw new Error('Napisz treść wpisu.');
    const existing = input.id ? get(input.id) : null;
    if (existing) {
      Object.assign(existing, normalizeEntry(Object.assign({}, existing, input, { id: existing.id, date: existing.date, editedAt: Date.now() })));
      S.commit('journal');
      return { entry: existing, created: false };
    }
    const entry = normalizeEntry(Object.assign({}, input, { id: undefined, date: Date.now(), editedAt: null }));
    list().unshift(entry);
    if (Org.Progress) Org.Progress.award(`journal:${entry.id}`, 10);
    S.commit('journal');
    return { entry, created: true };
  }
  function remove(id) { return S.moveToTrash('journal', id); }
  function entriesOn(iso) { return list().filter((j) => U.isoFromTimestamp(j.date) === iso); }

  const langLabel = (id) => (Org.Speech.LANGS.find((l) => l.id === id) || {}).label || id;
  function fmtLong(ts) {
    const iso = U.isoFromTimestamp(ts);
    return `${U.cap(U.fmtDateLong(iso))}, ${U.nowWarsaw(new Date(ts)).time}`;
  }

  /* ---------- Eksport TXT ---------- */
  function toTXT(entries) {
    const line = (c) => c.repeat(60);
    const out = ['DZIENNIK — Motywakcja', `Eksport: ${U.fmtDateTime(Date.now())}`, `Liczba wpisów: ${entries.length}`, line('='), ''];
    entries.forEach((e, i) => {
      out.push(`Wpis ${i + 1}: ${fmtLong(e.date)}`);
      if (e.mood) out.push(`Nastrój: ${moodLabel(e.mood)} (${e.mood}/5)`);
      out.push('', e.content, '');
      Object.keys(e.translations).forEach((l) => { out.push(`--- ${langLabel(l)} ---`, e.translations[l], ''); });
      if (e.editedAt) out.push(`(edytowano: ${U.fmtDateTime(e.editedAt)})`);
      out.push(line('-'), '');
    });
    return out.join('\r\n');
  }

  /* ---------- Eksport HTML do druku ---------- */
  function toHTML(entries, langs) {
    const esc = U.esc;
    const includePl = langs.includes('pl');
    const other = langs.filter((l) => l !== 'pl');
    const chosen = entries.filter((e) => includePl || other.some((l) => e.translations[l]));
    const nl = (t) => esc(t).replace(/\n/g, '<br>');
    const articles = chosen.map((e, i) => `
      <article>
        <header><span class="no">#${i + 1}</span><span class="date">${esc(fmtLong(e.date))}</span>${e.mood ? `<span class="mood">Nastrój: ${esc(moodLabel(e.mood))}</span>` : ''}</header>
        ${includePl ? `<div class="content">${nl(e.content)}</div>` : ''}
        ${other.filter((l) => e.translations[l]).map((l) => `<section class="tr"><h3>${esc(langLabel(l))}</h3><div class="content" lang="${esc(Org.Speech.bcpOf(l))}">${nl(e.translations[l])}</div></section>`).join('')}
        ${e.editedAt ? `<p class="edited">edytowano: ${esc(U.fmtDateTime(e.editedAt))}</p>` : ''}
      </article>`).join('');
    return `<!DOCTYPE html><html lang="pl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Dziennik</title>
<style>
body{font:16px/1.65 Georgia,"Palatino Linotype",serif;color:#232840;background:#faf6ee;margin:0;padding:32px 16px}
main{max-width:760px;margin:0 auto}h1{font-weight:600;margin:0 0 4px}.meta{color:#676a82;font:14px/1.5 "Segoe UI",system-ui,sans-serif;margin-bottom:24px}
article{background:#fff;border-left:4px solid #6a58b0;border-radius:10px;padding:18px 22px;margin:0 0 18px;box-shadow:0 2px 10px rgba(46,58,89,.08);page-break-inside:avoid}
header{display:flex;flex-wrap:wrap;gap:12px;font:600 13px/1.4 "Segoe UI",system-ui,sans-serif;color:#676a82;margin-bottom:10px}.no{color:#6a58b0}
.tr{margin-top:14px;padding-top:10px;border-top:1px dashed #e8dfcc}.tr h3{font:700 12px/1 "Segoe UI",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#a9843a;margin:0 0 6px}
.edited{font:12px "Segoe UI",system-ui,sans-serif;color:#676a82;margin:10px 0 0}
.print{position:fixed;top:14px;right:14px;font:600 14px "Segoe UI",system-ui,sans-serif;background:#2e3a59;color:#fff;border:0;border-radius:10px;padding:10px 16px;cursor:pointer}
@media print{.print{display:none}body{background:#fff;padding:0}article{box-shadow:none}@page{margin:20mm}}
</style></head><body><button class="print" onclick="window.print()">Drukuj / zapisz jako PDF</button><main>
<h1>Dziennik</h1><p class="meta">Eksport: ${esc(U.fmtDateTime(Date.now()))} · ${chosen.length} ${U.plural(chosen.length, 'wpis', 'wpisy', 'wpisów')} · Języki: ${langs.map((l) => esc(l === 'pl' ? 'Polski' : langLabel(l))).join(', ')}</p>
${articles}</main></body></html>`;
  }

  Org.Journal = { MOODS, TRANSLATION_LANGS, normalizeEntry, list, get, save, remove, entriesOn, moodLabel, toTXT, toHTML, fmtLong };
})(typeof window !== 'undefined' ? window : globalThis);
