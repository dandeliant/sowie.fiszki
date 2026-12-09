/* =========================================================================
   view-stats.js — lekkie statystyki z wykresami SVG (bez bibliotek).
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, UI = Org.UI, icon = Org.icon, esc = U.esc;

  function kpi(label, value, sub, ic, tone) {
    return `<div class="kpi tone-${tone || 'neutral'}"><span class="kpi-ico">${icon(ic)}</span><div><div class="kpi-value">${value}</div><div class="kpi-label">${esc(label)}</div>${sub ? `<div class="kpi-sub">${sub}</div>` : ''}</div></div>`;
  }
  /** Wykres słupkowy ostatnich 14 dni (SVG, skalowalny). */
  function columnChart(data) {
    const max = Math.max(1, ...data.map((d) => d.value));
    const w = 560, h = 160, pad = 24, gap = 6;
    const bw = (w - pad * 2 - gap * (data.length - 1)) / data.length;
    const bars = data.map((d, i) => {
      const bh = (d.value / max) * (h - 46);
      const x = pad + i * (bw + gap);
      const y = h - 24 - bh;
      const isToday = d.date === U.today();
      return `<g><title>${U.fmtDate(d.date)}: ${d.value}</title>
        <rect x="${x}" y="${y}" width="${bw}" height="${Math.max(bh, d.value ? 2 : 0)}" rx="4" class="bar ${isToday ? 'is-today' : ''}"/>
        ${d.value ? `<text x="${x + bw / 2}" y="${y - 5}" text-anchor="middle" class="bar-val">${d.value}</text>` : ''}
        <text x="${x + bw / 2}" y="${h - 8}" text-anchor="middle" class="bar-lbl">${U.DAY_SHORT[U.weekday(d.date) - 1]}</text></g>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Wykonane zadania w ostatnich 14 dniach"><line x1="${pad}" x2="${w - pad}" y1="${h - 24}" y2="${h - 24}" class="axis"/>${bars}</svg>`;
  }
  function hbars(items, colorFn) {
    const max = Math.max(1, ...items.map((i) => i.value));
    return `<ul class="hbars">${items.map((i) => `<li><span class="hb-label">${esc(i.label)}</span><span class="hb-track"><span class="hb-fill" style="width:${(i.value / max) * 100}%;${colorFn ? 'background:' + colorFn(i) : ''}"></span></span><span class="hb-val">${i.value}</span></li>`).join('')}</ul>`;
  }

  function render(main) {
    const st = Org.Stats.compute(S.get());
    const school = st.areas.find((a) => a.id === 'school');
    const priv = st.areas.find((a) => a.id === 'private');
    const totalArea = school.open + school.done + priv.open + priv.done || 1;
    const schoolPct = Math.round(((school.open + school.done) / totalArea) * 100);
    const today = U.today();
    const streak = Org.Progress.streak(today);
    const sessions = S.get().focus.sessions;
    const focusTotal = sessions.reduce((a, s) => a + s.duration, 0);
    const focusDays = new Set(sessions.map((s) => U.isoFromTimestamp(s.start))).size;
    const focus7 = Array.from({ length: 7 }, (_, i) => U.addDays(today, -(6 - i))).map((d) => { const min = Math.round(Org.Focus.secondsOn(d) / 60); return { label: U.DAY_SHORT[U.weekday(d) - 1], value: min, highlight: d === today, title: `${U.fmtDate(d)}: ${min} min` }; });
    const proj = Org.Rituals.projection(today);
    const energy = Org.Rituals.energyInsight(today);
    main.innerHTML = `
      <section class="view view-stats">
        <header class="view-head"><div class="view-head-text"><div class="kicker">${icon('chart')} Statystyki</div><h1 class="view-title">Statystyki</h1><p class="view-sub">Krótkie podsumowanie Twojej pracy: najważniejsze liczby i trendy.</p></div></header>
        <div class="kpis">
          ${kpi('Wykonane dzisiaj', st.doneToday, '', 'check', 'green')}
          ${kpi('Wykonane w tym tygodniu', st.doneWeek, '', 'week', 'blue')}
          ${kpi('Realizacja planu tygodnia', st.weekPercent + '%', `${st.weekPlannedDone} z ${st.weekPlanned} z terminem w tym tygodniu`, 'target', 'violet')}
          ${kpi('Zaległe', st.overdue, st.overdue ? '<a href="#/tasks?preset=overdue">Pokaż</a>' : 'Brak zaległości', 'alert', st.overdue ? 'red' : 'neutral')}
          ${kpi('Seria aktywnych dni', `${streak.current} ${U.plural(streak.current, 'dzień', 'dni', 'dni')}`, `rekord: ${streak.best}`, 'bolt', 'gold')}
          ${kpi('Średni czas realizacji', st.avgDays === null ? '—' : st.avgDays < 1 ? '< 1 dnia' : `${st.avgDays.toFixed(1).replace('.', ',')} dnia`, 'od utworzenia do ukończenia', 'clock', 'neutral')}
          ${kpi('Łączny czas skupienia', `${(focusTotal / 3600).toFixed(1).replace('.', ',')} godz.`, `${sessions.length} ${U.plural(sessions.length, 'sesja', 'sesje', 'sesji')}`, 'timer', 'violet')}
          ${kpi('Średnio dziennie', focusDays ? Org.Focus.fmtMinutes(focusTotal / focusDays / 60) : '—', 'w dniach z sesją skupienia', 'hourglass', 'blue')}
        </div>
        <div class="dash-grid">
          ${trendsHtml()}
          <section class="card span-2">
            <h2 class="card-title">${icon('chart')}Wykonane w ostatnich 14 dniach</h2>
            ${columnChart(st.last14)}
          </section>
          <section class="card">
            <h2 class="card-title">${icon('layers')}Szkoła i prywatne</h2>
            <div class="split-bar" role="img" aria-label="Szkoła ${schoolPct}%, prywatne ${100 - schoolPct}%"><span class="area-school-bg" style="width:${schoolPct}%"></span><span class="area-private-bg" style="width:${100 - schoolPct}%"></span></div>
            <table class="mini-table"><thead><tr><th scope="col">Obszar</th><th scope="col">Otwarte</th><th scope="col">Wykonane</th></tr></thead>
              <tbody>${st.areas.map((a) => `<tr><td>${UI.areaBadge(a.id)}</td><td>${a.open}</td><td>${a.done}</td></tr>`).join('')}</tbody></table>
          </section>
          <section class="card">
            <h2 class="card-title">${icon('folder')}Najaktywniejsze projekty</h2>
            ${st.projects.length ? `<ul class="proj-stats">${st.projects.map((p) => `<li><a href="#/project/${esc(p.id)}" style="--pc:${esc(p.color)}"><i class="dot" style="background:${esc(p.color)}"></i>${esc(p.name)}</a><span class="muted small">${p.recentDone} wyk. (30 dni) · ${p.open} otw.</span>${UI.progressBar(p.progress, 'Postęp ' + p.name)}</li>`).join('')}</ul>` : '<p class="muted">Brak aktywności w projektach.</p>'}
          </section>
          <section class="card span-2">
            <h2 class="card-title">${icon('tag')}Ukończone według kategorii</h2>
            ${st.doneByCategory.length ? hbars(st.doneByCategory.slice(0, 12)) : '<p class="muted">Po ukończeniu zadań zobaczysz tu podział na kategorie.</p>'}
          </section>
          <section class="card span-2">
            <h2 class="card-title">${icon('timer')}Czas skupienia — ostatnie 7 dni</h2>
            ${Org.HabitsView.barChart(focus7, 30, 'min')}
          </section>
          <section class="card">
            <h2 class="card-title">${icon('sparkle')}Analiza wzorców</h2>
            <ul class="insights">${Org.Rituals.patterns(today).map((p) => `<li>${icon(p.icon)}<span>${esc(p.text)}</span></li>`).join('')}</ul>
            <p class="muted small">Proste reguły liczone lokalnie — bez sztucznej inteligencji i bez internetu.</p>
          </section>
          <section class="card span-2">${Org.HabitsView.heatmapHtml()}</section>
          <section class="card">
            <h2 class="card-title">${icon('target')}Projekcja za rok</h2>
            ${proj ? `<p class="muted small">Jeśli utrzymasz tempo z ostatnich ${proj.windowDays} dni:</p>
              <div class="proj-grid">
                <div><strong>${proj.year.tasks}</strong><span>zadań</span></div>
                <div><strong>${proj.year.hours}</strong><span>godz. skupienia</span></div>
                <div><strong>${proj.year.journal}</strong><span>wpisów</span></div>
                ${Org.Progress.enabled() ? `<div><strong>${proj.level}</strong><span>poziom</span></div>` : ''}
              </div>
              <p class="muted small">${esc(proj.hint)}</p>` : '<p class="muted">Projekcja pojawi się po pierwszych ukończonych zadaniach lub sesjach skupienia.</p>'}
          </section>
          <section class="card span-2">
            <h2 class="card-title">${icon('bolt')}Energia w czasie — 14 dni<button type="button" class="btn btn-ghost sm card-link" data-action="flow-energy">${icon('plus')}Zapisz teraz</button></h2>
            ${energyChart(Org.Rituals.energySeries(today, 14))}
            <p class="muted small">${energy.ready ? `Najmocniejszy dzień: <strong>${esc(DOW[energy.best.dow - 1])}</strong> (śr. ${energy.best.avg.toFixed(1).replace('.', ',')}/5), najsłabszy: <strong>${esc(DOW[energy.worst.dow - 1])}</strong> (śr. ${energy.worst.avg.toFixed(1).replace('.', ',')}/5)${energy.bestSlot ? `. Najwięcej energii masz: ${esc(energy.bestSlot.w.short.toLowerCase())}` : ''}. Planuj najtrudniejsze rzeczy na lepsze dni.` : `Zapisuj energię przez kilka dni — po 7 dniach pomiarów pokażę wzorce (masz ${energy.days}).`}</p>
          </section>
          <section class="card">
            <h2 class="card-title">${icon('agenda')}Historia podsumowań</h2>
            ${reviewsHtml()}
          </section>
        </div>
      </section>`;
    mountCharts(main.querySelector('[data-role=trends]'));
  }

  /* =======================================================================
     Trendy — wykresy Chart.js (jak w „Motywacji bez granic”).
     Biblioteka jest wczytywana dopiero przy otwarciu Statystyk; bez internetu
     (i bez kopii w pamięci podręcznej) pokazujemy najważniejsze liczby tekstem.
     ======================================================================= */
  const CHART_SRC = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
  const RANGES = [{ days: 30, label: '30 dni' }, { days: 90, label: '90 dni' }, { days: 365, label: 'Rok' }];
  let chartRange = 30;
  let charts = [];
  let chartLoad = null;
  let chartFailedAt = 0;

  function loadChartJs() {
    if (global.Chart) return Promise.resolve(global.Chart);
    if (chartLoad) return chartLoad;
    chartLoad = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = CHART_SRC;
      el.async = true;
      el.crossOrigin = 'anonymous';
      let settled = false;
      const fail = () => { if (settled) return; settled = true; clearTimeout(timer); el.remove(); chartLoad = null; chartFailedAt = Date.now(); reject(new Error('Chart.js niedostępny')); };
      const timer = setTimeout(fail, 12000);
      el.onload = () => { if (settled) return; if (!global.Chart) { fail(); return; } settled = true; clearTimeout(timer); resolve(global.Chart); };
      el.onerror = fail;
      document.head.appendChild(el);
    });
    return chartLoad;
  }
  function destroyCharts() { charts.forEach((c) => { try { c.destroy(); } catch (e) { /* już usunięty */ } }); charts = []; }
  // Wykresy żyją tylko w Statystykach — po wyjściu z widoku zwalniamy pamięć
  global.addEventListener('hashchange', () => { if (!/^#\/stats\b/.test(global.location.hash)) destroyCharts(); });
  // Zmiana motywu bez przerysowania widoku (np. motyw systemowy) — odśwież kolory wykresów
  if (global.MutationObserver) {
    new MutationObserver(() => {
      const sec = document.querySelector('[data-role=trends]');
      if (charts.length && sec) drawCharts(sec);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  function trendsHtml() {
    const xpOn = Org.Progress.enabled();
    const fig = (id, title, aria, full) => `<figure data-chart="${id}" style="margin:0;min-width:0${full ? ';grid-column:1/-1' : ''}">
        <figcaption class="mini-title" style="margin-top:0">${esc(title)}</figcaption>
        <div data-box style="position:relative;height:${full ? 240 : 220}px"><canvas role="img" aria-label="${esc(aria)}"></canvas></div>
        <p class="muted small" data-text hidden></p>
      </figure>`;
    return `<section class="card" style="grid-column:1/-1" data-role="trends">
      <h2 class="card-title">${icon('chart')}Trendy
        <span class="seg" role="group" aria-label="Zakres wykresów" style="margin-left:auto">${RANGES.map((r) => `<button type="button" class="seg-btn" data-chart-range="${r.days}" aria-pressed="${r.days === chartRange}">${r.label}</button>`).join('')}</span>
      </h2>
      <p class="muted small" data-role="chart-status">Wczytuję wykresy…</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:1.1rem 1.4rem">
        ${fig('activity', 'Ukończone zadania i minuty skupienia', 'Wykres: ukończone zadania i minuty skupienia dzień po dniu', true)}
        ${xpOn ? fig('xp', 'Punkty XP — zdobyte i łącznie', 'Wykres: punkty XP zdobyte każdego dnia i suma punktów') : ''}
        ${fig('mood', 'Nastrój i ocena dnia', 'Wykres: nastrój z dziennika, nastrój poranny i ocena dnia', !xpOn)}
      </div>
    </section>`;
  }

  function mountCharts(section) {
    destroyCharts();
    if (!section) return;
    section.addEventListener('click', (e) => {
      const b = e.target.closest('[data-chart-range]');
      if (b) {
        chartRange = +b.dataset.chartRange;
        section.querySelectorAll('[data-chart-range]').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        if (global.Chart) drawCharts(section); else showFallback(section, !chartLoad);
      }
      if (e.target.closest('[data-chart-retry]')) { chartFailedAt = 0; startCharts(section); }
    });
    startCharts(section);
  }
  function startCharts(section) {
    if (global.Chart) { drawCharts(section); return; }
    if (chartFailedAt && Date.now() - chartFailedAt < 30000) { showFallback(section, true); return; }
    const status = section.querySelector('[data-role=chart-status]');
    status.hidden = false;
    status.textContent = 'Wczytuję wykresy…';
    loadChartJs().then(() => { if (section.isConnected) drawCharts(section); }).catch(() => { if (section.isConnected) showFallback(section, true); });
  }

  /* ---------- Dane do wykresów ---------- */
  const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
  const round1 = (v) => (v === null ? null : Math.round(v * 10) / 10);
  const num1 = (v) => String(round1(v)).replace('.', ',');
  /** Serie dzienne z ostatnich n dni; dla roku — sumy/średnie tygodniowe. */
  function chartSeries(today, n) {
    const st = S.get();
    const days = Array.from({ length: n }, (_, i) => U.addDays(today, -(n - 1 - i)));
    const idx = {};
    days.forEach((d, i) => { idx[d] = i; });
    const zeros = () => days.map(() => 0);
    const lists = () => days.map(() => []);
    const tasks = zeros(), focusSec = zeros(), xp = zeros(), jm = lists();
    st.tasks.forEach((t) => { if (t.status === 'done' && t.completedAt) { const i = idx[U.isoFromTimestamp(t.completedAt)]; if (i !== undefined) tasks[i]++; } });
    st.focus.sessions.forEach((s) => { const i = idx[U.isoFromTimestamp(s.start)]; if (i !== undefined) focusSec[i] += s.duration; });
    const run = Org.Focus.running();
    if (run && idx[U.isoFromTimestamp(run.startedAt)] !== undefined) focusSec[idx[U.isoFromTimestamp(run.startedAt)]] += Org.Focus.elapsed();
    const p = st.progress;
    Object.keys(p.archive).forEach((d) => { if (idx[d] !== undefined) xp[idx[d]] += p.archive[d]; });
    Object.keys(p.awards).forEach((k) => { const a = p.awards[k]; if (idx[a.day] !== undefined) xp[idx[a.day]] += a.xp; });
    st.journal.forEach((j) => { if (j.mood) { const i = idx[U.isoFromTimestamp(j.date)]; if (i !== undefined) jm[i].push(j.mood); } });
    const daily = {
      days, tasks, focus: focusSec.map((v) => Math.round(v / 60)), xp,
      journalMood: jm.map((l) => round1(avg(l))),
      morningMood: days.map((d) => (st.rituals.morning[d] && st.rituals.morning[d].mood) || null),
      eveningScore: days.map((d) => (st.rituals.evening[d] && st.rituals.evening[d].score) || null)
    };
    let before = Org.Progress.totalXP() - xp.reduce((a, b) => a + b, 0);
    const step = n > 120 ? 7 : 1;
    if (step === 1) {
      return Object.assign(daily, {
        labels: days.map((d) => (n <= 31 ? `${U.DAY_SHORT[U.weekday(d) - 1]} ${+d.slice(8)}` : U.fmtDateShort(d))),
        titles: days.map((d) => U.cap(U.fmtDateLong(d))),
        cumulative: xp.map((v) => (before += v)), unit: 'dzień'
      });
    }
    // Rok: tygodnie (ostatni może być niepełny)
    const out = { days: [], labels: [], titles: [], tasks: [], focus: [], xp: [], cumulative: [], journalMood: [], morningMood: [], eveningScore: [], unit: 'tydzień' };
    for (let i = n % step; i < n; i += step) {
      const from = Math.max(0, i), to = Math.min(n, i + step);
      const sl = (arr) => arr.slice(from, to);
      const nn = (arr) => sl(arr).filter((v) => v !== null);
      out.days.push(days[from]);
      out.labels.push(U.fmtDateShort(days[from]));
      out.titles.push(`${U.fmtDate(days[from])} – ${U.fmtDate(days[to - 1])}`);
      out.tasks.push(sl(tasks).reduce((a, b) => a + b, 0));
      out.focus.push(sl(daily.focus).reduce((a, b) => a + b, 0));
      const wxp = sl(xp).reduce((a, b) => a + b, 0);
      out.xp.push(wxp);
      out.cumulative.push((before += wxp));
      out.journalMood.push(round1(avg(sl(jm).flat())));
      out.morningMood.push(round1(avg(nn(daily.morningMood))));
      out.eveningScore.push(round1(avg(nn(daily.eveningScore))));
    }
    if (n % step) { // pierwsze dni niepełnego tygodnia liczą się do sumy „przed”
      const head = xp.slice(0, n % step).reduce((a, b) => a + b, 0);
      out.cumulative = out.cumulative.map((v) => v + head);
    }
    return out;
  }

  /** Teksty zastępcze — gdy brak biblioteki albo brak danych. */
  function textSummary(id, s) {
    const best = (arr) => { const max = Math.max(...arr); return max > 0 ? { v: max, t: s.titles[arr.indexOf(max)] } : null; };
    const per = s.unit === 'tydzień' ? 'w tygodniu' : 'dziennie';
    if (id === 'activity') {
      const t = s.tasks.reduce((a, b) => a + b, 0), f = s.focus.reduce((a, b) => a + b, 0);
      if (!t && !f) return '';
      const bt = best(s.tasks);
      return `Ukończone zadania: ${t}${bt ? ` (najwięcej: ${bt.v} — ${bt.t})` : ''}. Skupienie: ${Org.Focus.fmtMinutes(f)} (średnio ${Org.Focus.fmtMinutes(f / s.focus.length)} ${per}).`;
    }
    if (id === 'xp') {
      const x = s.xp.reduce((a, b) => a + b, 0);
      if (!x) return '';
      const bx = best(s.xp);
      return `Zdobyte punkty: ${x.toLocaleString('pl-PL')} XP${bx ? ` (najwięcej: ${bx.v} XP — ${bx.t})` : ''}. Łącznie: ${(s.cumulative[s.cumulative.length - 1] || 0).toLocaleString('pl-PL')} XP.`;
    }
    const parts = [];
    const jm = avg(s.journalMood.filter((v) => v !== null)), mm = avg(s.morningMood.filter((v) => v !== null)), ev = avg(s.eveningScore.filter((v) => v !== null));
    if (jm !== null) parts.push(`nastrój w dzienniku średnio ${num1(jm)}/5`);
    if (mm !== null) parts.push(`nastrój rano ${num1(mm)}/5`);
    if (ev !== null) parts.push(`ocena dnia ${num1(ev)}/10`);
    return parts.length ? U.cap(parts.join(', ')) + '.' : '';
  }
  const EMPTY = {
    activity: 'Brak ukończonych zadań i sesji skupienia w tym okresie.',
    xp: 'Brak zdobytych punktów w tym okresie.',
    mood: 'Brak danych o nastroju w tym okresie. Zapisuj nastrój w dzienniku, w Starcie dnia albo oceniaj dzień w Końcu dnia.'
  };

  function showFallback(section, failed) {
    destroyCharts();
    const s = chartSeries(U.today(), chartRange);
    const status = section.querySelector('[data-role=chart-status]');
    if (failed) {
      status.hidden = false;
      status.innerHTML = `${icon('alert')} Nie udało się wczytać wykresów (potrzebny internet przy pierwszym otwarciu). Poniżej najważniejsze liczby. <button type="button" class="btn btn-ghost sm" data-chart-retry>${icon('restore')}Spróbuj ponownie</button>`;
    }
    section.querySelectorAll('[data-chart]').forEach((fig) => {
      fig.querySelector('[data-box]').hidden = true;
      const p = fig.querySelector('[data-text]');
      p.hidden = false;
      p.textContent = textSummary(fig.dataset.chart, s) || EMPTY[fig.dataset.chart];
    });
  }

  /* ---------- Rysowanie ---------- */
  function cssVar(name, fallback) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback; }
  function alpha(color, a) {
    const m = /^#([0-9a-f]{6})$/i.exec(color);
    if (!m) return color;
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }
  function drawCharts(section) {
    const Chart = global.Chart;
    destroyCharts();
    if (!Chart || !section || !section.isConnected) return;
    const status = section.querySelector('[data-role=chart-status]');
    status.hidden = true;
    const pal = {
      text: cssVar('--text-2', '#464d68'), muted: cssVar('--muted', '#676a82'), grid: cssVar('--border', '#e8dfcc'), surface: cssVar('--surface', '#fffdf9'),
      violet: cssVar('--violet', '#6a58b0'), gold: cssVar('--gold-bright', '#caa24f'), sage: cssVar('--sage', '#4f7d5c'), blue: cssVar('--blue', '#33649f')
    };
    Chart.defaults.font.family = cssVar('--font', 'system-ui, sans-serif');
    Chart.defaults.color = pal.muted;
    const s = chartSeries(U.today(), chartRange);
    const dense = s.labels.length > 40;
    const pointR = dense ? 0 : 2.5;
    const axisX = { ticks: { color: pal.muted, maxRotation: 0, autoSkip: true, autoSkipPadding: 10 }, grid: { display: false }, border: { color: pal.grid } };
    const axisY = (extra) => Object.assign({ beginAtZero: true, ticks: { color: pal.muted, precision: 0 }, grid: { color: alpha(pal.grid, 0.9) }, border: { display: false } }, extra || {});
    const axisY1 = (extra) => Object.assign({ position: 'right', beginAtZero: true, ticks: { color: pal.muted, precision: 0 }, grid: { drawOnChartArea: false }, border: { display: false } }, extra || {});
    const base = (scales) => ({
      responsive: true, maintainAspectRatio: false, animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: { color: pal.text, usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 14, sort: (a, b) => a.datasetIndex - b.datasetIndex } },
        tooltip: { backgroundColor: alpha(pal.surface, 0.97), titleColor: pal.text, bodyColor: pal.text, borderColor: pal.grid, borderWidth: 1, padding: 10, callbacks: { title: (items) => (items.length ? s.titles[items[0].dataIndex] : '') } }
      },
      scales
    });
    const unitLbl = s.unit === 'tydzień' ? ' / tydzień' : '';
    const configs = {
      activity: {
        empty: !s.tasks.some(Boolean) && !s.focus.some(Boolean),
        cfg: {
          data: {
            labels: s.labels,
            datasets: [
              { type: 'bar', label: 'Ukończone zadania' + unitLbl, data: s.tasks, backgroundColor: alpha(pal.violet, 0.72), hoverBackgroundColor: pal.violet, borderRadius: 4, maxBarThickness: 26, yAxisID: 'y', order: 2 },
              { type: 'line', label: 'Minuty skupienia' + unitLbl, data: s.focus, borderColor: pal.gold, backgroundColor: alpha(pal.gold, 0.16), fill: true, tension: 0.3, cubicInterpolationMode: 'monotone', borderWidth: 2, pointRadius: pointR, pointBackgroundColor: pal.gold, yAxisID: 'y1', order: 1 }
            ]
          },
          options: base({ x: axisX, y: axisY({ title: { display: true, text: 'zadania', color: pal.muted } }), y1: axisY1({ title: { display: true, text: 'minuty', color: pal.muted } }) })
        }
      },
      xp: {
        empty: !s.xp.some(Boolean),
        cfg: {
          data: {
            labels: s.labels,
            datasets: [
              { type: 'bar', label: 'XP' + unitLbl, data: s.xp, backgroundColor: alpha(pal.gold, 0.75), hoverBackgroundColor: pal.gold, borderRadius: 4, maxBarThickness: 22, yAxisID: 'y', order: 2 },
              { type: 'line', label: 'Łącznie XP', data: s.cumulative, borderColor: pal.violet, backgroundColor: pal.violet, tension: 0.3, cubicInterpolationMode: 'monotone', borderWidth: 2, pointRadius: 0, yAxisID: 'y1', order: 1 }
            ]
          },
          options: base({ x: axisX, y: axisY(), y1: axisY1({ beginAtZero: false }) })
        }
      },
      mood: {
        empty: ![s.journalMood, s.morningMood, s.eveningScore].some((l) => l.some((v) => v !== null)),
        cfg: {
          type: 'line',
          data: {
            labels: s.labels,
            datasets: [
              { label: 'Nastrój w dzienniku (1–5)', data: s.journalMood, borderColor: pal.violet, backgroundColor: pal.violet, spanGaps: true, tension: 0.3, cubicInterpolationMode: 'monotone', borderWidth: 2, pointRadius: dense ? 1.5 : 3, yAxisID: 'y' },
              { label: 'Nastrój rano (1–5)', data: s.morningMood, borderColor: pal.gold, backgroundColor: pal.gold, spanGaps: true, tension: 0.3, cubicInterpolationMode: 'monotone', borderWidth: 2, pointRadius: dense ? 1.5 : 3, yAxisID: 'y' },
              { label: 'Ocena dnia (1–10)', data: s.eveningScore, borderColor: pal.sage, backgroundColor: pal.sage, borderDash: [5, 4], spanGaps: true, tension: 0.3, cubicInterpolationMode: 'monotone', borderWidth: 2, pointRadius: dense ? 1.5 : 3, yAxisID: 'y1' }
            ]
          },
          options: base({ x: axisX, y: axisY({ beginAtZero: false, min: 1, max: 5, ticks: { color: pal.muted, stepSize: 1 } }), y1: axisY1({ beginAtZero: false, min: 1, max: 10, ticks: { color: pal.muted, stepSize: 3 } }) })
        }
      }
    };
    section.querySelectorAll('[data-chart]').forEach((fig) => {
      const id = fig.dataset.chart;
      const conf = configs[id];
      const box = fig.querySelector('[data-box]');
      const p = fig.querySelector('[data-text]');
      if (!conf || conf.empty) { box.hidden = true; p.hidden = false; p.textContent = EMPTY[id]; return; }
      box.hidden = false;
      const summary = textSummary(id, s);
      p.hidden = !summary;
      p.textContent = summary;
      try {
        charts.push(new Chart(box.querySelector('canvas'), Object.assign({ type: 'bar' }, conf.cfg)));
      } catch (e) {
        console.error(e);
        box.hidden = true;
      }
    });
  }

  const DOW = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela'];
  /** Wykres liniowy energii (3 serie, skala 1–5), luki są pomijane. */
  function energyChart(series) {
    const w = 560, h = 180, padL = 26, padR = 10, top = 12, bottom = 26;
    const x = (i) => padL + (i * (w - padL - padR)) / Math.max(1, series.length - 1);
    const y = (v) => top + ((5 - v) / 4) * (h - top - bottom);
    const lines = Org.Rituals.ENERGY_WINDOWS.map((win, k) => {
      let d = '';
      let pen = false;
      series.forEach((p, i) => {
        const v = p.values[win.id];
        if (v) { d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)} `; pen = true; } else pen = false;
      });
      const pts = series.map((p, i) => (p.values[win.id] ? `<circle cx="${x(i)}" cy="${y(p.values[win.id])}" r="3" class="en-pt en-${k}"><title>${U.fmtDate(p.d)} · ${win.short}: ${p.values[win.id]}/5</title></circle>` : '')).join('');
      return `<path d="${d}" class="en-line en-${k}" fill="none"/>${pts}`;
    }).join('');
    const grid = [1, 2, 3, 4, 5].map((v) => `<line x1="${padL}" x2="${w - padR}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${padL - 8}" y="${y(v) + 4}" text-anchor="end" class="bar-lbl">${v}</text>`).join('');
    const labels = series.map((p, i) => (i % 2 === 0 ? `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" class="bar-lbl">${+p.d.slice(8)}</text>` : '')).join('');
    return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Energia w ostatnich 14 dniach">${grid}${lines}${labels}</svg>
      <div class="legend">${Org.Rituals.ENERGY_WINDOWS.map((win, k) => `<span><i class="dot en-dot-${k}"></i>${esc(win.short)}</span>`).join('')}</div>`;
  }
  function reviewsHtml() {
    const r = S.get().rituals;
    const weeks = Object.keys(r.weekly).sort().reverse().slice(0, 4);
    const evenings = Object.keys(r.evening).sort().reverse().slice(0, 7);
    if (!weeks.length && !evenings.length) return `<p class="muted">Brak podsumowań. Uruchom „Koniec dnia” lub „Przegląd tygodnia”.</p><div class="btn-row"><button type="button" class="btn btn-soft sm" data-action="flow-evening">${icon('moon')}Koniec dnia</button><button type="button" class="btn btn-soft sm" data-action="flow-weekly">${icon('week')}Przegląd tygodnia</button></div>`;
    return `${weeks.length ? `<h3 class="mini-title">Tygodniowe</h3><ul class="review-list">${weeks.map((k) => `<li><strong>Tydzień od ${esc(U.fmtDate(k))}</strong>${r.weekly[k].focus ? `<span>Cel: ${esc(r.weekly[k].focus)}</span>` : ''}${r.weekly[k].worked ? `<span>Zadziałało: ${esc(r.weekly[k].worked)}</span>` : ''}${r.weekly[k].change ? `<span>Do zmiany: ${esc(r.weekly[k].change)}</span>` : ''}</li>`).join('')}</ul>` : ''}
      ${evenings.length ? `<h3 class="mini-title">Wieczorne</h3><ul class="review-list">${evenings.map((k) => `<li><strong>${esc(U.fmtDate(k))}${r.evening[k].score ? ` · ${r.evening[k].score}/10` : ''}</strong>${r.evening[k].win ? `<span>Sukces: ${esc(r.evening[k].win)}</span>` : ''}${r.evening[k].lesson ? `<span>Lekcja: ${esc(r.evening[k].lesson)}</span>` : ''}</li>`).join('')}</ul>` : ''}`;
  }

  Org.StatsView = { render };
})(typeof window !== 'undefined' ? window : globalThis);
