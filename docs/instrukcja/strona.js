'use strict';
(function () {
  var $ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); }, by = function (id) { return document.getElementById(id); };
  var q = by('q'), qs = by('qs'), toc = by('toc'), box = by('tresc'), chs = $('.ch', box), cards = $('.ik', box), more = false;
  var fold = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l'); };
  var txt = new Map(); var body = function (c) { if (!txt.has(c)) txt.set(c, fold(c.textContent)); return txt.get(c); };
  var pl = function (n, a, b, c) { return n + ' ' + (n === 1 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c); };
  var role = function () { var r = $('input[name=rola]').filter(function (x) { return x.checked; })[0]; return r ? r.value : ''; };
  var okRole = function (el, r) { var d = el.getAttribute('data-r'); return !r || !d || d.indexOf(r) >= 0; };
  var phone = matchMedia('(max-width:999px)');
  if (phone.matches) toc.open = false;
  phone.addEventListener('change', function () { toc.open = !phone.matches; });

  // każde słowo pytania musi pasować: początek słowa w nazwie / słowach kluczowych (t) albo gdziekolwiek w treści
  function match(s, words, cutBy) { return words.every(function (w) { var x = cutBy && w.length > 4 ? w.slice(0, -cutBy) : w; return (' ' + s).search(new RegExp('[^a-z0-9]' + x.replace(/[^a-z0-9]/g, '.'))) >= 0; }); }
  function run() {
    var words = fold(q.value).split(/[^a-z0-9а-яё]+/).filter(function (w) { return w.length > 1; }), r = role(), on = words.length > 0, hit = [], rest = [];
    if (on) for (var cut = 0; cut < 3 && !hit.length && !rest.length; cut++) cards.forEach(function (c) {
      if (!okRole(c, r) || !okRole(c.closest('.ch'), r)) return;
      if (match(c.getAttribute('data-k'), words, cut)) hit.push(c); else if (match(body(c), words, cut)) rest.push(c);
    });
    var show = more || !hit.length ? hit.concat(rest) : hit;
    cards.forEach(function (c) { c.hidden = on ? show.indexOf(c) < 0 : !okRole(c, r); });
    document.body.classList.toggle('finding', on);
    chs.forEach(function (s) { s.hidden = !okRole(s, r) || (on && !$('.ik:not([hidden])', s).length); });
    $('.sub', box).forEach(function (h) { h.hidden = on; });
    $('li[data-r]', toc).forEach(function (l) { l.hidden = !okRole(l, r); });
    if (on && show.length === 1) show[0].open = true;
    by('q0').hidden = !on || show.length > 0;
    qs.hidden = !on; qs.textContent = '';
    if (on) {
      qs.textContent = show.length ? 'Znaleziono ' + pl(show.length, 'opis', 'opisy', 'opisów') + '.' : 'Brak wyników.';
      var b = document.createElement('button'); b.type = 'button';
      if (hit.length && rest.length && !more) { b.textContent = 'Pokaż też ' + pl(rest.length, 'opis', 'opisy', 'opisów') + ' z tym słowem w treści'; b.onclick = function () { more = true; run(); }; qs.appendChild(b); }
      else { b.textContent = '✕ Wyczyść'; b.onclick = function () { clear(); q.focus(); }; qs.appendChild(b); }
    }
  }
  function clear() { q.value = ''; more = false; run(); }
  var t; q.addEventListener('input', function () { more = false; clearTimeout(t); t = setTimeout(run, 120); });
  $('input[name=rola]').forEach(function (x) { x.addEventListener('change', function () { run(); try { sessionStorage.setItem('sf_ins_rola', x.value); } catch (e) {} }); });

  function go(id, push) {
    var el = id && by(id); if (!el || !(box.contains(el) || id === 'top')) return false;
    if (id === 'top') { if (phone.matches) toc.open = true; scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - 80)); return true; }
    if (el.hidden || el.closest('[hidden]') || document.body.classList.contains('finding')) {
      if (!okRole(el, role()) || !okRole(el.closest('.ch'), role())) $('input[name=rola]')[0].checked = true;
      clear();
    }
    if (el.tagName === 'DETAILS') el.open = true;
    if (push) history.pushState(null, '', '#' + id);
    el.scrollIntoView(); var f = el.tagName === 'DETAILS' ? el.firstElementChild : null; if (f) f.focus({ preventScroll: true });
    return true;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]'), b = e.target.closest('button');
    if (a && go(a.getAttribute('href').slice(1), a.getAttribute('href') !== '#top')) { e.preventDefault(); if (phone.matches && a.closest('#toc')) toc.open = false; return; }
    if (!b) return;
    var ch = b.closest('.ch');
    if (b.hasAttribute('data-all')) { var l = $('.ik:not([hidden])', ch), o = l.some(function (d) { return !d.open; }); l.forEach(function (d) { d.open = o; }); b.textContent = o ? 'Zwiń wszystko' : 'Rozwiń wszystko'; }
    else if (b.hasAttribute('data-pr')) { ch.classList.add('now'); document.body.classList.add('one'); print(); }
    else if (b.hasAttribute('data-ln')) { var u = location.origin + location.pathname + '#' + b.closest('.ik').id, ok = function () { b.textContent = '✅ Skopiowano'; setTimeout(function () { b.textContent = '🔗 Kopiuj link do tego opisu'; }, 1800); }; if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, function () { prompt('Skopiuj link:', u); }); else prompt('Skopiuj link:', u); }
  });
  cards.forEach(function (c) { c.addEventListener('toggle', function () { if (!c.open || c.querySelector('.lk')) return; var p = document.createElement('p'); p.className = 'lk no-print'; p.innerHTML = '<button type="button" class="mini" data-ln>🔗 Kopiuj link do tego opisu</button>'; c.lastElementChild.appendChild(p); }); });

  // druk: zamknięte opisy trzeba na chwilę otworzyć
  var shut = [];
  addEventListener('beforeprint', function () { shut = cards.filter(function (c) { return !c.open; }); shut.forEach(function (c) { c.open = true; }); });
  addEventListener('afterprint', function () { shut.forEach(function (c) { c.open = false; }); shut = []; document.body.classList.remove('one'); $('.now', box).forEach(function (x) { x.classList.remove('now'); }); });

  // spis treści: zaznacz rozdział na ekranie; „↑ Spis treści” na telefonie
  var up = document.querySelector('.im-up'), links = $('a', toc);
  function pos() { var c = null; chs.forEach(function (s) { if (!s.hidden && s.getBoundingClientRect().top < 160) c = s; }); links.forEach(function (a) { var on = !!c && a.getAttribute('href') === '#' + c.id; if (on !== a.hasAttribute('aria-current')) { if (on) { a.setAttribute('aria-current', 'true'); if (!phone.matches) { var r = a.getBoundingClientRect(), b = toc.getBoundingClientRect(); if (r.top < b.top + 50 || r.bottom > b.bottom - 8) toc.scrollTop += r.top - b.top - b.height / 2; } } else a.removeAttribute('aria-current'); } }); up.classList.toggle('on', scrollY > 900); }
  var wait = 0; addEventListener('scroll', function () { if (!wait) wait = requestAnimationFrame(function () { wait = 0; pos(); }); }, { passive: true });

  var dla = { uczen: 'u', rodzic: 'r', nauczyciel: 'n' }[new URLSearchParams(location.search).get('dla')], old = ''; try { old = sessionStorage.getItem('sf_ins_rola') || ''; } catch (e) {}
  $('input[name=rola]').forEach(function (x) { if (x.value === (dla || old)) x.checked = true; });
  q.value = new URLSearchParams(location.search).get('q') || '';
  run(); pos();
  var h = function () { go(decodeURIComponent(location.hash.slice(1))); }; addEventListener('hashchange', h); addEventListener('popstate', h); if (location.hash) setTimeout(h, 0);
})();
