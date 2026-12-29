// 🔤 Czcionki z Google → nasze pliki (folder fonts/). Dzięki temu Google nie dostaje adresu IP ucznia,
// a strony startują szybciej. Uruchom z głównego folderu po dodaniu strony z linkiem do fonts.googleapis.com:
//   node czcionki-lokalne.mjs            – pobiera brakujące czcionki i podmienia linki na wszystkich stronach
//   node czcionki-lokalne.mjs app.html   – tylko w podanych plikach
// Każdy zestaw czcionek to jeden plik fonts/<nazwy>.css; pliki .woff2 są wspólne.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const KEEP = new Set(['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']);   // polski, 6 języków aplikacji i rosyjski
const SKIP = /(^|\/)(node_modules|\.git|\.claude|supabase|docs)(\/|$)/;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
  const p = d === '.' ? e.name : d + '/' + e.name;
  if (SKIP.test(p)) return [];
  return e.isDirectory() ? walk(p) : /\.(html|js|mjs|css)$/.test(p) ? [p] : [];
});
const files = (process.argv.slice(2).length ? process.argv.slice(2) : walk('.')).filter(f => !/czcionki-lokalne\.mjs$/.test(f));
const RE = /https:\/\/fonts\.googleapis\.com\/css2\?[^"'`\s)<>]+/g;
const slug = url => [...new URL(url.replace(/&amp;/g, '&')).searchParams.getAll('family')].map(f => f.split(':')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-')).sort().join('_');
const map = new Map();   // slug → Set(url)
const text = new Map();
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8'); text.set(f, t);
  for (const u of t.match(RE) || []) { const s = slug(u); if (!map.has(s)) map.set(s, new Set()); map.get(s).add(u.replace(/&amp;/g, '&')); }
}
const face = b => ({
  fam: /font-family:\s*'([^']+)'/.exec(b)[1], style: /font-style:\s*([^;]+)/.exec(b)[1], w: /font-weight:\s*([^;]+)/.exec(b)[1],
  range: (/unicode-range:\s*([^;]+)/.exec(b) || [])[1], stretch: (/font-stretch:\s*([^;]+)/.exec(b) || [])[1], url: /url\((https:[^)]+)\)/.exec(b)[1]
});
let nNew = 0, bytes = 0;
for (const [s, urls] of map) {
  const out = `fonts/${s}.css`, faces = new Map();
  if (fs.existsSync(out)) for (const m of fs.readFileSync(out, 'utf8').matchAll(/\/\* (\S+) \*\/\n(@font-face\{[^}]+\})/g)) faces.set(m[1], m[2]);
  for (const u of urls) {
    const css = await (await fetch(u, { headers: { 'User-Agent': UA } })).text();
    for (const m of css.matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face\s*\{[^}]+\})/g)) {
      if (!KEEP.has(m[1])) continue;
      const f = face(m[2]), h = crypto.createHash('sha1').update(f.url).digest('hex').slice(0, 8);
      const name = `${f.fam.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${m[1]}-${h}.woff2`, p = 'fonts/' + name;
      if (!fs.existsSync(p)) {
        const r = await fetch(f.url); if (!r.ok) throw new Error(r.status + ' ' + f.url);
        const buf = Buffer.from(await r.arrayBuffer());
        if (buf.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error('To nie jest czcionka: ' + f.url);
        fs.writeFileSync(p, buf); nNew++; bytes += buf.length;
      }
      const key = [f.fam.replace(/\s+/g, ''), f.style, f.w.replace(/\s+/g, '-'), m[1]].join('|');
      faces.set(key, `@font-face{font-family:'${f.fam}';font-style:${f.style};font-weight:${f.w};${f.stretch ? `font-stretch:${f.stretch};` : ''}font-display:swap;src:url(/fonts/${name}) format('woff2');${f.range ? `unicode-range:${f.range};` : ''}}`);
    }
  }
  fs.writeFileSync(out, `/* Czcionki z Google Fonts (licencja OFL), trzymane u nas — czcionki-lokalne.mjs */\n` + [...faces].sort().map(([k, v]) => `/* ${k} */\n${v}`).join('\n') + '\n');
}
let nF = 0;
for (const [f, t] of text) {
  let r = t.replace(RE, u => `/fonts/${slug(u)}.css`)
    .replace(/[ \t]*<link[^>]*rel=["']?(?:preconnect|dns-prefetch)["']?[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>[ \t]*\r?\n?/g, '')
    .replace(/[ \t]*<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*rel=["']?(?:preconnect|dns-prefetch)["']?[^>]*>[ \t]*\r?\n?/g, '');
  if (r !== t) { fs.writeFileSync(f, r); nF++; }
}
console.log(`Zestawy: ${map.size}, nowe pliki czcionek: ${nNew} (${Math.round(bytes / 1024)} KB), zmienione strony: ${nF}`);
