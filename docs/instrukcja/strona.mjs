// ═══════════════════════════════════════════════════════════════
//  ❓ Instrukcja obsługi — /instrukcja
//  Treść: docs/instrukcja/NN-nazwa.md. Stronę składa  node gen-seo.mjs  (ten plik jest jego częścią).
//
//  Zapis w plikach .md:
//    # 🦉 Rozdział {id} [r]        rozdział; [u] [r] [n] = tylko dla ucznia / rodzica / nauczyciela (bez znaku: dla każdego)
//    ## Podtytuł {id}              nagłówek w rozdziale
//    ### 🃏 Fiszki {id} [n]        rozwijany opis, a pod nim:
//      = krótki opis               widoczny bez rozwijania
//      ? słowa kluczowe            tylko dla wyszukiwarki na stronie
//      @ mode:card act:Memory app:memory.html    co opisuje (do sprawdzania, czy niczego nie brakuje; spacje w nazwie → _)
//    akapit · 1. lista · - lista · > wskazówka · ! uwaga · :: 🖨️ Druk | tekst · | tabela |
//    **grubo** *ukośnie* <kbd>Esc</kbd> [tekst](/adres) [[id|tekst]] {promo|w czasie promocji|po promocji}
// ═══════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const NO = /Brainy|Steps Plus|Bugs Team|Macmillan|Oxford|Pearson|Nowa Era|Together|Repetytorium|korepetycj|rezerwacj|actomind|motywakcj|Teraz online|tylko (dla )?admin/i;   // tego w instrukcji nie piszemy (decyzja właściciela z 29.12.2026)
const plain = s => s.replace(/\{promo\|([^|]*)\|([^}]*)\}/g, '$1 $2').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/<\/?kbd>/g, '').replace(/[*_`]/g, '');
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');

export function manual({ ROOT, read, esc, date }) {
  const dir = 'docs/instrukcja', files = fs.readdirSync(path.join(ROOT, dir)).filter(f => /^\d\d-.*\.md$/.test(f)).sort();
  const err = [], ids = new Set(), links = [], keys = { mode: new Set(), act: new Set(), app: new Set() };
  let all = '';

  const inline = t => {
    t = esc(t).replace(/&lt;(\/?)kbd&gt;/g, '<$1kbd>');
    t = t.replace(/\{promo\|([^|]*)\|([^}]*)\}/g, '<span class="p-on">$1</span><span class="p-off">$2</span>');
    t = t.replace(/\[\[([^|\]]+)\|([^\]]+)\]\]/g, (m, id, x) => { links.push(id); return `<a href="#${id}">${x}</a>`; });
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
    return t.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  };
  const cells = l => l.replace(/\[\[([^|\]]+)\|/g, '[[$1¦').trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim().replace(/¦/g, '|'));

  /** wiersze treści → HTML */
  const blocks = lines => {
    const out = []; let i = 0;
    const run = re => { const r = []; while (i < lines.length && re.test(lines[i])) r.push(lines[i++]); return r; };
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      if (/^\d+\. /.test(l)) out.push('<ol>' + run(/^\d+\. /).map(x => `<li>${inline(x.replace(/^\d+\. /, ''))}</li>`).join('') + '</ol>');
      else if (/^- /.test(l)) out.push('<ul>' + run(/^- /).map(x => `<li>${inline(x.slice(2))}</li>`).join('') + '</ul>');
      else if (/^> /.test(l)) out.push(run(/^> /).map(x => `<p class="tip"><i aria-hidden="true">💡</i><span>${inline(x.slice(2))}</span></p>`).join(''));
      else if (/^! /.test(l)) out.push(run(/^! /).map(x => `<p class="tip w"><i aria-hidden="true">⚠️</i><span>${inline(x.slice(2))}</span></p>`).join(''));
      else if (/^:: /.test(l)) out.push('<dl class="inf">' + run(/^:: /).map(x => { const [a, ...b] = cells(x.slice(3)); return `<div><dt>${inline(a)}</dt><dd>${inline(b.join(' | '))}</dd></div>`; }).join('') + '</dl>');
      else if (/^\|/.test(l)) {
        const r = run(/^\|/).map(cells), head = r[1] && r[1].every(c => /^:?-+:?$/.test(c)) ? r.shift() : null; if (head) r.shift();
        const cols = (head || r[0]).length, avg = r.reduce((n, x) => n + plain(x[x.length - 1]).length, 0) / r.length;   // stk: na telefonie wiersze jeden pod drugim
        out.push(`<div class="tw"><table class="wt c${cols}${cols > 2 && avg > 18 ? ' stk' : ''}">${head ? `<thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${r.map(x => `<tr>${x.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else { out.push(`<p>${inline(l)}</p>`); i++; }
    }
    return out.join('\n');
  };
  const HEAD = /^(#{1,3}) (.+?) \{([a-z0-9-]+)\}(?: \[([urn ]+)\])?$/;
  const split = t => { const m = /^(\S+) (.+)$/.exec(t); return m && !/[\p{L}\d]/u.test(m[1]) ? [m[1], m[2]] : ['', t]; };

  const chapters = [];
  for (const f of files) {
    const src = read(dir + '/' + f).replace(/\r/g, ''); all += '\n' + src;
    let ch = null, cur = null;
    for (const [n, l] of src.split('\n').entries()) {
      const h = /^#{1,4} /.test(l) && HEAD.exec(l);
      if (/^#{1,4} /.test(l) && !h) { err.push(`${f}:${n + 1} — nagłówek bez {id}: ${l}`); continue; }
      if (h) {
        const [ic, t] = split(h[2]), o = { ic, t, id: h[3], r: (h[4] || '').replace(/ /g, ''), lines: [], file: f + ':' + (n + 1) };
        if (ids.has(o.id)) err.push(`${o.file} — drugi raz to samo id: ${o.id}`); ids.add(o.id);
        if (h[1] === '#') { ch = o; ch.items = []; chapters.push(ch); } else { o.card = h[1] === '###'; ch.items.push(o); }
        cur = o; continue;
      }
      if (!cur) { if (l.trim()) err.push(`${f}:${n + 1} — tekst przed nagłówkiem`); continue; }
      if (cur.card && /^= /.test(l)) cur.sub = l.slice(2);
      else if (cur.card && /^\? /.test(l)) cur.kw = l.slice(2);
      else if (cur.card && /^@ /.test(l)) { for (const m of l.slice(2).split(' ').filter(Boolean)) { const [k, ...v] = m.split(':'); if (!keys[k]) err.push(`${cur.file} — nieznany klucz ${m}`); else keys[k].add(v.join(':')); } }
      else cur.lines.push(l);
    }
  }
  for (const c of chapters) for (const o of c.items) if (o.card && (!o.sub || !o.lines.some(l => l.trim()))) err.push(`${o.file} — „${o.t}” nie ma krótkiego opisu albo treści`);
  const bad = all.split('\n').filter(l => NO.test(l)); if (bad.length) err.push('tego w instrukcji nie piszemy: ' + bad.join(' ¶ ').slice(0, 300));

  const card = o => `<details class="ik" id="${o.id}"${o.r ? ` data-r="${o.r}"` : ''} data-k="${esc(fold(plain(o.t + ' ' + (o.kw || ''))))}">
<summary><i aria-hidden="true">${o.ic || '•'}</i><span class="tt"><h3>${esc(o.t)}</h3><small>${inline(o.sub || '')}</small></span></summary>
<div class="bd">
${blocks(o.lines)}
</div></details>`;
  const body = chapters.map(c => `<section class="ch" id="${c.id}"${c.r ? ` data-r="${c.r}"` : ''}>
<div class="chh"><h2>${c.ic ? `<i aria-hidden="true">${c.ic}</i>` : ''}${esc(c.t)}</h2>${c.items.some(o => o.card) ? `<span class="no-print"><button type="button" class="mini" data-all>Rozwiń wszystko</button><button type="button" class="mini" data-pr aria-label="Drukuj rozdział: ${esc(c.t)}">🖨️ Drukuj</button></span>` : ''}</div>
${blocks(c.lines)}
${c.items.map(o => o.card ? card(o) : `<h3 class="sub" id="${o.id}">${esc((o.ic ? o.ic + ' ' : '') + o.t)}</h3>\n${blocks(o.lines)}`).join('\n')}
</section>`).join('\n');
  for (const id of new Set(links)) if (!ids.has(id)) err.push('link do nieistniejącego opisu: ' + id);
  for (const m of all.matchAll(/\]\((\/[^)#?\s]*)/g)) { const u = m[1].slice(1), v = read('vercel.json'); if (![u, u + '.html', u + '/index.html'].some(x => x && fs.existsSync(path.join(ROOT, x)) && fs.statSync(path.join(ROOT, x)).isFile()) && !v.includes(`"source": "/${u}"`)) err.push('link do nieistniejącej strony: /' + u); }

  // ── czy opisane jest wszystko, co widać w aplikacji ──
  const app = read('app.html'), need = [];
  const arr = (name, ctx) => { const i = app.indexOf('const ' + name + ' = ['), s = app.indexOf('[', i); let e = s; for (;;) { e = app.indexOf('\n];', e + 1); if (e < 0) throw new Error('strona.mjs: nie znajduję ' + name + ' w app.html'); try { return vm.runInNewContext('(' + app.slice(s, e + 2) + ')', ctx); } catch (x) { if (!(x instanceof Error) && x.name !== 'SyntaxError') throw x; if (x.name !== 'SyntaxError') throw x; } } };
  const fn = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : fn, apply: () => fn });
  const ctx = () => new Proxy({ SF_ALL: '', SF_NOT_EN: '' }, { has: () => true, get: (t, k) => k in t ? t[k] : k === Symbol.unscopables ? undefined : fn });
  const modes = new Set([...app.matchAll(/onclick="setMode\('(\w+)'\)/g)].map(m => m[1])), nm = s => s.replace(/[^\p{L}\d ,?–—-]/gu, ' ').replace(/\s+/g, ' ').trim().replace(/ /g, '_');
  const acts = arr('SF_ACTS', ctx()).flatMap(g => g.a.map(a => nm(a.n))), apps = arr('SF_APPS', ctx()).flatMap(g => g.a.filter(a => !(a[4] && a[4].admin)).map(a => a[0]));
  for (const m of modes) if (!keys.mode.has(m)) need.push('tryb nauki: ' + m);
  for (const m of keys.mode) if (!modes.has(m)) err.push('instrukcja opisuje tryb, którego nie ma w aplikacji: ' + m);
  const starts = (n, k) => n === nm(k.replace(/_/g, ' ')) || n.startsWith(nm(k.replace(/_/g, ' ')) + '_');
  for (const n of acts) if (![...keys.act].some(k => starts(n, k))) need.push('gra albo karta na ekranie podręcznika: ' + n.replace(/_/g, ' '));
  for (const k of keys.act) if (!acts.some(n => starts(n, k))) err.push('instrukcja opisuje kafelek, którego nie ma na ekranie podręcznika: ' + k);
  for (const a of apps) if (!keys.app.has(a)) need.push('gra w folderze: ' + a);
  const text = fold(plain(all));
  for (const s of read('teacher.html').split(/<section\b/).slice(1)) if (!/^[^>]*\badmin\b/.test(s)) for (const m of s.matchAll(/<b>([^<]+)<\/b>/g)) { const t = fold(m[1]).replace(/[^\p{L}\d ]/gu, ' ').replace(/\s+/g, ' ').trim(); if (t.length > 3 && !text.replace(/[^\p{L}\d ]/gu, ' ').replace(/\s+/g, ' ').includes(t)) need.push('kafelek w Panelu nauczyciela: ' + m[1]); }

  const toc = chapters.map(c => `<li${c.r ? ` data-r="${c.r}"` : ''}><a href="#${c.id}"><i aria-hidden="true">${c.ic}</i>${esc(c.t)}</a></li>`).join('');
  const cards = chapters.reduce((s, c) => s + c.items.filter(o => o.card).length, 0);
  return { err, need, cards, chapters: chapters.length, head: '<style>\n' + read(dir + '/strona.css').trim() + '\n</style>', tail: '<script>\n' + read(dir + '/strona.js').trim() + '\n</script>',
    body: `<p class="lead">Wszystko o Sowich Fiszkach: tryby nauki, gry, karty pracy, konto rodzica i nauczyciela. Znajdź to, czego szukasz, i kliknij, żeby rozwinąć opis.</p>
<p class="mut upd">Ostatnia aktualizacja: <time datetime="${date}">${new Date(date + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })}</time></p>
<div class="im-top no-print" id="top">
<label class="im-q"><span aria-hidden="true">🔎</span><input type="search" id="q" class="in" placeholder="Szukaj: wisielec, hasło, druk…" autocomplete="off" aria-label="Szukaj w instrukcji"></label>
<fieldset class="im-r"><legend>Pokaż instrukcję dla:</legend>${[['', '🦉', 'Wszystkich'], ['u', '🎒', 'Ucznia'], ['r', '👨‍👩‍👧', 'Rodzica'], ['n', '👩‍🏫', 'Nauczyciela']].map((r, i) => `<label><input type="radio" name="rola" value="${r[0]}"${i ? '' : ' checked'}><span><i aria-hidden="true">${r[1]}</i>${r[2]}</span></label>`).join('')}</fieldset>
<p class="im-s" id="qs" role="status" hidden></p>
</div>
<div class="im">
<details class="im-toc no-print" id="toc" open><summary>Spis treści</summary><nav aria-label="Spis treści"><ol>${toc}</ol></nav></details>
<div class="im-b" id="tresc">
${body}
<p class="im-0 cd" id="q0" hidden>Nie znalazłem takiego słowa. Spróbuj krócej, na przykład „hasł” zamiast „zapomniałem hasła”, albo <a href="/kontakt">napisz do nas</a>.</p>
</div>
</div>
<a href="#top" class="im-up no-print" aria-label="Wróć do spisu treści">↑ Spis treści</a>` };
}
