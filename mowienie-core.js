// ═══════════════════════════════════════════════════════════════
//  🗣️ Generator mówienia — część bez DOM (działa też w node, test: .claude/sftest/mow-cmp.js i mow-data.js)
//  • losowanie kart i wyliczanie wszystkich połączeń zestawu
//  • porównanie wypowiedzianego albo wpisanego zdania ze wzorem
//  Treść: mowienie-data.js · strona: mowienie.html
//  Zasady porównywania są angielskie; inne języki podają własne przez setLang({ canon, same, strict, end, ART }) — gry-jezyki/mowienie.js.
// ═══════════════════════════════════════════════════════════════
(function (root) {
  'use strict';

  // ─────────────── 1. Karty ───────────────
  // Zestaw (set): { n, task, pick: { klucz: lista }, ok(p), lines(p), tiles(p), f }   f = wzór: tekst, lista (po jednym na kwestię) albo funkcja p → wzór
  // p = { klucz: element listy } → lines(p) = [{ w, t, pl, alt, or, soft, spell }]

  const keysOf = set => Object.keys(set.pick);
  const sizeOf = set => keysOf(set).reduce((n, k) => n * set.pick[k].length, 1);

  function toLines(set, p) {
    let L = set.lines(p);
    if (!Array.isArray(L)) L = [L];
    return L.map(x => (typeof x === 'string' ? { t: x } : x));
  }

  // Kafelki: z funkcji tiles albo wprost z wylosowanych elementów
  function toTiles(set, p) {
    const arr = set.tiles ? set.tiles(p) : keysOf(set).map(k => p[k]);
    return arr.filter(Boolean).map((x, i) => ({
      e: x.e || '', en: x.te != null ? x.te : (x.en || ''), pl: x.tp != null ? x.tp : (x.pl || ''),
      pos: x.pos || null, lab: x.lab || (set.lab && !set.tiles ? set.lab[keysOf(set)[i]] || '' : ''), big: x.big || ''
    })).map(x => { if (x.big && x.en === x.big) x.en = ''; if (x.big && x.pl === x.big) x.pl = ''; return x; }).filter(x => x.e || x.en || x.pl || x.big);
  }

  function makeCard(set, p, setIndex) {
    return { set, setIndex: setIndex || 0, p, f: typeof set.f === 'function' ? set.f(p) : set.f, tiles: toTiles(set, p), lines: toLines(set, p), key: cardKey(set, p) };
  }
  function cardKey(set, p) { return set.n + '|' + keysOf(set).map(k => set.pick[k].indexOf(p[k])).join(','); }

  // Wszystkie dozwolone połączenia (przy bardzo dużych zestawach — próbka co „krok”)
  function* combos(set, max) {
    const ks = keysOf(set), size = sizeOf(set), step = max && size > max ? size / max : 1;
    for (let x = 0; x < size; x += step) {
      let n = Math.floor(x); const p = {};
      for (let i = ks.length - 1; i >= 0; i--) { const L = set.pick[ks[i]]; p[ks[i]] = L[n % L.length]; n = Math.floor(n / L.length); }
      if (!set.ok || set.ok(p)) yield p;
    }
  }

  // Losowanie: z kilkudziesięciu dozwolonych kart wybiera tę, której elementy padały najrzadziej
  // (dzięki temu na lekcji wracają wszystkie słowa, a nie wciąż te same)
  function drawer(rnd) {
    rnd = rnd || Math.random;
    const used = new Map(), recent = [];
    const cnt = x => used.get(x) || 0;
    return function draw(set, setIndex) {
      const ks = keysOf(set); let best = null, bestS = Infinity;
      for (let t = 0, good = 0; t < 400 && good < 18; t++) {
        const p = {}; ks.forEach(k => { const L = set.pick[k]; p[k] = L[Math.floor(rnd() * L.length)]; });
        if (set.ok && !set.ok(p)) continue;
        good++;
        let s = 0; ks.forEach(k => { s += cnt(p[k]) * (set.pick[k].length > 3 ? 2 : .4); });
        if (recent.includes(cardKey(set, p))) s += 50;
        if (s < bestS) { bestS = s; best = p; }
      }
      if (!best) for (const p of combos(set)) { best = p; break; }
      if (!best) return null;
      ks.forEach(k => used.set(best[k], cnt(best[k]) + 1));
      recent.push(cardKey(set, best)); if (recent.length > 10) recent.shift();
      return makeCard(set, best, setIndex);
    };
  }

  // ─────────────── 2. Ujednolicanie tekstu ───────────────
  const ONES = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12,
    thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
  // różny zapis tego samego słowa (GB / US, warianty)
  const SAME = { color: 'colour', colors: 'colours', favorite: 'favourite', gray: 'grey', center: 'centre', theater: 'theatre', meter: 'metre', meters: 'metres',
    program: 'programme', programs: 'programmes', jewelry: 'jewellery', pajamas: 'pyjamas', donut: 'doughnut', donuts: 'doughnuts', yogurt: 'yoghurt', yogurts: 'yoghurts',
    practise: 'practice', mom: 'mum', mommy: 'mummy', math: 'maths', ok: 'okay', tv: 'television', telly: 'television', cookies: 'biscuits', cookie: 'biscuit',
    fries: 'chips', neighbor: 'neighbour', neighbors: 'neighbours', traveling: 'travelling', snorkeling: 'snorkelling', mr: 'mister', mrs: 'missis', cafe: 'café', phone: 'phone',
    cm: 'centimetres', centimeters: 'centimetres', centimeter: 'centimetre', till: 'until', gonna: 'going', oclock: "o'clock", plough: 'plough', pub: 'pub', per: 'per' };
  // słowa brzmiące tak samo — rozpoznawanie mowy nie widzi różnicy
  const SOUND = [['their', 'there', 'theyre'], ['to', 'too', '2'], ['4', 'for'], ['its'], ['your', 'youre'], ['8', 'ate'], ['1', 'won'], ['see', 'sea', 'c'],
    ['our', 'hour'], ['hear', 'here'], ['write', 'right'], ['no', 'know'], ['son', 'sun'], ['meat', 'meet'], ['pear', 'pair'], ['where', 'wear', 'ware'], ['by', 'buy', 'bye'],
    ['flour', 'flower'], ['whose', 'whos'], ['bare', 'bear'], ['dear', 'deer'], ['red', 'read'], ['week', 'weak'], ['wood', 'would'], ['plane', 'plain'], ['piece', 'peace'],
    ['tail', 'tale'], ['theirs', 'theres'], ['male', 'mail'], ['bean', 'been'], ['peas', 'pease', 'please'], ['aunt', 'arent', 'ant'], ['i', 'eye'], ['are', 'r'], ['you', 'u'], ['be', 'bee', 'b'], ['tea', 't'],
    ['knows', 'nose', 'no\'s'], ['ice', 'eyes'], ['whether', 'weather'], ['blue', 'blew'], ['new', 'knew'], ['made', 'maid'], ['rose', 'rows'], ['wait', 'weight'], ['hi', 'high'], ['cereal', 'serial'], ['steak', 'stake'], ['stationery', 'stationary'], ['hare', 'hair'], ['toad', 'towed'], ['ring', 'wring'], ['bored', 'board'], ['pool', 'pull'], ['chews', 'choose'], ['four', '4'], ['mum', 'mam']];
  const SND = {}; SOUND.forEach((g, i) => g.forEach(w => { SND[w] = i; }));
  const ART = { a: 1, an: 1, the: 1, some: 0 };

  let LX = null;      // zasady innego języka (setLang); null = angielski
  const artOf = c => !!(LX ? LX.ART : ART)[c];

  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');

  // Zamiana jednego „wyrazu z ekranu” na wyrazy do porównania
  function expand(word) {
    let w = word.toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”„"]/g, '').replace(/[‐-―−]/g, '-');
    if (w === '…' || w === '...' || w === '___') return ['…'];
    w = w.replace(/…|\.\.\./g, '');
    // waluty i godziny
    w = w.replace(/^([£$€])(\d[\d,]*)(?:\.(\d\d))?\S*$/, (m, c, a, b) => {
      const n = +a.replace(/,/g, ''), M = { '£': 'pounds', '$': 'dollars', '€': 'euros' }[c], S = c === '£' ? 'pence' : 'cents';
      return (n ? n + ' ' + (n === 1 ? M.slice(0, -1) : M) : '') + (b && +b ? ' ' + (+b) + (n ? '' : ' ' + S) : '');
    });
    w = w.replace(/^(\d+)p[.,!?]*$/, '$1 pence').replace(/^(\d+)c[.,!?]*$/, '$1 cents');
    w = w.replace(/(\d),(?=\d{3})/g, '$1').replace(/^(\d{1,2})[:.](\d\d)(?=\D*$)/, (m, h, mi) => h + ' ' + (mi === '00' ? "o'clock" : +mi < 10 ? 'oh ' + +mi : +mi));
    w = w.replace(/&/g, ' and ').replace(/%/g, ' percent').replace(/@/g, ' at ');
    w = w.replace(/[.,!?;:()\[\]"„”*]/g, ' ').replace(/-/g, ' ').replace(/\//g, ' ');
    const out = [];
    w.split(/\s+/).filter(Boolean).forEach(x => {
      x = x.replace(/^'+|'+$/g, m => m.length && x.length > 1 ? '' : m); if (!x || x === "'") return;
      if (x === "can't" || x === 'cannot') return out.push('can', 'not');
      if (x === "won't") return out.push('will', 'not');
      if (x === "shan't") return out.push('shall', 'not');
      if (x === "o'clock" || x === 'oclock') return out.push("o'clock");
      let m;
      if ((m = /^(.+)n't$/.exec(x))) return out.push(m[1], 'not');
      if (/^(dont|doesnt|didnt|isnt|arent|wasnt|werent|havent|hasnt|hadnt|couldnt|wouldnt|shouldnt|mustnt)$/.test(x)) return out.push(x.slice(0, -2), 'not');
      if ((m = /^(i)'m$/.exec(x))) return out.push('i', 'am');
      if (x === 'im') return out.push('i', 'am');
      if ((m = /^(.+)'re$/.exec(x))) return out.push(m[1], 'are');
      if ((m = /^(.+)'ve$/.exec(x))) return out.push(m[1], 'have');
      if ((m = /^(.+)'ll$/.exec(x))) return out.push(m[1], 'will');
      if ((m = /^(.+)'d$/.exec(x))) return out.push(m[1], "'d");
      if ((m = /^(.+)'s$/.exec(x))) return out.push(m[1], "'s");
      if ((m = /^(.+)'([a-z]+)$/.exec(x)) && m[1].length > 1) x = m[1] + m[2];
      x = plain(x);
      out.push(SAME[x] || x);
    });
    return out;
  }

  // Tekst → [{ c: wyraz ujednolicony, i: numer wyrazu na ekranie, j: ostatni wyraz na ekranie }]; liczby słowne → cyfry
  function canon(text) {
    if (LX) return LX.canon(text);
    const words = String(text || '').trim().split(/\s+/).filter(Boolean), raw = [];
    words.forEach((w, i) => expand(w).forEach(c => raw.push({ c, i, j: i })));
    // liczby
    const out = []; let k = 0;
    const isN = c => c in ONES || c in TENS || /^\d+$/.test(c), val = c => (c in ONES ? ONES[c] : c in TENS ? TENS[c] : +c);
    while (k < raw.length) {
      const c = raw[k].c;
      const aHundred = c === 'a' && raw[k + 1] && /^(hundred|thousand|million)$/.test(raw[k + 1].c);
      if (!isN(c) && !aHundred && !(c in ORD) && !/^\d+(st|nd|rd|th)$/.test(c)) { out.push(raw[k]); k++; continue; }
      if (/^\d+(st|nd|rd|th)$/.test(c)) { out.push({ c: '#' + parseInt(c, 10), i: raw[k].i, j: raw[k].j }); k++; continue; }
      if (c in ORD) { out.push({ c: '#' + ORD[c], i: raw[k].i, j: raw[k].j }); k++; continue; }
      const from = k; let total = 0, cur = null, last = '', ord = false;
      while (k < raw.length) {
        const x = raw[k].c;
        if (x === 'and' && last === 'big' && raw[k + 1] && (isN(raw[k + 1].c) || raw[k + 1].c in ORD)) { k++; continue; }
        if (x === 'a' && last === '' && raw[k + 1] && /^(hundred|thousand|million)$/.test(raw[k + 1].c)) { cur = 1; last = 'one'; k++; continue; }
        if (x === 'hundred') { cur = (cur === null ? 1 : cur) * 100; last = 'big'; k++; continue; }
        if (x === 'thousand' || x === 'million') { total += (cur === null ? 1 : cur) * (x === 'thousand' ? 1000 : 1e6); cur = null; last = 'big'; k++; continue; }
        if (x in ORD) { const v = ORD[x]; if ((last === 'tens' && v < 10) || last === 'big') { cur = (cur || 0) + v; ord = true; k++; } break; }
        if (x === 'oh' || x === 'o') { // nineteen oh five
          if (cur !== null && cur >= 10 && cur <= 99 && raw[k + 1] && isN(raw[k + 1].c) && val(raw[k + 1].c) < 10) { cur = cur * 100 + val(raw[k + 1].c); last = 'year'; k += 2; continue; }
          break;
        }
        if (!isN(x)) break;
        const v = val(x), dig = /^\d+$/.test(x);
        if (cur === null) { cur = v; last = !dig && x in TENS ? 'tens' : v > 999 ? 'year' : 'one'; if (dig && v % 1000 === 0 && v) last = 'big'; k++; if (dig && v > 999) { if (raw[k] && /^(million|thousand)$/.test(raw[k].c)) continue; break; } continue; }
        if (last === 'tens' && !dig && v > 0 && v < 10) { cur += v; last = 'two'; k++; continue; }
        if (last === 'big' && !dig) { cur += v; last = x in TENS ? 'tens' : 'one'; k++; continue; }
        // rok czytany parami: nineteen ninety-five, twenty twenty-six
        if (cur >= 10 && cur <= 99 && v >= 10 && v <= 99 && last !== 'year' && total === 0) { cur = cur * 100 + v; last = !dig && x in TENS ? 'ytens' : 'year'; k++; continue; }
        if (last === 'ytens' && !dig && v > 0 && v < 10) { cur += v; last = 'year'; k++; continue; }
        break;
      }
      const n = total + (cur || 0);
      out.push({ c: (ord ? '#' : '') + n, i: raw[from].i, j: raw[k - 1].j });
      if (k === from) k++;
    }
    return { words, toks: out };
  }

  // ─────────────── 3. Porównanie ───────────────
  function lev(a, b) {
    if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
      const row = [i];
      for (let j = 1; j <= n; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row;
    }
    return prev[n];
  }
  const same = (a, b) => a === b || (SND[a] !== undefined && SND[a] === SND[b]) ||
    (a === "'s" && (b === 'is' || b === 'has' || b === 'us')) || (b === "'s" && (a === 'is' || a === 'has' || a === 'us')) ||
    (a === "'d" && (b === 'would' || b === 'had')) || (b === "'d" && (a === 'would' || a === 'had'));
  const isNum = c => /^#?\d+$/.test(c);
  // te wyrazy muszą się zgadzać dokładnie — na nich polega gramatyka
  const STRICT = new Set(('i you he she it we they my your his her its our their me him us them is are am was were do does did has have can not will would must should may might could ' +
    'this that these those in on at under behind next between to from of for with there where who what when how why which yes no much many few little any some a an the and or but').split(' '));
  const END = /^(s|es|ed|d|ing|n|en|ies|er)$/;
  function endingDiff(t, h) {            // likes ↔ like, playing ↔ play, watches ↔ watch, studies ↔ study
    const [a, b] = t.length > h.length ? [t, h] : [h, t];
    if (b.length < 2 || isNum(a) || isNum(b)) return false;
    if (a.startsWith(b) && END.test(a.slice(b.length))) return true;
    if (b.endsWith('y') && a === b.slice(0, -1) + 'ies') return true;
    if (b.endsWith('e') && a === b.slice(0, -1) + 'ing') return true;
    if (a.endsWith('ing') && a.slice(0, -3) === b + b.slice(-1)) return true;
    return false;
  }
  // koszt dopasowania wyrazu wzoru t do usłyszanego h: [koszt, stan]
  function pairCost(t, h, soft, typed) {
    if (LX ? (typed ? t.c === h.c : LX.same(t, h)) : same(t.c, h.c) && !(typed && t.c !== h.c && !t.c.startsWith("'") && !h.c.startsWith("'"))) return [0, 'ok'];
    if (soft) return [.15, 'ok'];
    if (isNum(t.c) || isNum(h.c)) return [1.6, 'bad'];
    if (LX ? LX.end(t.c, h.c) && !LX.strict(t.c) : endingDiff(t.c, h.c) && !STRICT.has(t.c)) return [.45, 'end'];
    if ((LX ? LX.strict(t.c) : STRICT.has(t.c)) || t.c.startsWith("'")) return [1.35, 'bad'];
    const L = Math.max(t.c.length, h.c.length), d = lev(t.c, h.c);
    if (L >= 4 && (1 - d / L) >= (L >= 7 ? .62 : .7) || (L === 3 && d === 1 && t.c[0] === h.c[0])) return [.5, 'near'];
    return [1.7, 'bad'];
  }

  function align(target, heard, opt) {
    const T = target.toks, H = heard.toks, m = T.length, n = H.length, typed = opt.typed;
    const soft = T.map(t => opt.soft && opt.soft.has(t.c));
    const D = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(Infinity)), B = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(null));
    D[0][0] = 0;
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
      const d = D[i][j]; if (d === Infinity) continue;
      const go = (ni, nj, c, b) => { if (ni <= m && nj <= n && d + c < D[ni][nj] - 1e-9) { D[ni][nj] = d + c; B[ni][nj] = [i, j, b]; } };
      if (i < m && T[i].c === '…') {                       // własne dokończenie: co najmniej jedno słowo
        go(i + 1, j, 1, 'bad');
        for (let k = 1; j + k <= n; k++) go(i + 1, j + k, k * .001, 'free');
        continue;
      }
      if (i < m && j < n) { const [c, s] = pairCost(T[i], H[j], soft[i], typed); go(i + 1, j + 1, c, s); }
      if (i < m) go(i + 1, j, artOf(T[i].c) ? .7 : 1, artOf(T[i].c) ? 'art' : 'bad');
      if (j < n) go(i, j + 1, artOf(H[j].c) ? .3 : .45, 'extra');
      // pisownia łączna i rozdzielna: ice cream / icecream, T-shirt / tshirt, skateboard / skate board
      if (i < m && j + 1 < n && T[i].c === H[j].c + H[j + 1].c) go(i + 1, j + 2, 0, 'ok');
      if (i + 1 < m && j < n && T[i].c + T[i + 1].c === H[j].c) go(i + 2, j + 1, 0, 'ok2');
      // Tom's / toms, let's / lets, its / it's, whose / who's — w mowie brzmią tak samo
      if (!typed && i + 1 < m && j < n && T[i + 1].c === "'s" && H[j].c === T[i].c + 's') go(i + 2, j + 1, 0, 'ok2');
      if (!typed && i < m && j + 1 < n && H[j + 1].c === "'s" && (T[i].c === H[j].c + 's' || (T[i].c === 'whose' && H[j].c === 'who'))) go(i + 1, j + 2, 0, 'ok');
    }
    const st = new Array(m).fill('bad'), got = new Array(m).fill(''); let extra = [];
    let i = m, j = n;
    while (i || j) {
      const b = B[i][j]; if (!b) break; const [pi, pj, s] = b;
      if (s === 'extra') extra.unshift(H[pj].c);
      else if (s === 'ok2') { st[pi] = st[pi + 1] = 'ok'; }
      else { st[pi] = s; got[pi] = H.slice(pj, j).map(x => x.c).join(' '); }
      i = pi; j = pj;
    }
    return { st, got, extra, cost: D[m][n] };
  }

  // Porównanie z jednym wzorem → { verdict: 'ok' | 'almost' | 'no', score, words: [{ w, s }], tips }
  function compareOne(targetText, heardText, opt) {
    const T = canon(targetText), H = canon(heardText);
    if (!H.toks.length) return { verdict: 'no', score: 0, words: T.words.map(w => ({ w, s: 'bad' })), tips: [], target: targetText, heard: heardText, empty: true };
    const R = align(T, H, opt), W = { ok: 1, free: 1, near: .6, end: .55, art: 0, bad: 0 };
    let sum = 0, tot = 0, bad = 0, near = 0, end = 0, art = 0;
    const words = T.words.map(w => ({ w, s: '' })), rank = { '': 0, ok: 1, free: 1, near: 2, end: 3, art: 4, bad: 5 };
    const tips = [];
    T.toks.forEach((t, k) => {
      const s = R.st[k], wt = artOf(t.c) ? .5 : 1; tot += wt; sum += wt * W[s];
      if (s === 'bad') bad++; else if (s === 'near') near++; else if (s === 'end') { end++; } else if (s === 'art') art++;
      for (let q = t.i; q <= t.j; q++) if (rank[s] > rank[words[q].s]) { words[q].s = s; words[q].got = R.got[k]; }
      if (s === 'end') tips.push({ k: 'end', want: T.words[t.i].replace(/[.,!?]+$/, ''), got: R.got[k] });
      if (s === 'art') tips.push({ k: 'art', want: t.c });
    });
    words.forEach(w => { if (!w.s) w.s = 'ok'; });
    const extra = R.extra.filter(x => !artOf(x)).length;
    let score = tot ? sum / tot : 0; score = Math.max(0, score - Math.min(.3, extra * .06));
    const n = T.toks.length;
    let verdict;
    if (opt.typed) verdict = bad + near + end + art + R.extra.length === 0 ? 'ok' : score >= .55 ? 'almost' : 'no';
    else verdict = !bad && !end && near <= Math.ceil(n / 5) && art <= (LX && (n < 4 || R.extra.some(artOf)) ? 0 : 1) && extra <= Math.max(1, Math.floor(n / 3)) ? 'ok' : score >= .55 ? 'almost' : 'no';
    return { verdict, score, words, tips, extra: R.extra, target: targetText, heard: heardText };
  }

  // Literowanie: „G-L-O-O-M” ↔ „g l o o m” / „gloom” / „G double O”
  function compareSpell(target, heard) {
    const NAME = { ay: 'a', eh: 'a', bee: 'b', be: 'b', see: 'c', sea: 'c', dee: 'd', ee: 'e', ef: 'f', eff: 'f', gee: 'g', jee: 'g', aitch: 'h', hey: 'h', haitch: 'h', eye: 'i', jay: 'j', kay: 'k', okay: 'ok', el: 'l', ell: 'l', em: 'm', en: 'n', and: 'n',
      oh: 'o', owe: 'o', pee: 'p', pea: 'p', cue: 'q', queue: 'q', are: 'r', ar: 'r', our: 'r', es: 's', ess: 's', tea: 't', tee: 't', you: 'u', vee: 'v', we: 'v', ex: 'x', why: 'y', zed: 'z', zee: 'z' };
    const norm = s => {
      const toks = plain(String(s).toLowerCase()).replace(/[^a-z\s-]/g, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean); let out = '', dbl = false;
      toks.forEach(x => { if (x === 'double') { dbl = true; return; } const v = x.length === 1 ? x : NAME[x] || x; out += dbl ? v + v : v; dbl = false; });
      return out;
    };
    const a = norm(target), b = norm(heard), d = lev(a, b), score = Math.max(0, 1 - d / Math.max(1, a.length));
    const verdict = d === 0 || (a.length >= 4 && d === 1 && a.length === b.length) ? 'ok' : score >= .5 ? 'almost' : 'no';
    return { verdict, score, words: [{ w: target, s: verdict === 'ok' ? 'ok' : verdict === 'almost' ? 'near' : 'bad' }], tips: [], extra: [], target, heard };
  }

  // Wyrazy „miękkie” (imiona, nazwy własne) — rozpoznawanie mowy zapisuje je bardzo różnie
  function softSet(line) {
    const S = new Set(); (line.soft || []).forEach(x => canon(x).toks.forEach(t => S.add(t.c))); return S;
  }
  // numer telefonu: „five oh one, double two…” / „501 22” → jeden ciąg cyfr
  function joinDigits(s) {
    const w = String(s).toLowerCase().replace(/[-‐‑–,.]/g, ' ').split(/\s+/).filter(Boolean), out = []; let x2 = 1, last = false;
    w.forEach(x => {
      if (x === 'double' || x === 'triple') { x2 = x === 'double' ? 2 : 3; return; }
      const d = /^\d+$/.test(x) ? x : x === 'oh' || x === 'o' ? '0' : x in ONES && ONES[x] < 10 ? String(ONES[x]) : null;
      if (d === null) { out.push(x); last = false; } else { const v = d.length === 1 ? d.repeat(x2) : d; if (last) out[out.length - 1] += v; else out.push(v); last = true; }
      x2 = 1;
    });
    return out.join(' ');
  }
  // line: { t, alt, or, soft, spell, digits }; heard: tekst albo lista wersji z rozpoznawania; typed: sprawdzanie pisowni
  function check(line, heard, typed) {
    let H = (Array.isArray(heard) ? heard : [heard]).filter(x => x != null && String(x).trim());
    if (line.digits) H = H.map(joinDigits);
    const targets = [line.t].concat(line.or || [], line.alt || []), opt = { typed: !!typed, soft: softSet(line) };
    let best = null; const R = { ok: 3, almost: 2, no: 1 };
    (H.length ? H : ['']).forEach(h => targets.forEach((t, i) => {
      const r = line.spell && !typed ? compareSpell(t, h) : compareOne(line.digits ? joinDigits(t) : t, h, opt);
      if (line.digits) { r.target = t; r.words = r.verdict === 'ok' ? t.split(/\s+/).map(w => ({ w, s: 'ok' })) : r.words; }
      const v = R[r.verdict] * 10 + r.score - i * .001;
      if (!best || v > best.v) { best = r; best.v = v; }
    }));
    return best;
  }

  const API = { setLang(x) { LX = x; }, keysOf, sizeOf, toLines, toTiles, makeCard, cardKey, combos, drawer, canon, expand, compareOne, compareSpell, check, lev };
  root.SF_SPEAK_CORE = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
