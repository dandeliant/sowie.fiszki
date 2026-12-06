/* =========================================================================
   E8 English — STATE STORE
   Persistence: localStorage (klucz osobny dla gościa / każdego konta / podglądu
   demo — setKey). Każdy zapis woła haki onSave → e8-cloud.js wysyła stan na
   konto Sowie Fiszki (migracja #110). Every mutation goes through store.actions.*
   ========================================================================= */
(function (global) {
  'use strict';
  const E = global.E8.engine, S = global.E8.skills, CFG = global.E8.config, C = global.E8.content;
  let KEY = 'e8.state.v1';           // gość; konto: 'e8.state.v1.<id>', podgląd demo: 'e8.demo.state'
  const saveHooks = new Set();
  function runSaveHooks() { saveHooks.forEach((fn) => { try { fn(state); } catch (e) { console.warn('[E8] onSave', e); } }); }
  const { clamp, dayKey, DAY, toMs } = E.util;

  /* ------------------------- deterministic RNG ------------------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ----------------------------- blank state ---------------------------- */
  function blankState(name) {
    const today = new Date();
    const exam = new Date(today.getFullYear() + (today.getMonth() > 4 ? 1 : 0), 4, 13); // ~połowa maja
    return {
      version: 1,
      profile: {
        id: 'stu-' + Math.random().toString(36).slice(2, 8),
        name: name || 'Uczeń', role: 'student', grade: 8,
        examDate: exam.toISOString().slice(0, 10), examYear: CFG.EXAM_CONFIG.examYear,
        targetScore: 80, dailyMinutes: 12, weeklyGoalDays: 5,
        plan: 'free', onboarded: false, createdAt: new Date().toISOString(),
        avatarSeed: Math.floor(Math.random() * 5)
      },
      settings: { theme: 'system', confidenceEnabled: true, hintsFirst: true },
      records: {},                 // skillId -> mastery record
      attempts: [],                // ostatnie 1500 prób
      sessions: [], examAttempts: [], writingAttempts: [], bossWins: [],
      mistakes: [],
      xp: 0,
      streak: { current: 0, best: 0, lastActiveDay: null, freezes: 2 },
      achievements: {},
      missions: null,
      stats: {
        totalAnswers: 0, totalCorrect: 0, totalMinutes: 0,
        days: {},                  // dayKey -> {answers, correct, minutes, xp}
        counters: { reading: 0, listening: 0, writings: 0, perfectSessions: 0, comebacks: 0, bossWins: 0, exams: 0, masteredMistakes: 0, grammarStreak: 0, grammarStreakBest: 0 }
      },
      forecastHistory: [],
      recentQuestionIds: [],
      activeSession: null,
      analytics: []
    };
  }

  /* ============================ DEMO SEEDING ============================ */
  /** Dobiera perf tak, aby computeMastery dało zadany wynik (odwrotność heurystyki). */
  function seedRecord(skillId, targetMastery, attempts, rnd) {
    const rec = E.emptyRecord(skillId);
    const n = attempts || 12;
    const diff = targetMastery >= 78 ? 3.9 : targetMastery >= 60 ? 3.3 : targetMastery >= 45 ? 2.8 : 2.4;
    rec.attempts = n;
    rec.avgDifficulty = diff;
    rec.calibration = clamp(0.45 + targetMastery / 220, 0.4, 0.92);
    rec.lastAt = new Date(Date.now() - Math.floor(rnd() * 6) * DAY).toISOString();
    rec.examAttempts = 2;
    let lo = 0, hi = 1, perf = 0.5;
    for (let i = 0; i < 40; i++) {                       // bisekcja
      perf = (lo + hi) / 2;
      rec.perf = perf; rec.examPerf = perf;
      const m = E.computeMastery(rec);
      if (m == null || m < targetMastery) lo = perf; else hi = perf;
    }
    rec.perf = perf; rec.examPerf = perf;
    rec.correct = Math.round(n * clamp(perf * 1.05, 0.05, 0.98));
    rec.recentErrors = clamp((1 - perf) * 3, 0, 3);
    rec.misconceptions = targetMastery < 45 ? Math.round(rnd() * 2) : 0;
    const stage = targetMastery >= 75 ? 3 : targetMastery >= 55 ? 2 : 1;
    const nextIn = E.SRS_INTERVALS[stage] * (0.4 + rnd() * 1.2);
    rec.srs = {
      stage,
      lastReviewedAt: rec.lastAt,
      nextReviewAt: new Date(Date.now() + (nextIn - E.SRS_INTERVALS[stage] * 0.9) * DAY).toISOString(),
      reviewCount: Math.round(n / 3), lapses: targetMastery < 50 ? 2 : 0
    };
    return rec;
  }

  /** Profil demo — realistyczny, nie „lorem ipsum”. */
  const DEMO_TARGETS = {
    // Reading ≈ 86
    'reading.main-idea': 88, 'reading.detail': 87, 'reading.matching': 84, 'reading.true-false': 88,
    'reading.context-vocabulary': 84, 'reading.inference': 83,
    // Listening ≈ 78
    'listening.gist': 82, 'listening.detail': 78, 'listening.speaker-matching': 76,
    'listening.numbers-times': 71, 'listening.intention': 79,
    // Functions ≈ 63
    'functions.greetings': 88, 'functions.introductions': 84, 'functions.requests': 72, 'functions.offers': 68,
    'functions.suggestions': 61, 'functions.invitations': 74, 'functions.apologies': 91, 'functions.thanks': 90,
    'functions.congratulations': 86, 'functions.preferences': 58, 'functions.opinions': 63, 'functions.agreement': 70,
    'functions.disagreement': 52, 'functions.asking-information': 66, 'functions.giving-information': 64,
    'functions.advice': 60, 'functions.permission': 71, 'functions.instructions': 62, 'functions.reactions': 49,
    // Language Use ≈ 57
    'language-use.gap-choice': 66, 'language-use.gap-open': 55, 'language-use.transformations': 44,
    'language-use.translation-fragments': 47, 'language-use.dialogue-completion': 63, 'language-use.word-building': 58,
    // Writing ≈ 68
    'writing.task-completion': 74, 'writing.organisation': 71, 'writing.range': 60, 'writing.accuracy': 58, 'writing.conventions': 78,
    // Grammar — Present Perfect ≈ 41
    'grammar.tenses.present-perfect.have-has-participle': 72,
    'grammar.tenses.present-perfect.ever-never': 64,
    'grammar.tenses.present-perfect.just-already-yet': 43,
    'grammar.tenses.present-perfect.for-since': 29,
    'grammar.tenses.present-perfect.pp-vs-past-simple': 25,
    'grammar.tenses.present-simple.s-ending': 84,
    'grammar.tenses.present-simple.questions-negations': 88,
    'grammar.tenses.present-simple.adverbs-frequency': 79,
    'grammar.tenses.present-continuous.form': 90, 'grammar.tenses.present-continuous.now-vs-routine': 84,
    'grammar.tenses.present-simple-vs-continuous': 76,
    'grammar.tenses.past-simple.regular': 82, 'grammar.tenses.past-simple.irregular': 63,
    'grammar.tenses.past-simple.questions-negations': 71,
    'grammar.tenses.past-continuous.form': 80, 'grammar.tenses.past-continuous.vs-past-simple': 66,
    'grammar.tenses.future-simple.predictions': 68, 'grammar.tenses.future-simple.spontaneous': 60,
    'grammar.tenses.be-going-to.plans': 77, 'grammar.tenses.be-going-to.vs-will': 55,
    'grammar.modals.can-could': 83, 'grammar.modals.must-have-to': 74,
    'grammar.modals.mustnt-vs-dont-have-to': 38, 'grammar.modals.should': 86,
    'grammar.modals.may': 64, 'grammar.modals.would-like': 72,
    'grammar.structures.imperative': 81,
    'grammar.determiners.few-little': 46,
    'grammar.nouns.plural-irregular': 70, 'grammar.nouns.possessive-s': 66,
    'grammar.nouns.compound': 58, 'grammar.nouns.numerals': 74,
    'grammar.pronouns.indefinite': 53, 'grammar.pronouns.demonstratives': 82,
    'grammar.prepositions.manner': 63,
    'grammar.structures.comparatives': 67, 'grammar.structures.superlatives': 72,
    'grammar.structures.conditional-0': 74, 'grammar.structures.conditional-1': 58, 'grammar.structures.conditional-2': 36,
    'grammar.structures.passive-voice': 47, 'grammar.structures.relative-clauses': 62,
    'grammar.structures.gerund-infinitive': 54, 'grammar.structures.too-enough': 51,
    'grammar.structures.so-such': 42, 'grammar.structures.there-is-are': 88,
    'grammar.determiners.articles': 57, 'grammar.determiners.some-any': 79,
    'grammar.determiners.much-many': 69, 'grammar.determiners.countable-uncountable': 64,
    'grammar.pronouns.personal-object': 85, 'grammar.pronouns.possessives': 73, 'grammar.pronouns.reflexive': 55,
    'grammar.prepositions.time': 74, 'grammar.prepositions.place': 78,
    'grammar.prepositions.movement': 59, 'grammar.prepositions.dependent': 41,
    'grammar.syntax.question-forms': 61, 'grammar.syntax.word-order': 66,
    'grammar.syntax.negation': 77, 'grammar.syntax.linking-words': 56, 'grammar.syntax.question-tags': 39,
    'grammar.word-formation.nouns': 58, 'grammar.word-formation.adjectives': 61, 'grammar.word-formation.negative-prefixes': 49,
    // Vocabulary ≈ 74
    'vocabulary.human': 82, 'vocabulary.home': 76, 'vocabulary.school': 91, 'vocabulary.work': 58,
    'vocabulary.family-social': 80, 'vocabulary.food': 77, 'vocabulary.shopping': 71, 'vocabulary.travel': 87,
    'vocabulary.culture': 66, 'vocabulary.sport': 84, 'vocabulary.health': 62, 'vocabulary.science-tech': 59,
    'vocabulary.nature': 68, 'vocabulary.society': 55, 'vocabulary.collocations': 53, 'vocabulary.phrasal-verbs': 48
  };

  const DEMO_MISTAKES = [
    { qid: 'pp-008', bad: 'I have met Anna yesterday.' },
    { qid: 'pp-003', bad: 'She has lived in Kraków for 2019.' },
    { qid: 'lu-005', bad: 'She lives here since 2019.' },
    { qid: 'mod-002', bad: "You mustn't bring any food." },
    { qid: 'tf-001', bad: 'Uznane za poprawne: „She has been to Paris last year.”' },
    { qid: 'fun-005', bad: 'Congratulations!' },
    { qid: 'prep-002', bad: "I'm quite good in maths." },
    { qid: 'lu-001', bad: "Tom isn't taller as Ann." },
    { qid: 'voc-004', bad: 'I always make my homework after school.' }
  ];

  function seedDemoStudent(name, seed, opts) {
    const o = opts || {};
    const rnd = mulberry32(seed);
    const st = blankState(name);
    st.profile.onboarded = true;
    st.profile.plan = o.plan || 'family';
    st.profile.targetScore = o.target || 80;
    st.profile.dailyMinutes = o.dailyMinutes || 12;
    st.profile.avatarSeed = seed % 5;

    const shift = o.shift || 0;    // przesuwa cały profil (dla innych uczniów demo)
    Object.keys(DEMO_TARGETS).forEach((sid) => {
      if (!S.get(sid)) return;
      const target = clamp(Math.round(DEMO_TARGETS[sid] + shift + (rnd() * 6 - 3)), 5, 98);
      const n = 6 + Math.floor(rnd() * 22);
      st.records[sid] = seedRecord(sid, target, n, rnd);
    });

    /* --- historia aktywności: 45 dni, seria 8 dni --- */
    let answers = 0, correct = 0, minutes = 0;
    for (let d = 44; d >= 0; d--) {
      const date = new Date(Date.now() - d * DAY);
      const k = dayKey(date);
      const active = d < 8 ? true : (d < 30 ? rnd() > 0.38 : rnd() > 0.55);
      if (!active) continue;
      const a = 8 + Math.floor(rnd() * 16);
      const c = Math.round(a * (0.62 + (44 - d) / 45 * 0.16 + rnd() * 0.08));
      const m = 7 + Math.floor(rnd() * 12);
      st.stats.days[k] = { answers: a, correct: Math.min(c, a), minutes: m, xp: a * 11 };
      answers += a; correct += Math.min(c, a); minutes += m;
    }
    st.stats.totalAnswers = answers;
    st.stats.totalCorrect = correct;
    st.stats.totalMinutes = minutes;
    st.stats.counters.reading = Math.round(answers * 0.18);
    st.stats.counters.listening = Math.round(answers * 0.14);
    st.stats.counters.writings = 3;
    st.stats.counters.exams = 2;
    st.stats.counters.perfectSessions = 2;
    st.xp = o.xp || 1840;
    st.streak = { current: 8, best: 14, lastActiveDay: dayKey(new Date()), freezes: 2 };

    /* --- sesje treningowe --- */
    for (let i = 6; i >= 1; i--) {
      const when = new Date(Date.now() - i * DAY);
      const total = 10 + Math.floor(rnd() * 6);
      const ok = Math.round(total * (0.6 + rnd() * 0.3));
      st.sessions.push({
        id: 'demo-s' + i, startedAt: when.toISOString(), finishedAt: new Date(when.getTime() + 12 * 60000).toISOString(),
        source: 'daily_training', total, correct: ok, percent: Math.round(100 * ok / total),
        xp: ok * 12, seconds: 660 + Math.floor(rnd() * 240), focus: ['grammar.tenses.present-perfect']
      });
    }
    /* --- egzaminy próbne --- */
    st.examAttempts = [
      { id: 'demo-e1', formatId: 'mini', startedAt: new Date(Date.now() - 21 * DAY).toISOString(), finishedAt: new Date(Date.now() - 21 * DAY + 12 * 60000).toISOString(), percent: 64, points: 35, maxPoints: 55, sections: { reading: 78, listening: 70, functions: 55, 'language-use': 48, writing: 60 } },
      { id: 'demo-e2', formatId: 'training', startedAt: new Date(Date.now() - 6 * DAY).toISOString(), finishedAt: new Date(Date.now() - 6 * DAY + 25 * 60000).toISOString(), percent: 71, points: 39, maxPoints: 55, sections: { reading: 85, listening: 76, functions: 62, 'language-use': 55, writing: 66 } }
    ];
    /* --- prace pisemne --- */
    st.writingAttempts = [
      { id: 'demo-w1', taskId: 'w-town', at: new Date(Date.now() - 15 * DAY).toISOString(), total: 6, max: 10, percent: 60, words: 58 },
      { id: 'demo-w2', taskId: 'w-school-trip', at: new Date(Date.now() - 9 * DAY).toISOString(), total: 7, max: 10, percent: 70, words: 74 },
      { id: 'demo-w3', taskId: 'w-invite', at: new Date(Date.now() - 3 * DAY).toISOString(), total: 8, max: 10, percent: 80, words: 81 }
    ];
    /* --- zeszyt błędów --- */
    DEMO_MISTAKES.forEach((m, idx) => {
      const qq = E.getQuestion(m.qid);
      if (!qq) return;
      const at = new Date(Date.now() - (2 + idx * 3) * DAY).toISOString();
      st.mistakes.push({
        id: 'demo-m' + idx, questionId: qq.id, skillId: qq.primarySkillId,
        yourAnswer: m.bad, correctAnswer: qq.solution, explanation: qq.explanation,
        at, reviews: idx % 3, status: idx < 6 ? 'todo' : 'progress', confident: idx % 4 === 0
      });
    });
    /* --- historia prognozy --- */
    for (let d = 30; d >= 0; d -= 5) {
      st.forecastHistory.push({ at: new Date(Date.now() - d * DAY).toISOString(), value: Math.round(67 - d * 0.14 + rnd() * 1.5) });
    }
    /* --- osiągnięcia --- */
    ['first-steps', 'century', 'on-fire', 'bookworm', 'exam-ready'].forEach((id) => {
      st.achievements[id] = { unlockedAt: new Date(Date.now() - 8 * DAY).toISOString() };
    });
    st.missions = freshMissions(st);
    return st;
  }

  /* ------------------------------- missions ----------------------------- */
  function freshMissions(st) {
    const target = Math.max(8, Math.round((st.profile.dailyMinutes || 12) * 1.2));
    const weakest = weakestSkill(st);
    return {
      day: dayKey(new Date()),
      daily: { id: 'daily-questions', pl: 'Rozwiąż ' + target + ' zadań', target, progress: (st.stats.days[dayKey(new Date())] || {}).answers || 0, xp: 40 },
      weekly: { id: 'weekly-days', pl: 'Ucz się przez ' + (st.profile.weeklyGoalDays || 5) + ' dni w tym tygodniu', target: st.profile.weeklyGoalDays || 5, progress: activeDaysThisWeek(st), xp: 120 },
      skill: weakest ? { id: 'skill-up', skillId: weakest.id, pl: 'Podnieś „' + weakest.pl + '” o 5 p.p.', baseline: weakest.mastery, target: Math.min(100, (weakest.mastery || 0) + 5), progress: weakest.mastery, xp: 90 } : null
    };
  }
  function weakestSkill(st) {
    const prio = E.priorityList(st, {});
    const p = prio.filter((x) => x.attempts >= 3)[0] || prio[0];
    if (!p) return null;
    return { id: p.skillId, pl: S.label(p.skillId), mastery: p.mastery };
  }
  function activeDaysThisWeek(st) {
    const now = new Date();
    const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7)); monday.setHours(0, 0, 0, 0);
    return Object.keys(st.stats.days).filter((k) => new Date(k).getTime() >= monday.getTime() && st.stats.days[k].answers > 0).length;
  }

  /* ============================== STORE ================================ */
  let state = null;
  const listeners = new Set();
  let saveTimer = null;

  function notify() { listeners.forEach((fn) => fn(state)); }
  function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(state)); }
      catch (e) { console.warn('[E8] Nie udało się zapisać postępu:', e); }
      runSaveHooks();
    }, 200);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* quota */ }
    runSaveHooks();
  }
  /** Stan scalony z kopią z konta (e8-cloud.js) — bez wołania haków (to nie jest zmiana ucznia). */
  function replaceState(next, opts) {
    state = next;
    migrate();
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* quota */ }
    if (opts && opts.hooks) runSaveHooks();
    notify();
    return state;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1) { state = parsed; migrate(); return state; }
      }
    } catch (e) { console.warn('[E8] Uszkodzony zapis — startujemy od nowa.'); }
    state = blankState();
    return state;
  }
  function migrate() {
    const b = blankState();
    Object.keys(b).forEach((k) => { if (state[k] === undefined) state[k] = b[k]; });
    Object.keys(b.profile).forEach((k) => { if (state.profile[k] === undefined) state.profile[k] = b.profile[k]; });
    Object.keys(b.stats).forEach((k) => { if (state.stats[k] === undefined) state.stats[k] = b.stats[k]; });
    if (!state.stats.counters) state.stats.counters = b.stats.counters;
    if (!state.missions || state.missions.day !== dayKey(new Date())) state.missions = freshMissions(state);
  }

  function reset(seedDemo) {
    state = seedDemo ? seedDemoStudent('Kuba', 7, {}) : blankState();
    saveNow(); notify(); return state;
  }
  function loadDemo(kind) {
    if (kind === 'parent') {
      state = seedDemoStudent('Kuba', 7, {});
      state.profile.role = 'parent';
      state.profile.parentName = 'Rodzic';
    } else if (kind === 'teacher') {
      state = seedDemoStudent('Kuba', 7, {});
      state.profile.role = 'teacher';
    } else {
      state = seedDemoStudent('Kuba', 7, {});
    }
    saveNow(); notify(); return state;
  }

  /* --------------------------- analytics layer -------------------------- */
  const analytics = {
    track(event, props) {
      const rec = { event, props: props || {}, at: new Date().toISOString() };
      state.analytics.push(rec);
      if (state.analytics.length > 200) state.analytics.splice(0, state.analytics.length - 200);
      if (global.__E8_DEBUG__) console.debug('[analytics]', event, props || '');
    }
  };

  /* ------------------------------- actions ------------------------------ */
  function ensureRecord(skillId) {
    if (!state.records[skillId]) state.records[skillId] = E.emptyRecord(skillId);
    return state.records[skillId];
  }
  function touchDay(patch) {
    const k = dayKey(new Date());
    const d = state.stats.days[k] || { answers: 0, correct: 0, minutes: 0, xp: 0 };
    Object.keys(patch).forEach((key) => { d[key] = (d[key] || 0) + patch[key]; });
    state.stats.days[k] = d;
  }
  function touchStreak() {
    const today = dayKey(new Date());
    const s = state.streak;
    if (s.lastActiveDay === today) return { changed: false };
    const yesterday = dayKey(new Date(Date.now() - DAY));
    let comeback = false;
    if (s.lastActiveDay === yesterday) s.current += 1;
    else if (s.lastActiveDay && E.util.daysBetween(new Date(s.lastActiveDay).getTime(), Date.now()) > 7) { comeback = true; s.current = 1; }
    else s.current = 1;
    s.lastActiveDay = today;
    s.best = Math.max(s.best, s.current);
    if (comeback) state.stats.counters.comebacks += 1;
    return { changed: true, streak: s.current, comeback };
  }

  /**
   * Zapisuje jedną odpowiedź i przelicza cały profil wiedzy.
   * Zwraca informacje potrzebne UI: zmiany mastery, XP, odblokowane odznaki.
   */
  function recordAttempt(input) {
    const qq = input.question;
    const at = new Date().toISOString();
    const before = {};
    const touched = new Set([qq.primarySkillId].concat(qq.skillIds || []));
    touched.forEach((sid) => { const r = state.records[sid]; before[sid] = r ? E.computeMastery(r) : null; });
    const beforeForecast = E.forecast(state).value;

    // 1. attempt log
    const attempt = {
      id: 'a-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      questionId: qq.id, sessionId: input.sessionId || null,
      answer: input.response, isCorrect: !!input.isCorrect, partial: input.partial || 0,
      responseMs: input.responseMs || null, confidence: input.confidence == null ? null : input.confidence,
      at, primarySkillId: qq.primarySkillId, difficulty: qq.difficulty || 2,
      source: input.source || 'daily_training', section: qq.section || null
    };
    state.attempts.push(attempt);
    if (state.attempts.length > 1500) state.attempts.splice(0, state.attempts.length - 1500);

    // 2. mastery records (primary = pełna waga, powiązane = 0.4)
    ensureRecord(qq.primarySkillId);
    state.records[qq.primarySkillId] = E.applyAttempt(state.records[qq.primarySkillId], {
      isCorrect: attempt.isCorrect, partial: attempt.partial, difficulty: attempt.difficulty,
      confidence: attempt.confidence, source: attempt.source, at
    });
    (qq.skillIds || []).forEach((sid) => {
      if (!S.get(sid) || sid === qq.primarySkillId) return;
      ensureRecord(sid);
      state.records[sid] = E.applyAttempt(state.records[sid], {
        isCorrect: attempt.isCorrect, partial: attempt.partial, difficulty: attempt.difficulty,
        confidence: attempt.confidence, source: attempt.source, at, weight: 0.4
      });
    });

    // 3. spaced repetition
    const confidentWrong = !attempt.isCorrect && attempt.confidence != null && attempt.confidence >= 0.9;
    state.records[qq.primarySkillId].srs = E.scheduleReview(state.records[qq.primarySkillId], {
      isCorrect: attempt.isCorrect, confidentWrong, at
    });

    // 4. zeszyt błędów
    let mistake = null;
    if (!attempt.isCorrect) {
      mistake = {
        id: 'm-' + attempt.id, questionId: qq.id, skillId: qq.primarySkillId,
        yourAnswer: describeAnswer(qq, input.response), correctAnswer: qq.solution || '',
        explanation: qq.explanation, at, reviews: 0, status: 'todo', confident: confidentWrong
      };
      state.mistakes.unshift(mistake);
      if (state.mistakes.length > 120) state.mistakes.pop();
    } else {
      // poprawna odpowiedź na wcześniej błędne pytanie → postęp w zeszycie błędów
      const m = state.mistakes.find((x) => x.questionId === qq.id && x.status !== 'mastered');
      if (m) {
        m.reviews += 1;
        if (m.reviews >= 2) { m.status = 'mastered'; state.stats.counters.masteredMistakes += 1; }
        else m.status = 'progress';
      }
    }

    // 5. statystyki, XP, seria
    const xp = E.xpForAnswer(qq, attempt.isCorrect, attempt.confidence);
    state.xp += xp;
    state.stats.totalAnswers += 1;
    if (attempt.isCorrect) state.stats.totalCorrect += 1;
    touchDay({ answers: 1, correct: attempt.isCorrect ? 1 : 0, xp });
    const area = S.areaOf(qq.primarySkillId);
    if (area && area.id === 'reading') state.stats.counters.reading += 1;
    if (area && area.id === 'listening') state.stats.counters.listening += 1;
    if (area && (area.id === 'grammar' || area.id === 'language-use')) {
      state.stats.counters.grammarStreak = attempt.isCorrect ? state.stats.counters.grammarStreak + 1 : 0;
      state.stats.counters.grammarStreakBest = Math.max(state.stats.counters.grammarStreakBest, state.stats.counters.grammarStreak);
    }
    state.recentQuestionIds.unshift(qq.id);
    if (state.recentQuestionIds.length > 60) state.recentQuestionIds.pop();
    const streakInfo = touchStreak();

    // 6. misje
    if (state.missions && state.missions.day !== dayKey(new Date())) state.missions = freshMissions(state);
    if (state.missions) {
      state.missions.daily.progress += 1;
      state.missions.weekly.progress = activeDaysThisWeek(state);
      if (state.missions.skill) {
        const roll = E.rollup(state.records);
        state.missions.skill.progress = roll[state.missions.skill.skillId] ? roll[state.missions.skill.skillId].value : state.missions.skill.progress;
      }
    }

    const deltas = [];
    touched.forEach((sid) => {
      const after = E.computeMastery(state.records[sid]);
      if (after != null && before[sid] != null && after !== before[sid]) deltas.push({ skillId: sid, from: before[sid], to: after });
      else if (after != null && before[sid] == null) deltas.push({ skillId: sid, from: null, to: after });
    });
    const unlocked = checkAchievements();
    analytics.track('question_answered', { q: qq.id, correct: attempt.isCorrect, skill: qq.primarySkillId, source: attempt.source });
    save(); notify();
    return { attempt, xp, deltas, mistake, unlocked, streakInfo, beforeForecast };
  }

  function describeAnswer(qq, response) {
    switch (qq.type) {
      case 'single': case 'gap-select': case 'dialogue':
        return typeof response === 'number' && qq.options ? qq.options[response] : String(response);
      case 'truefalse': return response ? 'Prawda' : 'Fałsz';
      case 'multi': return (response || []).map((i) => qq.options[i]).join(' • ') || '—';
      case 'order': return (response || []).join(' ');
      case 'match': return 'dopasowanie';
      default: return String(response == null ? '—' : response);
    }
  }

  /* --------------------------- session lifecycle ------------------------ */
  function startSession(plan, meta) {
    const s = {
      id: 's-' + Date.now().toString(36), startedAt: new Date().toISOString(),
      source: (meta && meta.source) || 'daily_training',
      itemIds: plan.items.map((i) => i.questionId),
      index: 0, answers: [], focus: plan.focusSkills ? plan.focusSkills.map((f) => f.id) : [],
      meta: meta || {}
    };
    state.activeSession = s;
    analytics.track('training_started', { count: s.itemIds.length, source: s.source });
    save(); notify();
    return s;
  }
  function updateActiveSession(patch) {
    if (!state.activeSession) return;
    Object.assign(state.activeSession, patch);
    save();
  }
  function finishSession(summary) {
    const s = state.activeSession;
    const rec = Object.assign({
      id: s ? s.id : 's-' + Date.now().toString(36),
      startedAt: s ? s.startedAt : new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      source: s ? s.source : 'daily_training'
    }, summary);
    state.sessions.unshift(rec);
    if (state.sessions.length > 100) state.sessions.pop();
    state.stats.totalMinutes += Math.round((summary.seconds || 0) / 60);
    touchDay({ minutes: Math.round((summary.seconds || 0) / 60) });
    if (summary.total > 0 && summary.correct === summary.total) state.stats.counters.perfectSessions += 1;
    state.activeSession = null;
    const f = E.forecast(state);
    if (f.ready) state.forecastHistory.push({ at: new Date().toISOString(), value: f.value });
    if (state.forecastHistory.length > 120) state.forecastHistory.shift();
    const unlocked = checkAchievements();
    analytics.track('training_completed', { total: summary.total, correct: summary.correct, source: rec.source });
    save(); notify();
    return { session: rec, unlocked, forecast: f };
  }
  function abandonSession() { state.activeSession = null; save(); notify(); }

  function recordExam(result) {
    const rec = Object.assign({ id: 'e-' + Date.now().toString(36) }, result);
    state.examAttempts.unshift(rec);
    state.stats.counters.exams += 1;
    const f = E.forecast(state);
    if (f.ready) state.forecastHistory.push({ at: new Date().toISOString(), value: f.value });
    checkAchievements();
    analytics.track('exam_completed', { percent: result.percent, format: result.formatId });
    save(); notify();
    return rec;
  }
  function recordWriting(result) {
    const rec = Object.assign({ id: 'w-' + Date.now().toString(36), at: new Date().toISOString() }, result);
    state.writingAttempts.unshift(rec);
    state.stats.counters.writings += 1;
    // ocena pisania zasila mastery w obszarze writing
    (result.criteriaSkills || []).forEach((cs) => {
      ensureRecord(cs.skillId);
      state.records[cs.skillId] = E.applyAttempt(state.records[cs.skillId], {
        isCorrect: cs.ratio >= 0.6, partial: cs.ratio, difficulty: 3, confidence: null, source: 'writing', at: rec.at
      });
    });
    state.xp += 40;
    checkAchievements();
    analytics.track('writing_submitted', { task: result.taskId, percent: result.percent });
    save(); notify();
    return rec;
  }
  function recordBossWin(boss, percent) {
    state.bossWins.push({ bossId: boss.id, at: new Date().toISOString(), percent });
    state.stats.counters.bossWins += 1;
    state.xp += boss.xp;
    checkAchievements();
    analytics.track('boss_defeated', { boss: boss.id, percent });
    save(); notify();
  }

  /* ---------------------------- achievements ---------------------------- */
  function metricValue(id) {
    const c = state.stats.counters;
    switch (id) {
      case 'answers': return state.stats.totalAnswers;
      case 'streak': return state.streak.current;
      case 'reading': return c.reading;
      case 'listening': return c.listening;
      case 'grammarStreak': return c.grammarStreakBest;
      case 'writings': return c.writings;
      case 'perfectSessions': return c.perfectSessions;
      case 'comebacks': return c.comebacks;
      case 'bossWins': return c.bossWins;
      case 'exams': return c.exams;
      case 'masteredMistakes': return c.masteredMistakes;
      default: return 0;
    }
  }
  function checkAchievements() {
    const unlocked = [];
    CFG.ACHIEVEMENTS.forEach((a) => {
      if (state.achievements[a.id]) return;
      if (metricValue(a.metric) >= a.target) {
        state.achievements[a.id] = { unlockedAt: new Date().toISOString() };
        state.xp += a.xp;
        unlocked.push(a);
        analytics.track('achievement_unlocked', { id: a.id });
      }
    });
    return unlocked;
  }

  /* ------------------------------ profile ------------------------------- */
  function setProfile(patch) { Object.assign(state.profile, patch); save(); notify(); }
  function setSettings(patch) { Object.assign(state.settings, patch); save(); notify(); }
  function setMistakeStatus(id, status) {
    const m = state.mistakes.find((x) => x.id === id);
    if (m) { m.status = status; if (status === 'mastered') state.stats.counters.masteredMistakes += 1; save(); notify(); }
  }
  function reportQuestion(questionId, reason, note) {
    state.analytics.push({ event: 'question_reported', props: { questionId, reason, note }, at: new Date().toISOString() });
    save();
  }

  /* --------------------------- derived helpers -------------------------- */
  function daysToExam() {
    const d = state.profile.examDate ? new Date(state.profile.examDate).getTime() : null;
    if (!d) return null;
    return Math.max(0, Math.ceil((d - Date.now()) / DAY));
  }
  function activeDaysLast(n) {
    let c = 0;
    for (let i = 0; i < n; i++) {
      const k = dayKey(new Date(Date.now() - i * DAY));
      if (state.stats.days[k] && state.stats.days[k].answers > 0) c++;
    }
    return c;
  }
  function minutesLast(n) {
    let m = 0;
    for (let i = 0; i < n; i++) {
      const k = dayKey(new Date(Date.now() - i * DAY));
      if (state.stats.days[k]) m += state.stats.days[k].minutes || 0;
    }
    return m;
  }
  /** Uzupełnia state o pola, których oczekuje predictionEngine. */
  function enrich() {
    state.stats.activeDaysLast30 = activeDaysLast(30);
    const mins = minutesLast(30);
    state.stats.avgMinutesPerActiveDay = state.stats.activeDaysLast30 ? Math.round(mins / state.stats.activeDaysLast30) : 0;
    return state;
  }
  function accuracy(days) {
    let a = 0, c = 0;
    for (let i = 0; i < (days || 30); i++) {
      const k = dayKey(new Date(Date.now() - i * DAY));
      const d = state.stats.days[k];
      if (d) { a += d.answers; c += d.correct; }
    }
    return a ? Math.round(100 * c / a) : null;
  }
  /** Analiza „dlaczego tracę punkty” — grupuje błędy po umiejętności. */
  function lossAnalysis(days) {
    const since = Date.now() - (days || 30) * DAY;
    const map = {};
    state.attempts.filter((a) => !a.isCorrect && toMs(a.at) >= since).forEach((a) => {
      const node = S.selfAndAncestors(a.primarySkillId).find((n) => n.depth === 2) || S.get(a.primarySkillId);
      if (!node) return;
      const key = node.id;
      map[key] = map[key] || { skillId: key, pl: node.pl, count: 0, points: 0, examWeight: node.examWeight };
      map[key].count += 1;
      map[key].points += 1 * (node.examWeight || 1);
    });
    // dane demo: jeśli nie ma jeszcze prawdziwych prób, użyj zeszytu błędów
    if (!Object.keys(map).length) {
      state.mistakes.filter((m) => toMs(m.at) >= since).forEach((m) => {
        const node = S.selfAndAncestors(m.skillId).find((n) => n.depth === 2) || S.get(m.skillId);
        if (!node) return;
        map[node.id] = map[node.id] || { skillId: node.id, pl: node.pl, count: 0, points: 0, examWeight: node.examWeight };
        map[node.id].count += 1; map[node.id].points += 1.2;
      });
    }
    const list = Object.values(map).sort((a, b) => b.points - a.points);
    return { list, totalPoints: Math.round(list.reduce((a, b) => a + b.points, 0)), days: days || 30 };
  }

  /* --------------------------- other demo users ------------------------- */
  let siblingCache = null;
  function demoSibling() {
    if (!siblingCache) {
      siblingCache = seedDemoStudent('Ola', 21, { xp: 3260, target: 90, dailyMinutes: 15, shift: 12 });
      siblingCache.profile.id = 'demo-ola';
      siblingCache.streak = { current: 15, best: 21, lastActiveDay: dayKey(new Date()), freezes: 2 };
      enrichOther(siblingCache);
    }
    return siblingCache;
  }
  function enrichOther(st) {
    let a30 = 0, m30 = 0;
    for (let i = 0; i < 30; i++) {
      const k = dayKey(new Date(Date.now() - i * DAY));
      if (st.stats.days[k]) { a30++; m30 += st.stats.days[k].minutes || 0; }
    }
    st.stats.activeDaysLast30 = a30;
    st.stats.avgMinutesPerActiveDay = a30 ? Math.round(m30 / a30) : 0;
    return st;
  }
  let classCache = null;
  const CLASS_NAMES = ['Kuba N.', 'Ola W.', 'Bartek S.', 'Zosia M.', 'Antek P.', 'Lena K.', 'Filip J.', 'Maja R.'];
  function demoClass() {
    if (classCache) return classCache;
    classCache = CLASS_NAMES.map((name, i) => {
      const st = i === 0 ? state : seedDemoStudent(name, 100 + i * 13, { shift: [-0, 14, -18, 5, -8, 9, -12, 2][i] });
      enrichOther(st);
      const roll = E.rollup(st.records);
      const f = E.forecast(st);
      return {
        id: 'cls-' + i, name, state: st, rollup: roll, forecast: f,
        activeDays: st.stats.activeDaysLast30 || 0,
        isDemo: true
      };
    });
    return classCache;
  }

  /* ------------------------------- exports ------------------------------ */
  global.E8.store = {
    get state() { return state; },
    get key() { return KEY; },
    setKey(k) { KEY = k; },
    onSave(fn) { saveHooks.add(fn); return () => saveHooks.delete(fn); },
    load, save: saveNow, reset, loadDemo, replaceState, subscribe, notify, enrich, blankState, seedDemoStudent, enrichOther,
    analytics,
    actions: {
      recordAttempt, startSession, updateActiveSession, finishSession, abandonSession,
      recordExam, recordWriting, recordBossWin, setProfile, setSettings, setMistakeStatus,
      reportQuestion, checkAchievements, touchStreak, refreshMissions: () => { state.missions = freshMissions(state); save(); notify(); }
    },
    derived: { daysToExam, activeDaysLast, minutesLast, accuracy, lossAnalysis, weakestSkill, activeDaysThisWeek, metricValue },
    demo: { demoSibling, demoClass }
  };

  /* ---------------------- AI abstraction layer (stub) ------------------- *
     MVP działa bez żadnego zewnętrznego API. Ten moduł jest miejscem, w
     które później wpina się model (klucz TYLKO po stronie serwera).        */
  global.E8.aiService = {
    available: false,
    async explain(question) {
      return { source: 'rules', text: question.explanation || 'Brak dodatkowego wyjaśnienia.' };
    },
    async writingFeedback(task, text) {
      return Object.assign({ source: 'rules' }, E.evaluateWriting(task, text));
    },
    async recommend(stateRef) {
      const p = E.priorityList(stateRef, {})[0];
      return { source: 'rules', skillId: p ? p.skillId : null };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
