/* =========================================================================
   store.js — jeden spójny model danych, trwały zapis w localStorage,
   operacje CRUD, kosz, archiwum, zadania cykliczne, kopie zapasowe.
   Interfejs nie modyfikuje danych bezpośrednio — tylko przez Org.Store.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U;

  // Strona testów ustawia własny klucz, aby nie naruszać prawdziwych danych
  const STORAGE_KEY = global.ORGANIZER_STORAGE_KEY || 'organizer.dane.v1';
  const BACKUP_KEY = STORAGE_KEY + '.poprzednia';
  const SCHEMA_VERSION = 1;

  /* ---------- Słowniki ---------- */
  const AREAS = { school: 'Szkoła', private: 'Prywatne' };
  const PRIORITIES = [
    { id: 'low', label: 'Niski', weight: 0 },
    { id: 'normal', label: 'Normalny', weight: 1 },
    { id: 'high', label: 'Wysoki', weight: 2 },
    { id: 'urgent', label: 'Pilny', weight: 3 }
  ];
  const STATUSES = [
    { id: 'todo', label: 'Do zrobienia' },
    { id: 'in_progress', label: 'W trakcie' },
    { id: 'waiting', label: 'Oczekuje' },
    { id: 'done', label: 'Wykonane' },
    { id: 'cancelled', label: 'Anulowane' }
  ];
  const ENERGY = [
    { id: 'low', label: 'Mały', weight: 1 },
    { id: 'medium', label: 'Średni', weight: 2 },
    { id: 'high', label: 'Duży', weight: 3 }
  ];
  /** Własne punkty XP za zadanie (jak w „Motywacji bez granic”); 0 = automatycznie wg priorytetu. */
  const TASK_POINTS = [10, 25, 50, 100];
  const RECURRENCE = [
    { id: 'none', label: 'Nie powtarzaj' },
    { id: 'daily', label: 'Codziennie' },
    { id: 'weekdays', label: 'W dni robocze' },
    { id: 'daysOfWeek', label: 'W wybrane dni tygodnia' },
    { id: 'weekly', label: 'Co tydzień' },
    { id: 'biweekly', label: 'Co dwa tygodnie' },
    { id: 'monthly', label: 'Co miesiąc' },
    { id: 'yearly', label: 'Co rok' },
    { id: 'custom', label: 'Własny interwał' }
  ];
  const PROJECT_STATUSES = [
    { id: 'planned', label: 'Planowany' },
    { id: 'active', label: 'Aktywny' },
    { id: 'paused', label: 'Wstrzymany' },
    { id: 'done', label: 'Zakończony' }
  ];
  const SCHOOL_SUBCATS = ['Lekcje', 'Materiały dydaktyczne', 'Sprawdziany i kartkówki', 'Ocenianie', 'Dokumentacja', 'Wychowawstwo', 'Uczniowie', 'Rodzice', 'Rada pedagogiczna', 'Konkursy', 'Projekty edukacyjne', 'Wydarzenia szkolne', 'Szkolenia i awans zawodowy', 'Sowie Fiszki', 'Inne szkolne'];
  const PRIVATE_SUBCATS = ['Dom', 'Rodzina', 'Zdrowie', 'Urzędy', 'Zakupy', 'Finanse', 'Samochód', 'Fotografia', 'Filmy i publikacje', 'Podróże', 'Komputer i telefon', 'Książki i rzeczy pożyczone', 'Pomysły', 'Inne prywatne'];
  const PROJECT_COLORS = ['#7c6bb0', '#5f8a6b', '#c9a45c', '#4a78b5', '#c0707a', '#3f7f86', '#9a6fb0', '#b7794a', '#2e3a59'];
  const PROJECT_ICONS = ['folder', 'owl', 'book', 'trophy', 'camera', 'film', 'plane', 'home', 'file', 'star', 'school', 'heart'];

  const listIds = (arr) => arr.map((x) => x.id);

  /* ---------- Rozszerzenia: moduły dopisują własne sekcje danych ---------- */
  const sections = [];   // { key, defaults(), normalize(raw, state), merge?(state, incoming, report) }
  const trashTypes = {}; // typ → { key, normalize }
  const taskHooks = [];  // fn(task, { completed, uncompleted })
  function registerSection(def) { sections.push(def); }
  function registerTrashType(type, key, normalize) { trashTypes[type] = { key, normalize }; }
  function onTaskStatus(fn) { taskHooks.push(fn); }

  /* ---------- Domyślny stan ---------- */
  function defaultState() {
    const now = Date.now();
    const seedProjects = [
      ['Sowie Fiszki', 'Rozwój własnej platformy edukacyjnej z fiszkami.', 'owl', 'school'],
      ['Dokumentacja szkolna', 'Plany pracy, sprawozdania, programy, opinie.', 'file', 'school'],
      ['Konkurs kuratoryjny', 'Przygotowanie uczniów i organizacja konkursu.', 'trophy', 'school'],
      ['Kronika szkolna', 'Zdjęcia, opisy wydarzeń, wydruki do kroniki.', 'book', 'school'],
      ['Materiały dydaktyczne', 'Karty pracy, prezentacje, gry językowe.', 'folder', 'school'],
      ['Fotografia', 'Sesje, obróbka, wywoływanie zdjęć.', 'camera', 'private'],
      ['Filmy', 'Montaż i publikacja filmów.', 'film', 'private'],
      ['Podróże', 'Plany wyjazdów, rezerwacje, listy rzeczy.', 'plane', 'private'],
      ['Sprawy domowe', 'Naprawy, porządki, rachunki.', 'home', 'private']
    ].map(([name, description, icon, area], i) => normalizeProject({
      name, description, icon, area, color: PROJECT_COLORS[i % PROJECT_COLORS.length], status: 'active', createdAt: now, updatedAt: now
    }));
    const workplaces = ['Szkoła Podstawowa nr 1', 'Szkoła Podstawowa nr 2', 'Szkoła Podstawowa nr 3', 'Zespół Szkół', 'Inne'].map((name, i) => ({ id: U.uid('wp'), name, color: PROJECT_COLORS[i] }));
    const classes = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map((name) => ({ id: U.uid('cl'), name, workplaceId: '', note: '' }));
    const t = U.today();
    const demoTask = normalizeTask({
      title: 'Zakupy spożywcze na weekend',
      description: 'Przykładowe zadanie pokazujące możliwości Motywakcji. Możesz je usunąć przyciskiem „Usuń przykładowe dane” na pulpicie lub w ustawieniach.',
      area: 'private', subcategory: 'Zakupy', dueDate: t, priority: 'normal', estimate: 45, energy: 'low',
      location: 'Sklep', tags: ['przykład'],
      subtasks: [{ title: 'Pieczywo' }, { title: 'Warzywa i owoce' }, { title: 'Kawa' }],
      demo: true, createdAt: now, updatedAt: now
    });
    const base = {
      schemaVersion: SCHEMA_VERSION,
      createdAt: now,
      settings: {
        userName: '', theme: 'light', trashRetentionDays: 30, defaultTaskView: 'list',
        soonDays: 7, shortTaskMinutes: 15, browserNotifications: false, firstRun: true, subject: 'Język angielski',
        // Rozwój i rytm dnia
        gamification: true, dailyGoal: 3, morningFlow: true, eveningFlow: true, weeklyFlow: true, energyPrompt: true, yearReview: true,
        activityReminder: false, waterReminders: false, dashboardCards: {}
      },
      categories: {
        school: SCHOOL_SUBCATS.map((name) => ({ id: U.uid('cat'), name, custom: false })),
        private: PRIVATE_SUBCATS.map((name) => ({ id: U.uid('cat'), name, custom: false }))
      },
      tags: ['przykład'],
      tasks: [demoTask],
      projects: seedProjects,
      materials: [],
      loans: [],
      workplaces,
      classes,
      lessons: [],
      lessonEntries: {},
      savedViews: [],
      dayPlans: {},
      notes: '',
      trash: [],
      importKeys: []
    };
    sections.forEach((sec) => { base[sec.key] = sec.defaults(); });
    return base;
  }

  /* ---------- Normalizacja (także dla danych importowanych) ---------- */
  const str = (v, max) => (v === null || v === undefined ? '' : String(v)).slice(0, max || 100000);
  const pick = (v, allowed, def) => (allowed.includes(v) ? v : def);
  const dateOrEmpty = (v) => (U.isISO(v) ? v : '');
  const timeOrEmpty = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : '');
  const num = (v, def) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n) : def; };
  const ts = (v, def) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : def; };

  function normalizeLinks(links) {
    if (!Array.isArray(links)) return [];
    return links.map((l) => (typeof l === 'string' ? { title: '', url: l } : l))
      .filter((l) => l && U.safeUrl(l.url))
      .map((l) => ({ id: str(l.id) || U.uid('ln'), title: str(l.title, 300), url: U.safeUrl(l.url) }));
  }
  function normalizeTags(tags) {
    if (typeof tags === 'string') tags = tags.split(',');
    if (!Array.isArray(tags)) return [];
    const out = [];
    tags.forEach((t) => { const v = str(t, 60).trim().replace(/^#/, ''); if (v && !out.includes(v)) out.push(v); });
    return out;
  }
  function normalizeRecurrence(r) {
    r = r && typeof r === 'object' ? r : {};
    const type = pick(r.type, listIds(RECURRENCE), 'none');
    return {
      type,
      days: Array.isArray(r.days) ? r.days.map(Number).filter((d) => d >= 1 && d <= 7) : [],
      interval: Math.max(1, num(r.interval, 1)),
      unit: pick(r.unit, ['day', 'week', 'month', 'year'], 'day'),
      anchorDay: num(r.anchorDay, 0)
    };
  }
  function normalizeTask(t) {
    t = t && typeof t === 'object' ? t : {};
    const now = Date.now();
    const status = pick(t.status, listIds(STATUSES), 'todo');
    return {
      id: str(t.id, 80) || U.uid('t'),
      title: str(t.title, 500).trim() || 'Bez tytułu',
      description: str(t.description),
      area: pick(t.area, ['school', 'private'], 'private'),
      subcategory: str(t.subcategory, 100),
      projectId: str(t.projectId, 80),
      classId: str(t.classId, 80),
      startDate: dateOrEmpty(t.startDate),
      dueDate: dateOrEmpty(t.dueDate),
      time: timeOrEmpty(t.time),
      endTime: timeOrEmpty(t.endTime),
      priority: pick(t.priority, listIds(PRIORITIES), 'normal'),
      status,
      estimate: num(t.estimate, 0),
      energy: pick(t.energy, listIds(ENERGY), 'medium'),
      points: TASK_POINTS.includes(Number(t.points)) ? Number(t.points) : 0,
      location: str(t.location, 200),
      person: str(t.person, 200),
      tags: normalizeTags(t.tags),
      links: normalizeLinks(t.links),
      notes: str(t.notes),
      subtasks: (Array.isArray(t.subtasks) ? t.subtasks : []).filter((s) => s && str(s.title).trim())
        .map((s) => ({ id: str(s.id, 80) || U.uid('s'), title: str(s.title, 500).trim(), done: !!s.done })),
      recurrence: normalizeRecurrence(t.recurrence),
      reminder: { enabled: !!(t.reminder && t.reminder.enabled), daysBefore: num(t.reminder && t.reminder.daysBefore, 0) },
      important: !!t.important,
      archived: !!t.archived,
      demo: !!t.demo,
      source: str(t.source, 40),
      importKey: str(t.importKey, 200),
      seriesId: str(t.seriesId, 80),
      nextId: str(t.nextId, 80),
      createdAt: ts(t.createdAt, now),
      updatedAt: ts(t.updatedAt, now),
      completedAt: status === 'done' ? ts(t.completedAt, now) : null
    };
  }
  function normalizeProject(p) {
    p = p && typeof p === 'object' ? p : {};
    const now = Date.now();
    return {
      id: str(p.id, 80) || U.uid('p'),
      name: str(p.name, 200).trim() || 'Nowy projekt',
      description: str(p.description),
      area: pick(p.area, ['school', 'private'], 'school'),
      color: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : PROJECT_COLORS[0],
      icon: pick(p.icon, PROJECT_ICONS, 'folder'),
      dueDate: dateOrEmpty(p.dueDate),
      status: pick(p.status, listIds(PROJECT_STATUSES), 'active'),
      milestones: (Array.isArray(p.milestones) ? p.milestones : []).filter((m) => m && str(m.title).trim())
        .map((m) => ({ id: str(m.id, 80) || U.uid('m'), title: str(m.title, 300).trim(), date: dateOrEmpty(m.date), done: !!m.done })),
      notes: str(p.notes),
      links: normalizeLinks(p.links),
      archived: !!p.archived,
      createdAt: ts(p.createdAt, now),
      updatedAt: ts(p.updatedAt, now)
    };
  }
  function normalizeMaterial(m) {
    m = m && typeof m === 'object' ? m : {};
    const now = Date.now();
    return {
      id: str(m.id, 80) || U.uid('mat'),
      title: str(m.title, 300).trim() || (m.url ? U.hostOf(m.url) : 'Materiał'),
      description: str(m.description),
      url: U.safeUrl(m.url),
      area: pick(m.area, ['school', 'private'], 'school'),
      subcategory: str(m.subcategory, 100),
      projectId: str(m.projectId, 80),
      taskId: str(m.taskId, 80),
      tags: normalizeTags(m.tags),
      favorite: !!m.favorite,
      createdAt: ts(m.createdAt, now),
      updatedAt: ts(m.updatedAt, now)
    };
  }
  function normalizeLoan(l) {
    l = l && typeof l === 'object' ? l : {};
    const now = Date.now();
    const status = pick(l.status, ['lent', 'returned'], 'lent');
    return {
      id: str(l.id, 80) || U.uid('loan'),
      item: str(l.item, 300).trim() || 'Rzecz',
      person: str(l.person, 200),
      loanDate: dateOrEmpty(l.loanDate) || U.today(),
      returnDate: dateOrEmpty(l.returnDate),
      note: str(l.note),
      status,
      returnedAt: status === 'returned' ? ts(l.returnedAt, now) : null,
      createdAt: ts(l.createdAt, now),
      updatedAt: ts(l.updatedAt, now)
    };
  }
  function normalizeLesson(l) {
    l = l && typeof l === 'object' ? l : {};
    return {
      id: str(l.id, 80) || U.uid('les'),
      day: U.clamp(num(l.day, 1) || 1, 1, 7),
      start: timeOrEmpty(l.start) || '08:00',
      end: timeOrEmpty(l.end) || '08:45',
      classId: str(l.classId, 80),
      workplaceId: str(l.workplaceId, 80),
      subject: str(l.subject, 120) || 'Język angielski',
      room: str(l.room, 60)
    };
  }
  function normalizeLessonEntry(e) {
    e = e && typeof e === 'object' ? e : {};
    return {
      topic: str(e.topic, 500), materials: str(e.materials, 5000), homework: str(e.homework, 5000),
      prepared: !!e.prepared, topicLogged: !!e.topicLogged, homeworkChecked: !!e.homeworkChecked, updatedAt: ts(e.updatedAt, Date.now())
    };
  }
  function normalizeCategoryList(list, defaults) {
    const src = Array.isArray(list) && list.length ? list : defaults.map((name) => ({ name }));
    const seen = new Set();
    return src.filter((c) => c && str(c.name).trim()).map((c) => ({ id: str(c.id, 80) || U.uid('cat'), name: str(c.name, 100).trim(), custom: !!c.custom }))
      .filter((c) => (seen.has(c.name) ? false : seen.add(c.name)));
  }

  /** Normalizuje cały stan — chroni aplikację przed uszkodzonymi danymi. */
  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Plik nie zawiera poprawnego obiektu danych Motywakcji.');
    const def = defaultState();
    const arr = (v) => (Array.isArray(v) ? v : []);
    const s = {
      schemaVersion: SCHEMA_VERSION,
      createdAt: ts(raw.createdAt, Date.now()),
      settings: Object.assign({}, def.settings, raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
      categories: {
        school: normalizeCategoryList(raw.categories && raw.categories.school, SCHOOL_SUBCATS),
        private: normalizeCategoryList(raw.categories && raw.categories.private, PRIVATE_SUBCATS)
      },
      tags: normalizeTags(raw.tags),
      tasks: arr(raw.tasks).map(normalizeTask),
      projects: arr(raw.projects).map(normalizeProject),
      materials: arr(raw.materials).map(normalizeMaterial),
      loans: arr(raw.loans).map(normalizeLoan),
      workplaces: arr(raw.workplaces).filter((w) => w && str(w.name).trim()).map((w, i) => ({ id: str(w.id, 80) || U.uid('wp'), name: str(w.name, 120).trim(), color: /^#[0-9a-f]{6}$/i.test(w.color || '') ? w.color : PROJECT_COLORS[i % PROJECT_COLORS.length] })),
      classes: arr(raw.classes).filter((c) => c && str(c.name).trim()).map((c) => ({ id: str(c.id, 80) || U.uid('cl'), name: str(c.name, 60).trim(), workplaceId: str(c.workplaceId, 80), note: str(c.note, 1000) })),
      lessons: arr(raw.lessons).map(normalizeLesson),
      lessonEntries: {},
      savedViews: arr(raw.savedViews).filter((v) => v && str(v.name).trim()).map((v) => ({ id: str(v.id, 80) || U.uid('view'), name: str(v.name, 80).trim(), filters: v.filters && typeof v.filters === 'object' ? v.filters : {}, sort: str(v.sort, 40), mode: str(v.mode, 20) })),
      dayPlans: {},
      notes: str(raw.notes, 500000),
      trash: arr(raw.trash).filter((x) => x && x.item && trashNormalizer(x.type))
        .map((x) => ({ id: str(x.id, 80) || U.uid('tr'), type: x.type, deletedAt: ts(x.deletedAt, Date.now()), item: trashNormalizer(x.type)(x.item) })),
      importKeys: arr(raw.importKeys).map((k) => str(k, 200)).filter(Boolean)
    };
    s.settings.trashRetentionDays = U.clamp(num(s.settings.trashRetentionDays, 30), 1, 365);
    s.settings.theme = pick(s.settings.theme, ['light', 'dark', 'system'], 'light');
    s.settings.userName = str(s.settings.userName, 60);
    if (raw.lessonEntries && typeof raw.lessonEntries === 'object') {
      Object.keys(raw.lessonEntries).forEach((k) => { if (/^[\w-]+\|\d{4}-\d{2}-\d{2}$/.test(k)) s.lessonEntries[k] = normalizeLessonEntry(raw.lessonEntries[k]); });
    }
    if (raw.dayPlans && typeof raw.dayPlans === 'object') {
      Object.keys(raw.dayPlans).forEach((k) => { if (U.isISO(k) && Array.isArray(raw.dayPlans[k])) s.dayPlans[k] = raw.dayPlans[k].map((x) => str(x, 80)); });
    }
    // Tagi używane w zadaniach i materiałach trafiają do słownika
    [...s.tasks, ...s.materials].forEach((x) => x.tags.forEach((t) => { if (!s.tags.includes(t)) s.tags.push(t); }));
    sections.forEach((sec) => { s[sec.key] = sec.normalize(raw[sec.key], s); });
    return s;
  }
  function trashNormalizer(type) {
    const base = { task: normalizeTask, project: normalizeProject, material: normalizeMaterial, loan: normalizeLoan, lesson: normalizeLesson }[type];
    return base || (trashTypes[type] && trashTypes[type].normalize) || null;
  }

  /* ---------- Stan, zdarzenia, zapis ---------- */
  let state = null;
  const listeners = [];
  let lastSaveError = null;
  let storageAvailable = true;
  let loadWarning = '';

  function on(fn) { listeners.push(fn); }
  function emit(reason) { listeners.forEach((fn) => { try { fn(reason); } catch (e) { console.error(e); } }); }

  function save() {
    if (!storageAvailable) return false;
    try {
      const json = JSON.stringify(state);
      global.localStorage.setItem(STORAGE_KEY, json);
      lastSaveError = null;
      return true;
    } catch (e) {
      lastSaveError = e;
      emit('save-error');
      return false;
    }
  }
  /** Każda zmiana danych przechodzi przez commit → zapis → powiadomienie widoków. */
  function commit(reason) { save(); emit(reason || 'change'); }

  function load() {
    loadWarning = '';
    let raw = null;
    try {
      raw = global.localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      storageAvailable = false;
      loadWarning = 'Przeglądarka blokuje pamięć lokalną. Dane nie będą zapisywane — wykonuj kopie zapasowe.';
    }
    if (raw) {
      try {
        state = normalizeState(JSON.parse(raw));
      } catch (e) {
        // Dane uszkodzone: zachowujemy surową kopię i próbujemy kopii poprzedniej
        try { global.localStorage.setItem('organizer.uszkodzone.' + Date.now(), raw); } catch (_) { /* brak miejsca */ }
        let restored = false;
        try {
          const prev = global.localStorage.getItem(BACKUP_KEY);
          if (prev) { state = normalizeState(JSON.parse(prev)); restored = true; }
        } catch (_) { restored = false; }
        if (!restored) state = defaultState();
        loadWarning = restored
          ? 'Zapisane dane były uszkodzone. Przywrócono ostatnią poprawną kopię z tej przeglądarki.'
          : 'Zapisane dane były uszkodzone. Uszkodzona kopia została odłożona, uruchomiono pustą Motywakcję.';
      }
    } else {
      state = defaultState();
    }
    purgeTrash();
    // Kopia poprzedniej sesji (ochrona przed uszkodzeniem przy następnym zapisie)
    try { if (raw && storageAvailable && !loadWarning) global.localStorage.setItem(BACKUP_KEY, raw); } catch (_) { /* limit pamięci */ }
    save();
    return state;
  }

  function get() { return state; }
  function getLoadWarning() { return loadWarning; }
  function getSaveError() { return lastSaveError; }

  /* ---------- Kategorie, tagi ---------- */
  function subcategories(area) { return (state.categories[area] || []).map((c) => c.name); }
  function addCategory(area, name) {
    name = str(name, 100).trim();
    if (!name) throw new Error('Podaj nazwę kategorii.');
    if (subcategories(area).some((n) => U.norm(n) === U.norm(name))) throw new Error('Taka kategoria już istnieje.');
    state.categories[area].push({ id: U.uid('cat'), name, custom: true });
    commit('categories');
  }
  function renameCategory(area, id, newName) {
    newName = str(newName, 100).trim();
    const cat = state.categories[area].find((c) => c.id === id);
    if (!cat || !newName) return;
    const old = cat.name;
    cat.name = newName;
    state.tasks.forEach((t) => { if (t.area === area && t.subcategory === old) t.subcategory = newName; });
    state.materials.forEach((m) => { if (m.area === area && m.subcategory === old) m.subcategory = newName; });
    commit('categories');
  }
  function removeCategory(area, id) {
    state.categories[area] = state.categories[area].filter((c) => c.id !== id);
    commit('categories');
  }
  function registerTags(tags) { (tags || []).forEach((t) => { if (!state.tags.includes(t)) state.tags.push(t); }); }
  function addTag(name) {
    const [t] = normalizeTags([name]);
    if (!t) throw new Error('Podaj nazwę tagu.');
    registerTags([t]);
    commit('tags');
  }
  function removeTag(name) {
    state.tags = state.tags.filter((t) => t !== name);
    state.tasks.forEach((t) => { t.tags = t.tags.filter((x) => x !== name); });
    state.materials.forEach((m) => { m.tags = m.tags.filter((x) => x !== name); });
    commit('tags');
  }
  function allPeople() {
    const set = new Set();
    state.tasks.forEach((t) => { if (t.person) set.add(t.person); });
    state.loans.forEach((l) => { if (l.person) set.add(l.person); });
    return [...set].sort((a, b) => a.localeCompare(b, 'pl'));
  }

  /* ---------- Zadania ---------- */
  function getTask(id) { return state.tasks.find((t) => t.id === id) || null; }

  function addTask(data, opts) {
    const task = normalizeTask(Object.assign({}, data, { id: undefined, createdAt: Date.now(), updatedAt: Date.now() }));
    if (task.recurrence.type !== 'none' && !task.seriesId) task.seriesId = U.uid('ser');
    if (task.recurrence.type !== 'none' && !task.recurrence.anchorDay && task.dueDate) task.recurrence.anchorDay = +task.dueDate.slice(8);
    registerTags(task.tags);
    state.tasks.push(task);
    if (!(opts && opts.silent)) commit('task-add');
    return task;
  }

  function updateTask(id, patch) {
    const task = getTask(id);
    if (!task) throw new Error('Nie znaleziono zadania.');
    const wasDone = task.status === 'done';
    const merged = normalizeTask(Object.assign({}, task, patch, { id: task.id, createdAt: task.createdAt, updatedAt: Date.now() }));
    if (merged.status === 'done' && !wasDone) merged.completedAt = Date.now();
    if (merged.status === 'done' && wasDone) merged.completedAt = task.completedAt || Date.now();
    if (merged.recurrence.type !== 'none' && !merged.seriesId) merged.seriesId = U.uid('ser');
    const dueChanged = patch.dueDate !== undefined && patch.dueDate !== task.dueDate;
    if (!dueChanged && !merged.recurrence.anchorDay) merged.recurrence.anchorDay = task.recurrence.anchorDay;
    if (merged.recurrence.type !== 'none' && merged.dueDate && (dueChanged || !merged.recurrence.anchorDay)) merged.recurrence.anchorDay = +merged.dueDate.slice(8);
    Object.assign(task, merged);
    registerTags(task.tags);
    let spawned = null;
    if (!wasDone && task.status === 'done') spawned = spawnNextOccurrence(task);
    if (wasDone && task.status !== 'done') removeUntouchedNext(task);
    const change = { completed: !wasDone && task.status === 'done', uncompleted: wasDone && task.status !== 'done' };
    if (change.completed || change.uncompleted) taskHooks.forEach((fn) => { try { fn(task, change); } catch (e) { console.error(e); } });
    commit('task-update');
    return { task, spawned };
  }

  function setStatus(id, status) { return updateTask(id, { status }); }
  function toggleDone(id) {
    const t = getTask(id);
    if (!t) return null;
    return updateTask(id, { status: t.status === 'done' ? 'todo' : 'done' });
  }
  function toggleSubtask(taskId, subId) {
    const t = getTask(taskId);
    if (!t) return;
    const s = t.subtasks.find((x) => x.id === subId);
    if (!s) return;
    s.done = !s.done;
    t.updatedAt = Date.now();
    commit('task-update');
  }
  function duplicateTask(id) {
    const t = getTask(id);
    if (!t) return null;
    const copy = JSON.parse(JSON.stringify(t));
    copy.title = t.title + ' (kopia)';
    copy.status = 'todo';
    copy.completedAt = null;
    copy.archived = false;
    copy.importKey = '';
    copy.nextId = '';
    copy.seriesId = '';
    copy.subtasks.forEach((s) => { s.done = false; s.id = undefined; });
    copy.links.forEach((l) => { l.id = undefined; });
    return addTask(copy);
  }
  function archiveTask(id, archived) {
    const t = getTask(id);
    if (!t) return;
    t.archived = archived !== false;
    t.updatedAt = Date.now();
    commit('task-archive');
  }

  /* ---------- Zadania cykliczne ---------- */
  /** Oblicza kolejną datę wystąpienia. Zwraca ISO albo ''. */
  function nextOccurrenceDate(rec, fromIso) {
    if (!rec || rec.type === 'none' || !U.isISO(fromIso)) return '';
    const anchor = rec.anchorDay || +fromIso.slice(8);
    switch (rec.type) {
      case 'daily': return U.addDays(fromIso, 1);
      case 'weekly': return U.addDays(fromIso, 7);
      case 'biweekly': return U.addDays(fromIso, 14);
      case 'monthly': return U.addMonths(fromIso, 1, anchor);
      case 'yearly': {
        const [y, m] = fromIso.split('-').map(Number);
        return U.ymd(y + 1, m, Math.min(anchor, U.daysInMonth(y + 1, m)));
      }
      case 'weekdays': {
        let d = U.addDays(fromIso, 1);
        while (U.weekday(d) > 5) d = U.addDays(d, 1);
        return d;
      }
      case 'daysOfWeek': {
        const days = rec.days && rec.days.length ? rec.days : [U.weekday(fromIso)];
        let d = U.addDays(fromIso, 1);
        for (let i = 0; i < 7; i++) { if (days.includes(U.weekday(d))) return d; d = U.addDays(d, 1); }
        return U.addDays(fromIso, 7);
      }
      case 'custom': {
        const n = Math.max(1, rec.interval || 1);
        if (rec.unit === 'week') return U.addDays(fromIso, 7 * n);
        if (rec.unit === 'month') return U.addMonths(fromIso, n, anchor);
        if (rec.unit === 'year') return U.addMonths(fromIso, 12 * n, anchor);
        return U.addDays(fromIso, n);
      }
      default: return '';
    }
  }
  function spawnNextOccurrence(task) {
    if (task.recurrence.type === 'none' || task.nextId) return null;
    const base = task.dueDate || U.today();
    let next = nextOccurrenceDate(task.recurrence, base);
    if (!next) return null;
    const shift = task.startDate && task.dueDate ? U.diffDays(task.dueDate, task.startDate) : null;
    const copy = JSON.parse(JSON.stringify(task));
    Object.assign(copy, {
      id: undefined, status: 'todo', completedAt: null, dueDate: next, startDate: shift !== null ? U.addDays(next, shift) : '',
      nextId: '', importKey: '', demo: task.demo, archived: false
    });
    copy.subtasks.forEach((s) => { s.done = false; s.id = undefined; });
    const created = normalizeTask(Object.assign(copy, { createdAt: Date.now(), updatedAt: Date.now() }));
    created.recurrence.anchorDay = task.recurrence.anchorDay || +base.slice(8);
    state.tasks.push(created);
    task.nextId = created.id;
    return created;
  }
  /** Cofnięcie ukończenia usuwa nietknięte następne wystąpienie (historia pozostaje spójna). */
  function removeUntouchedNext(task) {
    if (!task.nextId) return;
    const next = getTask(task.nextId);
    if (next && next.status === 'todo' && next.updatedAt === next.createdAt) {
      state.tasks = state.tasks.filter((t) => t.id !== next.id);
    }
    task.nextId = '';
  }

  /* ---------- Kosz ---------- */
  const collections = { task: 'tasks', project: 'projects', material: 'materials', loan: 'loans', lesson: 'lessons' };
  const collectionKey = (type) => collections[type] || (trashTypes[type] && trashTypes[type].key);
  /** Kolekcja może być zagnieżdżona, np. „habits.list”. */
  const collectionOf = (type) => String(collectionKey(type) || '').split('.').reduce((o, k) => (o ? o[k] : undefined), state);
  function moveToTrash(type, id) {
    const coll = collectionOf(type);
    if (!Array.isArray(coll)) return null;
    const idx = coll.findIndex((x) => x.id === id);
    if (idx < 0) return null;
    const [item] = coll.splice(idx, 1);
    const entry = { id: U.uid('tr'), type, item, deletedAt: Date.now() };
    state.trash.unshift(entry);
    if (type === 'project') state.tasks.forEach((t) => { if (t.projectId === id) t.projectId = ''; });
    commit('trash');
    return entry;
  }
  function restoreFromTrash(entryId) {
    const idx = state.trash.findIndex((x) => x.id === entryId);
    if (idx < 0) return null;
    const [entry] = state.trash.splice(idx, 1);
    const coll = collectionOf(entry.type);
    if (!Array.isArray(coll)) { state.trash.splice(idx, 0, entry); return null; }
    if (coll.some((x) => x.id === entry.item.id)) entry.item.id = U.uid(entry.type[0]);
    coll.push(entry.item);
    commit('restore');
    return entry;
  }
  function deleteFromTrash(entryId) { state.trash = state.trash.filter((x) => x.id !== entryId); commit('trash'); }
  function emptyTrash() { state.trash = []; commit('trash'); }
  function purgeTrash() {
    const limit = Date.now() - state.settings.trashRetentionDays * 86400000;
    const before = state.trash.length;
    state.trash = state.trash.filter((x) => x.deletedAt >= limit);
    return before - state.trash.length;
  }

  /* ---------- Projekty ---------- */
  function getProject(id) { return state.projects.find((p) => p.id === id) || null; }
  function saveProject(data) {
    if (data.id && getProject(data.id)) {
      const p = getProject(data.id);
      Object.assign(p, normalizeProject(Object.assign({}, p, data, { id: p.id, createdAt: p.createdAt, updatedAt: Date.now() })));
      commit('project');
      return p;
    }
    const p = normalizeProject(Object.assign({}, data, { id: undefined, createdAt: Date.now(), updatedAt: Date.now() }));
    state.projects.push(p);
    commit('project');
    return p;
  }
  /** Postęp = (ukończone zadania + ułamki podzadań w zadaniach otwartych) / liczba zadań (bez anulowanych). */
  function projectProgress(id) {
    const tasks = state.tasks.filter((t) => t.projectId === id && t.status !== 'cancelled');
    if (!tasks.length) return { percent: 0, total: 0, done: 0, units: 0 };
    let units = 0, done = 0;
    tasks.forEach((t) => {
      if (t.status === 'done') { units += 1; done += 1; } else if (t.subtasks.length) units += t.subtasks.filter((s) => s.done).length / t.subtasks.length;
    });
    return { percent: Math.round((units / tasks.length) * 100), total: tasks.length, done, units };
  }

  /* ---------- Materiały ---------- */
  function saveMaterial(data) {
    const existing = data.id && state.materials.find((m) => m.id === data.id);
    const m = normalizeMaterial(Object.assign({}, existing || {}, data, { updatedAt: Date.now(), createdAt: existing ? existing.createdAt : Date.now() }));
    if (!m.url && !m.description.trim() && !data.title) throw new Error('Podaj adres URL lub opis materiału.');
    registerTags(m.tags);
    if (existing) Object.assign(existing, m); else state.materials.push(m);
    commit('material');
    return m;
  }
  function toggleFavorite(id) { const m = state.materials.find((x) => x.id === id); if (m) { m.favorite = !m.favorite; commit('material'); } }

  /* ---------- Rzeczy pożyczone ---------- */
  function saveLoan(data) {
    const existing = data.id && state.loans.find((l) => l.id === data.id);
    const wasReturned = existing && existing.status === 'returned';
    const l = normalizeLoan(Object.assign({}, existing || {}, data, { updatedAt: Date.now(), createdAt: existing ? existing.createdAt : Date.now() }));
    if (l.status === 'returned' && !wasReturned) l.returnedAt = Date.now();
    if (existing) Object.assign(existing, l); else state.loans.push(l);
    commit('loan');
    return l;
  }

  /* ---------- Szkoła ---------- */
  function saveLesson(data) {
    const existing = data.id && state.lessons.find((l) => l.id === data.id);
    const l = normalizeLesson(Object.assign({}, existing || {}, data));
    if (l.end <= l.start) throw new Error('Godzina zakończenia musi być późniejsza niż rozpoczęcia.');
    if (existing) Object.assign(existing, l); else state.lessons.push(l);
    commit('lesson');
    return l;
  }
  function lessonEntry(lessonId, date) { return state.lessonEntries[`${lessonId}|${date}`] || normalizeLessonEntry({ updatedAt: 0 }); }
  function saveLessonEntry(lessonId, date, patch, silent) {
    const key = `${lessonId}|${date}`;
    state.lessonEntries[key] = normalizeLessonEntry(Object.assign({}, state.lessonEntries[key] || {}, patch, { updatedAt: Date.now() }));
    if (silent) save(); else commit('lesson-entry');
  }
  function lessonsOn(date) {
    const wd = U.weekday(date);
    return state.lessons.filter((l) => l.day === wd).sort((a, b) => a.start.localeCompare(b.start));
  }
  function saveNamedList(key, items, prefix) {
    state[key] = items.filter((x) => str(x.name).trim()).map((x, i) => Object.assign({}, x, { id: x.id || U.uid(prefix), name: str(x.name, 120).trim(), color: x.color || PROJECT_COLORS[i % PROJECT_COLORS.length] }));
    commit(key);
  }
  function className(id) { const c = state.classes.find((x) => x.id === id); return c ? c.name : ''; }
  function workplaceName(id) { const w = state.workplaces.find((x) => x.id === id); return w ? w.name : ''; }

  /* ---------- Widoki, plany dnia, notatki, ustawienia ---------- */
  function saveView(view) {
    const v = { id: U.uid('view'), name: str(view.name, 80).trim(), filters: view.filters || {}, sort: view.sort || 'due', mode: view.mode || 'list' };
    if (!v.name) throw new Error('Podaj nazwę widoku.');
    state.savedViews.push(v);
    commit('views');
    return v;
  }
  function removeView(id) { state.savedViews = state.savedViews.filter((v) => v.id !== id); commit('views'); }
  function setDayPlan(date, ids) { state.dayPlans[date] = ids.slice(); commit('day-plan'); }
  function setNotes(text) { state.notes = str(text, 500000); save(); }
  function updateSettings(patch) { Object.assign(state.settings, patch); commit('settings'); }

  /* ---------- Dane demonstracyjne ---------- */
  function hasDemo() { return state.tasks.some((t) => t.demo); }
  function removeDemo() {
    const n = state.tasks.filter((t) => t.demo).length;
    state.tasks = state.tasks.filter((t) => !t.demo);
    if (!state.tasks.some((t) => t.tags.includes('przykład')) && !state.materials.some((m) => m.tags.includes('przykład'))) state.tags = state.tags.filter((t) => t !== 'przykład');
    commit('demo');
    return n;
  }

  /* ---------- Kopie zapasowe ---------- */
  function exportJSON() {
    const media = Org.Media ? Org.Media.snapshot() : undefined;
    return JSON.stringify({ app: 'Organizer Nauczyciela', format: 'organizer-backup', exportedAt: new Date().toISOString(), data: state, media }, null, 2);
  }
  /** Parsuje i weryfikuje plik kopii. Rzuca czytelny błąd, nie zmienia stanu. */
  function parseBackup(text) {
    let obj;
    try { obj = JSON.parse(text); } catch (e) { throw new Error('To nie jest poprawny plik JSON (plik może być uszkodzony).'); }
    const data = obj && obj.format === 'organizer-backup' ? obj.data : obj;
    if (!data || typeof data !== 'object' || !Array.isArray(data.tasks)) throw new Error('Plik nie wygląda na kopię zapasową Motywakcji (brak listy zadań).');
    const normalized = normalizeState(data);
    // Zdjęcia (tablica inspiracji) leżą w osobnej bazie — przenosimy je obok stanu
    if (obj && obj.media && typeof obj.media === 'object') Object.defineProperty(normalized, '_media', { value: obj.media, enumerable: false });
    return normalized;
  }
  function importMedia(s) { if (s && s._media && Org.Media) Org.Media.importSnapshot(s._media); }
  function replaceState(newState) { importMedia(newState); state = newState; commit('replace'); }
  /** Scalanie: dodaje elementy, których identyfikatorów jeszcze nie ma. */
  function mergeState(incoming) {
    const report = {};
    ['tasks', 'projects', 'materials', 'loans', 'lessons'].forEach((key) => {
      const ids = new Set(state[key].map((x) => x.id));
      const add = incoming[key].filter((x) => !ids.has(x.id));
      state[key].push(...add);
      report[key] = add.length;
    });
    registerTags(incoming.tags);
    ['school', 'private'].forEach((a) => incoming.categories[a].forEach((c) => { if (!subcategories(a).includes(c.name)) state.categories[a].push(c); }));
    Object.keys(incoming.lessonEntries).forEach((k) => { if (!state.lessonEntries[k]) state.lessonEntries[k] = incoming.lessonEntries[k]; });
    if (incoming.notes && !state.notes.includes(incoming.notes)) state.notes = state.notes ? state.notes + '\n\n' + incoming.notes : incoming.notes;
    sections.forEach((sec) => { if (sec.merge) sec.merge(state, incoming, report); });
    importMedia(incoming);
    commit('merge');
    return report;
  }
  function wipeAll() {
    try { global.localStorage.removeItem(STORAGE_KEY); global.localStorage.removeItem(BACKUP_KEY); } catch (_) { /* ignoruj */ }
    state = defaultState();
    state.tasks = [];
    state.tags = [];
    state.settings.firstRun = false;
    commit('replace');
  }
  /** Wyłącznie dla testów: wczytanie stanu bez localStorage. */
  function _setStateForTests(s) { state = s; }

  Org.Store = {
    AREAS, PRIORITIES, STATUSES, ENERGY, TASK_POINTS, RECURRENCE, PROJECT_STATUSES, PROJECT_COLORS, PROJECT_ICONS, SCHOOL_SUBCATS, PRIVATE_SUBCATS,
    STORAGE_KEY, registerSection, registerTrashType, onTaskStatus,
    defaultState, normalizeState, normalizeTask, normalizeProject, normalizeMaterial, normalizeLoan, normalizeLesson,
    on, emit, load, save, commit, get, getLoadWarning, getSaveError,
    subcategories, addCategory, renameCategory, removeCategory, addTag, removeTag, registerTags, allPeople,
    getTask, addTask, updateTask, setStatus, toggleDone, toggleSubtask, duplicateTask, archiveTask,
    nextOccurrenceDate, moveToTrash, restoreFromTrash, deleteFromTrash, emptyTrash, purgeTrash,
    getProject, saveProject, projectProgress, saveMaterial, toggleFavorite, saveLoan,
    saveLesson, lessonEntry, saveLessonEntry, lessonsOn, saveNamedList, className, workplaceName,
    saveView, removeView, setDayPlan, setNotes, updateSettings, hasDemo, removeDemo,
    exportJSON, parseBackup, replaceState, mergeState, wipeAll, _setStateForTests,
    label(list, id) { const f = list.find((x) => x.id === id); return f ? f.label : ''; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
