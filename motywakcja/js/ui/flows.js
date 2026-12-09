/* =========================================================================
   flows.js — rytuały prowadzone krok po kroku i powiadomienia motywacyjne:
   Start dnia, Koniec dnia, Przegląd tygodnia, „Nic mi się nie chce”,
   szybki pomiar energii, Podsumowanie roku, awans na poziom, osiągnięcia,
   żeton zamrożenia serii oraz przypomnienia (woda, brak aktywności).
   Jedna kolejka pilnuje, aby naraz był widoczny najwyżej jeden rytuał.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, R = Org.Rituals, P = Org.Progress, UI = Org.UI, icon = Org.icon, esc = U.esc;
  const actions = Org.actions;

  const openTasks = () => Org.Filters.sort(S.get().tasks.filter((t) => Org.Filters.isOpen(t) && !t.archived), 'priority');
  const dots = (n, active) => `<div class="flow-dots" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span class="${i === active ? 'is-on' : i < active ? 'is-done' : ''}"></span>`).join('')}</div>`;
  let flowOpen = false;

  /** Otwiera okno rytuału z krokami. steps: [(ctx) => html], bind(el, ctx, go) */
  function flowModal(o) {
    flowOpen = true;
    const ctx = o.ctx || {};
    let step = 0, completed = false;
    const m = UI.openModal({
      title: o.title, kicker: o.kicker, size: o.size || 'md', persistent: true,
      body: '<div class="flow-body" data-role="flow"></div>',
      onClose: () => { flowOpen = false; if (o.onClosed) o.onClosed(ctx); if (!completed && o.onSkip) o.onSkip(ctx); setTimeout(runQueue, 400); }
    });
    m.el.classList.add('flow-modal');
    const box = m.el.querySelector('[data-role=flow]');
    function draw() {
      box.innerHTML = `${o.steps.length > 1 ? dots(o.steps.length, step) : ''}${o.steps[step](ctx)}`;
      const first = box.querySelector('[autofocus], button, textarea, input');
      if (first) first.focus({ preventScroll: true });
      if (o.onStep) o.onStep(step, box, ctx);
    }
    const api = {
      next() { if (step < o.steps.length - 1) { step++; draw(); } },
      go(i) { step = i; draw(); },
      finish() { completed = true; m.close(); },
      close() { m.close(); },
      el: box, modal: m, redraw: draw
    };
    box.addEventListener('click', (e) => o.onClick && o.onClick(e, ctx, api));
    draw();
    return api;
  }

  /* ---------- Start dnia ---------- */
  function morningFlow() {
    const now = U.nowWarsaw();
    const hello = now.hour < 7 ? 'Wcześnie dziś zaczynasz' : now.hour < 10 ? 'Dzień dobry' : 'Cześć';
    flowModal({
      title: 'Start dnia', kicker: esc(U.cap(U.fmtDateLong(U.today()))), ctx: { mood: null, mitId: '', newTitle: '', water: false, minutes: 0 },
      steps: [
        () => `<div class="flow-step"><h3>${esc(hello)}${S.get().settings.userName ? ', ' + esc(S.get().settings.userName) : ''}. Jak się dziś czujesz?</h3><p class="muted">Poranny stan to dobre dane — po kilku tygodniach zobaczysz wzorce.</p>
          <div class="mood-picker big">${R.MORNING_MOODS.map((m) => `<button type="button" class="mood-btn mood-${m.value}" data-mood="${m.value}">${Org.moodFace(m.value)}<span>${m.label}</span></button>`).join('')}</div></div>`,
        (ctx) => {
          const tasks = openTasks().slice(0, 6);
          return `<div class="flow-step"><h3>${icon('crown')}Co jest dziś najważniejsze?</h3><p class="muted">Jedna rzecz. Jeśli zrobisz tylko to, dzień będzie udany.</p>
            ${tasks.length ? `<div class="flow-choices">${tasks.map((t) => `<button type="button" class="flow-choice ${ctx.mitId === t.id ? 'is-on' : ''}" data-mit="${esc(t.id)}"><strong>${esc(t.title)}</strong><span>${Org.UI.dueChip(t)}</span></button>`).join('')}</div>` : '<p class="muted">Nie masz jeszcze otwartych zadań — wpisz najważniejsze poniżej.</p>'}
            <label class="field mt-s"><span class="field-label">Albo wpisz nowe zadanie na dziś</span><input class="input" data-role="new-mit" maxlength="120" value="${esc(ctx.newTitle)}" placeholder="np. Sprawdzić sprawdziany klasy VII"></label>
            <div class="btn-row"><button type="button" class="btn btn-primary" data-role="mit-next">Dalej ${icon('chevronRight')}</button></div></div>`;
        },
        () => `<div class="flow-step center"><h3>${icon('water')}Wypij szklankę wody</h3><p class="muted">Najprostsza wygrana dnia — i dobra dla głosu.</p>
          <div class="btn-row center"><button type="button" class="btn btn-primary btn-lg" data-role="water">${icon('check')}Wypiłem (+250 ml)</button><button type="button" class="btn btn-ghost" data-role="next">Pomiń krok</button></div></div>`,
        () => `<div class="flow-step center"><h3>${icon('timer')}Pierwsza sesja skupienia</h3><p class="muted">Ile minut chcesz poświęcić na najważniejsze zadanie?</p>
          <div class="pomo-alt three">${[[5, 'Rozgrzewka'], [25, 'Pomodoro'], [50, 'Głęboka praca']].map(([n, l]) => `<button type="button" class="btn btn-soft" data-minutes="${n}"><strong>${n} min</strong>${l}</button>`).join('')}</div>
          <button type="button" class="btn btn-ghost mt-s" data-role="next">Później</button></div>`,
        (ctx) => {
          const mit = ctx.mitId ? S.getTask(ctx.mitId) : null;
          return `<div class="flow-step"><h3>${icon('sunrise')}Gotowe do działania</h3><ul class="flow-summary">
            ${ctx.mood ? `<li>${Org.moodFace(ctx.mood)}Nastrój: <strong>${esc(R.MORNING_MOODS.find((m) => m.value === ctx.mood).label)}</strong></li>` : ''}
            ${mit || ctx.newTitle ? `<li>${icon('crown')}Najważniejsze: <strong>${esc(mit ? mit.title : ctx.newTitle)}</strong></li>` : ''}
            ${ctx.water ? `<li>${icon('water')}Szklanka wody zaliczona</li>` : ''}
            ${ctx.minutes ? `<li>${icon('timer')}Sesja: <strong>${ctx.minutes} min</strong> startuje po zamknięciu</li>` : ''}
            ${P.enabled() ? `<li>${icon('sparkle')}+15 XP za poranny rytuał</li>` : ''}</ul>
            <div class="btn-row"><button type="button" class="btn btn-gold btn-lg" data-role="finish">${icon('check')}Zaczynam</button></div></div>`;
        }
      ],
      onClick: (e, ctx, api) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.mood) { ctx.mood = +b.dataset.mood; setTimeout(api.next, 250); }
        if (b.dataset.mit) { ctx.mitId = b.dataset.mit; ctx.newTitle = ''; api.next(); }
        if (b.dataset.role === 'mit-next') { const v = api.el.querySelector('[data-role=new-mit]').value.trim(); if (v) { ctx.newTitle = v; ctx.mitId = ''; } api.next(); }
        if (b.dataset.role === 'water') { if (Org.Habits) Org.Habits.drinkOne(); ctx.water = true; b.textContent = 'Wypite'; setTimeout(api.next, 400); }
        if (b.dataset.minutes) { ctx.minutes = +b.dataset.minutes; api.next(); }
        if (b.dataset.role === 'next') api.next();
        if (b.dataset.role === 'finish') {
          const res = R.saveMorning({ mood: ctx.mood, mitId: ctx.mitId, newTitle: ctx.newTitle });
          api.finish();
          UI.toast(`Dzień rozpoczęty${P.enabled() ? ' (+15 XP)' : ''}`);
          if (ctx.minutes) Org.FocusView.startFocus({ taskId: res.mitId, minutes: ctx.minutes });
        }
      },
      onSkip: () => R.skipFlow('morning')
    });
  }

  /* ---------- Koniec dnia ---------- */
  function eveningFlow() {
    flowModal({
      title: 'Koniec dnia', kicker: esc(U.cap(U.fmtDateLong(U.today()))), ctx: { score: null, win: '', lesson: '', mitId: '', newTitle: '' },
      steps: [
        () => `<div class="flow-step"><h3>${icon('moon')}Jak oceniasz dzisiejszy dzień?</h3><p class="muted">Skala 1–10. Bez analizowania — pierwsza myśl.</p>
          <div class="score-picker">${Array.from({ length: 10 }, (_, i) => `<button type="button" class="score-btn" data-score="${i + 1}">${i + 1}</button>`).join('')}</div></div>`,
        (ctx) => `<div class="flow-step"><h3>${icon('sparkle')}Sukces dnia</h3><p class="muted">Jedna rzecz, która się dziś udała — choćby drobna.</p>
          <textarea class="input" rows="3" data-role="win" placeholder="np. Uczniowie świetnie pracowali w grupach">${esc(ctx.win)}</textarea>
          <div class="btn-row"><button type="button" class="btn btn-primary" data-role="win-next">Dalej ${icon('chevronRight')}</button></div></div>`,
        (ctx) => `<div class="flow-step"><h3>${icon('note')}Lekcja na jutro</h3><p class="muted">Co poprawisz jutro? Bez wymówek i bez biczowania się.</p>
          <textarea class="input" rows="3" data-role="lesson" placeholder="np. Przygotować materiały dzień wcześniej">${esc(ctx.lesson)}</textarea>
          <div class="btn-row"><button type="button" class="btn btn-primary" data-role="lesson-next">Dalej ${icon('chevronRight')}</button></div></div>`,
        (ctx) => {
          const tasks = openTasks().slice(0, 5);
          return `<div class="flow-step"><h3>${icon('crown')}Najważniejsze na jutro</h3><p class="muted">Zaplanowane wieczorem ma większą szansę na realizację.</p>
            ${tasks.length ? `<div class="flow-choices">${tasks.map((t) => `<button type="button" class="flow-choice ${ctx.mitId === t.id ? 'is-on' : ''}" data-mit="${esc(t.id)}" aria-pressed="${ctx.mitId === t.id}"><strong>${esc(t.title)}</strong><span>${Org.UI.dueChip(t)}</span></button>`).join('')}</div>` : ''}
            <label class="field mt-s"><span class="field-label">Albo nowe zadanie na jutro</span><input class="input" data-role="new-mit" maxlength="120" value="${esc(ctx.newTitle)}"></label>
            <div class="btn-row"><button type="button" class="btn btn-gold" data-role="finish">${icon('check')}Zapisz i zamknij dzień</button></div></div>`;
        }
      ],
      onClick: (e, ctx, api) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.score) { ctx.score = +b.dataset.score; setTimeout(api.next, 250); }
        if (b.dataset.role === 'win-next') { ctx.win = api.el.querySelector('[data-role=win]').value; api.next(); }
        if (b.dataset.role === 'lesson-next') { ctx.lesson = api.el.querySelector('[data-role=lesson]').value; api.next(); }
        if (b.dataset.mit) { ctx.newTitle = api.el.querySelector('[data-role=new-mit]').value; ctx.mitId = ctx.mitId === b.dataset.mit ? '' : b.dataset.mit; api.redraw(); }
        if (b.dataset.role === 'finish') {
          const title = api.el.querySelector('[data-role=new-mit]').value.trim();
          R.saveEvening({ score: ctx.score, win: ctx.win, lesson: ctx.lesson, mitId: ctx.mitId, newTitle: ctx.mitId ? '' : title });
          api.finish();
          UI.toast(`Dzień zamknięty${P.enabled() ? ' (+20 XP)' : ''}. Dobrego wieczoru.`);
        }
      },
      onSkip: () => R.skipFlow('evening')
    });
  }

  /* ---------- Przegląd tygodnia ---------- */
  function weeklyFlow() {
    const w = R.weekStats();
    const F = Org.Focus;
    flowModal({
      title: 'Przegląd tygodnia', size: 'md',
      steps: [() => `<div class="flow-step"><p class="muted">Pięć minut, by zobaczyć wzorce tygodnia i wybrać kierunek na kolejny.</p>
        <ul class="flow-summary">
          <li>${icon('week')}Tydzień: <strong>${esc(U.fmtDateShort(w.from))} – ${esc(U.fmtDate(w.to))}</strong></li>
          <li>${icon('check')}Ukończone zadania: <strong>${w.tasks}</strong></li>
          <li>${icon('timer')}Czas skupienia: <strong>${F.fmtMinutes(w.sec / 60)}</strong></li>
          <li>${icon('bolt')}Seria: <strong>${w.streak} ${U.plural(w.streak, 'dzień', 'dni', 'dni')}</strong></li>
          <li>${icon('trophy')}Najlepszy dzień: <strong>${w.best ? esc(U.cap(U.dayName(w.best))) : '—'}</strong></li>
          <li>${icon('alert')}Najsłabszy dzień: <strong>${w.worst ? esc(U.cap(U.dayName(w.worst))) : '—'}</strong></li>
        </ul>
        <label class="field"><span class="field-label">Co zadziałało w tym tygodniu?</span><textarea class="input" rows="2" data-role="worked" placeholder="np. Planowanie lekcji w niedzielę wieczorem"></textarea></label>
        <label class="field"><span class="field-label">Co warto zmienić?</span><textarea class="input" rows="2" data-role="change" placeholder="np. Mniej sprawdzania prac w nocy"></textarea></label>
        <label class="field"><span class="field-label">Główny cel na kolejny tydzień</span><input class="input" maxlength="120" data-role="focus" placeholder="np. Przygotować konkurs szkolny"></label>
        <div class="btn-row"><button type="button" class="btn btn-gold" data-role="finish">${icon('check')}Zapisz i zamknij tydzień${P.enabled() ? ' (+50 XP)' : ''}</button></div></div>`],
      onClick: (e, ctx, api) => {
        const b = e.target.closest('[data-role=finish]');
        if (!b) return;
        R.saveWeekly({ worked: api.el.querySelector('[data-role=worked]').value, change: api.el.querySelector('[data-role=change]').value, focus: api.el.querySelector('[data-role=focus]').value });
        api.finish();
        UI.toast('Tydzień zamknięty — powodzenia w kolejnym');
      },
      onSkip: () => R.skipFlow('weekly')
    });
  }

  /* ---------- „Nic mi się nie chce” ---------- */
  function rescueFlow() {
    const timers = [];
    const clearAll = () => { timers.splice(0).forEach((t) => { clearTimeout(t); clearInterval(t); }); };
    flowModal({
      title: 'Nic mi się nie chce', kicker: 'Pięć małych kroków', size: 'sm', ctx: {}, onClosed: clearAll,
      steps: [
        () => `<div class="flow-step center"><h3>${icon('water')}Wypij szklankę wody</h3><p class="muted">Pierwsza wygrana. Nie wymaga odwagi ani siły woli.</p><button type="button" class="btn btn-primary btn-lg" data-role="water">${icon('check')}Wypiłem</button></div>`,
        () => `<div class="flow-step center"><h3>${icon('wind')}Trzy spokojne oddechy</h3><p class="muted">Wdech 4 s, zatrzymanie 4 s, wydech 6 s. Trzy razy.</p>
          <div class="breath" data-role="breath"><span data-role="phase">Gotowy?</span></div>
          <button type="button" class="btn btn-primary" data-role="breathe">${icon('play')}Rozpocznij</button> <button type="button" class="btn btn-ghost" data-role="next">Pomiń</button></div>`,
        () => `<div class="flow-step center"><h3>${icon('sofa')}Dwie minuty porządku</h3><p class="muted">Uprzątnij biurko lub stół. Tylko dwie minuty.</p>
          <div class="big-number" data-role="tidy">02:00</div>
          <button type="button" class="btn btn-primary" data-role="tidy-start">${icon('play')}Start</button> <button type="button" class="btn btn-ghost" data-role="next">Pomiń</button></div>`,
        () => `<div class="flow-step center"><h3>${icon('timer')}Pięć minut działania</h3><p class="muted">Jesteś już rozgrzany. Pierwsze 5 minut jest najtrudniejsze.</p>
          <div class="btn-row center"><button type="button" class="btn btn-primary btn-lg" data-role="five">${icon('play')}Start 5 minut</button><button type="button" class="btn btn-ghost" data-role="next">Zakończ rytuał</button></div></div>`,
        () => `<div class="flow-step center"><h3>${icon('trophy')}Udało się ruszyć</h3><p class="muted">Najtrudniejszy moment masz za sobą. To, że tu jesteś, to już wygrana.</p>
          <button type="button" class="btn btn-gold btn-lg" data-role="finish">${icon('check')}Zaczynam${P.enabled() ? ' (+20 XP)' : ''}</button></div>`
      ],
      onStep: () => clearAll(),
      onClick: (e, ctx, a) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.role === 'water') { if (Org.Habits) Org.Habits.drinkOne(); b.textContent = 'Świetnie!'; timers.push(setTimeout(a.next, 500)); }
        if (b.dataset.role === 'next') a.next();
        if (b.dataset.role === 'breathe') {
          b.disabled = true;
          const circle = a.el.querySelector('[data-role=breath]'), label = a.el.querySelector('[data-role=phase]');
          const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
          let cycle = 0;
          const run = () => {
            if (cycle >= 3) { a.next(); return; }
            cycle++;
            circle.className = 'breath inhale'; label.textContent = `Wdech (${cycle}/3)`;
            timers.push(setTimeout(() => { circle.className = 'breath hold'; label.textContent = 'Zatrzymaj'; }, 4000));
            timers.push(setTimeout(() => { circle.className = 'breath exhale'; label.textContent = 'Wydech'; }, 8000));
            timers.push(setTimeout(run, 14000));
          };
          if (reduced) circle.classList.add('no-motion');
          run();
        }
        if (b.dataset.role === 'tidy-start') {
          b.disabled = true;
          let left = 120;
          const out = a.el.querySelector('[data-role=tidy]');
          const iv = setInterval(() => {
            left--;
            out.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
            if (left <= 0) { clearInterval(iv); out.textContent = 'Gotowe'; Org.Speech.ding(660, 0.3); timers.push(setTimeout(a.next, 800)); }
          }, 1000);
          timers.push(iv);
        }
        if (b.dataset.role === 'five') { Org.FocusView.startFocus({ minutes: 5 }); a.next(); }
        if (b.dataset.role === 'finish') { clearAll(); R.rescueDone(); a.finish(); UI.toast(`Brawo — ruszyłeś z miejsca${P.enabled() ? ' (+20 XP)' : ''}`); }
      }
    });
  }

  /* ---------- Pomiar energii (pływająca karta) ---------- */
  function energyPrompt(win) {
    if (document.querySelector('.energy-float')) return;
    const today = U.today();
    const el = document.createElement('div');
    el.className = 'energy-float';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', win.label);
    el.innerHTML = `<div class="ef-head"><strong>${icon('bolt')}${esc(win.label)}</strong><button type="button" class="icon-btn sm" data-ef="close" aria-label="Zamknij">${icon('x')}</button></div>
      <p class="muted small">Szybki pomiar — jedno kliknięcie. Po kilku tygodniach zobaczysz swoje wzorce.</p>
      <div class="ef-levels">${R.ENERGY_LEVELS.map((l) => `<button type="button" class="ef-btn" data-ef="${l.value}" title="${esc(l.label)}">${Org.moodFace(l.value)}<span>${esc(l.label)}</span></button>`).join('')}</div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ef]');
      if (!b) return;
      if (b.dataset.ef !== 'close') { R.logEnergy(win.id, +b.dataset.ef, today); UI.toast('Zapisano poziom energii', { timeout: 1800 }); }
      else R.markShown('energy', `${today}:${win.id}`);
      el.remove();
    });
  }

  /* ---------- Podsumowanie roku ---------- */
  function yearReview(year, manual) {
    const y = R.yearStats(year);
    const pick = (n, rules) => rules.find(([min]) => n >= min)[1];
    const slides = [
      { cls: 'bg-1', html: `<div class="yr-ico">${icon('sparkle')}</div><div class="yr-big">${y.year}</div><h2>Twój rok w Motywakcji</h2><p>Spójrzmy wstecz na to, co udało się zrobić.</p>` },
      { cls: 'bg-2', html: `<div class="yr-ico">${icon('calendar')}</div><div class="yr-big">${y.activeDays}</div><h2>${U.plural(y.activeDays, 'aktywny dzień', 'aktywne dni', 'aktywnych dni')}</h2><p>${pick(y.activeDays, [[200, 'Wyjątkowy rok pełen działania — ponad pół roku codziennej obecności.'], [100, 'Solidny rok — mniej więcej co trzeci dzień zrobiłeś coś dla siebie.'], [30, 'Pierwszy krok za tobą. Kolejny rok może być jeszcze lepszy.'], [0, 'Każdy gdzieś zaczyna. Najważniejsze, że tu jesteś.']])}</p>` },
      { cls: 'bg-3', html: `<div class="yr-ico">${icon('check')}</div><div class="yr-big">${y.tasksDone}</div><h2>${U.plural(y.tasksDone, 'ukończone zadanie', 'ukończone zadania', 'ukończonych zadań')}</h2><p>${pick(y.tasksDone, [[365, 'Średnio ponad zadanie dziennie. Mało kto utrzymuje takie tempo.'], [100, 'Setki małych zwycięstw składają się na duże zmiany.'], [10, 'Każde ukończone zadanie to inwestycja w przyszłego siebie.'], [0, 'Każda lista zaczyna się od pierwszego odhaczenia.']])}</p>` },
      { cls: 'bg-4', html: `<div class="yr-ico">${icon('timer')}</div><div class="yr-big">${y.focusHours} godz.</div><h2>w głębokim skupieniu</h2><p>${pick(y.focusHours, [[200, 'To około 25 pełnych dni pracy w rozpraszającym świecie.'], [50, 'To więcej skupionego czasu, niż ma większość ludzi.'], [10, 'Każda godzina skupienia to inwestycja, której nikt ci nie zabierze.'], [0, 'Pierwsze godziny skupienia są najtrudniejsze — fundament już jest.']])}</p>` },
      y.bestDay ? { cls: 'bg-5', html: `<div class="yr-ico">${icon('star')}</div><h2>Najlepszy dzień</h2><div class="yr-big small">${esc(+y.bestDay.slice(8))} ${esc(U.MONTHS_GEN[+y.bestDay.slice(5, 7) - 1])}</div><p>Dzień, do którego warto wracać w słabszej chwili.</p>` } : null,
      { cls: 'bg-6', html: `<div class="yr-ico">${icon('bolt')}</div><div class="yr-big">${y.longestStreak}</div><h2>najdłuższa seria dni z rzędu</h2><p>${pick(y.longestStreak, [[30, 'To już prawdziwy nawyk — zmiana, nie tylko liczby.'], [7, 'Tydzień to próg — przekroczony. Kolejny cel: 30 dni.'], [3, 'Każda seria zaczyna się od pierwszego dnia, a potem drugiego.'], [0, 'Konsekwencja jest ważniejsza niż intensywność.']])}</p>` },
      y.topHabits.length ? { cls: 'bg-7', html: `<div class="yr-ico">${icon('leaf')}</div><h2>Najczęstsze nawyki</h2><ul class="yr-list">${y.topHabits.map((x) => `<li>${icon(x.h.icon)}${esc(x.h.name)} <strong>${x.n}×</strong></li>`).join('')}</ul>` } : null,
      { cls: 'bg-2', html: `<div class="yr-ico">${icon('note')}</div><div class="yr-big">${y.journalCount}</div><h2>${U.plural(y.journalCount, 'wpis', 'wpisy', 'wpisów')} w dzienniku</h2><p>oraz ${y.sessions} ${U.plural(y.sessions, 'sesja', 'sesje', 'sesji')} skupienia. Po latach te zapiski pokażą, kim wtedy byłeś.</p>` },
      y.bestWin ? { cls: 'bg-3', html: `<div class="yr-ico">${icon('sparkle')}</div><h2>Najmocniejszy sukces roku</h2><blockquote>„${esc(y.bestWin)}”</blockquote><p class="muted-light">— z wieczornego podsumowania</p>` } : null,
      P.enabled() ? { cls: 'bg-4', html: `<div class="yr-ico">${icon('crown')}</div><div class="yr-big">Poziom ${y.level}</div><h2>${y.xp.toLocaleString('pl-PL')} XP</h2><p>Każdy punkt to dowód, że zrobiłeś coś dla siebie.</p>` } : null,
      { cls: 'bg-final', html: `<div class="yr-ico">${icon('sunrise')}</div><h2>Idź dalej</h2><p>Następny rok zbudujesz tak samo — dzień po dniu.</p><button type="button" class="btn btn-gold btn-lg" data-yr="close">${icon('check')}Zaczynam nowy rok</button>` }
    ].filter(Boolean);
    flowOpen = true;
    let i = 0, timer = 0;
    const ov = document.createElement('div');
    ov.className = 'year-review';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', `Podsumowanie roku ${y.year}`);
    document.body.appendChild(ov);
    document.body.classList.add('has-modal');
    const reduced = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function draw() {
      clearTimeout(timer);
      ov.innerHTML = `<div class="yr-bars">${slides.map((_, k) => `<span class="${k < i ? 'is-done' : ''}"><i class="${k === i ? 'is-active' : ''}"></i></span>`).join('')}</div>
        <button type="button" class="icon-btn yr-close" data-yr="close" aria-label="Zamknij podsumowanie">${icon('x')}</button>
        <div class="yr-slide ${slides[i].cls}" aria-live="polite">${slides[i].html}</div>
        <button type="button" class="icon-btn yr-nav prev" data-yr="prev" aria-label="Poprzedni slajd" ${i === 0 ? 'disabled' : ''}>${icon('chevronLeft')}</button>
        <button type="button" class="icon-btn yr-nav next" data-yr="next" aria-label="Następny slajd" ${i === slides.length - 1 ? 'disabled' : ''}>${icon('chevronRight')}</button>`;
      if (!reduced && i < slides.length - 1) timer = setTimeout(() => { i++; draw(); }, 5500);
      const f = ov.querySelector('.yr-slide .btn') || ov.querySelector('[data-yr=next]');
      if (f) f.focus({ preventScroll: true });
    }
    function close() {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey, true);
      ov.remove();
      if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('has-modal');
      flowOpen = false;
      if (!manual) R.markShown('yearReview', y.year);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); if (i < slides.length - 1) { i++; draw(); } }
      if (e.key === 'ArrowLeft') { e.preventDefault(); if (i > 0) { i--; draw(); } }
    }
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-yr]');
      if (!b) return;
      if (b.dataset.yr === 'close') close();
      if (b.dataset.yr === 'next' && i < slides.length - 1) { i++; draw(); }
      if (b.dataset.yr === 'prev' && i > 0) { i--; draw(); }
    });
    document.addEventListener('keydown', onKey, true);
    draw();
  }

  /* ---------- Awans, osiągnięcia, wyzwania ---------- */
  function levelUp(level) {
    if (document.querySelector('.levelup')) return;
    const el = document.createElement('div');
    el.className = 'levelup';
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="lu-card"><span class="lu-kicker">Nowy poziom</span><strong>${level}</strong><p>Jesteś coraz bliżej mistrzostwa.</p></div>`;
    document.body.appendChild(el);
    Org.Speech.fanfare();
    el.addEventListener('click', () => el.remove());
    setTimeout(() => el.remove(), 2800);
  }
  P.on('levelUp', (p) => setTimeout(() => levelUp(p.level), 300));
  P.on('achievement', (a) => setTimeout(() => UI.toast(`Nowe osiągnięcie: ${a.name} — ${a.desc} (+50 XP)`, { action: { label: 'Zobacz', fn: () => { location.hash = '#/growth?tab=achievements'; } } }), 500));
  P.on('challenge', (c) => setTimeout(() => UI.toast(c.status === 'done' ? `Wyzwanie ukończone: ${c.template.name} (+500 XP)` : `Wyzwanie „${c.template.name}” przerwane — brak wykonania ${U.fmtDate(U.addDays(U.today(), -1))}. Możesz zacząć od nowa.`, { type: c.status === 'done' ? 'ok' : 'info', timeout: 8000 }), 500));

  function freezePrompt(info) {
    flowOpen = true;
    UI.confirm({
      title: 'Uratować serię?',
      messageHtml: `Wczoraj (${esc(U.fmtDate(info.day))}) nie było aktywności, więc seria <strong>${info.streak} dni</strong> przepadnie.<br>Masz <strong>${info.tokens}</strong> ${U.plural(info.tokens, 'żeton', 'żetony', 'żetonów')} zamrożenia w tym miesiącu. Użyć jednego?`,
      confirmLabel: 'Użyj żetonu'
    }).then((ok) => {
      flowOpen = false;
      if (ok) { P.useFreeze(info.day); UI.toast('Seria uratowana'); } else P.declineFreeze(info.day);
      setTimeout(runQueue, 500);
    });
  }

  /* ---------- Kolejka ---------- */
  let suspended = false;
  const sessionSkip = new Set();
  function runQueue() {
    if (suspended || flowOpen || UI.topModal() || document.querySelector('.focus-overlay, .alarm-overlay, .year-review')) return;
    const freeze = P.freezeCheck();
    if (freeze && !sessionSkip.has('freeze:' + freeze.day)) { sessionSkip.add('freeze:' + freeze.day); freezePrompt(freeze); return; }
    const due = R.due();
    if (due.yearReview && !sessionSkip.has('year')) { sessionSkip.add('year'); yearReview(due.yearReview); return; }
    if (due.evening && !sessionSkip.has('evening')) { sessionSkip.add('evening'); eveningFlow(); return; }
    if (due.weekly && !sessionSkip.has('weekly')) { sessionSkip.add('weekly'); weeklyFlow(); return; }
    if (due.morning && !sessionSkip.has('morning')) { sessionSkip.add('morning'); morningFlow(); return; }
    if (due.energy && !sessionSkip.has('energy:' + due.energy.id)) { sessionSkip.add('energy:' + due.energy.id); energyPrompt(due.energy); }
  }

  /* ---------- Przypomnienia systemowe ---------- */
  const notified = new Set();
  function sysNotify(key, title, body) {
    const st = S.get().settings;
    if (notified.has(key) || !st.browserNotifications || !('Notification' in global) || Notification.permission !== 'granted') return;
    notified.add(key);
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: key }));
      else new Notification(title, { body, icon: 'icons/icon-192.png', tag: key });
    } catch (e) { /* brak wsparcia */ }
  }
  function remindersTick() {
    const st = S.get().settings;
    const now = U.nowWarsaw();
    if (st.waterReminders && Org.Habits) {
      const arr = Org.Habits.water(now.date);
      Org.Habits.WATER_SLOTS.forEach((s, i) => {
        if (!arr[i] && now.time >= s.time && now.time < U.addMinutesTime(s.time, 30)) sysNotify(`water-${now.date}-${i}`, `Woda: ${s.label}`, `Czas na szklankę wody (${s.time}).`);
      });
    }
    if (st.activityReminder && now.hour >= 9 && now.hour <= 21 && now.time.slice(3) === '00' && !P.streak().activeToday && !Org.Focus.isRunning()) {
      sysNotify(`activity-${now.date}-${now.hour}`, 'Jeszcze nic dziś?', 'Wykonaj choć jedno małe zadanie albo 5 minut skupienia.');
    }
  }
  U.addMinutesTime = U.addMinutesTime || ((t, n) => { const [h, m] = t.split(':').map(Number); const v = Math.min(23 * 60 + 59, h * 60 + m + n); return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; });

  function start(opts) {
    suspended = !!(opts && opts.suspended);
    setTimeout(runQueue, 1500);
    setInterval(() => { runQueue(); remindersTick(); }, 60000);
  }

  /* ---------- Akcje ---------- */
  actions['flow-morning'] = () => morningFlow();
  actions['flow-evening'] = () => eveningFlow();
  actions['flow-weekly'] = () => weeklyFlow();
  actions['flow-rescue'] = () => rescueFlow();
  actions['flow-year'] = () => { const t = U.today(); yearReview(t.slice(5, 7) === '01' ? +t.slice(0, 4) - 1 : +t.slice(0, 4), true); };
  actions['flow-energy'] = () => { const w = R.energyWindow(U.nowWarsaw().hour) || R.ENERGY_WINDOWS[0]; energyPrompt(w); };

  Org.Flows = { start, runQueue, morningFlow, eveningFlow, weeklyFlow, rescueFlow, energyPrompt, yearReview, levelUp, resume: () => { suspended = false; } };
})(typeof window !== 'undefined' ? window : globalThis);
