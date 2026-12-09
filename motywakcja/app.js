/* =========================================================================
   app.js — uruchomienie aplikacji: router (hash), menu boczne, górny pasek,
   globalna wyszukiwarka, powiadomienia o terminach, motyw, skróty
   klawiaturowe i delegowanie zdarzeń dla przycisków z atrybutem data-action.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = global.Org;
  const U = Org.U, S = Org.Store, F = Org.Filters, UI = Org.UI, icon = Org.icon, esc = U.esc;
  const actions = Org.actions;

  /* ---------- Definicja menu i tras ---------- */
  const NAV = [
    { id: 'dashboard', label: 'Pulpit', icon: 'dashboard' },
    { id: 'today', label: 'Dzisiaj', icon: 'sun', count: 'today' },
    { id: 'tomorrow', label: 'Jutro', icon: 'sunrise', count: 'tomorrow' },
    { id: 'week', label: 'Ten tydzień', icon: 'week', count: 'week' },
    { id: 'calendar', label: 'Kalendarz', icon: 'calendar' },
    { sep: 'Zadania' },
    { id: 'tasks', label: 'Wszystkie zadania', icon: 'list', count: 'all' },
    { id: 'school', label: 'Szkoła', icon: 'school', count: 'school' },
    { id: 'private', label: 'Prywatne', icon: 'home', count: 'private' },
    { id: 'projects', label: 'Projekty', icon: 'folder' },
    { id: 'materials', label: 'Materiały i linki', icon: 'link' },
    { sep: 'Rozwój i rytm' },
    { id: 'focus', label: 'Skupienie', icon: 'timer' },
    { id: 'habits', label: 'Nawyki', icon: 'leaf', count: 'habits' },
    { id: 'journal', label: 'Dziennik', icon: 'note' },
    { id: 'clock', label: 'Zegar i minutnik', icon: 'clock' },
    { id: 'growth', label: 'Rozwój', icon: 'award' },
    { sep: 'Więcej' },
    { id: 'archive', label: 'Archiwum', icon: 'archive' },
    { id: 'stats', label: 'Statystyki', icon: 'chart' },
    { id: 'settings', label: 'Ustawienia', icon: 'settings' }
  ];
  const PRESET_TITLES = {
    overdue: ['Zaległe', 'Zadania, których termin minął.', 'alert'],
    next7: ['Najbliższe dni', 'Otwarte zadania z terminem w najbliższych dniach.', 'calendar'],
    nodate: ['Bez terminu', 'Zadania bez ustalonej daty — zaplanuj je, gdy będzie okazja.', 'inbox'],
    important: ['Ważne', 'Zadania oznaczone jako ważne lub pilne.', 'star'],
    done: ['Wykonane', 'Ukończone zadania.', 'check']
  };

  let current = { route: '', params: [], query: {}, controller: null };

  function parseHash() {
    const raw = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    const query = {};
    if (qs) new URLSearchParams(qs).forEach((v, k) => { query[k] = v; });
    return { route: parts[0] || 'dashboard', params: parts.slice(1), query };
  }

  /* ---------- Rendery tras ---------- */
  const routes = {
    dashboard: (main) => Org.DashboardView.render(main),
    today: (main) => {
      const today = U.today();
      return Org.TaskList.mount(main, {
        key: 'today', title: 'Dzisiaj', kicker: `${icon('sun')} ${esc(U.cap(U.fmtDateLong(today)))}`, fixedFilters: { preset: 'today' }, groupToday: true,
        addDefaults: { dueDate: today }, emptyTitle: 'Na dziś nie masz żadnych zadań', emptyText: 'Dobry moment, by zaplanować coś z listy „Bez terminu” albo odpocząć.', emptyIcon: 'sun',
        headActions: `<button type="button" class="btn btn-gold" data-action="plan-day">${icon('sparkle')}Zaplanuj mój dzień</button>`,
        headerExtra: () => todayHeader(today), modes: ['list', 'table', 'cards', 'kanban', 'agenda']
      });
    },
    tomorrow: (main) => {
      const d = U.addDays(U.today(), 1);
      return Org.TaskList.mount(main, {
        key: 'tomorrow', title: 'Jutro', kicker: `${icon('sunrise')} ${esc(U.cap(U.fmtDateLong(d)))}`, fixedFilters: { preset: 'tomorrow' },
        addDefaults: { dueDate: d }, emptyTitle: 'Na jutro nie masz zadań', emptyText: 'Możesz przenieść tu coś z listy zaległych lub bez terminu.', emptyIcon: 'sunrise', modes: ['list', 'table', 'cards', 'kanban', 'agenda']
      });
    },
    week: (main) => {
      const s = U.startOfWeek(U.today());
      return Org.TaskList.mount(main, {
        key: 'week', title: 'Ten tydzień', kicker: `${icon('week')} ${U.fmtDateShort(s)} – ${U.fmtDate(U.addDays(s, 6))}`, fixedFilters: { preset: 'week' }, defaultMode: 'agenda',
        emptyTitle: 'W tym tygodniu nie ma zadań z terminem', emptyText: 'Dodaj zadania z terminem lub zajrzyj do listy „Bez terminu”.', emptyIcon: 'week'
      });
    },
    calendar: (main, params, query) => Org.CalendarView.render(main, params, query),
    tasks: (main, params, query) => {
      const preset = PRESET_TITLES[query.preset] ? query.preset : '';
      const init = {};
      if (preset) init.preset = preset;
      if (query.tag) init.tag = query.tag;
      if (query.q) init.q = query.q;
      const t = PRESET_TITLES[preset];
      return Org.TaskList.mount(main, {
        key: 'tasks' + (preset ? '-' + preset : ''), title: t ? t[0] : 'Wszystkie zadania', subtitle: t ? t[1] : 'Szkoła i sprawy prywatne w jednym miejscu.',
        kicker: t ? `${icon(t[2])} <a href="#/tasks">Wszystkie zadania</a> / ${esc(t[0])}` : `${icon('list')} Zadania`,
        initialFilters: Object.keys(init).length ? init : undefined, resetFilters: Object.keys(init).length > 0, keepPresetOnClear: !!preset,
        emptyTitle: 'Brak zadań', emptyText: 'Dodaj pierwsze zadanie — przyciskiem powyżej lub klawiszem N.'
      });
    },
    school: (main, params, query) => Org.SchoolView.render(main, params, query),
    private: (main, params, query) => Org.PrivateView.render(main, params, query),
    projects: (main) => Org.ProjectsView.renderList(main),
    project: (main, params) => Org.ProjectsView.renderDetail(main, params[0]),
    materials: (main, params, query) => Org.MaterialsView.render(main, params, query),
    archive: (main, params, query) => Org.ArchiveView.render(main, params, query),
    stats: (main) => Org.StatsView.render(main),
    settings: (main) => Org.SettingsView.render(main),
    focus: (main) => Org.FocusView.render(main),
    habits: (main, params, query) => Org.HabitsView.render(main, params, query),
    journal: (main) => Org.JournalView.render(main),
    clock: (main, params, query) => Org.ClockView.render(main, params, query),
    growth: (main, params, query) => Org.GrowthView.render(main, params, query),
    view: (main, params) => {
      const v = S.get().savedViews.find((x) => x.id === params[0]);
      if (!v) { main.innerHTML = `<section class="view">${UI.emptyState('filter', 'Nie znaleziono widoku', 'Widok mógł zostać usunięty.', '<a class="btn btn-soft" href="#/tasks">Wszystkie zadania</a>')}</section>`; return null; }
      return Org.TaskList.mount(main, {
        key: 'view-' + v.id, title: v.name, kicker: `${icon('filter')} Mój widok`, initialFilters: v.filters, sort: v.sort || undefined, mode: Org.TaskList.memory['view-' + v.id] ? undefined : v.mode,
        headActions: `<button type="button" class="btn btn-ghost" data-role-delete-view="${esc(v.id)}">${icon('trash')}Usuń widok</button>`
      });
    }
  };
  function todayHeader(today) {
    const all = S.get().tasks.filter((t) => !t.archived && t.status !== 'cancelled');
    const done = all.filter((t) => Org.Stats.completedOn(t) === today).length;
    const openToday = all.filter((t) => F.isOpen(t) && t.dueDate === today).length;
    const overdue = all.filter((t) => F.isOpen(t) && t.dueDate && t.dueDate < today).length;
    const total = done + openToday + overdue;
    const minutes = all.filter((t) => F.isOpen(t) && t.dueDate && t.dueDate <= today).reduce((a, t) => a + (t.estimate || 0), 0);
    return `<div class="today-summary card">
      <div class="ts-progress"><div class="hero-progress-row"><span>Postęp dnia</span><strong>${done} / ${total}</strong></div>${UI.progressBar(total ? (done / total) * 100 : 0, 'Postęp dnia')}</div>
      <div class="ts-stats"><span>${icon('check')}${done} wykonane</span><span>${icon('circle')}${total - done} pozostałe</span>${overdue ? `<span class="warn-text">${icon('alert')}${overdue} zaległe</span>` : ''}${minutes ? `<span>${icon('clock')}ok. ${esc(U.fmtDuration(minutes))} pracy</span>` : ''}</div>
    </div>`;
  }

  /* ---------- Render i odświeżanie ---------- */
  function focusSignature() {
    const a = document.activeElement;
    if (!a || a === document.body || !document.getElementById('main').contains(a)) return null;
    if (a.id) return `#${CSS.escape(a.id)}`;
    const attrs = ['data-action', 'data-id', 'data-sub', 'data-f', 'data-mode', 'data-role', 'data-calmode'].filter((n) => a.hasAttribute(n));
    return attrs.length ? attrs.map((n) => `[${n}="${CSS.escape(a.getAttribute(n))}"]`).join('') : null;
  }
  function renderRoute(keepScroll) {
    const main = document.getElementById('main');
    const next = parseHash();
    const sameRoute = next.route === current.route && next.params.join('/') === current.params.join('/');
    const scroll = keepScroll && sameRoute ? window.scrollY : 0;
    const sig = keepScroll ? focusSignature() : null;
    current = Object.assign(next, { controller: null });
    const fn = routes[next.route];
    UI.closeMenu();
    if (!fn) {
      main.innerHTML = `<section class="view">${UI.emptyState('alert', 'Nie ma takiej strony', 'Sprawdź adres albo wróć na pulpit.', '<a class="btn btn-primary" href="#/dashboard">Pulpit</a>')}</section>`;
    } else {
      try {
        current.controller = fn(main, next.params, next.query) || null;
      } catch (err) {
        console.error(err);
        main.innerHTML = `<section class="view">${UI.emptyState('alert', 'Wystąpił błąd widoku', err.message, '<a class="btn btn-primary" href="#/dashboard">Wróć na pulpit</a>')}</section>`;
      }
    }
    renderNav();
    renderBell();
    if (keepScroll) {
      window.scrollTo(0, scroll);
      if (sig) { const el = main.querySelector(sig); if (el) el.focus({ preventScroll: true }); }
    } else {
      window.scrollTo(0, 0);
      closeSidebar();
      const title = NAV.find((n) => n.id === next.route);
      document.title = `${title ? title.label : 'Motywakcja'} — Motywakcja`;
    }
  }
  let refreshQueued = false;
  function refresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    // setTimeout zamiast requestAnimationFrame — działa także w karcie w tle
    setTimeout(() => { refreshQueued = false; renderRoute(true); }, 0);
  }

  /* ---------- Menu boczne ---------- */
  function navCounts() {
    const st = S.get();
    const today = U.today();
    const open = st.tasks.filter((t) => !t.archived && F.isOpen(t));
    const ws = U.startOfWeek(today);
    return {
      today: open.filter((t) => t.dueDate && t.dueDate <= today).length,
      overdue: open.filter((t) => t.dueDate && t.dueDate < today).length,
      tomorrow: open.filter((t) => t.dueDate === U.addDays(today, 1)).length,
      week: open.filter((t) => t.dueDate >= ws && t.dueDate <= U.addDays(ws, 6)).length,
      all: open.length,
      school: open.filter((t) => t.area === 'school').length,
      private: open.filter((t) => t.area === 'private').length,
      habits: Org.Habits ? Org.Habits.list().filter((h) => h.type === 'daily' && !h.doneDates.includes(today)).length : 0
    };
  }
  function renderNav() {
    const st = S.get();
    const c = navCounts();
    const route = current.route === 'project' ? 'projects' : current.route;
    document.getElementById('nav').innerHTML = NAV.map((n) => {
      if (n.sep) return `<div class="nav-sep">${esc(n.sep)}</div>`;
      const count = n.count ? c[n.count] : 0;
      const alert = n.id === 'today' && c.overdue;
      return `<a class="nav-item ${route === n.id ? 'is-active' : ''}" href="#/${n.id}" ${route === n.id ? 'aria-current="page"' : ''}>${icon(n.icon)}<span class="nav-label">${esc(n.label)}</span>${count ? `<span class="nav-count ${alert ? 'is-alert' : ''}" ${alert ? `title="w tym ${c.overdue} zaległe"` : ''}>${count}</span>` : ''}</a>`;
    }).join('') + (st.savedViews.length ? `<div class="nav-sep">Moje widoki</div>${st.savedViews.map((v) => `<a class="nav-item ${current.route === 'view' && current.params[0] === v.id ? 'is-active' : ''}" href="#/view/${esc(v.id)}">${icon('filter')}<span class="nav-label">${esc(v.name)}</span></a>`).join('')}` : '');
    const streak = Org.Progress.streak();
    const lvl = Org.Progress.levelInfo();
    document.getElementById('sidebar-foot').innerHTML = `
      <a class="streak" href="#/growth">${icon('bolt')}<div><strong>${streak.current} ${U.plural(streak.current, 'dzień', 'dni', 'dni')}</strong><span>seria aktywnych dni${Org.Progress.enabled() ? ` · poziom ${lvl.level}` : ''}</span></div></a>
      <button type="button" class="btn btn-ghost sm" data-action="show-shortcuts">${icon('keyboard')}Skróty klawiszowe</button>`;
  }
  function openSidebar() { document.body.classList.add('sidebar-open'); document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'true'); const first = document.querySelector('#nav .nav-item'); if (first) first.focus(); }
  function closeSidebar() { if (!document.body.classList.contains('sidebar-open')) return; document.body.classList.remove('sidebar-open'); document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false'); }

  /* ---------- Górny pasek ---------- */
  function renderTopbar() {
    const today = U.today();
    const now = U.nowWarsaw();
    const name = S.get().settings.userName;
    document.getElementById('topbar-date').innerHTML = `<strong>${esc(U.greeting(now.hour))}${name ? ', ' + esc(name) : ''}</strong><span>${esc(U.cap(U.dayName(today)))}, ${U.fmtDate(today)}</span>`;
    renderLevelPill();
  }
  function applyTheme() {
    const pref = S.get().settings.theme;
    const dark = pref === 'dark' || (pref === 'system' && global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const btn = document.getElementById('theme-toggle');
    btn.innerHTML = icon(dark ? 'sun' : 'moon');
    btn.setAttribute('aria-label', dark ? 'Włącz jasny motyw' : 'Włącz ciemny motyw');
    btn.title = btn.getAttribute('aria-label');
  }

  /* ---------- Powiadomienia ---------- */
  function notifications() {
    const st = S.get();
    const today = U.today();
    const open = st.tasks.filter((t) => !t.archived && F.isOpen(t));
    const items = [];
    open.filter((t) => t.dueDate && t.dueDate < today).forEach((t) => items.push({ kind: 'overdue', t, text: F.dueInfo(t).label }));
    open.filter((t) => t.dueDate === today).forEach((t) => items.push({ kind: 'today', t, text: t.time ? `Dzisiaj, ${t.time}` : 'Dzisiaj' }));
    open.filter((t) => t.reminder.enabled && t.dueDate > today && U.diffDays(today, t.dueDate) <= t.reminder.daysBefore).forEach((t) => items.push({ kind: 'reminder', t, text: `Przypomnienie: ${F.dueInfo(t).label.toLowerCase()} (${U.fmtDate(t.dueDate)})` }));
    open.filter((t) => !t.reminder.enabled && t.dueDate === U.addDays(today, 1) && (t.priority === 'urgent' || t.important)).forEach((t) => items.push({ kind: 'reminder', t, text: 'Jutro — ważne' }));
    st.loans.filter((l) => l.status === 'lent' && l.returnDate && l.returnDate <= today).forEach((l) => items.push({ kind: 'loan', l, text: l.returnDate < today ? `Brak zwrotu od ${U.fmtDate(l.returnDate)}` : 'Termin zwrotu dzisiaj' }));
    return items;
  }
  function renderBell() {
    const n = notifications();
    const urgent = n.filter((x) => x.kind === 'overdue' || x.kind === 'loan').length;
    const bell = document.getElementById('bell');
    bell.innerHTML = `${icon('bell')}${n.length ? `<span class="bell-count ${urgent ? 'is-alert' : ''}">${n.length > 99 ? '99+' : n.length}</span>` : ''}`;
    bell.setAttribute('aria-label', n.length ? `Powiadomienia: ${n.length}` : 'Brak powiadomień');
  }
  actions['open-notifications'] = () => {
    const items = notifications();
    const group = (kind, title, ic) => {
      const list = items.filter((x) => x.kind === kind);
      if (!list.length) return '';
      return `<section class="notif-group notif-${kind}"><h3 class="mini-title">${icon(ic)}${title} <span class="count-pill">${list.length}</span></h3><ul>${list.map((x) => x.t
        ? `<li><button type="button" class="notif-item" data-action="open-task" data-id="${esc(x.t.id)}"><strong>${esc(x.t.title)}</strong><span>${esc(x.text)}</span></button></li>`
        : `<li><a class="notif-item" href="#/private?tab=loans"><strong>${esc(x.l.item)}${x.l.person ? ' — ' + esc(x.l.person) : ''}</strong><span>${esc(x.text)}</span></a></li>`).join('')}</ul></section>`;
    };
    const m = UI.openModal({
      title: 'Powiadomienia', size: 'sm', variant: 'drawer',
      body: items.length ? group('overdue', 'Zaległe', 'alert') + group('today', 'Termin dzisiaj', 'sun') + group('reminder', 'Przypomnienia', 'alarm') + group('loan', 'Rzeczy do odzyskania', 'handshake')
        : UI.emptyState('bell', 'Wszystko pod kontrolą', 'Brak zaległości i terminów na dziś.')
    });
    m.el.addEventListener('click', (e) => { if (e.target.closest('.notif-item')) m.close(); });
  };
  function browserNotify() {
    const st = S.get();
    if (!st.settings.browserNotifications || !('Notification' in global) || Notification.permission !== 'granted') return;
    const key = 'organizer.powiadomiono.' + U.today();
    let done = [];
    try { done = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { done = []; }
    const now = U.nowWarsaw().time;
    const fresh = notifications().filter((x) => x.t && !done.includes(x.kind + x.t.id) && (x.kind !== 'today' || !x.t.time || x.t.time <= now || x.kind === 'reminder'));
    fresh.slice(0, 3).forEach((x) => {
      try { new Notification(x.t.title, { body: x.text, tag: x.kind + x.t.id }); } catch (e) { /* brak wsparcia */ }
      done.push(x.kind + x.t.id);
    });
    try { localStorage.setItem(key, JSON.stringify(done)); } catch (e) { /* ignoruj */ }
  }

  /* ---------- Globalna wyszukiwarka ---------- */
  function setupSearch() {
    const input = document.getElementById('global-search');
    const box = document.getElementById('search-results');
    let selIndex = -1;
    const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); selIndex = -1; };
    const run = () => {
      const q = input.value.trim();
      if (!q) { close(); return; }
      const st = S.get();
      const tasks = F.sort(st.tasks.filter((t) => F.matchesSearch(t, q, st)), 'due');
      const tokens = U.norm(q).split(/\s+/);
      const hit = (s) => tokens.every((t) => U.norm(s).includes(t));
      const projects = st.projects.filter((p) => hit(p.name + ' ' + p.description + ' ' + p.notes));
      const materials = st.materials.filter((m) => hit([m.title, m.description, m.url, m.tags.join(' ')].join(' ')));
      const loans = st.loans.filter((l) => hit(l.item + ' ' + l.person + ' ' + l.note));
      const section = (title, html) => (html ? `<div class="sr-group"><div class="sr-title">${title}</div>${html}</div>` : '');
      box.innerHTML = (tasks.length + projects.length + materials.length + loans.length) ? `
        ${section(`Zadania (${tasks.length})`, tasks.slice(0, 7).map((t) => `<button type="button" class="sr-item" data-action="open-task" data-id="${esc(t.id)}">${icon(t.status === 'done' ? 'check' : t.area === 'school' ? 'school' : 'home')}<span><strong>${esc(t.title)}</strong><small>${esc(F.dueInfo(t).label)}${t.archived ? ' · archiwum' : ''}</small></span></button>`).join(''))}
        ${section('Projekty', projects.slice(0, 4).map((p) => `<a class="sr-item" href="#/project/${esc(p.id)}">${icon(p.icon)}<span><strong>${esc(p.name)}</strong><small>${S.projectProgress(p.id).percent}%</small></span></a>`).join(''))}
        ${section('Materiały', materials.slice(0, 4).map((m) => `<a class="sr-item" href="${m.url ? esc(m.url) : '#/materials'}" ${m.url ? 'target="_blank" rel="noopener noreferrer"' : ''}>${icon('link')}<span><strong>${esc(m.title)}</strong><small>${esc(m.url ? U.hostOf(m.url) : 'notatka')}</small></span></a>`).join(''))}
        ${section('Rzeczy pożyczone', loans.slice(0, 3).map((l) => `<a class="sr-item" href="#/private?tab=loans">${icon('handshake')}<span><strong>${esc(l.item)}</strong><small>${esc(l.person)}</small></span></a>`).join(''))}
        ${tasks.length > 7 ? `<a class="sr-all" href="#/tasks?q=${encodeURIComponent(q)}">Pokaż wszystkie zadania (${tasks.length}) ${icon('chevronRight')}</a>` : ''}`
        : `<div class="sr-empty">Brak wyników dla „${esc(q)}”.</div>`;
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      selIndex = -1;
    };
    input.addEventListener('input', U.debounce(run, 120));
    input.addEventListener('focus', () => { if (input.value.trim()) run(); });
    input.addEventListener('keydown', (e) => {
      const items = Array.from(box.querySelectorAll('.sr-item, .sr-all'));
      if (e.key === 'ArrowDown' && items.length) { selIndex = Math.min(items.length - 1, selIndex + 1); items[selIndex].focus(); e.preventDefault(); }
      if (e.key === 'Enter') { e.preventDefault(); const q = input.value.trim(); if (q) { location.hash = `#/tasks?q=${encodeURIComponent(q)}`; close(); input.blur(); } }
      if (e.key === 'Escape') { input.value = ''; close(); input.blur(); }
    });
    box.addEventListener('keydown', (e) => {
      const items = Array.from(box.querySelectorAll('.sr-item, .sr-all'));
      const i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { items[Math.min(items.length - 1, i + 1)].focus(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { if (i <= 0) input.focus(); else items[i - 1].focus(); e.preventDefault(); }
      if (e.key === 'Escape') { close(); input.focus(); }
    });
    box.addEventListener('click', (e) => { if (e.target.closest('.sr-item, .sr-all')) { close(); input.value = ''; } });
    document.addEventListener('mousedown', (e) => { if (!e.target.closest('.search')) close(); });
  }

  /* ---------- Skróty klawiaturowe ---------- */
  function isTyping(el) {
    return el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) && !(el.type === 'checkbox' || el.type === 'radio' || el.type === 'button');
  }
  function setupShortcuts() {
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
        const m = UI.topModal();
        e.preventDefault();
        if (m && m.onSubmit) m.onSubmit();
        else UI.toast('Wszystkie zmiany zapisują się automatycznie', { type: 'info', timeout: 2000 });
        return;
      }
      if (e.key === 'Escape') {
        if (UI.closeMenu()) { e.preventDefault(); return; }
        if (UI.closeTopModal()) { e.preventDefault(); return; }
        if (document.body.classList.contains('sidebar-open')) { closeSidebar(); return; }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || UI.topModal()) return;
      const k = e.key.toLowerCase();
      if (k === 'n') { e.preventDefault(); actions['new-task'](); }
      else if (e.key === '/') { e.preventDefault(); document.getElementById('global-search').focus(); }
      else if (k === 't') { location.hash = '#/today'; }
      else if (k === 'k') { location.hash = '#/calendar'; }
      else if (k === 'p') { location.hash = '#/dashboard'; }
      else if (k === 'f') { location.hash = '#/focus'; }
      else if (k === 'd') { location.hash = '#/journal'; }
      else if (k === 'h') { location.hash = '#/habits'; }
      else if (e.key === '?') { actions['show-shortcuts'](); }
    });
  }
  actions['show-shortcuts'] = () => {
    UI.openModal({ title: 'Skróty klawiaturowe', size: 'sm', body: `<ul class="kbd-list">${Org.SettingsView.SHORTCUTS.map(([k, l]) => `<li><kbd>${esc(k)}</kbd><span>${esc(l)}</span></li>`).join('')}</ul><p class="muted small">Skróty nie działają podczas pisania w polach tekstowych.</p>` });
  };

  /* ---------- Delegowanie zdarzeń ---------- */
  function setupDelegation() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (el && actions[el.dataset.action]) {
        if (el.tagName === 'A') e.preventDefault();
        actions[el.dataset.action](el, e);
        return;
      }
      const dv = e.target.closest('[data-role-delete-view]');
      if (dv) {
        UI.confirm({ title: 'Usunąć ten widok?', message: 'Zapisane filtry zostaną usunięte. Zadania pozostaną bez zmian.', confirmLabel: 'Usuń widok', danger: true })
          .then((ok) => { if (ok) { S.removeView(dv.dataset.roleDeleteView); location.hash = '#/tasks'; UI.toast('Usunięto widok'); } });
      }
    });
  }
  actions['toggle-theme'] = () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    S.updateSettings({ theme: dark ? 'light' : 'dark' });
    applyTheme();
  };
  actions['open-sidebar'] = openSidebar;
  actions['close-sidebar'] = closeSidebar;

  /* ---------- PWA: instalacja i działanie offline ---------- */
  const pwa = { deferredPrompt: null, installed: false, swSupported: false, fileMode: location.protocol === 'file:' };
  function setupPWA() {
    pwa.installed = (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) || global.navigator.standalone === true;
    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      pwa.deferredPrompt = e;
      if (current.route === 'settings') refresh();
    });
    global.addEventListener('appinstalled', () => {
      pwa.deferredPrompt = null;
      pwa.installed = true;
      UI.toast('Zainstalowano aplikację Motywakcja');
      refresh();
    });
    // Motywakcja (Sowie Fiszki): stronę obsługuje główny service worker Sowich Fiszek (sw.js, zakres /),
    // rejestrowany przez app.html — tu nie rejestrujemy własnego.
    pwa.swSupported = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  }
  actions['install-app'] = async () => {
    if (!pwa.deferredPrompt) return;
    pwa.deferredPrompt.prompt();
    try { await pwa.deferredPrompt.userChoice; } catch (e) { /* anulowano */ }
    pwa.deferredPrompt = null;
    refresh();
  };

  /* ---------- Start ---------- */
  function init() {
    S.load();
    const warn = S.getLoadWarning();
    if (warn) { const w = document.getElementById('load-warning'); w.hidden = false; w.innerHTML = `${icon('alert')}<span>${esc(warn)}</span>`; }
    document.querySelector('.menu-toggle').innerHTML = icon('menu');
    document.querySelector('.sidebar-close').innerHTML = icon('x');
    document.querySelector('.search-ico').innerHTML = icon('search');
    document.querySelector('.add-ico').innerHTML = icon('plus');
    applyTheme();
    renderTopbar();
    setupDelegation();
    setupSearch();
    setupShortcuts();
    setupPWA();

    S.on((reason) => {
      if (reason === 'save-error') { UI.toast('Nie udało się zapisać danych (brak miejsca w pamięci przeglądarki?). Pobierz kopię zapasową.', { type: 'error', timeout: 9000 }); return; }
      if (reason === 'settings') renderTopbar();
      // Wyzwania i osiągnięcia sprawdzane po każdej zmianie (zapis tylko, gdy coś się zmieniło)
      if (reason !== 'progress') Org.Progress.evaluate();
      renderLevelPill();
      refresh();
    });
    setupSpeechBar();
    Org.Progress.compact();
    Org.Progress.evaluate();
    Org.ClockView.start();
    Org.FocusView.ensureTicker();
    if (Org.Media) Org.Media.onReady(() => refresh());
    if (global.matchMedia) global.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.get().settings.theme === 'system') applyTheme(); });
    global.addEventListener('hashchange', () => renderRoute(false));
    global.addEventListener('storage', (e) => { if (e.key === S.STORAGE_KEY) { S.load(); applyTheme(); refresh(); } });

    // Zmiana daty o północy / aktualizacja powitania i przypomnień
    let lastDay = U.today();
    setInterval(() => {
      renderTopbar();
      if (U.today() !== lastDay) { lastDay = U.today(); S.purgeTrash(); Org.Progress.evaluate(); refresh(); }
      browserNotify();
    }, 60000);

    const firstRun = S.get().settings.firstRun;
    Org.Flows.start({ suspended: firstRun });
    if (firstRun) {
      S.get().settings.firstRun = false;
      S.save();
      setTimeout(() => UI.toast(`Witaj${S.get().settings.userName ? ', ' + S.get().settings.userName : ''}! Naciśnij N, aby dodać zadanie, lub zaimportuj Planner w Ustawieniach.`, { type: 'info', timeout: 9000, action: { label: 'Import', fn: () => { location.hash = '#/settings'; setTimeout(() => { const el = document.getElementById('set-import'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 80); } } }), 600);
    }
    renderRoute(false);
    browserNotify();
  }

  /* ---------- Pigułka poziomu i pasek odczytu na głos ---------- */
  function renderLevelPill() {
    const pill = document.getElementById('level-pill');
    if (!pill) return;
    const on = Org.Progress.enabled();
    pill.hidden = !on;
    if (!on) return;
    const info = Org.Progress.levelInfo();
    pill.innerHTML = `<span class="lp-level">Poz. ${info.level}</span><span class="lp-bar" aria-hidden="true"><i style="width:${info.percent}%"></i></span>`;
    pill.setAttribute('aria-label', `Poziom ${info.level}, ${info.have} z ${info.need} XP do następnego poziomu`);
    pill.title = `${info.xp} XP · dziś ${Org.Progress.xpOn(U.today())} XP`;
  }
  function setupSpeechBar() {
    const bar = document.getElementById('tts-bar');
    Org.Speech.onState((cur) => {
      bar.hidden = !cur;
      if (cur) bar.querySelector('[data-role=tts-label]').textContent = cur.label || 'Odczyt na głos';
    });
    bar.querySelector('[data-role=tts-stop]').addEventListener('click', () => Org.Speech.stop());
  }

  Org.App = { refresh, applyTheme, renderRoute, notifications, pwa };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
