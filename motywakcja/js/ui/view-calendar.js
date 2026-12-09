/* =========================================================================
   view-calendar.js — kalendarz: miesiąc, tydzień (siatka godzin), dzień
   (pionowa oś czasu), przeciąganie zadań między datami i godzinami.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, F = Org.Filters, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const HOUR_START = 6, HOUR_END = 22, HOUR_PX = 52;
  const MAX_IN_CELL = 3;
  const calState = { mode: 'month', date: null, area: '', showDone: true };

  /* ---------- Dane ---------- */
  function calendarTasks(area, showDone) {
    const st = S.get();
    return st.tasks.filter((t) => !t.archived && t.dueDate && t.status !== 'cancelled' && (showDone || t.status !== 'done') && (!area || t.area === area));
  }
  function groupByDate(tasks) {
    const map = {};
    tasks.forEach((t) => { (map[t.dueDate] = map[t.dueDate] || []).push(t); });
    Object.values(map).forEach((list) => list.sort((a, b) => (F.isOpen(a) === F.isOpen(b) ? 0 : F.isOpen(a) ? -1 : 1) || (a.time || '99').localeCompare(b.time || '99') || F.byDue(a, b)));
    return map;
  }
  function monthRange(monthIso) {
    const first = U.startOfMonth(monthIso);
    const start = U.startOfWeek(first);
    const end = U.addDays(U.startOfWeek(U.endOfMonth(first)), 6);
    return { first, start, end, days: U.diffDays(start, end) + 1 };
  }

  /* ---------- Siatka miesiąca ---------- */
  function chip(t) {
    const done = t.status === 'done';
    return `<button type="button" class="cal-chip area-${t.area} ${done ? 'is-done' : ''} ${t.priority === 'urgent' ? 'is-urgent' : ''}" draggable="true" data-task-id="${esc(t.id)}" data-action="open-task" data-id="${esc(t.id)}" title="${esc(t.title)}${t.time ? ' — ' + esc(t.time) : ''}">
      ${icon(done ? 'check' : t.area === 'school' ? 'school' : 'home', 'chip-ico')}${t.time ? `<span class="chip-time">${esc(t.time)}</span>` : ''}<span class="chip-text">${esc(t.title)}</span></button>`;
  }
  function monthGridHtml(monthIso, tasks) {
    const { first, start, days } = monthRange(monthIso);
    const byDate = groupByDate(tasks);
    const today = U.today();
    const month = first.slice(0, 7);
    let cells = '';
    for (let i = 0; i < days; i++) {
      const d = U.addDays(start, i);
      const list = byDate[d] || [];
      const visible = list.slice(0, MAX_IN_CELL);
      const more = list.length - visible.length;
      const openCount = list.filter(F.isOpen).length;
      const label = `${U.fmtDateLong(d)}${list.length ? `, ${list.length} ${U.plural(list.length, 'zadanie', 'zadania', 'zadań')}` : ''}`;
      cells += `
        <div class="cal-cell ${d.slice(0, 7) !== month ? 'is-other' : ''} ${d === today ? 'is-today' : ''} ${U.weekday(d) > 5 ? 'is-weekend' : ''}" data-drop-date="${d}" data-cell-date="${d}" role="gridcell">
          <div class="cal-cell-head">
            <button type="button" class="cal-daynum" data-cal-day="${d}" aria-label="${esc(label)} — pokaż dzień">${+d.slice(8)}</button>
            ${openCount ? `<span class="cal-dots" aria-hidden="true">${list.slice(0, 4).map((t) => `<i class="dot area-${t.area}"></i>`).join('')}</span>` : ''}
            <button type="button" class="cal-add" data-action="new-task" data-date="${d}" aria-label="Dodaj zadanie na ${U.fmtDate(d)}">${icon('plus')}</button>
          </div>
          <div class="cal-items">${visible.map(chip).join('')}</div>
          ${more > 0 ? `<button type="button" class="cal-more" data-cal-day="${d}">+${more} więcej</button>` : ''}
        </div>`;
    }
    return `
      <div class="cal-month" role="grid" aria-label="${esc(U.monthLabel(+first.slice(0, 4), +first.slice(5, 7)))}">
        <div class="cal-weekdays" role="row">${U.DAY_NAMES.map((n, i) => `<div role="columnheader" class="${i > 4 ? 'is-weekend' : ''}"><span class="wd-long">${U.cap(n)}</span><span class="wd-short">${U.DAY_SHORT[i]}</span></div>`).join('')}</div>
        <div class="cal-grid" style="--weeks:${days / 7}">${cells}</div>
      </div>`;
  }

  /* ---------- Siatka godzin (tydzień / dzień) ---------- */
  const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const fromMin = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  function layoutBlocks(blocks) {
    blocks.sort((a, b) => a.start - b.start || b.end - a.end);
    const lanesEnd = [];
    blocks.forEach((b) => {
      let lane = lanesEnd.findIndex((end) => end <= b.start);
      if (lane < 0) { lane = lanesEnd.length; lanesEnd.push(b.end); } else lanesEnd[lane] = b.end;
      b.lane = lane;
    });
    // liczba torów w obrębie nakładających się grup
    blocks.forEach((b) => { b.lanes = Math.max(...blocks.filter((o) => o.start < b.end && o.end > b.start).map((o) => o.lane)) + 1; });
    return blocks;
  }
  function dayColumnHtml(d, tasks, showLessons) {
    const blocks = [];
    tasks.filter((t) => t.time).forEach((t) => {
      const start = toMin(t.time);
      const end = t.endTime ? toMin(t.endTime) : start + Math.max(t.estimate || 45, 20);
      blocks.push({ kind: 'task', t, start, end });
    });
    if (showLessons) S.lessonsOn(d).forEach((l) => blocks.push({ kind: 'lesson', l, start: toMin(l.start), end: toMin(l.end) }));
    layoutBlocks(blocks);
    const clampTop = (m) => U.clamp(m, HOUR_START * 60, HOUR_END * 60);
    const html = blocks.map((b) => {
      const top = ((clampTop(b.start) - HOUR_START * 60) / 60) * HOUR_PX;
      const height = Math.max(24, ((clampTop(b.end) - clampTop(b.start)) / 60) * HOUR_PX - 2);
      const short = height < 40 ? ' is-short' : '';
      const style = `top:${top}px;height:${height}px;left:calc(${(b.lane / b.lanes) * 100}% + 2px);width:calc(${100 / b.lanes}% - 4px)`;
      if (b.kind === 'lesson') {
        const e = S.lessonEntry(b.l.id, d);
        return `<button type="button" class="tl-block is-lesson${short} ${e.prepared ? 'is-prepared' : ''}" style="${style}" data-lesson="${esc(b.l.id)}" data-lesson-date="${d}" title="Lekcja ${esc(b.l.start)}–${esc(b.l.end)}">
          <span class="tl-time">${esc(b.l.start)}–${esc(b.l.end)}</span><span class="tl-title">${icon('school')}${esc(S.className(b.l.classId) ? 'Klasa ' + S.className(b.l.classId) : b.l.subject)}</span>${e.topic ? `<span class="tl-sub">${esc(e.topic)}</span>` : ''}</button>`;
      }
      const t = b.t;
      return `<button type="button" class="tl-block area-${t.area}${short} ${t.status === 'done' ? 'is-done' : ''}" style="${style}" draggable="true" data-task-id="${esc(t.id)}" data-action="open-task" data-id="${esc(t.id)}">
        <span class="tl-time">${esc(t.time)}${t.endTime ? '–' + esc(t.endTime) : ''}</span><span class="tl-title">${t.status === 'done' ? icon('check') : ''}${esc(t.title)}</span></button>`;
    }).join('');
    let nowLine = '';
    if (d === U.today()) {
      const now = U.nowWarsaw();
      const m = toMin(now.time);
      if (m >= HOUR_START * 60 && m <= HOUR_END * 60) nowLine = `<div class="tl-now" style="top:${((m - HOUR_START * 60) / 60) * HOUR_PX}px" aria-hidden="true"><span></span></div>`;
    }
    let slots = '';
    for (let h = HOUR_START; h < HOUR_END; h++) slots += `<div class="tl-slot" data-slot-date="${d}" data-slot-time="${fromMin(h * 60)}"></div>`;
    return `<div class="tl-col ${d === U.today() ? 'is-today' : ''}" data-drop-date="${d}" data-drop-timeline="1" style="height:${(HOUR_END - HOUR_START) * HOUR_PX}px">${slots}${html}${nowLine}</div>`;
  }
  function hoursAxis() {
    let h = '';
    for (let i = HOUR_START; i < HOUR_END; i++) h += `<div class="tl-hour" style="height:${HOUR_PX}px"><span>${String(i).padStart(2, '0')}:00</span></div>`;
    return `<div class="tl-axis">${h}</div>`;
  }
  function weekHtml(dateIso, tasks) {
    const start = U.startOfWeek(dateIso);
    const byDate = groupByDate(tasks);
    const days = Array.from({ length: 7 }, (_, i) => U.addDays(start, i));
    return `
      <div class="week-wrap"><div class="week">
        <div class="week-top">
        <div class="week-head">
          <div class="tl-corner"></div>
          ${days.map((d) => `<button type="button" class="week-day-head ${d === U.today() ? 'is-today' : ''}" data-cal-day="${d}"><span>${U.DAY_SHORT[U.weekday(d) - 1]}</span><strong>${+d.slice(8)}</strong></button>`).join('')}
        </div>
        <div class="week-allday">
          <div class="tl-corner small muted">Bez godziny</div>
          ${days.map((d) => `<div class="allday-cell" data-drop-date="${d}" data-drop-allday="1">${(byDate[d] || []).filter((t) => !t.time).map(chip).join('')}<button type="button" class="cal-add" data-action="new-task" data-date="${d}" aria-label="Dodaj zadanie na ${U.fmtDate(d)}">${icon('plus')}</button></div>`).join('')}
        </div>
        </div>
        <div class="week-body">${hoursAxis()}${days.map((d) => dayColumnHtml(d, byDate[d] || [], true)).join('')}</div>
      </div></div>`;
  }
  function dayHtml(dateIso, tasks) {
    const list = groupByDate(tasks)[dateIso] || [];
    const untimed = list.filter((t) => !t.time);
    const lessons = S.lessonsOn(dateIso);
    const open = list.filter(F.isOpen).length;
    return `
      <div class="day-layout">
        <section class="day-timeline card">
          <h2 class="card-title">${icon('timeline')}Oś czasu dnia</h2>
          <p class="muted small">Przeciągnij zadanie na godzinę, aby ją ustawić. Kliknij pusty fragment osi, aby dodać zadanie o tej godzinie.</p>
          <div class="day-tl">${hoursAxis()}${dayColumnHtml(dateIso, list, true)}</div>
        </section>
        <aside class="day-side">
          <section class="card">
            <h2 class="card-title">${icon('agenda')}Agenda dnia <span class="count-pill">${open}</span></h2>
            ${list.length ? `<div class="task-list compact">${list.map((t) => UI.taskRow(t)).join('')}</div>` : '<p class="muted">Brak zadań na ten dzień.</p>'}
            <button type="button" class="btn btn-soft sm mt-s" data-action="new-task" data-date="${dateIso}">${icon('plus')}Dodaj zadanie</button>
          </section>
          <section class="card">
            <h2 class="card-title">${icon('inbox')}Bez godziny</h2>
            <div class="untimed-list" data-drop-date="${dateIso}" data-drop-allday="1">${untimed.length ? untimed.map(chip).join('') : '<p class="muted small">Wszystkie zadania mają godzinę.</p>'}</div>
          </section>
          ${lessons.length ? `<section class="card"><h2 class="card-title">${icon('school')}Lekcje</h2><ul class="lesson-mini">${lessons.map((l) => { const e = S.lessonEntry(l.id, dateIso); return `<li><button type="button" class="linklike" data-lesson="${esc(l.id)}" data-lesson-date="${dateIso}"><strong>${esc(l.start)}–${esc(l.end)}</strong> ${esc(S.className(l.classId) ? 'Klasa ' + S.className(l.classId) : l.subject)}${l.room ? ` · sala ${esc(l.room)}` : ''}</button> ${e.prepared ? `<span class="badge ok">${icon('check')}Przygotowana</span>` : '<span class="badge warn">Do przygotowania</span>'}</li>`; }).join('')}</ul></section>` : ''}
        </aside>
      </div>`;
  }

  /* ---------- Obsługa zdarzeń (wspólna) ---------- */
  function bindCalendarEvents(container, onNavigateDay) {
    if (container.dataset.calBound) return;
    container.dataset.calBound = '1';
    container.addEventListener('click', (e) => {
      const dayBtn = e.target.closest('[data-cal-day]');
      if (dayBtn) { onNavigateDay(dayBtn.dataset.calDay); return; }
      const lesson = e.target.closest('[data-lesson]');
      if (lesson && Org.SchoolView) { Org.SchoolView.openLessonEntry(lesson.dataset.lesson, lesson.dataset.lessonDate); return; }
      if (e.target.closest('button, a, input, label')) return;
      const slot = e.target.closest('.tl-slot');
      if (slot) { Org.TaskEditor.open({ defaults: { dueDate: slot.dataset.slotDate, time: slot.dataset.slotTime } }); return; }
      const cell = e.target.closest('[data-cell-date]');
      if (cell) {
        if (window.innerWidth < 700) onNavigateDay(cell.dataset.cellDate);
        else Org.TaskEditor.open({ defaults: { dueDate: cell.dataset.cellDate } });
      }
    });
    container.addEventListener('dragstart', (e) => {
      const el = e.target.closest('[data-task-id]');
      if (!el) return;
      e.dataTransfer.setData('text/plain', el.dataset.taskId);
      e.dataTransfer.effectAllowed = 'move';
      el.classList.add('is-dragging');
    });
    container.addEventListener('dragend', () => {
      container.querySelectorAll('.is-dragging, .is-drop').forEach((x) => x.classList.remove('is-dragging', 'is-drop'));
    });
    container.addEventListener('dragover', (e) => {
      const target = e.target.closest('[data-drop-date]');
      if (!target) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      container.querySelectorAll('.is-drop').forEach((x) => { if (x !== target) x.classList.remove('is-drop'); });
      target.classList.add('is-drop');
    });
    container.addEventListener('drop', (e) => {
      const target = e.target.closest('[data-drop-date]');
      if (!target) return;
      e.preventDefault();
      target.classList.remove('is-drop');
      const id = e.dataTransfer.getData('text/plain');
      const t = S.getTask(id);
      if (!t) return;
      const patch = { dueDate: target.dataset.dropDate };
      if (target.dataset.dropTimeline) {
        const rect = target.getBoundingClientRect();
        const minutes = HOUR_START * 60 + Math.floor(((e.clientY - rect.top) / HOUR_PX) * 60 / 15) * 15;
        const start = U.clamp(minutes, HOUR_START * 60, HOUR_END * 60 - 15);
        patch.time = fromMin(start);
        if (t.time && t.endTime) patch.endTime = fromMin(Math.min(start + (toMin(t.endTime) - toMin(t.time)), 23 * 60 + 59));
        else patch.endTime = '';
      } else if (target.dataset.dropAllday) { patch.time = ''; patch.endTime = ''; }
      if (patch.dueDate === t.dueDate && patch.time === undefined) return;
      if (patch.dueDate === t.dueDate && patch.time === t.time) return;
      if (t.startDate && t.startDate > patch.dueDate) patch.startDate = '';
      S.updateTask(id, patch);
      UI.toast(`Przeniesiono „${t.title}” na ${U.fmtDate(patch.dueDate)}${patch.time ? ', ' + patch.time : ''}`, { action: { label: 'Cofnij', fn: () => S.updateTask(id, { dueDate: t.dueDate, time: t.time, endTime: t.endTime, startDate: t.startDate }) } });
    });
  }

  /* ---------- Widok główny ---------- */
  function headerLabel() {
    const d = calState.date;
    if (calState.mode === 'month') return U.monthLabel(+d.slice(0, 4), +d.slice(5, 7));
    if (calState.mode === 'week') {
      const s = U.startOfWeek(d), e = U.addDays(s, 6);
      return `${U.fmtDateShort(s)} – ${U.fmtDate(e)}`;
    }
    return U.cap(U.fmtDateLong(d));
  }
  function shift(dir) {
    const d = calState.date;
    if (calState.mode === 'month') calState.date = U.addMonths(U.startOfMonth(d), dir);
    else if (calState.mode === 'week') calState.date = U.addDays(d, 7 * dir);
    else calState.date = U.addDays(d, dir);
  }
  function render(main, params, query) {
    if (!calState.date) calState.date = U.today();
    if (query && query.date && U.isISO(query.date)) calState.date = query.date;
    if (query && ['month', 'week', 'day'].includes(query.mode)) calState.mode = query.mode;
    main.innerHTML = `
      <section class="view view-calendar">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('calendar')} Kalendarz</div><h1 class="view-title" data-role="cal-label">${esc(headerLabel())}</h1></div>
          <div class="head-actions"><button type="button" class="btn btn-primary" data-action="new-task" data-date="${calState.mode === 'month' ? '' : calState.date}">${icon('plus')}Dodaj zadanie</button></div>
        </header>
        <div class="toolbar cal-toolbar">
          <div class="cal-nav">
            <button type="button" class="icon-btn" data-role="prev" aria-label="Poprzedni okres">${icon('chevronLeft')}</button>
            <button type="button" class="btn btn-soft sm" data-role="today">Dzisiaj</button>
            <button type="button" class="icon-btn" data-role="next" aria-label="Następny okres">${icon('chevronRight')}</button>
          </div>
          <div class="seg" role="tablist" aria-label="Zakres kalendarza">
            ${[['month', 'Miesiąc'], ['week', 'Tydzień'], ['day', 'Dzień']].map(([m, l]) => `<button type="button" role="tab" class="seg-btn" data-calmode="${m}" aria-selected="${calState.mode === m}">${l}</button>`).join('')}
          </div>
          <div class="seg" role="radiogroup" aria-label="Obszar">
            ${[['', 'Wszystko'], ['school', 'Szkoła'], ['private', 'Prywatne']].map(([a, l]) => `<button type="button" class="seg-btn ${a ? 'area-btn-' + a : ''}" data-calarea="${a}" aria-pressed="${calState.area === a}">${a ? `<i class="dot area-${a}"></i>` : ''}${l}</button>`).join('')}
          </div>
          <label class="filter-check"><input type="checkbox" data-role="show-done" ${calState.showDone ? 'checked' : ''}><span>${icon('check')}Pokaż ukończone</span></label>
        </div>
        <div class="cal-body" data-role="cal-body"></div>
      </section>`;
    const root = main.querySelector('.view-calendar');
    const body = root.querySelector('[data-role=cal-body]');
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || !root.contains(b) || body.contains(b)) return;
      if (b.dataset.role === 'prev') shift(-1);
      else if (b.dataset.role === 'next') shift(1);
      else if (b.dataset.role === 'today') calState.date = U.today();
      else if (b.dataset.calmode) calState.mode = b.dataset.calmode;
      else if (b.dataset.calarea !== undefined) calState.area = b.dataset.calarea;
      else return;
      update(root);
    });
    root.querySelector('[data-role=show-done]').addEventListener('change', (e) => { calState.showDone = e.target.checked; update(root); });
    bindCalendarEvents(body, (d) => { calState.date = d; calState.mode = 'day'; update(root); });
    update(root);
  }
  function update(root) {
    root = root || document.querySelector('.view-calendar');
    if (!root) return;
    root.querySelector('[data-role=cal-label]').textContent = headerLabel();
    root.querySelectorAll('[data-calmode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.calmode === calState.mode));
    root.querySelectorAll('[data-calarea]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.calarea === calState.area));
    const addBtn = root.querySelector('.head-actions [data-action=new-task]');
    addBtn.dataset.date = calState.mode === 'month' ? '' : calState.date;
    const body = root.querySelector('[data-role=cal-body]');
    const tasks = calendarTasks(calState.area, calState.showDone);
    body.innerHTML = calState.mode === 'month' ? monthGridHtml(calState.date, tasks) : calState.mode === 'week' ? weekHtml(calState.date, tasks) : dayHtml(calState.date, tasks);
    const tl = body.querySelector('.week-body, .day-tl');
    if (tl && !body.dataset.scrolled) {
      // przewiń oś czasu do okolic 7:00
      const wrap = body.querySelector('.week-wrap');
      if (wrap) wrap.scrollTop = HOUR_PX * 1.5;
    }
  }

  /* ---------- Kalendarz osadzony w listach zadań ---------- */
  function renderEmbedded(container, tasks, st) {
    const dated = tasks.filter((t) => t.dueDate);
    const month = st.calMonth || U.startOfMonth(U.today());
    container.innerHTML = `
      <div class="embedded-cal">
        <div class="cal-nav">
          <button type="button" class="icon-btn" data-emb="prev" aria-label="Poprzedni miesiąc">${icon('chevronLeft')}</button>
          <strong class="emb-label">${esc(U.monthLabel(+month.slice(0, 4), +month.slice(5, 7)))}</strong>
          <button type="button" class="icon-btn" data-emb="next" aria-label="Następny miesiąc">${icon('chevronRight')}</button>
          <button type="button" class="btn btn-soft sm" data-emb="today">Dzisiaj</button>
          ${tasks.length - dated.length ? `<span class="muted small">${tasks.length - dated.length} bez terminu (niewidoczne w kalendarzu)</span>` : ''}
        </div>
        ${monthGridHtml(month, dated)}
      </div>`;
    if (!container.dataset.embBound) {
      container.dataset.embBound = '1';
      container.addEventListener('click', (e) => {
        const b = e.target.closest('[data-emb]');
        if (!b) return;
        const cur = st.calMonth || U.startOfMonth(U.today());
        st.calMonth = b.dataset.emb === 'today' ? U.startOfMonth(U.today()) : U.addMonths(cur, b.dataset.emb === 'next' ? 1 : -1);
        const view = container.closest('.view');
        if (view && Org.App) Org.App.refresh();
      });
    }
    bindCalendarEvents(container, (d) => { location.hash = `#/calendar?mode=day&date=${d}`; });
  }

  Org.CalendarView = { render, update, renderEmbedded, monthGridHtml, monthRange, state: calState, layoutBlocks };
})(typeof window !== 'undefined' ? window : globalThis);
