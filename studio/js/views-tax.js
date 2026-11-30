/* ============================================================
   💼 Studio — Podatki i ZUS (orientacyjny szacunek) + Terminy
   ============================================================ */
(function () {
  'use strict';
  const ST = window.ST;
  const U = ST.U, M = ST.M, UI = ST.UI, H = ST.H;
  const V = ST.V = ST.V || {};
  const esc = U.esc, money = U.money, money0 = U.money0;
  const FORMS = ['ryczalt', 'skala', 'liniowy'];
  const FORM_SHORT = { ryczalt: 'Ryczałt', skala: 'Skala 12% / 32%', liniowy: 'Liniowy 19%' };
  const pct = (x) => (Math.round(x * 1000) / 10).toString().replace('.', ',') + '%';

  /* ======================= PODATKI I ZUS ======================= */
  V.tax = function (el) {
    const d = ST.data, t = d.settings.tax, Y = ST.ui.year;
    const J = d.settings.status.jdgFrom;
    const scope = ST.ui.taxScope || ((U.isDate(J) && U.yearOf(J) <= Y) ? 'jdg' : 'year');
    const detail = ST.ui.taxForm || (t.form !== 'undecided' ? t.form : 'ryczalt');
    const rows = H.rows();
    const res = {};
    FORMS.forEach((f) => { res[f] = M.estimate(d, rows, Y, f, scope); });
    const p = M.params(d, Y), py = M.paramsYearFor(d, Y);
    const todo = (p.todo || []);
    const e = res[detail];
    const unreg = M.unregYear(d, rows, Y);

    const controls =
      '<div class="card"><div class="card__head"><div><h2>⚙️ Założenia</h2><p>Zmiany zapisują się w Twoich ustawieniach</p></div></div><div class="card__body form-grid st-form-3">' +
        UI.field('Rok', H.yearSelect('year', Y)) +
        UI.field('Zakres', UI.select('scope', [['jdg', U.isDate(J) ? 'Od założenia JDG (' + U.fmtDate(J) + ')' : 'Od założenia JDG (brak daty)'], ['year', 'Cały rok — symulacja (JDG od stycznia)']], scope)) +
        UI.field('Forma opodatkowania', UI.select('form', Object.keys(M.TAX_FORMS).map((k) => [k, M.TAX_FORMS[k]]), t.form)) +
        UI.field('Etap ZUS', UI.select('zusMode', Object.keys(M.ZUS_MODES).map((k) => [k, M.ZUS_MODES[k]]), t.zusMode)) +
        (t.zusMode === 'auto' ? UI.field('Po preferencyjnym ZUS', UI.select('afterPref', [['full', 'Pełny ZUS'], ['malyplus', 'Mały ZUS Plus']], t.afterPref)) : '') +
        ((t.zusMode === 'malyplus' || (t.zusMode === 'auto' && t.afterPref === 'malyplus')) ?
          UI.field('Podstawa Mały ZUS Plus (zł)', UI.input('malyPlusBase', t.malyPlusBase ? U.amount(t.malyPlusBase).replace(/ /g, ' ') : '', { inputmode: 'decimal', placeholder: U.amount(p.malyPlusMin) + ' – ' + U.amount(p.malyPlusMax) }),
            'Połowa średniego miesięcznego dochodu z poprzedniego roku (min. ' + money(p.malyPlusMin) + ', maks. ' + money(p.malyPlusMax) + ')') : '') +
        UI.field('Zaliczki na podatek', UI.select('period', [['month', 'Co miesiąc'], ['quarter', 'Co kwartał']], t.period)) +
        '<div class="span2 col gap-2">' + UI.check('chorobowe', t.chorobowe, 'Dobrowolne ubezpieczenie chorobowe (2,45%)') +
        UI.check('reducingUsed', t.reducingUsed, 'Kwotę zmniejszającą podatek (' + money0(p.pitReducing) + ') wykorzystuję już gdzie indziej, np. na etacie (skala)') + '</div>' +
      '</div></div>';

    let compare = '';
    if (res.ryczalt.empty) {
      compare = '<div class="card"><div class="card__body">' + UI.empty('🧮', res.ryczalt.reason === 'later' ? 'JDG zaczyna się później niż w ' + Y + ' r.' : 'Brak daty założenia JDG',
        'Wybierz zakres „Cały rok — symulacja” albo wpisz datę JDG w Ustawieniach → Status działalności.') + '</div></div>';
    } else {
      const head = '<tr><th></th>' + FORMS.map((f) => '<th class="num"><button class="st-th-btn' + (f === detail ? ' is-active' : '') + '" data-act="detail" data-f="' + f + '">' + FORM_SHORT[f] + (t.form === f ? ' ✓' : '') + '</button></th>').join('') + '</tr>';
      const line = (label, fn, cls) => '<tr class="' + (cls || '') + '"><td>' + label + '</td>' + FORMS.map((f) => '<td class="num' + (f === detail ? ' st-col-active' : '') + '">' + fn(res[f]) + '</td>').join('') + '</tr>';
      compare = '<div class="card"><div class="card__head"><div><h2>⚖️ Porównanie form — ' + Y + '</h2><p>' + (scope === 'jdg' ? 'Od ' + U.fmtDate(res.ryczalt.from) : 'Symulacja: cały rok') +
        ' · kliknij nazwę formy, żeby zobaczyć szczegóły</p></div></div><div class="table-wrap"><table class="table table--compact"><thead>' + head + '</thead><tbody>' +
        line('Przychód', (r) => money(r.revenue)) +
        line('Koszty <span class="dim tiny">(na ryczałcie się nie odlicza)</span>', (r) => money(r.costs)) +
        line('Składki społeczne ZUS', (r) => money(r.social)) +
        line('Składka zdrowotna', (r) => money(r.health)) +
        line('Podatek dochodowy', (r) => money0(r.tax) + (r.missingRates && r.missingRates.length ? ' <span class="badge badge--warn" title="Brak stawki ryczałtu dla części źródeł">!</span>' : '')) +
        line('Razem do zapłaty', (r) => '<b>' + money(r.total) + '</b>', 'st-total') +
        line('Zostaje (przychód − koszty − razem)', (r) => '<b>' + money(r.net) + '</b>') +
        line('Obciążenie (% przychodu)', (r) => pct(r.burden)) +
        '</tbody></table></div></div>';
    }

    let detailHtml = '';
    if (!e.empty) {
      let top = '';
      if (detail === 'ryczalt') {
        top = (e.missingRates.length ? '<div class="st-note st-note--warn">⚠️ Brak stawki ryczałtu dla: ' + e.missingRates.map((k) => '<b>' + esc(H.src(k)) + '</b>').join(', ') +
          ' — ich podatek liczę jako 0 zł. Stawkę (po ustaleniu z księgową) wybierzesz w <a class="st-link" href="#/settings">Ustawieniach → Źródła przychodu</a>.</div>' : '') +
          '<table class="table table--compact"><thead><tr><th>Źródło</th><th class="num">Przychód</th><th class="num">Stawka</th><th class="num">Podstawa</th><th class="num">Podatek</th></tr></thead><tbody>' +
          (e.bySource.length ? e.bySource.map((x) => '<tr><td>' + esc(H.src(x.sourceId)) + '</td><td class="num">' + money(x.revenue) + '</td><td class="num">' + (x.rate == null ? '<span class="badge badge--warn">do ustalenia</span>' : String(x.rate).replace('.', ',') + '%') + '</td>' +
            '<td class="num">' + money0(x.base) + '</td><td class="num">' + money0(x.tax) + '</td></tr>').join('') : '<tr><td colspan="5" class="dim">Brak przychodów w tym okresie.</td></tr>') +
          '</tbody></table>' +
          '<ul class="st-explain"><li>Od przychodu odliczam składki społeczne (' + money(e.social) + ') i 50% zapłaconej składki zdrowotnej (' + money(U.round2(e.health / 2)) + ') — razem ' + money(e.deduction) + ', proporcjonalnie do przychodu ze źródeł.</li>' +
          '<li>Składka zdrowotna: przychód roczny ' + money(e.revenue) + ' → próg ' + e.tier + ' (' + (e.tier === 1 ? 'do ' + money0(p.ryczT1Limit) : e.tier === 2 ? 'do ' + money0(p.ryczT2Limit) : 'powyżej ' + money0(p.ryczT2Limit)) + ') = ' + money(e.healthMonthly) + ' miesięcznie.</li>' +
          '<li>Przy stawce 8,5% nadwyżka ponad 100 000 zł (np. najem) jest opodatkowana 12,5% — tu tego nie liczę.</li></ul>';
      } else {
        top = '<div class="dl" style="max-width:520px">' +
          '<dt>Przychód</dt><dd>' + money(e.revenue) + '</dd><dt>− koszty</dt><dd>' + money(e.costs) + '</dd><dt>− składki społeczne</dt><dd>' + money(e.social) + '</dd>' +
          '<dt><b>= dochód</b></dt><dd><b>' + money(e.income) + '</b></dd>' +
          (detail === 'liniowy' ? '<dt>− odliczona zdrowotna (limit ' + money0(p.linHealthDeductLimit) + ')</dt><dd>' + money(e.healthDeduct) + '</dd>' : '') +
          '<dt>Podstawa opodatkowania</dt><dd>' + money0(e.taxBase) + '</dd>' +
          '<dt>Podatek</dt><dd><b>' + money0(e.tax) + '</b></dd><dt>Składka zdrowotna (' + String(detail === 'liniowy' ? p.healthLinRate : p.healthScaleRate).replace('.', ',') + '% dochodu, min. miesięczne)</dt><dd>' + money(e.health) + '</dd></div>' +
          '<ul class="st-explain">' + (detail === 'skala' ? '<li>Skala: ' + p.pitRate1 + '% do ' + money0(p.pitThreshold) + ', ponad próg ' + p.pitRate2 + '%; kwota zmniejszająca ' + (t.reducingUsed ? '<b>pominięta</b> (wykorzystana gdzie indziej)' : money0(p.pitReducing)) +
            '. Jeśli masz też etat, próg 120 000 zł dotyczy sumy dochodów — szacunek może być za niski.</li><li>Na skali składki zdrowotnej nie odliczasz.</li>'
            : '<li>Liniowy: ' + p.linRate + '% od dochodu, bez kwoty wolnej; zdrowotną odliczasz do limitu.</li>') + '</ul>';
      }
      const mrows = e.months.map((x) => '<tr><td>' + U.MONTHS[x.m - 1] + '</td><td class="num">' + money(x.revenue) + '</td>' + (detail !== 'ryczalt' ? '<td class="num">' + money(x.costs) + '</td>' : '') +
        '<td>' + esc(M.ZUS_STAGE_SHORT[x.stage] || x.stage) + '</td><td class="num">' + money(x.social.total) + '</td><td class="num">' + money(x.health) + '</td></tr>').join('');
      detailHtml = '<div class="card mt-4"><div class="card__head"><div><h2>🔍 Szczegóły — ' + esc(M.TAX_FORMS[detail]) + '</h2><p>' + (t.form === detail ? 'Twoja wybrana forma' : 'Podgląd — wybraną formę ustawisz wyżej') + '</p></div></div>' +
        '<div class="card__body">' + top + '</div>' +
        '<div class="table-wrap"><table class="table table--compact"><thead><tr><th>Miesiąc</th><th class="num">Przychód</th>' + (detail !== 'ryczalt' ? '<th class="num">Koszty</th>' : '') +
        '<th>Etap ZUS</th><th class="num">Społeczne</th><th class="num">Zdrowotna</th></tr></thead><tbody>' + mrows + '</tbody></table></div>' +
        (detail !== 'ryczalt' ? '<div class="card__foot tiny dim">Zdrowotna w miesiącach to zaliczki (min. ' + money(p.healthMin) + '); w rocznym rozliczeniu liczy się dochód z całego roku.</div>' : '') + '</div>';
    }

    const unregHtml = unreg && (unreg.revenue || unreg.costs) && !(scope === 'year' && !U.isDate(J)) ? '<div class="card mt-4"><div class="card__head"><div><h2>🌱 Działalność nierejestrowana w ' + Y + ' r.</h2><p>' +
      U.fmtDate(unreg.from) + ' – ' + U.fmtDate(unreg.to) + (unreg.assumed ? ' (cały rok — ustaw daty w Ustawieniach)' : '') + '</p></div></div><div class="card__body"><div class="dl" style="max-width:520px">' +
      '<dt>Przychód</dt><dd>' + money(unreg.revenue) + '</dd><dt>Koszty</dt><dd>' + money(unreg.costs) + '</dd><dt><b>Dochód</b></dt><dd><b>' + money(unreg.income) + '</b></dd>' +
      '<dt>12% od dochodu</dt><dd>' + money0(unreg.tax12) + '</dd></div>' +
      '<p class="small muted mt-3">Bez ZUS. Dochód wpisujesz w zeznaniu PIT-36 razem z innymi dochodami (np. z etatu) — skala 12% / 32%. „12%” to przybliżenie, gdy kwota wolna jest już wykorzystana (np. przez pensję) i nie przekraczasz progu 120 000 zł.</p></div></div>' : '';

    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>Szacunek podatku i ZUS</h2><p>Parametry na ' + Y + ' r.: stan na ' + U.fmtDate(p.asOf) + (py !== Y ? ' · <b>przyjęto z ' + py + ' r.</b>' : '') +
        (todo.length ? ' · <span class="st-warn-text">' + todo.length + ' ' + U.plural(todo.length, ['wartość', 'wartości', 'wartości']) + ' do aktualizacji</span>' : '') + ' · <a class="st-link" href="#/settings/params">zmień</a></p></div></div>' +
      '<div class="st-note st-note--warn"><b>Orientacyjnie — to nie jest porada podatkowa, decyzje potwierdź z księgową.</b> Szacunek nie uwzględnia m.in. ulg, innych dochodów (np. etatu), wspólnego rozliczenia, proporcji pierwszego miesiąca ani zmian przepisów w trakcie roku.</div>' +
      (p.note ? '<div class="st-note">' + esc(p.note) + '</div>' : '') +
      (t.zusMode === 'employee' ? '<div class="st-note st-note--info">Zbieg tytułów: przy etacie z pensją co najmniej równą płacy minimalnej z JDG płacisz zwykle tylko składkę zdrowotną. Potwierdź z księgową.</div>' : '') +
      controls + '<div class="mt-4">' + compare + '</div>' + detailHtml + unregHtml + H.disclaimer();

    el.onchange = (ev) => {
      const n = ev.target.name, v = ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value;
      if (n === 'year') { ST.ui.year = +v; return ST.App.render(); }
      if (n === 'scope') { ST.ui.taxScope = v; return ST.App.render(); }
      if (n === 'malyPlusBase') {
        const a = U.parseAmount(v);
        return ST.App.commit((dd) => { dd.settings.tax.malyPlusBase = a > 0 ? a : 0; });
      }
      if (['form', 'zusMode', 'afterPref', 'period', 'chorobowe', 'reducingUsed'].includes(n)) {
        if (n === 'form' && v !== 'undecided') ST.ui.taxForm = v;
        ST.App.commit((dd) => { dd.settings.tax[n] = v; });
      }
    };
    el.onclick = (ev) => {
      const b = ev.target.closest('[data-act="detail"]');
      if (b) { ST.ui.taxForm = b.getAttribute('data-f'); ST.App.render(); }
    };
  };

  /* ======================= TERMINY ======================= */
  V.deadlines = function (el) {
    const d = ST.data, t = U.today();
    const showDone = !!ST.ui.showDone;
    const all = M.deadlines(d, U.addDays(t, -120), U.addDays(t, 460));
    const list = all.filter((x) => showDone || !x.done);
    const late = list.filter((x) => !x.done && x.date < t);
    const rest = list.filter((x) => !(!x.done && x.date < t) && (x.date >= t || x.done));
    const groups = {};
    rest.forEach((x) => { const k = x.date.slice(0, 7); (groups[k] = groups[k] || []).push(x); });
    const item = (x) => '<li class="st-dl__item' + (x.done ? ' is-done' : '') + (!x.done && x.date < t ? ' is-late' : '') + '">' +
      '<label class="check" title="Zrobione"><input type="checkbox" data-act="toggle" data-key="' + esc(x.key) + '"' + (x.done ? ' checked' : '') + '><span class="check__box"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span></label>' +
      '<span class="st-dl__date">' + U.fmtDate(x.date) + '<small>' + (x.done ? 'zrobione' : (x.date < t ? 'zaległe' : H.rel(x.date))) + '</small></span>' +
      '<span class="st-dl__title">' + esc(x.title) + '<small>' + esc(x.note) + (x.moved ? ' (' + U.fmtDate(x.due) + ' to dzień wolny — termin przesunięty)' : '') + '</small></span>' +
      (x.kind === 'custom' ? '<span class="row gap-1"><button class="btn btn--xs btn--ghost" data-act="editC" data-id="' + esc(x.id) + '" title="Edytuj">✏️</button><button class="btn btn--xs btn--ghost" data-act="delC" data-id="' + esc(x.id) + '" title="Usuń">🗑</button></span>' : '') +
      '</li>';
    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>Terminy</h2><p>Na podstawie statusu działalności (Ustawienia) i formy opodatkowania (Podatki i ZUS)</p></div>' +
      '<div class="page-head__actions">' + UI.check('showDone', showDone, 'Pokaż zrobione') + '<button class="btn btn--sm btn--brand" data-act="add">+ Przypomnienie</button></div></div>' +
      H.noteStatus() +
      '<div class="st-note">📌 Termin wypadający w sobotę, niedzielę lub święto przesuwam na najbliższy dzień roboczy. ZUS i zaliczki — do 20. dnia następnego miesiąca; zeznanie roczne — do 30 kwietnia; ' +
      'roczne rozliczenie zdrowotnej — do 20 maja. Mały ZUS Plus zgłasza się do 31 stycznia. Działalność nierejestrowana: bez ZUS i zaliczek, tylko zeznanie roczne.</div>' +
      (late.length ? '<div class="card mt-3 st-card-late"><div class="card__head"><h2>⏰ Zaległe</h2></div><div class="card__body card__body--tight"><ul class="st-dl">' + late.map(item).join('') + '</ul></div></div>' : '') +
      (Object.keys(groups).length ? Object.keys(groups).sort().map((k) => '<div class="card mt-3"><div class="card__head"><h2>' + U.MONTHS[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4) + '</h2></div><div class="card__body card__body--tight"><ul class="st-dl">' +
        groups[k].map(item).join('') + '</ul></div></div>').join('')
        : (late.length ? '' : '<div class="card mt-3">' + UI.empty('📅', 'Brak terminów', 'Ustaw status działalności (daty) w Ustawieniach albo dodaj własne przypomnienie.') + '</div>')) +
      H.disclaimer();
    el.onchange = (e) => {
      if (e.target.name === 'showDone') { ST.ui.showDone = e.target.checked; return ST.App.render(); }
      const c = e.target.closest('[data-act="toggle"]');
      if (c) {
        const k = c.getAttribute('data-key'), on = c.checked;
        ST.App.commit((dd) => {
          if (k.startsWith('c:')) { const x = dd.customDeadlines.find((q) => 'c:' + q.id === k); if (x) x.done = on; }
          else if (on) dd.deadlinesDone[k] = U.today(); else delete dd.deadlinesDone[k];
        });
      }
    };
    el.onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.tagName === 'INPUT') return;
      const a = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      if (a === 'add') V.deadlineForm();
      if (a === 'editC') V.deadlineForm(ST.data.customDeadlines.find((x) => x.id === id));
      if (a === 'delC') {
        const c = ST.data.customDeadlines.find((x) => x.id === id);
        if (await UI.confirm({ title: 'Usunąć przypomnienie?', text: c ? U.fmtDate(c.date) + ' · ' + c.title : '', confirmLabel: 'Usuń', danger: true })) {
          ST.App.commit((dd) => { dd.customDeadlines = dd.customDeadlines.filter((x) => x.id !== id); });
        }
      }
    };
  };

  V.deadlineForm = function (c) {
    const edit = !!c;
    c = c || { date: U.addDays(U.today(), 7), title: '', note: '' };
    UI.modal({
      title: edit ? 'Edytuj przypomnienie' : 'Nowe przypomnienie', size: 'narrow',
      body: '<form class="form-grid" id="dlForm" novalidate>' + UI.field('Data', UI.input('date', c.date, { type: 'date' }), '', 'span2') +
        UI.field('Co trzeba zrobić', UI.input('title', c.title, { placeholder: 'np. Wysłać dokumenty księgowej' }), '', 'span2') +
        UI.field('Notatka', UI.input('note', c.note, { placeholder: 'opcjonalnie' }), '', 'span2') + '</form>',
      footer: '<button type="button" class="btn" data-close>Anuluj</button><button type="button" class="btn btn--brand" data-save>' + (edit ? 'Zapisz' : 'Dodaj') + '</button>',
      onMount(api) {
        const form = api.el.querySelector('#dlForm');
        api.el.querySelector('[data-save]').addEventListener('click', () => {
          UI.clearErrors(form);
          const v = UI.values(form);
          if (!U.isDate(v.date)) return UI.fieldError(form, 'date', 'Wpisz datę.');
          if (!v.title.trim()) return UI.fieldError(form, 'title', 'Napisz, co trzeba zrobić.');
          ST.App.commit((dd) => {
            if (edit) Object.assign(dd.customDeadlines.find((x) => x.id === c.id), { date: v.date, title: v.title.trim(), note: v.note.trim() });
            else dd.customDeadlines.push({ id: U.uid('dl'), date: v.date, title: v.title.trim(), note: v.note.trim(), done: false });
          });
          api.close();
        });
      }
    });
  };
})();
