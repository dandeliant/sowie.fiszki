/* =========================================================================
   E8 English — student views + Daily Smart Training engine (UI side)
   ========================================================================= */
(function (global) {
  'use strict';
  const U = global.E8.ui, E = global.E8.engine, S = global.E8.skills, ST = global.E8.store;
  const CFG = global.E8.config, C = global.E8.content, Q = global.E8.q;
  const esc = U.esc, fmt = U.fmt;
  const views = global.E8.views = global.E8.views || {};

  const st = () => ST.state;
  const roll = () => E.rollup(st().records);

  /* ===================================================================== *
   *  DASHBOARD
   * ===================================================================== */
  views.home = {
    title: 'Start',
    render() {
      const s = ST.enrich();
      const r = roll();
      const f = E.forecast(s);
      const trend = E.forecastTrend(s, 30);
      const days = ST.derived.daysToExam();
      const lvl = E.levelFor(s.xp);
      const prio = E.priorityList(s, { rollup: r });
      const weakest = prio.filter((p) => p.attempts >= 2)[0] || prio[0];
      const areas = S.areas.map((a) => ({ node: a, value: r[a.id] ? r[a.id].value : null }))
        .filter((a) => a.value != null).sort((a, b) => b.value - a.value);
      const best = areas[0], worst = areas[areas.length - 1];
      const todayKey = E.util.dayKey(new Date());
      const today = s.stats.days[todayKey] || { answers: 0, minutes: 0 };
      const mission = s.missions || {};
      const plan = E.buildSession(s, { minutes: s.profile.dailyMinutes });
      const weekMinutes = ST.derived.minutesLast(7);
      const resume = s.activeSession && s.activeSession.itemIds && s.activeSession.index < s.activeSession.itemIds.length;

      const focusLabels = plan.focusSkills.map((x) => x.pl);
      const hour = new Date().getHours();
      const hi = hour < 10 ? 'Dzień dobry' : hour < 18 ? 'Cześć' : 'Dobry wieczór';

      return `
      <div class="page-head">
        <div>
          <h1>${hi}, ${esc(s.profile.name)}! 👋</h1>
          <p class="sub">${days != null ? `Do egzaminu: <b>${fmt.days(days)}</b> · ${fmt.dateLong(s.profile.examDate)}` : 'Ustaw datę egzaminu w profilu.'}</p>
        </div>
        <div class="row wrap">
          <span class="chip brand">${lvl.level.emoji} ${esc(lvl.level.pl)} ${lvl.index}</span>
          <span class="chip warn">🔥 ${s.streak.current}</span>
        </div>
      </div>

      ${resume ? `<div class="card tight" style="border-color:var(--amber-500);margin-bottom:16px">
        <div class="spread wrap">
          <div><div class="b">⏸️ Masz niedokończony trening</div>
            <div class="tiny muted">Pytanie ${s.activeSession.index + 1} z ${s.activeSession.itemIds.length}</div></div>
          <div class="row">
            <button class="btn btn-sm btn-ghost" data-act="session-discard">Zacznij nowy</button>
            <button class="btn btn-sm btn-primary" data-act="session-resume">Kontynuuj</button>
          </div></div></div>` : ''}

      <div class="grid g-hero" style="margin-bottom:16px">
        <!-- FORECAST -->
        <div class="card pad-lg hero-forecast">
          <div class="spread wrap" style="gap:22px">
            <div style="min-width:0">
              <div class="stat-label">Twoja prognoza E8</div>
              ${f.ready ? `<div style="font-size:3.2rem;font-weight:850;letter-spacing:-.04em;line-height:1.05">${f.value}%</div>
                <div class="row wrap" style="gap:8px;margin-top:4px">
                  ${trend ? `<span class="chip" style="background:rgba(255,255,255,.18);color:#fff">${trend.delta >= 0 ? '▲' : '▼'} ${fmt.pp(trend.delta)} / 30 dni</span>` : ''}
                  <span class="chip" style="background:rgba(255,255,255,.18);color:#fff">zakres ${f.low}–${f.high}%</span>
                  <span class="chip" style="background:rgba(255,255,255,.18);color:#fff">pewność: ${f.confidence === 'high' ? 'wysoka' : f.confidence === 'medium' ? 'średnia' : 'niska'}</span>
                </div>
                <div class="small" style="margin-top:14px;color:rgba(255,255,255,.85)">
                  Cel: <b>${s.profile.targetScore}%</b> ${f.value >= s.profile.targetScore ? '— jesteś powyżej celu 🎉' : `· brakuje <b>${s.profile.targetScore - f.value} p.p.</b>`}
                </div>`
          : `<div style="font-size:2rem;font-weight:800;margin:6px 0">Zbieramy dane…</div>
                 <p class="small" style="color:rgba(255,255,255,.85);max-width:36ch">${esc(f.message)}</p>`}
            </div>
            ${f.ready ? `<div>${U.ring({ value: f.value, size: 150, stroke: 13, color: '#fff', track: 'rgba(255,255,255,.25)', label: 'prognoza' })}</div>` : ''}
          </div>
          <p class="tiny" style="margin-top:16px;color:rgba(255,255,255,.7)">
            ℹ️ Prognoza jest orientacyjna — opiera się na ${f.answers} odpowiedziach${f.exams ? ` i ${f.exams} symulacjach` : ''}. Nie jest oceną egzaminacyjną.</p>
        </div>

        <!-- TODAY'S MISSION -->
        <div class="card pad-lg mission">
          <div class="stat-label">🎯 Dzisiejsza misja</div>
          <div style="font-size:2.6rem;font-weight:850;letter-spacing:-.03em;line-height:1.1;margin:2px 0 6px">${plan.minutes} min</div>
          <p class="small" style="color:rgba(255,255,255,.92);max-width:34ch">
            Najwięcej punktów zyskasz teraz, ćwicząc:<br><b>${focusLabels.length ? focusLabels.join(' + ') : 'zestaw mieszany'}</b></p>
          <div class="row wrap" style="gap:6px;margin:14px 0">
            ${plan.focusSkills.map((x) => `<span class="chip" style="background:rgba(255,255,255,.2);color:#fff">${esc(x.pl)} ${x.mastery != null ? x.mastery + '%' : ''}</span>`).join('')}
            <span class="chip" style="background:rgba(255,255,255,.2);color:#fff">${plan.items.length} zadań</span>
          </div>
          <button class="btn btn-lg btn-block" style="background:#fff;color:#0f766e" data-act="start-training">▶ ZACZYNAM TRENING</button>
          <p class="tiny" style="margin-top:10px;color:rgba(255,255,255,.8)">Zestaw dobrany na podstawie Twoich ostatnich wyników i harmonogramu powtórek.</p>
        </div>
      </div>

      <!-- STATS -->
      <div class="grid g4" style="margin-bottom:16px">
        ${U.statCard({ emoji: '🔥', label: 'Seria', value: s.streak.current + ' dni', sub: 'Rekord: ' + s.streak.best + ' dni' })}
        <div class="card tight">
          <div class="stat"><span class="stat-label">⭐ XP</span>
            <span class="stat-value">${s.xp.toLocaleString('pl-PL')}</span>
            <span class="stat-sub">${esc(lvl.level.pl)}${lvl.next ? ` · ${lvl.toNext} XP do ${esc(lvl.next.pl)}` : ''}</span></div>
          <div class="bar thin" style="margin-top:10px"><i style="width:0;background:linear-gradient(90deg,var(--brand-500),var(--violet-500))" data-bar-target="${Math.round(lvl.progress * 100)}%"></i></div>
        </div>
        ${U.statCard({ emoji: '✅', label: 'Zadania dziś', value: today.answers + (mission.daily ? ' / ' + mission.daily.target : ''), sub: mission.daily && today.answers >= mission.daily.target ? 'Misja dnia wykonana 🎉' : 'Misja dnia w toku' })}
        ${U.statCard({ emoji: '⏱️', label: 'Nauka (7 dni)', value: fmt.minutes(weekMinutes), sub: ST.derived.activeDaysThisWeek(s) + ' / ' + s.profile.weeklyGoalDays + ' dni w tym tygodniu' })}
      </div>

      <div class="grid g2">
        <!-- RECOMMENDATION -->
        <div class="card pad-lg">
          <div class="card-title">🧭 Co warto zrobić teraz?</div>
          ${weakest ? `
            <p class="small dim" style="margin:8px 0 14px">
              Na podstawie Twoich wyników: najsłabszym punktem jest <b>${esc(S.label(weakest.skillId))}</b>
              ${weakest.mastery != null ? `(${weakest.mastery}%)` : '(brak danych)'}.
              ${weakest.misconceptions > 0 ? 'Zdarzało Ci się być pewnym błędnej odpowiedzi — to zwykle znak, że reguła jest zapamiętana inaczej, niż działa.' : ''}
              ${weakest.due ? 'Ta umiejętność czeka też na zaplanowaną powtórkę.' : ''}
            </p>
            <div class="tag-list" style="margin-bottom:14px">
              <span class="chip">${esc(S.path(weakest.skillId))}</span>
            </div>
            <div class="row wrap">
              <button class="btn btn-primary" data-act="practice-skill" data-skill="${esc(weakest.skillId)}">Ćwicz to teraz (8 pytań)</button>
              <button class="btn btn-ghost" data-act="go" data-route="skills/${esc(weakest.skillId)}">Zobacz szczegóły</button>
            </div>` : U.emptyState('🌱', 'Zacznij od diagnozy', 'Zrób pierwszy trening — po kilku minutach zobaczysz swój profil umiejętności.')}
        </div>

        <!-- STRONG / WEAK -->
        <div class="card pad-lg">
          <div class="card-title">📊 Twój profil w skrócie</div>
          ${areas.length ? `<div style="margin-top:8px">
            ${best ? U.skillRow({ id: best.node.id, pl: 'Najlepszy obszar: ' + best.node.pl, value: best.value, emoji: best.node.icon }) : ''}
            ${worst && worst !== best ? U.skillRow({ id: worst.node.id, pl: 'Do poprawy: ' + worst.node.pl, value: worst.value, emoji: worst.node.icon }) : ''}
            ${weakest ? U.skillRow({ id: weakest.skillId, pl: S.label(weakest.skillId), value: weakest.mastery }) : ''}
          </div>
          <button class="btn btn-ghost btn-block" style="margin-top:16px" data-act="go" data-route="skills">Otwórz mapę umiejętności →</button>`
          : U.emptyState('📊', 'Brak danych', 'Twoje umiejętności pojawią się tutaj po pierwszym treningu.')}
        </div>
      </div>

      ${s.profile.plan === 'free' ? `<div style="margin-top:16px">${U.lockNote('W planie Free masz 5 pytań dziennie. Pełny Smart Training i symulacje egzaminu są w Premium.')}</div>` : ''}
      `;
    }
  };

  /* ===================================================================== *
   *  DAILY SMART TRAINING
   * ===================================================================== */
  const trainer = {
    session: null,

    /** @param {{items:Array, source:string, title?:string, onFinish?:Function, boss?:Object}} cfg */
    start(cfg) {
      const items = cfg.items.slice();
      this.session = {
        items, index: 0, results: [], startedAt: Date.now(), xp: 0,
        source: cfg.source || 'daily_training', title: cfg.title || 'Trening',
        boss: cfg.boss || null, retries: 0,
        rollupBefore: roll(), forecastBefore: E.forecast(st()).value,
        confidence: null, controller: null, answered: false, lastResult: null,
        onFinish: cfg.onFinish || null, focus: cfg.focus || []
      };
      ST.actions.startSession({ items, focusSkills: (cfg.focus || []).map((id) => ({ id })) }, { source: this.session.source });
      global.E8.app.setFocusMode(true);
      this.renderQuestion();
    },

    resume() {
      const a = st().activeSession;
      if (!a) return global.E8.app.go('training');
      const items = a.itemIds.map((id) => ({ questionId: id, question: E.getQuestion(id), reason: 'weak' })).filter((x) => x.question);
      this.session = {
        items, index: Math.min(a.index || 0, items.length - 1), results: [], startedAt: Date.now(), xp: 0,
        source: a.source, title: 'Trening', boss: null, retries: 0,
        rollupBefore: roll(), forecastBefore: E.forecast(st()).value,
        confidence: null, controller: null, answered: false, lastResult: null, onFinish: null, focus: a.focus || []
      };
      global.E8.app.setFocusMode(true);
      this.renderQuestion();
    },

    quit() {
      ST.actions.abandonSession();
      this.session = null;
      global.E8.app.setFocusMode(false);
      global.E8.app.go('home');
    },

    renderQuestion() {
      const s = this.session;
      if (!s) return;
      if (s.index >= s.items.length) return this.finish();
      const item = s.items[s.index];
      const q = item.question;
      const reason = E.REASONS[item.reason] || E.REASONS.weak;
      const pct = Math.round((s.index / s.items.length) * 100);
      const conf = st().settings.confidenceEnabled && !s.boss;
      const host = U.$('#main');
      host.innerHTML = `
        <div class="trainer fade-in">
          <div class="trainer-top">
            <button class="btn btn-ghost btn-icon" data-act="trainer-quit" aria-label="Zakończ trening">✕</button>
            <div class="bar thick" style="flex:1"><i style="width:${pct}%;background:linear-gradient(90deg,var(--brand-500),var(--mint-500))"></i></div>
            <span class="b num small">${s.index + 1}/${s.items.length}</span>
          </div>
          <div class="row wrap" style="margin-bottom:12px;gap:6px">
            <span class="chip brand">${reason.icon} ${esc(reason.pl)}</span>
            ${s.boss ? `<span class="chip bad">👹 ${esc(s.boss.pl)}</span>` : ''}
            <span class="chip">${'⭐'.repeat(Math.max(1, q.difficulty || 1))}</span>
            ${q.passageId ? '<span class="chip info">📖 Reading</span>' : ''}
            ${q.audioId ? '<span class="chip info">🎧 Listening</span>' : ''}
          </div>
          ${q.passageId ? this.passageHTML(q) : ''}
          ${q.audioId ? this.audioHTML(q) : ''}
          <div class="q-card" id="q-host">${Q.render(q)}</div>
          <div id="fb-host" style="margin-top:16px"></div>
          <div class="trainer-actions"${q.type === 'match' || q.type === 'cloze' ? ' style="position:static"' : ''}>
            ${conf ? `<div class="stack sm" id="conf-host" style="margin-bottom:12px">
              <span class="tiny muted">Jak pewnie się czujesz? (opcjonalnie)</span>
              <div class="confidence">
                <button class="conf-btn" data-act="set-conf" data-conf="0.3"><span class="e">😕</span>Zgaduję</button>
                <button class="conf-btn" data-act="set-conf" data-conf="0.65"><span class="e">🙂</span>Chyba wiem</button>
                <button class="conf-btn" data-act="set-conf" data-conf="1"><span class="e">😎</span>Jestem pewien</button>
              </div></div>` : ''}
            <button class="btn btn-primary btn-lg btn-block" id="main-action" disabled data-act="check">SPRAWDŹ</button>
            <p class="tiny muted center" style="margin-top:8px">Skróty: <span class="kbd">1</span>–<span class="kbd">4</span> wybór · <span class="kbd">Enter</span> sprawdź</p>
          </div>
        </div>`;

      const btn = U.$('#main-action');
      s.answered = false; s.confidence = null; s.lastResult = null;
      s.questionShownAt = Date.now();
      s.controller = new Q.Controller(U.$('#q-host'), q, (ready) => { btn.disabled = !ready; });
      s.controller.focusFirst();
      if (q.audioId) this.bindAudio(q);
      U.animateRings(host);
      ST.actions.updateActiveSession({ index: s.index });
      U.announce(`Pytanie ${s.index + 1} z ${s.items.length}. ${q.instruction}`);
    },

    passageHTML(q) {
      const p = E.passage(q.passageId);
      if (!p) return '';
      return `<details class="disclosure" open style="margin-bottom:12px">
        <summary>📖 ${esc(p.title)} <span class="tiny muted">(${p.words} słów)</span></summary>
        <div class="passage small" style="margin-top:10px">${Q.passageHTML(p.text)}</div></details>`;
    },
    audioHTML(q) {
      const a = E.audio(q.audioId);
      if (!a) return '';
      return `<div class="player" style="margin-bottom:12px">
        <button class="play-btn" data-act="tts-play" data-audio="${esc(a.id)}" aria-label="Odtwórz nagranie">▶</button>
        <div style="flex:1;min-width:0">
          <div class="b small">${esc(a.title)} <span class="chip info" style="margin-left:6px">${esc(a.accentLabel)}</span></div>
          <div class="wave" id="wave">${Array.from({ length: 26 }, () => '<i></i>').join('')}</div>
        </div>
        <div class="row wrap" style="gap:6px">
          <button class="btn btn-sm btn-ghost" data-act="tts-play" data-audio="${esc(a.id)}" data-rate="0.75">🐢 0.75×</button>
          <button class="btn btn-sm btn-ghost" data-act="show-transcript" data-audio="${esc(a.id)}">📄 Transkrypcja</button>
        </div>
      </div>
      <p class="tiny muted" style="margin:-6px 0 12px">🔊 Nagranie demonstracyjne (synteza mowy przeglądarki). Docelowo: nagrania lektorskie.</p>`;
    },
    bindAudio(q) { /* obsługa w app.js przez data-act */ },

    setConfidence(v) {
      const s = this.session; if (!s || s.answered) return;
      s.confidence = v;
      U.$$('.conf-btn').forEach((b) => b.classList.toggle('on', +b.getAttribute('data-conf') === v));
    },

    check() {
      const s = this.session; if (!s) return;
      if (!s.answered) {
        const item = s.items[s.index], q = item.question;
        if (!s.controller.isReady()) return;
        const result = E.checkAnswer(q, s.controller.response);
        s.controller.lock(result);
        s.answered = true; s.lastResult = result;
        const res = ST.actions.recordAttempt({
          question: q, response: s.controller.response, isCorrect: result.isCorrect, partial: result.partial,
          confidence: s.confidence, responseMs: Date.now() - s.questionShownAt,
          source: s.boss ? 'boss_battle' : s.source, sessionId: st().activeSession ? st().activeSession.id : null
        });
        s.xp += res.xp;
        s.results.push({ questionId: q.id, isCorrect: result.isCorrect, partial: result.partial, skillId: q.primarySkillId, confidence: s.confidence });

        U.$('#fb-host').innerHTML = Q.feedback(q, result);
        const confHost = U.$('#conf-host'); if (confHost) confHost.remove();
        const btn = U.$('#main-action');
        btn.disabled = false;
        btn.className = 'btn btn-lg btn-block ' + (result.isCorrect ? 'btn-success' : 'btn-primary');
        btn.textContent = s.index + 1 >= s.items.length ? 'ZOBACZ WYNIK' : 'DALEJ';
        btn.setAttribute('data-act', 'next');
        if (result.isCorrect) {
          U.announce('Poprawnie. +' + res.xp + ' XP');
        } else {
          U.announce('Niepoprawnie. ' + (q.explanation || ''));
          this.maybeQueueRetry(q);
        }
        if (res.unlocked && res.unlocked.length) {
          res.unlocked.forEach((a) => {
            U.toast({ emoji: a.emoji, title: 'Nowe osiągnięcie: ' + a.pl, text: '+' + a.xp + ' XP', kind: 'gold', duration: 5000 });
          });
          U.confetti({ count: 70 });
        }
        U.$('#fb-host').scrollIntoView({ behavior: U.reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
      } else {
        s.index++;
        this.renderQuestion();
      }
    },

    /** Po błędzie dokładamy PODOBNE (nie identyczne) zadanie jeszcze w tej sesji. */
    maybeQueueRetry(q) {
      const s = this.session;
      if (s.retries >= 3 || s.boss) return;
      const used = new Set(s.items.map((i) => i.questionId));
      const seen = E.seenMap(st());
      const alt = E.pickQuestion(q.primarySkillId, { used, seen, difficulty: Math.max(1, (q.difficulty || 2) - 1) })
        || E.pickQuestion(S.get(q.primarySkillId) && S.get(q.primarySkillId).parentId || q.primarySkillId, { used, seen, difficulty: q.difficulty || 2 });
      if (!alt) return;
      s.retries++;
      s.items.splice(Math.min(s.index + 2, s.items.length), 0, { questionId: alt.id, question: alt, reason: 'review', targetSkillId: q.primarySkillId });
      ST.actions.updateActiveSession({ itemIds: s.items.map((i) => i.questionId) });
    },

    finish() {
      const s = this.session;
      const seconds = Math.round((Date.now() - s.startedAt) / 1000);
      const total = s.results.length;
      const correct = s.results.filter((r) => r.isCorrect).length;
      const percent = total ? Math.round(100 * correct / total) : 0;

      const after = roll();
      const deltas = [];
      const seen = new Set();
      s.results.forEach((r) => {
        const topic = S.selfAndAncestors(r.skillId).find((n) => n.depth === 2) || S.get(r.skillId);
        if (!topic || seen.has(topic.id)) return;
        seen.add(topic.id);
        const b = s.rollupBefore[topic.id] ? s.rollupBefore[topic.id].value : null;
        const a = after[topic.id] ? after[topic.id].value : null;
        if (a != null && b != null && Math.abs(a - b) >= 1) deltas.push({ pl: topic.pl, from: b, to: a });
      });
      deltas.sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from));
      deltas.splice(6);

      const fin = ST.actions.finishSession({
        total, correct, percent, seconds, xp: s.xp, source: s.source,
        focus: s.focus, boss: s.boss ? s.boss.id : null
      });
      const fAfter = fin.forecast;
      const forecastDelta = (fAfter.ready && s.forecastBefore != null) ? fAfter.value - s.forecastBefore : null;

      let bossResult = null;
      if (s.boss) {
        const passed = percent >= s.boss.passPct;
        if (passed) ST.actions.recordBossWin(s.boss, percent);
        bossResult = { passed, boss: s.boss };
      }
      if (percent >= 80) U.confetti({ count: 110 });

      const firstEver = st().sessions.length === 1;
      global.E8.app.setFocusMode(true);
      U.$('#main').innerHTML = `
        <div class="trainer fade-in">
          <div class="card pad-lg center" style="background:linear-gradient(135deg,var(--brand-700),var(--violet-500));color:#fff;border:none">
            <div style="font-size:3rem">${bossResult ? (bossResult.passed ? '🏆' : '💪') : percent >= 80 ? '🎉' : '✅'}</div>
            <h1 style="margin:8px 0">${bossResult ? (bossResult.passed ? 'Boss pokonany!' : 'Prawie!') : firstEver ? 'Pierwszy krok za Tobą!' : 'Trening ukończony!'}</h1>
            <p style="color:rgba(255,255,255,.85)">${fmt.seconds(seconds)} · ${correct}/${total} poprawnych</p>
            <div class="row" style="justify-content:center;gap:26px;margin-top:20px;flex-wrap:wrap">
              ${U.ring({ value: percent, size: 132, stroke: 12, color: '#fff', track: 'rgba(255,255,255,.25)', label: 'poprawność' })}
              <div class="stack sm" style="text-align:left">
                <div><div class="stat-label" style="color:rgba(255,255,255,.75)">Zdobyte XP</div>
                  <div class="stat-value">+${s.xp}</div></div>
                <div><div class="stat-label" style="color:rgba(255,255,255,.75)">Seria</div>
                  <div class="stat-value sm">🔥 ${st().streak.current} dni</div></div>
              </div>
            </div>
            ${bossResult ? `<p class="small" style="margin-top:14px;color:rgba(255,255,255,.9)">
              ${bossResult.passed ? `Wymagane ${s.boss.passPct}% — masz ${percent}%. +${s.boss.xp} XP` : `Do pokonania bossa potrzebujesz ${s.boss.passPct}%. Spróbuj ponownie po kilku ćwiczeniach.`}</p>` : ''}
          </div>

          <div class="card pad-lg" style="margin-top:16px">
            <div class="card-title">📈 Co się zmieniło</div>
            ${deltas.length ? `<div style="margin-top:6px">${deltas.map((d) => `
              <div class="skillrow" style="cursor:default">
                <span class="skillrow-name">${esc(d.pl)}</span>
                <span class="skillrow-val">${d.from}% <span class="${d.to >= d.from ? 'up' : 'down'}">→ ${d.to}%</span></span>
                ${U.bar(d.to)}
              </div>`).join('')}</div>`
          : '<p class="small muted" style="margin-top:8px">Zmiany w opanowaniu były zbyt małe, aby je pokazać. To normalne — profil aktualizuje się stopniowo.</p>'}
            ${forecastDelta != null && forecastDelta !== 0 ? `<div class="divider"></div>
              <div class="spread"><span class="b">Prognoza E8</span>
              <span class="b">${s.forecastBefore}% <span class="${forecastDelta > 0 ? 'up' : 'down'}">→ ${fAfter.value}%</span></span></div>` : ''}
          </div>

          ${this.mistakesRecap(s)}

          <div class="stack md" style="margin-top:18px">
            <button class="btn btn-primary btn-lg btn-block" data-act="trainer-done">Zakończ i wróć na start</button>
            <button class="btn btn-ghost btn-block" data-act="extra-session">Jeszcze 5 pytań (ok. 4 min)</button>
          </div>
        </div>`;
      U.animateRings(U.$('#main'));
      this.session = null;
    },

    mistakesRecap(s) {
      const wrong = s.results.filter((r) => !r.isCorrect);
      if (!wrong.length) return `<div class="card tight" style="margin-top:16px;border-color:var(--mint-500)">
        <div class="b">🌟 Komplet poprawnych odpowiedzi w tej sesji!</div>
        <p class="small muted">Następnym razem podniesiemy poziom trudności.</p></div>`;
      return `<div class="card pad-lg" style="margin-top:16px">
        <div class="card-title">📕 Do zeszytu błędów trafiło: ${wrong.length}</div>
        <div class="stack sm" style="margin-top:8px">
          ${wrong.slice(0, 4).map((w) => {
            const qq = E.getQuestion(w.questionId);
            return `<div class="small"><b>${esc(S.label(qq.primarySkillId))}</b> — <span class="muted">${esc((qq.solution || '').slice(0, 70))}</span></div>`;
          }).join('')}
        </div>
        <button class="btn btn-ghost btn-block" style="margin-top:14px" data-act="go" data-route="mistakes">Otwórz zeszyt błędów</button></div>`;
    }
  };
  global.E8.trainer = trainer;

  /* ------------------------- training landing view ---------------------- */
  views.training = {
    title: 'Trening',
    render() {
      const s = ST.enrich();
      const plan = E.buildSession(s, { minutes: s.profile.dailyMinutes });
      const counts = {};
      plan.items.forEach((i) => { counts[i.reason] = (counts[i.reason] || 0) + 1; });
      const dayNo = Object.keys(s.stats.days).length + 1;
      return `
      <div class="page-head"><div>
        <h1>⚡ Smart Training</h1>
        <p class="sub">Dzień ${dayNo} · Dziś skupimy się na tym, co może dać Ci najwięcej dodatkowych punktów.</p>
      </div></div>
      <div class="grid g-hero">
        <div class="card pad-lg">
          <div class="card-title">🎯 Plan sesji (${plan.items.length} zadań · ok. ${plan.minutes} min)</div>
          <div class="stack sm" style="margin-top:14px">
            ${Object.keys(counts).map((k) => {
              const r = E.REASONS[k];
              return `<div class="spread"><span>${r.icon} ${esc(r.pl)}</span><span class="chip">${counts[k]} ×</span></div>`;
            }).join('')}
          </div>
          <div class="divider"></div>
          <div class="card-title">Na czym się skupiamy</div>
          <div class="stack sm" style="margin-top:10px">
            ${plan.focusSkills.map((f) => U.skillRow({ id: f.id, pl: f.pl, value: f.mastery })).join('') || '<p class="small muted">Zestaw mieszany — budujemy Twój profil.</p>'}
          </div>
          <button class="btn btn-primary btn-lg btn-block" style="margin-top:18px" data-act="start-training">▶ START</button>
        </div>
        <div class="stack md">
          <div class="card">
            <div class="card-title">🔁 Zaplanowane powtórki</div>
            ${this.dueList(s)}
          </div>
          <div class="card">
            <div class="card-title">⚙️ Ustawienia sesji</div>
            <div class="stack sm" style="margin-top:10px">
              <label class="field"><span>Długość dziennego treningu</span>
                <select class="input-line" data-act="set-minutes">
                  ${[5, 10, 12, 15, 20].map((m) => `<option value="${m}" ${s.profile.dailyMinutes === m ? 'selected' : ''}>${m} minut</option>`).join('')}
                </select></label>
              <label class="row" style="gap:10px;cursor:pointer">
                <input type="checkbox" data-act="toggle-confidence" ${s.settings.confidenceEnabled ? 'checked' : ''} style="width:20px;height:20px">
                <span class="small">Pytaj o pewność odpowiedzi (😕 🙂 😎)</span></label>
            </div>
          </div>
        </div>
      </div>`;
    },
    dueList(s) {
      const prio = E.priorityList(s, {}).filter((p) => p.due && p.attempts > 0).slice(0, 6);
      if (!prio.length) return '<p class="small muted" style="margin-top:8px">Brak zaległych powtórek. Świetnie!</p>';
      return `<div style="margin-top:6px">${prio.map((p) => `
        <div class="skillrow" style="cursor:default">
          <span class="skillrow-name">${esc(S.label(p.skillId))}</span>
          <span class="skillrow-val tiny ${p.overdue > 2 ? 'down' : 'muted'}">${p.overdue >= 1 ? Math.round(p.overdue) + ' dni po terminie' : 'dziś'}</span>
          ${U.bar(p.mastery)}
        </div>`).join('')}</div>`;
    }
  };

  /* ===================================================================== *
   *  SKILLS MAP
   * ===================================================================== */
  views.skills = {
    title: 'Umiejętności',
    render(ctx) {
      if (ctx && ctx.param) return this.detail(ctx.param);
      const r = roll();
      const areaCards = S.areas.map((a) => {
        const v = r[a.id] ? r[a.id].value : null;
        const n = r[a.id] ? r[a.id].n : 0;
        return `<button class="card hover" data-act="go" data-route="skills/${esc(a.id)}" style="text-align:center;display:grid;justify-items:center;gap:8px">
          ${U.ring({ value: v, size: 108, stroke: 10 })}
          <div><div class="b">${a.icon} ${esc(a.pl)}</div>
          <div class="tiny muted">${n ? Math.round(n) + ' odpowiedzi' : 'brak danych'}</div></div>
        </button>`;
      }).join('');

      const topics = S.all.filter((n) => n.depth === 2 && r[n.id] && r[n.id].value != null)
        .map((n) => ({ id: n.id, pl: n.pl, value: r[n.id].value }))
        .sort((a, b) => a.value - b.value);

      return `
      <div class="page-head"><div>
        <h1>🧠 Mapa umiejętności</h1>
        <p class="sub">Każdy kafelek to osobny element wiedzy. Kliknij, aby zobaczyć szczegóły i przećwiczyć.</p>
      </div></div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr));margin-bottom:22px">${areaCards}</div>
      ${U.sectionTitle('Heatmapa — od najsłabszych', '<span class="chip">🔴 &lt;40 · 🟠 &lt;60 · 🟡 &lt;75 · 🟢 &lt;90 · 🔵 90+</span>')}
      ${topics.length ? U.heatTiles(topics.slice(0, 24)) : U.emptyState('🗺️', 'Mapa się buduje', 'Po pierwszych treningach pojawi się tu Twoja heatmapa.')}
      <div style="margin-top:24px">${U.sectionTitle('Pełne drzewo wiedzy')}</div>
      <div class="stack md">${S.areas.map((a) => this.areaTree(a, r)).join('')}</div>`;
    },

    areaTree(area, r) {
      const v = r[area.id] ? r[area.id].value : null;
      const groups = S.children(area.id);
      return `<details class="card" ${area.id === 'grammar' ? 'open' : ''}>
        <summary style="cursor:pointer;list-style:none">
          <div class="spread"><span class="b">${area.icon} ${esc(area.pl)}</span>
          <span class="row" style="gap:10px">${U.masteryBadge(v)}<span class="muted">▾</span></span></div>
        </summary>
        <div style="margin-top:14px">
          ${groups.map((g) => {
            const gv = r[g.id] ? r[g.id].value : null;
            const kids = S.children(g.id);
            if (!kids.length) return U.skillRow({ id: g.id, pl: g.pl, value: gv });
            return `<div style="margin-bottom:14px">
              <div class="spread" style="margin:10px 0 4px"><span class="b small">${esc(g.pl)}</span>${U.masteryBadge(gv)}</div>
              <div style="padding-left:6px;border-left:2px solid var(--border)">
                ${kids.map((k) => U.skillRow({ id: k.id, pl: k.pl, value: r[k.id] ? r[k.id].value : null })).join('')}
              </div></div>`;
          }).join('')}
        </div></details>`;
    },

    detail(skillId) {
      const node = S.get(skillId);
      if (!node) return U.emptyState('🤷', 'Nie znam takiej umiejętności', 'Wróć do mapy umiejętności.');
      const r = roll();
      const v = r[skillId] ? r[skillId].value : null;
      const rec = st().records[skillId];
      const conf = E.dataConfidence(rec);
      const kids = S.children(skillId);
      const lvl = E.masteryLevel(v);
      const theory = Q.theoryFor(skillId);
      const scope = S.scopeOf(skillId);
      const scopeLabel = S.SCOPE_LABELS[scope];
      const qCount = E.questionsForSkill(skillId, { anyScope: true }).length;
      const attempts = st().attempts.filter((a) => S.selfAndAncestors(a.primarySkillId).some((n) => n.id === skillId)).slice(-12).reverse();
      const mistakes = st().mistakes.filter((m) => S.selfAndAncestors(m.skillId).some((n) => n.id === skillId)).slice(0, 4);
      const srs = rec && rec.srs && rec.srs.nextReviewAt ? rec.srs : null;

      return `
      <div class="page-head">
        <div>
          <button class="btn btn-sm btn-ghost" data-act="go" data-route="skills" style="margin-bottom:10px">← Mapa umiejętności</button>
          <h1>${node.icon ? node.icon + ' ' : ''}${esc(node.pl)}</h1>
          <p class="sub">${esc(S.path(skillId))}</p>
        </div>
        ${qCount ? `<button class="btn ${scope === 'core' ? 'btn-primary' : 'btn-ghost'}" data-act="practice-skill" data-skill="${esc(skillId)}">
          ${scope === 'core' ? 'Ćwicz teraz' : 'Przećwicz mimo to'}</button>` : ''}
      </div>

      ${scopeLabel ? `<div class="card tight" style="margin-bottom:16px;border-color:var(--${scope === 'out' ? 'rose' : 'amber'}-500)">
        <div class="spread wrap">
          <div><div class="b">${scope === 'out' ? '🚫' : '⚠️'} ${esc(scopeLabel.pl)}</div>
            <div class="small muted" style="max-width:60ch">${esc(scopeLabel.tip)}</div></div>
          <button class="btn btn-sm btn-ghost" data-act="go" data-route="scope">Co jest na egzaminie?</button>
        </div></div>` : ''}

      <div class="grid g-hero" style="margin-bottom:16px">
        <div class="card pad-lg">
          <div class="row wrap" style="gap:24px">
            ${U.ring({ value: v, size: 140, stroke: 13, label: 'opanowanie' })}
            <div class="stack sm" style="flex:1;min-width:180px">
              <div><span class="chip" style="background:${lvl.color};color:#fff">${lvl.emoji} ${lvl.pl}</span></div>
              <div class="small dim">${conf.id === 'low' && v != null ? `<b>Wstępnie:</b> ${v}% — ${esc(conf.note)} (${Math.round(conf.n)} odpowiedzi).` : v == null ? 'Nie mamy jeszcze danych o tej umiejętności.' : `Pewność pomiaru: <b>${conf.pl}</b> (${Math.round(conf.n)} odpowiedzi).`}</div>
              ${rec ? `<div class="tiny muted">Ostatnio ćwiczone: ${fmt.ago(rec.lastAt)}${srs ? ` · następna powtórka: ${fmt.date(srs.nextReviewAt)}` : ''}</div>` : ''}
              ${rec && rec.misconceptions ? `<div class="chip bad">⚠️ ${rec.misconceptions} × pewna, ale błędna odpowiedź</div>` : ''}
              ${node.examWeight ? `<div class="tiny muted">Waga egzaminacyjna (konfigurowalna): ${node.examWeight.toFixed(2)}</div>` : ''}
            </div>
          </div>
          ${kids.length ? `<div class="divider"></div>
            <div class="card-title">Rozbicie na elementy</div>
            <p class="tiny muted">To tutaj widać, co dokładnie sprawia trudność.</p>
            <div style="margin-top:8px">${kids.map((k) => U.skillRow({ id: k.id, pl: k.pl, value: r[k.id] ? r[k.id].value : null })).join('')}</div>` : ''}
        </div>
        <div class="stack md">
          <div class="card">
            <div class="card-title">📘 Mini-teoria</div>
            <div style="margin-top:10px">${Q.theoryHTML(theory)}</div>
          </div>
          ${mistakes.length ? `<div class="card">
            <div class="card-title">📕 Twoje błędy w tym obszarze</div>
            <div class="stack sm" style="margin-top:10px">
              ${mistakes.map((m) => `<div class="small"><span class="bad-line" style="color:var(--rose-500)">${esc(m.yourAnswer)}</span><br>
                <span class="good-line">${esc(m.correctAnswer)}</span></div>`).join('')}
            </div></div>` : ''}
        </div>
      </div>

      ${attempts.length ? `<div class="card">
        <div class="card-title">Ostatnie odpowiedzi</div>
        <div class="row wrap" style="gap:6px;margin-top:10px">
          ${attempts.map((a) => `<span class="chip ${a.isCorrect ? 'good' : 'bad'}" title="${esc(fmt.dateLong(a.at))}">${a.isCorrect ? '✓' : '✕'}</span>`).join('')}
        </div></div>` : ''}`;
    }
  };

  /* ===================================================================== *
   *  ERROR NOTEBOOK
   * ===================================================================== */
  views.mistakes = {
    title: 'Moje błędy',
    filter: 'all',
    render() {
      const s = st();
      const all = s.mistakes;
      const f = this.filter;
      const list = all.filter((m) => f === 'all' || m.status === f);
      const counts = {
        all: all.length,
        todo: all.filter((m) => m.status === 'todo').length,
        progress: all.filter((m) => m.status === 'progress').length,
        mastered: all.filter((m) => m.status === 'mastered').length
      };
      return `
      <div class="page-head"><div>
        <h1>📕 Moje błędy</h1>
        <p class="sub">Każdy błąd wraca do Ciebie w zaplanowanym momencie — dopóki nie zostanie opanowany.</p>
      </div>
      ${all.length ? `<button class="btn btn-primary" data-act="practice-mistakes">Przećwicz moje błędy</button>` : ''}</div>

      <div class="pill-tabs" style="margin-bottom:18px">
        ${[['all', 'Wszystkie'], ['todo', 'Do powtórki'], ['progress', 'W trakcie'], ['mastered', 'Opanowane']].map(([id, label]) =>
        `<button data-act="mistakes-filter" data-filter="${id}" class="${f === id ? 'active' : ''}">${label} (${counts[id]})</button>`).join('')}
      </div>

      ${list.length ? `<div class="grid g2">${list.map((m) => this.card(m)).join('')}</div>`
      : U.emptyState('🎉', 'Pusto tutaj', f === 'all' ? 'Nie masz jeszcze zapisanych błędów. Zrób trening — a jeśli coś pójdzie nie tak, zapiszemy to tutaj.' : 'Brak błędów w tej kategorii.')}`;
    },
    card(m) {
      const q = E.getQuestion(m.questionId);
      const statusChip = m.status === 'mastered' ? '<span class="chip good">✓ Opanowane</span>'
        : m.status === 'progress' ? '<span class="chip warn">↻ W trakcie</span>' : '<span class="chip bad">● Do powtórki</span>';
      return `<div class="mistake-card">
        <div class="spread" style="margin-bottom:10px">
          <span class="chip brand">${esc(S.label(m.skillId))}</span>
          ${statusChip}
        </div>
        ${q ? `<p class="tiny muted">${esc(q.prompt || q.instruction)}</p>` : ''}
        <div class="stack sm" style="margin:10px 0">
          <div class="small">❌ <span class="bad-line">${esc(m.yourAnswer)}</span></div>
          <div class="small">✅ <span class="good-line">${esc(m.correctAnswer)}</span></div>
        </div>
        <div class="small dim" style="border-top:1px dashed var(--border);padding-top:10px">${esc(m.explanation || '')}</div>
        <div class="spread" style="margin-top:12px">
          <span class="tiny muted">${fmt.ago(m.at)} · powtórki: ${m.reviews}${m.confident ? ' · ⚠️ byłeś pewien' : ''}</span>
          <div class="row" style="gap:6px">
            <button class="btn btn-sm btn-ghost" data-act="practice-skill" data-skill="${esc(m.skillId)}">Ćwicz</button>
            ${m.status !== 'mastered' ? `<button class="btn btn-sm btn-ghost" data-act="mistake-mastered" data-id="${esc(m.id)}" title="Oznacz jako opanowane">✓</button>` : ''}
          </div>
        </div></div>`;
    }
  };

  /* ===================================================================== *
   *  PROGRESS
   * ===================================================================== */
  views.progress = {
    title: 'Postępy',
    range: 30,
    render() {
      const s = ST.enrich();
      const f = E.forecast(s);
      const trend = E.forecastTrend(s, this.range);
      const proj = E.projection(s, { daysToExam: ST.derived.daysToExam() });
      const days = this.range === 0 ? 365 : this.range;
      const acc = ST.derived.accuracy(days);
      const minutes = ST.derived.minutesLast(days);
      const active = ST.derived.activeDaysLast(days);
      const loss = ST.derived.lossAnalysis(30);
      const r = roll();

      // punkty do wykresu prognozy
      const fh = (s.forecastHistory || []).slice(-30);
      const points = fh.map((h) => ({ x: h.at, y: h.value, label: fmt.date(h.at) }));
      // słupki: poprawność tygodniami
      const weeks = [];
      for (let w = 3; w >= 0; w--) {
        let a = 0, c = 0;
        for (let d = 0; d < 7; d++) {
          const k = E.util.dayKey(new Date(Date.now() - (w * 7 + d) * E.util.DAY));
          const rec = s.stats.days[k];
          if (rec) { a += rec.answers; c += rec.correct; }
        }
        weeks.push({ label: w === 0 ? 'ten tydz.' : w + ' tyg. temu', short: w === 0 ? 'teraz' : '-' + w + 'tyg', value: a ? Math.round(100 * c / a) : 0, color: 'var(--brand-500)' });
      }

      return `
      <div class="page-head"><div>
        <h1>📊 Postępy</h1>
        <p class="sub">Twoja historia nauki i prognoza wyniku.</p>
      </div>
      <div class="pill-tabs">
        ${[[7, '7 dni'], [30, '30 dni'], [90, '90 dni'], [0, 'całość']].map(([v, l]) =>
        `<button data-act="progress-range" data-range="${v}" class="${this.range === v ? 'active' : ''}">${l}</button>`).join('')}
      </div></div>

      <div class="grid g4" style="margin-bottom:16px">
        ${U.statCard({ emoji: '🎯', label: 'Prognoza E8', value: f.ready ? f.value + '%' : '—', sub: f.ready ? `zakres ${f.low}–${f.high}%` : 'za mało danych' })}
        ${U.statCard({ emoji: '✅', label: 'Poprawność', value: acc == null ? '—' : acc + '%', sub: 'ostatnie ' + fmt.days(days) })}
        ${U.statCard({ emoji: '⏱️', label: 'Czas nauki', value: fmt.minutes(minutes), sub: active + ' dni aktywnych' })}
        ${U.statCard({ emoji: '📝', label: 'Rozwiązane zadania', value: s.stats.totalAnswers, sub: s.stats.totalCorrect + ' poprawnych' })}
      </div>

      <div class="grid g2" style="margin-bottom:16px">
        <div class="card pad-lg">
          <div class="spread"><div class="card-title">Prognoza w czasie</div>
            ${trend ? `<span class="chip ${trend.delta >= 0 ? 'good' : 'bad'}">${trend.delta >= 0 ? '▲' : '▼'} ${fmt.pp(trend.delta)}</span>` : ''}</div>
          <div style="margin-top:12px">${points.length >= 2 ? U.lineChart({ points, color: 'var(--brand-500)', aria: 'Prognoza wyniku E8 w czasie' }) : U.emptyState('📈', 'Za mało danych', 'Wykres pojawi się po kilku sesjach.')}</div>
        </div>
        <div class="card pad-lg">
          <div class="card-title">Poprawność tydzień po tygodniu</div>
          <div style="margin-top:12px">${U.barChart({ bars: weeks, unit: '%', max: 100, aria: 'Poprawność w kolejnych tygodniach' })}</div>
        </div>
      </div>

      ${proj ? `<div class="card pad-lg" style="margin-bottom:16px">
        <div class="card-title">🔮 Ile jeszcze mogę poprawić?</div>
        <p class="tiny muted">Szacunek na podstawie Twojego tempa nauki i ${fmt.days(proj.daysLeft)} do egzaminu. To model orientacyjny, nie obietnica wyniku.</p>
        <div class="grid g3" style="margin-top:14px">
          <div class="card tight center"><div class="stat-label">Teraz</div><div class="stat-value">${proj.now}%</div></div>
          <div class="card tight center"><div class="stat-label">Przy obecnym tempie</div><div class="stat-value" style="color:var(--amber-600)">${proj.currentPace}%</div></div>
          <div class="card tight center" style="border-color:var(--mint-500)"><div class="stat-label">Przy 15 min dziennie</div><div class="stat-value" style="color:var(--mint-600)">${proj.with15}%</div></div>
        </div></div>` : ''}

      <div class="grid g2" style="margin-bottom:16px">
        <div class="card pad-lg">
          <div class="card-title">🔍 Dlaczego tracę punkty?</div>
          ${loss.list.length ? `<p class="small dim" style="margin:6px 0 14px">
            W ostatnich ${fmt.days(loss.days)} najwięcej potencjalnych punktów tracisz na tych obszarach:</p>
            <div class="stack sm">${loss.list.slice(0, 6).map((l, i) => `
              <div class="spread">
                <span class="small"><b>${i + 1}.</b> ${esc(l.pl)}</span>
                <span class="row" style="gap:8px"><span class="chip bad">${l.count} ×</span>
                <button class="btn btn-sm btn-ghost" data-act="practice-skill" data-skill="${esc(l.skillId)}">Ćwicz</button></span>
              </div>${U.bar(Math.min(100, l.points / Math.max(1, loss.list[0].points) * 100), { color: 'var(--rose-500)', cls: 'thin' })}`).join('')}</div>`
          : U.emptyState('🔍', 'Brak danych o błędach', 'Świetnie — albo po prostu za wcześnie. Zrób kilka treningów.')}
        </div>
        <div class="card pad-lg">
          <div class="card-title">🗓️ Kalendarz aktywności</div>
          <div style="margin-top:14px">${U.activityCalendar(s.stats.days, 91)}</div>
          <div class="divider"></div>
          <div class="spread"><span class="small">Cel tygodniowy</span>
            <span class="b">${ST.derived.activeDaysThisWeek(s)} / ${s.profile.weeklyGoalDays} dni</span></div>
          ${U.bar(Math.min(100, ST.derived.activeDaysThisWeek(s) / s.profile.weeklyGoalDays * 100), { color: 'var(--mint-500)' })}
        </div>
      </div>

      <div class="card pad-lg">
        <div class="card-title">Opanowanie według obszarów egzaminu</div>
        <div style="margin-top:10px">
          ${CFG.EXAM_CONFIG.sections.map((sec) => {
            const val = r[sec.skillRoot] ? r[sec.skillRoot].value : null;
            return U.skillRow({ id: sec.skillRoot, pl: sec.pl, value: val });
          }).join('')}
        </div>
        ${U.disclaimer('Podział sekcji i ich wagi pochodzą z konfiguracji egzaminu (examYear ' + CFG.EXAM_CONFIG.examYear + ', wymaga weryfikacji z oficjalną dokumentacją).')}
      </div>`;
    }
  };

  /* ===================================================================== *
   *  ACHIEVEMENTS / GAMIFICATION
   * ===================================================================== */
  views.achievements = {
    title: 'Osiągnięcia',
    render() {
      const s = st();
      const lvl = E.levelFor(s.xp);
      const r = roll();
      const unlocked = CFG.ACHIEVEMENTS.filter((a) => s.achievements[a.id]);
      const locked = CFG.ACHIEVEMENTS.filter((a) => !s.achievements[a.id]);
      const m = s.missions || {};

      return `
      <div class="page-head"><div>
        <h1>🏆 Osiągnięcia</h1>
        <p class="sub">${unlocked.length} z ${CFG.ACHIEVEMENTS.length} odznak · poziom ${esc(lvl.level.pl)}</p>
      </div></div>

      <div class="card pad-lg" style="background:linear-gradient(120deg,var(--brand-700),var(--violet-500));color:#fff;border:none;margin-bottom:18px">
        <div class="spread wrap">
          <div><div class="stat-label" style="color:rgba(255,255,255,.8)">Poziom ${lvl.index}</div>
            <div style="font-size:2rem;font-weight:850">${lvl.level.emoji} ${esc(lvl.level.pl)}</div></div>
          <div style="text-align:right"><div class="stat-label" style="color:rgba(255,255,255,.8)">XP</div>
            <div style="font-size:2rem;font-weight:850">${s.xp.toLocaleString('pl-PL')}</div></div>
        </div>
        <div class="levelbar" style="margin-top:14px"><i style="width:${Math.round(lvl.progress * 100)}%"></i></div>
        <p class="tiny" style="margin-top:8px;color:rgba(255,255,255,.8)">
          ${lvl.next ? `Jeszcze ${lvl.toNext} XP do poziomu ${esc(lvl.next.pl)} ${lvl.next.emoji}` : 'Najwyższy poziom — mistrzostwo!'}</p>
      </div>

      ${CFG.FEATURES.missions ? `<div class="grid g3" style="margin-bottom:18px">
        ${m.daily ? this.missionCard('🎯 Misja dnia', m.daily.pl, m.daily.progress, m.daily.target, m.daily.xp) : ''}
        ${m.weekly ? this.missionCard('🔥 Misja tygodnia', m.weekly.pl, m.weekly.progress, m.weekly.target, m.weekly.xp) : ''}
        ${m.skill ? this.missionCard('🧠 Misja umiejętności', m.skill.pl, Math.max(0, (m.skill.progress || 0) - (m.skill.baseline || 0)), 5, m.skill.xp, ' p.p.') : ''}
      </div>` : ''}

      ${CFG.FEATURES.bossBattles ? `${U.sectionTitle('👹 Boss Battles')}
      <div class="grid g2" style="margin-bottom:22px">
        ${CFG.BOSSES.map((b) => {
        const mastery = r[b.skillId] ? r[b.skillId].value : null;
        const won = s.bossWins.some((w) => w.bossId === b.id);
        const unlockedB = mastery != null && mastery >= b.unlockMastery;
        return `<div class="card pad-lg boss ${unlockedB ? '' : 'locked'}">
            <div class="spread"><div>
              <div style="font-size:1.9rem">${b.emoji}</div>
              <div class="b" style="font-size:1.1rem;margin-top:4px">${esc(b.pl)}</div>
              <div class="tiny" style="opacity:.85">${b.questions} pytań · próg ${b.passPct}%</div>
            </div>${won ? '<span class="chip good">🏆 Pokonany</span>' : ''}</div>
            <div style="margin-top:14px">
              ${unlockedB ? `<div class="hp"><i style="width:${mastery}%"></i></div>
                <div class="tiny" style="margin-top:6px;opacity:.85">Twoje opanowanie: ${mastery}%</div>
                <button class="btn btn-block" style="margin-top:12px;background:#fff;color:#4c1d95" data-act="boss-start" data-boss="${esc(b.id)}">${won ? 'Zagraj ponownie' : 'Wyzwij bossa'}</button>`
            : `<p class="small muted">Odblokujesz przy opanowaniu ${b.unlockMastery}% w obszarze „${esc(S.label(b.skillId))}”${mastery != null ? ` (masz ${mastery}%)` : ''}.</p>
                 <button class="btn btn-ghost btn-block" style="margin-top:12px" data-act="practice-skill" data-skill="${esc(b.skillId)}">Ćwicz, aby odblokować</button>`}
            </div></div>`;
      }).join('')}
      </div>` : ''}

      ${U.sectionTitle('Odznaki')}
      <div class="grid g3">
        ${unlocked.map((a) => `<div class="ach unlocked"><div class="emoji">${a.emoji}</div>
          <div><div class="b small">${esc(a.pl)}</div><div class="tiny muted">${esc(a.desc)}</div>
          <div class="tiny" style="color:var(--mint-600)">Zdobyte ${fmt.ago(s.achievements[a.id].unlockedAt)}</div></div></div>`).join('')}
        ${locked.map((a) => {
        const cur = ST.derived.metricValue(a.metric);
        return `<div class="ach locked"><div class="emoji">${a.emoji}</div>
          <div style="flex:1"><div class="b small">${esc(a.pl)}</div><div class="tiny muted">${esc(a.desc)}</div>
          ${U.bar(Math.min(100, cur / a.target * 100), { cls: 'thin', color: 'var(--text-3)' })}
          <div class="tiny muted">${Math.min(cur, a.target)} / ${a.target}</div></div></div>`;
      }).join('')}
      </div>`;
    },
    missionCard(title, text, progress, target, xp, unit) {
      const pct = Math.min(100, Math.round((progress / target) * 100));
      const done = progress >= target;
      return `<div class="card ${done ? '' : ''}" style="${done ? 'border-color:var(--mint-500)' : ''}">
        <div class="spread"><span class="stat-label">${title}</span>${done ? '<span class="chip good">✓ +' + xp + ' XP</span>' : `<span class="chip">${xp} XP</span>`}</div>
        <div class="b" style="margin:8px 0 10px">${esc(text)}</div>
        ${U.bar(pct, { color: done ? 'var(--mint-500)' : 'var(--brand-500)' })}
        <div class="tiny muted" style="margin-top:6px">${Math.round(progress)}${unit || ''} / ${target}${unit || ''}</div></div>`;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
