/* =========================================================================
   view-focus.js — widok „Skupienie”: timer sesji z przypisaniem zadania,
   pomodoro (5 / 25 / 50 min), tryb skupienia na pełnym ekranie,
   pigułka odliczania w górnym pasku, podsumowanie dnia i historia sesji.
   Wspólny „zegar” (ticker) aktualizuje tylko elementy z atrybutami data-focus-*.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, F = Org.Focus, UI = Org.UI, icon = Org.icon, esc = U.esc;
  const actions = Org.actions;

  /* ---------- Ticker ---------- */
  let tickHandle = null;
  function tick() {
    const running = F.running();
    const el = F.elapsed();
    const rem = F.remaining();
    document.querySelectorAll('[data-focus-clock]').forEach((n) => { n.textContent = F.fmtClock(el); });
    document.querySelectorAll('[data-focus-remaining]').forEach((n) => { n.textContent = rem === null ? F.fmtClock(el) : F.fmtShort(rem); n.classList.toggle('is-finished', rem === 0); });
    document.querySelectorAll('[data-focus-bar]').forEach((n) => {
      const pct = running && running.target ? Math.min(100, ((el - (running.targetFrom || 0)) / running.target) * 100) : 0;
      n.style.width = pct + '%';
    });
    const pill = document.getElementById('focus-pill');
    if (pill) {
      pill.hidden = !running;
      if (running) pill.querySelector('span').textContent = rem === null ? F.fmtShort(el) : F.fmtShort(rem);
    }
    if (running && running.target && rem === 0 && !running.celebrated) celebrate();
    if (!running && tickHandle) { clearInterval(tickHandle); tickHandle = null; }
  }
  function ensureTicker() {
    if (F.isRunning() && !tickHandle) tickHandle = setInterval(tick, 250);
    tick();
  }
  function celebrate() {
    const bonus = F.celebrate();
    if (!bonus) return;
    Org.Speech.fanfare();
    document.querySelectorAll('.pomodoro-card').forEach((c) => { c.classList.add('celebrate'); setTimeout(() => c.classList.remove('celebrate'), 1700); });
    UI.toast(`Brawo! ${bonus} min skupienia za tobą${Org.Progress.enabled() ? ` (+${bonus} XP)` : ''}. Kontynuuj albo zakończ sesję.`, {
      timeout: 12000, action: { label: 'Zakończ sesję', fn: () => stopWithToast() }
    });
    notify('Pomodoro zakończone', `Brawo! ${bonus} minut skupionej pracy.`);
  }
  function notify(title, body) {
    const st = S.get().settings;
    if (!st.browserNotifications || !('Notification' in global) || Notification.permission !== 'granted') return;
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: 'motywakcja/icons/icon-192.png', tag: 'organizer-focus' }));
      else new Notification(title, { body, icon: 'motywakcja/icons/icon-192.png' });
    } catch (e) { /* brak wsparcia */ }
  }

  function startFocus(opts) {
    const r = F.start(opts || {});
    ensureTicker();
    UI.toast(opts && opts.minutes ? `Start: ${opts.minutes} min skupienia${r.taskTitle ? ` — ${r.taskTitle}` : ''}. Zacząłeś, to już sukces.` : 'Sesja skupienia rozpoczęta', { type: 'info' });
  }
  function stopWithToast() {
    const s = F.stop();
    tick();
    closeOverlay();
    if (s) UI.toast(`Zapisano sesję ${F.fmtClock(s.duration)}${Org.Progress.enabled() && s.duration >= 60 ? ` (+${Math.floor(s.duration / 60)} XP)` : ''}`);
    else UI.toast('Sesja była zbyt krótka, by ją zapisać', { type: 'info' });
  }

  /* ---------- Tryb skupienia (pełny ekran) ---------- */
  function openOverlay() {
    if (!F.isRunning()) { UI.toast('Tryb skupienia wymaga aktywnej sesji — wybierz czas, aby zacząć', { type: 'info' }); location.hash = '#/focus'; return; }
    closeOverlay();
    const r = F.running();
    const ov = document.createElement('div');
    ov.className = 'focus-overlay';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Tryb skupienia');
    ov.innerHTML = `
      <p class="fo-kicker">Tryb skupienia · wszystko inne może poczekać</p>
      <div class="fo-clock" data-focus-remaining>${F.fmtClock(F.elapsed())}</div>
      <div class="fo-bar"><span data-focus-bar></span></div>
      <p class="fo-task">${esc(r.taskTitle || 'Głęboka praca')}</p>
      <p class="fo-sub">Łącznie w sesji: <span data-focus-clock></span></p>
      <div class="fo-actions"><button type="button" class="btn btn-soft" data-fo="minimize">${icon('chevronDown')}Zminimalizuj</button><button type="button" class="btn btn-gold" data-fo="stop">${icon('stop')}Zakończ sesję</button></div>`;
    document.body.appendChild(ov);
    document.body.classList.add('has-modal');
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fo]');
      if (!b) return;
      if (b.dataset.fo === 'stop') stopWithToast(); else closeOverlay();
    });
    ov.querySelector('[data-fo=minimize]').focus();
    try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); } catch (e) { /* ignoruj */ }
    tick();
  }
  function closeOverlay() {
    const ov = document.querySelector('.focus-overlay');
    if (!ov) return false;
    ov.remove();
    if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('has-modal');
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* ignoruj */ }
    return true;
  }

  /* ---------- Karta pomodoro (pulpit i widok) ---------- */
  function pomodoroCard() {
    const r = F.running();
    if (r && r.target) {
      return `<section class="card pomodoro-card is-active">
        <h2 class="card-title">${icon('timer')}Skupienie <span class="muted small">cel: ${Math.round(r.target / 60)} min</span></h2>
        <div class="pomo-count" data-focus-remaining>${F.fmtShort(F.remaining())}</div>
        <div class="progress"><span data-focus-bar></span></div>
        <p class="muted small pomo-task">${esc(r.taskTitle || 'Sesja ogólna')}</p>
        <div class="btn-row"><button type="button" class="btn btn-soft sm" data-action="focus-overlay">${icon('maximize')}Tryb skupienia</button><button type="button" class="btn btn-ghost sm" data-action="focus-stop">${icon('stop')}Zakończ</button></div>
      </section>`;
    }
    if (r) {
      return `<section class="card pomodoro-card is-active">
        <h2 class="card-title">${icon('timer')}Sesja trwa</h2>
        <div class="pomo-count" data-focus-clock>${F.fmtClock(F.elapsed())}</div>
        <p class="muted small pomo-task">${esc(r.taskTitle || 'Sesja ogólna')}</p>
        <div class="btn-row"><button type="button" class="btn btn-soft sm" data-action="focus-overlay">${icon('maximize')}Tryb skupienia</button><button type="button" class="btn btn-ghost sm" data-action="focus-stop">${icon('stop')}Zakończ</button></div>
      </section>`;
    }
    return `<section class="card pomodoro-card">
      <h2 class="card-title">${icon('timer')}Pomodoro — bez wymówek</h2>
      <button type="button" class="pomo-hero" data-action="focus-start" data-minutes="5"><strong>5</strong><span>minut</span><em>${icon('play')}Zacznij teraz</em></button>
      <div class="pomo-alt">
        <button type="button" class="btn btn-soft" data-action="focus-start" data-minutes="25"><strong>25 min</strong>Pomodoro</button>
        <button type="button" class="btn btn-soft" data-action="focus-start" data-minutes="50"><strong>50 min</strong>Głęboka praca</button>
      </div>
      <p class="muted small">Po pierwszych 5 minutach zwykle łatwiej jest kontynuować.</p>
    </section>`;
  }

  /* ---------- Widok ---------- */
  function render(main) {
    const state = S.get();
    const today = U.today();
    const r = F.running();
    const sum = F.summary(today);
    const tasks = F.running() ? [] : Org.Filters.sort(state.tasks.filter((t) => Org.Filters.isOpen(t) && !t.archived), 'due').slice(0, 80);
    const history = state.focus.sessions.slice(0, 20);
    const beat = Org.Rituals.beatYesterday(today);
    main.innerHTML = `
      <section class="view view-focus">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('timer')} Rozwój i rytm</div><h1 class="view-title">Skupienie</h1><p class="view-sub">Mierz czas pracy nad lekcjami, sprawdzaniem prac i projektami. Czas liczy się także po odświeżeniu strony.</p></div>
        </header>
        <div class="dash-grid focus-grid">
          <section class="card span-2 timer-card ${r ? 'is-running' : ''}">
            <div class="timer-display" data-focus-clock aria-live="off">${F.fmtClock(F.elapsed())}</div>
            ${r ? `
              ${r.target ? `<p class="timer-target">Cel pomodoro: <strong data-focus-remaining>${F.fmtShort(F.remaining())}</strong> do końca</p><div class="progress timer-progress"><span data-focus-bar></span></div>` : ''}
              <p class="timer-task">${icon('target')}${esc(r.taskTitle || 'Sesja ogólna')}</p>
              <div class="btn-row center">
                <button type="button" class="btn btn-gold btn-lg" data-action="focus-stop">${icon('stop')}Zakończ i zapisz</button>
                <button type="button" class="btn btn-soft btn-lg" data-action="focus-overlay">${icon('maximize')}Tryb skupienia</button>
              </div>
              <p class="muted small center">Trwa sesja. Skup się na jednej rzeczy.</p>`
      : `
              <label class="field timer-select"><span class="field-label">Nad czym pracujesz?</span>
                <select class="input" data-role="focus-task"><option value="">— sesja ogólna —</option>${tasks.map((t) => `<option value="${esc(t.id)}">${esc(t.title.slice(0, 90))}</option>`).join('')}</select></label>
              <div class="btn-row center">
                <button type="button" class="btn btn-primary btn-lg" data-role="start-open">${icon('play')}Start (bez limitu)</button>
                <button type="button" class="btn btn-soft btn-lg" data-role="start-min" data-minutes="5">5 min</button>
                <button type="button" class="btn btn-soft btn-lg" data-role="start-min" data-minutes="25">25 min</button>
                <button type="button" class="btn btn-soft btn-lg" data-role="start-min" data-minutes="50">50 min</button>
              </div>
              <p class="muted small center">XP: 1 punkt za każdą minutę sesji oraz bonus za ukończone pomodoro.</p>`}
          </section>
          <section class="card">
            <h2 class="card-title">${icon('chart')}Dzisiaj łącznie</h2>
            <dl class="stat-list">
              <div><dt>Łączny czas</dt><dd>${F.fmtClock(sum.total)}</dd></div>
              <div><dt>Sesje</dt><dd>${sum.count}</dd></div>
              <div><dt>Średnia sesja</dt><dd>${sum.count ? F.fmtClock(sum.avg) : '—'}</dd></div>
              <div><dt>Najdłuższa</dt><dd>${sum.count ? F.fmtClock(sum.longest) : '—'}</dd></div>
            </dl>
          </section>
          ${beatCard(beat)}
          <section class="card span-2">
            <h2 class="card-title">${icon('agenda')}Historia sesji</h2>
            ${history.length ? `<ul class="session-list">${history.map((s) => `<li><div><strong>${esc(s.taskTitle)}</strong><span class="muted small">${esc(U.fmtDateTime(s.start))}${s.target ? ` · pomodoro ${Math.round(s.target / 60)} min` : ''}</span></div><span class="session-dur">${F.fmtClock(s.duration)}</span><button type="button" class="icon-btn sm" data-remove-session="${esc(s.id)}" aria-label="Usuń sesję z historii">${icon('x')}</button></li>`).join('')}</ul>`
      : '<p class="muted">Jeszcze żadnej sesji. Wybierz zadanie i kliknij Start.</p>'}
          </section>
        </div>
      </section>`;
    const root = main.querySelector('.view-focus');
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const taskId = root.querySelector('[data-role=focus-task]') ? root.querySelector('[data-role=focus-task]').value : '';
      if (b.dataset.role === 'start-open') startFocus({ taskId });
      if (b.dataset.role === 'start-min') startFocus({ taskId, minutes: +b.dataset.minutes });
      if (b.dataset.removeSession) {
        const ok = await UI.confirm({ title: 'Usunąć sesję z historii?', message: 'Czas tej sesji zniknie ze statystyk. Przyznane punkty XP pozostaną.', confirmLabel: 'Usuń', danger: true });
        if (ok) { F.removeSession(b.dataset.removeSession); UI.toast('Usunięto sesję'); }
      }
    });
    ensureTicker();
  }
  function beatCard(beat) {
    return `<section class="card beat-card">
      <h2 class="card-title">${icon('trophy')}Pokonaj siebie</h2>
      <div class="beat-cols">
        <div><span class="mini-label">Wczoraj</span><strong>${beat.fmt(beat.yesterday)}</strong></div>
        <span class="beat-vs">vs</span>
        <div class="${beat.winning ? 'is-winning' : ''}"><span class="mini-label">Dziś</span><strong>${beat.fmt(beat.today)}</strong></div>
      </div>
      <p class="muted small">${esc(beat.message)}</p>
    </section>`;
  }

  /* ---------- Akcje globalne ---------- */
  actions['focus-start'] = (el) => startFocus({ minutes: el.dataset.minutes ? +el.dataset.minutes : 0, taskId: el.dataset.id || '' });
  actions['focus-stop'] = async () => {
    const r = F.running();
    if (r && r.target && !r.celebrated) {
      const ok = await UI.confirm({ title: 'Zakończyć sesję?', message: 'Cel pomodoro nie został jeszcze osiągnięty. Czas zostanie zapisany.', confirmLabel: 'Zakończ sesję' });
      if (!ok) return;
    }
    stopWithToast();
  };
  actions['focus-overlay'] = openOverlay;
  actions['focus-task'] = (el) => startFocus({ taskId: el.dataset.id, minutes: 25 });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.querySelector('.focus-overlay')) { e.stopPropagation(); closeOverlay(); } }, true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });

  Org.FocusView = { render, pomodoroCard, beatCard, ensureTicker, openOverlay, closeOverlay, startFocus, stopWithToast, tick };
})(typeof window !== 'undefined' ? window : globalThis);
