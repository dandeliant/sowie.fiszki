/* ============================================================
   Korepetycje (Sowie Fiszki) — ui/privacy.js
   📖 TRYB LEKCJI (do 11.12.2026 „Przy uczniu”): bezpieczny widok, gdy uczeń siedzi obok.
   • Włączony przy każdym otwarciu (ustawienie privacyOnOpen) i sam,
     gdy zaczyna się zaplanowana lekcja (privacyOnLessonStart).
   • Wtedy działa tylko ekran #/classroom (views/classroom.js) — router
     zawraca każdy inny adres, menu / wyszukiwarka / skróty / szybkie
     dodawanie są ukryte i wyłączone. Bez kwot, płatności i zarobków;
     terminy innych uczniów tylko jako ikona 📅.
   • Pełna wersja: przytrzymanie przycisku 2 s (data-hold="unlock").
     To samo przytrzymanie odsłania listę uczniów („Zmień lekcję”).
   Nowy ekran pokazywany w tym trybie → dopisz go do ALLOWED (i niech nie
   pokazuje kwot ani danych innych uczniów).
   ============================================================ */
window.TF = window.TF || {};

(function () {
  'use strict';
  const U = window.TF.U;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const UI = () => window.TF.UI;
  const R = () => window.TF.Router;

  const ALLOWED = { classroom: true };
  // akcje data-action dozwolone w tym trybie (reszta jest ignorowana w UI.bind)
  const SAFE_ACTIONS = {
    addHomework: 1, editHomework: 1, addMaterial: 1, editMaterial: 1, addGoal: 1, editGoal: 1,
    closeSidebar: 1, closePalette: 1, reload: 1, privacyOn: 1
  };
  const HOLD_MS = 2000;
  const TICK_MS = 20000;

  const P = { wanted: null, holdMs: HOLD_MS };
  let on = false, lastTick = 0, ticker = null;
  const pending = new Set();
  const holds = {};   // nazwa → funkcja po przytrzymaniu

  P.on = function () { return on; };
  P.allowed = function (view) { return !on || !!ALLOWED[view]; };
  P.actionAllowed = function (name) { return !on || !!SAFE_ACTIONS[name]; };
  P.settings = function () {
    const st = (S() && S().settings()) || {};
    return { onOpen: st.privacyOnOpen !== false, onLessonStart: st.privacyOnLessonStart !== false };
  };

  function applyClass() {
    document.body.classList.toggle('is-privacy', on);
    const btn = document.getElementById('kpPrivacyBtn');
    if (btn) btn.hidden = on;
  }

  function closeOverlays() {
    try { if (window.TF.Palette && window.TF.Palette.open) window.TF.Palette.hide(); } catch (e) {}
    try { UI().closeMenu(); } catch (e) {}
    try { if (UI().hasSheet()) UI().closeSheet(); } catch (e) {}
    try { let n = 20; while (UI().hasModal() && n--) UI().closeTopModal(); } catch (e) {}
    const app = document.getElementById('app');
    if (app) app.classList.remove('is-sidebar-open');
    // komunikaty z pełnej wersji (np. „Zapisano płatność · 80 zł”) znikają od razu
    const tr = document.getElementById('toastRoot');
    if (tr) Array.prototype.slice.call(tr.children).forEach(function (t) { t.remove(); });
  }

  /** Włącz tryb lekcji. opts.lessonId — od razu ta lekcja; opts.silent — bez komunikatu */
  P.enable = function (opts) {
    opts = opts || {};
    const was = on;
    if (!was) {
      const cur = location.hash || '';
      if (!/^#\/classroom/.test(cur)) P.wanted = cur || null;
    }
    on = true;
    closeOverlays();
    applyClass();
    if (opts.lessonId && window.TF.Classroom) window.TF.Classroom.select({ lessonId: opts.lessonId });
    if (R()) R().go('#/classroom');
    if (!opts.silent && !was) UI().toast(opts.message || 'Tryb lekcji', { type: 'ok', desc: opts.desc || 'Pełna wersja: przytrzymaj 🔒 przez 2 sekundy.' });
  };

  /** Wyłącz (pełna wersja) — wraca do adresu sprzed włączenia */
  P.disable = function () {
    if (!on) return;
    on = false;
    pending.clear();
    lastTick = Date.now();
    applyClass();
    const to = P.wanted && !/^#\/classroom/.test(P.wanted) ? P.wanted : '#/dashboard';
    P.wanted = null;
    if (R()) R().go(to);
  };

  /* ---------- przytrzymanie przycisku (data-hold="nazwa") ---------- */
  P.onHold = function (name, fn) { holds[name] = fn; };
  P.holdButton = function (name, label, cls, title) {
    return '<button type="button" class="btn kp-hold ' + (cls || '') + '" data-hold="' + U.esc(name) + '" title="' +
      U.esc(title || 'Przytrzymaj 2 sekundy') + '"><span class="kp-hold__fill" aria-hidden="true"></span><span class="kp-hold__label">' + label + '</span></button>';
  };

  let holdEl = null, holdTimer = null, holdDone = false;
  function holdStart(el) {
    holdCancel();
    holdEl = el; holdDone = false;
    el.classList.add('is-holding');
    el.style.setProperty('--kp-hold-ms', HOLD_MS + 'ms');
    holdTimer = setTimeout(function () {
      holdDone = true;
      const name = el.getAttribute('data-hold');
      el.classList.remove('is-holding');
      holdEl = null;
      const fn = holds[name];
      if (fn) fn(el);
    }, HOLD_MS);
  }
  function holdCancel() {
    clearTimeout(holdTimer); holdTimer = null;
    if (holdEl) holdEl.classList.remove('is-holding');
    holdEl = null;
  }
  function bindHold() {
    const target = (e) => (e.target && e.target.closest) ? e.target.closest('[data-hold]') : null;
    document.addEventListener('pointerdown', function (e) {
      const el = target(e);
      if (!el || (e.button !== undefined && e.button > 0)) return;
      holdStart(el);
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { document.addEventListener(ev, holdCancel); });
    document.addEventListener('pointerout', function (e) { if (holdEl && target(e) === holdEl && !holdEl.contains(e.relatedTarget)) holdCancel(); });
    document.addEventListener('contextmenu', function (e) { if (target(e)) e.preventDefault(); });
    document.addEventListener('click', function (e) {
      const el = target(e);
      if (!el) return;
      e.preventDefault();
      if (!holdDone) UI().toast('Przytrzymaj przycisk 2 sekundy', { type: 'info' });
      holdDone = false;
    });
    document.addEventListener('keydown', function (e) {
      const el = target(e);
      if (!el || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      if (!e.repeat && holdEl !== el) holdStart(el);
    });
    document.addEventListener('keyup', function (e) {
      if (holdEl && (e.key === 'Enter' || e.key === ' ')) holdCancel();
    });
    window.addEventListener('blur', holdCancel);
  }

  /* ---------- start lekcji → tryb lekcji ---------- */
  function startMs(l) {
    const p = String(l.date).split('-'), m = U.toMin(l.start);
    return new Date(+p[0], +p[1] - 1, +p[2], Math.floor(m / 60), m % 60).getTime();
  }
  function startingBetween(from, to) {
    const c = C();
    const days = [U.iso(new Date(from)), U.iso(new Date(to))].filter(function (d, i, a) { return a.indexOf(d) === i; });
    const out = [];
    days.forEach(function (d) {
      S().lessonsOn(d).forEach(function (l) {
        if (l.status !== 'planned' || c.isCancelled(l)) return;
        const t = startMs(l);
        if (t > from && t <= to) out.push(l);
      });
    });
    return U.sortBy(out, function (l) { return l.date + l.start; });
  }
  P.tick = function (nowMs) {
    const now = nowMs || Date.now();
    const from = lastTick || now;
    lastTick = now;
    startingBetween(from, now).forEach(function (l) { pending.add(l.id); });
    if (!pending.size) return;
    // otwarte okno (np. edycja płatności) — poczekaj, aż się zamknie, żeby nic nie przepadło
    if (UI().hasModal() || UI().hasSheet() || (window.TF.Palette && window.TF.Palette.open)) return;
    const ids = Array.from(pending);
    pending.clear();
    const id = ids[ids.length - 1];
    if (on) {
      if (window.TF.Classroom) window.TF.Classroom.select({ lessonId: id });
      if (R() && R().current === 'classroom') R().refresh();
      return;
    }
    if (!P.settings().onLessonStart) return;
    P.enable({ lessonId: id, message: 'Zaczyna się lekcja', desc: 'Włączono tryb lekcji.' });
  };

  /** Start aplikacji (App.afterBoot, przed routerem) */
  P.init = function () {
    bindHold();
    P.onHold('unlock', function () { P.disable(); });
    lastTick = Date.now();
    const hasStudents = S().repo('students').all().length > 0;
    if (P.settings().onOpen && hasStudents) {
      const cur = location.hash || '';
      P.wanted = /^#\/classroom/.test(cur) ? null : (cur || null);
      on = true;
    }
    applyClass();
    clearInterval(ticker);
    ticker = setInterval(function () { try { P.tick(); } catch (e) { console.error('[Korepetycje] privacy tick', e); } }, TICK_MS);
  };

  window.TF.Privacy = P;
})();
