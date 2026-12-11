/* ============================================================
   💼 Studio — cloud.js: zapis na koncie Sowie Fiszki (Supabase, migracja #107)

   • Dostęp: tylko administrator (profiles.is_admin; baza sprawdza to drugi raz
     w każdym RPC studio_* — _is_admin()).
   • Dane: cały stan Studio = jeden dokument JSON na konto (studio_data), z numerem
     wersji — przy konflikcie pytamy „Wczytaj z konta” / „Zachowaj moje (nadpisz)”
     (jak Korepetycje, #104).
   • Kopia robocza w localStorage['studio:v1:<uid>'] (+ meta 'studio:meta:<uid>'):
     każdy zapis od razu lokalnie, do bazy po SAVE_DELAY; bez internetu ponawiamy.
   • Korepetycje: tylko ODCZYT dokumentu przez tutoring_load() (#104) — wpłaty jako
     przychody źródła C. Kopia (tylko potrzebne pola) w 'studio:kp:<uid>' do pracy offline.
   ============================================================ */
(function () {
  'use strict';
  const ST = window.ST = window.ST || {};
  const SAVE_DELAY = 1200;
  const RETRY = [5000, 15000, 30000, 60000];
  const CHECK_GAP = 60000;

  let sb = null, user = null;
  let version = 0, dirty = false, saving = false, again = false;
  let timer = null, retryN = 0, lastJson = null, conflictOpen = false, lastCheck = 0;

  const K = () => 'studio:v1:' + user.id;
  const KM = () => 'studio:meta:' + user.id;
  const KKP = () => 'studio:kp:' + user.id;
  const KSF = () => 'studio:sf:' + user.id;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
  const meta = () => { try { return JSON.parse(lsGet(KM()) || '{}') || {}; } catch (e) { return {}; } };
  const saveMeta = () => lsSet(KM(), JSON.stringify({ version: version, dirty: dirty, ok: true, at: Date.now() }));
  const esc = (s) => ST.U.esc(s);
  const errText = (e) => ((e && e.message) || '') + ' ' + ((e && e.code) || '');

  function status(kind, text, title) {
    const el = document.getElementById('stSync');
    if (!el) return;
    el.hidden = false;
    el.setAttribute('data-kind', kind);
    el.textContent = text;
    el.title = title || text;
  }
  const toast = (t, o) => { try { ST.UI.toast(t, o); } catch (e) {} };

  function gate(html, buttons) {
    const boot = document.getElementById('boot');
    if (boot) boot.remove();
    const g = document.getElementById('stGate');
    g.querySelector('.st-gate__body').innerHTML = html;
    g.querySelector('.st-gate__btns').innerHTML = (buttons || []).map((b) =>
      '<a class="btn ' + (b.primary ? 'btn--brand' : '') + '" href="' + esc(b.href) + '"' + (b.id ? ' id="' + b.id + '"' : '') + '>' + esc(b.label) + '</a>').join('');
    g.hidden = false;
  }

  /* ---------- zapis ---------- */
  function write(data) {
    const json = JSON.stringify(data);
    if (!lsSet(K(), json)) toast('Kopia robocza się nie zmieściła', { type: 'warn', desc: 'Zapisuję bezpośrednio na koncie — nie zamykaj karty do „✓ Zapisano”.' });
    if (json === lastJson) return;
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
    const json = lsGet(K()) || JSON.stringify(ST.data || {});
    let data;
    try { data = JSON.parse(json); } catch (e) { return; }
    saving = true;
    status('saving', '⏳ Zapisuję…');
    let res = null, err = null;
    try {
      const r = await sb.rpc('studio_save', { p_data: data, p_version: version, p_force: !!force });
      res = r.data; err = r.error;
    } catch (e) { err = e; }
    saving = false;
    if (err) {
      const m = errText(err);
      if (/NOT_ALLOWED/.test(m)) { status('error', '⚠️ Brak uprawnień', 'Studio zapisuje tylko administrator'); return; }
      if (/TOO_BIG/.test(m)) { status('error', '⚠️ Za dużo danych'); toast('Za dużo danych do zapisania (ponad 5 MB)', { type: 'bad' }); return; }
      if (/studio_save|PGRST202|42883/.test(m)) { status('error', '⚠️ Wymaga migracji #107'); return; }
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
    if (lsGet(K()) === json) dirty = false;
    saveMeta();
    status('ok', '✓ Zapisano', 'Dane są zapisane na Twoim koncie Sowie Fiszki');
    if (dirty || again) { again = false; schedule(); }
  }

  async function fetchServer() {
    const r = await sb.rpc('studio_load');
    if (r.error) throw r.error;
    return Array.isArray(r.data) ? (r.data[0] || null) : (r.data || null);
  }
  function applyServer(row) {
    version = row ? row.o_version : 0;
    const data = row && row.o_data ? row.o_data : null;
    if (data) lsSet(K(), JSON.stringify(data)); else lsDel(K());
    ST.data = ST.M.migrate(data);
    lastJson = lsGet(K());
    dirty = false; saveMeta();
    try { ST.App.refresh(); } catch (e) {}
    status('ok', '✓ Zapisano');
  }
  async function onConflict(row) {
    if (conflictOpen) return;
    conflictOpen = true;
    status('conflict', '⚠️ Zmiany na innym urządzeniu');
    const when = row && row.o_updated_at ? new Date(row.o_updated_at).toLocaleString('pl-PL') : '';
    let ok = true;
    try {
      ok = await ST.UI.confirm({
        title: 'Dane zmieniono na innym urządzeniu', dismissible: false,
        text: 'Na Twoim koncie jest nowsza wersja danych Studio' + (when ? ' (zapisana ' + when + ')' : '') +
          ' niż ta w tym oknie. Wczytać dane z konta? Zmiany z tego okna od ostatniego zapisu przepadną.',
        warning: 'Wybierz „Zachowaj moje”, jeśli to tutaj są właściwe dane — wtedy nadpiszą wersję na koncie.',
        confirmLabel: 'Wczytaj z konta', cancelLabel: 'Zachowaj moje (nadpisz)'
      });
    } catch (e) { ok = true; }
    conflictOpen = false;
    if (ok) {
      try { applyServer(await fetchServer()); toast('Wczytano najnowsze dane z konta', { type: 'ok' }); }
      catch (e) { status('offline', '☁️ Offline — spróbuję później'); }
    } else { dirty = true; push(true); }
  }
  async function checkRemote() {
    if (!user || saving || conflictOpen || Date.now() - lastCheck < CHECK_GAP) return;
    lastCheck = Date.now();
    let v = null;
    try {
      const r = await sb.from('studio_data').select('version').eq('user_id', user.id).maybeSingle();
      if (r.error) return;
      v = r.data ? r.data.version : 0;
    } catch (e) { return; }
    if (v === version) return;
    if (dirty) { push(false); return; }
    try { applyServer(await fetchServer()); toast('Wczytano zmiany z innego urządzenia', { type: 'info' }); } catch (e) {}
  }

  /* ---------- Korepetycje: tylko odczyt ---------- */
  function slim(d) {
    const pick = (arr, f) => (Array.isArray(arr) ? arr : []).filter((x) => x && x.id).map(f);
    return {
      payments: pick(d.payments, (p) => ({ id: p.id, studentId: p.studentId || null, amount: Number(p.amount) || 0, date: p.date, method: p.method || '', status: p.status || 'paid', lessonIds: Array.isArray(p.lessonIds) ? p.lessonIds : [], packageId: p.packageId || null, note: p.note || '' })),
      students: pick(d.students, (s) => ({ id: s.id, firstName: s.firstName || '', lastName: s.lastName || '', parentContact: s.parentContact || '' })),
      lessons: pick(d.lessons, (l) => ({ id: l.id, date: l.date })),
      packages: pick(d.packages, (k) => ({ id: k.id, lessonsCount: Number(k.lessonsCount) || 0 })),
      demo: !!(d.settings && d.settings.demoData)
    };
  }
  async function loadKP() {
    if (!sb || !user) return ST.kp;
    ST.kp = Object.assign({}, ST.kp || {}, { loading: true });
    try { ST.App.onKp(); } catch (e) {}
    let row = null, err = null;
    try {
      const r = await sb.rpc('tutoring_load');
      if (r.error) err = r.error; else row = Array.isArray(r.data) ? (r.data[0] || null) : (r.data || null);
    } catch (e) { err = e; }
    if (err) {
      const m = errText(err);
      const missing = /tutoring_load|PGRST202|42883/.test(m);
      ST.kp = Object.assign({}, ST.kp || {}, { loading: false, ok: false, stale: !!(ST.kp && ST.kp.payments), missing: missing, error: missing ? 'Korepetycje wymagają migracji #104' : 'Brak połączenia — pokazuję ostatnio wczytane wpłaty' });
    } else {
      const snap = Object.assign(slim((row && row.o_data) || {}), { loadedAt: new Date().toISOString(), version: row ? row.o_version : 0, none: !row });
      lsSet(KKP(), JSON.stringify(snap));
      ST.kp = Object.assign(snap, { loading: false, ok: true, stale: false, error: '' });
    }
    try { ST.App.onKp(); } catch (e) {}
    return ST.kp;
  }
  // 🦉 Płatności za Premium (#116): opłacone zamówienia przez pay_admin_orders (admin) — tylko odczyt.
  async function loadSF() {
    if (!sb || !user) return ST.sf;
    ST.sf = Object.assign({}, ST.sf || {}, { loading: true });
    let rows = null, err = null;
    try {
      const r = await sb.rpc('pay_admin_orders', { p_from: null, p_to: null, p_limit: 1000 });
      if (r.error) err = r.error; else rows = Array.isArray(r.data) ? r.data : [];
    } catch (e) { err = e; }
    if (err) {
      const missing = /pay_admin_orders|PGRST202|42883/.test(errText(err));
      ST.sf = Object.assign({}, ST.sf || {}, { loading: false, ok: false, missing: missing, error: missing ? '' : 'Brak połączenia — pokazuję ostatnio wczytane płatności' });
    } else {
      const keep = ['id', 'paid_at', 'amount_gr', 'fee_gr', 'kind', 'months', 'qty', 'method', 'status', 'test', 'buyer', 'who'];
      const orders = rows.filter((o) => o && (o.status === 'paid' || o.status === 'refunded')).map((o) => { const x = {}; keep.forEach((k) => { x[k] = o[k]; }); return x; });
      const snap = { orders: orders, loadedAt: new Date().toISOString() };
      lsSet(KSF(), JSON.stringify(snap));
      ST.sf = Object.assign(snap, { loading: false, ok: true, error: '' });
    }
    try { ST.App.onKp(); } catch (e) {}
    return ST.sf;
  }
  function cachedSF() {
    try { const s = JSON.parse(lsGet(KSF()) || 'null'); if (s && Array.isArray(s.orders)) return Object.assign(s, { ok: false, loading: true, error: '' }); } catch (e) {}
    return null;
  }
  function cachedKP() {
    try { const s = JSON.parse(lsGet(KKP()) || 'null'); if (s && Array.isArray(s.payments)) return Object.assign(s, { ok: false, stale: true, loading: true, error: '' }); } catch (e) {}
    return null;
  }

  /* ---------- start ---------- */
  const AFTER_LOGIN = 'studio:after-login';
  async function boot(start) {
    sb = (window.supabase && typeof window.supabase.rpc === 'function') ? window.supabase : null;
    if (!sb) {
      gate('Nie udało się połączyć z Sowimi Fiszkami. Sprawdź internet i odśwież stronę.', [{ label: '↻ Odśwież', href: 'studio.html', primary: true }]);
      return;
    }
    let session = null;
    try { session = (await sb.auth.getSession()).data.session; } catch (e) {}
    if (!session) {
      try { if (location.hash && location.hash.length > 2) sessionStorage.setItem(AFTER_LOGIN, location.hash); } catch (e) {}
      gate('<b>Zaloguj się na konto administratora</b> Sowich Fiszek, żeby otworzyć Studio — Twoje przychody, koszty, rachunki i terminy. ' +
        'Wszystko zapisuje się na Twoim koncie.',
        [{ label: '🔑 Zaloguj się', href: 'index.html?redirect=studio.html', primary: true }, { label: '← Sowie Fiszki', href: 'app.html' }]);
      return;
    }
    user = session.user;
    try {
      const h = sessionStorage.getItem(AFTER_LOGIN);
      if (h) { sessionStorage.removeItem(AFTER_LOGIN); if (!location.hash || location.hash.length <= 2) history.replaceState(null, '', location.pathname + location.search + h); }
    } catch (e) {}

    let p = null, perr = null;
    try {
      const r = await sb.from('profiles').select('is_admin,username,nickname').eq('id', user.id).maybeSingle();
      p = r.data; perr = r.error;
    } catch (e) { perr = e; }
    const m0 = meta();
    if (!p && perr) {
      if (m0.ok && lsGet(K())) return startOffline(start, m0);
      gate('Brak połączenia z Sowimi Fiszkami. Sprawdź internet i odśwież stronę.', [{ label: '↻ Odśwież', href: 'studio.html', primary: true }]);
      return;
    }
    if (!p || !p.is_admin) { notAdmin(); return; }
    ST.profile = p;

    let row = null, lerr = null;
    try { row = await fetchServer(); } catch (e) { lerr = e; }
    if (lerr) {
      const msg = errText(lerr);
      if (/NOT_ALLOWED/.test(msg)) { notAdmin(); return; }
      if (/studio_load|PGRST202|42883/.test(msg)) {
        gate('Studio wymaga uruchomienia migracji <b>#107</b> (<code>studio-data.sql</code>) w Supabase → SQL Editor.',
          [{ label: '← Sowie Fiszki', href: 'app.html', primary: true }]);
        return;
      }
      if (lsGet(K())) return startOffline(start, m0);
      gate('Nie udało się wczytać danych z konta. Sprawdź internet i odśwież stronę.', [{ label: '↻ Odśwież', href: 'studio.html', primary: true }]);
      return;
    }

    const local = lsGet(K());
    let restore = null;
    if (!row) {
      version = 0;
      if ((m0.version || 0) > 0) { lsDel(K()); dirty = false; }
      else dirty = !!(local && m0.dirty);
    } else if (local && m0.dirty && m0.version === row.o_version) {
      version = row.o_version; dirty = true;
    } else {
      if (local && m0.dirty) { restore = { json: local, at: m0.at }; lsSet('studio:backup:' + user.id, local); }
      lsSet(K(), JSON.stringify(row.o_data));
      version = row.o_version; dirty = false;
    }
    let data = null;
    try { data = JSON.parse(lsGet(K()) || 'null'); } catch (e) {}
    ST.data = ST.M.migrate(data);
    lastJson = dirty ? null : lsGet(K());
    saveMeta();
    ST.kp = cachedKP();
    ST.sf = cachedSF();
    start();
    if (dirty) schedule(300); else status('ok', '✓ Zapisano', 'Dane są zapisane na Twoim koncie Sowie Fiszki');
    if (restore) askRestore(restore);
    listen();
    loadKP();
    loadSF();
  }
  function notAdmin() {
    gate('<b>💼 Studio jest dostępne tylko dla administratora</b> Sowich Fiszek — to prywatne narzędzie do prowadzenia działalności właściciela.',
      [{ label: '← Sowie Fiszki', href: 'app.html', primary: true }]);
  }
  function startOffline(start, m0) {
    version = m0.version || 0; dirty = !!m0.dirty;
    let data = null;
    try { data = JSON.parse(lsGet(K()) || 'null'); } catch (e) {}
    ST.data = ST.M.migrate(data);
    lastJson = dirty ? null : lsGet(K());
    ST.kp = cachedKP();
    if (ST.kp) Object.assign(ST.kp, { loading: false, error: 'Brak połączenia — pokazuję ostatnio wczytane wpłaty' });
    ST.sf = cachedSF();
    if (ST.sf) Object.assign(ST.sf, { loading: false });
    start();
    status('offline', '☁️ Offline — zapiszę później', 'Brak połączenia z kontem. Pracujesz na kopii z tej przeglądarki — zapisze się, gdy wróci internet.');
    if (dirty) { clearTimeout(timer); timer = setTimeout(() => push(false), RETRY[0]); }
    listen();
  }
  function askRestore(b) {
    setTimeout(async () => {
      const ok = await ST.UI.confirm({
        title: 'Niezapisane zmiany z tego urządzenia',
        text: 'W tej przeglądarce zostały zmiany, które nie zdążyły się zapisać' + (b.at ? ' (z ' + new Date(b.at).toLocaleString('pl-PL') + ')' : '') +
          ', a na koncie są nowsze dane z innego urządzenia. Wczytałem dane z konta. Przywrócić zamiast nich zmiany z tej przeglądarki?',
        confirmLabel: 'Przywróć zmiany stąd', cancelLabel: 'Zostaw dane z konta'
      });
      if (!ok) return;
      let data = null;
      try { data = JSON.parse(b.json); } catch (e) { return; }
      lsSet(K(), b.json);
      ST.data = ST.M.migrate(data);
      try { ST.App.refresh(); } catch (e) {}
      dirty = true; push(true);
    }, 800);
  }
  let listening = false;
  function listen() {
    if (listening) return;
    listening = true;
    window.addEventListener('online', () => { if (dirty) push(false); loadKP(); loadSF(); });
    window.addEventListener('beforeunload', (e) => { if (dirty || saving) { e.preventDefault(); e.returnValue = ''; } });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { if (dirty && !saving) push(false); }
      else {
        checkRemote();
        // powrót z karty Korepetycji — nowe wpłaty (najwyżej co 2 minuty, oszczędnie dla bazy)
        const at = ST.kp && ST.kp.loadedAt ? Date.parse(ST.kp.loadedAt) : 0;
        if (!(ST.kp && ST.kp.loading) && Date.now() - at > 120000) { loadKP(); loadSF(); }
      }
    });
  }

  async function clearAll() {
    const r = await sb.rpc('studio_clear');
    if (r.error) throw r.error;
    clearTimeout(timer);
    version = 0; dirty = false;
    lsDel(K());
    ST.data = ST.M.migrate(null);
    lastJson = null; saveMeta();
    status('ok', '✓ Zapisano');
  }

  ST.Cloud = {
    boot, write, loadKP, loadSF, clearAll,
    saveNow: () => push(false),
    state: () => ({ version: version, dirty: dirty, saving: saving, user: user && user.id })
  };
})();
