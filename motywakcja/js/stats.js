/* =========================================================================
   stats.js — obliczenia statystyk (bez wyświetlania).
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U;

  function completedOn(t) { return t.status === 'done' && t.completedAt ? U.isoFromTimestamp(t.completedAt) : ''; }

  function compute(state, todayIso) {
    const today = todayIso || U.today();
    const tasks = state.tasks;
    const weekStart = U.startOfWeek(today);
    const weekEnd = U.addDays(weekStart, 6);
    const open = tasks.filter((t) => Org.Filters.isOpen(t) && !t.archived);
    const done = tasks.filter((t) => t.status === 'done');

    const doneToday = done.filter((t) => completedOn(t) === today).length;
    const doneWeek = done.filter((t) => { const d = completedOn(t); return d >= weekStart && d <= weekEnd; }).length;

    // Realizacja planu tygodnia: zadania z terminem w tym tygodniu
    const weekPlanned = tasks.filter((t) => t.dueDate >= weekStart && t.dueDate <= weekEnd && t.status !== 'cancelled');
    const weekPlannedDone = weekPlanned.filter((t) => t.status === 'done').length;

    const overdue = open.filter((t) => t.dueDate && t.dueDate < today).length;

    // Średni czas realizacji (dni od utworzenia do ukończenia)
    const durations = done.filter((t) => t.completedAt && t.createdAt && t.completedAt >= t.createdAt).map((t) => (t.completedAt - t.createdAt) / 86400000);
    const avgDays = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null;

    const areas = ['school', 'private'].map((a) => ({
      id: a, label: Org.Store.AREAS[a],
      open: open.filter((t) => t.area === a).length,
      done: done.filter((t) => t.area === a).length
    }));

    // Ukończone według kategorii
    const byCat = {};
    done.forEach((t) => { const k = t.subcategory || (t.area === 'school' ? 'Szkoła — bez kategorii' : 'Prywatne — bez kategorii'); byCat[k] = (byCat[k] || 0) + 1; });
    const doneByCategory = Object.entries(byCat).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);

    // Najaktywniejsze projekty (ukończone w ostatnich 30 dniach + otwarte zadania)
    const since = U.addDays(today, -30);
    const projects = state.projects.filter((p) => !p.archived).map((p) => {
      const pt = tasks.filter((t) => t.projectId === p.id);
      return {
        id: p.id, name: p.name, color: p.color,
        recentDone: pt.filter((t) => completedOn(t) >= since).length,
        open: pt.filter((t) => Org.Filters.isOpen(t)).length,
        progress: Org.Store.projectProgress(p.id).percent
      };
    }).filter((p) => p.recentDone || p.open).sort((a, b) => b.recentDone - a.recentDone || b.open - a.open).slice(0, 6);

    // Ukończone w ostatnich 14 dniach
    const last14 = [];
    for (let i = 13; i >= 0; i--) {
      const d = U.addDays(today, -i);
      last14.push({ date: d, value: done.filter((t) => completedOn(t) === d).length });
    }

    return {
      doneToday, doneWeek, weekPlanned: weekPlanned.length, weekPlannedDone,
      weekPercent: weekPlanned.length ? Math.round((weekPlannedDone / weekPlanned.length) * 100) : 0,
      overdue, openCount: open.length, doneCount: done.length, avgDays, areas, doneByCategory, projects, last14,
      streak: streak(tasks, today)
    };
  }

  /** Seria dni z co najmniej jednym ukończonym zadaniem. Dzisiaj bez ukończeń nie przerywa serii. */
  function streak(tasks, today) {
    const days = new Set(tasks.map(completedOn).filter(Boolean));
    let d = days.has(today) ? today : U.addDays(today, -1);
    let n = 0;
    while (days.has(d)) { n += 1; d = U.addDays(d, -1); }
    let best = 0, run = 0, prev = '';
    [...days].sort().forEach((day) => { run = prev && U.diffDays(prev, day) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = day; });
    return { current: n, best };
  }

  Org.Stats = { compute, streak, completedOn };
})(typeof window !== 'undefined' ? window : globalThis);
