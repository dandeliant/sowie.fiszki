/* =========================================================================
   E8 English — DOMAIN ENGINE (pure logic, no DOM, no storage)
     masteryEngine      — how well does the student know a skill?
     spacedRepetition   — when should we come back to it?
     learningEngine     — what should be practised RIGHT NOW?
     predictionEngine   — what E8 score can we expect?
     answerChecker      — is the response correct?
     writingEvaluator   — heuristic, clearly-labelled rule-based feedback
   Every weight below is configurable; nothing here touches React/DOM state.
   ========================================================================= */
(function (global) {
  'use strict';
  const S = global.E8.skills;
  const BANK = global.E8.bank;
  const CONTENT = global.E8.content;
  const CFG = global.E8.config;

  /* ------------------------------- utils ------------------------------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DAY = 86400000;
  const nowMs = () => Date.now();
  const toMs = (d) => (d ? new Date(d).getTime() : 0);
  const daysBetween = (a, b) => (b - a) / DAY;
  const dayKey = (d) => {
    const x = d ? new Date(d) : new Date();
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const round = Math.round;

  /* ===================================================================== *
   *  1. MASTERY ENGINE
   * ===================================================================== */
  const MASTERY_WEIGHTS = {
    correctness: 0.45,   // jak dobrze odpowiada
    difficulty: 0.20,    // czy mierzy się z trudniejszymi zadaniami
    recency: 0.15,       // czy wiedza jest świeża
    confidence: 0.10,    // czy trafnie ocenia własną pewność
    exam: 0.10           // dowody z zadań/symulacji egzaminacyjnych
  };
  const PRIOR_MASTERY = 40;   // punkt wyjścia przy braku danych
  const PRIOR_STRENGTH = 3;   // po ilu odpowiedziach dane "przeważają" prior

  /** Świeży rekord umiejętności */
  function emptyRecord(skillId) {
    return {
      skillId,
      perf: 0,             // EWMA jakości odpowiedzi (0..1)
      attempts: 0,
      correct: 0,
      avgDifficulty: 0,
      calibration: 0.6,    // trafność samooceny (confidence vs wynik)
      examAttempts: 0,
      examPerf: 0,
      recentErrors: 0,     // wygaszany licznik błędów
      misconceptions: 0,   // "byłem pewien" + błąd
      lastAt: null,
      history: [],         // [{d:dayKey, m:mastery}] — do trendu
      srs: { stage: 0, lastReviewedAt: null, nextReviewAt: null, reviewCount: 0, lapses: 0 }
    };
  }

  /** Wartość dowodowa pojedynczej odpowiedzi: trudne + poprawne = mocny dowód */
  function evidenceValue(isCorrect, difficulty, partial) {
    const d = clamp(difficulty || 2, 1, 5);
    if (isCorrect) return clamp(0.55 + 0.1125 * d, 0, 1);
    const p = clamp(partial || 0, 0, 1);           // częściowo poprawne (match/multi)
    return clamp(0.05 * (d - 1) + 0.35 * p, 0, 1); // porażka na trudnym zadaniu boli mniej
  }

  const EWMA_ALPHA = 0.28;
  /**
   * Tempo aktualizacji maleje wraz z liczbą dowodów: na początku uczymy się
   * o uczniu szybko, później jedna wpadka nie kasuje ugruntowanej wiedzy.
   */
  function alphaFor(attempts) { return clamp(0.36 / (1 + attempts / 12), 0.08, 0.36); }

  /** Zapisuje jedną odpowiedź w rekordzie umiejętności (czysta funkcja). */
  function applyAttempt(rec, attempt) {
    const r = Object.assign({}, rec, { srs: Object.assign({}, rec.srs), history: rec.history.slice() });
    const ev = evidenceValue(attempt.isCorrect, attempt.difficulty, attempt.partial);
    const w = attempt.weight == null ? 1 : attempt.weight;   // odpowiedzi "poboczne" ważą mniej
    const alpha = alphaFor(r.attempts) * w;
    r.perf = r.attempts === 0 ? ev : r.perf + alpha * (ev - r.perf);
    r.attempts += w;
    if (attempt.isCorrect) r.correct += w;
    r.avgDifficulty = r.avgDifficulty === 0
      ? attempt.difficulty
      : r.avgDifficulty + 0.25 * (attempt.difficulty - r.avgDifficulty);

    // kalibracja pewności: |confidence - wynik|
    if (attempt.confidence != null) {
      const err = Math.abs(attempt.confidence - (attempt.isCorrect ? 1 : 0));
      r.calibration = r.calibration + 0.2 * ((1 - err) - r.calibration);
      if (!attempt.isCorrect && attempt.confidence >= 0.9) r.misconceptions += 1;
    }
    r.recentErrors = r.recentErrors * 0.85 + (attempt.isCorrect ? 0 : 1);
    if (attempt.source === 'exam' || attempt.source === 'diagnostic') {
      r.examAttempts += 1;
      r.examPerf = r.examAttempts === 1 ? (attempt.isCorrect ? 1 : 0)
        : r.examPerf + 0.3 * ((attempt.isCorrect ? 1 : 0) - r.examPerf);
    }
    r.lastAt = attempt.at || new Date().toISOString();
    return r;
  }

  /** Świeżość wiedzy 0..1 — im dłuższa przerwa, tym niżej (nigdy do zera). */
  function recencyFactor(rec, at) {
    if (!rec.lastAt) return 0.5;
    const halfLife = 14 + (rec.srs.stage || 0) * 9;         // utrwalone rzeczy zapominamy wolniej
    const d = Math.max(0, daysBetween(toMs(rec.lastAt), at || nowMs()));
    return clamp(0.35 + 0.65 * Math.pow(2, -d / halfLife), 0.35, 1);
  }

  /**
   * masteryScore 0..100 — NIE jest to zwykły procent poprawnych odpowiedzi.
   * mastery = prior ⟶ (perf × ważone składniki), przy czym perf jest sufitem:
   * bez poprawnych odpowiedzi na trudniejszych zadaniach nie da się dojść do 90+.
   */
  function computeMastery(rec, at, weights) {
    if (!rec || !rec.attempts) return null;
    const W = weights || MASTERY_WEIGHTS;
    const t = at || nowMs();
    const diffFactor = clamp((rec.avgDifficulty - 1) / 4, 0, 1);
    const recency = recencyFactor(rec, t);
    const calib = clamp(rec.calibration, 0, 1);
    const examComp = rec.examAttempts > 0 ? clamp(rec.examPerf, 0, 1) : rec.perf;
    const composite =
      W.correctness * 1 +
      W.difficulty * (0.35 + 0.65 * diffFactor) +
      W.recency * recency +
      W.confidence * calib +
      W.exam * examComp;
    const raw = 100 * clamp(rec.perf, 0, 1) * clamp(composite, 0, 1);
    const k = rec.attempts / (rec.attempts + PRIOR_STRENGTH);   // wiarygodność danych
    return clamp(round(PRIOR_MASTERY * (1 - k) + raw * k), 0, 100);
  }

  /** Ile ufamy tej liczbie? */
  function dataConfidence(rec) {
    const n = rec ? rec.attempts : 0;
    if (n < 4) return { id: 'low', pl: 'niska', note: 'Potrzebujemy więcej odpowiedzi', n };
    if (n < 14) return { id: 'medium', pl: 'średnia', note: 'Wstępny wynik', n };
    return { id: 'high', pl: 'wysoka', note: null, n };
  }

  const LEVELS_M = [
    { id: 'weak', min: 0, pl: 'Do poprawy', short: 'Słabo', emoji: '🔴', color: 'var(--m-weak)' },
    { id: 'developing', min: 40, pl: 'Rozwija się', short: 'Rozwija', emoji: '🟠', color: 'var(--m-developing)' },
    { id: 'improving', min: 60, pl: 'Coraz lepiej', short: 'Postęp', emoji: '🟡', color: 'var(--m-improving)' },
    { id: 'strong', min: 75, pl: 'Mocna strona', short: 'Mocne', emoji: '🟢', color: 'var(--m-strong)' },
    { id: 'mastered', min: 90, pl: 'Opanowane', short: 'Opanowane', emoji: '🔵', color: 'var(--m-mastered)' }
  ];
  function masteryLevel(score) {
    if (score == null) return { id: 'unknown', pl: 'Brak danych', short: 'Brak danych', emoji: '⚪', color: 'var(--text-3)' };
    let out = LEVELS_M[0];
    LEVELS_M.forEach((l) => { if (score >= l.min) out = l; });
    return out;
  }

  /**
   * KNOWLEDGE PROPAGATION — mastery węzła nadrzędnego wynika z dzieci
   * (średnia ważona liczbą prób) + własnych odpowiedzi + "najsłabszego ogniwa".
   */
  function rollup(records, at) {
    const out = Object.create(null);
    const t = at || nowMs();
    function visit(node) {
      // materiał spoza zakresu egzaminu liczymy dla samego ucznia, ale NIE
      // pozwalamy mu zaniżać wyniku obszaru ani prognozy E8
      const kids = node.childIds.map((id) => visit(S.get(id)))
        .filter((v) => v && v.value != null && S.scopeOf(v.id) === 'core');
      const own = records[node.id] ? computeMastery(records[node.id], t) : null;
      const ownN = records[node.id] ? records[node.id].attempts : 0;
      let value = null, n = ownN;
      if (kids.length) {
        const wsum = kids.reduce((a, k) => a + (k.n + 2), 0);
        const childAvg = kids.reduce((a, k) => a + k.value * (k.n + 2), 0) / wsum;
        const weakest = Math.min.apply(null, kids.map((k) => k.value));
        const blended = 0.85 * childAvg + 0.15 * weakest;      // słabe ogniwo ciągnie w dół
        value = own != null ? round(0.35 * own + 0.65 * blended) : round(blended);
        n = ownN + kids.reduce((a, k) => a + k.n, 0);
      } else if (own != null) {
        value = own;
      }
      const res = { id: node.id, value, n };
      out[node.id] = res;
      return res;
    }
    S.areas.forEach(visit);
    return out;
  }

  /* ===================================================================== *
   *  2. SPACED REPETITION
   * ===================================================================== */
  const SRS_INTERVALS = [1, 3, 7, 14, 30, 60];

  function scheduleReview(rec, opts) {
    const r = Object.assign({}, rec.srs);
    const at = opts.at ? new Date(opts.at) : new Date();
    r.lastReviewedAt = at.toISOString();
    r.reviewCount = (r.reviewCount || 0) + 1;
    if (opts.isCorrect) {
      r.stage = clamp((r.stage || 0) + 1, 0, SRS_INTERVALS.length - 1);
    } else {
      r.lapses = (r.lapses || 0) + 1;
      // pewny błąd = misconception → wracamy na sam początek
      r.stage = opts.confidentWrong ? 0 : clamp((r.stage || 0) - 2, 0, SRS_INTERVALS.length - 1);
    }
    const days = opts.isCorrect ? SRS_INTERVALS[r.stage] : (opts.confidentWrong ? 0.5 : 1);
    r.nextReviewAt = new Date(at.getTime() + days * DAY).toISOString();
    return r;
  }
  function isDue(rec, at) {
    if (!rec || !rec.srs || !rec.srs.nextReviewAt) return rec && rec.attempts > 0;
    return toMs(rec.srs.nextReviewAt) <= (at || nowMs());
  }
  function overdueDays(rec, at) {
    if (!rec || !rec.srs || !rec.srs.nextReviewAt) return 0;
    return Math.max(0, daysBetween(toMs(rec.srs.nextReviewAt), at || nowMs()));
  }

  /* ===================================================================== *
   *  3. QUESTION POOL (indexed by skill, incl. ancestors)
   * ===================================================================== */
  const POOL = [];
  BANK.QUESTIONS.forEach((x) => POOL.push(x));
  CONTENT.READINGS.forEach((r) => r.questions.forEach((x) => POOL.push(Object.assign({}, x, { passageId: r.id }))));
  CONTENT.LISTENINGS.forEach((l) => l.questions.forEach((x) => POOL.push(Object.assign({}, x, { audioId: l.id }))));

  /* ------------------- balans klucza odpowiedzi -------------------------
     Autorzy zadań nieświadomie faworyzują jedną pozycję (w tym banku 67%
     odpowiedzi wypadało na B). Uczeń uczy się wtedy zgadywać, a nie języka.
     Przy starcie deterministycznie przestawiamy warianty tak, aby poprawna
     odpowiedź trafiała po równo na A/B/C/D — układ jest stały dla danego
     pytania (ten sam hash), więc zapisane próby i błędy pozostają spójne. */
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0);
  }
  function balanceAnswerKeys(pool) {
    const counters = Object.create(null);
    const closed = pool
      .filter((q) => ['single', 'gap-select', 'dialogue', 'multi'].indexOf(q.type) >= 0 && Array.isArray(q.options))
      .sort((a, b) => hashStr(a.id) - hashStr(b.id));   // stała, ale „nieoczywista” kolejność
    closed.forEach((q) => {
      const n = q.options.length;
      if (n < 2) return;
      const rnd = (() => { let h = hashStr(q.id + '|key'); return () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; }; })();
      if (q.type === 'multi') {                              // tylko tasujemy i przemapowujemy
        const order = q.options.map((op, i) => ({ op, i, k: rnd() })).sort((a, b) => a.k - b.k);
        q.options = order.map((o) => o.op);
        q.answers = (q.answers || []).map((old) => order.findIndex((o) => o.i === old)).sort((a, b) => a - b);
        return;
      }
      counters[n] = (counters[n] || 0) + 1;
      const target = counters[n] % n;                        // round-robin → rozkład równomierny
      const correct = q.options[q.answer];
      const others = q.options.filter((_, i) => i !== q.answer)
        .map((op) => ({ op, k: rnd() })).sort((a, b) => a.k - b.k).map((o) => o.op);
      const next = [];
      let oi = 0;
      for (let i = 0; i < n; i++) next.push(i === target ? correct : others[oi++]);
      q.options = next;
      q.answer = target;
    });
  }
  balanceAnswerKeys(POOL);

  /* Sam równomierny bank nie wystarczy: dobór adaptacyjny wraca do tych samych
     zadań, więc w pojedynczej sesji jedna litera i tak potrafi dominować.
     Dlatego przy KAŻDYM podaniu zadania przestawiamy warianty i rotujemy
     pozycję poprawnej odpowiedzi. Robimy to w momencie wyboru zadania (nie
     przy renderowaniu), żeby powrót do zadania w trybie egzaminacyjnym nie
     zmienił znaczenia zapisanej odpowiedzi. */
  /* Zwykła rotacja (A→B→C→D→A) dałaby równy rozkład, ale tworzyłaby nowy,
     równie zgadywalny wzorzec. Losujemy więc „z woreczka”: pozycje zużywają
     się losowo, a woreczek napełnia się dopiero po wyczerpaniu — dzięki temu
     rozkład jest równy w każdym oknie n pytań, a kolejność nieprzewidywalna. */
  const positionBags = Object.create(null);
  function nextPosition(n) {
    let bag = positionBags[n];
    if (!bag || !bag.length) {
      bag = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
      positionBags[n] = bag;
    }
    return bag.pop();
  }
  function rotateOptions(q) {
    if (!q || !Array.isArray(q.options) || q.options.length < 2) return q;
    if (['single', 'gap-select', 'dialogue'].indexOf(q.type) < 0) return q;
    const n = q.options.length;
    const target = nextPosition(n);
    const correct = q.options[q.answer];
    const others = q.options.filter((_, i) => i !== q.answer).sort(() => Math.random() - 0.5);
    const next = [];
    let oi = 0;
    for (let i = 0; i < n; i++) next.push(i === target ? correct : others[oi++]);
    q.options = next;
    q.answer = target;
    return q;
  }

  const poolById = Object.create(null);
  const bySkill = Object.create(null);           // skillId (z przodkami) -> [question]
  POOL.forEach((qq) => {
    poolById[qq.id] = qq;
    const ids = new Set();
    [qq.primarySkillId].concat(qq.skillIds || []).forEach((sid) => {
      S.selfAndAncestors(sid).forEach((n) => ids.add(n.id));
    });
    qq.expandedSkillIds = Array.from(ids);
    ids.forEach((id) => { (bySkill[id] = bySkill[id] || []).push(qq); });
  });
  /* Domyślnie trenujemy wyłącznie materiał wchodzący w zakres egzaminu.
     Zmiana: engine.setScope({ includeExtended: true }) — np. dla ucznia,
     który chce ćwiczyć materiał ponadprogramowy. */
  const SCOPE_OPTS = { includeExtended: false };
  function setScope(opts) { Object.assign(SCOPE_OPTS, opts || {}); }
  function questionInScope(q, opts) {
    const o = opts || SCOPE_OPTS;
    return S.inScope(q.primarySkillId, o);
  }
  function questionsForSkill(skillId, opts) {
    const list = bySkill[skillId] || [];
    if (opts && opts.anyScope) return list;
    return list.filter((q) => questionInScope(q, opts));
  }
  function getQuestion(id) { return poolById[id] || null; }
  function passage(id) { return CONTENT.READINGS.find((r) => r.id === id) || null; }
  function audio(id) { return CONTENT.LISTENINGS.find((l) => l.id === id) || null; }

  /* ===================================================================== *
   *  4. LEARNING ENGINE — "co ćwiczyć teraz?"
   * ===================================================================== */
  const SESSION_MIX = { weak: 0.5, review: 0.2, consolidate: 0.15, exam: 0.1, challenge: 0.05 };
  const REASONS = {
    weak: { pl: 'Słaby punkt', icon: '🎯' },
    review: { pl: 'Powtórka', icon: '🔁' },
    consolidate: { pl: 'Utrwalanie', icon: '💪' },
    exam: { pl: 'Zadanie egzaminacyjne', icon: '📝' },
    challenge: { pl: 'Wyzwanie', icon: '⚡' }
  };

  /** Kandydaci: węzły w zakresie egzaminu, dla których mamy zadania. */
  function trainableSkills(opts) {
    return S.all.filter((n) => n.depth >= 2
      && S.inScope(n.id, opts || SCOPE_OPTS)
      && questionsForSkill(n.id, opts).length >= 1);
  }

  /**
   * priority = weakness × examImportance × forgettingRisk × errorFrequency × confidenceMismatch
   * Zwraca posortowaną listę {skillId, priority, mastery, reason}
   */
  function priorityList(state, opts) {
    const o = opts || {};
    const at = o.at || nowMs();
    const roll = o.rollup || rollup(state.records, at);
    return trainableSkills().map((node) => {
      const rec = state.records[node.id];
      const m = roll[node.id] && roll[node.id].value != null ? roll[node.id].value : null;
      const mastery = m == null ? null : m;
      const weakness = mastery == null ? 0.6 : clamp(1 - mastery / 100, 0.05, 1);
      const examImportance = node.examWeight || 1;
      const over = overdueDays(rec, at);
      const forgetting = rec
        ? (isDue(rec, at) ? 1 + clamp(over / 7, 0, 1) : 0.55 + 0.45 * (1 - recencyFactor(rec, at)))
        : 0.85; // nieznane — warto zdiagnozować
      const errFreq = rec ? clamp(0.8 + rec.recentErrors * 0.18, 0.8, 1.8) : 1;
      const confMismatch = rec ? clamp(1 + rec.misconceptions * 0.25, 1, 2) : 1;
      const priority = weakness * examImportance * forgetting * errFreq * confMismatch;
      return {
        skillId: node.id, node, mastery, priority,
        due: rec ? isDue(rec, at) : false,
        overdue: over, attempts: rec ? rec.attempts : 0,
        misconceptions: rec ? rec.misconceptions : 0
      };
    }).sort((a, b) => b.priority - a.priority);
  }

  /* ------------------- najpierw to, czego uczeń nie widział ---------------
     Zadania do tekstów i nagrań pamięta się po jednym rozwiązaniu, więc przy
     większym banku powtórka ma sens dopiero, gdy skończą się nowe zestawy.
     Historia pochodzi z prób zapisanych na koncie (questionId + czas). */
  /** Zestaw zadania: identyfikator tekstu / nagrania albo null. */
  function setKey(q) { return (q && (q.passageId || q.audioId)) || null; }
  /** Map: questionId → czas ostatniej odpowiedzi (ms). Czego tu nie ma, uczeń nie widział. */
  function seenMap(state) {
    const m = new Map();
    const s = state || {};
    (s.recentQuestionIds || []).forEach((id) => { if (id) m.set(id, 1); });
    (s.attempts || []).forEach((a) => {
      if (!a || !a.questionId) return;
      m.set(a.questionId, Math.max(m.get(a.questionId) || 1, toMs(a.at) || 1));
    });
    return m;
  }
  const shuffle = (list) => list.map((x) => ({ x, k: Math.random() })).sort((a, b) => a.k - b.k).map((o) => o.x);
  /** n zadań z puli: najpierw niewidziane, potem najdawniej widziane (kolejność puli zachowana). */
  function freshest(pool, n, seen) {
    const fresh = pool.filter((q) => !seen.has(q.id));
    if (fresh.length >= n) return fresh;
    const old = shuffle(pool.filter((q) => seen.has(q.id))).sort((a, b) => seen.get(a.id) - seen.get(b.id));
    const keep = new Set(fresh.concat(old.slice(0, n - fresh.length)).map((q) => q.id));
    return pool.filter((q) => keep.has(q.id));
  }
  /**
   * n zadań całymi zestawami: jeden tekst / jedno nagranie zamiast kilku różnych.
   * Kolejność zestawów: najwięcej nowych pytań → najdawniej widziane → losowo.
   * maxPer ogranicza liczbę pytań do jednego zestawu (krótkie testy).
   */
  function drawSets(pool, n, seen, maxPer) {
    const limit = maxPer || n;
    const groups = new Map();
    pool.forEach((q) => {
      const k = setKey(q) || q.id;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(q);
    });
    let left = shuffle(Array.from(groups.values()));
    const out = [];
    while (out.length < n && left.length) {
      const need = Math.min(limit, n - out.length);
      const rank = left.map((qs) => ({
        qs,
        fresh: Math.min(need, qs.filter((q) => !seen.has(q.id)).length),
        last: Math.max.apply(null, qs.map((q) => seen.get(q.id) || 0)),
        size: Math.min(need, qs.length)
      })).sort((a, b) => b.fresh - a.fresh || a.last - b.last || b.size - a.size);
      const best = rank[0].qs;
      freshest(best, need, seen).slice(0, need).forEach((q) => out.push(q));
      left = left.filter((g) => g !== best);
    }
    return out;
  }
  /** Zadanie pisemne do symulacji: jeszcze nierozwiązane, a gdy takich brak — najdawniejsze. */
  function pickWritingTask(state) {
    const tasks = CONTENT.WRITING_TASKS || [];
    const last = Object.create(null);
    ((state && state.writingAttempts) || []).forEach((w) => {
      if (w && w.taskId) last[w.taskId] = Math.max(last[w.taskId] || 1, toMs(w.at) || 1);
    });
    return shuffle(tasks).sort((a, b) => (last[a.id] || 0) - (last[b.id] || 0))[0] || null;
  }

  /** Docelowa trudność zadania dla danego poziomu opanowania (adaptacja). */
  function targetDifficulty(mastery) {
    if (mastery == null) return 2;
    return clamp(1 + Math.round(mastery / 21), 1, 5);
  }

  function pickQuestion(skillId, opts) {
    const o = opts || {};
    const used = o.used || new Set();
    const recent = o.recent || new Set();
    const seen = o.seen || null;                                     // E.seenMap(state)
    const usedSets = new Set();
    used.forEach((id) => { const k = setKey(poolById[id]); if (k) usedSets.add(k); });
    const target = o.difficulty || 2;
    const pool = questionsForSkill(skillId, o).filter((x) => !used.has(x.id) && (!o.types || o.types.indexOf(x.type) >= 0));
    if (!pool.length) return null;
    const scored = pool.map((x) => {
      let s = -Math.abs((x.difficulty || 2) - target) * 2;
      if (recent.has(x.id)) s -= 5;                                  // nie powtarzaj tego samego pytania
      if (seen && seen.has(x.id) && setKey(x)) {                     // tekst / nagranie: najpierw nowe
        s -= 10 + 2 * clamp(1 - (nowMs() - seen.get(x.id)) / (30 * DAY), 0, 1);
      }
      if (usedSets.has(setKey(x))) s += 2.5;                         // dokończ rozpoczęty tekst, zanim otworzysz nowy
      if (x.primarySkillId === skillId) s += 1.5;                    // celuj dokładnie
      if (o.preferExam && x.section === o.preferExam) s += 1;
      s += Math.random() * 1.2;                                      // odrobina wariancji
      return { x, s };
    }).sort((a, b) => b.s - a.s);
    return rotateOptions(scored[0].x);
  }

  /**
   * Buduje sesję treningową na podstawie profilu ucznia.
   * @returns {{items:Array, focusSkills:Array, minutes:number, mix:Object}}
   */
  function buildSession(state, opts) {
    const o = Object.assign({ minutes: 12, mix: SESSION_MIX, source: 'daily_training' }, opts || {});
    const at = o.at || nowMs();
    const roll = rollup(state.records, at);
    const prio = priorityList(state, { at, rollup: roll });
    const total = clamp(o.count || Math.round(o.minutes * 1.25), 4, 30);
    const used = new Set();
    const recent = new Set((state.recentQuestionIds || []).slice(0, 40));
    const seen = seenMap(state);
    const items = [];
    const perTopicCount = Object.create(null);

    const topicOf = (skillId) => {
      const chain = S.selfAndAncestors(skillId);
      const t = chain.find((n) => n.depth === 2) || chain[0];
      return t ? t.id : skillId;
    };
    function push(skillId, reason, difficultyBias) {
      const topic = topicOf(skillId);
      if ((perTopicCount[topic] || 0) >= Math.max(2, Math.ceil(total * 0.4))) return false; // różnorodność
      const m = roll[skillId] ? roll[skillId].value : null;
      const diff = clamp(targetDifficulty(m) + (difficultyBias || 0), 1, 5);
      const qq = pickQuestion(skillId, { used, recent, seen, difficulty: diff });
      if (!qq) return false;
      used.add(qq.id);
      perTopicCount[topic] = (perTopicCount[topic] || 0) + 1;
      items.push({ questionId: qq.id, question: qq, reason, targetSkillId: skillId, plannedDifficulty: diff });
      return true;
    }

    const nWeak = Math.round(total * o.mix.weak);
    const nReview = Math.round(total * o.mix.review);
    const nCons = Math.round(total * o.mix.consolidate);
    const nExam = Math.round(total * o.mix.exam);

    // 1. słabe punkty (z najwyższym priorytetem)
    let i = 0;
    while (items.length < nWeak && i < prio.length) { push(prio[i].skillId, 'weak'); i++; }
    // 2. powtórki (spaced repetition) — tylko rzeczy naprawdę zaległe
    const due = prio.filter((p) => p.due && p.attempts > 0).sort((a, b) => b.overdue - a.overdue);
    let j = 0;
    while (items.length < nWeak + nReview && j < due.length) { push(due[j].skillId, 'review'); j++; }
    // 3. utrwalanie mocnych stron (żeby nie spadły)
    const strong = prio.filter((p) => p.mastery != null && p.mastery >= 70).sort((a, b) => a.priority - b.priority);
    let k = 0;
    while (items.length < nWeak + nReview + nCons && k < strong.length) { push(strong[k].skillId, 'consolidate'); k++; }
    // 4. zadania w formacie egzaminacyjnym (reading/listening/functions mix)
    // Czytanie i słuchanie: najpierw umiejętność, którą uczeń ćwiczył najrzadziej — inaczej
    // codziennie wracałyby tylko „szczegóły”, a dobierania, luk i P/F nie byłoby nigdy.
    const rarest = (root) => shuffle(S.descendants(root).filter((n) => !n.childIds.length && questionsForSkill(n.id).length))
      .map((n) => ({ id: n.id, n: state.records[n.id] ? state.records[n.id].attempts : 0, m: roll[n.id] && roll[n.id].value != null ? roll[n.id].value : 50 }))
      .sort((a, b) => a.n - b.n || a.m - b.m).map((x) => x.id);
    const rd = rarest('reading'), ls = rarest('listening');
    const examSkills = [rd[0], ls[0], 'functions.reactions', 'language-use.transformations', rd[1], ls[1]].filter(Boolean);
    let e = 0;
    while (items.length < nWeak + nReview + nCons + nExam && e < examSkills.length * 2) {
      push(examSkills[e % examSkills.length], 'exam'); e++;
    }
    // 5. wyzwanie — trudniejsze zadanie z obszaru, który idzie dobrze
    if (items.length < total && strong.length) push(strong[0].skillId, 'challenge', +1);
    // 6. dopełnienie
    let f = 0;
    while (items.length < total && f < prio.length * 2) { push(prio[f % prio.length].skillId, 'weak'); f++; }

    const focus = [];
    prio.slice(0, 6).forEach((p) => {
      if (items.some((it) => it.targetSkillId === p.skillId) && focus.length < 3) {
        const t = S.selfAndAncestors(p.skillId).find((n) => n.depth === 2) || p.node;
        if (!focus.some((x) => x.id === t.id)) focus.push({ id: t.id, pl: t.pl, mastery: roll[t.id] ? roll[t.id].value : null });
      }
    });

    return {
      items,
      focusSkills: focus,
      minutes: Math.max(3, Math.round(items.reduce((a, it) => a + (it.question.time || 35), 0) / 60)),
      mix: o.mix,
      source: o.source
    };
  }

  /**
   * Arkusz według BLUEPRINTU — odwzorowuje układ oficjalnego arkusza:
   * zadanie po zadaniu, w stałej kolejności, z właściwym typem i punktacją.
   * Gdy w banku brakuje zadania danego typu, schodzimy na dowolne z tej sekcji
   * i zapisujemy to w `gaps`, żeby nie udawać pełnego pokrycia formatu.
   */
  function buildExamFromBlueprint(state, opts) {
    const bp = CFG.EXAM_CONFIG.blueprint || [];
    const o = opts || {};
    const used = new Set();
    const seen = seenMap(state);
    const items = [];
    const gaps = [];
    bp.forEach((task) => {
      if (task.section === 'writing') return;                 // wypowiedź pisemna osobno
      const pool = questionsForSkill(task.section).filter((x) => !used.has(x.id));
      // task.gaps = 'options': tylko luki z podanymi zdaniami (notatki z wpisywaniem mają inne polecenie)
      const exact = pool.filter((x) => x.type === task.type
        && (task.gaps !== 'options' || (x.gaps || []).every((g) => Array.isArray(g.options))));
      const source = exact.length ? exact : pool;
      if (!exact.length && pool.length) gaps.push({ no: task.no, wanted: task.type });
      if (!source.length) { gaps.push({ no: task.no, wanted: task.type, missing: true }); return; }
      const drawn = drawSets(source, task.draw, seen);         // jeden tekst = jedno zadanie arkusza
      const n = drawn.length;
      for (let i = 0; i < n; i++) {
        const qq = drawn[i];
        used.add(qq.id);
        items.push({
          questionId: qq.id, question: rotateOptions(qq), section: task.section,
          taskNo: task.no, taskLabel: task.pl, taskInstruction: task.instruction,
          points: Math.round(task.points / n)
        });
      }
    });
    const writingTask = bp.find((t) => t.section === 'writing');
    return {
      format: { id: 'full', pl: 'Pełna symulacja', minutes: CFG.EXAM_CONFIG.durationMinutes, count: items.length },
      items, gaps, blueprint: bp, writing: writingTask || null,
      minutes: o.minutes || CFG.EXAM_CONFIG.durationMinutes,
      includesWriting: true
    };
  }

  /** Zestaw egzaminacyjny zgodny z proporcjami sekcji z konfiguracji. */
  function buildExam(state, formatId) {
    if (formatId === 'full' && CFG.EXAM_CONFIG.blueprint) return buildExamFromBlueprint(state, {});
    const fmt = CFG.EXAM_CONFIG.quickFormats.find((f) => f.id === formatId) || CFG.EXAM_CONFIG.quickFormats[0];
    const used = new Set();
    const seen = seenMap(state);
    const items = [];
    const sections = CFG.EXAM_CONFIG.sections.filter((s) => s.id !== 'writing');
    const totalWeight = sections.reduce((a, s) => a + s.weight, 0);
    sections.forEach((sec) => {
      const n = Math.max(1, Math.round(fmt.count * (sec.weight / totalWeight)));
      const pool = questionsForSkill(sec.skillRoot).filter((x) => !used.has(x.id));   // tylko zakres egzaminu
      if (sec.id === 'reading' || sec.id === 'listening') {     // całe zestawy, najpierw nowe
        drawSets(pool, n, seen, 3).forEach((qq) => {
          used.add(qq.id);
          items.push({ questionId: qq.id, question: rotateOptions(qq), section: sec.id });
        });
        return;
      }
      // różnorodność trudności: sortujemy losowo, ale trzymamy rozkład 1..5
      const shuffled = shuffle(freshest(pool, n * 2, seen))
        .sort((a, b) => (a.difficulty || 2) - (b.difficulty || 2));
      const step = Math.max(1, Math.floor(shuffled.length / Math.max(1, n)));
      for (let idx = 0, c = 0; idx < shuffled.length && c < n; idx += step, c++) {
        const qq = shuffled[idx];
        if (!qq || used.has(qq.id)) continue;
        used.add(qq.id);
        items.push({ questionId: qq.id, question: rotateOptions(qq), section: sec.id });
      }
    });
    return { format: fmt, items, minutes: fmt.minutes, includesWriting: formatId === 'full' };
  }

  /* ===================================================================== *
   *  5. PREDICTION ENGINE — orientacyjna prognoza E8
   * ===================================================================== */
  function sectionScores(state, at) {
    const roll = rollup(state.records, at || nowMs());
    const out = {};
    CFG.EXAM_CONFIG.sections.forEach((sec) => {
      const r = roll[sec.skillRoot];
      out[sec.id] = { value: r ? r.value : null, n: r ? r.n : 0, pl: sec.pl, weight: sec.weight, points: sec.points };
    });
    return out;
  }

  function forecast(state, at) {
    const t = at || nowMs();
    const secs = sectionScores(state, t);
    const known = CFG.EXAM_CONFIG.sections.filter((s) => secs[s.id].value != null);
    const answers = state.stats ? state.stats.totalAnswers : 0;
    if (!known.length || answers < 8) {
      return {
        ready: false, value: null, low: null, high: null, confidence: 'none',
        sections: secs, answers,
        message: 'Potrzebujemy jeszcze kilku sesji, aby przygotować wiarygodną prognozę.'
      };
    }
    const wsum = known.reduce((a, s) => a + s.weight, 0);
    const masteryBased = known.reduce((a, s) => a + secs[s.id].value * s.weight, 0) / wsum;

    // dowody z egzaminów próbnych (świeższe ważą więcej)
    const exams = (state.examAttempts || []).slice().sort((a, b) => toMs(b.finishedAt) - toMs(a.finishedAt));
    let examBased = null;
    if (exams.length) {
      let w = 1, sum = 0, ws = 0;
      exams.slice(0, 5).forEach((ex) => { sum += ex.percent * w; ws += w; w *= 0.65; });
      examBased = sum / ws;
    }
    const wExam = exams.length ? Math.min(0.6, exams.length * 0.2) : 0;
    let value = examBased != null ? examBased * wExam + masteryBased * (1 - wExam) : masteryBased;
    value = clamp(round(value), 0, 100);

    const volume = answers + (exams.length * 40);
    const spread = clamp(round(13 - Math.min(8, volume / 45)), 4, 13);
    const confidence = (answers >= 200 && exams.length >= 2) ? 'high'
      : (answers >= 60 || exams.length >= 1) ? 'medium' : 'low';

    return {
      ready: true, value, low: clamp(value - spread, 0, 100), high: clamp(value + spread, 0, 100),
      confidence, sections: secs, answers, exams: exams.length,
      points: Math.round(CFG.EXAM_CONFIG.maxPoints * value / 100),
      maxPoints: CFG.EXAM_CONFIG.maxPoints,
      message: null
    };
  }

  /** Trend prognozy: porównanie z zapisanym punktem sprzed N dni. */
  function forecastTrend(state, days) {
    const hist = (state.forecastHistory || []).slice().sort((a, b) => toMs(a.at) - toMs(b.at));
    if (hist.length < 2) return null;
    const cutoff = nowMs() - (days || 30) * DAY;
    const past = hist.filter((h) => toMs(h.at) <= cutoff).pop() || hist[0];
    const last = hist[hist.length - 1];
    if (!past || past.value == null || last.value == null) return null;
    return { delta: last.value - past.value, from: past.value, to: last.value, days: days || 30 };
  }

  /**
   * Projekcja "co będzie, jeśli…". Świadomie ostrożna i opisana jako szacunek.
   * Zysk maleje wraz ze wzrostem wyniku (efekt sufitu).
   */
  function projection(state, opts) {
    const f = forecast(state);
    if (!f.ready) return null;
    const o = opts || {};
    const daysLeft = clamp(o.daysToExam == null ? 180 : o.daysToExam, 0, 400);
    const recentPace = (state.stats && state.stats.avgMinutesPerActiveDay) || 0;
    const activeRatio = clamp((state.stats && state.stats.activeDaysLast30 ? state.stats.activeDaysLast30 / 30 : 0.3), 0.05, 1);
    function gain(minutesPerDay, ratio) {
      const headroom = 100 - f.value;
      const effort = (minutesPerDay * ratio * daysLeft) / 60;         // godziny nauki
      const raw = headroom * (1 - Math.exp(-effort / 55));            // krzywa nasycenia
      return clamp(round(raw), 0, headroom);
    }
    return {
      now: f.value,
      currentPace: clamp(f.value + gain(recentPace || 8, activeRatio), 0, 100),
      with15: clamp(f.value + gain(15, Math.max(activeRatio, 0.8)), 0, 100),
      daysLeft
    };
  }

  /* ===================================================================== *
   *  6. ANSWER CHECKING
   * ===================================================================== */
  const CONTRACTIONS = [
    [/\bi'm\b/g, 'i am'], [/\bit's\b/g, 'it is'], [/\bhe's\b/g, 'he is'], [/\bshe's\b/g, 'she is'],
    [/\bthat's\b/g, 'that is'], [/\bthere's\b/g, 'there is'], [/\bwe're\b/g, 'we are'], [/\bthey're\b/g, 'they are'],
    [/\byou're\b/g, 'you are'], [/\bi've\b/g, 'i have'], [/\bwe've\b/g, 'we have'], [/\bthey've\b/g, 'they have'],
    [/\byou've\b/g, 'you have'], [/\bi'd\b/g, 'i would'], [/\bi'll\b/g, 'i will'], [/\bwe'll\b/g, 'we will'],
    [/\bdon't\b/g, 'do not'], [/\bdoesn't\b/g, 'does not'], [/\bdidn't\b/g, 'did not'], [/\bisn't\b/g, 'is not'],
    [/\baren't\b/g, 'are not'], [/\bwasn't\b/g, 'was not'], [/\bweren't\b/g, 'were not'], [/\bhaven't\b/g, 'have not'],
    [/\bhasn't\b/g, 'has not'], [/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'],
    [/\bmustn't\b/g, 'must not'], [/\bshouldn't\b/g, 'should not'], [/\bneedn't\b/g, 'need not']
  ];
  function normalize(str) {
    let s = String(str == null ? '' : str).toLowerCase().trim()
      .replace(/[’`´]/g, "'").replace(/\s+/g, ' ')
      .replace(/[.,!?;:]+$/g, '').replace(/^["'(]+|["')]+$/g, '');
    return s;
  }
  function normalizeDeep(str) {
    let s = normalize(str);
    CONTRACTIONS.forEach(([re, rep]) => { s = s.replace(re, rep); });
    return s.replace(/\s+/g, ' ').trim();
  }
  function textMatches(response, accepted) {
    const a = normalize(response), b = normalizeDeep(response);
    return (accepted || []).some((acc) => {
      const n = normalize(acc), d = normalizeDeep(acc);
      return a === n || b === d;
    });
  }

  /** @returns {{isCorrect:boolean, partial:number, expected:string}} */
  function checkAnswer(question, response) {
    const qq = question;
    const expected = qq.solution || '';
    switch (qq.type) {
      case 'single':
      case 'gap-select':
      case 'dialogue':
        return { isCorrect: response === qq.answer, partial: 0, expected: qq.options ? qq.options[qq.answer] : expected };
      case 'truefalse':
        return { isCorrect: response === qq.answer, partial: 0, expected: qq.answer ? 'Prawda' : 'Fałsz' };
      case 'multi': {
        const want = (qq.answers || []).slice().sort();
        const got = (response || []).slice().sort();
        const hit = got.filter((x) => want.indexOf(x) >= 0).length;
        const wrong = got.filter((x) => want.indexOf(x) < 0).length;
        const partial = clamp((hit - wrong) / Math.max(1, want.length), 0, 1);
        return { isCorrect: partial === 1, partial, expected: want.map((i) => qq.options[i]).join(' • ') };
      }
      case 'gap-open':
      case 'transform':
        return { isCorrect: textMatches(response, qq.accepted), partial: 0, expected: (qq.accepted || [])[0] || expected };
      case 'order': {
        const joined = normalize((response || []).join(' ')).replace(/[?.!]/g, '');
        const ok = (qq.accepted || []).some((acc) => normalize(acc).replace(/[?.!]/g, '') === joined);
        return { isCorrect: ok, partial: 0, expected: qq.solution };
      }
      case 'match': {
        // pairs[i].r to poprawne dopasowanie do pairs[i].l; extraOptions to
        // dystraktory (jak w arkuszu: „jedno zdanie zostało podane dodatkowo”)
        const map = response || {};
        if (qq.answerMap) {                       // A/B/C mogą powtarzać się w kluczu
          const want = qq.answerMap;
          const hit2 = want.filter((v, i) => map[i] === v).length;
          const part2 = want.length ? hit2 / want.length : 0;
          return { isCorrect: part2 === 1, partial: part2, expected: qq.solution };
        }
        const pairs = qq.pairs || [];
        const hit = pairs.filter((p, idx) => map[idx] === idx).length;
        const partial = pairs.length ? hit / pairs.length : 0;
        return { isCorrect: partial === 1, partial, expected: qq.solution };
      }
      case 'cloze': {
        // tekst z kilkoma lukami; każda luka jest osobno punktowana
        const gaps = qq.gaps || [];
        const resp = response || {};
        let hit = 0;
        gaps.forEach((g, i) => {
          const given = resp[i];
          if (given == null || given === '') return;
          if (g.options) { if (given === g.answer) hit++; }
          else if (textMatches(given, g.accepted)) hit++;
        });
        const partial = gaps.length ? hit / gaps.length : 0;
        return {
          isCorrect: partial === 1, partial,
          expected: gaps.map((g, i) => (i + 1) + '. ' + (g.options ? g.options[g.answer] : (g.accepted || [])[0])).join(' · ')
        };
      }
      default:
        return { isCorrect: false, partial: 0, expected };
    }
  }

  /* ===================================================================== *
   *  7. WRITING EVALUATOR (rule-based, orientacyjny)
   * ===================================================================== */
  const WRITING_RULES = [
    { re: /\bi\s+am\s+agree\b/gi, hint: 'W języku angielskim „zgadzam się” to czasownik, nie przymiotnik.', fix: 'I agree', skillId: 'grammar.syntax.negation' },
    { re: /\bhave\s+been\s+to\s+\w+\s+(yesterday|last\s+\w+)\b/gi, hint: 'Present Perfect nie łączy się z określeniem zamkniętego czasu przeszłego.', fix: 'Użyj Past Simple (np. I went … yesterday).', skillId: 'grammar.tenses.present-perfect.pp-vs-past-simple' },
    { re: /\b(have|has)\s+(saw|went|did|came|took|made)\b/gi, hint: 'Po have/has potrzebna jest III forma czasownika.', fix: 'have seen / have gone / have done', skillId: 'grammar.tenses.present-perfect.have-has-participle' },
    { re: /\bdidn'?t\s+(saw|went|came|took|made|was)\b/gi, hint: 'Po didn’t czasownik wraca do formy podstawowej.', fix: "didn't see / didn't go", skillId: 'grammar.tenses.past-simple.questions-negations' },
    { re: /\bsince\s+\d+\s+(years|months|days|weeks)\b/gi, hint: '„since” łączy się z punktem w czasie, nie z długością okresu.', fix: 'for three years / since 2020', skillId: 'grammar.tenses.present-perfect.for-since' },
    { re: /\bmore\s+(better|worse|bigger|faster|easier|nicer)\b/gi, hint: 'To podwójne stopniowanie.', fix: 'better / bigger', skillId: 'grammar.structures.comparatives' },
    { re: /\bexplain\s+me\b/gi, hint: 'Po „explain” potrzebny jest przyimek „to”.', fix: 'explain to me', skillId: 'grammar.prepositions.dependent' },
    { re: /\bi\s+am\s+living\s+here\s+(for|since)\b/gi, hint: 'Okres trwający do teraz wymaga Present Perfect.', fix: 'I have lived here for…', skillId: 'grammar.tenses.present-perfect.for-since' },
    { re: /\bpeoples\b/gi, hint: '„people” to już liczba mnoga.', fix: 'people', skillId: 'grammar.determiners.countable-uncountable' },
    { re: /\binformations\b/gi, hint: '„information” jest niepoliczalne.', fix: 'information', skillId: 'grammar.determiners.countable-uncountable' },
    { re: /\bmake\s+(my|your|his|her|the)?\s*homework\b/gi, hint: 'Poprawna kolokacja to „do homework”.', fix: 'do my homework', skillId: 'vocabulary.collocations' },
    { re: /\bi\s+have\s+\d+\s+years\b/gi, hint: 'Wiek podajemy z czasownikiem „be”.', fix: 'I am 14 (years old)', skillId: 'vocabulary.human' },
    { re: /\bwe\s+will\s+meet\s+us\b/gi, hint: 'Niepotrzebny zaimek zwrotny.', fix: 'we will meet', skillId: 'grammar.pronouns.reflexive' },
    { re: /(^|[.!?]\s+)i\s/g, hint: null, fix: null, skillId: null, ignore: true },
    { re: /\bi\b/g, hint: 'Zaimek „I” zawsze piszemy wielką literą.', fix: 'I', skillId: 'writing.accuracy', caseSensitiveLower: true }
  ];
  const LINKERS = ['because', 'so', 'but', 'and then', 'however', 'also', 'first', 'finally', 'after that', 'although', 'moreover'];

  function evaluateWriting(task, text, rules) {
    const cfg = rules || CFG.EXAM_CONFIG.writingRules;
    const raw = String(text || '');
    const lower = raw.toLowerCase();
    const words = raw.trim() ? raw.trim().split(/\s+/) : [];
    const wordCount = words.length;
    const sentences = raw.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);

    /* --- treść: czy każdy podpunkt polecenia został zrealizowany --- */
    const bulletResults = (task.bullets || []).map((b) => ({
      id: b.id, label: b.label,
      covered: (b.any || []).some((kw) => lower.indexOf(kw.toLowerCase()) >= 0)
    }));
    const coveredCount = bulletResults.filter((b) => b.covered).length;
    const contentMax = (cfg.criteria.find((c) => c.id === 'content') || { max: 4 }).max;
    let content = Math.round(contentMax * (coveredCount / Math.max(1, bulletResults.length)));
    if (wordCount < (task.minWords || cfg.minWords)) content = Math.min(content, Math.max(0, contentMax - 2));

    /* --- spójność --- */
    const linkers = LINKERS.filter((l) => lower.indexOf(l) >= 0).length;
    const hasOpening = /^(hi|hello|dear|hey)\b/i.test(raw.trim());
    const hasClosing = /(see you|best wishes|love|take care|bye|regards|write soon)/i.test(raw);
    const coherenceMax = (cfg.criteria.find((c) => c.id === 'coherence') || { max: 2 }).max;
    let coherence = 0;
    if (linkers >= 1 && sentences.length >= 3) coherence = 1;
    if (linkers >= 2 && sentences.length >= 4 && (hasOpening || hasClosing)) coherence = coherenceMax;

    /* --- zakres środków --- */
    const uniq = new Set(words.map((w) => w.toLowerCase().replace(/[^a-z']/g, ''))).size;
    const variety = wordCount ? uniq / wordCount : 0;
    const richStructures = /(would|could|should|going to|have\s+\w+ed|have been|which|who|because|if\s)/i.test(raw);
    const rangeMax = (cfg.criteria.find((c) => c.id === 'range') || { max: 2 }).max;
    let range = 0;
    if (wordCount >= 40 && variety > 0.45) range = 1;
    if (wordCount >= 55 && variety > 0.52 && richStructures) range = rangeMax;

    /* --- poprawność: wykrywanie typowych błędów --- */
    const issues = [];
    WRITING_RULES.forEach((rule) => {
      if (rule.ignore) return;
      let m;
      const re = new RegExp(rule.re.source, rule.re.flags.replace('g', '') + 'g');
      while ((m = re.exec(raw)) !== null) {
        if (rule.caseSensitiveLower) {
          // "i" jako osobne słowo pisane małą literą
          const seg = raw.slice(m.index, m.index + m[0].length);
          if (seg !== 'i') continue;
        }
        issues.push({
          type: rule.skillId && rule.skillId.startsWith('vocabulary') ? 'vocab' : 'grammar',
          quote: m[0], hint: rule.hint, fix: rule.fix, skillId: rule.skillId, index: m.index
        });
        if (issues.length > 12) break;
      }
    });
    bulletResults.filter((b) => !b.covered).forEach((b) => {
      issues.push({ type: 'content', quote: null, hint: 'Nie widzę realizacji podpunktu: „' + b.label + '”.', fix: 'Dopisz 1–2 zdania na ten temat.', skillId: 'writing.task-completion' });
    });

    const accuracyMax = (cfg.criteria.find((c) => c.id === 'accuracy') || { max: 2 }).max;
    const grammarIssues = issues.filter((i) => i.type !== 'content').length;
    const errorRate = wordCount ? grammarIssues / (wordCount / 40) : 99;
    let accuracy = errorRate <= 0.5 ? accuracyMax : errorRate <= 1.5 ? accuracyMax - 1 : 0;
    if (wordCount < 25) accuracy = 0;

    const criteria = [
      { id: 'content', pl: 'Realizacja treści', score: content, max: contentMax, comment: coveredCount + '/' + bulletResults.length + ' podpunktów widocznych w tekście' },
      { id: 'coherence', pl: 'Spójność i logika', score: coherence, max: coherenceMax, comment: linkers + ' wyrażeń łączących, ' + sentences.length + ' zdań' },
      { id: 'range', pl: 'Zakres środków językowych', score: range, max: rangeMax, comment: 'różnorodność słownictwa: ' + Math.round(variety * 100) + '%' },
      { id: 'accuracy', pl: 'Poprawność językowa', score: accuracy, max: accuracyMax, comment: grammarIssues + ' wykrytych potencjalnych błędów' }
    ];
    const total = criteria.reduce((a, c) => a + c.score, 0);
    const max = criteria.reduce((a, c) => a + c.max, 0);
    return {
      total, max, percent: Math.round(100 * total / max), criteria, issues, bulletResults, wordCount,
      tooShort: wordCount < (task.minWords || cfg.minWords),
      tooLong: wordCount > (task.maxWords || cfg.maxWords) * 1.4,
      disclaimer: cfg.disclaimer, heuristic: true
    };
  }

  /* ===================================================================== *
   *  8. XP / LEVELS
   * ===================================================================== */
  function xpForAnswer(question, isCorrect, confidence) {
    if (!isCorrect) return 2;                                  // za próbę też coś jest
    let xp = 10 + (question.difficulty || 2) * 2;
    if (confidence != null && confidence >= 0.9) xp += 4;      // pewny i poprawny
    if (question.section === 'writing') xp += 10;
    return xp;
  }
  function levelFor(xp) {
    const L = CFG.LEVELS;
    let cur = L[0];
    L.forEach((l) => { if (xp >= l.min) cur = l; });
    const next = L[L.indexOf(cur) + 1] || null;
    const span = (next ? next.min : cur.min + 1000) - cur.min;
    return {
      level: cur, next,
      progress: clamp((xp - cur.min) / span, 0, 1),
      toNext: next ? Math.max(0, next.min - xp) : 0,
      index: L.indexOf(cur) + 1
    };
  }

  /* ------------------------------ exports ------------------------------ */
  const engine = {
    util: { clamp, DAY, daysBetween, dayKey, avg, toMs, normalize, normalizeDeep },
    MASTERY_WEIGHTS, SRS_INTERVALS, SESSION_MIX, REASONS, LEVELS_M,
    emptyRecord, evidenceValue, applyAttempt, alphaFor, computeMastery, dataConfidence, masteryLevel, rollup, recencyFactor,
    scheduleReview, isDue, overdueDays,
    pool: POOL, questionsForSkill, getQuestion, passage, audio, trainableSkills,
    setScope, SCOPE_OPTS, questionInScope, balanceAnswerKeys, rotateOptions,
    priorityList, targetDifficulty, buildSession, buildExam, buildExamFromBlueprint, pickQuestion,
    seenMap, pickWritingTask,
    sectionScores, forecast, forecastTrend, projection,
    checkAnswer, textMatches,
    evaluateWriting, WRITING_RULES,
    xpForAnswer, levelFor
  };
  global.E8.engine = engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = engine;
})(typeof window !== 'undefined' ? window : globalThis);
