/* =========================================================================
   rituals.js — rytm dnia i motywacja:
   najważniejsze zadanie dnia (MIT), start dnia, koniec dnia, przegląd
   tygodnia, ścieżka „Nic mi się nie chce”, energia, lista pokus,
   afirmacje, tablica inspiracji, cytat dnia, „Pokonaj siebie”,
   analiza wzorców, projekcja za rok i podsumowanie roku.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store;

  const DEFAULT_AFFIRMATIONS = [
    'Jestem osobą, która kończy to, co zaczyna.',
    'Każdy mały krok przybliża mnie do celu.',
    'Dyscyplina jest mostem między celami a osiągnięciami.',
    'Jestem silniejszy niż moje wymówki.',
    'Konsekwencja jest ważniejsza niż intensywność.',
    'Małe wygrane budują wielkie życie.',
    'Stać mnie na trudne rzeczy.',
    'Wybieram działanie zamiast czekania.',
    'Każda sesja skupienia to inwestycja w siebie.',
    'Jestem autorem swojej historii.',
    'Dziś jest dobry dzień na postęp.',
    'Robię to, co inni odkładają.'
  ];
  const QUOTES = [
    'Dyscyplina jest mostem między celami a osiągnięciami. — Jim Rohn',
    'Małe kroki każdego dnia prowadzą do wielkich zmian.',
    'Nie czekaj na motywację — zbuduj nawyk.',
    'Jesteś o 1% lepszy niż wczoraj. To wystarczy.',
    'Sukces to suma małych wysiłków powtarzanych dzień po dniu.',
    'Nie porównuj się do innych. Porównuj się do siebie wczorajszego.',
    'Głęboka praca jest cenniejsza niż rozproszone godziny.',
    'Ograniczenia są źródłem kreatywności.',
    'Każda minuta skupienia to inwestycja, której nikt ci nie zabierze.',
    'Twoja przyszłość buduje się w decyzjach z tego tygodnia.',
    'Nawyk jest mocniejszy niż chwilowa siła woli.',
    'Zaczynaj od małego. Bądź konsekwentny. Zobacz, co się stanie.',
    'Skupienie to najrzadsza waluta naszych czasów — pilnuj jej.',
    'Dobry nauczyciel też czasem potrzebuje przerwy.',
    'Zrób dziś jedną rzecz, z której jutro będziesz zadowolony.',
    // z „Motywacji bez granic”
    'Zrób dziś to, czego inni nie chcą, a jutro będziesz żyć tak, jak inni nie mogą.',
    'Idź, kiedy inni stoją. Stań na podium, kiedy inni odpadają.'
  ];
  const MORNING_MOODS = [
    { value: 1, label: 'Ciężko' }, { value: 2, label: 'Słabo' }, { value: 3, label: 'W porządku' }, { value: 4, label: 'Dobrze' }, { value: 5, label: 'Mocno' }
  ];
  const ENERGY_WINDOWS = [
    { id: 'morning', from: 6, to: 11, label: 'Poranna energia', short: 'Rano' },
    { id: 'noon', from: 12, to: 16, label: 'Energia po południu', short: 'Po południu' },
    { id: 'evening', from: 17, to: 22, label: 'Energia wieczorem', short: 'Wieczorem' }
  ];
  const ENERGY_LEVELS = [
    { value: 1, label: 'Wyczerpany' }, { value: 2, label: 'Słabo' }, { value: 3, label: 'OK' }, { value: 4, label: 'Mocno' }, { value: 5, label: 'Pełna moc' }
  ];
  const VISION_LIMIT = 6;

  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const text = (v, max) => String(v || '').slice(0, max || 2000);
  function cleanMap(raw, fn) { const out = {}; Object.keys(obj(raw)).forEach((k) => { const v = fn(k, raw[k]); if (v !== undefined) out[k] = v; }); return out; }

  S.registerSection({
    key: 'rituals',
    defaults: () => ({ mit: {}, morning: {}, evening: {}, weekly: {}, rescue: {}, energy: {}, temptations: [], affirmations: DEFAULT_AFFIRMATIONS.slice(), vision: [], shown: {} }),
    normalize: (raw) => {
      raw = obj(raw);
      const score = (v, max) => { const n = Number(v); return n >= 1 && n <= max ? Math.round(n) : null; };
      return {
        mit: cleanMap(raw.mit, (k, v) => (U.isISO(k) && v ? text(v, 80) : undefined)),
        morning: cleanMap(raw.morning, (k, v) => (U.isISO(k) ? { mood: score(obj(v).mood, 5), at: Number(obj(v).at) || Date.now() } : undefined)),
        evening: cleanMap(raw.evening, (k, v) => (U.isISO(k) ? { score: score(obj(v).score, 10), win: text(obj(v).win), lesson: text(obj(v).lesson), tomorrowMIT: text(obj(v).tomorrowMIT, 80), at: Number(obj(v).at) || Date.now() } : undefined)),
        weekly: cleanMap(raw.weekly, (k, v) => (U.isISO(k) ? { worked: text(obj(v).worked), change: text(obj(v).change), focus: text(obj(v).focus, 200), at: Number(obj(v).at) || Date.now() } : undefined)),
        rescue: cleanMap(raw.rescue, (k, v) => (U.isISO(k) ? Number(v) || Date.now() : undefined)),
        energy: cleanMap(raw.energy, (k, v) => {
          if (!U.isISO(k)) return undefined;
          const e = {};
          ENERGY_WINDOWS.forEach((w) => { const n = score(obj(v)[w.id], 5); if (n) e[w.id] = n; });
          return e;
        }),
        temptations: (Array.isArray(raw.temptations) ? raw.temptations : []).filter((t) => t && text(t.text).trim()).map((t) => ({
          id: text(t.id, 80) || U.uid('tm'), text: text(t.text, 120).trim(), date: U.isISO(t.date) ? t.date : U.today(), status: ['pending', 'avoided', 'gave_in'].includes(t.status) ? t.status : 'pending'
        })),
        affirmations: Array.isArray(raw.affirmations) && raw.affirmations.some((a) => text(a).trim()) ? raw.affirmations.map((a) => text(a, 300).trim()).filter(Boolean) : DEFAULT_AFFIRMATIONS.slice(),
        vision: (Array.isArray(raw.vision) ? raw.vision : []).filter((v) => v && v.id).slice(0, VISION_LIMIT).map((v) => ({ id: text(v.id, 80), caption: text(v.caption, 120), createdAt: Number(v.createdAt) || Date.now() })),
        shown: { morning: U.isISO(obj(raw.shown).morning) ? raw.shown.morning : '', evening: U.isISO(obj(raw.shown).evening) ? raw.shown.evening : '', weekly: U.isISO(obj(raw.shown).weekly) ? raw.shown.weekly : '', yearReview: /^\d{4}$/.test(obj(raw.shown).yearReview || '') ? raw.shown.yearReview : '', energy: text(obj(raw.shown).energy, 40) }
      };
    },
    merge: (state, incoming) => {
      ['mit', 'morning', 'evening', 'weekly', 'rescue', 'energy'].forEach((k) => {
        Object.keys(incoming.rituals[k]).forEach((d) => { if (!state.rituals[k][d]) state.rituals[k][d] = incoming.rituals[k][d]; });
      });
      const ids = new Set(state.rituals.temptations.map((t) => t.id));
      state.rituals.temptations.push(...incoming.rituals.temptations.filter((t) => !ids.has(t.id)));
    }
  });

  const R = () => S.get().rituals;
  const award = (key, xp) => { if (Org.Progress) Org.Progress.award(key, xp); };
  const settings = () => S.get().settings;

  /* ---------- MIT ---------- */
  function mitTask(iso) {
    const id = R().mit[iso || U.today()];
    return id ? S.getTask(id) : null;
  }
  function setMIT(iso, taskId) { if (taskId) R().mit[iso] = taskId; else delete R().mit[iso]; S.commit('mit'); }
  function createQuickTask(title, dueDate, priority) {
    return S.addTask({ title, dueDate, startDate: dueDate, priority: priority || 'normal', area: 'school' }, { silent: true });
  }

  /* ---------- Start dnia ---------- */
  function saveMorning(data) {
    const today = U.today();
    let mitId = data.mitId || '';
    if (!mitId && data.newTitle && data.newTitle.trim()) mitId = createQuickTask(data.newTitle.trim(), today, data.priority).id;
    if (mitId) R().mit[today] = mitId;
    R().morning[today] = { mood: data.mood || null, at: Date.now() };
    R().shown.morning = today;
    award(`morning:${today}`, 15);
    S.commit('morning');
    return { mitId };
  }
  function skipFlow(name) { R().shown[name] = name === 'yearReview' ? String(data_year()) : U.today(); S.commit('flow-skip'); }
  function data_year() { const t = U.today(); return +t.slice(0, 4) - (t.slice(5, 7) === '01' ? 1 : 0); }

  /* ---------- Koniec dnia ---------- */
  function saveEvening(data) {
    const today = U.today();
    const tomorrow = U.addDays(today, 1);
    let mitId = data.mitId || '';
    if (!mitId && data.newTitle && data.newTitle.trim()) mitId = createQuickTask(data.newTitle.trim(), tomorrow, 'normal').id;
    if (mitId) R().mit[tomorrow] = mitId;
    R().evening[today] = { score: data.score || null, win: text(data.win).trim(), lesson: text(data.lesson).trim(), tomorrowMIT: mitId, at: Date.now() };
    R().shown.evening = today;
    award(`evening:${today}`, 20);
    S.commit('evening');
  }

  /* ---------- Tydzień ---------- */
  function daysBack(today, n) { return Array.from({ length: n }, (_, i) => U.addDays(today, -(n - 1 - i))); }
  function tasksDoneOn(iso) { return S.get().tasks.filter((t) => t.status === 'done' && t.completedAt && U.isoFromTimestamp(t.completedAt) === iso).length; }
  const focusSecOn = (iso) => (Org.Focus ? Org.Focus.secondsOn(iso) : 0);
  function weekStats(today) {
    today = today || U.today();
    const days = daysBack(today, 7).map((d) => ({ d, tasks: tasksDoneOn(d), sec: focusSecOn(d) })).map((x) => Object.assign(x, { score: Math.round(x.sec / 60) + 15 * x.tasks }));
    const sorted = days.slice().sort((a, b) => b.score - a.score);
    return {
      from: days[0].d, to: today,
      tasks: days.reduce((a, x) => a + x.tasks, 0),
      sec: days.reduce((a, x) => a + x.sec, 0),
      streak: Org.Progress ? Org.Progress.streak(today).current : 0,
      best: sorted[0].score > 0 ? sorted[0].d : '',
      worst: sorted[0].score > 0 ? sorted[sorted.length - 1].d : ''
    };
  }
  function saveWeekly(data) {
    const today = U.today();
    const key = U.startOfWeek(today);
    R().weekly[key] = { worked: text(data.worked).trim(), change: text(data.change).trim(), focus: text(data.focus, 200).trim(), at: Date.now() };
    R().shown.weekly = today;
    award(`weekly:${key}`, 50);
    S.commit('weekly');
  }

  /* ---------- Ścieżka „Nic mi się nie chce” ---------- */
  function rescueDone() {
    const today = U.today();
    R().rescue[today] = Date.now();
    award(`rescue:${today}`, 20);
    S.commit('rescue');
  }

  /* ---------- Energia ---------- */
  function energyWindow(hour) { return ENERGY_WINDOWS.find((w) => hour >= w.from && hour <= w.to) || null; }
  function logEnergy(slot, value, iso) {
    iso = iso || U.today();
    R().energy[iso] = Object.assign({}, R().energy[iso], { [slot]: value });
    S.commit('energy');
  }
  function energySeries(today, n) {
    return daysBack(today || U.today(), n || 14).map((d) => ({ d, values: R().energy[d] || {} }));
  }
  function energyInsight(today) {
    const series = energySeries(today, 60).filter((x) => Object.keys(x.values).length);
    if (series.length < 7) return { ready: false, days: series.length };
    const byDow = {};
    series.forEach((x) => {
      const vals = Object.values(x.values);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const dow = U.weekday(x.d);
      (byDow[dow] = byDow[dow] || []).push(avg);
    });
    const ranking = Object.keys(byDow).map((k) => ({ dow: +k, avg: byDow[k].reduce((a, b) => a + b, 0) / byDow[k].length })).sort((a, b) => b.avg - a.avg);
    const slotAvg = ENERGY_WINDOWS.map((w) => {
      const vals = series.map((x) => x.values[w.id]).filter(Boolean);
      return { w, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0, n: vals.length };
    }).filter((x) => x.n).sort((a, b) => b.avg - a.avg);
    return { ready: true, days: series.length, best: ranking[0], worst: ranking[ranking.length - 1], bestSlot: slotAvg[0] || null };
  }

  /* ---------- Pokusy ---------- */
  function temptationsOn(iso) { return R().temptations.filter((t) => t.date === (iso || U.today())); }
  function addTemptation(value) {
    const t = text(value, 120).trim();
    if (!t) throw new Error('Wpisz, czego chcesz dziś unikać.');
    R().temptations.push({ id: U.uid('tm'), text: t, date: U.today(), status: 'pending' });
    S.commit('temptations');
  }
  function setTemptation(id, status) {
    const t = R().temptations.find((x) => x.id === id);
    if (!t) return;
    t.status = t.status === status ? 'pending' : status;
    if (Org.Progress) { if (t.status === 'avoided') Org.Progress.award(`temptation:${t.id}`, 5); else Org.Progress.revoke(`temptation:${t.id}`); }
    S.commit('temptations');
    return t.status;
  }
  function removeTemptation(id) { R().temptations = R().temptations.filter((x) => x.id !== id); S.commit('temptations'); }

  /* ---------- Afirmacje, cytaty, tablica inspiracji ---------- */
  function affirmationOfDay(today, offset) {
    const list = R().affirmations;
    if (!list.length) return '';
    const seed = parseInt((today || U.today()).replace(/-/g, ''), 10);
    return list[(seed + (offset || 0)) % list.length];
  }
  function setAffirmations(lines) {
    const list = String(lines || '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 100);
    if (!list.length) throw new Error('Dodaj przynajmniej jedną afirmację.');
    R().affirmations = list;
    S.commit('affirmations');
    return list.length;
  }
  /** Cytat dnia: stały w ciągu dnia; offset pozwala przejść do następnego („Następny”). */
  function quoteOfDay(today, offset) {
    const seed = parseInt((today || U.today()).replace(/-/g, ''), 10);
    const n = QUOTES.length;
    return QUOTES[(((seed + (offset || 0)) % n) + n) % n];
  }
  /** Dzieli cytat na treść i autora („… — Autor”). */
  function splitQuote(q) {
    // Autor = krótki dopisek po „ — ” zaczynający się wielką literą, bez kropki na końcu (myślnik w zdaniu to nie autor)
    const m = /^(.*\S)\s+—\s+([A-ZĄĆĘŁŃÓŚŹŻ][^—.!?]{1,59})$/.exec(String(q || ''));
    return m ? { text: m[1], author: m[2] } : { text: String(q || ''), author: '' };
  }
  async function addVision(file) {
    if (R().vision.length >= VISION_LIMIT) throw new Error(`Limit to ${VISION_LIMIT} zdjęć. Usuń któreś, aby dodać nowe.`);
    const dataUrl = await Org.Media.compress(file);
    const id = U.uid('vis');
    await Org.Media.put(id, dataUrl);
    R().vision.push({ id, caption: '', createdAt: Date.now() });
    S.commit('vision');
    return id;
  }
  function removeVision(id) { R().vision = R().vision.filter((v) => v.id !== id); Org.Media.remove(id); S.commit('vision'); }
  function setVisionCaption(id, caption) { const v = R().vision.find((x) => x.id === id); if (v) { v.caption = text(caption, 120); S.commit('vision'); } }

  /* ---------- Pokonaj siebie ---------- */
  function beatYesterday(today) {
    today = today || U.today();
    const y = focusSecOn(U.addDays(today, -1)) / 60;
    const t = focusSecOn(today) / 60;
    const fmt = (m) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`);
    let message;
    if (!y && !t) message = 'Wczoraj 0 min i dziś też 0. Zacznij krótką sesję — to już będzie lepszy dzień.';
    else if (t > y) message = y > 0 ? `Pobiłeś wczorajszy wynik o ${fmt(t - y)}. Świetna robota.` : `Dziś już ${fmt(t)} skupienia — więcej niż wczoraj.`;
    else if (!t) message = `Wczoraj ${fmt(y)} skupienia. Pobij ten wynik — zacznij choć od 5 minut.`;
    else message = `Jeszcze ${fmt(y - t)}, aby pobić wczorajszy wynik.`;
    return { yesterday: y, today: t, winning: t > y && y > 0, message, fmt };
  }

  /* ---------- Analiza wzorców (reguły, bez AI) ---------- */
  function patterns(today) {
    today = today || U.today();
    const sessions = S.get().focus ? S.get().focus.sessions : [];
    const out = [];
    if (sessions.length < 3) {
      out.push({ icon: 'info', text: 'Potrzebuję więcej danych. Po kilku sesjach skupienia pokażę wzorce twojej pracy.' });
    } else {
      const byHour = {};
      sessions.forEach((s) => { const h = +U.nowWarsaw(new Date(s.start)).time.slice(0, 2); byHour[h] = (byHour[h] || 0) + s.duration; });
      const bestHour = Object.keys(byHour).sort((a, b) => byHour[b] - byHour[a])[0];
      out.push({ icon: 'clock', text: `Najwięcej skupionej pracy wykonujesz około godziny ${bestHour}:00. Planuj wtedy najtrudniejsze zadania.` });
      const avg = sessions.reduce((a, s) => a + s.duration, 0) / sessions.length;
      if (avg < 900) out.push({ icon: 'alert', text: `Sesje są krótkie (średnio ${Math.floor(avg / 60)} min). Spróbuj rytmu 25 minut pracy i 5 minut przerwy.` });
      else if (avg > 3600) out.push({ icon: 'bolt', text: 'Utrzymujesz głęboką pracę ponad godzinę. Pamiętaj o przerwach dla głosu i oczu.' });
      const weekSec = daysBack(today, 7).reduce((a, d) => a + focusSecOn(d), 0);
      const weekCount = sessions.filter((s) => U.isoFromTimestamp(s.start) >= U.addDays(today, -6)).length;
      out.push({ icon: 'chart', text: `W ostatnich 7 dniach: ${Math.floor(weekSec / 60)} minut skupienia w ${weekCount} ${U.plural(weekCount, 'sesji', 'sesjach', 'sesjach')}.` });
    }
    const done = S.get().tasks.filter((t) => t.status === 'done' && t.completedAt);
    if (done.length >= 5) {
      const byDow = [0, 0, 0, 0, 0, 0, 0];
      done.forEach((t) => { byDow[U.weekday(U.isoFromTimestamp(t.completedAt)) - 1]++; });
      const best = byDow.indexOf(Math.max(...byDow));
      out.push({ icon: 'calendar', text: `Najwięcej zadań kończysz w ${['poniedziałki', 'wtorki', 'środy', 'czwartki', 'piątki', 'soboty', 'niedziele'][best]}.` });
    }
    const streak = Org.Progress ? Org.Progress.streak(today).current : 0;
    if (streak >= 7) out.push({ icon: 'bolt', text: `Seria ${streak} dni — jesteś w dobrym rytmie. Nie przerywaj.` });
    else if (streak === 0) out.push({ icon: 'sparkle', text: 'Najtrudniejszy jest pierwszy dzień. Wykonaj dziś choć jedno małe zadanie.' });
    return out;
  }

  /* ---------- Projekcja za rok ---------- */
  function projection(today) {
    today = today || U.today();
    const st = S.get();
    const stamps = [];
    st.tasks.forEach((t) => { if (t.status === 'done' && t.completedAt) stamps.push(U.isoFromTimestamp(t.completedAt)); });
    (st.focus ? st.focus.sessions : []).forEach((s) => stamps.push(U.isoFromTimestamp(s.start)));
    (st.journal || []).forEach((j) => stamps.push(U.isoFromTimestamp(j.date)));
    if (!stamps.length) return null;
    const oldest = stamps.sort()[0];
    const windowDays = Math.max(7, Math.min(30, U.diffDays(oldest, today) + 1));
    const from = U.addDays(today, -(windowDays - 1));
    const inWin = (iso) => iso >= from && iso <= today;
    const tasks = st.tasks.filter((t) => t.status === 'done' && t.completedAt && inWin(U.isoFromTimestamp(t.completedAt))).length;
    const sec = (st.focus ? st.focus.sessions : []).filter((s) => inWin(U.isoFromTimestamp(s.start))).reduce((a, s) => a + s.duration, 0);
    const journal = (st.journal || []).filter((j) => inWin(U.isoFromTimestamp(j.date))).length;
    const xp = Org.Progress ? daysBack(today, windowDays).reduce((a, d) => a + Org.Progress.xpOn(d), 0) : 0;
    const perDay = { tasks: tasks / windowDays, hours: sec / 3600 / windowDays, journal: journal / windowDays, xp: xp / windowDays };
    const year = { tasks: Math.round(perDay.tasks * 365), hours: Math.round(perDay.hours * 365), journal: Math.round(perDay.journal * 365), xp: Math.round(perDay.xp * 365) };
    const level = Org.Progress ? Org.Progress.levelFromXP(Org.Progress.totalXP() + year.xp) : 1;
    let hint;
    if (perDay.tasks >= 2) hint = `Dobre tempo — utrzymując je, ukończysz ok. ${year.tasks} zadań w ciągu roku.`;
    else if (perDay.tasks >= 0.5) hint = `Małe codzienne kroki dają ok. ${year.tasks} zadań rocznie. Dwa zadania dziennie to 730.`;
    else hint = 'Zacznij od jednego zadania dziennie — to 365 zadań w skali roku.';
    return { windowDays, perDay, year, level, hint };
  }

  /* ---------- Podsumowanie roku ---------- */
  function yearStats(year) {
    const y = String(year);
    const st = S.get();
    const inYear = (iso) => iso && iso.slice(0, 4) === y;
    const done = st.tasks.filter((t) => t.status === 'done' && t.completedAt && inYear(U.isoFromTimestamp(t.completedAt)));
    const sessions = (st.focus ? st.focus.sessions : []).filter((s) => inYear(U.isoFromTimestamp(s.start)));
    const focusSec = sessions.reduce((a, s) => a + s.duration, 0);
    const scores = {};
    sessions.forEach((s) => { const d = U.isoFromTimestamp(s.start); scores[d] = (scores[d] || 0) + s.duration / 60; });
    done.forEach((t) => { const d = U.isoFromTimestamp(t.completedAt); scores[d] = (scores[d] || 0) + 30; });
    const bestDay = Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0] || '';
    const active = Org.Progress ? [...Org.Progress.activityDays()].filter(inYear).sort() : [];
    let longest = 0, run = 0, prev = '';
    active.forEach((d) => { run = prev && U.diffDays(prev, d) === 1 ? run + 1 : 1; longest = Math.max(longest, run); prev = d; });
    const habits = (st.habits ? st.habits.list : []).map((h) => ({ h, n: h.doneDates.filter(inYear).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 3);
    const evenings = Object.keys(st.rituals.evening).filter(inYear).map((d) => st.rituals.evening[d]).filter((e) => e.win);
    const bestWin = evenings.sort((a, b) => (b.score || 0) - (a.score || 0))[0];
    return {
      year: y, tasksDone: done.length, focusHours: Math.floor(focusSec / 3600), sessions: sessions.length, bestDay, activeDays: active.length, longestStreak: longest,
      topHabits: habits, journalCount: (st.journal || []).filter((j) => inYear(U.isoFromTimestamp(j.date))).length,
      bestWin: bestWin ? bestWin.win : '', level: Org.Progress ? Org.Progress.level() : 1, xp: Org.Progress ? Org.Progress.totalXP() : 0
    };
  }

  /* ---------- Kiedy pokazywać rytuały ---------- */
  function due(now) {
    now = now || U.nowWarsaw();
    const today = now.date, s = settings(), r = R();
    const month = +today.slice(5, 7), day = +today.slice(8);
    const reviewYear = month === 12 && day >= 20 ? today.slice(0, 4) : month === 1 && day <= 15 ? String(+today.slice(0, 4) - 1) : '';
    return {
      yearReview: s.yearReview !== false && reviewYear && r.shown.yearReview !== reviewYear ? reviewYear : '',
      morning: s.morningFlow !== false && now.hour < 14 && r.shown.morning !== today && !r.morning[today],
      evening: s.eveningFlow !== false && now.hour >= 18 && now.hour <= 23 && r.shown.evening !== today && !r.evening[today],
      weekly: s.weeklyFlow !== false && U.weekday(today) === 7 && now.hour >= 18 && r.shown.weekly !== today && !r.weekly[U.startOfWeek(today)],
      energy: s.energyPrompt !== false ? (() => { const w = energyWindow(now.hour); return w && !(r.energy[today] || {})[w.id] && r.shown.energy !== `${today}:${w.id}` ? w : null; })() : null
    };
  }
  function markShown(name, value) { R().shown[name] = value; S.commit('flow-shown'); }

  Org.Rituals = {
    DEFAULT_AFFIRMATIONS, QUOTES, MORNING_MOODS, ENERGY_WINDOWS, ENERGY_LEVELS, VISION_LIMIT,
    mitTask, setMIT, saveMorning, saveEvening, weekStats, saveWeekly, rescueDone, skipFlow,
    energyWindow, logEnergy, energySeries, energyInsight, temptationsOn, addTemptation, setTemptation, removeTemptation,
    affirmationOfDay, setAffirmations, quoteOfDay, splitQuote, addVision, removeVision, setVisionCaption,
    beatYesterday, patterns, projection, yearStats, due, markShown, tasksDoneOn, daysBack
  };
})(typeof window !== 'undefined' ? window : globalThis);
