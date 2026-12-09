/* =========================================================================
   filters.js — status terminu, filtrowanie, wyszukiwanie i sortowanie zadań.
   Funkcje są czyste (nie zmieniają danych), więc łatwo je testować.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U;

  const isOpen = (t) => t.status !== 'done' && t.status !== 'cancelled';

  /** Opis terminu: klucz koloru + naturalny komunikat. */
  function dueInfo(task, todayIso, soonDays) {
    todayIso = todayIso || U.today();
    soonDays = soonDays || 7;
    if (task.status === 'done') return { key: 'done', label: task.completedAt ? `Wykonane ${U.fmtDateShort(U.isoFromTimestamp(task.completedAt))}` : 'Wykonane', diff: null };
    if (task.status === 'cancelled') return { key: 'neutral', label: 'Anulowane', diff: null };
    if (!task.dueDate) return { key: 'none', label: 'Bez terminu', diff: null };
    const diff = U.diffDays(todayIso, task.dueDate);
    if (diff < 0) {
      if (diff === -1) return { key: 'overdue', label: 'Wczoraj', diff };
      const n = -diff;
      return { key: 'overdue', label: `${n} ${U.plural(n, 'dzień', 'dni', 'dni')} po terminie`, diff };
    }
    if (diff === 0) return { key: 'today', label: 'Dzisiaj', diff };
    if (diff === 1) return { key: 'tomorrow', label: 'Jutro', diff };
    if (diff === 2) return { key: 'soon', label: 'Pojutrze', diff };
    const label = diff <= 45 ? `Za ${diff} dni` : `Za ok. ${Math.round(diff / 30)} mies.`;
    return { key: diff <= soonDays ? 'soon' : 'later', label, diff };
  }

  function emptyFilters() {
    return {
      q: '', area: '', subcategory: '', projectId: '', status: '', priority: '', dateFrom: '', dateTo: '', tag: '', person: '', classId: '',
      hasLinks: false, hasSubtasks: false, showDone: false, overdue: false, noDate: false, short: false, important: false, preset: '', includeArchived: false
    };
  }

  function taskHaystack(t, state) {
    const project = t.projectId && state ? (state.projects.find((p) => p.id === t.projectId) || {}).name : '';
    return U.norm([t.title, t.description, t.notes, project, t.tags.join(' '), t.person, t.subcategory, t.location,
      t.subtasks.map((s) => s.title).join(' '), t.links.map((l) => l.title + ' ' + l.url).join(' ')].join(' \n '));
  }
  function matchesSearch(t, q, state) {
    const tokens = U.norm(q).split(/\s+/).filter(Boolean);
    if (!tokens.length) return true;
    const hay = taskHaystack(t, state);
    return tokens.every((tok) => hay.includes(tok));
  }
  function hasAnyLink(t) { return t.links.length > 0 || U.extractUrls(t.description + ' ' + t.notes).length > 0; }

  /** Warunki presetów używanych przez menu i kafle pulpitu. */
  function matchesPreset(t, preset, today, settings) {
    const soon = (settings && settings.soonDays) || 7;
    switch (preset) {
      case 'today': return (t.dueDate === today) || (isOpen(t) && t.dueDate && t.dueDate < today);
      case 'todayOnly': return t.dueDate === today;
      case 'tomorrow': return t.dueDate === U.addDays(today, 1);
      case 'week': { const s = U.startOfWeek(today); return !!t.dueDate && t.dueDate >= s && t.dueDate <= U.addDays(s, 6); }
      case 'next7': return isOpen(t) && !!t.dueDate && t.dueDate >= today && t.dueDate <= U.addDays(today, soon);
      case 'overdue': return isOpen(t) && !!t.dueDate && t.dueDate < today;
      case 'nodate': return isOpen(t) && !t.dueDate;
      case 'important': return isOpen(t) && (t.important || t.priority === 'urgent');
      case 'done': return t.status === 'done';
      case 'school': return t.area === 'school';
      case 'private': return t.area === 'private';
      default: return true;
    }
  }

  /** Główna funkcja filtrowania; wszystkie warunki łączone są spójnikiem „i”. */
  function apply(tasks, f, state) {
    f = Object.assign(emptyFilters(), f || {});
    const today = U.today();
    const settings = state ? state.settings : {};
    const shortMax = (settings && settings.shortTaskMinutes) || 15;
    const doneWanted = f.showDone || f.status === 'done' || f.status === 'cancelled' || f.preset === 'done' || ['today', 'todayOnly', 'tomorrow', 'week'].includes(f.preset);
    return tasks.filter((t) => {
      if (!f.includeArchived && t.archived) return false;
      if (f.preset && !matchesPreset(t, f.preset, today, settings)) return false;
      if (f.status) { if (t.status !== f.status) return false; } else if (!doneWanted && !isOpen(t)) return false;
      if (f.preset === 'today' && !isOpen(t) && t.dueDate !== today) return false;
      if (f.area && t.area !== f.area) return false;
      if (f.subcategory && t.subcategory !== f.subcategory) return false;
      if (f.projectId && (f.projectId === '__none' ? t.projectId : t.projectId !== f.projectId)) return false;
      if (f.priority && t.priority !== f.priority) return false;
      if (f.classId && t.classId !== f.classId) return false;
      if (f.dateFrom && (!t.dueDate || t.dueDate < f.dateFrom)) return false;
      if (f.dateTo && (!t.dueDate || t.dueDate > f.dateTo)) return false;
      if (f.tag && !t.tags.includes(f.tag)) return false;
      if (f.person && U.norm(t.person) !== U.norm(f.person)) return false;
      if (f.hasLinks && !hasAnyLink(t)) return false;
      if (f.hasSubtasks && !t.subtasks.length) return false;
      if (f.overdue && !(isOpen(t) && t.dueDate && t.dueDate < today)) return false;
      if (f.noDate && t.dueDate) return false;
      if (f.short && !(t.estimate > 0 && t.estimate <= shortMax)) return false;
      if (f.important && !(t.important || t.priority === 'urgent')) return false;
      if (f.q && !matchesSearch(t, f.q, state)) return false;
      return true;
    });
  }

  const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };
  const STATUS_RANK = { in_progress: 0, todo: 1, waiting: 2, done: 3, cancelled: 4 };
  const SORTS = [
    { id: 'due', label: 'Termin' },
    { id: 'priority', label: 'Priorytet' },
    { id: 'status', label: 'Status' },
    { id: 'created', label: 'Data utworzenia' },
    { id: 'alpha', label: 'Alfabetycznie' },
    { id: 'estimate', label: 'Przewidywany czas' }
  ];
  function byDue(a, b) {
    if (a.dueDate !== b.dueDate) { if (!a.dueDate) return 1; if (!b.dueDate) return -1; return a.dueDate < b.dueDate ? -1 : 1; }
    if (a.time !== b.time) { if (!a.time) return 1; if (!b.time) return -1; return a.time < b.time ? -1 : 1; }
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  }
  function sort(tasks, key, dir) {
    const list = tasks.slice();
    const cmp = {
      due: byDue,
      priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (b.important - a.important) || byDue(a, b),
      status: (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || byDue(a, b),
      created: (a, b) => b.createdAt - a.createdAt,
      alpha: (a, b) => a.title.localeCompare(b.title, 'pl', { sensitivity: 'base' }),
      estimate: (a, b) => { const ea = a.estimate || Infinity, eb = b.estimate || Infinity; return ea === eb ? byDue(a, b) : ea - eb; }
    }[key] || byDue;
    list.sort(cmp);
    // Ukończone zawsze na końcu listy, by nie zasłaniały bieżących spraw
    list.sort((a, b) => (isOpen(a) === isOpen(b) ? 0 : isOpen(a) ? -1 : 1));
    if (dir === 'desc') list.reverse();
    return list;
  }

  /** Liczba aktywnych filtrów (bez presetu i wyszukiwarki) — do etykiety przycisku. */
  function activeCount(f) {
    const e = emptyFilters();
    return Object.keys(e).filter((k) => !['preset', 'q'].includes(k) && f[k] !== undefined && f[k] !== e[k]).length;
  }

  Org.Filters = { isOpen, dueInfo, emptyFilters, apply, sort, SORTS, matchesSearch, matchesPreset, hasAnyLink, activeCount, byDue };
})(typeof window !== 'undefined' ? window : globalThis);
