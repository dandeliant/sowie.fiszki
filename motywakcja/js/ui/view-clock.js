/* =========================================================================
   view-clock.js — mówiący zegar, minutnik z głosem, alarmy z własnymi
   frazami oraz zapowiedzi lekcji z planu (np. „za 5 minut koniec lekcji”).
   Silnik (alarmy, zapowiedzi) działa w tle, gdy organizer jest otwarty.
   Dane zegara i alarmy są częścią kopii zapasowej.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, SP = Org.Speech, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const { CLOCK_LANGS, INTERVALS, normalizeAlarm } = Org.Alarms;
  const PRESETS = [1, 3, 5, 10, 15, 25, 30, 45, 60];

  const C = () => S.get().clock;
  const saveClock = (patch) => { Object.assign(C(), patch); S.commit('clock'); };

  /* ---------- Silnik: zapowiedzi, alarmy, lekcje ---------- */
  let lastMinute = U.nowWarsaw().time; // bez odpalania w minucie załadowania strony
  let activeAlarm = null;
  function engineTick() {
    const now = U.nowWarsaw();
    if (now.time === lastMinute) return;
    lastMinute = now.time;
    const c = C();
    const [h, m] = now.time.split(':').map(Number);
    // Alarm (pierwszy pasujący)
    const alarm = Org.Alarms.dueAlarm(now);
    if (alarm) { fireAlarm(alarm); return; }
    // Zapowiedzi z planu lekcji
    const lessonMsg = lessonAnnouncement(now);
    if (lessonMsg) { speakClock(lessonMsg, 'pl', 'lesson'); return; }
    // Okresowa zapowiedź godziny
    if (c.interval > 0 && m % c.interval === 0 && !SP.isBusy()) speakClock(SP.timePhrase(c.language, h, m, c.hourMode), c.language, 'clock');
    if (document.querySelector('.view-clock')) renderClockInfo();
  }
  const lessonAnnouncement = (now) => Org.Alarms.lessonAnnouncement(now);
  function speakClock(text, lang, owner) {
    if (SP.isBusy() && owner === 'clock') return;
    SP.speak(text, { lang, owner, label: text });
  }
  function fireAlarm(alarm) {
    activeAlarm = alarm;
    SP.ding(880, 0.3);
    setTimeout(() => SP.ding(660, 0.5), 350);
    setTimeout(() => SP.speak(alarm.text, { lang: alarm.language, owner: 'alarm', label: alarm.text }), 900);
    try { if (navigator.vibrate) navigator.vibrate([400, 100, 400, 100, 800]); } catch (e) { /* ignoruj */ }
    const st = S.get().settings;
    if (st.browserNotifications && 'Notification' in global && Notification.permission === 'granted') {
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then((reg) => reg.showNotification(`Alarm ${alarm.time}`, { body: alarm.text, icon: 'motywakcja/icons/icon-192.png', tag: 'organizer-alarm-' + alarm.id, requireInteraction: true, renotify: true }));
        else new Notification(`Alarm ${alarm.time}`, { body: alarm.text, icon: 'motywakcja/icons/icon-192.png', tag: 'organizer-alarm-' + alarm.id });
      } catch (e) { /* brak wsparcia */ }
    }
    let ov = document.querySelector('.alarm-overlay');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.className = 'alarm-overlay';
    ov.setAttribute('role', 'alertdialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Alarm');
    ov.innerHTML = `<div class="ao-time">${esc(alarm.time)}</div><p class="ao-text">${esc(alarm.text)}</p>
      <div class="btn-row center"><button type="button" class="btn btn-soft btn-lg" data-ao="repeat">${icon('volume')}Odsłuchaj ponownie</button><button type="button" class="btn btn-gold btn-lg" data-ao="dismiss">${icon('x')}Wyłącz alarm</button></div>`;
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ao]');
      if (!b) return;
      if (b.dataset.ao === 'repeat') SP.speak(alarm.text, { lang: alarm.language, owner: 'alarm', label: alarm.text });
      else dismissAlarm();
    });
    ov.querySelector('[data-ao=dismiss]').focus();
  }
  function dismissAlarm() {
    const ov = document.querySelector('.alarm-overlay');
    if (ov) ov.remove();
    SP.stop();
    try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) { /* ignoruj */ }
    if (activeAlarm && navigator.serviceWorker && navigator.serviceWorker.ready) {
      const id = activeAlarm.id;
      navigator.serviceWorker.getRegistration().then((reg) => { if (reg && reg.getNotifications) reg.getNotifications({ tag: 'organizer-alarm-' + id }).then((ns) => ns.forEach((n) => n.close())); }).catch(() => {});
    }
    activeAlarm = null;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && activeAlarm && document.querySelector('.alarm-overlay')) setTimeout(() => SP.speak(activeAlarm.text, { lang: activeAlarm.language, owner: 'alarm', label: activeAlarm.text }), 500);
    if (document.visibilityState === 'visible' && wakeWanted && !wakeLock) requestWake();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.querySelector('.alarm-overlay')) { e.stopPropagation(); dismissAlarm(); } }, true);

  /* ---------- Blokada wygaszania ekranu ---------- */
  let wakeLock = null, wakeWanted = false;
  async function requestWake() {
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; if (wakeWanted && document.visibilityState === 'visible') requestWake(); refreshWakeBtn(); });
    } catch (e) { wakeLock = null; wakeWanted = false; UI.toast('Nie udało się zablokować wygaszania ekranu', { type: 'warn' }); }
    refreshWakeBtn();
  }
  function refreshWakeBtn() {
    const b = document.querySelector('[data-role=wake]');
    if (b) { b.setAttribute('aria-pressed', !!wakeLock); b.classList.toggle('is-on', !!wakeLock); b.lastChild.textContent = wakeLock ? 'Ekran nie zgaśnie' : 'Nie wygaszaj ekranu'; }
  }

  /* ---------- Minutnik ---------- */
  const timer = { state: 'idle', total: 300, rem: 300, endAt: 0, last: -1, raf: 0 };
  function timerSet(minutes) {
    clearTimeout(timer.raf);
    Object.assign(timer, { state: 'idle', total: minutes * 60, rem: minutes * 60, endAt: 0, last: -1 });
    drawTimer();
  }
  function timerLoop() {
    if (timer.state !== 'running') return;
    const rem = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
    if (rem !== timer.last) {
      timer.last = rem;
      timer.rem = rem;
      const lang = C().language;
      const txt = SP.timerText(lang);
      if (rem === 0) {
        timer.state = 'done';
        SP.ding(880, 0.4);
        setTimeout(() => SP.ding(660, 0.6), 300);
        setTimeout(() => SP.speak(txt.done, { lang, owner: 'timer', label: txt.done }), 900);
      } else if (rem % 60 === 0 && rem <= timer.total - 60) SP.speak(txt.minutes(rem / 60), { lang, owner: 'timer', label: 'Minutnik' });
      else if (rem === 30 || rem === 10) { SP.speak(txt.seconds(rem), { lang, owner: 'timer', label: 'Minutnik' }); if (rem === 10) SP.ding(660, 0.15); }
      else if (rem <= 5) SP.ding(660, 0.1);
      drawTimer();
    }
    if (timer.state === 'running') timer.raf = setTimeout(timerLoop, 200); // działa także w karcie w tle
  }
  function timerStart() {
    if (timer.state === 'done') timerSet(Math.round(timer.total / 60));
    timer.state = 'running';
    timer.endAt = Date.now() + timer.rem * 1000;
    timer.last = -1;
    timerLoop();
    drawTimer();
  }
  function timerPause() { timer.state = 'paused'; clearTimeout(timer.raf); drawTimer(); }
  function drawTimer() {
    const root = document.querySelector('.clock-timer');
    if (!root) return;
    const labels = { idle: 'Gotowy do startu', running: 'Odliczanie…', paused: 'Wstrzymane', done: 'Koniec czasu!' };
    root.querySelector('[data-role=t-display]').textContent = `${String(Math.floor(timer.rem / 60)).padStart(2, '0')}:${String(timer.rem % 60).padStart(2, '0')}`;
    root.querySelector('[data-role=t-state]').textContent = labels[timer.state];
    root.querySelector('[data-role=t-bar]').style.width = `${((timer.total - timer.rem) / timer.total) * 100}%`;
    root.classList.toggle('is-running', timer.state === 'running');
    root.classList.toggle('is-done', timer.state === 'done');
    const btn = root.querySelector('[data-role=t-start]');
    btn.innerHTML = timer.state === 'running' ? `${icon('pause')}Pauza` : timer.state === 'paused' ? `${icon('play')}Wznów` : `${icon('play')}Start`;
  }

  /* ---------- Widok ---------- */
  let tab = 'clock';
  let rafClock = 0;
  function render(main, params, query) {
    tab = ['clock', 'timer', 'alarms', 'lessons'].includes(query && query.tab) ? query.tab : 'clock';
    const c = C();
    const activeAlarms = c.alarms.filter((a) => a.enabled).length;
    main.innerHTML = `
      <section class="view view-clock">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('clock')} Rozwój i rytm</div><h1 class="view-title">Zegar i minutnik</h1><p class="view-sub">Zegar mówiący w 5 językach, minutnik na lekcję, alarmy z własnymi frazami i zapowiedzi z planu lekcji.</p></div>
          <div class="head-actions"><div class="seg" role="radiogroup" aria-label="Język zegara">${CLOCK_LANGS.map((l) => `<button type="button" class="seg-btn" data-lang="${l}" aria-pressed="${c.language === l}">${SP.LANGS.find((x) => x.id === l).short}</button>`).join('')}</div></div>
        </header>
        <nav class="tabs" aria-label="Sekcje">${[['clock', 'Zegar', 'clock'], ['timer', 'Minutnik', 'timer'], ['alarms', `Alarmy (${activeAlarms})`, 'alarm'], ['lessons', 'Zapowiedzi lekcji', 'school']].map(([id, label, ic]) => `<a class="tab ${tab === id ? 'is-active' : ''}" href="#/clock?tab=${id}" ${tab === id ? 'aria-current="page"' : ''}>${icon(ic)}${label}</a>`).join('')}</nav>
        ${SP.isSupported() ? '' : `<div class="notice notice-warn">${icon('alert')}<div>Ta przeglądarka nie obsługuje syntezy mowy — zegar i minutnik będą działać bez głosu.</div></div>`}
        <div data-role="body">${tab === 'clock' ? clockHtml() : tab === 'timer' ? timerHtml() : tab === 'alarms' ? alarmsHtml() : lessonsHtml()}</div>
      </section>`;
    bind(main.querySelector('.view-clock'));
    cancelAnimationFrame(rafClock);
    if (tab === 'clock') { renderClockInfo(); animateClock(); }
    if (tab === 'timer') drawTimer();
  }
  function clockHtml() {
    const c = C();
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const a = (i * 6 * Math.PI) / 180;
      const r2 = i % 5 === 0 ? 84 : 90;
      ticks += `<line x1="${100 + 95 * Math.sin(a)}" y1="${100 - 95 * Math.cos(a)}" x2="${100 + r2 * Math.sin(a)}" y2="${100 - r2 * Math.cos(a)}" class="${i % 5 === 0 ? 'tick-h' : 'tick-m'}"/>`;
    }
    const nums = [[12, 0], [3, 90], [6, 180], [9, 270]].map(([n, deg]) => { const a = (deg * Math.PI) / 180; return `<text x="${100 + 70 * Math.sin(a)}" y="${100 - 70 * Math.cos(a) + 6}" text-anchor="middle">${n}</text>`; }).join('');
    return `<div class="dash-grid two">
      <section class="card clock-card">
        <svg class="analog" viewBox="0 0 200 200" role="img" aria-label="Zegar analogowy"><circle cx="100" cy="100" r="98" class="face"/>${ticks}${nums}
          <line x1="100" y1="100" x2="100" y2="52" class="hand-h" data-hand="h"/><line x1="100" y1="100" x2="100" y2="30" class="hand-m" data-hand="m"/><line x1="100" y1="112" x2="100" y2="22" class="hand-s" data-hand="s"/><circle cx="100" cy="100" r="4" class="pin"/></svg>
        <div class="digital"><span data-role="digital">--:--</span><small data-role="ampm"></small></div>
        <div class="progress sec-bar"><span data-role="sec"></span></div>
      </section>
      <section class="card">
        <h2 class="card-title">${icon('volume')}Jak to powiedzieć</h2>
        <p class="phrase" data-role="phrase" lang="${esc(SP.bcpOf(c.language))}"></p>
        <div class="btn-row"><button type="button" class="btn btn-primary" data-role="speak-now">${icon('volume')}Powtórz teraz</button>
          ${'wakeLock' in navigator ? `<button type="button" class="btn btn-soft ${wakeLock ? 'is-on' : ''}" data-role="wake" aria-pressed="${!!wakeLock}">${icon('sun')}<span>${wakeLock ? 'Ekran nie zgaśnie' : 'Nie wygaszaj ekranu'}</span></button>` : ''}</div>
        <div class="grid-2 mt-s">
          <div class="field"><span class="field-label" id="hm-lbl">Format godziny</span><div class="seg" role="radiogroup" aria-labelledby="hm-lbl">${['24', '12'].map((x) => `<button type="button" class="seg-btn" data-hourmode="${x}" aria-pressed="${c.hourMode === x}">${x}-godzinny</button>`).join('')}</div></div>
          <label class="field"><span class="field-label">Zapowiedź głosowa</span><select class="input" data-role="interval">${UI.options(INTERVALS.map((i) => ({ id: String(i.id), label: i.label })), String(c.interval))}</select></label>
        </div>
        <p class="muted small" data-role="next-info"></p>
        <p class="muted small">W trybie 12-godzinnym po polsku mówimy „godzina siódma”, w 24-godzinnym „godzina dziewiętnasta”. Po angielsku zegar używa brytyjskiej formy „quarter past / half past”.</p>
      </section>
    </div>`;
  }
  function renderClockInfo() {
    const root = document.querySelector('.view-clock');
    if (!root || tab !== 'clock') return;
    const c = C();
    const now = U.nowWarsaw();
    const [h, m] = now.time.split(':').map(Number);
    const phrase = SP.timePhrase(c.language, h, m, c.hourMode);
    const p = root.querySelector('[data-role=phrase]');
    if (p && p.dataset.value !== phrase) { p.dataset.value = phrase; p.innerHTML = phrase.split(' ').map((w) => `<span class="w">${esc(w)}</span>`).join(' '); }
    const info = root.querySelector('[data-role=next-info]');
    if (info) {
      if (!c.interval) info.textContent = 'Automatyczna zapowiedź jest wyłączona.';
      else {
        const rem = m % c.interval;
        const minsTo = rem === 0 ? c.interval : c.interval - rem;
        const target = (h * 60 + m + minsTo) % 1440;
        info.textContent = `Następna zapowiedź o ${String(Math.floor(target / 60)).padStart(2, '0')}:${String(target % 60).padStart(2, '0')} (za ${minsTo} min).`;
      }
    }
  }
  function animateClock() {
    const root = document.querySelector('.view-clock .analog');
    if (!root) return;
    const d = new Date();
    const wz = U.nowWarsaw(d);
    const [h, m] = wz.time.split(':').map(Number);
    const s = d.getSeconds() + d.getMilliseconds() / 1000;
    root.querySelector('[data-hand=h]').setAttribute('transform', `rotate(${((h % 12) + m / 60) * 30} 100 100)`);
    root.querySelector('[data-hand=m]').setAttribute('transform', `rotate(${(m + s / 60) * 6} 100 100)`);
    root.querySelector('[data-hand=s]').setAttribute('transform', `rotate(${s * 6} 100 100)`);
    const c = C();
    const dig = document.querySelector('[data-role=digital]');
    if (dig) {
      const hh = c.hourMode === '12' ? ((h % 12) || 12) : h;
      dig.textContent = `${String(hh).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      document.querySelector('[data-role=ampm]').textContent = c.hourMode === '12' ? (h < 12 ? 'AM' : 'PM') : '';
      document.querySelector('[data-role=sec]').style.width = `${(s / 60) * 100}%`;
    }
    if (Math.floor(s) === 0) renderClockInfo();
    rafClock = requestAnimationFrame(animateClock);
  }
  function timerHtml() {
    const c = C();
    return `<section class="card clock-timer">
      <div class="t-display" data-role="t-display">05:00</div>
      <p class="t-state" data-role="t-state">Gotowy do startu</p>
      <div class="progress"><span data-role="t-bar"></span></div>
      <div class="btn-row center mt-s"><button type="button" class="btn btn-primary btn-lg" data-role="t-start">${icon('play')}Start</button><button type="button" class="btn btn-soft btn-lg" data-role="t-reset">${icon('restore')}Reset</button></div>
      <div class="chips center mt-s">${PRESETS.map((p) => `<button type="button" class="chip ${Math.round(timer.total / 60) === p ? 'is-on' : ''}" data-preset="${p}">${p} min</button>`).join('')}</div>
      <label class="inline-row center mt-s"><span class="field-label">Lub ustaw</span><input class="input input-sm" type="number" min="1" max="180" data-role="t-custom" value="${c.timerMinutes}" aria-label="Liczba minut"><span class="muted">minut</span></label>
      <p class="muted small center">Minutnik powie w wybranym języku, ile zostało (co minutę, 30 i 10 sekund), i zasygnalizuje koniec. Idealny na kartkówkę, pracę w grupach lub przerwę. Nie koliduje z sesją skupienia.</p>
    </section>`;
  }
  function alarmsHtml() {
    const c = C();
    return `<section class="card">
      <h2 class="card-title">${icon('alarm')}Twoje alarmy <span class="muted small">${c.alarms.filter((a) => a.enabled).length} z ${c.alarms.length} aktywnych</span><button type="button" class="btn btn-primary sm card-link" data-role="add-alarm">${icon('plus')}Dodaj alarm</button></h2>
      ${c.alarms.length ? `<ul class="alarm-list">${c.alarms.map((a) => `<li class="${a.enabled ? '' : 'is-off'}">
        <span class="al-time">${esc(a.time)}</span>
        <div class="al-main"><strong>${esc(a.text)}</strong><div class="task-meta"><span class="badge">${SP.LANGS.find((l) => l.id === a.language).short}</span>${a.days.every(Boolean) ? '<span class="badge">codziennie</span>' : U.DAY_SHORT.map((d, i) => (a.days[i] ? `<span class="badge">${d}</span>` : '')).join('')}</div></div>
        <label class="switch"><input type="checkbox" data-alarm-toggle="${esc(a.id)}" ${a.enabled ? 'checked' : ''}><span class="switch-track" aria-hidden="true"></span><span class="sr-only">Alarm aktywny</span></label>
        <button type="button" class="icon-btn sm" data-alarm-test="${esc(a.id)}" aria-label="Odsłuchaj frazę">${icon('volume')}</button>
        <button type="button" class="icon-btn sm" data-alarm-edit="${esc(a.id)}" aria-label="Edytuj alarm">${icon('edit')}</button>
        <button type="button" class="icon-btn sm" data-alarm-delete="${esc(a.id)}" aria-label="Usuń alarm">${icon('trash')}</button></li>`).join('')}</ul>`
      : UI.emptyState('alarm', 'Brak alarmów', 'Dodaj alarm — o wybranej godzinie zegar wypowie twoją frazę, np. „Za 10 minut dyżur na korytarzu”.')}
      <p class="muted small">Alarmy działają, gdy Motywakcja jest otwarta (także zainstalowana jako aplikacja). Przeglądarka nie uruchomi ich po zamknięciu karty.</p>
    </section>`;
  }
  function lessonsHtml() {
    const c = C();
    const today = S.lessonsOn(U.today());
    return `<section class="card">
      <h2 class="card-title">${icon('school')}Zapowiedzi z planu lekcji</h2>
      <p class="muted">Motywakcja może głosowo przypominać o końcu lub początku lekcji na podstawie planu tygodniowego (Szkoła → Plan tygodniowy).</p>
      <div class="grid-2">
        <label class="field"><span class="field-label">Przypomnienie przed końcem lekcji</span><select class="input" data-role="lesson-warn">${[0, 1, 2, 3, 5, 10].map((n) => `<option value="${n}" ${c.lessonWarn === n ? 'selected' : ''}>${n ? `${n} ${SP.plForm(n, ['minuta', 'minuty', 'minut'])} przed końcem` : 'Wyłączone'}</option>`).join('')}</select></label>
        <label class="filter-check field-check"><input type="checkbox" data-role="lesson-start" ${c.lessonStart ? 'checked' : ''}><span>${icon('volume')}Zapowiadaj początek lekcji</span></label>
      </div>
      <button type="button" class="btn btn-soft sm" data-role="lesson-test">${icon('volume')}Odsłuchaj przykład</button>
      <h3 class="mini-title">Dzisiejsze lekcje</h3>
      ${today.length ? `<ul class="simple-list">${today.map((l) => `<li><span>${esc(l.start)}–${esc(l.end)} · ${esc(S.className(l.classId) ? 'klasa ' + S.className(l.classId) : l.subject)}</span><span class="muted small">${c.lessonWarn ? `zapowiedź o ${(() => { const [a, b] = l.end.split(':').map(Number); const t = a * 60 + b - c.lessonWarn; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; })()}` : ''}</span></li>`).join('')}</ul>` : `<p class="muted">Dziś nie ma lekcji w planie. <a href="#/school?tab=plan">Uzupełnij plan tygodniowy</a>.</p>`}
    </section>`;
  }

  function bind(root) {
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const c = C();
      if (b.dataset.lang) saveClock({ language: b.dataset.lang });
      if (b.dataset.hourmode) saveClock({ hourMode: b.dataset.hourmode });
      if (b.dataset.role === 'speak-now') {
        const now = U.nowWarsaw();
        const [h, m] = now.time.split(':').map(Number);
        const phrase = SP.timePhrase(c.language, h, m, c.hourMode);
        const words = Array.from(root.querySelectorAll('.phrase .w'));
        let offsets = [], pos = 0;
        words.forEach((w) => { offsets.push(pos); pos += w.textContent.length + 1; });
        SP.speak(phrase, {
          lang: c.language, owner: 'clock', label: phrase,
          onWord: (ci) => { let idx = offsets.findIndex((o, i) => ci >= o && (i === offsets.length - 1 || ci < offsets[i + 1])); words.forEach((w, i) => { w.classList.toggle('spoken', i < idx); w.classList.toggle('active', i === idx); }); },
          onEnd: () => words.forEach((w) => { w.classList.remove('active'); w.classList.add('spoken'); })
        });
      }
      if (b.dataset.role === 'wake') { if (wakeLock) { wakeWanted = false; wakeLock.release(); } else { wakeWanted = true; requestWake(); } }
      if (b.dataset.role === 't-start') { if (timer.state === 'running') timerPause(); else timerStart(); }
      if (b.dataset.role === 't-reset') { SP.stop(); timerSet(Math.round(timer.total / 60)); }
      if (b.dataset.preset) { saveClock({ timerMinutes: +b.dataset.preset }); timerSet(+b.dataset.preset); }
      if (b.dataset.role === 'add-alarm') openAlarmEditor();
      if (b.dataset.alarmEdit) openAlarmEditor(b.dataset.alarmEdit);
      if (b.dataset.alarmTest) { const a = c.alarms.find((x) => x.id === b.dataset.alarmTest); SP.speak(a.text, { lang: a.language, owner: 'alarm', label: a.text }); }
      if (b.dataset.alarmDelete) {
        const a = c.alarms.find((x) => x.id === b.dataset.alarmDelete);
        const ok = await UI.confirm({ title: 'Usunąć alarm?', message: `„${a.text}” o ${a.time}`, confirmLabel: 'Usuń', danger: true });
        if (ok) { c.alarms = c.alarms.filter((x) => x.id !== a.id); S.commit('clock'); UI.toast('Usunięto alarm'); }
      }
      if (b.dataset.role === 'lesson-test') SP.speak(`Za ${c.lessonWarn || 5} ${SP.plForm(c.lessonWarn || 5, ['minutę', 'minuty', 'minut'])} koniec lekcji w klasie VII.`, { lang: 'pl', owner: 'lesson', label: 'Przykład zapowiedzi' });
    });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.role === 'interval') saveClock({ interval: +t.value });
      if (t.dataset.role === 't-custom') { const v = U.clamp(Math.round(+t.value) || 5, 1, 180); saveClock({ timerMinutes: v }); timerSet(v); }
      if (t.dataset.alarmToggle) { const a = C().alarms.find((x) => x.id === t.dataset.alarmToggle); a.enabled = t.checked; S.commit('clock'); }
      if (t.dataset.role === 'lesson-warn') { saveClock({ lessonWarn: +t.value }); UI.toast(+t.value ? 'Zapowiedzi końca lekcji włączone' : 'Zapowiedzi końca lekcji wyłączone'); }
      if (t.dataset.role === 'lesson-start') saveClock({ lessonStart: t.checked });
    });
  }

  function openAlarmEditor(id) {
    const c = C();
    const existing = id ? c.alarms.find((a) => a.id === id) : null;
    const a = existing || normalizeAlarm({ language: c.language, text: '' });
    const m = UI.openModal({
      title: existing ? 'Edytuj alarm' : 'Nowy alarm', size: 'sm',
      body: `<form class="form" novalidate>
        <div class="grid-2"><label class="field"><span class="field-label">Godzina</span><input class="input" type="time" name="time" value="${esc(a.time)}" required></label>
        <label class="field"><span class="field-label">Język frazy</span><select class="input" name="language">${UI.options(CLOCK_LANGS.map((l) => ({ id: l, label: SP.LANGS.find((x) => x.id === l).label })), a.language)}</select></label></div>
        <label class="field"><span class="field-label">Fraza <span class="req" aria-hidden="true">*</span></span><input class="input" name="text" value="${esc(a.text)}" maxlength="140" placeholder="np. Za 10 minut dyżur na korytarzu" autofocus></label>
        <div class="field"><span class="field-label">Dni</span><div class="day-picks">${U.DAY_SHORT.map((d, i) => `<label class="day-pick"><input type="checkbox" name="day" value="${i}" ${a.days[i] ? 'checked' : ''}><span>${d}</span></label>`).join('')}</div>
          <div class="chips mt-s"><button type="button" class="chip" data-days="all">Codziennie</button><button type="button" class="chip" data-days="week">Dni robocze</button><button type="button" class="chip" data-days="weekend">Weekend</button></div></div>
      </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('check')}Zapisz alarm</button>`,
      onSubmit: save
    });
    m.el.addEventListener('click', (e) => {
      const q = e.target.closest('[data-days]');
      if (!q) return;
      m.el.querySelectorAll('[name=day]').forEach((x, i) => { x.checked = q.dataset.days === 'all' || (q.dataset.days === 'week' ? i < 5 : i >= 5); });
    });
    async function save() {
      const f = m.el.querySelector('form');
      UI.clearErrors(f);
      if (!f.text.value.trim()) { UI.showFieldError(f, 'text', 'Wpisz frazę, którą ma wypowiedzieć zegar.'); return; }
      if (!/^\d{2}:\d{2}$/.test(f.time.value)) { UI.showFieldError(f, 'time', 'Podaj godzinę.'); return; }
      let days = Array.from(f.querySelectorAll('[name=day]')).map((x) => x.checked);
      if (!days.some(Boolean)) days = days.map(() => true);
      const data = normalizeAlarm({ id: existing ? existing.id : undefined, time: f.time.value, text: f.text.value.trim(), language: f.language.value, days, enabled: existing ? existing.enabled : true });
      if (existing) Object.assign(existing, data); else c.alarms.push(data);
      c.alarms.sort((x, y) => x.time.localeCompare(y.time));
      S.commit('clock');
      m.close();
      UI.toast(existing ? 'Zapisano alarm' : `Dodano alarm na ${data.time}`);
      if (!existing && 'Notification' in global && Notification.permission === 'default') UI.toast('Włącz powiadomienia systemowe w Ustawieniach, aby alarm był widoczny także w innej karcie.', { type: 'info', timeout: 7000 });
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
  }

  function start() {
    timerSet(C().timerMinutes);
    setInterval(engineTick, 1000);
  }

  Org.ClockView = { render, start, fireAlarm, dismissAlarm, lessonAnnouncement, normalizeAlarm };
})(typeof window !== 'undefined' ? window : globalThis);
