/* ============================================================
   TutorFlow — views/income.js
   Ewidencja przychodów: kwartały z limitem działalności
   nierejestrowanej, miesiące, uproszczona ewidencja sprzedaży
   (przychód należny = odbyte i płatne lekcje), eksport CSV, druk.
   To pomoc — nie porada podatkowa (decyzje potwierdza księgowa).
   ============================================================ */
(function () {
  'use strict';
  const U = window.TF.U;
  const M = window.TF.Models;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const UI = window.TF.UI;
  const icon = window.TF.icon;

  /* Limit działalności nierejestrowanej: 225% płacy minimalnej na kwartał (od 2025 r.).
     2026: płaca 4806 zł → 10 813,50 zł; 2027: płaca 4950 zł (Dz.U. 2026 poz. 1213) → 11 137,50 zł. */
  const UNREG_LIMITS = { 2025: 10498.5, 2026: 10813.5, 2027: 11137.5 };   // 2025: 225% × 4666 zł
  const BIZ = [['unregistered', 'Działalność nierejestrowana'], ['jdg', 'Firma (JDG)'], ['', 'Nie dotyczy']];
  const state = { year: null, q: null };

  function limitFor(y) {
    const o = (S().settings().unregLimits || {})[y];
    return Number(o) > 0 ? Number(o) : (UNREG_LIMITS[y] || null);
  }
  const qOf = (d) => Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1;
  function qRange(y, q) {
    const from = y + '-' + String((q - 1) * 3 + 1).padStart(2, '0') + '-01';
    return [from, U.endOfMonth(y + '-' + String(q * 3).padStart(2, '0') + '-01')];
  }

  /** Wiersze ewidencji: przychód należny = lekcje odbyte + płatne odwołania/nieobecności (wg daty lekcji) */
  function lines(from, to) {
    const payById = {};
    S().repo('payments').all().forEach((p) => { payById[p.id] = p; });
    const payByLesson = {};
    S().repo('payments').all().forEach((p) => (p.lessonIds || []).forEach((id) => { payByLesson[id] = p; }));
    const c = C();
    let run = 0, curQ = null;
    return S().lessonsBetween(from, to).filter((l) => c.isBillable(l) && c.lessonValue(l) > 0).map((l) => {
      const q = l.date.slice(0, 4) + 'Q' + qOf(l.date);
      if (q !== curQ) { curQ = q; run = 0; }
      const amount = c.lessonValue(l);
      run += amount;
      const p = (l.paymentId && payById[l.paymentId]) || payByLesson[l.id] || null;
      const status = M.LESSON_STATUS[l.status] || {};
      return {
        lesson: l, date: l.date, amount: amount, running: run,
        desc: 'Korepetycje — ' + (l.subject || 'zajęcia') + ', ' + U.durLabel(l.duration) + (l.status !== 'done' ? ' (' + (status.short || '').toLowerCase() + ', płatna)' : ''),
        student: S().studentName(l.studentId),
        paid: p ? { date: p.date, amount: p.amount, method: (M.PAYMENT_METHOD[p.method] || {}).label || p.method }
          : (l.paymentStatus === 'package' || l.packageId ? { date: '', amount: null, method: 'pakiet' } : null)
      };
    });
  }

  /** Podsumowanie roku: miesiące i kwartały (należne, wpłaty, liczba lekcji) */
  function yearSummary(y) {
    const st = S().settings();
    const jdgFrom = st.bizMode === 'jdg' && st.jdgFrom ? st.jdgFrom : null;
    const all = lines(y + '-01-01', y + '-12-31');
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const mk = y + '-' + String(m).padStart(2, '0');
      const ls = all.filter((x) => x.date.slice(0, 7) === mk);
      months.push({ mk: mk, due: U.sum(ls, (x) => x.amount), n: ls.length, paid: C().cashIn(mk + '-01', U.endOfMonth(mk + '-01')) });
    }
    const quarters = [1, 2, 3, 4].map((q) => {
      const r = qRange(y, q);
      const ls = all.filter((x) => x.date >= r[0] && x.date <= r[1]);
      const forLimit = ls.filter((x) => !jdgFrom || x.date < jdgFrom);
      return { q: q, from: r[0], to: r[1], due: U.sum(ls, (x) => x.amount), dueLimit: U.sum(forLimit, (x) => x.amount),
        paid: C().cashIn(r[0], r[1]), n: ls.length, afterJdg: !!jdgFrom && r[0] >= jdgFrom };
    });
    return { all: all, months: months, quarters: quarters, total: U.sum(all, (x) => x.amount), paid: U.sum(months, (m) => m.paid) };
  }

  /* ---------------- CSV / druk ---------------- */
  const dec = (n) => (n === null || n === undefined || n === '') ? '' : String(Math.round(Number(n) * 100) / 100).replace('.', ',');
  function csv(rows) {
    return '﻿' + rows.map((r) => r.map((v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(';')).join('\r\n');
  }
  function exportCsv(y, q) {
    const r = q ? qRange(y, q) : [y + '-01-01', y + '-12-31'];
    const ls = lines(r[0], r[1]);
    const rows = [['Lp.', 'Data sprzedaży', 'Opis', 'Uczeń', 'Przychód należny (zł)', 'Narastająco w kwartale (zł)', 'Data zapłaty', 'Kwota zapłaty (zł)', 'Sposób zapłaty']];
    ls.forEach((x, i) => rows.push([i + 1, x.date, x.desc, x.student, dec(x.amount), dec(x.running),
      x.paid ? x.paid.date : '', x.paid ? dec(x.paid.amount) : '', x.paid ? x.paid.method : 'nieopłacona']));
    rows.push([]);
    rows.push(['', '', 'Razem', '', dec(U.sum(ls, (x) => x.amount))]);
    U.download('ewidencja-przychodow-' + y + (q ? '-Q' + q : '') + '.csv', csv(rows), 'text/csv;charset=utf-8');
    UI.toast('Pobrano ewidencję (CSV)', { type: 'ok', desc: ls.length + ' ' + U.plural(ls.length, 'pozycja', 'pozycje', 'pozycji') + ' · ' + U.money(U.sum(ls, (x) => x.amount)) });
  }
  function printSheet(y, q) {
    const st = S().settings();
    const r = q ? qRange(y, q) : [y + '-01-01', y + '-12-31'];
    const ls = lines(r[0], r[1]);
    const esc = U.esc;
    const money = (n) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' zł';
    const w = window.open('', '_blank');
    if (!w) { UI.toast('Przeglądarka zablokowała nowe okno', { type: 'warn', desc: 'Zezwól na wyskakujące okna albo pobierz CSV.' }); return; }
    w.document.write('<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Ewidencja przychodów ' + y + (q ? ' Q' + q : '') + '</title>' +
      '<style>body{font:12px/1.4 system-ui,sans-serif;margin:16mm;color:#111}h1{font-size:17px;margin:0 0 4px}p{margin:0 0 10px;color:#444}' +
      'table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eee}' +
      'td.n{text-align:right;white-space:nowrap}tfoot td{font-weight:700}.f{margin-top:14px;font-size:10px;color:#777}@page{size:A4;margin:12mm}</style></head><body>' +
      '<h1>Uproszczona ewidencja sprzedaży — ' + y + (q ? ', ' + q + '. kwartał' : '') + '</h1>' +
      '<p>' + esc(st.tutorName || '') + (st.tutorName ? ' · ' : '') + 'Okres: ' + esc(U.fmtDate(r[0])) + ' – ' + esc(U.fmtDate(r[1])) +
      ' · przychód należny (wykonane usługi), obok informacja o zapłacie</p>' +
      '<table><thead><tr><th>Lp.</th><th>Data sprzedaży</th><th>Opis</th><th>Uczeń</th><th>Przychód należny</th><th>Narastająco w kwartale</th><th>Zapłata</th></tr></thead><tbody>' +
      ls.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(U.fmtDate(x.date)) + '</td><td>' + esc(x.desc) + '</td><td>' + esc(x.student) +
        '</td><td class="n">' + money(x.amount) + '</td><td class="n">' + money(x.running) + '</td><td>' +
        (x.paid ? esc((x.paid.date ? U.fmtDate(x.paid.date) + ' · ' : '') + x.paid.method) : 'nieopłacona') + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td colspan="4">Razem</td><td class="n">' + money(U.sum(ls, (x) => x.amount)) + '</td><td colspan="2"></td></tr></tfoot></table>' +
      '<div class="f">© 2026 Sowie Fiszki</div>' +
      '<script>setTimeout(function(){window.print()},300)<\/script></body></html>');
    w.document.close();
  }

  /* ---------------- widok ---------------- */
  window.TF.Views.income = {
    title: 'Ewidencja przychodów',
    subtitle: function () { return 'Kwartały, limit działalności nierejestrowanej, eksport dla księgowej'; },
    render: function () {
      const st = S().settings();
      const t = U.today();
      const y = state.year || Number(t.slice(0, 4));
      state.year = y;
      const q = state.q || (Number(t.slice(0, 4)) === y ? qOf(t) : 4);
      state.q = q;
      const sum = yearSummary(y);
      const mode = st.bizMode || '';
      const lim = limitFor(y);
      const years = U.uniq(S().repo('lessons').all().map((l) => Number(l.date.slice(0, 4))).concat([Number(t.slice(0, 4)), Number(t.slice(0, 4)) + 1]))
        .filter((x) => x >= 2020 && x <= Number(t.slice(0, 4)) + 1).sort();

      const head =
        '<div class="row gap-3 wrap mb-4">' +
          '<div class="segmented">' + years.map((x) => '<button class="' + (x === y ? 'is-active' : '') + '" data-action="incYear" data-year="' + x + '">' + x + '</button>').join('') + '</div>' +
          '<div class="grow"></div>' +
          '<div class="segmented" title="Forma prowadzenia korepetycji">' + BIZ.map((b) =>
            '<button class="' + (mode === b[0] ? 'is-active' : '') + '" data-action="incMode" data-mode="' + b[0] + '">' + b[1] + '</button>').join('') + '</div>' +
        '</div>' +
        (mode === 'jdg' ? '<div class="row gap-2 wrap mb-4 small"><label for="incJdg">Firma (JDG) od dnia:</label>' +
          '<input class="input input--sm" type="date" id="incJdg" value="' + U.esc(st.jdgFrom || '') + '" style="width:auto">' +
          '<button class="btn btn--xs" data-action="incJdgSave">Zapisz</button>' +
          '<span class="dim">— limit działalności nierejestrowanej liczymy tylko przed tą datą</span></div>' : '');

      const qCards = '<div class="grid grid-4 mb-4">' + sum.quarters.map((x) => {
        const pct = lim ? Math.min(100, (x.dueLimit / lim) * 100) : 0;
        const showLim = (mode === 'unregistered' || (mode === 'jdg' && !x.afterJdg)) && lim;
        const over = showLim && x.dueLimit > lim;
        return '<div class="card"><div class="card__body">' +
          '<div class="small dim">' + x.q + '. kwartał <span class="tiny">(' + U.fmtDate(x.from, 'short') + '–' + U.fmtDate(x.to, 'short') + ')</span></div>' +
          '<div class="bold mt-1" style="font-size:var(--fs-xl)">' + U.money(x.due) + '</div>' +
          '<div class="tiny dim">przychód należny · ' + U.lessonsLabel(x.n) + ' · wpłaty ' + U.money(x.paid) + '</div>' +
          (showLim ? '<div class="mt-3">' + UI.progress(pct, over ? 'bad' : pct >= 80 ? 'warn' : 'ok') +
            '<div class="tiny mt-1 ' + (over ? 'pos-down' : '') + '">' + (over ? '⚠️ Limit przekroczony o ' + U.money(x.dueLimit - lim)
              : 'Do limitu zostało ' + U.money(lim - x.dueLimit)) + ' (limit ' + U.money(lim) + ')</div></div>' : '') +
          (x.afterJdg ? '<div class="tiny dim mt-2">Okres po założeniu firmy</div>' : '') +
        '</div></div>';
      }).join('') + '</div>';

      const overQ = sum.quarters.filter((x) => mode === 'unregistered' && lim && x.dueLimit > lim);
      const warn = overQ.length
        ? '<div class="insight insight--bad mb-4"><span class="insight__ico">!</span><div class="insight__body"><strong>Przekroczony limit działalności nierejestrowanej (' +
          overQ.map((x) => x.q + '. kw.').join(', ') + ')</strong><p>Działalność staje się gospodarczą od dnia przekroczenia limitu — na wniosek o wpis do CEIDG jest 7 dni. ' +
          'Skonsultuj to z księgową.</p></div></div>'
        : (mode === 'unregistered' && !lim ? '<div class="insight insight--warn mb-4"><span class="insight__ico">!</span><div class="insight__body">' +
            'Brak kwoty limitu na rok ' + y + ' — wpisz ją niżej (225% płacy minimalnej na kwartał).</div></div>' : '');

      const monthsCard = UI.card('Miesiące ' + y,
        '<div class="table-wrap"><table class="table"><thead><tr><th>Miesiąc</th><th class="num">Lekcje</th><th class="num">Przychód należny</th><th class="num">Wpłaty</th></tr></thead><tbody>' +
        sum.months.map((m) => '<tr' + (m.mk === t.slice(0, 7) ? ' class="is-current"' : '') + '><td>' + U.cap(U.monthLabel(m.mk)) + '</td><td class="num">' + (m.n || '—') +
          '</td><td class="num bold">' + (m.due ? U.money(m.due) : '—') + '</td><td class="num">' + (m.paid ? U.money(m.paid) : '—') + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td class="bold">Razem</td><td class="num">' + sum.all.length + '</td><td class="num bold">' + U.money(sum.total) +
        '</td><td class="num">' + U.money(sum.paid) + '</td></tr></tfoot></table></div>', { noPad: true });

      const r = qRange(y, q);
      const ql = sum.all.filter((x) => x.date >= r[0] && x.date <= r[1]);
      const ledger = UI.card('Uproszczona ewidencja sprzedaży',
        '<div class="row gap-2 wrap mb-3">' +
          '<div class="segmented">' + [1, 2, 3, 4].map((n) => '<button class="' + (n === q ? 'is-active' : '') + '" data-action="incQ" data-q="' + n + '">' + n + '. kw.</button>').join('') + '</div>' +
          '<div class="grow"></div>' +
          '<button class="btn btn--sm" data-action="incCsv" data-q="' + q + '">' + icon('download', 14) + ' CSV kwartału</button>' +
          '<button class="btn btn--sm" data-action="incCsv" data-q="">' + icon('download', 14) + ' CSV roku</button>' +
          '<button class="btn btn--sm" data-action="incPrint" data-q="' + q + '">' + icon('printer', 14) + ' Drukuj</button>' +
        '</div>' +
        (ql.length
          ? '<div class="table-wrap"><table class="table"><thead><tr><th>Lp.</th><th>Data</th><th>Uczeń · usługa</th><th class="num">Należne</th><th class="num">Narastająco</th><th>Zapłata</th></tr></thead><tbody>' +
            ql.map((x, i) => '<tr><td class="dim">' + (i + 1) + '</td><td class="nowrap">' + U.fmtDate(x.date) + '</td><td><div class="truncate" style="max-width:240px"><b>' + U.esc(x.student) + '</b></div><div class="tiny dim truncate" style="max-width:240px">' + U.esc(x.desc.replace(/^Korepetycje — /, '')) + '</div>' +
              '</td><td class="num bold">' + U.money(x.amount) +
              '</td><td class="num">' + U.money(x.running) + '</td><td class="small nowrap">' +
              (x.paid ? U.esc((x.paid.date ? U.fmtDate(x.paid.date, 'short') + ' · ' : '') + x.paid.method) : '<span class="badge badge--warn">nieopłacona</span>') +
              '</td></tr>').join('') + '</tbody></table></div>'
          : '<p class="dim small">Brak przychodu w tym kwartale (odbytych i płatnych lekcji).</p>'),
        { subtitle: q + '. kwartał ' + y + ' · ' + U.money(U.sum(ql, (x) => x.amount)) });

      const limitsCard = UI.card('Limit i zasady',
        '<div class="small">' +
          '<p><b>Działalność nierejestrowana</b> — limit przychodu to <b>225% płacy minimalnej na kwartał</b>: ' +
            Object.keys(UNREG_LIMITS).filter((k) => Number(k) >= 2026).map((k) => k + ': ' + U.money(limitFor(Number(k)))).join(' · ') + '.</p>' +
          '<p class="mt-2">Do limitu liczy się <b>przychód należny</b> (wykonane usługi — odbyte lekcje i płatne odwołania), nawet jeśli uczeń jeszcze nie zapłacił. ' +
            'Koszty go nie zmniejszają. Wpłaty pokazujemy obok dla porządku.</p>' +
          '<p class="mt-2">Po przekroczeniu limitu działalność staje się gospodarczą od tego dnia — na wpis do CEIDG jest 7 dni.</p>' +
          '<div class="row gap-2 wrap mt-3"><label for="incLim">Limit na ' + y + ' (zł / kwartał):</label>' +
            '<input class="input input--sm" type="number" min="0" step="0.5" id="incLim" value="' + (lim || '') + '" style="width:130px">' +
            '<button class="btn btn--xs" data-action="incLimSave" data-year="' + y + '">Zapisz</button></div>' +
          '<p class="tiny dim mt-3">To pomoc w porządkowaniu przychodów, nie porada podatkowa — zasady (np. przedpłaty i pakiety) potwierdź z księgową.</p>' +
          (window.TF.Cloud && window.TF.Cloud.isAdmin && window.TF.Cloud.isAdmin()
            ? '<p class="small mt-3">💼 Przychody z Korepetycji widać też w <a href="studio.html" class="link">Studio</a> — tam wystawisz rachunki.</p>' : '') +
        '</div>');

      return head + warn + qCards +
        '<div class="grid grid-2-1">' +
          '<div class="col gap-4">' + ledger + monthsCard + '</div>' +
          '<div class="col gap-4">' + limitsCard + '</div>' +
        '</div>';
    },
    mount: function () {},
    exportCsv: exportCsv,
    printSheet: printSheet,
    setYear: function (y) { state.year = y; state.q = null; },
    year: function () { return state.year || Number(U.today().slice(0, 4)); },
    setQ: function (q) { state.q = q; },
    lines: lines, yearSummary: yearSummary, limitFor: limitFor, UNREG_LIMITS: UNREG_LIMITS
  };
})();
