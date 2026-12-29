// ============================================================
//  🎭 ACTOMIND — zapis na koncie Sowie Fiszki (Supabase, migracja #105)
//
//  • Dostęp: każde zalogowane konto z Premium albo w darmowym miesiącu ActoMind
//    (30 dni od pierwszego wejścia bez Premium — liczy i zapisuje baza:
//    actomind_status). Niezalogowany / po darmowym miesiącu / brak #105 → bramka #amGate.
//  • Dane: ActoMind trzyma rekordy w IndexedDB ('actomind:<user id>'). Rekordy magazynów
//    scripts, progress, sessions, rehearsals, meta + ustawienia (bez kluczy urządzenia)
//    zapisujemy na koncie (actomind_items) — każdy rekord osobno, z czasem zmiany (ct).
//    Nagrania mikrofonu, pliki audio i pamięć głosów zostają TYLKO na urządzeniu.
//  • Wysyłanie: hak w js/core/db.js (put / delete / clear / putMany / deleteByIndex)
//    i w zapisie ustawień → kolejka kluczy localStorage['actomind.pending.<uid>'];
//    partie 4 s po ostatniej zmianie (najpóźniej co 20 s przy ciągłej nauce), przy
//    ukryciu karty i po powrocie internetu; wartość czytana z IndexedDB w chwili wysyłki.
//  • Pobieranie: kursor rev (localStorage['actomind.sync.<uid>']) — przy starcie przed
//    wczytaniem aplikacji i po powrocie na kartę (najwyżej raz na minutę); zapis do
//    IndexedDB bez haków (dbRaw). Rekord z niewysłaną zmianą tutaj — wygrywa lokalny;
//    baza rozstrzyga „ostatni zapis wygrywa” wg ct (wynik OLDER → wersja z konta).
//  • „Usuń wszystkie dane” → actomind_clear (nagrobki dla innych urządzeń).
//  ⚠️ PROMO_END musi być taki sam jak w db.js (_PROMO_END) i actomind-data.sql.
// ============================================================
window.AMCloud = (function () {
  'use strict';

  const PROMO_END = Date.parse('2027-02-01T00:00:00');   // ⚠️ jak db.js isPromoActive() i _actomind_premium (#105)
  // 8.12.2026: ActoMind na razie tylko dla administratora — właściciel rozważy później Premium.
  // ADMIN_ONLY = false przywraca Premium + 30 dni gratis od pierwszego wejścia (actomind_status).
  const ADMIN_ONLY = true;
  const KEYPATH = { scripts: 'id', progress: 'id', sessions: 'id', rehearsals: 'id', meta: 'key' };   // magazyny na koncie
  const DEVICE_SETTINGS = ['backendUrl', 'accessCode', 'cloudConsent', 'micConsent', 'sttConsent'];   // jak store.js
  const SETTINGS = 'settings';
  const SEP = '\u0001';
  const IDLE = 4000, MAX_WAIT = 20000, CHECK_GAP = 60000, OFFLINE_DAYS = 14;
  const RETRY = [5000, 15000, 30000, 60000, 120000];
  const BATCH_ITEMS = 150, BATCH_BYTES = 4000000, ITEM_MAX = 3000000, PULL_LIMIT = 200;
  const BASE = 'actomind/js/';

  let sb = null, user = null, st = null, dbm = null;
  let pending = {}, meta = {};
  let timer = null, firstAt = 0, pushing = false, again = false, retryN = 0, lastCheck = 0, checking = false;
  let appRunning = false, listening = false, locked = false;
  let kind = '', text = '', title = '';
  const acked = new Map();          // klucz → rev naszego zapisu (bez „echa” przy pobieraniu)
  const listeners = new Set();

  // ── pomocnicze ──────────────────────────────────────────────────
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const json = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const KP = () => 'actomind.pending.' + user.id;
  const KM = () => 'actomind.sync.' + user.id;
  const KS = () => 'actomind.settings.' + user.id;
  const savePending = () => lsSet(KP(), JSON.stringify(pending));
  const saveMeta = () => lsSet(KM(), JSON.stringify(meta));
  const keyOf = (store, id) => store + SEP + id;
  const splitKey = (k) => { const i = k.indexOf(SEP); return [k.slice(0, i), k.slice(i + 1)]; };
  const errMsg = (e) => ((e && e.message) || '') + ' ' + ((e && e.code) || '') + ' ' + ((e && e.details) || '');
  const isMissing = (e) => /actomind_|PGRST202|42883|does not exist/.test(errMsg(e));
  const isNet = (e) => !navigator.onLine || /fetch|network|Failed to|Load failed|NetworkError|timeout/i.test(errMsg(e));
  const days = (ms) => Math.max(0, Math.ceil(ms / 864e5));
  // te same moduły (te same adresy), których używa aplikacja; adres względem strony, nie tego pliku
  const mod = (p) => import(new URL(BASE + p, document.baseURI).href);

  function setUid(id) {
    window.AM_UID = id;
    pending = json(lsGet('actomind.pending.' + id), {}) || {};
    meta = json(lsGet('actomind.sync.' + id), {}) || {};
    if (typeof meta.cursor !== 'number') meta.cursor = 0;
    meta.failed = meta.failed || {};
  }

  // ── wskaźnik zapisu w nagłówku ──────────────────────────────────
  const LABELS = {
    ok: ['✓', 'Zapisano', 'Dane są zapisane na Twoim koncie Sowie Fiszki'],
    pending: ['⏳', 'Zapisuję…', 'Zmiany zapiszą się na Twoim koncie za chwilę'],
    saving: ['⏳', 'Zapisuję…', 'Zapisuję zmiany na Twoim koncie'],
    offline: ['☁️', 'Offline — zapiszę później', 'Brak połączenia z kontem. Zmiany są bezpieczne w tej przeglądarce i zapiszą się same, gdy wróci internet.'],
    error: ['⚠️', 'Błąd zapisu', 'Nie udało się zapisać na koncie — spróbuję ponownie.'],
    partial: ['⚠️', 'Nie wszystko zapisane', ''],
    migration: ['⚠️', 'Wymaga migracji #105', 'Administrator musi uruchomić migrację #105 (actomind-data.sql) w Supabase. Do tego czasu dane są tylko w tej przeglądarce.'],
    blocked: ['⚠️', 'Darmowy miesiąc minął', 'Zmiany zostają w tej przeglądarce, ale nie zapiszą się na koncie bez Premium.'],
    account: ['⚠️', 'Inne konto', 'W tej przeglądarce zalogowano się na inne konto Sowie Fiszki — odśwież stronę.'],
    login: ['⚠️', 'Zaloguj się', 'Sesja wygasła — zaloguj się ponownie w Sowich Fiszkach. Zmiany są bezpieczne w tej przeglądarce.'],
  };
  function setStatus(k, extraTitle) {
    if (k === 'ok' && Object.keys(meta.failed || {}).length) k = 'partial';
    kind = k;
    const L = LABELS[k] || LABELS.error;
    text = L[0] + ' ' + L[1];
    title = extraTitle || L[2] || text;
    if (k === 'partial' && !extraTitle) title = failedText();
    const el = document.getElementById('amSync');
    if (el) {
      el.hidden = false;
      el.setAttribute('data-kind', k);
      el.innerHTML = '<span class="am-ico" aria-hidden="true">' + L[0] + '</span><span class="am-txt">' + esc(L[1]) + '</span>';
      el.title = title;
      el.setAttribute('aria-label', text);
    }
    listeners.forEach((fn) => { try { fn(); } catch (e) {} });
  }
  function failedText() {
    const f = meta.failed || {};
    const names = Object.keys(f).map((k) => {
      const [s] = splitKey(k);
      const why = f[k] === 'TOO_BIG' ? 'za duży (ponad 3 MB)' : f[k] === 'LIMIT' ? 'brak miejsca na koncie (limit 30 MB)' : 'odrzucony';
      return (s === 'scripts' ? 'scenariusz' : s === SETTINGS ? 'ustawienia' : 'rekord') + ': ' + why;
    });
    return 'Część danych nie zapisała się na koncie — ' + names.slice(0, 3).join('; ') + (names.length > 3 ? '…' : '') + '. Są bezpieczne w tej przeglądarce.';
  }
  async function toast(msg, opts) {
    try { (await mod('ui/dom.js')).toast(msg, opts || {}); } catch (e) {}
  }

  // ── bramka ──────────────────────────────────────────────────────
  function gate(html, buttons) {
    const boot = document.getElementById('amBoot');
    if (boot) boot.remove();
    const g = document.getElementById('amGate');
    if (!g) { alert(String(html).replace(/<[^>]+>/g, '')); return; }
    g.querySelector('.am-gate__body').innerHTML = html;
    const box = g.querySelector('.am-gate__btns');
    box.innerHTML = '';
    (buttons || []).forEach((b) => {
      const el = document.createElement(b.href ? 'a' : 'button');
      el.className = 'btn' + (b.primary ? ' btn-primary' : '');
      if (b.href) el.href = b.href; else { el.type = 'button'; el.addEventListener('click', b.onClick); }
      el.textContent = b.label;
      box.appendChild(el);
    });
    g.hidden = false;
    document.body.classList.add('am-gated');
  }
  const BACK = { label: '← Sowie Fiszki', href: 'app.html' };
  const RELOAD = { label: '↻ Odśwież', href: 'actomind.html', primary: true };
  function gateLogin() {
    gate('<p><b>ActoMind</b> pomaga nauczyć się roli na pamięć: czytanie i słuchanie scenariusza, ćwiczenia z pierwszymi literami i znikającymi słowami, próba z wirtualnym partnerem i plan do premiery.</p>' +
      '<p>Zaloguj się na konto Sowie Fiszki — scenariusze, postępy i ustawienia zapiszą się na Twoim koncie i zobaczysz je na każdym urządzeniu.</p>' +
      '<p class="am-gate__note">' + (ADMIN_ONLY ? '🛡️ Na razie tylko dla administratora' : '⭐ Premium · pierwszy miesiąc za darmo') + '</p>',
      [{ label: '🔑 Zaloguj się', href: 'index.html?redirect=actomind.html', primary: true },
        { label: '✨ Załóż konto', href: 'index.html?redirect=actomind.html' },
        { label: '← Sowie Fiszki', href: 'home.html' }]);
  }
  function gateTrialOver() {
    gate('<p><b>Darmowy miesiąc ActoMind minął.</b> ActoMind jest częścią <b>Premium</b> Sowich Fiszek.</p>' +
      '<p>Twoje scenariusze, postępy i ustawienia są bezpieczne na koncie — po włączeniu Premium wszystko będzie na swoim miejscu. ' +
      'Możesz też pobrać kopię swoich danych (plik do „Importu kopii” w ActoMind).</p>',
      [{ label: '⭐ Zobacz Premium', href: 'app.html?go=premium', primary: true },
        { label: '📥 Pobierz kopię moich danych', onClick: downloadCopy },
        BACK]);
  }
  // konto bez uprawnień administratora (ADMIN_ONLY) — kopia danych, gdyby ktoś zaczął pracę przed 8.12.2026
  const gateAdminOnly = () => gate('<p><b>ActoMind</b> jest na razie dostępny tylko dla administratora Sowich Fiszek.</p>' +
    '<p>Scenariusze zapisane tu wcześniej są bezpieczne na koncie — możesz pobrać ich kopię.</p>',
    [BACK, { label: '📥 Pobierz kopię moich danych', onClick: downloadCopy }]);
  const gateNoConnection = () => gate('<p>Nie udało się połączyć z Sowimi Fiszkami. Sprawdź internet i odśwież stronę.</p>', [RELOAD, BACK]);
  const gateMigration = () => gate('<p>ActoMind wymaga uruchomienia migracji <b>#105</b> (<code>actomind-data.sql</code>) w Supabase.</p>', [BACK]);

  // Po zmianie konta w innej karcie — nie wysyłamy danych tego konta na cudze konto
  function lockOut() {
    if (locked) return;
    locked = true;
    clearTimeout(timer);
    setStatus('account');
    gate('<p>W tej przeglądarce zalogowano się na <b>inne konto</b> Sowie Fiszki albo wylogowano się.</p>' +
      '<p>Niewysłane zmiany są bezpieczne w tej przeglądarce — zapiszą się po ponownym zalogowaniu na to konto.</p>', [RELOAD, BACK]);
  }
  // Sesja nadal należy do tego konta? (false = inne konto; null = brak sesji / offline)
  async function sameUser() {
    if (!sb) return null;
    let s = null;
    try { s = (await sb.auth.getSession()).data.session; } catch (e) { return null; }
    if (!s) return null;
    return s.user && s.user.id === user.id;
  }

  // ── status dostępu (actomind_status) ────────────────────────────
  async function fetchStatus() {
    const r = await sb.rpc('actomind_status');
    if (r.error) throw r.error;
    const s = Array.isArray(r.data) ? r.data[0] : r.data;
    if (!s) throw new Error('actomind_status: pusto');
    const now = s.o_now ? Date.parse(s.o_now) : Date.now();
    st = {
      allowed: !!s.o_allowed, premium: !!s.o_premium, reason: s.o_reason || null,
      trialStart: s.o_trial_started_at ? Date.parse(s.o_trial_started_at) : null,
      trialEnd: s.o_trial_ends_at ? Date.parse(s.o_trial_ends_at) : null,
      skew: now - Date.now(), maxRev: Number(s.o_max_rev) || 0, items: s.o_items || 0, bytes: Number(s.o_bytes) || 0,
    };
    meta.status = { allowed: st.allowed, premium: st.premium, reason: st.reason, trialEnd: st.trialEnd, at: Date.now() };
    saveMeta();
    return st;
  }
  function offlineAllowed(m) {
    const s = m && m.status;
    if (!m || !m.ok || !s || !s.allowed) return false;
    if (ADMIN_ONLY && s.reason !== 'admin') return false;
    const now = Date.now();
    if (now - (s.at || 0) > OFFLINE_DAYS * 864e5) return false;
    if (s.premium) return !(s.reason === 'promo' && now >= PROMO_END);
    return !!s.trialEnd && now < s.trialEnd;
  }

  // ── IndexedDB ───────────────────────────────────────────────────
  async function idb() { if (!dbm) dbm = await mod('core/db.js'); return dbm; }
  function settingsPayload() {
    const s = json(lsGet(KS()), null);
    if (!s || typeof s !== 'object') return null;
    const o = Object.assign({}, s);
    DEVICE_SETTINGS.forEach((k) => { delete o[k]; });
    return o;
  }
  // Kursor mówi „pobrano już do rev N”, ale przeglądarka mogła w międzyczasie usunąć IndexedDB (czyszczenie danych
  // witryny, brak miejsca, Safari po tygodniu bez wizyty), zostawiając localStorage. Pusta baza tutaj + kursor > 0 →
  // pobieramy wszystko z konta od początku (inaczej ActoMind pokazywał pusto, choć scenariusze były na koncie).
  async function localEmpty() {
    try { const d = (await idb()).dbRaw; for (const s of Object.keys(KEYPATH)) if (await d.count(s)) return false; return true; }
    catch (e) { return false; }
  }
  async function readLocal(store, id) {
    if (store === SETTINGS) return settingsPayload();
    return (await (await idb()).dbRaw.get(store, id)) || null;
  }

  // ── haki z db.js / store.js ─────────────────────────────────────
  function syncs(store) { return !!KEYPATH[store] && !!user && !locked; }
  function changed(store, keys) {
    if (!syncs(store)) return;
    const now = Date.now();
    let n = 0;
    for (const id of keys) {
      if (id == null) continue;
      const k = keyOf(store, String(id));
      pending[k] = Math.max(now, (pending[k] || 0) + 1);
      if (meta.failed[k]) { delete meta.failed[k]; saveMeta(); }
      n++;
    }
    if (n) { savePending(); schedule(); }
  }
  function settingsChanged() {
    if (!user || locked) return;
    const k = keyOf(SETTINGS, SETTINGS);
    pending[k] = Math.max(Date.now(), (pending[k] || 0) + 1);
    savePending();
    schedule();
  }
  function wipe(ct) {
    if (!user || locked) return;
    pending = {};
    meta.failed = {};
    meta.wipe = Math.max(meta.wipe || 0, ct || Date.now());
    savePending(); saveMeta();
    schedule(300);
  }

  // ── wysyłanie ───────────────────────────────────────────────────
  function schedule(delay) {
    if (!user || locked || !sb) return;
    if (kind !== 'migration' && kind !== 'blocked') setStatus('pending');
    const now = Date.now();
    if (!firstAt) firstAt = now;
    const wait = Math.max(0, Math.min(delay == null ? IDLE : delay, firstAt + MAX_WAIT - now));
    clearTimeout(timer);
    timer = setTimeout(push, wait);
  }
  function retryLater() {
    clearTimeout(timer);
    timer = setTimeout(push, RETRY[Math.min(retryN++, RETRY.length - 1)]);
  }

  async function buildBatch() {
    const keys = Object.keys(pending).filter((k) => !meta.failed[k]).sort((a, b) => pending[a] - pending[b]);
    const items = [], cts = {};
    let bytes = 0, skipped = false;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const [store, id] = splitKey(k);
      const ct = pending[k];
      let data = null;
      try { data = await readLocal(store, id); } catch (e) { continue; }
      const item = data == null ? { store, id, deleted: true, ct } : { store, id, data, deleted: false, ct };
      const size = data == null ? 80 : JSON.stringify(data).length + 80;
      if (size > ITEM_MAX) {   // za duży — nie wysyłamy (baza i tak odrzuci)
        meta.failed[k] = 'TOO_BIG';
        if (pending[k] === ct) delete pending[k];
        skipped = true;
        continue;
      }
      if (items.length && (items.length >= BATCH_ITEMS || bytes + size > BATCH_BYTES)) {
        return { items, cts, more: true };
      }
      items.push(item); cts[k] = ct; bytes += size;
    }
    if (skipped) { savePending(); saveMeta(); }
    return { items, cts, more: false };
  }

  async function push() {
    clearTimeout(timer); timer = null;
    if (!sb || !user || locked) return;
    if (kind === 'blocked' || kind === 'migration') return;   // wznowi checkRemote, gdy dostęp wróci
    if (pushing) { again = true; return; }
    if (!meta.wipe && !Object.keys(pending).filter((k) => !meta.failed[k]).length) {
      firstAt = 0;
      if (kind !== 'migration' && kind !== 'blocked') setStatus('ok');
      return;
    }
    pushing = true;
    let remote = null;
    try {
      const same = await sameUser();
      if (same === false) { pushing = false; lockOut(); return; }
      if (same === null) throw Object.assign(new Error(navigator.onLine ? 'NO_SESSION' : 'offline'), { noSession: navigator.onLine });
      setStatus('saving');
      if (meta.wipe) {
        const r = await sb.rpc('actomind_clear', { p_before: meta.wipe });
        if (r.error) throw r.error;
        meta.wipe = null; saveMeta();
      }
      for (let guard = 0; guard < 400; guard++) {
        const b = await buildBatch();
        if (!b.items.length) break;
        const r = await sb.rpc('actomind_push', { p_items: b.items });
        if (r.error) throw r.error;
        remote = mergeRemote(remote, await handleResults(b, Array.isArray(r.data) ? r.data : []));
        if (!b.more) break;
      }
      retryN = 0; firstAt = 0;
      meta.ok = true; meta.at = Date.now(); saveMeta();
      setStatus(Object.keys(pending).some((k) => !meta.failed[k]) ? 'pending' : 'ok');
    } catch (e) {
      onPushError(e);
    } finally {
      pushing = false;
    }
    if (remote) await afterRemote(remote);
    if (again) { again = false; if (Object.keys(pending).length) schedule(IDLE); }
  }

  async function handleResults(b, results) {
    const remote = { rows: [], settings: null };
    for (const res of results) {
      if (!res || res.store == null || res.id == null) continue;
      const k = keyOf(res.store, String(res.id));
      const sentCt = b.cts[k];
      if (res.ok) {
        acked.set(k, Number(res.rev));
        if (pending[k] === sentCt) delete pending[k];
      } else if (res.err === 'OLDER') {
        // na koncie jest nowsza zmiana z innego urządzenia — wczytujemy ją tutaj
        if (pending[k] === sentCt) {
          delete pending[k];
          acked.set(k, Number(res.rev));
          if (res.store === SETTINGS) remote.settings = res.deleted ? {} : res.data;
          else remote.rows.push({ o_store: res.store, o_id: String(res.id), o_data: res.data, o_deleted: !!res.deleted });
        }
      } else {
        meta.failed[k] = res.err || 'ERR';
        if (pending[k] === sentCt) delete pending[k];
      }
    }
    savePending(); saveMeta();
    if (remote.rows.length || remote.settings) {
      await applyRows(remote.rows);
      return remote;
    }
    return null;
  }
  const mergeRemote = (a, b) => (!b ? a : !a ? b : { rows: a.rows.concat(b.rows), settings: b.settings || a.settings });

  function onPushError(e) {
    const m = errMsg(e);
    if (/NOT_ALLOWED/.test(m)) {
      setStatus('blocked');
      toast('Darmowy miesiąc ActoMind minął — zmiany zostają w tej przeglądarce, ale nie zapiszą się na koncie.', { type: 'error', timeout: 10000, action: { label: '⭐ Premium', onClick: () => { location.href = 'app.html?go=premium'; } } });
      return;
    }
    if (isMissing(e)) { setStatus('migration'); return; }
    if (e && e.noSession) { setStatus('login'); retryLater(); return; }
    if (isNet(e)) { setStatus('offline'); retryLater(); return; }
    console.warn('ActoMind: zapis na koncie', e);
    setStatus('error', 'Nie udało się zapisać na koncie (' + String((e && e.message) || e).slice(0, 120) + ') — spróbuję ponownie.');
    retryLater();
  }

  // ── pobieranie zmian ────────────────────────────────────────────
  async function applyRows(rows) {
    const d = (await idb()).dbRaw;
    const puts = {}, dels = {};
    for (const r of rows) {
      const store = r.o_store, kp = KEYPATH[store];
      if (!kp) continue;
      if (r.o_deleted || !r.o_data || typeof r.o_data !== 'object') (dels[store] = dels[store] || []).push(r.o_id);
      else { const v = r.o_data; if (v[kp] == null) v[kp] = r.o_id; (puts[store] = puts[store] || []).push(v); }
    }
    for (const s of Object.keys(dels)) await d.deleteMany(s, dels[s]);
    for (const s of Object.keys(puts)) await d.putMany(s, puts[s]);
  }

  // Wszystkie zmiany po kursorze → IndexedDB (bez haków). Zwraca { rows, settings } zastosowanych.
  async function pullAll(maxRev) {
    const out = { rows: [], settings: null };
    let since = meta.cursor || 0;
    for (let guard = 0; guard < 2000; guard++) {
      const r = await sb.rpc('actomind_pull', { p_since: since, p_limit: PULL_LIMIT });
      if (r.error) throw r.error;
      const rows = Array.isArray(r.data) ? r.data : [];
      if (!rows.length) break;
      const use = [];
      for (const row of rows) {
        const rev = Number(row.o_rev) || 0;
        since = Math.max(since, rev);
        const k = keyOf(row.o_store, String(row.o_id));
        if (acked.get(k) === rev) continue;   // nasz własny zapis
        if (pending[k] != null) continue;     // niewysłana zmiana tutaj wygrywa (zostanie wysłana)
        if (row.o_store === SETTINGS) { out.settings = row.o_deleted ? {} : (row.o_data || {}); continue; }
        use.push(row);
      }
      await applyRows(use);
      out.rows.push(...use);
      meta.cursor = since; saveMeta();
      if (rows.length < PULL_LIMIT && !(maxRev && since < maxRev)) break;
    }
    return out;
  }

  // Zmiany z innego urządzenia w trakcie pracy: odśwież pamięć aplikacji i widok
  async function afterRemote(res) {
    if (!appRunning || !res || (!res.rows.length && !res.settings)) return;
    try {
      const store = await mod('core/store.js');
      const by = {};
      res.rows.forEach((r) => { (by[r.o_store] = by[r.o_store] || []).push(r.o_id); });
      Object.keys(by).forEach((s) => store.forgetCached(s, by[s]));
      if (res.settings) store.applyRemoteSettings(res.settings);
    } catch (e) { console.warn(e); }
    const busy = /^#\/(learn\/(train|chunks|exercises|mentor|premiere)|rehearse\/(partner|dress)|studio|script\/[^/]+\/(edit|roles))/.test(location.hash || '');
    const reroute = () => window.dispatchEvent(new CustomEvent('actomind:reroute', { detail: { keepScroll: true } }));
    if (busy) toast('Wczytano zmiany z innego urządzenia.', { action: { label: 'Odśwież widok', onClick: reroute }, timeout: 10000 });
    else { reroute(); toast('Wczytano zmiany z innego urządzenia.'); }
  }

  // Po powrocie na kartę (najwyżej raz na minutę): dostęp + nowe zmiany z konta
  async function checkRemote(force) {
    if (!sb || !user || locked || checking || !navigator.onLine) return;
    if (!force && Date.now() - lastCheck < CHECK_GAP) return;
    checking = true; lastCheck = Date.now();
    try {
      const same = await sameUser();
      if (same === false) { lockOut(); return; }
      if (same === null) return;
      if (Object.keys(pending).length) await push();
      const s = await fetchStatus();
      renderTrial();
      if (!s.allowed) { setStatus('blocked'); return; }
      if (kind === 'blocked' || kind === 'migration') { setStatus('pending'); await push(); }
      if (s.maxRev > (meta.cursor || 0)) await afterRemote(await pullAll(s.maxRev));
      if (kind === 'offline' || kind === 'error' || kind === 'login') setStatus(Object.keys(pending).length ? 'pending' : 'ok');
    } catch (e) {
      if (isMissing(e)) setStatus('migration');
    } finally { checking = false; }
  }

  // ── kopia danych (bramka po darmowym miesiącu) ──────────────────
  async function downloadCopy(ev) {
    const btn = ev && ev.currentTarget;
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Przygotowuję kopię…'; }
    try {
      const recs = new Map();
      let since = 0;
      for (let guard = 0; guard < 2000; guard++) {
        const r = await sb.rpc('actomind_pull', { p_since: since, p_limit: PULL_LIMIT });
        if (r.error) throw r.error;
        const rows = Array.isArray(r.data) ? r.data : [];
        if (!rows.length) break;
        rows.forEach((row) => { since = Math.max(since, Number(row.o_rev) || 0); recs.set(keyOf(row.o_store, String(row.o_id)), row.o_deleted ? null : { store: row.o_store, data: row.o_data }); });
      }
      // niewysłane zmiany z tej przeglądarki są nowsze niż konto
      for (const k of Object.keys(pending)) {
        const [store, id] = splitKey(k);
        try { const v = await readLocal(store, id); recs.set(k, v == null ? null : { store, data: v }); } catch (e) {}
      }
      const out = { app: 'ActoMind', version: 1, exportedAt: new Date().toISOString(), settings: {}, scripts: [], progress: [], sessions: [], rehearsals: [], meta: [] };
      recs.forEach((v) => {
        if (!v || !v.data) return;
        if (v.store === SETTINGS) out.settings = v.data;
        else if (out[v.store]) out[v.store].push(v.data);
      });
      const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      const d = new Date();
      a.href = URL.createObjectURL(blob);
      a.download = 'ActoMind_kopia_' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      if (btn) btn.textContent = '✓ Kopia pobrana (scenariusze: ' + out.scripts.length + ')';
    } catch (e) {
      if (btn) btn.textContent = '⚠️ Nie udało się — spróbuj ponownie';
    } finally {
      if (btn) setTimeout(() => { btn.disabled = false; btn.textContent = '📥 Pobierz kopię moich danych'; }, 6000);
    }
  }

  // ── nagłówek: darmowy miesiąc, instalacja ───────────────────────
  function trialDaysLeft() {
    if (!st || st.premium || !st.trialEnd) return null;
    return days(st.trialEnd - (Date.now() + (st.skew || 0)));
  }
  function renderTrial() {
    const el = document.getElementById('amTrial');
    if (!el) return;
    const n = trialDaysLeft();
    if (n == null || !st.allowed) { el.hidden = true; return; }
    const word = n === 1 ? 'dzień' : 'dni';
    el.hidden = false;
    el.innerHTML = '<span class="am-ico" aria-hidden="true">🎁</span><span class="am-txt">Darmowy miesiąc: ' + n + ' ' + word + '</span><span class="am-short">' + n + ' ' + word + '</span>';
    el.title = 'Darmowy miesiąc ActoMind: ' + (n === 1 ? 'został 1 dzień' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'zostały ' : 'zostało ') + n + ' dni') +
      ' (do ' + new Date(st.trialEnd).toLocaleDateString('pl-PL') + '). Potem ActoMind jest w Premium.';
  }
  function initInstall() {
    const btn = document.getElementById('amInstall');
    if (!btn) return;
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const show = () => { btn.hidden = standalone || !(window.__actomindInstall || ios); };
    show();
    window.addEventListener('am-installable', show);
    window.addEventListener('appinstalled', () => { window.__actomindInstall = null; btn.hidden = true; });
    btn.addEventListener('click', async () => {
      const p = window.__actomindInstall;
      if (p) {
        p.prompt();
        try { await p.userChoice; } catch (e) {}
        window.__actomindInstall = null; show();
        return;
      }
      toast(ios ? '📲 Na iPhonie / iPadzie: otwórz ActoMind w Safari, stuknij „Udostępnij” (kwadrat ze strzałką) → „Do ekranu początkowego”.'
        : '📲 Użyj menu przeglądarki: „Zainstaluj aplikację” albo „Dodaj do ekranu głównego”.', { timeout: 12000 });
    });
  }

  // ── start ───────────────────────────────────────────────────────
  // Konto z sesji zapisanej w przeglądarce (offline nie da się odświeżyć wygasłego tokenu)
  function storedUserId() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!/^sb-.+-auth-token$/.test(k)) continue;
        const v = json(localStorage.getItem(k), null);
        const id = v && ((v.user && v.user.id) || (v.currentSession && v.currentSession.user && v.currentSession.user.id));
        if (id) return id;
      }
    } catch (e) {}
    return null;
  }

  async function startApp(start) {
    document.body.classList.remove('am-gated');
    initInstall();
    renderTrial();
    try { await start(); }   // app.js zastąpi napis „Wczytuję ActoMind…” pierwszym widokiem
    catch (e) {
      console.error(e);
      gate('<p>Nie udało się wczytać ActoMind. Sprawdź internet i odśwież stronę.</p>', [RELOAD, BACK]);
    }
  }

  async function boot(start) {
    sb = (window.supabase && typeof window.supabase.from === 'function') ? window.supabase : null;
    let session = null, sessErr = null;
    if (sb) {
      try { const r = await sb.auth.getSession(); session = r.data.session; sessErr = r.error; } catch (e) { sessErr = e; }
    }
    if (!session) {
      // offline (albo bez biblioteki Supabase z pamięci) — praca na kopii z tej przeglądarki
      if (!sb || !navigator.onLine || (sessErr && isNet(sessErr))) {
        const id = storedUserId() || json(lsGet('actomind.lastUser'), {}).id;
        if (id && offlineAllowed(json(lsGet('actomind.sync.' + id), null))) return startOffline(start, id);
        if (!sb || !navigator.onLine) return gateNoConnection();
      }
      return gateLogin();
    }
    user = { id: session.user.id };
    setUid(user.id);

    // ADMIN_ONLY: najpierw rola z profilu — actomind_status u konta bez Premium uruchomiłby darmowy miesiąc
    if (ADMIN_ONLY) {
      let adm = null;
      try { const r = await sb.from('profiles').select('is_admin').eq('id', user.id).maybeSingle(); if (!r.error) adm = !!(r.data && r.data.is_admin); } catch (e) {}
      if (adm === false) return gateAdminOnly();
    }
    let s = null, err = null;
    try { s = await fetchStatus(); } catch (e) { err = e; }
    if (err) {
      if (isMissing(err)) return gateMigration();
      if (offlineAllowed(meta)) return startOffline(start, user.id);
      return gateNoConnection();
    }
    if (ADMIN_ONLY && s.reason !== 'admin') return gateAdminOnly();
    if (!s.allowed) return gateTrialOver();

    if ((meta.cursor || 0) > 0 && await localEmpty()) { meta.cursor = 0; saveMeta(); }
    try {
      const res = await pullAll(s.maxRev);
      if (res.settings) writeRemoteSettings(res.settings);
    } catch (e) {
      if (isMissing(e)) return gateMigration();
      if (offlineAllowed(meta)) return startOffline(start, user.id);
      return gateNoConnection();
    }
    meta.ok = true; meta.at = Date.now(); saveMeta();
    lsSet('actomind.lastUser', JSON.stringify({ id: user.id, at: Date.now() }));
    await startApp(start);
    if (meta.wipe || Object.keys(pending).length) schedule(800); else setStatus('ok');
    lastCheck = Date.now();
    listen();
  }

  // Ustawienia z konta przed startem aplikacji (klucze urządzenia zostają z tej przeglądarki)
  function writeRemoteSettings(remote) {
    const local = json(lsGet(KS()), {}) || {};
    const next = Object.assign({}, remote || {});
    DEVICE_SETTINGS.forEach((k) => { if (k in local) next[k] = local[k]; else delete next[k]; });
    lsSet(KS(), JSON.stringify(next));
    try { lsSet('actomind.theme', JSON.stringify({ theme: next.theme || 'dark', lang: next.lang || 'pl' })); } catch (e) {}
  }

  async function startOffline(start, id) {
    user = { id };
    setUid(id);
    const m = meta.status || {};
    st = { allowed: true, premium: !!m.premium, reason: m.reason || null, trialEnd: m.trialEnd || null, skew: 0, maxRev: 0 };
    await startApp(start);
    setStatus('offline', 'Brak połączenia z kontem. Pracujesz na kopii z tej przeglądarki — zmiany zapiszą się same, gdy wróci internet.');
    if (sb && (meta.wipe || Object.keys(pending).length)) retryLater();
    listen();
  }

  function listen() {
    if (listening) return;
    listening = true;
    window.addEventListener('online', () => { if (Object.keys(pending).length || meta.wipe) push(); checkRemote(true); });
    window.addEventListener('offline', () => { if (kind !== 'migration' && kind !== 'blocked') setStatus('offline'); });
    window.addEventListener('beforeunload', (e) => {
      if (!locked && (pushing || meta.wipe || Object.keys(pending).filter((k) => !meta.failed[k]).length) && kind !== 'blocked' && kind !== 'migration') {
        e.preventDefault(); e.returnValue = '';
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { if (Object.keys(pending).length || meta.wipe) push(); }
      else checkRemote(false);
    });
    if (sb && sb.auth && sb.auth.onAuthStateChange) {
      try {
        sb.auth.onAuthStateChange((ev, session) => {
          if (session && session.user && user && session.user.id !== user.id) lockOut();
        });
      } catch (e) {}
    }
  }

  return {
    boot,
    syncs, changed, settingsChanged, wipe,
    appReady() { appRunning = true; },
    syncNow: async () => { await push(); await checkRemote(true); },
    onStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    info() {
      if (!user) return null;
      return {
        premium: !!(st && st.premium), reason: st && st.reason, promoEnd: PROMO_END,
        trialDaysLeft: trialDaysLeft(), trialEndsAt: st && st.trialEnd,
        status: kind, statusText: text + (title && title !== text ? ' — ' + title : ''),
        pending: Object.keys(pending).length,
      };
    },
    _debug: () => ({ pending: Object.assign({}, pending), meta: JSON.parse(JSON.stringify(meta)), st, kind, user }),
  };
})();
