// ═══════════════════════════════════════════════════════════════
//  🎓 Trening przed egzaminem — logika bez DOM (window.TRE_CORE). Test: node .claude/sftest/tre-unit.js
//  Pisanie: liczba słów i tylko PEWNE podpowiedzi (nie ocena języka). Słowotwórstwo: sprawdzanie odpowiedzi. Ustna: kroki i czasy.
// ═══════════════════════════════════════════════════════════════
(function (root) {
'use strict';

const REQ = { e8: { min: 50, max: 120, n: 3 }, mat: { min: 100, max: 150, n: 4 } };
const KIND = { mail: 'e-mail', semi: 'e-mail półformalny', blog: 'wpis na blogu', forum: 'wpis na forum' };
// Czas części ustnej w sekundach: przygotowanie i rozmowa. Tak jak na egzaminie: ok. 2, 4, 3 i 5 minut.
const PARTS = [
  { k: 'warm', i: '👋', t: 'Rozgrzewka', prep: 0, talk: 120 },
  { k: 'role', i: '🎭', t: 'Odgrywanie ról', prep: 30, talk: 210 },
  { k: 'pic', i: '🖼️', t: 'Ilustracja', prep: 0, talk: 180 },
  { k: 'stim', i: '🗂️', t: 'Materiał stymulujący', prep: 60, talk: 240 }
];
const XP = { wf: 1, write: 4, oral: 4 };   // ile „dobrych odpowiedzi” (po 5 XP) dolicza strona

const apo = t => String(t == null ? '' : t).replace(/[’‘`´]/g, "'").replace(/[“”„]/g, '"');
const lines = t => apo(t).split(/\n/).map(x => x.trim()).filter(Boolean);
const isSign = l => /^x\.?y\.?z\.?$/i.test(l.trim());

// ── liczba słów: „I’m” to jedno słowo, podpis XYZ się nie liczy ──
const words = t => lines(t).filter(l => !isSign(l)).join(' ').replace(/[—–]/g, ' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w) && !/^XYZ[.,]?$/.test(w));
const countWords = t => words(t).length;
const unlocked = (n, lv) => n >= Math.ceil(REQ[lv].min / 2);
function meter(n, lv) {
  const r = REQ[lv];
  return n < r.min ? { k: 'low', n: r.min - n } : n > r.max ? { k: 'high', n: n - r.max } : { k: 'ok', n: 0 };
}

// ── przydatne zwroty: „I am” = „I’m”, wielkość liter i przecinki bez znaczenia, „…” = dowolne słowa ──
const plain = t => (' ' + apo(t).toLowerCase() + ' ')
  .replace(/\bcan't\b|\bcannot\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would').replace(/'s\b/g, ' is')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function hasPhrase(text, phrase, ready) {
  const s = ' ' + (ready || plain(text)) + ' '; let from = 0, first = true;
  const parts = String(phrase).split('…').map(plain).filter(Boolean);
  if (!parts.length) return false;
  for (const p of parts) { const i = s.indexOf(' ' + p + ' ', from); if (i < 0 || (!first && i - from > 70)) return false; from = i + p.length + 1; first = false; }
  return true;
}
const usedPhrases = (text, list) => { const r = plain(text); return list.filter(p => hasPhrase('', p, r)); };
const allPhrases = (PHR, task) => [].concat(...PHR[task.kind].map(g => g[1].map(x => x[0])), task.x.map(x => x[0]));

// ── początek i zakończenie ──
const HELLO = /^(hi|hello|hey|dear|good (morning|afternoon|evening))\b/i;
const OPEN = /^(hi|hello|hey|welcome|good (morning|afternoon|evening)|dear)\b|\?|\b(today i|i want to tell|i'd like to|i would like to|i've just|i have just|you won't believe|have you ever)\b/i;
const BYE = /\b(love|take care|best wishes|all the best|best|cheers|bye|goodbye|see you|yours|regards|hugs|kisses|sincerely|faithfully|(speak|talk|write)( back)?( to (you|me))? soon)\b/i;
const FORMAL = /\b(regards|sincerely|faithfully|best wishes)\b/i;
const END = /\?|\b(comments?|opinions?|stories|let me know|thanks|thank you|see you|bye|take care|write|good luck|reading|post)\b/i;
function frame(text, kind) {
  const L = lines(text), sign = L.length > 1 && isSign(L[L.length - 1]), body = L.filter(l => !isSign(l));
  const first = body[0] || '', tail = body.slice(-2).join(' ');
  const mail = kind === 'mail' || kind === 'semi';
  if (!mail) return { hello: OPEN.test(first) ? 'ok' : 'no', bye: body.length > 1 && END.test(tail.split(/(?<=[.!?])\s+/).slice(-3).join(' ')) ? 'ok' : 'no', sign: null };
  const last = body.length > 1 ? body[body.length - 1] : '';
  const byeLine = last.split(/\s+/).length <= 8 && BYE.test(last);
  if (kind === 'semi') return { hello: /^(hi|hey)\b/i.test(first) ? 'mid' : HELLO.test(first) ? 'ok' : 'no', bye: byeLine ? (FORMAL.test(last) ? 'ok' : 'mid') : 'no', sign: sign ? 'ok' : 'no' };
  return { hello: HELLO.test(first) ? 'ok' : 'no', bye: byeLine ? 'ok' : 'no', sign: sign ? 'ok' : 'no' };
}

// ── podstawowe rzeczy, które program widzi na pewno ──
const NOAPO = 'dont doesnt didnt cant wont isnt arent wasnt werent havent hasnt hadnt couldnt shouldnt wouldnt im ive youre theyre thats whats youve theyve'.split(' ');
const PROPER = 'monday tuesday wednesday thursday friday saturday sunday january february april june july august september october november december english british scottish irish german french spanish italian american poland england britain scotland ireland london europe warsaw christmas easter'.split(' ');
const TWICE = ['that', 'had', 'very', 'really', 'so', 'bye', 'ha', 'no', 'is', 'many', 'much', 'long', 'blah'];
const ABBR = /(?:^|[\s("])(?:mr|mrs|ms|dr|st|etc|vs|approx|no|[a-z]\.[a-z])\.$/i;
function basics(text) {
  const t = apo(text), out = [], L = t.split('\n').map(x => x.trim());
  const add = (k, msg, ex) => { ex = [...new Set(ex)]; if (ex.length) out.push({ k, t: msg, ex: ex.slice(0, 3), n: ex.length }); };
  const all = (re, fn) => [...t.matchAll(re)].map(fn || (m => m[0].trim())).filter(Boolean);
  const cut = s => s.length > 34 ? '…' + s.slice(-32) : s;

  add('gap', 'We wstawionym zwrocie została luka. Wpisz tam swoje słowa.', all(/[^\n_]{0,24}_{2,}/gu));
  add('i', 'Słowo „I” (ja) piszemy zawsze wielką literą.', all(/(?<![\p{L}\p{N}.'-])i(?='(?:m|ve|d|ll)\b|\s|[,!?]|$)(?:'\w+)?(?:\s+\p{L}+)?/gu));
  add('apo', 'Brakuje apostrofu.', all(new RegExp('\\b(' + NOAPO.join('|') + ')\\b', 'gi')));
  const noEnd = [], low = [];
  L.forEach((l, i) => {
    if (!l) return;
    const next = L.slice(i + 1).find(Boolean) || '', prev = L.slice(0, i).reverse().find(Boolean) || '';
    if (l.split(/\s+/).length >= 4 && /[\p{L}\p{N}]$/u.test(l) && !/^\p{Ll}/u.test(next)) noEnd.push(cut(l));
    if (/^\p{Ll}/u.test(l) && !/^i\b/.test(l) && (!prev || /[.!?,]$/.test(prev))) low.push(l.split(/\s+/).slice(0, 3).join(' '));
  });
  for (const m of t.matchAll(/([^\n]*?[.!?])[ \t]+(\p{Ll}[\p{L}']*)/gu)) {
    const before = t.slice(0, m.index + m[1].length);
    if (!/\.\.$/.test(before) && !ABBR.test(before) && m[2] !== 'i') low.push(m[1].slice(-1) + ' ' + m[2]);
  }
  add('end', 'Na końcu zdania brakuje kropki, pytajnika albo wykrzyknika.', noEnd);
  add('cap', 'Nowe zdanie zaczynamy wielką literą, także po powitaniu.', low);
  add('prop', 'Dni tygodnia, miesiące, języki i nazwy krajów piszemy wielką literą.', all(new RegExp('(?<![\\p{L}\\p{N}@./-])(' + PROPER.join('|') + ')(?![\\p{L}\\p{N}@-]|\\.\\p{L})', 'gu')));
  add('sp', 'Spację stawiamy po znaku interpunkcyjnym, a nie przed nim.', all(/\p{L}+\s+[,.!?](?![.\d])/gu).concat(all(/\p{L}+[,!?]\p{L}+/gu), all(/\p{Ll}{2,}\.\p{Lu}\p{Ll}+/gu)));
  add('dbl', 'To samo słowo jest dwa razy z rzędu.', all(/(?<![\p{L}'])(\p{L}+)[ \t]+\1(?![\p{L}'])/giu, m => TWICE.includes(m[1].toLowerCase()) ? '' : m[0]));
  add('pl', 'Tu są polskie litery. Czy to na pewno angielskie słowo?', all(/(?<![\p{L}])\p{Ll}*[ąćęłńóśźż]\p{L}*/gu, m => /^\p{Ll}/u.test(m[0]) ? m[0] : ''));
  return out;
}

// ── czy to własny tekst (tylko do naliczenia XP) ──
const COMMON = new Set('i a an the to and is was are were my me it in of you we for on that have has had not but so at with he she they his her this there be can will would because very your our do did as if when from what'.split(' '));
function copied(text, model) {
  const sh = t => { const w = plain(t).split(' '), s = []; for (let i = 0; i + 5 <= w.length; i++) s.push(w.slice(i, i + 5).join(' ')); return s; };
  const a = sh(text), b = new Set(sh(model)); return a.length ? a.filter(x => b.has(x)).length / a.length : 0;
}
function looksReal(text) {
  const w = plain(text).split(' ').filter(Boolean); if (w.length < 20) return false;
  return new Set(w).size / w.length > .35 && w.filter(x => COMMON.has(x)).length / w.length > .18;
}
// Zadanie „gotowe”: liczba słów w zakresie co najmniej minimum i zaznaczone wszystkie podpunkty treści
const writeDone = (task, text, ticks) => countWords(text) >= REQ[task.lv].min && task.p.every((_, i) => ticks && ticks['p' + i]);
const writeXp = (task, text, ticks) => writeDone(task, text, ticks) && looksReal(text) && copied(text, modelText(task.m)) < .4;

// ── wzór odpowiedzi: „{1}…{/}” = realizacja podpunktu 1 ──
const modelText = m => m.replace(/\{\/?\d?\}/g, '');
function modelParts(m) {
  const out = []; let n = 0;
  m.split(/(\{\d\}|\{\/\})/).forEach(x => { const k = /^\{(\d)\}$/.exec(x); if (k) n = +k[1]; else if (x === '{/}') n = 0; else if (x) out.push({ n, t: x }); });
  return out;
}

const CHECKS = [
  ['coh', 'Spójność', ['Zdania łączą się ze sobą (because, but, so, after that…).', 'Każda nowa myśl ma swój akapit.']],
  ['ran', 'Zakres', ['Są różne słowa, nie tylko good, nice i big.', 'Są różne czasy i konstrukcje.']],
  ['cor', 'Poprawność', ['Sprawdzone: końcówka -s po he / she / it, czas przeszły, a / an / the.', 'Sprawdzona pisownia trudnych słów.']]
];

// ═══ Słowotwórstwo ═══
const POS = { r: 'rzeczownik', p: 'przymiotnik', ps: 'przysłówek', c: 'czasownik' };
const HOW = { suf: 'z przyrostkiem', pre: 'z przedrostkiem', both: 'z przedrostkiem i końcówką', irr: 'forma nieregularna' };
const clean = t => apo(t).toLowerCase().replace(/[.,!?;:"()_]/g, ' ').replace(/\s+/g, ' ').trim();
const family = it => (it.f || '').split(',').map(x => x.trim()).filter(Boolean).map(x => { const i = x.lastIndexOf(':'); return { w: x.slice(0, i), pos: x.slice(i + 1) }; });
function lev(a, b) {
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return p[b.length];
}
const fill = (it, a) => it.s.replace('___', a || it.a[0]).replace(/^\p{Ll}/u, c => c.toUpperCase());
function checkWF(it, input) {
  const v = clean(input);
  if (!v) return { r: 'empty' };
  if (it.a.some(a => v === a || v === clean(fill(it, a)))) return { r: 'ok', w: v };
  if (v === clean(it.b)) return { r: 'base' };
  const f = family(it).find(x => x.w === v);
  if (f) return { r: 'family', w: f.w, pos: f.pos, same: f.pos === it.pos };
  if (it.a.some(a => lev(v, a) <= (a.length > 6 ? 2 : 1))) return { r: 'near' };
  return { r: 'no' };
}
const POSI = { r: 'rzeczownika', p: 'przymiotnika', ps: 'przysłówka', c: 'czasownika' };
function sayWF(it, res) {
  if (res.r === 'empty') return 'Wpisz odpowiednią formę słowa z nawiasu.';
  if (res.r === 'base') return 'To słowo trzeba przekształcić. Zastanów się, jakiej części mowy brakuje.';
  if (res.r === 'near') return 'Bardzo blisko! Sprawdź pisownię litera po literze.';
  if (res.r === 'family') return res.same
    ? `„${res.w}” to dobra część mowy, ale nie pasuje tu znaczenie albo forma. Przeczytaj całe zdanie jeszcze raz.`
    : `„${res.w}” to ${POS[res.pos]}, a tu trzeba ${POSI[it.pos]}.`;
  return 'Jeszcze nie. Popatrz, co stoi przed luką i po niej.';
}
const letters = it => { const a = it.a[0], k = Math.max(2, Math.round(a.length * .4)); return a.slice(0, k) + ' _'.repeat(a.length - k); };
// podział słowa na przedrostek, rdzeń i końcówkę (tylko do pokolorowania odpowiedzi)
const SUF = /(lessness|ations|ation|ledge|ately|ility|ship|ssion|sion|tion|ions|ion|ness|ment|edly|able|less|ence|ific|ful|ity|ive|ous|ily|ing|ied|ure|ed|er|en|ly|y|s)$/;
function morph(it, a) {
  a = a || it.a[0]; let p = '', s = ''; if (/\s/.test(a)) a = a.split(' ').pop();
  if (it.how === 'pre' || it.how === 'both') { const m = /^(under|over|dis|mis|un|im|in|il|ir|en)/.exec(a); if (m) p = m[0]; }
  if (it.how === 'suf' || it.how === 'both') { const m = SUF.exec(a.slice(p.length)); if (m) s = clean(it.b) + 'ion' === a ? 'ion' : m[0]; }
  return [p, a.slice(p.length, a.length - s.length), s];
}
// Runda: najpierw nierozwiązane, w kolejności listy; gdy wszystko zrobione — losowo z całego poziomu
function round(list, done, n, rnd) {
  const left = list.filter(x => !done[x.id]); if (left.length >= n) return left.slice(0, n);
  const rest = list.filter(x => done[x.id]).map(x => [(rnd || Math.random)(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return left.concat(rest).slice(0, n);
}

// ═══ Matura ustna: kroki części ═══
// say = co mówi egzaminator (może być puste — zaczyna zdający), do = zadanie po polsku, a = przykładowa odpowiedź, el = numer elementu rozmowy
function steps(set, part) {
  if (part === 'warm') return set.warm.map((q, i) => ({ say: q[0], a: q[1], lab: 'Pytanie ' + (i + 1) }));
  if (part === 'role') return set.role.st.map(x => ({ say: x[1], a: x[2], el: x[0], lab: x[0] ? set.role.pts[x[0] - 1] : x[2] ? 'zakończenie rozmowy' : 'koniec rozmowy', end: !x[2] }));
  if (part === 'pic') return [{ say: 'Please describe the picture.', a: set.pic.d, lab: 'Opis ilustracji', big: 1 }].concat(set.pic.q.map((q, i) => ({ say: q[0], a: q[1], lab: 'Pytanie ' + (i + 1) })));
  return [{ say: 'Which option would you choose, and why? Why do you reject the other two?', a: set.stim.d, lab: 'Wybór i uzasadnienie', big: 1 }].concat(set.stim.q.map((q, i) => ({ say: q[0], a: q[1], lab: 'Pytanie ' + (i + 1) })));
}
// Czy część naprawdę się odbyła (do XP): średnio co najmniej 5 s mówienia na krok
const partReal = (n, sec) => sec >= n * 5;
const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const plural = (n, a, b, c) => n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const sentences = t => apo(t).match(/[^.!?]+[.!?]+["')]*\s*|[^.!?]+$/g) || [];

const api = { REQ, KIND, PARTS, XP, CHECKS, POS, HOW, words, countWords, unlocked, meter, plain, hasPhrase, usedPhrases, allPhrases, frame, basics, copied, looksReal, writeDone, writeXp, modelText, modelParts, clean, family, lev, fill, checkWF, sayWF, letters, morph, round, steps, partReal, mmss, plural, sentences };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (root) root.TRE_CORE = api;
})(typeof window !== 'undefined' ? window : null);
