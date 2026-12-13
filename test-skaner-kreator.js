/* 📝 Test Skaner — Kreator testów (interfejs). Logika testu: test-skaner-kreator-core.js (TSK), karta: test-skaner-card.js (TSCard).
   Testy na koncie: tabela ts_tests (migracja #111) — bez niej zapis tylko w tej przeglądarce (localStorage).
   AI: Edge Function „ai”, akcja „test” (tryb make — nowy test, convert — zamiana PDF / DOCX / zdjęć) — admin albo nauczyciel Premium. */
(function () {
  'use strict';
  var K = window.TSK, L = K.LETTERS, $ = function (id) { return document.getElementById(id); };
  var esc = K.esc;
  var PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
  var PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
  var MAMMOTH = 'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js';
  var MAX_BYTES = 590000;

  var sb = null, me = { uid: '', admin: false, teacher: false, parent: false, premium: false, ai: false, online: true };
  var mode = 'cloud';            // 'cloud' = tabela ts_tests, 'local' = tylko ta przeglądarka (brak migracji #111)
  var lib = [];                  // [{ id, title, n, at, pending }]
  var cur = null;                // otwarty test
  var pvTab = 'test', pvVer = 'A';
  var editVer = 0, savedVer = 0, saveTimer = 0, pvTimer = 0, saving = false, retryTimer = 0;
  var libErr = '';

  /* ------------------------------ pomocnicze ------------------------------ */
  function key(n) { return 'fiszki_tsk_' + n + '_' + (me.uid || 'anon'); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function toast(msg, undo) {
    var t = $('toast');
    t.innerHTML = esc(msg) + (undo ? ' <button type="button" class="btn small" style="margin-left:8px;min-height:30px">↶ Cofnij</button>' : '');
    t.hidden = false;
    if (undo) t.querySelector('button').onclick = function () { t.hidden = true; undo(); };
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, undo ? 6000 : 2600);
  }
  function chip(txt, cls) { var c = $('saveChip'); c.hidden = !txt; c.textContent = txt || ''; c.className = 'chip' + (cls ? ' ' + cls : ''); }
  function fmtDate(at) {
    if (!at) return '';
    var d = new Date(at), now = new Date();
    var hm = d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return 'dziś ' + hm;
    return d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  }
  function plural(n, a, b, c) { return n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? b : c; }
  function qn(n) { return n + ' ' + plural(n, 'pytanie', 'pytania', 'pytań'); }
  function loadScript(src) {
    loadScript.p = loadScript.p || {};
    if (loadScript.p[src]) return loadScript.p[src];
    return (loadScript.p[src] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.async = true;
      if (/^https:/.test(src)) s.crossOrigin = 'anonymous';
      s.onload = function () { res(); };
      s.onerror = function () { delete loadScript.p[src]; rej(new Error('Nie udało się wczytać biblioteki — sprawdź internet i spróbuj ponownie.')); };
      document.head.appendChild(s);
    }));
  }
  function autosize(ta) {
    if (!ta || !ta.offsetParent) return;
    ta.style.height = 'auto';
    var h = ta.scrollHeight + 4;   // + ramki (box-sizing: border-box)
    ta.style.height = Math.min(h, 420) + 'px';
    ta.style.overflowY = h > 420 ? 'auto' : 'hidden';
  }
  function missingTable(e) { var c = (e && e.code) || ''; return c === 'PGRST205' || c === '42P01' || /Could not find the table|relation .*ts_tests.* does not exist/i.test((e && e.message) || ''); }
  function isOffline(e) { return /Failed to fetch|NetworkError|Load failed|fetch/i.test((e && e.message) || '') && !(e && e.code); }

  /* --------------------------------- okna --------------------------------- */
  var openStack = [];
  function openModal(id) { var m = $(id); m.hidden = false; if (openStack.indexOf(id) < 0) openStack.push(id); var b = m.querySelector('.box'); if (b) b.scrollTop = 0; }
  function closeModal(id) { $(id).hidden = true; openStack = openStack.filter(function (x) { return x !== id; }); }
  document.querySelectorAll('.modal').forEach(function (m) {
    m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openStack.length) { closeModal(openStack[openStack.length - 1]); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S') && cur) { e.preventDefault(); saveNow(); }
  });
  function tabs(container, attr, paneAttr, onSel) {
    var box = typeof container === 'string' ? $(container) : container;
    box.querySelectorAll('[' + attr + ']').forEach(function (b) {
      b.addEventListener('click', function () { selTab(box, attr, paneAttr, b.getAttribute(attr)); if (onSel) onSel(b.getAttribute(attr)); });
    });
  }
  function selTab(box, attr, paneAttr, val) {
    box.querySelectorAll('[' + attr + ']').forEach(function (x) { x.setAttribute('aria-selected', String(x.getAttribute(attr) === val)); });
    box.querySelectorAll('[' + paneAttr + ']').forEach(function (p) { p.hidden = p.getAttribute(paneAttr) !== val; });
  }

  /* ------------------------------ zapis i odczyt ------------------------------ */
  function localAll() { return lsGet(key('local'), {}); }
  function localPut(t) { var all = localAll(); all[t.id] = t; if (!lsSet(key('local'), all)) throw new Error('Brak miejsca w przeglądarce — usuń stare testy albo pobierz je jako plik.'); }
  function localDel(id) { var all = localAll(); delete all[id]; lsSet(key('local'), all); }
  function pendAll() { return lsGet(key('pend'), {}); }
  function pendPut(t) { var p = pendAll(); p[t.id] = t; lsSet(key('pend'), p); }
  function pendDel(id) { var p = pendAll(); if (p[id]) { delete p[id]; lsSet(key('pend'), p); } }

  async function cloudList() {
    var r = await sb.from('ts_tests').select('id,title,updated_at,n:data->n').order('updated_at', { ascending: false }).limit(500);
    if (r.error) throw r.error;
    return r.data || [];
  }
  async function cloudGet(id) {
    var r = await sb.from('ts_tests').select('id,data,updated_at').eq('id', id).maybeSingle();
    if (r.error) throw r.error;
    return r.data;
  }
  async function cloudSave(t) {
    var r = await sb.from('ts_tests').upsert({ id: t.id, title: t.title, data: t }).select('id,updated_at');
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) throw Object.assign(new Error('Brak uprawnień do zapisu testu na koncie.'), { code: 'RLS' });
    return r.data[0];
  }
  async function cloudDel(id) {
    var r = await sb.from('ts_tests').delete().eq('id', id).select('id');
    if (r.error) throw r.error;
  }
  async function flushPending() {
    var p = pendAll(), ids = Object.keys(p);
    for (var i = 0; i < ids.length; i++) {
      try { await cloudSave(K.normTest(p[ids[i]])); pendDel(ids[i]); } catch (e) { if (missingTable(e)) throw e; break; }
    }
  }
  function setLocalMode() {
    mode = 'local';
    var b = $('bannerLocal'); b.hidden = false;
    b.innerHTML = me.admin
      ? '⚠️ Testy zapisują się tylko w tej przeglądarce — uruchom migrację <b>#111</b> (<code>test-skaner-tests.sql</code>) w Supabase, aby zapisywały się na koncie.'
      : '⚠️ Zapis testów na koncie jest chwilowo niedostępny — testy zapisują się w tej przeglądarce. Gdy zapis na koncie ruszy, przeniesiesz je jednym kliknięciem.';
  }

  async function loadLib() {
    libErr = '';
    if (mode === 'cloud') {
      try {
        await flushPending();
        var rows = await cloudList();
        lib = rows.map(function (r) { return { id: r.id, title: r.title || 'Test', n: Number(r.n) || 0, at: r.updated_at }; });
        var p = pendAll();
        Object.keys(p).forEach(function (id) {
          var t = p[id], e = lib.find(function (x) { return x.id === id; });
          if (e) { e.pending = true; e.title = t.title; e.n = t.n; } else lib.unshift({ id: id, title: t.title, n: t.n, at: Date.now(), pending: true });
        });
        offerMove();
        return;
      } catch (e) {
        if (missingTable(e)) setLocalMode();
        else {
          libErr = isOffline(e) ? '📡 Brak połączenia z internetem — lista testów wczyta się, gdy połączenie wróci. Niezapisane zmiany są bezpieczne w tej przeglądarce.' : 'Nie udało się wczytać testów: ' + (e.message || e);
          var pp = pendAll();
          lib = Object.keys(pp).map(function (id) { return { id: id, title: pp[id].title, n: pp[id].n, at: Date.now(), pending: true }; });
          return;
        }
      }
    }
    var all = localAll();
    lib = Object.keys(all).map(function (id) { var t = all[id]; return { id: id, title: t.title, n: t.n || K.countItems(t), at: t._at || 0 }; })
      .sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }
  function offerMove() {
    var all = localAll(), ids = Object.keys(all), b = $('bannerMove');
    if (mode !== 'cloud' || !ids.length) { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = '📤 Testy zapisane tylko w tej przeglądarce: ' + ids.length + '. Przenieś je na konto — będą dostępne także na innych urządzeniach.<br><button class="btn small gold" type="button" id="btnMove">📤 Przenieś na konto</button>';
    $('btnMove').onclick = async function () {
      this.disabled = true;
      var ok = 0;
      for (var i = 0; i < ids.length; i++) {
        try { var t = K.normTest(all[ids[i]]); delete t._at; await cloudSave(t); localDel(ids[i]); ok++; } catch (e) { toast('Nie udało się przenieść: ' + (e.message || e)); break; }
      }
      if (ok) toast('Przeniesiono na konto: ' + ok);
      await loadLib(); renderLib();
    };
  }

  /* ------------------------------- biblioteka ------------------------------- */
  function renderLib() {
    var q = ($('libSearch').value || '').trim().toLowerCase();
    var list = lib.filter(function (t) { return !q || String(t.title).toLowerCase().indexOf(q) >= 0; });
    var h = '';
    if (libErr) h += '<div class="err">' + esc(libErr) + '</div>';
    if (!list.length) h += '<div class="empty">' + (q ? 'Brak testów o takiej nazwie.' : 'Nie masz jeszcze testów.<br>Utwórz pierwszy — wpisz pytania sam, wklej je albo poproś AI. ✨') + '</div>';
    list.forEach(function (t) {
      h += '<div class="titem" data-id="' + esc(t.id) + '"><div class="tt" data-act="open" role="button" tabindex="0"><b>' + esc(t.title || 'Test') + '</b><small>' + qn(t.n || 0) +
        (t.at ? ' · ' + fmtDate(t.at) : '') + (t.pending ? ' · ⏳ czeka na zapis' : '') + '</small></div>' +
        '<button class="ibtn" type="button" data-act="open" title="Otwórz">✏️</button>' +
        '<button class="ibtn" type="button" data-act="dup" title="Powiel (np. na inną klasę)">⧉</button>' +
        '<button class="ibtn danger" type="button" data-act="del" title="Usuń">🗑</button></div>';
    });
    $('libList').innerHTML = h;
  }
  $('libSearch').addEventListener('input', renderLib);
  $('libList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'), row = e.target.closest('.titem'); if (!b || !row) return;
    var id = row.getAttribute('data-id'), act = b.getAttribute('data-act');
    if (act === 'open') location.hash = '#t=' + id;
    else if (act === 'dup') dupTest(id);
    else if (act === 'del') delTest(id);
  });
  $('libList').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches('.tt')) e.target.click(); });

  async function fetchTest(id) {
    var p = pendAll();
    if (p[id]) return K.normTest(p[id]);
    if (mode === 'local') { var t = localAll()[id]; return t ? K.normTest(t) : null; }
    var row = await cloudGet(id);
    if (!row) return null;
    var tt = K.normTest(row.data); tt.id = row.id; return tt;
  }
  async function dupTest(id) {
    try {
      var t = await fetchTest(id); if (!t) return toast('Nie znaleziono testu.');
      t.id = K.uuid(); t.title = (t.title + ' (kopia)').slice(0, 200); t.seed = (Math.random() * 1e9) | 0;
      await storeNew(t); toast('Utworzono kopię testu.'); renderLib();
    } catch (e) { toast('Nie udało się powielić: ' + (e.message || e)); }
  }
  async function delTest(id) {
    var t = lib.find(function (x) { return x.id === id; });
    if (!confirm('Usunąć test „' + (t ? t.title : '') + '”?\nTej operacji nie można cofnąć.')) return;
    try {
      if (mode === 'local') localDel(id); else await cloudDel(id);
      pendDel(id);
      lib = lib.filter(function (x) { return x.id !== id; });
      renderLib(); toast('Usunięto test.');
    } catch (e) { toast('Nie udało się usunąć: ' + (e.message || e)); }
  }
  async function storeNew(t) {
    t = K.normTest(t);
    if (mode === 'local') { t._at = Date.now(); localPut(t); delete t._at; }
    else { pendPut(t); try { await cloudSave(t); pendDel(t.id); } catch (e) { if (missingTable(e)) { setLocalMode(); t._at = Date.now(); localPut(t); delete t._at; pendDel(t.id); } else if (/LIMIT_TESTS/.test(e.message || '')) { pendDel(t.id); throw new Error('Masz już 500 testów — usuń stare, aby dodać nowe.'); } } }
    lib.unshift({ id: t.id, title: t.title, n: t.n, at: Date.now(), pending: !!pendAll()[t.id] });
    return t;
  }
  async function openNew(t) {
    try {
      t = await storeNew(Object.assign(K.normTest(t), { id: K.uuid() }));
      cur = t; editVer = savedVer = 0;
      location.hash = '#t=' + t.id;
    } catch (e) { toast(e.message || String(e)); }
  }

  /* --------------------------------- widoki --------------------------------- */
  function showLib() {
    if (cur && editVer !== savedVer) saveNow();
    cur = null;
    $('vLib').hidden = false; $('vEdit').hidden = true;
    $('btnTop').textContent = '← Test Skaner'; $('btnTop').setAttribute('href', 'test-skaner.html');
    $('hTitle').textContent = '📝 Kreator testów';
    chip('');
    renderLib();
  }
  async function route() {
    var m = location.hash.match(/^#t=([\w-]{6,40})$/);
    if (!m) { showLib(); return; }
    var id = m[1];
    if (!cur || cur.id !== id) {
      if (cur && editVer !== savedVer) await saveNow();
      try { var t = await fetchTest(id); } catch (e) { toast('Nie udało się otworzyć testu: ' + (e.message || e)); location.hash = ''; return; }
      if (!t) { toast('Nie znaleziono testu.'); location.hash = ''; return; }
      cur = t; editVer = savedVer = 0;
    }
    $('vLib').hidden = true; $('vEdit').hidden = false;
    $('btnTop').textContent = '← Moje testy'; $('btnTop').setAttribute('href', location.pathname + location.search);
    $('hTitle').textContent = '📝 Kreator testów';
    chip(mode === 'local' ? '💾 Zapis w przeglądarce' : pendAll()[cur.id] ? '⏳ Czeka na zapis' : '✓ Zapisano na koncie', mode === 'local' ? 'warn' : pendAll()[cur.id] ? 'warn' : 'ok');
    pvVer = 'A';
    renderEditor(); renderPreview();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  $('btnTop').addEventListener('click', function (e) {   // w edytorze: „← Moje testy” (bez przeładowania strony)
    if ($('vEdit').hidden) return;
    e.preventDefault();
    history.pushState(null, '', location.pathname + location.search);
    route();
  });

  /* ---------------------------------- zapis ---------------------------------- */
  function touch(structural) {
    editVer++;
    chip('✎ Zmiany…', '');
    clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 1500);
    clearTimeout(pvTimer); pvTimer = setTimeout(renderPreview, structural ? 0 : 350);
  }
  async function saveNow() {
    clearTimeout(saveTimer);
    if (!cur || saving) { if (saving) saveTimer = setTimeout(saveNow, 800); return; }
    if (editVer === savedVer) return;
    var v = editVer, data = K.normTest(cur);
    var size = new Blob([JSON.stringify(data)]).size;
    if (size > MAX_BYTES) { chip('⚠ Test za duży do zapisu', 'bad'); toast('Test jest za duży (ponad 600 kB) — skróć teksty zadań albo podziel go na dwa testy.'); return; }
    var entry = lib.find(function (x) { return x.id === data.id; });
    if (!entry) { entry = { id: data.id }; lib.unshift(entry); }
    entry.title = data.title; entry.n = data.n; entry.at = Date.now();
    if (mode === 'local') {
      try { data._at = Date.now(); localPut(data); savedVer = v; chip('💾 Zapisano w przeglądarce', 'warn'); }
      catch (e) { chip('⚠ Nie zapisano', 'bad'); toast(e.message); }
      return;
    }
    pendPut(data); entry.pending = true;
    saving = true; chip('Zapisuję…', '');
    try {
      var r = await cloudSave(data);
      pendDel(data.id); entry.pending = false; entry.at = r.updated_at || entry.at;
      savedVer = v;
      chip('✓ Zapisano na koncie', 'ok');
    } catch (e) {
      if (missingTable(e)) { setLocalMode(); pendDel(data.id); saving = false; return saveNow(); }
      if (/LIMIT_TESTS/.test(e.message || '')) { chip('⚠ Limit 500 testów', 'bad'); toast('Masz już 500 testów — usuń stare, aby zapisać nowy.'); }
      else {
        chip(isOffline(e) ? '📡 Offline — zapiszę później' : '⚠ Nie zapisano — ponawiam', 'warn');
        clearTimeout(retryTimer); retryTimer = setTimeout(function () { if (cur && cur.id === data.id && editVer === v) { savedVer = -1; saveNow(); } }, 20000);
        savedVer = v;   // dane są w kolejce (pend) — wyślę je przy następnym zapisie / wejściu
      }
    } finally { saving = false; }
    if (cur && editVer !== savedVer && savedVer !== -1) { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 600); }
  }
  window.addEventListener('pagehide', function () { if (cur && editVer !== savedVer) { var d = K.normTest(cur); if (mode === 'local') { d._at = Date.now(); try { localPut(d); } catch (e) { } } else pendPut(d); } });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && cur) saveNow(); });
  window.addEventListener('online', function () { if (mode === 'cloud') flushPending().then(function () { if (!cur) loadLib().then(renderLib); else if (!pendAll()[cur.id]) chip('✓ Zapisano na koncie', 'ok'); }).catch(function () { }); });

  /* ---------------------------------- edytor ---------------------------------- */
  $('fTitle').addEventListener('input', function () { cur.title = this.value; touch(); });
  $('fLang').addEventListener('change', function () { cur.lang = this.value; touch(); });
  $('fVersions').addEventListener('change', function () { cur.versions = +this.value === 2 ? 2 : 1; pvVer = 'A'; touch(true); });
  $('fAnswerOn').addEventListener('change', function () { cur.answerOn = this.value === 'sheet' ? 'sheet' : 'card'; touch(true); });
  function addSection() {
    var s = K.newSection(''); s.items.push(K.newItem('abc'));
    if (K.countItems(cur) >= K.MAX_ITEMS) return toast('Test może mieć najwyżej ' + K.MAX_ITEMS + ' pytań.');
    cur.sections.push(s); renderEditor(); touch(true);
    var last = $('secs').lastElementChild; if (last) { last.scrollIntoView({ behavior: 'smooth', block: 'center' }); var ta = last.querySelector('[data-f="instr"]'); if (ta) ta.focus({ preventScroll: true }); }
  }
  $('btnAddSec').addEventListener('click', addSection);
  $('btnAddSec2').addEventListener('click', addSection);
  $('btnExport').addEventListener('click', function () {
    var blob = new Blob([K.exportJSON(cur)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = (cur.title || 'test').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_').slice(0, 60) + '.sowie-test.json';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Pobrano plik testu — możesz go wczytać przez „📥 Importuj”.');
  });

  function renderEditor() {
    $('fTitle').value = cur.title || '';
    $('fLang').value = cur.lang || 'en';
    $('fVersions').value = String(cur.versions === 2 ? 2 : 1);
    $('fAnswerOn').value = cur.answerOn === 'sheet' ? 'sheet' : 'card';
    var nr = 0, h = '';
    cur.sections.forEach(function (s, si) {
      h += '<div class="sec" data-s="' + si + '"><div class="sec-h"><span class="nr">Zadanie ' + (si + 1) + '</span>' +
        '<button class="ibtn" type="button" data-act="secUp" title="Przesuń wyżej"' + (si ? '' : ' disabled') + '>↑</button>' +
        '<button class="ibtn" type="button" data-act="secDown" title="Przesuń niżej"' + (si < cur.sections.length - 1 ? '' : ' disabled') + '>↓</button>' +
        '<button class="ibtn danger" type="button" data-act="secDel" title="Usuń całe zadanie">🗑</button></div>' +
        '<textarea data-f="instr" rows="1" maxlength="800" placeholder="Polecenie, np. Wybierz poprawną odpowiedź.">' + esc(s.instr) + '</textarea>' +
        '<details class="passage"' + (s.text ? ' open' : '') + '><summary>📄 Tekst do zadania — czytanka, dialog, ramka ze słowami (opcjonalnie)</summary>' +
        '<textarea data-f="text" rows="4" maxlength="12000" placeholder="Tekst wydrukuje się nad pytaniami tego zadania.">' + esc(s.text) + '</textarea></details>';
      s.items.forEach(function (it, ii) { nr++; h += itemHTML(it, ii, nr); });
      h += '<div class="addrow"><button class="btn small" type="button" data-act="addAbc">➕ Pytanie A/B/C</button>' +
        '<button class="btn small" type="button" data-act="addTf">➕ Prawda / fałsz</button>' +
        '<button class="btn small" type="button" data-act="addOpen">➕ Pytanie otwarte</button></div></div>';
    });
    $('secs').innerHTML = h;
    $('secs').querySelectorAll('textarea').forEach(autosize);
  }
  function itemHTML(it, ii, nr) {
    var abc = it.type !== 'open';
    var h = '<div class="item' + (it.check ? ' check' : '') + '" data-i="' + ii + '"><div class="inr">' + nr + '.</div><div>';
    h += '<div class="ihead"><select data-f="type" aria-label="Rodzaj pytania"><option value="abc"' + (abc ? ' selected' : '') + '>wybór A–F</option><option value="open"' + (abc ? '' : ' selected') + '>otwarte</option></select>';
    if (abc) {
      h += '<select data-f="k" aria-label="Liczba odpowiedzi">';
      for (var k = 2; k <= 6; k++) h += '<option value="' + k + '"' + (it.o.length === k ? ' selected' : '') + '>' + k + ' odp. (A–' + L[k - 1] + ')</option>';
      h += '</select><label class="flag" title="Np. „wszystkie powyższe” albo kolejność ma znaczenie"><input type="checkbox" data-f="fix"' + (it.fix ? ' checked' : '') + '> nie mieszaj w wersji B</label>';
    } else {
      h += '<label class="flag">linie na odpowiedź <input type="number" data-f="lines" min="0" max="12" value="' + (it.lines == null ? 2 : it.lines) + '" style="width:64px;min-height:34px;padding:4px 8px"></label>';
    }
    h += '<span class="ibtns"><button class="ibtn" type="button" data-act="itUp" title="Wyżej">↑</button><button class="ibtn" type="button" data-act="itDown" title="Niżej">↓</button>' +
      '<button class="ibtn" type="button" data-act="itDup" title="Powiel pytanie">⧉</button><button class="ibtn danger" type="button" data-act="itDel" title="Usuń pytanie">🗑</button></span></div>';
    h += '<textarea data-f="q" rows="1" maxlength="1200" placeholder="Treść pytania (np. She ___ to school.)">' + esc(it.q) + '</textarea>';
    if (abc) {
      h += '<div class="opts">' + it.o.map(function (v, j) {
        return '<div class="opt' + (j === it.a ? ' on' : '') + '"><input type="radio" name="c_' + esc(it.id) + '" data-f="a" value="' + j + '"' + (j === it.a ? ' checked' : '') + ' aria-label="Poprawna odpowiedź ' + L[j] + '" title="Zaznacz poprawną odpowiedź">' +
          '<span class="ol">' + L[j] + '</span><input type="text" data-f="o" data-o="' + j + '" maxlength="300" value="' + esc(v) + '" placeholder="Odpowiedź ' + L[j] + '"></div>';
      }).join('') + '</div>';
    } else {
      h += '<textarea data-f="ans" rows="1" maxlength="600" placeholder="Wzorcowa odpowiedź (trafi do klucza dla nauczyciela)" style="margin-top:6px">' + esc(it.ans) + '</textarea>';
    }
    if (it.check) h += '<div class="warnline">⚠ Sprawdź tę odpowiedź' + (abc ? ' — zaznacz poprawną' : '') + '. <button class="btn small" type="button" data-act="itOk">✓ Sprawdzone</button></div>';
    if (it.e) h += '<div class="expl">💡 ' + esc(it.e) + '</div>';
    return h + '</div></div>';
  }
  function ctx(el) {
    var se = el.closest('.sec'), ie = el.closest('.item');
    var si = se ? +se.getAttribute('data-s') : -1, ii = ie ? +ie.getAttribute('data-i') : -1;
    var s = cur.sections[si], it = s && ii >= 0 ? s.items[ii] : null;
    return { si: si, ii: ii, s: s, it: it };
  }
  $('secs').addEventListener('input', function (e) {
    var el = e.target, f = el.getAttribute('data-f'); if (!f || !cur) return;
    var c = ctx(el);
    if (f === 'instr' || f === 'text') c.s[f] = el.value;
    else if (c.it && (f === 'q' || f === 'ans')) c.it[f] = el.value;
    else if (c.it && f === 'o') c.it.o[+el.getAttribute('data-o')] = el.value;
    else if (c.it && f === 'lines') { var n = parseInt(el.value, 10); c.it.lines = isNaN(n) ? 2 : Math.max(0, Math.min(12, n)); }
    else return;
    if (el.tagName === 'TEXTAREA') autosize(el);
    touch();
  });
  $('secs').addEventListener('change', function (e) {
    var el = e.target, f = el.getAttribute('data-f'); if (!f || !cur) return;
    var c = ctx(el); if (!c.it) return;
    if (f === 'type') {
      if (el.value === 'open' && c.it.type !== 'open') { c.it.ans = c.it.o[c.it.a] || ''; c.it.type = 'open'; c.it.o = []; c.it.a = 0; c.it.lines = 2; delete c.it.fix; }
      else if (el.value === 'abc' && c.it.type === 'open') { c.it.type = 'abc'; c.it.o = [c.it.ans || '', '', '', '']; c.it.a = 0; delete c.it.ans; delete c.it.lines; }
    } else if (f === 'k') {
      var k = Math.max(2, Math.min(6, +el.value));
      while (c.it.o.length < k) c.it.o.push('');
      c.it.o.length = k; if (c.it.a >= k) c.it.a = 0;
    } else if (f === 'a') { c.it.a = +el.value; delete c.it.check; }
    else if (f === 'fix') { if (el.checked) c.it.fix = true; else delete c.it.fix; touch(); return; }
    else return;
    rerenderKeep(el); touch(true);
  });
  function rerenderKeep(el) {
    var ie = el.closest('.item'), se = el.closest('.sec');
    var sel = ie && se ? '.sec[data-s="' + se.getAttribute('data-s') + '"] .item[data-i="' + ie.getAttribute('data-i') + '"]' : null;
    var y = ie ? ie.getBoundingClientRect().top : 0;
    renderEditor();
    if (sel) { var n = $('secs').querySelector(sel); if (n) window.scrollBy(0, n.getBoundingClientRect().top - y); }
  }
  $('secs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || !cur) return;
    var c = ctx(b), act = b.getAttribute('data-act'), snap = JSON.stringify(cur.sections);
    var undo = function () { cur.sections = JSON.parse(snap); renderEditor(); touch(true); };
    var full = K.countItems(cur) >= K.MAX_ITEMS;
    var move = function (arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return false; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; return true; };
    if (act === 'secUp' || act === 'secDown') { if (!move(cur.sections, c.si, act === 'secUp' ? -1 : 1)) return; }
    else if (act === 'secDel') {
      if (c.s.items.length && !confirm('Usunąć „Zadanie ' + (c.si + 1) + '” razem z pytaniami (' + c.s.items.length + ')?')) return;
      cur.sections.splice(c.si, 1);
      if (!cur.sections.length) cur.sections.push(K.newSection(''));
      renderEditor(); touch(true); toast('Usunięto zadanie.', undo); return;
    }
    else if (act === 'addAbc' || act === 'addTf' || act === 'addOpen') {
      if (full) return toast('Test może mieć najwyżej ' + K.MAX_ITEMS + ' pytań.');
      var ni = K.newItem(act === 'addOpen' ? 'open' : 'abc');
      if (act === 'addTf') ni.o = cur.lang === 'pl' ? ['Prawda', 'Fałsz'] : ['True', 'False'];
      else if (act === 'addAbc') { var prev = c.s.items.filter(function (x) { return x.type === 'abc'; }).pop(); if (prev && prev.o.length !== 4) ni.o = prev.o.map(function () { return ''; }); }
      c.s.items.push(ni);
      renderEditor(); touch(true);
      var ne = $('secs').querySelector('.sec[data-s="' + c.si + '"] .item[data-i="' + (c.s.items.length - 1) + '"] [data-f="q"]');
      if (ne) ne.focus();
      return;
    }
    else if (act === 'itUp' || act === 'itDown') {
      var d = act === 'itUp' ? -1 : 1;
      if (!move(c.s.items, c.ii, d)) {   // przejście do sąsiedniego zadania
        var ns = cur.sections[c.si + d]; if (!ns) return;
        var it = c.s.items.splice(c.ii, 1)[0];
        if (d < 0) ns.items.push(it); else ns.items.unshift(it);
      }
    }
    else if (act === 'itDup') { if (full) return toast('Test może mieć najwyżej ' + K.MAX_ITEMS + ' pytań.'); var cp = JSON.parse(JSON.stringify(c.it)); cp.id = K.uid('q'); c.s.items.splice(c.ii + 1, 0, cp); }
    else if (act === 'itDel') { c.s.items.splice(c.ii, 1); renderEditor(); touch(true); toast('Usunięto pytanie.', undo); return; }
    else if (act === 'itOk') { delete c.it.check; }
    else return;
    rerenderKeep(b); touch(true);
  });
  $('secs').addEventListener('toggle', function (e) { if (e.target.matches('details')) e.target.querySelectorAll('textarea').forEach(autosize); }, true);

  /* ------------------------------ podgląd i druk ------------------------------ */
  function versionsOf(t) { return t.versions === 2 ? ['A', 'B'] : ['']; }
  function cardOf(vt) { return TSCard.build(K.cardTasks(vt), { title: String(vt.title || '').slice(0, 60), version: vt.version }); }
  document.querySelectorAll('[data-pv]').forEach(function (b) {
    b.addEventListener('click', function () { pvTab = b.getAttribute('data-pv'); document.querySelectorAll('[data-pv]').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); }); renderPreview(); });
  });
  document.querySelectorAll('[data-ver]').forEach(function (b) {
    b.addEventListener('click', function () { pvVer = b.getAttribute('data-ver'); renderPreview(); });
  });
  function renderPreview() {
    clearTimeout(pvTimer);
    if (!cur) return;
    var two = cur.versions === 2, pv = $('pv'), err = $('pvErr');
    $('verRow').hidden = !two || pvTab === 'key';
    document.querySelectorAll('[data-ver]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-ver') === pvVer)); });
    $('printHint').hidden = !two;
    packHint();
    err.hidden = true;
    var vt = K.makeVersion(cur, two ? pvVer : '');
    try {
      if (pvTab === 'test') { pv.className = 'pv html'; pv.innerHTML = K.sheetHTML(vt); }
      else if (pvTab === 'card') {
        var c = cardOf(vt); pv.className = 'pv svg'; pv.innerHTML = c.student;
        if (cur.answerOn === 'sheet') { err.hidden = false; err.textContent = 'ℹ️ Ustawiono „odpowiedzi w teście” — karta nie jest potrzebna. Zmień to ustawienie, jeśli chcesz sprawdzać testy Skanerem.'; }
      } else {
        var vts = versionsOf(cur).map(function (v) { return K.makeVersion(cur, v); });
        var h = K.keyHTML(vts, { explain: true });
        vts.forEach(function (x) {
          var cc = cardOf(x);
          h += '<div style="padding:4px 24px 18px"><b style="display:block;margin:6px 0">🗂️ Karta-klucz' + (x.version ? ' — wersja ' + x.version : '') + ' (zeskanuj ją, by sprawdzić Skaner — powinno wyjść 100%)</b>' +
            '<div style="aspect-ratio:210/297;border:1px solid #ccc;max-width:420px">' + cc.key + '</div></div>';
        });
        pv.className = 'pv html'; pv.innerHTML = h;
      }
    } catch (e) {
      pv.className = 'pv html'; pv.innerHTML = '';
      err.hidden = false; err.textContent = '⚠ ' + (e.message || e);
    }
    var st = K.stats(cur), s = '<span>' + qn(st.n) + '</span><span>🗂️ zamkniętych (liczy Skaner): ' + st.abc + '</span>';
    if (st.open) s += '<span>✍️ otwartych: ' + st.open + '</span>';
    if (st.check) s += '<span class="w">⚠ do sprawdzenia: ' + st.check + '</span>';
    if (st.empty) s += '<span class="w">✎ niepełne: ' + st.empty + '</span>';
    $('pvStat').innerHTML = s;
  }
  function copies() { var n = parseInt($('copies').value, 10); n = isNaN(n) ? 1 : Math.max(1, Math.min(60, n)); $('copies').value = n; return n; }
  function okToPrint() {
    var st = K.stats(cur);
    if (!st.n) { toast('Test nie ma jeszcze pytań.'); return false; }
    if (st.check || st.empty) return confirm('W teście są pytania ' + [st.check ? 'do sprawdzenia (⚠ ' + st.check + ')' : '', st.empty ? 'niepełne (' + st.empty + ')' : ''].filter(Boolean).join(' i ') + '.\nDrukować mimo to?');
    return true;
  }
  function doPrint(html, pageCss) {
    $('pageCss').textContent = pageCss;
    $('printArea').innerHTML = html;
    setTimeout(function () { window.print(); }, 60);
  }
  // strona nazwana „tkcard” (bez marginesów) — Chrome, Edge, Firefox; gdzie jej nie ma, karta mieści się w marginesach (Skaner czyta ją tak samo)
  function namedPages() { try { return !!(window.CSS && CSS.supports && CSS.supports('page', 'tkcard')); } catch (e) { return false; } }
  function packHint() {
    var card = !cur || cur.answerOn !== 'sheet';
    $('packHint').textContent = card ? 'Każdy uczeń dostaje komplet: 📝 test, a za nim 🗂️ kartę odpowiedzi na osobnej stronie. Drukuj jednostronnie — karta będzie osobną kartką.'
      : 'Odpowiedzi uczniowie zaznaczają w teście — drukuje się sam test (bez karty).';
    $('btnPrintTests').parentNode.hidden = !card;   // „Osobno: same testy / same karty” — tylko gdy jest karta
  }
  // 🖨️ komplet dla ucznia: test (wersja A/B), a za nim jego karta odpowiedzi na osobnej stronie
  $('btnPrintPack').addEventListener('click', function () {
    if (!cur || !okToPrint()) return;
    saveNow();
    try {
      var vs = versionsOf(cur), n = copies(), card = cur.answerOn !== 'sheet', named = namedPages(), part = {}, out = [];
      vs.forEach(function (v) {
        var vt = K.makeVersion(cur, v);
        part[v] = K.sheetHTML(vt) + (card ? '<div class="sheet' + (named ? '' : ' fit') + '">' + cardOf(vt).student + '</div>' : '');
      });
      for (var i = 0; i < n; i++) out.push('<div class="tk-pack">' + part[vs[i % vs.length]] + '</div>');
      doPrint(out.join(''), '@page{size:A4 portrait;margin:12mm 12mm 13mm}' + (named ? '@page tkcard{size:A4 portrait;margin:0}' : ''));
    } catch (e) { toast(e.message || String(e)); }
  });
  $('btnPrintTests').addEventListener('click', function () {
    if (!cur || !okToPrint()) return;
    saveNow();
    var vs = versionsOf(cur), html = {}, n = copies(), out = [];
    vs.forEach(function (v) { html[v] = K.sheetHTML(K.makeVersion(cur, v)); });
    for (var i = 0; i < n; i++) out.push(html[vs[i % vs.length]]);
    doPrint(out.join(''), '@page{size:A4 portrait;margin:12mm 12mm 13mm}');
  });
  $('btnPrintCards').addEventListener('click', function () {
    if (!cur || !okToPrint()) return;
    try {
      var vs = versionsOf(cur), svg = {}, n = copies(), out = [];
      vs.forEach(function (v) { svg[v] = cardOf(K.makeVersion(cur, v)).student; });
      for (var i = 0; i < n; i++) out.push('<div class="sheet">' + svg[vs[i % vs.length]] + '</div>');
      doPrint(out.join(''), '@page{size:A4 portrait;margin:0}');
    } catch (e) { toast(e.message || String(e)); }
  });
  $('btnPrintKey').addEventListener('click', function () {
    if (!cur || !okToPrint()) return;
    try {
      var vts = versionsOf(cur).map(function (v) { return K.makeVersion(cur, v); });
      var h = K.keyHTML(vts, { explain: true });
      vts.forEach(function (x) { h += '<div style="break-before:page;page-break-before:always;width:186mm;height:263mm;margin:0 auto">' + cardOf(x).key.replace('<svg ', '<svg style="width:100%;height:100%" ') + '</div>'; });
      doPrint(h, '@page{size:A4 portrait;margin:12mm 12mm 12mm}');
    } catch (e) { toast(e.message || String(e)); }
  });

  /* ---------------------------------- import ---------------------------------- */
  var impRes = null, impT = 0;
  function openImport() {
    $('impAppend').hidden = !cur; $('impErr').hidden = true;
    selTab($('mImport'), 'data-itab', 'data-ipane', 'paste');
    openModal('mImport'); parseImp();
    setTimeout(function () { $('impText').focus(); }, 50);
  }
  tabs('mImport', 'data-itab', 'data-ipane');
  function showImpStat(res) {
    impRes = res;
    var st = res ? res.stats : null, s = '';
    if (st && st.n) {
      s = '<span>' + qn(st.n) + '</span><span>zadań: ' + res.test.sections.filter(function (x) { return x.items.length; }).length + '</span><span>A/B/C: ' + st.abc + '</span>' + (st.open ? '<span>otwartych: ' + st.open + '</span>' : '') +
        (st.check ? '<span class="w">⚠ bez wskazanej odpowiedzi: ' + st.check + '</span>' : '') + (res.keyUsed ? '<span>🔑 z klucza: ' + res.keyUsed + '</span>' : '');
    } else s = '<span>Brak pytań do zaimportowania.</span>';
    $('impStat').innerHTML = s;
    $('impAppend').disabled = $('impNew').disabled = !(st && st.n);
  }
  function parseImp() {
    var t = $('impText').value;
    $('impErr').hidden = true;
    if (!t.trim()) return showImpStat(null);
    try { showImpStat(K.parseText(t)); } catch (e) { showImpStat(null); }
  }
  $('impText').addEventListener('input', function () { clearTimeout(impT); impT = setTimeout(parseImp, 250); });
  function readTextFile(file) {
    return file.arrayBuffer().then(function (buf) {
      try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
      catch (e) { try { return new TextDecoder('windows-1250').decode(buf); } catch (e2) { return new TextDecoder('utf-8').decode(buf); } }
    });
  }
  async function importFile(file) {
    $('impErr').hidden = true;
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { $('impErr').hidden = false; $('impErr').textContent = 'Plik jest za duży (max 3 MB).'; return; }
    try {
      var txt = await readTextFile(file), name = file.name.toLowerCase(), res;
      if (/\.json$/.test(name) || /^\s*\{/.test(txt)) res = K.parseJSON(txt);
      else if (/\.(csv|tsv)$/.test(name)) res = K.parseCSV(txt);
      else { res = K.parseText(txt); if (!res.stats.n) res = K.parseCSV(txt); }
      if (!res.test.title || res.test.title === 'Test z importu') res.test.title = file.name.replace(/\.[^.]+$/, '').replace(/\.sowie-test$/, '').slice(0, 200) || 'Test z importu';
      showImpStat(res);
    } catch (e) { showImpStat(null); $('impErr').hidden = false; $('impErr').textContent = e.message || 'Nie udało się odczytać pliku.'; }
  }
  $('impFile').addEventListener('change', function () { importFile(this.files[0]); this.value = ''; });
  ['dragover', 'dragenter'].forEach(function (ev) { $('impDrop').addEventListener(ev, function (e) { e.preventDefault(); this.classList.add('on'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { $('impDrop').addEventListener(ev, function (e) { e.preventDefault(); this.classList.remove('on'); if (ev === 'drop' && e.dataTransfer.files[0]) importFile(e.dataTransfer.files[0]); }); });
  function appendToCur(t) {
    var r = K.appendTest(cur, t);
    var keepTitle = cur.title, empty = K.countItems(cur) === 1 && !String(cur.sections[0].items[0].q || '').trim() && !cur.sections[0].items[0].o.some(function (v) { return String(v).trim(); });
    if (empty) { r.test.sections = r.test.sections.slice(1); if (!keepTitle || keepTitle === 'Nowy test') keepTitle = t.title; }
    cur.sections = r.test.sections; cur.title = keepTitle || cur.title;
    renderEditor(); touch(true);
    toast('Dodano pytania: ' + (K.countItems(t) - r.lost) + (r.lost ? ' (pominięto ' + r.lost + ' — limit ' + K.MAX_ITEMS + ' pytań)' : ''));
  }
  $('impAppend').addEventListener('click', function () { if (!impRes || !cur) return; closeModal('mImport'); appendToCur(impRes.test); });
  $('impNew').addEventListener('click', function () { if (!impRes) return; closeModal('mImport'); openNew(impRes.test); });

  /* --------------------------- słówka z podręczników --------------------------- */
  var books = null, wMode = 'quick';
  function isSent(s) { return typeof s === 'string' && /\p{L}/u.test(s) && /\s/.test(s.trim()) && s.trim().length > 6; }
  function sentOf(w) {
    if (w[2] && !isSent(w[2]) && (isSent(w[3]) || isSent(w[4]))) return w[4] || '';
    if (isSent(w[2]) || isSent(w[3])) return w[3] || '';
    return '';
  }
  async function loadBooks() {
    if (books) return books;
    if (typeof BOOKS === 'undefined') { await loadScript('data.js'); await loadScript('book-access.js'); }   // 🔒 tylko podręczniki tej osoby
    var all = Object.keys(BOOKS).map(function (k) { return BOOKS[k]; }).filter(function (b) { return b && b.units && !b._isMyBook && b.id; });
    if (!me.admin && sb) {
      var assigned = {}, ov = {};
      try { var r1 = await sb.from('user_books').select('book_id').eq('user_id', me.uid); (r1.data || []).forEach(function (x) { assigned[x.book_id] = 1; }); } catch (e) { }
      try { var r2 = await sb.from('book_access_overrides').select('book_id,visible_to_teacher,visible_to_parent,tier'); (r2.data || []).forEach(function (x) { ov[x.book_id] = x; }); } catch (e) { }
      all = all.filter(function (b) {   // jak bookAllowedForMe() w app.html
        if (assigned[b.id]) return true;
        var o = ov[b.id], vis, tier;
        if (o) { vis = me.parent ? o.visible_to_parent : o.visible_to_teacher; tier = o.tier === 'premium' ? 'premium' : 'free'; }
        else {
          var adminOnly = b.adminOnly === true, cg = !adminOnly && (b.schoolType === 'courses' || b.schoolType === 'grammar' || b.schoolType === 'other');
          vis = cg ? true : (b.defaultAccess === true && !adminOnly); tier = cg ? 'premium' : 'free';
        }
        return !!vis && (tier !== 'premium' || me.premium);
      });
    }
    var LANG = { en: '🇬🇧 Angielski', fr: '🇫🇷 Francuski', de: '🇩🇪 Niemiecki', ru: '🇷🇺 Rosyjski', es: '🇪🇸 Hiszpański', it: '🇮🇹 Włoski' };
    var groups = {};
    all.forEach(function (b) { var g = LANG[b.language] || '🌍 Inne'; (groups[g] = groups[g] || []).push(b); });
    var h = '<option value="">— wybierz podręcznik —</option>';
    Object.keys(groups).forEach(function (g) {
      h += '<optgroup label="' + esc(g) + '">' + groups[g].sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'pl', { numeric: true }); })
        .map(function (b) { return '<option value="' + esc(b.id) + '">' + esc((b.icon ? b.icon + ' ' : '') + b.name) + '</option>'; }).join('') + '</optgroup>';
    });
    $('wBook').innerHTML = all.length ? h : '<option value="">Brak dostępnych podręczników</option>';
    books = all;
    return books;
  }
  function renderUnits() {
    var b = typeof BOOKS !== 'undefined' ? BOOKS[$('wBook').value] : null;
    if (!b) { $('wUnits').innerHTML = ''; $('wUnitsInfo').textContent = 'Zaznacz rozdziały:'; return wStat(); }
    $('wUnits').innerHTML = Object.keys(b.units).map(function (k) {
      var u = b.units[k], n = (u.words || []).length;
      return n ? '<label><input type="checkbox" value="' + esc(k) + '"> <span>' + esc((u.icon ? u.icon + ' ' : '') + (u.name || k)) + ' <small style="color:var(--muted)">(' + n + ')</small></span></label>' : '';
    }).join('');
    $('wUnitsInfo').textContent = 'Zaznacz rozdziały (' + b.name + '):';
    wStat();
  }
  function pickedWords() {
    var paste = $('mWords').querySelector('[data-wtab="paste"]').getAttribute('aria-selected') === 'true';
    if (paste) return { words: K.parseWords($('wText').value), lang: cur ? cur.lang : 'en', name: '' };
    var b = typeof BOOKS !== 'undefined' ? BOOKS[$('wBook').value] : null; if (!b) return { words: [], lang: 'en', name: '' };
    var units = Array.prototype.map.call($('wUnits').querySelectorAll('input:checked'), function (x) { return x.value; });
    var out = [], seen = {};
    units.forEach(function (k) {
      (b.units[k].words || []).forEach(function (w) {
        if (!Array.isArray(w) || !w[0] || !w[1]) return;
        var t = String(w[1]).trim(), pl = String(w[0]).trim(), kk = t.toLowerCase();
        if (seen[kk]) return; seen[kk] = 1;
        out.push({ t: t, pl: pl, sent: sentOf(w) });
      });
    });
    var un = units.map(function (k) { return b.units[k].name || k; });
    return { words: out, lang: b.language || 'en', name: b.name + (un.length && un.length <= 3 ? ' — ' + un.join(', ') : ''), bookId: $('wBook').value };
  }
  function wStat() {
    var p = pickedWords(), n = p.words.length;
    $('wStat').innerHTML = n ? '<span>Słówek: ' + n + '</span>' + (p.words.filter(function (w) { return w.sent; }).length ? '<span>ze zdaniami: ' + p.words.filter(function (w) { return w.sent; }).length + '</span>' : '') : '';
    $('wErr').hidden = true;
  }
  tabs('mWords', 'data-wtab', 'data-wpane', wStat);
  $('wBook').addEventListener('change', renderUnits);
  $('wUnits').addEventListener('change', wStat);
  $('wText').addEventListener('input', function () { clearTimeout(impT); impT = setTimeout(wStat, 250); });
  $('wAllUnits').addEventListener('click', function () {
    var cb = $('wUnits').querySelectorAll('input'), all = Array.prototype.every.call(cb, function (x) { return x.checked; });
    cb.forEach(function (x) { x.checked = !all; }); wStat();
  });
  function openWords(m) {
    wMode = m;
    var pick = m === 'pick';
    $('mWords').style.zIndex = pick ? 40 : '';
    $('mWordsT').textContent = pick ? '📚 Słówka z podręcznika' : '⚡ Szybki test ze słówek';
    $('mWordsSub').hidden = pick;
    $('mWords').querySelector('[data-wtab="paste"]').hidden = pick;
    $('wOpts').hidden = pick;
    $('wAppend').hidden = pick || !cur; $('wNew').hidden = pick; $('wUse').hidden = !pick;
    if (pick) selTab($('mWords'), 'data-wtab', 'data-wpane', 'book');
    $('wErr').hidden = true;
    openModal('mWords');
    loadBooks().then(function () { if ($('wBook').value) wStat(); }).catch(function (e) { $('wErr').hidden = false; $('wErr').textContent = e.message || String(e); });
  }
  function wErr(msg) { $('wErr').hidden = false; $('wErr').textContent = msg; }
  function quick() {
    var p = pickedWords(), k = +$('wK').value || 4;
    if (p.words.length < k) { wErr(p.words.length ? 'Za mało słówek — potrzeba co najmniej ' + k + '.' : 'Wybierz rozdziały albo wklej słówka.'); return null; }
    var wide = p.bookId && typeof sfBookPool === 'function' ? sfBookPool(p.bookId) : [];   // 🎯 podobne złe odpowiedzi także z całego podręcznika
    try { return K.quickVocab(p.words, { count: Math.max(4, Math.min(60, +$('wCount').value || 20)), options: k, lang: p.lang, wide: wide, title: p.name ? 'Test: ' + p.name : 'Test ze słówek' }).test; }
    catch (e) { wErr(e.message); return null; }
  }
  $('wNew').addEventListener('click', function () { var t = quick(); if (t) { closeModal('mWords'); openNew(t); } });
  $('wAppend').addEventListener('click', function () { var t = quick(); if (t && cur) { closeModal('mWords'); appendToCur(t); } });
  $('wUse').addEventListener('click', function () {
    var p = pickedWords(); if (!p.words.length) return wErr('Zaznacz co najmniej jeden rozdział.');
    var ta = $('aWords'), cur0 = ta.value.trim();
    ta.value = (cur0 ? cur0 + '\n' : '') + p.words.slice(0, 150).map(function (w) { return w.t + ' - ' + w.pl; }).join('\n');
    if (p.lang && $('aLang').querySelector('option[value="' + p.lang + '"]')) $('aLang').value = p.lang;
    aWordsInfo(); closeModal('mWords');
  });

  /* ------------------------------------ AI ------------------------------------ */
  var conv = { text: '', images: [], keyText: '', keyImages: [], busy: null }, aTab = 'make';
  tabs('mAI', 'data-atab', 'data-apane', function (v) { aTab = v; $('aGo').textContent = v === 'convert' ? '🤖 Zamień na test' : '🤖 Przygotuj test'; $('aErr').hidden = true; });
  function aWordsInfo() { var n = K.parseWords($('aWords').value).length; $('aWordsInfo').textContent = n ? 'słówek: ' + n + (n > 150 ? ' (AI dostanie pierwsze 150)' : '') : ''; }
  $('aWords').addEventListener('input', aWordsInfo);
  $('aFromBook').addEventListener('click', function () { openWords('pick'); });
  function aiDenied() {
    $('mResultT').textContent = '🔒 AI dla nauczycieli z Premium';
    $('rStat').innerHTML = '';
    $('rHint').innerHTML = 'Tworzenie testów z AI jest dostępne dla kont nauczyciela z planem Premium. Możesz za to wpisywać pytania sam, wklejać je (📥 Importuj) i robić ⚡ szybkie testy ze słówek — bez ograniczeń.';
    $('rAppend').hidden = $('rNew').hidden = true;
    openModal('mResult');
  }
  function openAI(tab) {
    if (!me.ai) return aiDenied();
    if (cur && $('aLang').querySelector('option[value="' + cur.lang + '"]')) $('aLang').value = cur.lang;
    $('aErr').hidden = true; $('aBusy').hidden = true;
    $('aLimitInfo').textContent = 'Limit: 30 testów z AI dziennie.';
    selTab($('mAI'), 'data-atab', 'data-apane', tab || aTab); aTab = tab || aTab;
    $('aGo').textContent = aTab === 'convert' ? '🤖 Zamień na test' : '🤖 Przygotuj test';
    openModal('mAI');
  }

  // --- odczyt plików: PDF (pdf.js), DOCX (mammoth), zdjęcia ---
  function fileKind(f) {
    var n = (f.name || '').toLowerCase();
    if (/pdf/.test(f.type) || /\.pdf$/.test(n)) return 'pdf';
    if (/wordprocessingml/.test(f.type) || /\.docx$/.test(n)) return 'docx';
    if (/^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/.test(n)) return 'img';
    if (/\.doc$/.test(n)) return 'doc';
    if (/^text\//.test(f.type) || /\.txt$/.test(n)) return 'txt';
    return '';
  }
  function canvasJpeg(cv) { return cv.toDataURL('image/jpeg', 0.78); }
  function scaleCanvas(src, w, h, max) {
    var s = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas');
    cv.width = Math.round(w * s); cv.height = Math.round(h * s);
    var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0, cv.width, cv.height);
    return cv;
  }
  function imageToJpeg(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { try { res(canvasJpeg(scaleCanvas(img, img.naturalWidth, img.naturalHeight, 1500))); } catch (e) { rej(e); } URL.revokeObjectURL(url); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Nie mogę odczytać zdjęcia „' + file.name + '” — zapisz je jako JPG lub PNG.')); };
      img.src = url;
    });
  }
  async function pdfExtract(file, wantImages, maxImages) {
    await loadScript(PDFJS);
    var lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
    var doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    var pages = Math.min(doc.numPages, 20), text = [], images = [];
    for (var p = 1; p <= pages; p++) {
      var page = await doc.getPage(p), tc = await page.getTextContent(), rows = [], lastY = null, line = '';
      tc.items.forEach(function (it) {
        if (!('str' in it)) return;
        var y = Math.round(it.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 2) { rows.push(line); line = ''; }
        line += (line && it.str && !/\s$/.test(line) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
        if (it.hasEOL) { rows.push(line); line = ''; lastY = null; return; }
        lastY = y;
      });
      if (line) rows.push(line);
      var pt = rows.map(function (r) { return r.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join('\n');
      text.push(pt);
      if ((wantImages || pt.length < 60) && images.length < maxImages) {
        var vp = page.getViewport({ scale: 1 }), sc = 1500 / Math.max(vp.width, vp.height), v2 = page.getViewport({ scale: sc });
        var cv = document.createElement('canvas'); cv.width = Math.round(v2.width); cv.height = Math.round(v2.height);
        var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        await page.render({ canvasContext: g, viewport: v2 }).promise;
        images.push(canvasJpeg(cv));
      }
    }
    return { text: text.join('\n\n').trim(), images: images, pages: doc.numPages };
  }
  function htmlToText(html) {
    var d = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html'), out = [];
    function inline(n) {
      if (n.nodeType === 3) return n.nodeValue;
      if (n.nodeType !== 1) return '';
      var t = Array.prototype.map.call(n.childNodes, inline).join('');
      var tag = n.tagName;
      if ((tag === 'STRONG' || tag === 'B') && t.trim()) return '**' + t.trim() + '**' + (/\s$/.test(t) ? ' ' : '');
      if (tag === 'U' && t.trim()) return '__' + t.trim() + '__';
      if (tag === 'BR') return '\n';
      return t;
    }
    function block(n, pre) {
      Array.prototype.forEach.call(n.children, function (c) {
        var tag = c.tagName;
        if (tag === 'TABLE') { c.querySelectorAll('tr').forEach(function (tr) { out.push(Array.prototype.map.call(tr.children, function (td) { return inline(td).replace(/\s+/g, ' ').trim(); }).join(' | ')); }); out.push(''); }
        else if (tag === 'UL' || tag === 'OL') { Array.prototype.forEach.call(c.children, function (li, i) { out.push((tag === 'OL' ? (i + 1) + '. ' : '- ') + inline(li).replace(/\s+/g, ' ').trim()); }); }
        else if (/^H\d$/.test(tag) || tag === 'P' || tag === 'LI') out.push((pre || '') + inline(c).replace(/[ \t]+/g, ' ').trim());
        else block(c, pre);
      });
    }
    block(d.body.firstChild);
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  async function docxExtract(file) {
    await loadScript(MAMMOTH);
    var r = await window.mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    return htmlToText(r.value || '');
  }
  async function extractFiles(files, forKey) {
    var text = [], images = [], names = [], maxImg = forKey ? 2 : 8, wantImgs = !forKey && files.length === 1 && fileKind(files[0]) === 'pdf';
    for (var i = 0; i < files.length; i++) {
      var f = files[i], k = fileKind(f);
      if (f.size > 25 * 1024 * 1024) throw new Error('Plik „' + f.name + '” jest za duży (max 25 MB).');
      if (k === 'doc') throw new Error('Stary format Word (.doc) — zapisz plik jako .docx (Plik → Zapisz jako → Dokument programu Word) albo jako PDF.');
      if (k === 'pdf') {
        var r = await pdfExtract(f, false, maxImg - images.length);
        // krótkie testy z PDF: obrazy stron pomagają AI przy tabelach, obrazkach i dopasowaniach
        if (wantImgs && r.text && r.pages <= 4) { var r2 = await pdfExtract(f, true, maxImg - images.length); r.images = r2.images; }
        text.push(r.text); images = images.concat(r.images); names.push('📄 ' + f.name + ' — stron: ' + r.pages + (r.pages > 20 ? ' (odczytano 20)' : '') + (r.images.length ? ', obrazów stron: ' + r.images.length : '') + (r.text ? '' : ' (skan — AI przeczyta obrazy)'));
      } else if (k === 'docx') { var t = await docxExtract(f); text.push(t); names.push('📝 ' + f.name + ' — znaków: ' + t.length); }
      else if (k === 'img') { if (images.length >= maxImg) { names.push('⚠ ' + f.name + ' — pominięto (najwyżej ' + maxImg + ' zdjęć)'); continue; } images.push(await imageToJpeg(f)); names.push('🖼️ ' + f.name); }
      else if (k === 'txt') { var tt = await readTextFile(f); text.push(tt); names.push('📃 ' + f.name); }
      else names.push('⚠ ' + f.name + ' — nieobsługiwany format');
    }
    return { text: text.filter(Boolean).join('\n\n').trim(), images: images.slice(0, maxImg), names: names };
  }
  function showConvFiles() {
    $('aThumbs').innerHTML = conv.images.concat(conv.keyImages).map(function (u) { return '<img alt="" src="' + u + '">'; }).join('');
  }
  $('aFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || []); this.value = '';
    if (!files.length) return;
    $('aErr').hidden = true; $('aFiles').innerHTML = '<span>⏳ Odczytuję plik…</span>';
    conv.busy = extractFiles(files, false).then(function (r) {
      conv.text = r.text; conv.images = r.images; $('aText').value = r.text;
      $('aFiles').innerHTML = r.names.map(function (n) { return '<span>' + esc(n) + '</span>'; }).join('');
      showConvFiles();
      if (!r.text && !r.images.length) throw new Error('Nie znalazłem treści w pliku.');
    }).catch(function (e) { $('aFiles').innerHTML = ''; $('aErr').hidden = false; $('aErr').textContent = e.message || String(e); conv.text = ''; conv.images = []; })
      .finally(function () { conv.busy = null; });
  });
  $('aKeyFile').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || []); this.value = '';
    if (!files.length) return;
    conv.busy = extractFiles(files, true).then(function (r) {
      conv.keyImages = r.images;
      if (r.text) $('aKey').value = ($('aKey').value.trim() ? $('aKey').value.trim() + '\n' : '') + r.text;
      showConvFiles();
      toast(r.text ? 'Wczytano klucz odpowiedzi.' : r.images.length ? 'Klucz ze zdjęcia — AI odczyta go z obrazu.' : 'Nie znalazłem treści w pliku klucza.');
    }).catch(function (e) { $('aErr').hidden = false; $('aErr').textContent = e.message || String(e); })
      .finally(function () { conv.busy = null; });
  });

  async function callAI(body) {
    var r = await sb.functions.invoke('ai', { body: body });
    if (r.error) {
      var msg = r.error.message || 'Błąd AI.';
      try { var b = r.error.context && typeof r.error.context.json === 'function' ? await r.error.context.json() : null; if (b && b.message) msg = b.message; } catch (e) { }
      if (/Failed to send|FunctionsFetchError|not found|404/i.test(msg)) msg = 'Funkcja AI nie jest jeszcze wdrożona w Supabase (Edge Function „ai”).';
      if (/Nieznana akcja/.test(msg)) msg = me.admin ? 'Zaktualizuj funkcję AI w Supabase — wklej nową wersję pliku supabase/functions/ai/index.ts.' : 'Tworzenie testów z AI jest jeszcze przygotowywane — spróbuj później.';
      throw new Error(msg);
    }
    if (r.data && r.data.error) throw new Error(r.data.message || r.data.error);
    return r.data || {};
  }
  var aiRes = null;
  $('aGo').addEventListener('click', async function () {
    var btn = this, err = $('aErr'); err.hidden = true;
    var body;
    if (aTab === 'make') {
      var words = K.parseWords($('aWords').value).slice(0, 150).map(function (w) { return { t: w.t, pl: w.pl }; });
      var grammar = $('aGrammar').value.trim(), topic = $('aTopic').value.trim();
      if (!words.length && !grammar && !topic) { err.hidden = false; err.textContent = 'Wpisz słówka, zagadnienie gramatyczne albo temat testu.'; return; }
      var types = []; if ($('aAbc').checked) types.push('abc'); if ($('aTf').checked) types.push('tf'); if (!types.length) types.push('abc');
      var count = Math.max(5, Math.min(40, +$('aCount').value || 15));
      body = { action: 'test', mode: 'make', words: words, grammar: grammar, topic: topic, grade: $('aGrade').value.trim(), count: count,
        options: +$('aK').value || 4, types: types, open: Math.max(0, Math.min(10, count - 1, +$('aOpen').value || 0)), level: $('aLevel').value, lang: $('aLang').value, notes: $('aNotes').value.trim() };
    } else {
      if (conv.busy) { $('aBusy').hidden = false; $('aBusyT').textContent = 'Odczytuję plik…'; try { await conv.busy; } catch (e) { } }
      var text = $('aText').value.trim();
      if (!text && !conv.images.length) { $('aBusy').hidden = true; err.hidden = false; err.textContent = 'Najpierw wybierz plik z testem (PDF, DOCX albo zdjęcia stron).'; return; }
      var imgs = conv.images.concat(conv.keyImages).slice(0, 8);
      var keyTxt = $('aKey').value.trim();
      if (conv.keyImages.length) keyTxt = (keyTxt ? keyTxt + '\n' : '') + '(Klucz odpowiedzi jest także na ostatni' + (conv.keyImages.length > 1 ? 'ch zdjęciach' : 'm zdjęciu') + '.)';
      body = { action: 'test', mode: 'convert', text: text.slice(0, 40000), key: keyTxt.slice(0, 10000), images: imgs, lang: $('aLang').value, notes: $('aNotes').value.trim() };
    }
    btn.disabled = true; $('aBusy').hidden = false;
    var t0 = Date.now(), tick = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); $('aBusyT').textContent = (aTab === 'convert' ? 'AI czyta Twój test i układa go w zadania' : 'AI przygotowuje test') + '… ' + s + ' s' + (s > 25 ? ' (dłuższe testy trwają do 2 minut)' : ''); }, 1000);
    $('aBusyT').textContent = aTab === 'convert' ? 'AI czyta Twój test i układa go w zadania…' : 'AI przygotowuje test…';
    try {
      var data = await callAI(body);
      var res = K.fromAI(data, body.mode);
      if (!res.stats.n) throw new Error('AI nie przygotowało pytań — spróbuj ponownie.');
      if (body.mode === 'make') res.test.lang = body.lang;
      aiRes = res;
      closeModal('mAI');
      showResult(res, body.mode === 'convert'
        ? 'Sprawdź test w edytorze. ' + (res.stats.check ? 'Odpowiedzi oznaczone ⚠ AI ustaliło samo (nie było ich w kluczu) albo zadania nie dało się zamienić na kratki A–F — sprawdź je.' : 'Poprawne odpowiedzi pochodzą z klucza.')
        : 'Przejrzyj pytania przed drukiem — AI może się pomylić. Wyjaśnienia 💡 przy pytaniach trafią do klucza.');
    } catch (e) { err.hidden = false; err.textContent = e.message || String(e); }
    finally { clearInterval(tick); btn.disabled = false; $('aBusy').hidden = true; }
  });
  function showResult(res, hint) {
    var st = res.stats;
    $('mResultT').textContent = '✅ Test gotowy';
    $('rStat').innerHTML = '<span>' + qn(st.n) + '</span><span>A/B/C: ' + st.abc + '</span>' + (st.open ? '<span>otwartych: ' + st.open + '</span>' : '') + (st.check ? '<span class="w">⚠ do sprawdzenia: ' + st.check + '</span>' : '');
    $('rHint').textContent = hint || '';
    $('rAppend').hidden = !cur; $('rNew').hidden = false;
    openModal('mResult');
  }
  $('rAppend').addEventListener('click', function () { if (!aiRes || !cur) return; closeModal('mResult'); appendToCur(aiRes.test); aiRes = null; });
  $('rNew').addEventListener('click', function () { if (!aiRes) return; closeModal('mResult'); openNew(aiRes.test); aiRes = null; });

  /* ---------------------------------- przyciski ---------------------------------- */
  $('btnNew').addEventListener('click', function () { openNew(K.blankTest('Nowy test')); });
  $('btnLibAI').addEventListener('click', function () { openAI('make'); });
  $('btnEdAI').addEventListener('click', function () { openAI(); });
  $('btnLibWords').addEventListener('click', function () { openWords('quick'); });
  $('btnEdWords').addEventListener('click', function () { openWords('quick'); });
  $('btnLibImport').addEventListener('click', openImport);
  $('btnEdImport').addEventListener('click', openImport);

  /* ---------------------------------- start ---------------------------------- */
  (window.TSGate ? window.TSGate.ready : Promise.resolve(null)).then(async function (info) {
    if (info) me = info;
    sb = window.supabase && typeof window.supabase.from === 'function' ? window.supabase : null;
    if (!me.ai) { $('btnLibAI').classList.add('lock'); $('libAIsub').textContent = '🔒 Dla nauczycieli z planem Premium'; $('btnEdAI').classList.add('lock'); }
    if (!sb) setLocalMode();
    await loadLib();
    route();
  });
})();
