// 📚 Książki z domeny publicznej: pliki XHTML ze Standard Ebooks (CC0) → ksiazki/<id>.js
//   node docs/ksiazki/tekst.mjs <katalog z alice/ i oz/>
// Blok: 'akapit' (tylko <i> i <b>) · { v: [[wcięcie, 'wers'] | 0 (przerwa)] } · { f: 'i2', w, h, a: 'opis po polsku' }
import fs from 'node:fs';
const src = process.argv[2];
const META = {
  alice: { n: 12, title: 'Alice’s Adventures in Wonderland', pl: 'Alicja w Krainie Czarów', author: 'Lewis Carroll', year: 1865, lang: 'en-GB' },
  oz: { n: 24, title: 'The Wonderful Wizard of Oz', pl: 'Czarnoksiężnik z Krainy Oz', author: 'L. Frank Baum', year: 1900, lang: 'en-US' }
};
const ALT = JSON.parse(fs.readFileSync(new URL('./opisy-rysunkow.json', import.meta.url), 'utf8'));
// rzeczywiste wymiary plików t<N>.webp (rysunki przycięte do krawędzi)
const DIM = JSON.parse(fs.readFileSync(new URL('./rozmiary.json', import.meta.url), 'utf8'));
const clean = s => s.replace(/\u2060/g, '').replace(/<em>/g, '<i>').replace(/<\/em>/g, '</i>').replace(/<\/?(q|abbr|span)[^>]*>/g, '').replace(/<(i|b) [^>]*>/g, '<$1>').replace(/<br\/>/g, ' ').replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').trim();
for (const id of Object.keys(META)) {
  const m = META[id], ch = [];
  for (let i = 1; i <= m.n; i++) {
    let s = fs.readFileSync(`${src}/${id}/c${i}.xhtml`, 'utf8');
    const t = clean(/<p epub:type="title">([\s\S]*?)<\/p>/.exec(s)[1]);
    s = s.slice(s.indexOf('</hgroup>') + 9, s.indexOf('</section>'));
    const b = [], re = /<figure[\s\S]*?<\/figure>|<blockquote[\s\S]*?<\/blockquote>|<p[^>]*>[\s\S]*?<\/p>/g;
    for (const x of s.match(re)) {
      if (x.startsWith('<figure')) {
        const k = +/illustration-(\d+)/.exec(x)[1];
        b.push({ f: 't' + k, w: DIM['t' + k][0], h: DIM['t' + k][1], a: ALT[k] || '' });
      } else if (x.startsWith('<blockquote') && /<span/.test(x)) {
        const v = [];
        for (const st of x.match(/<p[^>]*>[\s\S]*?<\/p>/g)) {
          if (v.length) v.push(0);
          for (const l of st.match(/<span[^>]*>[\s\S]*?<\/span>/g) || []) v.push([+(/class="i(\d)"/.exec(l) || [0, 0])[1], clean(l)]);
        }
        b.push({ v });
      } else if (x.startsWith('<blockquote')) for (const p of x.match(/<p[^>]*>[\s\S]*?<\/p>/g)) b.push({ q: clean(p.replace(/^<p[^>]*>|<\/p>$/g, '')) });
      else b.push(clean(x.replace(/^<p[^>]*>|<\/p>$/g, '')));
    }
    ch.push({ t, b });
  }
  const o = { id, title: m.title, pl: m.pl, author: m.author, year: m.year, lang: m.lang, ch };
  const js = '// Tekst: domena publiczna (' + m.author + ', ' + m.year + '), wydanie cyfrowe Standard Ebooks (CC0). Plik z docs/ksiazki/tekst.mjs — nie poprawiaj ręcznie.\n(window.SF_KSIAZKI = window.SF_KSIAZKI || {}).' + id + ' = ' + JSON.stringify(o) + ';\n';
  fs.writeFileSync(`ksiazki/${id}.js`, js);
  const all = JSON.stringify(ch), tags = [...new Set(all.match(/<[^>]+>/g) || [])];
  console.log(id, ch.length, 'rozdz.', js.length, 'B', tags.join(' '), 'fig', (all.match(/"f":/g) || []).length, 'v', (all.match(/"v":/g) || []).length);
}
