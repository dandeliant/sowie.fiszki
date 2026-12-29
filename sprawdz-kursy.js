// 🚀 Sprawdza kursy od zera (kurs/*.js) i liczby rozdziałów / słówek w data.js (SF_KURS).
//   node sprawdz-kursy.js            – sprawdzenie (wynik 1 = coś trzeba poprawić)
//   node sprawdz-kursy.js --zapisz   – wpisuje aktualne liczby do data.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const at = f => path.join(__dirname, f), save = process.argv.includes('--zapisz');
let src = fs.readFileSync(at('data.js'), 'utf8');
const M = /var SF_KURS = \{([\s\S]*?)\r?\n\};/, LG = { en: 'En', fr: 'Fr', de: 'De', ru: 'Ru', es: 'Es', it: 'It' }, err = [];
const files = fs.readdirSync(at('kurs')).filter(f => /^(en|fr|de|ru|es|it)-(a1|a2|b1|b2|c1)\.js$/.test(f)).sort((a, b) => Object.keys(LG).indexOf(a.slice(0, 2)) - Object.keys(LG).indexOf(b.slice(0, 2)) || (a < b ? -1 : 1));
const id = f => 'kurs' + LG[f.slice(0, 2)] + f.slice(3, 5).toUpperCase(), rows = [];
files.forEach(f => {
  const t = fs.readFileSync(at('kurs/' + f), 'utf8'), m = /sfKursAdd\('(\w+)', `\r?\n([\s\S]*?)\r?\n`\);/.exec(t);
  if (!m || m[1] !== id(f)) { err.push(f + ': brak sfKursAdd(\'' + id(f) + '\', …)'); return; }
  if (/[\\]|\$\{/.test(m[2])) err.push(f + ': znak \\ albo ${ w treści');
  let u = '', n = 0, w = 0, k = 0, phr = 0; const names = new Set(), pl = new Set();
  const end = () => { if (u && !k) err.push(f + ' · ' + u + ': pusty rozdział'); if (u && phr && k % phr) err.push(f + ' · ' + u + ': rozmówki muszą mieć pełne grupy po ' + phr); };
  m[2].split(/\r?\n/).forEach((x, i) => {
    const p = x.split('|'), here = f + ' · ' + (u || '?') + ' · „' + x.slice(0, 60) + '”';
    if (x[0] === '#') {
      end(); u = p[0].slice(1); n++; k = 0; pl.clear(); const d = String(p[2] || '').split('*'); phr = +d[1] || 0;
      if (p.length !== 3 || !u || !p[1]) err.push(here + ': nagłówek ma mieć postać #nazwa|ikona|dział');
      if (!new RegExp('\\b' + d[0] + ": \\['").test(/var SF_KURS_MOD = \{[\s\S]*?\n\};/.exec(src)[0])) err.push(here + ': nieznany dział „' + d[0] + '”');
      if (names.has(u)) err.push(here + ': druga taka sama nazwa rozdziału'); names.add(u);
      return;
    }
    k++; w++;
    if (p.length < 2 || p.length > 5 || !p[0].trim() || !p[1].trim()) err.push(here + ': wiersz ma mieć postać polski|słówko|zdanie po polsku|zdanie|obrazek');
    if (!!p[2] !== !!p[3]) err.push(here + ': zdanie tylko w jednym języku');
    if (p.some(s => s !== s.trim() || / {2}/.test(s))) err.push(here + ': zbędna spacja');
    if (!phr && pl.has(p[0].toLowerCase())) err.push(here + ': to samo polskie hasło drugi raz w rozdziale'); pl.add(p[0].toLowerCase());
    [p[2], p[3]].forEach(s => { if (s && !/[.!?…]["”»)]*$/.test(s)) err.push(here + ': brak kropki na końcu → ' + s); });
    if (f.startsWith('ru') && !phr && /[a-z]/i.test(p[1])) err.push(here + ': łacińska litera w rosyjskim słówku');
    if (!f.startsWith('ru') && /[а-яё]/i.test(p[1])) err.push(here + ': cyrylica');
  });
  end(); rows.push('  ' + id(f) + ': [' + n + ', ' + w + ']');
});
const cur = M.exec(src)[1].trim(), want = rows.join(',\n').trim();
if (cur.replace(/\r/g, '') !== want) {
  if (save) { const nl = src.includes('\r\n') ? '\r\n' : '\n'; src = src.replace(M, () => 'var SF_KURS = {' + nl + '  ' + want.replace(/\n/g, nl) + nl + '};'); fs.writeFileSync(at('data.js'), src); console.log('✍️ zapisane w data.js'); }
  else err.push('Liczby w data.js (SF_KURS) nie zgadzają się z plikami — uruchom: node sprawdz-kursy.js --zapisz');
}
[...new Set(err)].forEach(x => console.log('❌ ' + x));
console.log(want.replace(/,?\n/g, ' ·')); console.log(err.length ? 'Do poprawy: ' + err.length : '✅ Kursy w porządku');
process.exit(err.length ? 1 : 0);
