/* =========================================================================
   E8 English — domain tests (no framework, plain Node)
   Run:  node tools/test.mjs
   Covers: masteryEngine, spacedRepetition, learningEngine, predictionEngine,
           answer checking, writing evaluator, XP/levels, content integrity,
           store actions + demo seeding.
   ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* --- minimal browser shims used by the store layer --- */
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k)
};
globalThis.console.debug = () => { };

['js/data-skills.js', 'js/data-questions.js', 'js/data-questions-lu.js', 'js/data-content.js', 'js/engine.js', 'js/store.js']
  .forEach((f) => (0, eval)(fs.readFileSync(path.join(ROOT, f), 'utf8')));

const { skills: S, engine: E, store: ST, bank, content, config } = globalThis.E8;

/* ------------------------------- harness ------------------------------- */
let pass = 0, fail = 0;
const failures = [];
function test(name, fn) {
  try { fn(); pass++; process.stdout.write('.'); }
  catch (e) { fail++; failures.push({ name, e }); process.stdout.write('X'); }
}
function ok(cond, msg) { if (!cond) throw new Error(msg || 'oczekiwano prawdy'); }
function eq(a, b, msg) { if (a !== b) throw new Error((msg || 'równość') + `: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); }
function near(a, b, tol, msg) { if (Math.abs(a - b) > tol) throw new Error((msg || 'blisko') + `: ${a} vs ${b} (±${tol})`); }
function between(v, lo, hi, msg) { ok(v >= lo && v <= hi, (msg || 'zakres') + `: ${v} ∉ [${lo}, ${hi}]`); }

/* ===================== 1. CONTENT INTEGRITY ===================== */
test('każde pytanie ma istniejący primarySkillId', () => {
  E.pool.forEach((q) => ok(S.get(q.primarySkillId), 'brak skilla: ' + q.primarySkillId + ' (' + q.id + ')'));
});
test('powiązane skillIds istnieją', () => {
  E.pool.forEach((q) => (q.skillIds || []).forEach((sid) => ok(S.get(sid), 'brak skilla ' + sid + ' w ' + q.id)));
});
test('identyfikatory pytań są unikalne', () => {
  const seen = new Set();
  E.pool.forEach((q) => { ok(!seen.has(q.id), 'duplikat id: ' + q.id); seen.add(q.id); });
});
test('pytania zamknięte mają poprawny indeks odpowiedzi', () => {
  E.pool.filter((q) => ['single', 'gap-select', 'dialogue'].includes(q.type))
    .forEach((q) => ok(q.options && q.options[q.answer] !== undefined, 'zła odpowiedź w ' + q.id));
});
test('pytania otwarte mają listę akceptowanych odpowiedzi', () => {
  E.pool.filter((q) => ['gap-open', 'transform', 'order'].includes(q.type))
    .forEach((q) => ok(Array.isArray(q.accepted) && q.accepted.length, 'brak accepted w ' + q.id));
});
test('każde pytanie ma wyjaśnienie po polsku i trudność 1–5', () => {
  E.pool.forEach((q) => { ok(q.explanation && q.explanation.length > 10, 'brak wyjaśnienia: ' + q.id); between(q.difficulty, 1, 5, q.id); });
});
test('drzewo umiejętności ma spójnych rodziców', () => {
  S.all.forEach((n) => { if (n.parentId) ok(S.get(n.parentId), 'brak rodzica ' + n.parentId); });
  eq(S.areas.length, 7, 'liczba obszarów');
});
test('każda sekcja egzaminu wskazuje istniejący korzeń umiejętności', () => {
  config.EXAM_CONFIG.sections.forEach((sec) => ok(S.get(sec.skillRoot), 'brak korzenia ' + sec.skillRoot));
});
test('bank pokrywa wszystkie sekcje egzaminu', () => {
  config.EXAM_CONFIG.sections.filter((s) => s.id !== 'writing')
    .forEach((sec) => ok(E.questionsForSkill(sec.skillRoot).length >= 3, 'za mało pytań: ' + sec.id));
});

/* ============ 1a2. ŚRODKI JĘZYKOWE: tłumaczenia i transformacje ============ */
function openItems(skillId) {
  return E.pool.filter((q) => q.primarySkillId === skillId);
}
test('bank zawiera co najmniej 20 tlumaczen fragmentow i 20 transformacji', () => {
  ok(openItems('language-use.translation-fragments').length >= 20,
    'za malo tlumaczen: ' + openItems('language-use.translation-fragments').length);
  ok(openItems('language-use.transformations').length >= 20,
    'za malo transformacji: ' + openItems('language-use.transformations').length);
});
test('kazda akceptowana odpowiedz faktycznie przechodzi walidacje', () => {
  const bad = [];
  E.pool.filter((q) => ['gap-open', 'transform'].includes(q.type)).forEach((q) => {
    (q.accepted || []).forEach((a) => { if (!E.checkAnswer(q, a).isCorrect) bad.push(q.id + ' <- "' + a + '"'); });
  });
  eq(bad.length, 0, 'wzorcowe odpowiedzi odrzucone: ' + bad.join(', '));
});
test('tlumaczenia i transformacje pokrywaja gramatyke oraz slownictwo', () => {
  const items = openItems('language-use.translation-fragments').concat(openItems('language-use.transformations'));
  const skills = new Set();
  items.forEach((q) => (q.skillIds || []).forEach((sid) => skills.add(sid)));
  const gram = Array.from(skills).filter((x) => x.indexOf('grammar') === 0).length;
  const voc = Array.from(skills).filter((x) => x.indexOf('vocabulary') === 0).length;
  ok(gram >= 15, 'za male pokrycie gramatyki: ' + gram + ' zagadnien');
  ok(voc >= 10, 'za male pokrycie slownictwa: ' + voc + ' zakresow');
});
test('kazde zadanie ze srodkow jezykowych ma podpowiedz i typowy blad', () => {
  const items = openItems('language-use.translation-fragments').concat(openItems('language-use.transformations'));
  items.forEach((q) => {
    ok(q.hints && q.hints.length >= 1, 'brak podpowiedzi: ' + q.id);
    ok(q.commonMistake && q.commonMistake.length > 5, 'brak typowego bledu: ' + q.id);
    ok(q.solution && q.solution.length > 5, 'brak pelnego rozwiazania: ' + q.id);
  });
});
test('zadania ze srodkow jezykowych mieszcza sie w zakresie egzaminu', () => {
  const items = openItems('language-use.translation-fragments').concat(openItems('language-use.transformations'));
  items.forEach((q) => {
    (q.skillIds || []).forEach((sid) => {
      ok(S.scopeOf(sid) !== 'out', 'zadanie ' + q.id + ' dotyka materialu spoza zakresu: ' + sid);
    });
  });
});

/* ============ 1b. KLUCZ ODPOWIEDZI: rozkład bez faworyzowania litery ======= */
function keyDistribution(optionCount) {
  const counts = new Array(optionCount).fill(0);
  let total = 0;
  E.pool.filter((q) => ['single', 'gap-select', 'dialogue'].includes(q.type)
    && Array.isArray(q.options) && q.options.length === optionCount)
    .forEach((q) => { counts[q.answer]++; total++; });
  return { counts, total };
}
test('poprawna odpowiedź rozkłada się równomiernie na A–D', () => {
  const { counts, total } = keyDistribution(4);
  ok(total >= 40, 'za mała próba: ' + total);
  counts.forEach((c, i) => {
    const share = c / total;
    ok(share >= 0.15 && share <= 0.35,
      'pozycja ' + 'ABCD'[i] + ' ma ' + Math.round(share * 100) + '% poprawnych odpowiedzi (oczekiwane 15–35%)');
  });
});
test('żadna litera nie dominuje w pytaniach 3-opcyjnych', () => {
  const { counts, total } = keyDistribution(3);
  if (total < 6) return;                       // za mało danych, pomijamy
  ok(Math.max.apply(null, counts) / total <= 0.5, 'jedna pozycja dominuje');
});
test('przestawienie wariantów zachowuje poprawną treść odpowiedzi', () => {
  const q = bank.byId['pp-001'];
  eq(q.options[q.answer], 'have seen', 'poprawny wariant zgubiony przy tasowaniu');
  ok(E.checkAnswer(q, q.answer).isCorrect);
  ok(!E.checkAnswer(q, (q.answer + 1) % q.options.length).isCorrect);
});
test('balans jest deterministyczny (ten sam układ po ponownym wczytaniu)', () => {
  const snapshot = E.pool.filter((x) => Array.isArray(x.options)).map((x) => x.id + ':' + x.answer + ':' + x.options.join('|'));
  E.balanceAnswerKeys(E.pool);              // ponowne wywołanie nie może nic zmienić w kluczu treściowym
  const after = E.pool.filter((x) => Array.isArray(x.options)).map((x) => x.id + ':' + x.options[x.answer]);
  snapshot.forEach((row, i) => {
    const id = row.split(':')[0];
    const correctText = row.split(':')[2].split('|')[+row.split(':')[1]];
    eq(after[i], id + ':' + correctText, 'zmieniła się poprawna odpowiedź dla ' + id);
  });
});


/* ============ 1d. ROTACJA WARIANTÓW PRZY PODANIU ZADANIA ============ */
test('w wygenerowanych sesjach żadna litera nie dominuje', () => {
  const demoS = ST.seedDemoStudent('Rot', 11, {});
  const counts = [0, 0, 0, 0];
  let n = 0;
  for (let i = 0; i < 20; i++) {
    demoS.recentQuestionIds = [];
    E.buildSession(demoS, { minutes: 15, count: 20 }).items.forEach((it) => {
      const q = it.question;
      if (['single', 'gap-select', 'dialogue'].includes(q.type) && q.options.length === 4) { counts[q.answer]++; n++; }
    });
  }
  ok(n >= 100, 'za mała próba: ' + n);
  counts.forEach((c, i) => between(c / n, 0.15, 0.35, 'udział pozycji ' + 'ABCD'[i]));
});
test('rotacja nie psuje poprawności odpowiedzi', () => {
  const q = bank.byId['fun-001'];
  const correctText = q.options[q.answer];
  E.rotateOptions(q); E.rotateOptions(q); E.rotateOptions(q);
  eq(q.options[q.answer], correctText, 'po rotacji poprawna odpowiedź wskazuje inną treść');
  ok(E.checkAnswer(q, q.answer).isCorrect);
});
test('kolejność liter nie tworzy przewidywalnego cyklu', () => {
  const demoS = ST.seedDemoStudent('Seq', 5, {});
  const seq = [];
  for (let i = 0; i < 12; i++) {
    demoS.recentQuestionIds = [];
    E.buildSession(demoS, { minutes: 15, count: 20 }).items.forEach((it) => {
      const q = it.question;
      if (['single', 'gap-select', 'dialogue'].includes(q.type) && q.options.length === 4) seq.push(q.answer);
    });
  }
  ok(seq.length >= 60, 'za mała próba');
  // ile razy następna litera jest o 1 dalej (wzorzec A→B→C→D→A)?
  let cyclic = 0;
  for (let i = 1; i < seq.length; i++) if ((seq[i - 1] + 1) % 4 === seq[i]) cyclic++;
  const share = cyclic / (seq.length - 1);
  ok(share < 0.55, 'układ liter jest cykliczny w ' + Math.round(share * 100) + '% przejść');
});
test('rotacja nie dotyczy typów, w których kolejność ma znaczenie', () => {
  const tf = bank.byId['tf-001'];
  const before = JSON.stringify(tf.answer);
  E.rotateOptions(tf);
  eq(JSON.stringify(tf.answer), before, 'zmieniono pytanie prawda/fałsz');
});

/* ============ 1c. ZAKRES EGZAMINU ============ */
test('zagadnienia spoza zakresu są oznaczone', () => {
  eq(S.scopeOf('grammar.structures.reported-speech'), 'out');
  eq(S.scopeOf('grammar.syntax.question-tags'), 'out');
  eq(S.scopeOf('grammar.structures.conditional-2'), 'extended');
  eq(S.scopeOf('grammar.tenses.present-perfect.for-since'), 'core');
});
test('strona bierna i tryb rozkazujący SĄ w zakresie (są na egzaminie)', () => {
  eq(S.scopeOf('grammar.structures.passive-voice'), 'core');
  eq(S.scopeOf('grammar.structures.imperative'), 'core');
  ok(E.questionsForSkill('grammar.structures.passive-voice').length >= 2, 'brak zadań ze strony biernej');
});
test('scope dziedziczy się w dół drzewa', () => {
  S.descendants('grammar.structures.reported-speech').forEach((n) => eq(S.scopeOf(n.id), 'out'));
});
const scopeDemo = ST.seedDemoStudent('Test', 3, {});
test('trening nie zawiera materiału spoza zakresu', () => {
  const plan = E.buildSession(scopeDemo, { minutes: 15, count: 25 });
  plan.items.forEach((it) => {
    eq(S.inScope(it.question.primarySkillId, {}), true,
      'do treningu trafiło zagadnienie spoza zakresu: ' + it.question.primarySkillId);
  });
});
test('symulacja egzaminu nie zawiera materiału spoza zakresu', () => {
  const ex = E.buildExam(scopeDemo, 'training');
  ex.items.forEach((it) => eq(S.inScope(it.question.primarySkillId, {}), true, 'poza zakresem: ' + it.question.id));
});
test('lista priorytetów pomija materiał spoza zakresu', () => {
  const list = E.priorityList(scopeDemo, {});
  ok(!list.some((p) => S.scopeOf(p.skillId) !== 'core'), 'priorytety zawierają materiał spoza zakresu');
});
test('materiał spoza zakresu można ćwiczyć tylko na wyraźne życzenie', () => {
  eq(E.pickQuestion('grammar.syntax.question-tags', { used: new Set(), difficulty: 3 }), null);
  ok(E.pickQuestion('grammar.syntax.question-tags', { used: new Set(), difficulty: 3, anyScope: true }),
    'brak dostępu do ćwiczenia dodatkowego');
});
test('materiał spoza zakresu nie zaniża wyniku obszaru', () => {
  const recs = {};
  const many = (id, okv) => feed(id, Array.from({ length: 12 }, () => ({ ok: okv, d: 3 })));
  recs['grammar.structures.conditional-1'] = many('grammar.structures.conditional-1', true);
  const withoutOut = E.rollup(recs)['grammar.structures'].value;
  recs['grammar.syntax.question-tags'] = many('grammar.syntax.question-tags', false);
  recs['grammar.structures.reported-speech'] = many('grammar.structures.reported-speech', false);
  const withOut = E.rollup(recs)['grammar.structures'].value;
  eq(withOut, withoutOut, 'zagadnienia spoza zakresu wpłynęły na wynik obszaru');
});
test('konfiguracja egzaminu sumuje się do maksymalnej liczby punktów', () => {
  const sum = config.EXAM_CONFIG.sections.reduce((a, s) => a + s.points, 0);
  eq(sum, config.EXAM_CONFIG.maxPoints, 'punkty sekcji ≠ maxPoints');
  eq(config.EXAM_CONFIG.closedPoints + config.EXAM_CONFIG.openPoints, config.EXAM_CONFIG.maxPoints);
  const w = config.EXAM_CONFIG.sections.reduce((a, s) => a + s.weight, 0);
  near(w, 1, 0.001, 'wagi sekcji nie sumują się do 1');
});

/* ============ 1e. FORMAT ARKUSZA (blueprint + typy zadań) ============ */
test('blueprint arkusza sumuje sie do maksymalnej liczby punktow', () => {
  const bp = config.EXAM_CONFIG.blueprint;
  ok(Array.isArray(bp) && bp.length >= 10, 'brak blueprintu');
  eq(bp.reduce((a, t) => a + t.points, 0), config.EXAM_CONFIG.maxPoints, 'punkty zadan != maxPoints');
  eq(bp[bp.length - 1].section, 'writing', 'wypowiedz pisemna powinna byc ostatnim zadaniem');
  bp.forEach((t, i) => eq(t.no, i + 1, 'numeracja zadan musi byc ciagla'));
});
test('pelna symulacja odwzorowuje uklad arkusza', () => {
  const demoB = ST.seedDemoStudent('BP', 9, {});
  const ex = E.buildExam(demoB, 'full');
  eq(ex.includesWriting, true, 'brak wypowiedzi pisemnej w pelnej symulacji');
  const wanted = config.EXAM_CONFIG.blueprint.filter((t) => t.section !== 'writing').map((t) => t.no);
  const got = Array.from(new Set(ex.items.map((i) => i.taskNo)));
  wanted.forEach((no) => ok(got.indexOf(no) >= 0, 'brak zadania nr ' + no + ' w arkuszu'));
  const ids = ex.items.map((i) => i.questionId);
  eq(new Set(ids).size, ids.length, 'duplikaty zadan w arkuszu');
  ex.items.forEach((i) => ok(i.taskInstruction && i.taskInstruction.length > 5, 'brak polecenia w zadaniu ' + i.taskNo));
});
test('kazde zadanie z blueprintu ma pokrycie w banku', () => {
  const demoB = ST.seedDemoStudent('BP2', 12, {});
  const ex = E.buildExam(demoB, 'full');
  eq(ex.gaps.filter((g) => g.missing).length, 0, 'brak zadan dla: ' + JSON.stringify(ex.gaps));
});
test('bank zawiera wszystkie typy zadan uzywane w arkuszu', () => {
  const types = new Set(E.pool.map((q) => q.type));
  ['single', 'truefalse', 'multi', 'gap-open', 'gap-select', 'transform', 'order', 'match', 'dialogue', 'cloze']
    .forEach((t) => ok(types.has(t), 'brak zadan typu ' + t));
});
test('cloze: kazda luka punktowana osobno', () => {
  const q = E.pool.find((x) => x.type === 'cloze' && x.gaps && x.gaps.length >= 3);
  ok(q, 'brak zadania typu cloze');
  const full = {};
  q.gaps.forEach((g, i) => { full[i] = g.options ? g.answer : g.accepted[0]; });
  eq(E.checkAnswer(q, full).isCorrect, true, 'komplet odpowiedzi nie zalicza sie');
  const partialResp = {};
  q.gaps.forEach((g, i) => { if (i === 0) partialResp[i] = g.options ? g.answer : g.accepted[0]; else partialResp[i] = 'zzz'; });
  const r = E.checkAnswer(q, partialResp);
  eq(r.isCorrect, false);
  between(r.partial, 0.1, 0.9, 'brak punktacji czesciowej');
});
test('dobieranie z dystraktorem: zbedna opcja nigdy nie jest poprawna', () => {
  const q = E.pool.find((x) => x.type === 'match' && x.extraOptions && x.extraOptions.length);
  ok(q, 'brak zadania z dystraktorem');
  const good = {};
  q.pairs.forEach((p2, i) => { good[i] = i; });
  eq(E.checkAnswer(q, good).isCorrect, true);
  const withDistractor = Object.assign({}, good, { 0: -1 });
  eq(E.checkAnswer(q, withDistractor).isCorrect, false, 'dystraktor zaliczony jako poprawny');
});
test('dobieranie z powtarzalnymi odpowiedziami (A/B/C)', () => {
  const q = E.pool.find((x) => x.type === 'match' && x.answerMap);
  ok(q, 'brak zadania z answerMap');
  const good = {};
  q.answerMap.forEach((v, i) => { good[i] = v; });
  eq(E.checkAnswer(q, good).isCorrect, true);
  const bad = Object.assign({}, good);
  bad[0] = (q.answerMap[0] + 1) % q.rightOptions.length;
  const r = E.checkAnswer(q, bad);
  eq(r.isCorrect, false);
  ok(r.partial > 0, 'brak punktacji czesciowej przy dobieraniu');
});
test('kazda sekcja arkusza ma zadania w formacie egzaminacyjnym', () => {
  const need = { listening: ['match', 'cloze', 'single'], reading: ['match', 'cloze', 'truefalse', 'single'],
    functions: ['dialogue', 'match'], 'language-use': ['cloze', 'gap-open', 'transform'] };
  Object.keys(need).forEach((sec) => {
    const types = new Set(E.questionsForSkill(sec).map((q) => q.type));
    need[sec].forEach((t) => ok(types.has(t), 'sekcja ' + sec + ' nie ma zadan typu ' + t));
  });
});

/* ===================== 2. MASTERY ENGINE ===================== */
function feed(skillId, list) {
  let rec = E.emptyRecord(skillId);
  list.forEach((x) => {
    rec = E.applyAttempt(rec, {
      isCorrect: x.ok, difficulty: x.d, confidence: x.c == null ? null : x.c,
      source: x.src || 'daily_training', at: new Date().toISOString()
    });
  });
  return rec;
}
test('brak prób → mastery null', () => { eq(E.computeMastery(E.emptyRecord('x')), null); });
test('10× poprawnie na łatwych ≠ 100% (uwzględniamy trudność)', () => {
  const rec = feed('grammar.tenses.present-perfect.for-since', Array.from({ length: 10 }, () => ({ ok: true, d: 1 })));
  const m = E.computeMastery(rec);
  between(m, 30, 62, 'łatwe pytania nie dają mistrzostwa');
});
test('trudne poprawne odpowiedzi dają wyższe mastery niż łatwe', () => {
  const easy = E.computeMastery(feed('a', Array.from({ length: 10 }, () => ({ ok: true, d: 1 }))));
  const hard = E.computeMastery(feed('a', Array.from({ length: 10 }, () => ({ ok: true, d: 5 }))));
  ok(hard > easy + 15, `hard=${hard} easy=${easy}`);
});
test('10/10 łatwych + 2/10 trudnych ≈ „developing”, nie 60%', () => {
  const list = Array.from({ length: 10 }, () => ({ ok: true, d: 1 }))
    .concat(Array.from({ length: 8 }, () => ({ ok: false, d: 4 })), [{ ok: true, d: 4 }, { ok: true, d: 4 }]);
  const m = E.computeMastery(feed('a', list));
  between(m, 15, 58, 'nie może wyjść zwykłe 60%');
});
test('błędy obniżają mastery', () => {
  const good = E.computeMastery(feed('a', Array.from({ length: 12 }, () => ({ ok: true, d: 3 }))));
  const bad = E.computeMastery(feed('a', Array.from({ length: 12 }, (_, i) => ({ ok: i % 3 === 0, d: 3 }))));
  ok(bad < good, `${bad} < ${good}`);
});
test('mastery zawsze w zakresie 0–100', () => {
  [1, 2, 3, 4, 5].forEach((d) => {
    [true, false].forEach((okv) => {
      const m = E.computeMastery(feed('a', Array.from({ length: 30 }, () => ({ ok: okv, d }))));
      between(m, 0, 100);
    });
  });
});
test('świeżość: stara wiedza ma niższe mastery niż świeża', () => {
  const rec = feed('a', Array.from({ length: 12 }, () => ({ ok: true, d: 3 })));
  const fresh = E.computeMastery(rec);
  const stale = Object.assign({}, rec, { lastAt: new Date(Date.now() - 120 * 86400000).toISOString() });
  ok(E.computeMastery(stale) < fresh, 'zapominanie nie działa');
});
test('kalibracja: pewna błędna odpowiedź zwiększa licznik misconceptions', () => {
  const rec = feed('a', [{ ok: false, d: 3, c: 1 }, { ok: false, d: 2, c: 1 }]);
  eq(rec.misconceptions, 2);
});
test('poziomy opanowania mają poprawne progi', () => {
  eq(E.masteryLevel(0).id, 'weak'); eq(E.masteryLevel(39).id, 'weak');
  eq(E.masteryLevel(40).id, 'developing'); eq(E.masteryLevel(60).id, 'improving');
  eq(E.masteryLevel(75).id, 'strong'); eq(E.masteryLevel(90).id, 'mastered');
  eq(E.masteryLevel(null).id, 'unknown');
});
test('dataConfidence rośnie z liczbą prób', () => {
  eq(E.dataConfidence({ attempts: 2 }).id, 'low');
  eq(E.dataConfidence({ attempts: 8 }).id, 'medium');
  eq(E.dataConfidence({ attempts: 40 }).id, 'high');
});

/* ===================== 3. PROPAGACJA (ROLLUP) ===================== */
test('słaba podumiejętność ciągnie w dół rodzica', () => {
  const strong = {}, mixed = {};
  const kids = S.children('grammar.tenses.present-perfect').map((n) => n.id);
  kids.forEach((id) => { strong[id] = feed(id, Array.from({ length: 10 }, () => ({ ok: true, d: 4 }))); });
  kids.forEach((id, i) => {
    mixed[id] = i === 0
      ? feed(id, Array.from({ length: 10 }, () => ({ ok: false, d: 3 })))
      : feed(id, Array.from({ length: 10 }, () => ({ ok: true, d: 4 })));
  });
  const a = E.rollup(strong)['grammar.tenses.present-perfect'].value;
  const b = E.rollup(mixed)['grammar.tenses.present-perfect'].value;
  ok(b < a - 8, `mixed=${b} strong=${a}`);
});
test('rollup przenosi wynik aż do obszaru', () => {
  const recs = {};
  S.leaves('reading').forEach((n) => { recs[n.id] = feed(n.id, Array.from({ length: 8 }, () => ({ ok: true, d: 3 }))); });
  const r = E.rollup(recs);
  ok(r['reading'].value > 40, 'obszar nie policzony');
});

/* ===================== 4. SPACED REPETITION ===================== */
test('poprawna odpowiedź wydłuża interwał', () => {
  let rec = E.emptyRecord('a');
  const s1 = E.scheduleReview(rec, { isCorrect: true, at: new Date().toISOString() });
  eq(s1.stage, 1);
  const s2 = E.scheduleReview({ srs: s1 }, { isCorrect: true, at: new Date().toISOString() });
  ok(new Date(s2.nextReviewAt) > new Date(s1.nextReviewAt), 'interwał nie rośnie');
});
test('błąd cofa etap, pewny błąd zeruje', () => {
  const base = { stage: 4, reviewCount: 5, lapses: 0 };
  eq(E.scheduleReview({ srs: base }, { isCorrect: false }).stage, 2);
  eq(E.scheduleReview({ srs: base }, { isCorrect: false, confidentWrong: true }).stage, 0);
});
test('pewny błąd planuje powtórkę w ciągu doby', () => {
  const s = E.scheduleReview({ srs: { stage: 3 } }, { isCorrect: false, confidentWrong: true, at: new Date().toISOString() });
  ok(new Date(s.nextReviewAt).getTime() - Date.now() < 86400000, 'za późna powtórka');
});
test('isDue / overdueDays działają', () => {
  const past = { attempts: 3, srs: { nextReviewAt: new Date(Date.now() - 3 * 86400000).toISOString() } };
  ok(E.isDue(past)); near(E.overdueDays(past), 3, 0.1);
  ok(!E.isDue({ attempts: 3, srs: { nextReviewAt: new Date(Date.now() + 86400000).toISOString() } }));
});

/* ===================== 5. LEARNING ENGINE ===================== */
ST.load();
ST.reset(true);                    // demo student "Kuba"
const demo = ST.state;

test('demo seed odtwarza zamierzony profil', () => {
  const r = E.rollup(demo.records);
  between(r['reading'].value, 78, 94, 'Reading');
  between(r['listening'].value, 68, 88, 'Listening');
  between(r['grammar.tenses.present-perfect'].value, 30, 55, 'Present Perfect');
  ok(r['language-use'].value < r['reading'].value, 'środki językowe powinny być słabsze niż czytanie');
});
test('priorityList stawia słabe i zaległe umiejętności na górze', () => {
  const list = E.priorityList(demo, {});
  ok(list.length > 20);
  const top10 = list.slice(0, 10);
  const avgTop = top10.reduce((a, p) => a + (p.mastery == null ? 50 : p.mastery), 0) / 10;
  const avgAll = list.reduce((a, p) => a + (p.mastery == null ? 50 : p.mastery), 0) / list.length;
  ok(avgTop < avgAll, `top=${avgTop} all=${avgAll}`);
});
test('buildSession zwraca zamówioną liczbę zadań bez duplikatów', () => {
  const plan = E.buildSession(demo, { minutes: 12 });
  between(plan.items.length, 8, 20);
  const ids = plan.items.map((i) => i.questionId);
  eq(new Set(ids).size, ids.length, 'duplikaty w sesji');
});
test('sesja nie składa się głównie z mocnego obszaru (Reading)', () => {
  const plan = E.buildSession(demo, { minutes: 15 });
  const readingShare = plan.items.filter((i) => S.areaOf(i.question.primarySkillId).id === 'reading').length / plan.items.length;
  ok(readingShare < 0.4, 'zbyt dużo Reading: ' + Math.round(readingShare * 100) + '%');
});
test('sesja zawiera zadania z obszarów o najwyższym priorytecie', () => {
  const plan = E.buildSession(demo, { minutes: 15 });
  ok(plan.focusSkills.length >= 1, 'brak focusSkills');
  const weakAreas = ['grammar', 'language-use', 'functions'];
  const hit = plan.items.filter((i) => weakAreas.includes(S.areaOf(i.question.primarySkillId).id)).length;
  ok(hit >= plan.items.length * 0.4, 'za mało zadań ze słabych obszarów');
});
test('adaptacja trudności: wyższe mastery → trudniejsze zadania', () => {
  eq(E.targetDifficulty(0), 1);
  ok(E.targetDifficulty(90) > E.targetDifficulty(30));
  between(E.targetDifficulty(100), 1, 5);
});
test('buildExam respektuje strukturę sekcji', () => {
  const ex = E.buildExam(demo, 'mini');
  ok(ex.items.length >= 8, 'za mało zadań: ' + ex.items.length);
  const secs = new Set(ex.items.map((i) => i.section));
  ok(secs.size >= 3, 'za mało sekcji');
  const ids = ex.items.map((i) => i.questionId);
  eq(new Set(ids).size, ids.length, 'duplikaty w arkuszu');
});

/* ===================== 6. PREDICTION ENGINE ===================== */
test('brak danych → brak prognozy (bez zmyślania)', () => {
  const empty = ST.blankState('Nowy');
  const f = E.forecast(empty);
  eq(f.ready, false); eq(f.value, null); ok(f.message.length > 10);
});
test('prognoza demo mieści się w sensownym zakresie i ma pasmo', () => {
  const f = E.forecast(demo);
  ok(f.ready); between(f.value, 40, 95);
  ok(f.low < f.value && f.value < f.high, 'brak przedziału');
  ok(['low', 'medium', 'high'].includes(f.confidence));
});
test('więcej danych → węższy przedział', () => {
  const few = Object.assign({}, demo, { stats: Object.assign({}, demo.stats, { totalAnswers: 20 }), examAttempts: [] });
  const many = Object.assign({}, demo, { stats: Object.assign({}, demo.stats, { totalAnswers: 900 }) });
  ok((E.forecast(many).high - E.forecast(many).low) <= (E.forecast(few).high - E.forecast(few).low));
});
test('projekcja nie przekracza 100% i rośnie z nakładem pracy', () => {
  const p = E.projection(demo, { daysToExam: 120 });
  between(p.with15, p.now, 100);
  ok(p.with15 >= p.currentPace - 1, 'więcej nauki nie może dać mniej');
});

/* ===================== 7. ANSWER CHECKING ===================== */
test('pytanie zamknięte', () => {
  const q = bank.byId['pp-001'];
  // indeks poprawnej odpowiedzi zmienia się przy każdym podaniu zadania —
  // sprawdzamy więc treść, a nie literę
  eq(q.options[q.answer], 'have seen');
  ok(E.checkAnswer(q, q.answer).isCorrect);
  ok(!E.checkAnswer(q, (q.answer + 1) % q.options.length).isCorrect);
});
test('prawda/fałsz', () => {
  const q = bank.byId['tf-001'];
  ok(E.checkAnswer(q, false).isCorrect);
  ok(!E.checkAnswer(q, true).isCorrect);
});
test('luka otwarta ignoruje wielkość liter i interpunkcję', () => {
  const q = bank.byId['pp-011'];
  ok(E.checkAnswer(q, 'have').isCorrect);
  ok(E.checkAnswer(q, ' Have. ').isCorrect);
  ok(!E.checkAnswer(q, 'did').isCorrect);
});
test('transformacja akceptuje formy skrócone i warianty', () => {
  const q = bank.byId['pp-010'];
  ok(E.checkAnswer(q, 'have learnt').isCorrect);
  ok(E.checkAnswer(q, "'ve learned").isCorrect);
  ok(E.checkAnswer(q, 'have been learning').isCorrect);
  ok(!E.checkAnswer(q, 'learnt').isCorrect);
});
test('tłumaczenie fragmentu: „nie musisz” ≠ mustn’t', () => {
  const q = bank.byId['lu-004'];
  ok(E.checkAnswer(q, "don't have to").isCorrect);
  ok(E.checkAnswer(q, 'do not have to').isCorrect);
  ok(!E.checkAnswer(q, "mustn't").isCorrect);
});
test('układanie zdania', () => {
  const q = bank.byId['lu-006'];
  ok(E.checkAnswer(q, ['Have', 'you', 'ever', 'been', 'to', 'London']).isCorrect);
  ok(!E.checkAnswer(q, ['Have', 'ever', 'you', 'been', 'to', 'London']).isCorrect);
});
test('wielokrotny wybór liczy wynik częściowy', () => {
  const q = bank.byId['lu-009'];
  const want = q.answers.slice();
  eq(E.checkAnswer(q, want).isCorrect, true);
  const partial = E.checkAnswer(q, [want[0]]);
  eq(partial.isCorrect, false); between(partial.partial, 0.4, 0.6);
  const distractor = [0, 1, 2, 3].find((i) => want.indexOf(i) < 0);
  ok(E.checkAnswer(q, want.concat(distractor)).partial < 1, 'zła odpowiedź musi obniżać wynik');
});
test('dobieranie par: pełne i częściowe', () => {
  const q = bank.byId['voc-010'];
  ok(E.checkAnswer(q, { 0: 0, 1: 1, 2: 2, 3: 3 }).isCorrect);
  const p = E.checkAnswer(q, { 0: 0, 1: 1, 2: 3, 3: 2 });
  eq(p.isCorrect, false); near(p.partial, 0.5, 0.01);
});
test('normalizacja skrótów działa w obie strony', () => {
  ok(E.textMatches("don't", ['do not']));
  ok(E.textMatches('I have', ["i've"]));
  ok(!E.textMatches('do', ['do not']));
});

/* ===================== 8. WRITING EVALUATOR ===================== */
const task = content.WRITING_TASKS[0];
test('pusta praca dostaje 0 za poprawność i jest oznaczona jako za krótka', () => {
  const ev = E.evaluateWriting(task, '');
  eq(ev.tooShort, true);
  eq(ev.criteria.find((c) => c.id === 'accuracy').score, 0);
});
test('dobra praca realizuje podpunkty i zdobywa punkty', () => {
  const text = `Hi Megan,
How are you? I am really happy that you are coming to my town in May.
You should visit the old town square because it is very beautiful and there is a famous castle there.
We can go there on Saturday and then we could eat pierogi in a small restaurant.
See you soon,
Kuba`;
  const ev = E.evaluateWriting(task, text);
  eq(ev.bulletResults.filter((b) => b.covered).length, 3, 'nie wykryto wszystkich podpunktów');
  ok(ev.total >= 7, 'za mało punktów: ' + ev.total);
  between(ev.percent, 0, 100);
});
test('wykrywa typowe błędy (since + okres, make homework)', () => {
  const ev = E.evaluateWriting(task, 'I live here since 5 years and I make my homework every day in the park because it is interesting.');
  const hints = ev.issues.map((i) => i.skillId);
  ok(hints.includes('grammar.tenses.present-perfect.for-since'), 'nie wykryto since + okres');
  ok(hints.includes('vocabulary.collocations'), 'nie wykryto make homework');
});
test('niezrealizowany podpunkt trafia do listy problemów', () => {
  const ev = E.evaluateWriting(task, 'Hello Megan. I am fine. See you soon.');
  ok(ev.issues.some((i) => i.type === 'content'), 'brak informacji o brakującej treści');
});
test('ocena nie przekracza maksimum i ma etykietę heurystyki', () => {
  const ev = E.evaluateWriting(task, 'Hi! '.repeat(60));
  between(ev.total, 0, ev.max);
  eq(ev.heuristic, true);
  ok(ev.disclaimer.length > 10);
});

/* ===================== 9. XP / LEVELS ===================== */
test('XP rośnie z trudnością, błąd daje minimalne XP', () => {
  const easy = E.xpForAnswer({ difficulty: 1 }, true, null);
  const hard = E.xpForAnswer({ difficulty: 5 }, true, null);
  ok(hard > easy);
  eq(E.xpForAnswer({ difficulty: 5 }, false, null), 2);
});
test('poziomy: progi i postęp', () => {
  eq(E.levelFor(0).level.id, 'starter');
  eq(E.levelFor(900).level.id, 'explorer');
  eq(E.levelFor(1840).level.id, 'challenger');
  eq(E.levelFor(9000).level.id, 'champion');
  between(E.levelFor(1000).progress, 0, 1);
});

/* ===================== 10. STORE ACTIONS ===================== */
test('recordAttempt zapisuje próbę, XP, mastery i zeszyt błędów', () => {
  const before = ST.state.xp;
  const q = bank.byId['pp-003'];
  const beforeAnswers = ST.state.stats.totalAnswers;
  const res = ST.actions.recordAttempt({ question: q, response: 1, isCorrect: true, partial: 0, confidence: 1, source: 'daily_training' });
  ok(ST.state.xp > before, 'XP nie wzrosło');
  eq(ST.state.stats.totalAnswers, beforeAnswers + 1);
  ok(ST.state.records[q.primarySkillId].attempts > 0);
  ok(res.attempt.id);

  const mBefore = ST.state.mistakes.length;
  ST.actions.recordAttempt({ question: q, response: 0, isCorrect: false, partial: 0, confidence: 1, source: 'daily_training' });
  eq(ST.state.mistakes.length, mBefore + 1, 'błąd nie trafił do zeszytu');
  eq(ST.state.mistakes[0].confident, true, 'nie oznaczono misconception');
});
test('poprawna odpowiedź na wcześniej błędne pytanie zmienia status błędu', () => {
  const q = bank.byId['mod-002'];
  ST.actions.recordAttempt({ question: q, response: 0, isCorrect: false, source: 'daily_training' });
  ST.actions.recordAttempt({ question: q, response: 1, isCorrect: true, source: 'daily_training' });
  const m = ST.state.mistakes.find((x) => x.questionId === q.id);
  ok(m.status !== 'todo', 'status nie zmieniony: ' + m.status);
});
test('spaced repetition jest planowane po każdej odpowiedzi', () => {
  const q = bank.byId['ps-001'];
  ST.actions.recordAttempt({ question: q, response: 1, isCorrect: true, source: 'daily_training' });
  const rec = ST.state.records[q.primarySkillId];
  ok(rec.srs.nextReviewAt, 'brak terminu powtórki');
  ok(new Date(rec.srs.nextReviewAt) > new Date(), 'termin w przeszłości');
});
test('sesja: start → finish zapisuje podsumowanie i historię prognozy', () => {
  const plan = E.buildSession(ST.state, { minutes: 6 });
  ST.actions.startSession(plan, { source: 'daily_training' });
  ok(ST.state.activeSession, 'brak aktywnej sesji');
  const fhBefore = ST.state.forecastHistory.length;
  const out = ST.actions.finishSession({ total: 6, correct: 5, percent: 83, seconds: 300, xp: 70 });
  eq(ST.state.activeSession, null);
  eq(ST.state.sessions[0].percent, 83);
  ok(ST.state.forecastHistory.length >= fhBefore);
  ok(out.session.finishedAt);
});
test('osiągnięcia odblokowują się po przekroczeniu progu', () => {
  const s = ST.state;
  delete s.achievements['century'];
  s.stats.totalAnswers = 150;
  const un = ST.actions.checkAchievements();
  ok(un.some((a) => a.id === 'century'), 'nie odblokowano odznaki');
  ok(s.achievements['century'], 'brak wpisu odznaki');
});
test('analiza strat grupuje błędy po zagadnieniu', () => {
  const loss = ST.derived.lossAnalysis(30);
  ok(Array.isArray(loss.list));
  if (loss.list.length) ok(loss.list[0].points >= loss.list[loss.list.length - 1].points, 'brak sortowania');
});
test('stan przetrwa zapis i odczyt z localStorage', () => {
  ST.save();
  const xp = ST.state.xp;
  ST.load();
  eq(ST.state.xp, xp, 'utracono XP przy odczycie');
});
test('klasa demo generuje różne profile uczniów', () => {
  const cls = ST.demo.demoClass();
  eq(cls.length, 8);
  const forecasts = cls.map((c) => c.forecast.value);
  ok(new Set(forecasts).size > 3, 'profile zbyt podobne');
});

/* ------------------------------- report -------------------------------- */
console.log('\n');
failures.forEach((f) => console.error('✗ ' + f.name + '\n   ' + f.e.message));
console.log(`\n${pass} testów przeszło, ${fail} nie przeszło.`);
process.exit(fail ? 1 : 0);
