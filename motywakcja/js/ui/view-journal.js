/* =========================================================================
   view-journal.js — dziennik refleksji: formularz z nastrojem i wersjami
   w innych językach, lista wpisów z odsłuchem (mowa przeglądarki),
   edycja, zaznaczanie wielu wpisów, eksport TXT i HTML do druku.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, J = Org.Journal, SP = Org.Speech, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const draft = { id: '', mood: null, content: '', translations: {}, langsOpen: false, activeLangs: [] };
  const selected = new Set();
  let search = '';

  function resetDraft() { Object.assign(draft, { id: '', mood: null, content: '', translations: {}, langsOpen: false, activeLangs: [] }); }
  const langInfo = (id) => SP.LANGS.find((l) => l.id === id) || SP.LANGS[0];

  function render(main) {
    const entries = J.list().filter((e) => !search || U.norm(e.content + ' ' + Object.values(e.translations).join(' ')).includes(U.norm(search)));
    const editing = draft.id ? J.get(draft.id) : null;
    if (draft.id && !editing) resetDraft();
    const ttsOk = SP.isSupported();
    main.innerHTML = `
      <section class="view view-journal">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('note')} Rozwój i rytm</div><h1 class="view-title">Dziennik</h1><p class="view-sub">Krótka refleksja po lekcjach i na koniec dnia. Wpisy możesz zapisać także po angielsku lub w innym języku i odsłuchać je na głos.</p></div>
        </header>
        <div class="journal-layout">
          <section class="card journal-form ${draft.id ? 'is-editing' : ''}">
            <h2 class="card-title">${icon(draft.id ? 'edit' : 'plus')}${draft.id ? `Edycja wpisu — ${esc(U.fmtDate(U.isoFromTimestamp(editing.date)))}` : `Nowy wpis — ${esc(U.fmtDateLong(U.today()))}`}</h2>
            <div class="field"><span class="field-label" id="mood-lbl">Nastrój</span>
              <div class="mood-picker" role="radiogroup" aria-labelledby="mood-lbl">${J.MOODS.map((m) => `<button type="button" role="radio" class="mood-btn mood-${m.value} ${draft.mood === m.value ? 'is-on' : ''}" data-mood="${m.value}" aria-checked="${draft.mood === m.value}">${Org.moodFace(m.value)}<span>${m.label}</span></button>`).join('')}</div>
            </div>
            <label class="field"><span class="field-label">Treść</span><textarea class="input journal-text" data-role="content" rows="7" placeholder="Co dziś się udało? Co było trudne? Co zmienię jutro?">${esc(draft.content)}</textarea></label>
            <details class="algo-info" ${draft.langsOpen ? 'open' : ''} data-role="langs">
              <summary>${icon('globe')}Wersje w innych językach (opcjonalnie)</summary>
              <p class="muted small">Zaznacz język i wpisz swoją wersję tekstu — np. do ćwiczenia wymowy lub jako materiał na lekcję. Tłumaczenie wpisujesz samodzielnie.</p>
              <div class="lang-checks">${J.TRANSLATION_LANGS.map((l) => `<label class="filter-check"><input type="checkbox" data-lang-toggle="${l}" ${draft.activeLangs.includes(l) ? 'checked' : ''}><span>${esc(langInfo(l).short)} · ${esc(langInfo(l).label)}</span></label>`).join('')}</div>
              ${draft.activeLangs.map((l) => `<label class="field"><span class="field-label">${esc(langInfo(l).label)}</span><textarea class="input" rows="3" data-translation="${l}" lang="${esc(langInfo(l).bcp)}" placeholder="${esc(langInfo(l).label)} — tekst">${esc(draft.translations[l] || '')}</textarea></label>`).join('')}
            </details>
            <div class="btn-row">
              <button type="button" class="btn btn-primary" data-role="save">${icon('check')}${draft.id ? 'Zapisz zmiany' : `Zapisz wpis${Org.Progress.enabled() ? ' (+10 XP)' : ''}`}</button>
              ${draft.id ? `<button type="button" class="btn btn-ghost" data-role="cancel-edit">Anuluj edycję</button>` : ''}
            </div>
          </section>
          <section class="journal-list-wrap">
            <div class="toolbar">
              <label class="search-inline"><span class="sr-only">Szukaj we wpisach</span>${icon('search')}<input type="search" data-role="search" value="${esc(search)}" placeholder="Szukaj we wpisach"></label>
              <label class="filter-check"><input type="checkbox" data-role="select-all" ${entries.length && entries.every((e) => selected.has(e.id)) ? 'checked' : ''}><span>Zaznacz wszystkie</span></label>
              <span class="muted small">${selected.size ? `${selected.size} z ${J.list().length} zaznaczonych` : `${J.list().length} ${U.plural(J.list().length, 'wpis', 'wpisy', 'wpisów')}`}</span>
              <button type="button" class="btn btn-soft sm" data-role="export-selected">${icon('download')}Wybrane (TXT)</button>
              <button type="button" class="btn btn-soft sm" data-role="export-all">${icon('download')}Wszystkie (TXT)</button>
              <button type="button" class="btn btn-soft sm" data-role="print">${icon('print')}Do druku</button>
            </div>
            ${ttsOk ? '' : `<div class="notice">${icon('info')}<div>Ta przeglądarka nie obsługuje odczytu tekstu na głos.</div></div>`}
            ${entries.length ? `<div class="journal-list">${entries.map((e) => entryHtml(e, ttsOk)).join('')}</div>`
      : UI.emptyState('note', search ? 'Brak wpisów pasujących do wyszukiwania' : 'Brak wpisów', search ? '' : 'Zacznij dziś — pierwszy wpis to pierwszy krok.')}
          </section>
        </div>
      </section>`;
    bind(main.querySelector('.view-journal'));
  }

  function entryHtml(e, ttsOk) {
    const speaking = SP.isBusy() && speakingId === e.id;
    return `<article class="journal-entry ${selected.has(e.id) ? 'is-selected' : ''} ${draft.id === e.id ? 'is-editing' : ''}" data-entry="${esc(e.id)}">
      <header class="je-head">
        <label class="check sm"><input type="checkbox" data-select="${esc(e.id)}" ${selected.has(e.id) ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Zaznacz wpis</span></label>
        <span class="je-date">${esc(J.fmtLong(e.date))}</span>
        ${e.mood ? `<span class="mood-tag mood-${e.mood}" title="Nastrój: ${esc(J.moodLabel(e.mood))}">${Org.moodFace(e.mood)}${esc(J.moodLabel(e.mood))}</span>` : ''}
        <span class="je-actions">
          ${ttsOk ? `<button type="button" class="icon-btn sm ${speaking && speakingLang === 'pl' ? 'is-speaking' : ''}" data-speak="${esc(e.id)}" data-lang="pl" aria-label="Odsłuchaj po polsku">${icon('volume')}</button>` : ''}
          <button type="button" class="icon-btn sm" data-edit="${esc(e.id)}" aria-label="Edytuj wpis">${icon('edit')}</button>
          <button type="button" class="icon-btn sm" data-delete="${esc(e.id)}" aria-label="Usuń wpis">${icon('trash')}</button>
        </span>
      </header>
      <div class="rich-text je-content">${U.linkify(e.content)}</div>
      ${Object.keys(e.translations).length ? `<div class="je-langs">${Object.keys(e.translations).map((l) => `
        <details class="je-tr"><summary>${esc(langInfo(l).short)} · ${esc(langInfo(l).label)}</summary><div class="rich-text" lang="${esc(langInfo(l).bcp)}">${U.linkify(e.translations[l])}</div></details>
        ${ttsOk ? `<button type="button" class="chip ${speaking && speakingLang === l ? 'is-speaking' : ''}" data-speak="${esc(e.id)}" data-lang="${l}">${icon('volume')}${esc(langInfo(l).short)}</button>` : ''}`).join('')}</div>` : ''}
      ${e.editedAt ? `<p class="muted small">edytowano: ${esc(U.fmtDateTime(e.editedAt))}</p>` : ''}
    </article>`;
  }

  let speakingId = '', speakingLang = '';
  function speakEntry(id, lang) {
    const e = J.get(id);
    if (!e) return;
    if (SP.isBusy() && speakingId === id && speakingLang === lang) { SP.stop(); return; }
    const txt = lang === 'pl' ? e.content : e.translations[lang];
    speakingId = id; speakingLang = lang;
    const ok = SP.speak(txt, { lang, owner: 'journal', label: `${langInfo(lang).label}: ${txt.replace(/\s+/g, ' ').slice(0, 60)}${txt.length > 60 ? '…' : ''}` });
    if (!ok) UI.toast('Odczyt na głos jest niedostępny w tej przeglądarce', { type: 'warn' });
    if (!SP.hasVoice(lang)) UI.toast(`Brak zainstalowanego głosu: ${langInfo(lang).label}. Przeglądarka użyje głosu domyślnego.`, { type: 'info' });
  }
  SP.onState((cur) => {
    if (!cur) { speakingId = ''; speakingLang = ''; }
    document.querySelectorAll('.view-journal [data-speak]').forEach((b) => b.classList.toggle('is-speaking', !!cur && b.dataset.speak === speakingId && b.dataset.lang === speakingLang));
  });

  function readForm(root) {
    draft.content = root.querySelector('[data-role=content]').value;
    root.querySelectorAll('[data-translation]').forEach((t) => { draft.translations[t.dataset.translation] = t.value; });
    draft.langsOpen = root.querySelector('[data-role=langs]').open;
  }

  function bind(root) {
    root.addEventListener('input', (e) => {
      if (e.target.dataset.role === 'content') draft.content = e.target.value;
      if (e.target.dataset.translation) draft.translations[e.target.dataset.translation] = e.target.value;
    });
    root.querySelector('[data-role=search]').addEventListener('input', U.debounce((e) => { search = e.target.value; readForm(root); Org.App.refresh(); }, 250));
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.langToggle) {
        readForm(root);
        const l = t.dataset.langToggle;
        draft.activeLangs = t.checked ? draft.activeLangs.concat(l) : draft.activeLangs.filter((x) => x !== l);
        draft.langsOpen = true;
        Org.App.refresh();
      }
      if (t.dataset.select) { if (t.checked) selected.add(t.dataset.select); else selected.delete(t.dataset.select); Org.App.refresh(); }
      if (t.dataset.role === 'select-all') { J.list().forEach((x) => { if (t.checked) selected.add(x.id); else selected.delete(x.id); }); Org.App.refresh(); }
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mood) { readForm(root); draft.mood = draft.mood === +b.dataset.mood ? null : +b.dataset.mood; Org.App.refresh(); return; }
      if (b.dataset.role === 'save') {
        readForm(root);
        const translations = {};
        draft.activeLangs.forEach((l) => { if ((draft.translations[l] || '').trim()) translations[l] = draft.translations[l]; });
        try {
          const res = J.save({ id: draft.id || undefined, content: draft.content, mood: draft.mood, translations });
          resetDraft();
          UI.toast(res.created ? `Zapisano wpis${Org.Progress.enabled() ? ' (+10 XP za refleksję)' : ''}` : 'Zaktualizowano wpis');
        } catch (err) { UI.toast(err.message, { type: 'warn' }); root.querySelector('[data-role=content]').focus(); }
      }
      if (b.dataset.role === 'cancel-edit') { resetDraft(); Org.App.refresh(); }
      if (b.dataset.edit) {
        const en = J.get(b.dataset.edit);
        Object.assign(draft, { id: en.id, mood: en.mood, content: en.content, translations: Object.assign({}, en.translations), activeLangs: Object.keys(en.translations), langsOpen: Object.keys(en.translations).length > 0 });
        Org.App.refresh();
        setTimeout(() => { const ta = document.querySelector('.view-journal [data-role=content]'); if (ta) { ta.focus(); ta.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 60);
      }
      if (b.dataset.delete) {
        const entry = J.remove(b.dataset.delete);
        selected.delete(b.dataset.delete);
        if (entry) UI.toast('Przeniesiono wpis do kosza', { action: { label: 'Cofnij', fn: () => S.restoreFromTrash(entry.id) } });
      }
      if (b.dataset.speak) speakEntry(b.dataset.speak, b.dataset.lang);
      if (b.dataset.role === 'export-selected') {
        const list = J.list().filter((x) => selected.has(x.id));
        if (!list.length) { UI.toast('Zaznacz wpisy do eksportu', { type: 'info' }); return; }
        U.downloadFile(`dziennik-wybrane-${U.today()}.txt`, '﻿' + J.toTXT(list), 'text/plain;charset=utf-8');
        UI.toast(`Wyeksportowano ${list.length} ${U.plural(list.length, 'wpis', 'wpisy', 'wpisów')}`);
      }
      if (b.dataset.role === 'export-all') {
        if (!J.list().length) { UI.toast('Brak wpisów do eksportu', { type: 'info' }); return; }
        U.downloadFile(`dziennik-wszystkie-${U.today()}.txt`, '﻿' + J.toTXT(J.list()), 'text/plain;charset=utf-8');
        UI.toast(`Wyeksportowano ${J.list().length} ${U.plural(J.list().length, 'wpis', 'wpisy', 'wpisów')}`);
      }
      if (b.dataset.role === 'print') openPrint();
    });
  }

  function openPrint() {
    const source = selected.size ? J.list().filter((x) => selected.has(x.id)) : J.list();
    if (!source.length) { UI.toast('Brak wpisów do wydruku', { type: 'info' }); return; }
    const counts = { pl: source.length };
    J.TRANSLATION_LANGS.forEach((l) => { counts[l] = source.filter((e) => e.translations[l]).length; });
    const langs = ['pl'].concat(J.TRANSLATION_LANGS);
    const m = UI.openModal({
      title: 'Wydruk dziennika', size: 'sm',
      body: `<p class="muted">${selected.size ? `Zaznaczone wpisy: ${source.length}.` : 'Wszystkie wpisy.'} Wybierz wersje językowe do wydruku.</p>
        <div class="btn-row"><button type="button" class="chip" data-quick="pl">Tylko polski</button><button type="button" class="chip" data-quick="en">Tylko angielski</button><button type="button" class="chip" data-quick="all">Wszystkie</button><button type="button" class="chip" data-quick="none">Odznacz</button></div>
        <div class="starter-list">${langs.map((l) => `<label class="filter-check"><input type="checkbox" value="${l}" ${counts[l] ? 'checked' : 'disabled'}><span>${esc(l === 'pl' ? 'Polski (oryginał)' : langInfo(l).label)} <small class="muted">${counts[l]} ${U.plural(counts[l], 'wpis', 'wpisy', 'wpisów')}</small></span></label>`).join('')}</div>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('print')}Otwórz wydruk</button>`
    });
    const boxes = () => Array.from(m.el.querySelectorAll('.starter-list input'));
    m.el.addEventListener('click', (e) => {
      const q = e.target.closest('[data-quick]');
      if (!q) return;
      boxes().forEach((x) => { if (!x.disabled) x.checked = q.dataset.quick === 'all' || x.value === q.dataset.quick; });
    });
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', () => {
      const chosen = boxes().filter((x) => x.checked).map((x) => x.value);
      if (!chosen.length) { UI.toast('Wybierz co najmniej jeden język', { type: 'warn' }); return; }
      const html = J.toHTML(source, chosen);
      const win = global.open('', '_blank');
      if (win && win.document) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        UI.toast('Otwarto wydruk w nowej karcie');
      } else {
        U.downloadFile(`dziennik-${U.today()}.html`, html, 'text/html;charset=utf-8');
        UI.toast('Przeglądarka zablokowała nowe okno — pobrano plik HTML do otwarcia', { type: 'info' });
      }
      m.close();
    });
  }

  Org.JournalView = { render };
})(typeof window !== 'undefined' ? window : globalThis);
