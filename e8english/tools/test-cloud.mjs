/* =========================================================================
   🎓 E8 English — testy konta Sowie Fiszki (e8-cloud.js) z udawanym Supabase
   Run:  node e8english/tools/test-cloud.mjs
   Covers: start gościa / konta / demo, przejęcie postępu gościa, plan z bazy,
           zapis (e8_save) z wersją, konflikt dwóch urządzeń + scalanie,
           skrót do paneli (summaryOf / stateFromSummary), wyczyszczenie danych.
   ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mem = new Map(), ses = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.sessionStorage = { getItem: (k) => (ses.has(k) ? ses.get(k) : null), setItem: (k, v) => ses.set(k, String(v)), removeItem: (k) => ses.delete(k) };
globalThis.navigator = { onLine: true };
const listeners = {};
globalThis.document = { visibilityState: 'visible', querySelectorAll: () => [], addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); } };
globalThis.window = globalThis;
globalThis.addEventListener = (t, f) => { (listeners[t] = listeners[t] || []).push(f); };
globalThis.location = { hash: '', reload() {} };
globalThis.console.debug = () => { };

['js/data-skills.js', 'js/data-questions.js', 'js/data-questions-lu.js', 'js/data-content.js', 'js/data-content-2.js', 'js/data-content-3.js', 'js/data-content-4.js', 'js/engine.js', 'js/store.js', 'js/e8-cloud.js']
  .forEach((f) => (0, eval)(fs.readFileSync(path.join(ROOT, f), 'utf8')));
const { engine: E, store: ST } = globalThis.E8;
const CL = globalThis.E8Cloud;
const toasts = [];
globalThis.E8.ui = { toast: (o) => toasts.push(o), modal: () => {} };
globalThis.E8.app = { focusMode: false, rerender() {}, current: { name: 'home' } };

/* -------------------------- udawany Supabase --------------------------- */
const server = { rows: {}, plan: { u1: 'premium' }, reason: { u1: 'trial' }, calls: [] };
function fakeClient(uid) {
  return {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
    auth: { getSession: async () => ({ data: { session: uid ? { user: { id: uid } } : null } }), onAuthStateChange() {} },
    async rpc(name, args) {
      server.calls.push(name);
      const row = server.rows[uid];
      if (name === 'e8_status') return { data: { plan: server.plan[uid] || 'free', reason: server.reason[uid] || null, rev: row ? row.rev : 0, login: 'ola', is_admin: false, is_teacher: false, is_parent: false, trial_ends_at: '2026-12-13T00:00:00Z', trial_started_at: '2026-12-06T00:00:00Z' }, error: null };
      if (name === 'e8_load') return { data: row ? { data: JSON.parse(JSON.stringify(row.data)), rev: row.rev } : null, error: null };
      if (name === 'e8_save') {
        if (row && row.rev !== args.p_base_rev) return { data: { ok: false, err: 'CONFLICT', rev: row.rev, data: JSON.parse(JSON.stringify(row.data)) }, error: null };
        if (!row && args.p_base_rev) { /* jak w SQL: brak wiersza → wstawiamy */ }
        const rev = row ? row.rev + 1 : 1;
        server.rows[uid] = { data: JSON.parse(JSON.stringify(args.p_data)), summary: args.p_summary, rev };
        return { data: { ok: true, rev }, error: null };
      }
      if (name === 'e8_delete_my_data') { delete server.rows[uid]; return { data: true, error: null }; }
      return { data: null, error: { message: 'unknown ' + name } };
    }
  };
}
// świeży moduł e8-cloud (jak nowe otwarcie strony)
function freshCloud() { (0, eval)(fs.readFileSync(path.join(ROOT, 'js/e8-cloud.js'), 'utf8')); return globalThis.E8Cloud; }

/* ------------------------------- harness ------------------------------- */
let pass = 0, fail = 0;
const failures = [];
async function test(name, fn) {
  try { await fn(); pass++; process.stdout.write('.'); }
  catch (e) { fail++; failures.push({ name, e }); process.stdout.write('X'); }
}
const ok = (c, m) => { if (!c) throw new Error(m || 'oczekiwano prawdy'); };
const eq = (a, b, m) => { if (a !== b) throw new Error((m || 'równość') + `: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
const q = (i) => E.pool.filter((x) => x.type === 'single' && !x.passageId && !x.audioId)[i];
function answer(i, correct) {
  const qq = q(i);
  return ST.actions.recordAttempt({ question: qq, response: correct ? qq.answer : (qq.answer + 1) % qq.options.length, isCorrect: correct, source: 'daily_training' });
}
let current = null;
async function bootPage(uid, cloud) {
  if (current && current.stop) current.stop();   // poprzednia „karta” zamknięta
  globalThis.supabase = uid === undefined ? undefined : fakeClient(uid);
  const C = cloud || freshCloud();
  current = C;
  await C.init();
  ST.load();
  C.afterLoad(ST.state);
  ST.enrich();
  C.start();
  return C;
}

/* ================================ testy ================================= */
await test('gość: plan Free, klucz e8.state.v1, rola uczeń', async () => {
  const C = await bootPage(null);
  eq(C.mode, 'guest'); eq(ST.key, 'e8.state.v1'); eq(ST.state.profile.plan, 'free'); eq(ST.state.profile.role, 'student');
  ST.actions.setProfile({ name: 'Ola', onboarded: true });
  answer(0, true); answer(1, false);
  ST.save();
  ok(JSON.parse(mem.get('e8.state.v1')).stats.totalAnswers === 2, 'postęp gościa w localStorage');
  eq(server.calls.length, 0, 'gość nie woła bazy');
});

let C1;
await test('logowanie: postęp gościa przechodzi na konto (konto bez danych E8)', async () => {
  C1 = await bootPage('u1');
  eq(C1.mode, 'account'); eq(ST.key, 'e8.state.v1.u1');
  eq(ST.state.stats.totalAnswers, 2, 'stan gościa na koncie');
  ok(!mem.has('e8.state.v1'), 'klucz gościa usunięty');
  eq(ST.state.profile.plan, 'premium', 'plan z e8_status (7 dni gratis)');
  ok(C1.meta.dirty, 'do wysłania');
});

await test('pierwszy zapis na konto (rev 1) + skrót bez analytics i z obciętą historią', async () => {
  await C1.push();
  ok(server.rows.u1 && server.rows.u1.rev === 1, 'rev 1');
  ok(!('analytics' in server.rows.u1.data), 'bez analytics');
  eq(server.rows.u1.summary.stats.totalAnswers, 2);
  ok(Object.keys(server.rows.u1.summary.records).length > 0, 'skrót ma umiejętności');
  eq(C1.meta.dirty, false); eq(C1.meta.rev, 1);
});

await test('zmiana → onSave oznacza do wysłania, zapis podnosi rev', async () => {
  answer(2, true); ST.save();
  ok(C1.meta.dirty, 'dirty po zmianie');
  await C1.push();
  eq(server.rows.u1.rev, 2); eq(server.rows.u1.data.stats.totalAnswers, 3);
});

await test('drugie urządzenie: start pobiera stan z konta', async () => {
  mem.delete('e8.state.v1.u1'); const metaA = mem.get('e8.sync.u1'); mem.delete('e8.sync.u1');
  const C2 = await bootPage('u1');
  eq(ST.state.stats.totalAnswers, 3, 'stan z konta');
  eq(C2.meta.rev, 2);
  globalThis.__deviceB = { state: mem.get('e8.state.v1.u1'), meta: mem.get('e8.sync.u1') };
  mem.set('e8.sync.u1', metaA);
});

await test('konflikt: oba urządzenia ćwiczyły → scalenie bez utraty odpowiedzi', async () => {
  // urządzenie B (rev 2) odpowiada na 2 pytania i zapisuje
  mem.set('e8.state.v1.u1', globalThis.__deviceB.state); mem.set('e8.sync.u1', globalThis.__deviceB.meta);
  const CB = await bootPage('u1');
  answer(3, true); answer(4, true); ST.save();
  await CB.push();
  eq(server.rows.u1.rev, 3);
  const idsB = server.rows.u1.data.attempts.map((a) => a.id);
  // urządzenie A ma stary stan (rev 2) i własne 1 odpowiedź offline
  const stA = JSON.parse(globalThis.__deviceB.state);   // ten sam punkt wyjścia (rev 2)
  mem.set('e8.state.v1.u1', JSON.stringify(stA)); mem.set('e8.sync.u1', JSON.stringify({ rev: 2, dirty: false }));
  server.calls.length = 0;
  // A startuje offline-like: status pokazuje rev 3 → pobiera i scala (bez zmian lokalnych — kopia z konta)
  const CA = await bootPage('u1');
  eq(ST.state.stats.totalAnswers, 5, 'A widzi odpowiedzi z B');
  answer(5, false); ST.save();
  // w tym czasie B zapisuje jeszcze raz
  server.rows.u1.rev = 4; server.rows.u1.data.attempts.push({ id: 'a-zz', questionId: q(6).id, isCorrect: true, at: new Date().toISOString(), primarySkillId: q(6).primarySkillId, source: 'daily_training' });
  server.rows.u1.data.stats.totalAnswers = 6;
  await CA.push();
  const ids = server.rows.u1.data.attempts.map((a) => a.id);
  ok(idsB.every((id) => ids.includes(id)), 'odpowiedzi z B zachowane');
  ok(ids.includes('a-zz'), 'odpowiedź z późniejszego zapisu B zachowana');
  ok(ST.state.attempts.some((a) => !a.isCorrect && a.questionId === q(5).id), 'odpowiedź z A zachowana');
  eq(server.rows.u1.rev, 5, 'zapis po scaleniu');
  ok(server.rows.u1.data.stats.totalAnswers >= 6, 'liczniki nie maleją');
});

await test('merge: rekord umiejętności z większą liczbą prób, mistrzostwo błędów, max XP i seria', async () => {
  const a = ST.blankState('A'), b = ST.blankState('B');
  a.records.x = { attempts: 3, lastAt: '2026-12-01T00:00:00Z' }; b.records.x = { attempts: 5, lastAt: '2026-11-01T00:00:00Z' };
  a.mistakes = [{ id: 'm1', status: 'todo', reviews: 0, at: '2026-12-01T00:00:00Z' }];
  b.mistakes = [{ id: 'm1', status: 'mastered', reviews: 2, at: '2026-12-01T00:00:00Z' }, { id: 'm2', status: 'todo', reviews: 0, at: '2026-12-02T00:00:00Z' }];
  a.xp = 100; b.xp = 140; a.streak = { current: 2, best: 4, lastActiveDay: '2026-12-05' }; b.streak = { current: 6, best: 6, lastActiveDay: '2026-12-04' };
  a.stats.days = { '2026-12-05': { answers: 4, correct: 3 } }; b.stats.days = { '2026-12-05': { answers: 2, correct: 2 }, '2026-12-04': { answers: 5, correct: 4 } };
  a.settings.theme = 'dark'; b.settings.theme = 'light';
  const m = CL.merge(a, b);
  eq(m.records.x.attempts, 5); eq(m.mistakes.find((x) => x.id === 'm1').status, 'mastered'); eq(m.mistakes.length, 2);
  eq(m.xp, 140); eq(m.streak.current, 2); eq(m.streak.best, 6);
  eq(m.stats.days['2026-12-05'].answers, 4); eq(m.stats.days['2026-12-04'].answers, 5); eq(m.stats.totalAnswers, 9);
  eq(m.settings.theme, 'dark', 'ustawienia z tej przeglądarki');
});

await test('skrót → stan dla panelu rodzica: prognoza i rollup działają', async () => {
  const sum = CL.summaryOf(ST.state);
  ok(JSON.stringify(sum).length < 60000, 'skrót mały: ' + JSON.stringify(sum).length);
  const kid = CL.stateFromSummary(sum, 'ola');
  eq(kid.profile.name, 'ola');
  ok(kid._rollup && typeof kid._rollup === 'object', 'rollup');
  const f = E.forecast(kid); ok(f && 'ready' in f, 'forecast');
  E.priorityList(kid, { rollup: kid._rollup });
  ok(kid.stats.activeDaysLast30 >= 1, 'aktywność 30 dni');
});

await test('wyczyszczenie danych na koncie → drugie urządzenie też zaczyna od nowa', async () => {
  await current.wipeAccount();
  ok(!server.rows.u1, 'wiersz usunięty');
  mem.set('e8.sync.u1', JSON.stringify({ rev: 5, dirty: false }));
  toasts.length = 0;
  await bootPage('u1');
  eq(ST.state.stats.totalAnswers, 0, 'czysty stan');
  await new Promise((r) => setTimeout(r, 450));
  ok(toasts.some((t) => /wyczyszczone/.test(t.title)), 'komunikat o wyczyszczeniu');
});

await test('plan Free z bazy (po próbie) i podgląd demo bez zapisu na koncie', async () => {
  server.plan.u1 = 'free'; server.reason.u1 = null;
  const C = await bootPage('u1');
  eq(ST.state.profile.plan, 'free');
  C.enterDemo('parent'); ST.loadDemo('parent');
  eq(ST.key, 'e8.demo.state'); eq(C.mode, 'demo');
  const before = server.calls.length;
  ST.actions.setProfile({ name: 'X' }); await C.push();
  eq(server.calls.length, before, 'demo nie zapisuje na koncie');
  ses.clear();
});

await test('konto bez migracji #110 → tryb lokalny ze wskaźnikiem migracji', async () => {
  globalThis.supabase = Object.assign(fakeClient('u9'), { rpc: async () => ({ data: null, error: { message: 'Could not find the function public.e8_status', code: 'PGRST202' } }) });
  if (current && current.stop) current.stop();
  const C = freshCloud();
  await C.init(); ST.load(); C.afterLoad(ST.state);
  eq(C.sync, 'migration'); eq(ST.key, 'e8.state.v1.u9'); eq(ST.state.profile.plan, 'free');
});

console.log('\n');
failures.forEach((f) => console.log('✗ ' + f.name + '\n   ' + (f.e && f.e.stack || f.e).toString().split('\n').slice(0, 3).join('\n   ')));
console.log(`${pass} testów przeszło, ${fail} nie przeszło.`);
process.exit(fail ? 1 : 0);
