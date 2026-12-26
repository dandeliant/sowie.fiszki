// 🔎 Słownik (/slownik) — logika bez DOM: budowa haseł z BOOKS (data.js), wyszukiwanie, powiązania, quiz.
// Test: node .claude/sftest/slownik-unit.js
//
// Hasło = słowo obce po oczyszczeniu (bez „a / the / to”, nawiasów, wariantów po „/”). Ten sam wyraz z wielu
// podręczników to jedno hasło z listą wpisów (items) — powtórki z bazy pokazują się jako kolejne przykłady.
// Polskie hasło (plHeads) wskazuje na hasła obce, więc szukać można w obie strony.
(function (g) {
  'use strict';

  // ── tekst ──
  function fold(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/ł/g, 'l').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[’‘`´]/g, "'").replace(/œ/g, 'oe').replace(/\s+/g, ' ').trim();
  }
  function low(s) { return String(s == null ? '' : s).toLowerCase().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim(); }
  function letters(s) { return /\p{L}/u.test(s || ''); }
  function noPar(s) { return String(s).replace(/\s*\([^()]*\)/g, '').replace(/\s*\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim(); }
  function isSentence(s) { return /[.?!…]["”']?$/.test(s) || /[.?!]\s+\p{Lu}/u.test(s); }
  var ART = {
    en: /^(to|a|an|the)\s+(?=\S)/i, fr: /^(le|la|les|un|une|des)\s+|^l'/i, de: /^(der|die|das|ein|eine|den|dem)\s+/i, ru: /^$/
  };

  // Warianty po ukośniku: „autumn / fall”, „kasjer/kasjerka”, „at/in school”, „nauczyciel/ka”
  function slashes(s) {
    if (s.indexOf('/') < 0) return [s];
    if (/\s\/\s/.test(s)) {
      var out = []; s.split(/\s+\/\s+/).forEach(function (p) { slashes(p).forEach(function (x) { out.push(x); }); });
      return out;
    }
    var toks = s.split(' '), acc = [''];
    toks.forEach(function (t) {
      var alt = t.indexOf('/') > 0 && !/\d\/\d/.test(t) ? t.split('/').filter(Boolean) : [t];
      if (alt.length > 1 && /\p{L}/u.test(alt[0])) {   // nauczyciel/ka, zmęczony/a — końcówka zamiast całego słowa
        alt = alt.map(function (a, i) {
          var m = a.replace(/^-/, '');
          if (!i || !(a[0] === '-' || (m.length <= 2 && alt[0].length >= 5))) return a;
          return m.length === 1 && /[yiae]$/.test(alt[0]) ? alt[0].slice(0, -1) + m : alt[0] + m;
        });
      }
      var n = []; acc.forEach(function (p) { alt.forEach(function (a) { if (n.length < 6) n.push(p ? p + ' ' + a : a); }); }); acc = n;
    });
    return acc;
  }
  function aligned(pl, en) {   // tyle samo ukośników po obu stronach (co najmniej 2) → pary po kolei
    pl = noPar(pl); en = noPar(en); var p2 = pl.split(' / '), e2 = en.split(' / '), w1 = function (x) { return x.split(/[\s,]/)[0]; };
    if (p2.length === 2 && e2.length === 2 && !isSentence(en) && / /.test(p2[0]) && / /.test(e2[0]) && w1(p2[0]) === w1(p2[1]) && w1(e2[0]) === w1(e2[1])) return p2.map(function (x, i) { return [x, e2[i]]; });   // go home / go to school
    var cut = function (x) { return x.split(/(?<=\S)\/(?=\S)/); }, n = cut(en).length;
    if (n < 3 || cut(pl).length !== n || isSentence(en) || isSentence(pl) || /\s\/\s/.test(pl + en) || cut(pl).some(function (x) { return x.length < 3 || x[0] === '-'; })) return null;
    var side = function (x) {
      var t = slashes(x), c = cut(x), f = c[0].split(' '), e = x === en; if (t.length === n && (e || !/^\S+ .*\/.* \S+$/.test(x))) return t;
      return c.map(function (y, i) { return i && f.length > 1 && (e || !/^\S+ć( |$)/.test(y)) ? (e ? f.slice(0, -1).join(' ') : f[0]) + ' ' + y : y; });
    }, a = side(pl), b = side(en);
    return a.map(function (x, i) { return [x, b[i]]; });
  }
  function uniq(a) { var s = {}; return a.filter(function (x) { return x && !s[x] && (s[x] = 1); }); }

  // ── formy angielskie ──
  var IRREG = {};   // forma → bezokolicznik (went → go)
  var FORMS = {};   // bezokolicznik → [II forma, III forma]
  var PLUR = { children: 'child', men: 'man', women: 'woman', feet: 'foot', teeth: 'tooth', geese: 'goose', mice: 'mouse', people: 'person', leaves: 'leaf', knives: 'knife', wives: 'wife', lives: 'life', wolves: 'wolf', shelves: 'shelf', halves: 'half', thieves: 'thief', loaves: 'loaf', better: 'good', best: 'good', worse: 'bad', worst: 'bad' };
  function lemmas(w) {   // możliwe formy podstawowe, od najpewniejszej
    w = low(w).replace(/'s$|s'$/, ''); var r = [w], p = function (x) { if (x && x.length > 1 && r.indexOf(x) < 0) r.push(x); };
    if (IRREG[w]) p(IRREG[w]);
    if (PLUR[w]) p(PLUR[w]);
    if (/ies$/.test(w)) p(w.slice(0, -3) + 'y');
    if (/(s|x|z|ch|sh|o)es$/.test(w)) p(w.slice(0, -2));
    if (/[^su]s$/.test(w)) p(w.slice(0, -1));
    if (/ied$/.test(w)) p(w.slice(0, -3) + 'y');
    if (/ed$/.test(w)) { p(w.slice(0, -1)); p(w.slice(0, -2)); if (/(.)\1ed$/.test(w)) p(w.slice(0, -3)); }
    if (/ing$/.test(w) && w.length > 5) { p(w.slice(0, -3)); p(w.slice(0, -3) + 'e'); if (/(.)\1ing$/.test(w)) p(w.slice(0, -4)); if (/ying$/.test(w)) p(w.slice(0, -4) + 'ie'); }
    if (/ier$|iest$/.test(w)) p(w.replace(/ier$|iest$/, 'y'));
    if (/er$|est$/.test(w) && w.length > 4) { var b = w.replace(/er$|est$/, ''); p(b); p(b + 'e'); if (/(.)\1$/.test(b)) p(b.slice(0, -1)); }
    if (/ly$/.test(w) && w.length > 4) { p(w.slice(0, -2)); if (/ily$/.test(w)) p(w.slice(0, -3) + 'y'); }
    return r;
  }

  // ── budowa ──
  // opts: { lang, emoji: SF_DICT_EMOJI, skip: fn(book) → true = pomiń podręcznik }
  function build(BOOKS, opts) {
    opts = opts || {}; var lang = opts.lang || 'en';
    var G = new Map(), P = new Map(), art = ART[lang] || ART.en, order = 0;
    var EM = lang === 'en' ? emojiMap(opts.emoji) : new Map();

    function enHeads(raw, forms) {
      var s = noPar(raw).replace(/\s*\+\s.*$/, '');                       // „advise (somebody) + to” → advise
      if (forms) return [forms[0]];
      var parts = slashes(s);
      if (!isSentence(s) && parts.length === 1 && /[,;] /.test(s)) {
        var c = s.split(/\s*[,;]\s+/);
        if (c.length <= 6 && c.every(function (x) { return x.split(' ').length <= 3; })) parts = c;
      }
      return uniq(parts.map(function (x) { return x.replace(art, '').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, ''); }));
    }
    function plHeads(raw) {
      var s = noPar(raw).replace(/^\d+\.\s+/, ''), out = [];
      if (/^\d+$/.test(s)) { var m = /\(([^)]+)\)/.exec(raw); if (m) out.push(m[1]); }
      if (isSentence(s)) out = out.concat(slashes(s));
      else s.split(/\s*[;,]\s+/).forEach(function (x) { out = out.concat(slashes(x)); });
      return uniq(out.map(function (x) { return x.replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, ''); })).filter(function (x) { return letters(x) || /\d/.test(x); }).slice(0, 8);
    }
    function emojiFor(key, raw) {
      var e = EM.get(key); if (e) return NEEDCAP[key] && !/^\p{Lu}/u.test(raw) ? '' : NEEDLOW[key] && /^\p{Lu}/u.test(raw) ? '' : e;
      return '';
    }

    function put(it, forms, pl) {
      var id = it.b, add = function (M, h) {
        var k = low(h).replace(/[\s.!?…,]+$/, '').replace(/^[\s.…]+/, '') || low(h), e = M.get(k);
        if (!e) M.set(k, e = { key: k, heads: {}, items: [], books: {} });
        e.heads[h] = (e.heads[h] || 0) + 1; e.items.push(it); e.books[id] = 1; return k;
      };
      it.keys = enHeads(it.en, forms).map(function (h) { return add(G, h); });
      it.pls = plHeads(pl); it.pls.forEach(function (h) { add(P, h); });
    }
    Object.keys(BOOKS).forEach(function (id) {
      var b = BOOKS[id]; if (!b || !b.units || (b.language || 'en') !== lang) return;
      if (opts.skip && opts.skip(b, id)) return;
      Object.keys(b.units).forEach(function (uk) {
        if (uk === 'all') return;
        var u = b.units[uk];
        (u.words || []).forEach(function (w, i) {
          if (!w || !w[0] || !w[1]) return;
          var em = w[2] && !letters(w[2]) ? w[2] : '', sp, se;
          if (em) { sp = w[3]; se = w[4]; } else { sp = w[2]; se = w[3]; if (!letters(sp)) { sp = w[3]; se = w[4]; } }
          var raw = String(w[1]).trim(), forms = null, m = lang === 'en' && noPar(raw).split(/,\s+/);
          if (m && !isSentence(raw) && ((m.length === 3 && (id === 'czasowniki' || IRR0[low(m[0])])) || (m.length === 2 && IRR0[low(m[0])] && IRREG[low(m[1].split('/')[0])] === low(m[0])))) {
            forms = m.map(function (x) { return x.trim(); }); if (forms[2]) FORMS[low(forms[0])] = [forms[1], forms[2]];
            forms.slice(1).forEach(function (f) { slashes(f).forEach(function (x) { IRREG[low(x)] = low(forms[0]); }); });
          }
          var it = { pl: String(w[0]).trim(), en: raw, sp: letters(sp) ? sp : '', se: letters(se) ? se : '', em: em, b: id, u: uk, i: i, n: order++, phr: !!b.phrases };
          // „jeździć na rowerze/biegać/jeździć na nartach = go cycling/running/skiing” → trzy osobne pary
          var al = !forms && aligned(it.pl, raw);
          if (al) al.forEach(function (p) { var o = {}; for (var x in it) o[x] = it[x]; o.k = it.pl; o.pl = p[0]; o.en = p[1]; o.em = ''; if (low(o.se).indexOf(low(p[1]).split(' ').pop().slice(0, 5)) < 0) o.se = o.sp = ''; put(o, null, p[0]); });
          else put(it, forms, w[0]);
        });
      });
    });

    var fin = function (e, dir) {
      var best = '', bn = -1; Object.keys(e.heads).forEach(function (h) { if (e.heads[h] > bn) { bn = e.heads[h]; best = h; } });
      e.head = best; e.dir = dir; e.pop = Object.keys(e.books).length; e.f = fold(e.key); e.wc = e.key.split(' ').length;
      e.sent = isSentence(e.items[0].en) && e.wc > 2; delete e.heads;
    };
    G.forEach(function (e) { fin(e, 'en'); });
    P.forEach(function (e) { fin(e, 'pl'); });
    // obrazek: zapisany przy słówku → zestaw emoji → główne słowo zwrotu
    G.forEach(function (e) {
      var i, x = '', y = ''; for (i = 0; i < e.items.length && !x; i++) x = emojiFor(e.key, e.items[i].en);
      for (i = 0; i < e.items.length && !y; i++) if (e.items[i].em && e.items[i].keys.length === 1) { y = e.items[i].em; e.emIt = e.items[i]; }
      if (x && !fits(e, plsOf(e))) x = ''; if (!x && y) { e.em = y; e.own = true; return; }
      if (!x && lang === 'en' && !e.sent && EM.size && !NOEM[e.key]) {
        var t = e.key.split(' '), L, j;
        if (t.length === 1) { L = lemmas(t[0]); for (j = 1; j < L.length && !x; j++) if (!NEEDCAP[L[j]] && EM.has(L[j]) && G.has(L[j]) && (e.key === L[j] + 's' || e.key === L[j] + 'es' || kin(e, G.get(L[j])))) { x = EM.get(L[j]); e.emk = L[j]; } }
        else if (t.length <= 3 && !SMALL[t[t.length - 1]]) {
          for (j = 1; j < t.length && !x; j++) x = EM.get(t.slice(j).join(' ')) || '';
          if (!x) { L = lemmas(t[t.length - 1]); for (j = 1; j < L.length && !x; j++) x = EM.get(L[j]) || ''; }
          if (x) e.weak = true;                                                       // tylko podpowiedź — w dużej ramce nie udaje zdjęcia
        }
      }
      e.em = x && fits(e, plsOf(e)) ? x : '';
    });
    var D = { lang: lang, G: G, P: P, count: G.size, items: order, tok: new Map(), topics: [] };
    // indeks słów wewnątrz zwrotów
    G.forEach(function (e) { if (e.wc > 1) uniq(e.key.replace(/[^\p{L}\p{N}' -]/gu, ' ').split(/\s+/)).forEach(function (t) { var a = D.tok.get(t); if (!a) D.tok.set(t, a = []); a.push(e); }); });
    D.list = Array.from(G.values()).concat(Array.from(P.values()));
    if (lang === 'en' && opts.emoji) D.topics = opts.emoji.topics.map(function (t) {
      var ws = uniq(pairs(t[3]).map(function (p) { return p[0]; }).filter(function (k) { return G.has(k); }));
      ws.forEach(function (k) { var e = G.get(k); if (!e.topic) e.topic = t[0]; });
      return { id: t[0], name: t[1], icon: t[2], words: ws };
    });
    return D;
  }
  function plsOf(e) { return e.items.map(function (it) { return it.pls.map(low).join(' | '); }).join(' | '); }
  function kin(a, b) {   // wspólny początek polskiego tłumaczenia: tresowany – tresować (tak), mugger – mug (nie)
    var st = function (e) { var o = {}; plsOf(e).split(/[^\p{L}]+/u).forEach(function (w) { if (w.length > 3) o[fold(w).slice(0, 4)] = 1; }); return o; }, x = st(a), y = st(b); return Object.keys(x).some(function (k) { return y[k]; });
  }
  // Obrazek pokazuje jedno znaczenie słowa: „light 💡” to światło, a nie „lekki”. Hasła spoza listy pasują zawsze.
  var POLY = {}, NOEM = {}; ('tablet:tabletk,pigułk|sink:zlew|tap:kran|bat:nietoperz|shower:prysznic|cup:filiżan|glass:szklan|keyboard:klawiat|train:pociąg|court:sąd|field:pole$,pole |fine:świetn,porządku,dobrze|catch:łap,chwy|draw:rysow|point:wskaz|race:wyści,ściga|save:zapis|calf:ciel|head:głow|cold:zimn,chłod,przezięb|tea:herbat|water:wod|blow:wia,dmuch|break:przerw|drive:samoch,prowadz,jech,kier|feed:karm|fly:lat,lec|ring:pierści|run:bieg,biec|stand:stać|like:lubi,podob|fancy:wyszuk|mind:umysł|sound:dźwięk,brzm|suit:garnit|match:mecz|count:licz|present:prezent|patient:pacjent|safe:bezpiecz|power:moc,sił|solution:rozwiąz|speaker:głośnik|book:książ|lift:wind|order:zamó,zama|tip:napiw|sentence:zdani|right:praw|air:powietrz|play:gra,bawi|can:puszk|light:światł,świec,zapal|kind:mił,uprzej,życz|plant:rośli,sadz|call:dzwon,rozm|hard:tward|letter:^list|star:gwiazd|watch:zegar|face:twarz|pound:funt|rock:skał,kamie|fire:ogień,ogni,pożar|top:bluz,top|space:kosmos,przestrz|wave:fal|roll:buł|lie:kłam|square:kwadrat|subject:przedmiot|cool:chłod|stick:przykl,klei|board:tablic|flat:mieszk|row:wiosł|sign:znak|bear:niedźw|tube:metr|stream:potok,strum|sheet:prześci|tie:krawat|rose:róż|coach:trener|field trip:|move:przeprow|swimming:pływa|date:dat,termin|judge:sędzi|mug:kubek|tag:berk,tagow|link:link,odsył|fall:spad,upad|branch:gałą|orange:pomarań|chicken:kurcz|table:stół,stol|bow:łuk,kokard|nail:paznok,gwóźdź|spring:wiosn|ruler:linij|palm:palm|trunk:trąb|park:park|bank:bank|mole:kret|crane:żuraw,dźwig|seal:fok|nut:orzech|jam:dżem|pen:długopis,pióro|ball:pił|key:klucz|chest:klat,pier|party:przyj,impr,urodz|character:posta,bohater|class:klas,lekcj|land:lądow|change:zmian,zmien|fat:grub|hot:gorąc|ground:ziem|crash:rozbi|pot:garn|bar:bar|novel:powie|costume:strój,kosti,przebr|spell:literow|exchange:wymi|hit:uderz,odbi|store:sklep|share:dziel,udost|film:film|work:prac|picture:obraz,zdję|dress:suki|plaster:plast|orange juice:|stage:scen|pepper:papry|country:kraj,państ|follow:podąż|show:pokaz|time:czas|answer:odpow|name:imi,nazw|close:zamyk|number:liczb,numer|pet:zwierz|mean:znacz|turkey:indyk|lead:prowadz|drum:bęb,perk|gift:prezent,podar,upom|dive:nurk|model:model|desert:pusty').split('|').forEach(function (r) { var i = r.indexOf(':'); if (i > 0 && r.slice(i + 1)) POLY[r.slice(0, i)] = new RegExp(r.slice(i + 1).split(',').map(function (x) { return x[0] === '^' ? '(^|\\| )' + x.slice(1) : x; }).join('|')); });
  'goods works former officer topping longing spacing caring flatter landed hardly largely patiently standing coming thinker decider timely heavily known knowing receiver mugger mugging newly pointed notes backs lately shortly'.split(' ').forEach(function (w) { NOEM[w] = 1; });
  function emFor(g, pl) {   // obrazek obcego hasła dla polskiego słowa: ten zapisany przy tym słówku albo pasujący do znaczenia
    if (g.emIt && g.emIt.pls.some(function (h) { return low(h) === pl; })) return g.emIt.em; return g.em && !g.own && fits(g, pl) ? g.em : '';
  }
  function fits(e, txt) { var p = POLY[e.emk || e.key]; return !p || p.test(low(txt)); }
  function pairs(s) { return s.split(',').map(function (x) { var i = x.lastIndexOf(' '); return [x.slice(0, i), x.slice(i + 1)]; }); }
  function emojiMap(E) {
    var m = new Map(); if (!E) return m;
    E.topics.forEach(function (t) { pairs(t[3]).forEach(function (p) { if (!m.has(p[0])) m.set(p[0], p[1]); }); });
    pairs(E.misc).forEach(function (p) { if (!m.has(p[0])) m.set(p[0], p[1]); });
    return m;
  }
  var NEEDCAP = { may: 1, march: 1, china: 1, polish: 1, august: 1 }, NEEDLOW = { turkey: 1 };
  var SMALL = {}; 'a an the to of in on at up down out off for with by and or it you me him her them us my your his is be as from into about over under after away back so not no do does have has get one two well one\'s'.split(' ').forEach(function (w) { SMALL[w] = 1; });

  // ── wyszukiwanie ──
  // Zwraca [{ e, s }] — hasła obu stron (dir 'en' = obce, 'pl' = polskie) od najlepszego.
  function search(D, q, max) {
    var raw = low(q).replace(/[.!?…]+$/, ''), f = fold(raw); if (!f) return [];
    var bare = D.lang === 'en' ? f.replace(/^(to|a|an|the) (?=\S)/, '') : f, out = [], L = D.list, i, e, s;
    var lem = {}; if (D.lang === 'en' && f.indexOf(' ') < 0) lemmas(f).slice(1).forEach(function (x, j) { lem[x] = 860 - j * 10; });
    var word = ' ' + f;
    for (i = 0; i < L.length; i++) {
      e = L[i]; var k = e.f; s = 0;
      if (e.key === raw) s = 1000; else if (k === f) s = 960; else if (k === bare && e.dir === 'en') s = 940;
      else if (e.dir === 'en' && lem[e.key]) s = lem[e.key];
      else if (k.lastIndexOf(f, 0) === 0) s = 640 - Math.min(200, (k.length - f.length) * 8) + (k[f.length] === ' ' ? 40 : 0);
      else if (f.length > 1) { var p = k.indexOf(word); if (p >= 0) s = (k.length === p + word.length || k[p + word.length] === ' ' ? 330 : 240) - Math.min(120, k.length * 2); else if (f.length > 3 && k.indexOf(f) > 0) s = 90 - Math.min(60, k.length); }
      if (s > 0) out.push({ e: e, s: s + Math.min(60, e.pop * 5) - (e.sent ? 60 : 0) });
    }
    out.sort(function (a, b) { return b.s - a.s || a.e.key.length - b.e.key.length || (a.e.key < b.e.key ? -1 : 1); });
    return max ? out.slice(0, max) : out;
  }
  // „Czy chodziło Ci o…” — odległość liter (z zamianą sąsiednich)
  function dist(a, b, lim) {
    var n = a.length, m = b.length; if (Math.abs(n - m) > lim) return 9;
    var p2, p = [], c, i, j; for (j = 0; j <= m; j++) p[j] = j;
    for (i = 1; i <= n; i++) {
      c = [i]; var min = i;
      for (j = 1; j <= m; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
        if (c[j] < min) min = c[j];
      }
      if (min > lim) return 9; p2 = p; p = c;
    }
    return p[m];
  }
  function near(D, q, max) {
    var f = fold(q), lim = f.length < 4 ? 1 : f.length < 8 ? 2 : 3, out = [], snd = function (x) { return x.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/ght/g, 't').replace(/(.)\1/g, '$1'); }, fs = snd(f);
    if (f.length < 3) return [];
    D.list.forEach(function (e) { if (e.wc > f.split(' ').length + 1 || e.sent) return; var d = dist(f, e.f, lim); if (d > 0 && Math.abs(fs.length - e.f.length) < 4 && snd(e.f) === fs) d = .2; if (d <= lim) out.push({ e: e, s: d * 10 + (e.f[0] === f[0] ? 0 : 6) - Math.min(5, e.pop) }); });
    out.sort(function (a, b) { return a.s - b.s; });
    return out.slice(0, max || 6).map(function (x) { return x.e; });
  }

  // ── hasło: znaczenia, przykłady, źródła ──
  function meanings(e) {   // obce hasło → znaczenia polskie; polskie → tłumaczenia obce
    var by = new Map();
    e.items.forEach(function (it) {
      var ks = e.dir === 'en' ? [low(it.pl).replace(/[.!?…]+$/, '')] : it.keys.filter(function (k) { return !(IRREG[k] && IRREG[k] !== k && e.items.some(function (y) { return y.keys.indexOf(IRREG[k]) >= 0; })); });
      ks.forEach(function (k) {
        var m = by.get(k); if (!m) by.set(k, m = { key: k, text: e.dir === 'en' ? it.pl : k, items: [], ex: [], raw: {}, books: {} });
        m.items.push(it); m.books[it.b] = 1;
        if (low(noPar(it.en).replace(ART.en, '')) !== low(it.en)) m.raw[it.en] = 1; else m.raw[it.en] = m.raw[it.en] || 0;
        if (it.se && !m.ex.some(function (x) { return low(x.se) === low(it.se); })) m.ex.push({ se: it.se, sp: it.sp, it: it });
      });
    });
    if (e.dir === 'en' && !e.sent && by.size > 1) {   // „iść” i „jechać, iść” to to samo znaczenie co „iść, jechać”
      var L0 = Array.from(by.values()); L0.forEach(function (m) { m.set = {}; m.items[0].pls.forEach(function (h) { m.set[low(h)] = 1; }); m.k = Object.keys(m.set); m.par = (m.text.match(/\([^)]*\)/g) || []).join(''); });
      L0.sort(function (a, b) { return b.k.length - a.k.length || Object.keys(b.books).length - Object.keys(a.books).length || b.par.length - a.par.length; });
      L0.forEach(function (m, i) {
        for (var j = 0; j < i; j++) {
          var x = L0[j]; if (x.dead || !(m.par === x.par || !m.par) || !m.k.every(function (k) { return x.set[k]; })) continue;
          x.items = x.items.concat(m.items); Object.keys(m.books).forEach(function (b) { x.books[b] = 1; }); Object.keys(m.raw).forEach(function (k) { x.raw[k] = x.raw[k] || m.raw[k]; });
          m.ex.forEach(function (y) { if (!x.ex.some(function (z) { return low(z.se) === low(y.se); })) x.ex.push(y); }); m.dead = true; by.delete(m.key); break;
        }
      });
    }
    return Array.from(by.values()).sort(function (a, b) { return Object.keys(b.books).length - Object.keys(a.books).length || a.items[0].n - b.items[0].n; });
  }
  function level(BOOKS, e) {   // 1–5 z klasy najłatwiejszego podręcznika
    var best = 9, txt = '';
    e.items.forEach(function (it) {
      var b = BOOKS[it.b], l = 9, t = ''; if (!b) return;
      if (b.schoolType === 'primary') { l = b.grade <= 3 ? 1 : b.grade <= 6 ? 2 : 3; t = 'od klasy ' + b.grade; } else if (b.schoolType === 'secondary') { l = /C1|C2/.test(b.name) ? 5 : 4; t = l === 5 ? 'poziom C1–C2' : 'szkoła ponadpodstawowa'; }
      if (l < best || (l === best && b.schoolType === 'primary' && +b.grade < +/\d+$/.exec(txt)[0])) { best = l; txt = t; }
    });
    return best === 9 ? null : { n: best, text: txt };
  }
  function topRank(e) { var r = null; e.items.forEach(function (it) { if (it.b === 'top1000En') { var n = +it.u.replace('unit', ''); if (!r || n < r) r = n; } }); return r ? r * 100 : 0; }
  function formsOf(e) { return FORMS[e.key] || null; }

  // ── powiązania: temat, zwroty, podobne słowa ──
  function stem(w) { return w.replace(/(ations?|ition|ition|ments?|ness|ful|less|able|ible|ingly|ously|ically|ings?|edly|ous|ive|ity|ist|ism|ance|ence|ant|ent|ion|ers?|ors?|al|ly|ed|es|e|y|s)$/, ''); }
  function related(D, e) {
    var used = {}, r = { topic: [], phrases: [], family: [] }; used[e.key] = 1;
    var add = function (a, x, max) { if (x && !used[x.key] && a.length < max) { used[x.key] = 1; a.push(x); } };
    if (e.dir === 'pl') return r;
    // zwroty z tym słowem
    if (e.wc === 1) (D.tok.get(e.key) || []).slice().sort(function (a, b) { return (a.sent ? 1 : 0) - (b.sent ? 1 : 0) || b.pop - a.pop || a.key.length - b.key.length; }).forEach(function (x) { add(r.phrases, x, 60); });
    else e.key.split(' ').forEach(function (t) { if (SMALL[t]) return; add(r.family, D.G.get(t) || (D.lang === 'en' && lemmas(t).map(function (l) { return D.G.get(l); }).filter(Boolean)[0]), 6); });
    // podobne słowa (wspólny rdzeń)
    if (e.wc === 1 && D.lang === 'en') {
      var st = stem(e.key); if (st.length >= 3) {
        var c = []; D.G.forEach(function (x) { if (x.wc === 1 && x.key !== e.key && x.key.lastIndexOf(st, 0) === 0 && (stem(x.key) === st || (st.length >= 4 && Math.abs(stem(x.key).length - st.length) <= 1 && stem(stem(x.key)) === st))) c.push(x); });
        ['un', 'in', 'im', 'dis', 're', 'ir', 'il'].forEach(function (p) { var x = D.G.get(p + e.key); if (x) c.push(x); if (e.key.lastIndexOf(p, 0) === 0) { x = D.G.get(e.key.slice(p.length)); if (x && x.key.length > 3) c.push(x); } });
        c.sort(function (a, b) { return b.pop - a.pop; }).forEach(function (x) { add(r.family, x, 8); });
      }
    }
    // temat: ten sam zestaw obrazków, potem sąsiedzi z rozdziałów
    if (e.topic) { var t = D.topics.filter(function (x) { return x.id === e.topic; })[0], i = t.words.indexOf(e.key), n = t.words.length; for (var k = 1; k < n && r.topic.length < 10; k++) { add(r.topic, D.G.get(t.words[(i + k) % n]), 10); add(r.topic, D.G.get(t.words[(i - k + n) % n]), 10); } }
    return r;
  }
  function abc(u, l) {   // rozdział ułożony alfabetycznie — sąsiedzi nic nie znaczą
    if (u._abc !== undefined) return u._abc; var n = 0, t = 0, p = '';
    u.words.forEach(function (w) { var c = low(noPar(w[1]).replace(ART[l] || ART.en, ''))[0]; if (p) { t++; if (c === p) n++; } p = c; }); return (u._abc = t > 8 && n / t > .45);
  }
  function neighbours(D, BOOKS, e, max) {   // słówka obok w tych samych rozdziałach → [hasło, polskie znaczenie z tego rozdziału]
    var cnt = new Map(), gl = new Map();
    e.items.slice(0, 6).forEach(function (it) {
      var u = BOOKS[it.b] && BOOKS[it.b].units[it.u]; if (!u || !u.words || it.phr || /^(top1000En|czasowniki|englishA1)$/.test(it.b) || abc(u, D.lang)) return;
      for (var d = -7; d <= 7; d++) { var w = d && u.words[it.i + d]; if (!w) continue; var k = low(noPar(w[1]).replace(ART[D.lang] || ART.en, '')), x = D.G.get(k); if (x && x !== e && x.key.length <= 18 && !x.sent) { if (!gl.has(x)) { var y = x.items.find(function (z) { return z.b === it.b && z.u === it.u && z.i === it.i + d; }); gl.set(x, y && y.pls[0] || ''); } cnt.set(x, (cnt.get(x) || 0) + 10 - Math.abs(d) + (x.em && !x.weak ? 4 : 0)); } }
    });
    return Array.from(cnt).sort(function (a, b) { return b[1] - a[1]; }).slice(0, max).map(function (a) { return [a[0], gl.get(a[0])]; });
  }
  // słowo z przykładu → hasło (went → go)
  function lookup(D, w) {
    var k = low(w).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); if (!k) return null;
    var c = D.lang === 'en' ? lemmas(k) : [k]; if (D.lang === 'en' && IRREG[k] && k !== IRREG[k]) c = [IRREG[k]].concat(c);
    for (var i = 0; i < c.length; i++) if (D.G.has(c[i])) return D.G.get(c[i]);
    return null;
  }

  var IRR0_LIST = ('be was were been am is are|have had has|do did done does|go went gone goes|make made|take took taken|get got gotten|give gave given|come came|see saw seen|know knew known|think thought|say said|tell told|find found|leave left|feel felt|bring brought|begin began begun|keep kept|hold held|write wrote written|stand stood|hear heard|mean meant|meet met|run ran|pay paid|sit sat|speak spoke spoken|lead led|grow grew grown|lose lost|fall fell fallen|send sent|build built|understand understood|draw drew drawn|break broke broken|spend spent|drive drove driven|buy bought|wear wore worn|choose chose chosen|eat ate eaten|drink drank drunk|sing sang sung|swim swam swum|fly flew flown|catch caught|teach taught|sleep slept|win won|ride rode ridden|ring rang rung|throw threw thrown|forget forgot forgotten|steal stole stolen|sell sold|fight fought|hide hid hidden|bite bit bitten|blow blew blown|feed fed|freeze froze frozen|shake shook shaken|shoot shot|sink sank sunk|smell smelt|stick stuck|sweep swept|wake woke woken|dream dreamt|burn burnt|learn learnt|lend lent|lie lay lain|light lit|rise rose risen|shine shone|show shown|spell spelt|strike struck|swear swore sworn|tear tore torn|weep wept|bend bent|dig dug|hang hung|become became|forgive forgave forgiven').split('|').map(function (r) { return r.split(' '); });
  var IRR0 = {}; IRR0_LIST.forEach(function (r) { IRR0[r[0]] = 1; r.slice(1).forEach(function (f) { IRREG[f] = r[0]; }); }); 'cut put let set hit hurt cost shut read spread beat bet'.split(' ').forEach(function (w) { IRR0[w] = 1; });

  // Podręczniki i poprawki słówek z bazy — ta sama logika co book-access.js (część 1) i _applyAdminData w db.js.
  // onlyFix = true: tylko poprawki i nowe słówka w podręcznikach z data.js (gość — bez podręczników z bazy).
  function applyAdmin(BOOKS, ad, onlyFix) {
    if (!ad) return;
    if (!onlyFix) (ad.b || []).forEach(function (r) {
      if (!r || !r.book_id || BOOKS[r.book_id]) return;
      BOOKS[r.book_id] = { id: r.book_id, name: r.name, icon: r.icon || '📖', language: r.language || 'en', schoolType: r.school_type || 'courses', grade: r.grade, units: {}, _isAdminBook: true, adminOnly: r.is_private === true };
    });
    (ad.u || []).forEach(function (r) { var b = r && BOOKS[r.book_id]; if (b && b.units && !b.units[r.unit_key]) b.units[r.unit_key] = { name: r.name, icon: r.icon || '📖', words: [] }; });
    (ad.w || []).forEach(function (r) {
      var b = r && BOOKS[r.book_id], u = b && b.units && b.units[r.unit_key]; if (!u || !Array.isArray(u.words)) return;
      var i, ws = u.words;
      if (r.original_pl) { for (i = 0; i < ws.length; i++) if (ws[i][0] === r.original_pl) { if (r.is_deleted) ws.splice(i, 1); else ws[i] = [r.word_pl, r.word_target].concat(ws[i].slice(2)); break; } }
      else if (!r.is_deleted) { for (i = 0; i < ws.length; i++) if (ws[i][0] === r.word_pl) return; var w = r.emoji ? [r.word_pl, r.word_target, r.emoji] : [r.word_pl, r.word_target]; if (r.sentence_pl || r.sentence_target) w.push(r.sentence_pl || '', r.sentence_target || ''); ws.push(w); }
    });
  }

  // ── silnik dla strony: same proste obiekty (idą przez postMessage z slownik-worker.js) ──
  // opts: { emoji, admin, guest, ids: { id: 1 } widoczne podręczniki, all: true = administrator, media: { img: [...], aud: [...] }, wrongs: generateDistractors }
  function engine(BOOKS, opts) {
    opts = opts || {}; applyAdmin(BOOKS, opts.admin, opts.guest);
    // zdania poprawione w aplikacji (✏️) po wydaniu data.js
    (opts.sent || []).forEach(function (r) {
      var b = BOOKS[r.book_id]; if (!b || !r.sentence_target) return;
      Object.keys(b.units).forEach(function (u) { b.units[u].words.forEach(function (w) { if (w[0] !== r.word_pl) return; var o = w[2] && !letters(w[2]) ? 3 : 2; while (w.length < o + 2) w.push(''); w[o] = r.sentence_pl || w[o]; w[o + 1] = r.sentence_target; }); });
    });
    var Ds = {}, vis = function (b, id) { return !(opts.hide && opts.hide[id]) && !!(opts.all || (opts.ids ? opts.ids[id] : b.defaultAccess === true && !b.adminOnly)); };
    var mk = function (it) { return it.b + '|' + it.u + '|' + (it.k || it.pl); }, IMG = {}, AUD = {}, NEW = {};
    ((opts.media || {}).img || []).forEach(function (r) { if (r.image_url) IMG[r.book_id + '|' + r.unit_key + '|' + r.word_pl] = r.image_url; });
    ((opts.media || {}).aud || []).forEach(function (r) { AUD[r.book_id + '|' + r.unit_key + '|' + r.word_pl] = { w: r.audio_url_en || '', s: r.audio_url_sent_en || '' }; });
    function D(l) {
      if (!Ds[l]) {
        // tylko-dla-admina i prywatne podręczniki z bazy: wyłącznie dla osób, które je widzą w aplikacji
        Ds[l] = build(BOOKS, { lang: l, emoji: opts.emoji, skip: function (b, id) { return (b.adminOnly || b._isAdminBook) && !vis(b, id); } });
      }
      return Ds[l];
    }
    var ms = function (e) { return e._m || (e._m = meanings(e)); };
    function mini(e) {
      var m = ms(e), tr = [], seen = {};
      m.forEach(function (y) {
        (e.dir === 'pl' ? [(Ds_cur.G.get(y.key) || y).head || y.text] : e.sent ? [y.text] : y.items[0].pls.length ? y.items[0].pls : [y.text]).forEach(function (h) { var t = noPar(h), k = low(t); if (tr.length < 4 && t && !seen[k] && !(tr.length && !e.sent && isSentence(t))) { seen[k] = 1; tr.push(t); } });
      });
      var g = e.dir === 'en' ? e : null, o = { dir: e.dir, key: e.key, head: e.head, tr: tr.join(', '), n: m.length, em: '', weak: false, sent: e.sent, pop: e.pop };
      if (g) { o.em = g.em; o.weak = !!g.weak; o.img = photo(g); } else m.some(function (y) { var h = y.key && Ds_cur.G.get(y.key); var p = h ? emFor(h, e.key) : ''; if (p) { o.em = p; o.weak = !!h.weak; o.img = photo(h); return true; } return false; });
      return o;
    }
    function miniIn(a) {   // sąsiad z rozdziału: najpierw to znaczenie, którego uczy ten rozdział (fly przy „go” = latać, nie mucha)
      var o = mini(a[0]), t = noPar(a[1] || ''), k = low(t); if (!t || t.length > 40) return o;
      o.tr = [t].concat(o.tr.split(', ').filter(function (x) { return x && low(x) !== k; })).slice(0, 4).join(', '); if (o.em && !emFor(a[0], k)) o.em = ''; return o;
    }
    var Ds_cur = null;
    function photo(e) { if (e._img === undefined) { e._img = ''; if (opts.media) e.items.some(function (it) { return (e._img = IMG[mk(it)] || ''); }); } return e._img; }
    function audio(e) { var a = ''; if (opts.media) e.items.some(function (it) { return it.keys.length === 1 && (a = (AUD[mk(it)] || {}).w); }); return a || ''; }
    function src(it) {
      var b = BOOKS[it.b]; if (!b || !vis(b, it.b)) return null; var u = b.units[it.u] || {};
      return { b: it.b, u: it.u, name: b.name, icon: b.icon || '📖', unit: u.name || it.u };
    }
    function entry(e) {
      var m = ms(e), rel = related(Ds_cur, e), near = e.dir === 'en' ? neighbours(Ds_cur, BOOKS, e, 14) : [], seen = {}, srcs = [];
      e.items.forEach(function (it) { var x = src(it); if (x && !seen[x.name + x.unit]) { seen[x.name + x.unit] = 1; srcs.push(x); } });
      var o = mini(e); o.pop = e.pop; o.level = level(BOOKS, e); o.top = topRank(e); o.forms = e.dir === 'en' && Ds_cur.lang === 'en' ? formsOf(e) : null; o.aud = e.dir === 'en' ? audio(e) : '';
      if (e.dir === 'en' && Ds_cur.lang === 'en' && IRREG[e.key] && IRREG[e.key] !== e.key && Ds_cur.G.has(IRREG[e.key])) o.formOf = mini(Ds_cur.G.get(IRREG[e.key]));
      o.srcs = srcs.slice(0, 8);
      o.meanings = m.slice(0, 14).map(function (y) {
        var g = e.dir === 'pl' ? Ds_cur.G.get(y.key) : null;
        return {
          text: g ? g.head : y.text, key: y.key, pls: e.dir === 'en' ? y.items[0].pls.map(function (h) { return { t: h, k: low(h).replace(/[\s.!?…,]+$/, '').replace(/^[\s.…]+/, '') }; }) : null,
          em: g ? emFor(g, e.key) : '', weak: g ? !!g.weak : false, img: g ? photo(g) : '', aud: g ? audio(g) : '',
          raw: Object.keys(y.raw).filter(function (r) { return y.raw[r]; }).slice(0, 3),
          ex: y.ex.slice(0, 6).map(function (x) { return { t: x.se, pl: x.sp, phr: x.it.phr ? (x.it.i % 4 ? 'a' : 'q') : '', en: x.it.en, ep: x.it.pl, hl: marks(Ds_cur, x.se, e.dir === 'en' ? e : g), aud: (AUD[mk(x.it)] || {}).s || '' }; })
        };
      });
      if (e.dir === 'en') {
        o.topic = rel.topic.map(function (x) { return mini(x); }); o.family = rel.family.map(function (x) { return mini(x); });
        o.phrases = rel.phrases.map(function (x) { return mini(x); }); o.near = near.map(miniIn);
        var t = Ds_cur.topics.filter(function (x) { return x.id === e.topic; })[0]; if (t) o.tp = { id: t.id, name: t.name, icon: t.icon };
      }
      else { var g0 = m.length && Ds_cur.G.get(m[0].key); if (g0) { o.topic = related(Ds_cur, g0).topic.map(function (x) { return mini(x); }); o.near = neighbours(Ds_cur, BOOKS, g0, 10).map(miniIn); } }
      return o;
    }
    function find(q, dir) {   // dokładne hasło (z ogonkami, bez ogonków, bez „to / the”, forma went → go)
      var k = low(q).replace(/[\s.!?…,]+$/, ''), d = Ds_cur, a = d.G.get(k) || d.G.get(k.replace(ART[d.lang] || ART.en, '')), b = d.P.get(k);
      if (!a && !b) search(d, q, 8).forEach(function (x) { if (x.s < 850) return; if (x.e.dir === 'en') a = a || x.e; else b = b || x.e; });
      if (a && b && !dir) dir = a.key === k && b.key !== k ? 'en' : b.key === k && a.key !== k ? 'pl' : a.sent !== b.sent ? (a.sent ? 'pl' : 'en') : a.pop >= b.pop ? 'en' : 'pl';
      return dir === 'pl' ? [b || a, b ? a : null] : [a || b, a ? b : null];
    }
    var rnd = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    var good = function (d) { return d._good || (d._good = Array.from(d.G.values()).filter(function (e) { return !e.sent && e.wc <= 2 && (d.lang !== 'en' || (e.em && !e.weak && e.pop >= 2)) && e.items.some(function (it) { return it.se; }); })); };
    var API = {
      stats: function (l) { var d = D(l); return { heads: d.G.size, pl: d.P.size, items: d.items }; },
      suggest: function (l, q) {
        var d = Ds_cur = D(l), r = search(d, q, 9), seen = {}, out = r.map(function (x) { seen[x.e.dir + x.e.key] = 1; return mini(x.e); });
        if (out.length < 4 || r[0].s < 200) near(d, q, 6).forEach(function (e) { if (out.length < 9 && !seen[e.dir + e.key]) { var o = mini(e); o.near = true; out.push(o); } });
        return out;
      },
      view: function (l, q, dir) {
        var d = Ds_cur = D(l), f = find(q, dir);
        var rest = search(d, q, 60).filter(function (x) { return x.e !== f[0] && x.e !== f[1]; }), main = f[0], other = f[1];
        if (!main) return { type: 'list', q: q, results: rest.slice(0, 40).map(function (x) { return mini(x.e); }), near: near(d, q, 8).map(function (e) { return mini(e); }) };
        var o = entry(main), have = {}; (o.phrases || []).forEach(function (x) { have[x.key] = 1; }); (o.meanings || []).forEach(function (x) { have[x.key] = 1; });
        return { type: 'entry', e: o, other: other ? mini(other) : null, more: rest.filter(function (x) { return !(x.e.dir === 'en' && have[x.e.key]) && x.s > 120 && x.e.dir === main.dir && !(main.dir === 'en' && x.e.dir === 'en' && main.wc === 1 && x.e.wc > 1) && ((' ' + x.e.f + ' ').indexOf(' ' + main.f + ' ') >= 0 || (main.f.length > 3 && x.e.f.lastIndexOf(main.f, 0) === 0)); }).slice(0, 12).map(function (x) { return mini(x.e); }) };
      },
      lookup: function (l, w) { var d = Ds_cur = D(l), e = lookup(d, w); return e ? mini(e) : null; },
      day: function (l, n) {   // słówko dnia — to samo dla wszystkich
        var d = Ds_cur = D(l), a = good(d).filter(function (e) { return l !== 'en' || (e.pop >= 4 && e.key.length > 3); }); a.sort(function (x, y) { return x.key < y.key ? -1 : 1; });
        var h = (n * 7919 + 104729) % a.length, e = a[h], it = e.items.filter(function (x) { return x.se; })[0], o = mini(e); o.ex = { t: it.se, pl: it.sp }; o.aud = audio(e); return o;
      },
      random: function (l) { var d = Ds_cur = D(l); return mini(rnd(good(d))); },
      field: function (l, n) { var d = Ds_cur = D(l), a = good(d).filter(function (e) { return e.wc === 1 && e.key.length <= 11; }), o = [], u = {}; for (var i = 0; i < 400 && o.length < n; i++) { var e = rnd(a); if (!e || u[e.em || e.key]) continue; u[e.em || e.key] = 1; o.push(mini(e)); } return o; },
      topics: function (l) { var d = D(l); return d.topics.map(function (t) { return { id: t.id, name: t.name, icon: t.icon, n: t.words.length, em: uniq(t.words.map(function (k) { return d.G.get(k).em; })).filter(function (x) { return x !== t.icon; }).filter(function (x, i) { return i % 4 === 2; }).slice(0, 2) }; }); },
      topic: function (l, id) { var d = Ds_cur = D(l), t = d.topics.filter(function (x) { return x.id === id; })[0]; return t ? { id: t.id, name: t.name, icon: t.icon, words: t.words.map(function (k) { return mini(d.G.get(k)); }) } : null; },
      // pytania: { t: 'em' | 'pl' | 'gap', q, em, opts, ok, key, head, tr }
      quiz: function (l, keys, n, types) {
        var d = Ds_cur = D(l), pool = uniq(keys).map(function (k) { return d.G.get(k); }).filter(function (e) { return e && !e.sent && e.wc <= 3; }), u = {}, out = [];
        pool.sort(function () { return Math.random() - .5; }); pool.forEach(function (e) { u[e.key] = 1; });
        for (var i = 0; i < 200 && pool.length < n; i++) { var x = rnd(good(d)); if (!u[x.key]) { u[x.key] = 1; pool.push(x); } }
        pool.slice(0, n).forEach(function (e, i) {
          var its = e.items.filter(function (it) { return it.keys.length === 1; }), it = rnd(its.length ? its : e.items), prompt = it.pl, t = [], gap = '';
          var re = new RegExp('(^|[^\\p{L}])(' + e.head.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=$|[^\\p{L}])', 'iu'), g = e.items.filter(function (y) { return y.se && !y.phr && re.test(y.se); });
          if (g.length) t.push('gap'); var pic = e.em && !e.weak && fits(e, noPar(it.pl)); if (pic) t.push('em'); t.push('pl');
          if (types) t = t.filter(function (y) { return types.indexOf(y) >= 0; }).concat(['pl']);
          var ty = t[(i + Math.floor(Math.random() * 2)) % t.length]; if (ty === 'gap') { it = rnd(g); gap = it.se.replace(re, '$1______'); prompt = it.pl; }
          var pairs1 = (BOOKS[it.b].units[it.u].words || []).map(function (w) { return [w[0], cleanHead(w[1], d.lang)]; }), ex = {}; e.items.forEach(function (y) { y.pls.forEach(function (h) { ex[low(h)] = 1; }); });
          var wide = [], bk = BOOKS[it.b].units; Object.keys(bk).forEach(function (k) { if (k !== 'all') bk[k].words.forEach(function (w) { wide.push([w[0], cleanHead(w[1], d.lang)]); }); });
          var ok = function (p) { return p[1] && low(p[1]) !== e.key && !plVars(p[0]).some(function (h) { return ex[h]; }); };
          pairs1 = pairs1.filter(ok); wide = wide.filter(ok);
          var wr = [], put = function (w) { if (w && wr.length < 3 && low(w) !== e.key && wr.map(low).indexOf(low(w)) < 0) wr.push(w); };
          if (opts.wrongs) { try { opts.wrongs(e.head, pairs1.concat([[prompt, e.head]]), 3, 1, { wide: wide, prompt: prompt, typos: false }).forEach(put); } catch (er) {} }
          for (var j = 0; j < 80 && wr.length < 3; j++) { var z = rnd(good(d)); if (!z.items.some(function (y) { return y.pls.some(function (h) { return ex[low(h)]; }); })) put(z.head); }
          var os = wr.concat([e.head]).sort(function () { return Math.random() - .5; }), mm = mini(e);
          out.push({ t: ty, q: ty === 'gap' ? gap : noPar(prompt), qp: ty === 'gap' ? it.sp : '', em: e.em && !e.weak && fits(e, noPar(prompt)) ? e.em : '', img: mm.img, opts: os, ok: os.indexOf(e.head), key: e.key, head: e.head, tr: mm.tr });
        });
        return out;
      }
    };
    return API;
  }
  // które słowa zdania należą do hasła (numery kawałków z podziału TOK) — do podświetlenia
  function marks(D, t, e) {
    if (!e || e.sent) return [];
    var en = D.lang === 'en', key = e.key.split(' ').filter(function (w) { return e.wc === 1 || !SMALL[w]; }), out = [];
    (t.match(TOK) || []).forEach(function (x, i) {
      var k = low(x); if (!/[\p{L}\p{N}]/u.test(k)) return;
      if (key.some(function (w) { return en ? k === w || IRREG[k] === w || lemmas(k).indexOf(w) >= 0 || (w.length > 4 && lemmas(w).indexOf(k) > 0) : k === w || (w.length > 4 && fold(k).lastIndexOf(fold(w).slice(0, -2), 0) === 0); })) out.push(i);
    });
    return out;
  }
  var TOK = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*|[^\p{L}\p{N}]+/gu;
  function cleanHead(raw, l) { var s = slashes(noPar(raw).replace(/\s*\+\s.*$/, ''))[0] || ''; if (/^\S+(, \S+){1,2}$/.test(s)) s = s.split(',')[0]; return s.replace(ART[l] || ART.en, '').trim(); }
  function plVars(pl) { var a = []; noPar(pl).split(/\s*[;,]\s+/).forEach(function (x) { slashes(x).forEach(function (y) { a.push(low(y)); }); }); return a; }

  g.SfDict = { engine: engine, applyAdmin: applyAdmin, build: build, search: search, near: near, meanings: meanings, level: level, topRank: topRank, formsOf: formsOf, related: related, neighbours: neighbours, lookup: lookup, lemmas: lemmas, fold: fold, low: low, noPar: noPar, slashes: slashes, isSentence: isSentence };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.SfDict;
})(typeof window !== 'undefined' ? window : globalThis);
