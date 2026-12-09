/* =========================================================================
   view-dashboard.js — pulpit główny oraz okno „Zaplanuj mój dzień”.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, F = Org.Filters, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const EVENT_SUBCATS = ['Wydarzenia szkolne', 'Rada pedagogiczna', 'Konkursy', 'Rodzice', 'Szkolenia i awans zawodowy'];

  /* ---------- Karty rozwoju i motywacji ---------- */
  const DASH_CARDS = [
    { id: 'mit', label: 'Najważniejsze zadanie dnia / Start dnia' },
    { id: 'pomodoro', label: 'Pomodoro' },
    { id: 'streak', label: 'Seria, żetony i „Nic mi się nie chce”' },
    { id: 'beat', label: 'Pokonaj siebie' },
    { id: 'affirmation', label: 'Afirmacja dnia i tablica inspiracji' },
    { id: 'temptations', label: 'Lista pokus' },
    { id: 'quote', label: 'Cytat dnia' },
    { id: 'goal', label: 'Cel dzienny' }
  ];
  const cardOn = (id) => (S.get().settings.dashboardCards || {})[id] !== false;
  let affirmationOffset = 0;
  let quoteOffset = 0;

  /** Cytat dnia (stały w ciągu dnia) z przyciskiem „Następny”. */
  function quoteInner(today) {
    const q = Org.Rituals.splitQuote(Org.Rituals.quoteOfDay(today, quoteOffset));
    return `${esc(q.text)}${q.author ? `<span class="muted small" style="display:block;font-family:var(--font);font-style:normal;margin-top:.45rem">— ${esc(q.author)}</span>` : ''}`;
  }
  function quoteCard(today) {
    return `<section class="card quote-card">
      <h2 class="card-title">${icon('quote')}Cytat dnia<button type="button" class="btn btn-ghost sm card-link" data-dash="quote-next">Następny${icon('chevronRight')}</button></h2>
      <blockquote data-role="quote-text" style="margin:0;font-family:var(--font-display);font-style:italic;font-size:1.15rem;line-height:1.45;color:var(--text-2);transition:opacity .22s">${quoteInner(today)}</blockquote>
    </section>`;
  }

  function mitCard(today) {
    const mit = Org.Rituals.mitTask(today);
    if (mit) {
      const done = mit.status === 'done';
      return `<section class="card mit-card ${done ? 'is-done' : ''}">
        <h2 class="card-title">${icon('crown')}Najważniejsze dziś<button type="button" class="icon-btn sm card-link" data-dash="mit-clear" aria-label="Usuń wybór najważniejszego zadania">${icon('x')}</button></h2>
        <button type="button" class="mit-title linklike" data-action="open-task" data-id="${esc(mit.id)}">${esc(mit.title)}</button>
        <div class="task-meta">${UI.dueChip(mit)}${UI.areaBadge(mit.area, mit.subcategory)}</div>
        <div class="btn-row">${done ? `<span class="badge ok">${icon('check')}Zrobione — brawo</span>` : `<button type="button" class="btn btn-primary sm" data-action="focus-task" data-id="${esc(mit.id)}">${icon('timer')}Pomodoro 25 min</button><button type="button" class="btn btn-soft sm" data-action="toggle-done" data-id="${esc(mit.id)}">${icon('check')}Oznacz jako zrobione</button>`}</div>
      </section>`;
    }
    return `<section class="card mit-card is-prompt">
      <h2 class="card-title">${icon('sunrise')}Zacznij dzień z planem</h2>
      <p class="muted">30 sekund: nastrój, najważniejsze zadanie, szklanka wody i pierwsza sesja skupienia.</p>
      <div class="btn-row"><button type="button" class="btn btn-gold sm" data-action="flow-morning">${icon('play')}Start dnia</button></div>
    </section>`;
  }
  function streakCard(today) {
    const st = Org.Progress.streak(today);
    const f = S.get().progress.freeze;
    return `<section class="card streak-mini">
      <h2 class="card-title">${icon('bolt')}Seria<a class="card-link" href="#/growth">Rozwój ${icon('chevronRight')}</a></h2>
      <div class="big-number">${st.current}<span>${U.plural(st.current, 'dzień', 'dni', 'dni')} z rzędu</span></div>
      ${!st.activeToday && st.current > 0 ? `<p class="warn-text small">${icon('alert')}Zrób dziś coś małego, aby nie przerwać serii.</p>` : `<p class="muted small">Rekord: ${st.best} ${U.plural(st.best, 'dzień', 'dni', 'dni')}</p>`}
      <div class="freeze-row">${icon('snow')}<span><strong>${f.tokens}</strong> ${U.plural(f.tokens, 'żeton', 'żetony', 'żetonów')} zamrożenia w tym miesiącu</span></div>
      <button type="button" class="btn btn-soft sm rescue-btn" data-action="flow-rescue">${icon('lifebuoy')}Nic mi się nie chce</button>
    </section>`;
  }
  function affirmationCard(today) {
    const R = Org.Rituals;
    const vision = S.get().rituals.vision;
    const text = R.affirmationOfDay(today, affirmationOffset);
    return `<section class="card affirmation-card">
      <h2 class="card-title">${icon('sparkle')}Afirmacja dnia<button type="button" class="btn btn-ghost sm card-link" data-dash="affirmation-next">${icon('restore')}Inna</button></h2>
      <p class="affirmation">${text ? esc(text) : 'Dodaj swoje afirmacje w Ustawieniach.'}</p>
      ${vision.length ? `<div class="vision-strip">${vision.map((v) => `<button type="button" class="vision-thumb" data-dash="vision" data-id="${esc(v.id)}" aria-label="Powiększ zdjęcie${v.caption ? ': ' + esc(v.caption) : ''}" style="background-image:url('${Org.Media.get(v.id)}')">${v.caption ? `<span>${esc(v.caption)}</span>` : ''}</button>`).join('')}</div>` : `<a class="muted small" href="#/settings">${icon('image')} Dodaj zdjęcia do tablicy inspiracji</a>`}
    </section>`;
  }
  function temptationsCard(today) {
    const list = Org.Rituals.temptationsOn(today);
    return `<section class="card temptations-card">
      <h2 class="card-title">${icon('ban')}Lista pokus na dziś</h2>
      <p class="muted small">Czego dziś świadomie unikasz? Mniej decyzji to więcej energii.</p>
      <form class="inline-row" data-dash="temptation-add"><input class="input input-sm" name="text" maxlength="120" placeholder="np. Telefon na przerwie" aria-label="Nowa pokusa"><button class="btn btn-soft sm" type="submit">${icon('plus')}Dodaj</button></form>
      ${list.length ? `<ul class="temptation-list">${list.map((t) => `<li class="tm-${t.status}"><span>${esc(t.text)}</span>
        <button type="button" class="chip ${t.status === 'avoided' ? 'is-on' : ''}" data-dash="tm-avoided" data-id="${esc(t.id)}" aria-pressed="${t.status === 'avoided'}">${icon('check')}Uniknąłem</button>
        <button type="button" class="chip ${t.status === 'gave_in' ? 'is-on warn' : ''}" data-dash="tm-gave" data-id="${esc(t.id)}" aria-pressed="${t.status === 'gave_in'}">${icon('x')}Uległem</button>
        <button type="button" class="icon-btn xs" data-dash="tm-remove" data-id="${esc(t.id)}" aria-label="Usuń">${icon('trash')}</button></li>`).join('')}</ul>` : '<p class="muted small">Brak pokus na dziś.</p>'}
    </section>`;
  }

  function tile(id, title, ic, tasks, href, tone, emptyText) {
    const preview = tasks.slice(0, 3);
    return `
      <a class="tile tone-${tone}" href="${href}" aria-label="${esc(title)}: ${tasks.length}">
        <div class="tile-top"><span class="tile-ico">${icon(ic)}</span><span class="tile-count">${tasks.length}</span></div>
        <div class="tile-title">${esc(title)}</div>
        <ul class="tile-list">${preview.length ? preview.map((t) => `<li>${esc(t.title)}</li>`).join('') : `<li class="muted">${esc(emptyText)}</li>`}${tasks.length > 3 ? `<li class="muted">+${tasks.length - 3} więcej</li>` : ''}</ul>
      </a>`;
  }

  function nextEvent(state, today) {
    const now = U.nowWarsaw().time;
    const candidates = [];
    state.tasks.filter((t) => F.isOpen(t) && !t.archived && t.dueDate >= today && (t.time || EVENT_SUBCATS.includes(t.subcategory)))
      .forEach((t) => { if (t.dueDate === today && t.time && t.time < now) return; candidates.push({ kind: 'task', date: t.dueDate, time: t.time || '23:59', t }); });
    for (let i = 0; i < 7; i++) {
      const d = U.addDays(today, i);
      S.lessonsOn(d).forEach((l) => { if (d === today && l.end < now) return; candidates.push({ kind: 'lesson', date: d, time: l.start, l }); });
    }
    candidates.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return candidates[0] || null;
  }
  function relDay(d, today) {
    const diff = U.diffDays(today, d);
    return diff === 0 ? 'Dzisiaj' : diff === 1 ? 'Jutro' : `${U.cap(U.dayName(d))}, ${U.fmtDate(d)}`;
  }

  function render(main) {
    const state = S.get();
    const today = U.today();
    const tomorrow = U.addDays(today, 1);
    const now = U.nowWarsaw();
    const all = state.tasks.filter((t) => !t.archived);
    const open = all.filter(F.isOpen);
    const byDue = (list) => F.sort(list, 'due');

    const todayOpen = byDue(open.filter((t) => t.dueDate === today));
    const doneToday = all.filter((t) => t.status === 'done' && Org.Stats.completedOn(t) === today);
    const overdue = byDue(open.filter((t) => t.dueDate && t.dueDate < today));
    const tomorrowT = byDue(open.filter((t) => t.dueDate === tomorrow));
    const next7 = byDue(open.filter((t) => t.dueDate > today && t.dueDate <= U.addDays(today, state.settings.soonDays)));
    const noDate = F.sort(open.filter((t) => !t.dueDate), 'priority');
    const important = F.sort(open.filter((t) => t.important || t.priority === 'urgent'), 'priority');
    // Postęp dnia: ukończone dziś wobec (ukończone dziś + pozostałe na dziś + zaległe)
    const planDone = doneToday.length;
    const planTotal = doneToday.length + todayOpen.length + overdue.length;
    const percent = planTotal ? Math.round((planDone / planTotal) * 100) : 0;
    const ev = nextEvent(state, today);
    const loansLate = state.loans.filter((l) => l.status === 'lent' && l.returnDate && l.returnDate < today);

    // Agenda dnia: lekcje + zadania z godziną
    const agenda = [
      ...S.lessonsOn(today).map((l) => ({ time: l.start, end: l.end, html: `<button type="button" class="linklike" data-lesson="${esc(l.id)}" data-lesson-date="${today}">${icon('school')}Lekcja${S.className(l.classId) ? ' — klasa ' + esc(S.className(l.classId)) : ''}${l.room ? ` <span class="muted">· sala ${esc(l.room)}</span>` : ''}</button>`, done: S.lessonEntry(l.id, today).topicLogged })),
      ...all.filter((t) => t.dueDate === today && t.time && t.status !== 'cancelled').map((t) => ({ time: t.time, end: t.endTime, html: `<button type="button" class="linklike ${t.status === 'done' ? 'is-done' : ''}" data-action="open-task" data-id="${esc(t.id)}">${icon(t.area === 'school' ? 'school' : 'home')}${esc(t.title)}</button>`, done: t.status === 'done' }))
    ].sort((a, b) => a.time.localeCompare(b.time));
    const untimedToday = todayOpen.filter((t) => !t.time).length;

    // Plan dnia
    const planIds = state.dayPlans[today] || [];
    const planTasks = planIds.map((id) => S.getTask(id)).filter(Boolean);

    // Podgląd tygodnia
    const ws = U.startOfWeek(today);
    const weekDays = Array.from({ length: 7 }, (_, i) => U.addDays(ws, i)).map((d) => {
      const list = all.filter((t) => t.dueDate === d && t.status !== 'cancelled');
      return { d, total: list.length, done: list.filter((t) => t.status === 'done').length, school: list.filter((t) => t.area === 'school').length, priv: list.filter((t) => t.area === 'private').length, lessons: S.lessonsOn(d).length };
    });
    const maxDay = Math.max(1, ...weekDays.map((w) => w.total));

    const recentAdded = all.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
    const recentDone = all.filter((t) => t.status === 'done').sort((a, b) => b.completedAt - a.completedAt).slice(0, 5);

    main.innerHTML = `
    <section class="view view-dashboard">
      <header class="hero">
        <div class="hero-text">
          <div class="kicker">${esc(U.cap(U.dayName(today)))}</div>
          <h1 class="hero-date">${+today.slice(8)} ${esc(U.MONTHS_GEN[+today.slice(5, 7) - 1])} ${today.slice(0, 4)}</h1>
          <p class="hero-greet">${esc(U.greeting(now.hour))}${state.settings.userName ? ', ' + esc(state.settings.userName) : ''}. <span class="muted">${esc(U.dayMood(now.hour))}</span></p>
          <div class="hero-progress">
            <div class="hero-progress-row"><span>Postęp dnia</span><strong>${planDone} / ${planTotal || 0}</strong></div>
            ${UI.progressBar(percent, 'Postęp dzisiejszych zadań')}
            ${cardOn('goal') ? (() => { const goal = state.settings.dailyGoal || 3; const d = doneToday.length; return `<p class="hero-goal ${d >= goal ? 'is-met' : ''}">${icon('target')}${d >= goal ? `Cel dzienny osiągnięty: ${d}/${goal} zadań` : `Cel dzienny: ${d}/${goal} zadań — zostało ${goal - d}`}</p>`; })() : ''}
            <div class="hero-counters">
              <span>${icon('check')}<strong>${doneToday.length}</strong> ${U.plural(doneToday.length, 'wykonane', 'wykonane', 'wykonanych')} dziś</span>
              <span>${icon('circle')}<strong>${todayOpen.length + overdue.length}</strong> ${U.plural(todayOpen.length + overdue.length, 'pozostałe', 'pozostałe', 'pozostałych')}</span>
              ${overdue.length ? `<span class="warn-text">${icon('alert')}<strong>${overdue.length}</strong> ${U.plural(overdue.length, 'zaległe', 'zaległe', 'zaległych')}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="hero-actions">
          <button type="button" class="btn btn-gold btn-lg" data-action="plan-day">${icon('sparkle')}Zaplanuj mój dzień</button>
          <button type="button" class="btn btn-soft" data-action="new-task" data-date="${today}">${icon('plus')}Zadanie na dziś</button>
        </div>
      </header>

      ${S.hasDemo() ? `<div class="notice notice-demo">${icon('info')}<div><strong>Dane demonstracyjne.</strong> Na start dodaliśmy jedno przykładowe zadanie („Zakupy”), aby pokazać, jak działa Motywakcja.</div><button type="button" class="btn btn-soft sm" data-action="remove-demo">${icon('trash')}Usuń przykładowe dane</button></div>` : ''}
      ${loansLate.length ? `<a class="notice notice-warn" href="#/private?tab=loans">${icon('handshake')}<div><strong>Niezwrócone rzeczy:</strong> ${loansLate.map((l) => esc(l.item) + (l.person ? ' (' + esc(l.person) + ')' : '')).join(', ')}</div>${icon('chevronRight')}</a>` : ''}

      <div class="tiles">
        ${tile('today', 'Do zrobienia dzisiaj', 'sun', todayOpen, '#/today', 'orange', 'Na dziś nie masz zadań')}
        ${tile('tomorrow', 'Do zrobienia jutro', 'sunrise', tomorrowT, '#/tomorrow', 'yellow', 'Jutro wolne od zadań')}
        ${tile('overdue', 'Zaległe', 'alert', overdue, '#/tasks?preset=overdue', 'red', 'Brak zaległości')}
        ${tile('next7', `Najbliższe ${state.settings.soonDays} dni`, 'calendar', next7, '#/tasks?preset=next7', 'blue', 'Spokojny tydzień')}
        ${tile('nodate', 'Bez terminu', 'inbox', noDate, '#/tasks?preset=nodate', 'neutral', 'Wszystko ma termin')}
        ${tile('important', 'Ważne', 'star', important, '#/tasks?preset=important', 'violet', 'Brak pilnych i ważnych')}
      </div>

      <div class="dash-grid">
        ${cardOn('mit') ? mitCard(today) : ''}
        ${cardOn('pomodoro') ? Org.FocusView.pomodoroCard() : ''}
        ${cardOn('streak') ? streakCard(today) : ''}
        <section class="card card-event">
          <h2 class="card-title">${icon('target')}Najbliższe wydarzenie</h2>
          ${ev ? (ev.kind === 'task' ? `
            <div class="event-when">${esc(relDay(ev.date, today))}${ev.t.time ? ' · ' + esc(ev.t.time) : ''}</div>
            <button type="button" class="event-title linklike" data-action="open-task" data-id="${esc(ev.t.id)}">${esc(ev.t.title)}</button>
            <div class="task-meta">${UI.areaBadge(ev.t.area, ev.t.subcategory)}${ev.t.location ? `<span class="meta-item">${icon('pin')}${esc(ev.t.location)}</span>` : ''}</div>`
      : `
            <div class="event-when">${esc(relDay(ev.date, today))} · ${esc(ev.l.start)}–${esc(ev.l.end)}</div>
            <button type="button" class="event-title linklike" data-lesson="${esc(ev.l.id)}" data-lesson-date="${ev.date}">Lekcja${S.className(ev.l.classId) ? ' — klasa ' + esc(S.className(ev.l.classId)) : ''}</button>
            <div class="task-meta"><span class="meta-item">${icon('school')}${esc(S.workplaceName(ev.l.workplaceId) || ev.l.subject)}</span>${ev.l.room ? `<span class="meta-item">${icon('pin')}sala ${esc(ev.l.room)}</span>` : ''}</div>`)
      : '<p class="muted">Brak zaplanowanych wydarzeń z godziną. Dodaj godzinę do zadania lub uzupełnij plan lekcji.</p>'}
        </section>

        <section class="card card-agenda">
          <h2 class="card-title">${icon('timeline')}Agenda dnia <a class="card-link" href="#/calendar?mode=day&date=${today}">Oś czasu ${icon('chevronRight')}</a></h2>
          ${agenda.length ? `<ol class="mini-agenda">${agenda.map((a) => `<li class="${a.done ? 'is-done' : ''}"><span class="ma-time">${esc(a.time)}${a.end ? '<small>' + esc(a.end) + '</small>' : ''}</span><span class="ma-body">${a.html}</span></li>`).join('')}</ol>` : '<p class="muted">Brak pozycji z godziną na dziś.</p>'}
          ${untimedToday ? `<p class="muted small">${icon('inbox')} ${untimedToday} ${U.plural(untimedToday, 'zadanie', 'zadania', 'zadań')} na dziś bez godziny · <a href="#/today">zobacz</a></p>` : ''}
        </section>

        <section class="card card-plan">
          <h2 class="card-title">${icon('sparkle')}Mój plan na dziś</h2>
          ${planTasks.length ? `
            ${UI.progressBar(Math.round(planTasks.filter((t) => t.status === 'done').length / planTasks.length * 100), 'Realizacja planu dnia')}
            <ul class="plan-mini">${planTasks.map((t) => `<li class="${t.status === 'done' ? 'is-done' : ''}"><label class="check sm"><input type="checkbox" data-action="toggle-done" data-id="${esc(t.id)}" ${t.status === 'done' ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Wykonane: ${esc(t.title)}</span></label><button type="button" class="linklike" data-action="open-task" data-id="${esc(t.id)}">${esc(t.title)}</button><span class="muted small">${esc(U.fmtDuration(t.estimate || Org.DayPlanner.DEFAULT_ESTIMATE))}</span></li>`).join('')}</ul>
            <button type="button" class="btn btn-ghost sm" data-action="plan-day">${icon('edit')}Ułóż ponownie</button>`
      : `<p class="muted">Nie masz jeszcze planu. Podaj, ile masz czasu i energii, a Motywakcja zaproponuje realistyczną listę.</p><button type="button" class="btn btn-soft sm" data-action="plan-day">${icon('sparkle')}Zaplanuj mój dzień</button>`}
        </section>

        ${cardOn('beat') ? Org.FocusView.beatCard(Org.Rituals.beatYesterday(today)) : ''}
        ${cardOn('quote') ? quoteCard(today) : ''}
        ${cardOn('affirmation') ? affirmationCard(today) : ''}
        ${cardOn('temptations') ? temptationsCard(today) : ''}

        <section class="card card-week">
          <h2 class="card-title">${icon('week')}Ten tydzień <a class="card-link" href="#/week">Szczegóły ${icon('chevronRight')}</a></h2>
          <div class="week-mini">${weekDays.map((w) => `
            <button type="button" class="wm-day ${w.d === today ? 'is-today' : ''} ${w.d < today ? 'is-past' : ''}" data-goto="#/calendar?mode=day&date=${w.d}" aria-label="${esc(U.fmtDateLong(w.d))}: ${w.total} ${U.plural(w.total, 'zadanie', 'zadania', 'zadań')}, ${w.lessons} lekcji">
              <span class="wm-name">${U.DAY_SHORT[U.weekday(w.d) - 1]}</span>
              <span class="wm-bar"><span class="wm-school" style="height:${(w.school / maxDay) * 100}%"></span><span class="wm-private" style="height:${(w.priv / maxDay) * 100}%"></span></span>
              <span class="wm-num">${+w.d.slice(8)}</span>
              <span class="wm-count">${w.total ? `${w.done}/${w.total}` : '–'}</span>
            </button>`).join('')}</div>
          <div class="legend"><span><i class="dot area-school"></i>Szkoła</span><span><i class="dot area-private"></i>Prywatne</span></div>
        </section>

        <section class="card card-notes">
          <h2 class="card-title">${icon('note')}Szybkie notatki <span class="save-state muted small" data-role="note-state" aria-live="polite">Zapisano</span></h2>
          <label class="sr-only" for="dash-notes">Szybkie notatki</label>
          <textarea id="dash-notes" class="input notes-area" data-role="quick-notes" rows="7" placeholder="Zapisz myśl, numer telefonu, pomysł na lekcję… Zapis następuje automatycznie.">${esc(state.notes)}</textarea>
        </section>

        <section class="card card-recent">
          <h2 class="card-title">${icon('plus')}Ostatnio dodane</h2>
          ${recentAdded.length ? `<ul class="simple-list">${recentAdded.map((t) => `<li><button type="button" class="linklike" data-action="open-task" data-id="${esc(t.id)}">${esc(t.title)}</button><span class="muted small">${esc(U.fmtDateTime(t.createdAt))}</span></li>`).join('')}</ul>` : '<p class="muted">Jeszcze nic nie dodano.</p>'}
        </section>

        <section class="card card-recent">
          <h2 class="card-title">${icon('check')}Ostatnio ukończone</h2>
          ${recentDone.length ? `<ul class="simple-list">${recentDone.map((t) => `<li class="is-done"><button type="button" class="linklike" data-action="open-task" data-id="${esc(t.id)}">${esc(t.title)}</button><span class="muted small">${esc(U.fmtDateTime(t.completedAt))}</span></li>`).join('')}</ul>` : '<p class="muted">Tu pojawią się wykonane zadania.</p>'}
        </section>
      </div>
    </section>`;

    bindNotes(main.querySelector('[data-role=quick-notes]'), main.querySelector('[data-role=note-state]'));
    main.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.goto; }));
    main.querySelectorAll('[data-lesson]').forEach((b) => b.addEventListener('click', () => Org.SchoolView.openLessonEntry(b.dataset.lesson, b.dataset.lessonDate)));
    bindMotivation(main.querySelector('.view-dashboard'), today);
    Org.FocusView.ensureTicker();
  }

  function bindMotivation(root, today) {
    root.addEventListener('submit', (e) => {
      const f = e.target.closest('[data-dash=temptation-add]');
      if (!f) return;
      e.preventDefault();
      try { Org.Rituals.addTemptation(f.text.value); } catch (err) { UI.toast(err.message, { type: 'info' }); f.text.focus(); }
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-dash]');
      if (!b) return;
      const R = Org.Rituals;
      switch (b.dataset.dash) {
        case 'mit-clear': {
          const ok = await UI.confirm({ title: 'Usunąć wybór najważniejszego zadania?', message: 'Samo zadanie pozostanie na liście.', confirmLabel: 'Usuń wybór' });
          if (ok) R.setMIT(today, '');
          break;
        }
        case 'affirmation-next': {
          affirmationOffset++;
          const p = root.querySelector('.affirmation');
          if (p) { p.classList.add('fading'); setTimeout(() => { p.textContent = R.affirmationOfDay(today, affirmationOffset); p.classList.remove('fading'); }, 220); }
          break;
        }
        case 'quote-next': {
          quoteOffset++;
          const q = root.querySelector('[data-role=quote-text]');
          if (q) { q.style.opacity = '0'; setTimeout(() => { q.innerHTML = quoteInner(today); q.style.opacity = ''; }, 220); }
          break;
        }
        case 'vision': openLightbox(b.dataset.id); break;
        case 'tm-avoided': { const st = R.setTemptation(b.dataset.id, 'avoided'); if (st === 'avoided') UI.toast(`Silna wola${Org.Progress.enabled() ? ' (+5 XP)' : ''}`, { timeout: 1800 }); break; }
        case 'tm-gave': R.setTemptation(b.dataset.id, 'gave_in'); break;
        case 'tm-remove': R.removeTemptation(b.dataset.id); break;
        default: break;
      }
    });
  }
  function openLightbox(id) {
    const v = S.get().rituals.vision.find((x) => x.id === id);
    if (!v) return;
    UI.openModal({ title: v.caption || 'Tablica inspiracji', size: 'lg', body: `<img class="lightbox-img" src="${Org.Media.get(v.id)}" alt="${esc(v.caption || 'Zdjęcie z tablicy inspiracji')}">` });
  }

  /** Notatnik z automatycznym zapisem podczas pisania (bez przerysowywania widoku). */
  function bindNotes(textarea, stateEl) {
    if (!textarea) return;
    const saveNow = U.debounce(() => { S.setNotes(textarea.value); if (stateEl) stateEl.textContent = 'Zapisano'; }, 400);
    textarea.addEventListener('input', () => { if (stateEl) stateEl.textContent = 'Zapisywanie…'; saveNow(); });
    textarea.addEventListener('blur', () => { S.setNotes(textarea.value); if (stateEl) stateEl.textContent = 'Zapisano'; });
  }

  /* ---------- Zaplanuj mój dzień ---------- */
  function openPlanDay() {
    const today = U.today();
    const prefs = (() => { try { return JSON.parse(localStorage.getItem('organizer.planPrefs') || '{}'); } catch (e) { return {}; } })();
    const opts = { minutes: prefs.minutes || 120, energy: prefs.energy || 'medium', area: prefs.area || '' };
    let result = null;
    let selected = new Set();
    const m = UI.openModal({
      title: 'Zaplanuj mój dzień', kicker: esc(U.cap(U.fmtDateLong(today))), size: 'lg',
      body: `
        <div class="plan-form">
          <label class="field"><span class="field-label">Ile masz dziś czasu?</span>
            <select class="input" name="minutes">${[30, 60, 90, 120, 180, 240, 300, 360, 480].map((v) => `<option value="${v}" ${v === opts.minutes ? 'selected' : ''}>${U.fmtDuration(v)}</option>`).join('')}</select></label>
          <div class="field"><span class="field-label" id="pe-lbl">Poziom energii</span>
            <div class="seg" role="radiogroup" aria-labelledby="pe-lbl">${S.ENERGY.map((e) => `<label class="seg-radio"><input type="radio" name="energy" value="${e.id}" ${opts.energy === e.id ? 'checked' : ''}><span>${'<i class="en-dot"></i>'.repeat(e.weight)}${e.label}</span></label>`).join('')}</div></div>
          <div class="field"><span class="field-label" id="pa-lbl">Czym chcesz się zająć?</span>
            <div class="seg" role="radiogroup" aria-labelledby="pa-lbl">${[['', 'Wszystkim'], ['school', 'Szkołą'], ['private', 'Sprawami prywatnymi']].map(([v, l]) => `<label class="seg-radio"><input type="radio" name="area" value="${v}" ${opts.area === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
        </div>
        <details class="algo-info"><summary>${icon('info')}Jak działa układanie planu?</summary>
          <p>Każde otwarte zadanie dostaje punkty: <strong>zaległe</strong> +100 (plus do +30 za każdy dzień zwłoki), <strong>termin dziś</strong> +70, jutro +40, do 3 dni +25, do 7 dni +12; <strong>priorytet</strong> pilny +40, wysoki +25, normalny +10; <strong>ważne</strong> +20; w trakcie +10; krótkie (≤15 min) +8; zgodna energia +5. Kary: zadanie wymaga więcej energii niż masz (−25 za poziom), oczekuje (−15), dłuższe niż cały dostępny czas (−40). Zadania są wybierane od najwyżej punktowanych, dopóki mieszczą się w czasie. Zadania bez przewidywanego czasu liczone są jako 30 min.</p>
        </details>
        <div class="plan-result" data-role="result" aria-live="polite"></div>`,
      footer: `<label class="check-inline"><input type="checkbox" data-role="move-today" checked> Ustaw termin „dzisiaj” dla wybranych zadań bez terminu</label><button type="button" class="btn btn-ghost" data-role="cancel">Anuluj</button><button type="button" class="btn btn-primary" data-role="save">${icon('check')}Zapisz plan dnia</button>`,
      onSubmit: save
    });
    const el = m.el;
    function recompute() {
      opts.minutes = +el.querySelector('[name=minutes]').value;
      opts.energy = el.querySelector('[name=energy]:checked').value;
      opts.area = el.querySelector('[name=area]:checked').value;
      try { localStorage.setItem('organizer.planPrefs', JSON.stringify(opts)); } catch (e) { /* ignoruj */ }
      result = Org.DayPlanner.plan(S.get().tasks, opts, today);
      selected = new Set(result.chosen.map((c) => c.task.id));
      draw();
    }
    function draw() {
      const box = el.querySelector('[data-role=result]');
      if (!result.chosen.length) {
        box.innerHTML = UI.emptyState('sparkle', 'Brak zadań do zaplanowania', 'Nie ma otwartych zadań pasujących do wybranego zakresu. Dodaj zadania albo zmień ustawienia.');
        return;
      }
      const used = result.chosen.filter((c) => selected.has(c.task.id)).reduce((a, c) => a + c.estimate, 0);
      box.innerHTML = `
        <div class="plan-summary">${UI.ring(Math.min(100, (used / opts.minutes) * 100), 64, 'Wykorzystanie czasu')}<div><strong>${selected.size} ${U.plural(selected.size, 'zadanie', 'zadania', 'zadań')}</strong> · ${esc(U.fmtDuration(used) || '0 min')} z ${esc(U.fmtDuration(opts.minutes))}<br><span class="muted small">Pominięto ${result.skipped.length} (brak czasu lub niedopasowanie). Odznacz, czego nie chcesz robić.</span></div></div>
        ${result.sections.map((sec) => `
          <section class="plan-section"><h3 class="mini-title">${esc(sec.label)} <span class="count-pill">${sec.items.length}</span></h3>
            <ul class="plan-list">${sec.items.map((c) => `
              <li>
                <label class="check sm"><input type="checkbox" data-plan-id="${esc(c.task.id)}" ${selected.has(c.task.id) ? 'checked' : ''}><span class="check-box" aria-hidden="true">${icon('check')}</span><span class="sr-only">Uwzględnij: ${esc(c.task.title)}</span></label>
                <div class="plan-item-main"><strong>${esc(c.task.title)}</strong>
                  <div class="task-meta">${UI.dueChip(c.task)}${UI.priorityBadge(c.task.priority)}<span class="meta-item">${icon('clock')}${esc(U.fmtDuration(c.estimate))}</span><span class="meta-item">${icon('bolt')}${esc(S.label(S.ENERGY, c.task.energy))}</span></div>
                  <div class="plan-reasons muted small">${c.score} pkt: ${esc(c.reasons.join(', '))}</div>
                </div>
              </li>`).join('')}</ul>
          </section>`).join('')}`;
    }
    el.addEventListener('change', (e) => {
      if (e.target.dataset.planId) { if (e.target.checked) selected.add(e.target.dataset.planId); else selected.delete(e.target.dataset.planId); draw(); return; }
      if (['minutes', 'energy', 'area'].includes(e.target.name)) recompute();
    });
    function save() {
      if (!result || !selected.size) { UI.toast('Wybierz przynajmniej jedno zadanie', { type: 'warn' }); return; }
      const ids = result.chosen.map((c) => c.task.id).filter((id) => selected.has(id));
      if (el.querySelector('[data-role=move-today]').checked) {
        ids.forEach((id) => { const t = S.getTask(id); if (t && !t.dueDate) S.updateTask(id, { dueDate: today }); });
      }
      S.setDayPlan(today, ids);
      UI.toast(`Zapisano plan dnia: ${ids.length} ${U.plural(ids.length, 'zadanie', 'zadania', 'zadań')}`);
      m.close();
      if (location.hash !== '#/dashboard' && location.hash !== '') location.hash = '#/dashboard';
    }
    el.querySelector('[data-role=save]').addEventListener('click', save);
    el.querySelector('[data-role=cancel]').addEventListener('click', () => m.close());
    recompute();
  }

  Org.actions['plan-day'] = openPlanDay;
  Org.actions['remove-demo'] = async () => {
    const ok = await UI.confirm({ title: 'Usunąć przykładowe dane?', message: 'Zostanie usunięte zadanie demonstracyjne. Twoje własne dane pozostaną nietknięte.', confirmLabel: 'Usuń przykładowe dane', danger: true });
    if (!ok) return;
    const n = S.removeDemo();
    UI.toast(`Usunięto przykładowe dane (${n})`);
  };

  Org.DashboardView = { render, openPlanDay, bindNotes, DASH_CARDS };
})(typeof window !== 'undefined' ? window : globalThis);
