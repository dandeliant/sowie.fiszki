/* =========================================================================
   E8 English — application shell: routing, navigation, event delegation
   ========================================================================= */
(function (global) {
  'use strict';
  const U = global.E8.ui, E = global.E8.engine, S = global.E8.skills, ST = global.E8.store;
  const CFG = global.E8.config, C = global.E8.content, Q = global.E8.q;
  const views = global.E8.views, esc = U.esc;
  const st = () => ST.state;

  /* ------------------------------ navigation ---------------------------- */
  const NAV = {
    student: [
      { group: 'Nauka' },
      { route: 'home', ico: '🏠', pl: 'Start' },
      { route: 'training', ico: '⚡', pl: 'Trening' },
      { route: 'exam', ico: '📝', pl: 'Egzamin' },
      { route: 'scope', ico: '📋', pl: 'Zakres egzaminu' },
      { route: 'skills', ico: '🧠', pl: 'Umiejętności' },
      { group: 'Ćwicz' },
      { route: 'reading', ico: '📖', pl: 'Reading' },
      { route: 'listening', ico: '🎧', pl: 'Listening' },
      { route: 'writing', ico: '✍️', pl: 'Writing' },
      { route: 'grammar', ico: '🎯', pl: 'Gramatyka' },
      { route: 'functions', ico: '💬', pl: 'Funkcje' },
      { route: 'vocabulary', ico: '📚', pl: 'Słownictwo' },
      { group: 'Postęp' },
      { route: 'mistakes', ico: '📕', pl: 'Moje błędy', badge: () => st().mistakes.filter((m) => m.status === 'todo').length },
      { route: 'progress', ico: '📊', pl: 'Postępy' },
      { route: 'achievements', ico: '🏆', pl: 'Osiągnięcia' },
      { route: 'rescue', ico: '🚑', pl: 'E8 Rescue' }
    ],
    parent: [
      { group: 'Rodzic' },
      { route: 'parent', ico: '👨‍👩‍👦', pl: 'Panel rodzica' },
      { route: 'scope', ico: '📋', pl: 'Zakres egzaminu' },
      { route: 'pricing', ico: '💳', pl: 'Plany' },
      { group: 'Podgląd ucznia' },
      { route: 'home', ico: '🏠', pl: 'Widok ucznia' },
      { route: 'progress', ico: '📊', pl: 'Postępy' },
      { route: 'skills', ico: '🧠', pl: 'Umiejętności' }
    ],
    teacher: [
      { group: 'Nauczyciel' },
      { route: 'teacher', ico: '👩‍🏫', pl: 'Moja klasa' },
      { route: 'admin', ico: '🛠️', pl: 'Bank zadań' },
      { group: 'Podgląd' },
      { route: 'home', ico: '🏠', pl: 'Widok ucznia' },
      { route: 'skills', ico: '🧠', pl: 'Umiejętności' }
    ]
  };
  const TABS = {
    student: [
      { route: 'home', ico: '🏠', pl: 'Start' },
      { route: 'training', ico: '⚡', pl: 'Trening' },
      { route: 'skills', ico: '🧠', pl: 'Skills' },
      { route: 'mistakes', ico: '📕', pl: 'Błędy' },
      { route: '__more', ico: '⋯', pl: 'Więcej' }
    ],
    parent: [
      { route: 'parent', ico: '👨‍👩‍👦', pl: 'Panel' },
      { route: 'home', ico: '🏠', pl: 'Uczeń' },
      { route: 'progress', ico: '📊', pl: 'Postępy' },
      { route: '__more', ico: '⋯', pl: 'Więcej' }
    ],
    teacher: [
      { route: 'teacher', ico: '👩‍🏫', pl: 'Klasa' },
      { route: 'admin', ico: '🛠️', pl: 'Zadania' },
      { route: 'home', ico: '🏠', pl: 'Uczeń' },
      { route: '__more', ico: '⋯', pl: 'Więcej' }
    ]
  };

  const CL = () => global.E8Cloud || null;
  function navFor(role) {
    const nav = (NAV[role] || NAV.student).slice();
    if (CL() && CL().isAdmin()) nav.push({ group: 'Administrator' }, { route: 'plans', ico: '💳', pl: 'Plany E8' });
    return nav;
  }
  const PLAN_LABEL = { free: 'Free', premium: 'E8 Premium', family: 'E8 Family' };
  function planChip(s) {
    const info = CL() ? CL().planInfo() : { plan: s.profile.plan };
    const until = info.until ? ' do ' + new Date(info.until).toLocaleDateString('pl-PL', { day: 'numeric', month: 'numeric' }) : '';
    const label = info.reason === 'trial' ? '🎁 Premium gratis' + until
      : info.reason === 'admin' ? '🛠️ Administrator'
      : (info.plan === 'free' ? '🆓 Plan Free' : '⭐ ' + PLAN_LABEL[info.plan] + until);
    return `<button class="plan-chip" data-act="go" data-route="pricing" data-plan="${esc(info.plan)}" title="Plany E8 English">${esc(label)}</button>`;
  }

  /* -------------------------------- router ------------------------------ */
  function parseRoute() {
    const raw = (location.hash || '#/').replace(/^#\/?/, '');
    const parts = raw.split('/').filter(Boolean);
    const name = parts[0] || (st() && st().profile.onboarded ? 'home' : 'landing');
    return { name, param: parts.slice(1).join('/') || null };
  }

  const app = {
    focusMode: false,
    current: null,

    go(route) {
      global.E8.tts && global.E8.tts.stop();
      this.closeWindow();
      if (this.focusMode) this.setFocusMode(false);
      const target = '#/' + route.replace(/^#?\/?/, '');
      if (location.hash === target) this.render();
      else location.hash = target;
    },
    rerender() { this.render(); },
    /** Okno („Więcej” → Menu, limit Free…) nie może zostać na nowym ekranie — zasłaniało go i menu „nie działało”. */
    closeWindow() { const h = U.$('#modal-host'); if (h && h.innerHTML) U.closeModal(); },

    setFocusMode(on) {
      this.focusMode = on;
      const shell = U.$('#shell');
      if (shell) shell.classList.toggle('is-focus', on);
      if (!on && global.E8.trainer) global.E8.trainer.session = null;
      window.scrollTo(0, 0);
    },

    render() {
      const route = parseRoute();
      this.current = route;
      const view = views[route.name] || views.home;
      const root = U.$('#app');
      root.setAttribute('aria-busy', 'false');

      if (view.standalone) {
        root.innerHTML = `<div id="shell">${view.render(route)}</div>`;
      } else {
        root.innerHTML = shellHTML(view.render(route), route);
      }
      U.animateRings(root);
      // strona startowa zostawia pełny tytuł z e8english.html (SEO)
      if (!app._seoTitle) app._seoTitle = document.title;
      document.title = view.title ? view.title + ' · E8 English' : (route.name === 'landing' ? app._seoTitle : 'E8 English');
      window.scrollTo(0, 0);
      if (route.name === 'writing') setTimeout(() => views.writing.updateCount(), 0);
      ST.analytics.track('page_view', { route: route.name });
    }
  };
  global.E8.app = app;

  function shellHTML(inner, route) {
    const s = st();
    const role = s.profile.role || 'student';
    const nav = navFor(role);
    const tabs = TABS[role] || TABS.student;
    const lvl = E.levelFor(s.xp);
    const cl = CL();
    return `<div class="shell" id="shell">
      <aside class="sidebar">
        <div class="brand"><div class="brand-mark">E8</div>
          <div><div class="brand-name">E8 English</div><div class="brand-sub">osobisty trener</div></div></div>
        <nav class="nav" aria-label="Nawigacja główna">
          ${nav.map((n) => n.group
      ? `<div class="nav-group-label">${esc(n.group)}</div>`
      : `<button class="nav-item ${route.name === n.route ? 'active' : ''}" data-act="go" data-route="${n.route}">
                <span class="ico" aria-hidden="true">${n.ico}</span><span>${esc(n.pl)}</span>
                ${n.badge && n.badge() ? `<span class="badge-dot">${n.badge()}</span>` : ''}</button>`).join('')}
        </nav>
        <div class="sidebar-foot">
          <button class="userchip" data-act="go" data-route="profile">
            <div class="avatar">${esc((s.profile.name || 'U').slice(0, 1).toUpperCase())}</div>
            <div style="min-width:0;flex:1;text-align:left">
              <div class="b small">${esc(s.profile.name)}</div>
              <div class="tiny muted">${lvl.level.emoji} ${esc(lvl.level.pl)} · ${s.xp} XP</div></div>
          </button>
          <div class="row wrap" style="gap:6px">${planChip(s)}${cl ? cl.chipHTML() : ''}</div>
          <div class="row" style="gap:6px">
            <button class="btn btn-ghost btn-sm" style="flex:1" data-act="theme-toggle" title="Motyw">🌓</button>
            ${cl && cl.canSwitchRole() ? `<button class="btn btn-ghost btn-sm" style="flex:1" data-act="switch-role" title="Zmień rolę${cl.isDemo() ? ' (demo)' : ''}">🔄 Rola</button>` : ''}
          </div>
          <a class="sf-back" href="app.html" title="Wróć do Sowich Fiszek">🦉 Sowie Fiszki</a>
        </div>
      </aside>
      <div style="min-width:0">
        <header class="mobile-top">
          <div class="row"><div class="brand-mark" style="width:32px;height:32px;font-size:13px">E8</div>
            <div><div class="b small">${esc(s.profile.name)}</div>
              <div class="tiny muted">🔥 ${s.streak.current} · ⭐ ${s.xp} XP</div></div></div>
          <div class="row" style="gap:6px">
            ${cl ? cl.chipHTML() : ''}
            <a class="btn btn-ghost btn-icon" href="app.html" aria-label="Wróć do Sowich Fiszek" title="Sowie Fiszki">🦉</a>
            <button class="btn btn-ghost btn-icon" data-act="theme-toggle" aria-label="Motyw">🌓</button>
            <button class="btn btn-ghost btn-icon" data-act="go" data-route="profile" aria-label="Profil">⚙️</button>
          </div>
        </header>
        ${cl && cl.isDemo() ? `<div class="demo-bar" role="status">👀 <b>Podgląd demo</b> — przykładowe dane, nic nie zapisuje się na koncie.
          <button class="btn btn-sm" data-act="demo-exit">Zakończ podgląd</button></div>` : ''}
        <main class="main" id="main">${inner}</main>
      </div>
      <nav class="tabbar" aria-label="Nawigacja mobilna">
        ${tabs.map((t) => `<button class="tab ${route.name === t.route ? 'active' : ''}"
          data-act="${t.route === '__more' ? 'more-menu' : 'go'}" data-route="${t.route}">
          <span class="ico" aria-hidden="true">${t.ico}</span><span>${esc(t.pl)}</span></button>`).join('')}
      </nav>
    </div>`;
  }

  /* ------------------------------ practice ------------------------------ */
  function practiceItems(skillId, count, opts) {
    const scopeOpts = opts && opts.anyScope ? { anyScope: true, includeExtended: true } : null;
    const used = new Set();
    const seen = E.seenMap(st());
    const items = [];
    const r = E.rollup(st().records);
    const m = r[skillId] ? r[skillId].value : null;
    const base = E.targetDifficulty(m);
    for (let i = 0; i < count; i++) {
      const diff = Math.max(1, Math.min(5, base + (i % 3) - 1));
      const qq = E.pickQuestion(skillId, Object.assign({ used, seen, difficulty: diff }, scopeOpts || {}));
      if (!qq) break;
      used.add(qq.id);
      items.push({ questionId: qq.id, question: qq, reason: 'weak', targetSkillId: skillId });
    }
    if (!items.length) {
      const parent = S.get(skillId) && S.get(skillId).parentId;
      if (parent) return practiceItems(parent, count, opts);
    }
    return items;
  }

  /* --------------------------- plan Free: limity ------------------------- *
   * 5 pytań dziennie (diagnoza na starcie i krótki test się nie liczą),
   * 1 krótki test w miesiącu, Listening Lab i Writing Lab — w Premium.     */
  const isFree = () => st().profile.plan === 'free';
  function freeUsedToday() {
    const today = E.util.dayKey(new Date());
    return st().attempts.filter((a) => a.source !== 'diagnostic' && a.source !== 'exam' && E.util.dayKey(new Date(a.at)) === today).length;
  }
  function freeLeft() { return Math.max(0, CFG.PLANS.free.dailyQuestionLimit - freeUsedToday()); }
  function examsThisMonth() {
    const n = new Date();
    return st().examAttempts.filter((e) => { const d = new Date(e.finishedAt || e.startedAt); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(); }).length;
  }
  const plural = (n, one, few, many) => (n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? few : many);
  function premiumModal(title, text) {
    U.modal({
      title,
      body: `<p class="small">${text}</p>`,
      actions: `<button class="btn btn-ghost" data-act="modal-close">Może później</button>
                <button class="btn btn-primary" data-act="go" data-route="pricing">Zobacz E8 Premium</button>`
    });
  }
  function freeLimitModal() {
    premiumModal('Dzienny limit planu Free', `W planie Free możesz rozwiązać ${CFG.PLANS.free.dailyQuestionLimit} pytań dziennie — dzisiejsze już wykorzystane. Wróć jutro albo odblokuj E8 Premium: pełny Smart Training bez limitu, symulacje egzaminu, Listening Lab i Writing Lab.`);
  }
  function wrapTrainer() {
    const T = global.E8.trainer;
    if (!T || T.__planGate) return;
    T.__planGate = true;
    const start = T.start.bind(T), resume = T.resume.bind(T), check = T.check.bind(T);
    T.start = function (cfg) {
      if (isFree()) {
        const left = freeLeft();
        if (left <= 0) { freeLimitModal(); return; }
        if (cfg.items.length > left) {
          cfg = Object.assign({}, cfg, { items: cfg.items.slice(0, left) });
          U.toast({ emoji: '🆓', title: 'Plan Free: dziś jeszcze ' + left + ' ' + plural(left, 'pytanie', 'pytania', 'pytań'), duration: 2600 });
        }
      }
      return start(cfg);
    };
    // Free: sesja nigdy nie wychodzi poza dzisiejszy limit (także po dołożeniu pytań „po błędzie”)
    function capFree(sess) {
      if (!sess || !isFree()) return false;
      const max = sess.index + (sess.answered ? 1 : 0) + Math.max(0, freeLeft());
      if (sess.items.length <= max) return false;
      sess.items = sess.items.slice(0, Math.max(max, sess.index + 1));
      try { ST.actions.updateActiveSession({ itemIds: sess.items.map((i) => i.questionId) }); } catch (e) { /* sesja bez zapisu */ }
      return true;
    }
    T.resume = function () {
      if (isFree() && freeLeft() <= 0) { ST.actions.abandonSession(); freeLimitModal(); return; }
      const r = resume();
      if (capFree(T.session)) T.renderQuestion();
      return r;
    };
    T.check = function () {
      const s = T.session, was = s && s.answered;
      const r = check();
      if (s && !was && s.answered && capFree(s)) {
        const btn = U.$('#main-action');
        if (btn && s.index + 1 >= s.items.length) btn.textContent = 'ZOBACZ WYNIK';
        if (freeLeft() <= 0) U.toast({ emoji: '🆓', title: 'To było ostatnie pytanie na dziś w planie Free', text: 'Jutro kolejne ' + CFG.PLANS.free.dailyQuestionLimit + ' — albo E8 Premium bez limitu.', duration: 4200 });
      }
      return r;
    };
  }

  function startDaily() {
    const s = ST.enrich();
    if (isFree() && freeLeft() <= 0) { freeLimitModal(); return; }
    const plan = E.buildSession(s, { minutes: s.profile.dailyMinutes });
    if (!plan.items.length) { U.toast({ emoji: '🤷', title: 'Brak zadań do wyświetlenia' }); return; }
    global.E8.trainer.start({ items: plan.items, source: 'daily_training', focus: plan.focusSkills.map((f) => f.id) });
  }

  /* --------------------------- action handlers -------------------------- */
  const actions = {
    go(el) { app.go(el.getAttribute('data-route')); },
    'skill-detail'(el) { app.go('skills/' + el.getAttribute('data-skill')); },

    'start-training'() { startDaily(); },
    'session-resume'() { global.E8.trainer.resume(); },
    'session-discard'() { ST.actions.abandonSession(); app.rerender(); },
    'trainer-quit'() {
      if (confirm('Zakończyć trening? Postęp z tej sesji jest już zapisany, a sesję będzie można wznowić.')) {
        global.E8.trainer.session = null;
        app.setFocusMode(false);
        app.go('home');
      }
    },
    'trainer-done'() { app.setFocusMode(false); app.go('home'); },
    'extra-session'() {
      const plan = E.buildSession(ST.enrich(), { count: 5, minutes: 4 });
      global.E8.trainer.start({ items: plan.items, source: 'daily_training', focus: plan.focusSkills.map((f) => f.id) });
    },
    'set-conf'(el) { global.E8.trainer.setConfidence(+el.getAttribute('data-conf')); },
    check() { global.E8.trainer.check(); },
    next() { global.E8.trainer.check(); },

    'practice-skill'(el) {
      const skillId = el.getAttribute('data-skill');
      const outOfScope = S.scopeOf(skillId) !== 'core';
      const items = practiceItems(skillId, 8, { anyScope: outOfScope });
      if (!items.length) { U.toast({ emoji: '📭', title: 'Brak zadań dla tej umiejętności', text: 'Bank demonstracyjny nie zawiera jeszcze tego zagadnienia.' }); return; }
      U.closeModal();
      global.E8.trainer.start({ items, source: 'skill_practice', title: S.label(skillId), focus: [skillId] });
    },
    'practice-mistakes'() {
      const ms = st().mistakes.filter((m) => m.status !== 'mastered').slice(0, 10);
      const items = [];
      const used = new Set();
      ms.forEach((m) => {
        const qq = E.getQuestion(m.questionId);
        if (qq && !used.has(qq.id)) { used.add(qq.id); items.push({ questionId: qq.id, question: qq, reason: 'review', targetSkillId: m.skillId }); }
      });
      if (!items.length) { U.toast({ emoji: '🎉', title: 'Brak błędów do powtórki' }); return; }
      global.E8.trainer.start({ items, source: 'review', title: 'Powtórka błędów', focus: items.map((i) => i.targetSkillId) });
    },
    'boss-start'(el) {
      const boss = CFG.BOSSES.find((b) => b.id === el.getAttribute('data-boss'));
      if (!boss) return;
      const items = practiceItems(boss.skillId, boss.questions);
      if (items.length < 3) { U.toast({ emoji: '📭', title: 'Za mało zadań dla tego bossa' }); return; }
      global.E8.trainer.start({ items, source: 'boss_battle', boss, focus: [boss.skillId] });
    },

    hint(el) {
      const level = +el.getAttribute('data-level');
      const tr = global.E8.trainer.session;
      const q = tr ? tr.items[tr.index].question : null;
      if (!q) return;
      const host = el.parentElement;
      const hints = q.hints || [];
      host.innerHTML = hints.slice(0, level + 1).map((h, i) => `<div class="small" style="margin-bottom:6px">💡 <b>Podpowiedź ${i + 1}:</b> ${esc(h)}</div>`).join('')
        + (level + 1 < hints.length ? `<button class="btn btn-sm btn-ghost" data-act="hint" data-level="${level + 1}">💡 Podpowiedź ${level + 2}</button>` : '');
    },
    'explain-more'() {
      const tr = global.E8.trainer.session;
      const q = tr ? tr.items[tr.index].question : null;
      if (!q) return;
      const theory = Q.theoryFor(q.primarySkillId);
      U.modal({
        title: S.label(q.primarySkillId),
        body: Q.theoryHTML(theory) + `<div class="divider"></div>
          <p class="small"><b>W tym zadaniu:</b> ${esc(q.explanation || '')}</p>`,
        actions: `<button class="btn btn-primary" data-act="modal-close">Rozumiem</button>`
      });
    },
    'report-q'(el) {
      const qid = el.getAttribute('data-qid');
      U.modal({
        title: 'Zgłoś problem z zadaniem',
        body: `<p class="small muted">Zadanie: <code>${esc(qid)}</code></p>
          <div class="stack sm" style="margin-top:12px">
            ${[['error', 'Chyba jest błąd w zadaniu'], ['unclear', 'Odpowiedź jest niejasna'], ['tech', 'Problem techniczny'], ['other', 'Inny powód']]
            .map(([v, l]) => `<button class="btn btn-ghost btn-block" data-act="report-send" data-qid="${esc(qid)}" data-reason="${v}">${l}</button>`).join('')}
          </div>`
      });
    },
    'report-send'(el) {
      ST.actions.reportQuestion(el.getAttribute('data-qid'), el.getAttribute('data-reason'), null);
      U.closeModal();
      U.toast({ emoji: '🙏', title: 'Dziękujemy za zgłoszenie', text: 'Sprawdzimy to zadanie.' });
    },

    /* ------------------------------- exam ------------------------------- */
    'exam-start'(el) {
      if (isFree() && el.getAttribute('data-format') !== 'quick') {
        premiumModal('Symulacje w E8 Premium', 'W planie Free dostępny jest krótki test (1 w miesiącu). Pełne symulacje arkusza są w E8 Premium.');
        return;
      }
      if (isFree() && examsThisMonth() >= 1) {
        premiumModal('Test w tym miesiącu już był', 'W planie Free możesz zrobić 1 krótki test w miesiącu. Kolejny — od 1. dnia następnego miesiąca albo bez limitu w E8 Premium.');
        return;
      }
      global.E8.exam.start(el.getAttribute('data-format'));
    },
    'exam-next'() { global.E8.exam.next(); },
    'exam-prev'() { global.E8.exam.goto(global.E8.exam.active.index - 1); },
    'exam-goto'(el) { const a = global.E8.exam.active; if (a) { a.reviewing = false; global.E8.exam.goto(+el.getAttribute('data-i')); } },
    'exam-flag'() { global.E8.exam.flag(); },
    'exam-submit'() { global.E8.exam.submit(false); },
    'exam-writing-back'() { const a = global.E8.exam.active; a.writingStep = false; global.E8.exam.goto(a.items.length - 1); },
    'exam-writing-done'() { const a = global.E8.exam.active; a.writingStep = false; a.writingDone = true; a.reviewing = true; global.E8.exam.render(); },
    'exam-abort'() { global.E8.exam.abort(); },
    'exam-close'() { global.E8.exam.close(); },
    'exam-practice'(el) {
      const skill = el.getAttribute('data-skill');
      global.E8.exam.close();
      setTimeout(() => actions['practice-skill'](el), 60);
    },

    /* ------------------------------ writing ----------------------------- */
    'writing-check'() {
      if (isFree()) { premiumModal('Writing Lab w E8 Premium', 'Ocena wypowiedzi pisemnej według kryteriów egzaminu (treść, spójność, zakres, poprawność) jest w E8 Premium. W planie Free możesz pisać i podglądać wzór.'); return; }
      views.writing.check();
    },
    'writing-save'() {
      if (isFree()) { premiumModal('Writing Lab w E8 Premium', 'Zapisywanie i ocena wypowiedzi pisemnych są w E8 Premium.'); return; }
      views.writing.save();
    },
    'writing-reveal'(el) { views.writing.revealed[+el.getAttribute('data-i')] = true; const t = U.$('#writing-editor').value; app.rerender(); setTimeout(() => { const ed = U.$('#writing-editor'); if (ed) { ed.value = t; views.writing.updateCount(); } }, 0); },

    /* ---------------------------- listening ----------------------------- */
    'tts-play'(el) {
      const rate = el.getAttribute('data-rate');
      global.E8.tts.play(el.getAttribute('data-audio'), { rate: rate ? +rate : 1 });
    },
    'tts-rate'(el) { global.E8.tts.rate = +el.getAttribute('data-rate'); U.toast({ emoji: '🎚️', title: 'Tempo: ' + el.getAttribute('data-rate') + '×', duration: 1500 }); },
    'show-transcript'(el) {
      const a = E.audio(el.getAttribute('data-audio'));
      if (!a) return;
      U.modal({
        title: 'Transkrypcja — ' + a.title,
        body: `<div class="transcript">${a.script.map((l) => `<p><span class="spk">${esc(l.spk)}:</span> ${esc(l.text)}</p>`).join('')}</div>
          <p class="tiny muted" style="margin-top:10px">Transkrypcja jest dostępna wyłącznie w trybie nauki.</p>`,
        actions: `<button class="btn btn-primary" data-act="modal-close">Zamknij</button>`
      });
    },
    'listening-start'(el) {
      if (isFree()) { premiumModal('Listening Lab w E8 Premium', 'Zadania do nagrań (rozumienie ze słuchu) są w E8 Premium. W planie Free możesz odsłuchać nagranie i przeczytać transkrypcję.'); return; }
      const a = E.audio(el.getAttribute('data-audio'));
      const items = a.questions.map((q) => ({ questionId: q.id, question: E.rotateOptions(E.getQuestion(q.id) || q), reason: 'exam', targetSkillId: q.primarySkillId }));
      global.E8.trainer.start({ items, source: 'listening_lab', focus: ['listening'] });
    },
    'reading-start'(el) {
      const p = E.passage(el.getAttribute('data-passage'));
      const items = p.questions.map((q) => ({ questionId: q.id, question: E.rotateOptions(E.getQuestion(q.id) || q), reason: 'exam', targetSkillId: q.primarySkillId }));
      global.E8.trainer.start({ items, source: 'reading_lab', focus: ['reading'] });
    },
    'read-text'(el) {
      const p = E.passage(el.getAttribute('data-passage'));
      U.modal({ title: p.title, body: `<div class="passage">${global.E8.q.passageHTML(p.text)}</div>`, actions: `<button class="btn btn-primary" data-act="modal-close">Zamknij</button>` });
    },

    /* ----------------------------- filters ------------------------------ */
    'mistakes-filter'(el) { views.mistakes.filter = el.getAttribute('data-filter'); app.rerender(); },
    'mistake-mastered'(el) { ST.actions.setMistakeStatus(el.getAttribute('data-id'), 'mastered'); U.toast({ emoji: '✅', title: 'Oznaczono jako opanowane' }); app.rerender(); },
    'progress-range'(el) { views.progress.range = +el.getAttribute('data-range'); app.rerender(); },
    'rescue-days'(el) { views.rescue.days = +el.getAttribute('data-d'); app.rerender(); },
    'parent-child'(el) { views.parent.childIndex = +el.getAttribute('data-i'); app.rerender(); },
    'parent-add'() {
      if (CL() && !CL().isDemo()) {
        U.modal({
          title: 'Dodaj dziecko',
          body: `<p class="small">Dzieci dodajesz w <b>Sowich Fiszkach</b> — w <b>Panelu opiekuna</b> wybierz „➕ Dodaj dziecko” i wpisz jednorazowy kod z konta dziecka (albo od jego nauczyciela). Postęp dziecka w E8 English pojawi się tutaj automatycznie.</p>
            <p class="tiny muted" style="margin-top:10px">Dzięki kodom nikt nie zobaczy postępów cudzego dziecka. Z planem E8 Family E8 Premium dostają pierwsze 3 dodane dzieci.</p>`,
          actions: `<button class="btn btn-ghost" data-act="modal-close">Zamknij</button>
            <a class="btn btn-primary" href="app.html">🦉 Otwórz Sowie Fiszki</a>`
        });
        return;
      }
      U.modal({
        title: 'Dodaj dziecko',
        body: `<p class="small">W pełnej wersji rodzic dodaje dziecko kodem zaproszenia wygenerowanym na koncie ucznia — dzięki temu nikt nie uzyska dostępu do cudzego profilu.</p>
          <div class="card tight" style="margin-top:12px"><div class="tiny muted">Przykładowy kod</div><div class="b" style="font-size:1.4rem;letter-spacing:.2em">E8-4KJ9-2M</div></div>`,
        actions: `<button class="btn btn-primary" data-act="modal-close">Rozumiem</button>`
      });
    },
    'teacher-assign'(el) {
      const skill = el.getAttribute('data-skill');
      U.modal({
        title: 'Utwórz zadanie dla grupy',
        body: `<p class="small">Zestaw 10 zadań z zakresu <b>${esc(S.label(skill))}</b> zostanie przypisany uczniom, u których opanowanie jest poniżej 50%.</p>
          <p class="tiny muted" style="margin-top:10px">W wersji demo przypisywanie zadań nie jest zapisywane — wymaga bazy danych i kont uczniów.</p>`,
        actions: `<button class="btn btn-ghost" data-act="modal-close">Anuluj</button>
          <button class="btn btn-primary" data-act="teacher-assign-ok">Utwórz</button>`
      });
    },
    'teacher-assign-ok'() { U.closeModal(); U.toast({ emoji: '📨', title: 'Zadanie utworzone (demo)', text: 'Uczniowie zobaczyliby je w zakładce Trening.' }); },
    'admin-view'(el) {
      const q = E.getQuestion(el.getAttribute('data-qid'));
      if (!q) return;
      U.modal({
        title: 'Podgląd zadania · ' + q.id,
        body: `<div class="q-card">${Q.render(q)}</div>
          <div class="stack sm" style="margin-top:14px">
            <div class="tiny"><b>primarySkillId:</b> ${esc(q.primarySkillId)}</div>
            <div class="tiny"><b>skillIds:</b> ${esc((q.skillIds || []).join(', ') || '—')}</div>
            <div class="tiny"><b>difficulty:</b> ${q.difficulty} · <b>cefr:</b> ${esc(q.cefr)} · <b>section:</b> ${esc(q.section || '—')}</div>
            <div class="tiny"><b>rozwiązanie:</b> ${esc(q.solution || '')}</div>
            <div class="tiny"><b>wyjaśnienie:</b> ${esc(q.explanation || '')}</div>
            <div class="tiny"><b>sourceType:</b> ${esc(q.sourceType)} · <b>status:</b> ${esc(q.status)}</div>
          </div>`,
        actions: `<button class="btn btn-primary" data-act="modal-close">Zamknij</button>`
      });
    },

    /* --------------------------- onboarding ----------------------------- */
    'ob-next'() { global.E8.onboarding.next(); },
    'ob-back'() { global.E8.onboarding.back(); },
    'ob-target'(el) { global.E8.onboarding.data.target = +el.getAttribute('data-v'); app.rerender(); },
    'ob-minutes'(el) { global.E8.onboarding.data.minutes = +el.getAttribute('data-v'); app.rerender(); },
    'ob-diagnostic'() { global.E8.onboarding.commit(); app.go('home'); setTimeout(() => global.E8.diagnostic.start(), 50); },
    'ob-skip'() { global.E8.onboarding.commit(); app.go('home'); },
    'diag-next'() { global.E8.diagnostic.submit(); },
    'diag-done'() { app.setFocusMode(false); app.go('home'); },

    /* ----------------------------- settings ----------------------------- */
    'demo-login'(el) {
      const role = el.getAttribute('data-role');
      if (CL()) CL().enterDemo(role);
      ST.loadDemo(role);
      app.go(role === 'parent' ? 'parent' : role === 'teacher' ? 'teacher' : 'home');
      U.toast({ emoji: '👋', title: 'Zalogowano jako ' + (role === 'parent' ? 'rodzic demo' : role === 'teacher' ? 'nauczyciel demo' : 'uczeń demo'), text: 'Dane demonstracyjne załadowane.' });
    },
    'switch-role'() {
      if (CL() && !CL().canSwitchRole()) return;
      U.modal({
        title: CL() && CL().isDemo() ? 'Zmień rolę (podgląd demo)' : 'Zmień widok (administrator)',
        body: `<p class="small muted">Rola wynika z konta Sowie Fiszki (uczeń / opiekun / nauczyciel). ${CL() && CL().isDemo() ? 'W podglądzie demo' : 'Jako administrator'} możesz przełączyć widok, aby zobaczyć wszystkie panele.</p>
          <div class="stack sm" style="margin-top:14px">
            ${[['student', '🎓 Uczeń'], ['parent', '👨‍👩‍👦 Rodzic'], ['teacher', '👩‍🏫 Nauczyciel']].map(([v, l]) =>
          `<button class="btn btn-ghost btn-block" data-act="set-role" data-role="${v}">${l}</button>`).join('')}
          </div>`
      });
    },
    'set-role'(el) {
      if (CL() && !CL().canSwitchRole()) return;
      const role = el.getAttribute('data-role');
      ST.actions.setProfile({ role });
      U.closeModal();
      app.go(role === 'parent' ? 'parent' : role === 'teacher' ? 'teacher' : 'home');
    },
    'choose-plan'(el) {
      const plan = el.getAttribute('data-plan');
      const cl = CL();
      if (cl && cl.isDemo()) {
        ST.actions.setProfile({ plan });
        U.toast({ emoji: '✨', title: 'Plan w podglądzie demo: ' + CFG.PLANS[plan].pl });
        app.rerender();
        return;
      }
      if (plan === 'free') {
        if (cl && cl.isGuest()) { U.closeModal(); app.go(st().profile.onboarded ? 'home' : 'onboarding'); return; }
        U.toast({ emoji: '🆓', title: 'Plan Free masz zawsze', text: 'Po końcu E8 Premium wracasz do niego automatycznie.', duration: 3200 });
        return;
      }
      if (cl && cl.isGuest()) {
        U.modal({
          title: 'Zaloguj się, aby wybrać ' + CFG.PLANS[plan].pl,
          body: `<p class="small">E8 English działa na koncie <b>Sowie Fiszki</b>. Zaloguj się albo załóż darmowe konto — postęp z próby bez konta przeniesiemy na nie automatycznie, a nowe konto dostaje <b>7 dni E8 Premium gratis</b>.</p>`,
          actions: `<button class="btn btn-ghost" data-act="modal-close">Później</button>
            <a class="btn btn-primary" href="${esc(cl.loginUrl)}">🔑 Zaloguj się / załóż konto</a>`
        });
        return;
      }
      const info = cl ? cl.planInfo() : {};
      if (info.plan === plan && info.reason === 'plan') {
        U.toast({ emoji: '✅', title: 'Masz już ' + CFG.PLANS[plan].pl });
        return;
      }
      U.modal({
        title: 'Poproś o ' + CFG.PLANS[plan].pl + ' (' + CFG.PLANS[plan].price + ')',
        body: `<p class="small">Płatności online jeszcze nie ma. Wyślij prośbę — administrator Sowich Fiszek odpisze w <b>💬 Wiadomościach</b> z danymi do płatności i włączy plan na Twoim koncie zaraz po jej zaksięgowaniu.</p>
          ${plan === 'family' ? '<p class="small" style="margin-top:8px">👨‍👩‍👦 <b>E8 Family</b> włączamy na koncie rodzica — E8 Premium dostają wtedy pierwsze 3 dzieci dodane w Panelu opiekuna.</p>' : ''}
          ${info.request ? `<p class="small" style="margin-top:8px">ℹ️ Masz już wysłaną prośbę (${esc(CFG.PLANS[info.request.plan] ? CFG.PLANS[info.request.plan].pl : info.request.plan)}, ${new Date(info.request.created_at).toLocaleDateString('pl-PL')}). Nowa ją zaktualizuje.</p>` : ''}
          <label class="field" style="margin-top:12px"><span>Wiadomość (opcjonalnie)</span>
            <textarea id="e8-plan-note" class="input-line" rows="3" maxlength="500" placeholder="Np. proszę o fakturę, plan dla dwójki dzieci…"></textarea></label>`,
        actions: `<button class="btn btn-ghost" data-act="modal-close">Anuluj</button>
          <button class="btn btn-primary" data-act="plan-request-send" data-plan="${esc(plan)}">💬 Wyślij prośbę</button>`
      });
    },
    async 'plan-request-send'(el) {
      const cl = CL();
      if (!cl || !cl.isAccount()) return;
      const note = (U.$('#e8-plan-note') || {}).value || '';
      el.disabled = true;
      try {
        const r = await cl.requestPlan(el.getAttribute('data-plan'), note.trim());
        U.closeModal();
        U.toast({ emoji: '💬', title: r && r.existing ? 'Prośba zaktualizowana' : 'Prośba wysłana', text: 'Administrator odpisze w 💬 Wiadomościach w Sowich Fiszkach.', duration: 5000 });
        app.rerender();
      } catch (e) {
        el.disabled = false;
        U.toast({ emoji: '⚠️', title: 'Nie udało się wysłać prośby', text: /e8_|PGRST202|does not exist/.test(String(e && (e.message || e.code))) ? 'Funkcja wymaga migracji #110 — napisz do administratora w Sowich Fiszkach.' : 'Sprawdź internet i spróbuj ponownie.', duration: 5000 });
      }
    },
    'start-real'() {
      if (CL() && CL().isDemo()) { CL().exitDemo(); return; }
      if (st().profile.onboarded) app.go('home'); else global.E8.onboarding.start();
    },
    'demo-exit'() { if (CL()) CL().exitDemo(); },
    'people-refresh'() { if (CL()) CL().loadPeople(true).then(() => app.rerender()); },
    'teacher-class'(el) { views.teacher.classId = el.getAttribute('data-class') || null; app.rerender(); },

    /* ------------------------- administrator: plany ---------------------- */
    'plans-refresh'() { views.plans.load(true); },
    async 'plans-set'() {
      const login = (U.$('#e8-plan-login') || {}).value || '';
      const plan = (U.$('#e8-plan-plan') || {}).value || 'premium';
      const until = (U.$('#e8-plan-until') || {}).value || '';
      const note = (U.$('#e8-plan-anote') || {}).value || '';
      if (!login.trim()) { U.toast({ emoji: '✍️', title: 'Wpisz login konta' }); return; }
      await views.plans.set(login.trim(), plan, until ? new Date(until + 'T23:59:59').toISOString() : null, note.trim());
    },
    async 'plans-req-ok'(el) {
      const days = +el.getAttribute('data-days') || 30;
      await views.plans.set(el.getAttribute('data-login'), el.getAttribute('data-plan'), new Date(Date.now() + days * E.util.DAY).toISOString(), 'prośba #' + el.getAttribute('data-id'));
    },
    async 'plans-req-reject'(el) {
      if (!confirm('Odrzucić prośbę? Użytkownik nie dostanie automatycznej wiadomości — odpisz mu w 💬 Wiadomościach.')) return;
      try { await CL().adminCloseRequest(+el.getAttribute('data-id'), 'rejected'); views.plans.load(true); }
      catch (e) { U.toast({ emoji: '⚠️', title: 'Nie udało się', text: String(e && e.message || e) }); }
    },
    async 'plans-off'(el) {
      if (!confirm('Wyłączyć plan E8 kontu ' + el.getAttribute('data-login') + '?')) return;
      await views.plans.set(el.getAttribute('data-login'), 'free', null, '');
    },
    'theme-toggle'() {
      const cur = st().settings.theme;
      const next = cur === 'dark' ? 'light' : cur === 'light' ? 'system' : 'dark';
      setTheme(next);
      U.toast({ emoji: next === 'dark' ? '🌙' : next === 'light' ? '☀️' : '💻', title: 'Motyw: ' + (next === 'dark' ? 'ciemny' : next === 'light' ? 'jasny' : 'systemowy'), duration: 1600 });
    },
    'set-theme'(el) { setTheme(el.getAttribute('data-theme')); app.rerender(); },
    'set-minutes'(el) { ST.actions.setProfile({ dailyMinutes: +el.value }); U.toast({ emoji: '⏱️', title: 'Dzienny trening: ' + el.value + ' min', duration: 1600 }); },
    'toggle-confidence'(el) { ST.actions.setSettings({ confidenceEnabled: el.checked }); },
    'prof-weekly'(el) { ST.actions.setProfile({ weeklyGoalDays: +el.value }); },
    'export-data'() {
      const blob = new Blob([JSON.stringify(st(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'e8-english-postep.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      U.toast({ emoji: '⬇️', title: 'Wyeksportowano dane' });
    },
    'reset-demo'() {
      if (!(CL() && CL().isDemo())) return;
      ST.loadDemo(st().profile.role || 'student'); app.go('home'); U.toast({ emoji: '🔄', title: 'Dane demo przeładowane' });
    },
    wipe() {
      const acc = CL() && CL().isAccount();
      U.modal({
        title: 'Wyczyścić wszystkie dane?',
        body: acc ? '<p class="small">Usuniemy postęp E8 English, historię odpowiedzi i ustawienia — z Twojego konta Sowie Fiszki i z tej przeglądarki. Plan E8 Premium zostaje. Tej operacji nie da się cofnąć.</p>'
          : '<p class="small">Usuniemy postęp, historię odpowiedzi i ustawienia z tej przeglądarki. Tej operacji nie da się cofnąć.</p>',
        actions: `<button class="btn btn-ghost" data-act="modal-close">Anuluj</button>
          <button class="btn btn-danger" data-act="wipe-confirm">Tak, wyczyść</button>`
      });
    },
    async 'wipe-confirm'(el) {
      const cl = CL();
      if (cl && cl.isAccount()) {
        el.disabled = true;
        try { await cl.wipeAccount(); }
        catch (e) {
          el.disabled = false;
          U.toast({ emoji: '⚠️', title: 'Nie udało się usunąć danych z konta', text: 'Sprawdź internet i spróbuj ponownie.' });
          return;
        }
      }
      localStorage.removeItem(ST.key);
      const plan = st().profile.plan, role = st().profile.role;
      ST.replaceState(ST.blankState());
      st().profile.plan = plan; st().profile.role = role;
      if (cl) cl.afterLoad(st());
      U.closeModal();
      location.hash = '#/landing';
      app.render();
    },

    'more-menu'() {
      const role = st().profile.role || 'student';
      const nav = navFor(role);
      const cl = CL();
      U.modal({
        title: 'Menu',
        body: `<div class="stack sm">${nav.filter((n) => !n.group).map((n) =>
          `<button class="btn btn-ghost btn-block" style="justify-content:flex-start" data-act="go" data-route="${n.route}">${n.ico} ${esc(n.pl)}</button>`).join('')}
          <div class="divider"></div>
          <button class="btn btn-ghost btn-block" style="justify-content:flex-start" data-act="go" data-route="profile">⚙️ Profil i ustawienia</button>
          ${cl && cl.canSwitchRole() ? '<button class="btn btn-ghost btn-block" style="justify-content:flex-start" data-act="switch-role">🔄 Zmień rolę</button>' : ''}
          <button class="btn btn-ghost btn-block" style="justify-content:flex-start" data-act="go" data-route="pricing">💳 Plany E8</button>
          <button class="btn btn-ghost btn-block" style="justify-content:flex-start" data-act="go" data-route="landing">🏷️ Strona produktu</button>
          <a class="btn btn-ghost btn-block" style="justify-content:flex-start" href="app.html">🦉 Sowie Fiszki</a>
        </div>`
      });
    },
    'modal-close'() { U.closeModal(); },
    'modal-close-bg'(el, ev) { if (ev.target === el) U.closeModal(); }
  };

  /* --------------------------- event delegation ------------------------- */
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');
    const fn = actions[act];
    if (!fn) return;
    if (el.tagName === 'BUTTON' || el.tagName === 'A') ev.preventDefault();
    fn(el, ev);
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');
    if (['set-minutes', 'toggle-confidence', 'prof-weekly', 'set-theme'].indexOf(act) >= 0 && actions[act]) actions[act](el, ev);
  });
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.id === 'writing-editor') views.writing.updateCount();
    if (el.getAttribute && el.getAttribute('data-act') === 'admin-filter') {
      views.admin.filter = el.value;
      const pos = el.selectionStart;
      app.rerender();
      const nel = U.$('[data-act="admin-filter"]');
      if (nel) { nel.focus(); nel.setSelectionRange(pos, pos); }
    }
    if (el.getAttribute && el.getAttribute('data-act') === 'prof-target') {
      const lab = U.$('[data-target-label]');
      if (lab) lab.textContent = el.value + '%';
      ST.actions.setProfile({ targetScore: +el.value });
    }
  });
  document.addEventListener('blur', (ev) => {
    const el = ev.target;
    if (!el.getAttribute) return;
    if (el.getAttribute('data-act') === 'prof-name' && el.value.trim()) ST.actions.setProfile({ name: el.value.trim() });
    if (el.getAttribute('data-act') === 'prof-date' && el.value) ST.actions.setProfile({ examDate: el.value });
  }, true);

  /* ------------------------------ keyboard ------------------------------ */
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (U.$('#modal-host').innerHTML) { U.closeModal(); return; }
    }
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    const tr = global.E8.trainer && global.E8.trainer.session;
    const diag = global.E8.diagnostic && global.E8.diagnostic.active;
    const controller = tr ? tr.controller : (diag ? diag.controller : null);
    if (!controller) return;
    if (!inField && /^[1-6]$/.test(ev.key)) {
      ev.preventDefault();
      controller.selectIndex(+ev.key - 1);
    } else if (ev.key === 'Enter') {
      const btn = U.$('#main-action');
      if (btn && !btn.disabled) { ev.preventDefault(); btn.click(); }
    }
  });

  /* -------------------------------- theme ------------------------------- */
  function applyTheme() {
    const pref = st() ? st().settings.theme : 'system';
    const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0a0c18' : '#4f46e5');
  }
  function setTheme(v) { ST.actions.setSettings({ theme: v }); applyTheme(); }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  /* -------------------------------- boot -------------------------------- */
  async function boot() {
    const cl = CL();
    if (cl) { try { await cl.init(); } catch (e) { console.warn('[E8] konto Sowie Fiszki:', e); } }
    ST.load();
    if (cl) cl.afterLoad(st());
    applyTheme();
    ST.enrich();
    wrapTrainer();
    const role = st().profile.role;
    if (!location.hash) location.hash = role === 'parent' ? '#/parent' : role === 'teacher' ? '#/teacher' : (st().profile.onboarded ? '#/home' : '#/landing');
    window.addEventListener('hashchange', () => {
      if (app.focusMode) app.setFocusMode(false);
      app.closeWindow();   // także „wstecz” w telefonie
      app.render();
    });
    window.addEventListener('beforeunload', () => ST.save());
    app.render();
    if (!st().profile.onboarded && parseRoute().name === 'home') app.go('landing');
    if (cl) cl.start();
    global.__E8_DEBUG__ = /debug/.test(location.search);
    console.info('%cE8 English', 'font-weight:bold;color:#6366f1', '— tryb: ' + (cl ? cl.mode : 'lokalny') + '. Zadań w banku:', E.pool.length, '· umiejętności:', S.all.length);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
