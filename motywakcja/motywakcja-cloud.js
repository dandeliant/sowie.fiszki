// ============================================================
//  🚀 MOTYWAKCJA — zapis na koncie Sowie Fiszki (Supabase, migracja #113)
//
//  • Dostęp: na razie tylko administrator (ADMIN_ONLY; baza sprawdza to samo —
//    motywakcja_load / motywakcja_save wołają _is_admin()). Inni → bramka #mkGate.
//  • Dane: cały stan planera (Org.Store) = jeden dokument JSON na konto
//    (motywakcja_data) z numerem wersji — konflikt z innym urządzeniem → pytamy.
//  • Planer czyta dane synchronicznie z localStorage, więc najpierw pobieramy je
//    z konta do kopii roboczej localStorage['motywakcja:v1:<uid>'] (to jest
//    ORGANIZER_STORAGE_KEY planera) + meta 'motywakcja:meta:<uid>', a dopiero potem
//    wczytujemy skrypty planera (PLANNER — kolejność ważna). Każda zmiana: od razu
//    lokalnie (planer), do bazy po SAVE_DELAY (ponawiane bez internetu).
//  • Zdjęcia tablicy inspiracji (IndexedDB 'organizer-media') zostają na urządzeniu.
// ============================================================
(function () {
  'use strict';

  const ADMIN_ONLY = true;
  const SAVE_DELAY = 1500;
  const RETRY = [5000, 15000, 30000, 60000];
  const CHECK_GAP = 60000;
  // folder planera = folder tego skryptu (motywakcja/)
  const BASE = ((document.currentScript && document.currentScript.src) || 'motywakcja/x').replace(/[^/?#]*([?#].*)?$/, '');
  // Skrypty planera w kolejności z jego index.html (nowy plik planera → dopisz tutaj).
  const PLANNER = ['js/utils.js', 'js/icons.js', 'js/store.js', 'js/filters.js', 'js/stats.js', 'js/planner.js', 'js/importers.js',
    'js/speech.js', 'js/media.js', 'js/focus.js', 'js/habits.js', 'js/journal.js', 'js/rituals.js', 'js/progress.js', 'js/alarms.js',
    'js/mbg-import.js',
    'js/ui/components.js', 'js/ui/task-editor.js', 'js/ui/view-tasks.js', 'js/ui/view-dashboard.js', 'js/ui/view-calendar.js',
    'js/ui/view-school.js', 'js/ui/view-projects.js', 'js/ui/view-materials.js', 'js/ui/view-private.js', 'js/ui/view-archive.js',
    'js/ui/view-stats.js', 'js/ui/view-settings.js', 'js/ui/view-focus.js', 'js/ui/view-habits.js', 'js/ui/view-journal.js',
    'js/ui/view-clock.js', 'js/ui/view-growth.js', 'js/ui/flows.js', 'app.js'];
  const VER = '20261209b';   // podbij po zmianie plików planera (ominięcie pamięci przeglądarki)

  let sb = null, user = null, profile = null;
  let version = 0, dirty = false, saving = false, again = false;
  let timer = null, retryN = 0, lastJson = null, quiet = false, conflictOpen = false, lastCheck = 0, attached = false;

  const K = () => 'motywakcja:v1:' + user.id;
  const KM = () => 'motywakcja:meta:' + user.id;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
  const meta = () => { try { return JSON.parse(lsGet(KM()) || '{}') || {}; } catch (e) { return {}; } };
  const saveMeta = () => lsSet(KM(), JSON.stringify({ version: version, dirty: dirty, ok: true, at: Date.now(), admin: !!(profile && profile.is_admin) }));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const Org = () => window.Org || {};

  function canUse(p) { return !!p && (!!p.is_admin || !ADMIN_ONLY); }

  // ── wskaźnik zapisu w górnym pasku ──────────────────────────────
  function status(kind, text, title) {
    const el = document.getElementById('mkSync');
    if (!el) return;
    el.hidden = false;
    el.setAttribute('data-kind', kind);
    el.textContent = text;
    el.title = title || text;
  }
  function toast(msg, type) {
    try { if (Org().UI && Org().UI.toast) Org().UI.toast(msg, { type: type || 'ok', timeout: 6000 }); } catch (e) {}
  }

  // ── bramka (brak logowania / brak uprawnień / błąd) ─────────────
  function gate(html, buttons) {
    const boot = document.getElementById('mkBoot');
    if (boot) boot.remove();
    const g = document.getElementById('mkGate');
    if (!g) { alert(String(html).replace(/<[^>]+>/g, '')); return; }
    g.querySelector('.mk-gate__body').innerHTML = html;
    g.querySelector('.mk-gate__btns').innerHTML = (buttons || []).map((b) =>
      '<a class="btn ' + (b.primary ? 'btn-primary' : 'btn-soft') + '" href="' + esc(b.href) + '">' + esc(b.label) + '</a>').join('');
    g.hidden = false;
  }

  // ── wczytanie planera (po ustawieniu kopii roboczej) ────────────
  function loadPlanner() {
    window.ORGANIZER_STORAGE_KEY = K();
    lsSet('motywakcja:lastKey', K());   // motyw przed wczytaniem (skrypt w <head>)
    return new Promise((resolve, reject) => {
      let last = null;
      PLANNER.forEach((f) => {
        const s = document.createElement('script');
        s.src = BASE + f + '?v=' + VER;
        s.async = false;           // zachowaj kolejność wykonania
        s.onerror = () => reject(new Error('Nie wczytano pliku ' + f));
        document.body.appendChild(s);
        last = s;
      });
      last.onload = () => resolve();
    });
  }

  // Planer gotowy → nasłuch zmian (każdy commit planera = zapis w localStorage + emit)
  function attach() {
    if (attached || !Org().Store) return;
    attached = true;
    const S = Org().Store;
    S.on((reason) => { if (reason !== 'save-error') onLocal(); });
    const save0 = S.save;
    S.save = function () { const r = save0.apply(S, arguments); onLocal(); return r; };
    const boot = document.getElementById('mkBoot');
    if (boot) boot.remove();
    onLocal();
  }

  function onLocal() {
    if (quiet) return;
    const json = lsGet(K());
    if (json == null || json === lastJson) return;
    dirty = true; saveMeta();
    schedule();
  }

  function schedule(delay) {
    clearTimeout(timer);
    status('pending', '⏳ Zapisuję…', 'Zmiany zapiszą się na Twoim koncie za chwilę');
    timer = setTimeout(() => push(false), delay == null ? SAVE_DELAY : delay);
  }

  async function push(force) {
    if (!dirty && !force) return;
    if (saving) { again = true; return; }
    const json = lsGet(K());
    let data;
    try { data = JSON.parse(json); } catch (e) { return; }
    if (!data || typeof data !== 'object') return;
    saving = true;
    status('saving', '⏳ Zapisuję…');
    let res = null, err = null;
    try {
      const r = await sb.rpc('motywakcja_save', { p_data: data, p_version: version, p_force: !!force });
      res = r.data; err = r.error;
    } catch (e) { err = e; }
    saving = false;
    if (err) {
      const m = ((err && err.message) || '') + ' ' + ((err && err.code) || '');
      if (/NOT_ALLOWED/.test(m)) { status('error', '⚠️ Brak uprawnień', 'Motywakcja jest na razie tylko dla administratora'); return; }
      if (/TOO_BIG/.test(m)) { status('error', '⚠️ Za dużo danych'); toast('Za dużo danych do zapisania na koncie (ponad 5 MB). Usuń stare wpisy z kosza lub archiwum.', 'error'); return; }
      if (/motywakcja_save|PGRST202|42883/.test(m)) { status('error', '⚠️ Wymaga migracji #113'); return; }
      status('offline', '☁️ Offline — zapiszę później', 'Brak połączenia z kontem. Zmiany są bezpieczne w tej przeglądarce i zapiszą się same.');
      clearTimeout(timer);
      timer = setTimeout(() => push(false), RETRY[Math.min(retryN++, RETRY.length - 1)]);
      return;
    }
    retryN = 0;
    const row = Array.isArray(res) ? res[0] : res;
    if (row && row.o_conflict) { onConflict(row); return; }
    version = row && row.o_version != null ? row.o_version : version + 1;
    lastJson = json;
    if (lsGet(K()) === json) dirty = false;   // nowsze zmiany w trakcie zapisu zostają do wysłania
    saveMeta();
    status('ok', '✓ Zapisano', 'Dane są zapisane na Twoim koncie Sowie Fiszki');
    if (dirty || again) { again = false; schedule(); }
  }

  async function fetchServer() {
    const r = await sb.rpc('motywakcja_load');
    if (r.error) throw r.error;
    return Array.isArray(r.data) ? (r.data[0] || null) : (r.data || null);
  }

  // Stan z konta → planer (po konflikcie albo po zmianie na innym urządzeniu)
  function applyServer(row) {
    const data = row ? row.o_data : null;
    version = row ? row.o_version : 0;
    quiet = true;
    try {
      if (data) lsSet(K(), JSON.stringify(data)); else lsDel(K());
      const O = Org();
      if (O.Store) O.Store.load();
      if (O.App) { O.App.applyTheme(); O.App.refresh(); }
    } finally { quiet = false; }
    lastJson = lsGet(K());
    dirty = false; saveMeta();
    status('ok', '✓ Zapisano');
  }

  async function onConflict(row) {
    if (conflictOpen) return;
    conflictOpen = true;
    status('conflict', '⚠️ Zmiany na innym urządzeniu');
    const when = row && row.o_updated_at ? new Date(row.o_updated_at).toLocaleString('pl-PL') : '';
    let ok = true;
    try {
      ok = await Org().UI.confirm({
        title: 'Dane zmieniono na innym urządzeniu',
        message: 'Na Twoim koncie jest nowsza wersja Motywakcji' + (when ? ' (zapisana ' + when + ')' : '') +
          ' niż ta w tym oknie. „Wczytaj z konta” — zmiany z tego okna od ostatniego zapisu przepadną. ' +
          '„Anuluj” — zostają dane z tego okna i nadpiszą wersję na koncie.',
        confirmLabel: 'Wczytaj z konta'
      });
    } catch (e) { ok = true; }
    conflictOpen = false;
    if (ok) {
      try { applyServer(await fetchServer()); toast('Wczytano najnowsze dane z konta'); }
      catch (e) { status('offline', '☁️ Offline — spróbuję później'); }
    } else {
      dirty = true; push(true);
    }
  }

  // Po powrocie na kartę: nowsza wersja na koncie? (tylko numer wersji)
  async function checkRemote() {
    if (!user || saving || conflictOpen || Date.now() - lastCheck < CHECK_GAP) return;
    lastCheck = Date.now();
    let v = null;
    try {
      const r = await sb.from('motywakcja_data').select('version').eq('user_id', user.id).maybeSingle();
      if (r.error) return;
      v = r.data ? r.data.version : 0;
    } catch (e) { return; }
    if (v === version) return;
    if (dirty) { push(false); return; }   // zapis wykryje konflikt i zapyta
    try { applyServer(await fetchServer()); toast('Wczytano zmiany z innego urządzenia', 'info'); } catch (e) {}
  }

  // ── start ───────────────────────────────────────────────────────
  async function boot() {
    sb = (window.supabase && typeof window.supabase.from === 'function') ? window.supabase : null;
    if (!sb) {
      gate('Nie udało się połączyć z Sowimi Fiszkami. Sprawdź internet i odśwież stronę.', [{ label: '↻ Odśwież', href: 'motywakcja.html', primary: true }]);
      return;
    }
    let session = null;
    try { session = (await sb.auth.getSession()).data.session; } catch (e) {}
    if (!session) {
      gate('<b>Zaloguj się</b> na konto Sowie Fiszki, żeby korzystać z Motywakcji. Wszystko, co tu zapiszesz, trafia na Twoje konto — zobaczysz to na każdym urządzeniu.',
        [{ label: '🔑 Zaloguj się', href: 'index.html?redirect=motywakcja.html', primary: true }, { label: '← Sowie Fiszki', href: 'app.html' }]);
      return;
    }
    user = session.user;

    let p = null, perr = null;
    try {
      const r = await sb.from('profiles').select('is_admin,is_teacher,is_parent,username').eq('id', user.id).maybeSingle();
      p = r.data; perr = r.error;
    } catch (e) { perr = e; }
    const m0 = meta();
    if (!p && perr) {   // brak połączenia — dawniej z dostępem → praca na kopii roboczej
      if (m0.ok && (!ADMIN_ONLY || m0.admin) && lsGet(K())) return startOffline(m0);
      gate('Brak połączenia z Sowimi Fiszkami. Sprawdź internet i odśwież stronę.', [{ label: '↻ Odśwież', href: 'motywakcja.html', primary: true }]);
      return;
    }
    profile = p;
    if (!canUse(p)) {
      gate('<b>Motywakcja</b> jest na razie dostępna tylko dla administratora Sowich Fiszek.',
        [{ label: p && p.is_teacher ? '← Panel nauczyciela' : '← Sowie Fiszki', href: p && p.is_teacher ? 'teacher.html' : 'app.html', primary: true }]);
      return;
    }

    let row = null, lerr = null;
    try { row = await fetchServer(); } catch (e) { lerr = e; }
    if (lerr) {
      const msg = ((lerr && lerr.message) || '') + ' ' + ((lerr && lerr.code) || '');
      if (/motywakcja_load|PGRST202|42883/.test(msg)) {
        gate('Motywakcja wymaga uruchomienia migracji <b>#113</b> (<code>motywakcja-data.sql</code>) w Supabase.',
          [{ label: '← Panel nauczyciela', href: 'teacher.html', primary: true }]);
        return;
      }
      if (lsGet(K())) return startOffline(m0);
      gate('Nie udało się wczytać danych z konta. Sprawdź internet i odśwież stronę.', [{ label: '↻ Odśwież', href: 'motywakcja.html', primary: true }]);
      return;
    }

    const local = lsGet(K());
    let restoreAsk = null;
    if (!row) {
      // pusto na koncie: pierwsze wejście albo dane usunięto na innym urządzeniu
      version = 0;
      if ((m0.version || 0) > 0) { lsDel(K()); dirty = false; }
      else dirty = !!local;   // dane z tej przeglądarki jeszcze niewysłane
    } else if (local && m0.dirty && m0.version === row.o_version) {
      version = row.o_version; dirty = true;   // niezapisane zmiany z tego urządzenia — wyślemy je
    } else {
      if (local && m0.dirty) {
        restoreAsk = { json: local, at: m0.at };
        lsSet('motywakcja:backup:' + user.id, local);
      }
      lsSet(K(), JSON.stringify(row.o_data));
      version = row.o_version; dirty = false;
    }
    saveMeta();
    await start();
    if (dirty) schedule(300); else status('ok', '✓ Zapisano', 'Dane są zapisane na Twoim koncie Sowie Fiszki');
    if (restoreAsk) askRestore(restoreAsk);
    listen();
  }

  async function start() {
    quiet = true;   // start planera (wczytanie, porządki) to nie zmiany użytkownika
    try { await loadPlanner(); } catch (e) {
      quiet = false;
      gate('Nie udało się wczytać Motywakcji (' + esc(e.message) + '). Sprawdź internet i odśwież stronę.', [{ label: '↻ Odśwież', href: 'motywakcja.html', primary: true }]);
      throw e;
    }
    quiet = false;
    if (!dirty) lastJson = lsGet(K());
    attach();
  }

  async function startOffline(m0) {
    version = m0.version || 0; dirty = !!m0.dirty;
    await start();
    status('offline', '☁️ Offline — zapiszę później', 'Brak połączenia z kontem. Pracujesz na kopii z tej przeglądarki — zapisze się, gdy wróci internet.');
    if (dirty) { clearTimeout(timer); timer = setTimeout(() => push(false), RETRY[0]); }
    listen();
  }

  function askRestore(b) {
    setTimeout(async () => {
      let ok = false;
      try {
        ok = await Org().UI.confirm({
          title: 'Niezapisane zmiany z tego urządzenia',
          message: 'W tej przeglądarce zostały zmiany, które nie zdążyły się zapisać' + (b.at ? ' (z ' + new Date(b.at).toLocaleString('pl-PL') + ')' : '') +
            ', a na koncie są nowsze dane z innego urządzenia. Wczytałem dane z konta. Przywrócić zamiast nich zmiany z tej przeglądarki?',
          confirmLabel: 'Przywróć zmiany stąd'
        });
      } catch (e) {}
      if (!ok) return;
      quiet = true;
      try { lsSet(K(), b.json); Org().Store.load(); Org().App.applyTheme(); Org().App.refresh(); } finally { quiet = false; }
      dirty = true; push(true);
    }, 900);
  }

  let listening = false;
  function listen() {
    if (listening) return;
    listening = true;
    window.addEventListener('online', () => { if (dirty) push(false); });
    // Druga karta Motywakcji zapisała na koncie → planer sam wczytuje dane (zdarzenie storage w app.js),
    // tu przejmujemy numer wersji, żeby kolejny zapis z tej karty nie był „konfliktem”.
    window.addEventListener('storage', (e) => {
      if (!user || e.key !== KM() || dirty || saving) return;
      const m = meta();
      if (m.version > version && !m.dirty) { version = m.version; lastJson = lsGet(K()); }
    });
    window.addEventListener('beforeunload', (e) => {
      if (dirty || saving) { e.preventDefault(); e.returnValue = ''; }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { if (dirty && !saving) push(false); }
      else checkRemote();
    });
  }

  window.MK = {
    boot: boot,
    saveNow: () => push(false),
    state: () => ({ version: version, dirty: dirty, saving: saving }),
    uid: () => (user && user.id) || null
  };
})();
