/* =========================================================================
   habits.js — nawyki (codzienne i miesięczne), nawodnienie (8 szklanek),
   ogród postępu i mapa aktywności z 13 tygodni.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store;

  const GROUPS = [
    { id: 'morning', label: 'Poranek', icon: 'sunrise' },
    { id: 'day', label: 'W ciągu dnia', icon: 'sun' },
    { id: 'evening', label: 'Wieczór', icon: 'moon' }
  ];
  const HABIT_ICONS = ['check', 'water', 'book', 'bolt', 'heart', 'moon', 'sun', 'school', 'note', 'walk', 'leaf', 'coffee', 'target', 'music', 'star', 'home'];
  const HISTORY_OPTIONS = [7, 14, 30, 60];
  /** Proponowany zestaw startowy — dodawany wyłącznie na życzenie użytkownika. */
  const STARTER = [
    { name: 'Wypić 2 litry wody', icon: 'water', group: 'day', type: 'daily' },
    { name: 'Ruch lub spacer 20 minut', icon: 'walk', group: 'day', type: 'daily' },
    { name: 'Uzupełnić dziennik elektroniczny', icon: 'school', group: 'day', type: 'daily' },
    { name: 'Przejrzeć plan na jutro', icon: 'note', group: 'evening', type: 'daily' },
    { name: 'Czytanie 20 minut', icon: 'book', group: 'evening', type: 'daily' },
    { name: 'Chwila ciszy dla głosu', icon: 'leaf', group: 'morning', type: 'daily' },
    { name: 'Zapłacić rachunki', icon: 'home', group: 'day', type: 'monthly' },
    { name: 'Kopia zapasowa Motywakcji', icon: 'target', group: 'day', type: 'monthly' }
  ];
  const WATER_SLOTS = [
    { time: '07:00', label: 'Dzień dobry' },
    { time: '09:00', label: 'Nawodnij się' },
    { time: '11:00', label: 'Pamiętaj o celu' },
    { time: '13:00', label: 'Tak trzymaj' },
    { time: '15:00', label: 'Świetnie ci idzie' },
    { time: '17:00', label: 'Nie odpuszczaj' },
    { time: '19:00', label: 'Prawie meta' },
    { time: '21:00', label: 'Cel osiągnięty' }
  ];
  const WATER_TAGS = ['Zaznacz pierwszą szklankę, by zacząć dzień', 'Dobry start — jeszcze 7 szklanek', '2 szklanki za tobą — idź dalej', 'Ćwierć drogi', 'Półmetek — połowa celu za tobą', '5 z 8 — dobre tempo', 'Jeszcze 2 szklanki do 2 litrów', 'Prawie meta', 'Cel 2 litrów osiągnięty'];
  const GROWTH = [
    { label: 'Sadzonka', hint: 'Posadź pierwsze ziarno — zaznacz dowolny nawyk.' },
    { label: 'Wschodzi', hint: 'Pierwsze liście już są. Idź dalej.' },
    { label: 'Rośnie', hint: 'Drzewo nabiera sił. Dobra robota.' },
    { label: 'Dojrzewa', hint: 'Prawie pełnia. Jeszcze kilka nawyków.' },
    { label: 'W pełni kwitnie', hint: 'Pełnia — wszystkie dzisiejsze nawyki wykonane.' }
  ];

  function normalizeHabit(h) {
    h = h && typeof h === 'object' ? h : {};
    const dates = Array.isArray(h.doneDates) ? [...new Set(h.doneDates.filter(U.isISO))].sort() : [];
    return {
      id: String(h.id || U.uid('hab')).slice(0, 80),
      name: String(h.name || '').trim().slice(0, 120) || 'Nawyk',
      icon: HABIT_ICONS.includes(h.icon) ? h.icon : 'check',
      group: GROUPS.some((g) => g.id === h.group) ? h.group : 'day',
      type: h.type === 'monthly' ? 'monthly' : 'daily',
      historyDays: HISTORY_OPTIONS.includes(Number(h.historyDays)) ? Number(h.historyDays) : 14,
      doneDates: dates,
      createdAt: Number(h.createdAt) > 0 ? Number(h.createdAt) : Date.now()
    };
  }
  S.registerSection({
    key: 'habits',
    defaults: () => ({ list: [], hydration: {} }),
    normalize: (raw) => {
      const hyd = {};
      if (raw && raw.hydration && typeof raw.hydration === 'object') {
        Object.keys(raw.hydration).forEach((k) => {
          if (U.isISO(k) && Array.isArray(raw.hydration[k])) hyd[k] = Array.from({ length: 8 }, (_, i) => !!raw.hydration[k][i]);
        });
      }
      return { list: (raw && Array.isArray(raw.list) ? raw.list : []).map(normalizeHabit), hydration: hyd };
    },
    merge: (state, incoming, report) => {
      const ids = new Set(state.habits.list.map((h) => h.id));
      const add = incoming.habits.list.filter((h) => !ids.has(h.id));
      state.habits.list.push(...add);
      Object.keys(incoming.habits.hydration).forEach((k) => { if (!state.habits.hydration[k]) state.habits.hydration[k] = incoming.habits.hydration[k]; });
      report.habits = add.length;
    }
  });
  S.registerTrashType('habit', 'habits.list', normalizeHabit);

  const data = () => S.get().habits;
  const list = () => data().list;
  const get = (id) => list().find((h) => h.id === id) || null;

  function save(input) {
    const existing = input.id ? get(input.id) : null;
    const h = normalizeHabit(Object.assign({}, existing || {}, input));
    if (!String(input.name || (existing && existing.name) || '').trim()) throw new Error('Podaj nazwę nawyku.');
    if (existing) Object.assign(existing, h); else list().push(h);
    S.commit('habits');
    return h;
  }
  function remove(id) { return S.moveToTrash('habit', id); }
  function addStarter(names) {
    const existing = new Set(list().map((h) => U.norm(h.name)));
    let added = 0;
    STARTER.filter((s) => !names || names.includes(s.name)).forEach((s) => {
      if (existing.has(U.norm(s.name))) return;
      list().push(normalizeHabit(s));
      added++;
    });
    S.commit('habits');
    return added;
  }

  /** Czy nawyk jest wykonany w danym dniu (miesięczny: w danym miesiącu). */
  function isDone(h, iso) {
    if (h.type === 'monthly') return h.doneDates.some((d) => d.slice(0, 7) === iso.slice(0, 7));
    return h.doneDates.includes(iso);
  }
  function toggle(id, iso) {
    const h = get(id);
    if (!h) return false;
    iso = iso || U.today();
    let done;
    if (h.type === 'monthly') {
      const inMonth = h.doneDates.filter((d) => d.slice(0, 7) === iso.slice(0, 7));
      if (inMonth.length) { h.doneDates = h.doneDates.filter((d) => d.slice(0, 7) !== iso.slice(0, 7)); done = false; } else { h.doneDates.push(iso); done = true; }
    } else if (h.doneDates.includes(iso)) { h.doneDates = h.doneDates.filter((d) => d !== iso); done = false; } else { h.doneDates.push(iso); done = true; }
    h.doneDates.sort();
    if (Org.Progress && iso === U.today()) {
      if (done) Org.Progress.award(`habit:${h.id}:${iso}`, 5); else Org.Progress.revoke(`habit:${h.id}:${iso}`);
    }
    S.commit('habits');
    return done;
  }
  /** Seria: codzienne — kolejne dni (licząc od wczoraj, jeśli dziś jeszcze niezaznaczone); miesięczne — kolejne miesiące. */
  function streak(h, today) {
    today = today || U.today();
    if (h.type === 'monthly') {
      let m = today.slice(0, 8) + '01';
      if (!isDone(h, m)) m = U.addMonths(m, -1);
      let n = 0;
      while (isDone(h, m)) { n++; m = U.addMonths(m, -1); }
      return n;
    }
    const set = new Set(h.doneDates);
    let d = set.has(today) ? today : U.addDays(today, -1);
    let n = 0;
    while (set.has(d)) { n++; d = U.addDays(d, -1); }
    return n;
  }
  function completion(h, today) {
    today = today || U.today();
    if (h.type === 'monthly') {
      let m = today.slice(0, 8) + '01', done = 0;
      for (let i = 0; i < 12; i++) { if (isDone(h, m)) done++; m = U.addMonths(m, -1); }
      return { done, days: 12, pct: Math.round((done / 12) * 100) };
    }
    const days = h.historyDays;
    const set = new Set(h.doneDates);
    let done = 0;
    for (let i = 0; i < days; i++) if (set.has(U.addDays(today, -i))) done++;
    return { done, days, pct: Math.round((done / days) * 100) };
  }
  function stage(pct) { if (pct <= 0) return 0; if (pct < 33) return 1; if (pct < 66) return 2; if (pct < 99) return 3; return 4; }
  function garden(today) {
    today = today || U.today();
    const daily = list().filter((h) => h.type === 'daily');
    const done = daily.filter((h) => h.doneDates.includes(today)).length;
    const pct = daily.length ? Math.round((done / daily.length) * 100) : 0;
    return { total: daily.length, done, pct, stage: stage(pct) };
  }

  /* ---------- Nawodnienie ---------- */
  function water(iso) { return (data().hydration[iso || U.today()] || Array(8).fill(false)).slice(); }
  function waterCount(iso) { return water(iso).filter(Boolean).length; }
  function toggleWater(slot, iso) {
    iso = iso || U.today();
    const arr = water(iso);
    arr[slot] = !arr[slot];
    data().hydration[iso] = arr;
    if (Org.Progress && iso === U.today()) {
      if (arr[slot]) Org.Progress.award(`water:${iso}:${slot}`, 10); else Org.Progress.revoke(`water:${iso}:${slot}`);
    }
    let habitCompleted = null;
    if (arr.every(Boolean)) {
      const waterHabit = list().find((h) => h.type === 'daily' && /wod/i.test(h.name));
      if (waterHabit && !waterHabit.doneDates.includes(iso)) { waterHabit.doneDates.push(iso); waterHabit.doneDates.sort(); habitCompleted = waterHabit; }
    }
    S.commit('water');
    return { filled: arr[slot], count: arr.filter(Boolean).length, habitCompleted };
  }
  /** Zaznacza pierwszą wolną szklankę (np. w rytuale porannym). */
  function drinkOne(iso) {
    const arr = water(iso);
    const idx = arr.findIndex((x) => !x);
    if (idx < 0) return null;
    return toggleWater(idx, iso);
  }

  /* ---------- Mapa aktywności ---------- */
  function dayActivity(iso) {
    const st = S.get();
    let n = list().filter((h) => h.doneDates.includes(iso)).length;
    n += st.tasks.filter((t) => t.status === 'done' && t.completedAt && U.isoFromTimestamp(t.completedAt) === iso).length;
    if (st.focus) n += st.focus.sessions.filter((s) => U.isoFromTimestamp(s.start) === iso).length;
    if (st.journal) n += st.journal.filter((j) => U.isoFromTimestamp(j.date) === iso).length;
    if (waterCount(iso) > 0) n += 1;
    return n;
  }
  const heatLevel = (n) => (n <= 0 ? 0 : n <= 2 ? 1 : n <= 4 ? 2 : n <= 6 ? 3 : 4);
  /** 13 kolumn tygodni (pon–nd), ostatnia kolumna zawiera dzisiejszy dzień. */
  function heatmap(today) {
    today = today || U.today();
    const start = U.addDays(U.startOfWeek(today), -12 * 7);
    const weeks = [];
    for (let w = 0; w < 13; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) {
        const iso = U.addDays(start, w * 7 + d);
        const future = iso > today;
        const value = future ? 0 : dayActivity(iso);
        days.push({ iso, value, level: future ? 0 : heatLevel(value), future });
      }
      weeks.push(days);
    }
    return weeks;
  }

  Org.Habits = { GROUPS, HABIT_ICONS, HISTORY_OPTIONS, STARTER, WATER_SLOTS, WATER_TAGS, GROWTH, normalizeHabit, list, get, save, remove, addStarter, isDone, toggle, streak, completion, stage, garden, water, waterCount, toggleWater, drinkOne, dayActivity, heatLevel, heatmap };
})(typeof window !== 'undefined' ? window : globalThis);
