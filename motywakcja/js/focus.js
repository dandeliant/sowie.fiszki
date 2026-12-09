/* =========================================================================
   focus.js — sesje skupienia (timer) i pomodoro.
   Czas liczony jest z różnicy Date.now() − startedAt, więc jest odporny na
   usypianie kart w tle i przetrwa odświeżenie strony.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store;

  const MIN_SESSION_SEC = 5; // krótsze kliknięcia START/STOP nie są zapisywane

  const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d; };
  function normalizeSession(x) {
    x = x && typeof x === 'object' ? x : {};
    const start = num(x.start, Date.now());
    const duration = Math.round(num(x.duration, 0));
    return {
      id: String(x.id || U.uid('fs')).slice(0, 80),
      taskId: String(x.taskId || '').slice(0, 80),
      taskTitle: String(x.taskTitle || 'Sesja ogólna').slice(0, 300),
      start, end: num(x.end, start + duration * 1000), duration,
      target: Math.round(num(x.target, 0))
    };
  }
  function normalizeRunning(r) {
    if (!r || typeof r !== 'object' || !num(r.startedAt, 0)) return null;
    return { startedAt: num(r.startedAt, Date.now()), taskId: String(r.taskId || ''), taskTitle: String(r.taskTitle || ''), target: Math.round(num(r.target, 0)), targetFrom: num(r.targetFrom, 0), celebrated: !!r.celebrated };
  }
  S.registerSection({
    key: 'focus',
    defaults: () => ({ sessions: [], running: null }),
    normalize: (raw) => ({
      sessions: (raw && Array.isArray(raw.sessions) ? raw.sessions : []).filter((x) => x && typeof x === 'object').map(normalizeSession),
      running: normalizeRunning(raw && raw.running)
    }),
    merge: (state, incoming, report) => {
      const ids = new Set(state.focus.sessions.map((s) => s.id));
      const add = incoming.focus.sessions.filter((s) => !ids.has(s.id));
      state.focus.sessions.push(...add);
      report.focus = add.length;
    }
  });

  const st = () => S.get().focus;
  function running() { return st().running; }
  function isRunning() { return !!st().running; }
  function elapsed(now) { const r = st().running; return r ? Math.max(0, Math.floor(((now || Date.now()) - r.startedAt) / 1000)) : 0; }
  /** Pozostały czas pomodoro w sekundach (null, gdy brak celu). */
  function remaining(now) {
    const r = st().running;
    if (!r || !r.target) return null;
    return Math.max(0, r.target - (elapsed(now) - (r.targetFrom || 0)));
  }

  /** Start sesji. opts: { taskId, minutes } — minutes ustawia cel pomodoro. */
  function start(opts) {
    opts = opts || {};
    const task = opts.taskId ? S.getTask(opts.taskId) : null;
    const f = st();
    if (f.running) {
      // Pomodoro w trakcie zwykłej sesji liczy się od teraz, nie od początku sesji
      if (opts.minutes) Object.assign(f.running, { target: opts.minutes * 60, targetFrom: elapsed(), celebrated: false });
      if (task) Object.assign(f.running, { taskId: task.id, taskTitle: task.title });
    } else {
      f.running = { startedAt: Date.now(), taskId: task ? task.id : '', taskTitle: task ? task.title : '', target: opts.minutes ? opts.minutes * 60 : 0, targetFrom: 0, celebrated: false };
    }
    S.commit('focus');
    return f.running;
  }
  /** Zatrzymuje sesję i zapisuje ją w historii. Zwraca zapisaną sesję albo null. */
  function stop() {
    const f = st();
    const r = f.running;
    if (!r) return null;
    const now = Date.now();
    const duration = Math.floor((now - r.startedAt) / 1000);
    f.running = null;
    let session = null;
    if (duration >= MIN_SESSION_SEC) {
      session = normalizeSession({ taskId: r.taskId, taskTitle: r.taskTitle || 'Sesja ogólna', start: r.startedAt, end: now, duration, target: r.target });
      f.sessions.unshift(session);
      if (Org.Progress) Org.Progress.award(`focus:${session.id}`, Math.floor(duration / 60));
    }
    S.commit('focus');
    return session;
  }
  /** Oznacza osiągnięcie celu pomodoro (bonus XP = liczba minut celu, raz). */
  function celebrate() {
    const r = st().running;
    if (!r || !r.target || r.celebrated) return 0;
    r.celebrated = true;
    const bonus = Math.round(r.target / 60);
    if (Org.Progress) Org.Progress.award(`pomodoro:${r.startedAt}:${r.targetFrom}`, bonus);
    S.commit('focus');
    return bonus;
  }
  function removeSession(id) {
    const f = st();
    f.sessions = f.sessions.filter((s) => s.id !== id);
    S.commit('focus');
  }

  const dayOf = (ts) => U.isoFromTimestamp(ts);
  function sessionsOn(iso) { return st().sessions.filter((s) => dayOf(s.start) === iso); }
  function secondsOn(iso) {
    let sec = sessionsOn(iso).reduce((a, s) => a + s.duration, 0);
    const r = st().running;
    if (r && dayOf(r.startedAt) === iso) sec += elapsed();
    return sec;
  }
  function summary(iso) {
    const list = sessionsOn(iso);
    const total = list.reduce((a, s) => a + s.duration, 0);
    return { total, count: list.length, avg: list.length ? Math.floor(total / list.length) : 0, longest: list.reduce((a, s) => Math.max(a, s.duration), 0) };
  }
  function fmtClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  function fmtShort(sec) {
    sec = Math.max(0, Math.floor(sec));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }
  function fmtMinutes(min) {
    min = Math.round(min);
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)} godz. ${min % 60 ? (min % 60) + ' min' : ''}`.trim();
  }

  Org.Focus = { running, isRunning, elapsed, remaining, start, stop, celebrate, removeSession, sessionsOn, secondsOn, summary, fmtClock, fmtShort, fmtMinutes, normalizeSession };
})(typeof window !== 'undefined' ? window : globalThis);
