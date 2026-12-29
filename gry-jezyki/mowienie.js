// ═══════════════════════════════════════════════════════════════
//  🗣️ Generator mówienia w innych językach (mowienie.html?lang=fr|de|ru|es|it, SW v1.347)
//  Tematy powstają z podręczników, które widzi dana osoba (data.js + book-access.js) — nie ma tu osobnych list zdań:
//    • Klasa 1–8: rozdział = temat „k<klasa>u<rozdział>” (zestawy: Nazwij obrazek, Całe zdania);
//    • „… na co dzień”: rozmówki połączone w tematy „r-<nazwa>” (sowa pyta, uczeń odpowiada; liczy się każda z przykładowych odpowiedzi).
//  Drugie zadanie pliku: zasady porównywania wypowiedzi (mowienie-core.js → setLang), bo w core są angielskie.
//  Test: node .claude/sftest/mow-lang.js
// ═══════════════════════════════════════════════════════════════
(function (root) {
  'use strict';
  const SX = root.SFL, C = root.SF_SPEAK_CORE; if (!SX || !C) return;
  const l = SX.l, X = l[0].toUpperCase() + l[1], B = typeof BOOKS !== 'undefined' ? BOOKS : {};
  const sp = s => String(s).replace(/\s+([?!:;»])/g, '\u00a0$1').replace(/«\s+/g, '«\u00a0');      // znak zapytania nie zostaje sam w linii
  const words = s => sp(s).split(/ +/).filter(Boolean);
  const alts = s => String(s).split(' / ').map(x => sp(x.trim())).filter(Boolean);
  const slug = s => 'r-' + s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // ── imiona i nazwy: rozpoznawanie mowy zapisuje je bardzo różnie, więc nie psują oceny ──
  const NAMES = ('Tom Anna Adam Ewa Jan Ania Ola Kasia Zosia Marek Tomek Kuba Oscar Oskar Óscar Lena Leo Max Nowak Kowalska Kowalski Malbork Gdansk Gdańsk Cracovie Cracovia Krakau Danzig Danzica Lodz Łódź Mazurie Masuren Mazuria Masuria Tatras Tatra Sowie Fiszki Warschau ' +
    'Эва Ян Аня Ани Оля Оли Лена Лены Новак Новака Зося Мальборк Мальборке Марек Мареком Томек Томека Ковальская Гданьск Лодзи Татрам Адам Оскар').split(' ');
  const soft = s => { const S = new Set(words(s).map(w => w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))); return NAMES.filter(n => S.has(n)); };

  // ── tematy ──
  const GROUPS = [], TOPICS = [], UNITS = {};
  const LV = k => (k < 4 ? '1–3' : k < 7 ? '4–6' : '7–8');
  for (let k = 1; k <= 8; k++) {
    const id = 'klasa' + k + X, b = B[id]; if (!b || !b.units) continue;
    GROUPS.push({ id: 'k' + k, t: 'Klasa ' + k, i: ['📗', '📘', '📙', '📕'][(k - 1) % 4] }); UNITS[id] = {};
    Object.keys(b.units).filter(u => /^unit\d+$/.test(u)).forEach(u => {
      const un = b.units[u], W = un.words.filter(w => w.length > 3).map(w => { const v = alts(w[1]); return { e: w.length > 4 ? w[2] : '', pl: w[0], en: v[0], v, s: w[w.length - 1], spl: w[w.length - 2] }; });
      const pic = W.filter(w => w.e), sets = [], tid = 'k' + k + 'u' + u.slice(4);
      if (pic.length > 5) sets.push({ n: 'Nazwij obrazek', task: 'Popatrz na obrazek i powiedz to ' + SX.po + (l === 'ru' ? '.' : ', razem z rodzajnikiem.'), pick: { w: pic }, tiles: p => [{ e: p.w.e, pl: p.w.pl }], lines: p => [{ t: p.w.en, or: p.w.v.slice(1), pl: p.w.pl }] });
      sets.push({ n: 'Całe zdania', task: 'Użyj tego słowa i powiedz całe zdanie ' + SX.po + '.', pick: { w: W }, tiles: p => [{ e: p.w.e, en: p.w.en, pl: p.w.pl }], lines: p => { const v = alts(p.w.s); return [{ t: v[0], or: v.slice(1), pl: p.w.spl, soft: soft(p.w.s) }]; } });
      TOPICS.push({ id: tid, t: un.name, i: un.icon || '🗣️', g: 'k' + k, lv: LV(k), en: W.slice(0, 3).map(w => w.en).join(', '), d: '', sets });
      UNITS[id][u] = [tid];
    });
  }
  const ev = B['everyday' + X], EG = [['Łatwe', '1–3', '🟢'], ['Na co dzień', '4–6', '💬'], ['Średnie', '7–8', '🟡'], ['Trudne', '7–8', '🔴']];
  if (ev && ev.phrases) {
    const n = ev.phrases, map = UNITS['everyday' + X] = {}, by = {};
    EG.forEach(g => GROUPS.push({ id: 'e-' + slug(g[0]), t: g[0] === 'Na co dzień' ? 'Rozmówki na co dzień' : 'Rozmówki: ' + g[0].toLowerCase(), i: g[2] }));
    Object.keys(ev.units).forEach(u => {
      const un = ev.units[u], m = /^(.+?): (.+?)(?: (\d+))?$/.exec(un.name); if (!m) return;
      const g = EG.find(x => x[0] === m[1]); if (!g) return;
      const id = slug(m[1] + ' ' + m[2]), Q = [];
      for (let i = 0; i + 1 < un.words.length; i += n) {
        const G = un.words.slice(i, i + n), a = G.slice(1).map(w => ({ v: alts(w[1]), pl: w[0] })); if (!a.length) continue;
        Q.push({ e: un.icon || '💬', pl: G[0][0], q: alts(G[0][1]), a });
      }
      let t = by[id]; if (!t) { t = by[id] = { id, t: m[2], i: un.icon || '💬', g: 'e-' + slug(g[0]), lv: g[1], en: Q[0] ? Q[0].q[0] : '', d: m[1], sets: [] }; TOPICS.push(t); }
      t.sets.push({ n: 'Część ' + (t.sets.length + 1), who: 'b', task: 'Sowa pyta, a ty odpowiadasz ' + SX.po + '. Możesz odpowiedzieć na kilka sposobów.', pick: { q: Q, a: [0, 1, 2] }, ok: p => p.a < p.q.a.length,
        tiles: p => [{ e: p.q.e, pl: p.q.pl }],
        lines: p => { const x = p.q.a[p.a], o = p.q.a.filter(y => y !== x); return [{ w: 'A', t: p.q.q[0], alt: p.q.q.slice(1), pl: p.q.pl, soft: soft(p.q.q.join(' ')) }, { w: 'B', t: x.v[0], or: x.v.slice(1).concat(o.flatMap(y => y.v)), pl: x.pl, soft: soft([x].concat(o).flatMap(y => y.v).join(' ')) }]; } });
      map[u] = [id];
    });
    TOPICS.forEach(t => { if (t.sets.length === 1 && t.sets[0].n === 'Część 1') t.sets[0].n = 'Rozmowa'; });
  }
  root.SF_SPEAK = { GROUPS: GROUPS.filter(g => TOPICS.some(t => t.g === g.id)), TOPICS };
  root.SF_SPEAK_UNITS = UNITS;

  // ── 🧩 układanka: pierwsze słowo zdania małą literą, chyba że zawsze pisze się wielką (rzeczowniki niemieckie, imiona, kraje) ──
  let CAP = null;
  const bare = w => w.replace(/^[¿¡«„“"\u00a0]+|[.,!?…»“”":;\u00a0]+$/g, '');
  function capital(w) {
    if (!CAP) {
      CAP = new Set(NAMES);
      TOPICS.forEach(t => t.sets.forEach(s => { const all = s.pick.w ? s.pick.w.flatMap(x => [['x ' + x.en], [x.s]]) : s.pick.q.flatMap(q => q.q.concat(q.a.flatMap(a => a.v)).map(z => [z]));
        all.forEach(([z]) => { const W = words(z); W.forEach((x, i) => { const y = bare(x); if (i && /^\p{Lu}/u.test(y) && !/[.!?:…»“]$/.test(W[i - 1].replace(/\u00a0/g, ''))) CAP.add(y); }); }); }));
    }
    return CAP.has(bare(w));
  }
  const clean = (w, first) => { const z = bare(w) || w; return first && !capital(z) ? z[0].toLowerCase() + z.slice(1) : z; };

  // ═══ Porównywanie wypowiedzi ═══
  const strip = s => s.replace(/ß/g, 'ss').replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const ONE = /^(un|une|uno|una|ein|eins|eine|einen|einem|einer|один|одна|одно|одну)$/;
  // liczby zapisane cyframi („J’ai 8 ans”) → słowa, tak jak w zdaniach z podręcznika
  function num(n) {
    if (n < 1000) return SX.num(n); if (n > 999999) return String(n);
    const h = n / 1000 | 0, r = n % 1000, R = r ? SX.num(r) : '';
    if (l === 'de') return n > 1099 && n < 2000 ? SX.num(n / 100 | 0) + 'hundert' + (n % 100 ? SX.num(n % 100) : '') : (h > 1 ? SX.num(h) : 'ein') + 'tausend' + R;
    if (l === 'it') return (h > 1 ? SX.num(h) + 'mila' : 'mille') + R;
    if (l === 'ru') return (h > 1 ? SX.num(h, 1) + ' ' : '') + SX.ruPl(h, 'тысяча', 'тысячи', 'тысяч') + ' ' + R;
    return (h > 1 ? SX.num(h) + ' ' : '') + (l === 'fr' ? 'mille' : 'mil') + ' ' + R;
  }
  function canon(text) {
    const W = words(text || ''), toks = [];
    W.forEach((w, i) => {
      if (/^[….]{2,}$|^…$/.test(w)) return toks.push({ c: '…', r: '…', i, j: i });
      let x = w.toLowerCase().replace(/[’‘`´]/g, "'").replace(/(\d)[.\u00a0\u202f](?=\d{3}(\D|$))/g, '$1').replace(/(\d{1,2})[:h.](\d\d)(?=\D*$)/, (m, a, b) => a + ' ' + (+b || '')).replace(/%/g, { fr: ' pour cent', de: ' prozent', ru: ' процентов', es: ' por ciento', it: ' per cento' }[l]).replace(/€/g, ' euro').replace(/&/g, { fr: ' et ', de: ' und ', ru: ' и ', es: ' y ', it: ' e ' }[l]);
      x = x.replace(/(\d+)/g, ' $1 ').replace(/[^\p{L}\p{M}\d]+/gu, ' ').trim(); if (!x) return;
      x.split(' ').forEach(y => { if (y === '1') return toks.push({ c: '#1', r: '1', i, j: i }); (/^\d+$/.test(y) ? num(+y).toLowerCase().replace(/[^\p{L}\p{M}]+/gu, ' ').trim() : y).split(' ').forEach(z => toks.push({ c: strip(z), r: z, i, j: i })); });
    });
    return { words: W, toks };
  }
  // wyrazy brzmiące tak samo — mikrofon nie widzi różnicy
  const HOM = {
    fr: 'et est ai es ait aie|a as ah|ou aout|on ont|son sont|ses ces sait sais|mes mais met mets|ma m|sa ca|la las|leur leurs|quel quelle quels quelles|tout tous|peu peut peux|vert verre vers ver verts|mere maire mer|pere paire|cette cet sept set|ton thon|sans cent sang cents|foi fois foie|pain pin|vin vingt vain|dans dent dents|mois moi|ni nid|si six scie|dix dis dit|il ils|elle elles|au aux eau eaux haut o|deux d eux|cours court cour|en an|quand quant qu|neuf neufs|c s ses|bon bons bond|fait fais faites|plus plu|voix vois voit voie|temps tant|bien biens|bleu bleue bleus bleues|noir noire noirs noires|soeur soeurs|trois troie|chat chats|poids pois|cou coup cout|lait laid les|nez ne nee|huit huitre',
    de: 'das dass|seit seid|wider wieder|ist isst|fiel viel|mann man|wahr war|mehr meer|ihn in|ihnen innen|sie sieh|hat hatt|wir vier|er eher|lehrer leerer|weiss weis|fast fasst|uhr ur',
    ru: 'что што|его ево|это эта|в ф|к г|с з|не ни|по па',
    es: 'a ha ah|hay ay ahi|hola ola|echo hecho|vaca baca|tuvo tubo|e he eh|o oh|haya halla|valla vaya|casa caza|cocer coser|honda onda|si sy',
    it: 'a ha ah|o ho oh|ai hai|anno hanno|e eh|la l|da d|se s|ce c|ne n|gli li|di d'
  }[l].split('|').map(g => g.split(' '));
  const H = {}; HOM.forEach((g, i) => g.forEach(w => { (H[w] = H[w] || []).push(i); }));
  // nieme końcówki po francusku: chien / chiens, mange / manges / mangent, parler / parlé / parlez, ami / amie
  function sound(r) {
    if (r.length < 4) return strip(r);
    if (/(er|ez|é|ée|és|ées)$/.test(r) && r.length > 4) return strip(r.replace(/(er|ez|ées|ée|és|é)$/, '')) + '*';
    let x = strip(r); if (/[^m]ent$/.test(x) && x.length > 5) x = x.slice(0, -2); x = x.replace(/[sxtdzp]+$/, ''); return x.replace(/([iu])e$/, '$1');
  }
  const sameTok = (t, h) => {
    if (t.c === h.c) return true;
    if ((t.c === '#1' && ONE.test(h.c)) || (h.c === '#1' && ONE.test(t.c))) return true;
    const a = H[t.c], b = H[h.c]; if (a && b && a.some(x => b.includes(x))) return true;
    return l === 'fr' && sound(t.r) === sound(h.r);
  };
  const ART = {}; ({ fr: 'le la les l un une des du', de: 'der die das den dem des ein eine einen einem einer', ru: '', es: 'el la los las un una unos unas', it: 'il lo la i gli le l un uno una' }[l]).split(' ').forEach(w => { if (w) ART[w] = 1; });
  C.setLang({
    canon, ART, same: sameTok, strict: c => c.length < 4 || !!ART[c],
    end: (a, b) => { let p = 0; const n = Math.min(a.length, b.length), m = Math.max(a.length, b.length); while (p < n && a[p] === b[p]) p++; return p > 2 && m - p < 4 && n - p < 4; }      // ta sama nazwa, inna końcówka
  });
  SX.speak2 = { clean, words };
})(typeof window !== 'undefined' ? window : globalThis);
