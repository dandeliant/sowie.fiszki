// 🔒 Podręczniki na stronach poza aplikacją (gry, luźne fiszki, karty pracy, słowniczek…).
// Wczytywany zaraz po data.js.
//  1. Dokłada podręczniki z bazy (dodane w aplikacji przez admina / nauczyciela, 🔒 prywatne #119)
//     i poprawki słówek admina — z kopii, którą zapisuje db.js (localStorage['fiszki_admin_data'],
//     tylko gdy kopia należy do zalogowanej osoby: pole own = login). Kopia zawiera to, co baza (RLS)
//     pokazała tej osobie, więc nie ma w niej cudzych prywatnych podręczników.
//     Ta sama logika co _applyAdminData w db.js — zmieniasz jedno, zmień drugie.
//  2. Zostawia w BOOKS tylko podręczniki, które ta osoba widzi w aplikacji. Listę zapisuje app.html
//     (_sfSaveBookAccess → localStorage['fiszki_book_access'] = { u: login, all: admin, ids: [...], t }).
//     Gość, wejście bez aplikacji (np. link w trybie incognito) albo lista innego konta →
//     tylko podręczniki ogólnodostępne (defaultAccess i nie adminOnly).
//  3. 📌 Moje listy (#120): zapisane listy ucznia i ostatnie „Wybrane słówka” z kopii app.html
//     (localStorage['fiszki_wlists_<login>']) jako ukryte rozdziały b.units['lst_…'] (niewyliczalne — „cały podręcznik”
//     ich nie liczy podwójnie) + opcje „📌 Moje listy” w polach wyboru rozdziału. Format i dopasowanie słówek jak `sfl` w app.html.
// Uwaga: to porządek list, nie zabezpieczenie danych — data.js jest publiczny, więc nie
// może zawierać niczego prywatnego (prywatne listy trzymaj w bazie z RLS, nie w data.js).
(function () {
  'use strict';
  if (typeof BOOKS === 'undefined' || !BOOKS) return;
  var login = '', acc = null, ad = null;
  try { login = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) {}
  try { acc = JSON.parse(localStorage.getItem('fiszki_book_access') || 'null'); } catch (e) {}
  try { ad = JSON.parse(localStorage.getItem('fiszki_admin_data') || 'null'); } catch (e) {}
  var mine = !!(acc && login && acc.u === login);

  // ── 1. podręczniki i poprawki z bazy (kopia tej samej osoby) ──
  // teksty z bazy trafiają na strony jako HTML — bez < > " (ta sama zasada co _admTxt / _admCol w db.js)
  var tx = function (s, d) { return String(s == null || s === '' ? d : s).replace(/[<>]/g, '').replace(/"/g, '”'); };
  var co = function (c) { return /^#[0-9a-f]{3,8}$/i.test(String(c || '').trim()) ? String(c).trim() : '#a29bfe'; };
  var off = function (id) { return typeof sfWydOff === 'function' && sfWydOff(id); };   // 📦 data-wyd.js niewczytany = tej osobie niepotrzebny
  if (login && login !== '__guest__' && ad && ad.own === login && Array.isArray(ad.b) && Array.isArray(ad.u) && Array.isArray(ad.w)) {
    try {
      ad.b.forEach(function (row) {
        if (!row || !row.book_id || off(row.book_id) || BOOKS[row.book_id]) return;
        BOOKS[row.book_id] = {
          id: row.book_id, name: tx(row.name, row.book_id), shortName: tx(row.short_name || row.name, row.book_id),
          icon: tx(row.icon, '📖'), color: co(row.color),
          description: tx(row.description, ''),
          lang: row.lang || 'en-GB',
          language: row.language || 'en',
          schoolType: row.school_type || 'courses',
          grade: (row.grade != null) ? row.grade : undefined,
          createdBy: row.created_by || null,
          adminOnly: row.is_private === true ? true : undefined,
          _isPrivate: row.is_private === true,
          units: {}, _isAdminBook: true
        };
      });
      ad.u.forEach(function (row) {
        var b = row && !off(row.book_id) && BOOKS[row.book_id];
        if (!b || !b.units || b.units[row.unit_key]) return;
        b.units[row.unit_key] = { name: tx(row.name, row.unit_key), icon: tx(row.icon, '📖'), color: co(row.color), words: [], _isAdminUnit: true };
      });
      ad.w.forEach(function (row) {
        var b = row && !off(row.book_id) && BOOKS[row.book_id];
        var unit = b && b.units && b.units[row.unit_key];
        if (!unit || !Array.isArray(unit.words)) return;
        var words = unit.words, i;
        if (row.original_pl) {
          for (i = 0; i < words.length; i++) if (words[i][0] === row.original_pl) break;
          if (i < words.length) {
            if (row.is_deleted) words.splice(i, 1);
            else words[i] = [row.word_pl, row.word_target].concat(words[i].slice(2));
          }
        } else if (!row.is_deleted) {
          for (i = 0; i < words.length; i++) if (words[i][0] === row.word_pl) return;
          var w = row.emoji ? [row.word_pl, row.word_target, row.emoji] : [row.word_pl, row.word_target];
          if (row.sentence_pl || row.sentence_target) w.push(row.sentence_pl || '', row.sentence_target || '');
          words.push(w);
        }
      });
    } catch (e) {}
  }

  // 🚀 kursy od zera (data.js, SF_KURS), które ta osoba może otworzyć, ale ich słówek jeszcze nie ma — dopisywane do list wyboru niżej
  window.sfKursMore = typeof SF_KURS === 'undefined' || !mine || login === '__guest__' ? [] : Object.keys(SF_KURS).filter(function (id) { return sfKursOff(id) && (acc.all === true || (Array.isArray(acc.ids) && acc.ids.indexOf(id) >= 0)); });

  // ── 2. tylko podręczniki tej osoby ──
  if (mine && acc.all === true && login !== '__guest__') return;   // admin — wszystko
  var ids = {};
  if (mine && Array.isArray(acc.ids)) acc.ids.forEach(function (id) { ids[id] = true; });
  // 🎮 gra Live: uczeń albo gość dostaje podręcznik, z którego gra klasa, także gdy nie ma go na swojej liście
  try {
    var lq = new URLSearchParams(location.search), lb = lq.get('live') && lq.get('book'), l0 = lb && BOOKS[lb];
    if (l0 && !l0.adminOnly) ids[lb] = true;
  } catch (e) {}
  Object.keys(BOOKS).forEach(function (id) {
    var b = BOOKS[id];
    if (!b || b._isMyBook) return;                                   // ✏️ własny podręcznik ucznia
    if (ids[id]) return;
    if (!mine && b.defaultAccess === true && !b.adminOnly) return;   // bez listy: tylko publiczne
    delete BOOKS[id];
  });
  // 📦 podręczniki wydawnictw spoza listy: zwykły brak, bez dociągania data-wyd.js w tle (to robi tylko app.html)
  if (typeof sfWydOff === 'function') SF_WYD.concat(typeof SF_KURS === 'undefined' ? [] : Object.keys(SF_KURS)).forEach(function (id) { if (sfWydOff(id)) delete BOOKS[id]; });
})();

(function () {
  'use strict';
  if (typeof BOOKS === 'undefined' || !BOOKS) return;
  var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  if (page === 'words' || page === 'slownik-obrazkowy') return;   // przegląd / edycja podręczników — bez list ucznia
  var login = '', C = null;
  try { login = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) {}
  try { C = JSON.parse(localStorage.getItem('fiszki_wlists_' + (!login || login === '__guest__' ? 'guest' : login)) || 'null'); } catch (e) {}
  var lists = ((C && Array.isArray(C.l)) ? C.l : []).filter(function (l) { return l && !l.del && /^lst_[a-z0-9]{6,32}$/.test(String(l.id || '')) && Array.isArray(l.words); });
  if (C && C.sel && Array.isArray(C.sel.words)) lists = [{ id: 'lst_sel', book: C.sel.book, unit: C.sel.unit, name: 'Wybrane słówka', words: C.sel.words }].concat(lists);
  // rozdział źródłowy listy — do statystyk gier i „Teraz online” (nazwę listy widzi tylko uczeń)
  window.sfListUnit = function (book, unit) {
    if (!/^lst_/.test(String(unit || ''))) return unit;
    for (var i = 0; i < lists.length; i++) if (lists[i].id === unit && lists[i].book === book) return lists[i].unit;
    return 'all';
  };
  // ── 🌍 lista podręczników w grupach według języka (sfGroupBooks) i napisy zależne od języka podręcznika (data-lt) — data.js ──
  if (typeof sfGroupBooks === 'function') {
    var gDue = false, gVal = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').get;
    var gRun = function () {
      gDue = false;
      var all = document.querySelectorAll('select');
      for (var i = 0; i < all.length; i++) { if (window.sfKursMore && sfKursMore.indexOf(gVal.call(all[i])) >= 0) continue; try { sfGroupBooks(all[i]); var b = BOOKS[gVal.call(all[i])]; if (b) sfLangUi(document, b.language || 'en'); } catch (e) {} }
    };
    var gLater = function () { if (!gDue) { gDue = true; setTimeout(gRun, 0); } };
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].target && ms[i].target.nodeName === 'SELECT') { gLater(); return; } }).observe(document, { childList: true, subtree: true });
    document.addEventListener('change', gLater, true);
    document.addEventListener('DOMContentLoaded', gLater);
  }

  // ── 🚀 kursy od zera w polu podręcznika: ich słówka są w osobnych plikach, więc wybór otwiera stronę z ?book= (data.js wczyta wtedy ten kurs) ──
  if (window.sfKursMore && sfKursMore.length && page !== 'words') {
    var kDue = false, kVal = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').get;
    var kRun = function () {
      kDue = false;
      [].forEach.call(document.querySelectorAll('select'), function (s) {
        if (s.querySelector('[data-kurs]')) return;
        var n = 0; for (var i = 0; i < s.options.length && n < 5; i++) { var v = s.options[i].value; if (v && v !== 'all' && sfKursMore.indexOf(v) < 0 && BOOKS[v]) n++; }
        if (n < 5) return;
        var g = document.createElement('optgroup'); g.label = '🚀 Kursy od zera'; g.setAttribute('data-kurs', '1');
        sfKursMore.forEach(function (id) { var b = sfKursInfo(id), o = document.createElement('option'); o.value = id; o.textContent = b.icon + ' ' + b.name; g.appendChild(o); });
        var cur = s.selectedIndex; s.appendChild(g); if (cur >= 0) s.selectedIndex = cur;
      });
    };
    var kLater = function () { if (!kDue) { kDue = true; setTimeout(kRun, 60); } };   // po ułożeniu listy w grupy językowe
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (ms[i].target && ms[i].target.nodeName === 'SELECT') { kLater(); return; } }).observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', kLater);
    document.addEventListener('change', function (e) {
      var s = e.target, id = s && s.nodeName === 'SELECT' ? kVal.call(s) : ''; if (!id || sfKursMore.indexOf(id) < 0) return;
      e.stopImmediatePropagation();
      var u = new URL(location.href); u.searchParams.set('book', id); u.searchParams.delete('unit'); location.href = u.href;
    }, true);
  }

  window.sfApplyLists = function () {};
  if (!lists.length) return;
  var clean = function (s) { return String(s == null ? '' : s).replace(/[<>]/g, '').replace(/"/g, '”').slice(0, 40) || 'Moja lista'; };

  function srcWords(b, uk) {
    if (uk !== 'all') return (b.units[uk] && b.units[uk].words) || [];
    var out = []; Object.keys(b.units).forEach(function (k) { out = out.concat(b.units[k].words || []); }); return out;
  }
  function words(l) {
    var b = BOOKS[l.book]; if (!b || !b.units) return [];
    var src = srcWords(b, l.unit), used = {}, out = [], left = [];
    var find = function (fn) { for (var i = 0; i < src.length; i++) if (!used[i] && src[i] && fn(src[i])) { used[i] = 1; out.push(i); return true; } return false; };
    l.words.forEach(function (w) { if (w && !find(function (x) { return x[0] === w[0] && x[1] === w[1]; })) left.push(w); });
    left.forEach(function (w) { if (!find(function (x) { return x[0] === w[0]; })) find(function (x) { return x[1] === w[1]; }); });
    return out.sort(function (a, c) { return a - c; }).map(function (i) { return src[i]; });
  }
  window.sfApplyLists = function () {
    lists.forEach(function (l) {
      var b = BOOKS[l.book]; if (!b || !b.units) return;
      var memo = null;
      Object.defineProperty(b.units, l.id, { enumerable: false, configurable: true, get: function () {
        if (memo && Date.now() - memo.t < 1200) return memo.v;
        memo = { t: Date.now(), v: { name: clean(l.name), icon: '📌', color: '#a29bfe', words: words(l), _isList: true } };
        return memo.v;
      } });
    });
  };
  window.sfApplyLists();

  // ── pola wyboru rozdziału: grupa „📌 Moje listy” (strony gier budują listę z Object.keys(units)) ──
  function bookOf(sel) {   // podręcznik wybrany w innym polu tej strony, którego rozdziały są w tym polu
    var all = document.querySelectorAll('select');
    for (var i = 0; i < all.length; i++) {
      var b = all[i] !== sel && BOOKS[getVal(all[i])]; if (!b || !b.units) continue;
      var ks = Object.keys(b.units), n = 0;
      for (var j = 0; j < sel.options.length && n < Math.min(2, ks.length); j++) if (ks.indexOf(sel.options[j].value) >= 0) n++;
      if (ks.length && n >= Math.min(2, ks.length)) return getVal(all[i]);
    }
    return null;
  }
  function addOpts(sel, bookId) {
    var mine = lists.filter(function (l) { return l.book === bookId && BOOKS[bookId] && BOOKS[bookId].units[l.id] && BOOKS[bookId].units[l.id].words.length; });
    var g = sel.querySelector('optgroup[data-wl]');
    if (g && g.getAttribute('data-wl') === bookId) return;
    if (g) g.remove();
    if (!mine.length) return;
    g = document.createElement('optgroup'); g.label = '📌 Moje listy'; g.setAttribute('data-wl', bookId);
    mine.forEach(function (l) { var o = document.createElement('option'); o.value = l.id; o.textContent = '📌 ' + clean(l.name) + ' (' + BOOKS[bookId].units[l.id].words.length + ')'; g.appendChild(o); });
    var cur = sel.selectedIndex; sel.appendChild(g); if (cur >= 0) sel.selectedIndex = cur;
  }
  var d = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  function getVal(sel) { return d.get.call(sel); }
  // strona ustawia rozdział z adresu (?unit=lst_…) zaraz po zbudowaniu pola — dołóż wtedy opcję
  Object.defineProperty(HTMLSelectElement.prototype, 'value', { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) {
    if (typeof v === 'string' && v.indexOf('lst_') === 0) {
      for (var i = 0; i < lists.length; i++) if (lists[i].id === v) { try { addOpts(this, lists[i].book); } catch (e) {} break; }
    }
    d.set.call(this, v);
  } });
  function scan() {
    var all = document.querySelectorAll('select');
    for (var i = 0; i < all.length; i++) { try { var b = bookOf(all[i]); if (b) addOpts(all[i], b); } catch (e) {} }
  }
  var due = false;
  function later() { if (due) return; due = true; setTimeout(function () { due = false; scan(); }, 30); }
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) if (ms[i].target && ms[i].target.nodeName === 'SELECT') { later(); return; }
  }).observe(document, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', later);
})();
