// 🔒 Podręczniki na stronach poza aplikacją (gry, luźne fiszki, karty pracy, słowniczek…).
// Wczytywany zaraz po data.js. Zostawia w BOOKS tylko podręczniki, które ta osoba widzi
// w aplikacji. Listę zapisuje app.html (refreshBooks → localStorage['fiszki_book_access'] =
// { u: login, all: admin, ids: [...], t }).
// Gość, wejście bez aplikacji (np. link w trybie incognito) albo lista innego konta →
// tylko podręczniki ogólnodostępne (defaultAccess i nie adminOnly).
// Uwaga: to porządek w listach, nie zabezpieczenie danych — data.js jest publiczny, więc nie
// może zawierać niczego prywatnego (prywatne listy trzymaj w bazie z RLS, nie w data.js).
(function () {
  'use strict';
  if (typeof BOOKS === 'undefined' || !BOOKS) return;
  var login = '', acc = null;
  try { login = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) {}
  try { acc = JSON.parse(localStorage.getItem('fiszki_book_access') || 'null'); } catch (e) {}
  var mine = !!(acc && login && acc.u === login);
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
