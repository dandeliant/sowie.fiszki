/* =========================================================================
   importers.js — import z Plannera Excel (.xlsx), CSV oraz eksport CSV.
   Plik .xlsx to archiwum ZIP z plikami XML. Rozpakowujemy je bez bibliotek,
   korzystając z wbudowanego w przeglądarkę DecompressionStream('deflate-raw').
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U;

  /* ---------- ZIP ---------- */
  function readZipEntries(buffer) {
    const view = new DataView(buffer);
    const len = buffer.byteLength;
    let eocd = -1;
    for (let i = len - 22; i >= Math.max(0, len - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Plik nie jest poprawnym archiwum .xlsx (brak katalogu ZIP).');
    const count = view.getUint16(eocd + 10, true);
    let offset = view.getUint32(eocd + 16, true);
    const entries = {};
    const decoder = new TextDecoder('utf-8');
    for (let n = 0; n < count; n++) {
      if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('Uszkodzony katalog archiwum .xlsx.');
      const method = view.getUint16(offset + 10, true);
      const compSize = view.getUint32(offset + 20, true);
      const nameLen = view.getUint16(offset + 28, true);
      const extraLen = view.getUint16(offset + 30, true);
      const commentLen = view.getUint16(offset + 32, true);
      const localOffset = view.getUint32(offset + 42, true);
      const name = decoder.decode(new Uint8Array(buffer, offset + 46, nameLen));
      entries[name] = { method, compSize, localOffset };
      offset += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }
  async function readZipFile(buffer, entries, name) {
    const e = entries[name];
    if (!e) return null;
    const view = new DataView(buffer);
    if (view.getUint32(e.localOffset, true) !== 0x04034b50) throw new Error('Uszkodzony wpis archiwum: ' + name);
    const start = e.localOffset + 30 + view.getUint16(e.localOffset + 26, true) + view.getUint16(e.localOffset + 28, true);
    const data = new Uint8Array(buffer, start, e.compSize);
    if (e.method === 0) return new TextDecoder('utf-8').decode(data);
    if (e.method !== 8) throw new Error('Nieobsługiwana metoda kompresji w pliku .xlsx.');
    if (typeof global.DecompressionStream !== 'function') throw new Error('Ta przeglądarka nie obsługuje rozpakowywania .xlsx. Użyj aktualnej przeglądarki albo importu CSV.');
    const stream = new Blob([data]).stream().pipeThrough(new global.DecompressionStream('deflate-raw'));
    return new Response(stream).text();
  }

  /* ---------- XLSX ---------- */
  function colIndex(ref) {
    const letters = /^[A-Z]+/.exec(ref)[0];
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  function parseXml(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Uszkodzony plik XML wewnątrz .xlsx.');
    return doc;
  }
  const byTag = (node, tag) => Array.from(node.getElementsByTagNameNS('*', tag));

  /** Zwraca {sheetName: [[komórki wiersza]]} — wartości: string | number | boolean. */
  async function readXlsx(buffer) {
    const entries = readZipEntries(buffer);
    const wbXml = await readZipFile(buffer, entries, 'xl/workbook.xml');
    if (!wbXml) throw new Error('W archiwum brakuje pliku xl/workbook.xml — to nie jest skoroszyt Excela.');
    const relsXml = await readZipFile(buffer, entries, 'xl/_rels/workbook.xml.rels');
    const sstXml = await readZipFile(buffer, entries, 'xl/sharedStrings.xml');
    const shared = sstXml ? byTag(parseXml(sstXml), 'si').map((si) => byTag(si, 't').filter((t) => !(t.parentNode && t.parentNode.localName === 'rPh')).map((t) => t.textContent).join('')) : [];
    const rels = {};
    if (relsXml) byTag(parseXml(relsXml), 'Relationship').forEach((r) => { rels[r.getAttribute('Id')] = r.getAttribute('Target'); });
    const sheets = {};
    for (const s of byTag(parseXml(wbXml), 'sheet')) {
      const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      let target = rels[rid] || '';
      target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
      const xml = await readZipFile(buffer, entries, target);
      if (!xml) continue;
      const rows = [];
      byTag(parseXml(xml), 'row').forEach((row) => {
        const r = parseInt(row.getAttribute('r'), 10) - 1;
        const cells = [];
        byTag(row, 'c').forEach((c) => {
          const ref = c.getAttribute('r');
          if (!ref) return;
          const type = c.getAttribute('t');
          const vNode = byTag(c, 'v')[0];
          let value = vNode ? vNode.textContent : '';
          if (type === 's') value = shared[+value] || '';
          else if (type === 'b') value = value === '1';
          else if (type === 'inlineStr') value = byTag(c, 't').map((t) => t.textContent).join('');
          else if (type === 'str' || type === 'e') value = String(value);
          else if (value !== '') value = Number(value);
          cells[colIndex(ref)] = value;
        });
        rows[r] = cells;
      });
      sheets[s.getAttribute('name')] = rows;
    }
    return sheets;
  }

  function excelSerialToISO(v) {
    if (typeof v === 'number' && v > 20000 && v < 80000) return U.toISO(new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000));
    if (typeof v === 'string') { const p = U.parseNaturalDate(v); return p || ''; }
    return '';
  }
  function hash(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16);
  }
  function truthy(v) { return v === true || v === 1 || /^(1|true|prawda|tak|x|✓|wykonane|zrobione|done|yes)$/i.test(String(v || '').trim()); }

  /** Tytuł = pierwsza niepusta linia (skrócona), pełny tekst trafia do opisu. */
  function splitText(text) {
    const clean = String(text || '').replace(/\r\n?/g, '\n').trim();
    const lines = clean.split('\n').map((l) => l.trim()).filter(Boolean);
    const first = lines[0] || '';
    const urls = U.extractUrls(first);
    // Adresy URL nie trafiają do tytułu — zostają w opisie i na liście linków
    let title = urls.reduce((acc, u) => acc.split(u).join(' '), first).replace(/\s+/g, ' ').replace(/^[\s\-–—:;,|]+|[\s\-–—:;,|]+$/g, '').trim();
    const hadUrl = urls.length > 0;
    if (hadUrl) {
      // Nazwa pliku z adresu (np. „E-book-projekt.pdf”) mówi więcej niż sama domena
      const seg = decodeURIComponent((urls[0].split(/[?#]/)[0].split('/').pop() || '')).replace(/[-_]+/g, ' ').trim();
      const label = /\.[a-z0-9]{2,5}$/i.test(seg) ? seg : U.hostOf(urls[0]);
      const letters = title.replace(/[^\p{L}\p{N}]/gu, '').length;
      if (letters < 3) title = 'Link: ' + label;
      else if (letters < 12) title = `${label} — ${title}`;
    } else if (title.replace(/[^\p{L}\p{N}]/gu, '').length < 3) title = first;
    let truncated = false;
    if (title.length > 120) { title = title.slice(0, 117).replace(/\s+\S*$/, '') + '…'; truncated = true; }
    const description = lines.length > 1 || truncated || hadUrl ? clean : '';
    return { title, description };
  }

  /** Zamienia wiersze arkusza TO DO na kandydatów do importu. */
  function candidatesFromRows(rows, source) {
    let header = -1, dateCol = 1, taskCol = 3, doneCol = -1, delCol = -1;
    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const row = rows[r] || [];
      const texts = row.map((c) => U.norm(typeof c === 'string' ? c : ''));
      const d = texts.findIndex((t) => /^(date|data|termin)$/.test(t));
      const k = texts.findIndex((t) => /(task|zadanie|opis|tytul)/.test(t));
      if (d >= 0 && k >= 0) {
        header = r; dateCol = d; taskCol = k;
        delCol = texts.findIndex((t) => /^(usun|usuniete|delete|deleted)$/.test(t));
        doneCol = texts.findIndex((t) => /^(wykonane|done|zrobione|status)$/.test(t));
        break;
      }
    }
    if (doneCol < 0) doneCol = taskCol + 1 === delCol ? -1 : taskCol + 1;
    if (delCol < 0) delCol = taskCol + 2;
    const out = [];
    for (let r = header + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row) continue;
      const raw = row[taskCol];
      const text = typeof raw === 'string' ? raw : raw === undefined || raw === null || typeof raw === 'boolean' ? '' : String(raw);
      if (!text.trim()) continue;
      const date = excelSerialToISO(row[dateCol]);
      const { title, description } = splitText(text);
      out.push({
        row: r + 1, date, text: text.trim(), title, description, links: U.extractUrls(text),
        done: doneCol >= 0 ? truthy(row[doneCol]) : false,
        deleted: delCol >= 0 ? truthy(row[delCol]) : false,
        key: `${source}:${date}|${hash(U.norm(text))}`
      });
    }
    return out;
  }

  async function parseXlsxFile(file) {
    const buffer = await file.arrayBuffer();
    const sheets = await readXlsx(buffer);
    const names = Object.keys(sheets);
    if (!names.length) throw new Error('Skoroszyt nie zawiera arkuszy.');
    const name = names.find((n) => U.norm(n) === 'to do') || names.find((n) => /to ?do|zadania/i.test(n)) || names[0];
    return { sheet: name, sheets: names, candidates: candidatesFromRows(sheets[name], 'xlsx') };
  }

  /* ---------- CSV ---------- */
  function parseCSV(text) {
    text = String(text || '').replace(/^﻿/, '');
    const firstLine = text.split('\n')[0] || '';
    const delim = [';', '\t', ','].map((d) => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  /** CSV: rozpoznaje eksport z organizera lub prosty układ „data; opis; wykonane; usunięte”. */
  function candidatesFromCSV(text) {
    const rows = parseCSV(text);
    if (!rows.length) throw new Error('Plik CSV jest pusty.');
    const head = rows[0].map((h) => U.norm(h));
    const find = (re) => head.findIndex((h) => re.test(h));
    const titleCol = find(/^(tytul|title|zadanie|task)$/);
    const descCol = find(/^(opis|description|tresc)$/);
    const dateCol = find(/^(termin|data|date|due)$/);
    const doneCol = find(/^(wykonane|done|status|zrobione)$/);
    const delCol = find(/^(usuniete|usun|deleted)$/);
    const areaCol = find(/^(obszar|area)$/);
    const catCol = find(/^(kategoria|podkategoria|category)$/);
    const prioCol = find(/^(priorytet|priority)$/);
    const tagsCol = find(/^(tagi|tags)$/);
    const hasHeader = titleCol >= 0 || descCol >= 0 || dateCol >= 0;
    const body = hasHeader ? rows.slice(1) : rows;
    return body.map((r, i) => {
      const titleRaw = titleCol >= 0 ? r[titleCol] : '';
      const descRaw = descCol >= 0 ? r[descCol] : hasHeader ? '' : r[1];
      const text = [titleRaw, descRaw].filter((x) => x && String(x).trim()).join('\n');
      if (!text.trim()) return null;
      const split = splitText(titleRaw && String(titleRaw).trim() ? titleRaw : text);
      const dateRaw = dateCol >= 0 ? r[dateCol] : hasHeader ? '' : r[0];
      const statusRaw = doneCol >= 0 ? r[doneCol] : hasHeader ? '' : r[2];
      return {
        row: i + (hasHeader ? 2 : 1), date: dateRaw ? U.parseNaturalDate(dateRaw) || '' : '', text: text.trim(),
        title: split.title, description: titleRaw && descRaw ? String(descRaw) : split.description, links: U.extractUrls(text),
        done: truthy(statusRaw), deleted: delCol >= 0 ? truthy(r[delCol]) : hasHeader ? false : truthy(r[3]),
        area: areaCol >= 0 ? (/szko|school/i.test(r[areaCol]) ? 'school' : /pryw|private/i.test(r[areaCol]) ? 'private' : '') : '',
        subcategory: catCol >= 0 ? String(r[catCol] || '').trim() : '',
        priority: prioCol >= 0 ? ({ niski: 'low', normalny: 'normal', wysoki: 'high', pilny: 'urgent' })[U.norm(r[prioCol])] || '' : '',
        tags: tagsCol >= 0 ? String(r[tagsCol] || '').split(',').map((x) => x.trim()).filter(Boolean) : [],
        key: `csv:${dateRaw ? U.parseNaturalDate(dateRaw) || '' : ''}|${hash(U.norm(text))}`
      };
    }).filter(Boolean);
  }

  /** Oznacza duplikaty: wcześniej zaimportowane, istniejące zadania, powtórzenia w pliku. */
  function markDuplicates(candidates, state) {
    const keys = new Set(state.importKeys);
    const existing = new Set(state.tasks.map((t) => U.norm(t.title) + '|' + t.dueDate));
    const seen = new Set();
    candidates.forEach((c) => {
      c.duplicate = keys.has(c.key) || existing.has(U.norm(c.title) + '|' + c.date) || seen.has(c.key);
      seen.add(c.key);
    });
    return candidates;
  }

  /** Dodaje wybrane pozycje jako zadania i zwraca raport. */
  function importCandidates(candidates, opts) {
    const state = Org.Store.get();
    const report = { added: 0, skipped: 0, duplicates: 0, errors: [] };
    candidates.forEach((c) => {
      if (!c.selected) { report.skipped += 1; return; }
      if (c.duplicate && !opts.allowDuplicates) { report.duplicates += 1; return; }
      try {
        const area = c.area || opts.area || 'private';
        Org.Store.addTask({
          title: c.title, description: c.description, area,
          subcategory: c.subcategory || (area === opts.area ? opts.subcategory : '') || '',
          projectId: opts.projectId || '', dueDate: c.date, priority: c.priority || 'normal',
          status: c.done ? 'done' : 'todo', tags: (c.tags || []).concat(opts.tag ? [opts.tag] : []),
          links: c.links.map((url) => ({ url, title: U.hostOf(url) })), source: opts.source || 'xlsx', importKey: c.key
        }, { silent: true });
        if (!state.importKeys.includes(c.key)) state.importKeys.push(c.key);
        report.added += 1;
      } catch (e) {
        report.errors.push(`Wiersz ${c.row}: ${e.message}`);
      }
    });
    Org.Store.commit('import');
    return report;
  }

  /* ---------- Eksport CSV ---------- */
  function csvCell(v) {
    const s = v === null || v === undefined ? '' : String(v);
    // Ochrona przed wstrzykiwaniem formuł w arkuszach kalkulacyjnych
    const safe = /^[=+\-@]/.test(s) ? "'" + s : s;
    return /[";\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
  }
  function tasksToCSV(tasks, state) {
    const S = Org.Store;
    const head = ['ID', 'Tytuł', 'Opis', 'Obszar', 'Kategoria', 'Projekt', 'Klasa', 'Data rozpoczęcia', 'Termin', 'Dzień tygodnia', 'Godzina', 'Priorytet', 'Status', 'Czas (min)', 'Energia', 'Miejsce', 'Osoba', 'Tagi', 'Linki', 'Notatki', 'Podzadania', 'Ważne', 'Powtarzanie', 'Utworzono', 'Zmieniono', 'Ukończono'];
    const lines = [head.map(csvCell).join(';')];
    tasks.forEach((t) => {
      const p = state.projects.find((x) => x.id === t.projectId);
      lines.push([
        t.id, t.title, t.description, S.AREAS[t.area], t.subcategory, p ? p.name : '', S.className(t.classId), U.fmtDate(t.startDate), U.fmtDate(t.dueDate),
        t.dueDate ? U.dayName(t.dueDate) : '', t.time, S.label(S.PRIORITIES, t.priority), S.label(S.STATUSES, t.status), t.estimate || '',
        S.label(S.ENERGY, t.energy), t.location, t.person, t.tags.join(', '), t.links.map((l) => l.url).join(' '), t.notes,
        t.subtasks.map((s) => (s.done ? '[x] ' : '[ ] ') + s.title).join(' | '), t.important ? 'tak' : 'nie', S.label(S.RECURRENCE, t.recurrence.type),
        U.fmtDateTime(t.createdAt), U.fmtDateTime(t.updatedAt), t.completedAt ? U.fmtDateTime(t.completedAt) : ''
      ].map(csvCell).join(';'));
    });
    return '﻿' + lines.join('\r\n');
  }

  Org.Import = { readZipEntries, readXlsx, parseXlsxFile, candidatesFromRows, candidatesFromCSV, parseCSV, markDuplicates, importCandidates, tasksToCSV, excelSerialToISO, splitText };
})(typeof window !== 'undefined' ? window : globalThis);
