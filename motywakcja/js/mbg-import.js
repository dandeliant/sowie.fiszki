/* =========================================================================
   mbg-import.js — jednorazowy import kopii z aplikacji „Motywacja bez granic”
   (MBG). Kopia MBG (Ustawienia → „Eksportuj wszystko (JSON)”) to cały stan
   aplikacji, ten sam co w localStorage pod kluczem „mbg_state_v1”.

   Zasady:
   • dane są DOPISYWANE do obecnych — nic nie jest nadpisywane;
   • każdy element z MBG dostaje stały identyfikator „mbg-…”, więc ponowny
     import tego samego (albo nowszego) pliku nie tworzy duplikatów, a element
     usunięty w Motywakcji (leży w koszu) nie wraca;
   • daty dzienne z MBG (RRRR-MM-DD) zostają bez zmian, znaczniki czasu
     (ISO z „Z”) są zamieniane na milisekundy — dzień liczy już Motywakcja;
   • XP: zadania, sesje, dziennik, rytuały, pokusy, osiągnięcia i wyzwania
     dostają zwykłe nagrody Motywakcji (task:…, focus:… — cofnięcie działa
     jak zawsze); reszta punktów z MBG (nawyki, woda, pomodoro, „Wstań
     z dna”…) trafia do jednej pozycji „mbg:rest”, aby poziom się zgadzał.

   API: Org.MbgImport.parse(text) → { mbg, fingerprint, counts }
        Org.MbgImport.preview(parsed) → raport „na sucho” (bez zmian)
        Org.MbgImport.apply(parsed)   → raport; zapis przez Org.Store.commit
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store;

  const PREFIX = 'mbg-';
  const MARKER = 'mbg-file:';
  const POINTS = [10, 25, 50, 100];
  const CHALLENGE_MAP = { '7days': 'tasks7', '30days': 'focus30', '21journal': 'journal21' };
  const ENERGY_BY_POINTS = { 10: 'low', 25: 'medium', 50: 'high', 100: 'high' };
  const HABIT_GROUP = { morning: 'morning', day: 'day', night: 'evening', evening: 'evening' };
  const ENERGY_SLOTS = ['morning', 'noon', 'evening'];
  const XP = { journal: 10, morning: 15, evening: 20, weekly: 50, temptation: 5, achievement: 50, challenge: 500 };
  /** Domyślne afirmacje MBG — nie są dopisywane (Motywakcja ma ich odpowiedniki). */
  const MBG_DEFAULT_AFFIRMATIONS = [
    'Jestem osobą która kończy to, co zaczyna.', 'Każdy mały krok przybliża mnie do celu.', 'Dyscyplina jest mostem między celami a osiągnięciami.',
    'Jestem silniejszy niż moje wymówki.', 'Konsekwencja > intensywność.', 'Małe wygrane budują wielkie życie.', 'Stać mnie na trudne rzeczy.',
    'Wybieram działanie zamiast czekania.', 'Każda sesja to inwestycja w siebie.', 'Jestem autorem swojej historii.',
    'Dziś jest dobry dzień na progres.', 'Robię to, co inni odkładają.'
  ];
  /** Ikony nawyków: emoji z MBG → ikona Motywakcji (potem słowa z nazwy). */
  const EMOJI_ICONS = [
    ['water', ['💧', '🥤', '🚰', '🫗', '🌊']], ['book', ['📚', '📖', '📕', '📗', '📘', '📙']], ['note', ['📝', '✍', '📓', '🗒', '📔']],
    ['bolt', ['⚡', '💪', '🏋', '🔥']], ['heart', ['❤', '💊', '🩺', '🥗', '🍎', '🥦', '🪥', '🦷', '🧴']], ['moon', ['🌙', '😴', '🛌', '💤', '🌛']],
    ['sun', ['☀', '🌞', '🌅', '🌄']], ['school', ['🏫', '🎓', '✏']], ['walk', ['🚶', '🏃', '🚴', '🧍', '🥾', '🦶']],
    ['leaf', ['🌿', '🍃', '🌱', '🧘', '🌳', '🪴']], ['coffee', ['☕', '🍵', '🥣']], ['target', ['🎯', '💰', '💳', '📊', '🏆']],
    ['music', ['🎵', '🎶', '🎸', '🎹', '🎧']], ['star', ['⭐', '🌟', '✨']], ['home', ['🏠', '🏡', '🧹', '🧽', '🛁']]
  ];
  const NAME_ICONS = [
    ['water', /wod|nawodn|pić|picie/], ['book', /czyt|książ|ksiaz|lektur/], ['walk', /spacer|ruch|bieg|trening|kroki|rower|postaw/],
    ['moon', /\bsen\b|spać|spac|wieczor|noc/], ['leaf', /medyt|oddech|cisz|relaks/], ['home', /sprząt|sprzat|porząd|porzad|dom\b/],
    ['heart', /zęb|zeb|zdrow|suplement|witamin|leki/], ['coffee', /śniadan|sniadan|kaw|herbat/], ['target', /budżet|budzet|rachun|finans|cel\b/],
    ['music', /muzyk|gitar|pianin|śpiew|spiew/], ['note', /dziennik|notat|pisa/], ['school', /szkoł|szkol|lekcj|nauk/]
  ];

  /* ---------- Pomocnicze ---------- */
  const arr = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const s = (v, max) => (v === null || v === undefined || typeof v === 'object' ? '' : String(v)).slice(0, max || 100000);
  const iso = (v) => (U.isISO(v) ? v : '');
  const tsOf = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
    const n = Date.parse(s(v, 60));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const score = (v, max) => { const n = Math.round(Number(v)); return n >= 1 && n <= max ? n : null; };
  /** Krótki, stabilny skrót tekstu (FNV-1a, 32 bity) — do znacznika pliku i elementów bez id. */
  function hash(text) {
    let h = 0x811c9dc5;
    const str = String(text);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36);
  }
  /** Identyfikator MBG (base36) bez znaków spoza [A-Za-z0-9_-]; brak → skrót treści. */
  const idOf = (v, fallbackSource) => s(v, 60).replace(/[^\w-]/g, '') || (fallbackSource !== undefined ? 'h' + hash(JSON.stringify(fallbackSource)) : '');
  const noon = (d) => Date.parse(d + 'T12:00:00Z');
  /** Klucz tygodnia MBG: poniedziałek wyliczony przez toISOString (UTC) bywa niedzielą — wyrównaj do poniedziałku. */
  const mondayOf = (d) => (U.weekday(d) === 7 ? U.addDays(d, 1) : U.startOfWeek(d));

  /* ---------- Odczyt pliku ---------- */
  function parse(text) {
    let o;
    try { o = JSON.parse(String(text || '').replace(/^﻿/, '')); } catch (e) { throw new Error('To nie jest poprawny plik JSON (plik może być uszkodzony).'); }
    if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { /* zostaje tekst — błąd niżej */ } }
    if (o && typeof o === 'object' && !Array.isArray(o) && o.mbg_state_v1 !== undefined) {
      o = o.mbg_state_v1;
      if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { throw new Error('Wartość „mbg_state_v1” nie jest poprawnym JSON-em.'); } }
    }
    if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('Plik nie zawiera danych „Motywacji bez granic”.');
    if (o.format === 'organizer-backup' || (o.schemaVersion && o.categories)) {
      throw new Error('To kopia Motywakcji (albo Plannera), a nie „Motywacji bez granic”. Użyj przycisku „Przywróć z kopii JSON” w sekcji „Kopia zapasowa i eksport”.');
    }
    const looksMbg = Array.isArray(o.tasks) && (Object.keys(obj(o.gamification)).length || Array.isArray(o.activities) || Array.isArray(o.habits) || o.dailyMIT || o.hydration);
    if (!looksMbg) throw new Error('Plik nie wygląda na kopię „Motywacji bez granic” (brak zadań i punktów XP).');
    const mbg = clean(o);
    return { mbg, fingerprint: hash(JSON.stringify(mbg)), counts: countsOf(mbg) };
  }

  /** Zamienia surowy stan MBG na bezpieczną, przewidywalną strukturę. */
  function clean(o) {
    const g = obj(o.gamification);
    const dayMap = (raw, fn) => { const out = {}; Object.keys(obj(raw)).forEach((k) => { if (U.isISO(k)) { const v = fn(raw[k], k); if (v !== undefined && v !== null) out[k] = v; } }); return out; };
    return {
      tasks: arr(o.tasks).filter((t) => t && typeof t === 'object' && s(t.title).trim()).map((t) => ({
        id: idOf(t.id, [t.title, t.createdAt]),
        title: s(t.title, 500).trim(),
        description: s(t.description),
        why: s(t.why, 2000).trim(),
        subtasks: arr(t.subtasks).filter((x) => x && s(x.title).trim()).map((x) => ({ id: idOf(x.id), title: s(x.title, 500).trim(), done: !!x.done })),
        projectId: idOf(t.projectId),
        startDate: iso(t.startDate), endDate: iso(t.endDate),
        done: t.status === 'done',
        points: POINTS.includes(Number(t.points)) ? Number(t.points) : 25,
        completedAt: tsOf(t.completedAt), createdAt: tsOf(t.createdAt), editedAt: tsOf(t.editedAt)
      })),
      sessions: arr(o.activities).filter((a) => a && tsOf(a.start)).map((a) => {
        const start = tsOf(a.start), end = tsOf(a.end);
        let duration = Math.round(Number(a.duration));
        if (!(duration >= 0)) duration = end > start ? Math.round((end - start) / 1000) : 0;
        return { id: idOf(a.id, [a.start, a.duration]), taskId: idOf(a.taskId), taskTitle: s(a.taskTitle, 300).trim() || 'Sesja ogólna', start, end: end > start ? end : start + duration * 1000, duration };
      }).filter((a) => a.duration > 0),
      journal: arr(o.journal).filter((j) => j && s(j.content).trim() && tsOf(j.date)).map((j) => ({
        id: idOf(j.id, [j.date, j.content]), date: tsOf(j.date), content: s(j.content), mood: score(j.mood, 5),
        translations: obj(j.translations), editedAt: tsOf(j.editedAt) || null
      })),
      habits: arr(o.habits).filter((h) => h && s(h.name).trim()).map((h) => ({
        id: idOf(h.id, [h.name, h.type]), name: s(h.name, 120).trim(), emoji: s(h.icon, 24), group: HABIT_GROUP[h.group] || 'day',
        type: h.type === 'monthly' ? 'monthly' : 'daily', doneDates: [...new Set(arr(h.doneDates).filter(U.isISO))].sort()
      })),
      hydration: dayMap(o.hydration, (v) => (Array.isArray(v) && v.some(Boolean) ? Array.from({ length: 8 }, (_, i) => !!v[i]) : null)),
      challenges: arr(o.challenges).filter((c) => c && typeof c === 'object').map((c) => ({
        id: idOf(c.id, [c.template, c.startDate]), template: CHALLENGE_MAP[c.template] || '', rawTemplate: s(c.template, 40), name: s(c.name, 120),
        startDate: iso(c.startDate), doneDates: [...new Set(arr(c.doneDates).filter(U.isISO))].sort()
      })),
      xp: Math.max(0, Math.round(Number(g.xp)) || 0),
      achievements: [...new Set(arr(g.achievements).map((a) => s(a, 60)).filter(Boolean))],
      lastActiveDate: iso(g.lastActiveDate),
      mit: dayMap(o.dailyMIT, (v) => idOf(v) || null),
      morning: dayMap(o.morningMoods, (v) => score(v, 5)),
      evening: dayMap(o.eveningReviews, (v) => {
        v = obj(v);
        return { score: score(v.score, 10), win: s(v.win, 2000).trim(), lesson: [s(v.lose, 2000).trim(), s(v.note, 2000).trim()].filter(Boolean).join('\n'), tomorrowMIT: idOf(v.tomorrowMIT), at: tsOf(v.savedAt) };
      }),
      weekly: dayMap(o.weeklyReviews, (v) => {
        v = obj(v);
        return { worked: s(v.worked, 2000).trim(), change: (s(v.change, 2000) || s(v.note, 2000)).trim(), focus: s(v.focus, 200).trim(), at: tsOf(v.savedAt) };
      }),
      energy: dayMap(o.energyLog, (v) => { const e = {}; ENERGY_SLOTS.forEach((k) => { const n = score(obj(v)[k], 5); if (n) e[k] = n; }); return Object.keys(e).length ? e : null; }),
      temptations: arr(o.temptations).filter((t) => t && s(t.text).trim()).map((t) => ({
        id: idOf(t.id, [t.text, t.date]), text: s(t.text, 120).trim(), date: iso(t.date),
        status: ['pending', 'avoided', 'gave_in'].includes(t.status) ? t.status : 'pending'
      })).filter((t) => t.date),
      affirmations: arr(o.affirmations).map((a) => s(a, 300).trim()).filter(Boolean),
      projects: arr(o.projects).filter((p) => p && s(p.name).trim()).map((p) => ({ id: idOf(p.id, [p.name]), name: s(p.name, 200).trim(), color: s(p.color, 20), createdAt: tsOf(p.createdAt) })),
      vision: arr(o.visionBoard).filter((v) => v && /^data:image\/(jpeg|png|webp|gif);base64,/.test(s(v.imageDataUrl, 40))).map((v) => ({
        id: idOf(v.id, [s(v.imageDataUrl, 200)]), dataUrl: String(v.imageDataUrl), caption: s(v.caption, 120).trim()
      })),
      freeze: { tokens: Number.isFinite(Number(o.freezeTokens)) ? Math.max(0, Math.round(Number(o.freezeTokens))) : null, month: /^\d{4}-\d{2}$/.test(s(o.freezeTokensMonth, 7)) ? o.freezeTokensMonth : '', used: [...new Set(arr(o.freezesUsed).filter(U.isISO))] }
    };
  }

  function countsOf(m) {
    return {
      tasks: m.tasks.length, tasksDone: m.tasks.filter((t) => t.done).length, sessions: m.sessions.length,
      focusMinutes: Math.round(m.sessions.reduce((a, x) => a + x.duration, 0) / 60), journal: m.journal.length, habits: m.habits.length,
      hydrationDays: Object.keys(m.hydration).length, challenges: m.challenges.length, achievements: m.achievements.length, xp: m.xp,
      mit: Object.keys(m.mit).length, morning: Object.keys(m.morning).length, evening: Object.keys(m.evening).length, weekly: Object.keys(m.weekly).length,
      energy: Object.keys(m.energy).length, temptations: m.temptations.length,
      affirmations: m.affirmations.filter((a) => !MBG_DEFAULT_AFFIRMATIONS.includes(a)).length, projects: m.projects.length, vision: m.vision.length,
      freezeUsed: m.freeze.used.length
    };
  }

  function habitIcon(emoji, name) {
    const hit = EMOJI_ICONS.find(([, list]) => list.some((e) => emoji.includes(e)));
    if (hit) return hit[0];
    const low = String(name || '').toLowerCase();
    const byName = NAME_ICONS.find(([, re]) => re.test(low));
    return byName ? byName[0] : 'check';
  }
  /** Najwcześniejszy dzień w danych MBG — tam trafia „reszta” XP (nie zawyża wykresów ostatnich dni). */
  function firstDay(m, today) {
    const days = [];
    m.tasks.forEach((t) => { if (t.createdAt) days.push(U.isoFromTimestamp(t.createdAt)); if (t.completedAt) days.push(U.isoFromTimestamp(t.completedAt)); });
    m.sessions.forEach((a) => days.push(U.isoFromTimestamp(a.start)));
    m.journal.forEach((j) => days.push(U.isoFromTimestamp(j.date)));
    m.habits.forEach((h) => { if (h.doneDates[0]) days.push(h.doneDates[0]); });
    [m.hydration, m.morning, m.evening, m.energy].forEach((map) => days.push(...Object.keys(map)));
    if (m.lastActiveDate) days.push(m.lastActiveDate);
    const valid = days.filter((d) => U.isISO(d) && d <= today).sort();
    return valid[0] || today;
  }

  /* ---------- Scalanie ---------- */
  /**
   * Dopisuje dane MBG do stanu `st` (prawdziwego albo kopii do podglądu).
   * Zwraca { report, media, activeChallenges }. Nie zapisuje — robi to apply().
   */
  function merge(st, m, today) {
    const P = Org.Progress;
    const report = {
      tasks: 0, tasksDone: 0, sessions: 0, journal: 0, habitsNew: 0, habitsMerged: 0, hydrationDays: 0, projects: 0,
      mit: 0, morning: 0, evening: 0, weekly: 0, energy: 0, temptations: 0, affirmations: 0, vision: 0, visionSkipped: 0,
      challenges: 0, challengesDone: 0, challengesFailed: 0, achievements: 0, freezeUsed: 0,
      xp: 0, xpFile: m.xp, xpRest: 0, duplicates: 0, skipped: []
    };
    const awards = st.progress.awards;
    const trashIds = new Set(st.trash.map((x) => x && x.item && x.item.id).filter(Boolean));
    let reconstructed = 0;
    /** XP z MBG liczone zawsze (do „reszty”), nagroda tylko dla nowo dodanego elementu. */
    function xpFor(key, xp, day, isNew) {
      xp = Math.max(0, Math.round(xp || 0));
      reconstructed += xp;
      if (isNew && xp > 0 && U.isISO(day) && !awards[key]) { awards[key] = { xp, day }; report.xp += xp; }
    }

    // Projekty (zadania się do nich odwołują)
    const projMap = {};
    m.projects.forEach((p) => {
      const pid = PREFIX + 'p-' + p.id;
      let target = st.projects.find((x) => x.id === pid) || st.projects.find((x) => U.norm(x.name) === U.norm(p.name));
      if (!target && trashIds.has(pid)) return;
      if (!target) {
        target = S.normalizeProject({ id: pid, name: p.name, color: p.color, area: 'private', icon: 'folder', status: 'active', createdAt: p.createdAt || Date.now(), updatedAt: Date.now() });
        st.projects.push(target);
        report.projects++;
      }
      projMap[p.id] = target;
    });

    // Zadania
    const taskMap = {};
    const taskIds = new Set(st.tasks.map((t) => t.id));
    m.tasks.forEach((t) => {
      const id = PREFIX + 't-' + t.id;
      taskMap[t.id] = id;
      const completedAt = t.done ? (t.completedAt || t.editedAt || t.createdAt || Date.now()) : null;
      const isNew = !taskIds.has(id) && !trashIds.has(id);
      if (isNew) {
        const project = projMap[t.projectId] || null;
        const startDate = t.startDate && t.endDate && t.startDate > t.endDate ? '' : t.startDate;
        const created = t.createdAt || completedAt || Date.now();
        st.tasks.push(S.normalizeTask({
          id, title: t.title, description: t.description, area: project ? project.area : 'private', projectId: project ? project.id : '',
          startDate, dueDate: t.endDate, status: t.done ? 'done' : 'todo', points: t.points, energy: ENERGY_BY_POINTS[t.points] || 'medium',
          subtasks: t.subtasks, notes: t.why ? 'Dlaczego to ważne: ' + t.why : '', source: 'mbg', importKey: 'mbg:task:' + t.id,
          createdAt: created, updatedAt: t.editedAt || created, completedAt
        }));
        taskIds.add(id);
        report.tasks++;
        if (t.done) report.tasksDone++;
      } else report.duplicates++;
      if (t.done) xpFor('task:' + id, t.points, U.isoFromTimestamp(completedAt), isNew);
    });
    const taskExists = (id) => !!id && taskIds.has(id);

    // Sesje skupienia (MBG „activities”)
    const sesIds = new Set(st.focus.sessions.map((x) => x.id));
    m.sessions.forEach((a) => {
      const id = PREFIX + 'a-' + a.id;
      const isNew = !sesIds.has(id);
      if (isNew) {
        st.focus.sessions.push(Org.Focus.normalizeSession({ id, taskId: taskExists(taskMap[a.taskId]) ? taskMap[a.taskId] : '', taskTitle: a.taskTitle, start: a.start, end: a.end, duration: a.duration, target: 0 }));
        sesIds.add(id);
        report.sessions++;
      } else report.duplicates++;
      xpFor('focus:' + id, Math.floor(a.duration / 60), U.isoFromTimestamp(a.start), isNew);
    });
    st.focus.sessions.sort((x, y) => y.start - x.start);

    // Dziennik
    const jIds = new Set(st.journal.map((j) => j.id));
    m.journal.forEach((j) => {
      const id = PREFIX + 'j-' + j.id;
      const isNew = !jIds.has(id) && !trashIds.has(id);
      if (isNew) {
        st.journal.push(Org.Journal.normalizeEntry({ id, date: j.date, content: j.content, mood: j.mood, translations: j.translations, editedAt: j.editedAt }));
        jIds.add(id);
        report.journal++;
      } else report.duplicates++;
      xpFor('journal:' + id, XP.journal, U.isoFromTimestamp(j.date), isNew);
    });
    st.journal.sort((a, b) => b.date - a.date);

    // Nawyki: ten sam nawyk (nazwa + typ) jest scalany, a nie dublowany
    m.habits.forEach((h) => {
      const id = PREFIX + 'h-' + h.id;
      let target = st.habits.list.find((x) => x.id === id) || st.habits.list.find((x) => x.type === h.type && U.norm(x.name) === U.norm(h.name));
      if (!target && trashIds.has(id)) return;
      if (!target) {
        st.habits.list.push(Org.Habits.normalizeHabit({ id, name: h.name, icon: habitIcon(h.emoji, h.name), group: h.group, type: h.type, doneDates: h.doneDates, createdAt: h.doneDates[0] ? noon(h.doneDates[0]) : Date.now() }));
        report.habitsNew++;
        return;
      }
      const before = target.doneDates.length;
      target.doneDates = [...new Set(target.doneDates.concat(h.doneDates))].sort();
      if (target.doneDates.length > before) report.habitsMerged++;
    });

    // Nawodnienie — szklanki sumowane („lub”) z tym, co już jest
    Object.keys(m.hydration).forEach((d) => {
      const cur = st.habits.hydration[d] || Array(8).fill(false);
      const next = cur.map((v, i) => !!v || !!m.hydration[d][i]);
      if (next.some((v, i) => v !== !!cur[i])) { st.habits.hydration[d] = next; report.hydrationDays++; }
    });

    // Rytuały
    const R = st.rituals;
    Object.keys(m.mit).forEach((d) => {
      const tid = taskMap[m.mit[d]];
      if (tid && !R.mit[d] && taskExists(tid)) { R.mit[d] = tid; report.mit++; }
    });
    Object.keys(m.morning).forEach((d) => {
      const isNew = !R.morning[d];
      if (isNew) { R.morning[d] = { mood: m.morning[d], at: noon(d) }; report.morning++; }
      xpFor('morning:' + d, XP.morning, d, isNew);
    });
    Object.keys(m.evening).forEach((d) => {
      const e = m.evening[d];
      const isNew = !R.evening[d];
      if (isNew) {
        const mit = taskMap[e.tomorrowMIT];
        R.evening[d] = { score: e.score, win: e.win, lesson: e.lesson, tomorrowMIT: mit && taskExists(mit) ? mit : '', at: e.at || noon(d) };
        report.evening++;
      }
      xpFor('evening:' + d, XP.evening, d, isNew);
    });
    Object.keys(m.weekly).forEach((k) => {
      const key = mondayOf(k);
      const w = m.weekly[k];
      const isNew = !R.weekly[key];
      if (isNew) { R.weekly[key] = { worked: w.worked, change: w.change, focus: w.focus, at: w.at || noon(key) }; report.weekly++; }
      xpFor('weekly:' + key, XP.weekly, key, isNew);
    });
    Object.keys(m.energy).forEach((d) => {
      const cur = Object.assign({}, R.energy[d]);
      let added = false;
      Object.keys(m.energy[d]).forEach((slot) => { if (!cur[slot]) { cur[slot] = m.energy[d][slot]; added = true; } });
      if (added) { R.energy[d] = cur; report.energy++; }
    });
    const tmIds = new Set(R.temptations.map((t) => t.id));
    m.temptations.forEach((t) => {
      const id = PREFIX + 'tm-' + t.id;
      const isNew = !tmIds.has(id);
      if (isNew) { R.temptations.push({ id, text: t.text, date: t.date, status: t.status }); tmIds.add(id); report.temptations++; }
      if (t.status === 'avoided') xpFor('temptation:' + id, XP.temptation, t.date, isNew);
    });
    const known = new Set(R.affirmations.map((a) => U.norm(a)));
    const defaults = new Set(MBG_DEFAULT_AFFIRMATIONS.map((a) => U.norm(a)));
    m.affirmations.forEach((a) => {
      const k = U.norm(a);
      if (defaults.has(k) || known.has(k) || R.affirmations.length >= 100) return;
      R.affirmations.push(a);
      known.add(k);
      report.affirmations++;
    });

    // Tablica inspiracji — zdjęcia idą do IndexedDB (Org.Media), w stanie tylko opis
    const media = [];
    const limit = (Org.Rituals && Org.Rituals.VISION_LIMIT) || 6;
    const visIds = new Set(R.vision.map((v) => v.id));
    m.vision.forEach((v) => {
      const id = PREFIX + 'vis-' + v.id;
      if (visIds.has(id)) { report.duplicates++; return; }
      if (R.vision.length >= limit) { report.visionSkipped++; return; }
      R.vision.push({ id, caption: v.caption, createdAt: Date.now() });
      visIds.add(id);
      media.push({ id, dataUrl: v.dataUrl });
      report.vision++;
    });

    // Żetony zamrożenia: wykorzystane dni (suma) i — w bieżącym miesiącu — mniejsza liczba pozostałych
    const f = st.progress.freeze;
    m.freeze.used.forEach((d) => { if (!f.used.includes(d)) { f.used.push(d); report.freezeUsed++; } });
    f.used.sort();
    const month = today.slice(0, 7);
    if (m.freeze.month === month && m.freeze.tokens !== null) {
      if (f.month !== month) { f.month = month; f.tokens = 2; }
      f.tokens = Math.max(0, Math.min(f.tokens, m.freeze.tokens));
    }

    // Osiągnięcia (te same identyfikatory w obu aplikacjach)
    const achDay = m.lastActiveDate && m.lastActiveDate <= today ? m.lastActiveDate : today;
    m.achievements.forEach((aid) => {
      if (!P || !P.ACHIEVEMENTS.some((a) => a.id === aid)) { report.skipped.push(`Osiągnięcie „${aid}” — nie ma odpowiednika w Motywakcji`); return; }
      const isNew = !st.progress.achievements[aid];
      if (isNew) { st.progress.achievements[aid] = noon(achDay); report.achievements++; }
      xpFor('ach:' + aid, XP.achievement, achDay, isNew);
    });

    // Wyzwania: ukończone zostają ukończone; trwające sprawdza się regułami Motywakcji (kolejne dni)
    const activeChallenges = [];
    m.challenges.forEach((c) => {
      const tpl = P && P.CHALLENGES.find((x) => x.id === c.template);
      if (!tpl) { report.skipped.push(`Wyzwanie „${c.name || c.rawTemplate || 'bez nazwy'}” — nie ma odpowiednika w Motywakcji`); return; }
      const id = PREFIX + 'ch-' + c.id;
      const done = c.doneDates.length >= tpl.days;
      const lastDone = c.doneDates[c.doneDates.length - 1] || c.startDate || today;
      const exists = st.progress.challenges.some((x) => x.id === id);
      if (exists) { report.duplicates++; if (done) reconstructed += XP.challenge; return; }
      if (done) {
        st.progress.challenges.push({ id, template: tpl.id, startDate: c.startDate || lastDone, status: 'done', endedAt: noon(lastDone) });
        report.challenges++; report.challengesDone++;
        xpFor('challenge:' + id, XP.challenge, lastDone, true);
        return;
      }
      if (!c.startDate) { report.skipped.push(`Wyzwanie „${tpl.name}” — brak daty rozpoczęcia`); return; }
      if (st.progress.challenges.some((x) => x.template === tpl.id && x.status === 'active')) { report.skipped.push(`Wyzwanie „${tpl.name}” — takie wyzwanie już trwa w Motywakcji`); return; }
      const ch = { id, template: tpl.id, startDate: c.startDate, status: 'active', endedAt: null };
      st.progress.challenges.push(ch);
      activeChallenges.push(ch);
      report.challenges++;
    });

    // Reszta XP z MBG (nawyki, woda, pomodoro, „Wstań z dna”…) — jedna pozycja, aktualizowana przy kolejnym imporcie
    const rest = Math.max(0, m.xp - reconstructed);
    if (rest > 0) {
      const prev = awards['mbg:rest'];
      if (!prev || prev.xp < rest) {
        awards['mbg:rest'] = { xp: rest, day: firstDay(m, today) };
        report.xp += rest - (prev ? prev.xp : 0);
      }
      report.xpRest = rest;
    }
    return { report, media, activeChallenges };
  }

  /** Raport bez zmiany danych (do okna potwierdzenia). */
  function preview(parsed) {
    const copy = JSON.parse(JSON.stringify(S.get()));
    const res = merge(copy, parsed.mbg, U.today());
    res.report.alreadyImported = S.get().importKeys.includes(MARKER + parsed.fingerprint);
    return res.report;
  }

  /** Właściwy import: scalenie, zdjęcia do IndexedDB, rozliczenie wyzwań, zapis (commit → konto). */
  function apply(parsed) {
    const st = S.get();
    const today = U.today();
    const alreadyImported = st.importKeys.includes(MARKER + parsed.fingerprint);
    // Błąd w połowie scalania nie może zostawić połowicznych zmian w pamięci (zapisałby je następny commit)
    const snapshot = JSON.stringify(st);
    let res;
    try { res = merge(st, parsed.mbg, today); } catch (err) {
      Object.keys(st).forEach((k) => { delete st[k]; });
      Object.assign(st, JSON.parse(snapshot));
      throw err;
    }
    const { report, media, activeChallenges } = res;
    if (Org.Media) media.forEach((x) => { Org.Media.put(x.id, x.dataUrl); });
    // Trwające wyzwania z MBG rozliczamy od razu (po dopisaniu zadań, sesji i dziennika), bez komunikatów
    const P = Org.Progress;
    activeChallenges.forEach((c) => {
      const pr = P.challengeProgress(c, today);
      if (pr.complete) { c.status = 'done'; c.endedAt = Date.now(); report.challengesDone++; if (!st.progress.awards['challenge:' + c.id]) { st.progress.awards['challenge:' + c.id] = { xp: XP.challenge, day: today }; report.xp += XP.challenge; } }
      else if (pr.failedOn) { c.status = 'failed'; c.endedAt = noon(pr.failedOn); report.challengesFailed++; }
    });
    if (!alreadyImported) st.importKeys.push(MARKER + parsed.fingerprint);
    report.alreadyImported = alreadyImported;
    S.commit('mbg-import');
    return report;
  }

  /** Krótki opis raportu (toast). */
  function summary(r) {
    const parts = [];
    const add = (n, one, few, many) => { if (n) parts.push(`${n} ${U.plural(n, one, few, many)}`); };
    add(r.tasks, 'zadanie', 'zadania', 'zadań');
    add(r.sessions, 'sesja', 'sesje', 'sesji');
    add(r.journal, 'wpis', 'wpisy', 'wpisów');
    add(r.habitsNew + r.habitsMerged, 'nawyk', 'nawyki', 'nawyków');
    add(r.morning + r.evening + r.weekly, 'podsumowanie', 'podsumowania', 'podsumowań');
    add(r.vision, 'zdjęcie', 'zdjęcia', 'zdjęć');
    if (r.xp) parts.push(`+${r.xp.toLocaleString('pl-PL')} XP`);
    return parts.length ? `Zaimportowano z „Motywacji bez granic”: ${parts.join(', ')}.` : 'Nic nowego — wszystkie dane z tego pliku są już w Motywakcji.';
  }

  Org.MbgImport = { parse, preview, apply, summary, clean, countsOf, merge, hash, MARKER, PREFIX, CHALLENGE_MAP };
})(typeof window !== 'undefined' ? window : globalThis);
