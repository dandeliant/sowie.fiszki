/* ============================================================
   Korepetycje (Sowie Fiszki) — views/classroom.js
   👁️ Ekran „Przy uczniu” (#/classroom) — jedyny ekran trybu przy uczniu
   (ui/privacy.js). Pokazuje WYŁĄCZNIE: wybraną lekcję i jej ucznia (temat,
   podsumowania, prace domowe, cele, materiały, historia), plan dnia
   i tydzień, w których inni uczniowie to tylko „zajęte”.
   NIGDY: kwot, płatności, zarobków, danych kontaktowych, notatek prywatnych.
   Lista innych uczniów („Zmień lekcję”) — dopiero po przytrzymaniu 2 s.
   ============================================================ */
(function () {
  'use strict';
  const U = window.TF.U;
  const M = window.TF.Models;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const UI = () => window.TF.UI;
  const F = () => window.TF.Forms;
  const R = () => window.TF.Router;
  const P = () => window.TF.Privacy;
  const icon = window.TF.icon;

  const KEY = 'kp_classroom_sel';
  let weekOffset = 0, histAll = false;

  /* ---------- wybrana lekcja / uczeń ---------- */
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(v) { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

  const live = (l) => !C().isCancelled(l) && l.status !== 'rescheduled';
  const name = (s) => s ? (s.firstName + ' ' + s.lastName).trim() : '';

  /** Lekcja na start: trwająca → skończona ≤ 15 min temu → najbliższa dzisiaj → ostatnia dzisiaj */
  function autoPick() {
    const ls = C().todayLessons().filter(live);
    const now = ls.find((l) => C().isNow(l));
    if (now) return now;
    const nowMin = U.nowMin();
    const justEnded = ls.filter((l) => C().lessonEnd(l) <= nowMin && nowMin - C().lessonEnd(l) <= 15).pop();
    if (justEnded) return justEnded;
    const next = ls.find((l) => U.toMin(l.start) > nowMin);
    return next || ls[ls.length - 1] || null;
  }

  function current() {
    const st = load();
    if (st && st.day === U.today()) {
      if (st.lessonId) {
        const l = S().repo('lessons').byId(st.lessonId);
        if (l && S().student(l.studentId)) return { lesson: l, student: S().student(l.studentId) };
      }
      if (st.studentId && S().student(st.studentId)) return { lesson: null, student: S().student(st.studentId) };
    }
    const l = autoPick();
    return l ? { lesson: l, student: S().student(l.studentId) } : { lesson: null, student: null };
  }

  const CR = {};
  CR.select = function (sel) {
    sel = sel || {};
    const l = sel.lessonId ? S().repo('lessons').byId(sel.lessonId) : null;
    save({ day: U.today(), lessonId: l ? l.id : null, studentId: l ? l.studentId : (sel.studentId || null) });
    histAll = false;
  };
  CR.current = current;
  /** Faza dzisiejszych lekcji (przed / trwa / po) — ekran odświeża się tylko, gdy się zmieni */
  CR.stamp = function () {
    const n = U.nowMin();
    return U.today() + '|' + C().todayLessons().map((l) => l.id + ':' + l.status + ':' +
      (n < U.toMin(l.start) ? 0 : n < C().lessonEnd(l) ? 1 : 2)).join(',');
  };
  let rendered = '';
  CR.stale = function () { return CR.stamp() !== rendered; };

  /* ---------- fragmenty ---------- */
  function timeRange(l) { return U.fmtTime(l.start) + '–' + U.fmtTime(C().lessonEndTime(l)); }
  function modeLabel(m) { return m === 'online' ? '💻 online' : '🏠 stacjonarnie'; }
  function lastSummaryBefore(s, l) {
    const lim = l ? l.date + l.start : '9999';
    return S().lessonsOf(s.id).filter((x) => x.summary && (x.date + x.start) < lim && (!l || x.id !== l.id)).pop() || null;
  }
  function nextLessonOf(s, after) {
    const t = U.today(), nowMin = U.nowMin();
    return S().lessonsOf(s.id).find((x) => x.status === 'planned' && live(x) && (!after || x.id !== after.id) &&
      (x.date > t || (x.date === t && U.toMin(x.start) > nowMin)) && (!after || (x.date + x.start) > (after.date + after.start))) || null;
  }

  function hero(cur) {
    const s = cur.student, l = cur.lesson;
    if (!s) {
      return '<section class="card cr-hero"><div class="card__body">' +
        UI().empty({ icon: 'today', title: 'Dziś nie masz zajęć', text: 'Wybierz ucznia, żeby zobaczyć jego prace domowe, cele i materiały.' }) +
        '<div class="row" style="justify-content:center">' + P().holdButton('pickLesson', '🔄 Wybierz ucznia', 'btn--brand') + '</div>' +
        '</div></section>';
    }
    let when = '';
    if (l) {
      if (C().isNow(l)) when = '<span class="badge badge--ok"><i class="dot"></i>Trwa teraz</span>';
      else if (l.status === 'done') when = '<span class="badge badge--ok">✅ Odbyta</span>';
      else if (l.status !== 'planned') when = UI().lessonStatusBadge(l);
      else if (C().minutesUntil(l) > 0) when = '<span class="badge badge--info">Zaplanowana</span>';
      else when = '<span class="badge">Czas minął</span>';
    }
    const prev = lastSummaryBefore(s, l);
    const nxt = nextLessonOf(s, l);
    const prevBox = prev && (prev.summary.next || prev.summary.homework)
      ? '<div class="cr-prev">' +
          (prev.summary.next ? '<div><span class="cr-k">📌 Plan z poprzedniej lekcji</span>' + U.esc(prev.summary.next) + '</div>' : '') +
          (prev.summary.homework ? '<div><span class="cr-k">🎒 Zadane na dziś</span>' + U.esc(prev.summary.homework) + '</div>' : '') +
          '<div class="dim small">z lekcji ' + U.esc(U.fmtDate(prev.date, 'dow')) + '</div></div>'
      : '';
    const actions =
      (l && (l.status === 'planned' || l.status === 'done')
        ? '<button class="btn ' + (l.status === 'planned' ? 'btn--ok' : '') + '" data-cr="summary" data-id="' + l.id + '">' +
            (l.status === 'planned' ? icon('check', 15) + ' Zakończ lekcję' : icon('edit', 15) + ' Podsumowanie lekcji') + '</button>'
        : '') +
      '<button class="btn" data-cr="planNext">' + icon('calendar', 15) + ' Zaplanuj następną</button>';
    return '<section class="card cr-hero"><div class="card__body">' +
      '<div class="cr-hero__top">' + UI().avatar(s, 'lg') +
        '<div class="grow"><h2 class="cr-hero__name">' + U.esc(name(s)) + '</h2>' +
        '<p class="cr-hero__meta">' + (l
          ? U.esc(U.fmtDate(l.date, 'dow')) + ' · ' + timeRange(l) + ' · ' + modeLabel(l.mode) + ' ' + when
          : 'Bez wybranej lekcji') + '</p>' +
        (l ? '<p class="cr-hero__topic">' + U.esc((l.summary && l.summary.topic) || l.topic || l.subject || s.subject || 'Zajęcia') + '</p>' : '') +
        '</div></div>' +
      prevBox +
      '<div class="cr-hero__actions">' + actions + '</div>' +
      '<p class="small dim mt-3">' + (nxt ? '📅 Następna lekcja: <b>' + U.esc(U.fmtDate(nxt.date, 'dow')) + ', ' + U.fmtTime(nxt.start) + '</b>' + (nxt.topic ? ' · ' + U.esc(nxt.topic) : '')
        : '📅 Nie ma jeszcze zaplanowanej następnej lekcji.') + '</p>' +
      '</div></section>';
  }

  function dayPlan(cur) {
    const ls = C().todayLessons().filter(live);
    const sel = cur.lesson;
    const rows = ls.map((l) => {
      const mine = sel ? l.id === sel.id : (cur.student && l.studentId === cur.student.id);
      return '<div class="cr-slot ' + (mine ? 'is-mine' : 'is-busy') + (C().isNow(l) ? ' is-now' : '') + '">' +
        '<span class="cr-slot__time">' + timeRange(l) + '</span>' +
        '<span class="cr-slot__what">' + (mine ? U.esc(name(cur.student)) + (l.topic ? ' · ' + U.esc(l.topic) : '') : 'zajęte') + '</span></div>';
    }).join('');
    return UI().card('Plan dnia', ls.length ? '<div class="cr-slots">' + rows + '</div>' : '<p class="dim small">Dziś nie ma zajęć.</p>', {
      subtitle: U.cap(U.DOW_LONG[U.dow(U.today())]) + ', ' + U.fmtDate(U.today(), 'day'),
      action: P().holdButton('pickLesson', '🔄 Zmień', 'btn--sm', 'Przytrzymaj 2 s — lista uczniów')
    });
  }

  function homeworkCard(s) {
    const order = { assigned: 0, not_done: 1, done: 2 };
    // najpierw zadane (najbliższy termin), potem niewykonane i wykonane (najnowsze)
    const list = S().repo('homework').where((h) => h.studentId === s.id).sort((a, b) => {
      const d = (order[a.status] || 0) - (order[b.status] || 0);
      if (d) return d;
      const x = a.due || '9999', y = b.due || '9999';
      return a.status === 'assigned' ? x.localeCompare(y) : y.localeCompare(x);
    });
    const shown = list.slice(0, 8);
    const body = shown.length ? '<div class="cr-list">' + shown.map((h) => {
      const st = M.HOMEWORK_STATUS[h.status] || M.HOMEWORK_STATUS.assigned;
      const late = h.status === 'assigned' && h.due && h.due < U.today();
      return '<div class="cr-item">' +
        '<span class="badge badge--' + st.cls + '">' + U.esc(st.label) + '</span>' +
        '<div class="grow cr-item__main"><b>' + U.esc(h.title) + '</b>' +
          (h.due ? '<span class="small ' + (late ? 'cr-late' : 'dim') + '"> · termin ' + U.esc(U.fmtDate(h.due, 'short')) + '</span>' : '') + '</div>' +
        (h.status !== 'done' ? '<button class="icon-btn icon-btn--sm" data-cr="hw" data-st="done" data-id="' + h.id + '" title="Wykonane">✓</button>' : '') +
        (h.status === 'assigned' ? '<button class="icon-btn icon-btn--sm" data-cr="hw" data-st="not_done" data-id="' + h.id + '" title="Niewykonane">✗</button>' : '') +
        '<button class="icon-btn icon-btn--sm" data-action="editHomework" data-id="' + h.id + '" title="Edytuj">' + icon('edit', 14) + '</button>' +
        '</div>';
    }).join('') + '</div>' + (list.length > shown.length ? '<p class="small dim mt-2">+ ' + (list.length - shown.length) + ' starszych</p>' : '')
      : '<p class="dim small">Brak prac domowych.</p>';
    return UI().card('Praca domowa', body, {
      action: '<button class="btn btn--sm" data-action="addHomework" data-student="' + s.id + '"><span class="plus">+</span> Zadaj</button>'
    });
  }

  function goalsCard(s) {
    const list = U.sortBy(S().repo('goals').where((g) => g.studentId === s.id), (g) => (g.done ? '1' : '0') + (g.deadline || '9'));
    const body = list.length ? '<div class="cr-list">' + list.map((g) =>
      '<div class="cr-goal" data-action="editGoal" data-id="' + g.id + '" role="button" tabindex="0">' +
        '<div class="row-between"><b>' + (g.done ? '✅ ' : '🎯 ') + U.esc(g.title) + '</b><span class="small dim">' + (Number(g.progress) || 0) + '%</span></div>' +
        UI().progress(Number(g.progress) || 0, g.done ? 'ok' : '') +
        (g.deadline ? '<span class="small dim">do ' + U.esc(U.fmtDate(g.deadline, 'short')) + '</span>' : '') +
      '</div>').join('') + '</div>'
      : '<p class="dim small">Nie ma jeszcze celów.</p>';
    return UI().card('Cele ucznia', body, {
      action: '<button class="btn btn--sm" data-action="addGoal" data-student="' + s.id + '"><span class="plus">+</span> Cel</button>'
    });
  }

  function materialsCard(s) {
    const list = U.sortBy(S().repo('materials').where((m) => m.studentId === s.id), (m) => m.date || '', 'desc').slice(0, 10);
    const body = list.length ? '<div class="cr-list">' + list.map((m) => {
      const t = M.MATERIAL_TYPE[m.type] || { icon: '📄', label: '' };
      const url = U.safeUrl(m.url);
      return '<div class="cr-item"><span aria-hidden="true">' + t.icon + '</span>' +
        '<div class="grow cr-item__main">' + (url ? '<a href="' + U.esc(url) + '" target="_blank" rel="noopener noreferrer"><b>' + U.esc(m.title) + '</b></a>' : '<b>' + U.esc(m.title) + '</b>') +
        (m.note ? '<div class="small dim">' + U.esc(m.note) + '</div>' : '') + '</div>' +
        '<button class="icon-btn icon-btn--sm" data-action="editMaterial" data-id="' + m.id + '" title="Edytuj">' + icon('edit', 14) + '</button></div>';
    }).join('') + '</div>' : '<p class="dim small">Brak materiałów dla ucznia.</p>';
    return UI().card('Materiały', body, {
      action: '<button class="btn btn--sm" data-action="addMaterial" data-student="' + s.id + '"><span class="plus">+</span> Dodaj</button>'
    });
  }

  function historyCard(s) {
    const t = U.today();
    const past = S().lessonsOf(s.id).filter((l) => live(l) && l.date <= t && (l.summary || l.status === 'done')).reverse();
    const shown = histAll ? past : past.slice(0, 5);
    const f = (k, label, v) => v ? '<div class="cr-hist__f"><span class="cr-k">' + label + '</span>' + U.esc(v) + '</div>' : '';
    const body = shown.length ? '<div class="cr-hist">' + shown.map((l) => {
      const sm = l.summary || {};
      return '<div class="cr-hist__item">' +
        '<div class="row-between"><b>' + U.esc(U.fmtDate(l.date, 'dow')) + ' · ' + U.fmtTime(l.start) + '</b>' +
          '<button class="icon-btn icon-btn--sm" data-cr="summary" data-id="' + l.id + '" title="Edytuj podsumowanie">' + icon('edit', 14) + '</button></div>' +
        '<div class="cr-hist__topic">' + U.esc(sm.topic || l.topic || l.subject || 'Zajęcia') +
          (sm.grade ? ' <span class="badge badge--brand">Ocena: ' + U.esc(String(sm.grade).replace('-', '−')) + '</span>' : '') + '</div>' +
        f('done', 'Co zrobiliśmy', sm.done) + f('perf', 'Jak poszło', sm.performance) + f('imp', 'Do poprawy', sm.improve) +
        f('hw', 'Praca domowa', sm.homework) + f('next', 'Następnym razem', sm.next) +
        '</div>';
    }).join('') + '</div>' +
      (past.length > 5 ? '<button class="btn btn--sm btn--ghost mt-3" data-cr="histAll">' + (histAll ? 'Pokaż mniej' : 'Pokaż wszystkie (' + past.length + ')') + '</button>' : '')
      : '<p class="dim small">Po zakończeniu lekcji jej podsumowanie pojawi się tutaj.</p>';
    return UI().card('Historia lekcji', body, { subtitle: past.length ? U.lessonsLabel(past.length) : '' });
  }

  function weekCard(cur) {
    const base = U.addDays(U.startOfWeek(U.today()), weekOffset * 7);
    const sid = cur.student ? cur.student.id : null;
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = U.addDays(base, i);
      const items = [];
      S().lessonsOn(d).filter(live).forEach((l) => {
        items.push({ t: U.toMin(l.start), html: l.studentId === sid
          ? '<div class="cr-wk__ev is-mine"><b>' + U.fmtTime(l.start) + '</b> ' + U.esc(l.topic || l.subject || 'lekcja') + '</div>'
          : '<div class="cr-wk__ev is-busy">' + timeRange(l) + ' · zajęte</div>' });
      });
      C().blocksOn(d).forEach((o) => {
        items.push({ t: o.start, html: '<div class="cr-wk__ev is-busy">' + (o.block.allDay ? 'cały dzień' : U.toTime(o.start) + '–' + U.toTime(o.end)) + ' · zajęte</div>' });
      });
      items.sort((a, b) => a.t - b.t);
      days.push('<div class="cr-wk__day' + (d === U.today() ? ' is-today' : '') + '">' +
        '<div class="cr-wk__head">' + U.esc(U.DOW_SHORT[i]) + ' <span>' + U.esc(U.fmtDate(d, 'short')) + '</span></div>' +
        (items.length ? items.map((x) => x.html).join('') : '<div class="cr-wk__free">wolne</div>') + '</div>');
    }
    const label = weekOffset === 0 ? 'Ten tydzień' : U.fmtDate(base, 'short') + '–' + U.fmtDate(U.addDays(base, 6), 'short');
    return UI().card('Kalendarz tygodnia', '<div class="cr-wk">' + days.join('') + '</div>', {
      subtitle: 'Inni uczniowie i niedostępność — jako „zajęte”',
      action: '<div class="row"><button class="icon-btn icon-btn--sm" data-cr="week" data-d="-1" aria-label="Poprzedni tydzień">‹</button>' +
        '<button class="btn btn--sm btn--ghost" data-cr="week" data-d="0">' + U.esc(label) + '</button>' +
        '<button class="icon-btn icon-btn--sm" data-cr="week" data-d="1" aria-label="Następny tydzień">›</button></div>'
    });
  }

  /* ---------- okna ---------- */
  function pickLesson() {
    const ls = C().todayLessons().filter(live);
    const students = U.sortBy(S().activeStudents(), (s) => s.lastName + s.firstName);
    const body =
      (ls.length ? '<p class="small dim">Dzisiejsze lekcje</p><div class="cr-list mt-2">' + ls.map((l) =>
        '<button class="cr-pick" data-pick-lesson="' + l.id + '"><b>' + timeRange(l) + '</b> ' + U.esc(S().studentName(l.studentId)) +
          (l.topic ? ' · ' + U.esc(l.topic) : '') + '</button>').join('') + '</div>' : '') +
      '<div class="field mt-4"><label>Inny uczeń (bez lekcji dzisiaj)</label><select class="select" data-pick-student>' +
        '<option value="">— wybierz —</option>' + students.map((s) => '<option value="' + s.id + '">' + U.esc(name(s)) + '</option>').join('') + '</select></div>';
    const m = UI().modal({ title: 'Wybierz lekcję', size: 'narrow', body: body, footer: '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button>' });
    m.el.addEventListener('click', function (e) {
      const b = e.target.closest('[data-pick-lesson]');
      if (!b) return;
      CR.select({ lessonId: b.getAttribute('data-pick-lesson') });
      m.close(); R().refresh();
    });
    m.el.querySelector('[data-pick-student]').addEventListener('change', function (e) {
      if (!e.target.value) return;
      CR.select({ studentId: e.target.value });
      m.close(); R().refresh();
    });
  }

  /** Następna lekcja tego ucznia — bez ceny na ekranie (liczona ze stawek ucznia, jak w zwykłym formularzu) */
  function planNext(cur) {
    const s = cur.student, l = cur.lesson;
    if (!s) return;
    const st = S().settings();
    const dur = (l && l.duration) || st.defaultDuration || 60;
    const durs = M.DURATIONS.indexOf(dur) === -1 ? M.DURATIONS.concat([dur]).sort((a, b) => a - b) : M.DURATIONS;
    const startDate = l ? U.addDays(l.date, 7) : U.addDays(U.today(), 7);
    const body = '<form id="crNext" class="form-grid">' +
      '<div class="field"><label>Dzień</label><input class="input" type="date" name="date" value="' + startDate + '" required></div>' +
      '<div class="field"><label>Godzina</label><input class="input" type="time" name="start" value="' + U.esc((l && l.start) || '16:00') + '" required></div>' +
      '<div class="field"><label>Czas trwania</label><select class="select" name="duration">' +
        durs.map((d) => '<option value="' + d + '"' + (d === dur ? ' selected' : '') + '>' + U.esc(U.durLabel(d)) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>Temat (opcjonalnie)</label><input class="input" name="topic" placeholder="np. Past Simple — powtórka"></div>' +
      '<div class="span2" data-conflict></div>' +
      '</form>';
    const m = UI().modal({
      title: 'Zaplanuj następną lekcję', subtitle: name(s), size: 'narrow', body: body,
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>' + icon('calendar', 15) + ' Zaplanuj</button>'
    });
    const form = m.el.querySelector('#crNext');
    const box = m.el.querySelector('[data-conflict]');
    const draft = () => ({ date: form.elements.date.value, start: form.elements.start.value, duration: Number(form.elements.duration.value) || dur });
    function check() {
      const d = draft();
      if (!d.date || !d.start) { box.innerHTML = ''; return []; }
      const clash = S().ops.findConflicts(d, null);
      const bl = C().blocksOverlapping(d);
      box.innerHTML = (clash.length
        ? '<div class="insight insight--bad"><span class="insight__ico">!</span><div class="insight__body"><strong>Ta godzina jest już zajęta</strong><p>' +
            clash.map((x) => timeRange(x)).join(', ') + ' — wybierz inną.</p></div></div>' : '') +
        (bl.length ? '<div class="insight insight--warn mt-2"><span class="insight__ico">⛔</span><div class="insight__body"><strong>W tym czasie masz niedostępność</strong><p class="small dim">Możesz zaplanować mimo to.</p></div></div>' : '');
      return clash;
    }
    form.addEventListener('input', check);
    form.addEventListener('change', check);
    check();
    m.el.querySelector('[data-save]').addEventListener('click', function () {
      const d = draft();
      if (!d.date || !d.start) { UI().toast('Podaj dzień i godzinę', { type: 'warn' }); return; }
      if (check().length) { UI().toast('Ta godzina jest już zajęta', { type: 'warn', desc: 'Wybierz inny termin.' }); return; }
      S().ops.addLesson({
        studentId: s.id, date: d.date, start: d.start, duration: d.duration,
        topic: (form.elements.topic.value || '').trim(),
        subject: (l && l.subject) || s.subject || '', mode: (l && l.mode) || s.mode,
        price: S().ops.priceFor(s.id, d.duration)
      });
      m.close();
      UI().toast('Zaplanowano lekcję', { type: 'ok', desc: U.fmtDate(d.date, 'dow') + ', ' + U.fmtTime(d.start) });
      R().refresh();
    });
  }

  /* ---------- widok ---------- */
  window.TF.Views.classroom = {
    title: 'Przy uczniu',
    subtitle: function () { return U.cap(U.DOW_LONG[U.dow(U.today())]) + ', ' + U.fmtDate(U.today(), 'day'); },
    render: function () {
      rendered = CR.stamp();
      const cur = current();
      const s = cur.student;
      return '<div class="cr">' +
        '<div class="section grid grid-2-1">' +
          '<div class="col gap-4">' + hero(cur) + (s ? homeworkCard(s) + historyCard(s) : '') + '</div>' +
          '<div class="col gap-4">' + dayPlan(cur) + (s ? goalsCard(s) + materialsCard(s) : '') + '</div>' +
        '</div>' +
        '<div class="section">' + weekCard(cur) + '</div>' +
      '</div>';
    },
    mount: function (host) {
      host.addEventListener('click', function (e) {
        const b = e.target.closest('[data-cr]');
        if (!b) return;
        const what = b.getAttribute('data-cr');
        const cur = current();
        if (what === 'summary') F().lessonSummary(b.getAttribute('data-id'), { safe: true });
        else if (what === 'planNext') planNext(cur);
        else if (what === 'histAll') { histAll = !histAll; R().refresh(); }
        else if (what === 'week') { const d = Number(b.getAttribute('data-d')); weekOffset = d === 0 ? 0 : weekOffset + d; R().refresh(); }
        else if (what === 'hw') {
          S().repo('homework').update(b.getAttribute('data-id'), { status: b.getAttribute('data-st') });
          UI().toast(b.getAttribute('data-st') === 'done' ? 'Praca domowa wykonana' : 'Oznaczono: niewykonana', { type: 'ok' });
          R().refresh();
        }
      });
    }
  };

  if (window.TF.Privacy) window.TF.Privacy.onHold('pickLesson', pickLesson);
  window.TF.Classroom = CR;
})();
