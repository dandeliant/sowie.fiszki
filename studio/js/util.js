/* ============================================================
   💼 Studio — util.js
   Drobne narzędzia: kwoty, daty, odmiana, kwota słownie, święta,
   CSV dla księgowej. Bez zależności (działa też w Node — testy).
   ============================================================ */
(function (root) {
  'use strict';
  const ST = root.ST = root.ST || {};

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = (p) => (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const round2 = (n) => {
    const x = Number(n) || 0;
    const r = Math.round(x * 100 + (x >= 0 ? 1e-7 : -1e-7)) / 100;
    return r === 0 ? 0 : r;   // bez „-0,00”
  };
  const sum = (arr, f) => round2((arr || []).reduce((t, x) => t + (Number(f ? f(x) : x) || 0), 0));

  /* ---------- kwoty ---------- */
  const NF = (typeof Intl !== 'undefined') ? new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : null;
  const NF0 = (typeof Intl !== 'undefined') ? new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 }) : null;
  // „1 234,56 zł” — grupowanie także dla 4 cyfr (Intl w pl-PL go nie robi)
  function group(str) {
    const neg = str[0] === '-' ? '-' : '';
    const s = neg ? str.slice(1) : str;
    const [i, d] = s.split(',');
    return neg + i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (d != null ? ',' + d : '');
  }
  function amount(n) {
    const v = round2(n);
    const s = NF ? NF.format(v).replace(/\s/g, '') : v.toFixed(2).replace('.', ',');
    return group(s);
  }
  const money = (n) => amount(n) + ' zł';
  const money0 = (n) => group(NF0 ? NF0.format(Math.round(Number(n) || 0)).replace(/\s/g, '') : String(Math.round(Number(n) || 0))) + ' zł';
  /** do CSV: 1234,56 (bez grupowania, przecinek dziesiętny) */
  const num2 = (n) => round2(n).toFixed(2).replace('.', ',');
  /** „1 234,56” / „1234.56” / „1 234 zł” → 1234.56 (NaN = źle wpisane) */
  function parseAmount(v) {
    if (typeof v === 'number') return v;
    let s = String(v == null ? '' : v).trim().replace(/zł|pln/ig, '').replace(/[\s ]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') !== -1 && s.indexOf('.') !== -1) s = s.replace(/\./g, '');   // 1.234,56
    s = s.replace(',', '.');
    if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
    return round2(parseFloat(s));
  }

  /* ---------- daty (lokalnie, format YYYY-MM-DD) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const today = () => iso(new Date());
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const isDate = (s) => !!parse(s) && iso(parse(s)) === String(s).slice(0, 10);
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const fmtDate = (s) => { const d = parse(s); return d ? pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() : ''; };
  const yearOf = (s) => +String(s).slice(0, 4);
  const monthOf = (s) => +String(s).slice(5, 7);
  const quarterOf = (s) => Math.ceil(monthOf(s) / 3);
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
  const daysInYear = (y) => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
  const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
  const MONTHS_GEN = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  const MONTHS_SHORT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
  const QUARTERS = ['I', 'II', 'III', 'IV'];
  const fmtLong = (s) => { const d = parse(s); return d ? d.getDate() + ' ' + MONTHS_GEN[d.getMonth()] + ' ' + d.getFullYear() : ''; };
  const quarterRange = (y, q) => [y + '-' + pad(q * 3 - 2) + '-01', iso(new Date(y, q * 3, 0))];

  /* ---------- odmiana ---------- */
  function plural(n, forms) {
    n = Math.abs(Math.floor(Number(n) || 0));
    if (n === 1) return forms[0];
    const d = n % 10, dd = n % 100;
    return (d >= 2 && d <= 4 && !(dd >= 12 && dd <= 14)) ? forms[1] : forms[2];
  }

  /* ---------- kwota słownie ---------- */
  const ONES = ['', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć'];
  const TEENS = ['dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'];
  const TENS = ['', '', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt', 'sześćdziesiąt', 'siedemdziesiąt', 'osiemdziesiąt', 'dziewięćdziesiąt'];
  const HUNDREDS = ['', 'sto', 'dwieście', 'trzysta', 'czterysta', 'pięćset', 'sześćset', 'siedemset', 'osiemset', 'dziewięćset'];
  const GROUPS = [null, ['tysiąc', 'tysiące', 'tysięcy'], ['milion', 'miliony', 'milionów'], ['miliard', 'miliardy', 'miliardów']];
  function triple(n) {
    const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10;
    const w = [HUNDREDS[h]];
    if (t === 1) w.push(TEENS[o]); else { w.push(TENS[t]); w.push(ONES[o]); }
    return w.filter(Boolean).join(' ');
  }
  function intWords(n) {
    n = Math.floor(Math.abs(n));
    if (n === 0) return 'zero';
    const parts = [];
    let g = 0;
    while (n > 0 && g < GROUPS.length) {
      const t = n % 1000;
      if (t) parts.unshift(g === 0 ? triple(t) : (t === 1 ? GROUPS[g][0] : triple(t) + ' ' + plural(t, GROUPS[g])));
      n = Math.floor(n / 1000); g++;
    }
    return parts.join(' ');
  }
  /** 123.5 → „sto dwadzieścia trzy złote 50/100” */
  function slownie(v) {
    const cents = Math.round(Math.abs(Number(v) || 0) * 100);
    const zl = Math.floor(cents / 100), gr = cents % 100;
    return (Number(v) < 0 ? 'minus ' : '') + intWords(zl) + ' ' + plural(zl, ['złoty', 'złote', 'złotych']) + ' ' + pad(gr) + '/100';
  }

  /* ---------- święta i dni robocze (terminy przesuwają się na następny dzień roboczy) ---------- */
  function easter(y) {   // algorytm Meeusa/Jonesa/Butchera
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  const _hol = {};
  function holidays(y) {
    if (_hol[y]) return _hol[y];
    const e = easter(y);
    const rel = (n) => { const d = new Date(e); d.setDate(d.getDate() + n); return iso(d); };
    const fixed = ['01-01', '01-06', '05-01', '05-03', '08-15', '11-01', '11-11', '12-25', '12-26'];
    if (y >= 2025) fixed.push('12-24');   // Wigilia — dzień wolny od 2025 r.
    const set = new Set(fixed.map((md) => y + '-' + md).concat([rel(0), rel(1), rel(49), rel(60)]));
    _hol[y] = set;
    return set;
  }
  const isWorkday = (s) => { const d = parse(s); const wd = d.getDay(); return wd !== 0 && wd !== 6 && !holidays(d.getFullYear()).has(s); };
  /** termin w sobotę / niedzielę / święto → najbliższy następny dzień roboczy (Ordynacja podatkowa art. 12 § 5) */
  function nextWorkday(s) { let x = s; for (let i = 0; i < 10 && !isWorkday(x); i++) x = addDays(x, 1); return x; }

  /* ---------- CSV dla księgowej: UTF-8 z BOM, średniki, kwoty z przecinkiem ---------- */
  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[;"\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  const csv = (rows) => '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
  function download(name, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  ST.U = {
    esc, uid, round2, sum, amount, money, money0, num2, parseAmount,
    pad, iso, today, parse, isDate, addDays, fmtDate, fmtLong, yearOf, monthOf, quarterOf, quarterRange, daysBetween, daysInYear,
    MONTHS, MONTHS_GEN, MONTHS_SHORT, QUARTERS, plural, intWords, slownie, easter, holidays, isWorkday, nextWorkday,
    csv, csvCell, download
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ST.U;
})(typeof window !== 'undefined' ? window : globalThis);
