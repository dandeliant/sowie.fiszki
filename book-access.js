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
  if (login && login !== '__guest__' && ad && ad.own === login && Array.isArray(ad.b) && Array.isArray(ad.u) && Array.isArray(ad.w)) {
    try {
      ad.b.forEach(function (row) {
        if (!row || !row.book_id || BOOKS[row.book_id]) return;
        BOOKS[row.book_id] = {
          id: row.book_id, name: row.name, shortName: row.short_name || row.name,
          icon: row.icon || '📖', color: row.color || '#a29bfe',
          description: row.description || '',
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
        var b = row && BOOKS[row.book_id];
        if (!b || !b.units || b.units[row.unit_key]) return;
        b.units[row.unit_key] = { name: row.name, icon: row.icon || '📖', color: row.color || '#a29bfe', words: [], _isAdminUnit: true };
      });
      ad.w.forEach(function (row) {
        var b = row && BOOKS[row.book_id];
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

  // ── 2. tylko podręczniki tej osoby ──
  if (mine && acc.all === true && login !== '__guest__') return;   // admin — wszystko
  var ids = {};
  if (mine && Array.isArray(acc.ids)) acc.ids.forEach(function (id) { ids[id] = true; });
  Object.keys(BOOKS).forEach(function (id) {
    var b = BOOKS[id];
    if (!b || b._isMyBook) return;                                   // ✏️ własny podręcznik ucznia
    if (ids[id]) return;
    if (!mine && b.defaultAccess === true && !b.adminOnly) return;   // bez listy: tylko publiczne
    delete BOOKS[id];
  });
})();
