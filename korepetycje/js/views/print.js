/* ============================================================
   TutorFlow — views/print.js
   Wydruki: pusty szablon tygodnia w kratkę + karteczki z uczniami
   do wycięcia i przykładania na wydrukowany grafik + 📋 lista uczniów
   w tabeli (do odznaczania, wpisów, notatek — różne układy).

   Wszystko liczone w milimetrach, więc karteczka o czasie 60 min
   ma dokładnie wysokość jednego wiersza siatki — pasuje 1:1.
   ============================================================ */
(function () {
  'use strict';
  const U = window.TF.U;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const UI = window.TF.UI;
  const icon = window.TF.icon;

  const A4 = { w: 297, h: 210 };          // poziomo; pionowo zamieniamy
  const MARGIN = 8;

  const state = {
    /* siatka tygodnia */
    days: 'work',                          // work | 5 | 6 | 7
    from: null, to: null,                  // 'HH:MM'
    subdiv: 2,                             // 1 | 2 | 4
    orientation: 'landscape',
    dated: false,
    weekStart: null,
    fillPlanned: false,
    /* karteczki */
    cardsOrientation: 'portrait',
    cardWho: 'active',                     // active | all
    cardCount: 'weekly',                   // weekly | 1 | 2 | 3
    cardMeta: true,
    cardColor: true,
    blankCards: 8,
    /* zakładka */
    tab: 'week',                           // week | list
    /* 📋 lista uczniów (zapamiętywana na urządzeniu — LIST_KEY) */
    lWho: 'active',                        // active | current (bez zakończonych) | all
    lSort: 'last',                         // last | first | slot
    lCols: ['slot'],                       // kolumny z danymi (LCOLS)
    lNum: true,                            // kolumna „Lp.”
    lChecks: 10,                           // ile kratek do odznaczania
    lCheckHead: 'weeks',                   // blank | numbers | weeks | months
    lCheckFrom: '',                        // od kiedy (tygodnie / miesiące); '' = ten tydzień / miesiąc
    lEntries: 0,                           // kolumny na wpisy
    lEntryTitles: '',                      // ich nagłówki, po przecinku
    lNotes: false,                         // szeroka kolumna „Notatki”
    lRow: 'normal',                        // compact | normal | tall | xtall
    lBlank: 3,                             // puste wiersze na końcu
    lOrientation: 'portrait',
    lTitle: 'Lista uczniów',
    lSub: '',
    lZebra: true
  };
  const LIST_KEY = 'tutorflow:printList';
  const LIST_FIELDS = ['lWho', 'lSort', 'lCols', 'lNum', 'lChecks', 'lCheckHead', 'lCheckFrom', 'lEntries', 'lEntryTitles',
    'lNotes', 'lRow', 'lBlank', 'lOrientation', 'lTitle', 'lSub', 'lZebra'];
  (function loadList() {
    try {
      const saved = JSON.parse(localStorage.getItem(LIST_KEY) || 'null');
      if (saved && typeof saved === 'object') LIST_FIELDS.forEach(function (k) { if (saved[k] !== undefined) state[k] = saved[k]; });
    } catch (e) { /* brak zapisu — domyślne */ }
  })();
  function saveList() {
    try {
      const o = {};
      LIST_FIELDS.forEach(function (k) { o[k] = state[k]; });
      localStorage.setItem(LIST_KEY, JSON.stringify(o));
    } catch (e) { /* pełna pamięć — trudno */ }
  }

  /* ============================================================
     PARAMETRY
     ============================================================ */
  function defaults() {
    const st = S().settings();
    if (!state.from || !state.to) {
      let min = 24 * 60, max = 0;
      (st.workDays || []).forEach(function (d) {
        const wh = C().workHoursFor(d);
        if (!wh) return;
        min = Math.min(min, U.toMin(wh.start));
        max = Math.max(max, U.toMin(wh.end));
      });
      if (min > max) { min = 8 * 60; max = 20 * 60; }
      state.from = U.toTime(Math.floor(min / 60) * 60);
      state.to = U.toTime(Math.ceil(max / 60) * 60);
    }
    if (!state.weekStart) state.weekStart = U.startOfWeek(U.today());
  }

  function dayList() {
    const st = S().settings();
    if (state.days === 'work') {
      const d = (st.workDays || []).slice().sort(function (a, b) { return a - b; });
      return d.length ? d : [0, 1, 2, 3, 4];
    }
    const n = Number(state.days) || 7;
    return [0, 1, 2, 3, 4, 5, 6].slice(0, n);
  }

  function hourList() {
    const a = U.toMin(state.from), b = U.toMin(state.to);
    const out = [];
    for (let m = a; m < b; m += 60) out.push(m);
    return out.length ? out : [8 * 60];
  }

  function geometry() {
    const land = state.orientation === 'landscape';
    const pageW = land ? A4.w : A4.h;
    const pageH = land ? A4.h : A4.w;
    /* 1 mm zapasu na obramowania siatki i zaokrąglenia sterownika drukarki —
       bez tego arkusz wystawał o ułamek milimetra i wychodziła pusta strona. */
    const usableW = pageW - MARGIN * 2 - 1;
    const usableH = pageH - MARGIN * 2;
    const days = dayList();
    const hours = hourList();
    const gutter = 14;
    const colW = (usableW - gutter) / days.length;
    /* Wstępny szacunek wysokości nagłówka, tytułu i stopki. Po wyrenderowaniu
       fitSheets() mierzy je naprawdę i koryguje wiersze, żeby arkusz na pewno
       zmieścił się na jednej stronie. */
    const titleH = 15;
    const headH = state.dated ? 11 : 9;
    const footH = 8;
    const rowH = Math.max(4.5, (usableH - titleH - headH - footH) / hours.length);
    return { pageW, pageH, usableW, usableH, days, hours, gutter, colW, rowH, headH };
  }

  const mm = (v) => (Math.round(v * 100) / 100) + 'mm';

  /* ============================================================
     ARKUSZ: TYDZIEŃ
     ============================================================ */
  function weekSheet() {
    const g = geometry();
    const st = S().settings();
    const dated = state.dated;

    let head = '<div class="wgrid__corner"></div>';
    g.days.forEach(function (d) {
      const off = !C().workHoursFor(d);
      const date = dated ? U.addDays(state.weekStart, d) : null;
      head += '<div class="wgrid__day ' + (off ? 'wgrid__day--off' : '') + '">' +
        '<strong>' + U.cap(U.DOW_LONG[d]) + '</strong>' +
        (dated ? '<small>' + U.parse(date).getDate() + ' ' + U.MONTHS_SHORT[U.parse(date).getMonth()] + '</small>' : '') +
        '</div>';
    });

    let body = '';
    g.hours.forEach(function (m) {
      body += '<div class="wgrid__time" style="height:' + mm(g.rowH) + '">' + U.toTime(m) + '</div>';
      g.days.forEach(function (d) {
        const wh = C().workHoursFor(d);
        const outside = !wh || m < U.toMin(wh.start) || m >= U.toMin(wh.end);

        let lines = '';
        for (let k = 1; k < state.subdiv; k++) {
          const pct = (k / state.subdiv) * 100;
          const half = state.subdiv === 4 && k === 2;
          lines += '<i class="' + (half ? 'is-half' : '') + '" style="top:' + pct + '%"></i>';
        }

        let content = '';
        if (state.fillPlanned && dated) {
          const date = U.addDays(state.weekStart, d);
          const here = S().lessonsOn(date).filter(function (l) {
            const s = U.toMin(l.start);
            return s >= m && s < m + 60 && !C().isCancelled(l) && l.status !== 'rescheduled';
          });
          if (here.length) {
            content = '<div class="wcell__lesson">' + here.map(function (l) {
              return '<b>' + U.fmtTime(l.start) + '</b> ' + U.esc(shortName(S().student(l.studentId)));
            }).join('<br>') + '</div>';
          }
        }

        body += '<div class="wcell ' + (outside ? 'wcell--off' : '') + '" style="height:' + mm(g.rowH) + '">' +
          lines + content + '</div>';
      });
    });

    const title = dated
      ? 'Tydzień ' + U.fmtDate(state.weekStart, 'day') + ' – ' + U.fmtDate(U.addDays(state.weekStart, g.days[g.days.length - 1]), 'day')
      : 'Plan tygodnia';
    const sub = dated
      ? U.cap(U.DOW_LONG[g.days[0]]) + '–' + U.DOW_LONG[g.days[g.days.length - 1]] + ' · ' + state.from + '–' + state.to
      : 'Szablon do ręcznego układania · ' + state.from + '–' + state.to;

    return '<section class="psheet psheet--week" style="width:' + mm(g.usableW) + '">' +
      '<header class="psheet__head"><div><h1>' + U.esc(title) + '</h1><p>' + U.esc(sub) + '</p></div>' +
      '<div class="psheet__brand"><span></span>' + U.esc(st.appName || 'TutorFlow') + '</div></header>' +
      '<div class="wgrid" style="grid-template-columns:' + mm(g.gutter) + ' repeat(' + g.days.length + ',' + mm(g.colW) + ')">' +
      head + body + '</div>' +
      '<div class="psheet__foot"><span>Kratka: ' + (60 / state.subdiv) + ' min · szerokość kolumny ' + mm(g.colW) + '</span>' +
      '<span>' + (st.tutorName ? U.esc(st.tutorName) : '') + '</span></div>' +
      '</section>';
  }

  function shortName(s) {
    if (!s) return '—';
    const last = (s.lastName || '').trim();
    return s.firstName + (last ? ' ' + last.charAt(0) + '.' : '');
  }

  /* ============================================================
     ARKUSZ: KARTECZKI
     ============================================================ */
  /** Ile zajęć w typowym tygodniu ma dany uczeń */
  function weeklyCount(studentId) {
    const from = U.today(), to = U.addDays(from, 6);
    const n = S().repo('lessons').where(function (l) {
      return l.studentId === studentId && l.date >= from && l.date <= to &&
        !C().isCancelled(l) && l.status !== 'rescheduled';
    }).length;
    return n || 1;
  }

  /** Typowy czas trwania zajęć ucznia */
  function typicalDuration(s) {
    const ls = S().lessonsOf(s.id).filter(function (l) { return !C().isCancelled(l); });
    if (!ls.length) return s.defaultDuration || S().settings().defaultDuration || 60;
    const tally = {};
    ls.forEach(function (l) { tally[l.duration] = (tally[l.duration] || 0) + 1; });
    return Number(U.sortBy(Object.keys(tally), function (k) { return tally[k]; }, 'desc')[0]) || 60;
  }

  function cardList() {
    const all = S().repo('students').all();
    const pool = state.cardWho === 'all' ? all : all.filter(function (s) { return s.status === 'active'; });
    const sorted = U.sortBy(pool, function (s) { return U.norm(s.lastName + s.firstName); });
    const out = [];
    sorted.forEach(function (s) {
      const n = state.cardCount === 'weekly' ? weeklyCount(s.id) : Number(state.cardCount) || 1;
      const dur = typicalDuration(s);
      for (let i = 0; i < n; i++) out.push({ student: s, duration: dur });
    });
    return out;
  }

  function cardsSheet() {
    const g = geometry();                 // rozmiar karteczek zależy od siatki, nie od strony z karteczkami
    const cards = cardList();
    const st = S().settings();
    const cardW = g.colW - 1;

    if (!cards.length && !state.blankCards) {
      return '<section class="psheet psheet--cards" style="width:' + mm((state.cardsOrientation === 'portrait' ? A4.h : A4.w) - MARGIN * 2 - 1) + '">' +
        '<header class="psheet__head"><div><h1>Karteczki z uczniami</h1>' +
        '<p>Brak uczniów do wydrukowania</p></div></header></section>';
    }

    const body = cards.map(function (c) {
      const s = c.student;
      const h = Math.max(7, (g.rowH * c.duration) / 60 - 1);
      const meta = [s.subject, s.level].filter(Boolean).join(' ');
      return '<div class="card-cut ' + (state.cardColor ? '' : 'card-cut--mono') + '" data-dur="' + c.duration + '" ' +
        'style="width:' + mm(cardW) + ';height:' + mm(h) + '">' +
        '<span class="card-cut__bar" style="background:' + (state.cardColor ? U.gradientFor(s.id + s.firstName) : '#101828') + '"></span>' +
        '<div class="card-cut__body">' +
          '<div class="card-cut__name">' + U.esc(S().studentName(s.id)) + '</div>' +
          (state.cardMeta
            ? '<div class="card-cut__meta">' + U.esc(meta || '—') + (s.mode === 'online' ? ' · online' : '') + '</div>' +
              '<div class="card-cut__time">' + U.durLabel(c.duration) + ' · ' + U.money(S().ops.priceFor(s.id, c.duration)) + '</div>'
            : '') +
        '</div></div>';
    }).join('');

    let blanks = '';
    for (let i = 0; i < (Number(state.blankCards) || 0); i++) {
      const h = Math.max(7, g.rowH - 1);
      blanks += '<div class="card-cut card-cut--blank card-cut--mono" data-dur="60" style="width:' + mm(cardW) + ';height:' + mm(h) + '">' +
        '<span class="card-cut__bar"></span>' +
        '<div class="card-cut__body"><div class="card-cut__line"></div></div></div>';
    }

    const sheetW = (state.cardsOrientation === 'portrait' ? A4.h : A4.w) - MARGIN * 2 - 1;
    return '<section class="psheet psheet--cards" style="width:' + mm(sheetW) + '">' +
      '<header class="psheet__head"><div><h1>Karteczki z uczniami</h1>' +
      '<p>Wytnij wzdłuż przerywanej linii i przykładaj do siatki tygodnia</p></div>' +
      '<div class="psheet__brand"><span></span>' + U.esc(st.appName || 'TutorFlow') + '</div></header>' +
      '<div class="cards-legend">' + cards.length + ' ' +
      U.plural(cards.length, 'karteczka', 'karteczki', 'karteczek') +
      (blanks ? ' + ' + state.blankCards + ' pustych' : '') +
      ' · szerokość ' + mm(cardW) + ' dopasowana do kolumny dnia</div>' +
      '<div class="cards">' + body + blanks + '</div>' +
      '</section>';
  }

  /* ============================================================
     ARKUSZ: 📋 LISTA UCZNIÓW (tabela do odznaczania / wpisów / notatek)
     Szerokości w mm; za dużo kolumn → wszystkie zwężone proporcjonalnie
     (komunikat w panelu). Długa lista dzieli się na strony, nagłówek
     tabeli powtarza się na każdej.
     ============================================================ */
  const LCOLS = [
    { id: 'grade', label: 'Klasa / poziom', short: 'Klasa', w: 19, val: (s) => [s.grade, s.level].filter(Boolean).join(' · ') },
    { id: 'school', label: 'Szkoła', w: 28, val: (s) => s.school },
    { id: 'subject', label: 'Przedmiot', w: 22, val: (s) => s.subject },
    { id: 'slot', label: 'Termin zajęć', short: 'Termin', w: 24, val: (s) => slotInfo(s).label },
    { id: 'mode', label: 'Tryb (online / stacjonarnie)', short: 'Tryb', w: 17, val: (s) => (s.mode === 'online' ? 'online' : 'stacjonarnie') },
    { id: 'phone', label: 'Telefon', w: 26, val: (s) => s.phone },
    { id: 'parent', label: 'Kontakt rodzica', w: 36, val: (s) => s.parentContact },
    { id: 'email', label: 'E-mail', w: 40, val: (s) => s.email },
    { id: 'rate', label: 'Stawka (60 min)', short: 'Stawka', w: 16, num: true, val: (s) => U.money(S().ops.priceFor(s.id, 60)) },
    { id: 'due', label: 'Do zapłaty (saldo)', short: 'Do zapłaty', w: 18, num: true, val: (s) => { const d = C().unpaidTotal(s.id); return d > 0 ? U.money(d) : '—'; } }
  ];
  const LROWS = { compact: 6.5, normal: 8.5, tall: 13, xtall: 20 };
  const L_NAME_W = 44, L_NUM_W = 7, L_CHK_W = 8, L_FLEX_MIN = 18;

  /** Stały termin ucznia: dni i godziny zajęć z ±4 tygodni (do 2), inaczej preferowany dzień z profilu */
  function slotInfo(s) {
    if (!s) return { label: '', key: 99999, day: -1 };
    const t = U.today();
    const seen = {}, slots = [];
    S().lessonsBetween(U.addDays(t, -28), U.addDays(t, 28)).forEach(function (l) {
      if (l.studentId !== s.id || C().isCancelled(l) || l.status === 'rescheduled') return;
      const d = U.dow(l.date), k = d * 1440 + U.toMin(l.start);
      if (seen[k]) return;
      seen[k] = true; slots.push({ d: d, k: k, start: l.start });
    });
    slots.sort(function (a, b) { return a.k - b.k; });
    if (slots.length) {
      return {
        label: slots.slice(0, 2).map(function (x) { return U.DOW_SHORT[x.d] + ' ' + U.fmtTime(x.start); }).join(', ') + (slots.length > 2 ? ' …' : ''),
        key: slots[0].k, day: slots[0].d
      };
    }
    if (s.preferredDay !== null && s.preferredDay !== undefined && s.preferredDay !== '') {
      const d = Number(s.preferredDay);
      return { label: U.DOW_SHORT[d] + (s.preferredTime ? ' ' + U.fmtTime(s.preferredTime) : ''), key: d * 1440 + (s.preferredTime ? U.toMin(s.preferredTime) : 0), day: d };
    }
    return { label: '', key: 99999, day: -1 };
  }

  function listStudents() {
    const all = S().repo('students').all();
    const pool = all.filter(function (s) {
      return state.lWho === 'all' ? true : state.lWho === 'current' ? s.status !== 'ended' : s.status === 'active';
    });
    if (state.lSort === 'slot') {
      return U.sortBy(pool, function (s) { const k = slotInfo(s).key; return String(100000 + k) + U.norm(s.lastName + ' ' + s.firstName); });
    }
    return U.sortBy(pool, function (s) {
      return state.lSort === 'first' ? U.norm(s.firstName + ' ' + s.lastName) : U.norm(s.lastName + ' ' + s.firstName);
    });
  }

  function listName(s) {
    return state.lSort === 'first' ? (s.firstName + ' ' + s.lastName).trim() : (s.lastName + ' ' + s.firstName).trim();
  }

  function schoolYearStart() {
    const t = U.parse(U.today());
    return (t.getMonth() >= 7 ? t.getFullYear() : t.getFullYear() - 1) + '-09-01';
  }

  /** Nagłówki kratek: puste / 1…N / daty co tydzień / miesiące */
  function checkHeads() {
    const n = Math.max(0, Math.min(40, Number(state.lChecks) || 0));
    const out = [];
    const from = state.lCheckFrom || (state.lCheckHead === 'months' ? U.today().slice(0, 8) + '01' : U.startOfWeek(U.today()));
    for (let i = 0; i < n; i++) {
      if (state.lCheckHead === 'numbers') out.push(String(i + 1));
      else if (state.lCheckHead === 'weeks') {
        const d = U.parse(U.addDays(from, i * 7));
        out.push(U.pad(d.getDate()) + '.' + U.pad(d.getMonth() + 1));
      } else if (state.lCheckHead === 'months') {
        const d = U.parse(from);
        out.push(U.MONTHS_SHORT[(d.getMonth() + i) % 12]);
      } else out.push('');
    }
    return out;
  }

  function entryHeads() {
    const n = Math.max(0, Math.min(8, Number(state.lEntries) || 0));
    const titles = String(state.lEntryTitles || '').split(',').map(function (x) { return x.trim(); });
    const out = [];
    for (let i = 0; i < n; i++) out.push(titles[i] || '');
    return out;
  }

  /** Kolumny tabeli z szerokościami (mm) dopasowanymi do kartki */
  function listLayout() {
    const usable = (state.lOrientation === 'landscape' ? A4.w : A4.h) - MARGIN * 2 - 1;
    const cols = [];
    if (state.lNum) cols.push({ kind: 'num', head: 'Lp.', w: L_NUM_W });
    cols.push({ kind: 'name', head: 'Uczeń', w: L_NAME_W });
    LCOLS.forEach(function (c) { if ((state.lCols || []).indexOf(c.id) !== -1) cols.push({ kind: 'data', col: c, head: c.short || c.label, w: c.w }); });
    const checks = checkHeads();
    const chkW = state.lCheckHead === 'weeks' ? 9 : L_CHK_W;
    checks.forEach(function (h) { cols.push({ kind: 'chk', head: h, w: chkW }); });
    entryHeads().forEach(function (h) { cols.push({ kind: 'entry', head: h, w: L_FLEX_MIN, flex: 1 }); });
    if (state.lNotes) cols.push({ kind: 'notes', head: 'Notatki', w: L_FLEX_MIN * 1.5, flex: 2 });

    let total = cols.reduce(function (a, c) { return a + c.w; }, 0);
    let fit = 1;
    if (total > usable) {
      fit = usable / total;
      cols.forEach(function (c) { c.w = c.w * fit; });
    } else {
      let extra = usable - total;
      const flex = cols.filter(function (c) { return c.flex; });
      const flexSum = flex.reduce(function (a, c) { return a + c.flex; }, 0);
      if (flexSum) flex.forEach(function (c) { c.w += extra * c.flex / flexSum; });
      else {
        const chk = cols.filter(function (c) { return c.kind === 'chk'; });
        if (chk.length) {
          const add = Math.min(extra / chk.length, 13 - chkW);
          chk.forEach(function (c) { c.w += add; });
          extra -= add * chk.length;
        }
        cols.find(function (c) { return c.kind === 'name'; }).w += extra;
      }
    }
    return { cols: cols, usable: usable, fit: fit };
  }

  function listSheet() {
    const st = S().settings();
    const lay = listLayout();
    const cols = lay.cols;
    const students = listStudents();
    const rowH = LROWS[state.lRow] || LROWS.normal;
    const td = function (c, s, lp) {
      if (c.kind === 'num') return '<td class="plist__num">' + lp + '.</td>';
      if (c.kind === 'name') return '<td class="plist__name">' + (s ? U.esc(listName(s)) : '') + '</td>';
      if (c.kind === 'data') return '<td class="' + (c.col.num ? 'plist__numv' : '') + '">' + (s ? U.esc(c.col.val(s) || '') : '') + '</td>';
      if (c.kind === 'chk') return '<td class="plist__chk"></td>';
      return '<td></td>';
    };

    let body = '', lp = 0, lastDay = null;
    students.forEach(function (s) {
      if (state.lSort === 'slot') {
        const day = slotInfo(s).day;
        if (day !== lastDay) {
          body += '<tr class="plist__group"><td colspan="' + cols.length + '">' + (day >= 0 ? U.cap(U.DOW_LONG[day]) : 'Bez stałego terminu') + '</td></tr>';
          lastDay = day;
        }
      }
      lp++;
      body += '<tr style="height:' + mm(rowH) + '">' + cols.map(function (c) { return td(c, s, lp); }).join('') + '</tr>';
    });
    const blanks = Math.max(0, Math.min(40, Number(state.lBlank) || 0));
    if (blanks && state.lSort === 'slot') body += '<tr class="plist__group"><td colspan="' + cols.length + '">Nowi uczniowie</td></tr>';
    for (let i = 0; i < blanks; i++) {
      lp++;
      body += '<tr style="height:' + mm(rowH) + '">' + cols.map(function (c) { return td(c, null, lp); }).join('') + '</tr>';
    }

    const who = { active: 'aktywni uczniowie', current: 'uczniowie bez zakończonych', all: 'wszyscy uczniowie' }[state.lWho] || '';
    const sub = [state.lSub, students.length + ' · ' + who].filter(Boolean).join(' · ');
    const smallHead = cols.some(function (c) { return c.kind === 'chk'; }) && state.lCheckHead !== 'blank';
    return '<section class="psheet psheet--list" style="width:' + mm(lay.usable) + '">' +
      '<header class="psheet__head"><div><h1>' + U.esc(state.lTitle || 'Lista uczniów') + '</h1><p>' + U.esc(sub) + '</p></div>' +
      '<div class="psheet__brand"><span></span>' + U.esc(st.appName || 'TutorFlow') + '</div></header>' +
      '<table class="plist plist--' + (state.lRow || 'normal') + (state.lZebra ? ' plist--zebra' : '') + (lay.fit < 0.999 ? ' plist--tight' : '') + '">' +
        '<colgroup>' + cols.map(function (c) { return '<col style="width:' + mm(c.w) + '">'; }).join('') + '</colgroup>' +
        '<thead><tr>' + cols.map(function (c) {
          return '<th class="' + (c.kind === 'chk' ? 'plist__chk' + (smallHead ? ' plist__chk--head' : '') : c.kind === 'num' ? 'plist__num' : (c.col && c.col.num ? 'plist__numv' : '')) + '">' + U.esc(c.head) + '</th>';
        }).join('') + '</tr></thead>' +
        '<tbody>' + body + '</tbody>' +
      '</table>' +
      '<div class="psheet__foot"><span>Wydrukowano ' + U.esc(U.fmtDate(U.today())) + '</span>' +
      '<span>' + (st.tutorName ? U.esc(st.tutorName) + ' · ' : '') + '© 2026 Sowie Fiszki</span></div>' +
      '</section>';
  }

  /* ============================================================
     PANEL KONFIGURACJI
     ============================================================ */
  function seg(name, value, options) {
    return '<div class="segmented" data-seg="' + name + '" style="width:100%">' +
      options.map(function (o) {
        return '<button type="button" class="' + (String(value) === String(o[0]) ? 'is-active' : '') +
          '" data-val="' + o[0] + '" style="flex:1">' + o[1] + '</button>';
      }).join('') + '</div>';
  }

  function configCard() {
    const g = geometry();
    return UI.card('Szablon tygodnia',
      '<div class="form-grid">' +
        '<div class="field span2"><label>Dni w tygodniu</label>' +
          seg('days', state.days, [['work', 'Robocze'], ['5', 'Pon–Pt'], ['6', 'Pon–Sob'], ['7', '7 dni']]) + '</div>' +
        '<div class="field"><label>Od godziny</label>' +
          '<input class="input" type="time" step="3600" data-cfg="from" value="' + state.from + '"></div>' +
        '<div class="field"><label>Do godziny</label>' +
          '<input class="input" type="time" step="3600" data-cfg="to" value="' + state.to + '"></div>' +
        '<div class="field span2"><label>Podział godziny</label>' +
          seg('subdiv', state.subdiv, [['1', 'Pełne godziny'], ['2', 'Co 30 min'], ['4', 'Co 15 min']]) + '</div>' +
        '<div class="field span2"><label>Orientacja kartki</label>' +
          seg('orientation', state.orientation, [['landscape', 'Pozioma'], ['portrait', 'Pionowa']]) + '</div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" data-cfg="dated"' + (state.dated ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Wpisz daty konkretnego tygodnia</span></label></div>' +
        (state.dated
          ? '<div class="field span2"><label>Tydzień zaczynający się</label>' +
            '<div class="row gap-2"><input class="input" type="date" data-cfg="weekStart" value="' + state.weekStart + '" style="max-width:180px">' +
            '<button class="btn btn--sm" data-action="printThisWeek">Bieżący</button>' +
            '<button class="btn btn--sm" data-action="printNextWeek">Następny</button></div></div>' +
            '<div class="field span2"><label class="switch"><input type="checkbox" data-cfg="fillPlanned"' + (state.fillPlanned ? ' checked' : '') + '>' +
            '<span class="switch__track"></span><span>Wpisz już zaplanowane zajęcia</span></label>' +
            '<span class="hint">Przydatne, gdy chcesz dopasować tylko brakujące godziny.</span></div>'
          : '') +
      '</div>' +
      '<div class="insight insight--info mt-4"><span class="insight__ico">' + icon('info', 15) + '</span>' +
        '<div class="insight__body small">Kolumna dnia ma <b>' + mm(g.colW) + '</b>, a jedna godzina <b>' + mm(g.rowH) + '</b> wysokości. ' +
        'Karteczki są cięte dokładnie w tej skali, więc pasują do kratek.</div></div>' +
      '<button class="btn btn--brand btn--block mt-4" data-action="printWeek">' +
        icon('printer', 16) + ' Drukuj szablon tygodnia</button>',
      { class: 'print-config', subtitle: 'Pusta siatka do ręcznego układania' });
  }

  function cardsConfigCard() {
    const cards = cardList();
    return UI.card('Karteczki z uczniami',
      '<div class="form-grid">' +
        '<div class="field span2"><label>Kogo drukować</label>' +
          seg('cardWho', state.cardWho, [['active', 'Aktywnych'], ['all', 'Wszystkich']]) + '</div>' +
        '<div class="field span2"><label>Ile karteczek na ucznia</label>' +
          seg('cardCount', state.cardCount, [['weekly', 'Tyle, ile zajęć'], ['1', '1'], ['2', '2'], ['3', '3']]) +
          '<span class="hint">„Tyle, ile zajęć” liczy zajęcia z najbliższych 7 dni.</span></div>' +
        '<div class="field"><label>Puste karteczki</label>' +
          '<input class="input" type="number" min="0" max="60" step="2" data-cfg="blankCards" value="' + state.blankCards + '"></div>' +
        '<div class="field"><label>Orientacja kartki</label>' +
          seg('cardsOrientation', state.cardsOrientation, [['portrait', 'Pionowa'], ['landscape', 'Pozioma']]) + '</div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" data-cfg="cardMeta"' + (state.cardMeta ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Przedmiot, czas trwania i cena na karteczce</span></label></div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" data-cfg="cardColor"' + (state.cardColor ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Kolorowy pasek ucznia</span></label>' +
          '<span class="hint">Wyłącz, żeby oszczędzić tusz — karteczki wyjdą czarno-białe.</span></div>' +
      '</div>' +
      '<div class="insight insight--brand mt-4"><span class="insight__ico">' + icon('scissors', 15) + '</span>' +
        '<div class="insight__body small">Do wydruku: <b>' + cards.length + ' ' +
        U.plural(cards.length, 'karteczka', 'karteczki', 'karteczek') + '</b>' +
        (state.blankCards ? ' i ' + state.blankCards + ' pustych' : '') +
        '. Wysokość każdej odpowiada czasowi trwania zajęć.</div></div>' +
      '<button class="btn btn--brand btn--block mt-4" data-action="printCards">' +
        icon('printer', 16) + ' Drukuj karteczki</button>',
      { class: 'print-config', subtitle: 'Do wycięcia i układania na siatce' });
  }

  const LPRESETS = [
    { id: 'attendance', label: '✅ Obecność', hint: 'kratki z datami tygodni, uczniowie wg dnia zajęć',
      set: function () { return { lTitle: 'Lista obecności', lCols: ['slot'], lChecks: 10, lCheckHead: 'weeks', lCheckFrom: U.startOfWeek(U.today()),
        lEntries: 0, lNotes: false, lRow: 'normal', lSort: 'slot', lOrientation: 'portrait', lNum: true }; } },
    { id: 'payments', label: '💰 Płatności', hint: 'kratki na miesiące roku szkolnego, stawka i saldo',
      set: function () { return { lTitle: 'Płatności', lCols: ['rate', 'due'], lChecks: 10, lCheckHead: 'months', lCheckFrom: schoolYearStart(),
        lEntries: 0, lNotes: false, lRow: 'normal', lSort: 'last', lOrientation: 'portrait', lNum: true }; } },
    { id: 'contacts', label: '📞 Kontakty', hint: 'klasa, telefon, rodzic, e-mail',
      set: function () { return { lTitle: 'Kontakty', lCols: ['grade', 'phone', 'parent', 'email'], lChecks: 0, lEntries: 0, lNotes: false,
        lRow: 'normal', lSort: 'last', lOrientation: 'landscape', lNum: true }; } },
    { id: 'notes', label: '📝 Notatki', hint: 'wysokie wiersze i szeroka kolumna na notatki',
      set: function () { return { lTitle: 'Notatki', lCols: ['grade', 'subject'], lChecks: 0, lEntries: 0, lNotes: true,
        lRow: 'tall', lSort: 'last', lOrientation: 'portrait', lNum: true }; } },
    { id: 'checklist', label: '☑️ Do odhaczania', hint: '12 pustych kratek i kolumna „Uwagi”',
      set: function () { return { lTitle: 'Do odhaczania', lCols: [], lChecks: 12, lCheckHead: 'blank', lEntries: 1, lEntryTitles: 'Uwagi',
        lNotes: false, lRow: 'compact', lSort: 'last', lOrientation: 'portrait', lNum: true }; } }
  ];

  function listPresetsCard() {
    return UI.card('Gotowe układy',
      '<div class="lpresets">' + LPRESETS.map(function (p) {
        return '<button type="button" class="lpreset" data-lpreset="' + p.id + '"><b>' + U.esc(p.label) + '</b><span>' + U.esc(p.hint) + '</span></button>';
      }).join('') + '</div>' +
      '<p class="tiny dim mt-3">Układ ustawia opcje poniżej — potem możesz je dowolnie zmienić. Ustawienia zapamiętujemy na tym urządzeniu.</p>',
      { class: 'print-config', subtitle: 'Jedno kliknięcie — gotowa tabela' });
  }

  function listConfigCard() {
    const lay = listLayout();
    const n = listStudents().length;
    const from = state.lCheckFrom || '';
    const dateField = state.lCheckHead === 'weeks'
      ? '<div class="field span2"><label>Pierwszy tydzień (data w pierwszej kratce)</label>' +
        '<input class="input" type="date" data-cfg="lCheckFrom" value="' + U.esc(from || U.startOfWeek(U.today())) + '" style="max-width:200px">' +
        '<span class="hint">Kolejne kratki: co 7 dni. Np. sobota — daty sobotnich zajęć.</span></div>'
      : state.lCheckHead === 'months'
        ? '<div class="field span2"><label>Pierwszy miesiąc</label>' +
          '<input class="input" type="month" data-cfg="lCheckFrom" value="' + U.esc((from || U.today()).slice(0, 7)) + '" style="max-width:200px"></div>'
        : '';
    return UI.card('Lista uczniów',
      '<div class="form-grid">' +
        '<div class="field span2"><label>Tytuł</label><input class="input" data-cfg="lTitle" value="' + U.esc(state.lTitle || '') + '" placeholder="Lista uczniów"></div>' +
        '<div class="field span2"><label>Podtytuł (opcjonalnie)</label><input class="input" data-cfg="lSub" value="' + U.esc(state.lSub || '') +
          '" placeholder="np. grupa sobotnia · wrzesień–grudzień"></div>' +
        '<div class="field span2"><label>Kogo drukować</label>' +
          seg('lWho', state.lWho, [['active', 'Aktywnych'], ['current', 'Bez zakończonych'], ['all', 'Wszystkich']]) + '</div>' +
        '<div class="field span2"><label>Kolejność</label>' +
          seg('lSort', state.lSort, [['last', 'Nazwisko'], ['first', 'Imię'], ['slot', 'Dzień zajęć']]) +
          (state.lSort === 'slot' ? '<span class="hint">Uczniowie pogrupowani wg dnia tygodnia, w nim wg godziny.</span>' : '') + '</div>' +
        '<div class="field span2"><label>Kolumny z danymi</label><div class="lcols">' +
          '<label class="check"><input type="checkbox" data-cfg="lNum"' + (state.lNum ? ' checked' : '') + '><span class="check__box">' + icon('check', 12) + '</span><span class="small">Lp.</span></label>' +
          LCOLS.map(function (c) {
            return '<label class="check"><input type="checkbox" data-lcol="' + c.id + '"' + ((state.lCols || []).indexOf(c.id) !== -1 ? ' checked' : '') + '>' +
              '<span class="check__box">' + icon('check', 12) + '</span><span class="small">' + U.esc(c.label) + '</span></label>';
          }).join('') + '</div></div>' +
        '<div class="field"><label>Kratki do odznaczania</label>' +
          '<input class="input" type="number" min="0" max="40" data-cfg="lChecks" value="' + (Number(state.lChecks) || 0) + '"></div>' +
        '<div class="field"><label>Puste wiersze na końcu</label>' +
          '<input class="input" type="number" min="0" max="40" data-cfg="lBlank" value="' + (Number(state.lBlank) || 0) + '"></div>' +
        (Number(state.lChecks) > 0
          ? '<div class="field span2"><label>Nagłówki kratek</label>' +
            seg('lCheckHead', state.lCheckHead, [['blank', 'Puste'], ['numbers', '1, 2, 3…'], ['weeks', 'Tygodnie'], ['months', 'Miesiące']]) + '</div>' + dateField
          : '') +
        '<div class="field"><label>Kolumny na wpisy</label>' +
          '<input class="input" type="number" min="0" max="8" data-cfg="lEntries" value="' + (Number(state.lEntries) || 0) + '"></div>' +
        '<div class="field"><label>Ich nagłówki</label>' +
          '<input class="input" data-cfg="lEntryTitles" value="' + U.esc(state.lEntryTitles || '') + '" placeholder="np. Uwagi, Ocena"' +
          (Number(state.lEntries) > 0 ? '' : ' disabled') + '></div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" data-cfg="lNotes"' + (state.lNotes ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Szeroka kolumna „Notatki” na końcu</span></label></div>' +
        '<div class="field span2"><label>Wysokość wierszy</label>' +
          seg('lRow', state.lRow, [['compact', 'Niska'], ['normal', 'Średnia'], ['tall', 'Wysoka'], ['xtall', 'Na notatki']]) + '</div>' +
        '<div class="field span2"><label>Orientacja kartki</label>' +
          seg('lOrientation', state.lOrientation, [['portrait', 'Pionowa'], ['landscape', 'Pozioma']]) + '</div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" data-cfg="lZebra"' + (state.lZebra ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Co drugi wiersz lekko szary</span></label></div>' +
      '</div>' +
      (lay.fit < 0.999
        ? '<div class="insight insight--warn mt-4"><span class="insight__ico">!</span><div class="insight__body small">' +
          '<b>Kolumny się nie mieszczą</b> — zwęziliśmy je do ' + Math.round(lay.fit * 100) + '%. ' +
          (state.lOrientation === 'portrait' ? 'Przełącz na kartkę <b>poziomą</b> albo ' : '') + 'zmniejsz liczbę kratek lub kolumn.</div></div>'
        : '') +
      '<div class="insight insight--brand mt-4"><span class="insight__ico">' + icon('printer', 15) + '</span>' +
        '<div class="insight__body small">Do wydruku: <b>' + n + ' ' + U.plural(n, 'uczeń', 'uczniów', 'uczniów') + '</b>' +
        (Number(state.lBlank) > 0 ? ' i ' + state.lBlank + ' ' + U.plural(Number(state.lBlank), 'pusty wiersz', 'puste wiersze', 'pustych wierszy') : '') +
        '. Długa lista podzieli się na strony — nagłówek tabeli powtórzy się na każdej.</div></div>' +
      '<button class="btn btn--brand btn--block mt-4" data-action="printList">' + icon('printer', 16) + ' Drukuj listę uczniów</button>',
      { class: 'print-config', subtitle: 'Tabela do odznaczania, wpisów i notatek' });
  }

  function howToCard() {
    return UI.card('Jak tego używać',
      '<ol class="steps">' +
        '<li><span>Wydrukuj <b>szablon tygodnia</b> — pustą siatkę z godzinami.</span></li>' +
        '<li><span>Wydrukuj <b>karteczki</b> i wytnij je wzdłuż przerywanych linii.</span></li>' +
        '<li><span>Układaj karteczki na siatce. Wysokość karteczki odpowiada długości zajęć, ' +
          'więc od razu widać, ile miejsca zajmie lekcja.</span></li>' +
        '<li><span>Gdy plan Ci pasuje — przepisz go do kalendarza w aplikacji.</span></li>' +
      '</ol>' +
      '<div class="insight insight--warn mt-4"><span class="insight__ico">' + icon('printer', 15) + '</span>' +
        '<div class="insight__body small">W oknie drukowania ustaw skalę na <b>100%</b> (nie „dopasuj do strony”) ' +
        'i włącz <b>grafikę tła</b>, inaczej karteczki nie będą pasować do kratek.</div></div>',
      { class: 'print-config' });
  }

  /* ============================================================
     DRUKOWANIE
     ============================================================ */
  function pageRule(orientation) {
    let el = document.getElementById('tfPageRule');
    if (!el) {
      el = document.createElement('style');
      el.id = 'tfPageRule';
      document.head.appendChild(el);
    }
    el.textContent = '@page { size: A4 ' + orientation + '; margin: ' + MARGIN + 'mm; }';
  }

  /* Na czas druku przenosimy arkusz do #printRoot (bezpośrednie dziecko
     <body>), a po wszystkim wstawiamy go z powrotem w to samo miejsce.
     Wcześniejsze podejście — ukrywanie rodzeństwa w drzewie widoku —
     usuwało też kontener arkusza i z drukarki wychodziła pusta kartka. */
  let restorePrint = null;

  function restore() {
    if (!restorePrint) return;
    const r = restorePrint;
    restorePrint = null;
    if (r.next && r.parent.contains(r.next)) r.parent.insertBefore(r.sheet, r.next);
    else r.parent.appendChild(r.sheet);
    document.body.classList.remove('printing');
    const root = document.getElementById('printRoot');
    if (root) root.innerHTML = '';
  }

  function doPrint(which) {
    const host = document.getElementById('view');
    const sheet = host && host.querySelector(which === 'cards' ? '.psheet--cards' : which === 'list' ? '.psheet--list' : '.psheet--week');
    const root = document.getElementById('printRoot');
    if (!sheet || !root) return;

    restore();                                   // gdyby coś zostało z poprzedniego razu
    restorePrint = { sheet: sheet, parent: sheet.parentNode, next: sheet.nextSibling };
    root.appendChild(sheet);
    document.body.classList.add('printing');
    pageRule(which === 'cards' ? state.cardsOrientation : which === 'list' ? state.lOrientation : state.orientation);

    setTimeout(function () {
      window.print();
      setTimeout(restore, 1500);                 // zabezpieczenie, gdyby afterprint nie przyszedł
    }, 60);
  }

  window.addEventListener('afterprint', restore);

  /* ============================================================
     WIDOK
     ============================================================ */
  const PX_PER_MM = 96 / 25.4;

  /**
   * Wysokość nagłówka, tytułu i stopki zależy od fontu i treści, więc
   * zamiast jej zgadywać — mierzymy gotowy arkusz i skracamy wiersze tak,
   * żeby na pewno zmieścił się na jednej stronie A4. Karteczki dostają
   * dokładnie tę samą, skorygowaną skalę, więc dalej pasują do kratek.
   */
  function fitSheets(host) {
    const week = host.querySelector('.psheet--week');
    if (!week) return;
    const g = geometry();
    const rows = host.querySelectorAll('.wcell, .wgrid__time');
    if (!rows.length) return;

    const availablePx = g.usableH * PX_PER_MM;
    const actualPx = week.getBoundingClientRect().height;
    if (!actualPx) return;

    const overflowPx = actualPx - availablePx;
    if (overflowPx <= 0.5) return;                       // mieści się — nic nie robimy

    const overflowMm = overflowPx / PX_PER_MM;
    const newRowH = Math.max(4, g.rowH - (overflowMm / g.hours.length) - 0.15);

    rows.forEach(function (el) { el.style.height = mm(newRowH); });
    host.querySelectorAll('.card-cut[data-dur]').forEach(function (el) {
      const dur = Number(el.getAttribute('data-dur')) || 60;
      el.style.height = mm(Math.max(7, (newRowH * dur) / 60 - 1));
    });
  }

  /**
   * Dopasowuje wielkość liter na karteczkach do ich szerokości — pełne
   * imię i nazwisko ma się zmieścić, a nie urywać wielokropkiem.
   * Zmniejszamy stopniowo, a gdy to nie wystarczy, pozwalamy złamać
   * nazwisko do drugiej linii.
   */
  function fitCardText(host) {
    const MAX = 3.2, MIN = 2.0, STEP = 0.1;

    host.querySelectorAll('.card-cut__name').forEach(function (el) {
      el.style.whiteSpace = 'nowrap';
      el.style.fontSize = MAX + 'mm';
      let size = MAX, guard = 0;
      while (el.scrollWidth > el.clientWidth + 0.5 && size > MIN && guard++ < 30) {
        size = Math.round((size - STEP) * 100) / 100;
        el.style.fontSize = size + 'mm';
      }
      if (el.scrollWidth > el.clientWidth + 0.5) {
        // wyjątkowo długie nazwisko — dwie linie zamiast wielokropka
        el.style.whiteSpace = 'normal';
        el.style.lineHeight = '1.05';
        el.style.wordBreak = 'break-word';
      }
    });

    /* wiersze opisowe skracamy tą samą metodą, tylko z mniejszego pułapu */
    host.querySelectorAll('.card-cut__meta, .card-cut__time').forEach(function (el) {
      const start = el.classList.contains('card-cut__time') ? 2.4 : 2.4;
      el.style.fontSize = start + 'mm';
      let size = start, guard = 0;
      while (el.scrollWidth > el.clientWidth + 0.5 && size > 1.7 && guard++ < 20) {
        size = Math.round((size - 0.1) * 100) / 100;
        el.style.fontSize = size + 'mm';
      }
    });
  }

  /**
   * Podgląd skalujemy tak, by szeroki arkusz A4 zmieścił się w kolumnie.
   * Pomiar musi trafić w moment, gdy układ jest już policzony — stąd
   * zabezpieczenie i ponowna próba w kolejnej klatce.
   */
  function scalePreview(host, attempt) {
    host.querySelectorAll('.print-preview').forEach(function (wrap) {
      const stage = wrap.querySelector('.print-preview__stage');
      if (!stage) return;

      stage.style.transform = 'none';
      stage.style.width = 'auto';
      wrap.style.height = 'auto';

      const available = wrap.clientWidth;
      const natural = Math.max(stage.scrollWidth, stage.getBoundingClientRect().width);

      if (!available || !natural) {
        // układ jeszcze nie gotowy — spróbuj ponownie, ale nie w nieskończoność
        if ((attempt || 0) < 5) requestAnimationFrame(function () { scalePreview(host, (attempt || 0) + 1); });
        return;
      }

      const scale = Math.min(1, available / natural);
      stage.style.width = natural + 'px';
      stage.style.transform = 'scale(' + scale + ')';
      wrap.style.height = (stage.scrollHeight * scale) + 'px';

      const badge = wrap.closest('.section') && wrap.closest('.section').querySelector('.print-scale');
      if (badge) badge.textContent = 'podgląd ' + Math.round(scale * 100) + '%';
    });
  }

  window.TF.Views.print = {
    title: 'Wydruki',
    subtitle: 'Szablon tygodnia, karteczki i lista uczniów',
    render: function (params, query) {
      defaults();
      if (query && query.week) { state.weekStart = U.startOfWeek(query.week); state.dated = true; state.tab = 'week'; }
      if (query && (query.tab === 'list' || query.tab === 'week')) state.tab = query.tab;
      const tabs = '<div class="segmented mb-4" data-seg="tab" style="max-width:460px">' +
        [['week', '🗓️ Tydzień i karteczki'], ['list', '📋 Lista uczniów']].map(function (o) {
          return '<button type="button" class="' + (state.tab === o[0] ? 'is-active' : '') + '" data-val="' + o[0] + '" style="flex:1">' + o[1] + '</button>';
        }).join('') + '</div>';

      if (state.tab === 'list') {
        return tabs + '<div class="grid grid-1-2">' +
            '<div class="col gap-4">' + listPresetsCard() + listConfigCard() + '</div>' +
            '<div>' +
              '<div class="section" style="margin-top:0">' +
                '<div class="section__head"><h2>Podgląd</h2>' +
                '<div class="row gap-3"><span class="print-scale"></span>' +
                '<button class="btn btn--sm btn--brand" data-action="printList">' + icon('printer', 14) + ' Drukuj</button></div></div>' +
                '<div class="print-preview"><div class="print-preview__stage">' + listSheet() + '</div></div>' +
              '</div>' +
            '</div>' +
          '</div>';
      }

      if (!S().repo('students').all().length) {
        return tabs + '<div class="card">' + UI.empty({
          icon: 'printer', title: 'Najpierw dodaj uczniów',
          text: 'Szablon tygodnia wydrukujesz od razu, ale karteczki powstają z Twojej bazy uczniów.',
          ctaLabel: 'Dodaj ucznia', ctaAction: 'addStudent'
        }) + '</div>' +
        '<div class="section">' + configCard() + '</div>' +
        '<div class="section"><div class="section__head"><h2>Podgląd</h2>' +
        '<span class="print-scale"></span></div>' +
        '<div class="print-preview"><div class="print-preview__stage">' + weekSheet() + '</div></div></div>';
      }

      return tabs + '<div class="grid grid-1-2">' +
          '<div class="col gap-4">' + configCard() + cardsConfigCard() + howToCard() + '</div>' +
          '<div>' +
            '<div class="section" style="margin-top:0">' +
              '<div class="section__head"><h2>Podgląd</h2>' +
              '<div class="row gap-3"><span class="print-scale"></span>' +
              '<button class="btn btn--sm" data-action="printWeek">' + icon('printer', 14) + ' Tydzień</button>' +
              '<button class="btn btn--sm" data-action="printCards">' + icon('scissors', 14) + ' Karteczki</button></div></div>' +
              '<div class="print-preview"><div class="print-preview__stage">' +
                weekSheet() + cardsSheet() +
              '</div></div>' +
            '</div>' +
          '</div>' +
        '</div>';
    },

    mount: function (host) {
      fitSheets(host);
      fitCardText(host);
      scalePreview(host);
      // jeden nasłuch zmiany rozmiaru naraz (dawniej przybywał z każdym odświeżeniem widoku)
      if (window.TF._printResize) window.removeEventListener('resize', window.TF._printResize);
      const onResize = U.debounce(function () {
        if (!host.isConnected) { window.removeEventListener('resize', onResize); return; }
        scalePreview(host);
      }, 150);
      window.TF._printResize = onResize;
      window.addEventListener('resize', onResize);

      /* przełączniki segmentowe */
      host.addEventListener('click', function (e) {
        const pr = e.target.closest('[data-lpreset]');
        if (pr) {
          const p = LPRESETS.find(function (x) { return x.id === pr.getAttribute('data-lpreset'); });
          if (p) { Object.assign(state, p.set()); saveList(); window.TF.Router.refresh(); }
          return;
        }
        const b = e.target.closest('[data-seg] [data-val]');
        if (!b) return;
        const name = b.closest('[data-seg]').getAttribute('data-seg');
        if (name === 'tab') { window.TF.Router.go('#/print?tab=' + b.getAttribute('data-val')); return; }
        state[name] = b.getAttribute('data-val');
        if (name === 'subdiv') state.subdiv = Number(state.subdiv);
        if (name === 'lCheckHead') state.lCheckFrom = '';            // inna jednostka — od bieżącego tygodnia / miesiąca
        if (LIST_FIELDS.indexOf(name) !== -1) saveList();
        window.TF.Router.refresh();
      });

      /* pola tekstowe i przełączniki */
      host.addEventListener('change', function (e) {
        const colEl = e.target.closest('[data-lcol]');
        if (colEl) {
          const id = colEl.getAttribute('data-lcol');
          const set = (state.lCols || []).filter(function (x) { return x !== id; });
          if (colEl.checked) set.push(id);
          state.lCols = LCOLS.map(function (c) { return c.id; }).filter(function (x) { return set.indexOf(x) !== -1; });
          saveList();
          window.TF.Router.refresh();
          return;
        }
        const el = e.target.closest('[data-cfg]');
        if (!el) return;
        const key = el.getAttribute('data-cfg');
        state[key] = el.type === 'checkbox' ? el.checked : el.value;
        if (key === 'lCheckFrom' && /^\d{4}-\d{2}$/.test(state.lCheckFrom)) state.lCheckFrom += '-01';   // pole „miesiąc”
        if (['lChecks', 'lBlank', 'lEntries'].indexOf(key) !== -1) state[key] = Math.max(0, Math.min(key === 'lEntries' ? 8 : 40, Math.round(Number(state[key]) || 0)));
        if (LIST_FIELDS.indexOf(key) !== -1) saveList();
        if (key === 'from' && U.toMin(state.from) >= U.toMin(state.to)) state.to = U.toTime(U.toMin(state.from) + 60);
        if (key === 'to' && U.toMin(state.to) <= U.toMin(state.from)) state.from = U.toTime(Math.max(0, U.toMin(state.to) - 60));
        if (key === 'weekStart') state.weekStart = U.startOfWeek(state.weekStart);
        window.TF.Router.refresh();
      });
    },

    print: doPrint,
    state: state
  };
})();
