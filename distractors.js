// ═══════════════════════════════════════════════════════════════
//  SOWIE FISZKI — DISTRACTORS (system zblizonych zlych odpowiedzi)
// ═══════════════════════════════════════════════════════════════
// Wspolny dla wszystkich pytan zamknietych: tryby nauki w app.html, gry
// (Inwazja obcych, Word Rocket, wyscigi…), Kreator testow.
//
// Prosba wlasciciela (7.12.2026): zle odpowiedzi maja byc PODOBNE do dobrej,
// dobierane ze slowek calego rozdzialu, a gdy trzeba — calego podrecznika.
//
// Jak liczymy podobienstwo (nizszy wynik = bardziej podobne):
//   • ksztalt: liczba slow, dlugosc, „/” (warianty), przecinki (formy
//     czasownika), nawiasy, wielka litera, znak na koncu zdania;
//   • rodzajnik / „to” na poczatku (a, the, to, le, la, der, die, el…);
//   • czesc mowy z polskiej strony pary (czasownik na -ć, przymiotnik -y/-i);
//   • pisownia: odleglosc Levenshteina, wspolny poczatek i koncowka (-ing,
//     -tion, -ować…);
//   • slowka spoza rozdzialu (pula „wide” = caly podrecznik) — maly minus,
//     zeby najpierw brac z rozdzialu.
// Z najlepszych kandydatow losujemy (z waga), zeby te same pytania nie mialy
// za kazdym razem identycznych odpowiedzi. Dla pojedynczych slow najwyzej
// co trzecia zla odpowiedz to „literowka” (np. apple → appel) — tylko gdy
// opts.typos !== false.
// Nigdy nie zwracamy drugiej poprawnej odpowiedzi: pomijamy wpisy z tym samym
// pytaniem (synonimy, np. „mama” → mum / mom) i warianty po „/” lub „,”.
//
// API:
//   generateDistractors(correct, pool, count = 3, field = 1, opts)
//     pool  — tablica par [pl, obce, …] albo stringow (np. slowka rozdzialu)
//     field — 0 = polski, 1 = obcy (gdy pool to pary)
//     opts  — { wide: pary z calego podrecznika, prompt: tekst pytania
//               (synonimy), typos: true/false, exclude: [teksty] }
//   sfBookPool(bookId) — wszystkie slowka podrecznika z window.BOOKS (cache)
//   sfPairOf(correct, pool, field) — para z puli dla odpowiedzi
//   editDistance(a, b), generateTypos(word, n, excludeSet), sfSimilarity(a, b, pa, pb)

(function(global){
  'use strict';

  // Levenshtein edit distance — ile pojedynczych edycji potrzeba zeby
  // zamienic a w b (insert/delete/substitute).
  function editDistance(a, b){
    return lev(String(a || '').toLowerCase(), String(b || '').toLowerCase());
  }
  // wersja wewnętrzna (teksty już małymi literami) — dwa wiersze wielokrotnego użytku, bez tworzenia tablic
  let _r0 = new Uint16Array(64), _r1 = new Uint16Array(64);
  function lev(a, b){
    if (!a) return b.length;
    if (!b) return a.length;
    const m = a.length, n = b.length;
    if (n + 1 > _r0.length) { _r0 = new Uint16Array(n + 1); _r1 = new Uint16Array(n + 1); }
    let prev = _r0, cur = _r1;
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= n; j++) {
        let v = prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1);
        const del = prev[j] + 1; if (del < v) v = del;
        const ins = cur[j - 1] + 1; if (ins < v) v = ins;
        cur[j] = v;
      }
      const t = prev; prev = cur; cur = t;
    }
    return prev[n];
  }

  // Sasiedzi na klawiaturze QWERTY (do generowania literowek)
  const KEYBOARD_NEIGHBORS = {
    'a':'sqzw','b':'vghn','c':'xdfv','d':'serfcx','e':'wrsdf','f':'drtgvcb',
    'g':'ftyhbvn','h':'gyujnbm','i':'ujkol','j':'huikmn','k':'jiolm','l':'kop',
    'm':'njk','n':'bhjm','o':'iklp','p':'ol','q':'asw','r':'edftg','s':'awedxzc',
    't':'rfgyh','u':'yhjik','v':'cfgb','w':'qaes','x':'zsdc','y':'tghu','z':'asx'
  };

  function shuffleInPlace(arr){
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // Literowki „jak u ucznia” — bez ruszania pierwszej litery (po niej dziecko
  // rozpoznaje slowo, wiec „ggłowa” / „ttata” byly zbyt latwe do odrzucenia).
  // Najpierw typowe bledy ortograficzne (PL: ó/u, rz/ż, ch/h, ą/om, ę/en;
  // EN: podwojona / pojedyncza spolgloska, samogloski, ie/ei, c/k, ph/f),
  // potem zamiana sasiednich liter i opuszczona litera, na koncu klawiatura.
  const PL_SWAPS = [['ó', 'u'], ['u', 'ó'], ['rz', 'ż'], ['ż', 'rz'], ['ch', 'h'], ['h', 'ch'], ['ą', 'on'], ['ę', 'en']];
  const SPELL_SWAPS = [
    ['ie', 'ei'], ['ei', 'ie'], ['ee', 'ea'], ['ea', 'ee'], ['ou', 'o'], ['ph', 'f'], ['ck', 'k'], ['c', 'k'], ['k', 'c'],
    ['a', 'e'], ['e', 'a'], ['e', 'i'], ['i', 'e'], ['i', 'y'], ['y', 'i'], ['o', 'u'], ['u', 'o'], ['er', 'ar'], ['or', 'er']
  ];
  function generateTypos(word, maxCount, exclude, lang){
    if (!word || maxCount <= 0) return [];
    const exc = exclude || new Set();
    exc.add(word.toLowerCase());
    const w = String(word), groups = [[], [], []];
    const seen = new Set([w.toLowerCase()]);
    function add(g, t){
      if (!t || t === w) return;
      const lower = t.toLowerCase();
      if (seen.has(lower) || exc.has(lower)) return;
      seen.add(lower); groups[g].push(t);
    }
    const isL = ch => /\p{L}/u.test(ch || '');
    // 1) typowe bledy ortograficzne (od 2. litery)
    const pl = lang === 'pl' || /[ąćęłńóśźż]/i.test(w);
    for (const [a, b] of (pl ? PL_SWAPS : SPELL_SWAPS)) {
      let i = w.indexOf(a, 1);
      while (i > 0) {
        const nb = /^[ąę]$/.test(a) && /[pb]/.test(w[i + 1] || '') ? b.replace('n', 'm') : b;   // ząb → zomb, zęby → zemby
        add(0, w.slice(0, i) + nb + w.slice(i + a.length)); i = w.indexOf(a, i + 1);
      }
    }
    for (let i = 1; i < w.length && !pl; i++) {          // podwajanie spółgłosek — błąd typowy dla angielskiego
      if (!isL(w[i])) continue;
      if (w[i] === w[i - 1] && i > 1) add(0, w.slice(0, i) + w.slice(i + 1));                 // dinner → diner
      else if (i < w.length - 1 && !/[aeiouyąęóAEIOUY]/.test(w[i]) && w[i] !== w[i + 1] && w[i] !== w[i - 1]
        && /[aeiouyąęó]/i.test(w[i - 1]) && /[aeiouyąęó]/i.test(w[i + 1])) add(0, w.slice(0, i + 1) + w[i] + w.slice(i + 1)); // later → latter
    }
    // 2) zamiana sasiednich liter i opuszczona litera (nie pierwsza)
    for (let i = 1; i < w.length - 1; i++) {
      if (isL(w[i]) && isL(w[i + 1]) && w[i] !== w[i + 1]) add(1, w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
    }
    if (w.length >= 5) for (let i = 1; i < w.length - 1; i++) if (isL(w[i])) add(1, w.slice(0, i) + w.slice(i + 1));
    // 3) sasiad na klawiaturze (gdy brak innych)
    for (let i = 1; i < w.length; i++) {
      const ch = w[i], lower = ch.toLowerCase(), ngh = KEYBOARD_NEIGHBORS[lower];
      if (!ngh) continue;
      for (let k = 0; k < ngh.length; k++) add(2, w.slice(0, i) + (ch !== lower ? ngh[k].toUpperCase() : ngh[k]) + w.slice(i + 1));
    }
    const out = [];
    groups.forEach(g => { shuffleInPlace(g); g.forEach(t => { if (out.length < maxCount) out.push(t); }); });
    return out;
  }

  /* ---------------------------- cechy tekstu ---------------------------- */
  // Rodzajniki / „to” na poczatku — EN, FR, DE, ES, IT
  const LEAD = {
    a: 'art', an: 'art', the: 'art', to: 'to',
    le: 'art', la: 'art', les: 'art', un: 'art', une: 'art', des: 'art', du: 'art',
    der: 'art', die: 'art', das: 'art', ein: 'art', eine: 'art',
    el: 'art', los: 'art', las: 'art', il: 'art', lo: 'art', gli: 'art', uno: 'art'
  };
  function norm(s){
    return String(s == null ? '' : s).toLowerCase().normalize('NFC')
      .replace(/[’`]/g, "'").replace(/[.!?;:"„”«»()[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // warianty odpowiedzi: „mum / mom”, „kasjer/kasjerka”, „be, was/were, been” (cale — formy)
  function variants(s){
    const n = norm(s), out = new Set([n]);
    if (n.indexOf(',') < 0 || n.indexOf('/') >= 0 && n.split(',').length < 3) {
      n.split(/\s*[\/,]\s*/).forEach(v => { v = v.trim(); if (v) { out.add(v); out.add(v.replace(/^to /, '')); } });
    }
    out.add(n.replace(/^to /, ''));
    return out;
  }
  function plPos(pl){
    // czesc mowy z polskiej strony pary (zgrubnie): czasownik / przymiotnik / inne
    const t = norm(pl).split(/[\/,]/)[0].trim(), first = t.split(' ')[0] || '';
    if (/ć$/.test(first) || /^(móc|biec|piec|strzec|strzyc|tłuc|wlec|ciec|lec)$/.test(first)) return 'v';
    if (t.indexOf(' ') < 0 && /(ny|ry|wy|ły|ki|gi|ty|dy|ży|czy|szy|sty|ni|ci|dzi|zi|si|pi|bi|wi|mi|li|ały|ony|owy|ący|ski|cki|zki)$/.test(first)) return 'a';
    return 'n';
  }
  function feats(s, pair, field){
    const raw = String(s == null ? '' : s).trim(), n = norm(raw);
    const first = n.split(/\s*[\/,]\s*/)[0] || n;          // „grandmother / granny” → „grandmother”
    const words = first ? first.split(' ') : [];
    const lead = LEAD[words[0]] || (/^l'/.test(n) ? 'art' : '');
    const core = (lead && words.length > 1 ? words.slice(1).join(' ') : first.replace(/^l'/, ''));
    // strona pytania (druga czesc pary) — slowka z tej samej grupy maja podobny zapis, np. „kasjer/kasjerka”
    const q = pair && field != null && pair[1 - field] != null ? String(pair[1 - field]) : null;
    return {
      raw, n, core, wc: words.length, len: first.length, lead,
      q: q == null ? null : { wc: (norm(q).split(/\s*[\/,]\s*/)[0] || '').split(' ').length, slash: /\//.test(q), commas: (q.match(/,/g) || []).length },
      slash: /\//.test(raw), commas: (raw.match(/,/g) || []).length, paren: /[()]/.test(raw),
      cap: /^\p{Lu}/u.test(raw) && !/^\p{Lu}+$/u.test(raw.split(' ')[0]),
      end: (raw.match(/[.!?]$/) || [''])[0], digit: /\d/.test(raw),
      pos: pair && pair[0] != null ? plPos(pair[0]) : ''
    };
  }
  function commonPrefix(a, b){ let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; }
  function commonSuffix(a, b){ let i = 0; while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++; return i; }

  // „Tani” wynik ksztaltu (bez Levenshteina) — do wstepnego odsiewu duzych pul
  function shapeScore(A, B){
    let s = 0;
    s += 3 * Math.min(Math.abs(A.wc - B.wc), 3);
    if (A.lead !== B.lead) s += 2.5;
    if (A.pos && B.pos && A.pos !== B.pos) s += 2;
    s += 3 * Math.abs(A.len - B.len) / Math.max(A.len, B.len, 1);
    if (A.slash !== B.slash) s += 1.2;
    s += 1.5 * Math.min(Math.abs(A.commas - B.commas), 2);
    if (A.paren !== B.paren) s += 1.5;
    if (A.cap !== B.cap) s += 1.5;
    if (A.end !== B.end) s += 2;
    if (A.digit !== B.digit) s += 2;
    if (A.q && B.q) {                                       // podobny zapis pytania = ta sama grupa slowek
      s += 0.8 * Math.min(Math.abs(A.q.wc - B.q.wc), 3);
      if (A.q.slash !== B.q.slash) s += 0.9;
      if ((A.q.commas > 0) !== (B.q.commas > 0)) s += 0.6;
    }
    return s;
  }
  function fullScore(A, B){
    let s = shapeScore(A, B);
    const a = A.core, b = B.core, mx = Math.max(a.length, b.length, 1);
    s += 2.5 * lev(a.slice(0, 32), b.slice(0, 32)) / Math.min(mx, 32);
    s -= 0.6 * Math.min(commonPrefix(a, b), 3);
    s -= 0.5 * Math.min(commonSuffix(a, b), 3);
    return s;
  }
  function sfSimilarity(a, b, pa, pb, field){ return fullScore(feats(a, pa, field), feats(b, pb, field)); }

  /* ------------------------------ pule slow ------------------------------ */
  const bookCache = {};
  // data.js ma `const BOOKS = {…}` — taka stała NIE trafia do window, ale jest widoczna z innych skryptów po nazwie
  function booksObj(){
    try { if (typeof BOOKS !== 'undefined' && BOOKS) return BOOKS; } catch (e) {}
    return global.BOOKS || null;
  }
  function sfBookPool(bookId){
    const all = booksObj(), B = all && bookId && all[bookId];
    if (!B || !B.units) return [];
    const units = Object.keys(B.units).filter(k => k !== 'all');
    let total = 0; units.forEach(k => { total += ((B.units[k] && B.units[k].words) || []).length; });
    const c = bookCache[bookId];
    if (c && c.total === total) return c.pool;
    const pool = [];
    units.forEach(k => ((B.units[k] && B.units[k].words) || []).forEach(w => { if (Array.isArray(w) && w[0] && w[1]) pool.push(w); }));
    bookCache[bookId] = { total, pool };
    return pool;
  }
  function itemText(item, field){ return Array.isArray(item) ? item[field] : (item && typeof item === 'object' ? (field === 0 ? item.pl : (item.en || item.target)) : item); }

  // Dane puli liczone raz — pule rozdzialu i podrecznika sluza do wielu pytan z rzedu
  // (cechy slow, warianty, indeks „pytanie → odpowiedzi” do wykrywania synonimow).
  const prepCache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function prep(list, field){
    let byField = prepCache && prepCache.get(list);
    if (byField && byField[field] && byField[field].sig === list.length) return byField[field];
    const items = [], byPrompt = new Map(), byText = new Map();
    for (const it of list) {
      const t = itemText(it, field);
      if (t == null || t === '') continue;
      const s = String(t), k = norm(s);
      if (!k) continue;
      const pair = Array.isArray(it) ? it : null;
      const rec = { text: s, k, vs: variants(s), f: feats(s, pair, field) };
      items.push(rec);
      if (!byText.has(k)) byText.set(k, pair);
      if (pair && pair[1 - field] != null) variants(pair[1 - field]).forEach(v => {
        let arr = byPrompt.get(v); if (!arr) byPrompt.set(v, arr = []); arr.push(rec);
      });
    }
    const out = { sig: list.length, items, byPrompt, byText };
    if (prepCache) { if (!byField) prepCache.set(list, byField = {}); byField[field] = out; }
    return out;
  }
  function sfPairOf(correct, pool, field){
    if (!pool || !pool.length) return null;
    return prep(pool, field == null ? 1 : field).byText.get(norm(correct)) || null;
  }

  /**
   * Zwraca count zlych odpowiedzi podobnych do correct.
   */
  function generateDistractors(correctAnswer, pool, count, field, opts){
    if (count == null) count = 3;
    if (field == null) field = 1;
    opts = opts || {};
    if (!correctAnswer || count <= 0) return [];
    const correct = String(correctAnswer);
    const other = 1 - field;
    const main = Array.isArray(pool) ? pool : [], wide = Array.isArray(opts.wide) ? opts.wide : [];
    const P = prep(main, field), W = wide.length && wide !== main ? prep(wide, field) : null;
    const nk = norm(correct);
    const pair = opts.pair || P.byText.get(nk) || (W && W.byText.get(nk)) || null;
    const A = feats(correct, pair, field);
    const isPhrase = correct.length > 14 || /\s/.test(correct.trim());
    // literowki — tylko pojedyncze slowa bez wariantow („lab/laboratory”), najwyzej co trzecia zla odpowiedz
    const noTypo = opts.typos === false || isPhrase || /[\/,]/.test(correct) || correct.length < 4;

    // czego nie wolno zwrocic: dobra odpowiedz i jej warianty, synonimy (ten sam tekst pytania)
    const banned = new Set(variants(correct));
    (opts.exclude || []).forEach(x => variants(x).forEach(v => banned.add(v)));
    const prompts = new Set();
    if (opts.prompt != null) variants(opts.prompt).forEach(v => prompts.add(v));
    if (pair && pair[other] != null) variants(pair[other]).forEach(v => prompts.add(v));
    prompts.forEach(v => [P, W].forEach(X => {
      const arr = X && X.byPrompt.get(v);
      if (arr) arr.forEach(rec => rec.vs.forEach(x => banned.add(x)));
    }));
    const bannedVs = vs => { for (const v of vs) if (banned.has(v)) return true; return false; };

    // kandydaci: najpierw rozdzial, potem caly podrecznik
    // (podrecznik tylko „gdy trzeba”: duzy minus, wiec wygrywa dopiero przy wyraznie lepszym ksztalcie)
    const cands = [], seen = new Set();
    function addFrom(X, pen){
      // bardzo duże pule (np. „Wszystkie” w dużym podręczniku): najpierw tylko słowa o tej samej liczbie słów
      // i zbliżonej długości — reszta dopiero, gdy takich jest za mało (szybkość w grach)
      const big = X.items.length > 700;
      const near = rec => Math.abs(rec.f.wc - A.wc) === 0 && rec.f.len >= A.len * 0.6 && rec.f.len <= A.len * 1.6 + 2;
      for (let pass = big ? 0 : 1; pass < 2; pass++) {
        if (pass === 1 && big && cands.length >= 90) break;
        for (const rec of X.items) {
          if (pass === 0 && !near(rec)) continue;
          if (seen.has(rec.k) || bannedVs(rec.vs)) continue;
          seen.add(rec.k);
          cands.push({ text: rec.text, k: rec.k, f: rec.f, pen, pre: shapeScore(A, rec.f) + pen });
        }
      }
    }
    addFrom(P, 0);
    // podrecznik przeszukujemy tylko, gdy w rozdziale brakuje slow o podobnym ksztalcie
    if (W) {
      let good = 0; cands.forEach(c => { if (c.pre <= 3.5) good++; });
      if (good < count + 3) addFrom(W, 3);
    }

    // bez puli (np. sama lista do wpisania) — same literowki, jak dawniej
    const maxTypos = noTypo ? 0 : (cands.length ? Math.floor(count / 3) : count);
    const result = [], usedN = new Set();
    let list = cands;
    if (list.length) {
      // duze pule: wstepny odsiew po ksztalcie, Levenshtein tylko dla najlepszych
      if (list.length > 90) list = list.slice().sort((x, y) => x.pre - y.pre).slice(0, 90);
      list.forEach(c => { c.score = fullScore(A, c.f) + c.pen; });
      list.sort((x, y) => x.score - y.score);
      // losowanie z wagami sposrod najlepszych (rozne odpowiedzi przy powtorkach)
      const needReal = Math.max(0, count - maxTypos);
      const top = list.slice(0, Math.max(needReal * 3, 6));
      const best = top.length ? top[0].score : 0;
      while (result.length < needReal && top.length) {
        let sum = 0;
        const w = top.map(c => { const x = Math.exp(-(c.score - best) / 1.1); sum += x; return x; });
        let r = Math.random() * sum, i = 0;
        for (; i < top.length - 1; i++) { r -= w[i]; if (r <= 0) break; }
        const c = top.splice(i, 1)[0];
        if (!usedN.has(c.k)) { usedN.add(c.k); result.push(c.text); }
      }
    }
    if (result.length < count && maxTypos) {
      const usedLower = new Set(result.map(x => x.toLowerCase()));
      banned.forEach(x => usedLower.add(x));
      const typos = generateTypos(correct, count - result.length, usedLower, opts.lang || (field === 0 && Array.isArray(pair) ? 'pl' : ''));
      for (const t of typos) { if (result.length < count && !bannedVs(variants(t))) { result.push(t); usedN.add(norm(t)); } }
    }
    // gdy nadal brakuje (mala pula, brak literowek) — kolejni najpodobniejsi
    for (const c of list) { if (result.length >= count) break; if (!usedN.has(c.k)) { usedN.add(c.k); result.push(c.text); } }
    shuffleInPlace(result);
    return result.slice(0, count);
  }

  global.generateDistractors = generateDistractors;
  global.editDistance = editDistance;
  global.generateTypos = generateTypos;
  global.sfBookPool = sfBookPool;
  global.sfPairOf = sfPairOf;
  global.sfSimilarity = sfSimilarity;
  global.sfDistractorVariants = variants;
})(typeof window !== 'undefined' ? window : this);
