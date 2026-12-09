/* =========================================================================
   progress.js — rozwój: punkty doświadczenia (XP), poziomy, osiągnięcia,
   seria aktywnych dni z żetonami zamrożenia oraz wyzwania.

   XP jest przyznawane za „klucze” (np. task:ID, habit:ID:dzień). Ten sam
   klucz nie da punktów drugi raz, a cofnięcie czynności odbiera punkty —
   odznaczanie i ponowne zaznaczanie nie pozwala „nabijać” XP.
   Starsze wpisy (ponad 90 dni) są scalane w sumy dzienne, by dane nie rosły.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store;

  const PRIORITY_XP = { low: 10, normal: 25, high: 50, urgent: 100 };
  const ARCHIVE_AFTER_DAYS = 90;
  const FREEZE_PER_MONTH = 2;

  const ACHIEVEMENTS = [
    { id: 'first_task', icon: 'check', name: 'Pierwszy krok', desc: 'Ukończ pierwsze zadanie', test: (c) => c.tasksDone >= 1 },
    { id: 'ten_tasks', icon: 'flag', name: 'Konsekwencja', desc: 'Ukończ 10 zadań', test: (c) => c.tasksDone >= 10 },
    { id: 'fifty_tasks', icon: 'layers', name: 'Niezawodność', desc: 'Ukończ 50 zadań', test: (c) => c.tasksDone >= 50 },
    { id: 'hundred', icon: 'trophy', name: 'Legenda', desc: 'Ukończ 100 zadań', test: (c) => c.tasksDone >= 100 },
    { id: 'streak_3', icon: 'bolt', name: 'Rozpęd', desc: '3 aktywne dni z rzędu', test: (c) => c.bestStreak >= 3 },
    { id: 'streak_7', icon: 'week', name: 'Pełny tydzień', desc: '7 aktywnych dni z rzędu', test: (c) => c.bestStreak >= 7 },
    { id: 'streak_30', icon: 'calendar', name: 'Nie do zatrzymania', desc: '30 aktywnych dni z rzędu', test: (c) => c.bestStreak >= 30 },
    { id: 'streak_100', icon: 'star', name: 'Sto dni', desc: '100 aktywnych dni z rzędu', test: (c) => c.bestStreak >= 100 },
    { id: 'deep_work', icon: 'target', name: 'Głęboka praca', desc: 'Jedna sesja skupienia trwająca co najmniej 60 minut', test: (c) => c.longestSession >= 3600 },
    { id: 'marathon', icon: 'hourglass', name: 'Maraton', desc: 'Jedna sesja skupienia trwająca co najmniej 4 godziny', test: (c) => c.longestSession >= 14400 },
    { id: 'level_5', icon: 'sparkle', name: 'Poziom 5', desc: 'Osiągnij poziom 5', test: (c) => c.level >= 5 },
    { id: 'level_10', icon: 'sparkle', name: 'Poziom 10', desc: 'Osiągnij poziom 10', test: (c) => c.level >= 10 },
    { id: 'level_25', icon: 'trophy', name: 'Mistrzostwo', desc: 'Osiągnij poziom 25', test: (c) => c.level >= 25 },
    { id: 'journalist', icon: 'note', name: 'Kronikarz', desc: '10 wpisów w dzienniku', test: (c) => c.journal >= 10 },
    { id: 'early_bird', icon: 'sunrise', name: 'Ranny ptaszek', desc: 'Sesja skupienia rozpoczęta przed 7:00', test: (c) => c.earlySession },
    { id: 'night_owl', icon: 'moon', name: 'Nocna sowa', desc: 'Sesja skupienia rozpoczęta po 23:00', test: (c) => c.lateSession },
    { id: 'weekly_review', icon: 'agenda', name: 'Tydzień pod kontrolą', desc: 'Wykonaj przegląd tygodnia', test: (c) => c.weeklyReviews >= 1 },
    { id: 'habit_21', icon: 'leaf', name: 'Nawyk zbudowany', desc: 'Seria 21 dni jednego nawyku', test: (c) => c.bestHabitStreak >= 21 },
    { id: 'hydrated', icon: 'water', name: 'Nawodniony', desc: 'Cel 2 litrów wody przez 7 dni', test: (c) => c.fullWaterDays >= 7 },
    { id: 'challenger', icon: 'flag', name: 'Wyzwanie przyjęte', desc: 'Ukończ dowolne wyzwanie', test: (c) => c.challengesDone >= 1 }
  ];

  const CHALLENGES = [
    { id: 'tasks7', name: '7 dni bez wymówek', days: 7, icon: 'check', desc: 'Każdego dnia co najmniej jedno ukończone zadanie.', test: (d) => Org.Rituals.tasksDoneOn(d) >= 1 },
    { id: 'focus30', name: '30 dni głębokiej pracy', days: 30, icon: 'target', desc: 'Każdego dnia co najmniej 30 minut skupionej pracy.', test: (d) => (Org.Focus ? Org.Focus.secondsOn(d) : 0) >= 1800 },
    { id: 'journal21', name: '21 dni dziennika', days: 21, icon: 'note', desc: 'Codzienny wpis w dzienniku — nawyk refleksji.', test: (d) => (Org.Journal ? Org.Journal.entriesOn(d).length : 0) >= 1 },
    { id: 'water14', name: '14 dni nawodnienia', days: 14, icon: 'water', desc: 'Codziennie 8 szklanek wody — dbaj o głos.', test: (d) => (Org.Habits ? Org.Habits.waterCount(d) : 0) >= 8 },
    { id: 'evening10', name: '10 wieczornych podsumowań', days: 10, icon: 'moon', desc: 'Codziennie zamknij dzień krótkim podsumowaniem.', test: (d) => !!S.get().rituals.evening[d] }
  ];

  /* ---------- Dane ---------- */
  S.registerSection({
    key: 'progress',
    defaults: () => ({ awards: {}, archive: {}, achievements: {}, freeze: { tokens: FREEZE_PER_MONTH, month: '', used: [], declined: [] }, challenges: [] }),
    normalize: (raw) => {
      raw = raw && typeof raw === 'object' ? raw : {};
      const awards = {};
      Object.keys(raw.awards || {}).forEach((k) => {
        const a = raw.awards[k];
        if (a && U.isISO(a.day) && Number.isFinite(Number(a.xp))) awards[String(k).slice(0, 160)] = { xp: Math.round(Number(a.xp)), day: a.day };
      });
      const archive = {};
      Object.keys(raw.archive || {}).forEach((d) => { if (U.isISO(d) && Number.isFinite(Number(raw.archive[d]))) archive[d] = Math.round(Number(raw.archive[d])); });
      const ach = {};
      Object.keys(raw.achievements || {}).forEach((id) => { if (ACHIEVEMENTS.some((a) => a.id === id)) ach[id] = Number(raw.achievements[id]) || Date.now(); });
      const f = raw.freeze && typeof raw.freeze === 'object' ? raw.freeze : {};
      return {
        awards, archive, achievements: ach,
        freeze: {
          tokens: Math.max(0, Math.min(FREEZE_PER_MONTH, Number.isFinite(Number(f.tokens)) ? Math.round(Number(f.tokens)) : FREEZE_PER_MONTH)),
          month: /^\d{4}-\d{2}$/.test(f.month || '') ? f.month : '',
          used: (Array.isArray(f.used) ? f.used : []).filter(U.isISO),
          declined: (Array.isArray(f.declined) ? f.declined : []).filter(U.isISO)
        },
        challenges: (Array.isArray(raw.challenges) ? raw.challenges : []).filter((c) => c && CHALLENGES.some((t) => t.id === c.template)).map((c) => ({
          id: String(c.id || U.uid('ch')).slice(0, 80), template: c.template, startDate: U.isISO(c.startDate) ? c.startDate : U.today(),
          status: ['active', 'done', 'failed', 'cancelled'].includes(c.status) ? c.status : 'active', endedAt: Number(c.endedAt) || null
        }))
      };
    },
    merge: (state, incoming) => {
      Object.keys(incoming.progress.awards).forEach((k) => { if (!state.progress.awards[k]) state.progress.awards[k] = incoming.progress.awards[k]; });
      Object.keys(incoming.progress.archive).forEach((d) => { if (!state.progress.archive[d]) state.progress.archive[d] = incoming.progress.archive[d]; });
      Object.keys(incoming.progress.achievements).forEach((k) => { if (!state.progress.achievements[k]) state.progress.achievements[k] = incoming.progress.achievements[k]; });
    }
  });

  const P = () => S.get().progress;
  const events = { levelUp: [], achievement: [], challenge: [] };
  function on(name, fn) { events[name].push(fn); }
  function fire(name, payload) { events[name].forEach((fn) => { try { fn(payload); } catch (e) { console.error(e); } }); }
  const enabled = () => S.get().settings.gamification !== false;

  /* ---------- XP i poziomy ---------- */
  const xpForLevel = (lvl) => 100 * lvl * lvl;
  function levelFromXP(xp) { let lvl = 1; while (xp >= xpForLevel(lvl)) lvl++; return lvl; }
  function totalXP() {
    const p = P();
    let sum = 0;
    Object.values(p.archive).forEach((v) => { sum += v; });
    Object.values(p.awards).forEach((a) => { sum += a.xp; });
    return Math.max(0, sum);
  }
  function level() { return levelFromXP(totalXP()); }
  function levelInfo() {
    const xp = totalXP(), lvl = levelFromXP(xp);
    const prev = lvl === 1 ? 0 : xpForLevel(lvl - 1);
    const need = xpForLevel(lvl) - prev;
    return { xp, level: lvl, have: xp - prev, need, percent: Math.min(100, Math.round(((xp - prev) / need) * 100)) };
  }
  function xpOn(iso) {
    const p = P();
    let sum = p.archive[iso] || 0;
    Object.values(p.awards).forEach((a) => { if (a.day === iso) sum += a.xp; });
    return sum;
  }
  /** Przyznaje XP raz na klucz. Zwraca liczbę przyznanych punktów. */
  function award(key, xp) {
    xp = Math.round(Number(xp) || 0);
    if (xp <= 0 || P().awards[key]) return 0;
    const before = level();
    P().awards[key] = { xp, day: U.today() };
    const after = level();
    if (after > before && enabled()) fire('levelUp', { level: after });
    return xp;
  }
  /** Odbiera XP przyznane za klucz (np. cofnięcie ukończenia). */
  function revoke(key) {
    const a = P().awards[key];
    if (!a) return 0;
    delete P().awards[key];
    return a.xp;
  }
  function compact(today) {
    const limit = U.addDays(today || U.today(), -ARCHIVE_AFTER_DAYS);
    const p = P();
    Object.keys(p.awards).forEach((k) => {
      const a = p.awards[k];
      if (a.day < limit && !/^(task|ach|challenge|mbg):/.test(k)) { p.archive[a.day] = (p.archive[a.day] || 0) + a.xp; delete p.awards[k]; }
    });
  }
  /** XP za zadanie: własne punkty (10/25/50/100) albo automatycznie wg priorytetu. */
  const taskXP = (t) => (S.TASK_POINTS.includes(Number(t.points)) ? Number(t.points) : PRIORITY_XP[t.priority] || 25);

  /* ---------- Aktywne dni i seria ---------- */
  function activityDays() {
    const st = S.get();
    const days = new Set();
    st.tasks.forEach((t) => { if (t.status === 'done' && t.completedAt) days.add(U.isoFromTimestamp(t.completedAt)); });
    (st.focus ? st.focus.sessions : []).forEach((s) => { if (s.duration >= 60) days.add(U.isoFromTimestamp(s.start)); });
    (st.journal || []).forEach((j) => days.add(U.isoFromTimestamp(j.date)));
    (st.habits ? st.habits.list : []).forEach((h) => { if (h.type === 'daily') h.doneDates.forEach((d) => days.add(d)); });
    if (st.rituals) { Object.keys(st.rituals.morning).forEach((d) => days.add(d)); Object.keys(st.rituals.rescue).forEach((d) => days.add(d)); }
    return days;
  }
  function streak(today) {
    today = today || U.today();
    const days = activityDays();
    P().freeze.used.forEach((d) => days.add(d));
    let d = days.has(today) ? today : U.addDays(today, -1);
    let current = 0;
    while (days.has(d)) { current++; d = U.addDays(d, -1); }
    let best = 0, run = 0, prev = '';
    [...days].sort().forEach((day) => { run = prev && U.diffDays(prev, day) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = day; });
    return { current, best, activeToday: days.has(today) };
  }
  /** Odnawia żetony w nowym miesiącu i sprawdza, czy wczorajsza przerwa grozi utratą serii. */
  function freezeCheck(today) {
    today = today || U.today();
    const f = P().freeze;
    const month = today.slice(0, 7);
    if (f.month !== month) { f.month = month; f.tokens = FREEZE_PER_MONTH; }
    const yesterday = U.addDays(today, -1);
    const days = activityDays();
    f.used.forEach((d) => days.add(d));
    if (days.has(yesterday) || f.declined.includes(yesterday) || f.tokens <= 0) return null;
    // Seria zakończona przedwczoraj — ile dni by przepadło
    let d = U.addDays(today, -2), atRisk = 0;
    while (days.has(d)) { atRisk++; d = U.addDays(d, -1); }
    return atRisk >= 2 ? { day: yesterday, streak: atRisk, tokens: f.tokens } : null;
  }
  function useFreeze(day) {
    const f = P().freeze;
    if (f.tokens <= 0 || f.used.includes(day)) return false;
    f.tokens--;
    f.used.push(day);
    S.commit('freeze');
    return true;
  }
  function declineFreeze(day) { if (!P().freeze.declined.includes(day)) P().freeze.declined.push(day); S.commit('freeze'); }

  /* ---------- Wyzwania ---------- */
  const template = (id) => CHALLENGES.find((c) => c.id === id);
  /** Postęp liczony z danych: kolejne dni od startu; brak dnia (poza dzisiejszym) kończy wyzwanie niepowodzeniem. */
  function challengeProgress(c, today) {
    today = today || U.today();
    const t = template(c.template);
    let done = 0, failedOn = '';
    for (let d = c.startDate; d <= today && done < t.days; d = U.addDays(d, 1)) {
      if (t.test(d)) done++;
      else if (d < today) { failedOn = d; break; }
    }
    return { done, days: t.days, percent: Math.round((done / t.days) * 100), failedOn, complete: done >= t.days };
  }
  function startChallenge(templateId) {
    if (P().challenges.some((c) => c.template === templateId && c.status === 'active')) throw new Error('To wyzwanie już trwa.');
    const c = { id: U.uid('ch'), template: templateId, startDate: U.today(), status: 'active', endedAt: null };
    P().challenges.push(c);
    S.commit('challenge');
    return c;
  }
  function cancelChallenge(id) {
    const c = P().challenges.find((x) => x.id === id);
    if (c && c.status === 'active') { c.status = 'cancelled'; c.endedAt = Date.now(); S.commit('challenge'); }
  }

  /* ---------- Osiągnięcia ---------- */
  function context() {
    const st = S.get();
    const sessions = st.focus ? st.focus.sessions : [];
    const hourOf = (s) => +U.nowWarsaw(new Date(s.start)).time.slice(0, 2);
    const habits = st.habits ? st.habits.list : [];
    return {
      tasksDone: st.tasks.filter((t) => t.status === 'done').length,
      bestStreak: streak().best,
      longestSession: sessions.reduce((a, s) => Math.max(a, s.duration), 0),
      level: level(),
      journal: (st.journal || []).length,
      earlySession: sessions.some((s) => hourOf(s) < 7),
      lateSession: sessions.some((s) => hourOf(s) >= 23),
      weeklyReviews: st.rituals ? Object.keys(st.rituals.weekly).length : 0,
      bestHabitStreak: habits.reduce((a, h) => { let best = 0, run = 0, prev = ''; h.doneDates.forEach((d) => { run = prev && U.diffDays(prev, d) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; }); return Math.max(a, h.type === 'daily' ? best : 0); }, 0),
      fullWaterDays: st.habits ? Object.keys(st.habits.hydration).filter((d) => st.habits.hydration[d].every(Boolean)).length : 0,
      challengesDone: P().challenges.filter((c) => c.status === 'done').length
    };
  }

  /**
   * Przegląd po każdej zmianie danych: kończy wyzwania, odblokowuje osiągnięcia.
   * Zapisuje tylko wtedy, gdy coś się zmieniło (brak pętli odświeżania).
   */
  let evaluating = false;
  function evaluate() {
    if (evaluating) return false;
    evaluating = true;
    let changed = false;
    try {
      const today = U.today();
      P().challenges.filter((c) => c.status === 'active').forEach((c) => {
        const pr = challengeProgress(c, today);
        if (pr.complete) {
          c.status = 'done'; c.endedAt = Date.now();
          award(`challenge:${c.id}`, 500);
          changed = true;
          fire('challenge', { challenge: c, template: template(c.template), status: 'done' });
        } else if (pr.failedOn) {
          c.status = 'failed'; c.endedAt = Date.now();
          changed = true;
          fire('challenge', { challenge: c, template: template(c.template), status: 'failed' });
        }
      });
      let ctx = context();
      ACHIEVEMENTS.forEach((a) => {
        if (P().achievements[a.id] || !a.test(ctx)) return;
        P().achievements[a.id] = Date.now();
        award(`ach:${a.id}`, 50);
        changed = true;
        if (enabled()) fire('achievement', a);
        ctx = context();
      });
      if (changed) S.commit('progress');
    } finally {
      evaluating = false;
    }
    return changed;
  }

  // Ukończenie zadania daje XP (własne punkty albo wg priorytetu); cofnięcie je odbiera
  S.onTaskStatus((task, change) => {
    if (change.completed) award(`task:${task.id}`, taskXP(task));
    if (change.uncompleted) revoke(`task:${task.id}`);
  });

  Org.Progress = {
    ACHIEVEMENTS, CHALLENGES, PRIORITY_XP, xpForLevel, levelFromXP, totalXP, level, levelInfo, xpOn, award, revoke, compact, taskXP,
    activityDays, streak, freezeCheck, useFreeze, declineFreeze, challengeProgress, startChallenge, cancelChallenge, template,
    evaluate, on, enabled
  };
})(typeof window !== 'undefined' ? window : globalThis);
