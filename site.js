'use strict';
// ═══════════════════════════════════════════════════════════════
//  SOWIE FISZKI — wspólny skrypt stron publicznych (wczytywany w <head>, bez defer)
//  · promocja Premium: klasa „promo” na <html> do 31.01.2027 włącznie — napisy .p-on / .p-off w site.css
//    (ta sama data co PROMO_END w db.js; po niej strony same wracają do „30 dni za darmo”)
//  · menu na telefonie, zaznaczenie bieżącej strony, wejście bez konta (a[data-gosc], .gp), 🔊 i druk na listach słówek
// ═══════════════════════════════════════════════════════════════
(function () {
  var PROMO_END = new Date(2027, 1, 1).getTime();   // pierwszy dzień po promocji
  if (Date.now() < PROMO_END) document.documentElement.classList.add('promo');

  // Wejście bez konta: aplikacja rozpoznaje gościa po sessionStorage „fiszki_user” (jak przycisk na /login).
  // Zalogowana osoba zostaje na swoim koncie.
  function guest() {
    try {
      if (sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist')) return;
      for (var i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) return;
      sessionStorage.setItem('fiszki_user', '__guest__');
    } catch (e) {}
  }

  document.addEventListener('click', function (e) {
    var t = e.target, a = t.closest && t.closest('a[data-gosc]');
    if (a) guest();
    var sy = t.closest && t.closest('.sy'); if (sy) { say(sy); return; }
    if (t.closest && t.closest('[data-print]')) { print(); return; }
    var sn = document.querySelector('.sn'); if (!sn) return;
    var more = sn.querySelector('.sn-more');
    if (t.closest('.sn-burger')) { menu(!sn.classList.contains('open')); return; }
    if (t.closest('.sn-menu a')) { menu(false); if (more && innerWidth > 1070) more.open = false; return; }
    if (!t.closest('.sn')) { menu(false); if (more && innerWidth > 1070) more.open = false; }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var sn = document.querySelector('.sn'), more = sn && sn.querySelector('.sn-more');
    if (sn && sn.classList.contains('open')) { menu(false); sn.querySelector('.sn-burger').focus(); }
    else if (more && more.open && innerWidth > 1070) { more.open = false; more.querySelector('summary').focus(); }
  });

  function menu(on) {
    var sn = document.querySelector('.sn'), b = sn && sn.querySelector('.sn-burger'), more = sn && sn.querySelector('.sn-more');
    if (!b) return;
    if (on && more) more.open = true;
    sn.classList.toggle('open', on);
    b.setAttribute('aria-expanded', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? 'Zamknij menu' : 'Otwórz menu');
  }

  // Listy słówek (gen-seo.mjs): przycisk 🔊 przy słówku i drukowanie
  var SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15 9.2a4 4 0 0 1 0 5.6M18 6.5a8 8 0 0 1 0 11"/></svg>';
  function voices(lang) {
    var v = speechSynthesis.getVoices().filter(function (x) { return x.lang.replace('_', '-') === lang; });
    return v.filter(function (x) { return /natural|google/i.test(x.name); })[0] || v[0] || null;
  }
  function say(b) {
    var td = b.closest('td'), tr = td.parentNode, lang = td.closest('table').dataset.l, iv = td.closest('table').classList.contains('iv');
    var t = iv ? [].slice.call(tr.cells, 0, 3).map(function (c) { return c.textContent.trim(); }).join(', ') : td.textContent.trim();
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t.replace(/\s*\/\s*/g, ', ')); u.lang = lang; u.rate = .9; var v = voices(lang); if (v) u.voice = v;
    document.querySelectorAll('.sy.on').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on');
    u.onend = u.onerror = function () { b.classList.remove('on'); };
    speechSynthesis.speak(u);
  }
  function speakers() {
    if (!('speechSynthesis' in window) || !document.querySelector('table.wt')) return;
    speechSynthesis.getVoices();
    document.querySelectorAll('table.wt td.f').forEach(function (td) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'sy'; b.innerHTML = SPK; b.setAttribute('aria-label', 'Posłuchaj: ' + td.textContent.trim()); td.appendChild(b);
    });
  }

  // „Zacznij od razu, bez konta”: język + klasa → adres podręcznika
  var SUF = { en: '', fr: 'Fr', de: 'De', ru: 'Ru', es: 'Es', it: 'It' };
  function picker(box) {
    var go = box.querySelector('.gp-go');
    function upd() {
      var l = (box.querySelector('input[name=gpL]:checked') || {}).value || 'en', k = (box.querySelector('input[name=gpK]:checked') || {}).value || '4';
      var id = /^s/.test(k) ? 'start' + (SUF[l] || 'En') + k.slice(1) : 'klasa' + k + SUF[l];
      go.setAttribute('href', '/app?gosc=1#/book/' + id);
    }
    box.addEventListener('change', upd); upd();
  }

  function ready() {
    var p = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/home';
    if (p === '/index') p = '/login';
    document.querySelectorAll('.sn-menu a').forEach(function (a) {
      var h = a.getAttribute('href'); if (h.indexOf('#') > -1) return;
      h = h.replace(/\.html$/, '').replace(/\/$/, '');
      if (h === p) a.setAttribute('aria-current', 'page');
    });
    document.querySelectorAll('.gp').forEach(picker);
    speakers();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
