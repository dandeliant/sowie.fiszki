'use strict';
// ═══════════════════════════════════════════════════════════════
//  🦉 Test na start (/test-na-start) — krótki test bez logowania, który proponuje klasę albo kurs.
//  · pytania: słówka Klasa 1–8 (data.js; „od podstaw” 1–4 to te same słówka, po dwie klasy w części), luki ze zdań
//    przykładowych, a dla angielskiego gramatyka A1–B2 (GR niżej); złe odpowiedzi — distractors.js
//  · poziom: 1–8 = klasa, w której osoba zna mniej więcej połowę słówek (tam jest najwięcej nowego, a nauka nie męczy);
//    9–10 = gramatyka B1+/B2. Po każdej odpowiedzi liczymy na nowo prawdopodobieństwo każdego poziomu (est)
//    i następne pytanie bierzemy z tego poziomu — po dobrych odpowiedziach idzie wyżej, po złych niżej
//  · data.js jest duży, więc wczytuje się dopiero, gdy ktoś zacznie wybierać język
//  · wynik tylko w tej przeglądarce: localStorage['fiszki_test_start']
//  Część bez DOM (SfTestStart) działa też w Node: node .claude/sftest/start-unit.js
// ═══════════════════════════════════════════════════════════════
(function (root) {
  var SUF = { en: '', fr: 'Fr', de: 'De', ru: 'Ru', es: 'Es', it: 'It' };
  var LNAME = { en: 'Angielski', fr: 'Francuski', de: 'Niemiecki', ru: 'Rosyjski', es: 'Hiszpański', it: 'Włoski' };
  var LADJ = { en: 'angielsk', fr: 'francusk', de: 'niemieck', ru: 'rosyjsk', es: 'hiszpańsk', it: 'włosk' };

  // Gramatyka (tylko angielski): [poziom, zdanie z ___, dobra odpowiedź, [3 złe], temat, adres w /egzaminy/temat/, zdanie po polsku (łatwe pytania)]
  var GR = [
    [2, 'I ___ ten years old.', 'am', ['have', 'is', 'are'], 'Czasownik „to be”', 'czasowniki-posilkowe', 'Mam dziesięć lat.'],
    [2, 'This is my sister. ___ name is Ola.', 'Her', ['His', 'She', 'Hers'], 'Zaimki', 'zaimki', 'To jest moja siostra. Ma na imię Ola.'],
    [3, 'She ___ got a new bike.', 'has', ['have', 'is', 'does'], 'Have got', 'have-got', 'Ona ma nowy rower.'],
    [3, 'There ___ two cats in the garden.', 'are', ['is', 'have', 'be'], 'There is, there are', 'there-is-there-are', 'W ogrodzie są dwa koty.'],
    [3, 'I ___ swim, but my little brother can’t.', 'can', ['am', 'do', 'have'], 'Can i could', 'can-could-be-able-to', 'Umiem pływać, ale mój młodszy brat nie umie.'],
    [4, 'My brother ___ football every Saturday.', 'plays', ['play', 'is play', 'playing'], 'Present Simple', 'present-simple', 'Mój brat gra w piłkę w każdą sobotę.'],
    [4, '___ you like pizza?', 'Do', ['Are', 'Does', 'Have'], 'Present Simple', 'present-simple', 'Lubisz pizzę?'],
    [4.5, 'Look! It ___ outside.', 'is snowing', ['snow', 'is snow', 'snowing'], 'Present Continuous', 'present-continuous', 'Patrz! Na dworze pada śnieg.'],
    [5, 'We ___ to the cinema yesterday.', 'went', ['go', 'goed', 'have gone'], 'Past Simple', 'past-simple'],
    [5, '___ you see Tom at the party last night?', 'Did', ['Do', 'Were', 'Are'], 'Past Simple', 'past-simple'],
    [5, 'My house is ___ than yours.', 'bigger', ['big', 'more big', 'the biggest'], 'Stopniowanie przymiotników', 'stopniowanie'],
    [5.5, 'There isn’t ___ milk in the fridge.', 'any', ['some', 'many', 'no'], 'Some, any, much, many', 'some-any-much-many'],
    [6, 'Look at those clouds! It ___ rain.', 'is going to', ['goes to', 'is go to', 'going'], '„Be going to”', 'be-going-to'],
    [6, 'I was watching TV when the phone ___.', 'rang', ['rings', 'ring', 'has rung'], 'Past Continuous', 'past-continuous'],
    [6.5, 'I ___ never been to London.', 'have', ['am', 'did', 'was'], 'Present Perfect', 'present-perfect'],
    [7, 'If it rains tomorrow, we ___ at home.', 'will stay', ['would stay', 'stayed', 'are stay'], 'Okresy warunkowe', 'okresy-warunkowe'],
    [7, 'You ___ touch that! It’s very hot.', 'mustn’t', ['don’t have to', 'needn’t', 'couldn’t'], 'Must i have to', 'must-have-to-need'],
    [7, 'I’ve lived here ___ 2015.', 'since', ['for', 'from', 'by'], 'Present Perfect', 'present-perfect'],
    [7.5, 'The girl ___ lives next door is from Spain.', 'who', ['which', 'whose', 'what'], 'Who, which, that', 'who-which-that'],
    [7.5, 'When I was little, I ___ afraid of dogs.', 'used to be', ['use to be', 'was used be', 'used be'], 'Used to', 'used-to'],
    [8, 'This bridge ___ in 1998.', 'was built', ['built', 'is built', 'has built'], 'Strona bierna', 'strona-bierna'],
    [8.5, 'She asked me where ___.', 'I lived', ['did I live', 'do I live', 'lived I'], 'Mowa zależna', 'mowa-zalezna'],
    [8.5, 'I’m looking forward to ___ you.', 'seeing', ['see', 'saw', 'be seeing'], 'Gerund (-ing)', 'bezokolicznik-i-gerund'],
    [9, 'If I ___ more money, I would travel around the world.', 'had', ['have', 'will have', 'would have'], 'Okresy warunkowe', 'okresy-warunkowe'],
    [9, 'By the time we got to the station, the train ___.', 'had left', ['has left', 'leaves', 'would leave'], 'Past Perfect', 'past-perfect'],
    [9, 'You ___ have told me earlier. Now it’s too late!', 'should', ['shall', 'can', 'ought'], 'Perfect modals', 'perfect-modals'],
    [9.5, 'He denied ___ the window.', 'breaking', ['to break', 'break', 'to have break'], 'Gerund (-ing)', 'bezokolicznik-i-gerund'],
    [10, 'If you had studied harder, you ___ the exam.', 'would have passed', ['will pass', 'had passed', 'would had passed'], 'Okresy warunkowe', 'okresy-warunkowe'],
    [10, 'I wish I ___ that yesterday. Now she’s angry with me.', 'hadn’t said', ['didn’t say', 'haven’t said', 'wouldn’t say'], 'Zdania z „wish”', 'okresy-warunkowe'],
    [10, 'I’m going to ___ before the wedding.', 'have my hair cut', ['have my hair cutting', 'have cut my hair by', 'get cut my hair'], 'Have something done', 'have-something-done'],
    [10, 'Not only ___ late, but he also forgot his homework.', 'was he', ['he was', 'he is', 'did he be'], 'Inwersja', 'inwersja']
  ];

  /* ── ocena poziomu ── */
  var LO = 0, HI = 10.5, STEP = 0.25, SLOPE = 1.25;
  function est0() {
    var g = []; for (var x = LO; x <= HI + 1e-9; x += STEP) g.push({ x: x, p: Math.exp(-Math.pow((x - 4.2) / 3.2, 2) / 2) });
    return norm(g);
  }
  function norm(g) { var s = 0; g.forEach(function (a) { s += a.p; }); g.forEach(function (a) { a.p /= s; }); return g; }
  function knows(x, lvl) { return 1 / (1 + Math.exp(-SLOPE * (x - lvl))); }
  function upd(g, lvl, ok, guess) { return norm(g.map(function (a) { var k = knows(a.x, lvl), p = guess + (1 - guess) * k; return { x: a.x, p: a.p * (ok ? p : 1 - k) }; })); }
  function mean(g) { var s = 0; g.forEach(function (a) { s += a.x * a.p; }); return s; }
  function sd(g) { var m = mean(g), s = 0; g.forEach(function (a) { s += (a.x - m) * (a.x - m) * a.p; }); return Math.sqrt(s); }

  /* ── słówka ── */
  var ART = { fr: /^(?:(?:le|la|les|un|une|des)\s+|l['’]\s*)(?=\S)/i, de: /^(?:der|die|das)\s+(?=\S)/i, es: /^(?:el|la|los|las)\s+(?=\S)/i, it: /^(?:(?:il|lo|la|i|gli|le)\s+|l['’]\s*)(?=\S)/i };
  function bare(w, l) { var r = ART[l]; w = String(w == null ? '' : w).trim(); return r ? w.replace(r, '') : w; }
  var CYR = { а: 'a', б: 'b', в: 'w', г: 'g', д: 'd', е: 'e', ё: 'o', ж: 'z', з: 'z', и: 'i', й: 'j', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'ch', ц: 'c', ч: 'cz', ш: 'sz', щ: 'szcz', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'ju', я: 'ja' };
  function plain(s) {
    return String(s || '').toLowerCase().replace(/[а-яё]/g, function (c) { return CYR[c]; }).replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '').trim();
  }
  function lev(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var c = [i]; for (j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[b.length];
  }
  // słówko podobne do polskiego (telefon – telephone, dom – дом) niczego nie sprawdza → pomijamy
  function alike(pl, fw, l) {
    var a = plain(String(pl).replace(/\(.*?\)/g, '')), b = plain(bare(fw, l)); if (!a || !b) return true;
    return 1 - lev(a, b) / Math.max(a.length, b.length) >= 0.55 || (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4));
  }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  /** zdanie z luką albo null: słówko (bez rodzajnika) musi być w zdaniu dokładnie raz i w tej samej formie */
  function gapOf(w, l) {
    var s = w.fs, b = bare(w.f, l); if (!s || !b || /[\/(),]/.test(b) || s.length > 70 || s.split(/\s+/).length < 4) return null;
    var re = new RegExp('(^|[^\\p{L}\\p{N}])' + esc(b) + '(?![\\p{L}\\p{N}])', 'giu'), m = s.match(re); if (!m || m.length !== 1) return null;
    var at = s.search(re) + m[0].length - b.length, word = s.slice(at, at + b.length);
    if (word !== b) return null;                                  // inna wielkość liter (początek zdania) zdradzałaby odpowiedź
    return { a: s.slice(0, at), b: s.slice(at + b.length), word: b };
  }
  /** pula słówek jednej klasy: [ { pl, f, emo, ps, fs, topic, unit, book, k } … ]; zdanie z luką liczymy dopiero, gdy jest potrzebne (gap) */
  function pool(BOOKS, l, k) {
    var id = 'klasa' + k + SUF[l], b = BOOKS[id], P = [];
    if (b && b.units) Object.keys(b.units).forEach(function (u) {
      var U = b.units[u]; if (!U || !Array.isArray(U.words) || u === 'all') return;
      U.words.forEach(function (w) {
        if (!w || !w[0] || !w[1]) return;
        var o = w.length > 4 ? 3 : 2, x = { pl: String(w[0]), f: String(w[1]), emo: o === 3 ? w[2] : '', ps: w[o] || '', fs: w[o + 1] || '', topic: U.name || '', unit: u, book: id, k: k };
        if (x.pl.length <= 34 && x.f.length <= 34 && x.f.split(' ').length <= 4 && !alike(x.pl, x.f, l)) P.push(x);
      });
    });
    return P;
  }
  function gap(w, l) { if (w.gap === undefined) w.gap = gapOf(w, l); return w.gap; }

  /* ── test ── */
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(a, rnd) { return a[Math.floor(rnd() * a.length)]; }

  /** cfg: { l: 'en', adult: true, BOOKS, rnd?, wrongs(ans, field, word, prompt) → [3 teksty] } */
  function create(cfg) {
    var rnd = cfg.rnd || Math.random, l = cfg.l, P = {}, en = l === 'en';
    var T = { l: l, adult: !!cfg.adult, total: en && cfg.adult ? 22 : 20, n: 0, log: [], g: est0(), done: false };
    var used = {}, units = [], gUsed = {}, gTopic = {}, gN = 0, last = '';
    // co ile gramatyka i zdania z luką (numery pytań od 1)
    var GPOS = en ? (cfg.adult ? [4, 7, 9, 12, 14, 17, 19, 21] : [5, 8, 11, 14, 17, 19]) : [], CPOS = en ? [6, 10, 15] : [6, 9, 12, 16, 19];
    T.level = function () { return mean(T.g); };
    T.sd = function () { return sd(T.g); };

    function bad2() { var a = T.log.slice(-2); return a.length === 2 && !a[0].ok && !a[1].ok; }
    function grammar(m) {
      var c = GR.filter(function (q) { return !gUsed[q[1]] && !(gTopic[q[4]] && Math.abs(q[0] - m) > 0.6); });
      if (!c.length) return null;
      c.sort(function (a, b) { return Math.abs(a[0] - m) - Math.abs(b[0] - m); });
      var d = Math.abs(c[0][0] - m), top = c.filter(function (q) { return Math.abs(q[0] - m) <= d + 0.5; }), fresh = top.filter(function (q) { return !gTopic[q[4]]; });
      var q = pick(fresh.length ? fresh : top, rnd); gUsed[q[1]] = 1; gTopic[q[4]] = 1; gN++;
      var s = q[1].split('___');
      return { type: 'gr', lvl: q[0], a: s[0], b: s[1], pl: q[6] || '', ans: q[2], opts: shuffle([q[2]].concat(q[3]), rnd), topic: q[4], slug: q[5] };
    }
    function vocab(m, type) {
      var k = Math.max(1, Math.min(8, Math.round(m))), order = [k];
      for (var d = 1; d < 8; d++) order.push(k - d, k + d);
      for (var i = 0; i < order.length; i++) {
        var K = order[i]; if (K < 1 || K > 8) continue;
        var words = (P[K] = P[K] || pool(cfg.BOOKS, l, K)).filter(function (w) { return !used[w.pl.toLowerCase()] && !used[w.f.toLowerCase()]; });
        if (!words.length) continue;
        var other = words.filter(function (w) { return units.indexOf(w.book + w.unit) < 0; });          // najpierw rozdziały, których jeszcze nie było
        for (var t = 0; t < 40; t++) {
          var w = pick(other.length && t < 25 ? other : words, rnd); if (type === 'gap' && !gap(w, l)) continue;
          var q = build(w, type);
          if (!q) continue;
          used[w.pl.toLowerCase()] = used[w.f.toLowerCase()] = 1; units.push(w.book + w.unit); if (units.length > 12) units.shift();
          return q;
        }
      }
      return null;
    }
    function build(w, type) {
      var field = type === 'f2p' ? 0 : 1, ans = field ? w.f : w.pl, prompt = field ? w.pl : w.f, bad = cfg.wrongs(ans, field, w, prompt) || [];
      if (type === 'gap') { ans = w.gap.word; bad = bad.map(function (x) { return bare(x, l); }); }
      var seen = {}, opts = []; seen[ans.toLowerCase()] = 1;
      bad.forEach(function (x) { x = String(x || ''); if (x && !seen[x.toLowerCase()]) { seen[x.toLowerCase()] = 1; opts.push(x); } });
      if (opts.length < 3) return null;
      opts = shuffle([ans].concat(opts.slice(0, 3)), rnd);
      return { type: type, lvl: w.k, w: w, ans: ans, opts: opts, topic: w.topic, a: type === 'gap' ? w.gap.a : '', b: type === 'gap' ? w.gap.b : '', pl: type === 'gap' ? w.ps : w.pl, f: w.f, emo: type === 'p2f' && w.k <= 3 ? w.emo : '' };
    }
    T.next = function () {
      if (T.done) return null;
      var n = T.n + 1, m = mean(T.g) - (bad2() ? 0.8 : 0), q = null;                       // po dwóch pomyłkach pod rząd — coś łatwiejszego
      var gr = GPOS.indexOf(n) >= 0 || (en && T.adult && m >= 8.2 && n > 7 && T.log.length && T.log[T.log.length - 1].type !== 'gr');
      if (gr && m >= 2.2 && gN < 10) q = grammar(m);
      if (!q && CPOS.indexOf(n) >= 0 && m >= 2.5) q = vocab(m, 'gap');
      if (!q) q = vocab(m, last === 'f2p' ? 'p2f' : 'f2p');
      if (!q) q = vocab(m, 'f2p') || vocab(m, 'p2f');
      if (q && (q.type === 'f2p' || q.type === 'p2f')) last = q.type;
      T.q = q; if (!q) T.done = true;
      return q;
    };
    /** i = numer odpowiedzi albo -1 („Nie wiem”) */
    T.answer = function (i) {
      var q = T.q; if (!q) return; var ok = i >= 0 && q.opts[i] === q.ans;
      T.g = upd(T.g, q.lvl, ok, 0.25);
      T.log.push({ type: q.type, lvl: q.lvl, ok: ok, dk: i < 0, given: i < 0 ? '' : q.opts[i], ans: q.ans, topic: q.topic, slug: q.slug || '', a: q.a, b: q.b, pl: q.pl, wpl: q.w ? q.w.pl : '', f: q.f || '' });
      T.n++; T.q = null;
      // ktoś zaczyna od zera — nie męczymy go całym testem
      if (T.n >= 10 && mean(T.g) < 1.3 && T.log.slice(-6).filter(function (x) { return x.ok; }).length <= 1) { T.done = true; T.zero = true; }
      if (T.n >= T.total) T.done = true;
    };
    return T;
  }

  /* ── wynik ── */
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  var ROMAN = { kl: ['', 'pierwsze słowa: dom, rodzina, zwierzęta i jedzenie', 'ubrania, posiłki, pogoda i miasto', 'mój dzień, zawody, wakacje i sport', 'wygląd, zakupy, kraje i święta', 'przyroda, podróże, gotowanie i praca', 'pieniądze, zdrowie, technologia i etapy życia', 'kultura, środowisko, kariera i moda', 'nauka, społeczeństwo, zdrowie i media'],
    st: ['', 'najpotrzebniejsze słówka o domu, szkole, rodzinie i jedzeniu', 'ludzie, zakupy, miasto i podróże', 'kuchnia, praca, zdrowie i technologia', 'kultura, nauka, środowisko i społeczeństwo'] };
  function kl(l, k) { return { id: 'klasa' + k + SUF[l], name: 'Klasa ' + k, sub: ROMAN.kl[k], icon: '🎒' }; }
  function st(l, k) { return { id: 'start' + SUF[l].concat(l === 'en' ? 'En' : '') + k, name: LNAME[l] + ' od podstaw — część ' + k, sub: ROMAN.st[k], icon: ['', '🌱', '🌿', '🌳', '🏔️'][k] }; }
  function course(id, name, sub, icon) { return { id: id, name: name, sub: sub, icon: icon, premium: true }; }
  // 🚀 kurs od zera (kurs/*.js): A1 za darmo po zalogowaniu, dalej Premium; C1 tylko angielski
  var KN = { A1: ['od zera', 'powitania, liczby, rodzina, dom i proste rozmowy, krok po kroku', '🥚'], A2: ['podstawy', 'codzienne sprawy, zakupy, podróże i czas przeszły', '🐣'], B1: ['poziom średni', 'praca, zdrowie, media i dłuższe rozmowy', '🐥'], B2: ['poziom wyższy średni', 'dokładniejsze słowa na trudniejsze tematy', '🦅'], C1: ['poziom zaawansowany', 'rzadsze słowa, idiomy i precyzyjne wyrażenia', '🦉'] };
  function kurs(l, p) { return { id: 'kurs' + (SUF[l] || 'En') + p, name: LNAME[l] + ' ' + p + ' — ' + KN[p][0], sub: KN[p][1], icon: KN[p][2], premium: p !== 'A1', login: true }; }
  function daily(l) { return SUF[l] || l === 'en' ? course('everyday' + (SUF[l] || 'En'), LNAME[l] + ' na co dzień', 'codzienne pytania i odpowiedzi, od łatwych do trudnych', '🗨️') : null; }

  /** L (poziom), l, adult → { main, alt, altWhy, cefr } */
  function recommend(L, l, adult) {
    var r = {}, hasDaily = l === 'en' || l === 'fr' || l === 'de' || l === 'ru', k, d;
    if (!adult) {
      k = clamp(Math.round(L), 1, 8); d = L - k; r.main = kl(l, k);
      if (k === 8 && L >= 8.3) {
        r.top = true;
        if (l === 'en') { r.alt = { url: '/E8English', name: 'E8 English — trener egzaminu', sub: 'zadania jak na egzaminie ósmoklasisty', icon: '🎯', e8: true }; r.altWhy = 'Jeśli słówka z Klasy 8 są już łatwe, czas na zadania egzaminacyjne.'; }
        else if (hasDaily) { r.alt = daily(l); r.altWhy = 'Jeśli słówka z Klasy 8 są już łatwe, poćwicz całe rozmowy.'; }
      }
      if (!r.alt) {
        if (k === 1 || (d > 0 && k < 8)) { r.alt = kl(l, k + 1); r.altWhy = k === 1 && L < 1.5 ? 'Gdy pierwsze słowa będą już łatwe.' : 'Jeśli Klasa ' + k + ' okaże się za łatwa.'; }
        else { r.alt = kl(l, k - 1); r.altWhy = 'Na spokojniejszy początek i powtórkę.'; }
      }
      return r;
    }
    r.cefr = L < 1.3 ? 'początek' : L < 2.5 ? 'A1' : L < 4.5 ? 'A1+' : L < 6.5 ? 'A2' : L < 8.3 ? 'A2+ / B1' : L < 9.2 ? 'B1' : L < 9.8 ? 'B1+' : 'B2';
    if (l === 'en' && L >= 9.2) {
      r.top = true; r.main = kurs(l, L < 9.8 ? 'B2' : 'C1');
      r.alt = course('businessEnglish', 'Business English', 'spotkania, e-maile i negocjacje', '💼'); r.altWhy = 'Jeśli angielski jest Ci potrzebny w pracy.'; r.free = st(l, 4); return r;
    }
    if (l === 'en' && L >= 8.3) {
      r.top = true; r.main = kurs(l, 'B1'); r.alt = course('phrasalVerbs', 'Phrasal Verbs', 'czasowniki frazowe z filmów i zwykłych rozmów', '🧩'); r.altWhy = 'Krótki kurs, 30 najczęstszych czasowników.'; r.free = st(l, 4); return r;
    }
    var s = (L + 0.5) / 2; k = clamp(Math.round(s), 1, 4); d = s - k; r.main = st(l, k);
    r.alt = kurs(l, L < 3.5 ? 'A1' : L < 8.3 ? 'A2' : 'B1'); r.altWhy = 'Jeśli wolisz jeden długi kurs, który prowadzi od pierwszych słówek do trudnych tekstów.';
    return r;
  }
  function why(L, r, adult) {
    var where = adult ? 'z tej części' : 'z tej klasy';
    if (L < 1.3) return 'To dobre miejsce na pierwszy krok. Zaczynasz od najprostszych słówek z obrazkami, nic nie trzeba umieć wcześniej.';
    if (r.top && r.main.premium) return 'Słówka na poziomie szkoły podstawowej już znasz, więc proponujemy kurs, w którym będzie dla Ciebie coś nowego.';
    if (r.top || L > 8.3) return 'Większość słówek ' + where + ' jest Ci już znana. Warto uzupełnić to, czego jeszcze brakuje.';
    return 'Według testu mniej więcej połowa słówek ' + where + ' jest Ci już znana. Reszta będzie nowa, ale nie za trudna.';
  }

  root.SfTestStart = { create: create, recommend: recommend, why: why, pool: pool, gap: gap, GR: GR, gapOf: gapOf, bare: bare, alike: alike, LNAME: LNAME, LADJ: LADJ, SUF: SUF };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.SfTestStart;
  if (typeof document === 'undefined') return;

  /* ═════════════ strona ═════════════ */
  var KEY = 'fiszki_test_start', BCP = { en: 'en-GB', fr: 'fr-FR', de: 'de-DE', ru: 'ru-RU', es: 'es-ES', it: 'it-IT' };
  var $ = function (id) { return document.getElementById(id); };
  var h = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var T = null, box, busy = false, dataP = null;
  root.SfTestStart.now = function () { return T; };   // dla testów w przeglądarce
  function read() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function logged() { try { if (sessionStorage.getItem('fiszki_user') === '__guest__') return false; return !!(sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist')); } catch (e) { return false; } }

  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { s.remove(); no(new Error(src)); }; document.head.appendChild(s); }); }
  function data() {
    if (!dataP) dataP = script('/data.js').then(function () { return typeof sfBooksWant === 'function' ? sfBooksWant() : null; }).then(function () { return script('/book-access.js'); }).then(function () { return script('/distractors.js'); }).catch(function (e) { dataP = null; throw e; });
    return dataP;
  }
  function wrongs(ans, field, w, prompt) {
    var B = BOOKS[w.book], unit = (B && B.units[w.unit] && B.units[w.unit].words) || [];
    return generateDistractors(ans, unit, 3, field, { wide: sfBookPool(w.book), prompt: prompt, typos: false });
  }
  function form() { var f = $('tnForm'); return { l: (f.querySelector('input[name=tnL]:checked') || {}).value || 'en', adult: (f.querySelector('input[name=tnW]:checked') || {}).value === 'd' }; }

  function start() {
    if (busy) return; busy = true;
    var c = form(), b = $('tnGo'), err = $('tnErr'); err.hidden = true; b.setAttribute('aria-busy', 'true'); b.textContent = 'Przygotowuję pytania…';
    data().then(function () {
      T = create({ l: c.l, adult: c.adult, BOOKS: BOOKS, wrongs: wrongs });
      document.body.classList.add('tn-on'); $('tnForm').hidden = true; box.hidden = false; ask();
    }).catch(function () { err.hidden = false; }).then(function () { busy = false; b.removeAttribute('aria-busy'); b.textContent = 'Zacznij test'; });
  }

  function speak(t) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t.replace(/\s*\/\s*/g, ', ')), c = BCP[T.l]; u.lang = c; u.rate = .9;
    var v = speechSynthesis.getVoices().filter(function (x) { return x.lang.replace('_', '-') === c; })[0]; if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  var SPK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19z"/><path d="M15 9.2a4 4 0 0 1 0 5.6M18 6.5a8 8 0 0 1 0 11"/></svg>';
  function ask() {
    var q = T.next(); if (!q) { finish(); return; }
    var n = T.n + 1, lg = ' lang="' + T.l + '"', adj = LADJ[T.l], head, body, optL = lg;
    if (q.type === 'f2p') { head = 'Co to znaczy po polsku?'; optL = ''; body = '<p class="tn-w"' + lg + '>' + h(q.f) + ('speechSynthesis' in window ? '<button type="button" class="tn-s" aria-label="Posłuchaj">' + SPK + '</button>' : '') + '</p>'; }
    else if (q.type === 'p2f') { head = 'Jak to powiedzieć po ' + adj + 'u?'; body = '<p class="tn-w">' + (q.emo ? '<span class="tn-e" aria-hidden="true">' + h(q.emo) + '</span>' : '') + h(q.pl) + '</p>'; }
    else { head = q.type === 'gr' ? 'Która odpowiedź jest poprawna?' : 'Które słówko pasuje do zdania?'; body = '<p class="tn-z"' + lg + '>' + h(q.a) + '<span class="tn-g" role="img" aria-label="luka"></span>' + h(q.b) + '</p>' + (q.pl ? '<p class="tn-p">' + h(q.pl) + '</p>' : ''); }
    box.innerHTML = '<div class="tn-h"><span id="tnN">Pytanie ' + n + ' z ' + T.total + '</span><button type="button" class="tn-x" data-tn="stop">Przerwij</button></div>'
      + '<div class="tn-b" role="progressbar" aria-label="Postęp testu" aria-valuemin="0" aria-valuemax="' + T.total + '" aria-valuenow="' + T.n + '"><i style="width:' + Math.round(100 * T.n / T.total) + '%"></i></div>'
      + '<div class="tn-q"><h2 tabindex="-1" id="tnQ">' + head + '</h2>' + body + '</div>'
      + '<div class="tn-o"' + optL + '>' + q.opts.map(function (o, i) { return '<button type="button" data-i="' + i + '">' + h(o) + '</button>'; }).join('') + '</div>'
      + '<button type="button" class="tn-dk" data-i="-1">Nie wiem</button>';
    var t = $('tnQ'); if (t) t.focus({ preventScroll: true });
    if (box.getBoundingClientRect().top < 0 || n === 1) scrollTo(0, 0);
  }
  function choose(i, b) {
    if (busy || !T || !T.q) return; busy = true; b.classList.add('on');
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    setTimeout(function () { busy = false; T.answer(i); T.done ? finish() : ask(); }, 140);
  }

  function link(x) { return x.url ? x.url : '/app?gosc=1#/book/' + x.id; }
  // czy osoba może otworzyć podręcznik: ogólnodostępne zawsze, kursy Premium — gdy są na jej liście (book-access.js zostawia w BOOKS tylko dostępne)
  function has(x) { return !(x.premium || x.login) || (logged() && typeof BOOKS !== 'undefined' && ((window.sfKursMore || []).indexOf(x.id) >= 0 || !!BOOKS[x.id])); }
  function premNote(x) {
    if (x.e8) return '<p class="tn-pr">E8 English to osobna aplikacja: 7 dni za darmo, potem 5 pytań dziennie bez opłat albo płatny plan.</p>';
    if (!x.premium || has(x)) return '';
    return '<p class="tn-pr"><b>Kurs Premium.</b> ' + (logged() ? 'Twoje konto go teraz nie obejmuje.' : '<span class="p-on">Do 31 stycznia 2027 każda osoba z darmowym kontem ma Premium bez opłat.</span><span class="p-off">Nowe konto dostaje 30 dni Premium za darmo, potem kurs wymaga planu Premium.</span>') + ' <a href="/home.html#cennik">Cennik</a></p>';
  }
  function btn(x, cls, txt) {
    if (x.url) return '<a class="bt ' + cls + '" href="' + x.url + '">' + txt + '</a>';
    if ((x.premium || x.login) && !has(x) && !logged()) return '<a class="bt ' + cls + '" href="/login#rejestracja">Załóż darmowe konto</a>';
    return '<a class="bt ' + cls + '" data-gosc href="' + link(x) + '">' + txt + '</a>';
  }
  function finish() {
    var L = T.level(), r = recommend(L, T.l, T.adult), log = T.log;
    var rec = { v: 1, t: Date.now(), l: T.l, adult: T.adult, level: Math.round(L * 10) / 10, main: r.main.id || r.main.url, name: r.main.name, alt: r.alt.id || r.alt.url, ok: log.filter(function (x) { return x.ok; }).length, n: log.length };
    try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch (e) {}
    show(L, r, log);
  }
  function bars(log) {
    var N = [['f2p', 'Rozumiesz słówka'], ['p2f', 'Pamiętasz słówka po ' + LADJ[T.l] + 'u'], ['gap', 'Słówka w zdaniach'], ['gr', 'Gramatyka']];
    return '<ul class="tn-bars">' + N.map(function (x) {
      var a = log.filter(function (q) { return q.type === x[0]; }), o = a.filter(function (q) { return q.ok; }).length; if (!a.length) return '';
      return '<li><span>' + x[1] + '</span><b>' + o + ' z ' + a.length + '</b><i aria-hidden="true"><em style="width:' + Math.round(100 * o / a.length) + '%"></em></i></li>';
    }).join('') + '</ul>';
  }
  function uniq(a) { return a.filter(function (x, i) { return x && a.indexOf(x) === i; }); }
  function show(L, r, log) {
    var ok = log.filter(function (x) { return x.ok; }), bad = log.filter(function (x) { return !x.ok; }), lg = ' lang="' + T.l + '"';
    var good = uniq(ok.slice().sort(function (a, b) { return b.lvl - a.lvl; }).map(function (x) { return x.topic; })).slice(0, 5);
    var words = bad.filter(function (x) { return x.type !== 'gr'; }).sort(function (a, b) { return a.lvl - b.lvl; }).slice(0, 8), gram = {}, m = r.main;
    bad.forEach(function (x) { if (x.type === 'gr') gram[x.slug] = x.topic; });
    document.body.classList.remove('tn-on'); document.body.classList.add('tn-res');
    box.innerHTML = '<div class="tn-main"><p class="tn-k">' + (LNAME[T.l]) + ' · proponujemy</p><h2 tabindex="-1" id="tnQ"><span aria-hidden="true">' + m.icon + '</span> ' + h(m.name) + '</h2>'
      + '<p class="tn-sub">' + h(m.sub.charAt(0).toUpperCase() + m.sub.slice(1)) + '.' + (r.cefr ? ' Orientacyjny poziom: ' + r.cefr + '.' : '') + '</p><p>' + h(why(L, r, T.adult)) + '</p>' + premNote(m)
      + '<div class="bts">' + btn(m, 'go', has(m) ? 'Zacznij naukę' : 'Otwórz kurs') + (r.free && !has(m) ? btn(r.free, '', 'Zacznij bez konta: część 4') : '') + '</div>' + (!logged() && !m.premium ? '<p class="mut">Bez konta postęp się nie zapisuje. <a href="/login#rejestracja">Darmowe konto</a> założysz w minutę.</p>' : '') + '</div>'
      + '<div class="cd tn-alt"><h3>Druga możliwość: ' + h(r.alt.name) + '</h3><p>' + h(r.altWhy) + (r.alt.premium || r.alt.e8 ? ' ' + h(r.alt.sub.charAt(0).toUpperCase() + r.alt.sub.slice(1)) + '.' : '') + '</p>' + premNote(r.alt) + btn(r.alt, '', r.alt.url ? 'Zobacz' : 'Otwórz') + '</div>'
      + '<h2 class="tn-t">Dobre odpowiedzi: ' + ok.length + ' z ' + log.length + '</h2><p class="mut">Test sam dobiera trudność, dlatego prawie każdy robi w nim błędy. ' + (T.zero ? 'Zakończył się wcześniej, bo widać już, od czego zacząć.' : '') + '</p>' + bars(log)
      + '<div class="gr2">' + (good.length ? '<div class="cd"><h3>To już dobrze idzie</h3><ul class="ck">' + good.map(function (x) { return '<li>' + h(x) + '</li>'; }).join('') + '</ul></div>' : '')
      + (words.length || Object.keys(gram).length ? '<div class="cd"><h3>To warto powtórzyć</h3>' + (words.length ? '<ul class="tn-rep">' + words.map(function (x) { return '<li><b' + lg + '>' + h(x.type === 'gap' ? x.f : x.type === 'f2p' ? x.f : x.ans) + '</b> — ' + h(plOf(x)) + '</li>'; }).join('') + '</ul>' : '')
        + (Object.keys(gram).length ? '<p class="tn-gr">Gramatyka: ' + Object.keys(gram).map(function (s) { return '<a href="/egzaminy/temat/' + s + '">' + h(gram[s]) + '</a>'; }).join(', ') + '</p>' : '') + '</div>' : '') + '</div>'
      + '<details class="fq"><summary>Wszystkie pytania i odpowiedzi</summary><ol class="tn-all">' + log.map(function (x) {
        var q = x.type === 'f2p' ? '<b' + lg + '>' + h(x.f) + '</b>' : x.type === 'p2f' ? '<b>' + h(x.pl) + '</b>' : '<b' + lg + '>' + h(x.a) + '___' + h(x.b) + '</b>', al = x.type === 'f2p' ? '' : lg;
        return '<li class="' + (x.ok ? 'y' : 'n') + '">' + q + '<br>' + (x.ok ? '✓ <span' + al + '>' + h(x.ans) + '</span>' : (x.dk ? 'Nie wiem' : '✗ <span' + al + '>' + h(x.given) + '</span>') + ' → <strong' + al + '>' + h(x.ans) + '</strong>') + '</li>';
      }).join('') + '</ol></details>'
      + '<div class="bts"><button type="button" class="bt" data-tn="again">Zrób test jeszcze raz</button></div>';
    var t = $('tnQ'); if (t) t.focus({ preventScroll: true }); scrollTo(0, 0);
  }
  function plOf(x) { return x.type === 'f2p' ? x.ans : x.type === 'p2f' ? x.pl : (x.wpl || x.pl); }

  function home() {
    T = null; document.body.classList.remove('tn-on', 'tn-res'); box.hidden = true; box.innerHTML = ''; $('tnForm').hidden = false; lastResult(); scrollTo(0, 0); $('tnGo').focus({ preventScroll: true });
  }
  function lastResult() {
    var p = $('tnLast'), r = read(); if (!p) return;
    if (!r || !r.name || !LNAME[r.l]) { p.hidden = true; return; }
    var d = new Date(r.t).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
    p.innerHTML = 'Ostatni wynik (' + h(d) + '): <b>' + h(LNAME[r.l] === String(r.name).split(' ')[0] ? r.name : LNAME[r.l] + ' — ' + r.name) + '</b> <button type="button" class="tn-x" data-tn="forget">Usuń</button>'; p.hidden = false;
  }
  function init() {
    box = $('tnBox'); if (!box) return;
    var f = $('tnForm'), q = new URLSearchParams(location.search), l = q.get('l'), w = q.get('w');
    if (LNAME[l]) f.querySelector('input[name=tnL][value=' + l + ']').checked = true;
    if (w === 'd' || w === 'k') f.querySelector('input[name=tnW][value=' + w + ']').checked = true;
    f.addEventListener('submit', function (e) { e.preventDefault(); start(); });
    f.addEventListener('change', function () { data().catch(function () {}); });          // słówka wczytują się w tle, zanim ktoś kliknie „Zacznij test”
    $('tnGo').addEventListener('pointerenter', function () { data().catch(function () {}); }, { once: true });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.dataset.i != null && box.contains(b)) { choose(+b.dataset.i, b); return; }
      if (b.classList.contains('tn-s')) { speak(T.q.f); return; }
      if (b.dataset.tn === 'stop' || b.dataset.tn === 'again') home();
      if (b.dataset.tn === 'forget') { try { localStorage.removeItem(KEY); } catch (x) {} lastResult(); }
    });
    document.addEventListener('keydown', function (e) {
      if (!T || !T.q || e.ctrlKey || e.altKey || e.metaKey || !/^[0-4]$/.test(e.key)) return;
      var b = box.querySelector('[data-i="' + (+e.key - 1) + '"]'); if (b) { e.preventDefault(); choose(+e.key - 1, b); }
    });
    lastResult();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
