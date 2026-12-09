/* =========================================================================
   view-habits.js — nawyki i rytuały: ogród dnia (5 etapów), nawyki według
   pory dnia z historią i serią, nawodnienie (8 szklanek) z wykresem 7 dni,
   mapa aktywności z 13 tygodni oraz nawyki miesięczne.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, H = Org.Habits, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const TABS = [
    { id: 'daily', label: 'Codzienne', icon: 'sun' },
    { id: 'water', label: 'Nawodnienie', icon: 'water' },
    { id: 'heatmap', label: 'Mapa aktywności', icon: 'grid' },
    { id: 'monthly', label: 'Miesięczne', icon: 'calendar' }
  ];
  const openHistory = new Set();

  /* ---------- Drzewko (SVG) w 5 etapach ---------- */
  function treeSvg(stage, size) {
    const soil = '<ellipse cx="25" cy="45.5" rx="20" ry="3.2" class="t-soil"/>';
    const trunk = (w, h) => `<rect x="${25 - w / 2}" y="${45 - h}" width="${w}" height="${h}" rx="1.5" class="t-trunk"/>`;
    const parts = [
      `<path d="M25 45 Q24 38 22 33" class="t-stem"/><ellipse cx="20" cy="33" rx="4" ry="2" transform="rotate(-35 20 33)" class="t-leaf"/><ellipse cx="26" cy="36" rx="3.6" ry="1.8" transform="rotate(30 26 36)" class="t-leaf2"/>`,
      `${trunk(4, 13)}<circle cx="25" cy="28" r="8" class="t-leaf"/><circle cx="20" cy="26" r="5" class="t-leaf2"/><circle cx="30" cy="26" r="5" class="t-leaf2"/>`,
      `${trunk(6, 17)}<circle cx="25" cy="22" r="12" class="t-leaf"/><circle cx="16" cy="23" r="6" class="t-leaf2"/><circle cx="34" cy="23" r="6" class="t-leaf2"/><circle cx="25" cy="13" r="6" class="t-leaf3"/>`,
      `${trunk(8, 21)}<circle cx="25" cy="19" r="14" class="t-leaf"/><circle cx="13" cy="20" r="8" class="t-leaf2"/><circle cx="37" cy="20" r="8" class="t-leaf2"/><circle cx="25" cy="9" r="7" class="t-leaf3"/><circle cx="24" cy="22" r="2" class="t-fruit"/><circle cx="31" cy="14" r="1.8" class="t-fruit"/>`,
      `${trunk(8, 21)}<circle cx="25" cy="19" r="14" class="t-bloom"/><circle cx="13" cy="20" r="8" class="t-bloom2"/><circle cx="37" cy="20" r="8" class="t-bloom2"/><circle cx="25" cy="9" r="7" class="t-bloom3"/><circle cx="19" cy="15" r="1.6" class="t-flower"/><circle cx="30" cy="12" r="1.6" class="t-flower"/><circle cx="27" cy="24" r="1.6" class="t-flower"/><circle cx="15" cy="24" r="1.4" class="t-flower"/><circle cx="36" cy="23" r="1.4" class="t-flower"/><circle cx="9" cy="37" r="1" class="t-petal"/><circle cx="41" cy="34" r="1" class="t-petal"/>`
    ];
    return `<svg class="tree tree-${stage}" viewBox="0 0 50 50" width="${size}" height="${size}" aria-hidden="true">${soil}${parts[stage] || parts[0]}</svg>`;
  }

  function tabsHtml(active) {
    return `<nav class="tabs" aria-label="Sekcje">${TABS.map((t) => `<a class="tab ${t.id === active ? 'is-active' : ''}" href="#/habits?tab=${t.id}" ${t.id === active ? 'aria-current="page"' : ''}>${icon(t.icon)}${t.label}</a>`).join('')}</nav>`;
  }

  function render(main, params, query) {
    const tab = TABS.some((t) => t.id === (query && query.tab)) ? query.tab : 'daily';
    main.innerHTML = `
      <section class="view view-habits">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('leaf')} Rozwój i rytm</div><h1 class="view-title">Nawyki i rytuały</h1><p class="view-sub">Zaznacz „Dziś”, gdy wykonasz nawyk. Kwadraciki historii pozwalają poprawić dowolny dzień.</p></div>
          <div class="head-actions"><button type="button" class="btn btn-primary" data-role="add-habit" data-type="${tab === 'monthly' ? 'monthly' : 'daily'}">${icon('plus')}${tab === 'monthly' ? 'Nawyk miesięczny' : 'Nowy nawyk'}</button></div>
        </header>
        ${tabsHtml(tab)}
        <div data-role="body"></div>
      </section>`;
    const root = main.querySelector('.view-habits');
    const body = root.querySelector('[data-role=body]');
    if (tab === 'daily') body.innerHTML = dailyHtml();
    if (tab === 'water') body.innerHTML = waterHtml();
    if (tab === 'heatmap') body.innerHTML = `<section class="card">${heatmapHtml()}</section>`;
    if (tab === 'monthly') body.innerHTML = monthlyHtml();
    root.addEventListener('click', onClick);
  }

  function habitRow(h, today) {
    const done = H.isDone(h, today);
    const streak = H.streak(h, today);
    const comp = H.completion(h, today);
    const unit = h.type === 'monthly' ? U.plural(streak, 'miesiąc', 'miesiące', 'miesięcy') : U.plural(streak, 'dzień', 'dni', 'dni');
    const open = openHistory.has(h.id);
    let grid = '';
    if (open) {
      if (h.type === 'monthly') {
        const months = Array.from({ length: 12 }, (_, i) => U.addMonths(today.slice(0, 8) + '01', -(11 - i)));
        grid = `<div class="habit-grid months">${months.map((m) => `<button type="button" class="hg-cell ${H.isDone(h, m) ? 'is-done' : ''} ${m.slice(0, 7) === today.slice(0, 7) ? 'is-today' : ''}" data-habit-day="${esc(h.id)}" data-day="${m}" title="${esc(U.cap(U.MONTHS[+m.slice(5, 7) - 1]))} ${m.slice(0, 4)}" aria-pressed="${H.isDone(h, m)}"><span>${U.MONTHS[+m.slice(5, 7) - 1].slice(0, 3)}</span></button>`).join('')}</div>`;
      } else {
        const days = Array.from({ length: h.historyDays }, (_, i) => U.addDays(today, -(h.historyDays - 1 - i)));
        grid = `<div class="habit-grid" style="--cols:${h.historyDays <= 7 ? 7 : h.historyDays <= 14 ? 7 : h.historyDays <= 30 ? 10 : 15}">${days.map((d) => `<button type="button" class="hg-cell ${h.doneDates.includes(d) ? 'is-done' : ''} ${d === today ? 'is-today' : ''}" data-habit-day="${esc(h.id)}" data-day="${d}" title="${esc(U.dayName(d))}, ${U.fmtDate(d)} — ${h.doneDates.includes(d) ? 'wykonane (kliknij, aby cofnąć)' : 'niewykonane (kliknij, aby zaznaczyć)'}" aria-pressed="${h.doneDates.includes(d)}"><span>${+d.slice(8)}</span></button>`).join('')}</div>`;
      }
    }
    return `<article class="habit-row ${done ? 'is-done' : ''}">
      <span class="habit-ico">${icon(h.icon)}</span>
      <div class="habit-main">
        <strong>${esc(h.name)}</strong>
        <div class="task-meta">
          <span class="meta-item">${icon('bolt')}Seria: ${streak} ${unit}</span>
          <button type="button" class="linklike meta-item" data-toggle-history="${esc(h.id)}" aria-expanded="${open}">${icon('grid')}Historia ${h.type === 'monthly' ? '12 mies.' : h.historyDays + ' dni'}</button>
          <span class="meta-item" title="${esc(H.GROWTH[H.stage(comp.pct)].label)}: ${comp.done}/${comp.days}">${treeSvg(H.stage(comp.pct), 22)}${comp.pct}%</span>
        </div>
        ${grid}
      </div>
      <button type="button" class="habit-check ${done ? 'is-on' : ''}" data-habit-toggle="${esc(h.id)}" aria-pressed="${done}">${icon('check')}<span>${done ? 'Wykonane' : h.type === 'monthly' ? 'W tym miesiącu' : 'Dziś'}</span></button>
      <div class="habit-actions">
        <button type="button" class="icon-btn sm" data-habit-edit="${esc(h.id)}" aria-label="Edytuj nawyk ${esc(h.name)}">${icon('edit')}</button>
        <button type="button" class="icon-btn sm" data-habit-delete="${esc(h.id)}" aria-label="Usuń nawyk ${esc(h.name)}">${icon('trash')}</button>
      </div>
    </article>`;
  }

  function starterOffer() {
    return `<div class="empty">${icon('leaf', 'empty-ico')}<h3>Nie masz jeszcze nawyków</h3><p>Dodaj własny nawyk albo zacznij od proponowanego zestawu — możesz go potem dowolnie zmienić.</p>
      <div class="btn-row center"><button type="button" class="btn btn-primary" data-role="add-habit" data-type="daily">${icon('plus')}Dodaj nawyk</button><button type="button" class="btn btn-soft" data-role="starter">${icon('sparkle')}Pokaż zestaw startowy</button></div></div>`;
  }
  function gardenCard(today) {
    const g = H.garden(today);
    return `<section class="card garden-card stage-${g.stage}">
      <div class="garden-tree">${treeSvg(g.stage, 120)}</div>
      <div class="garden-text">
        <h2 class="card-title">${icon('leaf')}Dzisiejszy ogród <span class="garden-pct">${g.pct}%</span></h2>
        <p><strong>${esc(H.GROWTH[g.stage].label)}</strong> · ${g.total ? `${g.done} z ${g.total} ${U.plural(g.total, 'nawyku', 'nawyków', 'nawyków')} wykonanych dziś` : 'Nie masz jeszcze nawyków codziennych.'}</p>
        ${UI.progressBar(g.pct, 'Wykonane nawyki dziś')}
        <p class="muted small">${esc(H.GROWTH[g.stage].hint)}</p>
      </div>
    </section>`;
  }
  function dailyHtml() {
    const today = U.today();
    const daily = H.list().filter((h) => h.type === 'daily');
    if (!H.list().length) return starterOffer();
    return `${gardenCard(today)}
      <div class="habit-groups">${H.GROUPS.map((g) => {
      const items = daily.filter((h) => h.group === g.id);
      return `<section class="card"><h2 class="card-title">${icon(g.icon)}${g.label} <span class="count-pill">${items.filter((h) => H.isDone(h, today)).length}/${items.length}</span></h2>
          ${items.length ? `<div class="habit-list">${items.map((h) => habitRow(h, today)).join('')}</div>` : '<p class="muted small">Brak nawyków w tej porze dnia.</p>'}</section>`;
    }).join('')}</div>`;
  }
  function monthlyHtml() {
    const today = U.today();
    const items = H.list().filter((h) => h.type === 'monthly');
    return `<section class="card"><h2 class="card-title">${icon('calendar')}Nawyki miesięczne</h2><p class="muted">Sprawy robione raz w miesiącu — rachunki, porządki, kopia zapasowa. Seria liczy kolejne miesiące.</p>
      ${items.length ? `<div class="habit-list">${items.map((h) => habitRow(h, today)).join('')}</div>` : `<p class="muted">Brak nawyków miesięcznych.</p>`}
      <button type="button" class="btn btn-soft sm mt-s" data-role="add-habit" data-type="monthly">${icon('plus')}Dodaj nawyk miesięczny</button></section>`;
  }

  /* ---------- Nawodnienie ---------- */
  function waterHtml() {
    const today = U.today();
    const arr = H.water(today);
    const count = arr.filter(Boolean).length;
    const week = Array.from({ length: 7 }, (_, i) => U.addDays(today, -(6 - i))).map((d) => ({ d, ml: H.waterCount(d) * 250 }));
    return `<div class="dash-grid two">
      <section class="card water-card">
        <h2 class="card-title">${icon('water')}Dzisiaj <span class="muted small">cel: 2000 ml</span></h2>
        <div class="water-wrap">
          <div class="glass" role="img" aria-label="${count * 250} z 2000 ml"><span class="glass-fill" style="height:${(count / 8) * 100}%"></span><strong>${count * 250} ml</strong></div>
          <p class="water-tag">${esc(H.WATER_TAGS[count])}</p>
        </div>
        <div class="water-slots">${H.WATER_SLOTS.map((s, i) => `<button type="button" class="water-slot ${arr[i] ? 'is-on' : ''}" data-water="${i}" aria-pressed="${arr[i]}"><span class="ws-time">${s.time}</span><span class="ws-label">${esc(s.label)}</span><span class="ws-ml">${arr[i] ? icon('check') + '250 ml' : '+ 250 ml'}</span></button>`).join('')}</div>
        <p class="muted small">Nauczyciel mówi przez wiele godzin — regularne picie wody chroni głos. Godziny są tylko podpowiedzią.</p>
      </section>
      <section class="card">
        <h2 class="card-title">${icon('chart')}Ostatnie 7 dni</h2><div class="water-chart">
        ${barChart(week.map((w) => ({ label: U.DAY_SHORT[U.weekday(w.d) - 1], value: w.ml, highlight: w.d === today, title: `${U.fmtDate(w.d)}: ${w.ml} ml` })), 2000, 'ml')}</div>
        <p class="muted small">Pełne 8 szklanek automatycznie zalicza nawyk zawierający w nazwie słowo „woda”.</p>
      </section>
    </div>`;
  }
  /** Lekki wykres słupkowy SVG (bez bibliotek). */
  function barChart(items, maxValue, unit) {
    const max = Math.max(maxValue || 1, ...items.map((i) => i.value), 1);
    const w = 420, h = 170, pad = 22, gap = 10;
    const bw = (w - pad * 2 - gap * (items.length - 1)) / items.length;
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Wykres: ${items.map((i) => `${i.label} ${i.value} ${unit}`).join(', ')}">
      <line x1="${pad}" x2="${w - pad}" y1="${h - 24}" y2="${h - 24}" class="axis"/>
      ${items.map((it, i) => { const bh = (it.value / max) * (h - 50); const x = pad + i * (bw + gap); const y = h - 24 - bh; return `<g><title>${esc(it.title || it.label)}</title><rect x="${x}" y="${y}" width="${bw}" height="${Math.max(bh, it.value ? 2 : 0)}" rx="5" class="bar ${it.highlight ? 'is-today' : ''}"/>${it.value ? `<text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" class="bar-val">${it.value}</text>` : ''}<text x="${x + bw / 2}" y="${h - 8}" text-anchor="middle" class="bar-lbl">${esc(it.label)}</text></g>`; }).join('')}
    </svg>`;
  }

  /* ---------- Mapa aktywności ---------- */
  function heatmapHtml() {
    const weeks = H.heatmap(U.today());
    const total = weeks.flat().reduce((a, d) => a + d.value, 0);
    return `<h2 class="card-title">${icon('grid')}Mapa konsekwencji — ostatnie 13 tygodni</h2>
      <p class="muted small">Każdy kwadrat to jeden dzień: nawyki, ukończone zadania, sesje skupienia, wpisy w dzienniku i woda. Łącznie ${total} ${U.plural(total, 'działanie', 'działania', 'działań')}.</p>
      <div class="heatmap-wrap"><div class="heatmap-days" aria-hidden="true">${U.DAY_SHORT.map((d, i) => `<span>${i % 2 === 0 ? d : ''}</span>`).join('')}</div>
      <div class="heatmap" role="grid" aria-label="Mapa aktywności">${weeks.map((w) => `<div class="hm-week" role="row">${w.map((d) => `<span role="gridcell" class="hm-cell lvl-${d.level} ${d.future ? 'is-future' : ''}" title="${U.fmtDate(d.iso)} — ${d.value} ${U.plural(d.value, 'działanie', 'działania', 'działań')}"><span class="sr-only">${U.fmtDate(d.iso)}: ${d.value}</span></span>`).join('')}</div>`).join('')}</div></div>
      <div class="hm-legend"><span>Mniej</span>${[0, 1, 2, 3, 4].map((l) => `<span class="hm-cell lvl-${l}"></span>`).join('')}<span>Więcej</span></div>`;
  }

  /* ---------- Zdarzenia ---------- */
  async function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.role === 'add-habit') openEditor(null, b.dataset.type);
    else if (b.dataset.role === 'starter') openStarter();
    else if (b.dataset.habitToggle) {
      const done = H.toggle(b.dataset.habitToggle);
      if (done) UI.toast(`Wykonane: ${H.get(b.dataset.habitToggle).name}${Org.Progress.enabled() ? ' (+5 XP)' : ''}`, { timeout: 2200 });
    } else if (b.dataset.habitDay) H.toggle(b.dataset.habitDay, b.dataset.day);
    else if (b.dataset.toggleHistory) {
      const id = b.dataset.toggleHistory;
      if (openHistory.has(id)) openHistory.delete(id); else openHistory.add(id);
      Org.App.refresh();
    } else if (b.dataset.habitEdit) openEditor(b.dataset.habitEdit);
    else if (b.dataset.habitDelete) {
      const h = H.get(b.dataset.habitDelete);
      const entry = H.remove(b.dataset.habitDelete);
      if (entry) UI.toast(`Przeniesiono do kosza: „${h.name}”`, { action: { label: 'Cofnij', fn: () => S.restoreFromTrash(entry.id) } });
    } else if (b.dataset.water !== undefined) {
      const res = H.toggleWater(+b.dataset.water);
      if (res.filled) UI.toast(`+250 ml${Org.Progress.enabled() ? ' (+10 XP)' : ''}`, { timeout: 1800 });
      if (res.count === 8) UI.toast(res.habitCompleted ? `Cel 2 litrów osiągnięty — zaliczono nawyk „${res.habitCompleted.name}”` : 'Cel 2 litrów osiągnięty');
    }
  }

  function openEditor(id, type) {
    const existing = id ? H.get(id) : null;
    const h = existing || H.normalizeHabit({ name: '', type: type || 'daily' });
    const m = UI.openModal({
      title: existing ? 'Edytuj nawyk' : 'Nowy nawyk', size: 'md',
      body: `<form class="form" novalidate>
        <label class="field"><span class="field-label">Nazwa <span class="req" aria-hidden="true">*</span></span><input class="input" name="name" value="${esc(existing ? h.name : '')}" maxlength="120" placeholder="np. Czytanie 20 minut" autofocus></label>
        <fieldset class="fs"><legend>Ikona</legend><div class="icon-picks">${H.HABIT_ICONS.map((ic) => `<label class="icon-pick"><input type="radio" name="icon" value="${ic}" ${h.icon === ic ? 'checked' : ''}><span>${icon(ic)}<span class="sr-only">${ic}</span></span></label>`).join('')}</div></fieldset>
        <div class="grid-3">
          <label class="field"><span class="field-label">Pora dnia</span><select class="input" name="group">${UI.options(H.GROUPS.map((g) => ({ id: g.id, label: g.label })), h.group)}</select></label>
          <label class="field"><span class="field-label">Typ</span><select class="input" name="type">${UI.options([{ id: 'daily', label: 'Codzienny' }, { id: 'monthly', label: 'Miesięczny' }], h.type)}</select></label>
          <label class="field"><span class="field-label">Historia (kwadraciki)</span><select class="input" name="historyDays">${H.HISTORY_OPTIONS.map((d) => `<option value="${d}" ${h.historyDays === d ? 'selected' : ''}>${d} dni</option>`).join('')}</select></label>
        </div>
      </form>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('check')}Zapisz nawyk</button>`,
      onSubmit: save
    });
    function save() {
      const f = m.el.querySelector('form');
      UI.clearErrors(f);
      if (!f.name.value.trim()) { UI.showFieldError(f, 'name', 'Podaj nazwę nawyku.'); f.name.focus(); return; }
      H.save({ id: existing ? existing.id : undefined, name: f.name.value, icon: f.querySelector('[name=icon]:checked').value, group: f.group.value, type: f.type.value, historyDays: +f.historyDays.value });
      UI.toast(existing ? 'Zapisano nawyk' : 'Dodano nawyk');
      m.close();
    }
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', save);
  }
  function openStarter() {
    const m = UI.openModal({
      title: 'Zestaw startowy nawyków', size: 'sm',
      body: `<p class="muted">Zaznacz nawyki, które chcesz dodać. Później możesz je edytować lub usunąć.</p>
        <div class="starter-list">${H.STARTER.map((s) => `<label class="filter-check"><input type="checkbox" value="${esc(s.name)}" checked><span>${icon(s.icon)}${esc(s.name)} <small class="muted">${s.type === 'monthly' ? 'miesięczny' : H.GROUPS.find((g) => g.id === s.group).label.toLowerCase()}</small></span></label>`).join('')}</div>`,
      footer: `<button type="button" class="btn btn-ghost" data-close>Anuluj</button><button type="button" class="btn btn-primary" data-ok>${icon('plus')}Dodaj zaznaczone</button>`
    });
    m.el.querySelector('[data-close]').addEventListener('click', () => m.close());
    m.el.querySelector('[data-ok]').addEventListener('click', () => {
      const names = Array.from(m.el.querySelectorAll('input:checked')).map((x) => x.value);
      const n = H.addStarter(names);
      m.close();
      UI.toast(`Dodano ${n} ${U.plural(n, 'nawyk', 'nawyki', 'nawyków')}`);
    });
  }

  Org.HabitsView = { render, treeSvg, heatmapHtml, barChart, gardenCard };
})(typeof window !== 'undefined' ? window : globalThis);
