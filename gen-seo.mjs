// ═══════════════════════════════════════════════════════════════
//  🔎 Strony dla Google — generator
//  Uruchomienie (z katalogu głównego):   node gen-seo.mjs
//
//  Tworzy z danych aplikacji (data.js, slownik-*.js, egzaminy-data.js):
//    · /slowka, /slowka/klasa-4, /slowka/niemiecki/klasa-4, …      — listy słówek Klasa 1–8 w 6 językach i „od podstaw”
//    · /slownik/temat/<id>                                         — tematy ze słownika (tabela ze zdaniami)
//    · /egzaminy/temat, /egzaminy/temat/<slug>                     — gramatyka do E8 i matury: teoria i ćwiczenia
//    · /czasowniki-nieregularne, /generatory (lista TOOLS: gry otwarte dla Google — tytuł, opis i tekst na dole strony)
//    · /instrukcja — instrukcja obsługi z docs/instrukcja/*.md (zapis i sprawdzanie braków: docs/instrukcja/strona.mjs)
//    · sitemap.xml (cały plik; lastmod zmienia się tylko, gdy zmieniła się treść strony)
//  oraz wstawia wspólne menu i stopkę w stronach pisanych ręcznie (HAND — między znacznikami MENU i STOPKA).
//
//  Uruchom ponownie po zmianie słówek w data.js, teorii w egzaminy-data.js, tematów w slownik-emoji.js,
//  menu / stopki poniżej albo treści stron publicznych. Nic nie pobiera z sieci. Stron w slowka/, slownik/temat/,
//  egzaminy/temat/ i czasowniki-nieregularne/ nie poprawiaj ręcznie — skrypt je nadpisze.
//  Bez podręczników wydawnictw (access: 'school') i bez pełnych list z kursów Premium.
// ═══════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { manual } from './docs/instrukcja/strona.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), SITE = 'https://sowiefiszki.com';
const V = '2';   // ?v= przy site.css — podbij po zmianie site.css (sw.js trzyma pliki CSS w pamięci)
const TODAY = new Date().toLocaleDateString('sv-SE');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const quot = s => String(s).replace(/„([^”„"]*)"/g, '„$1”');
const cap = (n, a, b, c) => n + ' ' + (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

// ── wspólne części stron ──
const LEARN = [
  ['🧭', 'Test na start', '/test-na-start'], ['🎒', 'Słówka: klasa 1–8', '/slowka'], ['🔎', 'Słownik z wymową', '/slownik'], ['📖', 'Słowniczek obrazkowy', '/slownik-obrazkowy'], ['🔁', 'Czasowniki nieregularne', '/czasowniki-nieregularne'],
  ['🎓', 'Egzamin ósmoklasisty i matura', '/egzaminy'], ['🎯', 'E8 English — trener egzaminu', '/E8English'], ['🎲', 'Gry i generatory', '/generatory'], ['🎉', 'Quizy na święta', '/quizy-na-swieta'], ['🎬', 'Filmy', '/filmy'],
];
const MENU = `<header class="sn">
  <div class="sn-in">
    <a href="/home.html" class="sn-logo"><span aria-hidden="true">🦉</span> Sowie Fiszki</a>
    <nav class="sn-menu" id="snMenu" aria-label="Menu główne">
      <details class="sn-more"><summary>Nauka</summary>
        <div class="sn-drop">
${LEARN.map(l => `          <a href="${l[2]}"><i aria-hidden="true">${l[0]}</i>${l[1]}</a>`).join('\n')}
          <a href="/sklep.html" class="staff-only" hidden><i aria-hidden="true">🛒</i>Sklep</a>
        </div>
      </details>
      <a href="/dla-nauczyciela">Dla nauczyciela</a>
      <a href="/dla-rodzica">Dla rodzica</a>
      <a href="/home.html#cennik">Cennik</a>
      <a href="/instrukcja">Instrukcja</a>
      <a href="/faq">FAQ</a>
      <a href="/aktualnosci.html">Aktualności</a>
      <a href="/kontakt">Kontakt</a>
      <a href="/login" class="sn-login">Zaloguj się</a>
    </nav>
    <a href="/login#rejestracja" class="sn-cta"><span class="l"><span class="p-on">Premium za darmo do 31 stycznia</span><span class="p-off">30 dni za darmo</span></span><span class="s">Załóż konto</span></a>
    <button type="button" class="sn-burger" aria-controls="snMenu" aria-expanded="false" aria-label="Otwórz menu"><svg class="m" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg><svg class="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
  </div>
</header>`;
const FOOT = `<footer class="sf">
  <div class="sf-in">
    <div><span class="sf-h">Nauka</span><a href="/slowka">Słówka: klasa 1–8</a><a href="/slownik">Słownik</a><a href="/slownik-obrazkowy">Słowniczek obrazkowy</a><a href="/czasowniki-nieregularne">Czasowniki nieregularne</a></div>
    <div><span class="sf-h">Egzaminy i quizy</span><a href="/egzaminy">Egzaminy</a><a href="/egzaminy/temat">Gramatyka z ćwiczeniami</a><a href="/E8English">E8 English</a><a href="/quizy-na-swieta">Quizy na święta</a></div>
    <div><span class="sf-h">Dla kogo</span><a href="/dla-nauczyciela">Dla nauczyciela</a><a href="/dla-rodzica">Dla rodzica</a><a href="/home.html#cennik">Cennik</a><a href="/filmy">Filmy</a><a href="/sklep.html" class="staff-only" hidden>Sklep</a></div>
    <div><span class="sf-h">Sowie Fiszki</span><a href="/o-nas">O nas</a><a href="/kontakt">Kontakt</a><a href="/faq">FAQ</a><a href="/instrukcja">Instrukcja obsługi</a><a href="/aktualnosci.html">Aktualności</a></div>
  </div>
  <div class="sf-b">
    <p><a href="/regulamin">Regulamin</a> · <a href="/polityka">Polityka prywatności</a> · <a href="/home.html#disclaimer">Informacja prawna</a></p>
    <p>Sowie Fiszki są niezależną platformą edukacyjną i nie są powiązane z wydawnictwami podręczników. Nazwy podręczników są znakami towarowymi ich właścicieli i służą tylko do wskazania programu nauczania.</p>
    <p>© 2026 Sowie Fiszki · Daniel Ostrowski</p>
  </div>
</footer>`;
const FONTS = '/fonts/nunito_playfair-display.css';
const MARK = '<!-- Strona z generatora gen-seo.mjs — nie poprawiaj ręcznie -->';

const OUT = new Map(), URLS = [];   // plik → treść; adresy do mapy strony
const ld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>';
/** p: { url, title, desc, h1, crumbs: [[nazwa, adres]…], body, ld?, og?, wide?, pri?, head?, tail? } */
function page(p) {
  const file = p.url.slice(1) + '/index.html', crumbs = [['Strona główna', '/home.html'], ...p.crumbs, [p.h1Short || p.h1, p.url]], og = SITE + '/' + (p.og || 'og-image.png');
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: SITE + c[1] })) };
  if (OUT.has(file)) throw new Error('dwa razy ten sam adres: ' + p.url);
  OUT.set(file, `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#1a1040">
<link rel="canonical" href="${SITE + p.url}">
<meta property="og:title" content="${esc(p.title.replace(/ · Sowie Fiszki$/, ''))}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE + p.url}">
<meta property="og:image" content="${og}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="pl_PL">
<meta property="og:site_name" content="Sowie Fiszki">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/svg+xml" href="/icon.svg">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.json">
<link href="${FONTS}" rel="stylesheet">
<link rel="stylesheet" href="/site.css?v=${V}">
<script src="/site.js"></script>
${ld(bc)}${(p.ld || []).map(x => '\n' + ld(x)).join('')}${p.head ? '\n' + p.head : ''}
</head>
<body class="sp">
${MARK}
${MENU}
<main class="sp-w${p.wide ? ' wide' : ''}">
<nav aria-label="Jesteś tutaj"><ol class="bc">${crumbs.slice(0, -1).map(c => `<li><a href="${c[1]}">${esc(c[0])}</a></li>`).join('')}<li aria-current="page">${esc(crumbs[crumbs.length - 1][0])}</li></ol></nav>
<h1>${esc(p.h1).replace(/(\d)–(\d)/g, '$1&#8288;–&#8288;$2')}</h1>
${p.body}
</main>
${FOOT}
<script src="/consent.js" defer></script>${p.tail ? '\n' + p.tail : ''}
</body>
</html>
`);
  URLS.push({ url: p.url, file, freq: 'monthly', pri: p.pri || '0.6' });
}

// ── dane ──
const ctx = { console, window: {}, localStorage: { getItem() { return null; }, setItem() {} } }; vm.createContext(ctx);
const { BOOKS, bookDefaultAccess, SF_LANGS } = vm.runInContext(read('data.js') + '\n' + read('data-wyd.js') + '\n;({ BOOKS, bookDefaultAccess, SF_LANGS })', ctx, { filename: 'data.js' });
const require = createRequire(import.meta.url); require('./slownik-emoji.js');
const EMO = globalThis.SF_DICT_EMOJI, SfDict = require('./slownik-core.js');
const ew = {}, ectx = vm.createContext({ window: ew, console });
for (const f of ['egzaminy-data.js', 'egzaminy-cwiczenia.js']) vm.runInContext(read(f), ectx, { filename: f });
const EX = ew.EGZ_DATA;

const LANGS = ['en', 'de', 'fr', 'es', 'it', 'ru'];
const SLUG = { en: '', de: 'niemiecki', fr: 'francuski', es: 'hiszpanski', it: 'wloski', ru: 'rosyjski' }, SUF = { en: '', de: 'De', fr: 'Fr', es: 'Es', it: 'It', ru: 'Ru' };
const stem = l => SF_LANGS[l][2], bcp = l => SF_LANGS[l][3], po = l => 'po ' + stem(l) + 'u', gen = l => stem(l) + 'iego', plur = l => stem(l) + 'ie';
const isGuest = b => b && bookDefaultAccess(b).guest === true;
const parts = w => { const r = w.slice(2); let em = ''; if (r.length && r[0] && !/\p{L}/u.test(r[0])) em = r.shift(); else if (r.length && !r[0]) r.shift(); return { pl: w[0], x: w[1], em, sp: r[0] || '', sx: r[1] || '' }; };
const guestNote = '<p class="mut">Bez konta postęp się nie zapisuje. Z darmowym kontem zapisze się Twoja nauka i dojdą gry.</p>';

const HEADS = SfDict.build(BOOKS, { lang: 'en', emoji: EMO, skip: b => b.adminOnly }).G;   // hasła słownika — do linków ze słówek
const wordUrl = (l, key) => /^[\p{L}\p{N}][\p{L}\p{N}' -]*$/u.test(key) && !Object.values(SLUG).includes(key) && key !== 'temat' ? '/slownik' + (l === 'en' ? '' : '/' + l) + '/' + encodeURIComponent(key.replace(/ /g, '_')) : '';
const table = (l, rows) => `<div class="tw"><table class="wt sl" data-l="${bcp(l)}"><thead><tr><th class="e" scope="col"><span aria-hidden="true">🖼️</span></th><th scope="col">${esc(po(l)[0].toUpperCase() + po(l).slice(1))}</th><th scope="col">Po polsku</th><th scope="col">Przykładowe zdanie</th></tr></thead><tbody>
${rows.map(r => `<tr><td class="e" aria-hidden="true">${r.em || ''}</td><td class="f" lang="${l}">${r.href ? `<a href="${r.href}">${esc(r.x)}</a>` : esc(r.x)}</td><td class="p">${esc(r.pl)}</td><td class="z">${r.sx ? `<span lang="${l}">${esc(r.sx)}</span>${r.sp ? `<small>${esc(r.sp)}</small>` : ''}` : ''}</td></tr>`).join('\n')}
</tbody></table></div>`;

// ── 1. Listy słówek: Klasa 1–8 i „od podstaw” ──
const lists = [];
for (const l of LANGS) {
  for (let k = 1; k <= 8; k++) lists.push({ l, id: 'klasa' + k + SUF[l], k, kind: 'k', url: '/slowka' + (l === 'en' ? '' : '/' + SLUG[l]) + '/klasa-' + k });
  if (l !== 'en') for (let k = 1; k <= 4; k++) lists.push({ l, id: 'start' + SUF[l] + k, k, kind: 's', url: '/slowka/' + SLUG[l] + '/od-podstaw-' + k });
}
for (const L of lists) { const b = BOOKS[L.id]; if (!isGuest(b)) throw new Error('podręcznik nie jest ogólnodostępny: ' + L.id); L.b = b; L.n = Object.values(b.units).reduce((s, u) => s + u.words.length, 0); L.short = L.kind === 'k' ? 'Klasa ' + L.k : 'Od podstaw ' + L.k; }
const flag = l => `<span class="fl fl-${l}" aria-hidden="true"></span>`;
const chips = (arr, cur) => `<ul class="toc">${arr.map(a => `<li><a href="${a.url}"${a === cur ? ' aria-current="page"' : ''}>${a.fl ? flag(a.l) : ''}${esc(a.t || a.short)}</a></li>`).join('')}</ul>`;

// opis do 160 znaków: tyle nazw rozdziałów, ile się zmieści
const fit = (names, f) => { let i = 7; while (i > 1 && f(names.slice(0, i).join(', ')).length > 160) i--; return f(names.slice(0, i).join(', ')); };
for (const L of lists) {
  const { l, b, k, n } = L, units = Object.entries(b.units), known = new Set();
  const h1 = L.kind === 'k' ? `Słówka z ${gen(l)} — klasa ${k}` : `${SF_LANGS[l][0]} od podstaw — słówka, część ${k}`;
  const names = units.map(([, u]) => u.name.toLowerCase());
  const body = [`<p class="lead">${esc(b.description).replace(/\n/g, '<br>')}</p>`,
    `<p>${cap(units.length, 'rozdział', 'rozdziały', 'rozdziałów')}, ${cap(n, 'słówko', 'słówka', 'słówek')}. Przy każdym jest tłumaczenie i krótkie zdanie, które pokazuje, jak go użyć.${l === 'en' ? ' Kliknij słówko, żeby zobaczyć je w słowniku.' : ''}</p>`,
    `<div class="bts no-print"><a class="bt gr" data-gosc href="/app?gosc=1#/book/${L.id}">▶ Ucz się tych słówek bez konta</a><button type="button" class="bt" data-print>🖨️ Drukuj listę</button></div>`, `<div class="no-print">${guestNote}</div>`,
    `<ul class="toc" aria-label="Rozdziały">${units.map(([, u], i) => `<li><a href="#r${i + 1}">${u.icon || ''} ${esc(u.name)}</a></li>`).join('')}</ul>`];
  units.forEach(([key, u], i) => {
    body.push(`<div class="hd" id="r${i + 1}"><h2>${u.icon || ''} ${esc(u.name)}</h2><a class="bt" data-gosc href="/app?gosc=1#/book/${L.id}/${key}" aria-label="Ucz się rozdziału ${esc(u.name)}">▶ Ucz się</a></div>`,
      table(l, u.words.map(w => { const p = parts(w); let href = ''; if (l === 'en') { const g = SfDict.low(w[1]); if (!known.has(g) && HEADS.has(g)) href = wordUrl('en', g); known.add(g); } return { ...p, href }; })));
  });
  body.push(`<section class="rel"><h2>Inne listy słówek</h2><h3>${esc(SF_LANGS[l][0])}</h3>${chips(lists.filter(x => x.l === l), L)}<h3>${L.kind === 'k' ? 'Klasa ' + k : 'Część ' + k} w innych językach</h3>${chips(lists.filter(x => x.kind === L.kind && x.k === k && x.l !== l).map(x => ({ ...x, fl: 1, t: SF_LANGS[x.l][0] })))}</section>`);
  page({ url: L.url, h1, h1Short: L.short, title: L.kind === 'k' ? `${h1} (${n} ze zdaniami) · Sowie Fiszki` : `${h1} · Sowie Fiszki`, wide: 1, pri: l === 'en' ? '0.8' : '0.6',
    desc: fit(names, t => `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'słówka' : 'słówek'} ${po(l)} z tłumaczeniem i zdaniami: ${t}… Ucz się bez konta albo wydrukuj listę.`),
    crumbs: [['Słówka', '/slowka'], ...(l === 'en' ? [] : [[SF_LANGS[l][0], '/slowka/' + SLUG[l]]])], body: body.join('\n'),
    ld: [{ '@context': 'https://schema.org', '@type': 'LearningResource', name: h1, url: SITE + L.url, inLanguage: ['pl', l], learningResourceType: 'Lista słówek', educationalLevel: L.kind === 'k' ? 'Szkoła podstawowa, klasa ' + k : 'Od podstaw', isAccessibleForFree: true, teaches: 'Słownictwo — język ' + stem(l) + 'i', provider: { '@type': 'Organization', name: 'Sowie Fiszki', url: SITE + '/' } }] });
}
const tiles = arr => `<div class="gr3">${arr.map(x => { const u = Object.values(x.b.units); return `<a class="tl" href="${x.url}"><i aria-hidden="true">${x.kind === 'k' ? x.k + '.' : x.k}</i><span>${esc(x.kind === 'k' ? 'Klasa ' + x.k : 'Część ' + x.k)}<small>${cap(x.n, 'słówko', 'słówka', 'słówek')}: ${esc(u.slice(0, 3).map(y => y.name.toLowerCase()).join(', '))}…</small></span></a>`; }).join('')}</div>`;
for (const l of LANGS.slice(1)) {
  const K = lists.filter(x => x.l === l && x.kind === 'k'), S = lists.filter(x => x.l === l && x.kind === 's'), sum = K.reduce((s, x) => s + x.n, 0), N = SF_LANGS[l][0];
  page({ url: '/slowka/' + SLUG[l], h1: `Słówka z ${gen(l)}`, h1Short: N, title: `Słówka z ${gen(l)}: klasa 1–8 i od podstaw · Sowie Fiszki`, pri: '0.7', wide: 1,
    desc: `Darmowe listy słówek ${po(l)} z tłumaczeniem i zdaniami: klasa 1–8 szkoły podstawowej i kurs od podstaw dla liceum i technikum. Nauka online bez konta.`, crumbs: [['Słówka', '/slowka']],
    body: `<p class="lead">${sum} słówek dla klas 1–8 i cztery części kursu od podstaw. Każde słówko ma tłumaczenie i przykładowe zdanie.</p>
<div class="bts"><a class="bt gr" data-gosc href="/app?gosc=1#/book/${K[0].id}">▶ Zacznij od klasy 1 — bez konta</a></div>
<h2>Szkoła podstawowa</h2>${tiles(K)}
<h2>${esc(N)} od podstaw (liceum, technikum, dorośli)</h2><p>Te same najpotrzebniejsze słówka ułożone dla osób, które dopiero zaczynają naukę języka.</p>${tiles(S)}
<h2>Inne języki</h2>${chips(LANGS.filter(x => x !== l).map(x => ({ l: x, fl: 1, t: SF_LANGS[x][0], url: x === 'en' ? '/slowka' : '/slowka/' + SLUG[x] })))}` });
}
page({ url: '/slowka', h1: 'Słówka dla klas 1–8 w sześciu językach', h1Short: 'Słówka', title: 'Słówka dla klas 1–8: angielski, niemiecki i inne · Sowie Fiszki', pri: '0.9', wide: 1,
  desc: 'Darmowe listy słówek dla klas 1–8 z tłumaczeniem i zdaniami: angielski, niemiecki, francuski, hiszpański, włoski i rosyjski. Nauka online bez konta, wydruk.', crumbs: [],
  body: `<p class="lead">Wybierz język i klasę. Na każdej liście jest 8 tematów, tłumaczenia i krótkie zdania. Możesz ją wydrukować albo od razu uczyć się z fiszkami — także bez konta.</p>
<h2>${flag('en')} Angielski</h2>${tiles(lists.filter(x => x.l === 'en'))}
${LANGS.slice(1).map(l => `<h2>${flag(l)} ${esc(SF_LANGS[l][0])}</h2>${chips([...lists.filter(x => x.l === l)])}`).join('\n')}
<h2>Przyda się też</h2><div class="gr3"><a class="tl" href="/czasowniki-nieregularne"><i aria-hidden="true">🔁</i><span>Czasowniki nieregularne<small>Tabela trzech form ze zdaniami</small></span></a><a class="tl" href="/slownik"><i aria-hidden="true">🔎</i><span>Słownik<small>Obrazki, wymowa i zdania</small></span></a><a class="tl" href="/egzaminy/temat"><i aria-hidden="true">🎓</i><span>Gramatyka z ćwiczeniami<small>Egzamin ósmoklasisty i matura</small></span></a></div>` });

// ── 2. Tematy ze słownika ──
const sent = new Map();   // słowo → [zdanie, tłumaczenie] tylko z własnych list (bez podręczników wydawnictw)
for (const pass of [1, 2, 3]) for (const id in BOOKS) {
  const b = BOOKS[id], a = bookDefaultAccess(b), p = a.guest ? 1 : b.access === 'login' ? 2 : 3;
  if (b.language !== 'en' || b.access === 'school' || b.adminOnly || b.phrases || p !== pass) continue;
  for (const u of Object.values(b.units)) for (const w of u.words) { const q = parts(w), k = q.x.toLowerCase(); if (!q.sx || !q.sp) continue; if (!sent.has(k)) sent.set(k, []); sent.get(k).push(q); }
}
const sentFor = (x, tr) => { const a = sent.get(x.toLowerCase()); if (!a) return null; const t = tr.toLowerCase().split(/[,;/] ?/); return a.find(q => t.includes(q.pl.toLowerCase())) || a.find(q => t.some(y => q.pl.toLowerCase().includes(y))) || null; };
const dict = SfDict.engine(BOOKS, { emoji: EMO, guest: true }), TOP = EMO.topics.map(t => dict.topic('en', t[0]));
for (const t of TOP) {
  const rows = t.words.map(w => { const q = sentFor(w.head, w.tr); return { em: w.em, x: w.head, pl: w.tr, href: wordUrl('en', w.key), sx: q && q.sx, sp: q && q.sp }; }), n = rows.length;
  const h1 = `${t.name} po angielsku`, url = '/slownik/temat/' + t.id;
  page({ url, h1, h1Short: t.name, title: `${h1} — ${cap(n, 'słówko', 'słówka', 'słówek')} · Sowie Fiszki`, og: 'og-slownik-ang.png', wide: 1, pri: '0.7',
    desc: fit(rows.map(r => `${r.x} (${r.pl.split(', ')[0]})`), s => `${t.name} po angielsku z tłumaczeniem, obrazkami i zdaniami: ${s}…`), crumbs: [['Słownik', '/slownik']],
    body: `<p class="lead">${cap(n, 'słówko', 'słówka', 'słówek')} na temat „${esc(t.name.toLowerCase())}” z tłumaczeniem i przykładowymi zdaniami. Kliknij słówko, żeby otworzyć je w słowniku: usłyszysz wymowę i zobaczysz powiązane słowa.</p>
<div class="bts no-print"><a class="bt gr" href="${url}/karty">🃏 Karty i quiz z tego tematu</a><button type="button" class="bt" data-print>🖨️ Drukuj listę</button></div>
${table('en', rows)}
<section class="rel"><h2>Inne tematy</h2>${chips(TOP.map(x => ({ url: '/slownik/temat/' + x.id, t: x.icon + ' ' + x.name, id: x.id })).filter(x => x.id !== t.id))}
<h2>Ucz się dalej</h2><div class="gr3"><a class="tl" href="/slowka"><i aria-hidden="true">🎒</i><span>Słówka dla klas 1&#8288;–&#8288;8<small>Listy ze zdaniami, 6 języków</small></span></a><a class="tl" href="/slownik"><i aria-hidden="true">🔎</i><span>Słownik<small>Sprawdź dowolne słowo</small></span></a></div></section>`,
    ld: [{ '@context': 'https://schema.org', '@type': 'LearningResource', name: h1, url: SITE + url, inLanguage: ['pl', 'en'], learningResourceType: 'Lista słówek', isAccessibleForFree: true, provider: { '@type': 'Organization', name: 'Sowie Fiszki', url: SITE + '/' } }] });
}

// ── 3. Gramatyka do egzaminów ──
// [adres, nazwa (h1), tytuł w Google, opis, [klucze teorii w egzaminy-data.js]] — krótkie zagadnienia są połączone w jedną stronę
const G = [
  ['Czasy', [
    ['present-simple', 'Present Simple', 'Present Simple — budowa, użycie i ćwiczenia', 'Kiedy używać czasu Present Simple, jak tworzyć pytania i przeczenia, co z końcówką -s. Przykłady po polsku i ćwiczenia z odpowiedziami.', ['present-simple']],
    ['present-continuous', 'Present Continuous', 'Present Continuous — budowa, użycie i ćwiczenia', 'Czas Present Continuous: am / is / are + czasownik z -ing. Kiedy go używać, przykłady z tłumaczeniem i ćwiczenia z odpowiedziami.', ['present-continuous']],
    ['present-perfect', 'Present Perfect', 'Present Perfect — kiedy używać, przykłady i ćwiczenia', 'Czas Present Perfect: have / has + trzecia forma czasownika. Kiedy go używać, określenia czasu, przykłady i ćwiczenia z odpowiedziami.', ['present-perfect']],
    ['present-perfect-continuous', 'Present Perfect Continuous', 'Present Perfect Continuous — budowa i ćwiczenia', 'Czas Present Perfect Continuous: have / has been + -ing. Kiedy go używać i czym różni się od Present Perfect. Przykłady i ćwiczenia.', ['present-perfect-continuous']],
    ['past-simple', 'Past Simple', 'Past Simple — budowa, użycie i ćwiczenia', 'Czas Past Simple: czasowniki regularne i nieregularne, pytania z did, przeczenia. Przykłady z tłumaczeniem i ćwiczenia z odpowiedziami.', ['past-simple']],
    ['past-continuous', 'Past Continuous', 'Past Continuous — budowa, użycie i ćwiczenia', 'Czas Past Continuous: was / were + -ing. Kiedy go używać i jak łączyć z Past Simple. Przykłady z tłumaczeniem i ćwiczenia.', ['past-continuous']],
    ['past-perfect', 'Past Perfect i Past Perfect Continuous', 'Past Perfect — budowa, użycie i ćwiczenia', 'Czasy zaprzeszłe Past Perfect i Past Perfect Continuous: had + trzecia forma, had been + -ing. Przykłady i ćwiczenia z odpowiedziami.', ['past-perfect', 'past-perfect-continuous']],
    ['future-simple', 'Future Simple (will)', 'Future Simple (will) — użycie i ćwiczenia', 'Czas Future Simple: will + bezokolicznik. Decyzje, obietnice i przewidywania. Przykłady z tłumaczeniem i ćwiczenia z odpowiedziami.', ['future-simple']],
    ['be-going-to', 'Konstrukcja „be going to”', 'Be going to — plany i przewidywania, ćwiczenia', 'Be going to po angielsku: jak mówić o planach i przewidywaniach, pytania i przeczenia. Przykłady i ćwiczenia z odpowiedziami.', ['be-going-to']],
    ['future-continuous-i-future-perfect', 'Future Continuous i Future Perfect', 'Future Continuous i Future Perfect — użycie, ćwiczenia', 'Future Continuous, Future Perfect i Future Perfect Continuous: budowa, użycie, przykłady z tłumaczeniem i ćwiczenia z odpowiedziami.', ['future-continuous', 'future-perfect', 'future-perfect-continuous']],
  ]],
  ['Czasownik', [
    ['have-got', 'Have got i have', 'Have got i have — budowa zdań i ćwiczenia', 'Jak powiedzieć „mieć” po angielsku: have got, has got, have i has. Pytania, przeczenia, przykłady z tłumaczeniem i ćwiczenia.', ['have-got']],
    ['czasowniki-posilkowe', 'Czasowniki posiłkowe: be, do, have', 'Czasowniki posiłkowe be, do, have — ćwiczenia', 'Czasowniki posiłkowe w angielskim: be, do i have w pytaniach, przeczeniach i czasach. Przykłady i ćwiczenia z odpowiedziami.', ['aux']],
    ['can-could-be-able-to', 'Can, could i be able to', 'Can, could, be able to — różnice i ćwiczenia', 'Can, could i be able to: umiejętności, prośby i pozwolenia po angielsku. Różnice, przykłady z tłumaczeniem i ćwiczenia.', ['can', 'could', 'be-able-to']],
    ['must-have-to-need', 'Must, have to i need', 'Must, have to, need — różnice i ćwiczenia', 'Must czy have to? Obowiązek, zakaz (mustn’t) i brak konieczności (don’t have to, needn’t). Przykłady i ćwiczenia z odpowiedziami.', ['must', 'have-to', 'need-m']],
    ['should-shall', 'Should, ought to i shall', 'Should, ought to, shall — rady i propozycje', 'Jak dawać rady i składać propozycje po angielsku: should, ought to i shall. Przykłady z tłumaczeniem i ćwiczenia z odpowiedziami.', ['should', 'shall']],
    ['may-might', 'May i might', 'May i might — przypuszczenia, ćwiczenia', 'May i might po angielsku: przypuszczenia i pozwolenie. Różnice między may i might, przykłady z tłumaczeniem i ćwiczenia.', ['may', 'might']],
    ['will-would-would-like-to', 'Will, would i would like to', 'Will, would, would like to — użycie i ćwiczenia', 'Will, would i would like to: decyzje, prośby i grzeczne „chciałbym”, „chciałabym”. Przykłady z tłumaczeniem i ćwiczenia.', ['will-m', 'would-m', 'would-like-to']],
    ['used-to', 'Used to', 'Used to — dawne zwyczaje, przykłady i ćwiczenia', 'Used to po angielsku: jak mówić o dawnych zwyczajach i stanach. Pytania, przeczenia, przykłady z tłumaczeniem i ćwiczenia.', ['used-to']],
    ['perfect-modals', 'Perfect modals: must have done', 'Perfect modals (must have done) — ćwiczenia', 'Must have done, can’t have done, should have done: przypuszczenia i żal o przeszłości. Przykłady i ćwiczenia do matury rozszerzonej.', ['perfect-modal']],
    ['czasowniki-regularne-i-nieregularne', 'Czasowniki regularne i nieregularne', 'Czasowniki regularne i nieregularne — zasady', 'Jak tworzyć formy przeszłe czasowników: końcówka -ed i czasowniki nieregularne. Zasady, przykłady i ćwiczenia z odpowiedziami.', ['reg-irreg', 'participles']],
    ['bezokolicznik-i-gerund', 'Bezokolicznik i gerund (-ing)', 'Gerund czy infinitive? Zasady i ćwiczenia', 'Kiedy to + bezokolicznik, a kiedy forma z -ing: want to do, enjoy doing. Listy czasowników, przykłady i ćwiczenia z odpowiedziami.', ['infinitive', 'gerund', 'inf-constr']],
    ['tryb-rozkazujacy', 'Tryb rozkazujący', 'Tryb rozkazujący po angielsku — ćwiczenia', 'Polecenia, zakazy i propozycje po angielsku: Open the door, Don’t run, Let’s go. Zasady, przykłady i ćwiczenia z odpowiedziami.', ['imperative']],
    ['state-verbs', 'Czasowniki wyrażające stany (state verbs)', 'State verbs — lista, zasady i ćwiczenia', 'State verbs: know, like, want… Dlaczego nie używamy ich w czasach Continuous? Lista, przykłady z tłumaczeniem i ćwiczenia.', ['state']],
    ['phrasal-verbs', 'Czasowniki złożone (phrasal verbs)', 'Phrasal verbs — najważniejsze czasowniki złożone', 'Phrasal verbs do egzaminu: get up, look for, break down i inne. Znaczenia po polsku, przykłady i ćwiczenia z odpowiedziami.', ['phrasal']],
  ]],
  ['Rzeczownik i przedimek', [
    ['some-any-much-many', 'Some, any, much, many', 'Some, any, much, many — rzeczowniki policzalne', 'Rzeczowniki policzalne i niepoliczalne oraz some, any, much, many, a few i a little. Zasady, przykłady i ćwiczenia z odpowiedziami.', ['countable', 'pron-indef']],
    ['liczba-mnoga', 'Liczba mnoga rzeczowników', 'Liczba mnoga po angielsku — zasady i wyjątki', 'Liczba mnoga rzeczowników po angielsku: -s, -es, -ies i nieregularne (women, children). Wyjątki, przykłady i ćwiczenia.', ['plural-nouns', 'sing-plural-only', 'plural-adv']],
    ['forma-dzierzawcza', 'Forma dzierżawcza (’s)', 'Forma dzierżawcza ’s — zasady i ćwiczenia', 'Czyj to pies? Forma dzierżawcza po angielsku: Tom’s dog, my parents’ car, the end of the film. Zasady, przykłady i ćwiczenia.', ['possessive', 'gender']],
    ['rzeczowniki-zlozone', 'Rzeczowniki złożone', 'Rzeczowniki złożone po angielsku — ćwiczenia', 'Rzeczowniki złożone (compound nouns): bus stop, toothbrush, swimming pool. Pisownia, przykłady z tłumaczeniem i ćwiczenia.', ['compound-nouns']],
    ['przedimki-a-an-the', 'Przedimki a, an, the i brak przedimka', 'Przedimki a, an, the — zasady i ćwiczenia', 'Kiedy a, kiedy an, kiedy the, a kiedy nic? Przedimki po angielsku: proste zasady, przykłady z tłumaczeniem i ćwiczenia.', ['article-a', 'article-the', 'article-zero']],
  ]],
  ['Przymiotnik i przysłówek', [
    ['stopniowanie', 'Stopniowanie przymiotników i przysłówków', 'Stopniowanie przymiotników i przysłówków — ćwiczenia', 'Big, bigger, the biggest: stopniowanie przymiotników i przysłówków po angielsku, porównania as… as i than. Zasady i ćwiczenia.', ['adj-comp', 'adv-comp', 'compare-cl', 'comp-correl']],
    ['too-enough-so-such', 'Too, enough, so, such i how, what', 'Too, enough, so, such — różnice i ćwiczenia', 'Too i enough, so i such, How…! i What…! po angielsku. Różnice, szyk wyrazów, przykłady z tłumaczeniem i ćwiczenia.', ['too-enough', 'so-such', 'excl', 'degree-cl', 'result-cl']],
    ['przymiotniki-i-przyslowki', 'Przymiotniki i przysłówki w zdaniu', 'Przymiotniki i przysłówki w zdaniu — ćwiczenia', 'Miejsce przysłówka w zdaniu, hard i hardly, the rich, It smells great. Zasady, przykłady z tłumaczeniem i ćwiczenia.', ['adv-place', 'adv-forms', 'adj-noun', 'adj-percep']],
  ]],
  ['Zaimek i liczebnik', [
    ['zaimki', 'Zaimki po angielsku', 'Zaimki po angielsku — tabela i ćwiczenia', 'Zaimki osobowe, dzierżawcze, zwrotne, wskazujące i pytające po angielsku: I, my, mine, myself, this, who. Przykłady i ćwiczenia.', ['pron-subj', 'adj-poss', 'pron-poss', 'pron-refl', 'pron-dem', 'pron-int', 'pron-recip', 'pron-imp', 'pron-one']],
    ['who-which-that', 'Who, which, that — zdania względne', 'Who, which, that — zdania względne, ćwiczenia', 'Zaimki względne who, which, that, whose i where oraz zdania przydawkowe. Kiedy można je opuścić? Przykłady i ćwiczenia.', ['pron-rel', 'rel']],
    ['liczebniki', 'Liczebniki po angielsku', 'Liczebniki po angielsku: główne i porządkowe', 'Liczebniki główne i porządkowe, ułamki zwykłe i dziesiętne po angielsku. Jak je pisać i czytać, przykłady i ćwiczenia.', ['num-card', 'num-ord', 'num-frac', 'num-dec']],
  ]],
  ['Przyimek i spójnik', [
    ['przyimki-in-on-at', 'Przyimki: in, on, at i inne', 'Przyimki in, on, at — miejsce i czas, ćwiczenia', 'Przyimki miejsca, czasu i sposobu po angielsku: in, on, at, to, by, with. Przyimki po czasownikach. Przykłady i ćwiczenia.', ['prep-place', 'prep-time', 'prep-manner', 'prep-verbs']],
    ['spojniki', 'Spójniki i zdania złożone', 'Spójniki po angielsku: and, but, because… ćwiczenia', 'Spójniki po angielsku: and, but, or, so, because, if. Jak łączyć zdania, przykłady z tłumaczeniem i ćwiczenia z odpowiedziami.', ['conj', 'coord']],
    ['zdania-okolicznikowe', 'Because, although, so that, when', 'Because, although, so that, when — ćwiczenia', 'Zdania celu, czasu, miejsca, przyczyny, sposobu i przyzwolenia po angielsku: so that, when, because, although. Przykłady i ćwiczenia.', ['purpose', 'time-cl', 'place-cl', 'cause-cl', 'concession-cl', 'manner-cl']],
  ]],
  ['Budowa zdania', [
    ['budowa-zdania', 'Budowa zdania po angielsku', 'Budowa zdania po angielsku — pytania i przeczenia', 'Szyk zdania w angielskim: zdania twierdzące, przeczące i pytające, dwa dopełnienia. Przykłady z tłumaczeniem i ćwiczenia.', ['sentences', 'two-obj']],
    ['there-is-there-are', 'There is, there are i it is', 'There is, there are — zasady i ćwiczenia', 'There is czy there are? Jak powiedzieć, że coś gdzieś jest, i kiedy użyć it. Pytania, przeczenia, przykłady i ćwiczenia.', ['there-subj', 'it-subj']],
    ['question-tags-i-pytania-posrednie', 'Question tags i pytania pośrednie', 'Question tags i pytania pośrednie — ćwiczenia', 'Isn’t it? Don’t you? Question tags, krótkie dopowiedzenia i grzeczne pytania pośrednie. Zasady, przykłady i ćwiczenia.', ['tags', 'indirect-q']],
    ['strona-bierna', 'Strona bierna', 'Strona bierna po angielsku — zasady i ćwiczenia', 'Strona bierna (passive voice): be + trzecia forma czasownika w różnych czasach. Przykłady z tłumaczeniem i ćwiczenia.', ['passive', 'passive-adv']],
    ['mowa-zalezna', 'Mowa zależna', 'Mowa zależna (reported speech) — ćwiczenia', 'Mowa zależna po angielsku: She said that…, He asked if… Jak cofać czasy i zmieniać określenia. Przykłady i ćwiczenia.', ['reported']],
    ['okresy-warunkowe', 'Okresy warunkowe i wish', 'Okresy warunkowe 0, 1, 2, 3 — zasady i ćwiczenia', 'Zdania warunkowe z if: 0, 1, 2, 3 i mieszane, a także I wish. Tabela budowy, przykłady z tłumaczeniem i ćwiczenia.', ['cond', 'mixed-cond', 'inv-cond', 'wish']],
    ['have-something-done', 'Have something done', 'Have something done — użycie i ćwiczenia', 'Have / get something done: jak powiedzieć, że ktoś robi coś dla Ciebie. Oraz have sb do i get sb to do. Przykłady i ćwiczenia.', ['causative', 'causative2']],
    ['zdania-podrzedne', 'Zdania podrzędne z that i what', 'Zdania podrzędne z that i what — ćwiczenia', 'What I know…, The problem is that…, He promised that…: zdania podmiotowe, orzecznikowe i dopełnieniowe. Przykłady i ćwiczenia.', ['subj-cl', 'pred-cl', 'obj-cl']],
    ['inwersja', 'Inwersja i zdania z emfazą', 'Inwersja po angielsku — zasady i ćwiczenia', 'Never have I…, It was Tom who…, I do like it: inwersja, zdania rozszczepione i emfaza na maturę rozszerzoną. Przykłady, ćwiczenia.', ['inversion', 'cleft', 'emphatic']],
  ]],
];
const where = {};   // klucz teorii → gdzie występuje i adres ćwiczenia
const scan = (o, name) => o.cats.forEach(c => c.topics.forEach(t => { const w = where[t.k] || (where[t.k] = { in: new Set(), id: t.id }); w.in.add(name); }));
scan(EX.e8, 'e8'); scan(EX.matura.podstawa, 'mp'); scan(EX.matura.rozszerzenie, 'mr');
const used = new Set(G.flatMap(c => c[1].flatMap(p => p[4])));
for (const k of used) if (!EX.th[k]) throw new Error('gen-seo: nie ma teorii „' + k + '” w egzaminy-data.js');
const rest = Object.keys(EX.th).filter(k => !used.has(k));
if (rest.length) { console.warn('ℹ️ nowa teoria bez miejsca na liście G — dostaje osobne strony:', rest.join(', ')); G.push(['Pozostałe', rest.map(k => { const t = quot(EX.th[k].t); return [k, t, t + ' — zasady i ćwiczenia', t + ' po angielsku: ' + quot(EX.th[k].sub) + '. Zasady, przykłady z tłumaczeniem i ćwiczenia z odpowiedziami.', [k]]; })]); }
const thHtml = h => quot(h.replace(/<h4 class="th-h">([\s\S]*?)<\/h4>/g, '<h3 class="th-h">$1</h3>').replace(/(>)\s*(?:▶️|⏺️|📌)\s*/g, '$1').replace(/<span class="th-en">/g, '<span class="th-en" lang="en">').replace(/<\/span><span class="th-pl">/g, '</span><br><span class="th-pl">'));
const exHtml = x => { const a = Array.isArray(x.a) ? x.a.join(' / ') : x.a; return `<li><div class="q">${esc(quot(x.q)).replace(/_{2,}/g, '<span role="img" aria-label="luka">_____</span>')}</div>${x.opts ? `<div class="op">${x.opts.map(o => `<span lang="en">${esc(o)}</span>`).join('')}</div>` : ''}${x.hint ? `<div class="h">Podpowiedź: ${esc(x.hint)}</div>` : ''}<details><summary>Pokaż odpowiedź</summary><p lang="en">${esc(a)}</p>${x.why ? `<p>${esc(x.why).replace(/\*([^*]+)\*/g, '<b>$1</b>')}</p>` : ''}</details></li>`; };
const flat = G.flatMap(c => c[1].map(p => ({ cat: c[0], slug: p[0], n: p[1], title: p[2], desc: p[3], keys: p[4], url: '/egzaminy/temat/' + p[0] })));
const LV = s => [s.has('e8') && 'egzamin ósmoklasisty', s.has('mp') && 'matura podstawowa i rozszerzona', !s.has('mp') && s.has('mr') && 'matura rozszerzona'].filter(Boolean);
flat.forEach((p, i) => {
  const lv = new Set(p.keys.flatMap(k => where[k] ? [...where[k].in] : [])), many = p.keys.length > 1, prev = flat[i - 1], next = flat[i + 1];
  const sec = p.keys.map(k => { const t = EX.th[k], w = where[k];
    return (many ? `<h2 id="${k}">${esc(quot(t.t))}</h2>` : '') + (t.sub && many ? `<p class="mut">${esc(quot(t.sub))}</p>` : '') + thHtml(t.html)
      + (t.ex && t.ex.length ? `<h3>Ćwiczenia</h3><ol class="exs">${[...t.ex, ...(ew.EGZ_EX[k] || []).filter(x => !x.m && (x.type === 'mc' || x.type === 'gap')).slice(0, 5)].map(exHtml).join('')}</ol>` : '')
      + (w ? `<div class="bts no-print"><a class="bt" href="/egzaminy/zagadnienie/${w.id}">✍️ Zrób to ćwiczenie na ekranie</a></div>` : ''); }).join('\n').replace(/<(\/?)h3( class="th-h")?>/g, (m, s, c) => many ? m : `<${s}h2${s ? '' : ' class="th-h"'}>`);
  page({ url: p.url, h1: p.n, title: p.title + ' · Sowie Fiszki', desc: p.desc, og: 'og-egzaminy.png', pri: '0.7', crumbs: [['Egzaminy', '/egzaminy'], ['Gramatyka', '/egzaminy/temat']],
    body: `<p class="mut">Przyda się na: ${LV(lv).join(', ')}.</p>
${many && p.keys.length > 2 ? `<ul class="toc" aria-label="Na tej stronie">${p.keys.map(k => `<li><a href="#${k}">${esc(quot(EX.th[k].t))}</a></li>`).join('')}</ul>` : ''}
${sec}
<section class="rel"><h2>Ucz się dalej</h2><div class="gr3">${[next, prev].filter(Boolean).map(x => `<a class="tl" href="${x.url}"><i aria-hidden="true">${x === next ? '➡️' : '⬅️'}</i><span>${esc(x.n)}<small>${esc(x.cat)}</small></span></a>`).join('')}<a class="tl" href="/E8English"><i aria-hidden="true">🎯</i><span>E8 English<small>Codzienny trening do egzaminu</small></span></a></div>
<h3>${esc(p.cat)}</h3>${chips(flat.filter(x => x.cat === p.cat).map(x => Object.assign(x, { t: x.n })), p)}</section>`,
    ld: [{ '@context': 'https://schema.org', '@type': 'LearningResource', name: p.n, description: p.desc, url: SITE + p.url, inLanguage: 'pl', learningResourceType: 'Teoria i ćwiczenia', educationalLevel: LV(lv).join(', '), isAccessibleForFree: true, provider: { '@type': 'Organization', name: 'Sowie Fiszki', url: SITE + '/' } }] });
});
page({ url: '/egzaminy/temat', h1: 'Gramatyka angielska z ćwiczeniami', h1Short: 'Gramatyka', title: 'Gramatyka angielska — teoria i ćwiczenia (E8, matura) · Sowie Fiszki', og: 'og-egzaminy.png', pri: '0.8', wide: 1,
  desc: 'Cała gramatyka angielska do egzaminu ósmoklasisty i matury: czasy, czasowniki modalne, przedimki, przyimki, okresy warunkowe. Teoria po polsku i ćwiczenia.', crumbs: [['Egzaminy', '/egzaminy']],
  body: `<p class="lead">Krótka teoria po polsku, przykłady z tłumaczeniem i ćwiczenia z odpowiedziami. Wybierz temat, który chcesz powtórzyć.</p>
<div class="bts"><a class="bt gr" href="/egzaminy/e8">🎓 Egzamin ósmoklasisty</a><a class="bt" href="/egzaminy/matura">🏆 Matura</a></div>
${G.map(c => `<h2>${esc(c[0])}</h2><div class="gr3">${flat.filter(p => p.cat === c[0]).map(p => `<a class="tl" href="${p.url}"><span>${esc(p.n)}<small>${esc([...new Set(p.keys.flatMap(k => where[k] ? [...where[k].in] : []))].includes('e8') ? 'E8 i matura' : [...new Set(p.keys.flatMap(k => where[k] ? [...where[k].in] : []))].includes('mp') ? 'Matura' : 'Matura rozszerzona')}</small></span></a>`).join('')}</div>`).join('\n')}` });

// ── 4. Czasowniki nieregularne ──
{
  const b = BOOKS.czasowniki, W = Object.values(b.units).flatMap(u => u.words).map(w => { const q = parts(w), f = w[1].split(/,\s*/); return { ...q, f }; }).filter(w => w.f.length === 3).sort((a, c) => a.f[0].localeCompare(c.f[0], 'en')), n = W.length;
  const one = s => s.split('/')[0].trim(), kind = w => { const [a, c, d] = w.f.map(one); return a === c && c === d ? 0 : c === d ? 1 : a === d ? 2 : 3; };
  const GR = [['Wszystkie trzy formy takie same', 'cut, cut, cut'], ['Druga i trzecia forma taka sama', 'buy, bought, bought'], ['Pierwsza i trzecia forma taka sama', 'come, came, come'], ['Każda forma inna', 'go, went, gone']];
  page({ url: '/czasowniki-nieregularne', h1: 'Czasowniki nieregularne', title: `Czasowniki nieregularne — tabela ${n} czasowników · Sowie Fiszki`, pri: '0.8', wide: 1, crumbs: [['Słówka', '/slowka']],
    desc: `Tabela: ${n} najważniejsze czasowniki nieregularne po angielsku. Trzy formy, tłumaczenie i zdania, podział na grupy, wersja do druku.`,
    body: `<p class="lead">${n} najważniejsze czasowniki nieregularne w trzech formach, z tłumaczeniem i zdaniem. Tabelę możesz wydrukować.</p>
<div class="bts no-print"><button type="button" class="bt go" data-print>🖨️ Drukuj tabelę</button><a class="bt" href="/login#rejestracja">Załóż konto i ćwicz je z fiszkami</a></div>
<p class="mut no-print">Podręcznik „Czasowniki nieregularne” jest darmowy dla każdej zalogowanej osoby. Ćwiczysz w nim wszystkie trzy formy naraz.</p>
<h2>Tabela czasowników nieregularnych</h2>
<div class="tw"><table class="wt iv" data-l="en-GB"><thead><tr><th scope="col">I forma</th><th scope="col">II forma</th><th scope="col">III forma</th><th scope="col">Po polsku</th></tr></thead>
${W.map(w => `<tbody><tr>${w.f.map((x, i) => `<td${i ? '' : ' class="f"'} lang="en">${i ? esc(x).replace(/\//g, '/<wbr>') : `<a href="${wordUrl('en', x)}">${esc(x)}</a>`}</td>`).join('')}<td class="p">${esc(w.pl)}</td></tr>${w.sx ? `<tr class="s"><td colspan="4"><span lang="en">${esc(w.sx)}</span> <small>${esc(w.sp)}</small></td></tr>` : ''}</tbody>`).join('\n')}
</table></div>
<h2>Łatwiej zapamiętasz je grupami</h2><p>Podziel czasowniki według tego, które formy są takie same, i ucz się jednej grupy naraz.</p>
<div class="gr2">${GR.map((g, i) => `<div class="cd"><h3>${g[0]}</h3><p class="mut" lang="en">${g[1]}</p><p>${W.filter(w => kind(w) === i).map(w => `<span lang="en">${esc(w.f.map(one).join(' – '))}</span>`).join('<br>')}</p></div>`).join('')}</div>
<section class="rel"><h2>Kiedy ich używać?</h2><p>Druga forma służy do czasu <a href="/egzaminy/temat/past-simple">Past Simple</a> (I <b>went</b> home), a trzecia do czasu <a href="/egzaminy/temat/present-perfect">Present Perfect</a> (I have <b>gone</b> home), <a href="/egzaminy/temat/past-perfect">Past Perfect</a> i <a href="/egzaminy/temat/strona-bierna">strony biernej</a> (It was <b>made</b> in Poland).</p>
<div class="gr3"><a class="tl" href="/egzaminy/temat/czasowniki-regularne-i-nieregularne"><i aria-hidden="true">📘</i><span>Zasady i ćwiczenia<small>Czasowniki regularne i nieregularne</small></span></a><a class="tl" href="/slowka"><i aria-hidden="true">🎒</i><span>Słówka dla klas 1&#8288;–&#8288;8<small>Listy ze zdaniami</small></span></a></div></section>`,
    ld: [{ '@context': 'https://schema.org', '@type': 'LearningResource', name: 'Czasowniki nieregularne', url: SITE + '/czasowniki-nieregularne', inLanguage: ['pl', 'en'], learningResourceType: 'Tabela', isAccessibleForFree: true, provider: { '@type': 'Organization', name: 'Sowie Fiszki', url: SITE + '/' } }] });
}

// ── strony pisane ręcznie: menu, stopka, mapa strony ──
const HAND = [   // plik, adres w mapie strony ('' = bez mapy), jak często, priorytet
  ['home.html', '/home.html', 'weekly', '1.0'], ['dla-nauczyciela.html', '/dla-nauczyciela', 'monthly', '0.8'], ['dla-rodzica.html', '/dla-rodzica', 'monthly', '0.8'], ['faq.html', '/faq', 'monthly', '0.8'],
  ['aktualnosci.html', '/aktualnosci.html', 'weekly', '0.7'], ['filmy.html', '/filmy', 'weekly', '0.7'], ['quizy-na-swieta.html', '/quizy-na-swieta', 'monthly', '0.7'], ['test-na-start.html', '/test-na-start', 'monthly', '0.8'], ['o-nas.html', '/o-nas', 'monthly', '0.5'], ['kontakt.html', '/kontakt', 'monthly', '0.5'],
  ['404.html', '', '', ''],
];
const OTHER = [   // strony z własnym wyglądem (bez wspólnego menu)
  ['e8english.html', '/E8English', 'weekly', '0.8'], ['egzaminy.html', '/egzaminy', 'weekly', '0.8'], ['egzamin-trening.html', '/egzamin-trening.html', 'monthly', '0.7'], ['slownik.html', '/slownik', 'monthly', '0.9'], ['slownik-obrazkowy.html', '/slownik-obrazkowy', 'monthly', '0.6'],
  ['pomocnik-nauczyciela.html', '/Pomocnik-Nauczyciela', 'monthly', '0.7'], ['test-skaner.html', '/Test-Skaner', 'monthly', '0.7'], ['sklep.html', '/sklep.html', 'weekly', '0.6'], ['FilmLeaf/index.html', '/FilmLeaf/', 'monthly', '0.6'],
  ['regulamin.html', '/regulamin', 'monthly', '0.4'], ['polityka.html', '/polityka', 'monthly', '0.4'],
  ['halloween-quiz.html', '/halloween-quiz', 'yearly', '0.5'], ['niepodlegla-quiz.html', '/niepodlegla-quiz', 'yearly', '0.5'], ['swieta-quiz.html', '/swieta-quiz', 'yearly', '0.5'], ['nowy-rok-quiz.html', '/nowy-rok-quiz', 'yearly', '0.5'],
  ...[...read('swieto-quiz.html').matchAll(/^ {4}([a-z]+): \{ ico:/gm)].map(m => ['swieto-quiz.html', '/swieto-quiz?s=' + m[1], 'yearly', '0.5']),
];
const cut = (s, a, b, txt, f) => { const i = s.indexOf('<!-- ' + a), j = s.indexOf('<!-- /' + a + ' -->'); if (i < 0 || j < i) throw new Error('gen-seo: w ' + f + ' nie ma znaczników ' + a); const nl = s.includes('\r\n') ? '\r\n' : '\n', e = s.indexOf('-->', i) + 3; return s.slice(0, e) + nl + txt.replace(/\r?\n/g, nl) + nl + s.slice(j); };
let changed = 0; const save = (f, s) => { const p = path.join(ROOT, f), old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; if (old !== null && old.replace(/\r\n/g, '\n') === s.replace(/\r\n/g, '\n')) return false; fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); changed++; return true; };
for (const [f] of HAND) { let s = read(f); s = cut(s, 'MENU', 0, MENU, f); s = cut(s, 'STOPKA', 0, FOOT, f); s = s.replace(/\/site\.css\?v=\w+/g, '/site.css?v=' + V); save(f, s); }

// ── 🎲 gry i generatory otwarte dla Google (w10): plik, ikona, nazwa na liście, tytuł, opis, „o czym to jest” (HTML), strony powiązane ──
// Skrypt wpisuje w pliku tytuł, opis i adres (między SEO i /SEO) oraz krótki opis na dole (między OPIS i /OPIS).
// robots.txt: plik z tej listy musi mieć tam wiersz „Allow: /plik.html” (skrypt to sprawdza).
const TOOLS = [
  ['mowienie.html', '🗣️', 'Generator mówienia', 'Generator mówienia po angielsku — 46 tematów z obrazkami', 'Losuj obrazek i powiedz całe zdanie po angielsku. 46 tematów: zwierzęta, jedzenie, pogoda, dom, czasy. Lektor przeczyta wzór, mikrofon sprawdzi wymowę.', 'Kliknij „Losuj”, zobacz obrazek i powiedz zdanie według wzoru. Lektor przeczyta je na głos, a mikrofon podpowie, czy wszystko było zrozumiałe. Działa bez konta, w pojedynkę, w parach i na tablicy.', [['Słówka dla klas 1–8', '/slowka']]],
  ['present-simple-continuous.html', '🕒', 'Present Simple czy Continuous?', 'Present Simple czy Present Continuous — generator zdań', 'Ćwiczenie z losowaniem: każdego dnia czy właśnie teraz? Ułóż zdanie w Present Simple albo Present Continuous, sprawdź je i posłuchaj lektora.', 'Present Simple mówi o tym, co robisz zwykle (I play football every day), a Present Continuous o tym, co dzieje się teraz (I am playing football now). Losuj obrazek i słowo czasu, a potem powiedz całe zdanie.', [['Present Simple — zasady', '/egzaminy/temat/present-simple'], ['Present Continuous — zasady', '/egzaminy/temat/present-continuous']]],
  ['wehikul-czasu.html', '🕰️', 'Wehikuł czasu: Past Simple', 'Past Simple — gra „Wehikuł czasu” z czasownikami', 'Gra do ćwiczenia czasu Past Simple: ustaw czasownik w przeszłości i przenieś się do jednej z 8 epok. 80 zdań na 3 poziomach, z lektorem.', 'Wpisz albo wybierz formę czasownika w przeszłości, pociągnij dźwignię i zobacz, dokąd trafisz. Ćwiczysz czasowniki regularne (visited) i nieregularne (went), pytania z did i przeczenia z didn’t.', [['Past Simple — zasady', '/egzaminy/temat/past-simple'], ['Czasowniki nieregularne', '/czasowniki-nieregularne']]],
  ['podium.html', '🏆', 'Podium: stopniowanie przymiotników', 'Stopniowanie przymiotników po angielsku — gra „Podium”', 'Bigger than, the biggest, more beautiful, the best. Buduj formy z klocków i ustaw zawodników na podium. 3 poziomy, lektor, bez logowania.', 'Krótkie przymiotniki dostają końcówki -er i -est (tall, taller, the tallest), a długie słowa more i the most. W grze składasz formę z klocków i od razu widzisz, kto stoi najwyżej.', [['Stopniowanie — zasady', '/egzaminy/temat/stopniowanie']]],
  ['reakcja-lancuchowa.html', '💥', 'Reakcja łańcuchowa: If…, will…', 'Pierwszy tryb warunkowy — gra „Reakcja łańcuchowa”', 'If it rains, we will stay at home. Dobieraj zakończenia zdań, przewracaj domino i odkryj finał historii. Ćwiczenie First Conditional na 3 poziomach.', 'W pierwszym trybie warunkowym po if stoi Present Simple, a w drugiej części will. Każde dobre zdanie przewraca następny klocek i prowadzi do końca zabawnej historii.', [['Tryby warunkowe — zasady', '/egzaminy/temat/okresy-warunkowe']]],
  ['fabryka-zdan.html', '🏭', 'Fabryka zdań: strona bierna', 'Strona bierna po angielsku — gra „Fabryka zdań”', 'Is made, was built, are sold… Zdejmuj słowa z taśmy i pakuj zdania w stronie biernej. 3 poziomy, lektor i wyjaśnienia po polsku.', 'Stronę bierną tworzysz z odmienionego be i trzeciej formy czasownika: Chocolate is made from cocoa. W fabryce wybierasz słowa z taśmy we właściwej kolejności.', [['Strona bierna — zasady', '/egzaminy/temat/strona-bierna']]],
  ['at-in-on-generator.html', '⏰', 'At, in, on: przyimki czasu', 'At, in, on — przyimki czasu: ćwiczenia i karty pracy', 'At five o’clock, on Monday, in July. Zasady po polsku, ćwiczenia z losowaniem zdań i gotowe karty pracy do wydrukowania.', 'At łączy się z godziną, on z dniem i datą, a in z miesiącem, porą roku i rokiem. Najpierw przeczytaj krótkie zasady, potem ćwicz, a na koniec wydrukuj kartę pracy.', [['Przyimki — zasady', '/egzaminy/temat/przyimki-in-on-at']]],
  ['prepositions-3d.html', '📦', 'Przyimki miejsca w 3D', 'Przyimki miejsca po angielsku — in, on, under, behind w 3D', 'Obracaj pudełko w 3D i zobacz, gdzie jest piłka: in, on, under, behind, next to, between. Z wymową i zdaniami przykładowymi.', 'Kliknij przyimek i zobacz piłkę we właściwym miejscu. Pudełko możesz obrócić, więc łatwo odróżnić behind od in front of.', [['Przyimki — zasady', '/egzaminy/temat/przyimki-in-on-at']]],
  ['learn-to-tell-the-time.html', '🕐', 'Która godzina po angielsku?', 'Która godzina po angielsku? Zegar do nauki z lektorem', 'Ustaw wskazówki i usłysz godzinę po angielsku: half past, quarter to, five past. Nauka zegara krok po kroku, dla dzieci i dorosłych.', 'Half past three to 3:30, a quarter to four to 3:45. Przesuwaj wskazówki, słuchaj lektora i sprawdź się w quizie.', [['Słówka dla klas 1–8', '/slowka']]],
  ['how-much-price.html', '🏷️', 'Ile to kosztuje? Ceny po angielsku', 'Ceny po angielsku — How much is it? How much are they?', 'Sklepik z metkami: zapytaj o cenę i odpowiedz całym zdaniem. Funty, dolary i euro, liczby do setki, lektor i losowanie.', 'O jedną rzecz pytasz How much is it?, a o kilka How much are they? Losuj towar, przeczytaj cenę z metki i odpowiedz: It’s twenty pounds fifty.', [['Słówka dla klas 1–8', '/slowka']]],
  ['to_be_balloons.html', '🎈', 'Balony: am, is, are', 'Am, is, are — gra z balonami do nauki „to be”', 'Strzelaj w balon z właściwą formą: I am, she is, they are. Słowo wskakuje w lukę, a lektor czyta całe zdanie. Dla klas 1–5.', 'I am, you are, he is, she is, it is, we are, they are. W grze wybierasz balon z dobrą formą i od razu słyszysz całe zdanie.', [['Czasowniki posiłkowe — zasady', '/egzaminy/temat/czasowniki-posilkowe']], 'full'],
  ['whose-this-that.html', '🧥', 'This, that, these, those', 'This, that, these, those — losowanka z obrazkami', 'Blisko czy daleko, jeden czy kilka? Losuj obrazek i powiedz: Whose jacket is this? It’s my jacket. Z zaimkami my, your, his, her i lektorem.', 'This i these to rzeczy blisko, that i those to rzeczy daleko. Przy każdym obrazku zadajesz pytanie Whose…? i odpowiadasz całym zdaniem.', [['Zaimki — zasady', '/egzaminy/temat/zaimki']]],
  ['have_you_ever.html', '✈️', 'Have you ever…? Present Perfect', 'Have you ever…? — pytania do rozmowy w Present Perfect', 'Losuj pytanie „Have you ever been to…?” i opowiedz o swoich doświadczeniach. Present Perfect w rozmowie, w parach albo na lekcji.', 'Present Perfect pyta o doświadczenia, bez podawania daty: Have you ever eaten sushi? Losuj pytanie, odpowiedz i dodaj coś od siebie.', [['Present Perfect — zasady', '/egzaminy/temat/present-perfect']]],
  ['wymowa.html', '👂', 'Ucho i akcent: wymowa angielska', 'Wymowa angielska — ship czy sheep? Ćwiczenia ze słuchu', '127 par podobnych słów, rysunki ułożenia ust i wyjaśnienia po polsku. Posłuchaj i wybierz, które słowo słyszysz. Do tego ćwiczenie akcentu wyrazowego.', 'Ship i sheep, bad i bed, three i tree brzmią podobnie, ale znaczą co innego. Słuchasz lektora, wybierasz słowo i widzisz, jak ułożyć usta. W drugiej części zgadujesz, na którą sylabę pada akcent.', [['Słownik z wymową', '/slownik']]],
  ['rodzajniki.html', '🏘️', 'Rodzajniki: der, die, das i inne', 'Der, die, das — rodzajniki po niemiecku i w 3 innych językach', 'Gra do nauki rodzajników: der die das, el la, le la, il lo la. Słówka z klas 1–8, podpowiedzi z regułami, powtórka błędów i lektor.', 'Wprowadź każde słówko do właściwego domu. Po błędzie zobaczysz regułę, na przykład: niemieckie rzeczowniki z końcówką -ung mają rodzajnik die.', [['Słówka po niemiecku', '/slowka/niemiecki'], ['Słówka po hiszpańsku', '/slowka/hiszpanski']]],
  ['odmiana.html', '📓', 'Odmiana czasowników w 5 językach', 'Odmiana czasowników: niemiecki, hiszpański, francuski…', 'Czas teraźniejszy po niemiecku, hiszpańsku, francusku, włosku i rosyjsku: tabelki z lektorem, wybieranie, wpisywanie i karty do wydruku.', 'Wybierz język i czasownik, posłuchaj odmiany i uzupełnij brakujące formy. Tabelkę możesz wydrukować: pełną do nauki albo pustą do uzupełnienia.', [['Słówka w 6 językach', '/slowka']]],
  ['alfabet.html', '🪆', 'Rosyjski alfabet i zasady czytania', 'Alfabet rosyjski — 33 litery z wymową i pisaniem', 'Cyrylica od zera: nazwa litery, polski dźwięk, słowo z obrazkiem i pisanie po śladzie. Także zasady czytania po francusku, niemiecku i włosku.', 'Każda litera ma nazwę, polski odpowiednik dźwięku i przykładowe słowo. Napisz ją po śladzie, a potem sprawdź się w czterech krótkich ćwiczeniach. Alfabet i kartę do pisania można wydrukować.', [['Słówka po rosyjsku', '/slowka/rosyjski']]],
  ['kostka.html', '🎲', 'Kostka do gry online', 'Kostka do gry online — 1, 2 lub 3 kostki w 3D', 'Rzuć wirtualną kostką na ekranie: jedną, dwiema albo trzema. Do gier planszowych, zabaw na lekcji i losowania, bez instalowania.', 'Wybierz liczbę kostek i kliknij, żeby rzucić. Przydaje się, gdy kostka z gry się zgubi, i na lekcji, kiedy losujesz numer zadania.', []],
];
const has = u => !/^\/(egzaminy\/temat|slowka)\//.test(u) || OUT.has(u.slice(1) + '/index.html');
{
  const rob = read('robots.txt');
  for (const [f, , , title, desc, about, rel, full] of TOOLS) {   // full = gra na cały ekran: bez opisu na dole
    if (!rob.includes('Allow: /' + f)) throw new Error('robots.txt: dopisz „Allow: /' + f + '”');
    let s = read(f); const nl = s.includes('\r\n') ? '\r\n' : '\n', T = title + (title.length < 48 ? ' · Sowie Fiszki' : '');
    if (T.length > 65 || desc.length > 165) throw new Error(f + ': za długi tytuł albo opis (' + T.length + ', ' + desc.length + ')');
    const bad = rel.filter(r => !has(r[1])); if (bad.length) throw new Error(f + ': nie ma strony ' + bad.map(r => r[1]).join(', '));
    const head = ['<!-- SEO (gen-seo.mjs, TOOLS) -->', `<title>${esc(T)}</title>`, `<meta name="description" content="${esc(desc)}">`, `<link rel="canonical" href="${SITE}/${f}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`, `<meta property="og:url" content="${SITE}/${f}">`, `<meta property="og:image" content="${SITE}/og-image.png">`, '<meta property="og:locale" content="pl_PL">', '<!-- /SEO -->'].join(nl);
    if (s.includes('<!-- SEO (')) s = s.replace(/<!-- SEO \([\s\S]*?<!-- \/SEO -->/, () => head);
    else s = s.replace(/[ \t]*<meta (?:name="(?:description|robots)"|property="og:[a-z:_]+")[^>]*>\r?\n?|[ \t]*<link rel="canonical"[^>]*>\r?\n?/g, '').replace(/<title>[\s\S]*?<\/title>/, () => head);
    const bot = ['<!-- OPIS (gen-seo.mjs, TOOLS) -->', `<section class="sf-about" style="position:relative;z-index:1;width:calc(100% - 24px);max-width:760px;box-sizing:border-box;margin:22px auto;padding:16px 20px;border-radius:16px;background:#fff;color:#2b2547;font:600 15px/1.65 Nunito,system-ui,sans-serif;text-align:left"><style>@media print{.sf-about{display:none!important}}.sf-about a{color:#5b35c9}</style>`,
      `<h2 style="margin:0 0 6px;font:800 18px/1.35 Nunito,system-ui,sans-serif;color:#2b2547">${esc(title)}</h2><p style="margin:0 0 8px">${esc(about)}</p>`,
      `<p style="margin:0">${[...rel, ['Więcej gier i generatorów', '/generatory']].map(r => `<a href="${r[1]}">${esc(r[0])}</a>`).join(' · ')}</p></section>`, '<!-- /OPIS -->'].join(nl);
    if (full) s = s.replace(/<!-- OPIS \([\s\S]*?<!-- \/OPIS -->\r?\n?/, '');
    else if (s.includes('<!-- OPIS (')) s = s.replace(/<!-- OPIS \([\s\S]*?<!-- \/OPIS -->/, () => bot);
    else { const i = s.lastIndexOf('</body>'); let j = i; for (;;) { const t = s.slice(0, j).trimEnd(), m = /<script[^>]*>(?:(?!<\/?script)[\s\S])*<\/script>$/.exec(t); if (!m) break; j = m.index; } s = s.slice(0, j) + bot + nl + s.slice(j); }
    save(f, s);
  }
  page({ url: '/generatory', title: 'Darmowe gry i generatory do angielskiego · Sowie Fiszki', desc: 'Losowanki do mówienia, gry gramatyczne, zegar, ceny i kostka do gry. ' + TOOLS.length + ' darmowych narzędzi do nauki angielskiego, bez konta i bez reklam.', h1: 'Gry i generatory do angielskiego', h1Short: 'Gry i generatory', crumbs: [], pri: '0.8',
    body: `<p class="lead">Otwierasz i od razu ćwiczysz: bez konta, bez reklam i bez instalowania. Sprawdzą się w domu i na lekcji, przy tablicy albo w parach.</p>
<div class="gr3">${TOOLS.map(t => `<a class="tl" href="/${t[0]}"><i aria-hidden="true">${t[1]}</i><span>${esc(t[2])}<small>${esc(t[4].split(/(?<=[.?!])\s/)[0])}</small></span></a>`).join('')}</div>
<h2>Więcej w aplikacji</h2><p>W Sowich Fiszkach jest ponad 30 gier ze słówkami z Twojego podręcznika: krzyżówki, wykreślanki, wyścigi, bingo i memory. <a href="/app?gosc=1">Wejdź bez konta</a> albo <a href="/login#rejestracja">załóż darmowe konto</a>, żeby zapisać postęp. Nauczyciel znajdzie tu też <a href="/Pomocnik-Nauczyciela">zabawy na lekcję</a> i <a href="/Test-Skaner">kreator testów</a>.</p>`,
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Gry i generatory do angielskiego', itemListElement: TOOLS.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t[2], url: SITE + '/' + t[0] })) }] });
}

const oldMap = {}; if (fs.existsSync(path.join(ROOT, 'sitemap.xml'))) for (const m of read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)</g)) oldMap[m[1]] = m[2];
const gitDate = f => { try { const o = { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }; if (execFileSync('git', ['status', '--porcelain', '--', f], o).trim()) return TODAY; return execFileSync('git', ['log', '-1', '--format=%cs', '--', f], o).trim() || TODAY; } catch (e) { return TODAY; } };
// ── ❓ instrukcja obsługi (docs/instrukcja) ──
const MAN = manual({ ROOT, read, esc, date: gitDate('docs/instrukcja') });
page({ url: '/instrukcja', title: 'Instrukcja obsługi — jak korzystać z aplikacji · Sowie Fiszki', desc: 'Jak działają Sowie Fiszki: tryby nauki, gry, karty pracy, konto rodzica i nauczyciela. Opis każdej funkcji krok po kroku, z wyszukiwarką.', h1: 'Instrukcja obsługi', crumbs: [], wide: true, pri: '0.7', body: MAN.body, head: MAN.head, tail: MAN.tail,
  ld: [{ '@context': 'https://schema.org', '@type': 'TechArticle', headline: 'Instrukcja obsługi Sowich Fiszek', url: SITE + '/instrukcja', inLanguage: 'pl', dateModified: gitDate('docs/instrukcja'), isAccessibleForFree: true, publisher: { '@type': 'Organization', name: 'Sowie Fiszki', url: SITE + '/' } }] });

const map = [];
for (const [f, u, freq, pri] of [...HAND, ...OTHER, ...TOOLS.map(t => [t[0], '/' + t[0], 'monthly', '0.7'])]) if (u) map.push([u, gitDate(f), freq, pri]);
for (const [f, s] of OUT) { const c = save(f, s), u = URLS.find(x => x.file === f); map.push([u.url, c ? TODAY : oldMap[SITE + u.url] || TODAY, u.freq, u.pri]); }
save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<!-- Plik tworzy gen-seo.mjs — nową stronę dopisz tam (HAND / OTHER) i uruchom: node gen-seo.mjs -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${map.map(m => `  <url><loc>${SITE + esc(m[0])}</loc><lastmod>${m[1]}</lastmod><changefreq>${m[2]}</changefreq><priority>${m[3]}</priority></url>`).join('\n')}
</urlset>
`.replace(/\n/g, '\r\n'));

// strony, których już nie ma w danych → usuń (tylko pliki z generatora)
const walk = d => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]) : [];
for (const f of ['slowka', 'slownik/temat', 'egzaminy/temat', 'czasowniki-nieregularne', 'generatory', 'instrukcja'].flatMap(walk)) if (!OUT.has(f) && read(f).includes(MARK)) { fs.unlinkSync(path.join(ROOT, f)); console.log('usunięta stara strona', f); }
const kb = [...OUT.values()].reduce((s, x) => s + Buffer.byteLength(x), 0) / 1024;
console.log(`✅ ${OUT.size} stron (${Math.round(kb)} KB), ${map.length} adresów w sitemap.xml, zmienionych plików: ${changed}`);
if (MAN.err.length || MAN.need.length) { console.error('\n⚠️  INSTRUKCJA (docs/instrukcja) — do poprawy:\n' + [...MAN.err, ...MAN.need.map(x => 'brak opisu → ' + x)].map(x => '   · ' + x).join('\n')); process.exitCode = 1; }
else console.log(`❓ instrukcja: ${MAN.chapters} rozdziałów, ${MAN.cards} opisów — wszystko z aplikacji jest opisane`);
