// ✍️ Sprawdza treści podręczników (data.js, data-wyd.js) przed publikacją: brakujące ogonki, brak kropki na końcu zdania,
// podwójne spacje, powtórzone słówka i słowa. Uruchom:  node sprawdz-tresci.js  (wynik 1 = znaleziono błędy)
//   node sprawdz-tresci.js klasa4      – tylko jeden podręcznik
//   node sprawdz-tresci.js --wszystko  – także uwagi, które zwykle są w porządku
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { window: {}, console }; vm.createContext(ctx);
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
vm.runInContext(read('data.js') + ';this.__P = Object.keys(BOOKS); this.__S = SF_WYD.slice();\n' + read('data-wyd.js') + ';this.__B = BOOKS;', ctx);
const B = ctx.__B, args = process.argv.slice(2), all = args.includes('--wszystko'), only = args.find(a => !a.startsWith('--'));
const err = [], note = [];
// 📦 podręczniki wydawnictw: słówka w data-wyd.js, id na liście SF_WYD w data.js — jedno i drugie musi się zgadzać
ctx.__S.forEach(id => { if (!B[id]) err.push('SF_WYD: ' + id + ' nie ma słówek w data-wyd.js'); });
Object.keys(B).forEach(id => {
  const s = B[id].access === 'school', p = ctx.__P.includes(id), l = ctx.__S.includes(id);
  if (s && p) err.push(id + ": access: 'school' — przenieś podręcznik z data.js do data-wyd.js i dopisz id do SF_WYD");
  if (!p && !l) err.push(id + ': jest w data-wyd.js, a brakuje go na liście SF_WYD w data.js');
  if (l && !s) err.push(id + ": jest na liście SF_WYD, a nie ma access: 'school'");
});
// Znane powtórki — zostają, bo usunięcie słówka przesunęłoby zapisany postęp uczniów
const KNOWN = ['superheroes2 · Unit 1 · nr 44 ', 'goldExperienceA2 · Szkoła · nr 49 '];
const SENT = /[.!?…]["”»)]*(?: \([^)]+\))?$/, PL = /[ąćęłńóśźż]/i;
// Słowa, które po polsku zawsze mają ogonki (tu wpisane bez nich = błąd)
const BARE = new Set(('sie jesli zeby juz moze mozna dziecko-x ksiazka ksiazke ksiazki lozko pieniadze dziekuje prosze-x rowniez wiecej wiekszy mlodszy zolty zolnierz '
  + 'dzien tydzien miesiac swieto swiatlo swiat cwiczenie cwiczenia szkola nauczyciel-x pojsc przyjsc zrobic-x byc miec isc jesc spiewac grac-x mowic rozmawiac-x '
  + 'corka slonce snieg wrzesien pazdziernik grudzien styczen kwiecien piatek sroda wtorek-x sniadanie jedzenie-x mieso ryz jablko jablka gruszka-x '
  + 'reka noga-x wlosy brzuch-x zab zeby-x glowa zaba kon-x krolik krolowa krol wieza dlugi krotki duzy maly bialy zielony-x czerwony-x').split(/\s+/).filter(w => !/-x$/.test(w)));
const sets = {};   // lista słów z ogonkami w całej bazie → wykrywa wersję bez ogonków
const strip = s => s.replace(/[ąćęłńóśźż]/gi, c => 'acelnoszzACELNOSZZ'['ąćęłńóśźżĄĆĘŁŃÓŚŹŻ'.indexOf(c)]);
const wordsOf = s => String(s || '').toLowerCase().match(/[\p{L}]+/gu) || [];
const cnt = new Map();
const each = f => Object.values(B).forEach(b => Object.entries(b.units || {}).forEach(([u, x]) => (x.words || []).forEach((w, i) => f(b, u, w, i))));
each((b, u, w) => [w[0], w[2] && /\s/.test(w[2]) ? w[2] : w[3] && /\s/.test(w[3]) ? w[3] : ''].forEach(t => wordsOf(t).forEach(x => cnt.set(x, (cnt.get(x) || 0) + 1))));
const withTail = new Map();
cnt.forEach((n, x) => { if (PL.test(x)) { const k = strip(x); const o = withTail.get(k); if (!o || o.n < n) withTail.set(k, { x, n }); } });
const at = (b, u, i, w) => `${b.id} · ${(b.units[u].name || u)} · nr ${i + 1} „${w[0]}”`;
const sents = w => { const r = w.slice(2).filter(x => typeof x === 'string' && /\p{L}.*\s.*\p{L}/u.test(x)); return { pl: r[0] || '', obc: r[1] || '' }; };
each((b, u, w, i) => {
  if (only && b.id !== only) return;
  const s = sents(w), where = at(b, u, i, w);
  [w[0], w[1], s.pl, s.obc].forEach(t => {
    if (typeof t !== 'string') return;
    if (/ {2,}| ,| \.(?!\.)|^\s|\s$/.test(t) && !/ \.\.\./.test(t)) err.push(where + ': zbędna spacja → ' + JSON.stringify(t));
    const m = t.match(/(?<![\p{L}])(\p{L}{2,}) \1(?![\p{L}])/iu); if (m && !/^(nous|vous|si|bla|ha|very|had|that|bye|no|tak|sie|die|der|das|là|tuk|coś|así|così)$/i.test(m[1])) err.push(where + ': powtórzone „' + m[1] + '” → ' + t);
  });
  if (!String(w[0]).trim() || !String(w[1]).trim()) err.push(where + ': puste słówko');
  if (s.pl && s.obc) [s.pl, s.obc].forEach(t => { if (!SENT.test(t.trim())) err.push(where + ': brak kropki na końcu → ' + t); if (/^[a-ząćęłńóśźż]/.test(t)) note.push(where + ': zdanie z małej litery → ' + t); });
  if (s.pl && s.obc && /\?["”]*$/.test(s.pl.trim()) !== /\?["”»]*$/.test(s.obc.trim())) note.push(where + ': pytanie tylko w jednym języku → ' + s.pl + ' / ' + s.obc);
  wordsOf(w[0] + ' ' + s.pl).forEach(x => {
    if (PL.test(x)) return;
    if (BARE.has(x)) err.push(where + ': brak ogonków: „' + x + '” → ' + (s.pl || w[0]));
    else { const o = withTail.get(x); if (o && x.length > 5 && o.n >= 5 && cnt.get(x) === 1) note.push(where + ': może „' + o.x + '” zamiast „' + x + '”? → ' + (s.pl || w[0])); }
  });
});
Object.values(B).forEach(b => {
  if (only && b.id !== only) return;
  Object.entries(b.units || {}).forEach(([u, x]) => { const seen = new Map(); (x.words || []).forEach((w, i) => { const k = String(w[0]).trim().toLowerCase(); if (seen.has(k)) (String(x.words[seen.get(k)][1]).toLowerCase() === String(w[1]).toLowerCase() ? err : note).push(at(b, u, i, w) + ': to samo polskie słowo co nr ' + (seen.get(k) + 1) + ' (' + x.words[seen.get(k)][1] + ' / ' + w[1] + ')'); else seen.set(k, i); }); });
  if (!b._isAdminBook && !String(b.description || '').includes('\n')) note.push(b.id + ': opis bez krótkiego nagłówka w pierwszej linii');
});
const uniq = a => [...new Set(a)].filter(x => !KNOWN.some(k => x.startsWith(k)));
uniq(err).forEach(x => console.log('❌ ' + x));
if (all || only) uniq(note).forEach(x => console.log('• ' + x));
const bad = uniq(err).length;
console.log(bad ? `\n❌ Do poprawy: ${uniq(err).length}` : '✅ Treści bez wykrytych błędów.', all || only ? '' : `(uwagi do przejrzenia: ${uniq(note).length} — pokaże je --wszystko)`);
process.exit(bad ? 1 : 0);
