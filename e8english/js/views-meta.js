/* =========================================================================
   E8 English — landing, onboarding + diagnostic, parent / teacher / admin,
   pricing, profile, rescue mode
   ========================================================================= */
(function (global) {
  'use strict';
  const U = global.E8.ui, E = global.E8.engine, S = global.E8.skills, ST = global.E8.store;
  const CFG = global.E8.config, C = global.E8.content, Q = global.E8.q;
  const esc = U.esc, fmt = U.fmt;
  const views = global.E8.views;
  const st = () => ST.state;
  const CL = () => global.E8Cloud || null;
  const isGuest = () => !CL() || CL().isGuest();
  const isDemo = () => !!(CL() && CL().isDemo());
  const isAccount = () => !!(CL() && CL().isAccount());
  const fmtDay = (v) => (v ? new Date(v).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const PLAN_PL = { free: 'Free', premium: 'E8 Premium', family: 'E8 Family' };

  /** Przyciski startu na stronie produktu — zależnie od konta. */
  function startButtons(size) {
    const lg = size === 'lg' ? ' btn-lg' : (size === 'sm' ? ' btn-sm' : '');
    if (isDemo()) return `<button class="btn btn-primary${lg}" data-act="start-real">Zakończ podgląd demo →</button>`;
    const go = st().profile.onboarded ? 'Przejdź do treningu →' : 'Zacznij za darmo →';
    if (isAccount()) return `<button class="btn btn-primary${lg}" data-act="start-real">${go}</button>`;
    return `<button class="btn btn-primary${lg}" data-act="start-real">${st().profile.onboarded ? go : 'Wypróbuj bez konta →'}</button>
      <a class="btn btn-ghost${lg}" href="${esc(CL() ? CL().loginUrl : 'index.html')}">🔑 Zaloguj się</a>`;
  }

  /* ===================================================================== *
   *  LANDING PAGE
   * ===================================================================== */
  views.landing = {
    title: null,
    standalone: true,
    render() {
      return `<div class="landing">
        <nav class="land-nav">
          <div class="brand"><div class="brand-mark">E8</div>
            <div><div class="brand-name">E8 English</div><div class="brand-sub">osobisty trener</div></div></div>
          <div class="row wrap" style="gap:6px">
            <a class="btn btn-ghost btn-sm" href="app.html" title="Wróć do Sowich Fiszek">🦉 Sowie Fiszki</a>
            <button class="btn btn-ghost btn-sm" data-act="theme-toggle" aria-label="Zmień motyw">🌓</button>
            <button class="btn btn-ghost btn-sm" data-act="go" data-route="pricing">Cennik</button>
            ${isGuest() ? `<a class="btn btn-primary btn-sm" href="${esc(CL() ? CL().loginUrl : 'index.html')}">🔑 Zaloguj się</a>`
              : `<button class="btn btn-primary btn-sm" data-act="start-real">${isDemo() ? 'Zakończ demo' : 'Moja nauka'}</button>`}
          </div>
        </nav>

        <section class="land-grid" style="margin-bottom:clamp(48px,10vw,110px)">
          <div>
            <span class="chip brand">🎯 Przygotowanie do egzaminu ósmoklasisty</span>
            <h1 class="hero-title" style="margin-top:18px">15 minut dziennie.<br><span class="grad">Więcej punktów na E8.</span></h1>
            <p class="hero-sub">Inteligentny trener analizuje Twoje wyniki, wykrywa braki i wybiera zadania, których naprawdę potrzebujesz. Nie uczysz się więcej — uczysz się tego, co da Ci najwięcej punktów.</p>
            <div class="row wrap" style="margin-top:28px;gap:12px">
              ${startButtons('lg')}
            </div>
            <p class="small muted" style="margin-top:12px">${isAccount() ? '✓ Zalogowano — postęp zapisuje się na Twoim koncie Sowie Fiszki.'
              : isDemo() ? '👀 Oglądasz podgląd z przykładowymi danymi.'
              : 'Z kontem Sowie Fiszki postęp zapisuje się na koncie, a pierwsze <b>7 dni E8 Premium jest gratis</b>.'}
              ${isDemo() ? '' : ' <button class="btn-link" data-act="demo-login" data-role="student">Zobacz demo ucznia</button>'}</p>
            <div class="row wrap" style="margin-top:22px;gap:18px">
              ${[['📚', 'autorskie zadania'], ['🧠', 'adaptacyjny dobór'], ['📊', 'prognoza wyniku'], ['👨‍👩‍👦', 'panel rodzica']]
          .map(([e, t]) => `<span class="small muted">${e} ${t}</span>`).join('')}
            </div>
          </div>
          <div class="mock">
            <div class="card tight hero-forecast" style="border-radius:18px">
              <div class="spread">
                <div><div class="stat-label">Prognoza E8</div>
                  <div style="font-size:2.4rem;font-weight:850;line-height:1">71%</div>
                  <div class="tiny" style="color:rgba(255,255,255,.85)">▲ +4 p.p. w 30 dni</div></div>
                ${U.ring({ value: 71, size: 96, stroke: 9, color: '#fff', track: 'rgba(255,255,255,.25)' })}
              </div>
            </div>
            <div class="card tight mission" style="margin-top:12px;border-radius:18px">
              <div class="stat-label">🎯 Dzisiejsza misja · 12 min</div>
              <div class="b" style="margin-top:4px">Present Perfect + środki językowe</div>
            </div>
            <div class="card tight" style="margin-top:12px;border-radius:18px">
              ${U.skillRow({ id: 'reading', pl: '📖 Reading', value: 86 })}
              ${U.skillRow({ id: 'listening', pl: '🎧 Listening', value: 78 })}
              ${U.skillRow({ id: 'grammar.tenses.present-perfect', pl: '🎯 Present Perfect', value: 41 })}
            </div>
          </div>
        </section>

        <section style="margin-bottom:clamp(48px,10vw,110px)">
          <h2 class="center" style="max-width:22ch;margin:0 auto">Nie każdy uczeń musi ćwiczyć to samo</h2>
          <p class="center muted" style="max-width:56ch;margin:14px auto 34px">Kuba czyta świetnie, ale gubi się w czasach. Ola odwrotnie. Zestaw „50 zadań na E8” pomaga obojgu tak samo mało.</p>
          <div class="grid g3">
            <div class="card pad-lg">
              <div class="b">Kuba</div>
              <div style="margin-top:10px">
                ${U.skillRow({ id: 'reading', pl: 'Czytanie', value: 86 })}
                ${U.skillRow({ id: 'grammar.tenses.present-perfect', pl: 'Present Perfect', value: 41 })}
                ${U.skillRow({ id: 'functions', pl: 'Funkcje językowe', value: 57 })}
              </div>
              <p class="small muted" style="margin-top:12px">→ trening: czasy + funkcje</p>
            </div>
            <div class="card pad-lg">
              <div class="b">Ola</div>
              <div style="margin-top:10px">
                ${U.skillRow({ id: 'grammar', pl: 'Gramatyka', value: 88 })}
                ${U.skillRow({ id: 'listening', pl: 'Słuchanie', value: 54 })}
                ${U.skillRow({ id: 'vocabulary', pl: 'Słownictwo', value: 72 })}
              </div>
              <p class="small muted" style="margin-top:12px">→ trening: słuchanie + słownictwo</p>
            </div>
            <div class="card pad-lg" style="border-color:var(--brand-500)">
              <div class="b">Dlatego E8 English…</div>
              <ul class="stack sm" style="margin-top:12px">
                <li class="feat"><span class="tick">✓</span> zapisuje każdą odpowiedź</li>
                <li class="feat"><span class="tick">✓</span> buduje profil wiedzy ze 130+ elementów</li>
                <li class="feat"><span class="tick">✓</span> wraca do błędów w zaplanowanym czasie</li>
                <li class="feat"><span class="tick">✓</span> pokazuje, ile punktów można jeszcze zyskać</li>
                <li class="feat"><span class="tick">✓</span> ćwiczy tylko materiał z zakresu E8 — bez mowy zależnej i innych rzeczy spoza egzaminu</li>
              </ul>
            </div>
          </div>
        </section>

        <section style="margin-bottom:clamp(48px,10vw,110px)">
          <h2 class="center">Jak to działa</h2>
          <div class="grid g3" style="margin-top:30px">
            ${[['1', 'Sprawdź poziom', 'Krótka diagnoza (ok. 20 zadań) buduje Twój startowy profil umiejętności.'],
          ['2', 'Ćwicz 10–15 minut', 'Codziennie dostajesz zestaw dobrany do Twoich braków i harmonogramu powtórek.'],
          ['3', 'Obserwuj postęp', 'Mastery, zeszyt błędów i prognoza E8 pokazują, czy idziesz w dobrą stronę.']]
          .map(([n, t, d]) => `<div class="card pad-lg">
              <div class="avatar" style="background:linear-gradient(135deg,var(--brand-500),var(--violet-500))">${n}</div>
              <div class="b" style="margin:12px 0 6px">${t}</div><p class="small muted">${d}</p></div>`).join('')}
          </div>
        </section>

        <section class="land-grid" style="margin-bottom:clamp(48px,10vw,110px)">
          <div>
            <span class="chip good">Dla rodzica</span>
            <h2 style="margin-top:14px">Wiesz, jak idą przygotowania — bez pytania „uczyłeś się?”</h2>
            <p class="hero-sub">Prosty raport zamiast setki wykresów: czy dziecko się uczy, czy robi postępy, z czym ma problem i jak wygląda gotowość do egzaminu.</p>
            <div class="row wrap" style="margin-top:22px;gap:10px">
              <button class="btn btn-primary" data-act="demo-login" data-role="parent">Zobacz panel rodzica (demo) →</button>
              <button class="btn btn-ghost" data-act="demo-login" data-role="teacher">Panel nauczyciela (demo)</button>
            </div>
            <p class="small muted" style="margin-top:10px">Konto rodzica i nauczyciela w Sowich Fiszkach widzi tu prawdziwe postępy swoich dzieci / uczniów.</p>
          </div>
          <div class="card pad-lg">
            <div class="spread"><div class="b">Kuba — przygotowanie do E8</div><span class="chip good">▲ +6 p.p.</span></div>
            <div class="grid g2" style="margin-top:16px">
              ${U.statCard({ label: 'Prognoza', value: '72%', emoji: '🎯' })}
              ${U.statCard({ label: 'Aktywność', value: '18/30 dni', emoji: '📅' })}
            </div>
            <div style="margin-top:14px">
              ${U.skillRow({ id: 'reading', pl: 'Reading', value: 86 })}
              ${U.skillRow({ id: 'language-use', pl: 'Środki językowe', value: 53 })}
            </div>
            <p class="small dim" style="margin-top:14px">„Największy potencjał poprawy wyniku znajduje się obecnie w środkach językowych.”</p>
          </div>
        </section>

        <section>
          <h2 class="center">Plany</h2>
          <p class="center muted" style="margin:12px 0 30px">Korepetycje to 80–150 zł za godzinę. Tu masz trenera na cały rok.</p>
          ${pricingGrid()}
          <p class="center tiny muted" style="margin-top:26px">
            E8 English nie jest produktem CKE i nie jest z nią powiązany. Aplikacja przygotowuje do egzaminu ósmoklasisty na podstawie autorskich materiałów.</p>
        </section>
        <footer class="center tiny muted" style="margin:40px 0 10px">
          <a href="app.html" class="sf-back">← Wróć do Sowie Fiszki</a>
          <div style="margin-top:12px">© 2026 Sowie Fiszki · <a href="egzaminy.html">🎓 Egzaminy</a> · <a href="regulamin.html">Regulamin</a> · <a href="polityka.html">Polityka prywatności</a></div>
        </footer>
      </div>`;
    }
  };

  function pricingGrid() {
    const p = CFG.PLANS;
    const info = CL() ? CL().planInfo() : { plan: st().profile.plan };
    const mine = isAccount() ? info.plan : (isDemo() ? st().profile.plan : null);
    const btn = (plan) => {
      if (mine === plan.id) return `<button class="btn btn-ghost btn-block" disabled>✓ Twój plan</button>`;
      if (plan.id === 'free') return `<button class="btn btn-ghost btn-block" data-act="choose-plan" data-plan="free">${isGuest() ? 'Zacznij za darmo' : 'Plan Free'}</button>`;
      const req = info.request && info.request.plan === plan.id;
      return `<button class="btn ${plan.id === 'premium' ? 'btn-primary' : 'btn-ghost'} btn-block" data-act="choose-plan" data-plan="${plan.id}">
        ${isDemo() ? 'Wybierz (demo)' : req ? '💬 Prośba wysłana' : isGuest() ? 'Wybierz ' + esc(plan.pl) : 'Poproś o ' + esc(plan.pl)}</button>`;
    };
    return `<div class="grid g3">
      ${[p.free, p.premium, p.family].map((plan) => `
        <div class="price-card ${plan.id === 'premium' ? 'pop' : ''}">
          <div><div class="b">${esc(plan.pl)}</div>
            <div class="price-val">${esc(plan.price)}</div></div>
          <div class="stack sm">${plan.features.map((f) => `<div class="feat"><span class="tick">✓</span>${esc(f)}</div>`).join('')}</div>
          ${btn(plan)}
        </div>`).join('')}
    </div>
    <p class="center tiny muted" style="margin-top:18px">E8 Premium to osobny plan, niezależny od Premium Sowich Fiszek. Każde konto ma raz 7 dni E8 Premium gratis.
      Płatność: po wysłaniu prośby administrator przesyła dane do przelewu w 💬 Wiadomościach i włącza plan po jej zaksięgowaniu.</p>`;
  }
  function myPlanCard() {
    if (!isAccount()) return '';
    const info = CL().planInfo();
    const until = info.until ? fmtDay(info.until) : '';
    const what = info.reason === 'admin' ? 'Konto administratora — wszystkie funkcje.'
      : info.reason === 'trial' ? `🎁 <b>E8 Premium gratis</b> do ${until}. Potem wracasz do planu Free (5 pytań dziennie), chyba że wybierzesz E8 Premium.`
      : info.reason === 'family' ? `⭐ <b>E8 Premium</b> w ramach planu E8 Family rodzica${until ? ' (do ' + until + ')' : ''}.`
      : info.plan !== 'free' ? `⭐ <b>${PLAN_PL[info.plan]}</b>${until ? ' do ' + until : ' (bezterminowo)'}.`
      : `🆓 <b>Plan Free</b> — 5 pytań dziennie i 1 krótki test w miesiącu.${info.trialUsed ? ' Darmowe 7 dni E8 Premium zostały już wykorzystane.' : ''}`;
    return `<div class="card pad-lg" style="margin-bottom:18px;border-color:var(--brand-500)">
      <div class="card-title">Twój plan</div>
      <p class="small" style="margin-top:8px">${what}</p>
      ${info.request ? `<p class="small muted" style="margin-top:8px">💬 Prośba o ${esc(PLAN_PL[info.request.plan] || info.request.plan)} wysłana ${fmtDay(info.request.created_at)} — odpowiedź przyjdzie w 💬 Wiadomościach w Sowich Fiszkach.</p>` : ''}
    </div>`;
  }

  views.pricing = {
    title: 'Cennik',
    render() {
      return `<div class="page-head"><div><h1>Plany i cennik</h1>
        <p class="sub">Darmowy plan też ma sens — Premium odblokowuje pełną personalizację, nie usuwa sztucznych blokad.</p></div></div>
        ${myPlanCard()}
        ${pricingGrid()}
        <div class="card pad-lg" style="margin-top:24px">
          <div class="card-title">Najczęstsze pytania</div>
          <div class="stack sm" style="margin-top:12px">
            ${[['Czy to materiały CKE?', 'Nie. Wszystkie zadania są autorskie i inspirowane FORMATEM egzaminu. Aplikacja nie jest powiązana z CKE.'],
        ['Czy prognoza jest gwarancją wyniku?', 'Nie. To model heurystyczny oparty na Twoich odpowiedziach i symulacjach. Pokazujemy zakres i poziom pewności.'],
        ['Gdzie zapisuje się postęp?', 'Po zalogowaniu na konto Sowie Fiszki — na koncie (widzisz go na każdym urządzeniu; rodzic i nauczyciel ucznia mogą go podejrzeć). Bez konta — tylko w tej przeglądarce; po zalogowaniu przeniesiemy go na konto.'],
        ['Jak zapłacić za E8 Premium?', 'Wyślij prośbę przyciskiem w cenniku. Administrator odpisze w 💬 Wiadomościach w Sowich Fiszkach z danymi do przelewu i włączy plan po jego zaksięgowaniu. Plan nie odnawia się sam.'],
        ['Czym różni się E8 Family?', 'E8 Family włączamy na koncie rodzica — E8 Premium dostają wtedy pierwsze 3 dzieci dodane w Panelu opiekuna Sowich Fiszek.']]
        .map(([q2, a]) => `<details class="disclosure"><summary>${esc(q2)}</summary><p class="small muted" style="margin-top:8px">${esc(a)}</p></details>`).join('')}
          </div></div>`;
    }
  };

  /* ===================================================================== *
   *  ZAKRES EGZAMINU — co jest sprawdzane, a czego nie ćwiczymy
   * ===================================================================== */
  views.scope = {
    title: 'Zakres egzaminu',
    render() {
      const cfg = CFG.EXAM_CONFIG;
      const g = C.SCOPE_GUIDE;
      const r = E.rollup(st().records);
      const outSkills = S.all.filter((n) => n.scope === 'out');
      const extSkills = S.all.filter((n) => n.scope === 'extended');
      return `
      <div class="page-head"><div>
        <h1>📋 Co jest na egzaminie?</h1>
        <p class="sub">Trening obejmuje wyłącznie materiał z zakresu egzaminu ósmoklasisty. Zagadnienia spoza zakresu są tu opisane, ale nie zabierają Ci czasu.</p>
      </div><span class="chip info">${esc(cfg.cefr)}</span></div>

      <div class="grid g4" style="margin-bottom:18px">
        ${U.statCard({ emoji: '⏱️', label: 'Czas', value: cfg.durationMinutes + ' min' })}
        ${U.statCard({ emoji: '🎯', label: 'Punkty', value: cfg.maxPoints, sub: cfg.closedPoints + ' zamknięte + ' + cfg.openPoints + ' otwarte' })}
        ${U.statCard({ emoji: '🧩', label: 'Sekcje', value: cfg.sections.length })}
        ${U.statCard({ emoji: '✍️', label: 'Wypowiedź', value: cfg.writingRules.minWords + '–' + cfg.writingRules.maxWords + ' słów', sub: cfg.writingRules.forms.join(' lub ') })}
      </div>

      <div class="grid g2" style="margin-bottom:18px">
        <div class="card pad-lg">
          <div class="card-title">Budowa arkusza</div>
          <div class="table-wrap" style="margin-top:12px">
            <table class="tbl"><thead><tr><th>Sekcja</th><th>Punkty</th><th>Udział</th><th>Twój poziom</th></tr></thead>
            <tbody>${cfg.sections.map((sec) => {
        const v = r[sec.skillRoot] ? r[sec.skillRoot].value : null;
        return `<tr><td>${esc(sec.pl)}${sec.note ? `<div class="tiny muted">${esc(sec.note)}</div>` : ''}</td>
                <td class="num b">${sec.points}</td><td class="num">${Math.round(sec.weight * 100)}%</td>
                <td>${U.masteryBadge(v)}</td></tr>`;
      }).join('')}</tbody></table>
          </div>
          <p class="small dim" style="margin-top:12px">${esc(g.level)}</p>
        </div>

        <div class="card pad-lg">
          <div class="card-title">✍️ Wypowiedź pisemna</div>
          <p class="small dim" style="margin-top:8px">${esc(g.writing)}</p>
          <div class="stack sm" style="margin-top:12px">
            ${cfg.writingRules.criteria.map((c2) => `<div class="spread"><span class="small">${esc(c2.pl)}</span><span class="chip">${c2.max} pkt</span></div>`).join('')}
          </div>
          <p class="tiny muted" style="margin-top:10px">${esc(cfg.writingRules.lengthNote)}</p>
          <button class="btn btn-ghost btn-block" style="margin-top:14px" data-act="go" data-route="writing">Otwórz Writing Lab →</button>
        </div>
      </div>

      <div class="grid g2" style="margin-bottom:18px">
        <div class="card pad-lg">
          <div class="card-title">✅ Gramatyka, którą ćwiczymy</div>
          <div class="stack md" style="margin-top:12px">
            ${g.grammar.map((grp) => `<div>
              <div class="tiny muted" style="text-transform:uppercase;letter-spacing:.06em;font-weight:700">${esc(grp.group)}</div>
              <div class="tag-list" style="margin-top:6px">${grp.items.map((i) => `<span class="chip good">${esc(i)}</span>`).join('')}</div>
            </div>`).join('')}
          </div>
        </div>
        <div class="stack md">
          <div class="card pad-lg" style="border-color:var(--rose-500)">
            <div class="card-title">🚫 Czego NIE ćwiczymy (i dlaczego)</div>
            <div class="stack sm" style="margin-top:10px">
              ${g.excluded.map((x) => `<div>
                <div class="small b">${esc(x.item)}</div>
                <div class="tiny muted">${esc(x.why)}</div></div>`).join('')}
            </div>
            <div class="divider"></div>
            <p class="tiny muted">W aplikacji oznaczone jako:
              ${outSkills.length ? outSkills.map((n) => `<span class="chip bad">${esc(n.pl)}</span>`).join(' ') : '—'}
              ${extSkills.length ? ' oraz materiał dodatkowy: ' + extSkills.map((n) => `<span class="chip warn">${esc(n.pl)}</span>`).join(' ') : ''}
            </p>
            <p class="tiny muted" style="margin-top:8px">Te zagadnienia nie trafiają do codziennego treningu ani do symulacji egzaminu i nie wpływają na prognozę wyniku. Możesz je przećwiczyć osobno z poziomu mapy umiejętności.</p>
          </div>
          <div class="card pad-lg">
            <div class="card-title">📚 Zakresy tematyczne słownictwa</div>
            <div class="tag-list" style="margin-top:10px">${g.vocabulary.map((v) => `<span class="chip">${esc(v)}</span>`).join('')}</div>
            <button class="btn btn-ghost btn-block" style="margin-top:14px" data-act="go" data-route="vocabulary">Zobacz swoje wyniki →</button>
          </div>
        </div>
      </div>

      <div class="grid g2">
        <div class="card pad-lg">
          <div class="card-title">💬 Funkcje językowe</div>
          <p class="small dim" style="margin-top:8px">${esc(g.functions)}</p>
          <button class="btn btn-ghost btn-block" style="margin-top:14px" data-act="go" data-route="functions">Ćwicz reakcje →</button>
        </div>
        <div class="card pad-lg">
          <div class="card-title">💡 Na co uważać</div>
          <ul class="stack sm" style="margin-top:10px">
            ${g.tips.map((t) => `<li class="small dim">• ${esc(t)}</li>`).join('')}
          </ul>
        </div>
      </div>
      ${U.disclaimer(g.sources)}`;
    }
  };

  /* ===================================================================== *
   *  ONBOARDING + DIAGNOSTIC
   * ===================================================================== */
  const onboarding = {
    step: 0, data: { name: '', target: 80, minutes: 12, examDate: null },
    steps: 5,
    start() { this.step = 0; this.data.examDate = st().profile.examDate; global.E8.app.go('onboarding'); },
    render() {
      const pct = Math.round((this.step / this.steps) * 100);
      const body = [this.s0, this.s1, this.s2, this.s3, this.s4][this.step].call(this);
      return `<div class="trainer fade-in" style="padding-top:24px">
        <div class="bar" style="margin-bottom:26px"><i style="width:${pct}%;background:linear-gradient(90deg,var(--brand-500),var(--mint-500))" ></i></div>
        <div class="card pad-lg">${body}</div>
      </div>`;
    },
    s0() {
      return `<div class="center stack md">
        <div style="font-size:3rem">👋</div>
        <h1>Cześć! Przygotujmy Twój plan do E8.</h1>
        <p class="muted">Zajmie to około minuty. Potem krótka diagnoza — dzięki niej nie będziesz tracić czasu na to, co już umiesz.</p>
        <label class="field" style="text-align:left;margin-top:10px"><span>Jak masz na imię?</span>
          <input class="input-line" id="ob-name" placeholder="np. Kuba" value="${esc(this.data.name)}" maxlength="20"></label>
        <button class="btn btn-primary btn-lg btn-block" data-act="ob-next">Zaczynamy →</button>
        <p class="tiny muted">Nie prosimy o nazwisko, adres ani szkołę. Zbieramy tylko to, co potrzebne do nauki.</p>
      </div>`;
    },
    s1() {
      return `<div class="stack md">
        <h2>Jaki wynik chcesz osiągnąć?</h2>
        <p class="muted small">Cel możesz zmienić w każdej chwili.</p>
        <div class="grid g3">${[60, 70, 80, 90, 95].map((v) => `
          <button class="btn ${this.data.target === v ? 'btn-primary' : 'btn-ghost'} btn-lg" data-act="ob-target" data-v="${v}">${v}%${v === 95 ? '+' : ''}</button>`).join('')}</div>
        <div class="row" style="justify-content:space-between"><button class="btn btn-ghost" data-act="ob-back">← Wstecz</button>
          <button class="btn btn-primary" data-act="ob-next">Dalej →</button></div>
      </div>`;
    },
    s2() {
      return `<div class="stack md">
        <h2>Ile chcesz ćwiczyć dziennie?</h2>
        <p class="muted small">Krótko, ale regularnie działa lepiej niż raz w tygodniu przez godzinę.</p>
        <div class="grid g4">${[5, 10, 15, 20].map((v) => `
          <button class="btn ${this.data.minutes === v ? 'btn-primary' : 'btn-ghost'} btn-lg" data-act="ob-minutes" data-v="${v}">${v} min</button>`).join('')}</div>
        <div class="row" style="justify-content:space-between"><button class="btn btn-ghost" data-act="ob-back">← Wstecz</button>
          <button class="btn btn-primary" data-act="ob-next">Dalej →</button></div>
      </div>`;
    },
    s3() {
      return `<div class="stack md">
        <h2>Kiedy piszesz egzamin?</h2>
        <label class="field"><span>Data egzaminu</span>
          <input class="input-line" type="date" id="ob-date" value="${esc(this.data.examDate || '')}"></label>
        <p class="tiny muted">Na tej podstawie policzymy, ile czasu zostało i jak rozłożyć naukę.</p>
        <div class="row" style="justify-content:space-between"><button class="btn btn-ghost" data-act="ob-back">← Wstecz</button>
          <button class="btn btn-primary" data-act="ob-next">Dalej →</button></div>
      </div>`;
    },
    s4() {
      return `<div class="center stack md">
        <div style="font-size:3rem">🧪</div>
        <h2>Najpierw sprawdźmy, co już potrafisz</h2>
        <p class="muted">Około 20 zadań z różnych obszarów. Bez ocen i bez presji — to tylko punkt startowy.<br>
          Nie pokazujemy poprawnych odpowiedzi w trakcie, żeby pomiar był rzetelny.</p>
        <button class="btn btn-primary btn-lg btn-block" data-act="ob-diagnostic">Rozpocznij diagnozę</button>
        <button class="btn btn-ghost btn-block" data-act="ob-skip">Pomiń — chcę od razu ćwiczyć</button>
      </div>`;
    },
    next() {
      if (this.step === 0) {
        const el = U.$('#ob-name');
        this.data.name = (el && el.value.trim()) || 'Uczeń';
      }
      if (this.step === 3) {
        const el = U.$('#ob-date');
        if (el && el.value) this.data.examDate = el.value;
      }
      this.step = Math.min(this.steps - 1, this.step + 1);
      global.E8.app.rerender();
    },
    back() { this.step = Math.max(0, this.step - 1); global.E8.app.rerender(); },
    commit() {
      ST.actions.setProfile({
        name: this.data.name || 'Uczeń', targetScore: this.data.target,
        dailyMinutes: this.data.minutes, examDate: this.data.examDate, onboarded: true
      });
      ST.analytics.track('signup_completed', { target: this.data.target });
    }
  };
  global.E8.onboarding = onboarding;
  views.onboarding = { title: 'Start', standalone: true, render() { return onboarding.render(); } };

  /* --------------------------- DIAGNOSTIC TEST -------------------------- */
  const diagnostic = {
    active: null,
    build() {
      const used = new Set();
      const seen = E.seenMap(ST.state);
      const items = [];
      const plan = [
        ['grammar.tenses', 5], ['grammar.structures', 2], ['grammar.determiners', 1], ['grammar.prepositions', 1],
        ['vocabulary', 3], ['functions', 3], ['language-use', 2], ['reading', 2], ['listening', 1]
      ];
      plan.forEach(([skillId, n]) => {
        for (let i = 0; i < n; i++) {
          const diff = 1 + (i % 4);
          const qq = E.pickQuestion(skillId, { used, seen, difficulty: diff });
          if (qq) { used.add(qq.id); items.push(qq); }
        }
      });
      return items;
    },
    start() {
      const items = this.build();
      this.active = { items, index: 0, results: [], startedAt: Date.now() };
      ST.analytics.track('diagnostic_started', { count: items.length });
      global.E8.app.setFocusMode(true);
      this.render();
    },
    render() {
      const a = this.active;
      if (!a) return;
      if (a.index >= a.items.length) return this.finish();
      const q = a.items[a.index];
      const pct = Math.round((a.index / a.items.length) * 100);
      U.$('#main').innerHTML = `
        <div class="trainer fade-in">
          <div class="trainer-top">
            <span class="chip brand">🧪 Diagnoza</span>
            <div class="bar thick" style="flex:1"><i style="width:${pct}%;background:linear-gradient(90deg,var(--brand-500),var(--mint-500))"></i></div>
            <span class="b small num">${a.index + 1}/${a.items.length}</span>
          </div>
          ${q.passageId ? `<details class="disclosure" open style="margin-bottom:12px"><summary>📖 Tekst</summary>
            <div class="passage small" style="margin-top:10px">${Q.passageHTML(E.passage(q.passageId).text)}</div></details>` : ''}
          ${q.audioId ? `<div class="player" style="margin-bottom:12px">
            <button class="play-btn" data-act="tts-play" data-audio="${esc(q.audioId)}">▶</button>
            <div style="flex:1"><div class="b small">${esc(E.audio(q.audioId).title)}</div>
            <div class="wave" id="wave">${Array.from({ length: 20 }, () => '<i></i>').join('')}</div></div></div>` : ''}
          <div class="q-card" id="q-host">${Q.render(q)}</div>
          <div class="trainer-actions">
            <button class="btn btn-primary btn-lg btn-block" id="main-action" disabled data-act="diag-next">DALEJ</button>
            <p class="tiny muted center" style="margin-top:8px">Nie znasz odpowiedzi? Zgadnij — to też informacja dla systemu.</p>
          </div>
        </div>`;
      const btn = U.$('#main-action');
      a.controller = new Q.Controller(U.$('#q-host'), q, (ready) => { btn.disabled = !ready; });
      a.controller.focusFirst();
      a.shownAt = Date.now();
    },
    submit() {
      const a = this.active;
      const q = a.items[a.index];
      if (!a.controller.isReady()) return;
      const res = E.checkAnswer(q, a.controller.response);
      ST.actions.recordAttempt({
        question: q, response: a.controller.response, isCorrect: res.isCorrect, partial: res.partial,
        confidence: null, responseMs: Date.now() - a.shownAt, source: 'diagnostic'
      });
      a.results.push({ q, res });
      a.index++;
      this.render();
    },
    finish() {
      const a = this.active;
      const r = E.rollup(st().records);
      const correct = a.results.filter((x) => x.res.isCorrect).length;
      const areas = S.areas.map((n) => ({ node: n, value: r[n.id] ? r[n.id].value : null })).filter((x) => x.value != null);
      const sorted = areas.slice().sort((x, y) => y.value - x.value);
      const prio = E.priorityList(st(), {}).filter((p) => p.attempts > 0).slice(0, 3);
      const f = E.forecast(st());
      ST.analytics.track('diagnostic_completed', { correct, total: a.items.length });
      U.$('#main').innerHTML = `
        <div class="trainer fade-in">
          <div class="card pad-lg center" style="background:linear-gradient(135deg,var(--brand-700),var(--violet-500));color:#fff;border:none">
            <div style="font-size:2.6rem">🧭</div>
            <h1>Twój profil startowy</h1>
            <p style="color:rgba(255,255,255,.85)">${correct}/${a.items.length} poprawnych odpowiedzi</p>
            ${f.ready ? `<div style="margin-top:16px">${U.ring({ value: f.value, size: 120, stroke: 11, color: '#fff', track: 'rgba(255,255,255,.25)', label: 'wstępna prognoza' })}</div>
              <p class="tiny" style="color:rgba(255,255,255,.8);margin-top:8px">Pewność prognozy: niska — potrzebujemy więcej danych.</p>` : ''}
          </div>
          <div class="card pad-lg" style="margin-top:16px">
            <div class="card-title">Twoje obszary</div>
            <div style="margin-top:8px">${areas.map((x) => U.skillRow({ id: x.node.id, pl: x.node.icon + ' ' + x.node.pl, value: x.value })).join('')}</div>
          </div>
          <div class="grid g2" style="margin-top:16px">
            <div class="card"><div class="card-title">🟢 Mocne strony</div>
              <ul class="stack sm" style="margin-top:10px">${sorted.slice(0, 3).map((x) => `<li class="small">• ${esc(x.node.pl)} — ${x.value}%</li>`).join('')}</ul></div>
            <div class="card"><div class="card-title">🔴 Największy potencjał poprawy</div>
              <ul class="stack sm" style="margin-top:10px">${prio.map((p) => `<li class="small">• ${esc(S.label(p.skillId))}${p.mastery != null ? ' — ' + p.mastery + '%' : ''}</li>`).join('') || '<li class="small muted">Zbieramy dane…</li>'}</ul></div>
          </div>
          <button class="btn btn-primary btn-lg btn-block" style="margin-top:18px" data-act="diag-done">Utwórz mój plan →</button>
        </div>`;
      U.animateRings(U.$('#main'));
      this.active = null;
    }
  };
  global.E8.diagnostic = diagnostic;

  /* ===================================================================== *
   *  PARENT DASHBOARD
   * ===================================================================== */
  function accuracyOf(s, days) {
    let a = 0, c = 0;
    for (let i = 0; i < (days || 30); i++) {
      const d = s.stats.days[E.util.dayKey(new Date(Date.now() - i * E.util.DAY))];
      if (d) { a += d.answers || 0; c += d.correct || 0; }
    }
    return a ? Math.round(100 * c / a) : null;
  }
  function daysToExamOf(s) {
    const d = s.profile.examDate ? new Date(s.profile.examDate).getTime() : null;
    return d ? Math.max(0, Math.ceil((d - Date.now()) / E.util.DAY)) : null;
  }
  function peopleProblem(err) {
    return err === 'migration'
      ? U.emptyState('🛠️', 'Panel jeszcze nieaktywny', 'Administrator musi uruchomić migrację #110 (e8-english.sql) w Supabase.')
      : U.emptyState('☁️', 'Nie udało się wczytać danych', 'Sprawdź internet i spróbuj ponownie.') + '<div class="center" style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-act="people-refresh">↻ Spróbuj ponownie</button></div>';
  }
  const loadingCard = (t) => `<div class="card pad-lg center"><p class="small muted">⏳ ${esc(t)}</p></div>`;

  views.parent = {
    title: 'Panel rodzica',
    childIndex: 0,
    children() {
      if (isAccount()) {
        const P = CL().peopleNow();
        if (P.loading) return { loading: true, list: [] };
        if (P.error) return { error: P.error, list: [] };
        return { list: P.children.map((c) => ({ name: c.login || 'Dziecko', state: c.state, live: false, real: true, plan: c.plan, updatedAt: c.updated_at })) };
      }
      return { list: [{ name: st().profile.name, state: st(), live: true }, { name: 'Ola', state: ST.demo.demoSibling(), live: false }] };
    },
    head(kids) {
      return `<div class="page-head">
        <div><h1>👨‍👩‍👦 Panel rodzica</h1>
          <p class="sub">Cztery pytania, na które odpowiada ten ekran: czy się uczy, czy robi postępy, z czym ma problem i jak wygląda gotowość do E8.</p></div>
        <div class="pill-tabs">
          ${kids.map((k, i) => `<button data-act="parent-child" data-i="${i}" class="${i === Math.min(this.childIndex, kids.length - 1) ? 'active' : ''}">${esc(k.name)}</button>`).join('')}
          <button data-act="parent-add">+ Dodaj dziecko</button>
          ${isAccount() ? '<button data-act="people-refresh" title="Odśwież dane">↻</button>' : ''}
        </div>
      </div>`;
    },
    render() {
      const res = this.children();
      if (res.loading) return this.head([]) + loadingCard('Wczytuję postępy dzieci…');
      if (res.error) return this.head([]) + peopleProblem(res.error);
      const kids = res.list;
      if (!kids.length) {
        return this.head([]) + `<div class="card pad-lg">
          ${U.emptyState('👨‍👩‍👦', 'Nie masz jeszcze dodanych dzieci', 'Dodaj dziecko w Sowich Fiszkach (Panel opiekuna → ➕ Dodaj dziecko, jednorazowy kod z konta dziecka). Jego postęp w E8 English pojawi się tutaj.')}
          <div class="center" style="margin-top:12px"><a class="btn btn-primary" href="app.html">🦉 Otwórz Sowie Fiszki</a></div></div>`;
      }
      const kid = kids[Math.min(this.childIndex, kids.length - 1)];
      if (kid.real && !kid.state) {
        return this.head(kids) + `<div class="card pad-lg">
          ${U.emptyState('🌱', esc(kid.name) + ' jeszcze nie zaczął(-ęła) E8 English', 'Podeślij dziecku link sowiefiszki.com/E8English — po zalogowaniu na swoje konto Sowie Fiszki jego postępy pojawią się tutaj.')}</div>`;
      }
      const s = kid.live ? ST.enrich() : kid.state;
      const r = kid.real ? s._rollup : E.rollup(s.records);
      const f = E.forecast(s);
      const trend = E.forecastTrend(s, 30);
      const proj = E.projection(s, { daysToExam: kid.live ? ST.derived.daysToExam() : daysToExamOf(s) });
      const areas = S.areas.map((n) => ({ node: n, value: r[n.id] ? r[n.id].value : null })).filter((x) => x.value != null).sort((a, b) => b.value - a.value);
      const strong = areas.slice(0, 2), weak = areas.slice(-2).reverse();
      const prio = E.priorityList(s, { rollup: r }).filter((p) => p.attempts >= 2).slice(0, 3);
      const active30 = s.stats.activeDaysLast30 || 0;
      const avgMin = s.stats.avgMinutesPerActiveDay || 0;
      const acc = kid.live ? ST.derived.accuracy(30) : accuracyOf(s, 30);

      return `
      ${this.head(kids)}

      ${!kid.live && !kid.real ? '<div class="card tight" style="margin-bottom:16px;border-style:dashed"><p class="small">👀 Drugie dziecko to profil demonstracyjny, pokazujący działanie przełącznika dzieci.</p></div>' : ''}
      ${kid.real ? `<div class="card tight" style="margin-bottom:16px"><p class="small">🕒 Ostatnia nauka: <b>${s.lastAt ? fmtDay(s.lastAt) : (kid.updatedAt ? fmtDay(kid.updatedAt) : '—')}</b>
        · Plan: <b>${esc(PLAN_PL[kid.plan] || 'Free')}</b> · Błędy do powtórki: <b>${s.mistakesOpen || 0}</b></p></div>` : ''}

      <div class="grid g4" style="margin-bottom:18px">
        <div class="card tight hero-forecast">
          <div class="stat"><span class="stat-label">Prognoza E8</span>
            <span class="stat-value">${f.ready ? f.value + '%' : '—'}</span>
            <span class="stat-sub">${trend ? (trend.delta >= 0 ? '▲ ' : '▼ ') + fmt.pp(trend.delta) + ' / 30 dni' : 'zbieramy dane'}</span></div>
        </div>
        ${U.statCard({ emoji: '📅', label: 'Aktywność', value: active30 + ' / 30 dni', sub: 'ostatnie 30 dni' })}
        ${U.statCard({ emoji: '⏱️', label: 'Średni czas', value: avgMin + ' min', sub: 'dziennie w dni nauki' })}
        ${U.statCard({ emoji: '✅', label: 'Poprawność', value: acc != null ? acc + '%' : (s.stats.totalAnswers ? Math.round(100 * s.stats.totalCorrect / s.stats.totalAnswers) + '%' : '—'), sub: s.stats.totalAnswers + ' zadań łącznie' })}
      </div>

      <div class="grid g2" style="margin-bottom:18px">
        <div class="card pad-lg">
          <div class="card-title">Czy ${esc(kid.name)} robi postępy?</div>
          ${(s.forecastHistory || []).length >= 2
          ? `<div style="margin-top:12px">${U.lineChart({ points: s.forecastHistory.slice(-20).map((h) => ({ y: h.value, label: fmt.date(h.at) })), color: 'var(--brand-500)' })}</div>`
          : U.emptyState('📈', 'Za mało danych', 'Wykres pojawi się po kilku sesjach nauki.')}
          <div class="divider"></div>
          <div class="spread"><span class="small">Cel ustawiony przez ucznia</span><span class="b">${s.profile.targetScore}%</span></div>
          ${U.bar(f.ready ? Math.min(100, f.value / s.profile.targetScore * 100) : 0, { color: 'var(--mint-500)' })}
        </div>
        <div class="card pad-lg">
          <div class="card-title">Z czym ma problem?</div>
          <div style="margin-top:10px">
            <div class="tiny muted" style="margin-bottom:4px">MOCNE STRONY</div>
            ${strong.map((x) => U.skillRow({ id: x.node.id, pl: x.node.pl, value: x.value })).join('')}
            <div class="tiny muted" style="margin:14px 0 4px">WYMAGA PRACY</div>
            ${weak.map((x) => U.skillRow({ id: x.node.id, pl: x.node.pl, value: x.value })).join('')}
          </div>
        </div>
      </div>

      <div class="grid g2" style="margin-bottom:18px">
        <div class="card pad-lg" style="border-color:var(--brand-500)">
          <div class="card-title">🧭 Rekomendacja</div>
          ${prio.length ? `<p class="small dim" style="margin-top:10px">
            Największy potencjał poprawy wyniku ${esc(kid.name)} znajduje się obecnie w obszarze
            <b>${esc(S.areaOf(prio[0].skillId).pl)}</b>, szczególnie: ${prio.map((p) => '<b>' + esc(S.label(p.skillId)) + '</b>').join(', ')}.</p>
            <p class="small dim" style="margin-top:8px">${trend && trend.delta > 0
            ? `W ostatnich 30 dniach prognoza wzrosła o ${fmt.pp(trend.delta)}.`
            : 'Na razie nie mamy jeszcze danych o zmianie w tym obszarze.'}</p>
            <p class="tiny muted" style="margin-top:10px">Na podstawie wyników ucznia (heurystyka aplikacji, nie ocena nauczyciela).</p>`
          : '<p class="small muted" style="margin-top:10px">Za mało danych, aby sformułować rekomendację. Zachęć dziecko do pierwszego treningu.</p>'}
        </div>
        <div class="card pad-lg">
          <div class="card-title">📄 Raport tygodniowy</div>
          ${weeklyReport(s)}
          <p class="tiny muted" style="margin-top:10px">Raport wyświetlany w aplikacji. Architektura przewiduje wysyłkę e-mail — nie jest jeszcze włączona.</p>
        </div>
      </div>

      <div class="grid g2">
        <div class="card pad-lg">
          <div class="card-title">🗓️ Regularność nauki</div>
          <div style="margin-top:14px">${U.activityCalendar(s.stats.days, 63)}</div>
        </div>
        <div class="card pad-lg">
          <div class="card-title">🔮 Ile jeszcze można poprawić?</div>
          ${proj ? `<div class="grid g3" style="margin-top:14px">
            <div class="card tight center"><div class="stat-label">Teraz</div><div class="stat-value sm">${proj.now}%</div></div>
            <div class="card tight center"><div class="stat-label">Obecne tempo</div><div class="stat-value sm" style="color:var(--amber-600)">${proj.currentPace}%</div></div>
            <div class="card tight center"><div class="stat-label">15 min dziennie</div><div class="stat-value sm" style="color:var(--mint-600)">${proj.with15}%</div></div>
          </div>
          <p class="tiny muted" style="margin-top:12px">Szacunek na podstawie tempa nauki i ${fmt.days(proj.daysLeft)} do egzaminu. Nie jest to obietnica wyniku.</p>` : '<p class="small muted">Za mało danych.</p>'}
        </div>
      </div>`;
    }
  };

  function weeklyReport(s) {
    const now = new Date();
    const start = new Date(now.getTime() - 6 * E.util.DAY);
    let answers = 0, correct = 0, minutes = 0, days = 0;
    for (let i = 0; i < 7; i++) {
      const k = E.util.dayKey(new Date(now.getTime() - i * E.util.DAY));
      const d = s.stats.days[k];
      if (d) { answers += d.answers; correct += d.correct; minutes += d.minutes || 0; if (d.answers) days++; }
    }
    let prevA = 0, prevC = 0;
    for (let i = 7; i < 14; i++) {
      const k = E.util.dayKey(new Date(now.getTime() - i * E.util.DAY));
      const d = s.stats.days[k];
      if (d) { prevA += d.answers; prevC += d.correct; }
    }
    const acc = answers ? Math.round(100 * correct / answers) : null;
    const prevAcc = prevA ? Math.round(100 * prevC / prevA) : null;
    if (!answers) return '<p class="small muted" style="margin-top:10px">W tym tygodniu nie było jeszcze nauki.</p>';
    return `<div class="stack sm" style="margin-top:12px">
      <div class="tiny muted">${fmt.date(start)} – ${fmt.date(now)}</div>
      <div class="spread"><span class="small">⏱ Czas nauki</span><span class="b">${fmt.minutes(minutes)}</span></div>
      <div class="spread"><span class="small">✅ Wykonane zadania</span><span class="b">${answers}</span></div>
      <div class="spread"><span class="small">🎯 Poprawność</span><span class="b">${prevAcc != null ? prevAcc + '% → ' : ''}${acc}%</span></div>
      <div class="spread"><span class="small">📅 Dni aktywne</span><span class="b">${days} / 7</span></div>
      <div class="spread"><span class="small">🔥 Seria</span><span class="b">${s.streak.current} dni</span></div>
    </div>`;
  }

  /* ===================================================================== *
   *  TEACHER DASHBOARD
   * ===================================================================== */
  views.teacher = {
    title: 'Panel nauczyciela',
    classId: null,
    data() {
      if (isAccount()) {
        const P = CL().peopleNow();
        if (P.loading) return { loading: true };
        if (P.error) return { error: P.error };
        let list = P.students;
        if (this.classId) list = list.filter((x) => (x.classes || []).indexOf(this.classId) >= 0);
        return {
          real: true, classes: P.classes, total: P.total, all: P.students.length,
          list: list.filter((x) => x.state).map((x) => ({
            id: x.id, name: x.login || 'uczeń', state: x.state, rollup: x.state._rollup, forecast: E.forecast(x.state),
            activeDays: x.state.stats.activeDaysLast30 || 0, lastAt: x.state.lastAt || x.updated_at
          }))
        };
      }
      return { real: false, list: ST.demo.demoClass() };
    },
    head(sub, d) {
      return `<div class="page-head"><div>
        <h1>👩‍🏫 Panel nauczyciela</h1>
        <p class="sub">${sub}</p></div>
        ${d && d.real ? `<div class="pill-tabs">
          ${(d.classes || []).length ? `<button data-act="teacher-class" data-class="" class="${!this.classId ? 'active' : ''}">Wszyscy</button>
            ${d.classes.map((c) => `<button data-act="teacher-class" data-class="${esc(c.id)}" class="${this.classId === c.id ? 'active' : ''}">${esc(c.name)}</button>`).join('')}` : ''}
          <button data-act="people-refresh" title="Odśwież dane">↻</button></div>` : ''}</div>`;
    },
    render() {
      const d = this.data();
      if (d.loading) return this.head('Wczytuję postępy uczniów…') + loadingCard('Wczytuję postępy uczniów…');
      if (d.error) return this.head('') + peopleProblem(d.error);
      const cls = d.list;
      const sub = d.real
        ? `${d.all} z ${d.total} ${d.total === 1 ? 'ucznia' : 'uczniów'} korzysta z E8 English · dane z kont uczniów (tylko podgląd)`
        : `Klasa 8A · ${cls.length} uczniów · dane demonstracyjne`;
      if (!cls.length) {
        return this.head(sub, d) + `<div class="card pad-lg">${U.emptyState('🧑‍🎓', this.classId ? 'W tej klasie nikt jeszcze nie ćwiczy w E8 English' : 'Twoi uczniowie jeszcze nie ćwiczą w E8 English',
          'Podaj uczniom link sowiefiszki.com/E8English — po zalogowaniu na konta Sowie Fiszki (utworzone przez Ciebie albo w Twoich klasach) ich postępy pojawią się tutaj.')}</div>`;
      }
      const heatSkills = ['grammar.tenses.present-perfect', 'grammar.tenses.past-simple', 'language-use.transformations', 'functions.reactions', 'reading', 'listening'];
      const weakOnPP = cls.filter((c) => (c.rollup['grammar.tenses.present-perfect'] || {}).value < 50);
      return `
      ${this.head(sub, d)}

      <div class="grid g4" style="margin-bottom:18px">
        ${U.statCard({ emoji: '🎯', label: 'Średnia prognoza', value: Math.round(cls.reduce((a, c) => a + (c.forecast.value || 0), 0) / cls.length) + '%' })}
        ${U.statCard({ emoji: '⚠️', label: 'Poniżej 60%', value: cls.filter((c) => (c.forecast.value || 0) < 60).length + ' uczniów' })}
        ${U.statCard({ emoji: '📅', label: 'Aktywni w tym mies.', value: cls.filter((c) => c.activeDays >= 10).length + '/' + cls.length })}
        ${U.statCard({ emoji: '🔴', label: 'Problem: Present Perfect', value: weakOnPP.length + ' uczniów' })}
      </div>

      <div class="card pad-lg" style="margin-bottom:18px">
        <div class="spread"><div class="card-title" style="margin:0">Uczniowie</div>
          ${d.real ? '<span class="tiny muted">Aktywność = dni nauki w ostatnich 30 dniach</span>' : `<button class="btn btn-sm btn-primary" data-act="teacher-assign" data-skill="grammar.tenses.present-perfect">
            Utwórz zadanie dla ${weakOnPP.length} uczniów z Present Perfect</button>`}</div>
        <div class="table-wrap" style="margin-top:14px">
          <table class="tbl"><thead><tr>
            <th>Uczeń</th><th>Prognoza</th><th>Czytanie</th><th>Słuchanie</th><th>Funkcje</th><th>Środki jęz.</th><th>Pisanie</th><th>Aktywność</th>${d.real ? '<th>Ostatnio</th>' : ''}
          </tr></thead><tbody>
            ${cls.map((c) => {
        const g = (id) => { const v = (c.rollup[id] || {}).value; return v == null ? '—' : v; };
        return `<tr>
                <td class="b">${esc(c.name)}</td>
                <td>${U.masteryBadge(c.forecast.value)}</td>
                <td class="num">${g('reading')}</td><td class="num">${g('listening')}</td>
                <td class="num">${g('functions')}</td><td class="num">${g('language-use')}</td>
                <td class="num">${g('writing')}</td>
                <td class="num">${c.activeDays}/30</td>${d.real ? `<td class="tiny">${c.lastAt ? new Date(c.lastAt).toLocaleDateString('pl-PL') : '—'}</td>` : ''}</tr>`;
      }).join('')}
          </tbody></table>
        </div>
      </div>

      <div class="card pad-lg">
        <div class="card-title">🔥 Heatmapa klasy</div>
        <p class="tiny muted">Kliknij komórkę, aby zobaczyć szczegóły umiejętności.</p>
        <div class="table-wrap" style="margin-top:14px">
          <table class="tbl"><thead><tr><th>Umiejętność</th>${cls.map((c) => `<th>${esc(c.name.split(' ')[0])}</th>`).join('')}</tr></thead>
          <tbody>${heatSkills.map((sid) => `<tr><td class="b">${esc(S.label(sid))}</td>
            ${cls.map((c) => {
        const v = (c.rollup[sid] || {}).value;
        const lvl = E.masteryLevel(v);
        return `<td><button data-act="skill-detail" data-skill="${esc(sid)}" title="${esc(c.name)}: ${v == null ? 'brak' : v + '%'}"
                style="width:100%;padding:6px;border-radius:8px;background:${v == null ? 'var(--surface-3)' : lvl.color};color:#fff;font-weight:800;font-size:.78rem">
                ${v == null ? '—' : v}</button></td>`;
      }).join('')}</tr>`).join('')}</tbody></table>
        </div>
      </div>`;
    }
  };

  /* ===================================================================== *
   *  ADMIN (question / skill management — MVP)
   * ===================================================================== */
  views.admin = {
    title: 'Admin',
    filter: '',
    render() {
      const pool = E.pool;
      const f = this.filter.toLowerCase();
      const list = pool.filter((q) => !f || q.id.toLowerCase().includes(f) || (q.prompt || '').toLowerCase().includes(f) || q.primarySkillId.includes(f)).slice(0, 40);
      const stats = {};
      st().attempts.forEach((a) => {
        stats[a.questionId] = stats[a.questionId] || { n: 0, ok: 0, ms: 0 };
        stats[a.questionId].n++; if (a.isCorrect) stats[a.questionId].ok++;
        stats[a.questionId].ms += a.responseMs || 0;
      });
      const types = {};
      pool.forEach((q) => { types[q.type] = (types[q.type] || 0) + 1; });
      const reports = st().analytics.filter((a) => a.event === 'question_reported');

      return `
      <div class="page-head"><div><h1>🛠️ Panel administratora</h1>
        <p class="sub">Bank zadań, taksonomia umiejętności i konfiguracja egzaminu.</p></div></div>

      <div class="grid g4" style="margin-bottom:18px">
        ${U.statCard({ emoji: '📦', label: 'Zadania', value: pool.length })}
        ${U.statCard({ emoji: '🧩', label: 'Umiejętności', value: S.all.length })}
        ${U.statCard({ emoji: '🧪', label: 'Typy zadań', value: Object.keys(types).length })}
        ${U.statCard({ emoji: '⚠️', label: 'Zgłoszenia', value: reports.length })}
      </div>

      <div class="card pad-lg" style="margin-bottom:18px">
        <div class="spread wrap"><div class="card-title" style="margin:0">Bank zadań</div>
          <input class="input-line" style="max-width:280px" placeholder="Szukaj po id, treści, umiejętności…" data-act="admin-filter" value="${esc(this.filter)}"></div>
        <div class="table-wrap" style="margin-top:14px">
          <table class="tbl"><thead><tr><th>ID</th><th>Typ</th><th>Umiejętność</th><th>Trud.</th><th>Sekcja</th><th>Status</th><th>Prób</th><th>% popr.</th><th></th></tr></thead>
          <tbody>${list.map((q) => {
        const s2 = stats[q.id];
        return `<tr>
              <td class="tiny">${esc(q.id)}</td><td><span class="chip">${esc(q.type)}</span></td>
              <td class="tiny">${esc(S.label(q.primarySkillId))}</td>
              <td class="num">${q.difficulty}</td><td class="tiny">${esc(q.section || '—')}</td>
              <td><span class="chip ${q.status === 'published' ? 'good' : 'warn'}">${esc(q.status)}</span></td>
              <td class="num">${s2 ? s2.n : 0}</td>
              <td class="num">${s2 && s2.n ? Math.round(100 * s2.ok / s2.n) + '%' : '—'}</td>
              <td><button class="btn btn-sm btn-ghost" data-act="admin-view" data-qid="${esc(q.id)}">Podgląd</button></td></tr>`;
      }).join('')}</tbody></table>
        </div>
        <p class="tiny muted" style="margin-top:10px">Edycja zadań w wersji demo jest podglądowa. W wersji z bazą danych: CRUD + wersjonowanie statusu (draft → reviewed → published → archived) i soft-delete zadań z historią prób.</p>
      </div>

      <div class="grid g2">
        <div class="card pad-lg">
          <div class="card-title">Konfiguracja egzaminu</div>
          <div class="table-wrap" style="margin-top:12px"><table class="tbl">
            <tbody>
              <tr><td>id</td><td class="b">${esc(CFG.EXAM_CONFIG.id)}</td></tr>
              <tr><td>examYear</td><td class="b">${CFG.EXAM_CONFIG.examYear}</td></tr>
              <tr><td>status</td><td><span class="chip good">${esc(CFG.EXAM_CONFIG.status)}</span></td></tr>
              <tr><td>wersja</td><td class="b">${CFG.EXAM_CONFIG.version}</td></tr>
              <tr><td>obowiązuje od</td><td class="b">${esc(CFG.EXAM_CONFIG.effectiveFrom)}</td></tr>
              <tr><td>needsOfficialVerification</td><td><span class="chip warn">true</span></td></tr>
            </tbody></table></div>
        </div>
        <div class="card pad-lg">
          <div class="card-title">Rozkład zadań</div>
          <div style="margin-top:12px">${U.barChart({
        bars: Object.keys(types).map((t) => ({ label: t, short: t, value: types[t], color: 'var(--brand-500)' })), unit: ''
      })}</div>
        </div>
      </div>`;
    }
  };

  /* ===================================================================== *
   *  PROFILE / SETTINGS
   * ===================================================================== */
  views.profile = {
    title: 'Profil',
    render() {
      const s = st();
      const lvl = E.levelFor(s.xp);
      return `
      <div class="page-head"><div><h1>⚙️ Profil i ustawienia</h1>
        <p class="sub">${isAccount() ? 'Postęp zapisuje się na Twoim koncie Sowie Fiszki' + (CL().user && CL().user.login ? ' (' + esc(CL().user.login) + ')' : '') + '.'
          : isDemo() ? 'Podgląd demo — przykładowe dane, nic nie zapisuje się na koncie.'
          : 'Bez konta postęp zapisuje się tylko w tej przeglądarce.'}</p></div></div>

      <div class="grid g2">
        <div class="card pad-lg">
          <div class="card-title">Uczeń</div>
          <div class="stack md" style="margin-top:14px">
            <label class="field"><span>Imię</span><input class="input-line" data-act="prof-name" value="${esc(s.profile.name)}"></label>
            <label class="field"><span>Data egzaminu</span><input class="input-line" type="date" data-act="prof-date" value="${esc(s.profile.examDate || '')}"></label>
            <label class="field"><span>Cel procentowy: <b data-target-label>${s.profile.targetScore}%</b></span>
              <input type="range" min="50" max="100" step="5" value="${s.profile.targetScore}" data-act="prof-target" style="width:100%"></label>
            <label class="field"><span>Dzienny trening</span>
              <select class="input-line" data-act="set-minutes">${[5, 10, 12, 15, 20].map((m) => `<option value="${m}" ${s.profile.dailyMinutes === m ? 'selected' : ''}>${m} minut</option>`).join('')}</select></label>
            <label class="field"><span>Cel tygodniowy</span>
              <select class="input-line" data-act="prof-weekly">${[3, 5, 7].map((d) => `<option value="${d}" ${s.profile.weeklyGoalDays === d ? 'selected' : ''}>${d} dni w tygodniu</option>`).join('')}</select></label>
          </div>
        </div>

        <div class="stack md">
          <div class="card pad-lg">
            <div class="card-title">Wygląd i nauka</div>
            <div class="stack md" style="margin-top:14px">
              <div class="field"><span>Motyw</span>
                <div class="pill-tabs">${[['light', '☀️ Jasny'], ['dark', '🌙 Ciemny'], ['system', '💻 Systemowy']]
          .map(([v, l]) => `<button data-act="set-theme" data-theme="${v}" class="${s.settings.theme === v ? 'active' : ''}">${l}</button>`).join('')}</div></div>
              <label class="row" style="gap:10px;cursor:pointer">
                <input type="checkbox" data-act="toggle-confidence" ${s.settings.confidenceEnabled ? 'checked' : ''} style="width:20px;height:20px">
                <span class="small">Pytaj o pewność odpowiedzi</span></label>
              ${isDemo() ? `<div class="field"><span>Plan (demo)</span>
                <div class="pill-tabs">${['free', 'premium', 'family'].map((p) => `<button data-act="choose-plan" data-plan="${p}" class="${s.profile.plan === p ? 'active' : ''}">${esc(CFG.PLANS[p].pl)}</button>`).join('')}</div></div>`
                : `<div class="field"><span>Plan E8</span>
                <div class="row wrap" style="gap:8px"><b>${esc(PLAN_PL[s.profile.plan] || 'Free')}</b>
                  <button class="btn btn-ghost btn-sm" data-act="go" data-route="pricing">💳 Plany i cennik</button></div></div>`}
            </div>
          </div>

          <div class="card pad-lg">
            <div class="card-title">Statystyki konta</div>
            <div class="grid g2" style="margin-top:12px">
              ${U.statCard({ label: 'XP', value: s.xp, emoji: '⭐', small: true })}
              ${U.statCard({ label: 'Poziom', value: lvl.level.pl, emoji: lvl.level.emoji, small: true })}
              ${U.statCard({ label: 'Zadania', value: s.stats.totalAnswers, emoji: '✅', small: true })}
              ${U.statCard({ label: 'Czas nauki', value: fmt.minutes(s.stats.totalMinutes), emoji: '⏱️', small: true })}
            </div>
          </div>

          <div class="card pad-lg">
            <div class="card-title">Dane</div>
            <div class="row wrap" style="margin-top:12px;gap:10px">
              <button class="btn btn-ghost btn-sm" data-act="export-data">⬇️ Eksportuj postęp (JSON)</button>
              ${isDemo() ? '<button class="btn btn-ghost btn-sm" data-act="reset-demo">🔄 Przeładuj dane demo</button><button class="btn btn-primary btn-sm" data-act="demo-exit">Zakończ podgląd demo</button>'
                : '<button class="btn btn-danger btn-sm" data-act="wipe">🗑️ Wyczyść wszystko</button>'}
            </div>
            <p class="tiny muted" style="margin-top:10px">${isAccount() ? 'Postęp E8 English jest zapisany na Twoim koncie Sowie Fiszki — widzisz go na każdym urządzeniu. Podgląd mają też Twój opiekun i nauczyciel (jeśli są przypisani w Sowich Fiszkach). Usunięcie konta Sowie Fiszki usuwa także te dane.'
              : isDemo() ? 'Podgląd demo używa przykładowych danych zapisanych tylko w tej karcie przeglądarki.'
              : `Bez konta dane są tylko w tej przeglądarce. <a href="${esc(CL() ? CL().loginUrl : 'index.html')}">Zaloguj się</a>, aby zapisać je na koncie Sowie Fiszki.`}</p>
          </div>
        </div>
      </div>`;
    }
  };

  /* ===================================================================== *
   *  💳 PLANY E8 — administrator (prośby, włączanie planów)
   * ===================================================================== */
  views.plans = {
    title: 'Plany E8',
    data: null, loading: false, error: null, errorAt: 0,
    load(force) {
      if (!isAccount() || !CL().isAdmin() || this.loading) return;
      if (this.error && !force && Date.now() - this.errorAt < 15000) return;   // po błędzie nie pytaj bazy w kółko — ekran przerysowywał się bez przerwy i menu nie działało
      if (this.data && !force) return;
      this.loading = true;
      CL().adminOverview().then((d) => { this.data = d; this.error = null; })
        .catch((e) => { this.error = /e8_|PGRST202|does not exist|Could not find/.test(String(e && (e.message || e.code))) ? 'migration' : String((e && e.message) || e); this.errorAt = Date.now(); })
        .finally(() => { this.loading = false; const a = global.E8.app; if (a.current && a.current.name === 'plans') a.rerender(); });
    },
    async set(login, plan, until, note) {
      try {
        const r = await CL().adminSetPlan(login, plan, until, note);
        if (r && r.ok === false) { U.toast({ emoji: '🤷', title: r.err === 'NO_USER' ? 'Nie ma konta „' + login + '”' : 'Nie udało się' }); return; }
        U.toast({ emoji: '✅', title: plan === 'free' ? 'Plan wyłączony: ' + r.login : PLAN_PL[plan] + ' dla ' + r.login,
          text: plan === 'free' ? '' : (until ? 'do ' + fmtDay(until) : 'bezterminowo') + ' · napisz użytkownikowi w 💬 Wiadomościach', duration: 5000 });
        this.load(true);
      } catch (e) { U.toast({ emoji: '⚠️', title: 'Nie udało się zapisać planu', text: String((e && e.message) || e) }); }
    },
    render() {
      const head = `<div class="page-head"><div><h1>💳 Plany E8</h1>
        <p class="sub">Prośby o E8 Premium / E8 Family i plany włączone kontom. Płatność ustalasz w 💬 Wiadomościach Sowich Fiszek.</p></div>
        <button class="btn btn-ghost btn-sm" data-act="plans-refresh">↻ Odśwież</button></div>`;
      if (!isAccount() || !CL().isAdmin()) return head + U.emptyState('🔒', 'Tylko dla administratora', '');
      if (this.error === 'migration') return head + U.emptyState('🛠️', 'Wymaga migracji #110', 'Uruchom e8-english.sql w Supabase → SQL Editor.');
      if (!this.data) { this.load(); return head + (this.error ? U.emptyState('⚠️', 'Nie udało się wczytać planów', this.error + ' — kliknij „↻ Odśwież”.') : loadingCard('Wczytuję…')); }
      const d = this.data, until30 = new Date(Date.now() + 30 * E.util.DAY).toISOString().slice(0, 10);
      return head + `
      <div class="grid g3" style="margin-bottom:18px">
        ${U.statCard({ emoji: '🧑‍🎓', label: 'Konta z postępem E8', value: d.stats.users })}
        ${U.statCard({ emoji: '📅', label: 'Aktywne w 7 dni', value: d.stats.active7 })}
        ${U.statCard({ emoji: '🎁', label: 'Próby 7 dni (trwające)', value: d.stats.trials })}
      </div>
      <div class="card pad-lg" style="margin-bottom:18px">
        <div class="card-title">📨 Prośby (${d.requests.length})</div>
        ${d.requests.length ? `<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Login</th><th>Plan</th><th>Wiadomość</th><th>Kiedy</th><th></th></tr></thead><tbody>
          ${d.requests.map((r) => `<tr><td class="b">${esc(r.login || '—')}</td><td>${esc(PLAN_PL[r.plan] || r.plan)}</td>
            <td class="tiny">${esc(r.note || '')}</td><td class="tiny">${new Date(r.created_at).toLocaleDateString('pl-PL')}</td>
            <td><div class="row wrap" style="gap:6px">
              <button class="btn btn-sm btn-primary" data-act="plans-req-ok" data-id="${r.id}" data-login="${esc(r.login || '')}" data-plan="${esc(r.plan)}" data-days="31">✅ 1 mies.</button>
              <button class="btn btn-sm btn-ghost" data-act="plans-req-ok" data-id="${r.id}" data-login="${esc(r.login || '')}" data-plan="${esc(r.plan)}" data-days="365">12 mies.</button>
              <button class="btn btn-sm btn-ghost" data-act="plans-req-reject" data-id="${r.id}">Odrzuć</button></div></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="small muted" style="margin-top:10px">Brak otwartych próśb.</p>'}
      </div>
      <div class="grid g2">
        <div class="card pad-lg">
          <div class="card-title">✍️ Włącz / zmień plan</div>
          <div class="stack md" style="margin-top:12px">
            <label class="field"><span>Login konta Sowie Fiszki</span><input id="e8-plan-login" class="input-line" autocomplete="off" placeholder="np. jan.kowalski"></label>
            <label class="field"><span>Plan</span><select id="e8-plan-plan" class="input-line">
              <option value="premium">E8 Premium (24,90 zł/mies.)</option><option value="family">E8 Family (34,90 zł/mies., konto rodzica)</option><option value="free">Free — wyłącz plan</option></select></label>
            <label class="field"><span>Ważny do (puste = bezterminowo)</span><input id="e8-plan-until" type="date" class="input-line" value="${until30}"></label>
            <label class="field"><span>Notatka (np. przelew z dnia…)</span><input id="e8-plan-anote" class="input-line" maxlength="300"></label>
            <button class="btn btn-primary" data-act="plans-set">Zapisz plan</button>
          </div>
        </div>
        <div class="card pad-lg">
          <div class="card-title">⭐ Włączone plany (${d.plans.length})</div>
          ${d.plans.length ? `<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>Login</th><th>Plan</th><th>Do</th><th></th></tr></thead><tbody>
            ${d.plans.map((x) => `<tr style="${x.active ? '' : 'opacity:.55'}"><td class="b">${esc(x.login || '—')}</td><td>${esc(PLAN_PL[x.plan] || x.plan)}${x.note ? `<div class="tiny muted">${esc(x.note)}</div>` : ''}</td>
              <td class="tiny">${x.expires_at ? new Date(x.expires_at).toLocaleDateString('pl-PL') : 'bezterminowo'}${x.active ? '' : ' (wygasł)'}</td>
              <td><button class="btn btn-sm btn-ghost" data-act="plans-off" data-login="${esc(x.login || '')}">Wyłącz</button></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="small muted" style="margin-top:10px">Nikt nie ma jeszcze planu E8.</p>'}
        </div>
      </div>`;
    }
  };

  /* ===================================================================== *
   *  RESCUE MODE
   * ===================================================================== */
  views.rescue = {
    title: 'E8 Rescue',
    days: 30,
    render() {
      const s = ST.enrich();
      const prio = E.priorityList(s, {}).filter((p) => p.attempts >= 1);
      const f = E.forecast(s);
      const daysLeft = ST.derived.daysToExam();
      const n = this.days;
      const plan = [];
      const rotation = ['Słabe punkty', 'Środki językowe + powtórki', 'Czytanie + słownictwo', 'Słuchanie + funkcje', 'Pisanie', 'Mini symulacja'];
      for (let d = 0; d < n; d++) {
        const focus = prio[d % Math.max(1, Math.min(prio.length, 8))];
        plan.push({
          day: d + 1,
          date: new Date(Date.now() + d * E.util.DAY),
          theme: rotation[d % rotation.length],
          skill: focus ? S.label(focus.skillId) : 'zestaw mieszany',
          exam: (d + 1) % 7 === 0
        });
      }
      return `
      <div class="page-head"><div><h1>🚑 E8 Rescue</h1>
        <p class="sub">Intensywny plan na ostatnią prostą. Ustaw liczbę dni, a system rozpisze codzienny temat.</p></div>
        <div class="pill-tabs">${[14, 30, 60].map((d) => `<button data-act="rescue-days" data-d="${d}" class="${n === d ? 'active' : ''}">${d} dni</button>`).join('')}</div>
      </div>
      <div class="grid g4" style="margin-bottom:18px">
        ${U.statCard({ emoji: '📅', label: 'Do egzaminu', value: daysLeft != null ? fmt.days(daysLeft) : '—' })}
        ${U.statCard({ emoji: '🎯', label: 'Prognoza', value: f.ready ? f.value + '%' : '—', sub: 'cel: ' + s.profile.targetScore + '%' })}
        ${U.statCard({ emoji: '⏱️', label: 'Sugerowany czas', value: n <= 14 ? '25 min/dzień' : n <= 30 ? '20 min/dzień' : '15 min/dzień' })}
        ${U.statCard({ emoji: '🔻', label: 'Priorytety', value: Math.min(8, prio.length) })}
      </div>
      <div class="card pad-lg">
        <div class="card-title">Plan dzień po dniu</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr));margin-top:14px">
          ${plan.map((p) => `<div class="card tight ${p.exam ? '' : ''}" style="${p.exam ? 'border-color:var(--brand-500)' : ''}">
            <div class="spread"><span class="chip">Dzień ${p.day}</span><span class="tiny muted">${fmt.date(p.date)}</span></div>
            <div class="b small" style="margin:8px 0 2px">${esc(p.theme)}</div>
            <div class="tiny muted">${esc(p.skill)}</div>
            ${p.exam ? '<div class="chip brand" style="margin-top:8px">📝 mini symulacja</div>' : ''}
          </div>`).join('')}
        </div>
        <button class="btn btn-primary btn-lg btn-block" style="margin-top:18px" data-act="start-training">Zacznij dzień 1</button>
      </div>`;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
