/* =========================================================================
   🎓 E8 English — konto Sowie Fiszki (Supabase, migracja #110 e8-english.sql)

   • Tryby: 'guest' (bez konta — postęp tylko w tej przeglądarce, plan Free),
     'account' (zalogowany w Sowich Fiszkach — postęp na koncie, plan z bazy),
     'demo' (podgląd z przykładowymi danymi — sessionStorage 'e8.demo', nic nie
     zapisuje na koncie). Klucz stanu: gość 'e8.state.v1', konto 'e8.state.v1.<id>',
     demo 'e8.demo.state' (store.setKey).
   • Plan: e8_status() — 'free' | 'premium' | 'family' (7 dni gratis raz na konto,
     plan włączony przez administratora, E8 Family rodzica dla 3 dzieci, admin).
     NIEZALEŻNY od Premium Sowich Fiszek i promocji do 31.01.2027.
   • Zapis: każdy zapis stanu (store.onSave) → wysyłka całego stanu (bez analytics,
     ostatnie 300 odpowiedzi) + skrótu do paneli rodzica / nauczyciela przez
     e8_save — 15 s po ostatniej zmianie, najpóźniej co 90 s, od razu przy ukryciu
     karty. Wersja (rev) z konta: zapis z innego urządzenia → CONFLICT → scalenie
     (merge) i ponowny zapis. Meta: localStorage 'e8.sync.<id>' = {rev, dirty, status}.
   • Po zalogowaniu postęp z próby bez konta przechodzi na konto (gdy konto nie ma
     jeszcze danych E8).
   ========================================================================= */
(function (global) {
  'use strict';

  const LOGIN_URL = 'index.html?redirect=e8english.html';
  const GUEST_KEY = 'e8.state.v1', DEMO_KEY = 'e8.demo.state', DEMO_FLAG = 'e8.demo';
  const IDLE = 15000, MAX_WAIT = 90000, CHECK_GAP = 60000, PEOPLE_TTL = 5 * 60000;
  const RETRY = [10000, 30000, 60000, 120000, 300000];
  const CLOUD_ATTEMPTS = 300, CLOUD_SESSIONS = 60, SUM_DAYS = 70;

  let sb = null, meta = { rev: 0, dirty: false }, timer = null, firstAt = 0;
  let pushing = false, again = false, retryN = 0, lastCheck = 0, checking = false, locked = false;
  let changeSeq = 0, people = null, peopleAt = 0, peopleLoading = null, pendingToast = null;

  const C = {
    mode: 'guest',
    user: null,          // {id, login, isAdmin, isTeacher, isParent}
    status: null,        // ostatni wynik e8_status
    sync: 'off',
    loginUrl: LOGIN_URL,
    demoRole: null
  };

  /* ------------------------------ pomocnicze ----------------------------- */
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* */ } };
  const ssGet = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const ssSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* */ } };
  const ssDel = (k) => { try { sessionStorage.removeItem(k); } catch (e) { /* */ } };
  const json = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const errMsg = (e) => ((e && e.message) || '') + ' ' + ((e && e.code) || '') + ' ' + ((e && e.details) || '');
  const isMissing = (e) => /e8_|PGRST202|42883|does not exist|Could not find the function/.test(errMsg(e));
  const isAuthErr = (e) => /AUTH|JWT|401|42501/.test(errMsg(e)) && !/NOT_ADMIN/.test(errMsg(e));
  const isNet = (e) => !navigator.onLine || /fetch|network|Failed to|Load failed|NetworkError|timeout/i.test(errMsg(e));
  const KM = () => 'e8.sync.' + C.user.id;
  const KS = () => 'e8.state.v1.' + C.user.id;
  const saveMeta = () => { if (C.user) lsSet(KM(), JSON.stringify(meta)); };
  const ST = () => global.E8 && global.E8.store;
  const app = () => global.E8 && global.E8.app;
  const ui = () => global.E8 && global.E8.ui;
  const toast = (o) => { const U = ui(); if (U && U.toast) U.toast(o); else pendingToast = o; };

  async function rpc(name, args) {
    if (!sb) throw new Error('NO_CLIENT');
    const { data, error } = await sb.rpc(name, args || {});
    if (error) throw error;
    return data;
  }
  const meaningful = (s) => !!(s && s.profile && (s.profile.onboarded || (s.stats && s.stats.totalAnswers > 0)));
  const dayKey = (d) => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const ms = (v) => { const t = v ? Date.parse(v) : NaN; return isNaN(t) ? 0 : t; };

  /* ---------------------------- scalanie stanów -------------------------- */
  // a = stan z tej przeglądarki (ma pierwszeństwo w ustawieniach), b = stan z konta
  function unionBy(a, b, key, pick) {
    const m = new Map();
    (b || []).forEach((x) => { if (x && x[key] != null) m.set(x[key], x); });
    (a || []).forEach((x) => {
      if (!x || x[key] == null) return;
      const y = m.get(x[key]);
      m.set(x[key], y && pick ? pick(x, y) : x);
    });
    return Array.from(m.values());
  }
  const RANK = { todo: 0, progress: 1, mastered: 2 };
  function merge(a, b) {
    if (!b || typeof b !== 'object') return a;
    if (!a || typeof a !== 'object') return b;
    const out = Object.assign({}, b, a);
    // profil: jeśli tylko na koncie uczeń przeszedł start — bierzemy profil z konta
    out.profile = (!(a.profile && a.profile.onboarded) && b.profile && b.profile.onboarded)
      ? Object.assign({}, a.profile, b.profile) : Object.assign({}, b.profile, a.profile);
    out.settings = Object.assign({}, b.settings, a.settings);
    // umiejętności: rekord z większą liczbą prób (przy remisie — świeższy)
    const recs = Object.assign({}, b.records || {});
    Object.keys(a.records || {}).forEach((k) => {
      const x = a.records[k], y = recs[k];
      if (!y || (x.attempts || 0) > (y.attempts || 0) || ((x.attempts || 0) === (y.attempts || 0) && ms(x.lastAt) >= ms(y.lastAt))) recs[k] = x;
    });
    out.records = recs;
    out.attempts = unionBy(a.attempts, b.attempts, 'id').sort((x, y) => ms(x.at) - ms(y.at)).slice(-1500);
    out.sessions = unionBy(a.sessions, b.sessions, 'id').sort((x, y) => ms(y.finishedAt) - ms(x.finishedAt)).slice(0, 100);
    out.examAttempts = unionBy(a.examAttempts, b.examAttempts, 'id').sort((x, y) => ms(y.finishedAt) - ms(x.finishedAt));
    out.writingAttempts = unionBy(a.writingAttempts, b.writingAttempts, 'id').sort((x, y) => ms(y.at) - ms(x.at));
    out.bossWins = unionBy((a.bossWins || []).map((w) => Object.assign({ _k: w.bossId + '|' + w.at }, w)),
      (b.bossWins || []).map((w) => Object.assign({ _k: w.bossId + '|' + w.at }, w)), '_k')
      .sort((x, y) => ms(x.at) - ms(y.at)).map((w) => { const c = Object.assign({}, w); delete c._k; return c; });
    out.mistakes = unionBy(a.mistakes, b.mistakes, 'id', (x, y) => {
      const better = (RANK[y.status] || 0) > (RANK[x.status] || 0) ? y : x;
      return Object.assign({}, better, { reviews: Math.max(x.reviews || 0, y.reviews || 0) });
    }).sort((x, y) => ms(y.at) - ms(x.at)).slice(0, 120);
    out.xp = Math.max(a.xp || 0, b.xp || 0);
    // seria: dzień ostatniej nauki — nowszy; rekord serii — większy
    const sa = a.streak || {}, sbk = b.streak || {};
    const later = (sa.lastActiveDay || '') >= (sbk.lastActiveDay || '') ? sa : sbk;
    out.streak = Object.assign({}, later, { best: Math.max(sa.best || 0, sbk.best || 0), current: later.current || 0 });
    // osiągnięcia: suma (wcześniejsza data)
    const ach = Object.assign({}, a.achievements || {});
    Object.keys(b.achievements || {}).forEach((k) => {
      if (!ach[k] || ms(b.achievements[k].unlockedAt) < ms(ach[k].unlockedAt)) ach[k] = b.achievements[k];
    });
    out.achievements = ach;
    // statystyki: dni — wpis z większą liczbą odpowiedzi; liczniki — większe
    const sa2 = a.stats || {}, sb2 = b.stats || {};
    const days = Object.assign({}, sb2.days || {});
    Object.keys(sa2.days || {}).forEach((k) => {
      const x = sa2.days[k], y = days[k];
      if (!y || (x.answers || 0) > (y.answers || 0) || ((x.answers || 0) === (y.answers || 0) && (x.minutes || 0) >= (y.minutes || 0))) days[k] = x;
    });
    const sum = (f) => Object.keys(days).reduce((t, k) => t + (days[k][f] || 0), 0);
    const counters = Object.assign({}, sb2.counters || {});
    Object.keys(sa2.counters || {}).forEach((k) => { counters[k] = Math.max(sa2.counters[k] || 0, counters[k] || 0); });
    out.stats = Object.assign({}, sb2, sa2, {
      days, counters,
      totalAnswers: Math.max(sa2.totalAnswers || 0, sb2.totalAnswers || 0, sum('answers')),
      totalCorrect: Math.max(sa2.totalCorrect || 0, sb2.totalCorrect || 0, sum('correct')),
      totalMinutes: Math.max(sa2.totalMinutes || 0, sb2.totalMinutes || 0, sum('minutes'))
    });
    out.forecastHistory = unionBy((a.forecastHistory || []), (b.forecastHistory || []), 'at')
      .sort((x, y) => ms(x.at) - ms(y.at)).slice(-120);
    const today = dayKey(Date.now());
    out.missions = (a.missions && a.missions.day === today) ? a.missions : (b.missions || a.missions || null);
    out.recentQuestionIds = Array.from(new Set((a.recentQuestionIds || []).concat(b.recentQuestionIds || []))).slice(0, 60);
    out.analytics = a.analytics || [];
    out.activeSession = a.activeSession || b.activeSession || null;
    out.version = 1;
    return out;
  }

  /** Kopia z konta + stan z tej przeglądarki. dirty = są tu niewysłane zmiany (wtedy
   *  ustawienia i profil z tej przeglądarki mają pierwszeństwo; inaczej — z konta). */
  function mergeRemote(local, remote, dirty) {
    if (!local) return Object.assign({}, remote, { analytics: [] });
    const m = dirty ? merge(local, remote) : merge(remote, local);
    m.analytics = local.analytics || [];
    m.activeSession = local.activeSession || remote.activeSession || null;
    return m;
  }

  /* ------------------------- kopia na konto + skrót ----------------------- */
  function cloudData(s) {
    const d = Object.assign({}, s);
    delete d.analytics;
    d.attempts = (s.attempts || []).slice(-CLOUD_ATTEMPTS);
    d.sessions = (s.sessions || []).slice(0, CLOUD_SESSIONS);
    return d;
  }
  const r3 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
  function summaryOf(s) {
    const recs = {};
    Object.keys(s.records || {}).forEach((k) => {
      const r = s.records[k];
      if (!r || !r.attempts) return;
      recs[k] = {
        skillId: k, perf: r3(r.perf), attempts: r3(r.attempts), correct: r3(r.correct), avgDifficulty: r3(r.avgDifficulty),
        calibration: r3(r.calibration), examAttempts: r.examAttempts || 0, examPerf: r3(r.examPerf),
        recentErrors: r3(r.recentErrors), misconceptions: r.misconceptions || 0, lastAt: r.lastAt, history: [],
        srs: r.srs ? { stage: r.srs.stage || 0, nextReviewAt: r.srs.nextReviewAt || null, lastReviewedAt: r.srs.lastReviewedAt || null } : { stage: 0 }
      };
    });
    const days = {}, cut = dayKey(Date.now() - SUM_DAYS * 864e5);
    Object.keys((s.stats && s.stats.days) || {}).forEach((k) => { if (k >= cut) days[k] = s.stats.days[k]; });
    const lastAt = (s.attempts || []).length ? s.attempts[s.attempts.length - 1].at : null;
    return {
      v: 1,
      profile: {
        name: s.profile.name, targetScore: s.profile.targetScore, examDate: s.profile.examDate,
        dailyMinutes: s.profile.dailyMinutes, onboarded: !!s.profile.onboarded
      },
      records: recs,
      stats: {
        totalAnswers: s.stats.totalAnswers || 0, totalCorrect: s.stats.totalCorrect || 0,
        totalMinutes: s.stats.totalMinutes || 0, days, counters: s.stats.counters || {}
      },
      streak: s.streak, xp: s.xp || 0,
      forecastHistory: (s.forecastHistory || []).slice(-40),
      examAttempts: (s.examAttempts || []).slice(0, 8).map((e) => ({ id: e.id, formatId: e.formatId, percent: e.percent, points: e.points, maxPoints: e.maxPoints, finishedAt: e.finishedAt })),
      mistakesOpen: (s.mistakes || []).filter((m) => m.status !== 'mastered').length,
      lastAt
    };
  }
  /** Skrót z konta → obiekt w kształcie stanu (dla widoków rodzica / nauczyciela). */
  function stateFromSummary(sum, name) {
    const E = global.E8.engine;
    const S = ST();
    const st = S.blankState(name);
    if (sum) {
      Object.assign(st.profile, sum.profile || {}, { name: name || (sum.profile && sum.profile.name) || 'Uczeń' });
      st.records = sum.records || {};
      Object.assign(st.stats, sum.stats || {});
      st.stats.days = (sum.stats && sum.stats.days) || {};
      st.stats.counters = Object.assign({}, st.stats.counters, (sum.stats && sum.stats.counters) || {});
      st.streak = Object.assign({}, st.streak, sum.streak || {});
      st.xp = sum.xp || 0;
      st.forecastHistory = sum.forecastHistory || [];
      st.examAttempts = sum.examAttempts || [];
      st.lastAt = sum.lastAt || null;
      st.mistakesOpen = sum.mistakesOpen || 0;
    }
    S.enrichOther(st);
    st._rollup = E.rollup(st.records);
    return st;
  }

  /* ------------------------------ wskaźnik -------------------------------- */
  const LABELS = {
    off: ['', '', ''],
    guest: ['💾', 'Tylko ta przeglądarka', 'Bez konta postęp jest zapisany tylko w tej przeglądarce. Zaloguj się, aby zachować go na koncie Sowie Fiszki.'],
    demo: ['👀', 'Podgląd demo', 'Przykładowe dane — nic nie zapisuje się na koncie.'],
    ok: ['✓', 'Zapisano', 'Postęp jest zapisany na Twoim koncie Sowie Fiszki.'],
    pending: ['⏳', 'Zapisuję…', 'Postęp zapisze się na koncie za chwilę.'],
    saving: ['⏳', 'Zapisuję…', 'Zapisuję postęp na Twoim koncie.'],
    offline: ['☁️', 'Offline', 'Brak połączenia — postęp jest bezpieczny w tej przeglądarce i zapisze się na koncie, gdy wróci internet.'],
    error: ['⚠️', 'Błąd zapisu', 'Nie udało się zapisać na koncie — spróbuję ponownie.'],
    big: ['⚠️', 'Za dużo danych', 'Postęp jest zbyt duży, aby zapisać go na koncie. Jest bezpieczny w tej przeglądarce.'],
    migration: ['⚠️', 'Wymaga migracji #110', 'Administrator musi uruchomić migrację #110 (e8-english.sql) w Supabase. Do tego czasu postęp jest tylko w tej przeglądarce.'],
    login: ['⚠️', 'Zaloguj się ponownie', 'Sesja wygasła — zaloguj się ponownie w Sowich Fiszkach. Postęp jest bezpieczny w tej przeglądarce.'],
    account: ['⚠️', 'Inne konto', 'W tej przeglądarce zalogowano się na inne konto Sowie Fiszki — odśwież stronę.']
  };
  function setSync(k) {
    C.sync = k;
    document.querySelectorAll('[data-e8-sync]').forEach((el) => { el.outerHTML = chipHTML(); });
  }
  function chipHTML() {
    const L = LABELS[C.sync] || LABELS.off;
    if (!L[1]) return '<span data-e8-sync hidden></span>';
    const href = (C.sync === 'guest' || C.sync === 'login') ? LOGIN_URL : null;
    const inner = `<span aria-hidden="true">${L[0]}</span> ${esc(L[1])}`;
    return href
      ? `<a data-e8-sync class="e8-sync" data-kind="${C.sync}" href="${href}" title="${esc(L[2])}">${inner}</a>`
      : `<span data-e8-sync class="e8-sync" data-kind="${C.sync}" title="${esc(L[2])}" role="status">${inner}</span>`;
  }

  /* --------------------------------- start -------------------------------- */
  function applyStatus(s) {
    C.status = s;
    C.user.login = s.login || C.user.login || null;
    C.user.isAdmin = !!s.is_admin;
    C.user.isTeacher = !!s.is_teacher;
    C.user.isParent = !!s.is_parent;
    meta.status = { plan: s.plan, reason: s.reason, expires_at: s.expires_at, trial_ends_at: s.trial_ends_at,
      is_admin: s.is_admin, is_teacher: s.is_teacher, is_parent: s.is_parent, login: s.login, at: Date.now() };
  }
  function readLocal() { return json(lsGet(KS()), null); }
  function writeLocal(s) { lsSet(KS(), JSON.stringify(s)); }

  async function init() {
    const S = ST();
    if (ssGet(DEMO_FLAG)) {
      C.mode = 'demo'; C.demoRole = ssGet(DEMO_FLAG); C.sync = 'demo';
      S.setKey(DEMO_KEY);
      return;
    }
    lsDel(DEMO_KEY); // resztki podglądu (zapis przy zamykaniu strony po „Zakończ podgląd”)
    sb =(global.supabase && typeof global.supabase.from === 'function') ? global.supabase : null;
    let session = null;
    if (sb) { try { session = (await sb.auth.getSession()).data.session; } catch (e) { session = null; } }
    if (!session) {
      C.mode = 'guest'; C.sync = 'guest';
      S.setKey(GUEST_KEY);
      return;
    }
    C.mode = 'account';
    C.user = { id: session.user.id, login: null, isAdmin: false, isTeacher: false, isParent: false };
    meta = Object.assign({ rev: 0, dirty: false }, json(lsGet(KM()), {}) || {});
    S.setKey(KS());

    let s = null;
    try { s = await rpc('e8_status'); }
    catch (e) {
      if (isMissing(e)) {
        C.sync = 'migration';
        await rolesFromProfile();
      } else {
        C.sync = isNet(e) ? 'offline' : 'error';
        if (meta.status) Object.assign(C.user, { login: meta.status.login, isAdmin: !!meta.status.is_admin, isTeacher: !!meta.status.is_teacher, isParent: !!meta.status.is_parent });
        retryLater();
      }
      return;
    }
    applyStatus(s);
    C.sync = 'ok';

    let local = readLocal();
    try {
      if (s.rev > 0 && (s.rev !== meta.rev || !local)) {
        const remote = await rpc('e8_load');
        if (remote && remote.data) {
          local = mergeRemote(local, remote.data, meta.dirty);
          meta.rev = remote.rev;
          writeLocal(local);
        }
      } else if (s.rev === 0) {
        if (meta.rev > 0 && local) {
          // dane E8 na koncie wyczyszczono (np. na innym urządzeniu) — tu też zaczynamy od nowa
          lsDel(KS()); local = null; meta.dirty = false;
          pendingToast = { emoji: '🗑️', title: 'Dane E8 na koncie zostały wyczyszczone', text: 'Zaczynasz od nowa.' };
        }
        meta.rev = 0;
        if (!local) {
          const guest = json(lsGet(GUEST_KEY), null);
          if (meaningful(guest)) {
            writeLocal(guest); lsDel(GUEST_KEY); local = guest;
            pendingToast = { emoji: '📥', title: 'Postęp z próby zapisany na koncie', text: 'To, co zrobiłeś(-aś) bez logowania, jest teraz na Twoim koncie Sowie Fiszki.' };
          }
        }
        if (meaningful(local)) meta.dirty = true;
      }
    } catch (e) {
      if (isMissing(e)) C.sync = 'migration';
      else { C.sync = isNet(e) ? 'offline' : 'error'; retryLater(); }
    }
    meta.at = Date.now();
    saveMeta();
    lastCheck = Date.now();
  }

  // bez migracji #110: role z profilu (żeby panele i nawigacja pasowały do konta)
  async function rolesFromProfile() {
    try {
      const { data } = await sb.from('profiles').select('*').eq('id', C.user.id).maybeSingle();
      if (data) Object.assign(C.user, { login: data.username || null, isAdmin: !!data.is_admin, isTeacher: !!data.is_teacher, isParent: !!data.is_parent });
    } catch (e) { /* bez ról */ }
  }

  function accountRole() {
    if (!C.user) return 'student';
    if (C.user.isTeacher) return 'teacher';
    if (C.user.isParent) return 'parent';
    return 'student';
  }
  /** Po store.load(): plan, rola i imię z konta (bez zapisu — to nie zmiana ucznia). */
  function afterLoad(s) {
    if (!s || !s.profile) return;
    if (C.mode === 'demo') return;
    if (C.mode === 'guest') {
      s.profile.plan = 'free';
      s.profile.role = 'student';
      return;
    }
    s.profile.plan = currentPlan();
    const role = accountRole();
    if (!C.user.isAdmin || ['student', 'parent', 'teacher'].indexOf(s.profile.role) < 0) {
      if (!C.user.isAdmin) s.profile.role = role;
      else if (!s.profile.role) s.profile.role = 'student';
    }
    if (role !== 'student' && !s.profile.onboarded) s.profile.onboarded = true;
    if ((!s.profile.name || s.profile.name === 'Uczeń') && C.user.login) s.profile.name = C.user.login;
  }
  function currentPlan() {
    if (C.mode === 'demo') { const s = ST() && ST().state; return (s && s.profile.plan) || 'family'; }
    if (C.mode !== 'account') return 'free';
    if (C.user && C.user.isAdmin) return 'family';
    if (C.status) return C.status.plan || 'free';
    return (meta.status && meta.status.plan) || 'free';
  }

  /** Po pierwszym renderze: nasłuch zmian, zaległy zapis, komunikaty. */
  function start() {
    const S = ST();
    const off = S.onSave(onSave);
    C.stop = () => { off(); clearTimeout(timer); locked = true; };   // testy: wyłączenie tej instancji
    if (pendingToast) { const t = pendingToast; pendingToast = null; setTimeout(() => toast(t), 400); }
    if (C.mode !== 'account') return;
    if (meta.dirty && (C.sync === 'ok' || C.sync === 'error' || C.sync === 'offline')) schedule(1500);
    if (C.status && C.status.reason === 'trial' && !lsGet('e8.trialSeen.' + C.user.id)) {
      lsSet('e8.trialSeen.' + C.user.id, '1');
      const end = C.status.trial_ends_at ? new Date(C.status.trial_ends_at).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' }) : '';
      setTimeout(() => toast({ emoji: '🎁', title: 'E8 Premium gratis przez 7 dni', text: end ? 'Bez limitów do ' + end + '. Potem plan Free albo E8 Premium.' : '', kind: 'gold', duration: 6000 }), 900);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { if (meta.dirty && !locked) push(); }
      else checkRemote();
    });
    window.addEventListener('pagehide', () => { if (meta.dirty && !locked) push(); });
    window.addEventListener('online', () => { if (meta.dirty) schedule(1000); else checkRemote(true); });
    if (sb && sb.auth && sb.auth.onAuthStateChange) {
      try {
        sb.auth.onAuthStateChange((ev, session) => {
          if (session && session.user && session.user.id !== C.user.id) lockOut();
          else if (ev === 'SIGNED_OUT') { setSync('login'); }
        });
      } catch (e) { /* */ }
    }
  }

  function lockOut() {
    if (locked) return;
    locked = true;
    clearTimeout(timer);
    setSync('account');
    const U = ui();
    if (U && U.modal) {
      U.modal({
        title: 'Zalogowano na inne konto',
        body: '<p class="small">W tej przeglądarce zalogowano się na inne konto Sowie Fiszki. Odśwież stronę, aby zobaczyć postęp właściwego konta.</p>',
        actions: '<a class="btn btn-primary" href="e8english.html">↻ Odśwież</a>'
      });
    }
  }

  /* -------------------------------- zapis -------------------------------- */
  function onSave() {
    if (C.mode !== 'account' || locked) return;
    changeSeq++;
    if (C.sync === 'migration' || C.sync === 'big') return;
    if (!meta.dirty) { meta.dirty = true; saveMeta(); }
    schedule();
  }
  function schedule(delay) {
    if (locked) return;
    if (!firstAt) firstAt = Date.now();
    clearTimeout(timer);
    const wait = delay != null ? delay : Math.max(0, Math.min(IDLE, firstAt + MAX_WAIT - Date.now()));
    timer = setTimeout(push, wait);
    if (C.sync !== 'saving' && C.sync !== 'login') setSync(navigator.onLine ? 'pending' : 'offline');
  }
  function retryLater() {
    clearTimeout(timer);
    const wait = RETRY[Math.min(retryN, RETRY.length - 1)];
    retryN++;
    timer = setTimeout(() => { if (meta.dirty) push(); else checkRemote(true); }, wait);
  }
  async function sameUser() {
    try {
      const s = (await sb.auth.getSession()).data.session;
      if (!s) return null;
      return s.user.id === C.user.id;
    } catch (e) { return true; }
  }
  async function push() {
    clearTimeout(timer); timer = null;
    if (C.mode !== 'account' || locked || !sb) return;
    if (pushing) { again = true; return; }
    if (!meta.dirty) { if (C.sync === 'pending') setSync('ok'); return; }
    if (!navigator.onLine) { setSync('offline'); return; }
    pushing = true; again = false; firstAt = 0;
    const seq = changeSeq;
    setSync('saving');
    try {
      const same = await sameUser();
      if (same === false) { lockOut(); return; }
      if (same === null) { setSync('login'); return; }
      const S = ST();
      let res = await rpc('e8_save', { p_data: cloudData(S.state), p_summary: summaryOf(S.state), p_base_rev: meta.rev || 0 });
      if (res && res.ok === false && res.err === 'CONFLICT') {
        // zapis z innego urządzenia — scalamy i zapisujemy wynik
        const merged = mergeRemote(S.state, res.data || {}, true);
        S.replaceState(merged);
        refreshUI();
        res = await rpc('e8_save', { p_data: cloudData(merged), p_summary: summaryOf(merged), p_base_rev: res.rev || 0 });
      }
      if (res && res.ok) {
        meta.rev = res.rev;
        meta.dirty = changeSeq !== seq;
        retryN = 0;
        setSync(meta.dirty ? 'pending' : 'ok');
        if (meta.dirty) again = true;
      } else if (res && res.err === 'TOO_BIG') {
        setSync('big');
      } else if (res && res.err === 'CONFLICT') {
        again = true;
      } else {
        setSync('error'); retryLater();
      }
    } catch (e) {
      if (isMissing(e)) setSync('migration');
      else if (isAuthErr(e)) setSync('login');
      else { setSync(isNet(e) ? 'offline' : 'error'); retryLater(); }
    } finally {
      pushing = false;
      saveMeta();
      if (again && !locked && C.sync !== 'migration' && C.sync !== 'big') schedule(again === true ? 2000 : undefined);
    }
  }

  /* ------------------- zmiany z innego urządzenia / plan ------------------ */
  async function checkRemote(force) {
    if (C.mode !== 'account' || locked || checking || !sb) return;
    if (!force && Date.now() - lastCheck < CHECK_GAP) return;
    if (!navigator.onLine) return;
    checking = true; lastCheck = Date.now();
    try {
      const s = await rpc('e8_status');
      const before = currentPlan();
      applyStatus(s);
      const S = ST();
      if (s.rev > 0 && s.rev !== meta.rev && !pushing) {
        const remote = await rpc('e8_load');
        if (remote && remote.data) {
          const next = mergeRemote(S.state, remote.data, meta.dirty);
          meta.rev = remote.rev;
          afterLoad(next);
          S.replaceState(next);
          refreshUI();
          if (meta.dirty) schedule(2000);
        }
      }
      const after = currentPlan();
      if (after !== before) {
        S.state.profile.plan = after;
        S.replaceState(S.state);
        refreshUI();
        if (after !== 'free') toast({ emoji: '✨', title: 'Masz ' + (after === 'family' ? 'E8 Family' : 'E8 Premium') + '!', text: 'Wszystkie funkcje są odblokowane.', kind: 'gold', duration: 5000 });
        else toast({ emoji: 'ℹ️', title: 'Plan E8: Free', text: 'Limit 5 pytań dziennie. E8 Premium odblokujesz w Cenniku.', duration: 5000 });
      }
      if (C.sync === 'error' || C.sync === 'offline' || C.sync === 'login') setSync(meta.dirty ? 'pending' : 'ok');
      retryN = 0;
      saveMeta();
    } catch (e) {
      if (isMissing(e)) setSync('migration');
      else if (isNet(e)) setSync('offline');
    } finally { checking = false; }
  }
  function refreshUI() {
    const a = app();
    if (!a || a.focusMode) return;       // nie przerywamy treningu / egzaminu
    try { a.rerender(); } catch (e) { /* */ }
  }

  /* ------------------------------ panele ---------------------------------- */
  function loadPeople(force) {
    if (C.mode !== 'account' || !sb) return Promise.resolve(null);
    if (!force && people && Date.now() - peopleAt < PEOPLE_TTL) return Promise.resolve(people);
    if (peopleLoading) return peopleLoading;
    peopleLoading = rpc('e8_people').then((d) => {
      const conv = (x) => Object.assign({}, x, { state: x.summary ? stateFromSummary(x.summary, x.login) : null });
      people = {
        children: (d && d.children || []).map(conv),
        students: (d && d.students || []).map(conv),
        classes: (d && d.classes) || [],
        total: (d && d.total_students) || 0,
        error: null
      };
      peopleAt = Date.now();
      return people;
    }).catch((e) => {
      people = { children: [], students: [], classes: [], total: 0, error: isMissing(e) ? 'migration' : (isNet(e) ? 'offline' : 'error') };
      peopleAt = Date.now() - PEOPLE_TTL + 15000;   // ponów za 15 s
      return people;
    }).finally(() => { peopleLoading = null; });
    return peopleLoading;
  }
  /** Dla widoków (synchronicznie): {loading} | dane; po wczytaniu odświeża widok. */
  function peopleNow() {
    if (people && Date.now() - peopleAt < PEOPLE_TTL) return people;
    loadPeople().then(() => { const a = app(); if (a && !a.focusMode && a.current && /^(parent|teacher)$/.test(a.current.name)) a.rerender(); });
    return people || { loading: true, children: [], students: [], classes: [], total: 0 };
  }

  /* ------------------------------ plany ----------------------------------- */
  async function requestPlan(plan, note) {
    const r = await rpc('e8_request_plan', { p_plan: plan, p_note: note || null });
    try { const s = await rpc('e8_status'); applyStatus(s); saveMeta(); } catch (e) { /* */ }
    return r;
  }
  const adminOverview = () => rpc('e8_admin_overview');
  const adminSetPlan = (login, plan, until, note) => rpc('e8_admin_set_plan', { p_login: login, p_plan: plan, p_until: until || null, p_note: note || null });
  const adminCloseRequest = (id, status) => rpc('e8_admin_close_request', { p_id: id, p_status: status || 'rejected' });

  async function wipeAccount() {
    if (C.mode !== 'account') return true;
    clearTimeout(timer);
    await rpc('e8_delete_my_data');
    meta = { rev: 0, dirty: false, status: meta.status };
    saveMeta();
    return true;
  }

  /* ------------------------------ podgląd demo ---------------------------- */
  function enterDemo(role) {
    clearTimeout(timer);
    ssSet(DEMO_FLAG, role || 'student');
    C.mode = 'demo'; C.demoRole = role || 'student';
    ST().setKey(DEMO_KEY);
    setSync('demo');
  }
  function exitDemo() {
    ssDel(DEMO_FLAG);
    lsDel(DEMO_KEY);
    location.hash = '#/';
    location.reload();
  }

  /* -------------------------------- eksport ------------------------------- */
  Object.assign(C, {
    init, afterLoad, start, push, checkRemote, merge, mergeRemote, cloudData, summaryOf, stateFromSummary,
    chipHTML, setSync, currentPlan, loadPeople, peopleNow, requestPlan,
    adminOverview, adminSetPlan, adminCloseRequest, wipeAccount, enterDemo, exitDemo,
    isGuest: () => C.mode === 'guest',
    isDemo: () => C.mode === 'demo',
    isAccount: () => C.mode === 'account',
    isAdmin: () => C.mode === 'account' && !!(C.user && C.user.isAdmin),
    canSwitchRole: () => C.mode === 'demo' || (C.mode === 'account' && !!(C.user && C.user.isAdmin)),
    planInfo() {
      const plan = currentPlan();
      const s = C.mode === 'account' ? (C.status || meta.status || {}) : {};
      return {
        plan, reason: s.reason || null,
        until: s.reason === 'trial' ? s.trial_ends_at : (s.expires_at || null),
        request: (C.status && C.status.request) || null,
        trialUsed: !!(C.status && C.status.trial_started_at)
      };
    }
  });
  Object.defineProperty(C, 'meta', { get: () => meta, enumerable: true });
  global.E8Cloud = C;
})(typeof window !== 'undefined' ? window : globalThis);
