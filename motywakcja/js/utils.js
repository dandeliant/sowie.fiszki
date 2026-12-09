/* =========================================================================
   utils.js — funkcje pomocnicze: daty (Europe/Warsaw), formatowanie,
   bezpieczne wyświetlanie tekstu, linki, identyfikatory.
   Wszystkie daty w modelu danych są łańcuchami "RRRR-MM-DD".
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const TZ = 'Europe/Warsaw';

  const DAY_NAMES = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'];
  const DAY_SHORT = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];
  const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
  const MONTHS_GEN = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];

  /* ---------- Identyfikatory ---------- */
  function uid(prefix) {
    let core;
    if (global.crypto && typeof global.crypto.randomUUID === 'function') core = global.crypto.randomUUID().replace(/-/g, '').slice(0, 16);
    else core = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    return (prefix ? prefix + '_' : '') + core;
  }

  /* ---------- Bezpieczeństwo HTML ---------- */
  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------- Daty ---------- */
  const partsFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  });

  /** Aktualny moment w strefie Europe/Warsaw: {date:'RRRR-MM-DD', time:'GG:MM', hour} */
  function nowWarsaw(d) {
    const parts = {};
    partsFmt.formatToParts(d || new Date()).forEach((p) => { parts[p.type] = p.value; });
    const hour = parts.hour === '24' ? '00' : parts.hour;
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${hour}:${parts.minute}`, hour: parseInt(hour, 10) };
  }
  let todayOverride = null; // używane wyłącznie w testach
  function today() { return todayOverride || nowWarsaw().date; }
  function setTodayOverride(iso) { todayOverride = iso || null; }

  function isISO(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseISO(s)); }
  function parseISO(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return NaN;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return NaN;
    return d;
  }
  function toISO(d) {
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }
  function ymd(y, m, d) { return toISO(new Date(Date.UTC(y, m - 1, d))); }
  function addDays(iso, n) { const d = parseISO(iso); d.setUTCDate(d.getUTCDate() + n); return toISO(d); }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) { return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }
  /** Dodaje miesiące; anchorDay pozwala wrócić do 31. po krótszym miesiącu. */
  function addMonths(iso, n, anchorDay) {
    const d = parseISO(iso);
    let y = d.getUTCFullYear();
    let m = d.getUTCMonth() + 1 + n;
    y += Math.floor((m - 1) / 12);
    m = ((m - 1) % 12 + 12) % 12 + 1;
    const day = Math.min(anchorDay || d.getUTCDate(), daysInMonth(y, m));
    return ymd(y, m, day);
  }
  function diffDays(fromIso, toIsoStr) { return Math.round((parseISO(toIsoStr) - parseISO(fromIso)) / 86400000); }
  /** Dzień tygodnia 1 = poniedziałek … 7 = niedziela */
  function weekday(iso) { const w = parseISO(iso).getUTCDay(); return w === 0 ? 7 : w; }
  function startOfWeek(iso) { return addDays(iso, 1 - weekday(iso)); }
  function startOfMonth(iso) { return iso.slice(0, 8) + '01'; }
  function endOfMonth(iso) { const [y, m] = iso.split('-').map(Number); return ymd(y, m, daysInMonth(y, m)); }
  function monthLabel(y, m) { return `${cap(MONTHS[m - 1])} ${y}`; }

  function fmtDate(iso) { if (!isISO(iso)) return ''; const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; }
  function fmtDateShort(iso) { if (!isISO(iso)) return ''; const [, m, d] = iso.split('-'); return `${d}.${m}`; }
  function dayName(iso) { return isISO(iso) ? DAY_NAMES[weekday(iso) - 1] : ''; }
  function fmtDateLong(iso) {
    if (!isISO(iso)) return '';
    const [y, m, d] = iso.split('-').map(Number);
    return `${dayName(iso)}, ${d} ${MONTHS_GEN[m - 1]} ${y}`;
  }
  function fmtDateTime(ts) {
    if (!ts) return '';
    const n = nowWarsaw(new Date(ts));
    return `${fmtDate(n.date)}, ${n.time}`;
  }
  function isoFromTimestamp(ts) { return ts ? nowWarsaw(new Date(ts)).date : ''; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  /* ---------- Polska odmiana liczebników ---------- */
  function plural(n, one, few, many) {
    const a = Math.abs(n);
    if (a === 1) return one;
    const l10 = a % 10, l100 = a % 100;
    if (l10 >= 2 && l10 <= 4 && !(l100 >= 12 && l100 <= 14)) return few;
    return many;
  }
  function fmtDuration(min) {
    min = Number(min) || 0;
    if (min <= 0) return '';
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60), r = min % 60;
    return r ? `${h} godz. ${r} min` : `${h} godz.`;
  }

  /* ---------- Rozpoznawanie dat w języku naturalnym ---------- */
  function stripPl(s) {
    return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  }
  const DAY_PATTERNS = [
    [1, /^(poniedzialek|pon|pn)$/], [2, /^(wtorek|wt)$/], [3, /^(sroda|srode|sr)$/], [4, /^(czwartek|czw|cz)$/],
    [5, /^(piatek|pt)$/], [6, /^(sobota|sobote|sob|so)$/], [7, /^(niedziela|niedziele|niedz|nd)$/]
  ];
  /**
   * Zamienia tekst wpisany przez użytkownika na datę ISO.
   * Zwraca: 'RRRR-MM-DD', '' (bez terminu) albo null (nie rozpoznano).
   */
  function parseNaturalDate(text, base) {
    base = base || today();
    let s = stripPl(text).replace(/\s+/g, ' ');
    if (!s || s === 'bez terminu' || s === 'brak' || s === '-') return '';
    if (s === 'dzis' || s === 'dzisiaj') return base;
    if (s === 'jutro') return addDays(base, 1);
    if (s === 'pojutrze') return addDays(base, 2);
    if (s === 'wczoraj') return addDays(base, -1);
    if (s === 'za tydzien') return addDays(base, 7);
    if (s === 'za dwa tygodnie') return addDays(base, 14);
    if (s === 'za miesiac') return addMonths(base, 1);
    if (s === 'koniec tygodnia' || s === 'weekend') return addDays(startOfWeek(base), 4 + (s === 'weekend' ? 1 : 0));
    if (s === 'koniec miesiaca') return endOfMonth(base);
    if (/^(w )?przyszl(y|ym) tydzien|^w przyszlym tygodniu$/.test(s)) return addDays(startOfWeek(base), 7);
    let m = /^za (\d{1,3}) ?(dzien|dni|tydzien|tygodnie|tygodni|miesiac|miesiace|miesiecy)$/.exec(s);
    if (m) {
      const n = +m[1];
      if (m[2].startsWith('dzien') || m[2] === 'dni') return addDays(base, n);
      if (m[2].startsWith('tydz') || m[2].startsWith('tyg')) return addDays(base, n * 7);
      return addMonths(base, n);
    }
    const dayWord = s.replace(/^(w|we|na) /, '').replace(/^(przyszly|przyszla|przyszla|nastepny|nastepna) /, '');
    for (const [num, re] of DAY_PATTERNS) {
      if (re.test(dayWord)) {
        let delta = (num - weekday(base) + 7) % 7;
        if (delta === 0) delta = 7;
        // „przyszły piątek” = piątek w następnym tygodniu kalendarzowym
        if (/^(w |we |na )?(przyszly|przyszla|nastepny|nastepna) /.test(s)) delta = diffDays(base, addDays(startOfWeek(base), 7 + num - 1));
        return addDays(base, delta);
      }
    }
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (m) { const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`; return isISO(iso) ? iso : null; }
    m = /^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?\.?$/.exec(s);
    if (m) {
      let y = m[3] ? +m[3] : +base.slice(0, 4);
      if (y < 100) y += 2000;
      const iso = `${y}-${String(+m[2]).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}`;
      return isISO(iso) ? iso : null;
    }
    return null;
  }

  /* ---------- Linki ---------- */
  const URL_RE = /\b((?:https?:\/\/|file:\/\/\/?|www\.)[^\s<>"']+)/gi;
  function cleanUrlTail(u) { return u.replace(/[),.;:!?]+$/, ''); }
  function extractUrls(text) {
    const out = [];
    String(text || '').replace(URL_RE, (m) => { const u = cleanUrlTail(m); if (!out.includes(u)) out.push(u); return m; });
    return out;
  }
  /** Dopuszcza wyłącznie bezpieczne protokoły. Zwraca '' dla niebezpiecznych adresów. */
  function safeUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^www\./i.test(u)) u = 'https://' + u;
    if (/^(https?:|mailto:|file:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; // javascript:, data: itp.
    if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(u)) return 'https://' + u;
    return '';
  }
  /** Tekst → bezpieczny HTML z klikalnymi linkami (znaki nowej linii zachowuje CSS). */
  function linkify(text) {
    const src = String(text || '');
    let html = '', last = 0;
    src.replace(URL_RE, (match, _g, offset) => {
      const url = cleanUrlTail(match);
      html += esc(src.slice(last, offset));
      const href = safeUrl(url);
      html += href ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>` : esc(url);
      last = offset + url.length;
      return match;
    });
    return html + esc(src.slice(last));
  }
  function hostOf(u) { try { return new URL(safeUrl(u)).hostname.replace(/^www\./, '') || 'plik lokalny'; } catch (e) { return u; } }

  /* ---------- Różne ---------- */
  function debounce(fn, ms) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function greeting(hour) {
    if (hour >= 5 && hour < 18) return 'Dzień dobry';
    if (hour >= 18 && hour < 23) return 'Dobry wieczór';
    return 'Dobrej nocy';
  }
  function dayMood(hour) {
    if (hour >= 5 && hour < 10) return 'Spokojny początek dnia to połowa sukcesu.';
    if (hour >= 10 && hour < 14) return 'Środek dnia — dobry moment na najważniejsze sprawy.';
    if (hour >= 14 && hour < 18) return 'Popołudnie sprzyja domykaniu drobnych zadań.';
    if (hour >= 18 && hour < 23) return 'Wieczór — czas na podsumowanie i plan na jutro.';
    return 'Późna pora. Zaplanuj jutro i odpocznij.';
  }
  function norm(s) { return stripPl(s); }
  function downloadFile(filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  Org.U = {
    TZ, DAY_NAMES, DAY_SHORT, MONTHS, MONTHS_GEN,
    uid, esc, nowWarsaw, today, setTodayOverride, isISO, parseISO, toISO, ymd, addDays, addMonths, isLeap, daysInMonth,
    diffDays, weekday, startOfWeek, startOfMonth, endOfMonth, monthLabel, fmtDate, fmtDateShort, fmtDateLong, fmtDateTime,
    isoFromTimestamp, dayName, cap, plural, fmtDuration, parseNaturalDate, stripPl, norm, extractUrls, safeUrl, linkify, hostOf,
    debounce, clamp, greeting, dayMood, downloadFile
  };
})(typeof window !== 'undefined' ? window : globalThis);
