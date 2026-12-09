/* =========================================================================
   view-growth.js — „Rozwój”: poziom i punkty XP, seria aktywnych dni
   z żetonami zamrożenia, osiągnięcia i wyzwania.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store, P = Org.Progress, UI = Org.UI, icon = Org.icon, esc = U.esc;

  const XP_RULES = [
    ['Ukończone zadanie', 'niski 10 · normalny 25 · wysoki 50 · pilny 100 (albo własne punkty z formularza zadania)'],
    ['Sesja skupienia', '1 XP za minutę + bonus za ukończone pomodoro'],
    ['Wpis w dzienniku', '10'], ['Nawyk wykonany dziś', '5'], ['Szklanka wody', '10'], ['Uniknięta pokusa', '5'],
    ['Start dnia', '15'], ['Koniec dnia', '20'], ['„Nic mi się nie chce” ukończone', '20'], ['Przegląd tygodnia', '50'],
    ['Osiągnięcie', '50'], ['Ukończone wyzwanie', '500']
  ];

  function render(main, params, query) {
    const tab = ['overview', 'achievements', 'challenges'].includes(query && query.tab) ? query.tab : 'overview';
    const enabled = P.enabled();
    main.innerHTML = `
      <section class="view view-growth">
        <header class="view-head">
          <div class="view-head-text"><div class="kicker">${icon('award')} Rozwój i rytm</div><h1 class="view-title">Rozwój</h1><p class="view-sub">Punkty i osiągnięcia to lekka motywacja — pokazują konsekwencję, nie oceniają.</p></div>
        </header>
        ${enabled ? '' : `<div class="notice">${icon('info')}<div>Punkty i poziomy są ukryte na pulpicie i w górnym pasku. Włączysz je w Ustawieniach → Motywacja i rytm dnia.</div></div>`}
        <nav class="tabs" aria-label="Sekcje">${[['overview', 'Przegląd', 'chart'], ['achievements', 'Osiągnięcia', 'award'], ['challenges', 'Wyzwania', 'flag']].map(([id, l, ic]) => `<a class="tab ${tab === id ? 'is-active' : ''}" href="#/growth?tab=${id}" ${tab === id ? 'aria-current="page"' : ''}>${icon(ic)}${l}</a>`).join('')}</nav>
        <div data-role="body">${tab === 'overview' ? overviewHtml() : tab === 'achievements' ? achievementsHtml() : challengesHtml()}</div>
      </section>`;
    main.querySelector('.view-growth').addEventListener('click', onClick);
  }

  function overviewHtml() {
    const info = P.levelInfo();
    const st = P.streak();
    const f = S.get().progress.freeze;
    const today = U.today();
    const last14 = Array.from({ length: 14 }, (_, i) => U.addDays(today, -(13 - i))).map((d) => ({ label: U.DAY_SHORT[U.weekday(d) - 1], value: P.xpOn(d), highlight: d === today, title: `${U.fmtDate(d)}: ${P.xpOn(d)} XP` }));
    const unlocked = Object.keys(S.get().progress.achievements).length;
    return `<div class="dash-grid">
      <section class="card level-card span-2">
        <div class="level-badge"><span>Poziom</span><strong>${info.level}</strong></div>
        <div class="level-main">
          <h2 class="card-title">${icon('sparkle')}${info.xp.toLocaleString('pl-PL')} XP łącznie</h2>
          ${UI.progressBar(info.percent, 'Postęp do następnego poziomu')}
          <p class="muted small">${info.have} / ${info.need} XP do poziomu ${info.level + 1} · dziś zdobyto <strong>${P.xpOn(today)} XP</strong></p>
          <p class="muted small">Osiągnięcia: ${unlocked} z ${P.ACHIEVEMENTS.length}</p>
        </div>
      </section>
      <section class="card streak-card">
        <h2 class="card-title">${icon('bolt')}Seria aktywnych dni</h2>
        <div class="big-number">${st.current}<span>${U.plural(st.current, 'dzień', 'dni', 'dni')}</span></div>
        <p class="muted small">Rekord: ${st.best} · ${st.activeToday ? 'dzisiejszy dzień zaliczony' : 'wykonaj dziś choć jedną rzecz, by utrzymać serię'}</p>
        <div class="freeze-row">${icon('snow')}<span><strong>${f.tokens}</strong> ${U.plural(f.tokens, 'żeton', 'żetony', 'żetonów')} zamrożenia w tym miesiącu</span></div>
        <p class="muted small">Żeton ratuje serię po jednym dniu przerwy. Co miesiąc dostajesz 2 nowe.</p>
      </section>
      <section class="card span-2">
        <h2 class="card-title">${icon('chart')}XP w ostatnich 14 dniach</h2>
        ${Org.HabitsView.barChart(last14, 50, 'XP')}
      </section>
      <section class="card">
        <h2 class="card-title">${icon('info')}Za co są punkty</h2>
        <ul class="xp-rules">${XP_RULES.map(([a, b]) => `<li><span>${esc(a)}</span><strong>${esc(b)}</strong></li>`).join('')}</ul>
        <p class="muted small">Cofnięcie czynności odbiera przyznane punkty, więc nie da się ich „nabić” odznaczaniem.</p>
      </section>
    </div>`;
  }

  function achievementsHtml() {
    const got = S.get().progress.achievements;
    return `<div class="achievement-grid">${P.ACHIEVEMENTS.map((a) => `
      <article class="achievement ${got[a.id] ? 'is-unlocked' : ''}">
        <span class="ach-ico">${icon(a.icon)}</span>
        <div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p><span class="muted small">${got[a.id] ? `Odblokowane ${esc(U.fmtDate(U.isoFromTimestamp(got[a.id])))}` : 'Jeszcze zablokowane'}</span></div>
        ${got[a.id] ? `<span class="badge ok">${icon('check')}+50 XP</span>` : ''}
      </article>`).join('')}</div>`;
  }

  function challengesHtml() {
    const all = S.get().progress.challenges;
    const active = all.filter((c) => c.status === 'active');
    const finished = all.filter((c) => c.status !== 'active').slice(-10).reverse();
    return `<div class="challenge-grid">${P.CHALLENGES.map((t) => {
      const running = active.find((c) => c.template === t.id);
      return `<article class="card challenge-card ${running ? 'is-running' : ''}">
        <h2 class="card-title">${icon(t.icon)}${esc(t.name)}</h2>
        <p class="muted">${esc(t.desc)}</p>
        <p class="small"><strong>${t.days} dni z rzędu</strong> · nagroda 500 XP</p>
        ${running ? `<span class="badge ok">${icon('play')}Trwa</span>` : `<button type="button" class="btn btn-primary sm" data-challenge-start="${t.id}">${icon('flag')}Rozpocznij</button>`}
      </article>`;
    }).join('')}</div>
    <section class="card mt-s">
      <h2 class="card-title">${icon('agenda')}Aktywne wyzwania</h2>
      ${active.length ? active.map((c) => {
        const t = P.template(c.template);
        const pr = P.challengeProgress(c);
        return `<div class="challenge-progress">
          <div class="cp-head"><strong>${esc(t.name)}</strong><span class="muted small">${pr.done}/${pr.days} dni (${pr.percent}%) · od ${esc(U.fmtDate(c.startDate))}</span><button type="button" class="btn btn-ghost sm" data-challenge-cancel="${esc(c.id)}">Przerwij</button></div>
          <div class="cp-dots" role="img" aria-label="${pr.done} z ${pr.days} dni">${Array.from({ length: pr.days }, (_, i) => `<span class="${i < pr.done ? 'is-done' : ''}"></span>`).join('')}</div>
        </div>`;
      }).join('') : '<p class="muted">Brak aktywnych wyzwań. Wybierz jedno z powyższych.</p>'}
      <p class="muted small">Dzień bez spełnionego warunku (poza dzisiejszym) kończy wyzwanie — możesz zacząć je od nowa.</p>
    </section>
    ${finished.length ? `<section class="card mt-s"><h2 class="card-title">${icon('archive')}Historia wyzwań</h2><ul class="simple-list">${finished.map((c) => `<li><span>${esc(P.template(c.template).name)}</span><span class="badge ${c.status === 'done' ? 'ok' : c.status === 'failed' ? 'warn' : ''}">${c.status === 'done' ? 'Ukończone' : c.status === 'failed' ? 'Przerwana seria' : 'Anulowane'} · ${esc(U.fmtDate(U.isoFromTimestamp(c.endedAt || Date.now())))}</span></li>`).join('')}</ul></section>` : ''}`;
  }

  async function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.challengeStart) {
      try { const c = P.startChallenge(b.dataset.challengeStart); UI.toast(`Wyzwanie rozpoczęte: ${P.template(c.template).name}. Dasz radę.`); } catch (err) { UI.toast(err.message, { type: 'info' }); }
    }
    if (b.dataset.challengeCancel) {
      const ok = await UI.confirm({ title: 'Przerwać wyzwanie?', message: 'Postęp tego wyzwania zostanie zakończony. Możesz zacząć je ponownie później.', confirmLabel: 'Przerwij wyzwanie', danger: true });
      if (ok) { P.cancelChallenge(b.dataset.challengeCancel); UI.toast('Przerwano wyzwanie'); }
    }
  }

  Org.GrowthView = { render };
})(typeof window !== 'undefined' ? window : globalThis);
