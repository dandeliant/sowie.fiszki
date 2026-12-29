/* =========================================================================
   E8 English — Exam simulator, Writing Lab, Listening Lab, Reading Lab
   ========================================================================= */
(function (global) {
  'use strict';
  const U = global.E8.ui, E = global.E8.engine, S = global.E8.skills, ST = global.E8.store;
  const CFG = global.E8.config, C = global.E8.content, Q = global.E8.q;
  const esc = U.esc, fmt = U.fmt;
  const views = global.E8.views;
  const st = () => ST.state;

  /* ===================================================================== *
   *  TTS (DEMO AUDIO) — wyraźnie oddzielone od docelowych nagrań
   * ===================================================================== */
  const tts = {
    rate: 1, playing: false, run: 0, current: null,
    supported() { return 'speechSynthesis' in window; },
    // `run` unieważnia przerwane nagranie: cancel() w części przeglądarek też wywołuje onend
    stop() { this.run++; if (this.supported()) window.speechSynthesis.cancel(); this.playing = false; this.paintWave(false); },
    paintWave(on) { const w = U.$('#wave'); if (w) w.classList.toggle('on', !!on); },
    pickVoice(lang, hint) {
      const voices = window.speechSynthesis.getVoices() || [];
      const byLang = voices.filter((v) => v.lang && v.lang.replace('_', '-').toLowerCase().indexOf(lang.toLowerCase()) === 0);
      if (!byLang.length) return voices.find((v) => /en/i.test(v.lang)) || null;
      if (hint === 'female') return byLang.find((v) => /female|zira|hazel|susan|sonia|kate|serena|martha|samantha|libby|aria|jenny/i.test(v.name)) || byLang[0];
      if (hint === 'male') return byLang.find((v) => /\bmale\b|david|daniel|george|guy|ryan|arthur|thomas|oliver/i.test(v.name)) || byLang[byLang.length - 1];
      return byLang[0];
    },
    /**
     * Dzieli skrypt na krótkie wypowiedzi: Chrome urywa jedną długą po ok. 15 s.
     * „Speaker 1” zapowiadamy na głos — bez tego w dobieraniu nie wiadomo, kto mówi.
     */
    chunks(script) {
      const people = [];
      const out = [];
      script.forEach((line) => {
        if (people.indexOf(line.spk) < 0) people.push(line.spk);
        const who = people.indexOf(line.spk);
        if (/^Speaker \d+$/.test(line.spk || '')) out.push({ who, text: line.spk + '.' });
        let buf = '';
        (line.text.match(/[^.!?]+[.!?]+["'”’]*\s*|[^.!?]+$/g) || [line.text]).forEach((s) => {
          if (buf && (buf + s).length > 170) { out.push({ who, text: buf.trim() }); buf = ''; }
          buf += s;
        });
        if (buf.trim()) out.push({ who, text: buf.trim() });
      });
      return out;
    },
    play(audioId, opts) {
      if (!this.supported()) { U.toast({ emoji: '🔇', title: 'Twoja przeglądarka nie obsługuje syntezy mowy', text: 'Włącz transkrypcję, aby wykonać zadanie.' }); return; }
      const a = E.audio(audioId);
      if (!a) return;
      this.stop();
      const o = opts || {};
      const lines = this.chunks(a.script);
      const other = a.voiceHint === 'female' ? 'male' : 'female';
      const voices = [this.pickVoice(a.accent, a.voiceHint), this.pickVoice(a.accent, other)];
      const run = this.run;
      this.playing = true; this.paintWave(true);
      let i = 0;
      const next = () => {
        if (run !== this.run) return;                        // w międzyczasie zatrzymano albo włączono inne
        if (i >= lines.length) { this.playing = false; this.paintWave(false); if (o.onend) o.onend(); return; }
        const line = lines[i++];
        const utt = new SpeechSynthesisUtterance(line.text);
        utt.lang = a.accent;
        utt.rate = (o.rate || this.rate) * (a.speed || 1);
        const second = line.who % 2 === 1;                   // osoby na zmianę: głos z voiceHint i drugi
        const v = voices[second ? 1 : 0];
        if (v) utt.voice = v;
        if (second && voices[0] === voices[1]) utt.pitch = other === 'male' ? 0.75 : 1.25;   // jeden głos w systemie
        utt.onend = next;
        utt.onerror = () => { if (run === this.run) { this.playing = false; this.paintWave(false); } };
        this.current = utt;                                  // bez tej referencji Chrome potrafi zgubić onend
        window.speechSynthesis.speak(utt);
      };
      next();
    }
  };
  global.E8.tts = tts;
  if ('speechSynthesis' in window) window.speechSynthesis.getVoices();

  /* ===================================================================== *
   *  EXAM — menu
   * ===================================================================== */
  views.exam = {
    title: 'Egzamin',
    render() {
      const s = st();
      const attempts = s.examAttempts || [];
      const last = attempts[0];
      const cfg = CFG.EXAM_CONFIG;
      return `
      <div class="page-head"><div>
        <h1>📝 Egzamin próbny</h1>
        <p class="sub">Zadania w formacie egzaminu ósmoklasisty. W trybie egzaminacyjnym nie zobaczysz podpowiedzi ani poprawności — dokładnie jak na prawdziwym egzaminie.</p>
      </div></div>

      <div class="grid g4" style="margin-bottom:20px">
        ${cfg.quickFormats.map((f) => `
          <button class="card hover" data-act="exam-start" data-format="${esc(f.id)}" style="text-align:left">
            <div style="font-size:1.6rem">${f.id === 'full' ? '🔴' : f.id === 'training' ? '🟠' : f.id === 'mini' ? '🟡' : '🟢'}</div>
            <div class="b" style="margin-top:8px">${esc(f.pl)}</div>
            <div class="tiny muted">${f.minutes} min · ok. ${f.count} zadań</div>
            ${f.id === 'full' ? '<div class="chip bad" style="margin-top:10px">pełna symulacja</div>' : ''}
          </button>`).join('')}
      </div>

      ${cfg.blueprint ? `<div class="card pad-lg" style="margin-bottom:18px">
        <div class="spread wrap"><div class="card-title" style="margin:0">Układ pełnej symulacji — ${cfg.blueprint.length} zadań</div>
          <span class="chip info">odwzorowanie formatu arkusza</span></div>
        <p class="tiny muted" style="margin-top:6px">Pełna symulacja buduje arkusz zadanie po zadaniu, w tej samej kolejności i z tymi samymi typami zadań co na egzaminie.</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(215px,1fr));margin-top:14px">
          ${cfg.blueprint.map((t) => {
        const sec = cfg.sections.find((x) => x.id === t.section) || { pl: t.section };
        const icon = t.section === 'listening' ? '🎧' : t.section === 'reading' ? '📖' : t.section === 'functions' ? '💬' : t.section === 'writing' ? '✍️' : '🧩';
        return `<div class="card tight">
              <div class="spread"><span class="chip">ZAD. ${t.no}</span><span class="chip brand">${t.points} pkt</span></div>
              <div class="b small" style="margin:8px 0 2px">${icon} ${esc(t.pl)}</div>
              <div class="tiny muted">${esc(sec.pl)}</div>
            </div>`;
      }).join('')}
        </div>
      </div>` : ''}

      <div class="grid g2">
        <div class="card pad-lg">
          <div class="card-title">Struktura arkusza (konfiguracja ${cfg.examYear})</div>
          <div class="table-wrap" style="margin-top:12px">
            <table class="tbl"><thead><tr><th>Sekcja</th><th>Punkty*</th><th>Waga</th></tr></thead>
            <tbody>${cfg.sections.map((sec) => `<tr><td>${esc(sec.pl)}</td><td class="num">${sec.points}</td><td class="num">${Math.round(sec.weight * 100)}%</td></tr>`).join('')}
            <tr><td class="b">Razem</td><td class="b num">${cfg.maxPoints}</td><td class="b num">${cfg.durationMinutes} min</td></tr></tbody></table>
          </div>
          <div class="row wrap" style="gap:8px;margin-top:12px">
            <span class="chip info">${esc(cfg.cefr)}</span>
            <span class="chip">${cfg.closedPoints} pkt zadania zamknięte</span>
            <span class="chip">${cfg.openPoints} pkt zadania otwarte</span>
            <button class="btn btn-sm btn-ghost" data-act="go" data-route="scope">📋 Pełny zakres materiału</button>
          </div>
          ${U.disclaimer('*Punktacja, czas i podział sekcji pochodzą z konfiguracji aplikacji (needsOfficialVerification). Przed wdrożeniem potwierdź je w aktualnym informatorze o egzaminie.')}
        </div>
        <div class="card pad-lg">
          <div class="card-title">Twoje symulacje</div>
          ${attempts.length ? `<div class="stack sm" style="margin-top:12px">
              ${attempts.slice(0, 6).map((a) => `<div class="spread">
                <span class="small">${fmt.dateLong(a.finishedAt || a.at)} · <span class="muted">${esc((cfg.quickFormats.find((f) => f.id === a.formatId) || {}).pl || a.formatId)}</span></span>
                <span class="row" style="gap:8px">${U.masteryBadge(a.percent)}<span class="tiny muted">${a.points}/${a.maxPoints} pkt</span></span></div>`).join('')}
            </div>
            ${last ? `<div class="divider"></div><p class="small dim">Ostatni wynik: <b>${last.percent}%</b>. ${last.percent >= s.profile.targetScore ? 'To powyżej Twojego celu 🎉' : `Do celu ${s.profile.targetScore}% brakuje ${s.profile.targetScore - last.percent} p.p.`}</p>` : ''}`
          : U.emptyState('📋', 'Brak symulacji', 'Zrób pierwszy próbny arkusz — to najmocniejszy sygnał dla prognozy wyniku.')}
        </div>
      </div>`;
    }
  };

  /* ===================================================================== *
   *  EXAM — runner (fullscreen, timer, flags, review)
   * ===================================================================== */
  const exam = {
    active: null, timerId: null,

    start(formatId) {
      const built = E.buildExam(st(), formatId);
      if (!built.items.length) { U.toast({ emoji: '⚠️', title: 'Brak zadań w banku' }); return; }
      const writingTask = built.includesWriting ? E.pickWritingTask(st()) : null;
      this.active = {
        format: built.format, items: built.items, index: 0,
        answers: {}, flags: {}, startedAt: Date.now(),
        endsAt: Date.now() + built.minutes * 60000, controllers: {}, reviewing: false,
        blueprint: built.blueprint || null, gaps: built.gaps || [],
        writingTask: writingTask, writingText: '', writingStep: false
      };
      ST.analytics.track('exam_started', { format: formatId, count: built.items.length });
      document.body.style.overflow = 'hidden';
      this.render();
      this.tick();
    },

    tick() {
      clearInterval(this.timerId);
      this.timerId = setInterval(() => {
        if (!this.active) return clearInterval(this.timerId);
        const left = Math.max(0, Math.round((this.active.endsAt - Date.now()) / 1000));
        const el = U.$('#exam-timer');
        if (el) {
          el.textContent = fmt.clock(left);
          const total = this.active.format.minutes * 60;
          el.className = 'timer' + (left < total * 0.1 ? ' danger' : left < total * 0.25 ? ' warn' : '');
        }
        if (left <= 0) { clearInterval(this.timerId); this.submit(true); }
      }, 500);
    },

    render() {
      const a = this.active;
      if (!a) return;
      let host = U.$('#exam-shell');
      if (!host) {
        host = document.createElement('div');
        host.id = 'exam-shell'; host.className = 'exam-shell';
        document.body.appendChild(host);
      }
      if (a.reviewing) return this.renderReview(host);
      if (a.writingStep) return this.renderWriting(host);
      const item = a.items[a.index];
      const q = item.question;
      const answered = Object.keys(a.answers).length;
      host.innerHTML = `
        <div class="exam-bar">
          <button class="btn btn-sm btn-ghost" data-act="exam-abort">✕ Przerwij</button>
          <div class="row" style="gap:12px">
            <span class="chip">${a.index + 1} / ${a.items.length}</span>
            <span class="chip good">${answered} odp.</span>
          </div>
          <div id="exam-timer" class="timer">${fmt.clock(Math.round((a.endsAt - Date.now()) / 1000))}</div>
        </div>
        <div class="trainer" style="padding:20px 16px">
          ${item.taskNo ? `<div class="card tight" style="margin-bottom:12px;border-left:4px solid var(--brand-500)">
            <div class="b small">ZADANIE ${item.taskNo}. ${esc(item.taskLabel || '')}</div>
            <div class="tiny muted">${esc(item.taskInstruction || '')}</div></div>` : ''}
          <div class="row wrap" style="gap:6px;margin-bottom:12px">
            <span class="chip brand">${esc((CFG.EXAM_CONFIG.sections.find((x) => x.id === item.section) || {}).pl || item.section)}</span>
            <button class="btn btn-sm ${a.flags[a.index] ? 'btn-danger' : 'btn-ghost'}" data-act="exam-flag">🚩 ${a.flags[a.index] ? 'Oznaczone' : 'Wróć do tego'}</button>
          </div>
          ${q.passageId ? this.passageHTML(q) : ''}
          ${q.audioId ? this.audioHTML(q) : ''}
          <div class="q-card" id="exam-q">${Q.render(q)}</div>
          <div class="row" style="margin-top:18px;gap:10px">
            <button class="btn btn-ghost" data-act="exam-prev" ${a.index === 0 ? 'disabled' : ''}>← Poprzednie</button>
            <button class="btn btn-primary" style="flex:1" data-act="exam-next">${a.index + 1 >= a.items.length ? 'Przegląd i zakończ' : 'Następne →'}</button>
          </div>
          <div class="card tight" style="margin-top:18px">
            <div class="tiny muted" style="margin-bottom:8px">Nawigacja po zadaniach</div>
            <div class="qnav">${a.items.map((_, i) => `<button data-act="exam-goto" data-i="${i}"
              class="${a.answers[i] != null ? 'answered' : ''} ${i === a.index ? 'current' : ''} ${a.flags[i] ? 'flagged' : ''}">${i + 1}</button>`).join('')}</div>
          </div>
        </div>`;
      const ctrl = new Q.Controller(U.$('#exam-q'), q, () => {
        a.answers[a.index] = ctrl.response;
        const nav = U.$(`.qnav button[data-i="${a.index}"]`);
        if (nav) nav.classList.add('answered');
      });
      // przywrócenie wcześniejszej odpowiedzi
      const prev = a.answers[a.index];
      if (prev != null) this.restore(ctrl, q, prev);
      a.currentController = ctrl;
    },

    restore(ctrl, q, prev) {
      if (['single', 'gap-select', 'dialogue'].indexOf(q.type) >= 0 && typeof prev === 'number') ctrl.selectIndex(prev);
      else if (q.type === 'truefalse') ctrl.selectIndex(prev ? 0 : 1);
      else if (q.type === 'multi' && Array.isArray(prev)) prev.forEach((i) => ctrl.selectIndex(i));
      else if ((q.type === 'gap-open' || q.type === 'transform') && typeof prev === 'string') {
        const inp = U.$('[data-input]', ctrl.root);
        if (inp) { inp.value = prev; inp.dispatchEvent(new Event('input')); }
      } else if (q.type === 'match' || q.type === 'cloze') ctrl.restoreMap(prev);
    },

    passageHTML(q) {
      const p = E.passage(q.passageId);
      return p ? `<div class="card tight" style="margin-bottom:12px"><div class="b small">${esc(p.title)}</div>
        <div class="passage small" style="margin-top:8px">${Q.passageHTML(p.text)}</div></div>` : '';
    },
    audioHTML(q) {
      const au = E.audio(q.audioId);
      if (!au) return '';
      return `<div class="player" style="margin-bottom:12px">
        <button class="play-btn" data-act="tts-play" data-audio="${esc(au.id)}" aria-label="Odtwórz nagranie">▶</button>
        <div style="flex:1"><div class="b small">${esc(au.title)}</div>
        <div class="wave" id="wave">${Array.from({ length: 22 }, () => '<i></i>').join('')}</div></div>
        <span class="chip">${esc(au.accentLabel)}</span></div>
        <p class="tiny muted" style="margin:-6px 0 12px">Tryb egzaminacyjny: bez transkrypcji i bez spowolnienia.</p>`;
    },

    goto(i) {
      const a = this.active;
      if (!a) return;
      a.index = Math.max(0, Math.min(a.items.length - 1, i));
      this.render();
      window.scrollTo(0, 0);
    },
    next() {
      const a = this.active;
      if (a.index + 1 >= a.items.length) {
        if (a.writingTask && !a.writingStep && !a.writingDone) { a.writingStep = true; this.render(); return; }
        a.reviewing = true; this.render();
      } else this.goto(a.index + 1);
    },

    /** Ostatnie zadanie arkusza: wypowiedz pisemna (bez podpowiedzi, jak na egzaminie). */
    renderWriting(host) {
      const a = this.active;
      const t = a.writingTask;
      const bp = (a.blueprint || []).find((x) => x.section === 'writing');
      host.innerHTML = `
        <div class="exam-bar">
          <button class="btn btn-sm btn-ghost" data-act="exam-abort">✕ Przerwij</button>
          <span class="chip brand">ZADANIE ${bp ? bp.no : 14} · wypowiedź pisemna</span>
          <div id="exam-timer" class="timer">${fmt.clock(Math.round((a.endsAt - Date.now()) / 1000))}</div>
        </div>
        <div class="trainer" style="padding:20px 16px">
          <div class="card pad-lg">
            <div class="b">${esc(t.prompt)}</div>
            <ul class="stack sm" style="margin-top:10px">
              ${t.bullets.map((b) => `<li class="small">• ${esc(b.label)}</li>`).join('')}
            </ul>
            <p class="tiny muted" style="margin-top:10px">Wymagana długość: ${t.minWords}–${t.maxWords} wyrazów. Oceniane: treść, spójność, zakres i poprawność.</p>
          </div>
          <div class="card pad-lg" style="margin-top:14px">
            <div class="spread" style="margin-bottom:8px"><span class="b small">Twoja wypowiedź</span><span class="chip" id="exam-wc">0 wyrazów</span></div>
            <textarea class="editor" id="exam-writing" aria-label="Wypowiedź pisemna">${esc(a.writingText || '')}</textarea>
            <div class="row" style="margin-top:14px;gap:10px">
              <button class="btn btn-ghost" data-act="exam-writing-back">← Wróć do zadań</button>
              <button class="btn btn-primary" style="flex:1" data-act="exam-writing-done">Gotowe — przegląd arkusza</button>
            </div>
          </div>
        </div>`;
      const ed = U.$('#exam-writing');
      const wc = U.$('#exam-wc');
      const upd = function () {
        a.writingText = ed.value;
        const n = ed.value.trim() ? ed.value.trim().split(/\s+/).length : 0;
        wc.textContent = n + ' wyrazów';
        wc.className = 'chip ' + (n >= t.minWords && n <= t.maxWords ? 'good' : n ? 'warn' : '');
      };
      ed.addEventListener('input', upd);
      upd();
    },
    flag() {
      const a = this.active;
      a.flags[a.index] = !a.flags[a.index];
      this.render();
    },

    renderReview(host) {
      const a = this.active;
      const answered = Object.keys(a.answers).length;
      const flagged = Object.keys(a.flags).filter((k) => a.flags[k]);
      host.innerHTML = `
        <div class="exam-bar">
          <button class="btn btn-sm btn-ghost" data-act="exam-abort">✕ Przerwij</button>
          <span class="b">Przegląd przed oddaniem</span>
          <div id="exam-timer" class="timer">${fmt.clock(Math.round((a.endsAt - Date.now()) / 1000))}</div>
        </div>
        <div class="trainer" style="padding:24px 16px">
          <div class="card pad-lg">
            <h2>Sprawdź, zanim oddasz arkusz</h2>
            <div class="grid g3" style="margin:16px 0">
              ${U.statCard({ emoji: '✅', label: 'Odpowiedzi', value: answered + '/' + a.items.length })}
              ${U.statCard({ emoji: '🚩', label: 'Oznaczone', value: flagged.length })}
              ${U.statCard({ emoji: '⏱️', label: 'Pozostały czas', value: fmt.clock(Math.round((a.endsAt - Date.now()) / 1000)) })}
            </div>
            <div class="qnav" style="margin-bottom:18px">${a.items.map((_, i) => `<button data-act="exam-goto" data-i="${i}"
              class="${a.answers[i] != null ? 'answered' : ''} ${a.flags[i] ? 'flagged' : ''}">${i + 1}</button>`).join('')}</div>
            ${answered < a.items.length ? `<p class="small" style="color:var(--amber-600)">⚠️ Masz ${a.items.length - answered} nieudzielonych odpowiedzi.</p>` : ''}
            <div class="row wrap" style="margin-top:18px;gap:10px">
              <button class="btn btn-ghost" data-act="exam-goto" data-i="0">Wróć do zadań</button>
              <button class="btn btn-primary" style="flex:1" data-act="exam-submit">Oddaj arkusz i zobacz wynik</button>
            </div>
          </div>
        </div>`;
    },

    abort() {
      if (!confirm('Przerwać egzamin? Odpowiedzi nie zostaną zapisane.')) return;
      clearInterval(this.timerId);
      tts.stop();
      this.active = null;
      const h = U.$('#exam-shell'); if (h) h.remove();
      document.body.style.overflow = '';
      global.E8.app.go('exam');
    },

    submit(timeUp) {
      const a = this.active;
      if (!a) return;
      clearInterval(this.timerId);
      tts.stop();
      const sectionAgg = {};
      let correct = 0;
      a.items.forEach((item, i) => {
        const q = item.question;
        const resp = a.answers[i];
        const res = resp == null ? { isCorrect: false, partial: 0, expected: q.solution } : E.checkAnswer(q, resp);
        if (res.isCorrect) correct++;
        const sec = item.section;
        sectionAgg[sec] = sectionAgg[sec] || { total: 0, correct: 0 };
        sectionAgg[sec].total += 1;
        sectionAgg[sec].correct += res.isCorrect ? 1 : res.partial;
        if (resp != null) {
          ST.actions.recordAttempt({
            question: q, response: resp, isCorrect: res.isCorrect, partial: res.partial,
            confidence: null, source: 'exam', sessionId: 'exam-' + a.startedAt
          });
        }
      });
      // wypowiedź pisemna — oceniana regułowo, wliczana do wyniku arkusza
      let writingEval = null;
      if (a.writingTask && (a.writingText || '').trim()) {
        writingEval = E.evaluateWriting(a.writingTask, a.writingText);
        sectionAgg.writing = { total: writingEval.max, correct: writingEval.total };
      } else if (a.writingTask) {
        sectionAgg.writing = { total: 10, correct: 0 };
      }
      const writingPoints = writingEval ? writingEval.total : 0;
      const writingMax = a.writingTask ? (writingEval ? writingEval.max : 10) : 0;
      const percent = Math.round(100 * (correct + writingPoints) / (a.items.length + writingMax));
      const sections = {};
      Object.keys(sectionAgg).forEach((k) => { sections[k] = Math.round(100 * sectionAgg[k].correct / sectionAgg[k].total); });
      const maxPoints = CFG.EXAM_CONFIG.maxPoints;
      const record = ST.actions.recordExam({
        formatId: a.format.id, startedAt: new Date(a.startedAt).toISOString(), finishedAt: new Date().toISOString(),
        percent, points: Math.round(maxPoints * percent / 100), maxPoints, sections,
        answered: Object.keys(a.answers).length, total: a.items.length, timeUp: !!timeUp,
        writing: writingEval ? { taskId: a.writingTask.id, total: writingEval.total, max: writingEval.max, words: writingEval.wordCount } : null
      });
      if (writingEval) {
        ST.actions.recordWriting({
          taskId: a.writingTask.id, total: writingEval.total, max: writingEval.max,
          percent: writingEval.percent, words: writingEval.wordCount,
          criteriaSkills: writingEval.criteria.map(function (c2, i) {
            return {
              skillId: ['writing.task-completion', 'writing.organisation', 'writing.range', 'writing.accuracy'][i],
              ratio: c2.score / c2.max
            };
          })
        });
      }
      a.writingEval = writingEval;
      this.renderResults(record, a, sectionAgg);
    },

    renderResults(record, a, agg) {
      const host = U.$('#exam-shell');
      const f = E.forecast(st());
      const wrong = a.items.map((item, i) => ({ item, i })).filter(({ item, i }) => {
        const resp = a.answers[i];
        return resp == null || !E.checkAnswer(item.question, resp).isCorrect;
      });
      const bySkill = {};
      wrong.forEach(({ item }) => {
        const node = S.selfAndAncestors(item.question.primarySkillId).find((n) => n.depth === 2) || S.get(item.question.primarySkillId);
        if (!node) return;
        bySkill[node.id] = bySkill[node.id] || { pl: node.pl, id: node.id, n: 0 };
        bySkill[node.id].n++;
      });
      const worst = Object.values(bySkill).sort((x, y) => y.n - x.n).slice(0, 4);
      host.innerHTML = `
        <div class="exam-bar"><span class="b">Wynik symulacji</span>
          <button class="btn btn-sm btn-ghost" data-act="exam-close">Zamknij</button></div>
        <div class="trainer" style="padding:24px 16px">
          <div class="card pad-lg center" style="background:linear-gradient(135deg,var(--brand-700),var(--violet-500));color:#fff;border:none">
            <div class="stat-label" style="color:rgba(255,255,255,.8)">Twój wynik</div>
            <div style="font-size:3.4rem;font-weight:850;line-height:1.05">${record.percent}%</div>
            <p style="color:rgba(255,255,255,.9)">${record.points} / ${record.maxPoints} punktów (przeliczenie orientacyjne)</p>
            ${record.timeUp ? '<p class="small" style="color:#fde68a">⏰ Czas minął — arkusz oddany automatycznie.</p>' : ''}
            <div style="margin-top:18px">${U.ring({ value: record.percent, size: 128, stroke: 12, color: '#fff', track: 'rgba(255,255,255,.25)' })}</div>
          </div>

          <div class="card pad-lg" style="margin-top:16px">
            <div class="card-title">Wynik według sekcji</div>
            <div style="margin-top:10px">
              ${Object.keys(record.sections).map((k) => {
        const sec = CFG.EXAM_CONFIG.sections.find((x) => x.id === k) || { pl: k };
        const a2 = agg[k];
        const got = Math.round(a2.correct * 10) / 10;   // dobieranie/luki dają punkty ułamkowe
        return U.skillRow({ id: sec.skillRoot || k, pl: sec.pl + ` (${got}/${a2.total})`, value: record.sections[k] });
      }).join('')}
            </div>
          </div>

          ${a.writingEval ? `<div class="card pad-lg" style="margin-top:16px">
            <div class="spread"><div class="card-title" style="margin:0">✍️ Wypowiedź pisemna</div>
              <span class="stat-value sm">${a.writingEval.total}/${a.writingEval.max}</span></div>
            <div style="margin-top:10px">
              ${a.writingEval.criteria.map((c2) => `<div class="rubric-row">
                <span class="small">${esc(c2.pl)}</span><span class="b">${c2.score}/${c2.max}</span></div>`).join('')}
            </div>
            ${U.disclaimer(a.writingEval.disclaimer)}
          </div>` : (a.writingTask ? `<div class="card tight" style="margin-top:16px;border-color:var(--amber-500)">
            <div class="b">✍️ Wypowiedź pisemna: 0/10</div>
            <p class="small muted">Nie napisałeś wypowiedzi — na egzaminie to strata około 18% wszystkich punktów.</p></div>` : '')}

          ${worst.length ? `<div class="card pad-lg" style="margin-top:16px">
            <div class="card-title">Gdzie straciłeś punkty</div>
            <div class="stack sm" style="margin-top:10px">
              ${worst.map((w) => `<div class="spread"><span class="small">${esc(w.pl)}</span>
                <span class="row" style="gap:8px"><span class="chip bad">−${w.n}</span>
                <button class="btn btn-sm btn-ghost" data-act="exam-practice" data-skill="${esc(w.id)}">Przećwicz</button></span></div>`).join('')}
            </div></div>` : `<div class="card tight" style="margin-top:16px;border-color:var(--mint-500)">
              <div class="b">🌟 Komplet punktów! Świetna robota.</div></div>`}

          <div class="card pad-lg" style="margin-top:16px">
            <div class="card-title">Co to znaczy dla prognozy?</div>
            <p class="small dim" style="margin-top:8px">
              ${f.ready ? `Po tej symulacji Twoja prognoza E8 wynosi <b>${f.value}%</b> (zakres ${f.low}–${f.high}%, pewność: ${f.confidence === 'high' ? 'wysoka' : f.confidence === 'medium' ? 'średnia' : 'niska'}).`
          : 'Potrzebujemy jeszcze kilku sesji, aby prognoza była wiarygodna.'}</p>
            ${U.disclaimer('Wynik procentowy i przeliczenie na punkty są orientacyjne i zależą od konfiguracji egzaminu w aplikacji.')}
          </div>

          <div class="stack md" style="margin-top:18px">
            ${worst.length ? `<button class="btn btn-primary btn-lg btn-block" data-act="exam-practice" data-skill="${esc(worst[0].id)}">Przećwicz moje błędy</button>` : ''}
            <button class="btn btn-ghost btn-block" data-act="exam-close">Wróć do aplikacji</button>
          </div>
        </div>`;
      U.animateRings(host);
      if (record.percent >= 75) U.confetti({ count: 100 });
    },

    close() {
      clearInterval(this.timerId);
      this.active = null;
      const h = U.$('#exam-shell'); if (h) h.remove();
      document.body.style.overflow = '';
      global.E8.app.go('exam');
    }
  };
  global.E8.exam = exam;

  /* ===================================================================== *
   *  WRITING LAB
   * ===================================================================== */
  views.writing = {
    title: 'Writing Lab',
    current: null, evaluation: null, revealed: {},

    render(ctx) {
      const s = st();
      if (ctx && ctx.param) this.current = C.WRITING_TASKS.find((t) => t.id === ctx.param) || null;
      if (!this.current) return this.list();
      return this.editor();
    },

    list() {
      const s = st();
      const doneIds = new Set((s.writingAttempts || []).map((w) => w.taskId));
      return `
      <div class="page-head"><div>
        <h1>✍️ Writing Lab</h1>
        <p class="sub">Napisz wypowiedź, a system wskaże problemy, ale nie poprawi wszystkiego za Ciebie. Do każdego zadania jest przykładowa odpowiedź: zajrzyj do niej, gdy masz już swój tekst.</p>
      </div>${countChip(C.WRITING_TASKS.filter((t) => doneIds.has(t.id)).length, C.WRITING_TASKS.length)}</div>
      <div class="grid g3" style="margin-bottom:20px">
        ${undoneFirst(C.WRITING_TASKS, (t) => doneIds.has(t.id)).map((t) => {
        const done = (s.writingAttempts || []).filter((w) => w.taskId === t.id);
        return `<button class="card hover" data-act="go" data-route="writing/${esc(t.id)}" style="text-align:left">
            <div style="font-size:1.6rem">${/blog/i.test(t.title) ? '📰' : '✉️'}</div>
            <div class="b" style="margin-top:8px">${esc(t.title)}</div>
            <div class="tiny muted" style="margin-top:4px">${t.bullets.length} podpunkty · ${t.minWords}–${t.maxWords} słów</div>
            ${done.length ? `<div class="chip good" style="margin-top:10px">Najlepszy wynik: ${Math.max.apply(null, done.map((d) => d.percent))}%</div>` : '<div class="chip" style="margin-top:10px">Nie napisano</div>'}
          </button>`;
      }).join('')}
      </div>
      ${(s.writingAttempts || []).length ? `<div class="card pad-lg">
        <div class="card-title">Twoje prace</div>
        <div class="stack sm" style="margin-top:12px">
          ${s.writingAttempts.slice(0, 8).map((w) => {
        const t = C.WRITING_TASKS.find((x) => x.id === w.taskId);
        return `<div class="spread"><span class="small">${fmt.dateLong(w.at)} · ${esc(t ? t.title : w.taskId)}</span>
              <span class="row" style="gap:8px"><span class="chip">${w.words} słów</span>${U.masteryBadge(w.percent)}</span></div>`;
      }).join('')}
        </div></div>` : ''}`;
    },

    editor() {
      const t = this.current;
      const ev = this.evaluation;
      return `
      <div class="page-head"><div>
        <button class="btn btn-sm btn-ghost" data-act="go" data-route="writing" style="margin-bottom:10px">← Writing Lab</button>
        <h1>✍️ ${esc(t.title)}</h1>
      </div></div>
      <div class="writing-grid">
        <div class="stack md">
          <div class="card pad-lg">
            <div class="card-title">Polecenie</div>
            <p class="small" style="margin:8px 0 12px">${esc(t.prompt)}</p>
            <ul class="stack sm">${t.bullets.map((b) => {
        const done = ev && (ev.bulletResults.find((x) => x.id === b.id) || {}).covered;
        return `<li class="small row" style="gap:8px;align-items:flex-start">
                <span>${ev ? (done ? '✅' : '⚠️') : '•'}</span><span>${esc(b.label)}</span></li>`;
      }).join('')}</ul>
            <div class="divider"></div>
            <details class="disclosure"><summary>💡 Wskazówki</summary>
              <ul class="stack sm" style="margin-top:8px">${t.hints.map((h) => `<li class="small muted">• ${esc(h)}</li>`).join('')}</ul></details>
            ${t.sample ? `<details class="disclosure" style="margin-top:10px"><summary>📄 Przykładowa odpowiedź</summary>
              <p class="tiny muted" style="margin:8px 0">Najpierw napisz własną wersję. To tylko jeden z wielu dobrych tekstów (${t.sample.split(/\s+/).length} słów).</p>
              <div class="small" lang="en" style="white-space:pre-wrap;line-height:1.7">${esc(t.sample)}</div></details>` : ''}
          </div>
          ${ev ? this.scoreCard(ev) : `<div class="card tight"><p class="tiny muted">
            Kryteria oceny: ${CFG.EXAM_CONFIG.writingRules.criteria.map((c) => c.pl + ' (' + c.max + ')').join(' · ')}.<br>
            ${esc(CFG.EXAM_CONFIG.writingRules.disclaimer)}</p></div>`}
        </div>

        <div class="stack md">
          <div class="card pad-lg">
            <div class="spread" style="margin-bottom:10px">
              <div class="card-title" style="margin:0">Twoja wypowiedź</div>
              <span class="chip" id="wc">0 słów</span>
            </div>
            <textarea class="editor" id="writing-editor" placeholder="${esc(t.starter || 'Hi,')}&#10;&#10;..." aria-label="Treść wypowiedzi"></textarea>
            <div class="row wrap" style="margin-top:14px;gap:10px">
              <button class="btn btn-primary" style="flex:1" data-act="writing-check">Sprawdź moją pracę</button>
              ${ev ? `<button class="btn btn-ghost" data-act="writing-save">Zapisz wynik</button>` : ''}
            </div>
            <p class="tiny muted" style="margin-top:8px">Zalecana długość: ${t.minWords}–${t.maxWords} słów.</p>
          </div>
          ${ev ? this.issuesCard(ev) : ''}
        </div>
      </div>`;
    },

    scoreCard(ev) {
      return `<div class="card pad-lg">
        <div class="spread"><div class="card-title" style="margin:0">Ocena orientacyjna</div>
          <span class="stat-value sm">${ev.total}/${ev.max}</span></div>
        <div style="margin-top:12px">
          ${ev.criteria.map((c) => `<div class="rubric-row">
            <span class="small b">${esc(c.pl)}</span><span class="b">${c.score}/${c.max}</span>
            <div style="grid-column:1/-1">${U.bar(100 * c.score / c.max, { cls: 'thin', color: c.score === c.max ? 'var(--mint-500)' : c.score === 0 ? 'var(--rose-500)' : 'var(--amber-500)' })}
            <span class="tiny muted">${esc(c.comment)}</span></div></div>`).join('')}
        </div>
        ${U.disclaimer(ev.disclaimer)}
      </div>`;
    },

    issuesCard(ev) {
      const self = this;
      if (!ev.issues.length) return `<div class="card tight" style="border-color:var(--mint-500)">
        <div class="b">✅ Nie znalazłem typowych błędów.</div>
        <p class="small muted">To ocena regułowa — nie wykryje wszystkiego. Warto poprosić nauczyciela o sprawdzenie.</p></div>`;
      return `<div class="card pad-lg">
        <div class="card-title">🔍 Znaleziono ${ev.issues.length} ${ev.issues.length === 1 ? 'problem' : 'problemy/-ów'}</div>
        <p class="tiny muted">Najpierw wskazówka — poprawną wersję zobaczysz dopiero, gdy sam spróbujesz.</p>
        <div class="stack sm" style="margin-top:12px">
          ${ev.issues.map((is, i) => `<div class="issue ${is.type}">
            ${is.quote ? `<div class="small"><span class="bad-line" style="color:var(--rose-500)">${esc(is.quote)}</span></div>` : ''}
            <div class="small" style="margin-top:4px">💡 ${esc(is.hint || '')}</div>
            ${self.revealed[i] ? `<div class="small good-line" style="margin-top:6px;color:var(--mint-600)">✅ ${esc(is.fix || '')}</div>`
        : `<button class="btn btn-sm btn-ghost" style="margin-top:8px" data-act="writing-reveal" data-i="${i}">Pokaż poprawną wersję</button>`}
            ${is.skillId ? `<div class="tiny muted" style="margin-top:6px">${esc(S.path(is.skillId))}</div>` : ''}
          </div>`).join('')}
        </div></div>`;
    },

    check() {
      const text = (U.$('#writing-editor') || {}).value || '';
      if (!text.trim()) { U.toast({ emoji: '✍️', title: 'Napisz najpierw kilka zdań' }); return; }
      this.evaluation = E.evaluateWriting(this.current, text);
      this.revealed = {};
      this.lastText = text;
      global.E8.app.rerender();
      setTimeout(() => { const ed = U.$('#writing-editor'); if (ed) ed.value = text; views.writing.updateCount(); }, 0);
    },
    save() {
      if (!this.evaluation) return;
      const ev = this.evaluation;
      ST.actions.recordWriting({
        taskId: this.current.id, total: ev.total, max: ev.max, percent: ev.percent, words: ev.wordCount,
        criteriaSkills: [
          { skillId: 'writing.task-completion', ratio: ev.criteria[0].score / ev.criteria[0].max },
          { skillId: 'writing.organisation', ratio: ev.criteria[1].score / ev.criteria[1].max },
          { skillId: 'writing.range', ratio: ev.criteria[2].score / ev.criteria[2].max },
          { skillId: 'writing.accuracy', ratio: ev.criteria[3].score / ev.criteria[3].max }
        ]
      });
      U.toast({ emoji: '💾', title: 'Zapisano pracę', text: `${ev.total}/${ev.max} punktów · +40 XP` });
      this.evaluation = null;
      global.E8.app.go('writing');
    },
    updateCount() {
      const ed = U.$('#writing-editor'), wc = U.$('#wc');
      if (!ed || !wc) return;
      const n = ed.value.trim() ? ed.value.trim().split(/\s+/).length : 0;
      const t = views.writing.current;
      wc.textContent = n + ' słów';
      wc.className = 'chip ' + (t && n >= t.minWords && n <= t.maxWords ? 'good' : n > 0 ? 'warn' : '');
    }
  };

  /* ----------------- listy tekstów i nagrań: co już zrobione ------------- */
  const pytania = (n) => n + (n === 1 ? ' pytanie' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? ' pytania' : ' pytań');
  /** Zwraca funkcję (zestaw) → { done, right, total, finished } z ostatnich odpowiedzi ucznia. */
  function setProgress(state) {
    const last = Object.create(null);
    (state.attempts || []).forEach((a) => { last[a.questionId] = !!a.isCorrect; });   // próby są od najstarszej
    return (set) => {
      const ids = set.questions.map((q) => q.id);
      const done = ids.filter((id) => id in last).length;
      return { done, right: ids.filter((id) => last[id]).length, total: ids.length, finished: done === ids.length };
    };
  }
  /** Najpierw zadania jeszcze nieskończone; w obu grupach kolejność z pliku. */
  const undoneFirst = (list, isDone) => list.filter((x) => !isDone(x)).concat(list.filter(isDone));
  const countChip = (n, all) => `<span class="chip${n ? ' good' : ''}">Zrobione: ${n} z ${all}</span>`;
  const setChip = (set, p) => (p.finished ? `<span class="chip ${p.right === p.total ? 'good' : 'warn'}">✓ ${p.right}/${p.total} dobrze</span>`
    : p.done ? `<span class="chip">w trakcie: ${p.done}/${p.total}</span>` : `<span class="chip">${pytania(p.total)}</span>`);

  /* ===================================================================== *
   *  LISTENING LAB
   * ===================================================================== */
  views.listening = {
    title: 'Listening Lab',
    render() {
      const prog = setProgress(st());
      return `
      <div class="page-head"><div>
        <h1>🎧 Listening Lab</h1>
        <p class="sub">Tryb nauki: możesz spowolnić nagranie, powtórzyć je i podejrzeć transkrypcję. W trybie egzaminacyjnym — nie.</p>
      </div>${countChip(C.LISTENINGS.filter((l) => prog(l).finished).length, C.LISTENINGS.length)}</div>
      <div class="card tight" style="margin-bottom:18px;border-style:dashed">
        <p class="small">🔊 <b>Nagrania demonstracyjne</b> są odczytywane przez syntezator mowy przeglądarki. Docelowo w tym miejscu znajdą się nagrania lektorskie (różne akcenty, tempo, głosy).</p>
      </div>
      <div class="grid g3">
        ${undoneFirst(C.LISTENINGS, (l) => prog(l).finished).map((l) => `<div class="card">
          <div class="spread"><span class="chip info">${esc(l.accentLabel)}</span>${setChip(l, prog(l))}</div>
          <div class="b" style="margin:12px 0 4px">${esc(l.title)}</div>
          <div class="tiny muted">${l.format ? esc(l.format) : l.script.length > 1 ? 'dialog' : 'monolog'} · ${l.script.reduce((a, x) => a + x.text.split(/\s+/).length, 0)} słów</div>
          <div class="player" style="margin-top:14px">
            <button class="play-btn" data-act="tts-play" data-audio="${esc(l.id)}" aria-label="Odtwórz">▶</button>
            <div style="flex:1"><div class="wave">${Array.from({ length: 18 }, () => '<i></i>').join('')}</div></div>
          </div>
          <div class="row" style="gap:6px;margin-top:10px">
            <button class="btn btn-sm btn-ghost" data-act="tts-play" data-audio="${esc(l.id)}" data-rate="0.75">🐢 0.75×</button>
            <button class="btn btn-sm btn-ghost" data-act="show-transcript" data-audio="${esc(l.id)}">📄 Transkrypcja</button>
          </div>
          <button class="btn btn-primary btn-block" style="margin-top:12px" data-act="listening-start" data-audio="${esc(l.id)}">Rozwiąż zadania</button>
        </div>`).join('')}
      </div>`;
    }
  };

  /* ===================================================================== *
   *  READING LAB
   * ===================================================================== */
  views.reading = {
    title: 'Reading Lab',
    render() {
      const r = E.rollup(st().records);
      const prog = setProgress(st());
      return `
      <div class="page-head"><div>
        <h1>📖 Reading Lab</h1>
        <p class="sub">Autorskie teksty w formacie egzaminacyjnym. Zaznacz fragment w tekście, aby go podświetlić.</p>
      </div>
      <div class="row wrap" style="gap:8px">${countChip(C.READINGS.filter((p) => prog(p).finished).length, C.READINGS.length)}
      <span class="chip">${U.masteryBadge(r['reading'] ? r['reading'].value : null, { showLabel: true })}</span></div></div>
      <div class="grid g3">
        ${undoneFirst(C.READINGS, (p) => prog(p).finished).map((p) => `<div class="card">
          <div class="spread"><span class="chip brand">${esc(p.level)}</span>${setChip(p, prog(p))}</div>
          <div class="b" style="margin:12px 0 6px">${esc(p.title)}</div>
          <p class="tiny muted">${p.words} słów · ${esc(p.text.replace(/\s*\{\d+\}\s*/g, ' … ').replace(/\s+/g, ' ').slice(0, 100))}…</p>
          <div class="row" style="gap:8px;margin-top:14px">
            <button class="btn btn-ghost btn-sm" data-act="read-text" data-passage="${esc(p.id)}">Czytaj</button>
            <button class="btn btn-primary btn-sm" style="flex:1" data-act="reading-start" data-passage="${esc(p.id)}">Rozwiąż (${p.questions.length})</button>
          </div>
        </div>`).join('')}
      </div>`;
    }
  };

  /* ===================================================================== *
   *  GRAMMAR / FUNCTIONS / VOCAB LAB (skrót do drzewa umiejętności)
   * ===================================================================== */
  function labView(rootId, title, subtitle) {
    return {
      title,
      render() {
        const r = E.rollup(st().records);
        const root = S.get(rootId);
        const groups = S.children(rootId);
        const v = r[rootId] ? r[rootId].value : null;
        const weak = S.descendants(rootId).filter((n) => !n.childIds.length && r[n.id] && r[n.id].value != null)
          .map((n) => ({ id: n.id, pl: n.pl, value: r[n.id].value })).sort((a, b) => a.value - b.value);
        return `
        <div class="page-head"><div>
          <h1>${root.icon} ${esc(title)}</h1>
          <p class="sub">${esc(subtitle)}</p>
        </div>${U.masteryBadge(v, { showLabel: true })}</div>

        <div class="grid g2" style="margin-bottom:18px">
          <div class="card pad-lg">
            <div class="card-title">🔻 Najsłabsze elementy — tu zyskasz najwięcej</div>
            <div style="margin-top:8px">${weak.slice(0, 6).map((w) => U.skillRow(w)).join('') || '<p class="small muted">Brak danych — zrób trening.</p>'}</div>
            ${weak.length ? `<button class="btn btn-primary btn-block" style="margin-top:14px" data-act="practice-skill" data-skill="${esc(weak[0].id)}">Ćwicz „${esc(weak[0].pl)}”</button>` : ''}
          </div>
          <div class="card pad-lg">
            <div class="card-title">🟢 Co już umiesz</div>
            <div style="margin-top:8px">${weak.slice(-5).reverse().map((w) => U.skillRow(w)).join('') || '<p class="small muted">Brak danych.</p>'}</div>
          </div>
        </div>

        ${U.sectionTitle('Wszystkie zagadnienia')}
        <div class="stack md">
          ${groups.map((g) => {
          const kids = S.children(g.id);
          const gv = r[g.id] ? r[g.id].value : null;
          return `<div class="card">
              <div class="spread" style="margin-bottom:10px"><span class="b">${esc(g.pl)}</span>${U.masteryBadge(gv)}</div>
              ${(kids.length ? kids : [g]).map((k) => U.skillRow({ id: k.id, pl: k.pl, value: r[k.id] ? r[k.id].value : null })).join('')}
            </div>`;
        }).join('')}
        </div>`;
      }
    };
  }
  views.grammar = labView('grammar', 'Grammar Lab', 'Gramatyka rozbita na najmniejsze elementy — widzisz dokładnie, co sprawia trudność.');
  views.functions = labView('functions', 'Funkcje językowe', 'Reagowanie w typowych sytuacjach — jedna z najczęściej niedocenianych części egzaminu.');
  views.vocabulary = labView('vocabulary', 'Słownictwo', 'Zakresy tematyczne zgodne z podstawą programową.');
})(typeof window !== 'undefined' ? window : globalThis);
