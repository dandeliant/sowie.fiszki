/* ============================================================
   💼 Studio — app.js: start, router (hash), nawigacja, motyw,
   zapis zmian (commit → localStorage + konto) i wspólne pomocniki widoków.
   ============================================================ */
(function () {
  'use strict';
  const ST = window.ST = window.ST || {};
  const U = ST.U, M = ST.M, UI = ST.UI;
  const V = ST.V = ST.V || {};
  const App = ST.App = {};

  const NAV = [
    { id: 'dashboard', icon: '📊', label: 'Pulpit', sub: 'Przychody, limity i najbliższe terminy' },
    { id: 'income', icon: '💰', label: 'Przychody', sub: 'Wpisane ręcznie, z Korepetycji i z rachunków' },
    { id: 'costs', icon: '📉', label: 'Koszty', sub: 'Wydatki na działalność' },
    { id: 'receipts', icon: '🧾', label: 'Rachunki', sub: 'Numerowane rachunki sprzedażowe — wydruk A4 / PDF' },
    { id: 'tax', icon: '🧮', label: 'Podatki i ZUS', sub: 'Orientacyjny szacunek — decyzje potwierdź z księgową' },
    { id: 'deadlines', icon: '📅', label: 'Terminy', sub: 'ZUS, zaliczki, zeznania roczne i Twoje przypomnienia' },
    { id: 'settings', icon: '⚙️', label: 'Ustawienia', sub: 'Dane firmy, status, źródła, parametry, kopia zapasowa' }
  ];
  const MOBILE = ['dashboard', 'income', 'receipts', 'tax', 'deadlines'];

  /* ---------- stan interfejsu (nie trafia na konto) ---------- */
  const now = new Date();
  ST.ui = {
    year: now.getFullYear(),
    income: { month: '', source: '', origin: '' },
    costs: { month: '', category: '' },
    taxForm: null, taxScope: null, paramYear: null
  };

  /* ---------- pomocniki dla widoków (obiekt ST.H tworzy ui.js — widoki trzymają do niego odwołanie) ---------- */
  const H = Object.assign(ST.H, {
    money: U.money,
    today: U.today,
    src: (id) => M.sourceLabel(ST.data, id),
    srcIcon: (id) => M.sourceById(ST.data, id).icon,
    srcName: (id) => M.sourceById(ST.data, id).name,
    visibleSources: () => ST.data.settings.sources.filter((s) => !s.hidden),
    rows: () => M.ledger(ST.data, ST.kp, ST.sf),
    years() {
      const ys = new Set([now.getFullYear(), now.getFullYear() + 1]);
      Object.keys(ST.data.settings.params).forEach((y) => ys.add(+y));
      ST.data.incomes.concat(ST.data.costs).forEach((x) => { if (U.isDate(x.date)) ys.add(U.yearOf(x.date)); });
      ST.data.receipts.forEach((r) => ys.add(r.year));
      (ST.kp && ST.kp.payments || []).forEach((p) => { if (U.isDate(p.date)) ys.add(U.yearOf(p.date)); });
      M.sfPayments(ST.sf).forEach((p) => { if (U.isDate(p.date)) ys.add(U.yearOf(p.date)); });
      return Array.from(ys).filter((y) => y > 2000 && y < 2100).sort((a, b) => b - a);
    },
    yearSelect(name, value) {
      return '<select class="select select--sm st-w-auto" name="' + name + '" data-ui="' + name + '">' + H.years().map((y) => '<option value="' + y + '"' + (y === value ? ' selected' : '') + '>' + y + '</option>').join('') + '</select>';
    },
    disclaimer: () => '<div class="st-disclaimer">ℹ️ Orientacyjnie — to nie jest porada podatkowa, decyzje potwierdź z księgową.</div>',
    rel(date) {
      const d = U.daysBetween(U.today(), date);
      if (d === 0) return 'dziś';
      if (d === 1) return 'jutro';
      if (d === -1) return 'wczoraj';
      return d > 0 ? 'za ' + d + ' ' + U.plural(d, ['dzień', 'dni', 'dni']) : d * -1 + ' ' + U.plural(-d, ['dzień', 'dni', 'dni']) + ' temu';
    },
    kpLine() {
      const kp = ST.kp;
      if (!kp) return '<span class="dim">📒 Korepetycje: wczytuję…</span>';
      if (kp.loading && !kp.payments) return '<span class="dim">📒 Korepetycje: wczytuję…</span>';
      const n = (kp.payments || []).filter((p) => (p.status || 'paid') === 'paid').length;
      const when = kp.loadedAt ? new Date(kp.loadedAt).toLocaleString('pl-PL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      let s = '📒 Korepetycje: ' + (kp.none ? 'brak danych na koncie' : n + ' ' + U.plural(n, ['wpłata', 'wpłaty', 'wpłat'])) + (when ? ' · wczytano ' + when : '');
      if (kp.loading) s += ' · odświeżam…';
      if (kp.error) s += ' · ⚠️ ' + kp.error;
      return '<span class="' + (kp.error ? 'st-warn-text' : 'dim') + '">' + U.esc(s) + '</span>' + H.sfLine();
    },
    sfLine() {
      const sf = ST.sf;
      if (!sf || sf.missing) return '';
      if (sf.loading && !sf.orders) return ' <span class="dim">· 🦉 Premium: wczytuję…</span>';
      const n = M.sfPayments(sf).filter((p) => !p.refunded).length;
      let s = ' · 🦉 Płatności Premium: ' + n + ' ' + U.plural(n, ['wpłata', 'wpłaty', 'wpłat']);
      if (sf.error) s += ' · ⚠️ ' + sf.error;
      return '<span class="' + (sf.error ? 'st-warn-text' : 'dim') + '">' + U.esc(s) + '</span>';
    },
    kpBanner() {
      const kp = ST.kp, k = ST.data.settings.kp;
      if (!kp) return '';
      if (kp.demo && k.include && !k.countDemo) {
        return '<div class="st-note st-note--warn">📒 W Korepetycjach są <b>dane demonstracyjne</b> — ich wpłaty <b>nie są liczone</b> jako przychód. ' +
          'Usuń dane demo w Korepetycjach (Ustawienia) albo włącz liczenie w Ustawieniach Studio → Korepetycje.</div>';
      }
      if (!k.include) return '<div class="st-note">📒 Liczenie wpłat z Korepetycji jest wyłączone (Ustawienia → Korepetycje).</div>';
      return '';
    },
    noteStatus() {
      const s = M.statusInfo(ST.data, U.today());
      if (s.kind !== 'unset') return '';
      return '<div class="st-note st-note--info">👋 Na początek wpisz <b>status działalności</b>: od kiedy prowadzisz działalność nierejestrowaną i (jeśli już wiesz) od kiedy JDG. ' +
        'Wtedy policzę limity i pokażę terminy. <a class="st-link" href="#/settings/status">Przejdź do Ustawień →</a></div>';
    }
  });

  /* ---------- zapis zmian ---------- */
  App.commit = function (fn, opts) {
    fn(ST.data);
    ST.Cloud.write(ST.data);
    if (!opts || opts.render !== false) App.render();
  };

  /* ---------- router ---------- */
  App.route = function () {
    const h = (location.hash || '').replace(/^#\/?/, '');
    const [p, q] = h.split('?');
    const parts = (p || 'dashboard').split('/').filter(Boolean);
    const query = {};
    new URLSearchParams(q || '').forEach((v, k) => { query[k] = v; });
    return { name: parts[0] || 'dashboard', parts, query };
  };
  App.go = function (hash) { if (location.hash === hash) App.render(); else location.hash = hash; };

  App.render = function () {
    if (!ST.data) return;
    const r = App.route();
    const nav = NAV.find((n) => n.id === r.name) || NAV[0];
    const view = document.getElementById('view');
    view.onclick = null; view.onchange = null; view.oninput = null; view.onsubmit = null;
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('is-active', a.getAttribute('data-nav') === nav.id));
    document.getElementById('viewTitle').textContent = nav.icon + ' ' + nav.label;
    document.getElementById('viewSub').textContent = nav.sub;
    document.title = nav.label + ' · 💼 Studio — Sowie Fiszki';
    const fn = V[nav.id];
    try { fn ? fn(view, r) : (view.innerHTML = ''); }
    catch (e) { console.error(e); view.innerHTML = '<div class="st-note st-note--bad">Coś poszło nie tak przy wyświetlaniu widoku: ' + U.esc(e.message) + '</div>'; }
    document.getElementById('app').classList.remove('is-sidebar-open');
  };
  App.refresh = App.render;
  App.onKp = function () {
    const r = App.route();
    const el = document.getElementById('stKp');
    if (el) el.innerHTML = H.kpLine();
    if (['dashboard', 'income', 'tax', 'receipts'].includes(r.name)) {
      // nie przerywaj wypełniania formularza rachunku
      if (r.name === 'receipts' && (r.parts[1] === 'new' || r.parts[1] === 'edit') && !App._waitKp) return;
      App.render();
    }
  };

  /* ---------- motyw ---------- */
  const THEME_KEY = 'studio:theme';
  App.applyTheme = function () {
    let pref = 'system';
    try { pref = localStorage.getItem(THEME_KEY) || 'system'; } catch (e) {}
    const dark = pref === 'dark' || (pref === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0d1017' : '#6366f1');
    document.querySelectorAll('[data-theme-val]').forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-theme-val') === pref));
  };

  /* ---------- powłoka ---------- */
  function shell() {
    const nav = document.getElementById('nav');
    nav.innerHTML = '<div class="nav__group">' + NAV.map((n) =>
      '<a class="nav__link" href="#/' + n.id + '" data-nav="' + n.id + '"><span class="st-nav-ico">' + n.icon + '</span><span>' + n.label + '</span></a>').join('') + '</div>' +
      '<div class="nav__group"><div class="nav__title">Powiązane</div>' +
      '<a class="nav__link" href="korepetycje.html"><span class="st-nav-ico">📒</span><span>Korepetycje</span></a>' +
      '<a class="nav__link" href="app.html"><span class="st-nav-ico">🦉</span><span>Sowie Fiszki</span></a></div>';
    document.getElementById('mobilebar').innerHTML = MOBILE.map((id) => {
      const n = NAV.find((x) => x.id === id);
      return '<a href="#/' + n.id + '" data-nav="' + n.id + '"><span style="font-size:18px;line-height:1">' + n.icon + '</span>' + n.label.replace(' i ZUS', '') + '</a>';
    }).join('');
    const name = (ST.profile && (ST.profile.nickname || ST.profile.username)) || 'Administrator';
    document.getElementById('userName').textContent = name;
    document.getElementById('userAvatar').textContent = String(name).trim().charAt(0).toUpperCase() || '?';

    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-shell]');
      if (!t) return;
      const a = t.getAttribute('data-shell');
      if (a === 'openSidebar') document.getElementById('app').classList.add('is-sidebar-open');
      if (a === 'closeSidebar') document.getElementById('app').classList.remove('is-sidebar-open');
      if (a === 'theme') { try { localStorage.setItem(THEME_KEY, t.getAttribute('data-theme-val')); } catch (x) {} App.applyTheme(); }
      if (a === 'quickAdd') quickAdd(t);
      if (a === 'kpRefresh') { ST.Cloud.loadKP(); if (ST.Cloud.loadSF) ST.Cloud.loadSF(); }
    });
    window.addEventListener('hashchange', App.render);
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const f = () => App.applyTheme();
      if (mq.addEventListener) mq.addEventListener('change', f); else if (mq.addListener) mq.addListener(f);
    }
  }
  function quickAdd() {
    const m = UI.modal({
      title: 'Szybkie dodawanie', size: 'narrow', noAutofocus: true,
      body: '<div class="choice-list">' +
        '<button type="button" class="choice" data-q="income"><span class="choice__text"><b>💰 Przychód</b><small>Wpłata spoza Korepetycji — np. Premium, sklep, zlecenie</small></span></button>' +
        '<button type="button" class="choice" data-q="cost"><span class="choice__text"><b>📉 Koszt</b><small>Wydatek na działalność</small></span></button>' +
        '<button type="button" class="choice" data-q="receipt"><span class="choice__text"><b>🧾 Rachunek</b><small>Nowy numerowany rachunek</small></span></button>' +
        '<button type="button" class="choice" data-q="deadline"><span class="choice__text"><b>📅 Przypomnienie</b><small>Własny termin</small></span></button></div>',
      onMount(api) {
        api.el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-q]');
          if (!b) return;
          api.close();
          const q = b.getAttribute('data-q');
          if (q === 'income') V.incomeForm();
          if (q === 'cost') V.costForm();
          if (q === 'receipt') App.go('#/receipts/new');
          if (q === 'deadline') V.deadlineForm();
        });
      }
    });
    return m;
  }

  function start() {
    shell();
    App.applyTheme();
    const boot = document.getElementById('boot');
    if (boot) { boot.classList.add('is-gone'); setTimeout(() => boot.remove(), 400); }
    document.getElementById('app').hidden = false;
    App.render();
  }

  App.applyTheme();
  let booted = false;
  const go = () => { if (booted) return; booted = true; ST.Cloud.boot(start); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
