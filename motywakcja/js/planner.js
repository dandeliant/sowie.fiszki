/* =========================================================================
   planner.js — „Zaplanuj mój dzień”: przejrzysty algorytm punktowy.
   Punkty za: termin, priorytet, ważność, status, krótki czas, energię.
   Następnie zadania wybierane są łapczywie, dopóki mieszczą się w czasie.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U;

  const DEFAULT_ESTIMATE = 30; // minut, gdy zadanie nie ma przewidywanego czasu
  const ENERGY_LEVEL = { low: 1, medium: 2, high: 3 };
  const PRIORITY_POINTS = { urgent: 40, high: 25, normal: 10, low: 0 };

  function scoreTask(t, opts, today) {
    const reasons = [];
    let score = 0;
    const est = t.estimate || DEFAULT_ESTIMATE;
    if (t.dueDate) {
      const diff = U.diffDays(today, t.dueDate);
      if (diff < 0) { const p = 100 + Math.min(-diff * 3, 30); score += p; reasons.push(`zaległe (+${p})`); }
      else if (diff === 0) { score += 70; reasons.push('termin dzisiaj (+70)'); }
      else if (diff === 1) { score += 40; reasons.push('termin jutro (+40)'); }
      else if (diff <= 3) { score += 25; reasons.push('termin za ≤3 dni (+25)'); }
      else if (diff <= 7) { score += 12; reasons.push('termin w tym tygodniu (+12)'); }
    }
    const pp = PRIORITY_POINTS[t.priority] || 0;
    if (pp) { score += pp; reasons.push(`priorytet ${Org.Store.label(Org.Store.PRIORITIES, t.priority).toLowerCase()} (+${pp})`); }
    if (t.important) { score += 20; reasons.push('ważne (+20)'); }
    if (t.status === 'in_progress') { score += 10; reasons.push('w trakcie (+10)'); }
    if (t.status === 'waiting') { score -= 15; reasons.push('oczekuje (−15)'); }
    if (est <= 15) { score += 8; reasons.push('krótkie (+8)'); }
    const userE = ENERGY_LEVEL[opts.energy] || 2;
    const taskE = ENERGY_LEVEL[t.energy] || 2;
    if (taskE > userE) { const p = 25 * (taskE - userE); score -= p; reasons.push(`wymaga więcej energii (−${p})`); }
    else if (taskE === userE) { score += 5; reasons.push('pasuje do energii (+5)'); }
    if (est > opts.minutes) { score -= 40; reasons.push('dłuższe niż dostępny czas (−40)'); }
    return { score, reasons, estimate: est };
  }

  function sectionOf(t, today) {
    if (t.dueDate && t.dueDate < today) return 'overdue';
    if (t.dueDate === today && (t.priority === 'urgent' || t.priority === 'high' || t.important)) return 'urgentToday';
    if (t.dueDate === today) return 'urgentToday';
    if ((t.important || t.priority === 'urgent' || t.priority === 'high') && t.dueDate && U.diffDays(today, t.dueDate) <= 7) return 'importantSoon';
    if ((t.estimate || DEFAULT_ESTIMATE) <= 15) return 'quick';
    return 'fit';
  }

  const SECTIONS = [
    { id: 'overdue', label: 'Zaległe' },
    { id: 'urgentToday', label: 'Pilne na dzisiaj' },
    { id: 'importantSoon', label: 'Ważne z najbliższych dni' },
    { id: 'quick', label: 'Krótkie zadania do szybkiego wykonania' },
    { id: 'fit', label: 'Dopasowane do czasu i energii' }
  ];

  /**
   * @param {Array} tasks
   * @param {{minutes:number, energy:'low'|'medium'|'high', area:''|'school'|'private'}} opts
   */
  function plan(tasks, opts, todayIso) {
    const today = todayIso || U.today();
    opts = Object.assign({ minutes: 120, energy: 'medium', area: '' }, opts);
    const candidates = tasks.filter((t) => Org.Filters.isOpen(t) && !t.archived && (!opts.area || t.area === opts.area) && (!t.startDate || t.startDate <= today));
    const scored = candidates.map((t) => Object.assign({ task: t }, scoreTask(t, opts, today))).sort((a, b) => b.score - a.score || Org.Filters.byDue(a.task, b.task));
    let remaining = opts.minutes;
    const chosen = [], skipped = [];
    scored.forEach((s) => {
      if (s.score <= 0) { skipped.push(s); return; }
      if (s.estimate <= remaining) { chosen.push(s); remaining -= s.estimate; } else skipped.push(s);
    });
    const sections = SECTIONS.map((sec) => ({ id: sec.id, label: sec.label, items: chosen.filter((c) => sectionOf(c.task, today) === sec.id) })).filter((s) => s.items.length);
    return { chosen, skipped, sections, usedMinutes: opts.minutes - remaining, remainingMinutes: remaining };
  }

  Org.DayPlanner = { plan, scoreTask, SECTIONS, DEFAULT_ESTIMATE };
})(typeof window !== 'undefined' ? window : globalThis);
