// 🔎 Słownik (/slownik) — wygląd i obsługa strony. Dane: slownik-worker.js → slownik-core.js.
// Adresy: /slownik · /slownik/castle · /slownik/fr/bonjour · /slownik/temat/animals · ?q=… (znaki spoza ścieżki) · ?d=pl
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; };
  var jp = function (s, d) { try { var x = JSON.parse(s); return x == null ? d : x; } catch (e) { return d; } };
  var ic = function (n) { return '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; };
  var app = $('#app'), form = $('#sf'), Q = $('#q'), sug = $('#sug'), pop = $('#pop');
  var LANG = { en: ['Angielski', 'po angielsku', 'en-GB'], fr: ['Francuski', 'po francusku', 'fr-FR'], de: ['Niemiecki', 'po niemiecku', 'de-DE'], ru: ['Rosyjski', 'po rosyjsku', 'ru-RU'] };
  var L = 'en', view = { type: '' }, login = '';
  try { login = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) {}
  if (login === '__guest__') login = '';
  if (login) $('#homeA').href = '/app.html';

  // ── animacje: ten sam przełącznik co w aplikacji (fiszki_card_anim), domyślnie jak w systemie ──
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function motion() { var v = ls('fiszki_card_anim'); return v === '1' || (v !== '0' && !reduced.matches); }
  function syncAnim() { document.documentElement.classList.toggle('still', !motion()); $('#bAnim').textContent = 'Animacje: ' + (motion() ? 'włączone' : 'wyłączone'); }
  $('#bAnim').onclick = function () { ls('fiszki_card_anim', motion() ? '0' : '1'); syncAnim(); route(true); };
  syncAnim();
  function syncTheme() { var l = document.documentElement.getAttribute('data-t') === 'light'; $('#bTheme').innerHTML = ic(l ? 'moon' : 'sun'); $('meta[name=theme-color]').content = l ? '#f1eefb' : '#120c2b'; }
  $('#bTheme').onclick = function () { var t = document.documentElement.getAttribute('data-t') === 'light' ? 'dark' : 'light'; document.documentElement.setAttribute('data-t', t); ls('sf_dict_theme', t); syncTheme(); drawSky(); };
  syncTheme();

  // ── silnik ──
  var wk = null, api = null, seq = 0, wait = {}, readyFn, stats = null, ready = new Promise(function (r) { readyFn = r; });
  function call(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    return ready.then(function () { return api ? api[fn].apply(api, args) : new Promise(function (ok, no) { var id = ++seq; wait[id] = [ok, no]; wk.postMessage({ id: id, fn: fn, args: args }); }); });
  }
  function dbRows() {   // poprawki, zdjęcia i nagrania z bazy (publiczny odczyt) — najwyżej raz na 12 h na urządzenie
    var c = jp(ls('sf_dict_db'), null); if (c && c.v === 1 && Date.now() - c.t < 432e5) return Promise.resolve(c);
    if (typeof SUPABASE_URL === 'undefined') { var g = jp(ls('fiszki_sb_cfg'), null); window.SF_SB = g; } else window.SF_SB = { u: SUPABASE_URL, k: SUPABASE_ANON_KEY };
    var go = function (q) { return fetch(SF_SB.u + '/rest/v1/' + q, { headers: { apikey: SF_SB.k, Authorization: 'Bearer ' + SF_SB.k } }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); };
    var load = SF_SB ? Promise.resolve() : fetch('/supabase-config.js').then(function (r) { return r.text(); }).then(function (t) { var u = /SUPABASE_URL\s*=\s*'([^']+)'/.exec(t), k = /SUPABASE_ANON_KEY\s*=\s*'([^']+)'/.exec(t); window.SF_SB = { u: u[1], k: k[1] }; });
    var all = load.then(function () {
      return Promise.all([
        go('admin_units?select=book_id,unit_key,name,icon&limit=1000'),
        go('admin_words?select=book_id,unit_key,word_pl,word_target,original_pl,is_deleted,emoji&limit=3000'),
        go('dictionary_words?select=book_id,unit_key,word_pl,image_url&image_url=not.is.null&limit=3000'),
        go('word_audio?select=book_id,unit_key,word_pl,audio_url_en,audio_url_sent_en&limit=2000'),
        go('book_access_overrides?select=book_id,visible_to_guest'),
        go('word_sentences?select=book_id,word_pl,sentence_pl,sentence_target&updated_at=gt.2026-12-13&limit=1000')
      ]);
    }).then(function (a) {
      var h = {}; a[4].forEach(function (x) { if (x.visible_to_guest === false) h[x.book_id] = 1; });
      var o = { v: 1, t: Date.now(), u: a[0], w: a[1], img: a[2], aud: a[3], hide: h, sent: a[5] }; ls('sf_dict_db', JSON.stringify(o)); return o;
    });
    return Promise.race([all, new Promise(function (r) { setTimeout(r, 2500, c); })]).catch(function () { return c; });
  }
  function boot() {
    try { wk = new Worker('/slownik-worker.js'); wk.postMessage({ load: 1 }); } catch (e) { wk = null; }
    dbRows().then(function (d) {
      var acc = jp(ls('fiszki_book_access'), null), ad = jp(ls('fiszki_admin_data'), null), o = {}, mine = acc && login && acc.u === login; d = d || {};
      if (mine) { o.all = acc.all === true; o.ids = {}; (acc.ids || []).forEach(function (i) { o.ids[i] = 1; }); } else o.hide = d.hide;
      if (login && ad && ad.own === login) o.admin = ad; else { o.guest = true; o.admin = { u: d.u, w: d.w }; }
      o.media = { img: d.img || [], aud: d.aud || [] }; o.sent = d.sent || [];
      var fall = function () {   // bez Workera (stara przeglądarka) — to samo w głównym wątku
        var a = ['/data.js', '/slownik-emoji.js', '/slownik-core.js', '/distractors.js'], n = function () {
          var s = a.shift(); if (!s) { o.emoji = window.SF_DICT_EMOJI; o.wrongs = window.generateDistractors; api = window.SfDict.engine(window.BOOKS || BOOKS, o); stats = api.stats(L); readyFn(); return; }
          var e = document.createElement('script'); e.src = s; e.onload = n; e.onerror = fail; document.head.appendChild(e);
        }; n();
      };
      try {
        if (!wk) throw 0; var up = false;
        wk.onmessage = function (e) {
          var m = e.data; if (m.ready) { up = true; stats = m.ready; readyFn(); return; }
          if (m.init && !up) { wk.terminate(); fall(); return; }
          var w = wait[m.id]; if (!w) return; delete wait[m.id]; if (m.err) { console.error('[słownik]', m.err); w[1](new Error(m.err)); } else w[0](m.r);
        };
        wk.onerror = function (e) { if (!up) { up = true; e.preventDefault && e.preventDefault(); wk.terminate(); wk = null; fall(); } };
        wk.postMessage({ init: o, lang: L });
      } catch (e) { fall(); }
    });
  }
  function fail() { app.innerHTML = '<div class="w none"><div class="em">🔌</div><h1>Nie udało się wczytać słownika</h1><p>Sprawdź internet i spróbuj jeszcze raz.</p><button class="btn p" onclick="location.reload()">Wczytaj ponownie</button></div>'; }

  // ── drobne ──
  var tT; function toast(t) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tT); tT = setTimeout(function () { e.classList.remove('on'); }, 2600); }
  function url(l, key, d) {
    var b = '/slownik' + (l !== 'en' ? '/' + l : ''); if (!key) return b;
    var ok = /^[\p{L}\p{N}][\p{L}\p{N}' -]*$/u.test(key) && !LANG[key] && key !== 'temat';
    return (ok ? b + '/' + encodeURIComponent(key.replace(/ /g, '_')) : b + '?q=' + encodeURIComponent(key)) + (d ? (ok ? '?' : '&') + 'd=' + d : '');
  }
  function parse() {
    var s = location.pathname.replace(/^\/slownik(\.html)?\/?/, '').split('/').filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } }), p = new URLSearchParams(location.search), r = { l: 'en', q: '', d: p.get('d') || '', t: '' };
    if (LANG[s[0]] && s[0] !== 'en') r.l = s.shift();
    if (s[0] === 'temat' && s[1]) r.t = s[1]; else r.q = (p.get('q') || s.join('/').replace(/_/g, ' ')).trim().slice(0, 90);
    return r;
  }
  function pic(m) { return '<span class="pic em">' + (m.img ? '<img src="' + esc(m.img) + '" alt="" loading="lazy">' : m.em && emOk(m.em) ? m.em : '<i>' + esc((m.head.match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase()) + '</i>') + '</span>'; }
  // starszy telefon nie zna nowszego emoji → zamiast pustego kwadratu litera
  var emC = {}, emX = null, emBad = '';
  function emOk(e) {
    if (emC[e] !== undefined) return emC[e];
    try {
      if (!emX) { var c = document.createElement('canvas'); c.width = c.height = 22; emX = c.getContext('2d', { willReadFrequently: true }); emX.textBaseline = 'top'; emX.font = '16px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; }
      var im = function (t) { emX.clearRect(0, 0, 22, 22); emX.fillText(t, 1, 2); return Array.prototype.join.call(emX.getImageData(0, 0, 22, 22).data, ''); };
      if (!emBad) emBad = im('\u{10FFFE}');
      return (emC[e] = im(e) !== emBad);
    } catch (x) { return (emC[e] = true); }
  }
  function cap(n, a, b, c) { return n + ' ' + (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c); }

  // ── wymowa ──
  var voices = [], aud = null, sayB = null;
  function lv() { try { voices = speechSynthesis.getVoices() || []; } catch (e) {} } if ('speechSynthesis' in window) { lv(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', lv); }
  function voice(lang) { var a = voices.filter(function (v) { return v.lang.replace('_', '-') === lang; }), p = lang.slice(0, 2); if (!a.length) a = voices.filter(function (v) { return v.lang.slice(0, 2) === p; }); return a.filter(function (v) { return /natural|google|premium|enhanced/i.test(v.name); })[0] || a[0] || null; }
  function off() { if (sayB) { sayB.classList.remove('playing'); sayB = null; } }
  function say(t, lang, rate, src, btn, end) {
    off(); if (aud) { aud.pause(); aud = null; } try { speechSynthesis.cancel(); } catch (e) {}
    if (btn) { sayB = btn; btn.classList.add('playing'); }
    var done = function () { if (sayB === btn) off(); if (end) { var f = end; end = null; f(); } };
    if (src && !rate) { aud = new Audio(src); aud.onended = done; aud.onerror = function () { say(t, lang, .9, '', btn, end); }; aud.play().catch(function () { say(t, lang, .9, '', btn, end); }); return; }
    if (!('speechSynthesis' in window)) { toast('Ta przeglądarka nie potrafi czytać na głos.'); done(); return; }
    var u = new SpeechSynthesisUtterance(String(t).replace(/\s+\/\s+/g, ', ').replace(/\s*\+\s*/g, ' ')); u.lang = lang; u.rate = rate || .9; var v = voice(lang); if (v) u.voice = v; u.onend = done; u.onerror = done; speechSynthesis.speak(u);
  }
  function sayAttr(t, src, extra) { return 'data-say="' + esc(t) + '"' + (src ? ' data-src="' + esc(src) + '"' : '') + (extra || ''); }
  function sayBtn(t, src, lab) { return '<button class="say" ' + sayAttr(t, src) + ' aria-label="' + esc(lab || 'Posłuchaj: ' + t) + '">' + ic('say') + '</button>'; }

  // ── mikrofon: szukanie głosem i „powiedz to” ──
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
  function listen(lang, btn, cb) {
    if (rec) { rec.abort(); rec = null; return; }
    rec = new SR(); rec.lang = lang; rec.interimResults = false; rec.maxAlternatives = 5; if (btn) btn.classList.add('on'); try { speechSynthesis.cancel(); } catch (e) {}
    var got = false; rec.onresult = function (e) { got = true; var a = []; for (var i = 0; i < e.results[0].length; i++) a.push(e.results[0][i].transcript.trim()); cb(a); };
    rec.onerror = function (e) { got = true; toast(e.error === 'not-allowed' ? 'Pozwól przeglądarce używać mikrofonu.' : e.error === 'aborted' ? 'Przerwano słuchanie.' : 'Nic nie usłyszałam. Spróbuj jeszcze raz.'); };
    rec.onend = function () { rec = null; if (btn) btn.classList.remove('on'); if (!got) toast('Nic nie usłyszałam. Spróbuj jeszcze raz.'); };
    rec.start();
  }
  if (SR) $('#bMic').hidden = false;
  $('#bMic').onclick = function (e) { e.stopPropagation(); if (rec) { listen(); return; } $('#micX').textContent = 'Powiem ' + LANG[L][1]; $('#micM').hidden = !$('#micM').hidden; hideSug(); };
  $('#micM').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; $('#micM').hidden = true; listen(b.dataset.mic === 'x' ? LANG[L][2] : 'pl-PL', $('#bMic'), function (a) { Q.value = a[0].replace(/[.?!]$/, ''); go(Q.value); }); };

  // ── notes i historia (tylko na tym urządzeniu) ──
  var who = login || 'guest', nK = 'sf_dict_notes_' + who, hK = 'sf_dict_hist_' + who;
  var notes = function () { return jp(ls(nK), []); }, inN = function (l, d, k) { return notes().some(function (x) { return x.l === l && x.dir === d && x.key === k; }); };
  function nCount() { var n = notes().length; $('#nN').textContent = n || ''; }
  function toggleNote(m) {
    var a = notes(), i = -1; a.forEach(function (x, j) { if (x.l === L && x.dir === m.dir && x.key === m.key) i = j; });
    if (i >= 0) a.splice(i, 1); else a.unshift({ l: L, dir: m.dir, key: m.key, head: m.head, tr: m.tr, em: m.em, img: m.img || '' });
    ls(nK, JSON.stringify(a.slice(0, 400))); nCount(); return i < 0;
  }
  function addHist(m) { var a = jp(ls(hK), []).filter(function (x) { return !(x.l === L && x.dir === m.dir && x.key === m.key); }); a.unshift({ l: L, dir: m.dir, key: m.key, head: m.head, tr: m.tr, em: m.em }); ls(hK, JSON.stringify(a.slice(0, 24))); }
  nCount();

  // ── przejścia ──
  var first = true;
  function swap(fn) {
    pop.hidden = true; var f = first; first = false;
    if (!f && motion() && document.startViewTransition && document.visibilityState === 'visible') { try { var t = document.startViewTransition(fn); t.ready.catch(function () {}); t.finished.catch(function () {}); t.updateCallbackDone.catch(function () {}); return t.updateCallbackDone; } catch (e) {} }
    fn(); return Promise.resolve();
  }
  function dock(home) { var s = home ? $('#slotHome') : $('#slotTop'); if (s && form.parentNode !== s) s.appendChild(form); }
  function go(q, d, l) { q = String(q || '').trim(); hideSug(); Q.blur(); history.pushState({}, '', url(l || L, q, d)); route(); }
  function setLang(l) { L = l; $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.l === l); }); }
  var tok = 0;
  function route(keep) {
    var p = parse(), my = ++tok; stopFx(); if (p.l !== L || !view.type) setLang(p.l);
    if (!p.q && !p.t) { Q.value = ''; clr(); return swap(function () { home(); }).then(function () { if (!keep) scrollTo(0, 0); }); }
    if (!stats) { dock(false); app.innerHTML = '<div class="load"><div><div class="em">🦉</div><p>Sowa przegląda księgi…</p></div></div>'; }
    Q.value = p.t ? '' : p.q; clr();
    return (p.t ? call('topic', L, p.t) : call('view', L, p.q, p.d)).then(function (v) {
      if (my !== tok) return;
      if (p.t && !v) { history.replaceState({}, '', url(L)); return route(); }
      return swap(function () { dock(false); if (p.t) topic(v); else if (v.type === 'entry') entry(v); else none(v); if (!keep) scrollTo(0, 0); });
    }).catch(function (e) { console.error(e); if (my === tok) fail(); });
  }
  function head(t, d, path, noidx) {
    document.title = t; $('meta[name=description]').content = d; $('link[rel=canonical]').href = 'https://sowiefiszki.com' + path;
    var r = $('meta[name=robots]'); if (noidx && !r) { r = document.createElement('meta'); r.name = 'robots'; r.content = 'noindex'; document.head.appendChild(r); } else if (!noidx && r) r.remove();
  }
  addEventListener('popstate', function () { route(); });

  // ── start: niebo słówek ──
  var FX = { raf: 0, fl: [], hits: [], px: -999, py: -999, ro: null, map: null };
  function stopFx() { cancelAnimationFrame(FX.raf); FX.raf = 0; FX.fl = []; FX.hits = []; FX.map = null; document.body.classList.remove('typing'); if (FX.ro) { FX.ro.disconnect(); FX.ro = null; } }
  var BASE = 'cat|🐱|kot,moon|🌙|księżyc,apple|🍎|jabłko,castle|🏰|zamek,rocket|🚀|rakieta,rain|🌧️|deszcz,guitar|🎸|gitara,fox|🦊|lis,key|🔑|klucz,whale|🐳|wieloryb,bread|🍞|chleb,butterfly|🦋|motyl,train|🚆|pociąg,umbrella|☂️|parasol,book|📖|książka,mushroom|🍄|grzyb,snow|❄️|śnieg,bike|🚲|rower,owl|🦉|sowa,volcano|🌋|wulkan,cheese|🧀|ser,star|⭐|gwiazda,frog|🐸|żaba,clock|🕰️|zegar'.split(',').map(function (x) { x = x.split('|'); return { head: x[0], key: x[0], dir: 'en', em: x[1], tr: x[2] }; });
  var today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  function home() {
    view = { type: 'home' }; var l1 = LANG[L][1];
    head(L === 'en' ? 'Słownik angielsko-polski z obrazkami i wymową · Sowie Fiszki' : 'Słownik: ' + LANG[L][0].toLowerCase() + ' · Sowie Fiszki', 'Darmowy słownik z obrazkami, wymową i zdaniami. Wpisz słówko po polsku albo ' + l1 + '.', url(L));
    app.innerHTML = '<section class="hero" id="hero"><canvas id="sky" aria-hidden="true"></canvas><svg id="lines" aria-hidden="true"></svg><div class="mid"><h1>Jak to jest ' + esc(l1) + '?</h1><p class="lead">Wpisz słówko po polsku albo ' + esc(l1) + '. Zobaczysz obrazek, usłyszysz wymowę i poznasz słowa, które się z nim łączą.</p><div id="slotHome"></div><div class="quick"><button class="chip" id="bRnd"><span class="em">🎲</span>Wylosuj słówko</button></div><p class="cnt" id="cnt">Wczytuję słownik…</p></div></section>'
      + '<div class="w"><div class="two" id="two"></div><section class="sec" id="tps" hidden><h2>Tematy z obrazkami</h2><div class="tps"></div></section><section class="sec" id="hist" hidden><h2>Ostatnio sprawdzane</h2><div class="chips"></div></section></div>';
    dock(true); drawSky(); field(L === 'en' ? BASE.slice() : []);
    $('#bRnd').onclick = function () { call('random', L).then(function (m) { go(m.key, 'en'); }); };
    var h = jp(ls(hK), []).filter(function (x) { return x.l === L; }).slice(0, 14);
    if (h.length) { $('#hist').hidden = false; $('#hist .chips').innerHTML = h.map(function (m) { return '<a class="chip" data-nav href="' + esc(url(L, m.key, m.dir)) + '">' + (m.em ? '<span class="em">' + m.em + '</span>' : '') + '<span class="' + (m.dir === 'pl' ? 'pl' : 'en') + '">' + esc(m.head) + '</span></a>'; }).join(''); }
    var my = tok; call('stats', L).then(function (s) {
      if (my !== tok) return; var f = function (n) { return n.toLocaleString('pl-PL'); };
      $('#cnt').textContent = f(s.heads) + ' haseł ' + { en: 'angielskich', fr: 'francuskich', de: 'niemieckich', ru: 'rosyjskich' }[L] + ' i ' + f(s.pl) + ' polskich';
      if (L !== 'en') call('field', L, 24).then(function (a) { if (my === tok) field(a); });
      call('day', L, today).then(function (m) { if (my !== tok) return; $('#two').insertAdjacentHTML('afterbegin', '<section class="pan day"><h2>Słówko dnia</h2>' + (m.em ? '<div class="big em">' + m.em + '</div>' : '') + '<div><a class="hw" data-nav href="' + esc(url(L, m.key, 'en')) + '" style="text-decoration:none">' + esc(m.head) + '</a> <p class="tr pl" style="margin-top:4px">' + esc(m.tr) + '</p><p class="s">' + esc(m.ex.t) + '</p><p class="s">' + esc(m.ex.pl) + '</p><div class="acts" style="margin-top:14px"><button class="btn p say" ' + sayAttr(m.head, m.aud) + '>' + ic('say') + 'Posłuchaj</button><a class="btn" data-nav href="' + esc(url(L, m.key, 'en')) + '">Otwórz hasło</a></div></div></section>'); });
      guess(my);
      call('topics', L).then(function (t) { if (my !== tok || !t.length) return; $('#tps').hidden = false; $('#tps .tps').innerHTML = t.map(function (x) { return '<a class="tp" data-nav href="/slownik/temat/' + x.id + '"><span class="em">' + x.icon + '</span><span class="em">' + x.em[0] + '</span><span class="em">' + x.em[1] + '</span><b>' + esc(x.name) + '</b><small>' + cap(x.n, 'słówko', 'słówka', 'słówek') + '</small></a>'; }).join(''); });
    });
  }
  // ── „Co to jest?” ──
  var streak = 0;
  function guess(my, box) {
    if (!box) { box = document.createElement('section'); box.className = 'pan guess'; $('#two').appendChild(box); }
    call('quiz', L, [], 1, ['em', 'pl']).then(function (a) {
      if (my !== tok) return; var q = a[0], best = +ls('sf_dict_best') || 0;
      box.innerHTML = '<h2>Zgadniesz?</h2>' + (q.em ? '<div class="big em">' + q.em + '</div>' : '') + '<p class="tr pl" style="margin:0">' + esc(q.q) + '</p><div class="opts">' + q.opts.map(function (o, i) { return '<button class="opt" data-i="' + i + '">' + esc(o) + '</button>'; }).join('') + '</div><p style="color:var(--mut);min-height:26px">' + (streak ? 'Seria: ' + streak : best ? 'Twój rekord: ' + best + ' z rzędu' : 'Ile trafisz z rzędu?') + '</p>';
      box.querySelector('.opts').onclick = function (e) {
        var b = e.target.closest('.opt'); if (!b || b.disabled) return; var good = +b.dataset.i === q.ok; $$('.opt', box).forEach(function (x, i) { x.disabled = true; if (i === q.ok) x.classList.add('ok'); });
        if (good) { streak++; if (streak > best) ls('sf_dict_best', streak); if (streak % 5 === 0) confetti(b); } else { b.classList.add('no'); streak = 0; }
        say(q.head, LANG[L][2]); box.lastElementChild.innerHTML = good ? 'Tak! Seria: ' + streak : 'To <a class="en" data-nav href="' + esc(url(L, q.key, 'en')) + '">' + esc(q.head) + '</a>. Grasz od nowa.';
        setTimeout(function () { if (my === tok) guess(my, box); }, good ? 1300 : 2900);
      };
    });
  }
  function rand(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function drawSky() {
    var c = $('#sky'); if (!c) return; var r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'), rn = rand(77); c.width = r.width * d; c.height = r.height * d; x.scale(d, d);
    x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--star'); var n = r.width * r.height / 6500;
    for (var i = 0; i < n; i++) { x.globalAlpha = .15 + rn() * .75; x.beginPath(); x.arc(rn() * r.width, rn() * r.height, .5 + rn() * rn() * 1.9, 0, 7); x.fill(); }
  }
  function field(words) {   // słówka wokół wyszukiwarki; pole środka zostaje wolne
    var hero = $('#hero'); if (!hero) return; $$('.fl', hero).forEach(function (e) { e.remove(); }); FX.fl = []; if (!words.length) return;
    var W = hero.clientWidth, H = hero.clientHeight, m = $('.mid').getBoundingClientRect(), hb = hero.getBoundingClientRect(), small = W < 640, cw = small ? 98 : 172, ch = small ? 92 : 128, rn = rand(3 + today), cells = [];
    var box = { l: m.left - hb.left - (small ? -30 : 34), r: m.right - hb.left + (small ? -30 : 34), t: m.top - hb.top - (small ? 6 : 22), b: m.bottom - hb.top + (small ? 6 : 16) }, cols = Math.floor(W / cw), rows = Math.floor((H - 10) / ch), gx = W / cols, gy = (H - 10) / rows;
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) { var cx = (x + .5) * gx + (rn() - .5) * gx * .34, cy = (y + .5) * gy + (rn() - .5) * gy * .3, hw = small ? 40 : 58, hh = small ? 48 : 64; cx = Math.max(hw, Math.min(W - hw, cx)); cy = Math.max(hh, Math.min(H - hh, cy)); if (cx + hw > box.l && cx - hw < box.r && cy + hh > box.t && cy - hh < box.b) continue; cells.push([cx, cy]); }
    cells.sort(function () { return rn() - .5; });
    cells.slice(0, Math.min(words.length, 24)).forEach(function (c, i) { FX.fl.push(floater(hero, words[i], c[0], c[1], .78 + rn() * .5, rn() * 7)); });
    loop();
  }
  function floater(hero, m, x, y, s, ph) {
    var b = document.createElement('a'); b.className = 'fl'; b.href = url(L, m.key, m.dir); b.dataset.nav = ''; b.tabIndex = -1; b.style.setProperty('--s', s.toFixed(2));
    b.innerHTML = (m.em ? '<span class="em">' + m.em + '</span>' : '') + '<b>' + esc(m.head) + '</b><u>' + esc(m.tr.split(', ')[0]) + '</u>'; hero.appendChild(b);
    var o = { el: b, x: x, y: y, ph: ph, s: s, dx: 0, dy: 0, w: b.offsetWidth, h: b.offsetHeight }; place(o, 0); return o;
  }
  function place(o, t) { var a = motion() ? t / 1000 : 0; o.cx = o.x + o.dx + (a ? Math.sin(a * .5 + o.ph) * 9 * o.s : 0); o.cy = o.y + o.dy + (a ? Math.cos(a * .42 + o.ph * 1.7) * 11 * o.s : 0); o.el.style.transform = 'translate(' + (o.cx - o.w / 2).toFixed(1) + 'px,' + (o.cy - o.h / 2).toFixed(1) + 'px)'; }
  function hits(list) {   // pasujące słówka zbierają się nad wyszukiwarką i łączą z nią liniami
    var hero = $('#hero'); if (!hero) return; FX.hits.forEach(function (o) { o.el.remove(); }); FX.hits = []; $('#lines').innerHTML = '';
    document.body.classList.toggle('typing', !!list); if (!list) { field(FX.words || BASE.slice()); return; }
    var hb = hero.getBoundingClientRect(), b = $('.bar').getBoundingClientRect(), W = hero.clientWidth, small = W < 640, seen = {}, a = list.filter(function (m) { return m.em && !m.near && !m.sent && emOk(m.em) && m.head.length < 16 && !seen[m.em] && (seen[m.em] = 1); }).slice(0, small ? 3 : 5), top = b.top - hb.top, cx = b.left - hb.left + b.width / 2;
    if (!small) $('.mid h1').style.visibility = $('.mid .lead').style.visibility = a.length ? 'hidden' : '';
    a.forEach(function (m, i) {
      var k = a.length === 1 ? 0 : i / (a.length - 1) * 2 - 1, x = cx + k * Math.min(b.width * .5 - (small ? 40 : 10), a.length * 75), y = top - (small ? 58 : 128) + Math.abs(k) * (small ? 8 : 44), o = floater(hero, m, x, y, small ? .85 : 1.2, i * 2); o.el.classList.add('hit'); o.line = document.createElementNS('http://www.w3.org/2000/svg', 'line'); o.tx = cx + k * b.width * .34; o.ty = top; if (!small) $('#lines').appendChild(o.line); FX.hits.push(o);
      if (motion() && o.el.animate) o.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: i * 45, fill: 'backwards' });
    });
    FX.hits.forEach(lineUp); loop();
  }
  function lineUp(o) { var l = o.line; if (!l) return; l.setAttribute('x1', o.cx); l.setAttribute('y1', o.cy + o.h / 2 - 4); l.setAttribute('x2', o.tx); l.setAttribute('y2', o.ty); }
  function loop() {
    cancelAnimationFrame(FX.raf); if (!motion()) return;
    var f = function (t) {
      if (scrollY < innerHeight || FX.map) FX.fl.concat(FX.hits).forEach(function (o) {
        var ux = o.x + o.dx - FX.px, uy = o.y + o.dy - FX.py, d = Math.sqrt(ux * ux + uy * uy) || 1, p = d < 150 && !o.line && !o.el.matches(':hover') ? (150 - d) * .34 : 0; o.dx += ((ux / d) * p - o.dx) * .06; o.dy += ((uy / d) * p - o.dy) * .06; place(o, t); if (o.line) lineUp(o);
      });
      if (FX.map) FX.map(t); FX.raf = requestAnimationFrame(f);
    }; FX.raf = requestAnimationFrame(f);
  }
  document.addEventListener('pointermove', function (e) { var h = $('#hero'); if (!h || e.pointerType === 'touch') return; var r = h.getBoundingClientRect(); FX.px = e.clientX - r.left; FX.py = e.clientY - r.top; }, { passive: true });
  var rT, lW = innerWidth; addEventListener('resize', function () { if (innerWidth === lW) return; lW = innerWidth; clearTimeout(rT); rT = setTimeout(function () { if (view.type === 'home') { drawSky(); if (!Q.value) field(L === 'en' ? BASE.slice() : []); } else if (view.type === 'entry') map(view.v.e); }, 160); });

  // ── hasło ──
  function hcls(t) { return t.length > 26 ? 'l' : t.length > 13 ? 'm' : ''; }
  function entry(v) {
    var e = v.e, en = e.dir === 'en', my = tok; view = { type: 'entry', v: v }; addHist(e);
    if (Q.value.trim().toLowerCase() !== e.head.toLowerCase() && en && Q.value.trim().split(' ').length === 1 && !e.formOf && e.head.toLowerCase() !== Q.value.trim().toLowerCase().replace(/[.?!]$/, '')) e.typed = Q.value.trim();
    Q.value = e.head; clr();
    head(e.head + ' — ' + (en ? 'co to znaczy po polsku' : 'jak to jest ' + LANG[L][1]) + '? ' + (en ? 'Tłumaczenie' : e.tr) + ' · Słownik Sowie Fiszki', e.head + ' = ' + e.tr + '. Obrazek, wymowa, zdania przykładowe i zwroty.', url(L, e.key, v.other ? e.dir : ''));
    var c = en ? 'en' : 'pl', h = '<div class="w"><section class="ent">';
    if (v.other) h += '<a class="chip alt" data-nav href="' + esc(url(L, v.other.key, v.other.dir)) + '"><span class="code ' + (v.other.dir === 'pl' ? 'pl">PL' : 'en">' + L.toUpperCase()) + '</span><span>' + (v.other.dir === 'pl' ? 'Szukasz polskiego słowa' : 'Szukasz słowa ' + LANG[L][1]) + ' „' + esc(v.other.head) + '”? <span style="color:var(--mut)">' + esc(v.other.tr) + '</span></span></a>';
    h += '<div class="hw"><h1 class="' + c + ' ' + hcls(e.head) + '" lang="' + (en ? L : 'pl') + '">' + esc(e.head) + '</h1><p class="tr ' + (en ? 'pl' : 'en') + '">' + esc(e.tr) + '</p>';
    if (e.formOf) h += '<p style="margin-top:8px">To forma czasownika <a class="lnk" data-nav href="' + esc(url(L, e.formOf.key, 'en')) + '">' + esc(e.formOf.head) + '</a> (' + esc(e.formOf.tr) + ').</p>';
    if (e.typed) h += '<p class="raw" style="margin-top:8px">Szukane: „' + esc(e.typed) + '” — to forma tego słowa.</p>';
    h += '<div class="meta">' + (e.level ? '<span title="Poziom trudności">Poziom <span class="dots" aria-hidden="true">' + '●●●●●'.slice(0, e.level.n) + '<span style="opacity:.28">' + '●●●●●'.slice(e.level.n) + '</span></span> ' + esc(e.level.text) + '</span>' : '') + (e.top ? '<span>Wśród ' + e.top + ' najczęstszych słów</span>' : '') + '</div><div class="acts">';
    if (en) h += '<button class="btn p say" ' + sayAttr(e.head, e.aud) + '>' + ic('say') + 'Posłuchaj</button>' + (L === 'en' ? '<button class="btn say" ' + sayAttr(e.head, '', ' data-lang="en-US"') + ' title="Wymowa amerykańska">' + ic('say') + 'USA</button>' : '') + '<button class="btn say" ' + sayAttr(e.head, '', ' data-rate=".5"') + '>' + ic('say') + 'Wolno</button>' + (SR ? '<button class="btn" id="bTry">' + ic('mic') + 'Powiedz to</button>' : '');
    else h += '<button class="btn pp say" ' + sayAttr(e.meanings.map(function (m) { return m.text; }).slice(0, 4).join(', '), '') + '>' + ic('say') + 'Posłuchaj tłumaczeń</button>';
    h += '<button class="btn sq" id="bStar" aria-pressed="' + inN(L, e.dir, e.key) + '" title="Zapisz w notesie" aria-label="Zapisz w notesie">' + ic('star') + '</button><button class="btn sq" id="bShare" title="Udostępnij" aria-label="Udostępnij hasło">' + ic('share') + '</button></div><p class="heard" id="heard" aria-live="polite"' + (en && SR ? '' : ' hidden') + '></p></div>';
    h += '<div><div class="map" id="map"></div><div class="leg" id="leg"></div></div></section>';

    if (en) {
      h += '<section class="sec cols"><div><div class="hrow"><h2>' + (e.meanings.length > 1 ? 'Znaczenia i zdania' : 'Znaczenie i zdania') + '</h2><button class="lnk" id="bBlur" aria-pressed="false">' + ic('eye') + '<span>Zasłoń polskie zdania</span></button></div><div id="mns">' + e.meanings.map(function (m, i) {
        return '<article class="mn' + (e.meanings.length > 1 ? '' : ' one') + '"><span class="no">' + (i + 1) + '</span><div><h3 class="pl">' + linkPl(m) + '</h3>' + m.raw.filter(function (r) { return r.toLowerCase() !== e.head.toLowerCase(); }).map(function (r) { return '<p class="raw">Zapis: <span class="en">' + esc(r) + '</span></p>'; }).join('') + exs(m.ex) + '</div></article>';
      }).join('') + '</div>' + lists() + '</div><aside class="side">' + (e.forms ? '<div class="pan"><h3>Formy czasownika</h3><div class="forms">' + [[e.head, 'bezokolicznik'], [e.forms[0], 'wczoraj, kiedyś (Past Simple)'], [e.forms[1], 'z have / has']].map(function (f) { return '<button class="say" ' + sayAttr(f[0].replace(/\//g, ', ')) + '>' + ic('say') + '<span>' + esc(f[0]) + '<small>' + f[1] + '</small></span></button>'; }).join('') + '</div></div>' : '')
        + (e.sent ? '' : '<div class="pan guess" id="mini" style="text-align:left"></div>') + srcs(e) + '</aside></section>';
    } else {
      h += '<section class="sec cols"><div><h2 style="margin-bottom:18px">' + (e.meanings.length > 1 ? 'Tłumaczenia' : 'Tłumaczenie') + '</h2><div class="cards">' + e.meanings.map(function (m) { var x = m.ex[0]; return '<article class="tc">' + pic({ em: m.em, img: m.img, head: m.text }) + '<a data-nav href="' + esc(url(L, m.key, 'en')) + '">' + esc(m.text) + '</a>' + sayBtn(m.text, m.aud) + (x ? '<p>' + words(x) + '</p><p>' + esc(x.pl) + '</p>' : '') + '</article>'; }).join('') + '</div>' + lists() + '</div><aside class="side">' + srcs(e) + '</aside></section>';
    }
    function lists() {
      return (en && e.phrases.length ? '<section class="sub"><h2>Zwroty ze słowem „' + esc(e.head) + '”</h2><div class="rows" id="phr">' + rows(e.phrases.slice(0, 10)) + '</div>' + (e.phrases.length > 10 ? '<button class="lnk" id="bPhr">Pokaż wszystkie (' + e.phrases.length + ')</button>' : '') + '</section>' : '')
        + (en && e.family.length ? '<section class="sub"><h2>' + (e.key.indexOf(' ') > 0 ? 'Słowa z tego zwrotu' : 'Podobne słowa') + '</h2><div class="rows">' + rows(e.family) + '</div></section>' : '')
        + (v.more.length ? '<section class="sub"><h2>Zobacz też</h2><div class="rows">' + rows(v.more) + '</div></section>' : '');
    }
    if (e.tp) h += '<section class="sec"><a class="btn" data-nav href="/slownik/temat/' + e.tp.id + '"><span class="em" style="font-size:22px">' + e.tp.icon + '</span>Cały temat: ' + esc(e.tp.name) + '</a></section>';
    app.innerHTML = h + '</div>';

    $('#bStar').onclick = function () { var on = toggleNote(e); this.setAttribute('aria-pressed', on); toast(on ? 'Zapisane w notesie' : 'Usunięte z notesu'); };
    $('#bShare').onclick = function () { var u = 'https://sowiefiszki.com' + url(L, e.key, v.other ? e.dir : ''); if (navigator.share) navigator.share({ title: e.head + ' = ' + e.tr, url: u }).catch(function () {}); else navigator.clipboard.writeText(u).then(function () { toast('Link skopiowany'); }, function () { toast(u); }); };
    if ($('#bTry')) $('#bTry').onclick = function () { var b = this, o = $('#heard'); o.className = 'heard'; o.textContent = 'Słucham…'; listen(LANG[L][2], b, function (a) { var n = function (s) { return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); }, ok = a.some(function (x) { return n(x) === n(e.head); }); o.className = 'heard ' + (ok ? 'g' : 'b'); o.textContent = ok ? 'Świetnie! Usłyszałam: ' + e.head : 'Usłyszałam: „' + a[0] + '”. Posłuchaj wzoru i spróbuj jeszcze raz.'; if (ok) confetti(b); }); };
    if ($('#bBlur')) $('#bBlur').onclick = function () { var on = $('#mns').classList.toggle('blur'); this.setAttribute('aria-pressed', on); $('span', this).textContent = on ? 'Pokaż polskie zdania' : 'Zasłoń polskie zdania'; $$('.show', $('#mns')).forEach(function (x) { x.classList.remove('show'); }); };
    if ($('#bPhr')) $('#bPhr').onclick = function () { $('#phr').innerHTML = rows(e.phrases); this.remove(); };
    if ($('#mini')) mini(e, my);
    map(e);
  }
  function linkPl(m) { return m.pls && m.pls.length > 1 && m.pls.length < 5 && !/[()]/.test(m.text) ? m.pls.map(function (p) { return '<a data-nav href="' + esc(url(L, p.k, 'pl')) + '">' + esc(p.t) + '</a>'; }).join(', ') : m.pls && m.pls.length === 1 ? '<a data-nav href="' + esc(url(L, m.pls[0].k, 'pl')) + '">' + esc(m.text) + '</a>' : esc(m.text); }
  var TOK = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|[^\p{L}\p{N}]+/gu;
  function words(x) { return (x.t.match(TOK) || []).map(function (w, i) { return /[\p{L}\p{N}]/u.test(w) ? '<span class="wd' + (x.hl.indexOf(i) >= 0 ? ' hl' : '') + '">' + esc(w) + '</span>' : esc(w); }).join(''); }
  function exs(a) {
    var one = function (x) { return '<div class="ex">' + sayBtn(x.t, x.aud, 'Posłuchaj zdania') + '<div>' + (x.phr ? '<p class="b lead2">' + (x.phr === 'q' ? 'Możesz odpowiedzieć:' : 'Ktoś pyta:') + '</p>' : '') + '<p class="a">' + words(x) + '</p>' + (x.pl ? '<p class="b">' + esc(x.pl) + '</p>' : '') + '</div></div>'; };
    return a.slice(0, 3).map(one).join('') + (a.length > 3 ? '<details><summary class="lnk" style="cursor:pointer;margin-left:48px">Więcej zdań (' + (a.length - 3) + ')</summary>' + a.slice(3).map(one).join('') + '</details>' : '');
  }
  function rows(a) { return a.map(function (m) { var en = m.dir === 'en'; return '<div class="rw">' + pic(m) + '<a data-nav href="' + esc(url(L, m.key, m.dir)) + '"><b class="' + (en ? 'en' : 'pl') + '">' + esc(m.head) + '</b><span>' + esc(m.tr) + '</span></a>' + (en ? sayBtn(m.head) : '<span></span>') + '</div>'; }).join(''); }
  function srcs(e) {
    if (!e.srcs.length) return login ? '' : '<div class="pan"><h3>Naucz się na stałe</h3><p style="color:var(--mut);margin-bottom:14px">W Sowich Fiszkach powtarzasz słówka w grach i ćwiczeniach.</p><a class="btn p" href="/app.html">Otwórz fiszki' + ic('go') + '</a></div>';
    return '<div class="pan srcs"><h3>Ucz się z fiszkami</h3>' + e.srcs.slice(0, 5).map(function (s) { return '<a href="/app.html#/book/' + encodeURIComponent(s.b) + '/' + encodeURIComponent(s.u) + '"><b>' + s.icon + ' ' + esc(s.name) + '</b><small>' + esc(s.unit) + '</small></a>'; }).join('') + '</div>';
  }
  function mini(e, my) {
    call('quiz', L, [e.key], 1, ['gap', 'pl']).then(function (a) {
      var b = $('#mini'), q = a[0]; if (my !== tok || !b || !q || q.key !== e.key) { if (b && my === tok) b.remove(); return; }
      b.innerHTML = '<h3>Sprawdź się</h3><p style="font-weight:700">' + (q.t === 'gap' ? esc(q.q) + '<br><span style="color:var(--mut);font-weight:600">' + esc(q.qp) + '</span>' : 'Jak jest ' + LANG[L][1] + ': <span class="pl">' + esc(q.q) + '</span>?') + '</p><div class="opts">' + q.opts.map(function (o, i) { return '<button class="opt" data-i="' + i + '">' + esc(o) + '</button>'; }).join('') + '</div>';
      $('.opts', b).onclick = function (ev) { var x = ev.target.closest('.opt'); if (!x || x.disabled) return; var ok = +x.dataset.i === q.ok; if (ok) { $$('.opt', b).forEach(function (y) { y.disabled = true; }); x.classList.add('ok'); confetti(x); say(q.t === 'gap' ? q.q.replace('______', q.head) : q.head, LANG[L][2]); } else { x.classList.add('no'); x.disabled = true; } };
    });
  }

  // ── mapa powiązań (konstelacja) ──
  function map(e) {
    var el = $('#map'); if (!el) return; var W = el.clientWidth, H = el.clientHeight, small = W < 520, N = small ? 8 : 10, seen = {}, ns = [], en = e.dir === 'en'; seen[e.key] = 1;
    var take = function (a, n, c, lim) { (a || []).some(function (m) { if (n <= 0 || ns.length >= N) return true; if (seen[m.key] || m.sent || m.head.length > (lim || 17)) return false; seen[m.key] = 1; ns.push({ m: m, c: c }); n--; return false; }); };
    var many = e.key.indexOf(' ') > 0; if (en) { if (e.formOf) take([e.formOf], 1, 'f'); take(e.family, many ? 6 : small ? 2 : 3, 'f', 14); take(e.phrases, 3, 'z'); take(e.topic, N, 't', 14); if (!e.topic.length) take(e.phrases, small ? 2 : 3, 'z'); take(e.near, N, 'n', 14); take(e.phrases, N, 'z'); }
    else e.meanings.slice(0, N).forEach(function (m) { ns.push({ m: { head: m.text, key: m.key, dir: 'en', em: m.weak ? '' : m.em, img: m.img, tr: '' }, c: 'z' }); seen[m.key] = 1; });
    if (!en && ns.length < 4) { take(e.topic, N, 't', 14); take(e.near, N, 'n', 14); }
    var by = { f: [], z: [], t: [], n: [] }; ns.forEach(function (n) { by[n.c].push(n); }); ns = []; while (by.f.length || by.z.length || by.t.length || by.n.length) ['t', 'z', 'n', 't', 'f'].forEach(function (c) { if (by[c].length) ns.push(by[c].shift()); });   // kolory na przemian
    var pc = e.sent ? '💬' : e.img ? '<img src="' + esc(e.img) + '" alt="' + esc(e.head) + '">' : e.em && !e.weak && emOk(e.em) ? e.em : e.em && emOk(e.em) && e.key.indexOf(' ') > 0 ? e.em : '<i>' + esc((e.head.match(/[\p{L}\p{N}]/u) || ['?'])[0].toUpperCase()) + '</i>';
    el.innerHTML = '<svg aria-hidden="true">' + ns.map(function (n) { return '<line class="' + n.c + '"/>'; }).join('') + '</svg><button class="core em ' + (en ? '' : 'plc ') + 'say" ' + (en ? sayAttr(e.head, e.aud) : 'data-say="' + esc(e.head) + '" data-lang="pl-PL"') + ' aria-label="Posłuchaj: ' + esc(e.head) + '">' + pc + '</button>' + ns.map(function (n) { return '<a class="nd ' + n.c + '" data-nav data-core href="' + esc(url(L, n.m.key, n.m.dir)) + '">' + (n.m.em && !n.m.weak && emOk(n.m.em) ? '<span class="em">' + n.m.em + '</span>' : '') + '<b>' + esc(n.m.head) + '</b>' + (n.m.tr ? '<small>' + esc(n.m.tr.split(', ')[0]) + '</small>' : '') + '</a>'; }).join('');
    el.style.height = ns.length ? '' : (small ? '190px' : '260px'); if (ns.length && ns.length < 5) el.style.height = small ? '340px' : '430px'; H = el.clientHeight;
    var has = {}; ns.forEach(function (n) { has[n.c] = 1; });
    $('#leg').innerHTML = has.t || has.n || en ? (!en ? '<span><i style="color:var(--en)"></i>' + (e.meanings.length > 1 ? 'tłumaczenia' : 'tłumaczenie') + '</span>' : '') + (has.n ? '<span><i style="color:var(--mut)"></i>z tego samego rozdziału</span>' : '') + (has.t ? '<span><i style="color:var(--pl)"></i>ten sam temat</span>' : '') + (en && has.z ? '<span><i style="color:var(--en)"></i>zwroty</span>' : '') + (has.f ? '<span><i style="color:var(--fam)"></i>' + (e.formOf ? 'forma podstawowa' : many ? 'słowa z tego zwrotu' : 'podobne słowa') + '</span>' : '') : '';
    var nd = $$('.nd', el), ln = $$('line', el), cx = W / 2, cy = H / 2, R = small ? 70 : 96, t0 = 0, go1 = motion();
    ns.forEach(function (n, i) { var a = -Math.PI / 2 + (i + (ns.length % 2 ? 0 : .5)) * 2 * Math.PI / ns.length, k = ns.length > 6 && i % 2 && !small ? .84 : 1; n.el = nd[i]; n.ln = ln[i]; n.w = n.el.offsetWidth; n.h = n.el.offsetHeight; n.x = cx + Math.cos(a) * Math.max(R + n.w / 2 - 6, (W / 2 - n.w / 2 - 4) * k); n.x = Math.max(n.w / 2, Math.min(W - n.w / 2, n.x)); n.y = cy + Math.sin(a) * (H / 2 - n.h / 2 - 4) * (ns.length < 4 ? .8 : 1); n.ph = i * 1.9; });
    // odsuń etykiety, które na siebie nachodzą
    for (var it = 0; it < 40; it++) ns.forEach(function (p, i) { ns.forEach(function (q, j) { if (j <= i) return; var ox = (p.w + q.w) / 2 + 8 - Math.abs(p.x - q.x), oy = (p.h + q.h) / 2 + 6 - Math.abs(p.y - q.y); if (ox > 0 && oy > 0) { var s = p.y < q.y ? -1 : 1; p.y += s * oy / 2; q.y -= s * oy / 2; } }); [p].forEach(function (z) { z.y = Math.max(z.h / 2, Math.min(H - z.h / 2, z.y)); }); });
    var draw = function (t) {
      if (go1 && !t0) t0 = t;
      ns.forEach(function (n, i) {
        var g = 1; if (go1) { var u = Math.max(0, Math.min(1, (t - t0 - i * 38) / 620)); g = 1 - Math.pow(1 - u, 3) * Math.cos(u * 5); }
        var s = go1 ? t / 1000 : 0, x = cx + (n.x - cx) * g + (s ? Math.sin(s * .7 + n.ph) * 4 : 0), y = cy + (n.y - cy) * g + (s ? Math.cos(s * .6 + n.ph) * 5 : 0);
        n.el.style.transform = 'translate(' + (x - n.w / 2).toFixed(1) + 'px,' + (y - n.h / 2).toFixed(1) + 'px)'; n.el.style.opacity = Math.min(1, g * 1.4);
        n.ln.setAttribute('x1', cx); n.ln.setAttribute('y1', cy); n.ln.setAttribute('x2', x.toFixed(1)); n.ln.setAttribute('y2', y.toFixed(1));
      });
    };
    draw(0); if (go1) { FX.map = function (t) { var r = el.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) draw(t); }; loop(); }
  }

  // ── brak hasła / lista ──
  function none(v) {
    view = { type: 'list' }; head('„' + v.q + '” · Słownik Sowie Fiszki', 'Wyniki wyszukiwania w słowniku Sowie Fiszki.', url(L), true); var some = v.results.length;
    app.innerHTML = '<div class="w"><div class="none"><div class="em">' + (some ? '🔎' : '🦉') + '</div><h1>' + (some ? 'Nie ma osobnego hasła „' : 'Nie znam słowa „') + esc(v.q) + '”</h1><p>' + (some ? 'Jest za to w tych hasłach.' : v.near.length ? 'Sprawdź pisownię. Może chodziło o jedno z tych słów:' : 'Sprawdź pisownię albo poszukaj innego słowa.') + '</p>' + (v.near.length ? '<div class="chips" style="justify-content:center">' + v.near.map(function (m) { return '<a class="chip" data-nav href="' + esc(url(L, m.key, m.dir)) + '">' + (m.em ? '<span class="em">' + m.em + '</span>' : '') + '<span class="' + (m.dir === 'pl' ? 'pl' : 'en') + '">' + esc(m.head) + '</span><span style="color:var(--mut)">' + esc(m.tr.split(', ')[0]) + '</span></a>'; }).join('') + '</div>' : '') + '</div>' + (some ? '<div class="rows" style="margin-top:20px">' + rows(v.results) + '</div>' : '') + '</div>';
  }
  // ── temat ──
  function topic(t) {
    view = { type: 'topic' }; head(t.name + ' po angielsku — słówka z obrazkami · Słownik Sowie Fiszki', t.name + ' po angielsku: ' + t.words.slice(0, 8).map(function (m) { return m.head; }).join(', ') + '… Obrazki i wymowa.', '/slownik/temat/' + t.id);
    app.innerHTML = '<div class="w"><div class="hrow" style="margin-top:28px"><div><h1 style="font:800 clamp(34px,6vw,64px)/1 var(--disp);letter-spacing:-.04em">' + esc(t.name) + '</h1><p style="color:var(--mut);margin-top:10px">Dotknij karty, żeby usłyszeć słowo i zobaczyć tłumaczenie.</p></div><div class="acts" style="margin:0"><button class="btn p" id="bTQ">Quiz z tego tematu</button><button class="btn" id="bTA">Odwróć wszystkie</button></div></div><div class="tcards">' + t.words.map(function (m) { return '<div class="flip"><button ' + 'data-flip="' + esc(m.head) + '" aria-label="' + esc(m.head + ' — ' + m.tr) + '"><span class="sd"><span class="em">' + (emOk(m.em) ? m.em : '📘') + '</span><b class="en">' + esc(m.head) + '</b></span><span class="sd r"><b>' + esc(m.tr) + '</b></span></button><a data-nav href="' + esc(url(L, m.key, 'en')) + '" tabindex="-1">Otwórz hasło</a></div>'; }).join('') + '</div></div>';
    $('#bTQ').onclick = function () { quiz(t.words.map(function (m) { return m.key; }), t.name); };
    $('#bTA').onclick = function () { var on = !$('.flip.on'); $$('.flip').forEach(function (f) { f.classList.toggle('on', on); }); };
  }

  // ── podpowiedzi ──
  var sT, sN = 0, sSel = -1, sL = [];
  function clr() { $('#bClr').hidden = !Q.value; }
  function hideSug() { sug.hidden = true; sSel = -1; Q.setAttribute('aria-expanded', 'false'); }
  function mark(h, q) { var i = h.toLowerCase().indexOf(q.toLowerCase()); return i < 0 || !q ? esc(h) : esc(h.slice(0, i)) + '<mark>' + esc(h.slice(i, i + q.length)) + '</mark>' + esc(h.slice(i + q.length)); }
  function suggest() {
    var q = Q.value.trim(), n = ++sN; clr(); if (!q) { hideSug(); if (view.type === 'home') hits(null); return; }
    if (!stats) { sug.innerHTML = '<div class="hd">Chwileczkę, wczytuję słownik…</div>'; sug.hidden = false; }
    call('suggest', L, q).then(function (a) {
      if (n !== sN || document.activeElement !== Q) return; sL = a; sSel = -1; var nr = false;
      sug.innerHTML = a.length ? a.map(function (m, i) { var hd = m.near && !nr ? (nr = true, '<div class="hd">Może chodziło Ci o:</div>') : ''; return hd + '<button type="button" class="sg" role="option" id="sg' + i + '" data-i="' + i + '">' + pic(m) + '<b>' + mark(m.head, q) + '</b><span class="t">' + esc(m.tr) + '</span><span class="code ' + (m.dir === 'pl' ? 'pl">PL' : 'en">' + L.toUpperCase()) + '</span></button>'; }).join('') : '<div class="hd">Nie ma takiego słowa. Sprawdź pisownię.</div>';
      sug.hidden = false; sug.scrollTop = 0; Q.setAttribute('aria-expanded', 'true'); if (view.type === 'home') hits(a);
    }).catch(function () {});
  }
  Q.addEventListener('input', function () { clearTimeout(sT); sT = setTimeout(suggest, 70); });
  Q.addEventListener('focus', function () { $('#micM').hidden = true; if (Q.value && view.type !== 'home') Q.select(); });
  Q.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!sug.hidden) { hideSug(); e.preventDefault(); } return; }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !sug.hidden) { e.preventDefault(); var b = $$('.sg', sug); if (!b.length) return; sSel = (sSel + (e.key === 'ArrowDown' ? 1 : -1) + b.length + (sSel < 0 && e.key === 'ArrowUp' ? 1 : 0)) % b.length; b.forEach(function (x, i) { x.classList.toggle('sel', i === sSel); }); b[sSel].scrollIntoView({ block: 'nearest' }); Q.setAttribute('aria-activedescendant', 'sg' + sSel); }
  });
  sug.addEventListener('pointerdown', function (e) { e.preventDefault(); });
  sug.addEventListener('click', function (e) { var b = e.target.closest('.sg'); if (b) { var m = sL[+b.dataset.i]; go(m.key, m.dir); } });
  form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(sT); sN++; if (sSel >= 0 && sL[sSel]) return go(sL[sSel].key, sL[sSel].dir); if (Q.value.trim()) go(Q.value); else Q.focus(); });
  $('#bClr').onclick = function () { Q.value = ''; Q.focus(); suggest(); };
  document.addEventListener('focusout', function () { setTimeout(function () { if (!form.contains(document.activeElement)) { hideSug(); if (view.type === 'home' && !Q.value) document.body.classList.remove('typing'); } }, 120); });

  // ── klikanie: linki, głośniki, słowa w zdaniach ──
  document.addEventListener('click', function (e) {
    var t = e.target, a = t.closest('a[data-nav]');
    if (!t.closest('#micM')) $('#micM').hidden = true;
    if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
      e.preventDefault(); if (a.dataset.core !== undefined && document.startViewTransition && motion()) { var c = $('.core'), s = a.querySelector('.em') || a; if (c) c.style.viewTransitionName = 'none'; s.style.viewTransitionName = 'core'; }
      $$('dialog[open]').forEach(function (d) { d.close(); }); history.pushState({}, '', a.getAttribute('href')); hideSug(); route(); return;
    }
    var s1 = t.closest('[data-say]'); if (s1) { say(s1.dataset.say, s1.dataset.lang || LANG[L][2], +s1.dataset.rate || 0, s1.dataset.src, s1); return; }
    var f = t.closest('[data-flip]'); if (f) { var on = f.parentNode.classList.toggle('on'); if (on) say(f.dataset.flip, LANG[L][2]); return; }
    var w = t.closest('.wd'); if (w) { word(w); return; }
    var bl = t.closest('.blur .b'); if (bl) { bl.classList.toggle('show'); return; }
    if (!t.closest('#pop')) pop.hidden = true;
  });
  function word(w) {
    var txt = w.textContent; say(txt, LANG[L][2]);
    call('lookup', L, txt).then(function (m) {
      pop.innerHTML = m ? (m.em && !m.weak ? '<span class="em">' + m.em + '</span>' : '<span></span>') + '<p><b>' + esc(m.head) + '</b><br>' + esc(m.tr) + '</p>' + sayBtn(m.head) + '<a class="lnk" data-nav href="' + esc(url(L, m.key, 'en')) + '">Otwórz hasło' + ic('go') + '</a>' : '<p style="grid-column:1/-1"><b>' + esc(txt) + '</b><br>Tego słowa nie ma jeszcze w słowniku.</p>';
      pop.hidden = false; var r = w.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight, y = r.bottom + 8; if (y + ph > innerHeight - 8) y = r.top - ph - 8;
      pop.style.left = Math.max(12, Math.min(innerWidth - pw - 12, r.left + r.width / 2 - pw / 2)) + scrollX + 'px'; pop.style.top = y + scrollY + 'px';
    });
  }
  document.addEventListener('keydown', function (e) { if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !$('dialog[open]')) { e.preventDefault(); Q.focus(); } if (e.key === 'Escape') pop.hidden = true; });
  $$('.lang button').forEach(function (b) { b.onclick = function () { if (b.dataset.l === L) return; var k = view.type === 'entry' && view.v.e.dir === 'pl' ? view.v.e.key : ''; history.pushState({}, '', url(b.dataset.l, k, k ? 'pl' : '')); route(); }; });

  // ── notes ──
  $('#bNotes').onclick = function () { drawNotes(); $('#dNotes').showModal(); };
  function drawNotes() {
    var a = notes(), d = $('#dNotes'), en = a.filter(function (x) { return x.l === L && x.dir === 'en'; });
    d.innerHTML = '<div class="dl"><div class="dh"><h2>Mój notes</h2><button class="ib" data-x aria-label="Zamknij">' + ic('x') + '</button></div>' + (a.length ? '<div class="acts" style="margin:0 0 16px">' + (en.length ? '<button class="btn p" id="nQ">Quiz z notesu</button>' : '') + '<button class="btn" id="nC">Kopiuj listę</button></div>' + a.map(function (m, i) { return '<div class="nt">' + pic(m) + '<a data-nav href="' + esc(url(m.l, m.key, m.dir)) + '"><b class="' + (m.dir === 'pl' ? 'pl' : 'en') + '">' + esc(m.head) + '</b><span>' + esc(m.tr) + '</span></a><button class="say" data-say="' + esc(m.head) + '" data-lang="' + (m.dir === 'pl' ? 'pl-PL' : LANG[m.l][2]) + '" aria-label="Posłuchaj">' + ic('say') + '</button><button data-del="' + i + '" aria-label="Usuń ' + esc(m.head) + '">' + ic('x') + '</button></div>'; }).join('') + '<p style="color:var(--mut);font-size:15px;margin-top:14px">Notes jest zapisany w tej przeglądarce.</p>' : '<p style="color:var(--mut)">Notes jest pusty. Otwórz hasło i kliknij gwiazdkę, a słówko trafi tutaj. Z zapisanych słówek zrobisz quiz.</p>') + '</div>';
    d.onclick = function (e) { var x = e.target.closest('[data-del]'); if (e.target === d || e.target.closest('[data-x]')) return d.close(); if (x) { var b = notes(); b.splice(+x.dataset.del, 1); ls(nK, JSON.stringify(b)); nCount(); drawNotes(); if ($('#bStar') && view.v) $('#bStar').setAttribute('aria-pressed', inN(L, view.v.e.dir, view.v.e.key)); } };
    if ($('#nQ')) $('#nQ').onclick = function () { d.close(); quiz(en.map(function (x) { return x.key; }), 'Mój notes'); };
    if ($('#nC')) $('#nC').onclick = function () { navigator.clipboard.writeText(a.map(function (x) { return x.head + ' - ' + x.tr; }).join('\n')).then(function () { toast('Lista skopiowana'); }, function () { toast('Nie udało się skopiować listy.'); }); };
  }
  // ── quiz ──
  function quiz(keys, title) {
    var d = $('#dQuiz'); call('quiz', L, keys, 8).then(function (qs) {
      var i = 0, res = []; d.onclick = function (e) { if (e.target.closest('[data-x]')) d.close(); }; d.showModal(); show();
      function show() {
        var q = qs[i], bar = '<div class="qb" aria-hidden="true">' + qs.map(function (_, j) { return '<i class="' + (res[j] === undefined ? '' : res[j] ? 'g' : 'b') + '"></i>'; }).join('') + '</div>';
        if (!q) {
          var n = res.filter(Boolean).length, bad = qs.filter(function (_, j) { return !res[j]; });
          d.innerHTML = '<div class="dl"><div class="dh">' + bar + '<button class="ib" data-x aria-label="Zamknij">' + ic('x') + '</button></div><div class="qq"><div class="em">' + (n === qs.length ? '🏆' : n >= qs.length / 2 ? '🎉' : '💪') + '</div><p>' + n + ' z ' + qs.length + ' dobrze</p></div>' + (bad.length ? '<h3 style="font:800 19px var(--disp)">Do powtórki</h3>' + bad.map(function (x) { return '<div class="nt" style="grid-template-columns:44px minmax(0,1fr) 40px">' + pic(x) + '<a data-nav href="' + esc(url(L, x.key, 'en')) + '"><b class="en">' + esc(x.head) + '</b><span>' + esc(x.tr) + '</span></a>' + sayBtn(x.head) + '</div>'; }).join('') : '') + '<div class="acts"><button class="btn p" id="qA">Jeszcze raz</button><button class="btn" data-x>Zamknij</button></div></div>';
          $('#qA').onclick = function () { d.close(); quiz(keys, title); }; if (n === qs.length) confetti($('.qq .em', d)); return;
        }
        d.innerHTML = '<div class="dl"><div class="dh">' + bar + '<button class="ib" data-x aria-label="Zamknij quiz">' + ic('x') + '</button></div><div class="qq">' + (q.t === 'gap' ? '<p>' + esc(q.q) + '</p><small>' + esc(q.qp) + '</small>' : (q.em && emOk(q.em) ? '<div class="em">' + q.em + '</div>' : '') + '<p class="pl">' + esc(q.q) + '</p>') + '</div><div class="opts">' + q.opts.map(function (o, j) { return '<button class="opt" data-i="' + j + '">' + esc(o) + '</button>'; }).join('') + '</div></div>';
        $('.opts', d).onclick = function (e) {
          var b = e.target.closest('.opt'); if (!b || b.disabled) return; var ok = +b.dataset.i === q.ok; res[i] = ok; $$('.opt', d).forEach(function (x, j) { x.disabled = true; if (j === q.ok) x.classList.add('ok'); }); if (!ok) b.classList.add('no');
          $$('.qb i', d)[i].className = ok ? 'g' : 'b'; var at = Date.now(), my = i, nx = function () { setTimeout(function () { if (d.open && i === my) { i++; show(); } }, Math.max(ok ? 350 : 900, (ok ? 1000 : 2300) - (Date.now() - at))); }; say(q.t === 'gap' ? q.q.replace('______', q.head) : q.head, LANG[L][2], 0, '', null, nx); setTimeout(function () { if (d.open && i === my) { i++; show(); } }, 9000);
        };
      }
    });
  }
  function confetti(from) {
    if (!motion() || !Element.prototype.animate) return; var r = from.getBoundingClientRect(), E = ['⭐', '✨', '🎉', '💛', '💜'];
    for (var i = 0; i < 16; i++) (function (i) { var s = document.createElement('span'), a = Math.random() * 6.28, d = 70 + Math.random() * 130, x = r.left + r.width / 2, y = r.top + r.height / 2; s.className = 'cf em'; s.textContent = E[i % 5]; ($('dialog[open]') || document.body).appendChild(s); s.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) scale(.3)', opacity: 1 }, { transform: 'translate(' + (x + Math.cos(a) * d) + 'px,' + (y + Math.sin(a) * d - 50) + 'px) scale(1) rotate(' + a * 60 + 'deg)', opacity: 1, offset: .55 }, { transform: 'translate(' + (x + Math.cos(a) * d * 1.15) + 'px,' + (y + Math.sin(a) * d + 90) + 'px) scale(.7) rotate(' + a * 120 + 'deg)', opacity: 0 }], { duration: 1000 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = function () { s.remove(); }; })(i);
  }

  if (window.__sfDictTest) window.__sfDictTest({ call: call, route: route, go: go, view: function () { return view; } });
  boot(); route();
})();
