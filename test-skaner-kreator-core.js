/* 📝 Test Skaner — Kreator testów: logika bez interfejsu (przeglądarka: window.TSK; Node: module.exports — testy).
   Model testu (zapisywany na koncie, migracja #111 — tabela ts_tests.data):
     { v: 1, id, title, lang, level, versions: 1|2, seed, answerOn: 'card'|'sheet', n,
       sections: [{ id, instr, text, items: [{ id, type: 'abc'|'open', q, o: [...], a, ans, lines, fix, check, e }] }] }
     abc  — 2–6 odpowiedzi (A–F), a = indeks poprawnej; na karcie: kratki A–F, skaner liczy punkty
     open — pytanie otwarte (ans = wzorcowa odpowiedź, lines = linie na odpowiedź); na karcie „Ocenia nauczyciel”
     fix  — nie mieszaj odpowiedzi w wersji B;  check — ⚠ do sprawdzenia (np. odpowiedź wymyślona przez AI)
   Wersja B: te same pytania, inna kolejność odpowiedzi (zadania „dopasuj” — wspólna lista odpowiedzi — inna kolejność pytań);
   każda wersja ma własną kartę z kluczem w QR (test-skaner-card.js), więc skaner liczy punkty bez pomyłek. */
(function (root) {
  'use strict';
  var L = ['A', 'B', 'C', 'D', 'E', 'F'];
  var MAX_ITEMS = 120;
  var LANG_PL = { en: 'angielski', de: 'niemiecki', fr: 'francuski', es: 'hiszpański', it: 'włoski', ru: 'rosyjski', pl: 'polski' };

  /* ------------------------------ pomocnicze ------------------------------ */
  function uid(p) { return (p || '') + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }
  function uuid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
  }
  function clip(v, max) { return String(v == null ? '' : v).replace(/\r/g, '').slice(0, max); }
  function one(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rng(seed) {   // mulberry32 — powtarzalne „losowanie” wersji B
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(arr, rand) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* --------------------------------- model -------------------------------- */
  function newItem(type) {
    return type === 'open' ? { id: uid('q'), type: 'open', q: '', o: [], a: 0, ans: '', lines: 2 }
      : { id: uid('q'), type: 'abc', q: '', o: ['', '', '', ''], a: 0 };
  }
  function newSection(instr) { return { id: uid('s'), instr: instr || '', text: '', items: [] }; }
  function blankTest(title) {
    var s = newSection('Wybierz poprawną odpowiedź.');
    s.items.push(newItem('abc'));
    return { v: 1, id: uuid(), title: title || 'Nowy test', lang: 'en', level: '', versions: 1, seed: (Math.random() * 1e9) | 0, answerOn: 'card', n: 1, sections: [s] };
  }
  function normItem(x) {
    if (!x || typeof x !== 'object') return null;
    var it = { id: one(x.id, 40) || uid('q'), type: x.type === 'open' ? 'open' : 'abc', q: clip(x.q, 1200) };
    if (it.type === 'abc') {
      var o = (Array.isArray(x.o) ? x.o : []).slice(0, 6).map(function (v) { return clip(v, 300); });
      while (o.length < 2) o.push('');
      it.o = o;
      var a = Number(x.a);
      it.a = Number.isInteger(a) && a >= 0 && a < o.length ? a : 0;
    } else {
      it.o = []; it.a = 0;
      it.ans = clip(x.ans, 600);
      it.lines = Math.max(0, Math.min(12, Number(x.lines) >= 0 ? Number(x.lines) : 2));
    }
    if (x.fix) it.fix = true;
    if (x.check) it.check = true;
    if (x.e) it.e = clip(x.e, 400);
    return it;
  }
  function normTest(t) {
    t = t && typeof t === 'object' ? t : {};
    var out = {
      v: 1, id: one(t.id, 40) || uuid(), title: one(t.title, 200) || 'Test',
      lang: LANG_PL[t.lang] ? t.lang : 'en', level: one(t.level, 20),
      versions: Number(t.versions) === 2 ? 2 : 1, seed: Number.isInteger(Number(t.seed)) ? Number(t.seed) : ((Math.random() * 1e9) | 0),
      answerOn: t.answerOn === 'sheet' ? 'sheet' : 'card', sections: []
    };
    var total = 0;
    (Array.isArray(t.sections) ? t.sections : []).slice(0, 40).forEach(function (s) {
      if (!s || typeof s !== 'object') return;
      var sec = { id: one(s.id, 40) || uid('s'), instr: clip(s.instr, 800), text: clip(s.text, 12000), items: [] };
      (Array.isArray(s.items) ? s.items : []).forEach(function (x) { if (total >= MAX_ITEMS) return; var it = normItem(x); if (it) { sec.items.push(it); total++; } });
      out.sections.push(sec);
    });
    if (!out.sections.length) out.sections.push(newSection(''));
    out.n = total;
    return out;
  }
  function countItems(t) { var n = 0; (t.sections || []).forEach(function (s) { n += (s.items || []).length; }); return n; }
  function stats(t) {
    var r = { n: 0, abc: 0, open: 0, check: 0, empty: 0 };
    (t.sections || []).forEach(function (s) {
      (s.items || []).forEach(function (it) {
        r.n++; if (it.type === 'open') r.open++; else r.abc++;
        if (it.check) r.check++;
        if (!String(it.q || '').trim() && !(s.text || '').trim()) r.empty++;
        else if (it.type === 'abc' && it.o.filter(function (v) { return String(v).trim(); }).length < it.o.length) r.empty++;
      });
    });
    return r;
  }

  /* ------------------------- wersje A / B, karta, klucz ------------------------- */
  function sharedOptions(sec) {   // zadanie „dopasuj”: wszystkie pytania mają tę samą listę odpowiedzi
    var abc = sec.items.filter(function (it) { return it.type === 'abc'; });
    if (abc.length < 2 || abc.length !== sec.items.length) return false;
    var k = JSON.stringify(abc[0].o);
    return abc.every(function (it) { return JSON.stringify(it.o) === k; });
  }
  function makeVersion(test, ver) {
    var t = normTest(JSON.parse(JSON.stringify(test)));
    t.version = ver || '';
    if (ver !== 'B') return t;
    var rand = rng(hashStr(String(t.seed) + ':B'));
    t.sections.forEach(function (sec) {
      if (sharedOptions(sec)) {
        if (sec.items.length >= 2 && !sec.items.some(function (it) { return it.fix; })) {
          var order = shuffle(sec.items, rand), guard = 0;
          while (guard++ < 5 && order.every(function (it, i) { return it === sec.items[i]; })) order = shuffle(sec.items, rand);
          sec.items = order;
        }
        return;
      }
      sec.items.forEach(function (it) {
        if (it.type !== 'abc' || it.fix || it.o.length < 3) return;
        // inna kolejność i — jeśli się da — poprawna odpowiedź pod inną literą niż w wersji A
        var idx = it.o.map(function (_, i) { return i; }), perm = shuffle(idx, rand), guard = 0;
        while (guard++ < 12 && perm.indexOf(it.a) === it.a) perm = shuffle(idx, rand);
        it.o = perm.map(function (i) { return it.o[i]; });
        it.a = perm.indexOf(it.a);
      });
    });
    return t;
  }
  function flatten(t) {
    var out = [], nr = 0;
    t.sections.forEach(function (sec, si) { sec.items.forEach(function (it) { nr++; out.push({ nr: nr, si: si, sec: sec, it: it }); }); });
    return out;
  }
  function cardTasks(vt) {
    return flatten(vt).map(function (f) { return f.it.type === 'open' ? { type: 'open' } : { type: 'closed', options: f.it.o.length, correct: f.it.a }; });
  }
  function keyLetters(vt) { return flatten(vt).map(function (f) { return f.it.type === 'open' ? '*' : L[f.it.a]; }).join(''); }

  /* ------------------------------- import: tekst ------------------------------- */
  var RX = {
    header: /^\s*(?:#{1,3}\s+(.+)|((?:zadanie|ćwiczenie|cwiczenie|zad\.|task|exercise|część|czesc|section|part)\b.*))$/i,
    title: /^\s*(?:#\s+|tytuł\s*:|tytul\s*:|title\s*:)\s*(.+)$/i,
    q: /^\s*(\d{1,3})\s*[.)]\s*(.+)$/,
    opt: /^\s*[(\[]?([A-Fa-f])\s*[)\].:]\s+(.+)$/,
    bullet: /^\s*[-•–]\s+(.+)$/,
    ans: /^\s*(?:odp(?:owied[źz])?|answer|ans|poprawna|correct)\s*[.:\-–]\s*(.+)$/i,
    key: /^\s*(?:klucz(?:\s+odpowiedzi)?|odpowiedzi|answers?|answer\s+key|key)\s*[:\-–]?\s*(.*)$/i,
    mark: /^\s*(?:\*|✓|✔|\+|\[x\]|\(x\))\s*|\s*(?:\*|✓|✔|\[x\]|\(x\)|\(\+\))\s*$/i
  };
  function splitInline(text) {   // „a) go b) goes c) going” → ['go','goes','going']
    var re = /(?:^|\s)[(\[]?([A-Fa-f])[)\].]\s+/g, m, pos = [];
    while ((m = re.exec(text))) pos.push({ i: m.index + (m[0].match(/^\s/) ? 1 : 0), end: re.lastIndex, l: m[1].toUpperCase() });
    if (pos.length < 2) return null;
    for (var k = 0; k < pos.length; k++) if (pos[k].l !== L[k]) return null;   // muszą iść po kolei A, B, C…
    return { stem: text.slice(0, pos[0].i).trim(), opts: pos.map(function (p, k) { return text.slice(p.end, k + 1 < pos.length ? pos[k + 1].i : text.length).trim(); }) };
  }
  function stripMark(s) {
    var marked = RX.mark.test(s);
    return { text: marked ? s.replace(RX.mark, '').replace(RX.mark, '').trim() : s.trim(), marked: marked };
  }
  function parseKey(text) {
    var map = {}, seq = [], m, re = /(\d{1,3})\s*[.)\-:=]?\s*([A-Fa-f])(?![a-z])/g;
    while ((m = re.exec(text))) map[+m[1]] = L.indexOf(m[2].toUpperCase());
    if (!Object.keys(map).length) {
      var only = text.replace(/[\s,;.]/g, '');
      if (/^[A-Fa-f*]+$/.test(only)) seq = only.toUpperCase().split('').map(function (c) { return c === '*' ? -1 : L.indexOf(c); });
    }
    return { map: map, seq: seq };
  }
  function parseText(raw) {
    var lines = String(raw || '').replace(/\r/g, '').split('\n');
    var title = '', sections = [], sec = null, cur = null, gap = false, keyText = '', inKey = false, numbered = [];
    function ensureSec() { if (!sec) { sec = newSection(''); sections.push(sec); } return sec; }
    function finish() {
      if (!cur) return;
      var q = cur.q.trim();
      if (cur.o.length >= 2) {
        var it = { id: uid('q'), type: 'abc', q: q, o: cur.o.slice(0, 6), a: cur.a >= 0 && cur.a < Math.min(6, cur.o.length) ? cur.a : 0 };
        if (cur.a < 0 || cur.a >= it.o.length) it.check = true;
        if (cur.o.length > 6) it.check = true;
        ensureSec().items.push(it); cur.item = it;
      } else if (q || cur.o.length) {
        var oi = { id: uid('q'), type: 'open', q: [q].concat(cur.o).join('\n').trim(), o: [], a: 0, ans: cur.ans || '', lines: 2 };
        ensureSec().items.push(oi); cur.item = oi;
      }
      if (cur.item) numbered.push({ nr: cur.nr, it: cur.item });
      cur = null;
    }
    lines.forEach(function (line, li) {
      if (inKey) { keyText += ' ' + line; return; }
      var t = line.trim();
      if (!t) { gap = true; return; }
      var m;
      if (!title && !sections.length && !cur && (m = t.match(RX.title))) { title = m[1].trim(); gap = false; return; }
      if ((m = t.match(RX.key)) && !RX.q.test(t) && (!cur || !RX.opt.test(t))) {
        var rest = m[1] || '';
        if (/^(klucz|odpowiedzi|answer\s*key|key)/i.test(t) || /\d\s*[.)\-:=]?\s*[A-Fa-f]\b/.test(rest) || /^[A-Fa-f*](?:[\s,;.]*[A-Fa-f*])+[\s,;.]*$/.test(rest) || !rest) { finish(); inKey = true; keyText = rest; return; }
      }
      if ((m = t.match(RX.header)) && !RX.q.test(t)) { finish(); sec = newSection((m[1] || m[2] || '').trim()); sections.push(sec); gap = false; return; }
      if ((m = t.match(RX.ans)) && cur) {
        var v = m[1].trim(), letter = v.match(/^[(\[]?([A-Fa-f])[)\].]?$/);
        if (cur.o.length >= 2) {
          if (letter) cur.a = L.indexOf(letter[1].toUpperCase());
          else { var ix = cur.o.map(function (x) { return x.toLowerCase(); }).indexOf(v.toLowerCase()); if (ix >= 0) cur.a = ix; }
        } else cur.ans = v;
        gap = false; return;
      }
      if ((m = t.match(RX.q))) {
        finish();
        cur = { nr: +m[1], q: '', o: [], a: -1, ans: '' };
        var body = m[2], inl = splitInline(body);
        if (inl) { cur.q = inl.stem; inl.opts.forEach(function (o) { var sm = stripMark(o); if (sm.marked) cur.a = cur.o.length; cur.o.push(sm.text); }); }
        else cur.q = body;
        gap = false; return;
      }
      if (cur && ((m = t.match(RX.opt)) || (cur.o.length && (m = t.match(RX.bullet))) || (!cur.o.length && cur.q && (m = t.match(RX.bullet))))) {
        var txt = m[2] != null ? m[2] : m[1], sm2 = stripMark(txt);
        if (sm2.marked) cur.a = cur.o.length;
        cur.o.push(sm2.text);
        gap = false; return;
      }
      if (cur && !cur.o.length && !gap) {   // dalszy ciąg treści pytania
        var inl2 = splitInline(t);
        if (inl2) { if (inl2.stem) cur.q += '\n' + inl2.stem; inl2.opts.forEach(function (o) { var s3 = stripMark(o); if (s3.marked) cur.a = cur.o.length; cur.o.push(s3.text); }); }
        else cur.q += '\n' + t;
        return;
      }
      if (cur && cur.o.length && !gap && !(cur.o.length >= 2)) { cur.o[cur.o.length - 1] += ' ' + t; return; }
      // nowe pytanie bez numeru
      finish();
      cur = { nr: null, q: t, o: [], a: -1, ans: '' };
      var inl3 = splitInline(t);
      if (inl3) { cur.q = inl3.stem; inl3.opts.forEach(function (o) { var s4 = stripMark(o); if (s4.marked) cur.a = cur.o.length; cur.o.push(s4.text); }); }
      gap = false;
    });
    finish();
    // klucz na końcu: „1B 2C 3A” albo „ABCA…”
    var keyUsed = 0;
    if (keyText.trim()) {
      var k = parseKey(keyText), byNr = {}, unique = numbered.every(function (x) { if (x.nr == null || byNr[x.nr]) return false; byNr[x.nr] = x.it; return true; });
      var all = []; sections.forEach(function (s) { all = all.concat(s.items); });
      var apply = function (it, a) { if (!it || it.type !== 'abc' || !(a >= 0) || a >= it.o.length) return; it.a = a; delete it.check; keyUsed++; };
      if (Object.keys(k.map).length) Object.keys(k.map).forEach(function (nr) { apply(unique ? byNr[nr] : all[nr - 1], k.map[nr]); });
      else k.seq.forEach(function (a, i) { apply(all[i], a); });
    }
    sections = sections.filter(function (s) { return s.items.length || s.instr; });
    var test = normTest({ title: title || 'Test z importu', sections: sections });
    return { test: test, keyUsed: keyUsed, stats: stats(test) };
  }

  /* -------------------------------- import: CSV -------------------------------- */
  function parseCSVRows(raw) {
    var text = String(raw || '').replace(/\r/g, '').replace(/^﻿/, '');
    var first = text.split('\n')[0] || '';
    var cnt = function (c) { return first.split(c).length - 1; };
    var d = cnt('\t') >= 1 ? '\t' : cnt(';') >= cnt(',') ? ';' : ',';
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; continue; }
      if (c === '"' && !f) { q = true; continue; }
      if (c === d) { row.push(f); f = ''; continue; }
      if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; continue; }
      f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.map(function (r) { return r.map(function (x) { return x.trim(); }); }).filter(function (r) { return r.some(Boolean); });
  }
  function parseCSV(raw) {
    var rows = parseCSVRows(raw);
    if (!rows.length) return { test: normTest({ title: 'Test z importu', sections: [] }), stats: stats({ sections: [] }), keyUsed: 0 };
    var head = rows[0].map(function (h) { return h.toLowerCase(); }), hasHead = head.some(function (h) { return /pytanie|question|treść|tresc|odpowied|answer|poprawn|correct/.test(h); });
    var colCorrect = hasHead ? head.findIndex(function (h) { return /poprawn|correct|klucz|key|right/.test(h); }) : -1;
    var colSec = hasHead ? head.findIndex(function (h) { return /zadanie|sekcja|section|polecenie|task/.test(h); }) : -1;
    var body = hasHead ? rows.slice(1) : rows, sections = [], byName = {};
    body.forEach(function (r) {
      var cells = r.slice(), secName = '';
      if (colSec >= 0) { secName = cells[colSec] || ''; }
      var correctRaw = '';
      if (colCorrect >= 0) correctRaw = cells[colCorrect] || '';
      var data = cells.filter(function (_, i) { return i !== colSec && i !== colCorrect; });
      while (data.length && !data[data.length - 1]) data.pop();
      if (colCorrect < 0 && data.length >= 4 && /^([A-Fa-f]|[1-6])$/.test(data[data.length - 1])) correctRaw = data.pop();
      var q = data[0] || '', opts = data.slice(1).filter(Boolean);
      var sec = byName[secName]; if (!sec) { sec = byName[secName] = newSection(secName); sections.push(sec); }
      if (opts.length >= 2) {
        var a = -1, cr = correctRaw.trim();
        if (/^[A-Fa-f]$/.test(cr)) a = L.indexOf(cr.toUpperCase());
        else if (/^[1-6]$/.test(cr)) a = +cr - 1;
        else if (cr) a = opts.map(function (o) { return o.toLowerCase(); }).indexOf(cr.toLowerCase());
        var it = { type: 'abc', q: q, o: opts.slice(0, 6), a: a >= 0 && a < Math.min(6, opts.length) ? a : 0 };
        if (a < 0 || a >= it.o.length || opts.length > 6) it.check = true;
        sec.items.push(it);
      } else if (q) sec.items.push({ type: 'open', q: q, ans: opts[0] || correctRaw || '', lines: 2 });
    });
    var test = normTest({ title: 'Test z importu', sections: sections });
    return { test: test, stats: stats(test), keyUsed: 0 };
  }

  /* ------------------------------- import: JSON / AI ------------------------------- */
  function parseJSON(raw) {
    var j = typeof raw === 'string' ? JSON.parse(raw) : raw;
    var t = j && j.kind === 'sowie-test' ? j.test : j;
    if (!t || !Array.isArray(t.sections)) throw new Error('To nie jest plik testu z Kreatora.');
    var test = normTest(Object.assign({}, t, { id: null }));
    return { test: test, stats: stats(test), keyUsed: 0 };
  }
  function exportJSON(t) { return JSON.stringify({ kind: 'sowie-test', v: 1, test: normTest(t) }, null, 1); }
  function fromAI(res, mode) {
    var sections = (res && Array.isArray(res.sections) ? res.sections : []).map(function (s) {
      return {
        instr: s.instr, text: s.text,
        items: (s.items || []).map(function (x) {
          var it = Object.assign({}, x);
          if (mode === 'convert' && x.src === 'ai') it.check = true;
          return it;
        })
      };
    });
    var test = normTest({ title: res && res.title, lang: res && res.lang, sections: sections });
    return { test: test, stats: stats(test) };
  }
  function appendTest(target, add) {   // dopisz sekcje z importu do istniejącego testu
    var t = normTest(target), a = normTest(add);
    var room = MAX_ITEMS - countItems(t), lost = 0;
    a.sections.forEach(function (s) {
      if (!s.items.length && !s.instr) return;
      if (s.items.length > room) { lost += s.items.length - Math.max(0, room); s.items = s.items.slice(0, Math.max(0, room)); }
      room -= s.items.length;
      if (s.items.length || s.instr) { s.id = uid('s'); s.items.forEach(function (it) { it.id = uid('q'); }); t.sections.push(s); }
    });
    t.sections = t.sections.filter(function (s, i) { return s.items.length || s.instr || s.text || i === 0; });
    t.n = countItems(t);
    return { test: t, lost: lost };
  }

  /* ---------------------- słówka i szybki test bez AI ---------------------- */
  function parseWords(raw) {   // „dog - pies”, „dog; pies”, „dog = pies”, „dog<TAB>pies”, „dog”
    var seen = {}, out = [];
    String(raw || '').replace(/\r/g, '').split('\n').forEach(function (line) {
      var l = line.replace(/^\s*(\d{1,3}[.)]|[-•])\s*/, '').trim(); if (!l) return;
      var m = l.split(/\s*(?:\t| – | — | - |=|;|:|→|->)\s*/);
      var t = one(m[0], 80), pl = one(m.slice(1).join(' / '), 120);
      if (!t) return;
      var k = (t + '|' + pl).toLowerCase(); if (seen[k]) return; seen[k] = 1;
      out.push({ t: t, pl: pl });
    });
    return out;
  }
  function quickVocab(words, opts) {
    opts = opts || {};
    var k = Math.max(2, Math.min(6, opts.options || 4)), count = Math.max(1, Math.min(60, opts.count || 20));
    var lang = LANG_PL[opts.lang] ? opts.lang : 'en', langPl = LANG_PL[lang];
    var rand = rng(opts.seed != null ? opts.seed : (Math.random() * 1e9) | 0);
    var pool = words.filter(function (w) { return w.t && w.pl; });
    if (pool.length < k) throw new Error('Za mało słówek z tłumaczeniem — potrzeba co najmniej ' + k + '.');
    var pick = shuffle(pool, rand).slice(0, count);
    var withSent = pick.filter(function (w) { return w.sent && new RegExp('(^|[^\\p{L}])' + w.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\p{L}]|$)', 'iu').test(w.sent); });
    var nGap = opts.gap === false ? 0 : Math.min(withSent.length, Math.floor(pick.length / 3));
    var gapSet = shuffle(withSent, rand).slice(0, nGap);
    var rest = pick.filter(function (w) { return gapSet.indexOf(w) < 0; });
    var half = Math.ceil(rest.length / 2);
    // 🎯 złe odpowiedzi podobne do dobrej (distractors.js, gdy jest na stronie): kształt, część mowy, pisownia —
    // najpierw z wybranych rozdziałów, a gdy trzeba z całego podręcznika (opts.wide); bez synonimów i bez literówek
    var G = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
    var pairs = pool.map(function (w) { return [w.pl, w.t]; });
    var low = function (v) { return String(v == null ? '' : v).trim().toLowerCase(); };
    var distract = function (w, field) {
      var pf = field === 'pl' ? 't' : 'pl', seen = {}, res = [];
      seen[low(w[field])] = 1;
      pool.forEach(function (x) { if (low(x[pf]) === low(w[pf])) seen[low(x[field])] = 1; });   // synonimy — też poprawne
      if (typeof G.generateDistractors === 'function') {
        try {
          G.generateDistractors(w[field], pairs, k - 1, field === 'pl' ? 0 : 1, { wide: opts.wide || [], prompt: w[pf], typos: false })
            .forEach(function (v) { var key = low(v); if (!seen[key] && res.length < k - 1) { seen[key] = 1; res.push(v); } });
        } catch (e) { /* zostaje losowanie poniżej */ }
      }
      var others = shuffle(pool.filter(function (x) { return x !== w; }), rand);
      for (var i = 0; i < others.length && res.length < k - 1; i++) { var v = others[i][field], key = low(v); if (!seen[key]) { seen[key] = 1; res.push(v); } }
      return res;
    };
    var mk = function (w, q, field) {
      var o = distract(w, field); if (o.length < k - 1) return null;
      var pos = Math.floor(rand() * k); o.splice(pos, 0, w[field]);
      return { type: 'abc', q: q, o: o, a: pos };
    };
    var s1 = newSection('Wybierz poprawne tłumaczenie na język ' + langPl + '.'), s2 = newSection('Wybierz poprawne znaczenie po polsku.'), s3 = newSection('Uzupełnij zdania — wybierz brakujące słowo.');
    rest.slice(0, half).forEach(function (w) { var it = mk(w, '„' + w.pl + '”', 't'); if (it) s1.items.push(it); });
    rest.slice(half).forEach(function (w) { var it = mk(w, w.t, 'pl'); if (it) s2.items.push(it); });
    gapSet.forEach(function (w) {
      var re = new RegExp('(^|[^\\p{L}])(' + w.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')([^\\p{L}]|$)', 'iu');
      var it = mk(w, w.sent.replace(re, '$1___$3'), 't'); if (it) s3.items.push(it);
    });
    var test = normTest({ title: opts.title || 'Test ze słówek', lang: lang, sections: [s1, s2, s3].filter(function (s) { return s.items.length; }) });
    return { test: test, stats: stats(test) };
  }

  /* --------------------------------- wydruk --------------------------------- */
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function optsHTML(it) {
    var maxLen = it.o.reduce(function (m, v) { return Math.max(m, String(v).length); }, 0);
    var cols = maxLen <= 14 ? Math.min(it.o.length, it.o.length > 4 ? 3 : 4) : maxLen <= 30 ? 2 : 1;
    return '<div class="tk-opts" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' +
      it.o.map(function (v, j) { return '<div class="tk-opt"><b>' + L[j] + '.</b> ' + nl2br(v) + '</div>'; }).join('') + '</div>';
  }
  function sheetHTML(vt, opts) {
    opts = opts || {};
    var card = vt.answerOn !== 'sheet';
    var fl = flatten(vt), nrOf = {}; fl.forEach(function (f) { nrOf[f.it.id] = f.nr; });
    var nClosed = fl.filter(function (f) { return f.it.type === 'abc'; }).length, nOpen = fl.length - nClosed;
    var h = '<div class="tk-sheet">';
    h += '<div class="tk-head"><div class="tk-title">' + esc(vt.title) + '</div>' + (vt.version ? '<div class="tk-ver">Wersja ' + esc(vt.version) + '</div>' : '') + '</div>';
    h += '<div class="tk-who"><span>Imię i nazwisko: <i></i></span><span>Klasa: <i class="s"></i></span><span>Data: <i class="s"></i></span><span class="tk-pts">Punkty: <i class="s"></i> / ' + fl.length + '</span></div>';
    h += '<div class="tk-info">' + (card && nClosed
      ? '✏️ Odpowiedzi w zadaniach zamkniętych zaznacz na <b>karcie odpowiedzi' + (vt.version ? ' (wersja ' + esc(vt.version) + ')' : '') + '</b> — zamaluj całą kratkę.' + (nOpen ? ' Odpowiedzi w zadaniach otwartych wpisz w teście.' : '')
      : '✏️ Zakreśl literę poprawnej odpowiedzi.' + (nOpen ? ' Odpowiedzi w zadaniach otwartych wpisz w wykropkowane miejsca.' : '')) +
      '</div>';
    vt.sections.forEach(function (sec) {
      if (!sec.items.length && !sec.instr && !sec.text) return;
      h += '<section class="tk-sec">';
      if (sec.instr) h += '<h3 class="tk-instr">' + nl2br(sec.instr) + '</h3>';
      if (sec.text) h += '<div class="tk-text">' + nl2br(sec.text) + '</div>';
      var shared = sharedOptions(sec) && sec.items[0].o.length >= 3;   // „dopasuj” — jedna lista odpowiedzi (prawda / fałsz: przy każdym zdaniu)
      if (shared) h += '<div class="tk-shared">' + optsHTML(sec.items[0]) + '</div>';
      sec.items.forEach(function (it) {
        h += '<div class="tk-q"><div class="tk-nr">' + nrOf[it.id] + '.</div><div class="tk-body">';
        if (it.q) h += '<div class="tk-qt">' + nl2br(it.q) + '</div>';
        if (it.type === 'abc' && !shared) h += optsHTML(it);
        if (it.type === 'abc' && shared) h += '<div class="tk-match">' + it.o.map(function (_, j) { return '<span>' + L[j] + '</span>'; }).join('') + '</div>';
        if (it.type === 'open') { var n = it.lines == null ? 2 : it.lines; for (var i = 0; i < n; i++) h += '<div class="tk-line"></div>'; }
        h += '</div></div>';
      });
      h += '</section>';
    });
    h += '<div class="tk-foot">© 2026 Sowie Fiszki · Test Skaner</div></div>';
    return h;
  }
  function keyHTML(vts, opts) {
    opts = opts || {};
    var h = '<div class="tk-sheet tk-key">';
    vts.forEach(function (vt, vi) {
      var fl = flatten(vt);
      h += '<div class="tk-head"' + (vi ? ' style="break-before:page;page-break-before:always;margin-top:26px"' : '') + '><div class="tk-title">🔑 Klucz odpowiedzi — ' + esc(vt.title) + '</div>' + (vt.version ? '<div class="tk-ver">Wersja ' + esc(vt.version) + '</div>' : '') + '</div>';
      h += '<div class="tk-info">Zadań: ' + fl.length + ' · zamkniętych: ' + fl.filter(function (f) { return f.it.type === 'abc'; }).length + ' (liczy skaner) · otwartych: ' + fl.filter(function (f) { return f.it.type === 'open'; }).length + ' (ocenia nauczyciel)</div>';
      h += '<div class="tk-grid">' + fl.map(function (f) { return '<span><b>' + f.nr + '.</b> ' + (f.it.type === 'open' ? '✎' : L[f.it.a]) + '</span>'; }).join('') + '</div>';
      h += '<table class="tk-ktab"><thead><tr><th>Nr</th><th>Pytanie</th><th>Odpowiedź</th></tr></thead><tbody>';
      fl.forEach(function (f) {
        var it = f.it, q = it.q || (f.sec.instr || '');
        var ans = it.type === 'open' ? (it.ans ? nl2br(it.ans) : '<i>ocenia nauczyciel</i>') : '<b>' + L[it.a] + '.</b> ' + nl2br(it.o[it.a] || '');
        h += '<tr><td>' + f.nr + '.</td><td>' + nl2br(q.length > 160 ? q.slice(0, 157) + '…' : q) + '</td><td>' + ans + (opts.explain && it.e ? '<div class="tk-e">' + nl2br(it.e) + '</div>' : '') + '</td></tr>';
      });
      h += '</tbody></table>';
    });
    h += '<div class="tk-foot">© 2026 Sowie Fiszki · Test Skaner</div></div>';
    return h;
  }

  var TSK = {
    LETTERS: L, MAX_ITEMS: MAX_ITEMS, LANG_PL: LANG_PL,
    uid: uid, uuid: uuid, esc: esc, newItem: newItem, newSection: newSection, blankTest: blankTest, normTest: normTest, countItems: countItems, stats: stats,
    makeVersion: makeVersion, flatten: flatten, cardTasks: cardTasks, keyLetters: keyLetters, sharedOptions: sharedOptions,
    parseText: parseText, parseCSV: parseCSV, parseCSVRows: parseCSVRows, parseJSON: parseJSON, exportJSON: exportJSON, fromAI: fromAI, appendTest: appendTest,
    parseWords: parseWords, quickVocab: quickVocab, sheetHTML: sheetHTML, keyHTML: keyHTML
  };
  root.TSK = TSK;
  if (typeof module !== 'undefined' && module.exports) module.exports = TSK;
})(typeof window !== 'undefined' ? window : globalThis);
