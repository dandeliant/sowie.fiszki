/* ============================================================
   TutorFlow — ical.js
   Eksport zajęć do kalendarza (Google Calendar, telefon, Outlook):
   • plik .ics (iCalendar, RFC 5545) — wszystkie przyszłe zajęcia,
     ten / następny tydzień, wybrany dzień albo własny zakres,
   • link „Dodaj do Kalendarza Google” dla jednych zajęć
     (otwiera Kalendarz Google z wypełnionym wydarzeniem — działa
     też na telefonie).
   Każde zajęcia mają stały UID (id lekcji) — po ponownym imporcie
   kalendarz aktualizuje wydarzenie (np. przełożone na inną godzinę)
   zamiast dodawać drugie. Godziny w UTC (bez stref w pliku).
   Odwołane, przełożone (dawny zapis) i nieobecności — pomijane.
   ============================================================ */
window.TF = window.TF || {};

(function () {
  'use strict';
  const U = window.TF.U;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const I = {};

  const pad = (n) => String(n).padStart(2, '0');
  /** Date → 20261207T150000Z */
  function utc(d) {
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' +
      pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  }
  function localDate(dateIso, hhmm) {
    const p = String(dateIso).split('-'), t = String(hhmm || '00:00').split(':');
    return new Date(+p[0], +p[1] - 1, +p[2], +t[0] || 0, +t[1] || 0, 0);
  }
  I.utc = utc;
  I.span = function (l) {
    const s = localDate(l.date, l.start);
    return { start: s, end: new Date(s.getTime() + (Number(l.duration) || 60) * 60000) };
  };

  /** Zakres dat: future | thisWeek | nextWeek | day | custom → { from, to (null = bez końca) } */
  I.range = function (kind, a, b) {
    const t = U.today();
    if (kind === 'future') return { from: t, to: null };
    if (kind === 'thisWeek') return { from: t, to: U.endOfWeek(t) };
    if (kind === 'nextWeek') { const m = U.addDays(U.startOfWeek(t), 7); return { from: m, to: U.addDays(m, 6) }; }
    if (kind === 'day') return { from: a || t, to: a || t };
    const f = a || t;
    return { from: f, to: b && b >= f ? b : f };
  };
  I.rangeLabel = function (r) {
    if (!r.to) return 'od ' + U.fmtDate(r.from, 'medium') + ' (wszystkie zaplanowane)';
    if (r.from === r.to) return U.fmtDate(r.from, 'dow');
    return U.fmtDate(r.from, 'medium') + ' – ' + U.fmtDate(r.to, 'medium');
  };

  /** Zajęcia do eksportu (bez odwołanych, przełożonych i nieobecności) */
  I.lessons = function (r) {
    return S().lessonsBetween(r.from, r.to || '9999-12-31')
      .filter((l) => !C().isCancelled(l) && l.status !== 'rescheduled' && l.status !== 'no_show');
  };

  /** Tytuł wydarzenia. o.names: full | first | none (bez danych ucznia) */
  I.title = function (l, o) {
    o = o || {};
    const s = S().student(l.studentId);
    const subj = l.subject || (s && s.subject) || '';
    let who = '';
    if (s && o.names !== 'none') who = o.names === 'first' ? s.firstName : (s.firstName + ' ' + s.lastName).trim();
    const base = who ? who + (subj ? ' — ' + subj : '') : 'Korepetycje' + (subj ? ' — ' + subj : '');
    return base + (l.mode === 'online' ? ' (online)' : '');
  };
  /** Miejsce: link do lekcji online albo adres ucznia */
  I.location = function (l, o) {
    if (o && o.details === false) return '';
    if (l.mode === 'online') return C().meetUrl(l) || 'online';
    const s = S().student(l.studentId);
    return (o && o.names === 'none') ? '' : ((s && s.location) || '');
  };
  /** Opis: temat, tryb, link (bez telefonu, płatności i notatek — kalendarz to usługa zewnętrzna) */
  I.details = function (l, o) {
    if (o && o.details === false) return '';
    const out = [];
    if (l.topic) out.push('Temat: ' + l.topic);
    out.push('Czas: ' + (Number(l.duration) || 60) + ' min · ' + (l.mode === 'online' ? 'online' : 'stacjonarnie'));
    const meet = C().meetUrl(l);
    if (meet) out.push('Link do lekcji: ' + meet);
    out.push('Z Korepetycji · Sowie Fiszki');
    return out.join('\n');
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }
  /** Linia najwyżej 75 bajtów (UTF-8); kontynuacja zaczyna się od spacji */
  function fold(line) {
    const enc = new TextEncoder();
    if (enc.encode(line).length <= 75) return line;
    const out = [];
    let cur = '', bytes = 0;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (bytes + b > 75) { out.push(cur); cur = ' '; bytes = 1; }
      cur += ch; bytes += b;
    }
    out.push(cur);
    return out.join('\r\n');
  }

  /** Plik .ics. o: { names, details, alarm (min przed, 0 = brak), calName } */
  I.ics = function (lessons, o) {
    o = o || {};
    const now = utc(new Date());
    const seq = Math.max(0, Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000));   // rośnie z każdym eksportem
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sowie Fiszki//Korepetycje//PL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + esc(o.calName || 'Korepetycje')];
    lessons.forEach(function (l) {
      const sp = I.span(l), title = I.title(l, o);
      L.push('BEGIN:VEVENT', 'UID:' + l.id + '@korepetycje.sowiefiszki.com', 'DTSTAMP:' + now, 'SEQUENCE:' + seq,
        'DTSTART:' + utc(sp.start), 'DTEND:' + utc(sp.end), 'SUMMARY:' + esc(title));
      const d = I.details(l, o);
      if (d) L.push('DESCRIPTION:' + esc(d));
      const loc = I.location(l, o);
      if (loc) L.push('LOCATION:' + esc(loc));
      const meet = o.details === false ? '' : C().meetUrl(l);
      if (meet) L.push('URL:' + meet);
      L.push('STATUS:CONFIRMED', 'TRANSP:OPAQUE');
      if (o.alarm > 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:-PT' + Math.round(o.alarm) + 'M', 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  };

  /** Link „Dodaj do Kalendarza Google” dla jednych zajęć */
  I.googleUrl = function (l, o) {
    const sp = I.span(l);
    const q = new URLSearchParams({ action: 'TEMPLATE', text: I.title(l, o), dates: utc(sp.start) + '/' + utc(sp.end) });
    const d = I.details(l, o);
    if (d) q.set('details', d);
    const loc = I.location(l, o);
    if (loc) q.set('location', loc);
    return 'https://calendar.google.com/calendar/render?' + q.toString();
  };

  /** Nazwa pliku: korepetycje-2026-12-07_2026-12-13.ics / korepetycje-od-2026-12-06.ics */
  I.fileName = function (r) {
    if (!r.to) return 'korepetycje-od-' + r.from + '.ics';
    return 'korepetycje-' + r.from + (r.to !== r.from ? '_' + r.to : '') + '.ics';
  };
  I.download = function (lessons, r, o) {
    U.download(I.fileName(r), I.ics(lessons, o), 'text/calendar;charset=utf-8');
  };

  /** Strona importu w Kalendarzu Google (komputer) */
  I.GOOGLE_IMPORT = 'https://calendar.google.com/calendar/u/0/r/settings/export';

  window.TF.ICal = I;
})();
