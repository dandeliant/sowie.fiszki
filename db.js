'use strict';
// ═══════════════════════════════════════════════════════════════
//  SOWIE FISZKI — Baza danych (Supabase)
//
//  Strategia: dane ładowane asynchronicznie przy starcie (DB.init),
//  następnie buforowane lokalnie. Odczyty są synchroniczne (z bufora),
//  zapisy aktualizują bufor + wysyłają do Supabase w tle (fire-and-forget).
//
//  Wymagane tabele (patrz supabase-schema.sql):
//    public.profiles
//    public.unit_progress
//    public.admin_requests
// ═══════════════════════════════════════════════════════════════

const DB = (() => {

  // ─── Bufor w pamięci ─────────────────────────────────────────
  let _profile        = null;   // zsynchronizowany profil użytkownika
  let _userId         = null;   // auth.users.id (UUID)
  let _adminRequests  = [];     // cache próśb o admina (tylko dla admina)
  let _saveTimer      = null;   // debounce zapisu profilu
  let _sentences      = {};     // cache zdań: 'bookId__wordPl' → {sentence_pl, sentence_target}
  let _adminWords     = [];     // globalne słówka/edycje admina
  let _adminBooks     = [];     // podręczniki dodane przez admina
  let _adminUnits     = [];     // rozdziały dodane przez admina
  let _myBooks        = null;   // null=brak ograniczeń, [bookId,...]=dozwolone podręczniki
  let _myLabels       = {};     // Grupa: targetUserId -> label (tylko moje — admin/teacher/parent)
  let _myPrivateNotes = {};     // Prywatna etykieta: targetUserId -> private_note (migracja #35)
  let _hasBestCombo   = false;  // czy istnieje kolumna profiles.best_correct_streak (migracja add-ranking-stats.sql)
  let _hasWellLearned = false;  // czy istnieje kolumna profiles.well_learned_words (migracja add-well-learned-ranking.sql #54)
  let _hasPet         = false;  // czy istnieje kolumna profiles.pet (migracja pet-sync.sql #70)
  let _petServer      = null;   // stan pupila z serwera {pet, on, ts}
  let _hasXpAtomic    = false;  // migracja #85: XP dodawane w bazie (add_my_xp), bez XP w zapisie profilu
  let _hasBookPrefs   = false;  // migracja #86: profiles.book_prefs („Uczę się” / „Nie zapisuj mojej nauki”)
  let _bookPrefs      = { ignored: [], learning: [] };
  let _hasGamesFree   = null;   // migracja #101: profiles.games_free („🎮 Wszystko od razu” od nauczyciela)
  let _has125         = null;   // migracja #125: kod klasy, raport klasy, prace ze słówek, hasła (false = brak)
  let _hasOpenModes   = null;   // migracja #102: profiles.open_modes („🔓 Tryby od razu” od nauczyciela)
  let _hasUserBg      = null;   // migracja #103: profiles.bg_active + user_backgrounds („🖼️ Moje tło”)
  let _hasBgFx        = null;   // migracja #115: profiles.bg_fx — suwaki tła (rozmycie, widoczność, kolory, jasność)
  let _hasStartMode   = null;   // migracja #89: profiles.start_mode („🚀 Tryb na start” od nauczyciela); null = profil niewczytany
  let _hasComboEpoch  = false;  // migracja #93: profiles.combo_epoch — po korekcie serii stara karta nie przywróci rekordu
  let _hasStatsEpoch  = false;  // migracja #97: profiles.stats_epoch — po korekcie celności stara karta nie przywróci liczników
  let _xpChain        = Promise.resolve();
  let _xpInflight     = 0;
  let _xpSyncFn       = null;   // app.html: aktualizacja paska XP wartością z bazy

  // ─── Domyślny profil ─────────────────────────────────────────
  function emptyProfile(username) {
    return {
      username,
      xp: 0, level: 1,
      streak: 0, longestStreak: 0,
      lastStudyDate: null,
      totalSessions: 0, totalAnswers: 0, correctAnswers: 0,
      bestCorrectStreak: 0,
      unitProgress: {},
      achievements: [],
      dailyXP: 0, dailyXPDate: null,
      speedBest: 0,
      isAdmin: false
    };
  }

  // ─── Mapowanie wiersz DB → profil JS ─────────────────────────
  function _rowToProfile(row, unitRows) {
    const unitProgress = {};
    (unitRows || []).forEach(r => {
      unitProgress[`${r.book_key}__${r.unit_key}`] = {
        wordStates:  r.word_states  || {},
        knownCount:  r.known_count  || 0,
        total:       r.total        || 0,
        lastStudied: r.last_studied || null,
        completedAt: r.completed_at || null   // #100 — „✅ Zaliczony” (ustawia baza, zostaje po spadku %)
      };
    });
    return {
      username:      row.username,
      xp:            row.xp             || 0,
      level:         row.level          || 1,
      streak:        row.streak         || 0,
      longestStreak: row.longest_streak || 0,
      lastStudyDate: row.last_study_date || null,
      totalSessions: row.total_sessions  || 0,
      totalAnswers:  row.total_answers   || 0,
      correctAnswers:row.correct_answers || 0,
      bestCorrectStreak: row.best_correct_streak || 0,
      comboEpoch:    row.combo_epoch     || 0,      // migracja #93 — odsyłana w zapisie profilu
      statsEpoch:    row.stats_epoch     || 0,      // migracja #97 — odsyłana w zapisie profilu
      wellLearnedWords: row.well_learned_words || 0,
      achievements:  row.achievements    || [],
      dailyXP:       row.daily_xp        || 0,
      dailyXPDate:   row.daily_xp_date   || null,
      speedBest:     row.speed_best      || 0,
      isAdmin:       row.is_admin        || false,
      isTeacher:     row.is_teacher      || false,
      isParent:      row.is_parent       || false,
      plan:          row.plan            || 'free',
      planExpiresAt: row.plan_expires_at || null,
      trialUsedAt:   row.trial_used_at   || null,
      hidePremiumBanners: row.hide_premium_banners === true,
      nickname:      row.nickname        || null,   // migracja #61
      avatarUrl:     row.avatar_url      || null,   // migracja #62
      avatarPath:    row.avatar_path     || null,
      startMode:     row.start_mode      || null,   // migracja #89 — ustawia nauczyciel (RPC), nie wysyłamy w zapisie profilu
      gamesFree:     row.games_free === true,      // migracja #101 — ustawia nauczyciel (RPC), nie wysyłamy w zapisie profilu
      openModes:     Array.isArray(row.open_modes) ? row.open_modes.filter(x => typeof x === 'string') : [],   // #102 — jw.
      passSelf:      row.pass_self === true,       // #125 — nauczyciel pozwolił samemu zmieniać hasło (tylko RPC)
      ownAccount:    'created_by' in row && !row.created_by,   // konto założone samodzielnie (nie przez nauczyciela / admina)
      bgActive:      row.bg_active     || null,   // #103 — aktywne tło (zmienia RPC set_my_background)
      bgRemovedAt:   row.bg_removed_at || null,   // #103 — tło usunął nauczyciel / admin
      bgFx:          (row.bg_fx && typeof row.bg_fx === 'object' && !Array.isArray(row.bg_fx)) ? row.bg_fx : {},   // #115 — jw. (RPC set_my_background_fx)
      unitProgress
    };
  }

  // ─── 🔒 Konto demonstracyjne „uczen” (#112) ─────────────────
  //  Login i hasło są podane publicznie na ekranie logowania. Nauka, XP, rankingi
  //  i gry działają, ale konto nie zmienia ksywki, grafiki, tła, imienia pupila,
  //  nie usuwa się i nie pisze do admina. Baza blokuje to samo (demo-account-lock.sql);
  //  bez migracji wystarcza ta blokada w aplikacji (fail-soft).
  const DEMO_LOGIN = 'uczen';
  const DEMO_MSG = 'To konto demonstracyjne — załóż własne konto, żeby to zmienić.';
  function isDemoAccount() {
    return !!(_profile && _userId && String(_profile.username || '').trim().toLowerCase() === DEMO_LOGIN);
  }
  function _demoGuard() {
    if (isDemoAccount()) throw Object.assign(new Error(DEMO_MSG), { code: 'demo' });
  }

  // ─── Budowanie payloadu profilu ──────────────────────────────
  function _profilePayload() {
    const payload = {
      id:              _userId,
      username:        _profile.username,
      streak:          _profile.streak,
      longest_streak:  _profile.longestStreak,
      last_study_date: _profile.lastStudyDate,
      total_sessions:  _profile.totalSessions,
      total_answers:   _profile.totalAnswers,
      correct_answers: _profile.correctAnswers,
      achievements:    _profile.achievements,
      daily_xp:        _profile.dailyXP,
      daily_xp_date:   _profile.dailyXPDate,
      speed_best:      _profile.speedBest
    };
    // XP i poziom zmienia w bazie add_my_xp (#85) — zapis całego wiersza ze starej karty
    // albo drugiego urządzenia nie może ich już nadpisać starszą wartością.
    if (!_hasXpAtomic) { payload.xp = _profile.xp; payload.level = _profile.level; }
    // Tylko gdy kolumna istnieje (migracja add-ranking-stats.sql), inaczej upsert
    // by sie wywalil i przestalby zapisywac XP/streak.
    if (_hasBestCombo) payload.best_correct_streak = _profile.bestCorrectStreak || 0;
    // #93: „epoka” rekordu serii — po korekcie nauczyciela baza odrzuci rekord z tej (starej) karty
    if (_hasComboEpoch) payload.combo_epoch = _profile.comboEpoch || 0;
    // #97: „epoka” licznika odpowiedzi — po korekcie celności baza odrzuci liczniki z tej (starej) karty
    if (_hasStatsEpoch) payload.stats_epoch = _profile.statsEpoch || 0;
    if (_hasWellLearned) payload.well_learned_words = _profile.wellLearnedWords || 0;
    return payload;
  }

  // ─── Zapis profilu do Supabase — debounce 600ms ───────────────
  //  Kilka szybkich zapisów scala się w jeden request z najnowszymi
  //  wartościami, eliminując race condition "starszy request wygrywa".
  function _save() {
    if (!_profile || !_userId) return;
    _offSnapSoon();
    // 📶 bez połączenia (albo start z kopii, zanim baza odpowie) — zmiany czekają w dzienniku (_pj);
    // po powrocie sieci _offSync dolicza je do aktualnego profilu z bazy i dopiero wtedy zapisuje
    if (_offline || _offStarted) { _pjStore(); _offRetryLater(); return; }
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(() => {
      const payload = _profilePayload();
      const taken = _pjCopy();
      supabase.from('profiles').upsert(payload, { onConflict: 'id' }).then((r) => {
        if (_isNetRes(r)) { _offNet(); return; }
        if (r.error) { console.warn('[DB] Błąd zapisu profilu:', r.error.message); return; }
        _pjSub(taken);
      }, (e) => { if (_isNetErr(e)) _offNet(); else console.warn('[DB] Błąd zapisu profilu:', e && e.message); });
    }, 600);
  }

  // Kolumny profilu → które migracje są uruchomione (też dla startu z kopii — wtedy lista kolumn z kopii)
  function _detectCols(row) {
    const has = (k) => !!(row && Object.prototype.hasOwnProperty.call(row, k));
    _offCols = row ? Object.keys(row) : [];
    _hasBestCombo = has('best_correct_streak');
    _hasWellLearned = has('well_learned_words');
    _hasPet = has('pet');
    _hasXpAtomic = has('xp_synced_at');
    _hasBookPrefs = has('book_prefs');
    _hasStartMode = has('start_mode');
    _hasGamesFree = has('games_free');
    _hasOpenModes = has('open_modes');
    _has125 = has('pass_self');
    _hasUserBg = has('bg_active');
    _hasBgFx = has('bg_fx');
    _hasComboEpoch = has('combo_epoch');
    _hasStatsEpoch = has('stats_epoch');
  }

  // ═══════════════════════════════════════════════════════════════
  //  📶 TRYB OFFLINE (PWA)
  // ═══════════════════════════════════════════════════════════════
  //  • Kopia na start bez internetu: localStorage['fiszki_offline_<uid>'] — profil z postępami rozdziałów,
  //    przydzielone podręczniki, ustawienia. Zapisywana po udanym starcie i po zmianach (co ~4 s i przy
  //    ukryciu karty). Wylogowanie ją usuwa (wspólne komputery w szkole).
  //  • Dziennik zmian profilu od ostatniego udanego zapisu: localStorage['fiszki_offj_<uid>'] (_pj) —
  //    odpowiedzi, dni nauki, dzienny XP, odznaki, rekordy. Po powrocie sieci doliczany do AKTUALNEGO
  //    profilu z bazy (_pjRebase) — stara kopia ani drugie urządzenie nie cofną liczników.
  //  • Kolejka: localStorage['fiszki_offq_<uid>'] — u: postęp rozdziałów (save_unit_progress scala stany
  //    słówko po słówku, #100 — ponowne wysłanie niczego nie cofa), ta: odpowiedzi „Wpisz” z dzisiaj
  //    (wysyłane powoli — baza sprawdza tempo odpowiedzi, #94), m: minuty nauki z dzisiaj.
  //  • XP ma własną kolejkę (fiszki_xp_pending_<uid>, #85), przebieg nauki też (app.html: fiszki_actlog_<login>, #96).
  //  Zdarzenia dla app.html: 'sf-offline' {offline}, 'sf-offline-synced', 'sf-offline-typed', 'sf-offline-auth'.
  let _offline = false;        // brak połączenia z bazą (start z kopii albo nieudany zapis)
  let _offStarted = false;     // start z kopii — profil z bazy jeszcze nie wczytany w tej wizycie
  let _offAuth = false;        // baza odpowiada, ale sesja wygasła — nauka czeka na ponowne zalogowanie
  let _offCols = null;         // kolumny profilu (wykrywanie migracji) — do kopii
  let _offWired = false, _offSnapT = null, _offSyncT = null, _offSyncBusy = false, _offSyncAgain = false;
  let _offFails = 0, _offTaBusy = false, _offQ = null;
  const OFF_TA_MAX = 300, OFF_TA_GAP = 2000;   // odpowiedzi „Wpisz”: najwyżej 300, wysyłka co 2 s (≤ 40/min w bazie)

  function _navOffline() { try { return typeof navigator !== 'undefined' && navigator.onLine === false; } catch (e) { return false; } }
  function _withTimeout(p, ms) {
    let t = null;
    return Promise.race([
      Promise.resolve(p).finally(() => clearTimeout(t)),
      new Promise(r => { t = setTimeout(() => r({ __timeout: true }), ms); })
    ]);
  }
  // błąd sieci (zapytanie nie doszło do serwera) — nie błąd uprawnień ani danych
  function _isNetErr(e) {
    if (!e) return false;
    if (_navOffline() || e.__timeout) return true;
    const s = String(e.name || '') + ' ' + String(e.message || e || '');
    return /AuthRetryableFetchError|Failed to fetch|NetworkError|Load failed|network ?error|fetch failed|ERR_(INTERNET|NETWORK|NAME_NOT|CONNECTION)/i.test(s);
  }
  // wynik zapytania supabase-js ({data, error, status}) bez odpowiedzi serwera: status 0 = brak sieci,
  // 502/503/504/52x = serwer nieosiągalny (np. 522 przy awarii bazy 28.10.2026)
  function _isNetRes(r) {
    if (!r || r.__timeout) return true;
    if (!r.error) return false;
    const st = Number(r.status);
    if (st === 0 || st === 502 || st === 503 || st === 504 || (st >= 520 && st <= 530)) return true;
    return _isNetErr(r.error);
  }
  function _offKey(p, uid) { return 'fiszki_' + p + '_' + (uid || _userId || ''); }
  function _offEmit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {} }
  function _plDay() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function _offSet(on) {
    on = !!on;
    if (on) _offRetryLater();
    if (_offline === on) return;
    _offline = on;
    _offEmit('sf-offline', { offline: on });
  }
  // zapis nie doszedł (brak sieci) — dalej wszystko do kolejki, ponowienie później
  function _offNet() { _pjStore(); _offSet(true); }
  function _offSyncSoon(ms) { clearTimeout(_offSyncT); _offSyncT = setTimeout(_offSync, ms == null ? 3000 : ms); }
  function _offRetryLater() {
    if (_offSyncT || !_userId) return;
    const ms = _navOffline() ? 30000 : Math.min(120000, 10000 * Math.pow(2, Math.min(4, _offFails)));
    _offSyncT = setTimeout(_offSync, ms);
  }
  function _offWire() {
    if (_offWired || typeof window === 'undefined') return;
    _offWired = true;
    window.addEventListener('online', () => { if (_userId && _profile) _offSyncSoon(800); });
    window.addEventListener('offline', () => { if (_userId && _profile) _offSet(true); });
    const flushSnap = () => { if (_offSnapT) _offSnapWrite(); };
    window.addEventListener('pagehide', flushSnap);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushSnap();
      else if (_userId && _profile && (_offline || _offStarted || _offPendingCount())) _offSyncSoon(1500);
    });
  }

  // ── Kopia profilu i postępów (start bez internetu) ──
  function _offSnapWrite() {
    clearTimeout(_offSnapT); _offSnapT = null;
    if (!_profile || !_userId) return;
    try {
      localStorage.setItem(_offKey('offline'), JSON.stringify({
        v: 1, at: Date.now(), user: _profile.username, cols: _offCols || [], pet: _petServer, bp: _bookPrefs,
        p: _profile, mb: _myBooks, lb: _myLabels, pn: _myPrivateNotes, bao: _bookAccessOverrides
      }));
    } catch (e) { console.warn('[DB] Kopia offline:', e && e.message); }
  }
  function _offSnapSoon() { if (_userId && _profile && !_offSnapT) _offSnapT = setTimeout(_offSnapWrite, 4000); }
  function _offSnapRead(uid) {
    if (!uid) return null;
    try {
      const s = JSON.parse(localStorage.getItem(_offKey('offline', uid)) || 'null');
      return (s && s.p && typeof s.p === 'object') ? s : null;
    } catch (e) { return null; }
  }
  // kopia tego konta: po identyfikatorze z sesji, a gdy sesji nie da się odczytać — po loginie
  function _offFindSnap(uid, username) {
    const mine = (s) => !!s && (!username || s.user === username || s.p.username === username);
    if (uid) { const s = _offSnapRead(uid); return mine(s) ? { uid, s } : null; }
    if (!username) return null;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf('fiszki_offline_') !== 0) continue;
        const id = k.slice(15), s = _offSnapRead(id);
        if (s && mine(s)) return { uid: id, s };
      }
    } catch (e) {}
    return null;
  }
  // identyfikator konta z sesji zapisanej przez supabase-js (bez sieci i bez czekania na odświeżenie tokenu)
  function _storedUserId() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !/^sb-.+-auth-token(-user)?$/.test(k)) continue;
        const o = JSON.parse(localStorage.getItem(k) || 'null');
        const u = o && (o.user || (o.currentSession && o.currentSession.user));
        if (u && u.id) return u.id;
      }
    } catch (e) {}
    return null;
  }

  // ── Dziennik zmian profilu od ostatniego udanego zapisu ──
  function _pjEmpty() { return { a: 0, c: 0, days: [], dx: {}, ach: [], sp: 0, bc: 0, wl: null }; }
  let _pj = _pjEmpty();
  function _pjHas() {
    const j = _pj;
    return !!(j.a || j.c || j.days.length || Object.keys(j.dx).length || j.ach.length || j.sp || j.bc || j.wl != null);
  }
  function _pjCopy() { return JSON.parse(JSON.stringify(_pj)); }
  function _pjStore() {
    if (!_userId) return;
    try {
      if (_pjHas()) localStorage.setItem(_offKey('offj'), JSON.stringify(_pj));
      else localStorage.removeItem(_offKey('offj'));
    } catch (e) {}
  }
  function _pjLoad() {
    let j = null;
    try { j = JSON.parse(localStorage.getItem(_offKey('offj')) || 'null'); } catch (e) {}
    const o = _pjEmpty();
    if (!j || typeof j !== 'object') return o;
    const num = (v) => Math.max(0, Math.floor(+v || 0));
    o.a = num(j.a); o.c = Math.min(o.a, num(j.c)); o.sp = num(j.sp); o.bc = num(j.bc);
    o.wl = (j.wl == null) ? null : num(j.wl);
    o.days = Array.isArray(j.days) ? [...new Set(j.days.filter(d => typeof d === 'string'))].slice(-60) : [];
    o.ach = Array.isArray(j.ach) ? [...new Set(j.ach.filter(x => typeof x === 'string'))] : [];
    if (j.dx && typeof j.dx === 'object') Object.keys(j.dx).forEach(d => { const v = num(j.dx[d]); if (v) o.dx[d] = v; });
    return o;
  }
  // zapis profilu się udał — z dziennika znika to, co w nim było w chwili wysyłki
  function _pjSub(t) {
    const j = _pj;
    j.a = Math.max(0, j.a - (t.a || 0));
    j.c = Math.max(0, j.c - (t.c || 0));
    j.days = j.days.filter(d => !(t.days || []).includes(d));
    Object.keys(t.dx || {}).forEach(d => { const v = (j.dx[d] || 0) - t.dx[d]; if (v > 0) j.dx[d] = v; else delete j.dx[d]; });
    j.ach = j.ach.filter(x => !(t.ach || []).includes(x));
    if ((t.sp || 0) >= j.sp) j.sp = 0;
    if ((t.bc || 0) >= j.bc) j.bc = 0;
    if (t.wl != null && t.wl === j.wl) j.wl = null;
    _pjStore();
  }
  // profil z bazy + zmiany z dziennika (jak updateStreak / recordAnswer / addDailyXP… na świeżych danych)
  function _pjRebase(row) {
    if (!_profile || !row) return;
    const srv = _rowToProfile(row, []), p = _profile, j = _pj;
    const sameCombo = (p.comboEpoch || 0) === (srv.comboEpoch || 0);
    ['username', 'isAdmin', 'isTeacher', 'isParent', 'plan', 'planExpiresAt', 'trialUsedAt', 'hidePremiumBanners',
     'nickname', 'avatarUrl', 'avatarPath', 'startMode', 'gamesFree', 'openModes', 'bgActive', 'bgRemovedAt', 'bgFx',
     'comboEpoch', 'statsEpoch'].forEach(k => { p[k] = srv[k]; });
    p.totalAnswers = (srv.totalAnswers || 0) + j.a;
    p.correctAnswers = Math.min(p.totalAnswers, (srv.correctAnswers || 0) + j.c);
    const tm = (d) => { const t = Date.parse(d); return isNaN(t) ? 0 : t; };
    let st = srv.streak || 0, lg = srv.longestStreak || 0, last = srv.lastStudyDate || null, ses = srv.totalSessions || 0;
    j.days.filter(tm).sort((a, b) => tm(a) - tm(b)).forEach(d => {
      if (d === last || (last && tm(last) && tm(d) < tm(last))) return;   // ten dzień (albo późniejszy) baza już zna
      const y = new Date(tm(d)); y.setDate(y.getDate() - 1);
      st = (last === y.toDateString()) ? st + 1 : 1;
      lg = Math.max(lg, st); last = d; ses++;
    });
    p.streak = st; p.longestStreak = lg; p.lastStudyDate = last; p.totalSessions = ses;
    const today = new Date().toDateString(), add = j.dx[today] || 0;
    if (srv.dailyXPDate === today) { p.dailyXP = (srv.dailyXP || 0) + add; p.dailyXPDate = today; }
    else if (add) { p.dailyXP = add; p.dailyXPDate = today; }
    else { p.dailyXP = srv.dailyXP || 0; p.dailyXPDate = srv.dailyXPDate || null; }
    p.achievements = [...new Set((srv.achievements || []).concat(j.ach))];
    p.speedBest = Math.max(srv.speedBest || 0, j.sp || 0);
    p.bestCorrectStreak = sameCombo ? Math.max(srv.bestCorrectStreak || 0, j.bc || 0) : (srv.bestCorrectStreak || 0);
    p.wellLearnedWords = (j.wl != null) ? j.wl : (srv.wellLearnedWords || 0);
    if (_hasXpAtomic) {   // XP z bazy + to, co czeka w kolejce XP (#85) — sam zapis XP robi _xpSend
      p.xp = (srv.xp || 0) + _xpPending(); p.level = Math.floor(p.xp / 60) + 1;
      if (_xpSyncFn) { try { _xpSyncFn(p.xp, p.level); } catch (e) {} }
    }
    _offSnapSoon();
  }
  // natychmiastowy zapis profilu → true = baza odpowiedziała (także błędem innym niż sieć), false = brak sieci
  async function _saveNow() {
    clearTimeout(_saveTimer); _saveTimer = null;
    const taken = _pjCopy();
    let r;
    try { r = await _withTimeout(supabase.from('profiles').upsert(_profilePayload(), { onConflict: 'id' }), 15000); }
    catch (e) { if (_isNetErr(e)) return false; console.warn('[DB] Błąd zapisu profilu:', e && e.message); return true; }
    if (_isNetRes(r)) return false;
    if (r.error) { console.warn('[DB] Błąd zapisu profilu:', r.error.message); return true; }
    _pjSub(taken);
    return true;
  }

  // ── Kolejka zapisów ──
  function _offQGet() {
    if (_offQ) return _offQ;
    let q = null;
    try { q = JSON.parse(localStorage.getItem(_offKey('offq')) || 'null'); } catch (e) {}
    _offQ = {
      u: (q && q.u && typeof q.u === 'object' && !Array.isArray(q.u)) ? q.u : {},
      ta: (q && Array.isArray(q.ta)) ? q.ta.filter(r => r && typeof r === 'object') : [],
      m: (q && q.m && q.m.d && q.m.n > 0) ? q.m : null
    };
    return _offQ;
  }
  function _offQSave() {
    if (!_userId || !_offQ) return;
    const q = _offQ;
    try {
      if (Object.keys(q.u).length || q.ta.length || (q.m && q.m.n > 0)) localStorage.setItem(_offKey('offq'), JSON.stringify(q));
      else localStorage.removeItem(_offKey('offq'));
    } catch (e) { console.warn('[DB] Kolejka offline:', e && e.message); }
  }
  function _offPendingCount() {
    if (!_userId) return 0;
    const q = _offQGet();
    return Object.keys(q.u).length + q.ta.length + ((q.m && q.m.n > 0) ? 1 : 0) + (_pjHas() ? 1 : 0);
  }
  function _knownOf(ws, total) {
    return Object.keys(ws || {}).filter(k => /^[0-9]+$/.test(k) && +k < (total || 0) && ws[k] && ws[k].known === true).length;
  }
  // scalanie stanów słówek: nowszy wygrywa (jak save_unit_progress w bazie, #100)
  function _mergeStates(dst, src) {
    let changed = false, ign = false;
    Object.keys(src || {}).forEach(k => {
      const s = src[k];
      if (s && typeof s === 'object' && _wsTs(s) > _wsTs(dst[k])) {
        if (!!(dst[k] && dst[k].ignored) !== !!s.ignored) ign = true;
        dst[k] = s; changed = true;
      } else if (!(k in dst) && s !== undefined) { dst[k] = s; changed = true; }
    });
    return { changed, ign };
  }
  // postęp rozdziału, który nie doszedł do bazy — stan trzymany w kolejce do wysłania
  function _offQUnit(bookId, unitKey, wordStates, total) {
    const q = _offQGet();
    q.u[bookId + '__' + unitKey] = { b: bookId, u: unitKey, t: total, s: wordStates, n: Date.now() + Math.random() };
    _offQSave();
  }
  // stany z kolejki → postęp w pamięci (od razu widoczne; baza dostanie je w _offSync)
  function _offQApplyUnits() {
    const q = _offQGet();
    let ign = false;
    Object.keys(q.u).forEach(key => {
      const e = q.u[key];
      if (!e || !e.b || !e.u || !e.s || typeof e.s !== 'object') { delete q.u[key]; return; }
      const cur = _profile.unitProgress[key];
      if (!cur) {
        _profile.unitProgress[key] = { wordStates: e.s, knownCount: _knownOf(e.s, e.t), total: e.t || 0, lastStudied: Date.now(), completedAt: null };
      } else {
        if (!cur.wordStates || typeof cur.wordStates !== 'object') cur.wordStates = {};
        const m = _mergeStates(cur.wordStates, e.s);
        if (m.ign) ign = true;
        if (m.changed) { cur.knownCount = _knownOf(cur.wordStates, cur.total || e.t); _alignMemo.delete(cur.wordStates); }
        e.s = cur.wordStates;   // wysyłamy scalony stan
      }
    });
    _offQSave();
    if (ign) { try { window.dispatchEvent(new CustomEvent('sf-ignored-changed')); } catch (e) {} }
  }
  // → 'ok' | 'net' (brak sieci — zostaje w kolejce) | 'auth' (sesja — zostaje) | 'err' (błąd danych — bez ponawiania)
  async function _offSendUnit(e) {
    let r;
    try {
      if (_hasMergeSave === false) {
        r = await _withTimeout(supabase.from('unit_progress').upsert({
          user_id: _userId, book_key: e.b, unit_key: e.u, word_states: e.s,
          known_count: _knownOf(e.s, e.t), total: e.t, last_studied: Date.now()
        }, { onConflict: 'user_id,book_key,unit_key' }), 15000);
        if (_isNetRes(r)) return 'net';
        return r.error ? 'err' : 'ok';
      }
      r = await _withTimeout(supabase.rpc('save_unit_progress', { p_book: e.b, p_unit: e.u, p_states: e.s, p_total: e.t }), 15000);
    } catch (x) { return _isNetErr(x) ? 'net' : 'err'; }
    if (_isNetRes(r)) return 'net';
    if (r.error) {
      const msg = (r.error.code || '') + ' ' + (r.error.message || '');
      if (/save_unit_progress|PGRST202|42883/i.test(msg) && !/BAD_|AUTH/.test(msg)) { _hasMergeSave = false; return _offSendUnit(e); }
      if (/AUTH|42501|JWT/i.test(msg)) return 'auth';
      console.warn('[DB] Zaległy postęp:', r.error.message);
      return 'err';
    }
    _hasMergeSave = true;
    const cur = _profile && _profile.unitProgress[e.b + '__' + e.u];
    if (cur && cur.wordStates) _unitSaved(cur, r.data, cur.wordStates);
    return 'ok';
  }
  // świeże postępy z bazy po starcie z kopii (np. nauka na innym urządzeniu) — nowszy stan słówka wygrywa
  async function _offRefreshUnits() {
    const r = await _withTimeout(supabase.from('unit_progress').select('*').eq('user_id', _userId), 15000);
    if (_isNetRes(r)) throw { net: true };
    if (r.error) return;
    let ign = false;
    (r.data || []).forEach(row => {
      const key = row.book_key + '__' + row.unit_key;
      const cur = _profile.unitProgress[key];
      if (!cur) {
        _profile.unitProgress[key] = { wordStates: row.word_states || {}, knownCount: row.known_count || 0,
          total: row.total || 0, lastStudied: row.last_studied || null, completedAt: row.completed_at || null };
        return;
      }
      if (!cur.wordStates || typeof cur.wordStates !== 'object') cur.wordStates = {};
      const m = _mergeStates(cur.wordStates, row.word_states || {});
      if (m.ign) ign = true;
      if (!cur.total) cur.total = row.total || 0;
      if (m.changed) { cur.knownCount = _knownOf(cur.wordStates, cur.total); _alignMemo.delete(cur.wordStates); }
      if (!cur.completedAt && row.completed_at) cur.completedAt = row.completed_at;
      if ((row.last_studied || 0) > (cur.lastStudied || 0)) cur.lastStudied = row.last_studied;
    });
    if (ign) { try { window.dispatchEvent(new CustomEvent('sf-ignored-changed')); } catch (e) {} }
  }
  // ── odpowiedzi „Wpisz” (typed_answers) ──
  function _offQTyped(row) {
    const q = _offQGet();
    q.ta.push(Object.assign({ _d: _plDay() }, row));
    if (q.ta.length > OFF_TA_MAX) q.ta.splice(0, q.ta.length - OFF_TA_MAX);
    _offQSave();
  }
  // Wysyłka po jednej co 2 s: baza zapisuje czas odpowiedzi sama i sprawdza tempo przy zaliczeniu dnia (#94),
  // więc paczka naraz wyglądałaby jak „za szybko”. Odpowiedzi z wcześniejszych dni są pomijane
  // (baza liczy je do dnia zapisu, nie do dnia nauki).
  async function _offTypedTrickle() {
    if (_offTaBusy || !_userId) return;
    _offTaBusy = true;
    let sent = 0;
    try {
      for (;;) {
        if (_offline || !_userId) break;
        const q = _offQGet(), today = _plDay();
        const n0 = q.ta.length;
        for (let i = q.ta.length - 1; i >= 0; i--) if (q.ta[i]._d !== today) q.ta.splice(i, 1);
        if (q.ta.length !== n0) _offQSave();
        if (!q.ta.length) break;
        const first = q.ta[0], row = Object.assign({}, first);
        delete row._d;
        const res = await _typedInsert(row);
        if (res === 'net') { _offNet(); break; }
        const i = q.ta.indexOf(first);
        if (i >= 0) q.ta.splice(i, 1);
        _offQSave();
        sent++;
        if (q.ta.length) await new Promise(r => setTimeout(r, OFF_TA_GAP));
      }
    } finally { _offTaBusy = false; }
    if (sent && !_offQGet().ta.length) _offEmit('sf-offline-typed', { sent });
  }
  // ── minuty nauki (log_study_minutes) ──
  function _offQMin(n) {
    const q = _offQGet(), d = _plDay();
    if (!q.m || q.m.d !== d) q.m = { d, n: 0 };
    q.m.n = Math.min(600, q.m.n + n);
    _offQSave();
  }
  async function _offSendMinutes() {
    const q = _offQGet();
    if (q.m && q.m.d !== _plDay()) { q.m = null; _offQSave(); }
    while (q.m && q.m.n > 0) {
      const k = Math.min(10, q.m.n);
      let r;
      try { r = await _withTimeout(supabase.rpc('log_study_minutes', { p_minutes: k }), 15000); }
      catch (e) { r = { error: e, status: _isNetErr(e) ? 0 : 400 }; }
      if (_isNetRes(r)) throw { net: true };
      q.m.n -= k;   // także po błędzie innym niż sieć — bez ponawiania
      if (q.m.n <= 0) q.m = null;
      _offQSave();
    }
  }

  // ── Start z kopii (bez połączenia z bazą) ──
  function _offStart(uid, username) {
    const f = _offFindSnap(uid, username);
    if (!f) _offline = true;   // ekran „Brak internetu” — inne moduły nie pytają serwera (bez ponowień; strona przeładuje się po „online”)
    if (!f) throw Object.assign(new Error('Brak połączenia z internetem — na tym urządzeniu nie ma jeszcze kopii do nauki bez internetu.'), { sfOffline: true, noCopy: true });
    const s = f.s;
    _userId = f.uid;
    const cols = {};
    (Array.isArray(s.cols) ? s.cols : []).forEach(k => { if (typeof k === 'string') cols[k] = null; });
    _detectCols(cols);
    _petServer = (s.pet && typeof s.pet === 'object') ? s.pet : null;
    _bookPrefs = _bpNorm(s.bp || {});
    _profile = s.p;
    if (!_profile.unitProgress || typeof _profile.unitProgress !== 'object') _profile.unitProgress = {};
    _myBooks = Array.isArray(s.mb) ? s.mb : null;
    _myLabels = (s.lb && typeof s.lb === 'object') ? s.lb : {};
    _myPrivateNotes = (s.pn && typeof s.pn === 'object') ? s.pn : {};
    _bookAccessOverrides = (s.bao && typeof s.bao === 'object') ? s.bao : {};
    _adminRequests = [];
    _offQ = null;
    _pj = _pjLoad();
    _offQApplyUnits();
    _offStarted = true;
    _offSet(true);
    return _profile;
  }
  // Po udanym starcie z bazą: zaległe zmiany z poprzedniej wizyty (offline) od razu widoczne, wysyłka w _offSync
  function _offAfterInit(row) {
    _offStarted = false; _offAuth = false;
    _offQ = null;
    _pj = _pjLoad();
    _offQApplyUnits();
    if (_pjHas()) _pjRebase(row);
    _offSnapSoon();
    if (_offPendingCount()) _offSyncSoon(2000);
  }

  // ── Wysyłka po powrocie sieci ──
  async function _offSync() {
    clearTimeout(_offSyncT); _offSyncT = null;
    if (!_userId || !_profile) return;
    if (_offSyncBusy) { _offSyncAgain = true; return; }
    if (!_offline && !_offStarted && !_offPendingCount()) return;
    if (_navOffline()) { _offSet(true); return; }
    _offSyncBusy = true;
    try {
      const r = await _withTimeout(supabase.from('profiles').select('*').eq('id', _userId).single(), 15000);
      if (_isNetRes(r)) throw { net: true };
      if (r.error || !r.data) throw { auth: true, message: r.error && r.error.message };
      _detectCols(r.data);
      if (_offStarted || _pjHas()) {
        _pjRebase(r.data);
        if (_pjHas() && !(await _saveNow())) throw { net: true };
      }
      if (_offStarted) await _offRefreshUnits();
      const q = _offQGet();
      for (const key of Object.keys(q.u)) {
        const e = q.u[key];
        if (!e) continue;
        const res = await _offSendUnit(e);
        if (res === 'net') throw { net: true };
        if (res === 'auth') throw { auth: true };
        if (q.u[key] && q.u[key].n === e.n) delete q.u[key];
        _offQSave();
      }
      await _offSendMinutes();
      _offStarted = false; _offFails = 0;
      if (_offAuth) { _offAuth = false; _offEmit('sf-offline-auth', { auth: false }); }
      if (_hasXpAtomic) _xpSend(0);   // XP z czasu bez internetu (kolejka #85)
      _offSet(false);
      _offSnapSoon();
      _offEmit('sf-offline-synced', {});
      _offTypedTrickle();
    } catch (e) {
      _offFails++;
      if (e && e.auth) {
        // baza odpowiada, ale sesja wygasła — wszystko zostaje w kolejce do ponownego zalogowania
        if (!_offAuth) { _offAuth = true; _offEmit('sf-offline-auth', { auth: true }); }
      } else if (!(e && e.net)) console.warn('[DB] Wysyłka zaległych zapisów:', e && e.message || e);
      _offSet(true);   // pasek „offline” i kolejne ponowienie
    } finally {
      _offSyncBusy = false;
      if (_offSyncAgain) { _offSyncAgain = false; _offSyncSoon(500); }
    }
  }
  function offlineInfo() {
    return { offline: _offline, started: _offStarted, auth: _offAuth, pending: _offPendingCount() };
  }

  // ═══════════════════════════════════════════════════════════════
  //  INICJALIZACJA — wywołaj await DB.init(username) przy starcie
  // ═══════════════════════════════════════════════════════════════
  //  📶 Bez połączenia z bazą (brak internetu, serwer nie odpowiada) start idzie z kopii
  //  w tej przeglądarce (_offStart); brak kopii → wyjątek z sfOffline (app.html pokazuje komunikat
  //  zamiast wylogowania). Wygasła sesja przy działającej sieci — jak dotąd wyjątek (logowanie).
  async function init(username) {
    _offWire();
    let uid = null, net = _navOffline();
    if (!net) {
      // przy braku sieci supabase-js ponawia odświeżenie tokenu nawet ~25 s — nie czekamy tyle
      let r = null;
      try { r = await _withTimeout(supabase.auth.getSession(), 10000); }
      catch (e) { if (_isNetErr(e)) net = true; else throw e; }
      if (r && r.__timeout) net = true;
      else if (r) {
        const s = r.data && r.data.session;
        if (s && s.user) uid = s.user.id;
        else if (r.error && _isNetErr(r.error)) net = true;
      }
    }
    if (net) return _offStart(uid || _storedUserId(), username);
    if (!uid) throw new Error('Brak aktywnej sesji Supabase.');

    _userId = uid;

    // Pobierz profil i postępy równolegle
    const both = Promise.all([
      supabase.from('profiles').select('*').eq('id', _userId).single(),
      supabase.from('unit_progress').select('*').eq('user_id', _userId)
    ]);
    let pair;
    try {
      pair = await _withTimeout(both, 15000);
      // serwer nie odpowiada — z kopią startujemy od razu, bez kopii czekamy dalej
      if (pair.__timeout) pair = _offFindSnap(uid, username) ? null : await both;
    } catch (e) {
      if (_isNetErr(e)) pair = null; else throw e;
    }
    if (!pair || _isNetRes(pair[0]) || _isNetRes(pair[1])) return _offStart(uid, username);
    const [profRes, unitRes] = pair;

    if (profRes.error) throw profRes.error;

    _detectCols(profRes.data);
    _petServer = (_hasPet && profRes.data.pet && typeof profRes.data.pet === 'object') ? profRes.data.pet : null;
    _bookPrefs = _bpNorm(_hasBookPrefs ? profRes.data.book_prefs : _bpLocal());
    if (_hasBookPrefs && !_bookPrefs.ignored.length && !_bookPrefs.learning.length) {
      const loc = _bpNorm(_bpLocal());   // ustawione przed migracją #86 — przenieś na serwer
      if (loc.ignored.length || loc.learning.length) {
        _bookPrefs = loc;
        supabase.from('profiles').update({ book_prefs: loc }).eq('id', _userId).then(() => {});
      }
    }
    _profile = _rowToProfile(profRes.data, unitRes.data || []);
    if (_hasXpAtomic) _xpSend(0);   // XP, które nie zdążyło się zapisać (offline / zamknięta karta)

    // Załaduj przypisane podręczniki (user_books) — z deduplikacja
    // (chroni przed duplikatami w bazie, gdyby UNIQUE constraint jeszcze
    // nie zostal dodany lub gdyby kilka razy dodano to samo przypisanie).
    if (!_profile.isAdmin) {
      const { data: ubData } = await supabase
        .from('user_books').select('book_id').eq('user_id', _userId);
      if (ubData && ubData.length > 0) {
        _myBooks = Array.from(new Set(ubData.map(r => r.book_id)));
      } else {
        _myBooks = null;
      }
    } else {
      _myBooks = null; // admin widzi wszystko
    }

    // Załaduj moje prywatne etykiety uzytkownikow (user_labels).
    // Tylko admin/nauczyciel/opiekun moga miec etykiety — dla ucznia
    // fetch zwroci pusta liste (RLS przepuszcza SELECT own, ale uczen
    // nie ma zadnych wpisow jako labeler). Graceful degradation gdy
    // migracja add-user-labels.sql nie zostala uruchomiona.
    _myLabels = {};
    _myPrivateNotes = {};
    try {
      // Migracja #35 dodala kolumne private_note. Jezeli jeszcze nie zostala
      // uruchomiona, fallback ponizej zaladuje sam label.
      const { data: lblData, error: lblErr } = await supabase
        .from('user_labels').select('target_user_id, label, private_note').eq('labeler_id', _userId);
      if (!lblErr && lblData) {
        lblData.forEach(r => {
          if (r.label) _myLabels[r.target_user_id] = r.label;
          if (r.private_note) _myPrivateNotes[r.target_user_id] = r.private_note;
        });
      } else if (lblErr && /column .* does not exist/i.test(lblErr.message)) {
        // Migracja #35 jeszcze nieuruchomiona — fallback na sam label
        const { data: fallback } = await supabase
          .from('user_labels').select('target_user_id, label').eq('labeler_id', _userId);
        if (fallback) fallback.forEach(r => { _myLabels[r.target_user_id] = r.label; });
      }
    } catch(e) {
      // tabela jeszcze nie istnieje — OK, pusta mapa
    }

    // Jeśli admin — załaduj też prośby
    if (_profile.isAdmin) {
      const { data: reqData } = await supabase
        .from('admin_requests')
        .select('*')
        .order('created_at', { ascending: false });
      _adminRequests = reqData || [];
    }

    // Załaduj globalne ustawienia widoczności podręczników (book_access_overrides).
    // Każdy user (anon, uczeń, nauczyciel, admin) potrzebuje znać te ustawienia,
    // żeby filtrować listę podręczników. Graceful degradation gdy migracja
    // #27 jeszcze nie została uruchomiona — pusta mapa, używamy defaultów z data.js.
    try { await loadBookAccessOverrides(); } catch(e) {
      console.warn('[loadProfile] book_access_overrides niedostępne:', e.message);
    }

    // Załaduj cache custom nagrań wymowy (word_audio, migracja #28).
    // Używane do odtwarzania podczas nauki przez wszystkich (gość/uczeń/nauczyciel/admin).
    // Graceful degradation gdy tabela jeszcze nie istnieje.
    try { await loadWordAudioCache(); } catch(e) {
      console.warn('[loadProfile] word_audio niedostępne:', e.message);
    }

    // Załaduj cache zdjęć ze Słowniczka (dictionary_words, migracja #57).
    // Używane globalnie: nauka, gry, wydruki — zamiast/oprócz emoji.
    try { await loadDictImagesCache(); } catch(e) {
      console.warn('[loadProfile] dictionary_words niedostępne:', e.message);
    }

    _offAfterInit(profRes.data);   // 📶 zaległe zapisy z czasu bez internetu + świeża kopia na następny start offline
    return _profile;
  }

  // ═══════════════════════════════════════════════════════════════
  //  AUTH — używane przez index.html
  // ═══════════════════════════════════════════════════════════════

  /**
   * Loguje użytkownika. Rzuca wyjątek przy błędzie.
   * Zwraca nazwę użytkownika.
   */
  async function login(username, password) {
    const email = `${username}@sowie-fiszki.app`;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      if (error.code === 'email_not_confirmed' || error.message.includes('Email not confirmed'))
        throw new Error('Konto wymaga potwierdzenia e-mail. Wyłącz "Confirm email" w Supabase → Auth → Providers → Email.');
      throw new Error('Nieprawidłowa nazwa użytkownika lub hasło.');
    }
    // Sprawdź, czy profil istnieje (maybeSingle nie rzuca błędu gdy brak wiersza)
    const { data: prof } = await supabase
      .from('profiles').select('username').eq('id', data.user.id).maybeSingle();
    if (!prof || prof.username !== username)
      throw new Error('Nieprawidłowa nazwa użytkownika lub hasło.');
    return username;
  }

  /**
   * Rejestruje nowego użytkownika. Rzuca wyjątek przy błędzie.
   */
  async function register(username, password) {
    // Sprawdź unikalność nazwy
    const { data: exists } = await supabase.rpc('check_username_exists', { p_username: username });
    if (exists) throw new Error('Ta nazwa jest już zajęta.');

    const email = `${username}@sowie-fiszki.app`;
    // Przekaż username w metadanych — trigger handle_new_user() użyje tego do stworzenia profilu
    const { data, error } = await supabase.auth.signUp({
      email, password,
      options: { data: { username } }
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Rejestracja nieudana — spróbuj ponownie.');

    // Profil tworzony automatycznie przez trigger on_auth_user_created.
    return username;
  }

  /**
   * Wylogowuje użytkownika.
   */
  async function logout() {
    try { await presenceLeave(); } catch(e) {}   // „🟢 Teraz online” (#83) — wyszedł
    try { unsubscribeInbox(); } catch(e) {}      // wiadomości / zaproszenia na żywo (#87)
    // 📶 kopia do nauki bez internetu znika z tego urządzenia (wspólne komputery w szkole);
    // niewysłane zapisy (kolejka, dziennik) zostają — wyślą się po ponownym zalogowaniu na to konto
    clearTimeout(_offSnapT); _offSnapT = null;
    clearTimeout(_offSyncT); _offSyncT = null;
    try { if (_userId) localStorage.removeItem(_offKey('offline')); } catch(e) {}
    // Tylko to urządzenie — wylogowanie w szkole nie może zrywać sesji na telefonie
    // (inaczej otwarta karta dalej liczy XP, ale nic się nie zapisuje).
    if (_offline || _offStarted || _navOffline()) {
      // bez sieci supabase-js nie usuwa sesji (czeka na serwer) — usuwamy ją z tej przeglądarki sami
      try { await _withTimeout(supabase.auth.signOut({ scope: 'local' }), 2500); } catch(e) {}
      try {
        Object.keys(localStorage).filter(k => /^sb-.+-auth-token(-user|-code-verifier)?$/.test(k)).forEach(k => localStorage.removeItem(k));
      } catch(e) {}
    } else {
      await supabase.auth.signOut({ scope: 'local' });
    }
    _profile = null;
    _userId  = null;
    _adminRequests = [];
    _offline = false; _offStarted = false; _offAuth = false; _offQ = null; _pj = _pjEmpty();
  }

  // ═══════════════════════════════════════════════════════════════
  //  ODCZYT (synchroniczny — z bufora)
  // ═══════════════════════════════════════════════════════════════

  function getUser(username) {
    return _profile || emptyProfile(username);
  }
  // Czy profil i postępy (unit_progress) są już wczytane z bazy
  function isProfileLoaded() { return !!_profile; }

  function getAccounts() {
    // Kompatybilność — nie używane przy Supabase; zwraca pusty obiekt
    return {};
  }

  // ═══════════════════════════════════════════════════════════════
  //  XP / POZIOM
  // ═══════════════════════════════════════════════════════════════
  function setXP(username, totalXP, level) {
    if (!_profile) return;
    _profile.xp    = totalXP;
    _profile.level = level;
    _save();
  }

  // Zdobyte XP (każde źródło: nauka, gramatyka, czytanki, rozmowa z AI).
  // Z migracją #85 baza dodaje je w jednym kroku (add_my_xp: xp = xp + delta,
  // poziom i dzienny log) — stara karta ani drugie urządzenie nie cofną już XP.
  // Bez migracji — dawny zapis całego profilu (setXP).
  function _xpPendKey() { return 'fiszki_xp_pending_' + (_userId || ''); }
  function _xpPending() { try { return Math.max(0, parseInt(localStorage.getItem(_xpPendKey()) || '0', 10) || 0); } catch(e) { return 0; } }
  function _xpSetPending(n) { try { if (n > 0) localStorage.setItem(_xpPendKey(), String(n)); else localStorage.removeItem(_xpPendKey()); } catch(e) {} }
  function _xpSend(delta) {
    if (!_userId) return;
    _xpInflight++;
    _xpChain = _xpChain.then(async () => {
      const d = Math.max(0, delta | 0) + _xpPending();
      if (d <= 0) return;
      _xpSetPending(d);   // zapisane, dopóki baza nie potwierdzi
      const { data, error } = await supabase.rpc('add_my_xp', { p_delta: d });
      if (error) throw error;
      _xpSetPending(0);
      const row = Array.isArray(data) ? data[0] : data;
      if (row && _profile) {
        _profile.xp = row.new_xp || 0;
        _profile.level = row.new_level || 1;
        // pasek XP poprawiamy dopiero, gdy nie czekają kolejne zapisy (bez migotania)
        if (_xpInflight <= 1 && _xpSyncFn) { try { _xpSyncFn(_profile.xp, _profile.level); } catch(e) {} }
      }
    }).catch(e => {
      console.warn('[add_my_xp]', e && e.message || e);
    }).finally(() => { _xpInflight--; });
  }
  function gainXP(delta, localTotal, localLevel) {
    if (!_profile || !_userId) return;
    if (!_hasXpAtomic) { setXP(_profile.username, localTotal, localLevel); return; }
    _profile.xp = localTotal;
    _profile.level = localLevel;
    _xpSend(delta);
  }
  function setXpSyncHandler(fn) { _xpSyncFn = typeof fn === 'function' ? fn : null; }

  // ═══════════════════════════════════════════════════════════════
  //  POSTĘP JEDNOSTKI
  // ═══════════════════════════════════════════════════════════════
  // ── 🛟 Postęp bez nadpisywania (#100, SW v1.262) ──
  // Stan słówka jest zapisany pod jego numerem w rozdziale. Baza (save_unit_progress) scala
  // stany słówko po słówku — wygrywa nowszy (_wsTs) — więc karta otwarta od kilku dni albo
  // drugie urządzenie nie nadpiszą postępu zdobytego gdzie indziej. Bez migracji #100 — dawny upsert.
  let _hasMergeSave = null;   // null = nie wiadomo, false = brak #100, true = jest
  function _wsTs(s) {
    if (!s || typeof s !== 'object') return 0;
    return Math.max(+s.ut || 0, +s.lastReview || 0, +s.ignAt || 0, +s.teacherDone || 0);
  }
  function _upsertUnit(bookId, unitKey, wordStates, knownCount, total) {
    supabase.from('unit_progress').upsert({
      user_id:      _userId,
      book_key:     bookId,
      unit_key:     unitKey,
      word_states:  wordStates,
      known_count:  knownCount,
      total,
      last_studied: Date.now()
    }, { onConflict: 'user_id,book_key,unit_key' }).then((r) => {
      if (_isNetRes(r)) { _offQUnit(bookId, unitKey, wordStates, total); _offNet(); return; }   // 📶 do kolejki
      if (r.error) console.warn('[DB] Błąd zapisu postępu:', r.error.message);
    }, (e) => { if (_isNetErr(e)) { _offQUnit(bookId, unitKey, wordStates, total); _offNet(); } });
  }
  // Odpowiedź save_unit_progress (#100): liczba opanowanych, „✅ Zaliczony” i nowsze stany z bazy → pamięć i bieżąca sesja
  function _unitSaved(cur, data, wordStates) {
    if (!cur || !data || typeof data !== 'object') return;
    if (typeof data.known === 'number') cur.knownCount = data.known;
    if (data.completed_at) cur.completedAt = data.completed_at;
    if (data.states && typeof data.states === 'object') {
      // baza miała nowszy stan części słówek (inne urządzenie / karta, nauczyciel — #108) — do pamięci i bieżącej sesji
      let ign = false;
      Object.keys(data.states).forEach(k => {
        const s = data.states[k];
        if (s && typeof s === 'object' && _wsTs(s) > _wsTs(wordStates[k])) {
          if (!!(wordStates[k] && wordStates[k].ignored) !== !!s.ignored) ign = true;
          wordStates[k] = s;
        }
      });
      _alignMemo.delete(wordStates);
      // zmieniła się lista „🙈 Ignoruj” — aplikacja przelicza ją od nowa (app.html: ignoredWordSet)
      if (ign) { try { window.dispatchEvent(new CustomEvent('sf-ignored-changed')); } catch (e) {} }
    }
  }
  function saveUnitProgress(username, bookId, unitKey, wordStates, knownCount, total) {
    if (!_profile || !_userId) return;
    if (isBookIgnored(bookId)) return;   // „Nie zapisuj mojej nauki” (lekcja) — postęp tylko w tej sesji
    const key = `${bookId}__${unitKey}`;
    const prev = _profile.unitProgress[key];
    _profile.unitProgress[key] = {
      wordStates, knownCount, total, lastStudied: Date.now(),
      completedAt: (prev && prev.completedAt) || ((total > 0 && knownCount >= total) ? new Date().toISOString() : null)
    };
    _alignMemo.delete(wordStates);   // obiekt sesji zmienia się w miejscu — wyrównanie liczymy od nowa
    _offSnapSoon();
    // 📶 bez połączenia — stan rozdziału do kolejki (baza scala go słówko po słówku po powrocie sieci)
    if (_offline || _offStarted) { _offQUnit(bookId, unitKey, wordStates, total); _offRetryLater(); return; }
    if (_hasMergeSave === false) { _upsertUnit(bookId, unitKey, wordStates, knownCount, total); return; }
    supabase.rpc('save_unit_progress', { p_book: bookId, p_unit: unitKey, p_states: wordStates, p_total: total })
      .then((res) => {
        const { data, error } = res;
        if (error) {
          if (_isNetRes(res)) { _offQUnit(bookId, unitKey, wordStates, total); _offNet(); return; }
          const msg = (error.code || '') + ' ' + (error.message || '');
          if (/save_unit_progress|PGRST202|42883/i.test(msg) && !/BAD_|AUTH/.test(msg)) {
            _hasMergeSave = false; _upsertUnit(bookId, unitKey, wordStates, knownCount, total); return;
          }
          console.warn('[DB] Błąd zapisu postępu:', error.message);
          return;
        }
        _hasMergeSave = true;
        _unitSaved(_profile && _profile.unitProgress[key], data, wordStates);
      }, (e) => {
        if (_isNetErr(e)) { _offQUnit(bookId, unitKey, wordStates, total); _offNet(); }
        else console.warn('[DB] Błąd zapisu postępu:', e && e.message);
      });
  }

  // ── Wyrównanie stanów do bieżącej listy słówek (app.html: sfAlignStates — podpisy słówek
  //    i znane przesunięcia z historii data.js). Bez wyrównywacza — stany jak w bazie. ──
  let _aligner = null;
  const _alignMemo = new WeakMap();
  function setStateAligner(fn) { _aligner = typeof fn === 'function' ? fn : null; }
  function _alignedProg(key, prog) {
    if (!prog || !prog.wordStates || !_aligner) return prog;
    const i = key.indexOf('__');
    const b = key.slice(0, i), u = key.slice(i + 2);
    let sig = '';
    try { sig = _aligner.sig ? _aligner.sig(b, u) : ''; } catch(e) {}
    let m = _alignMemo.get(prog.wordStates);
    if (!m || m.sig !== sig) {
      let r = null;
      try { r = _aligner(b, u, prog.wordStates); } catch(e) { console.warn('[DB] Wyrównanie postępu:', e.message); }
      m = { sig, r };
      _alignMemo.set(prog.wordStates, m);
    }
    if (!m.r) return prog;
    return Object.assign({}, prog, { wordStates: m.r.states, knownCount: m.r.known, moved: m.r.moved || 0, stamp: m.r.stamp || 0, gone: m.r.gone || [] });
  }
  // Klucze zapisanych rozdziałów (naprawa po starcie — app.html: _wsRepairAll)
  function getUnitProgressKeys() { return _profile ? Object.keys(_profile.unitProgress || {}) : []; }

  function getUnitProgress(username, bookId, unitKey) {
    if (!_profile) return null;
    const key = `${bookId}__${unitKey}`;
    return _alignedProg(key, _profile.unitProgress[key] || null);
  }

  // ── Podręczniki „📌 Uczę się” / „🙈 Nie zapisuj mojej nauki” (admin / nauczyciel, migracja #86) ──
  // { ignored: [book_id…], learning: [book_id…] } — bez migracji tylko w tej przeglądarce.
  function _bpLocalKey() { return 'fiszki_book_prefs_' + (_userId || ''); }
  function _bpLocal() { try { return JSON.parse(localStorage.getItem(_bpLocalKey()) || '{}'); } catch(e) { return {}; } }
  function _bpNorm(o) {
    const list = k => Array.isArray(o && o[k]) ? [...new Set(o[k].filter(x => typeof x === 'string' && x))].slice(0, 300) : [];
    return { ignored: list('ignored'), learning: list('learning') };
  }
  function getBookPrefs() {
    return { ignored: _bookPrefs.ignored.slice(), learning: _bookPrefs.learning.slice(), synced: _hasBookPrefs };
  }
  function isBookIgnored(bookId)  { return !!bookId && _bookPrefs.ignored.includes(bookId); }
  function isBookLearning(bookId) { return !!bookId && _bookPrefs.learning.includes(bookId); }
  // kind: 'ignored' | 'learning' (wzajemnie się wykluczają); on = true/false
  async function setBookPref(bookId, kind, on) {
    if (!_userId || !bookId || !['ignored', 'learning'].includes(kind)) return getBookPrefs();
    const next = {
      ignored:  _bookPrefs.ignored.filter(x => x !== bookId),
      learning: _bookPrefs.learning.filter(x => x !== bookId),
    };
    if (on) next[kind].push(bookId);
    if (_hasBookPrefs) {
      const { error } = await supabase.from('profiles').update({ book_prefs: next }).eq('id', _userId);
      if (error) throw new Error(error.message);
    } else {
      try { localStorage.setItem(_bpLocalKey(), JSON.stringify(next)); } catch(e) {}
    }
    _bookPrefs = next;
    return getBookPrefs();
  }
  // Usuwa MÓJ postęp w podręczniku: unit_progress (słówka, powtórki, trudne słowa)
  // oraz odpowiedzi z trybu Wpisz i sesje gier z tego podręcznika. Zwraca liczbę rozdziałów.
  async function deleteBookProgress(bookId) {
    if (!_userId || !_profile || !bookId) return 0;
    const { data, error } = await supabase.from('unit_progress').delete()
      .eq('user_id', _userId).eq('book_key', bookId).select('unit_key');
    if (error) throw new Error(error.message);
    Object.keys(_profile.unitProgress).forEach(k => { if (k.startsWith(bookId + '__')) delete _profile.unitProgress[k]; });
    for (const t of ['typed_answers', 'game_sessions']) {   // #51 / #66 — błąd (brak tabeli) pomijamy
      try { await supabase.from(t).delete().eq('user_id', _userId).eq('book_id', bookId); } catch(e) {}
    }
    return (data || []).length;
  }

  function getBookProgress(username, book) {
    if (!_profile) return {};
    const result = {};
    Object.keys(book.units).forEach(uk => {
      const key = `${book.id}__${uk}`;
      const saved = _alignedProg(key, _profile.unitProgress[key]);   // znane słówka liczone po wyrównaniu
      const total = book.units[uk].words.length;
      const known = saved ? (saved.knownCount || 0) : 0;
      // done — „✅ Zaliczony” (#100): data z bazy albo 100% teraz; zostaje, gdy po powtórkach % spadnie
      result[uk] = { known, total, pct: total > 0 ? Math.round((known / total) * 100) : 0,
        done: !!(saved && (saved.completedAt || (total > 0 && known >= total))) };
    });
    return result;
  }

  // ═══════════════════════════════════════════════════════════════
  //  KOLEJKA POWTOREK — slowa z nextReview <= now
  // ═══════════════════════════════════════════════════════════════
  // Zwraca obiekt:
  //   {
  //     totalDue: liczba slow do powtorki teraz,
  //     unitsDue: [{ bookId, unitKey, count }, ...] (posortowane malejaco po count),
  //     nextDueDays: ile dni do najblizszej powtorki (gdy totalDue=0)
  //   }
  // Iteruje po wszystkich zapisanych unit_progress dla zalogowanego usera.
  // Zwraca posortowana po nextReview (najbardziej spoznione pierwsze)
  // tablice indeksow slow w danym unicie, ktore sa do powtorki teraz.
  // Uzywane przez „Powtorki na dzis" do uruchomienia sesji nauki na
  // dokladnie tych slowach (forcedPool w startStudy).
  function getDueIndicesForUnit(bookId, unitKey) {
    if (!_profile || !_profile.unitProgress) return [];
    const key = bookId + '__' + unitKey;
    const prog = _alignedProg(key, _profile.unitProgress[key]);   // numery wg bieżącej listy słówek
    if (!prog || !prog.wordStates) return [];
    const now = Date.now();
    const due = [];
    Object.entries(prog.wordStates).forEach(([idxStr, s]) => {
      if (!s || typeof s !== 'object' || s.ignored) return;   // 🙈 „znam to doskonale”
      if ((s.reps || 0) < 1) return; // pomijamy nowe i pomylone
      if (s.nextReview && s.nextReview <= now) {
        due.push({ idx: parseInt(idxStr, 10), nextReview: s.nextReview });
      }
    });
    due.sort((a, b) => a.nextReview - b.nextReview);
    return due.map(d => d.idx);
  }

  function getReviewQueue() {
    if (!_profile || !_profile.unitProgress) return { totalDue: 0, unitsDue: [], nextDueDays: null };
    const now = Date.now();
    let totalDue = 0;
    let nextReviewMin = null;
    const perUnit = [];
    Object.entries(_profile.unitProgress).forEach(([key, raw]) => {
      const prog = _alignedProg(key, raw);
      const ws = prog && prog.wordStates;
      if (!ws) return;
      const [bookId, unitKey] = key.split('__');
      if (isBookIgnored(bookId)) return;   // podręcznik „Nie zapisuj mojej nauki”
      // Tylko slowa, ktore juz byly cwiczone (reps>0) i nadeszly do powtorki.
      // Slowa z reps=0 sa "nowe" — nie liczymy ich do kolejki, bo nigdy nie
      // mialy wlasciwego nextReview (lub byly pomylone i lecza sie od zera).
      let count = 0;
      Object.values(ws).forEach(s => {
        if (!s || typeof s !== 'object' || s.ignored) return;   // 🙈 „znam to doskonale”
        if ((s.reps || 0) < 1) return; // pomijamy nowe i pomylone
        if (s.nextReview && s.nextReview <= now) {
          count++;
        } else if (s.nextReview && (nextReviewMin === null || s.nextReview < nextReviewMin)) {
          nextReviewMin = s.nextReview;
        }
      });
      if (count > 0) {
        totalDue += count;
        perUnit.push({ bookId, unitKey, count });
      }
    });
    perUnit.sort((a, b) => b.count - a.count);
    let nextDueDays = null;
    if (totalDue === 0 && nextReviewMin !== null) {
      nextDueDays = Math.max(0, Math.ceil((nextReviewMin - now) / 86400000));
    }
    return { totalDue, unitsDue: perUnit, nextDueDays };
  }

  // Prognoza powtórek (powiadomienia push, #91): ile słówek będzie do powtórki w podanych
  // chwilach (ms) — te same zasady co getReviewQueue (ćwiczone, nie „🙈”, bez ignorowanych podręczników).
  function getDueForecast(times) {
    const ts = (Array.isArray(times) ? times : []).map(Number);
    const out = ts.map(() => 0);
    if (!_profile || !_profile.unitProgress || !ts.length) return out;
    Object.entries(_profile.unitProgress).forEach(([key, raw]) => {
      const prog = _alignedProg(key, raw);
      const ws = prog && prog.wordStates;
      if (!ws || isBookIgnored(key.split('__')[0])) return;
      Object.values(ws).forEach(s => {
        if (!s || typeof s !== 'object' || s.ignored || (s.reps || 0) < 1 || !s.nextReview) return;
        for (let i = 0; i < ts.length; i++) if (s.nextReview <= ts[i]) out[i]++;
      });
    });
    return out;
  }

  // ═══════════════════════════════════════════════════════════════
  //  SERIA DNI
  // ═══════════════════════════════════════════════════════════════
  // Dzień nauki = dzień rozpoczęcia nauki rozdziału (app.html → updateStreak).
  // Od #118 (streak-freeze-calendar.sql) dzień trafia do study_days, a serię z ❄️ ochroną
  // (raz w tygodniu dzień przerwy nie zrywa serii) liczy baza — mark_study_day. Najpierw liczymy
  // jak dawniej (bez migracji / offline zostaje ten wynik), potem poprawiamy wynikiem z bazy.
  let _hasStudyDays = null;   // null = nie wiadomo, true = jest #118, false = brak migracji
  const _missing118 = e => /mark_study_day|study_calendar|class_study_grid|study_days|PGRST202|42883|42P01/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  function updateStreak(username) {
    if (!_profile) return {};
    const today     = new Date().toDateString();
    if (_profile.lastStudyDate === today) return _profile;
    const yesterday = new Date(Date.now() - 86_400_000).toDateString();
    _profile.streak        = _profile.lastStudyDate === yesterday ? (_profile.streak || 0) + 1 : 1;
    _profile.longestStreak = Math.max(_profile.streak, _profile.longestStreak || 0);
    _profile.lastStudyDate = today;
    _profile.totalSessions = (_profile.totalSessions || 0) + 1;
    if (!_pj.days.includes(today)) _pj.days.push(today);   // 📶 dziennik zmian (_pjRebase)
    _save();
    if (_userId && _hasStudyDays !== false) _markStudyDay();
    return _profile;
  }
  // ❄️ #118: dzień nauki do bazy + seria policzona przez bazę. Wynik → profil i zdarzenie
  // 'sf-streak' (app.html: „❄️ Wczoraj chroniła Cię ochrona serii…”, odświeżenie kalendarza).
  async function _markStudyDay() {
    try {
      const { data, error } = await supabase.rpc('mark_study_day');
      if (error) {
        if (_missing118(error)) _hasStudyDays = false; else console.warn('[mark_study_day]', error.message);
        return;
      }
      _hasStudyDays = true;
      if (!data || !_profile) return;
      _profile.streak        = data.cur | 0;
      _profile.longestStreak = Math.max(_profile.longestStreak || 0, data.longest | 0, data.cur | 0);
      if (data.last_study_date) _profile.lastStudyDate = data.last_study_date;
      _calCacheDrop(_userId);
      _save();
      try { window.dispatchEvent(new CustomEvent('sf-streak', { detail: data })); } catch(e) {}
    } catch(e) { /* offline — zostaje wynik lokalny; baza policzy przy zapisie profilu */ }
  }

  // ═══════════════════════════════════════════════════════════════
  //  📅 KALENDARZ NAUKI (#118) — jedno zapytanie przy otwarciu, pamięć 5 min
  // ═══════════════════════════════════════════════════════════════
  const _calCache = new Map();          // klucz → { t, v }
  const CAL_TTL_MS = 5 * 60 * 1000;
  function _calCacheDrop(userId) {
    _calCache.forEach((_, k) => { if (!userId || k.startsWith(userId + '|') || k.startsWith('class|')) _calCache.delete(k); });
  }
  // Kalendarz własny (userId = null) albo ucznia / dziecka (nauczyciel, opiekun, admin).
  // → { today, rows: [{d, xp, m, w, t}], studied: [dni nauki] | null, longest | null, full }
  //   full = false — bez #118: sam dziennik XP (daily_xp_log), bez dni serii i ❄️.
  //   hint — wiersze getDailyXpHistory, jeśli ekran już je ma (bez #118 nie pytamy bazy drugi raz).
  async function loadStudyCalendar(userId, days, hint) {
    const uid = userId || _userId;
    if (!uid) return null;
    const n = Math.max(7, Math.min(800, days || 400));
    const key = uid + '|' + n;
    const c = _calCache.get(key);
    if (c && Date.now() - c.t < CAL_TTL_MS) return c.v;
    let v = null;
    if (_hasStudyDays !== false) {
      const { data, error } = await supabase.rpc('study_calendar', { p_user: userId || null, p_days: n });
      if (error) {
        if (_missing118(error)) _hasStudyDays = false;
        else throw new Error(/NOT_ALLOWED/.test(error.message || '') ? 'Brak dostępu do kalendarza tego ucznia.' : (error.message || 'Błąd kalendarza.'));
      } else if (data) {
        _hasStudyDays = true;
        v = { today: data.today || null, rows: data.rows || [], studied: data.studied || [],
              longest: data.longest == null ? null : data.longest, full: true };
      }
    }
    if (!v) {
      const rows = Array.isArray(hint) ? hint : await getDailyXpHistory(uid, Math.min(n, 400));
      v = { today: null, studied: null, longest: null, full: false,
            rows: (rows || []).map(r => ({ d: String(r.day || '').slice(0, 10), xp: r.xp || 0, m: r.minutes || 0, w: r.words || 0, t: !!r.typed })) };
    }
    _calCache.set(key, { t: Date.now(), v });
    return v;
  }
  // Klasa — ostatnie `days` dni (domyślnie 14) wszystkich uczniów jednym zapytaniem.
  // → { today, from, students: [{id, u, n, xp: {dzień: XP}, ty: [dni Wpisz], s: [dni nauki] | null,
  //     fz: [dni ❄️], cur | null}], full }. Bez #118: XP z daily_xp_log (RLS nauczyciela, #75).
  async function loadClassStudyGrid(classId, memberIds, days) {
    if (!_userId || !classId) return null;
    const n = Math.max(7, Math.min(31, days || 14));
    const key = 'class|' + classId + '|' + n + '|' + (memberIds || []).length;
    const c = _calCache.get(key);
    if (c && Date.now() - c.t < CAL_TTL_MS) return c.v;
    let v = null;
    if (_hasStudyDays !== false) {
      const { data, error } = await supabase.rpc('class_study_grid', { p_class: classId, p_days: n });
      if (error) {
        if (_missing118(error)) _hasStudyDays = false;
        else throw new Error(/NOT_ALLOWED/.test(error.message || '') ? 'Brak dostępu do tej klasy.' : (error.message || 'Błąd kalendarza klasy.'));
      } else if (data) {
        _hasStudyDays = true;
        v = { today: data.today || null, from: data.from || null, students: data.students || [], full: true };
      }
    }
    if (!v) {
      const ids = (memberIds || []).slice(0, 300);
      const d0 = new Date(); d0.setDate(d0.getDate() - (n - 1));
      const from = d0.getFullYear() + '-' + String(d0.getMonth() + 1).padStart(2, '0') + '-' + String(d0.getDate()).padStart(2, '0');
      let rows = [];
      if (ids.length) {
        let res = await sfAllRows(() => supabase.from('daily_xp_log').select('user_id, day, xp, typed').in('user_id', ids).gte('day', from).order('user_id').order('day'));
        if (res.error) res = await sfAllRows(() => supabase.from('daily_xp_log').select('user_id, day, xp').in('user_id', ids).gte('day', from).order('user_id').order('day'));
        if (res.error) throw new Error(res.error.message);
        rows = res.data || [];
      }
      const by = {};
      ids.forEach(id => { by[id] = { id, xp: {}, ty: [], s: null, fz: [], cur: null }; });
      rows.forEach(r => {
        const e = by[r.user_id]; if (!e) return;
        const d = String(r.day || '').slice(0, 10);
        e.xp[d] = (e.xp[d] || 0) + (r.xp || 0);
        if (r.typed) e.ty.push(d);
      });
      v = { today: null, from, students: Object.values(by), full: false };
    }
    _calCache.set(key, { t: Date.now(), v });
    return v;
  }
  // true / false / null (nie wiadomo jeszcze) — czy jest migracja #118
  function hasStudyDays() { return _hasStudyDays; }

  // ═══════════════════════════════════════════════════════════════
  //  STATYSTYKI ODPOWIEDZI
  // ═══════════════════════════════════════════════════════════════
  function recordAnswer(username, correct) {
    if (!_profile) return;
    _profile.totalAnswers = (_profile.totalAnswers || 0) + 1;
    if (correct) _profile.correctAnswers = (_profile.correctAnswers || 0) + 1;
    _pj.a++; if (correct) _pj.c++;   // 📶 dziennik zmian (_pjRebase)
    _save();
  }

  // ═══════════════════════════════════════════════════════════════
  //  DZIENNY CEL XP
  // ═══════════════════════════════════════════════════════════════
  function getDailyXP(username) {
    if (!_profile) return 0;
    const today = new Date().toDateString();
    if (_profile.dailyXPDate !== today) return 0;
    return _profile.dailyXP || 0;
  }

  function addDailyXP(username, amount) {
    if (!_profile) return { prev: 0, now: 0 };
    const today = new Date().toDateString();
    if (_profile.dailyXPDate !== today) { _profile.dailyXP = 0; _profile.dailyXPDate = today; }
    const prev     = _profile.dailyXP || 0;
    _profile.dailyXP = prev + amount;
    if (amount) {   // 📶 dziennik zmian (_pjRebase) — liczy się tylko dzisiejszy dzień
      Object.keys(_pj.dx).forEach(d => { if (d !== today) delete _pj.dx[d]; });
      _pj.dx[today] = (_pj.dx[today] || 0) + amount;
    }
    _save();
    // Log do historii (Premium chart) — fire-and-forget. Z migracją #85 robi to add_my_xp.
    if (amount > 0 && _userId && !_hasXpAtomic) {
      supabase.rpc('log_daily_xp', { p_delta: amount }).then(() => {}).catch(e => {
        console.warn('[log_daily_xp]', e.message || e);
      });
    }
    return { prev, now: _profile.dailyXP };
  }

  // ═══════════════════════════════════════════════════════════════
  // HISTORIA XP (Premium — wykres 12 miesiecy)
  // Zwraca rowniez minutes + first_active_at (kolumny dodane migracja
  // add-study-minutes.sql). Jesli migracja nie zostala uruchomiona,
  // kolumny nie istnieja — lapiemy blad i fallback do samego XP.
  // ═══════════════════════════════════════════════════════════════
  async function getDailyXpHistory(userId, days) {
    const uid = userId || _userId;
    if (!uid) return [];
    const d = Math.max(1, Math.min(400, days || 365));
    const from = new Date(); from.setDate(from.getDate() - d);
    const fromStr = from.toISOString().slice(0, 10);
    let res = await supabase
      .from('daily_xp_log')
      .select('day, xp, minutes, words, typed, first_active_at')
      .eq('user_id', uid)
      .gte('day', fromStr)
      .order('day', { ascending: true });
    if (res.error) {
      // Fallback: schemat bez words/typed — pobierz bez tych kolumn
      res = await supabase
        .from('daily_xp_log')
        .select('day, xp, minutes, first_active_at')
        .eq('user_id', uid)
        .gte('day', fromStr)
        .order('day', { ascending: true });
    }
    if (res.error) {
      // Fallback: stary schemat bez minutes/first_active_at
      res = await supabase
        .from('daily_xp_log')
        .select('day, xp')
        .eq('user_id', uid)
        .gte('day', fromStr)
        .order('day', { ascending: true });
      if (res.error) throw new Error(res.error.message);
    }
    return res.data || [];
  }

  // Oznacza dzisiejszy dzien jako „praca w trybie Wpisz" (do oceny tygodniowej).
  // Fire-and-forget. Wymaga migracji add-typed-days.sql (#50).
  // Zwraca true, gdy zapis się udał (app.html ponawia przy niepowodzeniu).
  async function logTypedDay() {
    if (!_userId) return false;
    try {
      const { error } = await supabase.rpc('log_typed_day');
      if (error) { console.warn('[logTypedDay]', error.message); return false; }
      return true;
    } catch(e) { return false; /* brak migracji / offline */ }
  }

  // ✅ Zaliczenie dnia „Wpisz” (#94): baza sama sprawdza dzisiejsze odpowiedzi (typed_answers).
  //  → { status: 'credited' | 'already' | 'rejected' | 'legacy' | 'offline', reason?, hits?, words? }
  //  'legacy' — brak migracji #94: zapis jak dotąd (log_typed_day bez sprawdzania);
  //  'offline' — brak sieci / błąd serwera (aplikacja ponowi zapis później).
  async function claimTypedDay() {
    if (!_userId) return { status: 'offline' };
    // 📶 bez sieci albo gdy zaległe odpowiedzi „Wpisz” jeszcze idą do bazy — zgłoszenie później
    // (app.html ponawia; po wysłaniu kolejki zdarzenie 'sf-offline-typed')
    if (_offline || _offStarted || _offQGet().ta.length) return { status: 'offline' };
    try {
      const { data, error } = await supabase.rpc('claim_typed_day');
      if (error) {
        if (_missing93(error)) return (await logTypedDay()) ? { status: 'legacy' } : { status: 'offline' };
        console.warn('[claimTypedDay]', error.message);
        return { status: 'offline' };
      }
      const st = data && data.status;
      return (st === 'credited' || st === 'already' || st === 'rejected') ? data : { status: 'offline' };
    } catch(e) { return { status: 'offline' }; }
  }

  // ── Szczegóły „Wpisz" (typed_answers, migracja #51) ──
  // Zapisuje pojedynczą odpowiedź ucznia w trybie Wpisz. Fire-and-forget (zwraca Promise —
  // app.html czeka na ostatni zapis przed claimTypedDay). p.firstTry → kolumna first_try (#94).
  let _typedFirstTryCol = true;   // false = brak kolumny first_try (bez migracji #94)
  // zapis jednej odpowiedzi → 'ok' | 'net' (brak sieci) | 'err'
  async function _typedInsert(row) {
    row = Object.assign({}, row);
    if (!_typedFirstTryCol) delete row.first_try;
    let r;
    try {
      r = await supabase.from('typed_answers').insert(row);
      if (r.error && 'first_try' in row && /first_try|PGRST204/i.test((r.error.code || '') + ' ' + (r.error.message || ''))) {
        _typedFirstTryCol = false; delete row.first_try;   // bez migracji #94 — zapis jak dawniej
        r = await supabase.from('typed_answers').insert(row);
      }
    } catch (e) { return _isNetErr(e) ? 'net' : 'err'; }
    if (_isNetRes(r)) return 'net';
    return r.error ? 'err' : 'ok';
  }
  async function logTypedAnswer(p) {
    if (!_userId || !p) return;
    try {
      const row = {
        user_id: _userId,
        book_id: p.bookId || null, unit_key: p.unitKey || null,
        word_pl: (p.wordPl || '').slice(0, 300), word_en: (p.wordEn || '').slice(0, 300),
        prompt: (p.prompt || '').slice(0, 500), expected: (p.expected || '').slice(0, 500),
        answer: (p.answer || '').slice(0, 500), correct: !!p.correct
      };
      if (_typedFirstTryCol && typeof p.firstTry === 'boolean') row.first_try = p.firstTry;
      // 📶 bez sieci (albo gdy zaległe jeszcze idą) — do kolejki, po kolei za wcześniejszymi
      if (_offline || _offStarted || _offQGet().ta.length) { _offQTyped(row); if (!_offline && !_offStarted) _offTypedTrickle(); return; }
      if ((await _typedInsert(row)) === 'net') { _offQTyped(row); _offNet(); return; }
    } catch(e) { /* brak migracji / offline */ }
    // Retencja: raz dziennie posprzątaj własne stare rekordy (>60 dni).
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem('fiszki_typed_cleanup') !== today) {
        localStorage.setItem('fiszki_typed_cleanup', today);
        supabase.rpc('cleanup_typed_answers').catch(() => {});
      }
    } catch(e) {}
  }
  // Wczytuje log odpowiedzi Wpisz (własny lub — dla nauczyciela/admina — ucznia).
  async function loadTypedAnswers(userId, limit) {
    const uid = userId || _userId;
    if (!uid) return [];
    const { data, error } = await supabase
      .from('typed_answers')
      .select('word_pl, word_en, prompt, expected, answer, correct, created_at, book_id, unit_key')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(Math.min(500, limit || 300));
    if (error) throw new Error(error.message);
    return data || [];
  }

  // ── Wyłączone tygodnie (grade_disabled_weeks, migracja #52) ──
  async function loadDisabledWeeks(userId) {
    const uid = userId || _userId;
    if (!uid) return [];
    try {
      const { data, error } = await supabase
        .from('grade_disabled_weeks').select('week_start').eq('user_id', uid);
      if (error) return [];
      return (data || []).map(r => r.week_start);
    } catch(e) { return []; }
  }
  // Nauczyciel/admin: włącz/wyłącz ocenę dla tygodnia (weekStart = YYYY-MM-DD).
  async function setDisabledWeek(userId, weekStart, disabled) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Tylko nauczyciel/admin.');
    if (!userId || !weekStart) throw new Error('Brak danych.');
    if (disabled) {
      const { error } = await supabase.from('grade_disabled_weeks')
        .upsert({ user_id: userId, week_start: weekStart }, { onConflict: 'user_id,week_start' });
      if (error) throw new Error(error.message);
    } else {
      // Starsze wpisy mają datę niedzieli przed poniedziałkiem (dawne liczenie w UTC) — usuń oba warianty.
      const prev = new Date(weekStart + 'T12:00:00Z'); prev.setUTCDate(prev.getUTCDate() - 1);
      const { error } = await supabase.from('grade_disabled_weeks')
        .delete().eq('user_id', userId).in('week_start', [weekStart, prev.toISOString().slice(0, 10)]);
      if (error) throw new Error(error.message);
    }
  }

  // Loguje N minut nauki w dzisiejszym dniu (heartbeat co 60 s).
  // Fire-and-forget — nie blokuje UI jesli brak polaczenia.
  async function logStudyMinutes(minutes) {
    if (!_userId) return;
    const n = Math.max(1, Math.min(10, minutes || 1));
    if (_offline || _offStarted) { _offQMin(n); return; }   // 📶 policzymy po powrocie sieci (tylko dzisiejsze)
    try {
      const r = await supabase.rpc('log_study_minutes', { p_minutes: n });
      if (_isNetRes(r)) { _offQMin(n); _offNet(); return; }
      if (r.error) console.warn('[logStudyMinutes]', r.error.message);
    } catch(e) {
      if (_isNetErr(e)) { _offQMin(n); _offNet(); return; }
      console.warn('[logStudyMinutes]', e.message || e);
    }
  }

  // Uczniowie nieaktywni (dla nauczyciela — created_by = self)
  async function getInactiveStudents(days) {
    try {
      if (!_userId) return [];
      if (!_profile?.isTeacher && !_profile?.isAdmin) return [];
      const threshold = new Date();
      threshold.setDate(threshold.getDate() - Math.max(1, days || 30));
      let q = supabase
        .from('profiles')
        .select('id, username, last_study_date, daily_xp, created_by')
        .eq('is_admin', false)
        .eq('is_teacher', false);
      // is_parent istnieje tylko po migracji add-parent-role.sql — jesli brak kolumny,
      // filtr rzuci blad. Lapiemy i filtrujemy klient-side.
      try { q = q.eq('is_parent', false); } catch(e) {}
      if (!_profile.isAdmin) q = q.eq('created_by', _userId);
      const { data, error } = await q;
      if (error) { console.warn('[getInactiveStudents]', error.message); return []; }
      return (data || []).filter(p => {
        if (!p.last_study_date) return true;   // nigdy sie nie uczyl
        return new Date(p.last_study_date) < threshold;
      });
    } catch(e) {
      console.warn('[getInactiveStudents]', e.message || e);
      return [];
    }
  }

  // Auto-usun konta uczniow nieaktywnych >= 1 rok (admin-only RPC).
  // Zwraca liczbe usunietych kont. Nie wywala sie przy braku uprawnien — warn + 0.
  async function autoDeleteInactiveUsers() {
    if (!_profile?.isAdmin) return 0;
    try {
      const { data, error } = await supabase.rpc('auto_delete_inactive_users');
      if (error) { console.warn('[auto_delete_inactive_users]', error.message); return 0; }
      return Number(data) || 0;
    } catch(e) { console.warn('[auto_delete_inactive_users]', e.message || e); return 0; }
  }

  // Dzieci nieaktywne (dla opiekuna)
  async function getInactiveChildren(days) {
    try {
      if (!_userId || !_profile?.isParent) return [];
      const threshold = new Date();
      threshold.setDate(threshold.getDate() - Math.max(1, days || 30));
      const { data: rels, error: rErr } = await supabase
        .from('parent_children')
        .select('child_id')
        .eq('parent_id', _userId);
      if (rErr) { console.warn('[getInactiveChildren]', rErr.message); return []; }
      const ids = (rels || []).map(r => r.child_id);
      if (!ids.length) return [];
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, username, last_study_date, daily_xp')
        .in('id', ids);
      if (error) { console.warn('[getInactiveChildren]', error.message); return []; }
      return (profiles || []).filter(p => {
        if (!p.last_study_date) return true;
        return new Date(p.last_study_date) < threshold;
      });
    } catch(e) {
      console.warn('[getInactiveChildren]', e.message || e);
      return [];
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  ODZNAKI
  // ═══════════════════════════════════════════════════════════════
  function unlockAchievement(username, id) {
    if (!_profile) return false;
    if (!_profile.achievements) _profile.achievements = [];
    if (_profile.achievements.includes(id)) return false;
    _profile.achievements.push(id);
    if (!_pj.ach.includes(id)) _pj.ach.push(id);   // 📶 dziennik zmian (_pjRebase)
    _save();
    return true;
  }

  function getAchievements(username) {
    return _profile ? (_profile.achievements || []) : [];
  }

  // ═══════════════════════════════════════════════════════════════
  //  SPEED CHALLENGE
  // ═══════════════════════════════════════════════════════════════
  function saveSpeedScore(username, score) {
    if (!_profile) return 0;
    if (score > (_profile.speedBest || 0)) { _profile.speedBest = score; _pj.sp = Math.max(_pj.sp, score); _save(); }
    return _profile.speedBest || 0;
  }

  function getSpeedBest(username) {
    return _profile ? (_profile.speedBest || 0) : 0;
  }

  // ═══════════════════════════════════════════════════════════════
  //  ADMIN
  // ═══════════════════════════════════════════════════════════════
  function isAdmin(username) {
    return _profile ? (_profile.isAdmin === true) : false;
  }

  function isTeacher(username) {
    return _profile ? (_profile.isTeacher === true || _profile.isAdmin === true) : false;
  }

  function getUserPlan() {
    if (!_profile) return 'free';
    if (_profile.isAdmin) return 'teacher'; // admin = pełny dostęp
    if (_profile.isTeacher) return _profile.plan === 'free' ? 'teacher' : _profile.plan;
    return _profile.plan || 'free';
  }

  // Czy bieżący użytkownik ma wyłączone bannery Premium (admin/nauczyciel
  // ustawił mu flagę hide_premium_banners = TRUE w profiles).
  // Używane przez maybeShowTrialWelcomeBanner / maybeShowPremiumExpiryBanner.
  function getHidePremiumBanners() {
    return _profile?.hidePremiumBanners === true;
  }

  // Ustawia ROLĘ i TIER niezależnie (rozdzielone dwie osie zamiast jednego
  // pola 'plan' mieszającego rolę z premium). role: 'student'|'teacher'|'parent',
  // premium: bool. is_admin NIE jest ruszany (adminów zmienia się osobno).
  //   is_teacher = role==='teacher'; is_parent = role==='parent'
  //   plan = premium ? 'premium' : 'free'   (premium bez daty = permanentny)
  async function adminSetAccount(userId, opts) {
    if (!_profile?.isAdmin) throw new Error('Brak uprawnień');
    const role = (opts && opts.role) || 'student';
    const updates = {
      is_teacher: role === 'teacher',
      is_parent:  role === 'parent'
    };
    // premium: null/undefined = plan bez zmian (np. zmiana samej roli przy czasowym Premium).
    // Premium ustawione ręcznie = permanentne (bez daty). Free = też czyścimy
    // datę, żeby nie ciągnął się stary trial. Czasowy trial nadaje się osobno
    // przyciskiem „🎁 Aktywuj 30 dni" (admin_grant_trial, migracja #36).
    if (opts && opts.premium != null) {
      updates.plan = opts.premium ? 'premium' : 'free';
      updates.plan_expires_at = null;
    }
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select('id, plan, is_teacher, is_parent, plan_expires_at');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error('Nie udało się zapisać — sprawdź uprawnienia (RLS) w bazie.');
    }
    return data[0];
  }

  async function setUserPlan(userId, plan) {
    if (!_profile?.isAdmin) throw new Error('Brak uprawnień');
    // Plan 'teacher' automatycznie nadaje rolę nauczyciela (is_teacher=true);
    // pozostałe plany (free/premium) ją zdejmują. is_admin pozostaje bez zmian.
    // plan_expires_at = null: plan nadany przez admina nie ma daty końca. Bez tego
    // zostawała data trialu i przy następnym wejściu ucznia downgradePlanIfExpired()
    // przełączał go z powrotem na Free.
    const updates = { plan, is_teacher: plan === 'teacher', plan_expires_at: null };
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select('id, plan, is_teacher, is_parent, plan_expires_at');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error('Nie udało się zapisać planu — sprawdź uprawnienia (RLS) w bazie.');
    }
    return data[0];
  }

  // Masowo (pasek zaznaczonych w Klasie / Dostępie): typ konta wielu osobom jednym
  // zapytaniem. 'free' / 'premium' — bez daty końca (Premium na stałe), rola
  // (nauczyciel / opiekun) zostaje bez zmian. 'teacher' — stary typ konta: plan
  // 'teacher' + rola nauczyciela. Zwraca wiersze po zapisie (do sprawdzenia wyniku).
  async function adminSetPlanMany(userIds, plan) {
    if (!_profile?.isAdmin) throw new Error('Brak uprawnień');
    if (!['free', 'premium', 'teacher'].includes(plan)) throw new Error('Nieznany typ konta: ' + plan);
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    const updates = { plan, plan_expires_at: null };
    if (plan === 'teacher') updates.is_teacher = true;
    const out = [];
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .in('id', ids.slice(i, i + 100))
        .select('id, plan, plan_expires_at, is_teacher, is_parent');
      if (error) throw new Error(error.message);
      out.push(...(data || []));
    }
    return out;
  }

  // Masowo: flaga „ukryj bannery Premium” (#32) jednym zapytaniem. Konta, których
  // UPDATE nie zwrócił (np. brak polityki admina w bazie), ustawiamy jeszcze przez RPC
  // i odczytujemy ponownie. Zwraca wiersze { id, hide_premium_banners } po zapisie.
  async function adminSetHideBannersMany(userIds, value) {
    if (!_profile?.isAdmin) throw new Error('Brak uprawnień');
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    const v = !!value;
    const out = [];
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await supabase
        .from('profiles')
        .update({ hide_premium_banners: v })
        .in('id', ids.slice(i, i + 100))
        .select('id, hide_premium_banners');
      if (error) throw new Error(error.message);
      out.push(...(data || []));
    }
    const got = new Set(out.map(r => r.id));
    const missing = ids.filter(id => !got.has(id));
    if (missing.length) {
      for (const id of missing) {
        const { error } = await supabase.rpc('admin_set_hide_premium_banners', { p_user_id: id, p_value: v });
        if (error) console.warn('[adminSetHideBannersMany]', id, error.message);
      }
      for (let i = 0; i < missing.length; i += 100) {
        const { data } = await supabase.from('profiles')
          .select('id, hide_premium_banners').in('id', missing.slice(i, i + 100));
        out.push(...(data || []));
      }
    }
    return out;
  }

  function getAdminRequests() {
    return _adminRequests;
  }

  /**
   * Wysyła prośbę o uprawnienia admina przez funkcję SECURITY DEFINER
   * (działa też bez zalogowanego użytkownika — ze strony logowania).
   * Rzuca wyjątek przy błędzie. Zwraca false jeśli prośba już istnieje.
   */
  async function addAdminRequest(username) {
    const { data: result, error } = await supabase
      .rpc('submit_admin_request', { p_username: username });
    if (error) throw new Error(error.message);
    if (result === 'not_found')      throw new Error('Nie znaleziono użytkownika o takiej nazwie.');
    if (result === 'already_admin')  throw new Error('To konto już ma uprawnienia administratora!');
    if (result === 'already_pending') return false;
    return true; // 'ok'
  }

  /**
   * Admin: zatwierdź prośbę. Używa funkcji RPC z SECURITY DEFINER.
   */
  async function approveAdminRequest(username, confirmName) {
    const req = _adminRequests.find(r => r.username === username && r.status === 'pending');
    if (!req) throw new Error('Prośba nie istnieje lub już rozpatrzona.');
    // Migracja #74: baza wymaga wpisanego loginu (p_confirm); stara wersja funkcji go ignoruje.
    const { error } = await supabase.rpc('approve_admin_request', { p_request_id: req.id, p_confirm: confirmName || null });
    if (error) throw _adminSafetyErr(error);
    // Zaktualizuj bufor
    req.status = 'approved';
  }

  // ── Administratorzy (migracja #74) ──
  function _adminSafetyErr(error) {
    const m = (error && error.message) || '';
    if (/admin_list_admins|admin_set_admin|approve_admin_request|PGRST202|42883/.test((error.code || '') + ' ' + m)) return new Error('Uruchom migrację #74 (admin-safety.sql) w Supabase.');
    if (/CONFIRM_REQUIRED/.test(m)) return new Error('Wpisany login nie zgadza się z loginem użytkownika.');
    return new Error(m);
  }
  async function adminListAdmins() {
    const { data, error } = await supabase.rpc('admin_list_admins');
    if (error) throw _adminSafetyErr(error);
    return data || [];
  }
  async function adminSetAdmin(userId, value, confirmName) {
    const { error } = await supabase.rpc('admin_set_admin', { p_user_id: userId, p_value: !!value, p_confirm: confirmName || '' });
    if (error) throw _adminSafetyErr(error);
  }
  async function loadAdminAudit(limit = 30) {
    const { data, error } = await supabase.from('admin_audit')
      .select('actor_name, target_name, action, created_at').order('created_at', { ascending: false }).limit(limit);
    if (error) return null;
    return data || [];
  }

  /**
   * Admin: odrzuć prośbę.
   */
  async function rejectAdminRequest(username) {
    const req = _adminRequests.find(r => r.username === username && r.status === 'pending');
    if (!req) return;
    const { error } = await supabase.rpc('reject_admin_request', { p_request_id: req.id });
    if (error) { console.warn('[DB] rejectAdminRequest:', error.message); return; }
    req.status = 'rejected';
  }

  function getPendingRequestsCount() {
    return _adminRequests.filter(r => r.status === 'pending').length;
  }

  // ═══════════════════════════════════════════════════════════════
  //  ADMIN — ZARZĄDZANIE TREŚCIĄ (słówka, podręczniki, rozdziały)
  // ═══════════════════════════════════════════════════════════════

  /**
   * Ładuje dane admina z Supabase i aplikuje do globalnego BOOKS.
   * Wywoływać raz przy starcie (dla wszystkich użytkowników — SELECT jest publiczny).
   */
  //  📶 Kopia w localStorage['fiszki_admin_data'] — bez internetu te same podręczniki,
  //  rozdziały i poprawki słówek co online (inaczej numery słówek w rozdziale by się przesunęły).
  //  🔒 Od #119 kopia zawiera to, co baza pokazała TEJ osobie (także 🔒 prywatne podręczniki) — dlatego
  //  own = login (czyta ją też book-access.js na stronach gier), a app.html kasuje ją przy wylogowaniu.
  const AD_CACHE = 'fiszki_admin_data';
  function _adLogin() {
    try { return sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) { return ''; }
  }
  function _adCacheRead() {
    try {
      const c = JSON.parse(localStorage.getItem(AD_CACHE) || 'null');
      if (c && c.own && c.own !== _adLogin()) return null;   // kopia innego konta
      return (c && Array.isArray(c.b) && Array.isArray(c.u) && Array.isArray(c.w)) ? c : null;
    } catch (e) { return null; }
  }
  function _adCacheWrite() {
    try {
      const s = JSON.stringify({ v: 2, own: _adLogin(), b: _adminBooks, u: _adminUnits, w: _adminWords });
      if (s.length > 2500000) { localStorage.removeItem(AD_CACHE); return; }   // za duże na kopię
      if (localStorage.getItem(AD_CACHE) !== s) localStorage.setItem(AD_CACHE, s);
    } catch (e) {}
  }
  // Po edycji treści odśwież kopię (gry w osobnych plikach czytają z niej nowe słówka) — raz, chwilę po ostatniej zmianie
  let _adTouchT = null;
  function _adTouch() { clearTimeout(_adTouchT); _adTouchT = setTimeout(_adCacheWrite, 800); }
  // Słówka i rozdziały wczytują się w kolejności updated_at, więc każdy nowy wpis musi mieć późniejszy czas niż poprzedni
  let _adLastStamp = 0;
  function _adStamp() { _adLastStamp = Math.max(Date.now(), _adLastStamp + 1); return new Date(_adLastStamp).toISOString(); }
  // Słówko dodane w bazie → tablica jak w data.js: [pl, obce, emoji?, zdanie PL?, zdanie obce?]
  function _adWordArr(row) {
    const w = row.emoji ? [row.word_pl, row.word_target, row.emoji] : [row.word_pl, row.word_target];
    if (row.sentence_pl || row.sentence_target) w.push(row.sentence_pl || '', row.sentence_target || '');   // 🔒 #119
    return w;
  }
  // Wiersz słówka DODANEGO w bazie (nie: poprawka słówka z data.js)
  function _adOwnRow(bookId, unitKey, wordPl) {
    return _adminWords.find(w => w.book_id === bookId && w.unit_key === unitKey && w.word_pl === wordPl && !w.original_pl && !w.is_deleted) || null;
  }
  async function loadAdminData() {
    let res = null;
    if (!_offline && !_navOffline()) {
      const all = Promise.all([
        supabase.from('admin_books').select('*').order('updated_at'),
        supabase.from('admin_units').select('*').order('updated_at'),
        sfAllRows(() => supabase.from('admin_words').select('*').order('updated_at').order('id'))   // do v1.345 powyżej 1000 słówek znikały najnowsze
      ]);
      try {
        res = await _withTimeout(all, 12000);
        if (res.__timeout) res = _adCacheRead() ? null : await all;
      } catch (e) { res = null; }
    }
    const net = !res || res.some(_isNetRes);
    if (net) {
      const c = _adCacheRead();
      if (c) { _adminBooks = c.b; _adminUnits = c.u; _adminWords = c.w; _applyAdminData(); return; }
      if (!res) res = [{}, {}, {}];
    }
    const [bRes, uRes, wRes] = res;
    _adminBooks = bRes.data || [];
    _adminUnits = uRes.data || [];
    _adminWords = wRes.data || [];
    if (!net && !bRes.error && !uRes.error && !wRes.error) _adCacheWrite();
    _applyAdminData();
  }

  // 🛟 Usunięcia słówek z data.js przez admina (z datą) — przesuwają numery słówek w rozdziale.
  //    app.html (sfAlignStates) przenosi stary, niepodpisany postęp wg tych zdarzeń.
  let _adminDeletes = [];
  function getAdminShifts() {
    const out = [];
    _adminDeletes.forEach(d => {
      const runs = (idx, n) => [idx > 0 ? [0, 0, idx] : null, n - idx - 1 > 0 ? [idx + 1, idx, n - idx - 1] : null].filter(Boolean);
      out.push({ t: d.t, b: d.b, u: d.u, r: runs(d.idx, d.n) });
      // „🌍 Wszystkie” — te same słówka po kolei z rozdziałów (bez własnych słówek z przeglądarki)
      const book = BOOKS[d.b];
      if (!book || !book.units) return;
      let off = 0, all = 0;
      const keys = Object.keys(book.units);
      keys.forEach(k => { const len = ((book.units[k] && book.units[k].words) || []).length; if (keys.indexOf(k) < keys.indexOf(d.u)) off += len; all += len; });
      out.push({ t: d.t, b: d.b, u: 'all', r: runs(off + d.idx, all + 1) });
    });
    return out;
  }

  // Nazwy, opisy, ikony i kolory podręczników z bazy (tworzą je też nauczyciele) trafiają na wiele ekranów jako HTML —
  // bez < > " i tylko poprawny kolor (ta sama zasada w book-access.js).
  const _admTxt = (s, d) => String(s == null || s === '' ? d : s).replace(/[<>]/g, '').replace(/"/g, '”');
  const _admCol = c => /^#[0-9a-f]{3,8}$/i.test(String(c || '').trim()) ? String(c).trim() : '#a29bfe';
  //  only — id podręczników, które doszły po starcie (📦 data-wyd.js); bez only pomijamy te, których słówek jeszcze nie ma
  function _applyAdminData(only) {
    const take = row => !!row && (only ? only.includes(row.book_id) : !(typeof sfWydOff === 'function' && sfWydOff(row.book_id)));
    _adminDeletes = only ? _adminDeletes.filter(d => !only.includes(d.b)) : [];
    // 1. Nowe podręczniki → dodaj do BOOKS (z meta-danymi: language, schoolType, grade)
    //    Migracja #29 wprowadza kolumny school_type/language/grade.
    //    Fallback dla starych wierszy bez tych kolumn: courses + en.
    _adminBooks.filter(take).forEach(row => {
      if (!BOOKS[row.book_id]) {
        BOOKS[row.book_id] = {
          id: row.book_id, name: _admTxt(row.name, row.book_id), shortName: _admTxt(row.short_name || row.name, row.book_id),
          icon: _admTxt(row.icon, '📖'), color: _admCol(row.color),
          description: _admTxt(row.description, ''),
          lang: row.lang || 'en-GB',
          // Metadane do filtrowania w sSchool / refreshBooks (wprowadzone w migracji #29):
          language:   row.language    || 'en',
          schoolType: row.school_type || 'courses',
          grade:      (row.grade != null) ? row.grade : undefined,
          // Migracja #33: tworca podrecznika (admin lub nauczyciel). Uzywane
          // przez UI do pokazywania przyciskow edycji tylko dla wlasciciela.
          createdBy:  row.created_by || null,
          // 🔒 #119: prywatny podręcznik admina — jak adminOnly (widoczny tylko po przydzieleniu)
          adminOnly:  row.is_private === true ? true : undefined,
          _isPrivate: row.is_private === true,
          units: {}, _isAdminBook: true
        };
      }
    });

    // 2. Nowe rozdziały → dodaj do BOOKS[bookId].units
    _adminUnits.filter(take).forEach(row => {
      if (!BOOKS[row.book_id]) return;
      if (!BOOKS[row.book_id].units[row.unit_key]) {
        BOOKS[row.book_id].units[row.unit_key] = {
          name: _admTxt(row.name, row.unit_key), icon: _admTxt(row.icon, '📖'),
          color: _admCol(row.color), words: [], _isAdminUnit: true
        };
      }
    });

    // 3. Zmiany słówek (nowe / edycje / usunięcia)
    _adminWords.filter(take).forEach(row => {
      if (!BOOKS[row.book_id]) return;
      const unit = BOOKS[row.book_id].units[row.unit_key];
      if (!unit) return;
      const words = unit.words;

      if (row.original_pl) {
        // Edycja lub usunięcie słówka z data.js
        const idx = words.findIndex(w => w[0] === row.original_pl);
        if (idx !== -1) {
          if (row.is_deleted) {
            const t = Date.parse(row.updated_at || '') || 0;
            if (t) _adminDeletes.push({ t, b: row.book_id, u: row.unit_key, idx, n: words.length });
            words.splice(idx, 1);
          }
          else words[idx] = [row.word_pl, row.word_target, ...words[idx].slice(2)];   // emoji i zdania z data.js zostają
        }
      } else if (!row.is_deleted) {
        // Nowe słówko — dodaj jeśli nie duplikat
        if (!words.find(w => w[0] === row.word_pl)) words.push(_adWordArr(row));
      }
    });
  }

  // ── Słówka ──────────────────────────────────────────────────

  // emoji (opcjonalne) — kolumna admin_words.emoji z migracji #73; bez niej zapis bez emoji.
  const _hasWord = (bookId, unitKey, pl) => (BOOKS[bookId]?.units[unitKey]?.words || []).some(w => w[0] === pl);
  async function adminAddWord(bookId, unitKey, wordPl, wordTarget, emoji) {
    // Dwa razy to samo polskie słowo w rozdziale: drugie i tak by się nie pokazało (_applyAdminData)
    if (_hasWord(bookId, unitKey, wordPl)) throw new Error('„' + wordPl + '” już jest w tym rozdziale.');
    const row = {
      book_id: bookId, unit_key: unitKey, word_pl: wordPl, word_target: wordTarget,
      original_pl: null, is_deleted: false, created_by: _userId, updated_at: _adStamp()
    };
    let { data, error } = await supabase.from('admin_words').insert(emoji ? Object.assign({ emoji }, row) : row).select().single();
    if (error && emoji && /emoji/i.test(error.message)) ({ data, error } = await supabase.from('admin_words').insert(row).select().single());
    if (error) throw new Error(error.message);
    _adminWords.push(data);
    const words = BOOKS[bookId]?.units[unitKey]?.words;
    if (words && !words.find(w => w[0] === wordPl)) words.push(emoji ? [wordPl, wordTarget, emoji] : [wordPl, wordTarget]);
    _adTouch();
  }

  // 📋 Wklejona lista: rows = [{ pl, target, sentPl, sentEn, emoji? }] → { added, skipped } (powtórki polskiego słowa pomijamy)
  async function adminAddWords(bookId, unitKey, rows) {
    const seen = new Set((BOOKS[bookId]?.units[unitKey]?.words || []).map(w => w[0])), withEmoji = (rows || []).some(r => r && r.emoji);
    const list = (rows || []).filter(r => r && r.pl && r.target && !seen.has(r.pl) && seen.add(r.pl)).map(r => {
      const o = { book_id: bookId, unit_key: unitKey, word_pl: r.pl, word_target: r.target, original_pl: null, is_deleted: false, created_by: _userId, updated_at: _adStamp() };
      if (r.sentPl || r.sentEn) { o.sentence_pl = r.sentPl || ''; o.sentence_target = r.sentEn || ''; }
      if (withEmoji) o.emoji = r.emoji || null;   // w całej paczce to samo pole (PostgREST)
      return o;
    });
    let added = 0;
    for (const withSent of [false, true]) {   // osobno: PostgREST wymaga tych samych pól w całej paczce
      const part = list.filter(o => ('sentence_pl' in o) === withSent);
      for (let i = 0; i < part.length; i += 200) {
        const { data, error } = await supabase.from('admin_words').insert(part.slice(i, i + 200)).select();
        if (error) throw new Error((added ? 'Dodano ' + added + ', dalej błąd: ' : '') + error.message);
        (data || []).forEach(d => _adminWords.push(d));
        added += (data || []).length;
      }
    }
    const words = BOOKS[bookId]?.units[unitKey]?.words;   // kolejność jak po wczytaniu z bazy
    if (words) _adminWords.filter(w => list.some(o => o.word_pl === w.word_pl) && w.book_id === bookId && w.unit_key === unitKey && !w.original_pl && !w.is_deleted)
      .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at)).forEach(r => { if (!words.some(w => w[0] === r.word_pl)) words.push(_adWordArr(r)); });
    _adTouch();
    return { added, skipped: (rows || []).length - list.length };
  }

  // 📦 Podręcznik z pliku (SW v1.339, admin): plik .json z rozdziałami, słówkami, zdaniami, wskazówkami i obrazkami.
  // Sprawdza plik i zwraca jego uporządkowaną wersję albo rzuca błąd po polsku. Format: docs/FUNKCJE.md „📦 Podręcznik z pliku”.
  function bookFileCheck(o) {
    const bad = m => { throw new Error(m); };
    const txt = (v, max) => String(v == null ? '' : v).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
    const col = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '#a29bfe';
    if (!o || typeof o !== 'object' || o.sowieFiszki !== 'podrecznik' || !o.book || !Array.isArray(o.units)) bad('To nie jest plik z podręcznikiem Sowich Fiszek.');
    if (o.v !== 1) bad('Ten plik jest w nowszym formacie. Odśwież aplikację i spróbuj ponownie.');
    const b = o.book, book = {
      id: String(b.id || ''), name: txt(b.name, 80), shortName: txt(b.shortName || b.name, 30), icon: txt(b.icon, 16) || '📖', color: col(b.color), description: txt(b.description, 300),
      lang: /^[a-z]{2}(-[A-Z]{2})?$/.test(b.lang || '') ? b.lang : 'en-GB', schoolType: ['primary', 'secondary', 'courses', 'grammar'].includes(b.schoolType) ? b.schoolType : 'courses',
      language: /^[a-z]{2}$/.test(b.language || '') ? b.language : 'en', grade: b.grade >= 1 && b.grade <= 8 ? Math.round(b.grade) : null, isPrivate: b.isPrivate === true
    };
    if (!/^[a-z0-9_]{2,40}$/.test(book.id) || /^my_/.test(book.id) || !book.name) bad('W pliku brakuje poprawnego ID albo nazwy podręcznika.');
    const keys = new Set(); let words = 0, images = 0;
    const units = o.units.map((u, i) => {
      const key = String(u && u.key || ''), seen = new Set();
      if (!/^[a-z0-9_]{1,40}$/i.test(key) || key === 'all' || /^lst_/.test(key) || keys.has(key)) bad('Rozdział ' + (i + 1) + ' ma niepoprawny klucz.');
      keys.add(key);
      const list = (Array.isArray(u.words) ? u.words : []).map((w, j) => {
        const r = { pl: txt(w.pl, 200), target: txt(w.en, 200), emoji: txt(w.emoji, 16), sentPl: txt(w.sPl, 500), sentEn: txt(w.sEn, 500), hint: txt(w.hint, 200), img: '' };
        if (!r.pl || !r.target) bad('Rozdział „' + txt(u.name, 60) + '”, słówko ' + (j + 1) + ': brakuje słówka albo tłumaczenia.');
        if (seen.has(r.pl)) bad('Rozdział „' + txt(u.name, 60) + '”: słówko „' + r.pl + '” jest dwa razy.');
        seen.add(r.pl);
        if (w.img) {
          if (!/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(w.img) || w.img.length > 700000) bad('Obrazek przy słówku „' + r.pl + '” jest uszkodzony albo za duży.');
          r.img = w.img; images++;
        }
        return r;
      });
      words += list.length;
      return { key, name: txt(u.name, 60) || 'Rozdział ' + (i + 1), icon: txt(u.icon, 16) || '📖', color: col(u.color), words: list };
    });
    if (!words) bad('W pliku nie ma słówek.');
    if (words > 3000) bad('W pliku jest za dużo słówek (najwyżej 3000).');
    return { book, units, words, images };
  }
  // Zapis podręcznika z pliku. Dokłada tylko to, czego jeszcze nie ma w bazie, więc po przerwaniu (brak sieci)
  // wystarczy wczytać ten sam plik drugi raz. p = wynik bookFileCheck, onStep(tekst) → { words, hints, images, failed: [] }
  async function adminImportBook(p, onStep) {
    const step = t => { try { onStep && onStep(t); } catch (e) {} }, b = p.book, have = BOOKS[b.id], res = { words: 0, hints: 0, images: 0, failed: [] };
    const stop = m => { const e = new Error(m); e.noRetry = true; throw e; };
    if (have && (!have._isAdminBook || have.name !== b.name)) stop('ID „' + b.id + '” ma już podręcznik „' + have.name + '”.');
    if (have && b.isPrivate && !have._isPrivate) stop('Podręcznik „' + have.name + '” już jest i nie jest prywatny. Zaznacz w nim „🔒 Prywatny” i wczytaj plik jeszcze raz.');
    step('Tworzę podręcznik…');
    if (!have) await adminAddBook(b.id, b.name, b.shortName, b.icon, b.color, b.description, b.lang, { schoolType: b.schoolType, language: b.language, grade: b.grade, isPrivate: b.isPrivate });
    let done = 0;
    for (const u of p.units) {
      step('Słówka: ' + done + ' z ' + p.words + '…');
      if (!BOOKS[b.id].units[u.key]) await adminAddUnit(b.id, u.key, u.name, u.icon, u.color);
      res.words += (await adminAddWords(b.id, u.key, u.words)).added;
      done += u.words.length;
    }
    // wskazówki (#86)
    if (have) await loadWordHints(b.id);
    const hints = [], seen = new Set();
    p.units.forEach(u => u.words.forEach(w => { if (w.hint && !getWordHint(b.id, w.pl) && !seen.has(w.pl)) { seen.add(w.pl); hints.push({ book_id: b.id, word_pl: w.pl, hint: w.hint, updated_by: _userId, updated_at: new Date().toISOString() }); } }));
    if (hints.length) {
      step('Wskazówki…');
      const { data, error } = await supabase.from('word_hints').upsert(hints, { onConflict: 'book_id,word_pl' }).select('word_pl,hint');
      if (error) res.failed.push('wskazówki (' + error.message + ')');
      else (data || []).forEach(h => { _hints[b.id + '__' + h.word_pl] = h.hint; res.hints++; });
    }
    // obrazki (#57): losowa nazwa pliku — adresu nie da się zgadnąć ani odczytać z niego słówka
    const pics = []; let n = 0, bad = 0, why = '';
    p.units.forEach(u => u.words.forEach(w => { if (w.img && !_dictImages[b.id + '|' + w.pl]) pics.push({ u: u.key, w }); }));
    const one = async ({ u, w }) => {
      const type = w.img.slice(5, w.img.indexOf(';')), raw = atob(w.img.slice(w.img.indexOf(',') + 1)), buf = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) buf[i] = raw.charCodeAt(i);
      const rnd = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
      const path = b.id + '/' + u + '/' + rnd + '.' + (type === 'image/jpeg' ? 'jpg' : type.slice(6)), st = supabase.storage.from('dict-images');
      const up = await st.upload(path, new Blob([buf], { type }), { contentType: type, upsert: false, cacheControl: '31536000' });
      if (up.error) throw new Error(up.error.message);
      const url = st.getPublicUrl(path).data.publicUrl;
      const { data, error } = await supabase.from('dictionary_words').upsert({ book_id: b.id, unit_key: u, word_pl: w.pl, image_url: url, image_path: path, updated_by: _userId }, { onConflict: 'book_id,unit_key,word_pl' }).select('word_pl');
      if (error || !data || !data.length) { try { await st.remove([path]); } catch (e) {} throw new Error(error ? error.message : 'brak uprawnień'); }
      _dictImages[b.id + '|' + w.pl] = url;
    };
    const queue = pics.slice();
    if (pics.length) step('Obrazki: 0 z ' + pics.length + '…');
    await Promise.all([0, 1, 2, 3].map(async () => {   // po 4 naraz
      while (queue.length) {
        try { await one(queue.shift()); res.images++; } catch (e) { bad++; why = e.message || String(e); }
        step('Obrazki: ' + (++n) + ' z ' + pics.length + '…');
      }
    }));
    if (bad) res.failed.push('obrazki: ' + bad + ' z ' + pics.length + ' (' + why + ')');
    return res;
  }

  // emoji (opcjonalne): undefined = bez zmian; działa tylko dla słówek dodanych w bazie
  async function adminEditWord(bookId, unitKey, originalPl, newPl, newTarget, emoji) {
    if (newPl !== originalPl && _hasWord(bookId, unitKey, newPl)) throw new Error('„' + newPl + '” już jest w tym rozdziale.');
    const existing = _adminWords.find(w =>
      w.book_id === bookId && w.unit_key === unitKey &&
      (w.word_pl === originalPl || w.original_pl === originalPl) && !w.is_deleted
    );
    if (existing) {
      const upd = { word_pl: newPl, word_target: newTarget, is_deleted: false };
      // Słówko dodane w bazie: updated_at to jego miejsce w rozdziale — bez zmiany (wcześniej po edycji
      // wędrowało na koniec, a z nim numery słówek, pod którymi zapisany jest postęp uczniów)
      if (existing.original_pl) upd.updated_at = new Date().toISOString();
      else if (emoji !== undefined) upd.emoji = emoji || null;
      const { error } = await supabase.from('admin_words').update(upd).eq('id', existing.id);
      if (error) throw new Error(error.message);
      Object.assign(existing, upd);
    } else {
      const { data, error } = await supabase.from('admin_words').insert({
        book_id: bookId, unit_key: unitKey, word_pl: newPl, word_target: newTarget,
        original_pl: originalPl, is_deleted: false, created_by: _userId, updated_at: new Date().toISOString()
      }).select().single();
      if (error) throw new Error(error.message);
      _adminWords.push(data);
    }
    // Zachowaj emoji i zdania przykładowe z data.js (elementy 2+) — wcześniej ginęły przy edycji
    const words = BOOKS[bookId]?.units[unitKey]?.words;
    if (words) { const i = words.findIndex(w => w[0] === originalPl); if (i !== -1) words[i] = existing && !existing.original_pl ? _adWordArr(existing) : [newPl, newTarget, ...words[i].slice(2)]; }
    _adTouch();
    if (newPl !== originalPl) await moveWordData(bookId, unitKey, originalPl, newPl);
  }

  // Zdanie przykładowe słówka. Słówko dodane w bazie → przy samym słówku (admin_words, chronione #119 —
  // prywatny podręcznik), słówko z data.js → word_sentences. Zdanie zapisane wcześniej w word_sentences
  // ma pierwszeństwo przy wyświetlaniu, więc po przeniesieniu czyścimy tam tekst.
  async function adminSetSentence(bookId, unitKey, wordPl, sentPl, sentEn) {
    const old = _sentences[bookId + '__' + wordPl], row = _adOwnRow(bookId, unitKey, wordPl);
    if (row) {
      const upd = { sentence_pl: sentPl || null, sentence_target: sentEn || null };
      const { error } = await supabase.from('admin_words').update(upd).eq('id', row.id);
      if (!error) {
        Object.assign(row, upd);
        const words = BOOKS[bookId]?.units[unitKey]?.words, i = words ? words.findIndex(w => w[0] === wordPl) : -1;
        if (i !== -1) words[i] = _adWordArr(row);
        _adTouch();
        if (old && (old.sentence_pl || old.sentence_target)) await saveSentence(bookId, wordPl, '', '', old.image_url || '');
        return;
      }
      if (!/sentence_(pl|target)/i.test(error.message)) throw new Error(error.message);   // brak kolumn (#119) → word_sentences
    }
    await saveSentence(bookId, wordPl, sentPl || '', sentEn || '', (old && old.image_url) || '');
  }
  // Czy słówko dodano w bazie (edytor: emoji można zmienić) i jakie ma emoji
  function adminWordInfo(bookId, unitKey, wordPl) {
    const r = _adOwnRow(bookId, unitKey, wordPl);
    return { own: !!r, emoji: (r && r.emoji) || '' };
  }

  // Pierwotne polskie słowo z data.js dla słówka poprawionego przez admina (admin_words.original_pl)
  function getOriginalPl(bookId, wordPl) {
    const r = _adminWords.find(w => w.book_id === bookId && w.word_pl === wordPl && w.original_pl && !w.is_deleted);
    return r ? r.original_pl : null;
  }

  // Po zmianie polskiego słowa przenieś dane zapisane pod starym słowem (klucz = word_pl):
  // zdanie przykładowe i wskazówkę (kopia), zdania kontekstowe, nagrania wymowy, obrazek słowniczka.
  // Każda część osobno — brak tabeli albo uprawnień nie przerywa reszty.
  async function moveWordData(bookId, unitKey, oldPl, newPl) {
    if (!bookId || !oldPl || !newPl || oldPl === newPl) return;
    const sk = bookId + '__';
    try {
      const s = _sentences[sk + oldPl];
      if (s && (s.sentence_pl || s.sentence_target) && !_sentences[sk + newPl]) {
        await saveSentence(bookId, newPl, s.sentence_pl || '', s.sentence_target || '', s.image_url || '');
      }
    } catch (e) { console.warn('[moveWordData] zdanie:', e && e.message); }
    try {
      if (_hints[sk + oldPl] && !_hints[sk + newPl]) await saveWordHint(bookId, newPl, _hints[sk + oldPl]);
    } catch (e) { console.warn('[moveWordData] wskazówka:', e && e.message); }
    try {
      if ((_contexts[sk + oldPl] || []).length && !(_contexts[sk + newPl] || []).length) {
        const { error } = await supabase.from('word_contexts').update({ word_pl: newPl }).eq('book_id', bookId).eq('word_pl', oldPl);
        if (!error) { _contexts[sk + newPl] = _contexts[sk + oldPl]; delete _contexts[sk + oldPl]; }
      }
    } catch (e) { console.warn('[moveWordData] konteksty:', e && e.message); }
    try {
      const ka = _waKey(bookId, unitKey, oldPl), kb = _waKey(bookId, unitKey, newPl);
      if (_wordAudioCache[ka] && !_wordAudioCache[kb]) {
        const { error } = await supabase.from('word_audio').update({ word_pl: newPl })
          .eq('book_id', bookId).eq('unit_key', unitKey).eq('word_pl', oldPl);
        if (!error) { _wordAudioCache[kb] = _wordAudioCache[ka]; delete _wordAudioCache[ka]; }
      }
    } catch (e) { console.warn('[moveWordData] nagrania:', e && e.message); }
    try {
      if (_dictImages[bookId + '|' + oldPl] && !_dictImages[bookId + '|' + newPl]) {
        const { error } = await supabase.from('dictionary_words').update({ word_pl: newPl })
          .eq('book_id', bookId).eq('unit_key', unitKey).eq('word_pl', oldPl);
        if (!error) { _dictImages[bookId + '|' + newPl] = _dictImages[bookId + '|' + oldPl]; delete _dictImages[bookId + '|' + oldPl]; }
      }
    } catch (e) { console.warn('[moveWordData] obrazek:', e && e.message); }
  }

  async function adminDeleteWord(bookId, unitKey, wordPl) {
    // Sprawdź czy to słówko dodane przez admina (bez original_pl)
    const adminAdded = _adminWords.find(w =>
      w.book_id === bookId && w.unit_key === unitKey && w.word_pl === wordPl && !w.original_pl && !w.is_deleted
    );
    if (adminAdded) {
      const { error } = await supabase.from('admin_words').delete().eq('id', adminAdded.id);
      if (error) throw new Error(error.message);
      _adminWords = _adminWords.filter(w => w.id !== adminAdded.id);
    } else {
      // Słówko z data.js — oznacz jako usunięte
      const existing = _adminWords.find(w =>
        w.book_id === bookId && w.unit_key === unitKey && w.original_pl === wordPl
      );
      if (existing) {
        const { error } = await supabase.from('admin_words').update({
          is_deleted: true, updated_at: new Date().toISOString()
        }).eq('id', existing.id);
        if (error) throw new Error(error.message);
        existing.is_deleted = true;
      } else {
        const { data, error } = await supabase.from('admin_words').insert({
          book_id: bookId, unit_key: unitKey, word_pl: '', word_target: '',
          original_pl: wordPl, is_deleted: true, created_by: _userId, updated_at: new Date().toISOString()
        }).select().single();
        if (error) throw new Error(error.message);
        _adminWords.push(data);
      }
    }
    const words = BOOKS[bookId]?.units[unitKey]?.words;
    if (words) { const i = words.findIndex(w => w[0] === wordPl); if (i !== -1) words.splice(i, 1); }
    _adTouch();
  }

  // ☑️ Kilka słówek naraz (SW v1.340). pls = polskie słówka. Po błędzie w połowie BOOKS zgadza się z bazą.
  async function adminDeleteWords(bookId, unitKey, pls) {
    const u = BOOKS[bookId]?.units[unitKey], want = new Set(pls), before = u ? u.words.length : 0;
    const gone = list => { const s = new Set(list); if (u) for (let i = u.words.length - 1; i >= 0; i--) if (s.has(u.words[i][0])) u.words.splice(i, 1); };
    const parts = async (a, fn) => { for (let i = 0; i < a.length; i += 100) await fn(a.slice(i, i + 100)); };
    const check = (r, n) => { if (r.error) throw new Error(r.error.message); if (n && !(r.data || []).length) throw new Error('Nic się nie zmieniło w bazie. Odśwież stronę i spróbuj ponownie.'); };
    const mine = w => w.book_id === bookId && w.unit_key === unitKey && !w.is_deleted;
    try {
      // dodane w bazie — kasujemy wiersze
      const own = _adminWords.filter(w => mine(w) && !w.original_pl && want.has(w.word_pl));
      await parts(own, async a => {
        const ids = a.map(w => w.id);
        check(await supabase.from('admin_words').delete().in('id', ids).select('id'), a.length);
        _adminWords = _adminWords.filter(w => !ids.includes(w.id));
        gone(a.map(w => w.word_pl));
      });
      // z data.js — oznaczamy jako usunięte (poprawione wcześniej mają już swój wiersz)
      const rest = (u ? u.words : []).map(w => w[0]).filter(pl => want.has(pl));
      const edited = _adminWords.filter(w => mine(w) && w.original_pl && rest.includes(w.word_pl)), ed = new Set(edited.map(w => w.word_pl));
      await parts(edited, async a => {
        const upd = { is_deleted: true, updated_at: _adStamp() };
        check(await supabase.from('admin_words').update(upd).in('id', a.map(w => w.id)).select('id'), a.length);
        a.forEach(w => Object.assign(w, upd));
        gone(a.map(w => w.word_pl));
      });
      await parts(rest.filter(pl => !ed.has(pl)), async a => {
        const r = await supabase.from('admin_words').insert(a.map(pl => ({ book_id: bookId, unit_key: unitKey, word_pl: '', word_target: '', original_pl: pl, is_deleted: true, created_by: _userId, updated_at: _adStamp() }))).select();
        check(r, a.length);
        r.data.forEach(d => _adminWords.push(d));
        gone(a);
      });
    } finally { _adTouch(); }
    return before - (u ? u.words.length : 0);
  }

  // 🔄 Zamiana stron: polskie i obce słówko wpisane odwrotnie. rows = [{ old, pl, target, sentPl, sentEn }] (old — obecne pierwsze pole).
  // updated_at bez zmian, bo to miejsce słówka w rozdziale; postęp uczniów zostaje (sfAlignStates poznaje zamienione podpisy).
  async function adminSwapWords(bookId, unitKey, rows) {
    const u = BOOKS[bookId]?.units[unitKey]; let n = 0;
    if (!u) throw new Error('Nie ma takiego rozdziału.');
    const own = [], rest = [];
    rows.forEach(r => { const x = _adOwnRow(bookId, unitKey, r.old); if (x) own.push([x, r]); else rest.push(r); });
    const put = r => { const i = u.words.findIndex(w => w[0] === r.old); if (i !== -1) u.words[i] = [r.pl, r.target, ...u.words[i].slice(2)]; n++; };
    try {
      for (let i = 0; i < own.length; i += 200) {
        const part = own.slice(i, i + 200), full = part.map(([x, r]) => Object.assign({}, x, { word_pl: r.pl, word_target: r.target }, 'sentence_pl' in x ? { sentence_pl: r.sentPl || null, sentence_target: r.sentEn || null } : {}));
        const { data, error } = await supabase.from('admin_words').upsert(full, { onConflict: 'id' }).select('id');
        if (error) throw new Error(error.message);
        if ((data || []).length < part.length) throw new Error('Nic się nie zmieniło w bazie. Odśwież stronę i spróbuj ponownie.');
        part.forEach(([x, r], j) => {
          put(r); Object.assign(x, full[j]);
          const w = u.words.find(y => y[0] === r.pl); if (w) w.splice(0, w.length, ..._adWordArr(x));
        });
      }
      for (const r of rest) { await adminEditWord(bookId, unitKey, r.old, r.pl, r.target); n++; }
      for (const r of rows) await moveWordData(bookId, unitKey, r.old, r.pl);
    } finally { _adTouch(); }
    return n;
  }

  // Przenosi słówka do innego rozdziału tego samego podręcznika (na koniec, w tej samej kolejności).
  // rows = [{ pl, target, emoji, sentPl, sentEn }] → { moved, skipped: [polskie słówka, które już tam są] }.
  // Najpierw kopia, potem usunięcie ze starego rozdziału; po błędzie kopie są wycofywane. Zdania z luką i wskazówki
  // mają klucz bez rozdziału, nagrania i obrazki przepinamy, postęp uczniów przenosi app.html (_wsCarry).
  async function adminMoveWords(bookId, fromKey, toKey, rows) {
    const src = BOOKS[bookId]?.units[fromKey], dst = BOOKS[bookId]?.units[toKey];
    if (!src || !dst || fromKey === toKey) throw new Error('Nie ma takiego rozdziału.');
    const there = new Set(dst.words.map(w => w[0])), go = rows.filter(r => !there.has(r.pl)), pls = go.map(r => r.pl);
    const skipped = rows.filter(r => there.has(r.pl)).map(r => r.pl);
    if (!go.length) return { moved: 0, skipped };
    try {
      await adminAddWords(bookId, toKey, go);
      await adminDeleteWords(bookId, fromKey, pls);
    } catch (e) {
      const left = new Set(src.words.map(w => w[0]));   // te zostały w starym rozdziale → ich kopie są zbędne
      try { await adminDeleteWords(bookId, toKey, pls.filter(pl => left.has(pl))); } catch (e2) { console.warn('[adminMoveWords] wycofanie:', e2 && e2.message); }
      throw e;
    }
    const jobs = [];
    pls.forEach(pl => {
      const a = _waKey(bookId, fromKey, pl), b = _waKey(bookId, toKey, pl);
      if (_wordAudioCache[a]) jobs.push({ t: 'word_audio', pl, ok: () => { _wordAudioCache[b] = _wordAudioCache[a]; delete _wordAudioCache[a]; } });
      if (_dictImages[bookId + '|' + pl]) jobs.push({ t: 'dictionary_words', pl, ok: () => {} });
    });
    await Promise.all([0, 1, 2, 3, 4, 5].map(async () => {
      while (jobs.length) {
        const j = jobs.shift();
        try {
          const { error } = await supabase.from(j.t).update({ unit_key: toKey }).eq('book_id', bookId).eq('unit_key', fromKey).eq('word_pl', j.pl);
          if (error) console.warn('[adminMoveWords] ' + j.t + ':', error.message); else j.ok();
        } catch (e) { console.warn('[adminMoveWords] ' + j.t + ':', e && e.message); }
      }
    }));
    return { moved: pls.length, skipped };
  }

  // Słówka dodane ostatnio jednym ruchem (📋 Wklej listę / przeniesienie) — kolejne znaczniki updated_at co ~1 ms
  function adminLastBatch(bookId, unitKey) {
    const a = _adminWords.filter(w => w.book_id === bookId && w.unit_key === unitKey && !w.original_pl && !w.is_deleted)
      .map(w => ({ pl: w.word_pl, t: Date.parse(w.updated_at) || 0 })).sort((x, y) => x.t - y.t);
    let i = a.length - 1;
    while (i > 0 && a[i].t - a[i - 1].t <= 20) i--;
    return a.length - i >= 2 ? a.slice(i).map(x => x.pl) : [];
  }

  // ── Podręczniki ──────────────────────────────────────────────

  // Tworzenie nowego podręcznika przez admina.
  // `meta` (opcjonalny) zawiera: { schoolType, language, grade } — wymagane
  // od migracji #29 dla poprawnego filtrowania w sSchool.
  async function adminAddBook(bookId, name, shortName, icon, color, description, lang, meta) {
    meta = meta || {};
    const schoolType = meta.schoolType || 'courses';
    const language   = meta.language   || 'en';
    const grade      = (meta.grade != null) ? meta.grade : null;
    const payload = {
      book_id: bookId, name, short_name: shortName || name,
      icon: icon || '📖', color: color || '#a29bfe', description: description || '',
      lang: lang || 'en-GB',
      school_type: schoolType, language, grade,
      created_by: _userId, updated_at: new Date().toISOString()
    };
    if (meta.isPrivate === true) payload.is_private = true;   // 🔒 #119 (tylko gdy zaznaczone — bez migracji zwykły zapis działa)
    const { data, error } = await supabase.from('admin_books').insert(payload).select().single();
    if (error) {
      // Jeśli migracja #29 nie została jeszcze uruchomiona, kolumny school_type/language/grade
      // mogą nie istnieć — spróbuj fallback bez nich (z ostrzeżeniem do konsoli).
      if (payload.is_private && /is_private/i.test(error.message)) {
        throw new Error('Prywatne podręczniki wymagają migracji #119 (private-admin-books.sql).');
      }
      if (/column .* does not exist/i.test(error.message)) {
        console.warn('[adminAddBook] kolumny meta brak — uruchom migrację #29. Fallback bez meta.');
        const { data: data2, error: err2 } = await supabase.from('admin_books').insert({
          book_id: bookId, name, short_name: shortName || name,
          icon: icon || '📖', color: color || '#a29bfe', description: description || '',
          lang: lang || 'en-GB',
          created_by: _userId, updated_at: new Date().toISOString()
        }).select().single();
        if (err2) throw new Error(err2.message);
        _adminBooks.push(data2);
      } else {
        throw new Error(error.message);
      }
    } else {
      _adminBooks.push(data);
    }
    BOOKS[bookId] = {
      id: bookId, name, shortName: shortName || name,
      icon: icon || '📖', color: color || '#a29bfe', description: description || '',
      lang: lang || 'en-GB',
      language, schoolType, grade: (grade != null) ? grade : undefined,
      createdBy: _userId,  // Migracja #33: tworca = obecny uzytkownik (admin/nauczyciel)
      adminOnly: meta.isPrivate === true ? true : undefined, _isPrivate: meta.isPrivate === true,   // 🔒 #119
      units: {}, _isAdminBook: true
    };
  }

  // Edycja istniejącego podręcznika admin-added (np. zmiana kategorii, nazwy, ikony).
  // `fields`: częściowy obiekt — tylko pola które się zmieniają.
  // Klucze obsługiwane: name, shortName, icon, color, description, lang,
  //                      schoolType, language, grade.
  async function adminEditBook(bookId, fields) {
    // Admin: edycja dowolnego podrecznika z admin_books.
    // Nauczyciel: edycja tylko wlasnych (created_by = self).
    if (!_profile?.isAdmin && !_profile?.isTeacher) {
      throw new Error('Brak uprawnień do edycji podręczników.');
    }
    if (!bookId) throw new Error('Brak book_id.');
    const existing = _adminBooks.find(b => b.book_id === bookId);
    if (!existing) throw new Error('Podręcznik nie jest podręcznikiem dodanym przez admina/nauczyciela (admin_books).');
    if (!_profile.isAdmin && existing.created_by !== _userId) {
      throw new Error('Możesz edytować tylko własne podręczniki.');
    }

    const upd = { updated_at: new Date().toISOString() };
    if (fields.name        !== undefined) upd.name        = fields.name;
    if (fields.shortName   !== undefined) upd.short_name  = fields.shortName;
    if (fields.icon        !== undefined) upd.icon        = fields.icon;
    if (fields.color       !== undefined) upd.color       = fields.color;
    if (fields.description !== undefined) upd.description = fields.description;
    if (fields.lang        !== undefined) upd.lang        = fields.lang;
    if (fields.schoolType  !== undefined) upd.school_type = fields.schoolType;
    if (fields.language    !== undefined) upd.language    = fields.language;
    if (fields.grade       !== undefined) upd.grade       = fields.grade;
    if (fields.isPrivate   !== undefined) upd.is_private  = !!fields.isPrivate;   // 🔒 #119 (tylko admin)
    if (upd.is_private !== undefined && !_profile.isAdmin) throw new Error('Tylko administrator może zmienić prywatność podręcznika.');

    const { data, error } = await supabase.from('admin_books')
      .update(upd).eq('book_id', bookId).select().single();
    if (error) {
      if (upd.is_private !== undefined && /is_private/i.test(error.message)) throw new Error('Prywatne podręczniki wymagają migracji #119 (private-admin-books.sql).');
      throw new Error(error.message);
    }

    // Aktualizuj lokalny cache + obiekt BOOKS
    Object.assign(existing, data);
    const b = BOOKS[bookId];
    if (b) {
      if (data.name)        b.name        = data.name;
      if (data.short_name)  b.shortName   = data.short_name;
      if (data.icon)        b.icon        = data.icon;
      if (data.color)       b.color       = data.color;
      if (data.description !== undefined) b.description = data.description;
      if (data.lang)        b.lang        = data.lang;
      if (data.language)    b.language    = data.language;
      if (data.school_type) b.schoolType  = data.school_type;
      if (data.grade !== undefined) b.grade = (data.grade != null) ? data.grade : undefined;
      if (data.is_private !== undefined) { b._isPrivate = data.is_private === true; b.adminOnly = b._isPrivate ? true : undefined; }
    }
    _adTouch();
    return data;
  }

  // Usuń admin-added podręcznik (kasuje wpis w admin_books oraz wszystkie powiązane
  // admin_units i admin_words). Tylko admin.
  async function adminDeleteBook(bookId) {
    // Admin: kasuje dowolny podrecznik z admin_books.
    // Nauczyciel: kasuje tylko wlasne (created_by = self) — RLS i tak
    // wymusi to po stronie DB, ale walidujemy wczesniej dla lepszego komunikatu.
    if (!_profile?.isAdmin && !_profile?.isTeacher) {
      throw new Error('Brak uprawnień do usuwania podręczników.');
    }
    if (!bookId) throw new Error('Brak book_id.');
    if (!_profile.isAdmin) {
      const existing = _adminBooks.find(b => b.book_id === bookId);
      if (!existing || existing.created_by !== _userId) {
        throw new Error('Możesz usuwać tylko własne podręczniki.');
      }
    }
    // Zdania, wskazówki i obrazki najpierw: bez wiersza admin_books nie chroniłaby ich już #121 (a word_hints nie dałoby się usunąć)
    if (_adminBooks.some(b => b.book_id === bookId)) {
      try {   // obrazki słówek: najpierw pliki, potem wiersze
        const { data } = await supabase.from('dictionary_words').select('image_path').eq('book_id', bookId), files = (data || []).map(r => r.image_path).filter(Boolean);
        if (files.length) await supabase.storage.from('dict-images').remove(files);
      } catch (e) {}
      for (const t of ['word_contexts', 'word_sentences', 'word_hints', 'dictionary_words']) { try { await supabase.from(t).delete().eq('book_id', bookId); } catch (e) {} }
      Object.keys(_dictImages).forEach(k => { if (k.startsWith(bookId + '|')) delete _dictImages[k]; });
    }
    // Usuń słówka i unity (jeśli istnieje cascade w DB to nadmiarowo, ale bezpieczniej)
    await supabase.from('admin_words').delete().eq('book_id', bookId);
    await supabase.from('admin_units').delete().eq('book_id', bookId);
    const { error } = await supabase.from('admin_books').delete().eq('book_id', bookId);
    if (error) throw new Error(error.message);
    _adminBooks = _adminBooks.filter(b => b.book_id !== bookId);
    delete BOOKS[bookId];
    _adTouch();
  }

  // ── Rozdziały ────────────────────────────────────────────────

  async function adminAddUnit(bookId, unitKey, name, icon, color) {
    const { data, error } = await supabase.from('admin_units').insert({
      book_id: bookId, unit_key: unitKey, name,
      icon: icon || '📖', color: color || '#a29bfe',
      created_by: _userId, updated_at: _adStamp()
    }).select().single();
    if (error) throw new Error(error.message);
    _adminUnits.push(data);
    _adTouch();
    if (BOOKS[bookId]) {
      BOOKS[bookId].units[unitKey] = { name, icon: icon || '📖', color: color || '#a29bfe', words: [], _isAdminUnit: true };
    }
  }

  // Nazwa / ikona / kolor rozdziału dodanego w bazie (updated_at = kolejność rozdziałów, bez zmiany)
  async function adminEditUnit(bookId, unitKey, fields) {
    const row = _adminUnits.find(u => u.book_id === bookId && u.unit_key === unitKey);
    if (!row) throw new Error('To rozdział wbudowany — jego nazwy nie zmienisz w aplikacji.');
    const upd = {};
    ['name', 'icon', 'color'].forEach(k => { if (fields[k] !== undefined) upd[k] = fields[k]; });
    const { data, error } = await supabase.from('admin_units').update(upd).eq('book_id', bookId).eq('unit_key', unitKey).select();
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień do edycji tego rozdziału.');
    Object.assign(row, upd);
    const u = BOOKS[bookId] && BOOKS[bookId].units[unitKey];
    if (u) Object.assign(u, upd);
    _adTouch();
  }
  // Usuwa rozdział dodany w bazie razem z jego słówkami
  async function adminDeleteUnit(bookId, unitKey) {
    if (!_adminUnits.some(u => u.book_id === bookId && u.unit_key === unitKey)) throw new Error('To rozdział wbudowany — nie da się go usunąć w aplikacji.');
    const w = await supabase.from('admin_words').delete().eq('book_id', bookId).eq('unit_key', unitKey).select('id');
    if (w.error) throw new Error(w.error.message);
    const { data, error } = await supabase.from('admin_units').delete().eq('book_id', bookId).eq('unit_key', unitKey).select('unit_key');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień do usunięcia tego rozdziału.');
    _adminWords = _adminWords.filter(x => !(x.book_id === bookId && x.unit_key === unitKey));
    _adminUnits = _adminUnits.filter(x => !(x.book_id === bookId && x.unit_key === unitKey));
    if (BOOKS[bookId]) delete BOOKS[bookId].units[unitKey];
    _adTouch();
  }

  // ═══════════════════════════════════════════════════════════════
  //  ZDANIA PRZYKŁADOWE
  // ═══════════════════════════════════════════════════════════════

  /**
   * Wczytuje zdania dla danego podręcznika do lokalnego cache.
   * Wywołuj fire-and-forget przy wyborze podręcznika.
   */
  async function loadSentences(bookId) {
    const { data, error } = await sfAllRows(() => supabase
      .from('word_sentences')
      .select('word_pl, sentence_pl, sentence_target, image_url')
      .eq('book_id', bookId).order('word_pl'));
    if (error) { console.warn('[DB] loadSentences:', error.message); return; }
    (data || []).forEach(row => {
      _sentences[bookId + '__' + row.word_pl] = {
        sentence_pl:     row.sentence_pl,
        sentence_target: row.sentence_target,
        image_url:       row.image_url || ''
      };
    });
  }

  /** Zwraca zdanie z cache (synchronicznie). */
  function getSentence(bookId, wordPl) {
    return _sentences[bookId + '__' + wordPl] || null;
  }

  // ── Wskazówki do fiszek (word_hints, migracja #86) — np. „u... t... n...” ──
  let _hints = {};          // 'bookId__wordPl' → tekst
  let _hasHints = true;     // false = brak tabeli (migracja nieuruchomiona)
  const _missing86 = e => /word_hints|PGRST20[25]|42P01/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  async function loadWordHints(bookId) {
    if (!bookId || !_hasHints) return;
    const { data, error } = await supabase.from('word_hints').select('word_pl, hint').eq('book_id', bookId);
    if (error) { if (_missing86(error)) _hasHints = false; else console.warn('[DB] loadWordHints:', error.message); return; }
    Object.keys(_hints).forEach(k => { if (k.startsWith(bookId + '__')) delete _hints[k]; });
    (data || []).forEach(r => { if (r.hint) _hints[bookId + '__' + r.word_pl] = r.hint; });
  }
  function getWordHint(bookId, wordPl) { return _hints[bookId + '__' + wordPl] || ''; }
  /** Twórca podręcznika (RLS #86): zapis wskazówki; pusta = usunięcie. */
  async function saveWordHint(bookId, wordPl, hint) {
    const h = String(hint || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    const NEED = 'Uruchom migrację #86 (word-hints-and-book-prefs.sql) w Supabase.';
    if (!_hasHints) throw new Error(NEED);
    const q = h
      ? supabase.from('word_hints').upsert({ book_id: bookId, word_pl: wordPl, hint: h, updated_by: _userId, updated_at: new Date().toISOString() }, { onConflict: 'book_id,word_pl' }).select('word_pl')
      : supabase.from('word_hints').delete().eq('book_id', bookId).eq('word_pl', wordPl).select('word_pl');
    const { data, error } = await q;
    if (error) {
      if (_missing86(error)) { _hasHints = false; throw new Error(NEED); }
      if (/row-level security|42501/i.test(error.message || '')) throw new Error('Wskazówki możesz zmieniać tylko we własnych podręcznikach.');
      throw new Error(error.message);
    }
    if (h && (!data || !data.length)) throw new Error('Brak uprawnień do zapisu wskazówki.');
    if (h) _hints[bookId + '__' + wordPl] = h; else delete _hints[bookId + '__' + wordPl];
    return h;
  }

  /** Admin: zapisuje / aktualizuje zdanie (UPSERT). */
  async function saveSentence(bookId, wordPl, sentencePl, sentenceTarget, imageUrl) {
    const payload = {
      book_id:         bookId,
      word_pl:         wordPl,
      sentence_pl:     sentencePl,
      sentence_target: sentenceTarget,
      updated_by:      _userId,
      updated_at:      new Date().toISOString()
    };
    if (imageUrl !== undefined) payload.image_url = imageUrl || '';
    const { error } = await supabase.from('word_sentences').upsert(payload, { onConflict: 'book_id,word_pl' });
    if (error) throw new Error(error.message);
    _sentences[bookId + '__' + wordPl] = { sentence_pl: sentencePl, sentence_target: sentenceTarget, image_url: imageUrl || '' };
  }

  // ── FISZKI KONTEKSTOWE (word_contexts, migracja #59) ──────────────
  // Cache: 'bookId__wordPl' → [ {gap, answer, full, pl, ord, id}, ... ] (do 20).
  let _contexts = {};
  // 🧩 Zdania z luką z plików statycznych contexts/<podręcznik>.json (bez obciążania bazy):
  // { w: { "<słówko PL>": [[zdanie z ______, odpowiedź, tłumaczenie], …] } }; contexts/index.json mówi,
  // które podręczniki mają plik (alias: kopia → oryginał). Zdania z bazy (word_contexts, #59 — edycje admina)
  // mają pierwszeństwo dla danego słówka; słówko przemianowane przez admina szuka też pod pierwotną nazwą.
  let _ctxIndexP = null;
  const _ctxFileP = {};
  function _ctxIndex() {
    if (!_ctxIndexP) {
      _ctxIndexP = fetch('contexts/index.json', { cache: 'no-cache' })
        .then(r => r.ok ? r.json() : null).catch(() => null)
        .then(j => (j && j.books) ? j : { books: {} });
    }
    return _ctxIndexP;
  }
  async function _ctxStatic(bookId) {
    const idx = await _ctxIndex();
    if (!idx.books[bookId]) return null;
    const file = (idx.alias && idx.alias[bookId]) || bookId;
    if (!/^[A-Za-z0-9_-]+$/.test(file)) return null;
    if (!_ctxFileP[file]) {
      _ctxFileP[file] = fetch('contexts/' + file + '.json?v=' + (idx.v || 0))
        .then(r => r.ok ? r.json() : null).catch(() => null)
        .then(j => { if (!j || !j.w) delete _ctxFileP[file]; return j && j.w ? j.w : null; });
    }
    return _ctxFileP[file];
  }
  const _ctxFromStatic = (rows) => (rows || []).filter(r => Array.isArray(r) && r[0] && r[1]).slice(0, 20).map((r, i) => ({
    id: null, ord: i, gap: String(r[0]), answer: String(r[1]),
    full: String(r[0]).replace(/_{3,}/, String(r[1])), pl: String(r[2] || ''), src: 'static'
  }));
  async function loadContexts(bookId) {
    try {
      const [res, stat] = await Promise.all([
        sfAllRows(() => supabase.from('word_contexts')
          .select('id, word_pl, ord, sentence_gap, answer, full_sentence, translation_pl')
          .eq('book_id', bookId)
          .order('word_pl').order('ord').order('id'))
          .then(r => r, e => ({ data: null, error: e })),
        _ctxStatic(bookId).catch(() => null)
      ]);
      const map = {};
      // 1) pliki statyczne
      if (stat) Object.keys(stat).forEach(pl => { const a = _ctxFromStatic(stat[pl]); if (a.length) map[bookId + '__' + pl] = a; });
      // 2) baza (#59) nadpisuje całe słówko; brak migracji → same pliki
      const db = {};
      if (!res.error) (res.data || []).forEach(r => {
        const k = bookId + '__' + r.word_pl;
        (db[k] = db[k] || []).push({ id:r.id, ord:r.ord, gap:r.sentence_gap, answer:r.answer, full:r.full_sentence, pl:r.translation_pl });
      });
      Object.assign(map, db);
      if (res.error && !stat) return; // brak migracji #59 i brak pliku → brak kontekstów (graceful)
      // scal do globalnego cache (nadpisz dany podręcznik)
      Object.keys(_contexts).forEach(k => { if (k.indexOf(bookId + '__') === 0) delete _contexts[k]; });
      Object.assign(_contexts, map);
    } catch (e) { console.warn('[DB] loadContexts:', e && e.message); }
  }
  function getContexts(bookId, wordPl) {
    const a = _contexts[bookId + '__' + wordPl];
    if (a && a.length) return a;
    const orig = getOriginalPl(bookId, wordPl);   // słówko przemianowane przez admina — zdania spod pierwotnej nazwy
    return (orig && _contexts[bookId + '__' + orig]) || [];
  }
  function hasContexts(bookId, wordPl) { return getContexts(bookId, wordPl).length > 0; }
  // Admin: zapisz komplet kontekstów dla słowa (zastępuje istniejące).
  async function saveContexts(bookId, wordPl, arr) {
    const clean = (arr || [])
      .map((c, i) => ({
        book_id: bookId, word_pl: wordPl, ord: i,
        sentence_gap: String(c.gap || '').trim(), answer: String(c.answer || '').trim(),
        full_sentence: String(c.full || '').trim(), translation_pl: String(c.pl || '').trim(),
        created_by: _userId   // tabela nie ma kolumny updated_by — jej wysyłanie blokowało każdy zapis (do v1.335)
      }))
      .filter(c => c.sentence_gap && c.answer && c.full_sentence && c.translation_pl)
      .slice(0, 20);
    // Najpierw nowe, potem kasowanie starych: nieudany zapis nie może zabrać zdań, które już były
    const { data: old, error: oldErr } = await supabase.from('word_contexts').select('id').eq('book_id', bookId).eq('word_pl', wordPl);
    if (oldErr) throw new Error(oldErr.message);
    let fresh = [];
    if (clean.length) {
      const { data, error: insErr } = await supabase.from('word_contexts').insert(clean).select('id');
      if (insErr) throw new Error(/row-level security|42501/i.test((insErr.code || '') + ' ' + insErr.message) ? 'Zdania możesz zmieniać tylko we własnych podręcznikach.' : insErr.message);
      fresh = (data || []).map(r => r.id);
    }
    if (old && old.length) {
      const { error: delErr } = await supabase.from('word_contexts').delete().in('id', old.map(r => r.id));
      if (delErr) {   // stare zostały — cofnij nowe, żeby zdania się nie zdublowały
        if (fresh.length) await supabase.from('word_contexts').delete().in('id', fresh);
        throw new Error(delErr.message);
      }
    }
    _contexts[bookId + '__' + wordPl] = clean.map((c, i) => ({ id: fresh[i] || null, ord:i, gap:c.sentence_gap, answer:c.answer, full:c.full_sentence, pl:c.translation_pl }));
    return _contexts[bookId + '__' + wordPl];
  }

  // ═══════════════════════════════════════════════════════════════
  //  FLUSH — wymuś zapis przed wylogowaniem (await!)
  // ═══════════════════════════════════════════════════════════════
  async function flush() {
    if (!_profile || !_userId) return;
    clearTimeout(_saveTimer); // anuluj oczekujący debounce
    // 📶 bez połączenia — zmiany zostają w dzienniku i kolejce (wyślą się po ponownym zalogowaniu)
    if (_offline || _offStarted) { _pjStore(); return; }
    const taken = _pjCopy();
    let r;
    try { r = await _withTimeout(supabase.from('profiles').upsert(_profilePayload(), { onConflict: 'id' }), 8000); }
    catch (e) { r = { error: e, status: _isNetErr(e) ? 0 : 400 }; }
    if (_isNetRes(r)) { _pjStore(); return; }
    if (r.error) { console.warn('[DB] Flush error:', r.error.message); return; }
    _pjSub(taken);
  }

  // ── Admin: Zarządzanie klasami ──────────────────────────────────

  // ═══════════════════════════════════════════════════════════════
  //  BOOK ACCESS REQUESTS — prośby ucznia o dostęp do podręcznika
  // ═══════════════════════════════════════════════════════════════

  async function requestBookAccess({ book_id, school_type, grade, student_name, message }) {
    if (!_userId) throw new Error('Musisz być zalogowany.');
    _demoGuard();
    if (!student_name || !student_name.trim()) {
      throw new Error('Podaj swoje imię i nazwisko — jest wymagane, aby administrator mógł Cię zidentyfikować.');
    }
    const payload = {
      user_id: _userId,
      book_id,
      school_type: school_type || null,
      grade: grade || null,
      student_name: student_name.trim(),
      message: message || null,
      status: 'pending'
    };
    const { data, error } = await supabase
      .from('book_access_requests')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function listMyBookAccessRequests() {
    if (!_userId) return [];
    const { data, error } = await supabase
      .from('book_access_requests')
      .select('id, book_id, school_type, grade, status, created_at, reviewed_at')
      .eq('user_id', _userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Tylko admin — nauczyciel nie widzi próśb (zmiana wobec poprzedniej wersji)
  async function listAllBookAccessRequests(status) {
    if (!_profile?.isAdmin) return [];
    let q = supabase
      .from('book_access_requests')
      .select('id, user_id, book_id, school_type, grade, student_name, message, status, created_at, reviewed_at');
    if (status) q = q.eq('status', status);
    q = q.order('created_at', { ascending: false });
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Akceptacja prośby o dostęp. Wykonuje się bezpośrednio z klienta
  // (zamiast RPC), żeby uniknąć problemów z wdrożeniem migracji SQL —
  // używamy polityk RLS „admin UPDATE" na book_access_requests i
  // admin INSERT na user_books. Weryfikujemy, że UPDATE faktycznie
  // zmienił wiersz (dzięki `.select()`), żeby ujawnić ciche błędy.
  async function approveBookAccessRequest(requestId) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może rozpatrywać prośby.');
    if (!requestId) throw new Error('Brak ID prośby.');

    // 1) Pobierz szczegóły prośby
    const { data: req, error: qErr } = await supabase
      .from('book_access_requests')
      .select('id, user_id, book_id, status')
      .eq('id', requestId)
      .maybeSingle();
    if (qErr) throw new Error('Nie udało się wczytać prośby: ' + qErr.message);
    if (!req) throw new Error('Prośba nie istnieje.');
    if (req.status !== 'pending') throw new Error('Prośba została już rozpatrzona (status: ' + req.status + ').');

    // 2) Nadaj dostęp do podręcznika. Jeśli już istnieje — ignoruj duplikat.
    const { error: ubErr } = await supabase
      .from('user_books')
      .insert({ user_id: req.user_id, book_id: req.book_id });
    if (ubErr && !/duplicate|unique|already/i.test(ubErr.message)) {
      throw new Error('Nie udało się nadać dostępu do podręcznika: ' + ubErr.message);
    }

    // 3) Zmień status prośby. Weryfikujemy, że UPDATE dotknął wiersza.
    const { data: updated, error: upErr } = await supabase
      .from('book_access_requests')
      .update({ status: 'approved', reviewed_by: _userId, reviewed_at: new Date().toISOString() })
      .eq('id', requestId)
      .select('id, status');
    if (upErr) throw new Error('Nie udało się zaktualizować statusu: ' + upErr.message);
    if (!updated || updated.length === 0) {
      throw new Error('UPDATE nie zmienił żadnego wiersza — sprawdź polityki RLS (polityka „bar: admin UPDATE").');
    }
    return updated[0];
  }

  async function rejectBookAccessRequest(requestId) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może rozpatrywać prośby.');
    const { error } = await supabase
      .from('book_access_requests')
      .update({ status: 'rejected', reviewed_by: _userId, reviewed_at: new Date().toISOString() })
      .eq('id', requestId);
    if (error) throw new Error(error.message);
  }

  async function countPendingBookAccessRequests() {
    if (!_profile?.isAdmin) return 0;
    const { count, error } = await supabase
      .from('book_access_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');
    if (error) return 0;
    return count || 0;
  }

  // ═══════════════════════════════════════════════════════════════
  // WORD ERROR REPORTS — zgłoszenia błędów w słówkach
  // ═══════════════════════════════════════════════════════════════
  async function createWordErrorReport({ bookId, unitKey, wordPl, wordTarget, description }) {
    if (!_userId) throw new Error('Musisz być zalogowany, aby zgłosić błąd.');
    _demoGuard();
    if (!description || !description.trim()) throw new Error('Brak opisu błędu.');
    const payload = {
      reporter_id: _userId,
      reporter_username: _profile?.username || null,
      book_id: bookId || null,
      unit_key: unitKey || null,
      word_pl: wordPl || null,
      word_target: wordTarget || null,
      description: description.trim()
    };
    const { data, error } = await supabase
      .from('word_error_reports')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function listWordErrorReports(status) {
    if (!_profile?.isAdmin) return [];
    let q = supabase
      .from('word_error_reports')
      .select('id, reporter_id, reporter_username, book_id, unit_key, word_pl, word_target, description, status, created_at, resolved_at');
    if (status) q = q.eq('status', status);
    q = q.order('created_at', { ascending: false });
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function resolveWordErrorReport(reportId) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może oznaczać zgłoszenia.');
    const { data, error } = await supabase
      .from('word_error_reports')
      .update({ status: 'resolved', resolved_by: _userId, resolved_at: new Date().toISOString() })
      .eq('id', reportId)
      .select('id, status');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień do aktualizacji (RLS).');
    return data[0];
  }

  async function deleteWordErrorReport(reportId) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może usuwać zgłoszenia.');
    const { error } = await supabase
      .from('word_error_reports')
      .delete()
      .eq('id', reportId);
    if (error) throw new Error(error.message);
  }

  async function countPendingWordErrorReports() {
    if (!_profile?.isAdmin) return 0;
    const { count, error } = await supabase
      .from('word_error_reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');
    if (error) return 0;
    return count || 0;
  }

  // ═══════════════════════════════════════════════════════════
  // PARENT / OPIEKUN — relacja parent_children + zarzadzanie dziecmi
  // ═══════════════════════════════════════════════════════════
  // Limity planu Free (Nauczyciel/Opiekun). Admin + Premium nie podlegają.
  const FREE_LIMITS = Object.freeze({
    MAX_CLASSES: 8,
    MAX_STUDENTS_PER_CLASS: 30,
    MAX_TEACHER_SETS: 10
  });
  function _isFreeCreator() {
    if (_profile?.isAdmin) return false;
    if (isPremium()) return false;
    return !!(_profile?.isTeacher || _profile?.isParent);
  }
  function getFreeLimits() { return FREE_LIMITS; }

  function isParent() { return _profile?.isParent === true; }

  // PROMOCJA: do 31 stycznia 2027 (wlacznie; przedluzona 17.11.2026 z 30.11.2026) wszyscy zalogowani uzytkownicy
  // maja Premium za darmo. Po tym terminie wraca normalna logika trialu (30 dni
  // dla nowych kont). Helper isPromoActive uzywany jest takze w UI do banera
  // promocyjnego oraz wylaczenia trial/expiry-bannerow w okresie promocji.
  const _PROMO_END = new Date('2027-02-01T00:00:00');
  function isPromoActive() {
    return Date.now() < _PROMO_END.getTime();
  }
  function getPromoEndDate() {
    return new Date(_PROMO_END);
  }

  function isPremium() {
    if (!_profile) return false;
    // Admin ma pelny dostep z racji roli — traktujemy jak permanentne premium
    if (_profile.isAdmin) return true;
    // Promocja: do 31.01.2027 wszyscy zalogowani sa Premium
    if (isPromoActive()) return true;
    if (_profile.plan !== 'premium') return false;
    // Bez daty wygasniecia = permanent premium (np. nadany recznie przez admina)
    if (!_profile.planExpiresAt) return true;
    return new Date(_profile.planExpiresAt) > new Date();
  }

  // Info o dacie wygasniecia planu: { daysLeft, expiresAt, isTrial } albo null
  function getPlanExpiryInfo() {
    if (!_profile) return null;
    // Admin nie ma wygasania — rola daje pelny dostep
    if (_profile.isAdmin) return null;
    // Promocja aktywna → ukrywamy istniejace banery trial/expiry. Promo banner
    // jest osobnym mechanizmem (maybeShowPromoBanner w app.html).
    if (isPromoActive()) return null;
    if (_profile.plan !== 'premium' || !_profile.planExpiresAt) return null;
    const now = new Date();
    const exp = new Date(_profile.planExpiresAt);
    const diffMs = exp.getTime() - now.getTime();
    const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    // Trial: trial_used_at jest ustawiony i plan_expires_at = trial_used_at + ~30 dni (+/- 1h)
    let isTrial = false;
    if (_profile.trialUsedAt) {
      const trialStart = new Date(_profile.trialUsedAt);
      const diffFromTrial = exp.getTime() - trialStart.getTime();
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      isTrial = Math.abs(diffFromTrial - sevenDaysMs) < 60 * 60 * 1000;
    }
    return { daysLeft, expiresAt: exp, isTrial };
  }

  function hasUsedTrial() { return _profile?.trialUsedAt != null; }

  // Aktywuje 30-dniowy trial (RPC). Zwraca nowa date wygasniecia lub null.
  async function activateTrialIfEligible() {
    if (!_userId || !_profile) return null;
    if (_profile.isAdmin) return null;       // admin ma pelny dostep z racji roli
    if (_profile.trialUsedAt) return null;   // juz wykorzystany
    if (_profile.plan === 'premium') return null;  // juz ma premium
    try {
      const { data, error } = await supabase.rpc('activate_trial');
      if (error) { console.warn('[activate_trial]', error.message); return null; }
      if (data) {
        _profile.plan = 'premium';
        _profile.planExpiresAt = data;
        _profile.trialUsedAt = new Date().toISOString();
      }
      return data;
    } catch (e) { console.warn('[activate_trial]', e.message); return null; }
  }

  // Client-side downgrade, jesli plan Premium wygasnal. Zwraca true jesli
  // zmodyfikowal profil.
  async function downgradePlanIfExpired() {
    if (!_userId || !_profile) return false;
    if (_profile.plan !== 'premium') return false;
    if (!_profile.planExpiresAt) return false;  // permanent
    const exp = new Date(_profile.planExpiresAt);
    if (exp > new Date()) return false;  // jeszcze aktywny
    // #116: decyduje czas serwera (zegar urządzenia może się spieszyć — nie zabieramy opłaconego Premium)
    {
      const r = await supabase.rpc('expire_my_plan');
      if (!r.error) {
        if (r.data === true) { _profile.plan = 'free'; _profile.planExpiresAt = null; return true; }
        try { await refreshMyPlan(); } catch (e) {}
        return false;
      }
      if (!_missing116(r.error)) { console.warn('[downgrade]', r.error.message); return false; }
    }
    const { error } = await supabase
      .from('profiles')
      .update({ plan: 'free', plan_expires_at: null })
      .eq('id', _userId);
    if (error) { console.warn('[downgrade]', error.message); return false; }
    _profile.plan = 'free';
    _profile.planExpiresAt = null;
    return true;
  }

  // Admin: przedluz plan Premium uzytkownikowi o X miesiecy (RPC).
  async function adminExtendPremium(userId, months) {
    const { data, error } = await supabase.rpc('admin_extend_premium', {
      p_user_id: userId, p_months: months
    });
    if (error) throw new Error(error.message);
    return data;
  }

  // Migracja #36: admin nadaje uzytkownikowi N dni Premium (domyslnie 30).
  // Uzywane np. gdy nauczycielowi/opiekunowi wygasl pierwotny 30-dniowy
  // trial — admin moze przedluzyc o kolejne 30 dni. RPC ustawia takze
  // trial_used_at = NOW() (semantycznie: nowy trial).
  async function adminGrantTrial(userId, days) {
    const d = (days == null) ? 30 : Math.max(1, Math.min(365, parseInt(days, 10) || 30));
    const { data, error } = await supabase.rpc('admin_grant_trial', {
      p_user_id: userId, p_days: d
    });
    if (error) throw new Error(error.message);
    return data;
  }

  // Admin/nauczyciel-twórca: ustaw flagę "ukryj bannery Premium" dla
  // konkretnego ucznia. RPC sprawdza uprawnienia (admin → wszyscy,
  // nauczyciel → tylko swoi created_by). Migracja #32.
  async function adminSetHideBanners(userId, value) {
    const { error } = await supabase.rpc('admin_set_hide_premium_banners', {
      p_user_id: userId, p_value: !!value
    });
    if (error) throw new Error(error.message);
    return true;
  }

  // ═══════════════════════════════════════════════════════════════
  //  LIVE GAMES — multiplayer Kahoot-like (migracja #33)
  // ═══════════════════════════════════════════════════════════════

  // Host (Premium): tworzy nową sesję, zwraca {id, pin}
  async function createLiveGame(bookId, unitKey, gameType, timeLimitSeconds) {
    const { data, error } = await supabase.rpc('create_live_game', {
      p_book_id: bookId, p_unit_key: unitKey, p_game_type: gameType || 'quiz'
    });
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Nie udało się utworzyć gry.');
    const id = data[0].id;
    const pin = data[0].pin;
    // Jeśli host wybrał limit czasu — zapisz go (RPC create_live_game obecnie nie
    // przyjmuje tego parametru, więc UPDATE po stworzeniu — UPDATE działa dla hosta).
    if (timeLimitSeconds && timeLimitSeconds > 0) {
      try {
        await supabase.from('live_games').update({ time_limit_seconds: timeLimitSeconds }).eq('id', id);
      } catch(e) { console.warn('[createLiveGame] time_limit_seconds update failed:', e); }
    }
    return { id, pin };
  }

  // Gracz (anon, używa client_token z joinLiveGame): wyślij aktualny wynik
  // do live_game_players. RLS zezwala tylko hostowi UPDATE — używamy RPC
  // SECURITY DEFINER który weryfikuje token gracza.
  async function updateLivePlayerScore(playerId, clientToken, score) {
    const { error } = await supabase.rpc('update_live_player_score', {
      p_player_id: playerId, p_token: clientToken, p_score: Math.max(0, parseInt(score, 10) || 0)
    });
    if (error) throw new Error(error.message);
  }

  // Gracz (też anon): dołącza po PIN-ie z nickname
  // Po fix-live-join-ambiguous.sql RETURNS TABLE używa prefiksu out_
  async function joinLiveGame(pin, nickname) {
    const { data, error } = await supabase.rpc('join_live_game', {
      p_pin: String(pin).trim(), p_nickname: String(nickname).trim()
    });
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Nie znaleziono gry.');
    const row = data[0];
    return {
      gameId:      row.out_game_id      || row.game_id,
      playerId:    row.out_player_id    || row.player_id,
      clientToken: row.out_client_token || row.client_token,
      bookId:      row.out_book_id      || row.book_id,
      unitKey:     row.out_unit_key     || row.unit_key,
      gameType:    row.out_game_type    || row.game_type
    };
  }

  // Pobierz pojedynczą grę
  async function getLiveGame(gameId) {
    const { data, error } = await supabase
      .from('live_games').select('*').eq('id', gameId).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }

  // Pobierz graczy dla gry
  async function getLiveGamePlayers(gameId) {
    const { data, error } = await supabase
      .from('live_game_players')
      .select('id, nickname, score, joined_at')
      .eq('game_id', gameId)
      .order('joined_at');
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Realtime subscription: zmiany gry (np. status waiting→playing)
  // callback(payload) gdzie payload.new = nowy wiersz
  function subscribeLiveGame(gameId, callback) {
    const ch = supabase.channel('live_game_' + gameId)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'live_games', filter: 'id=eq.' + gameId
      }, callback)
      .subscribe();
    return ch;
  }

  // Realtime subscription: zmiany w live_game_players (dołącza/odłącza)
  function subscribeLiveGamePlayers(gameId, callback) {
    const ch = supabase.channel('live_players_' + gameId)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'live_game_players', filter: 'game_id=eq.' + gameId
      }, callback)
      .subscribe();
    return ch;
  }

  // Odłącz subscription (best-effort)
  function unsubscribeLive(channel) {
    try { if (channel) supabase.removeChannel(channel); } catch(e) {}
  }

  // Host: zmień status gry (waiting → playing → finished)
  async function updateLiveGameStatus(gameId, status, extra) {
    const upd = { status, ...(extra || {}) };
    const { error } = await supabase
      .from('live_games').update(upd).eq('id', gameId);
    if (error) throw new Error(error.message);
  }

  // Host: usuń grę (skasuje też graczy i odpowiedzi przez ON DELETE CASCADE)
  async function deleteLiveGame(gameId) {
    const { error } = await supabase.from('live_games').delete().eq('id', gameId);
    if (error) throw new Error(error.message);
  }

  // Host: kick gracza
  async function kickLivePlayer(playerId) {
    const { error } = await supabase
      .from('live_game_players').delete().eq('id', playerId);
    if (error) throw new Error(error.message);
  }

  // ── FAZA 2: mechanika Quiz Live ─────────────────────────────

  // Gracz: zapisuje odpowiedź i punkty (UNIQUE constraint zapobiega
  // wielokrotnemu odpowiadaniu na to samo pytanie). Po INSERT host
  // przez polling/Realtime zobaczy nowego respondera.
  async function submitLiveAnswer(gameId, playerId, questionIndex, answer, isCorrect, responseTimeMs, pointsEarned) {
    const { error } = await supabase.from('live_game_answers').insert({
      game_id: gameId,
      player_id: playerId,
      question_index: questionIndex,
      answer: answer,
      is_correct: !!isCorrect,
      response_time_ms: responseTimeMs,
      points_earned: pointsEarned || 0
    });
    if (error) throw new Error(error.message);
    // Update score gracza (best-effort — agregacja po stronie klienta wystarczy)
    if (pointsEarned > 0) {
      try {
        const { data: cur } = await supabase
          .from('live_game_players').select('score').eq('id', playerId).maybeSingle();
        const newScore = (cur?.score || 0) + pointsEarned;
        await supabase.from('live_game_players')
          .update({ score: newScore }).eq('id', playerId);
      } catch(e) { /* RLS może blokować update — nie szkodzi, leaderboard agregujemy z answers */ }
    }
  }

  // Pobierz odpowiedzi dla konkretnego pytania (host monituje postęp)
  async function getLiveAnswersForQuestion(gameId, questionIndex) {
    const { data, error } = await supabase
      .from('live_game_answers')
      .select('player_id, answer, is_correct, points_earned, response_time_ms')
      .eq('game_id', gameId)
      .eq('question_index', questionIndex);
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Leaderboard: agregacja punktów per gracz (sortowanie malejące)
  async function getLiveLeaderboard(gameId) {
    const { data: ans, error } = await supabase
      .from('live_game_answers')
      .select('player_id, points_earned')
      .eq('game_id', gameId);
    if (error) throw new Error(error.message);
    const totals = {};
    (ans || []).forEach(a => {
      totals[a.player_id] = (totals[a.player_id] || 0) + (a.points_earned || 0);
    });
    const players = await getLiveGamePlayers(gameId);
    const ranked = players.map(p => ({
      id: p.id, nickname: p.nickname,
      score: totals[p.id] || 0,
      joinedAt: p.joined_at
    })).sort((a, b) => b.score - a.score);
    return ranked;
  }

  // Host: rozpocznij rundę — UPDATE z question_order + question_started_at
  async function startLiveGameRound(gameId, questionOrder, timePerQuestion) {
    const { error } = await supabase
      .from('live_games').update({
        status: 'playing',
        question_order: questionOrder,
        current_question: 0,
        question_started_at: new Date().toISOString(),
        time_per_question: timePerQuestion || 20
      }).eq('id', gameId);
    if (error) throw new Error(error.message);
  }

  // Host: następne pytanie
  async function nextLiveQuestion(gameId, nextIndex) {
    const { error } = await supabase
      .from('live_games').update({
        current_question: nextIndex,
        question_started_at: new Date().toISOString()
      }).eq('id', gameId);
    if (error) throw new Error(error.message);
  }

  // Host: zakończ grę
  async function finishLiveGame(gameId) {
    const { error } = await supabase
      .from('live_games').update({ status: 'finished' }).eq('id', gameId);
    if (error) throw new Error(error.message);
  }

  // Host: zagraj ponownie z tymi samymi graczami (migracja #65).
  // Ten sam PIN/QR; kasuje odpowiedzi, zeruje wyniki, wraca do lobby.
  // timeLimitSeconds: 0 = bez limitu, >0 = sekundy.
  async function liveGameRematch(gameId, gameType, timeLimitSeconds) {
    const { error } = await supabase.rpc('live_game_rematch', {
      p_game_id: gameId,
      p_game_type: gameType || null,
      p_time_limit: Math.max(0, parseInt(timeLimitSeconds, 10) || 0)
    });
    if (error) throw new Error(error.message);
  }

  // Pobierz dowolny profil po ID (uzywane przez opiekuna do widoku
  // postepu dziecka — RLS pozwala dzieki polityce prof_select_parent_child).
  async function fetchProfileById(userId) {
    if (!userId) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, daily_xp, plan, xp, level, streak, total_sessions, total_answers, correct_answers, last_study_date, plan_expires_at, is_admin, is_teacher')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.warn('[fetchProfileById]', error.message);
      return null;
    }
    return data || null;
  }

  // 👨‍👩‍👧 Panel opiekuna: ten tydzień dzieci (od poniedziałku) — [{ user_id, day, xp, minutes, words }]; null = brak danych
  async function childrenWeek(ids) {
    if (!_userId || !ids || !ids.length) return [];
    const m = new Date(); m.setDate(m.getDate() - 6);   // ostatnie 7 dni razem z dzisiejszym
    const from = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(m.getDate()).padStart(2, '0');
    const { data, error } = await supabase.from('daily_xp_log').select('user_id, day, xp, minutes, words').in('user_id', ids).gte('day', from);
    return error ? null : (data || []);
  }

  async function listMyChildren() {
    if (!_userId) return [];
    const { data: rels, error } = await supabase
      .from('parent_children')
      .select('id, child_id, created_at')
      .eq('parent_id', _userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    if (!rels || !rels.length) return [];
    const childIds = rels.map(r => r.child_id);
    const { data: profiles, error: pErr } = await supabase
      .from('profiles')
      .select('id, username, daily_xp, plan, xp, level, streak, total_sessions, total_answers, correct_answers, last_study_date, plan_expires_at, is_admin, is_teacher')
      .in('id', childIds);
    if (pErr) throw new Error(pErr.message);
    const byId = Object.fromEntries((profiles || []).map(p => [p.id, p]));
    return rels.map(r => ({
      relationId: r.id,
      childId: r.child_id,
      createdAt: r.created_at,
      profile: byId[r.child_id] || null
    }));
  }

  async function findUserByUsername(username) {
    const uname = (username || '').trim();
    if (!uname) return null;
    const { data, error } = await supabase.rpc('find_user_by_username', { p_username: uname });
    if (error) throw new Error(error.message);
    if (!data || !data.length) return null;
    return data[0];
  }

  // ── Kody połączenia opiekun ↔ dziecko (migracja #76) ──
  // Opiekun nie dodaje już dziecka po loginie — tylko jednorazowym kodem,
  // który generuje uczeń (dla siebie) albo jego nauczyciel / admin.
  function _pcMissing(error) {
    return !!error && /parent_code_|parent_add_child_by_code|my_parents|PGRST202|42883/i.test((error.code || '') + ' ' + (error.message || ''));
  }
  const _PC_MIGRATION = 'Uruchom migrację #76 (parent-link-codes.sql) w Supabase.';

  // childId null = kod dla siebie (uczeń). Zwraca { code, expiresAt }.
  async function parentCodeCreate(childId) {
    if (!_userId) throw new Error('Nie zalogowany.');
    const { data, error } = await supabase.rpc('parent_code_create', { p_child: childId || null });
    if (_pcMissing(error)) throw new Error(_PC_MIGRATION);
    if (error) throw new Error(error.message);
    const r = Array.isArray(data) ? data[0] : data;
    return r ? { code: r.code, expiresAt: r.expires_at } : null;
  }

  // Aktywny kod ucznia albo null. undefined = brak migracji (UI chowa sekcję).
  async function parentCodeGet(childId) {
    if (!_userId) return null;
    const { data, error } = await supabase.rpc('parent_code_get', { p_child: childId || null });
    if (_pcMissing(error)) return undefined;
    if (error) throw new Error(error.message);
    const r = Array.isArray(data) ? data[0] : data;
    return r ? { code: r.code, expiresAt: r.expires_at } : null;
  }

  async function parentCodeRevoke(childId) {
    const { data, error } = await supabase.rpc('parent_code_revoke', { p_child: childId || null });
    if (error) throw new Error(error.message);
    return data || 0;
  }

  // Opiekun wpisuje kod. Zwraca { childId, username }.
  async function addChildByCode(code) {
    if (!_userId) throw new Error('Nie zalogowany.');
    if (!_profile?.isParent) throw new Error('Tylko opiekun może dodawać dzieci.');
    const { data, error } = await supabase.rpc('parent_add_child_by_code', { p_code: String(code || '') });
    if (_pcMissing(error)) throw new Error(_PC_MIGRATION);
    if (error) throw new Error(error.message);
    if (data && data.ok) return { childId: data.child_id, username: data.username };
    const MSG = {
      BAD_CODE: 'Nieprawidłowy, wykorzystany lub wygasły kod. Poproś o nowy.',
      LIMIT: 'Za dużo błędnych prób. Spróbuj ponownie za godzinę.',
      ALREADY: 'To dziecko jest już na Twojej liście.',
      NOT_STUDENT: 'Tego konta nie można dodać jako podopiecznego.',
      NOT_PARENT: 'Tylko opiekun może dodawać dzieci.',
      AUTH: 'Nie zalogowany.'
    };
    throw new Error(MSG[data && data.error] || 'Nie udało się dodać dziecka.');
  }

  // Uczeń: lista opiekunów podpiętych do jego konta. null = brak migracji.
  async function loadMyParents() {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('my_parents');
    if (_pcMissing(error)) return null;
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function removeChild(relationId) {
    if (!_userId) throw new Error('Nie zalogowany.');
    const { error } = await supabase
      .from('parent_children')
      .delete()
      .eq('id', relationId)
      .eq('parent_id', _userId);
    if (error) throw new Error(error.message);
  }

  // Dla admina/nauczyciela: zwraca tablicę {parent_id, child_id} dla podanych dzieci.
  // Używane m.in. przy wydruku haseł klasy — żeby uwzględnić powiązane konta opiekunów.
  // Polityka RLS: admin/teacher widzą relacje uczniów których utworzyli (przez _is_admin/_is_teacher
  // helpery z migracji #20). Jeśli brak uprawnień, zwraca [].
  // ═══════════════════════════════════════════════════════════════
  //  MINI-DIALOGI AUDIO (Feature 4) — migracja #40
  // ═══════════════════════════════════════════════════════════════
  // Tworzy tylko admin / nauczyciel. Od #126 dialog nauczyciela widzą on i jego uczniowie, a „dla wszystkich”
  // (for_all) włącza administrator; for_all === undefined = brak migracji (dialogi widzi każdy, jak dawniej).
  let _hasDlgAll = null;
  const hasDialogScope = () => _hasDlgAll === true;
  async function loadDialogsForBook(bookId, unitKey) {
    if (!bookId) return [];
    try {
      const get = () => {
        let q = supabase
          .from('dialogs')
          .select('id, book_id, unit_key, title, speakers, lines, questions, is_premium, created_by, updated_at' + (_hasDlgAll === false ? '' : ', for_all'))
          .eq('book_id', bookId)
          .order('updated_at', { ascending: false });
        if (unitKey !== undefined && unitKey !== null) q = q.eq('unit_key', unitKey);
        return q;
      };
      let { data, error } = await get();
      if (error && _hasDlgAll !== false && /for_all/.test(error.message || '')) { _hasDlgAll = false; ({ data, error } = await get()); }
      if (error) { console.warn('[loadDialogsForBook]', error.message); return []; }
      if (_hasDlgAll === null) _hasDlgAll = true;
      if (_profile && _profile.isAdmin && data && data.some(d => d.created_by && d.created_by !== _userId)) { try { await _withAuthors(data); } catch(e) {} }
      return data || [];
    } catch(e) {
      console.warn('[loadDialogsForBook]', e.message || e);
      return [];
    }
  }

  async function saveDialog(payload) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Tylko admin/nauczyciel.');
    if (!payload || !payload.book_id || !payload.title) throw new Error('Brak wymaganych pól.');
    const row = {
      book_id:   payload.book_id,
      unit_key:  payload.unit_key || '',
      title:     payload.title,
      speakers:  payload.speakers || [],
      lines:     payload.lines || [],
      questions: payload.questions || [],
      is_premium: !!payload.is_premium
    };
    if (_hasDlgAll && _profile.isAdmin && typeof payload.for_all === 'boolean') row.for_all = payload.for_all;
    if (payload.id) {   // autora nie zmieniamy — administrator poprawiający cudzy dialog go nie przejmuje
      const { data, error } = await supabase.from('dialogs')
        .update(row).eq('id', payload.id).select();
      if (error) throw new Error(error.message);
      if (!data || !data.length) throw new Error('Ten dialog może zmienić tylko jego autor.');
      return data[0];
    } else {
      row.created_by = _userId;
      const { data, error } = await supabase.from('dialogs')
        .insert(row).select().single();
      if (error) throw new Error(error.message);
      return data;
    }
  }

  async function deleteDialog(dialogId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Tylko admin/nauczyciel.');
    if (!dialogId) throw new Error('Brak id dialogu.');
    const { data, error } = await supabase.from('dialogs').delete().eq('id', dialogId).select('id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Ten dialog może usunąć tylko jego autor.');
  }

  // ═══════════════════════════════════════════════════════════════
  //  STATYSTYKI ADMINA (Stats Dashboard)
  // ═══════════════════════════════════════════════════════════════
  // Agreguje dane dla panelu admina: liczba kont per rola (total +
  // aktywne ostatnie 30 dni), DAU/WAU/MAU z daily_xp_log, wzrost,
  // top podręczniki z user_books, liczba klas, teacher_sets, book_notes.
  // Wszystko w jednym wywołaniu (kilka równoległych queries). Tylko admin.
  async function loadAdminStats() {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    const now = new Date();
    const day7  = new Date(now.getTime() - 7  * 86400000).toISOString().slice(0, 10);
    const day30 = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
    const day7iso  = new Date(now.getTime() - 7  * 86400000).toISOString();
    const day30iso = new Date(now.getTime() - 30 * 86400000).toISOString();
    const today = now.toISOString().slice(0, 10);

    // Pomocnik do count
    const count = async (table, filters) => {
      let q = supabase.from(table).select('id', { count: 'exact', head: true });
      if (filters) filters.forEach(([col, op, val]) => { q = q[op](col, val); });
      const { count: c, error } = await q;
      if (error) { console.warn('[stats]', table, error.message); return 0; }
      return c || 0;
    };

    // Konta per rola — pobierzemy wszystkie profile (tylko niezbędne kolumny)
    const { data: profiles, error: pErr } = await supabase
      .from('profiles')
      .select('id, is_admin, is_teacher, is_parent, last_study_date, created_at, plan');
    if (pErr) throw new Error(pErr.message);
    const all = profiles || [];
    const thirtyMs = 30 * 86400000;
    const sevenMs = 7 * 86400000;
    const nowMs = now.getTime();

    function isActive(p, days) {
      if (!p.last_study_date) return false;
      const t = new Date(p.last_study_date).getTime();
      return !isNaN(t) && (nowMs - t) < days * 86400000;
    }
    function isAfter(p, days) {
      if (!p.created_at) return false;
      const t = new Date(p.created_at).getTime();
      return !isNaN(t) && (nowMs - t) < days * 86400000;
    }

    const students  = all.filter(p => !p.is_admin && !p.is_teacher && !p.is_parent);
    const teachers  = all.filter(p =>  p.is_teacher && !p.is_admin);
    const parents   = all.filter(p =>  p.is_parent  && !p.is_admin);
    const admins    = all.filter(p =>  p.is_admin);

    const accounts = {
      students:  { total: students.length, active30: students.filter(p => isActive(p, 30)).length, active7: students.filter(p => isActive(p, 7)).length, new30: students.filter(p => isAfter(p, 30)).length, new7: students.filter(p => isAfter(p, 7)).length },
      teachers:  { total: teachers.length, active30: teachers.filter(p => isActive(p, 30)).length, active7: teachers.filter(p => isActive(p, 7)).length, new30: teachers.filter(p => isAfter(p, 30)).length, new7: teachers.filter(p => isAfter(p, 7)).length },
      parents:   { total: parents.length,  active30: parents.filter(p => isActive(p, 30)).length,  active7: parents.filter(p => isActive(p, 7)).length,  new30: parents.filter(p => isAfter(p, 30)).length,  new7: parents.filter(p => isAfter(p, 7)).length },
      admins:    { total: admins.length },
      premiumStudents: students.filter(p => p.plan === 'premium').length
    };
    accounts.total = accounts.students.total + accounts.teachers.total + accounts.parents.total + accounts.admins.total;
    accounts.totalActive30 = accounts.students.active30 + accounts.teachers.active30 + accounts.parents.active30;

    // DAU/WAU/MAU z daily_xp_log
    let xp = [];
    try {
      const { data, error } = await sfAllRows(() => supabase
        .from('daily_xp_log')
        .select('user_id, day, xp, minutes')
        .gte('day', day30).order('user_id').order('day'));
      if (!error) xp = data || [];
    } catch(e) { console.warn('[stats xp]', e); }

    const dauUsers   = new Set(xp.filter(r => r.day === today).map(r => r.user_id));
    const wauUsers   = new Set(xp.filter(r => r.day >= day7).map(r => r.user_id));
    const mauUsers   = new Set(xp.map(r => r.user_id));
    const totalXp30  = xp.reduce((s, r) => s + (r.xp || 0), 0);
    const totalMin30 = xp.reduce((s, r) => s + (r.minutes || 0), 0);

    // Top podręczniki z user_books
    let topBooks = [];
    try {
      const { data, error } = await sfAllRows(() => supabase
        .from('user_books')
        .select('book_id').order('user_id').order('book_id'));
      if (!error && data) {
        const map = {};
        data.forEach(r => { map[r.book_id] = (map[r.book_id] || 0) + 1; });
        topBooks = Object.entries(map).sort((a,b) => b[1] - a[1]).slice(0, 10).map(([id, c]) => ({ book_id: id, count: c }));
      }
    } catch(e) { console.warn('[stats books]', e); }

    // Klasy
    let classCount = 0, classMembersTotal = 0;
    try {
      const { count: c1 } = await supabase.from('classes').select('id', { count: 'exact', head: true });
      classCount = c1 || 0;
      const { count: c2 } = await supabase.from('class_members').select('id', { count: 'exact', head: true });
      classMembersTotal = c2 || 0;
    } catch(e) { console.warn('[stats classes]', e); }

    // Teacher sets, book notes, dialogs, word_audio
    const [teacherSetsCount, bookNotesCount, dialogsCount, wordAudioCount, conversationsCount, contactMessagesCount] = await Promise.all([
      count('teacher_sets'),
      count('book_notes'),
      count('dialogs').catch(() => 0),
      count('word_audio').catch(() => 0),
      count('conversations').catch(() => 0),
      count('public_contact_messages').catch(() => 0)
    ]);

    // Liczba unit_progress (oszacowanie ile sesji łącznie)
    const unitProgressCount = await count('unit_progress').catch(() => 0);

    return {
      generatedAt: now.toISOString(),
      accounts,
      activity: {
        dau: dauUsers.size,
        wau: wauUsers.size,
        mau: mauUsers.size,
        totalXp30,
        totalMin30,
        stickiness: mauUsers.size > 0 ? Math.round((dauUsers.size / mauUsers.size) * 100) : 0
      },
      content: {
        topBooks,
        classes: classCount,
        classMembers: classMembersTotal,
        avgClassSize: classCount > 0 ? Math.round((classMembersTotal / classCount) * 10) / 10 : 0,
        teacherSets: teacherSetsCount,
        bookNotes: bookNotesCount,
        dialogs: dialogsCount,
        customAudio: wordAudioCount,
        conversations: conversationsCount,
        contactMessages: contactMessagesCount,
        totalUnitProgress: unitProgressCount
      }
    };
  }

  // Ranking klasowy (Feature 3): agreguje daily_xp_log dla wszystkich
  // czlonkow klasy w ostatnich N dniach. Zwraca posortowana liste:
  // [{ user_id, username, totalXp, totalMinutes, daysActive, met_challenge }]
  // Wymaga uprawnien admin/nauczyciel (RLS pilnuje). Domyslnie 7 dni.
  // weeklyChallengeXp: progi (default 100 XP/tydzien) — uzywane do flagi met_challenge.
  async function loadClassLeaderboard(classId, days, weeklyChallengeXp) {
    if (!classId) return [];
    if (!_profile?.isAdmin && !_profile?.isTeacher) return [];
    const d = Math.max(1, Math.min(90, days || 7));
    const threshold = weeklyChallengeXp || 100;
    try {
      // 1) Pobierz czlonkow klasy
      const { data: members, error: mErr } = await supabase
        .from('class_members')
        .select('user_id')
        .eq('class_id', classId);
      if (mErr) throw new Error(mErr.message);
      const userIds = (members || []).map(m => m.user_id);
      if (!userIds.length) return [];

      // 2) Pobierz profile (username, plan, is_admin/teacher zeby moc filtrowac)
      const { data: profiles, error: pErr } = await supabase
        .from('profiles')
        .select('id, username, is_admin, is_teacher')
        .in('id', userIds);
      if (pErr) throw new Error(pErr.message);
      const profileMap = {};
      (profiles || []).forEach(p => { profileMap[p.id] = p; });

      // 3) Pobierz daily_xp_log z ostatnich N dni dla tych userow
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - d);
      const fromStr = fromDate.toISOString().slice(0, 10);
      let xpRes = await sfAllRows(() => supabase
        .from('daily_xp_log')
        .select('user_id, day, xp, minutes')
        .in('user_id', userIds)
        .gte('day', fromStr).order('user_id').order('day'));
      if (xpRes.error) {
        // fallback dla starego schematu bez minutes
        xpRes = await supabase
          .from('daily_xp_log')
          .select('user_id, day, xp')
          .in('user_id', userIds)
          .gte('day', fromStr);
        if (xpRes.error) throw new Error(xpRes.error.message);
      }
      const xpData = xpRes.data || [];

      // 4) Agreguj per uczen
      const aggMap = {};
      userIds.forEach(uid => {
        const p = profileMap[uid];
        if (!p) return;
        // Pomijamy adminow/nauczycieli z rankingu uczniow
        if (p.is_admin || p.is_teacher) return;
        aggMap[uid] = { user_id: uid, username: p.username, totalXp: 0, totalMinutes: 0, daysActive: 0, met_challenge: false };
      });
      xpData.forEach(row => {
        const e = aggMap[row.user_id];
        if (!e) return;
        e.totalXp += row.xp || 0;
        e.totalMinutes += row.minutes || 0;
        if (row.xp > 0) e.daysActive++;
      });

      // 5) Met challenge (>= threshold)
      Object.values(aggMap).forEach(e => { e.met_challenge = e.totalXp >= threshold; });

      // 6) Sortuj malejaco po totalXp
      return Object.values(aggMap).sort((a, b) => b.totalXp - a.totalXp);
    } catch(e) {
      console.warn('[loadClassLeaderboard]', e.message || e);
      return [];
    }
  }

  // ═══════════════════════════════════════════════════════════════
  //  WAVE 2 — rekordy do rankingow + slowa dzienne
  // ═══════════════════════════════════════════════════════════════
  // Rekord najdluzszej serii poprawnych odpowiedzi pod rzad.
  function recordBestCombo(combo) {
    if (!_profile || !combo) return;
    if (combo > (_profile.bestCorrectStreak || 0)) {
      _profile.bestCorrectStreak = combo;
      _pj.bc = Math.max(_pj.bc, combo);   // 📶 dziennik zmian (_pjRebase)
      _save();
    }
  }
  // ── Wirtualny pupil na serwerze (migracja #70) ──
  // undefined = profil jeszcze się nie załadował; {available:false} = brak migracji.
  function getPetServer() {
    if (!_profile || !_userId) return undefined;
    return { available: _hasPet, data: _petServer };
  }
  let _petSaveTimer = null;
  function savePetServer(obj) {
    if (!_hasPet || !_userId || !obj) return;
    // 🔒 konto demo (#112): imię pupila widzą koledzy — nie wysyłamy go
    if (isDemoAccount() && obj.pet && typeof obj.pet === 'object' && 'name' in obj.pet) {
      const pet = Object.assign({}, obj.pet); delete pet.name;
      obj = Object.assign({}, obj, { pet });
    }
    _petServer = obj;
    clearTimeout(_petSaveTimer);
    _petSaveTimer = setTimeout(() => {
      supabase.from('profiles').update({ pet: _petServer }).eq('id', _userId).then(({ error }) => {
        if (error) console.warn('[DB] Błąd zapisu pupila:', error.message);
      });
    }, 800);
  }

  // ── 🛡️ Strażnik XP (migracja #93) ──
  // Zgłoszenie z aplikacji: seria za szybkich odpowiedzi 🐢 (app.html wysyła najwyżej raz na 10 min).
  function reportFastAnswers(bursts, blocked, info) {
    if (!_userId) return;
    try {
      supabase.rpc('report_fast_answers', { p_bursts: Math.max(0, bursts | 0), p_blocked: Math.max(0, blocked | 0), p_info: info || null })
        .then(() => {}, () => {});
    } catch(e) {}
  }
  // null = brak migracji #93 (UI chowa funkcję); inne błędy — wyjątek z komunikatem z bazy.
  const _missing93 = e => /PGRST202|42883|42P01|Could not find the function|does not exist/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  async function xpGuardList(userId, days) {
    const { data, error } = await supabase.rpc('xp_guard_list', { p_user: userId || null, p_days: days || 30 });
    if (error) { if (_missing93(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  async function xpAdjustHistory(userId) {
    const { data, error } = await supabase.rpc('xp_adjust_history', { p_user: userId });
    if (error) { if (_missing93(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  // ── 🛡️ Uczciwa nauka (migracja #94) ──
  // Zgłoszenie z aplikacji: 'junk' (próby „na chybił-trafił”) / 'paste' (próby wklejenia) /
  // 'self_easy' (#95: „Łatwe” w Fiszkach, a potem w Wpisz nie wie; bez #95 — odrzucone po cichu).
  function reportLearningFlags(kind, count, info) {
    if (!_userId) return;
    try {
      supabase.rpc('report_learning_flags', { p_kind: String(kind || ''), p_count: Math.max(0, count | 0), p_info: info || null })
        .then(() => {}, () => {});
    } catch(e) {}
  }
  // Liczba nowych alertów (nauczyciel — swoi uczniowie, admin — wszyscy). null = brak migracji #94.
  async function learningFlagsNewCount() {
    const { data, error } = await supabase.rpc('xp_flags_new_count');
    if (error) { if (_missing93(error)) return null; throw new Error(error.message); }
    return Number(data) || 0;
  }
  // „Przeczytane teraz” → poprzedni znacznik (ISO) albo null (pierwszy raz / brak migracji).
  async function markLearningFlagsSeen() {
    try {
      const { data, error } = await supabase.rpc('mark_xp_flags_seen');
      if (error) return null;
      return data || null;
    } catch(e) { return null; }
  }
  // Podsumowanie klasy (uczniowie z alertami w ostatnich `days` dniach). null = brak migracji #94.
  // ── 📜 Przebieg nauki ucznia (migracja #96) ──
  // Paczka zdarzeń (tablica, ≤ 300) → liczba zapisanych; null = brak migracji #96; false = błąd (ponów później).
  async function logStudyActions(events) {
    if (!_userId || !Array.isArray(events) || !events.length) return 0;
    try {
      const { data, error } = await supabase.rpc('log_study_actions', { p_events: events });
      if (error) { if (_missing93(error)) return null; console.warn('[logStudyActions]', error.message); return false; }
      return Number(data) || 0;
    } catch(e) { return false; }
  }
  // Dni z zapisami [{day, events, batches}] (nauczyciel ucznia / opiekun / admin / sam uczeń); null = brak #96.
  async function studentActionDays(userId, days) {
    const { data, error } = await supabase.rpc('student_action_days', { p_user: userId, p_days: days || 30 });
    if (error) { if (_missing93(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  // Paczki zdarzeń z jednego dnia [{created_at, events}] po kolei; null = brak #96.
  async function studentActionLog(userId, day) {
    const { data, error } = await supabase.rpc('student_action_log', { p_user: userId, p_day: day });
    if (error) { if (_missing93(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  async function classLearningFlags(classId, days) {
    const { data, error } = await supabase.rpc('class_learning_flags', { p_class: classId, p_days: days || 7 });
    if (error) { if (_missing93(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  // ✏️ Ustaw statystyki ucznia (#97): o = { xp, combo, total, correct, day } — null / brak = bez zmian.
  async function adminSetStats(userId, reason, o) {
    o = o || {};
    const n = v => (v === null || v === undefined || v === '') ? null : Math.max(0, Math.round(+v || 0));
    const { data, error } = await supabase.rpc('admin_set_stats', {
      p_user: userId, p_reason: String(reason || ''), p_xp: n(o.xp), p_combo: n(o.combo),
      p_total: n(o.total), p_correct: n(o.correct), p_day: o.day || null
    });
    if (error) {
      if (_missing93(error)) throw new Error('Brak migracji #97 (stats-correction-and-junk.sql) w Supabase.');
      throw new Error(error.message);
    }
    return Array.isArray(data) ? data[0] : data;
  }
  // 🧹 −5 XP za wpisywanie byle czego (#97, po ostrzeżeniu): {applied, today, new_xp}; null = brak migracji.
  async function penalizeJunkXp() {
    if (!_userId) return null;
    try {
      const { data, error } = await supabase.rpc('penalize_junk_xp');
      if (error) { if (_missing93(error)) return null; console.warn('[penalizeJunkXp]', error.message); return null; }
      const r = Array.isArray(data) ? data[0] : data;
      if (r && r.applied > 0 && _profile) {
        _profile.xp = Math.max(0, r.new_xp | 0);
        _profile.level = Math.floor(_profile.xp / 60) + 1;
        if (_xpSyncFn) { try { _xpSyncFn(_profile.xp, _profile.level); } catch(e) {} }
      }
      return r || null;
    } catch(e) { return null; }
  }
  async function adminAdjustXp(userId, delta, reason, day, setCombo) {
    const { data, error } = await supabase.rpc('admin_adjust_xp', {
      p_user: userId, p_delta: delta | 0, p_reason: String(reason || ''),
      p_day: day || null, p_set_combo: (setCombo === null || setCombo === undefined || setCombo === '') ? null : Math.max(0, setCombo | 0)
    });
    if (error) {
      if (_missing93(error)) throw new Error('Brak migracji #93 (xp-anticheat.sql) w Supabase.');
      throw new Error(error.message);
    }
    return Array.isArray(data) ? data[0] : data;
  }

  // ── 🔔 Powiadomienia push (migracja #91 + Edge Function „push-reminders”) ──
  // false = brak migracji #91, null = inny błąd (np. sieć) — aplikacja zostaje wtedy
  // przy lokalnych przypomnieniach (timer w otwartej karcie).
  const _missing91 = e => /push_subscribe|push_update|push_unsubscribe|PGRST202|42883|42P01/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  async function _pushRpc(fn, args) {
    if (!_userId) return null;
    try {
      const { data, error } = await supabase.rpc(fn, args);
      if (error) {
        if (_missing91(error)) return false;
        console.warn('[DB] ' + fn + ':', error.message);
        return null;
      }
      return data;
    } catch (e) { return null; }
  }
  // Zapis subskrypcji tej przeglądarki (endpoint przechodzi na bieżące konto) → {ok, server}.
  // server = Edge Function działa (uruchomiła się w ostatnich 3 h).
  async function pushSubscribe({ endpoint, p256dh, auth, hour, tz, ua }) {
    return _pushRpc('push_subscribe', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth,
      p_hour: Math.round(hour) || 17, p_tz: tz || null, p_ua: ua ? String(ua).slice(0, 200) : null });
  }
  // Tani zapis prognozy (godzina, słówka do powtórki dziś / w kolejnych dniach, pupil) → {found, server}.
  async function pushUpdate({ endpoint, hour, due, ahead, on, pet, tz }) {
    return _pushRpc('push_update', { p_endpoint: endpoint, p_hour: Math.round(hour) || null,
      p_due_count: Math.max(0, Math.round(due) || 0), p_pet: pet || null,
      p_due_ahead: Array.isArray(ahead) ? ahead.slice(0, 7).map(n => Math.max(0, Math.round(n) || 0)) : null,
      p_due_on: on || null, p_tz: tz || null });
  }
  async function pushUnsubscribe(endpoint) {
    if (!endpoint) return null;
    return _pushRpc('push_unsubscribe', { p_endpoint: endpoint });
  }
  // Próbne powiadomienie na własne urządzenia (Edge Function, tryb „test”). Rzuca Error z polskim komunikatem.
  async function pushTest() {
    if (!_userId) throw new Error('Zaloguj się.');
    const { data, error } = await supabase.functions.invoke('push-reminders', { body: { action: 'test' } });
    if (error) {
      let msg = error.message || 'Nie udało się wysłać próbnego powiadomienia.';
      try {
        const body = error.context && typeof error.context.json === 'function' ? await error.context.json() : null;
        if (body && body.message) msg = body.message;
      } catch (e) { /* zostaje ogólny komunikat */ }
      if (/Failed to send|FunctionsFetchError|not found|404/i.test(msg)) msg = 'Powiadomienia push nie są jeszcze włączone na serwerze (Edge Function „push-reminders”).';
      throw new Error(msg);
    }
    if (data && data.error) throw new Error(data.message || data.error);
    return data || {};
  }

  // ── AI (Supabase Edge Function „ai”, migracja #73) ──
  // Klucz OpenAI jest wyłącznie w sekretach funkcji. Rzuca Error z polskim komunikatem.
  // ✅ Zaliczenie rozdziałów na 100% (#99, nauczyciel ucznia / admin):
  // rows = [{ book, unit, states, known, total }] → liczba zapisanych rozdziałów.
  async function teacherCompleteUnits(userId, rows) {
    const { data, error } = await supabase.rpc('teacher_complete_units', { p_user: userId, p_rows: rows });
    if (error) {
      if (/PGRST202|Could not find the function/i.test(((error.code) || '') + ' ' + (error.message || ''))) throw new Error('Brak migracji #99 (teacher-complete-units.sql) w Supabase.');
      throw new Error(error.message);
    }
    return Number(data) || 0;
  }
  // ↩️ Nauczyciel ucznia / admin przywraca słówka z „🙈 Ignoruj” (#108):
  // rows = [{ book, unit, items: [{ k, w, pl }] }] → liczba przywróconych słówek.
  async function teacherUnignoreWords(userId, rows) {
    const { data, error } = await supabase.rpc('teacher_unignore_words', { p_user: userId, p_rows: rows });
    if (error) {
      if (/PGRST202|Could not find the function/i.test(((error.code) || '') + ' ' + (error.message || ''))) throw new Error('Brak migracji #108 (teacher-unignore-words.sql) w Supabase.');
      throw new Error(error.message);
    }
    return Number(data) || 0;
  }
  // 🔑 Odzyskiwanie hasła e-mailem (#98) — Edge Function „account”.
  // Akcje: get / set {email} / resend / remove (zalogowany), verify {token} / forgot {login|email} /
  // reset {token, password} (bez logowania — index.html). Błąd: Error z polem code (np. 'rate', 'token').
  async function accountCall(action, payload) {
    const { data, error } = await supabase.functions.invoke('account', { body: Object.assign({ action }, payload || {}) });
    if (error) {
      let msg = error.message || 'Błąd serwera.', code = '';
      try {
        const body = error.context && typeof error.context.json === 'function' ? await error.context.json() : null;
        if (body && body.message) msg = body.message;
        if (body && body.error) code = body.error;
      } catch (e) { /* zostaje ogólny komunikat */ }
      if (/Failed to send|FunctionsFetchError|not found|404/i.test(msg)) { msg = 'Odzyskiwanie hasła e-mailem nie jest jeszcze włączone (Edge Function „account”). Napisz do administratora.'; code = code || 'missing'; }
      throw Object.assign(new Error(msg), { code });
    }
    if (data && data.error) throw Object.assign(new Error(data.message || data.error), { code: data.error });
    return data || {};
  }
  async function aiCall(action, payload) {
    if (!_userId) throw new Error('Zaloguj się, żeby korzystać z AI.');
    const { data, error } = await supabase.functions.invoke('ai', { body: Object.assign({ action }, payload || {}) });
    if (error) {
      let msg = error.message || 'Błąd AI.';
      try {
        const body = error.context && typeof error.context.json === 'function' ? await error.context.json() : null;
        if (body && body.message) msg = body.message;
      } catch (e) { /* zostaje ogólny komunikat */ }
      if (/Failed to send|FunctionsFetchError|not found|404/i.test(msg)) msg = 'Funkcja AI nie jest jeszcze wdrożona w Supabase (Edge Function „ai”).';
      if (/Nieznana akcja/.test(msg)) msg = 'Zaktualizuj funkcję AI w Supabase — wklej nową wersję pliku supabase/functions/ai/index.ts.';
      throw new Error(msg);
    }
    if (data && data.error) throw new Error(data.message || data.error);
    return data || {};
  }
  // ── 💳 Płatności za Premium (#116, Edge Function „payments”, Stripe — BLIK i karta) ──
  // Model „wpłata za okres” (bez automatycznego obciążania). Kwotę liczy baza, Premium dolicza baza
  // po potwierdzeniu płatności przez Stripe. Błąd: Error z polem code ('closed', 'test', 'missing', …).
  async function payCall(action, payload) {
    const { data, error } = await supabase.functions.invoke('payments', { body: Object.assign({ action }, payload || {}) });
    if (error) {
      let msg = error.message || 'Błąd serwera.', code = '';
      try {
        const body = error.context && typeof error.context.json === 'function' ? await error.context.json() : null;
        if (body && body.message) msg = body.message;
        if (body && body.error) code = body.error;
      } catch (e) { /* zostaje ogólny komunikat */ }
      if (/Failed to send|FunctionsFetchError|not found|404/i.test(msg)) { msg = 'Płatności nie są jeszcze uruchomione.'; code = code || 'missing'; }
      throw Object.assign(new Error(msg), { code });
    }
    if (data && data.error) throw Object.assign(new Error(data.message || data.error), { code: data.error });
    return data || {};
  }
  const _missing116 = e => /pay_plans|pay_settings|pay_link|redeem_premium_code|pay_my_orders|my_premium_history|pay_admin_|premium_codes|expire_my_plan|PGRST20[025]|42P01|42883/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  function _payErr(e) {
    const m = ((e && e.message) || '') + ' ' + ((e && e.hint) || '');
    if (/DEMO_ACCOUNT/.test(m)) return DEMO_MSG;
    if (/TOO_MANY/.test(m)) return 'Za dużo prób — spróbuj za godzinę.';
    if (/PERMANENT/.test(m)) return 'Masz już Premium bez limitu czasu — nie musisz nic płacić.';
    if (/NOT_ALLOWED/.test(m)) return 'Tylko administrator.';
    if (/AUTH/.test(m)) return 'Zaloguj się ponownie.';
    if (/BAD_MONTHS|BAD_QTY|BAD_PLAN|BAD_DATE/.test(m)) return 'Nieprawidłowe dane.';
    return (e && e.message) || 'Błąd serwera.';
  }
  // Cennik i stan sprzedaży: { ready, test, open, openFrom, plans:[{code, months, price_gr, label}], missing? }.
  // Bez Edge Function → cennik z bazy (ready:false); bez migracji #116 → missing:'migration'.
  let _payCfg = null, _payCfgAt = 0;
  async function payConfig(force) {
    if (!force && _payCfg && Date.now() - _payCfgAt < 5 * 60e3) return _payCfg;
    let cfg;
    try { cfg = await payCall('config'); }
    catch (e) {
      try {
        const [a, b] = await Promise.all([
          supabase.from('pay_plans').select('code, months, price_gr, label, sort').eq('active', true).order('sort'),
          supabase.from('pay_settings').select('open_from').eq('id', 1).maybeSingle()
        ]);
        if (a.error) throw a.error;
        const openFrom = (b.data && b.data.open_from) || '2027-02-01T00:00:00+01:00';
        cfg = { ready: false, test: false, plans: a.data || [], openFrom, open: Date.now() >= Date.parse(openFrom), missing: 'function' };
      } catch (e2) {
        cfg = { ready: false, test: false, plans: [], openFrom: '2027-02-01T00:00:00+01:00', open: false, missing: 'migration' };
      }
    }
    _payCfg = cfg; _payCfgAt = Date.now();
    return cfg;
  }
  // Rozpoczęcie płatności → { url } (strona Stripe). opts: { kind, plan, targets?, qty?, consent }
  async function payCheckout(opts) {
    if (!_userId) throw new Error('Zaloguj się ponownie.');
    _demoGuard();
    return payCall('checkout', opts || {});
  }
  // Link dla rodzica (uczeń): { token, expires_at, url } albo null (brak migracji).
  async function payLinkCreate() {
    if (!_userId) throw new Error('Zaloguj się ponownie.');
    _demoGuard();
    const { data, error } = await supabase.rpc('pay_link_create');
    if (error) { if (_missing116(error)) return null; throw new Error(_payErr(error)); }
    const d = data || {};
    return Object.assign({}, d, { url: location.origin + '/platnosc.html?l=' + d.token });
  }
  // Kod podarunkowy → { months, until } (profil od razu z nowym planem).
  async function redeemPremiumCode(code) {
    if (!_userId) throw new Error('Zaloguj się ponownie.');
    _demoGuard();
    const { data, error } = await supabase.rpc('redeem_premium_code', { p_code: String(code || '') });
    if (error) { if (_missing116(error)) throw new Error('Kody podarunkowe nie są jeszcze włączone.'); throw new Error(_payErr(error)); }
    const d = data || {};
    if (d.error === 'BAD_CODE') throw new Error('Nie ma takiego kodu — sprawdź, czy dobrze go przepisałeś.');
    if (d.error === 'USED') throw new Error('Ten kod został już wykorzystany.');
    if (d.error === 'USED_BY_YOU') throw new Error('Ten kod już aktywowałeś na swoim koncie.');
    if (_profile && d.until) { _profile.plan = 'premium'; _profile.planExpiresAt = d.until; }
    return d;
  }
  async function payMyOrders() {
    if (!_userId) return null;
    const { data, error } = await supabase.rpc('pay_my_orders');
    if (error) { if (_missing116(error)) return null; throw new Error(_payErr(error)); }
    return Array.isArray(data) ? data : [];
  }
  async function myPremiumHistory() {
    if (!_userId) return null;
    const { data, error } = await supabase.rpc('my_premium_history');
    if (error) { if (_missing116(error)) return null; throw new Error(_payErr(error)); }
    return Array.isArray(data) ? data : [];
  }
  // Odświeżenie planu z bazy (po powrocie z płatności / wpisaniu kodu na innym urządzeniu).
  async function refreshMyPlan() {
    if (!_userId || !_profile) return null;
    const { data, error } = await supabase.from('profiles').select('plan, plan_expires_at').eq('id', _userId).maybeSingle();
    if (error || !data) return null;
    _profile.plan = data.plan; _profile.planExpiresAt = data.plan_expires_at || null;
    return { plan: data.plan, planExpiresAt: data.plan_expires_at || null };
  }
  const getPlanExpiresAt = () => (_profile && _profile.planExpiresAt) || null;
  // Premium „na stałe” (admin, plan teacher, Premium bez daty końca) — za takie konto się nie płaci.
  const _payPermanent = (p) => !!(p && (p.is_admin || p.plan === 'teacher' || (p.plan === 'premium' && !p.plan_expires_at)));
  function isPlanPermanent() {
    return !!_profile && (_profile.isAdmin || _profile.plan === 'teacher' || (_profile.plan === 'premium' && !_profile.planExpiresAt));
  }
  // Nauczyciel: uczniowie do opłacenia — jego klasy z uczniami + „Bez klasy” (konta, które sam utworzył).
  // [{ id, name, students:[{ id, username, nickname, plan, planExpiresAt, permanent }] }]
  async function payMyStudents() {
    if (!_userId) return [];
    const classes = await loadClasses();
    const ids = new Set();
    classes.forEach(c => (c.class_members || []).forEach(m => ids.add(m.user_id)));
    const own = await supabase.from('profiles').select('id').eq('created_by', _userId).limit(2000);
    (own.data || []).forEach(p => ids.add(p.id));
    ids.delete(_userId);
    const list = [...ids], profs = {};
    for (let i = 0; i < list.length; i += 200) {
      const { data, error } = await supabase.from('profiles')
        .select('id, username, nickname, plan, plan_expires_at, is_admin, is_teacher, is_parent').in('id', list.slice(i, i + 200));
      if (error) throw new Error(error.message);
      (data || []).forEach(p => { profs[p.id] = p; });
    }
    const isStudent = p => p && !p.is_admin && !p.is_teacher && !p.is_parent;
    const map = p => ({ id: p.id, username: p.username, nickname: p.nickname || '', plan: p.plan,
      planExpiresAt: p.plan_expires_at || null, permanent: _payPermanent(p) });
    const byName = (a, b) => String(a.username).localeCompare(String(b.username), 'pl');
    const used = new Set();
    const out = classes.map(c => ({ id: c.id, name: c.name,
      students: (c.class_members || []).map(m => profs[m.user_id]).filter(isStudent).map(p => { used.add(p.id); return map(p); }).sort(byName) }))
      .filter(c => c.students.length);
    const rest = Object.values(profs).filter(p => isStudent(p) && !used.has(p.id)).map(map).sort(byName);
    if (rest.length) out.push({ id: null, name: 'Bez klasy', students: rest });
    return out;
  }
  // Admin
  async function _payAdminRpc(fn, args) {
    const { data, error } = await supabase.rpc(fn, args || {});
    if (error) { if (_missing116(error)) return null; throw new Error(_payErr(error)); }
    return data;
  }
  const payAdminOrders = (from, to, limit) => _payAdminRpc('pay_admin_orders', { p_from: from || null, p_to: to || null, p_limit: limit || 200 });
  const payAdminSetPlan = (code, priceGr, active) => _payAdminRpc('pay_admin_set_plan', { p_code: code, p_price_gr: priceGr == null ? null : Math.round(priceGr), p_active: active == null ? null : !!active }).then(r => { _payCfg = null; return r; });
  const payAdminSetOpenFrom = (iso) => _payAdminRpc('pay_admin_set_open_from', { p_open_from: iso }).then(r => { _payCfg = null; return r; });
  const payAdminCreateCodes = (months, n, note) => _payAdminRpc('pay_admin_create_codes', { p_months: months, p_n: n, p_note: note || null });
  const payAdminCodes = (limit) => _payAdminRpc('pay_admin_codes', { p_limit: limit || 100 });

  // ── Panel kosztów AI (migracja #79, admin). null = brak migracji ──
  const _missing79 = e => /ai_usage_daily|ai_usage_top|ai_limits|ai_settings|tokens_in|PGRST20[02]|42P01|42703|42883/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  async function aiCostStats(days = 30) {
    const [d, t] = await Promise.all([
      supabase.rpc('ai_usage_daily', { p_days: days }),
      supabase.rpc('ai_usage_top', { p_days: days, p_limit: 15 }),
    ]);
    const err = d.error || t.error;
    if (err) { if (_missing79(err)) return null; throw new Error(err.message); }
    return { daily: d.data || [], top: t.data || [] };
  }
  async function loadAiConfig() {
    const [l, s] = await Promise.all([
      supabase.from('ai_limits').select('action, role, max'),
      supabase.from('ai_settings').select('key, value'),
    ]);
    const err = l.error || s.error;
    if (err) { if (_missing79(err)) return null; throw new Error(err.message); }
    const settings = Object.fromEntries((s.data || []).map(r => [r.key, r.value]));
    return { limits: l.data || [], settings };
  }
  async function saveAiLimit(action, role, max) {
    const { data, error } = await supabase.from('ai_limits')
      .upsert({ action, role, max: Math.max(0, Math.min(100000, Math.round(+max || 0))), updated_by: _userId, updated_at: new Date().toISOString() }, { onConflict: 'action,role' }).select();
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień administratora.');
  }
  async function saveAiSetting(key, value) {
    const { data, error } = await supabase.from('ai_settings')
      .upsert({ key, value, updated_by: _userId, updated_at: new Date().toISOString() }, { onConflict: 'key' }).select();
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień administratora.');
  }
  // ── Zapis rozmów z AI (migracja #80, admin, 7 dni). null = brak migracji ──
  const _missing80 = e => /ai_chat_logs|ai_chat_flagged_count|PGRST20[02]|42P01|42883/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  // filter: all | flagged | off_topic | polish | attention (migracja #82); bez #82 — stara wersja (tylko all / flagged).
  async function loadAiChatLogs(filter = 'all', search = '', days = null, userId = null) {
    const { data, error } = await supabase.rpc('ai_chat_logs_list', { p_filter: filter || 'all', p_search: search || null, p_limit: 3000, p_days: days || null, p_user: userId || null });
    if (!error) return data || [];
    const old = await supabase.rpc('ai_chat_logs_list', { p_only_flagged: filter === 'flagged' || filter === 'attention', p_search: search || null, p_limit: 1000 });
    if (old.error) { if (_missing80(old.error)) return null; throw new Error(old.error.message); }
    return (old.data || []).map(x => Object.assign({ _old: true }, x));
  }
  async function markAiChatLogsReviewed(ids) {
    if (!ids || !ids.length) return 0;
    const { data, error } = await supabase.from('ai_chat_logs').update({ reviewed: true }).in('id', ids).select('id');
    if (error) throw new Error(/reviewed/.test(error.message) ? 'Uruchom migrację ai-diary.sql (#82) w Supabase.' : error.message);
    return (data || []).length;
  }
  // Pamiętnik użytkownika (migracja #82): kind = chat | sentence | null, before = starsze niż (ISO). null = brak migracji.
  async function loadMyAiDiary(kind = null, before = null, limit = 300) {
    const { data, error } = await supabase.rpc('my_ai_diary', { p_kind: kind, p_before: before, p_limit: limit });
    if (error) { if (/my_ai_diary|PGRST20[02]|42883/i.test((error.code || '') + ' ' + error.message)) return null; throw new Error(error.message); }
    return data || [];
  }
  async function deleteAiChatLogs(ids) {
    if (!ids || !ids.length) return 0;
    const { data, error } = await supabase.from('ai_chat_logs').delete().in('id', ids).select('id');
    if (error) throw new Error(error.message);
    return (data || []).length;
  }
  async function aiChatFlaggedCount() {
    const { data, error } = await supabase.rpc('ai_chat_flagged_count');
    if (error) return 0;
    return Number(data) || 0;
  }
  // Wypowiedzi pupila edytowane przez admina (pet_phrases, #81): { kategoria: [[en, pl], …] }.
  // null = brak migracji (zostają zwroty domyślne z app.html).
  async function loadPetPhrases() {
    const { data, error } = await supabase.from('pet_phrases').select('cat, items, updated_at');
    if (error) { if (/pet_phrases|PGRST205|42P01/i.test((error.code || '') + ' ' + error.message)) return null; throw new Error(error.message); }
    const out = {};
    (data || []).forEach(r => { if (Array.isArray(r.items) && r.items.length) out[r.cat] = r.items; });
    return out;
  }
  async function savePetPhrases(cat, items) {
    if (!isAdmin()) throw new Error('Tylko administrator może zmieniać wypowiedzi pupila.');
    const { data, error } = await supabase.from('pet_phrases').upsert({ cat, items }, { onConflict: 'cat' }).select('cat');
    if (error) { if (/pet_phrases|PGRST205|42P01/i.test((error.code || '') + ' ' + error.message)) throw new Error('Uruchom migrację pet-phrases.sql (#81) w Supabase.'); throw new Error(error.message); }
    if (!data || !data.length) throw new Error('Baza nie zapisała zmian (brak uprawnień).');
    return true;
  }
  async function deletePetPhrases(cat) {
    const { error } = await supabase.from('pet_phrases').delete().eq('cat', cat);
    if (error) throw new Error(error.message);
    return true;
  }
  // Zestawy zadań gramatycznych (grammar_sets) — null = brak migracji #73.
  async function loadGrammarSets(bookId, unitKeys) {
    // '*' — po migracji #78 dochodzą status / shared / share_status / review_note
    let q = supabase.from('grammar_sets').select('*')
      .eq('book_id', bookId).order('created_at', { ascending: true });
    if (Array.isArray(unitKeys)) q = q.in('unit_key', unitKeys); else if (unitKeys) q = q.eq('unit_key', unitKeys);
    const { data, error } = await q;
    if (error) { if (/grammar_sets|PGRST205|42P01/i.test((error.code || '') + ' ' + error.message)) return null; throw new Error(error.message); }
    return data || [];
  }
  async function saveGrammarSet({ id, bookId, unitKey, topic, items, source, copiedFrom }) {
    const row = { topic: String(topic || '').slice(0, 120), items, updated_at: new Date().toISOString() };
    if (copiedFrom) row.copied_from = copiedFrom;
    if (id) {
      const { data, error } = await supabase.from('grammar_sets').update(row).eq('id', id).select();
      if (error) throw new Error(error.message);
      if (!data || !data.length) throw new Error('Brak uprawnień do edycji tego zestawu.');
      return data[0];
    }
    const { data, error } = await supabase.from('grammar_sets')
      .insert(Object.assign(row, { book_id: bookId, unit_key: unitKey, source: source || 'ai', created_by: _userId })).select().single();
    if (error) throw new Error(/grammar_sets|PGRST205|42P01/i.test(error.message) ? 'Uruchom migrację #73 (ai-features.sql) w Supabase.' : error.message);
    return data;
  }
  async function deleteGrammarSet(id) {
    const { data, error } = await supabase.from('grammar_sets').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień do usunięcia tego zestawu.');
  }

  // ✏️ Moje podręczniki ucznia (migracja #109, tabela my_books): id 'my_…' = klucz w BOOKS
  // i w unit_progress, data = { name, icon, color, language, lang, units: [{ k, n, i, w: [{ t, p, s, sp }] }], next }.
  // myBooksLoad: null = brak migracji (aplikacja chowa funkcję). Błędy zapisu: MISSING_109, LIMIT_BOOKS, TOO_BIG.
  const _missing109 = e => /my_books|PGRST20[25]|42P01/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  async function myBooksLoad() {
    if (!_userId) return [];
    const { data, error } = await supabase.from('my_books').select('id, data, updated_at')
      .eq('owner_id', _userId).order('created_at', { ascending: true });
    if (error) { if (_missing109(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  async function myBookSave(id, bookData) {
    if (!_userId) throw new Error('Zaloguj się, aby zapisać podręcznik.');
    const { data, error } = await supabase.from('my_books')
      .upsert({ id, owner_id: _userId, data: bookData }, { onConflict: 'id' }).select('id, updated_at');
    if (error) {
      if (_missing109(error)) throw new Error('MISSING_109');
      if (/LIMIT_BOOKS/.test(error.message)) throw new Error('LIMIT_BOOKS');
      if (/my_books_size/.test(error.message)) throw new Error('TOO_BIG');
      throw new Error(error.message);
    }
    if (!data || !data.length) throw new Error('Brak uprawnień do zapisu tego podręcznika.');
    return data[0];
  }
  async function myBookDelete(id) {
    const { data, error } = await supabase.from('my_books').delete().eq('id', id).select('id');
    if (error) { if (_missing109(error)) throw new Error('MISSING_109'); throw new Error(error.message); }
    return !!(data && data.length);
  }

  // 📌 Moje listy słówek (migracja #120, tabela word_lists) — widzi je tylko właściciel.
  // wordListsLoad: null = brak migracji (listy zostają na urządzeniu). Błędy zapisu: MISSING_120, LIMIT_LISTS.
  const _missing120 = e => /PGRST20[25]|42P01|relation .*word_lists.* does not exist|find the table/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  async function wordListsLoad() {
    if (!_userId) return [];
    const { data, error } = await supabase.from('word_lists').select('id, book_id, unit_key, name, words, created_at')
      .eq('owner_id', _userId).order('created_at', { ascending: true });
    if (error) { if (_missing120(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  async function wordListSave(id, l) {
    if (!_userId) throw new Error('Zaloguj się, aby zapisać listę.');
    _demoGuard();
    const { data, error } = await supabase.from('word_lists')
      .upsert({ id, owner_id: _userId, book_id: l.book, unit_key: l.unit, name: l.name, words: l.words }, { onConflict: 'id' }).select('id');
    if (error) {
      if (_missing120(error)) throw new Error('MISSING_120');
      if (/LIMIT_LISTS/.test(error.message)) throw new Error('LIMIT_LISTS');
      throw new Error(error.message);
    }
    if (!data || !data.length) throw new Error('Brak uprawnień do zapisu tej listy.');
    return true;
  }
  async function wordListDelete(id) {
    const { error } = await supabase.from('word_lists').delete().eq('id', id).select('id');
    if (error) { if (_missing120(error)) throw new Error('MISSING_120'); throw new Error(error.message); }
    return true;
  }

  // ── Czytanki, kontrola treści i bank zadań (migracja #78) ──
  const _NEED78 = 'Uruchom migrację #78 (content-review-bank.sql) w Supabase.';
  const _missing78 = e => /reading_sets|share_status|shared|content_review_counts|PGRST20[02]|42P01|42703|42883/i.test(((e && e.code) || '') + ' ' + ((e && e.message) || ''));
  const CONTENT_TABLES = { grammar: 'grammar_sets', reading: 'reading_sets' };
  // null = brak migracji #78
  async function loadReadingSets(bookId, unitKeys) {
    let q = supabase.from('reading_sets').select('*').eq('book_id', bookId).order('created_at', { ascending: true });
    if (Array.isArray(unitKeys)) q = q.in('unit_key', unitKeys); else if (unitKeys) q = q.eq('unit_key', unitKeys);
    const { data, error } = await q;
    if (error) { if (_missing78(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  async function saveReadingSet({ id, bookId, unitKey, title, level, body, bodyPl, words, questions, source, copiedFrom }) {
    const row = { title: String(title || '').slice(0, 120), level: level || null, body: String(body || '').slice(0, 4000),
      body_pl: bodyPl ? String(bodyPl).slice(0, 5000) : null, words: words || [], questions: questions || [] };
    if (copiedFrom) row.copied_from = copiedFrom;
    if (id) {
      const { data, error } = await supabase.from('reading_sets').update(row).eq('id', id).select();
      if (error) throw new Error(error.message);
      if (!data || !data.length) throw new Error('Brak uprawnień do edycji tej czytanki.');
      return data[0];
    }
    const { data, error } = await supabase.from('reading_sets')
      .insert(Object.assign(row, { book_id: bookId, unit_key: unitKey, source: source || 'ai', created_by: _userId })).select().single();
    if (error) throw new Error(_missing78(error) ? _NEED78 : error.message);
    return data;
  }
  async function deleteReadingSet(id) {
    const { data, error } = await supabase.from('reading_sets').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień do usunięcia tej czytanki.');
  }
  // Udostępnij / wycofaj z banku zadań (kind: 'grammar' | 'reading'). Zwraca share_status.
  async function setContentShared(kind, id, shared) {
    const { data, error } = await supabase.from(CONTENT_TABLES[kind]).update({ shared: !!shared }).eq('id', id).select('shared, share_status');
    if (error) throw new Error(_missing78(error) ? _NEED78 : error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień.');
    return data[0].share_status;
  }
  async function _withAuthors(rows) {
    const ids = [...new Set(rows.map(r => r.created_by).filter(Boolean))];
    if (!ids.length) return rows;
    const { data } = await supabase.from('profiles').select('id, username').in('id', ids);
    const by = Object.fromEntries((data || []).map(p => [p.id, p.username]));
    rows.forEach(r => { r.author = by[r.created_by] || '—'; });
    return rows;
  }
  // Admin: wszystko, co czeka na decyzję (status pending albo share_status pending). null = brak migracji.
  async function loadReviewQueue() {
    const out = [];
    for (const [kind, table] of Object.entries(CONTENT_TABLES)) {
      const { data, error } = await supabase.from(table).select('*').or('status.eq.pending,share_status.eq.pending').order('created_at', { ascending: true });
      if (error) { if (_missing78(error)) return null; throw new Error(error.message); }
      (data || []).forEach(r => out.push(Object.assign(r, { kind })));
    }
    return _withAuthors(out);
  }
  // Admin: decyzja — fields: { status?, share_status?, review_note? }
  async function reviewContent(kind, id, fields) {
    const { data, error } = await supabase.from(CONTENT_TABLES[kind]).update(fields).eq('id', id).select('id, status, share_status');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień administratora.');
    return data[0];
  }
  async function contentReviewCounts() {
    const { data, error } = await supabase.rpc('content_review_counts');
    if (error) return null;
    const r = (data && data[0]) || {};
    return { grammar: r.grammar_pending || 0, reading: r.reading_pending || 0, bank: r.bank_pending || 0 };
  }
  // Bank zadań: zatwierdzone udostępnione zestawy i czytanki (nauczyciel/admin). null = brak migracji.
  async function loadTaskBank() {
    const out = [];
    for (const [kind, table] of Object.entries(CONTENT_TABLES)) {
      const { data, error } = await supabase.from(table).select('*').eq('share_status', 'approved').order('created_at', { ascending: false }).limit(300);
      if (error) { if (_missing78(error)) return null; throw new Error(error.message); }
      (data || []).forEach(r => out.push(Object.assign(r, { kind })));
    }
    return _withAuthors(out);
  }

  // ── Pupile kolegów i odwiedziny (migracja #71) ── null = brak migracji
  function _petSocialMissing(error) {
    return !!error && /class_pets|pet_react|pet_reactions|PGRST202|42883|Could not find the function/i.test((error.code || '') + ' ' + (error.message || ''));
  }
  async function loadClassPets() {
    if (!_userId) return {};
    const { data, error } = await supabase.rpc('class_pets');
    if (_petSocialMissing(error)) return null;
    if (error) throw new Error(error.message);
    const map = {};
    (data || []).forEach(r => { map[r.user_id] = { name: r.display_name, pet: r.pet || {}, reactions: r.reactions || 0 }; });
    return map;
  }
  async function petReact(toUserId, kind) {
    const { data, error } = await supabase.rpc('pet_react', { p_to: toUserId, p_kind: kind });
    if (error) {
      if (/LIMIT/.test(error.message)) throw new Error('Dziś wysłano już 10 reakcji temu pupilowi — wróć jutro! 🌙');
      if (/NOT_IN_CLASS/.test(error.message)) throw new Error('Możesz odwiedzać tylko pupile kolegów z klasy i znajomych.');
      throw new Error(error.message);
    }
    return data || 0;
  }
  async function petReactSentToday(toUserId) {
    const { data, error } = await supabase.rpc('pet_react_sent_today', { p_to: toUserId });
    if (error) return 0;
    return data || 0;
  }
  async function loadPetInbox(sinceIso) {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('pet_reactions_inbox', { p_since: sinceIso || null });
    if (_petSocialMissing(error)) return null;
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Zapisz aktualna liczbe slow opanowanych BARDZO DOBRZE (interval > 7 dni) —
  // do rankingu klasowego wg przyswojonych slow (migracja #54). Klient liczy
  // to z lokalnych word_states i wola tutaj. Zapis tylko gdy kolumna istnieje
  // i wartosc sie zmienila (przez debounce _save).
  function updateWellLearned(n) {
    if (!_profile || !_hasWellLearned) return;
    n = Math.max(0, Math.round(n || 0));
    if (n === (_profile.wellLearnedWords || 0)) return;
    _profile.wellLearnedWords = n;
    _pj.wl = n;   // 📶 dziennik zmian (_pjRebase)
    _save();
  }
  // Loguj N opanowanych slow do dzisiejszego dnia (daily_xp_log.words).
  // Fire-and-forget; gdy RPC nie istnieje (brak migracji) — cicho ignoruj.
  function logDailyWords(n) {
    if (!_userId || !n || n <= 0) return;
    try {
      supabase.rpc('log_daily_words', { p_delta: n }).then(() => {}).catch(() => {});
    } catch(e) {}
  }

  // ═══════════════════════════════════════════════════════════════
  //  RANKINGI KLASOWE — 5 kategorii (Wave 2, #10)
  // ═══════════════════════════════════════════════════════════════
  // Zwraca [{ user_id, username, xpToday, xpWeek, xpMonth, longestStreak,
  //          bestCombo }] dla uczniow klasy (admin/nauczyciel only — RLS).
  async function loadClassRankings(classId) {
    if (!classId) return [];
    if (!_profile?.isAdmin && !_profile?.isTeacher) return [];
    try {
      const { data: members, error: mErr } = await supabase
        .from('class_members').select('user_id').eq('class_id', classId);
      if (mErr) throw new Error(mErr.message);
      const ids = (members || []).map(m => m.user_id);
      if (!ids.length) return [];

      // Profile + statystyki (longest_streak, best_correct_streak gdy istnieje;
      // ksywka, poziom, XP i przyswojone słówka — dla rankingu klas nauczyciela bez #92)
      let pRes = await supabase.from('profiles')
        .select('id, username, nickname, is_admin, is_teacher, longest_streak, best_correct_streak, level, xp, well_learned_words').in('id', ids);
      if (pRes.error) pRes = await supabase.from('profiles')
        .select('id, username, is_admin, is_teacher, longest_streak, best_correct_streak').in('id', ids);
      if (pRes.error) {
        pRes = await supabase.from('profiles')
          .select('id, username, is_admin, is_teacher, longest_streak').in('id', ids);
        if (pRes.error) throw new Error(pRes.error.message);
      }
      const agg = {};
      (pRes.data || []).forEach(p => {
        if (p.is_admin || p.is_teacher) return;
        agg[p.id] = {
          user_id: p.id, username: p.username,
          xpToday: 0, xpWeek: 0, xpMonth: 0,
          longestStreak: p.longest_streak || 0,
          bestCombo: p.best_correct_streak || 0,
          nickname: p.nickname || null,
          level: p.level == null ? null : p.level,
          xpTotal: p.xp == null ? null : p.xp,
          wellLearned: p.well_learned_words || 0
        };
      });

      // daily_xp_log z ostatnich 31 dni (dziś i 30 wcześniejszych — jak my_class_rankings)
      const from = new Date(); from.setDate(from.getDate() - 30);
      const fromStr = from.toISOString().slice(0, 10);
      const todayStr = new Date().toISOString().slice(0, 10);
      const week = new Date(); week.setDate(week.getDate() - 6);
      const weekStr = week.toISOString().slice(0, 10);
      const { data: xp } = await sfAllRows(() => supabase
        .from('daily_xp_log').select('user_id, day, xp').in('user_id', ids).gte('day', fromStr).order('user_id').order('day'));
      (xp || []).forEach(r => {
        const e = agg[r.user_id]; if (!e) return;
        const v = r.xp || 0;
        e.xpMonth += v;
        if (r.day >= weekStr) e.xpWeek += v;
        if (r.day === todayStr) e.xpToday += v;
      });
      return Object.values(agg);
    } catch(e) {
      console.warn('[loadClassRankings]', e.message || e);
      return [];
    }
  }

  // Ranking widoczny dla UCZNIA (jego klasa) — RPC SECURITY DEFINER.
  // Zwraca [{ class_id, class_name, user_id, username, xp_today, xp_week,
  //          xp_month, longest_streak, best_combo }]. Wymaga student-class-ranking.sql.
  async function loadMyClassRankings() {
    if (!_userId) return [];
    const [cls, fr] = await Promise.all([
      supabase.rpc('my_class_rankings'),
      supabase.rpc('friends_rankings')           // #85 — ranking „👫 Znajomi”
    ]);
    let rows = [];
    if (cls.error) console.warn('[loadMyClassRankings]', cls.error.message); else rows = cls.data || [];
    if (!fr.error && fr.data && fr.data.length) rows = rows.concat(fr.data.map(r => Object.assign({ _friends: true }, r)));
    return rows;
  }

  // Ranking klas dla NAUCZYCIELA / ADMINA (migracja #92 staff-class-rankings.sql).
  // Nauczyciel — tylko własne klasy, admin — wszystkie. null = brak migracji
  // (app.html bierze wtedy loadClasses + loadClassRankings, bez „Wszystkich klas”).
  const _staffRankMissing = e => !!e && /PGRST202|42883|Could not find the function|function .* does not exist/i.test(((e.code) || '') + ' ' + ((e.message) || ''));
  const _staffRankErr = e => /NOT_ALLOWED/.test((e && e.message) || '') ? 'Ranking klas jest dostępny tylko dla nauczyciela (jego klasy) i administratora.' : ((e && e.message) || 'Błąd');
  // [{ class_id, class_name, owner_name, is_mine, students }]
  async function loadStaffRankClasses() {
    if (!_userId || (!_profile?.isAdmin && !_profile?.isTeacher)) return [];
    const { data, error } = await supabase.rpc('staff_rank_classes');
    if (_staffRankMissing(error)) return null;
    if (error) throw new Error(_staffRankErr(error));
    return data || [];
  }
  // classId = jedna klasa (wszyscy uczniowie); null = „🌐 Wszystkie klasy” (top 20
  // w każdej kategorii). Wiersze jak w my_class_rankings + avatar_url, class_names.
  async function loadStaffClassRankings(classId) {
    if (!_userId || (!_profile?.isAdmin && !_profile?.isTeacher)) return [];
    const { data, error } = await supabase.rpc('staff_class_rankings', { p_class: classId || null, p_top: 20 });
    if (_staffRankMissing(error)) return null;
    if (error) throw new Error(_staffRankErr(error));
    return data || [];
  }

  // ═══════════════════════════════════════════════════════════════
  //  ZNAJOMI (migracja #85 friends-and-rivalry.sql) — tylko konta uczniów.
  //  Z wyszukiwarki: osoby z klas widocznych w rankingu; spoza nich — kodem
  //  znajomego przekazanym osobiście. Zaproszenie trzeba przyjąć, bez wiadomości.
  // ═══════════════════════════════════════════════════════════════
  const _FR_ERR = {
    AUTH: 'Musisz być zalogowany.',
    NOT_STUDENT: 'Znajomych mogą dodawać tylko konta uczniów.',
    BAD_TARGET: 'Tej osoby nie można zaprosić.',
    NOT_IN_POOL: 'Z wyszukiwarki zaprosisz tylko osobę z klas, które widzisz w rankingu. Kogoś spoza nich zaproś kodem znajomego.',
    BAD_CODE: 'Nie ma takiego kodu — sprawdź, czy dobrze go przepisałeś/przepisałaś.',
    SELF: 'To Twój własny kod 🙂 Wpisz kod kolegi lub koleżanki.',
    LIMIT_CODE: 'Za dużo błędnych kodów — spróbuj za godzinę.',
    LIMIT: 'Wysłano już dziś 20 zaproszeń — spróbuj jutro.',
    TOO_MANY: 'Masz już 200 znajomych — to maksimum.',
    DECLINED: 'Ta osoba odrzuciła zaproszenie. Możesz zaprosić ją ponownie za kilka dni.',
    NOT_FOUND: 'Tego zaproszenia już nie ma.'
  };
  function _frMissing(error) { return !!(error && /function|does not exist|schema cache|friend_/i.test(error.message || '')); }
  function _frResult(data) {
    const r = data || {};
    if (r.ok === false) throw new Error(_FR_ERR[r.error] || ('Błąd: ' + r.error));
    return r;
  }
  // null = brak migracji #85
  async function friendCodeGet() {
    if (!_userId) return null;
    const { data, error } = await supabase.rpc('friend_code_get');
    if (_frMissing(error)) return undefined;
    if (error) throw new Error(error.message);
    return data || null;
  }
  async function friendCodeNew() {
    const { data, error } = await supabase.rpc('friend_code_new');
    if (error) throw new Error(error.message);
    return data || null;
  }
  async function friendInvite(userId) {
    const { data, error } = await supabase.rpc('friend_invite', { p_user: userId });
    if (error) throw new Error(error.message);
    return _frResult(data);
  }
  async function friendInviteByCode(code) {
    const { data, error } = await supabase.rpc('friend_invite_by_code', { p_code: code || '' });
    if (error) throw new Error(error.message);
    return _frResult(data);
  }
  async function friendRespond(fromUserId, accept) {
    const { data, error } = await supabase.rpc('friend_respond', { p_from: fromUserId, p_accept: !!accept });
    if (error) throw new Error(error.message);
    return _frResult(data);
  }
  async function friendRemove(userId) {
    const { error } = await supabase.rpc('friend_remove', { p_user: userId });
    if (error) throw new Error(error.message);
  }
  async function loadMyFriends() {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('my_friends');
    if (_frMissing(error)) return null;
    if (error) throw new Error(error.message);
    return data || [];
  }
  async function friendSearch(query) {
    const { data, error } = await supabase.rpc('friend_search', { p_query: query || '' });
    if (error) throw new Error(error.message);
    return data || [];
  }
  async function friendPendingCount() {
    if (!_userId) return 0;
    const { data, error } = await supabase.rpc('friend_pending_count');
    if (error) return 0;
    return Number(data) || 0;
  }

  // ═══════════════════════════════════════════════════════════════
  //  KSYWKI + RYWALIZACJA ONLINE 1 NA 1 (migracja #61 student-duels.sql)
  // ═══════════════════════════════════════════════════════════════
  function getMyNickname() { return (_profile && _profile.nickname) || null; }
  // Ustawia własną ksywkę (pusta = usuń). Walidacja i filtr słów w bazie.
  async function setMyNickname(nick) {
    if (!_userId) throw new Error('Musisz być zalogowany.');
    _demoGuard();
    const { data, error } = await supabase.rpc('set_my_nickname', { p_nickname: nick || '' });
    if (error) throw new Error(_niceRpcError(error));
    if (_profile) _profile.nickname = data || null;
    return data || null;
  }
  // Admin / nauczyciel usuwa (np. obraźliwą) ksywkę ucznia.
  async function clearUserNickname(userId) {
    const { error } = await supabase.rpc('clear_user_nickname', { p_user: userId });
    if (error) throw new Error(_niceRpcError(error));
    if (userId === _userId && _profile) _profile.nickname = null;
  }
  // Ksywki członków klasy (moderacja w widoku klasy). Mapa user_id → nickname.
  async function loadClassNicknames(classId) {
    if (!classId) return {};
    const { data, error } = await supabase.rpc('class_member_nicknames', { p_class: classId });
    if (error) { console.warn('[loadClassNicknames]', error.message); return {}; }
    const map = {}; (data || []).forEach(r => { map[r.user_id] = r.nickname; });
    return map;
  }
  async function duelSearchPlayers(query) {
    const { data, error } = await supabase.rpc('duel_search_players', { p_query: query || '' });
    if (error) throw new Error(_niceRpcError(error));
    return data || [];
  }
  async function duelCreate(guestId, bookId, unitKey, title, questions) {
    const { data, error } = await supabase.rpc('duel_create', {
      p_guest: guestId, p_book: bookId, p_unit: unitKey || null, p_title: title || '', p_questions: questions
    });
    if (error) throw new Error(_niceRpcError(error));
    return data;
  }
  async function duelMyInvites() {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('duel_my_invites');
    if (error) return [];   // brak migracji / offline — cicho
    return data || [];
  }
  async function duelGet(id) {
    const { data, error } = await supabase.rpc('duel_get', { p_id: id });
    if (error) throw new Error(_niceRpcError(error));
    return (data && data[0]) || null;
  }
  async function duelRespond(id, accept) {
    const { error } = await supabase.rpc('duel_respond', { p_id: id, p_accept: !!accept });
    if (error) throw new Error(_niceRpcError(error));
  }
  async function duelCancel(id) {
    const { error } = await supabase.rpc('duel_cancel', { p_id: id });
    if (error) console.warn('[duelCancel]', error.message);
  }
  async function duelAnswer(id, index, correct, ms) {
    const { error } = await supabase.rpc('duel_answer', { p_id: id, p_index: index, p_correct: !!correct, p_ms: Math.round(ms || 0) });
    if (error) throw new Error(_niceRpcError(error));
  }

  // ═══════════════════════════════════════════════════════════════
  //  WIADOMOŚCI NAUCZYCIELA + ZAPROSZENIA NA ŻYWO (migracja #87
  //  teacher-messages-and-live-invites.sql)
  //  Dostarczanie: Realtime postgres_changes (INSERT z filtrem na
  //  zalogowanego) + zapasowe live_inbox() przy starcie / powrocie do karty /
  //  co 60 s. Bez migracji: duel_state → null (aplikacja używa duel_get).
  // ═══════════════════════════════════════════════════════════════
  let _liveMissing = false;
  function _liveIsMissing(error) {
    return !!error && /function .* does not exist|Could not find the function|schema cache/i.test(error.message || '');
  }
  function _liveErr(error) {
    if (_liveIsMissing(error)) return 'Funkcja wymaga migracji #87 (teacher-messages-and-live-invites.sql) w Supabase.';
    return (error && error.message) || 'Błąd';
  }
  // 💾 Dni od ostatniej pełnej kopii zapasowej (#124, wpis robi backup-supabase.js). null = nie wiadomo.
  // Baza pytana raz na godzinę — wynik trzymany w pamięci karty.
  let _bkAge = null;
  async function getBackupAge() {
    if (!_profile?.isAdmin) return null;
    if (_bkAge && Date.now() - _bkAge.t < 36e5) return _bkAge.d;
    const { data, error } = await supabase.from('app_status').select('updated_at').eq('key', 'backup').maybeSingle();
    const d = error || !data ? null : Math.floor((Date.now() - Date.parse(data.updated_at)) / 864e5);
    _bkAge = { t: Date.now(), d };
    return d;
  }
  async function teacherMessageSend(toUserId, body) {
    if (!_userId) throw new Error('Musisz być zalogowany.');
    const { data, error } = await supabase.rpc('teacher_message_send', { p_to: toUserId, p_body: String(body || '') });
    if (error) throw new Error(_liveErr(error));
    return data;
  }
  // Nauczyciel: ostatnie wiadomości do ucznia ze statusem. null = brak migracji.
  async function teacherMessagesSent(toUserId, limit) {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('teacher_messages_sent', { p_to: toUserId || null, p_limit: limit || 10 });
    if (error) { if (_liveIsMissing(error)) return null; throw new Error(error.message); }
    return data || [];
  }
  // Uczeń: action = 'shown' | 'read' | 'dismiss'.
  async function teacherMessageMark(id, action) {
    if (!_userId || !id) return;
    const { error } = await supabase.rpc('teacher_message_mark', { p_id: id, p_action: action });
    if (error) console.warn('[teacherMessageMark]', error.message);
  }
  // { messages:[{id,sender_name,body,created_at}], invites:[{id,title,n,host_name,host_staff,expires_in}] }
  // null = brak migracji #87 (wtedy tylko duel_my_invites).
  async function liveInbox() {
    if (_liveMissing) return null;
    if (!_userId) return { messages: [], invites: [], active: null };
    const { data, error } = await supabase.rpc('live_inbox');
    if (error) {
      if (_liveIsMissing(error)) { _liveMissing = true; return null; }
      throw new Error(error.message);
    }
    return data || { messages: [], invites: [] };
  }
  // Stan pojedynku dla widoku podzielonego. null = brak migracji (użyj duelGet).
  async function duelState(id, full) {
    if (_liveMissing) return null;
    const { data, error } = await supabase.rpc('duel_state', { p_id: id, p_full: full !== false });
    if (error) {
      if (_liveIsMissing(error)) { _liveMissing = true; return null; }
      throw new Error(_niceRpcError(error));
    }
    return data || null;
  }
  // Odpowiedź: choice = indeks opcji (−1 = czas minął). Zwraca {accepted, ok, c, pts}.
  async function duelAnswer2(id, index, choice, ms) {
    const { data, error } = await supabase.rpc('duel_answer2', { p_id: id, p_index: index, p_choice: choice, p_ms: Math.round(ms || 0) });
    if (error) throw new Error(_niceRpcError(error));
    return data || null;
  }
  // Wyjście: zaproszenie — anulowane/odrzucone, w trakcie gry — druga osoba gra dalej.
  async function duelLeave(id) {
    const { data, error } = await supabase.rpc('duel_leave', { p_id: id });
    if (error) {
      if (_liveIsMissing(error)) { await duelCancel(id); return 'cancelled'; }
      console.warn('[duelLeave]', error.message);
      return null;
    }
    return data;
  }
  // Realtime: nowe wiadomości do mnie i nowe zaproszenia do gry (tylko INSERT,
  // filtr po zalogowanym — RLS w bazie decyduje, kto dostaje zdarzenie).
  // handlers: { onMessage(row), onInvite(row), onStatus(status) }.
  let _inboxCh = null;
  function subscribeInbox(handlers) {
    unsubscribeInbox();
    if (!_userId || !supabase.channel) return null;
    const h = handlers || {};
    try {
      _inboxCh = supabase.channel('inbox-' + _userId)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'teacher_messages', filter: 'recipient_id=eq.' + _userId },
            p => { try { h.onMessage && h.onMessage(p && p.new); } catch(e) {} })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'duels', filter: 'guest_id=eq.' + _userId },
            p => { try { h.onInvite && h.onInvite(p && p.new); } catch(e) {} })
        .subscribe(status => { try { h.onStatus && h.onStatus(status); } catch(e) {} });
    } catch(e) {
      console.warn('[subscribeInbox]', e.message || e);
      _inboxCh = null;
    }
    return _inboxCh;
  }
  function unsubscribeInbox() {
    if (!_inboxCh) return;
    try { supabase.removeChannel(_inboxCh); } catch(e) {}
    _inboxCh = null;
  }
  // ═══════════════════════════════════════════════════════════════
  //  ZDJĘCIE PROFILOWE (migracja #62 profile-avatars.sql)
  //  Plik w bucket „avatars" pod {user_id}/{timestamp}.jpg. Stare pliki,
  //  pliki usuniętych kont i nieaktywnych > 2 mies. trafiają do kolejki
  //  avatar_purge_queue — admin kasuje je codziennie (purgeAvatars).
  // ═══════════════════════════════════════════════════════════════
  function getMyAvatarUrl() { return (_profile && _profile.avatarUrl) || null; }
  async function _removeAvatarFiles(paths) {
    const list = (paths || []).filter(Boolean);
    if (!list.length) return;
    const { error } = await supabase.storage.from('avatars').remove(list);
    if (error) { console.warn('[avatars remove]', error.message); return; }
    try { await supabase.rpc('avatar_purge_done', { p_paths: list }); } catch(e) {}
  }
  // blob — gotowy (skompresowany) obraz JPEG.
  async function uploadMyAvatar(blob) {
    if (!_userId) throw new Error('Musisz być zalogowany.');
    _demoGuard();
    if (!blob || blob.size > 300 * 1024) throw new Error('Obrazek jest za duży (max 300 KB po kompresji).');
    const path = _userId + '/' + Date.now() + '.jpg';
    const { error: upErr } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (upErr) {
      if (/bucket not found/i.test(upErr.message)) throw new Error('Funkcja wymaga migracji #62 (profile-avatars.sql) w Supabase.');
      throw new Error(upErr.message);
    }
    const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);
    const url = urlData && urlData.publicUrl;
    const oldPath = _profile && _profile.avatarPath;
    const { error } = await supabase.rpc('set_my_avatar', { p_url: url, p_path: path });
    if (error) {
      try { await supabase.storage.from('avatars').remove([path]); } catch(e) {}
      throw new Error(/does not exist|Could not find the function/i.test(error.message)
        ? 'Funkcja wymaga migracji #62 (profile-avatars.sql) w Supabase.' : error.message);
    }
    if (_profile) { _profile.avatarUrl = url; _profile.avatarPath = path; }
    if (oldPath && oldPath !== path) { try { await _removeAvatarFiles([oldPath]); } catch(e) {} }
    return url;
  }
  async function removeMyAvatar() {
    if (!_userId) return;
    _demoGuard();
    await clearUserAvatar(_userId);
  }
  // Usunięcie zdjęcia: własnego albo (admin / nauczyciel) ucznia — np. nieodpowiedniego.
  async function clearUserAvatar(userId) {
    const { data, error } = await supabase.rpc('clear_user_avatar', { p_user: userId });
    if (error) throw new Error(_niceRpcError(error).replace('#61 (student-duels.sql)', '#62 (profile-avatars.sql)'));
    if (userId === _userId && _profile) { _profile.avatarUrl = null; _profile.avatarPath = null; }
    if (data) await _removeAvatarFiles([data]);
  }
  // Zdjęcia kolegów z klasy (ranking, rywalizacja). Mapa user_id → url; cache 2 min.
  let _classAvatarsCache = null, _classAvatarsAt = 0;
  async function loadClassAvatars(force) {
    if (!_userId) return {};
    if (!force && _classAvatarsCache && Date.now() - _classAvatarsAt < 120000) return _classAvatarsCache;
    const { data, error } = await supabase.rpc('class_avatars');
    if (error) { return _classAvatarsCache || {}; }
    const map = {}; (data || []).forEach(r => { map[r.user_id] = r.avatar_url; });
    if (_profile && _profile.avatarUrl) map[_userId] = _profile.avatarUrl;
    _classAvatarsCache = map; _classAvatarsAt = Date.now();
    return map;
  }
  // „Ostatnie wejście" — podstawa automatycznego usuwania zdjęć po 2 mies. nieaktywności.
  // ═══════════════════════════════════════════════════════════════
  //  🖼️ WŁASNE TŁO (migracja #103 user-backgrounds.sql)
  //  Prywatny bucket „user-backgrounds”: {user_id}/{id}.jpg (tło) + {id}_t.jpg (miniatura);
  //  ścieżki nadaje baza (trigger), najwyżej 2 tła na konto. Aktywne tło — profiles.bg_active
  //  (wczytywane z profilem → zero zapytań przy starcie). Pliki kasujemy przez Storage API,
  //  potem wiersz; pliki usuniętych kont sprząta admin (purgeUserBackgrounds).
  // ═══════════════════════════════════════════════════════════════
  const UBG_BUCKET = 'user-backgrounds';
  const UBG_COLS = 'id, user_id, path, thumb_path, width, height, bytes, created_at';
  // null = profil niewczytany, false = brak migracji #103 (UI chowa funkcję), true = jest.
  function hasUserBackgrounds() { return _hasUserBg; }
  function getMyBackgroundInfo() {
    if (!_hasUserBg || !_profile || !_userId) return { active: null, removedAt: null, path: null };
    const a = _profile.bgActive || null;
    return { active: a, removedAt: _profile.bgRemovedAt || null, path: a ? _userId + '/' + a + '.jpg' : null };
  }
  function _ubgMissing(m) { return /user_backgrounds|set_my_background|user_bg_purge|bucket not found|does not exist|schema cache|PGRST20[25]|42P01|42883/i.test(m || ''); }
  function _ubgErr(e) {
    const m = (e && (e.message || e.error)) || String(e || '');
    if (/BG_LIMIT/.test(m)) return 'Możesz mieć najwyżej 2 tła. Usuń jedno, żeby dodać nowe.';
    if (/NOT_FOUND/.test(m)) return 'Nie znaleziono tego tła — mogło zostać usunięte.';
    if (/exceeded|too large|maximum allowed size|payload too large|413/i.test(m)) return 'Obrazek jest za duży (najwyżej 400 KB po zmniejszeniu).';
    if (_ubgMissing(m)) return 'Własne tło wymaga migracji #103 (user-backgrounds.sql) w Supabase.';
    return m || 'Coś poszło nie tak.';
  }
  // Moje tła (najstarsze pierwsze). null = brak migracji.
  async function listMyBackgrounds() {
    if (!_userId) return [];
    const { data, error } = await supabase.from('user_backgrounds').select(UBG_COLS).eq('user_id', _userId).order('created_at', { ascending: true });
    if (error) { if (_ubgMissing(error.message)) return null; throw new Error(_ubgErr(error)); }
    return data || [];
  }
  // full / thumb — gotowe obrazy JPEG (Blob), meta: { width, height }. → wiersz tła.
  async function addMyBackground(full, thumb, meta) {
    if (!_userId) throw new Error('Musisz być zalogowany.');
    _demoGuard();
    if (!full || !thumb) throw new Error('Brak obrazka.');
    if (full.size > 400 * 1024 || thumb.size > 400 * 1024) throw new Error('Obrazek jest za duży (najwyżej 400 KB po zmniejszeniu).');
    const { data: row, error } = await supabase.from('user_backgrounds')
      .insert({ user_id: _userId, width: (meta && meta.width) || 0, height: (meta && meta.height) || 0, bytes: full.size })
      .select(UBG_COLS).single();
    if (error) throw new Error(_ubgErr(error));
    const st = supabase.storage.from(UBG_BUCKET);
    try {
      const a = await st.upload(row.path, full, { contentType: 'image/jpeg', upsert: false });
      if (a.error) throw a.error;
      const b = await st.upload(row.thumb_path, thumb, { contentType: 'image/jpeg', upsert: false });
      if (b.error) throw b.error;
    } catch(e) {
      // nie wyszło — sprzątamy, żeby nie zostało „puste” tło zajmujące miejsce
      try { await st.remove([row.path, row.thumb_path]); } catch(_) {}
      try { await supabase.from('user_backgrounds').delete().eq('id', row.id); } catch(_) {}
      try { await supabase.rpc('user_bg_purge_done', { p_paths: [row.path, row.thumb_path] }); } catch(_) {}
      throw new Error(_ubgErr(e));
    }
    return row;
  }
  // Usuń tło (własne albo — nauczyciel / admin — ucznia): najpierw pliki, potem wiersz
  // (baza odpina aktywne tło i — gdy usuwa ktoś inny — zapisuje bg_removed_at).
  async function deleteBackground(row) {
    if (!row || !row.id) return;
    _demoGuard();
    const paths = [row.path, row.thumb_path].filter(Boolean);
    let filesOk = false;
    try {
      const { data, error } = await supabase.storage.from(UBG_BUCKET).remove(paths);
      filesOk = !error && Array.isArray(data) && data.length > 0;
      if (error) console.warn('[🖼️ remove]', error.message);
    } catch(e) {}
    const { data, error } = await supabase.from('user_backgrounds').delete().eq('id', row.id).select('id');
    if (error) throw new Error(_ubgErr(error));
    if (!data || !data.length) throw new Error('Nie można usunąć tego tła — brak uprawnień albo zostało już usunięte.');
    if (filesOk) { try { await supabase.rpc('user_bg_purge_done', { p_paths: paths }); } catch(e) {} }
    if (_profile && row.user_id === _userId && _profile.bgActive === row.id) _profile.bgActive = null;
  }
  // Wszystkie tła użytkownika (przed usunięciem konta; nauczyciel / admin — ucznia).
  async function deleteUserBackgrounds(userId) {
    const uid = userId || _userId;
    if (!uid) return 0;
    const { data, error } = await supabase.from('user_backgrounds').select(UBG_COLS).eq('user_id', uid);
    if (error) return 0;
    let n = 0;
    for (const r of (data || [])) { try { await deleteBackground(r); n++; } catch(e) {} }
    return n;
  }
  // Aktywne tło (null = bez tła).
  async function setMyBackground(id) {
    if (!_userId) throw new Error('Musisz być zalogowany.');
    _demoGuard();
    const { error } = await supabase.rpc('set_my_background', { p_id: id || null });
    if (error) throw new Error(_ubgErr(error));
    if (_profile) _profile.bgActive = id || null;
  }
  // 🎚️ Ustawienia teł z suwaków (#115): mapa { idTła: { b, o, s, l } } z profilu; null = brak migracji
  // (aplikacja trzyma wtedy ustawienia na urządzeniu).
  function getBackgroundFx() {
    if (!_hasBgFx || !_profile) return null;
    return _profile.bgFx || {};
  }
  // fx = { b, o, s, l } albo null (ustawienia domyślne). → cała mapa po zmianie; null = brak migracji #115.
  async function setMyBackgroundFx(id, fx) {
    if (!_userId) throw new Error('Musisz być zalogowany.');
    _demoGuard();
    if (!_hasBgFx) return null;
    const { data, error } = await supabase.rpc('set_my_background_fx', { p_id: id, p_fx: fx || null });
    if (error) {
      if (/set_my_background_fx|bg_fx|schema cache|PGRST20[25]|42883/i.test(error.message || '')) { _hasBgFx = false; return null; }
      throw new Error(_ubgErr(error));
    }
    const m = (data && typeof data === 'object' && !Array.isArray(data)) ? data : {};
    if (_profile) _profile.bgFx = m;
    return m;
  }
  // Plik tła / miniatury (Blob) — prywatny bucket, tylko po zalogowaniu.
  async function downloadBackground(path) {
    const { data, error } = await supabase.storage.from(UBG_BUCKET).download(path);
    if (error) throw new Error(_ubgErr(error));
    return data;
  }
  // Krótkie linki do podglądu (moderacja): mapa path → url (sec — ważność w sekundach).
  async function signedBackgroundUrls(paths, sec) {
    const list = [...new Set((paths || []).filter(Boolean))];
    if (!list.length) return {};
    const { data, error } = await supabase.storage.from(UBG_BUCKET).createSignedUrls(list, sec || 900);
    if (error) throw new Error(_ubgErr(error));
    const map = {};
    (data || []).forEach(x => { if (x && x.path && x.signedUrl) map[x.path] = x.signedUrl; });
    return map;
  }
  // Nauczyciel / admin: tła uczniów (RLS — swoich uczniów / wszystkie), najnowsze pierwsze. null = brak migracji.
  async function listStudentBackgrounds() {
    if (!_userId) return [];
    const { data, error } = await supabase.from('user_backgrounds').select(UBG_COLS)
      .neq('user_id', _userId).order('created_at', { ascending: false }).limit(1000);
    if (error) { if (_ubgMissing(error.message)) return null; throw new Error(_ubgErr(error)); }
    return data || [];
  }
  // Admin: pliki teł usuniętych kont (kolejka) → skasuj ze Storage. Zwraca liczbę plików.
  async function purgeUserBackgrounds() {
    if (!_profile?.isAdmin || _hasUserBg === false) return 0;
    const { data, error } = await supabase.rpc('user_bg_purge_list');
    if (error) { if (!_ubgMissing(error.message)) console.warn('[user_bg_purge_list]', error.message); return 0; }
    const paths = (data || []).map(r => r.path).filter(Boolean);
    for (let i = 0; i < paths.length; i += 100) {
      const part = paths.slice(i, i + 100);
      const { error: e2 } = await supabase.storage.from(UBG_BUCKET).remove(part);
      if (!e2) { try { await supabase.rpc('user_bg_purge_done', { p_paths: part }); } catch(e) {} }
    }
    return paths.length;
  }

  // ═══ SESJE GIER (#66) ═══════════════════════════════════════════
  // game-stats.js zapisuje sesje gier w localStorage['fiszki_game_sessions'];
  // tu wysyłamy je upsertem (sesja może być aktualizowana, dopóki trwa).
  // Wysłane i zakończone (albo starsze niż 6 h) usuwamy z kolejki.
  let _gsMissing = false, _gsFlushing = false;
  async function flushGameSessions(login) {
    if (!_userId || _gsMissing || _gsFlushing || !window.SF_STATS) return 0;
    const all = window.SF_STATS.readQueue();
    const now = Date.now();
    const mine = all.filter(e => e && e.id && e.user === login);
    if (!mine.length) return 0;
    _gsFlushing = true;
    try {
      const rows = mine.map(e => ({
        id: e.id, game: String(e.game).slice(0, 40),
        book_id: e.book_id || null, unit_key: e.unit_key || null,
        score: Math.max(0, Math.min(1000000, e.score | 0)),
        correct: (e.correct === null || e.correct === undefined) ? null : Math.max(0, e.correct | 0),
        duration_sec: Math.max(0, Math.min(43200, e.duration_sec | 0)),
        started_at: e.started_at, day: e.day, updated_at: new Date().toISOString()
      }));
      const { error } = await supabase.from('game_sessions').upsert(rows, { onConflict: 'id' });
      if (error) {
        if (/game_sessions|relation|does not exist|schema cache/i.test(error.message)) _gsMissing = true;
        console.warn('[flushGameSessions]', error.message);
        return 0;
      }
      const sent = new Set(mine.filter(e => e.done || now - (e.ts || 0) > 6 * 3600 * 1000).map(e => e.id));
      // Kolejka mogła się zmienić w trakcie wysyłki — czytamy ją ponownie.
      const left = window.SF_STATS.readQueue().filter(e => !sent.has(e.id)
        && now - (e.ts || 0) < 30 * 86400 * 1000);
      window.SF_STATS.writeQueue(left);
      return rows.length;
    } catch (e) {
      console.warn('[flushGameSessions]', e.message || e);
      return 0;
    } finally { _gsFlushing = false; }
  }

  // Sesje gier ucznia z ostatnich N dni (najnowsze pierwsze).
  // null = brak tabeli (migracja #66 nieuruchomiona).
  async function loadGameSessions(userId, days) {
    const uid = userId || _userId;
    if (!uid) return [];
    const since = new Date(Date.now() - ((days || 30) - 1) * 86400000);
    const sinceDay = since.getFullYear() + '-' + String(since.getMonth() + 1).padStart(2, '0') + '-' + String(since.getDate()).padStart(2, '0');
    const { data, error } = await supabase
      .from('game_sessions')
      .select('id, game, book_id, unit_key, score, correct, duration_sec, started_at, day')
      .eq('user_id', uid)
      .gte('day', sinceDay)
      .order('started_at', { ascending: false })
      .limit(1000);
    if (error) {
      if (/game_sessions|relation|does not exist|schema cache/i.test(error.message)) return null;
      console.warn('[loadGameSessions]', error.message);
      return [];
    }
    return data || [];
  }

  // Topka wszystkich użytkowników (#67). metric: 'words' | 'xp' | 'games',
  // period: 'week' | 'all'. null = brak migracji #67.
  async function loadGlobalLeaderboard(metric, period, limit) {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('global_leaderboard', {
      p_metric: metric || 'words', p_period: period || 'week', p_limit: limit || 50
    });
    if (error) {
      if (/global_leaderboard|function|schema cache|does not exist/i.test(error.message)) return null;
      throw new Error(error.message);
    }
    return data || [];
  }

  async function touchLastSeen() {
    if (!_userId) return;
    try { await supabase.rpc('touch_last_seen'); } catch(e) {}
  }
  // Admin: odepnij zdjęcia nieaktywnych > 2 mies. i skasuj pliki z kolejki. Zwraca liczbę plików.
  async function purgeAvatars() {
    if (!_profile?.isAdmin) return 0;
    const { data, error } = await supabase.rpc('avatar_purge_list');
    if (error) { console.warn('[avatar_purge_list]', error.message); return 0; }
    const paths = (data || []).map(r => r.path).filter(Boolean);
    for (let i = 0; i < paths.length; i += 100) await _removeAvatarFiles(paths.slice(i, i + 100));
    return paths.length;
  }

  // ═══════════════════════════════════════════════════════════════
  //  KARTKÓWKI ONLINE (migracja #64 class-quizzes.sql)
  //  Klucz odpowiedzi zostaje w bazie; uczeń dostaje pytania przez quiz_start,
  //  a ocenianie robi funkcja SQL _quiz_regrade.
  // ═══════════════════════════════════════════════════════════════
  function _quizErr(error) {
    const m = (error && error.message) || 'Błąd';
    if (/function .* does not exist|Could not find the function|relation .*quiz.* does not exist/i.test(m))
      return 'Kartkówki wymagają migracji #64 (class-quizzes.sql) w Supabase.';
    return m;
  }
  async function _quizRpc(name, args) {
    const { data, error } = await supabase.rpc(name, args || {});
    if (error) throw new Error(_quizErr(error));
    return data;
  }
  async function quizCreate(q) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Kartkówki tworzy nauczyciel.');
    const { data, error } = await supabase.from('quizzes').insert({
      created_by: _userId, class_id: q.classId, title: q.title, book_id: q.bookId || null,
      unit_keys: q.unitKeys || null, direction: q.direction, questions: q.questions,
      duration_min: q.durationMin, starts_at: q.startsAt, show_results: !!q.showResults,
      half_diacritics: !!q.halfDiacritics, shuffle: !!q.shuffle
    }).select('id').single();
    if (error) throw new Error(_quizErr(error));
    return data.id;
  }
  async function quizGet(id) {
    const { data, error } = await supabase.from('quizzes').select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(_quizErr(error));
    return data;
  }
  async function quizDelete(id) {
    const { error } = await supabase.from('quizzes').delete().eq('id', id);
    if (error) throw new Error(_quizErr(error));
  }
  const quizTeacherList = () => _quizRpc('quiz_teacher_list');
  const quizResults     = (id) => _quizRpc('quiz_results', { p_id: id });
  const quizOverride    = (attemptId, index, pts) => _quizRpc('quiz_override', { p_attempt: attemptId, p_index: index, p_pts: pts });
  const quizClose       = (id) => _quizRpc('quiz_close', { p_id: id });
  const quizExtend      = (id, min) => _quizRpc('quiz_extend', { p_id: id, p_min: min });
  const quizStart       = (id) => _quizRpc('quiz_start', { p_id: id });
  const quizSave        = (id, answers, tabs, away) => _quizRpc('quiz_save', { p_id: id, p_answers: answers, p_tabs: tabs | 0, p_away: Math.round(away || 0) });
  const quizSubmit      = (id, answers, tabs, away) => _quizRpc('quiz_submit', { p_id: id, p_answers: answers, p_tabs: tabs | 0, p_away: Math.round(away || 0) });
  async function quizMyList() {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('quiz_my_list');
    if (error) return [];   // brak migracji / offline — cicho
    return data || [];
  }

  // Czytelny komunikat z błędu RPC (RAISE EXCEPTION) lub informacja o brakującej migracji.
  function _niceRpcError(error) {
    const m = (error && error.message) || 'Błąd';
    if (/function .* does not exist|Could not find the function/i.test(m)) return 'Funkcja wymaga migracji #61 (student-duels.sql) w Supabase.';
    if (/profiles_nickname_lower_uq|duplicate key/i.test(m)) return 'Ta ksywka jest już zajęta — wybierz inną.';
    return m;
  }

  // Ranking międzyklasowy (migracja #60): które INNE klasy nauczyciela są
  // widoczne w rankingu uczniów danej klasy. Zwraca null, gdy brak tabeli
  // (migracja nieuruchomiona) — UI chowa wtedy sekcję.
  async function loadClassRankingLinks(classId) {
    if (!_userId || !classId) return [];
    const { data, error } = await supabase
      .from('class_ranking_links')
      .select('linked_class_id')
      .eq('class_id', classId);
    if (error) { console.warn('[loadClassRankingLinks]', error.message); return null; }
    return (data || []).map(r => r.linked_class_id);
  }

  async function saveClassRankingLinks(classId, linkedIds) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    const ids = [...new Set((linkedIds || []).filter(id => id && id !== classId))];
    const { error: delErr } = await supabase
      .from('class_ranking_links').delete().eq('class_id', classId);
    if (delErr) throw new Error(delErr.message);
    if (!ids.length) return [];
    const { data, error } = await supabase
      .from('class_ranking_links')
      .insert(ids.map(id => ({ class_id: classId, linked_class_id: id })))
      .select('linked_class_id');
    if (error) throw new Error(error.message);
    return (data || []).map(r => r.linked_class_id);
  }

  // ═══════════════════════════════════════════════════════════════
  //  WYZWANIA KLASOWE (Wave 2, #8) — wymaga class-challenges-schema.sql
  // ═══════════════════════════════════════════════════════════════
  async function listClassChallenges(classId) {
    if (!classId) return [];
    const { data, error } = await supabase
      .from('class_challenges').select('*').eq('class_id', classId).order('ends_at', { ascending: true });
    if (error) { console.warn('[listClassChallenges]', error.message); return []; }
    return data || [];
  }
  async function getChallengeProgress(challengeId) {
    if (!challengeId) return 0;
    const { data, error } = await supabase.rpc('class_challenge_progress', { p_challenge_id: challengeId });
    if (error) { console.warn('[getChallengeProgress]', error.message); return 0; }
    return data || 0;
  }
  async function createChallenge({ classId, title, goalType, goalAmount, endsAt }) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    const { data, error } = await supabase.from('class_challenges')
      .insert({ class_id: classId, title: title, goal_type: goalType, goal_amount: goalAmount, ends_at: endsAt })
      .select().single();
    if (error) throw new Error(error.message);
    return data;
  }
  async function deleteChallenge(id) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    const { error } = await supabase.from('class_challenges').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }
  async function listMyActiveChallenges() {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('list_my_active_challenges');
    if (error) { console.warn('[listMyActiveChallenges]', error.message); return []; }
    return data || [];
  }
  // Aktywne wyzwania klas konkretnego ucznia — dla opiekuna/nauczyciela/admina.
  async function loadChildActiveChallenges(childId) {
    if (!childId) return [];
    const { data, error } = await supabase.rpc('child_active_challenges', { p_child_id: childId });
    if (error) { console.warn('[loadChildActiveChallenges]', error.message); return []; }
    return data || [];
  }

  async function loadParentChildLinksForChildren(childIds) {
    if (!Array.isArray(childIds) || !childIds.length) return [];
    if (!_profile?.isAdmin && !_profile?.isTeacher) return [];
    try {
      const { data, error } = await supabase
        .from('parent_children')
        .select('parent_id, child_id')
        .in('child_id', childIds);
      if (error) { console.warn('[loadParentChildLinksForChildren]', error.message); return []; }
      return data || [];
    } catch(e) {
      console.warn('[loadParentChildLinksForChildren]', e.message || e);
      return [];
    }
  }

  async function parentAssignBookToChild(childId, bookId) {
    const { error } = await supabase.rpc('parent_assign_book_to_child', {
      p_child_id: childId, p_book_id: bookId
    });
    if (error) throw new Error(error.message);
  }

  async function parentUnassignBookFromChild(childId, bookId) {
    const { error } = await supabase.rpc('parent_unassign_book_from_child', {
      p_child_id: childId, p_book_id: bookId
    });
    if (error) throw new Error(error.message);
  }

  async function getChildUserBooks(childId) {
    if (!_userId) return [];
    const { data, error } = await supabase
      .from('user_books')
      .select('book_id')
      .eq('user_id', childId);
    if (error) throw new Error(error.message);
    return (data || []).map(r => r.book_id);
  }

  // ═══════════════════════════════════════════════════════════
  // WIADOMOSCI: konwersacje user ↔ admin
  // ═══════════════════════════════════════════════════════════
  async function createConversation(subject, body) {
    if (!_userId) throw new Error('Musisz byc zalogowany.');
    _demoGuard();
    if (!subject || !subject.trim()) throw new Error('Brak tematu.');
    if (!body || !body.trim()) throw new Error('Brak tresci wiadomosci.');
    const { data: conv, error } = await supabase
      .from('conversations')
      .insert({ user_id: _userId, username: _profile?.username || null, subject: subject.trim() })
      .select()
      .single();
    if (error) throw new Error(error.message);
    const { error: mErr } = await supabase
      .from('conversation_messages')
      .insert({ conversation_id: conv.id, sender_id: _userId, sender_is_admin: false, body: body.trim() });
    if (mErr) throw new Error(mErr.message);
    return conv;
  }

  async function listMyConversations() {
    if (!_userId) return [];
    const { data, error } = await supabase
      .from('conversations')
      .select('id, subject, status, created_at, last_message_at')
      .eq('user_id', _userId)
      .order('last_message_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function listAllConversations(status) {
    if (!_profile?.isAdmin) return [];
    let q = supabase
      .from('conversations')
      .select('id, user_id, username, subject, status, created_at, last_message_at');
    if (status) q = q.eq('status', status);
    q = q.order('last_message_at', { ascending: false });
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function getConversationMessages(convId) {
    const { data, error } = await supabase
      .from('conversation_messages')
      .select('id, sender_id, sender_is_admin, body, created_at')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function replyToConversation(convId, body) {
    if (!_userId) throw new Error('Nie zalogowany.');
    _demoGuard();
    if (!body || !body.trim()) throw new Error('Pusta wiadomosc.');
    const isAdminSender = !!_profile?.isAdmin;
    const { error } = await supabase
      .from('conversation_messages')
      .insert({
        conversation_id: convId,
        sender_id: _userId,
        sender_is_admin: isAdminSender,
        body: body.trim()
      });
    if (error) throw new Error(error.message);
    // Zaktualizuj last_message_at (RLS pozwoli userowi/adminowi na wlasna konwersacje)
    await supabase
      .from('conversations')
      .update({ last_message_at: new Date().toISOString() })
      .eq('id', convId);
  }

  async function closeConversation(convId) {
    if (!_profile?.isAdmin) throw new Error('Tylko admin moze zamykac konwersacje.');
    const { error } = await supabase
      .from('conversations')
      .update({ status: 'closed' })
      .eq('id', convId);
    if (error) throw new Error(error.message);
  }

  async function countOpenConversations() {
    if (!_profile?.isAdmin) return 0;
    const { data, error } = await supabase.rpc('count_open_conversations');
    if (error) return 0;
    return Number(data) || 0;
  }

  // ═══════════════════════════════════════════════════════════════
  //  RESET HASŁA UCZNIA — nie zapisujemy hasła, pokazujemy raz
  // ═══════════════════════════════════════════════════════════════
  //
  // Generuje nowe losowe hasło, zmienia je w auth.users przez RPC,
  // zwraca nowe hasło w jawnej postaci — UI pokaże je jednorazowo.
  // Po tej operacji hasło nie jest już nigdzie w bazie dostępne.
  async function adminResetUserPassword(userId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień.');
    const newPass = _randomPassword(8);
    const { error } = await supabase.rpc('admin_reset_user_password', {
      p_user_id: userId,
      p_new_password: newPass
    });
    if (error) throw new Error(error.message);
    return newPass;
  }

  // ═══════════════════════════════════════════════════════════════
  //  BULK STUDENT CREATION — masowe tworzenie kont uczniów
  // ═══════════════════════════════════════════════════════════════

  function _randomPassword(len = 8) {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789'; // bez 0,1,o,i,l
    let out = '';
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }
  function _slugifyClassName(name) {
    return (name || 'klasa').toLowerCase()
      .replace(/[ąćęłńóśżź]/g, m => ({'ą':'a','ć':'c','ę':'e','ł':'l','ń':'n','ó':'o','ś':'s','ż':'z','ź':'z'}[m] || m))
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'klasa';
  }

  // Tworzy `count` kont uczniów, dodaje ich do klasy, zwraca listę {username, password}
  // Wrapper RPC admin_link_parent_to_student (migracja #38)
  // Ustawia is_parent=TRUE na profilu opiekuna + INSERT do parent_children.
  async function adminLinkParentToStudent(parentId, studentId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (!parentId || !studentId) throw new Error('Brak parent_id lub student_id');
    if (parentId === studentId) throw new Error('parent_id i student_id musza byc rozne');
    const { error } = await supabase.rpc('admin_link_parent_to_student', {
      p_parent_id: parentId,
      p_student_id: studentId
    });
    if (error) throw new Error(error.message);
  }

  /**
   * Masowe tworzenie kont uczniow w klasie.
   * @param {string} classId — id klasy
   * @param {string} className — nazwa klasy (uzywana do slugifikacji loginu)
   * @param {number} count — ile uczniow (1-50)
   * @param {boolean} withParents — jesli true, tworzymy tez konto opiekuna
   *   dla kazdego ucznia i linkujemy je przez parent_children. Login opiekuna:
   *   {login_ucznia}_opiekun (np. klasa4a_01_opiekun). Wymaga migracji #38.
   * @returns {Promise<{created: Array, errors: Array}>}
   *   created[i] = { username, password, userId,
   *                  parentUsername?, parentPassword?, parentId? }
   */
  async function bulkCreateStudentsForClass(classId, className, count, withParents) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (!classId) throw new Error('Brak ID klasy.');
    if (!count || count < 1 || count > 50) throw new Error('Podaj liczbę uczniów od 1 do 50.');
    // Limit Free: max 30 uczniow/klasa — sprawdzamy czy masowe dodanie miesci sie w limicie
    if (_isFreeCreator()) {
      const { count: currentMembers } = await supabase
        .from('class_members')
        .select('user_id', { count: 'exact', head: true })
        .eq('class_id', classId);
      const cur = currentMembers || 0;
      if (cur + count > FREE_LIMITS.MAX_STUDENTS_PER_CLASS) {
        const remaining = Math.max(0, FREE_LIMITS.MAX_STUDENTS_PER_CLASS - cur);
        throw new Error('LIMIT_STUDENTS_BULK:' + FREE_LIMITS.MAX_STUDENTS_PER_CLASS + ':' + remaining);
      }
    }

    const slug = _slugifyClassName(className);
    const created = [];
    const errors = [];

    // Znajdź pierwszy wolny numer (żeby nie nadpisywać istniejących loginów klasy)
    let offset = 1;
    for (let i = 0; i < count; i++) {
      // Szukaj wolnego loginu slug_NN
      let username = null, pass = null, userId = null;
      for (let tries = 0; tries < 20; tries++) {
        const num = String(offset).padStart(2, '0');
        const candidate = `${slug}_${num}`;
        offset++;
        // Spróbuj utworzyć; jeśli konflikt — idź dalej
        pass = _randomPassword(8);
        try {
          const { data, error } = await supabase.rpc('admin_create_user', {
            p_username: candidate, p_password: pass
          });
          if (error) {
            if (/exist|duplicat|zaj/i.test(error.message)) continue; // login zajęty — próbuj dalej
            throw new Error(error.message);
          }
          username = candidate;
          userId = (data && data.user_id) || data;
          break;
        } catch(e) {
          if (/exist|duplicat|zaj/i.test(e.message)) continue;
          throw e;
        }
      }
      if (!username) { errors.push('Nie udało się utworzyć konta #' + (i+1)); continue; }

      // Zapisz twórcę konta (best-effort)
      if (userId) {
        try { await supabase.rpc('set_profile_creator', { p_user_id: userId }); } catch(e) {}
      }

      // Zapisz wygenerowane hasło w profiles (best-effort — wymaga migracji add-generated-passwords.sql)
      if (userId && pass) {
        try { await supabase.rpc('set_generated_password', { p_user_id: userId, p_password: pass }); } catch(e) {}
      }

      // Dodaj do klasy (best-effort)
      try {
        if (userId) await addClassMember(classId, userId);
      } catch(e) { /* nie blokuj reszty */ }

      // Opcjonalnie: stworz konto opiekuna i powiaz przez parent_children
      let parentUsername = null, parentPassword = null, parentId = null;
      if (withParents && userId) {
        const parentCandidate = username + '_opiekun';
        const parentPass = _randomPassword(8);
        try {
          const { data: pData, error: pErr } = await supabase.rpc('admin_create_user', {
            p_username: parentCandidate, p_password: parentPass
          });
          if (pErr) {
            // jesli login zajety — sprobuj _opiekun2 (rzadkie, ale mozliwe)
            if (/exist|duplicat|zaj/i.test(pErr.message)) {
              const alt = parentCandidate + '2';
              const { data: pData2, error: pErr2 } = await supabase.rpc('admin_create_user', {
                p_username: alt, p_password: parentPass
              });
              if (!pErr2) {
                parentUsername = alt;
                parentId = (pData2 && pData2.user_id) || pData2;
              } else {
                errors.push(`Nie udalo sie utworzyc konta opiekuna dla ${username}: ${pErr2.message}`);
              }
            } else {
              errors.push(`Nie udalo sie utworzyc konta opiekuna dla ${username}: ${pErr.message}`);
            }
          } else {
            parentUsername = parentCandidate;
            parentId = (pData && pData.user_id) || pData;
          }
          if (parentId) {
            parentPassword = parentPass;
            // creator + zapisane haslo (best-effort)
            try { await supabase.rpc('set_profile_creator', { p_user_id: parentId }); } catch(e) {}
            try { await supabase.rpc('set_generated_password', { p_user_id: parentId, p_password: parentPass }); } catch(e) {}
            // Powiaz opiekuna z uczniem (is_parent=TRUE + parent_children)
            try {
              await adminLinkParentToStudent(parentId, userId);
            } catch(e) {
              errors.push(`Nie udalo sie powiazac opiekuna ${parentCandidate} z uczniem ${username}: ${e.message}`);
            }
          }
        } catch(e) {
          errors.push(`Blad tworzenia opiekuna dla ${username}: ${e.message}`);
        }
      }

      created.push({ username, password: pass, userId, parentUsername, parentPassword, parentId });
    }
    return { created, errors };
  }

  // Tworzy POJEDYNCZE konto ucznia z auto-generowanym hasłem,
  // dodaje do klasy, zapisuje hasło w profiles (do późniejszego wglądu).
  // Jeśli `customUsername` podany — używa go (sprawdza unikalność);
  // w przeciwnym razie generuje login {slug}_{nextNum}.
  async function createSingleStudentForClass(classId, className, customUsername) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (!classId) throw new Error('Brak ID klasy.');

    // Limit Free: max 30 uczniów/klasa
    if (_isFreeCreator()) {
      const { count: currentMembers } = await supabase
        .from('class_members')
        .select('user_id', { count: 'exact', head: true })
        .eq('class_id', classId);
      const cur = currentMembers || 0;
      if (cur + 1 > FREE_LIMITS.MAX_STUDENTS_PER_CLASS) {
        throw new Error('LIMIT_STUDENTS:' + FREE_LIMITS.MAX_STUDENTS_PER_CLASS);
      }
    }

    const slug = _slugifyClassName(className);
    const pass = _randomPassword(8);
    let username = (customUsername || '').trim();
    let userId = null;

    if (username) {
      // Próbuj utworzyć z podanym loginem — jeśli zajęty, zgłoś błąd
      const { data, error } = await supabase.rpc('admin_create_user', {
        p_username: username, p_password: pass
      });
      if (error) {
        if (/exist|duplicat|zaj/i.test(error.message)) {
          throw new Error('Login „' + username + '" jest już zajęty.');
        }
        throw new Error(error.message);
      }
      userId = (data && data.user_id) || data;
    } else {
      // Auto-generuj login: znajdź pierwszy wolny slug_NN
      let found = false;
      for (let n = 1; n <= 99 && !found; n++) {
        const candidate = `${slug}_${String(n).padStart(2, '0')}`;
        try {
          const { data, error } = await supabase.rpc('admin_create_user', {
            p_username: candidate, p_password: pass
          });
          if (error) {
            if (/exist|duplicat|zaj/i.test(error.message)) continue;
            throw new Error(error.message);
          }
          username = candidate;
          userId = (data && data.user_id) || data;
          found = true;
        } catch(e) {
          if (/exist|duplicat|zaj/i.test(e.message)) continue;
          throw e;
        }
      }
      if (!found) throw new Error('Nie udało się znaleźć wolnego loginu.');
    }

    // Ustaw twórcę
    if (userId) {
      try { await supabase.rpc('set_profile_creator', { p_user_id: userId }); } catch(e) {}
    }

    // Zapisz hasło
    if (userId) {
      try { await supabase.rpc('set_generated_password', { p_user_id: userId, p_password: pass }); } catch(e) {}
    }

    // Dodaj do klasy
    if (userId) {
      try { await addClassMember(classId, userId); } catch(e) {}
    }

    return { username, password: pass, userId };
  }

  // ═══════════════════════════════════════════════════════════════
  //  BULK CREATE NAUCZYCIELI (admin only)
  //  Tworzy `count` kont nauczycieli z loginem `<slug>_NN`,
  //  ustawia is_teacher=true (przez plan='teacher'), zapisuje haslo,
  //  ustawia tworce (admin) i prywatna etykiete admina = nazwa grupy.
  //  Zwraca { created: [{username, password, userId}], errors: [] }.
  // ═══════════════════════════════════════════════════════════════
  async function adminBulkCreateTeachers(groupName, count) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może tworzyć konta nauczycieli.');
    if (!groupName || !groupName.trim()) throw new Error('Podaj nazwę grupy / szkoły.');
    if (!count || count < 1 || count > 50) throw new Error('Podaj liczbę nauczycieli od 1 do 50.');

    const slug = _slugifyClassName(groupName);
    const groupLabel = groupName.trim().slice(0, 30);
    const created = [];
    const errors = [];

    let offset = 1;
    for (let i = 0; i < count; i++) {
      let username = null, pass = null, userId = null;
      for (let tries = 0; tries < 30; tries++) {
        const num = String(offset).padStart(2, '0');
        const candidate = `${slug}_${num}`;
        offset++;
        pass = _randomPassword(8);
        try {
          const { data, error } = await supabase.rpc('admin_create_user', {
            p_username: candidate, p_password: pass
          });
          if (error) {
            if (/exist|duplicat|zaj/i.test(error.message)) continue;
            throw new Error(error.message);
          }
          username = candidate;
          userId = (data && data.user_id) || data;
          break;
        } catch(e) {
          if (/exist|duplicat|zaj/i.test(e.message)) continue;
          throw e;
        }
      }
      if (!username) { errors.push('Nie udało się utworzyć konta nauczyciela #' + (i+1)); continue; }

      // Nadaj role nauczyciela (plan='teacher' automatycznie ustawia is_teacher=true).
      if (userId) {
        try { await setUserPlan(userId, 'teacher'); } catch(e) {
          errors.push(`Konto ${username} utworzone, ale nie udało się nadać roli nauczyciela: ${e.message}`);
        }
      }

      // Zapisz tworce konta (admin) — nauczyciel widzi tylko swoich uczniow,
      // ale to konto bedzie ich tworzyc (created_by tutaj to admin, ktory go zalozyl).
      if (userId) {
        try { await supabase.rpc('set_profile_creator', { p_user_id: userId }); } catch(e) {}
      }

      // Zapisz wygenerowane haslo (best-effort — wymaga add-generated-passwords.sql).
      if (userId && pass) {
        try { await supabase.rpc('set_generated_password', { p_user_id: userId, p_password: pass }); } catch(e) {}
      }

      // Prywatna etykieta admina = nazwa grupy (np. „British Studio") —
      // pozwala adminowi grupowac/sortowac wlasna lista nauczycieli.
      if (userId) {
        try { await setUserLabel(userId, groupLabel); } catch(e) {}
      }

      created.push({ username, password: pass, userId });
    }
    return { created, errors, groupLabel };
  }

  // ═══════════════════════════════════════════════════════════════
  //  TEACHER SETS — zestawy słów tworzone przez nauczyciela
  // ═══════════════════════════════════════════════════════════════

  async function teacherLoadMySets() {
    if (!_userId) return [];
    const { data, error } = await supabase
      .from('teacher_sets')
      .select('id, name, school_type, grade, topic, source_note, created_at, updated_at')
      .eq('owner_id', _userId)
      .order('updated_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  }

  // ADMIN: wszystkie zestawy wszystkich nauczycieli + nazwa właściciela.
  // Wykorzystuje politykę RLS „teacher_sets: admin ALL".
  async function adminLoadAllTeacherSets() {
    if (!_profile?.isAdmin) return [];
    const { data: sets, error } = await supabase
      .from('teacher_sets')
      .select('id, owner_id, name, school_type, grade, topic, source_note, created_at, updated_at')
      .order('updated_at', { ascending: false });
    if (error) throw new Error(error.message);
    const list = sets || [];
    // Dociągnij username właściciela (oddzielny select, bo Supabase nie
    // robi joinów między schemą profili bez konfiguracji FK).
    const ownerIds = [...new Set(list.map(s => s.owner_id).filter(Boolean))];
    if (ownerIds.length) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, username')
        .in('id', ownerIds);
      const byId = Object.fromEntries((profs || []).map(p => [p.id, p.username]));
      list.forEach(s => { s.owner_username = byId[s.owner_id] || '(nieznany)'; });
    }
    return list;
  }

  async function teacherGetSet(setId) {
    const { data, error } = await supabase
      .from('teacher_sets')
      .select('*')
      .eq('id', setId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }

  async function teacherCreateSet(fields) {
    if (!_userId) throw new Error('Nie jesteś zalogowany.');
    // Limit Free: max 10 zestawow dla nauczyciela/opiekuna Free
    if (_isFreeCreator()) {
      const { count } = await supabase
        .from('teacher_sets')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', _userId);
      if ((count || 0) >= FREE_LIMITS.MAX_TEACHER_SETS) {
        throw new Error('LIMIT_SETS:' + FREE_LIMITS.MAX_TEACHER_SETS);
      }
    }
    const payload = {
      owner_id: _userId,
      name: fields.name,
      school_type: fields.school_type || null,
      grade: fields.grade || null,
      topic: fields.topic || null,
      source_note: fields.source_note || null,
      is_public: false
    };
    const { data, error } = await supabase
      .from('teacher_sets')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function teacherUpdateSet(setId, fields) {
    const allowed = {};
    ['name','school_type','grade','topic','source_note'].forEach(k => {
      if (fields[k] !== undefined) allowed[k] = fields[k];
    });
    const { data, error } = await supabase
      .from('teacher_sets')
      .update(allowed)
      .eq('id', setId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function teacherDeleteSet(setId) {
    const { error } = await supabase
      .from('teacher_sets')
      .delete()
      .eq('id', setId);
    if (error) throw new Error(error.message);
  }

  async function teacherLoadWords(setId) {
    const { data, error } = await supabase
      .from('teacher_words')
      .select('id, word, translation, example, position')
      .eq('set_id', setId)
      .order('position', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function teacherAddWord(setId, { word, translation, example, position }) {
    const payload = {
      set_id: setId,
      word: word,
      translation: translation,
      example: example || null,
      position: (typeof position === 'number') ? position : 0
    };
    const { data, error } = await supabase
      .from('teacher_words')
      .insert(payload)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function teacherAddWordsBulk(setId, wordsArr) {
    if (!Array.isArray(wordsArr) || wordsArr.length === 0) return [];
    const payload = wordsArr.map((w, i) => ({
      set_id: setId,
      word: w.word,
      translation: w.translation,
      example: w.example || null,
      position: (typeof w.position === 'number') ? w.position : i
    }));
    const { data, error } = await supabase
      .from('teacher_words')
      .insert(payload)
      .select();
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function teacherUpdateWord(wordId, fields) {
    const allowed = {};
    ['word','translation','example','position'].forEach(k => {
      if (fields[k] !== undefined) allowed[k] = fields[k];
    });
    const { data, error } = await supabase
      .from('teacher_words')
      .update(allowed)
      .eq('id', wordId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  async function teacherDeleteWord(wordId) {
    const { error } = await supabase
      .from('teacher_words')
      .delete()
      .eq('id', wordId);
    if (error) throw new Error(error.message);
  }

  async function teacherLoadAssignments(setId) {
    const { data, error } = await supabase
      .from('teacher_assignments')
      .select('id, class_id, assigned_at')
      .eq('set_id', setId);
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function teacherAssignSet(setId, classId) {
    const { data, error } = await supabase
      .from('teacher_assignments')
      .insert({ set_id: setId, class_id: classId })
      .select()
      .single();
    if (error) {
      if (String(error.message).includes('duplicate')) return null; // już przypisane
      throw new Error(error.message);
    }
    return data;
  }

  async function teacherUnassignSet(setId, classId) {
    const { error } = await supabase
      .from('teacher_assignments')
      .delete()
      .eq('set_id', setId)
      .eq('class_id', classId);
    if (error) throw new Error(error.message);
  }

  // Nauczyciel widzi tylko uczniów, których sam utworzył (created_by = jego ID).
  // Admin widzi wszystkich.
  async function loadAllProfiles() {
    if (!_profile?.isAdmin && !_profile?.isTeacher) return [];
    const COLS = 'id, username, xp, level, streak, total_sessions, total_answers, correct_answers, last_study_date, is_admin, is_teacher, is_parent, plan, plan_expires_at, trial_used_at, created_by, created_at, generated_password, hide_premium_banners';
    // 🔑 uczniowie, którzy dołączyli do moich klas kodem (#125) — ich kont nie zakładałem
    let viaCode = [];
    if (!_profile.isAdmin && _has125 !== false) {
      const r = await supabase.from('class_members').select('user_id').eq('via_code', true).limit(1000);
      if (r.error) { if (_no125(r.error)) _has125 = false; } else viaCode = [...new Set((r.data || []).map(x => x.user_id))];
    }
    const run = (cols) => {
      let q = supabase.from('profiles').select(cols);
      if (!_profile.isAdmin && _profile.isTeacher) q = viaCode.length ? q.or('created_by.eq.' + _userId + ',id.in.(' + viaCode.join(',') + ')') : q.eq('created_by', _userId);
      // Sortuj od najnowszych do najstarszych (created_at malejaco)
      return q.order('created_at', { ascending: false, nullsFirst: false });
    };
    // Ksywka (#61), zdjęcie profilowe (#62) i „🚀 Tryb na start” (#89) — bez migracji kolumn
    // nie ma, więc ponawiamy bez kolumny, której brakuje.
    const extra = ['nickname', 'avatar_url'];
    if (_hasStartMode !== false) extra.push('start_mode');   // własny profil (select *) już powiedział, czy jest #89
    if (_hasGamesFree !== false) extra.push('games_free');   // #101 — „🎮 Wszystko od razu”
    if (_hasOpenModes !== false) extra.push('open_modes');   // #102 — „🔓 Tryby od razu”
    if (_has125 !== false) extra.push('pass_self');          // #125 — 🔑 uczeń może sam zmienić hasło
    let { data, error } = await run(COLS + ', ' + extra.join(', '));
    while (error && extra.length) {
      const miss = extra.findIndex(c => new RegExp('\\b' + c + '\\b', 'i').test(error.message || ''));
      if (miss < 0) break;
      extra.splice(miss, 1);
      ({ data, error } = await run(extra.length ? COLS + ', ' + extra.join(', ') : COLS));
    }
    if (error) throw new Error(error.message);
    return data || [];
  }

  // ═══════════════════════════════════════════════════════════════
  //  BOOK NOTES — notatki administratora przy podręcznikach / unitach
  // ═══════════════════════════════════════════════════════════════
  // unitKey:    '' (lub null/undefined) → notatka na poziomie podręcznika
  //             'unit5'                 → notatka na poziomie unitu
  // visibility: 'public'  (default) — widoczna dla wszystkich (uczeń, gość, nauczyciel, opiekun, admin)
  //             'private'           — tylko admin + nauczyciel/opiekun z Premium
  // Po migracji #39: UNIQUE(book_id, unit_key, visibility) — 2 notatki per miejsce.
  // Fallback dla bazy bez migracji: jeśli kolumna nie istnieje, traktujemy
  // istniejącą jedną notatkę jako 'public'.
  async function loadBookNote(bookId, unitKey, visibility) {
    if (!bookId) return null;
    const key = unitKey || '';
    const vis = visibility || 'public';
    // Próba z kolumną visibility
    let { data, error } = await supabase
      .from('book_notes')
      .select('id, book_id, unit_key, content, visibility, updated_at, updated_by')
      .eq('book_id', bookId)
      .eq('unit_key', key)
      .eq('visibility', vis)
      .maybeSingle();
    if (error && /column .*visibility.* does not exist/i.test(error.message)) {
      // Stary schemat — bez migracji #39. Tylko 'public' jest dostępne.
      if (vis !== 'public') return null;
      const r = await supabase
        .from('book_notes')
        .select('id, book_id, unit_key, content, updated_at, updated_by')
        .eq('book_id', bookId)
        .eq('unit_key', key)
        .maybeSingle();
      if (r.error) throw new Error(r.error.message);
      return r.data ? { ...r.data, visibility: 'public' } : null;
    }
    if (error) throw new Error(error.message);
    return data;
  }

  // Załaduj obie notatki naraz (public + private). Zwraca {public, private},
  // wartości to obiekty notatek lub null. Klient zdecyduje co pokazać.
  async function loadBookNotesBoth(bookId, unitKey) {
    if (!bookId) return { public: null, private: null };
    const key = unitKey || '';
    let { data, error } = await supabase
      .from('book_notes')
      .select('id, book_id, unit_key, content, visibility, updated_at, updated_by')
      .eq('book_id', bookId)
      .eq('unit_key', key);
    if (error && /column .*visibility.* does not exist/i.test(error.message)) {
      // Stary schemat — jedna notatka traktowana jako publiczna.
      const r = await supabase
        .from('book_notes')
        .select('id, book_id, unit_key, content, updated_at, updated_by')
        .eq('book_id', bookId)
        .eq('unit_key', key)
        .maybeSingle();
      if (r.error) throw new Error(r.error.message);
      return { public: r.data ? { ...r.data, visibility: 'public' } : null, private: null };
    }
    if (error) throw new Error(error.message);
    const out = { public: null, private: null };
    (data || []).forEach(n => { if (n.visibility === 'private') out.private = n; else out.public = n; });
    return out;
  }

  async function saveBookNote(bookId, unitKey, content, visibility) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może edytować notatki.');
    if (!bookId) throw new Error('Brak book_id.');
    const key = unitKey || '';
    const vis = visibility || 'public';
    if (vis !== 'public' && vis !== 'private') throw new Error('Nieprawidłowa widoczność.');
    const payload = {
      book_id: bookId,
      unit_key: key,
      visibility: vis,
      content: content || '',
      updated_by: _userId
    };
    let { data, error } = await supabase
      .from('book_notes')
      .upsert(payload, { onConflict: 'book_id,unit_key,visibility' })
      .select()
      .maybeSingle();
    if (error && /column .*visibility.* does not exist/i.test(error.message)) {
      // Stary schemat — bez migracji #39. Tylko 'public' jest możliwe.
      if (vis !== 'public') throw new Error('Migracja #39 (book-notes-add-visibility.sql) wymagana, aby zapisywać prywatne notatki.');
      const legacy = { book_id: bookId, unit_key: key, content: content || '', updated_by: _userId };
      const r = await supabase
        .from('book_notes')
        .upsert(legacy, { onConflict: 'book_id,unit_key' })
        .select()
        .maybeSingle();
      if (r.error) throw new Error(r.error.message);
      return r.data ? { ...r.data, visibility: 'public' } : null;
    }
    if (error) throw new Error(error.message);
    return data;
  }

  async function deleteBookNote(bookId, unitKey, visibility) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może usuwać notatki.');
    if (!bookId) throw new Error('Brak book_id.');
    const key = unitKey || '';
    const vis = visibility || 'public';
    let q = supabase
      .from('book_notes')
      .delete()
      .eq('book_id', bookId)
      .eq('unit_key', key);
    // Z visibility (po migracji #39); jeśli kolumny nie ma, próbujemy bez.
    let { error } = await q.eq('visibility', vis);
    if (error && /column .*visibility.* does not exist/i.test(error.message)) {
      if (vis !== 'public') return; // stary schemat nie ma private
      const r = await supabase
        .from('book_notes')
        .delete()
        .eq('book_id', bookId)
        .eq('unit_key', key);
      if (r.error) throw new Error(r.error.message);
      return;
    }
    if (error) throw new Error(error.message);
  }

  // ═══════════════════════════════════════════════════════════════
  //  NOTATKI / PRACE DOMOWE DLA KONKRETNEGO UCZNIA (migracja #69)
  // ═══════════════════════════════════════════════════════════════
  // RLS: uczeń widzi swoje, autor — napisane przez siebie, admin — wszystko.
  // null = brak migracji (UI chowa funkcję).
  const _SN_COLS = 'id, book_id, unit_key, student_id, author_id, kind, content, due_date, done_at, created_at, updated_at';
  // Prace domowe z zadaniem (migracja #88): zestaw gramatyczny / czytanka, wynik, „widziane”.
  const _SN_TASK_COLS = _SN_COLS + ', task_kind, task_id, task_title, result, result_at, attempts, seen_at';
  const _SN_WORD_COLS = _SN_TASK_COLS + ', task';   // #125 — praca ze słówek { words: [{u, w}], need }
  let _snHasTasks = null;   // null = jeszcze nie wiadomo, true / false = jest / brak migracji #88
  let _snHasWords = null;   // jw. dla #125
  const _snCols = () => _snHasTasks === false ? _SN_COLS : _snHasWords === false ? _SN_TASK_COLS : _SN_WORD_COLS;
  const _snNoWordCol = e => !!e && /42703|PGRST204/.test((e.code || '') + ' ' + (e.message || '')) && /student_notes\.task\b|'task'/i.test(e.message || '');
  function _snMissing(error) {
    return !!error && /student_notes|PGRST205|42P01/i.test((error.code || '') + ' ' + (error.message || ''));
  }
  function _snNoTaskCols(error) {   // brak kolumny (select: 42703, insert: PGRST204)
    const m = error ? (error.code || '') + ' ' + (error.message || '') : '';
    return /42703|PGRST204/.test(m) && /task_kind|task_id|task_title|seen_at|result_at|attempts|result/i.test(m);
  }
  // Zapytanie z kolumnami #88; bez migracji — z dawnymi (wynik zapytania supabase-js).
  async function _snSelect(build) {
    if (_snHasTasks !== false) {
      let r = _snHasWords === false ? null : await build(_SN_WORD_COLS);
      if (r && !_snNoWordCol(r.error)) { if (!r.error) _snHasWords = true; }
      else { if (r) _snHasWords = false; r = await build(_SN_TASK_COLS); }
      if (!_snNoTaskCols(r.error)) { if (!r.error) _snHasTasks = true; return r; }
      _snHasTasks = false;
    }
    return build(_SN_COLS);
  }
  function hasHomeworkTasks() { return _snHasTasks; }
  function hasWordHomework() { return _snHasWords; }   // null = jeszcze nie wiadomo, false = brak migracji #125

  // Notatki przy podręczniku (unitKey '') lub unicie — moje (jako uczeń) i napisane przeze mnie.
  async function loadStudentNotes(bookId, unitKey) {
    if (!_userId || !bookId) return [];
    const { data, error } = await _snSelect(cols => supabase.from('student_notes').select(cols)
      .eq('book_id', bookId).eq('unit_key', unitKey || '')
      .order('created_at', { ascending: false }));
    if (_snMissing(error)) return null;
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Wszystkie notatki skierowane do mnie (baner ucznia na ekranie głównym).
  async function loadMyStudentNotes() {
    if (!_userId) return [];
    const { data, error } = await _snSelect(cols => supabase.from('student_notes').select(cols)
      .eq('student_id', _userId)
      .order('created_at', { ascending: false }).limit(100));
    if (_snMissing(error)) return null;
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Prace z zadaniem przy podręczniku (unitKeys: klucz / tablica / null = cały podręcznik) albo przy
  // jednym zestawie (taskId) — dla nauczyciela/admina („📌 Zadaj”, „📊 Wyniki”). RLS: nauczyciel widzi
  // tylko prace, które sam zadał. null = brak migracji #69 / #88.
  async function loadTaskAssignments(bookId, unitKeys, taskId) {
    if (!_userId || (!bookId && !taskId)) return [];
    if (_snHasTasks === false) return null;
    const { data, error } = await _snSelect(cols => {
      let q = supabase.from('student_notes').select(cols);
      if (taskId) q = q.eq('task_id', taskId);
      else {
        q = q.eq('book_id', bookId).not('task_id', 'is', null);
        if (Array.isArray(unitKeys)) q = q.in('unit_key', unitKeys); else if (unitKeys) q = q.eq('unit_key', unitKeys);
      }
      return q.order('created_at', { ascending: false }).limit(1000);
    });
    if (_snNoTaskCols(error) || _snMissing(error)) { _snHasTasks = false; return null; }
    if (error) throw new Error(error.message);
    _snHasTasks = true;
    return data || [];
  }

  // Nowa notatka dla jednego lub wielu uczniów (osobny wiersz na ucznia) albo edycja istniejącej (id).
  // taskKind / taskId (#88) — praca domowa z zestawem gramatycznym ('grammar') albo czytanką ('reading').
  // taskKind 'words' (#125): words = [{u: rozdział, w: polskie słówko}], need = ile zaliczyć, title — zalicza się samo z „Wpisz”.
  async function saveStudentNote({ id, bookId, unitKey, studentIds, kind, content, dueDate, taskKind, taskId, words, need, title }) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Notatki dla ucznia może dodawać admin lub nauczyciel.');
    if (taskId) kind = 'homework';
    const fields = {
      kind: kind === 'homework' ? 'homework' : 'note',
      content: String(content || '').trim(),
      due_date: kind === 'homework' && dueDate ? dueDate : null,
      updated_at: new Date().toISOString()
    };
    if (!fields.content) throw new Error('Wpisz treść notatki.');
    const cols = _snCols();
    if (id) {
      let { data, error } = await supabase.from('student_notes').update(fields).eq('id', id).select(cols);
      if (_snNoTaskCols(error)) { _snHasTasks = false; ({ data, error } = await supabase.from('student_notes').update(fields).eq('id', id).select(_SN_COLS)); }
      if (error) throw new Error(error.message);
      if (!data || !data.length) throw new Error('Brak uprawnień do edycji tej notatki.');
      return data;
    }
    const ids = [...new Set(studentIds || [])].filter(Boolean);
    if (!ids.length) throw new Error('Wybierz co najmniej jednego ucznia.');
    if (taskId && _snHasTasks === false) throw new Error('Uruchom migrację #88 (homework-tasks.sql) w Supabase.');
    const task = !taskId ? {} : taskKind === 'words'
      ? { task_kind: 'words', task_id: taskId, task_title: String(title || 'Słówka').slice(0, 120), task: { words: (words || []).slice(0, 300), need: need || (words || []).length } }
      : { task_kind: taskKind === 'reading' ? 'reading' : 'grammar', task_id: taskId };
    const rows = ids.map(sid => ({ ...fields, ...task, book_id: bookId, unit_key: unitKey || '', student_id: sid, author_id: _userId }));
    const { data, error } = await supabase.from('student_notes').insert(rows).select(cols);
    if (taskKind === 'words' && error && (_snNoWordCol(error) || /student_notes_task_check|TASK_REQUIRED/.test(error.message || ''))) { _snHasWords = false; throw new Error('Uruchom migrację #125 (class-homework-join-accounts.sql) w Supabase.'); }
    if (taskId && _snNoTaskCols(error)) { _snHasTasks = false; throw new Error('Uruchom migrację #88 (homework-tasks.sql) w Supabase.'); }
    if (_snMissing(error)) throw new Error('Uruchom migrację #69 (student-notes.sql) w Supabase.');
    if (error) {
      const m = error.message || '';
      if (/row-level security/i.test(m)) throw new Error('Możesz pisać tylko do swoich uczniów.');
      if (/TASK_NOT_PUBLISHED/.test(m)) throw new Error('Ten zestaw czeka jeszcze na zatwierdzenie — zadać można tylko opublikowany.');
      if (/TASK_NOT_FOUND|TASK_REQUIRED/.test(m)) throw new Error('Nie znaleziono tego zestawu — mógł zostać usunięty.');
      throw new Error(m);
    }
    return data || [];
  }

  // Uczeń: zapis podejścia do pracy z zadaniem (#88) — najlepszy wynik zostaje.
  // → { best, attempts, done_at, result_at, result:{score,total,pct,at,last?} }; null = brak migracji.
  async function submitStudentTask(id, { score, total, answers }) {
    const { data, error } = await supabase.rpc('student_task_submit',
      { p_id: id, p_score: Math.round(score) || 0, p_total: Math.round(total) || 0, p_answers: Array.isArray(answers) ? answers : [] });
    if (error) {
      if (/student_task_submit|PGRST202|42883/i.test((error.code || '') + ' ' + (error.message || ''))) return null;
      throw new Error(/NOT_FOUND/.test(error.message) ? 'Nie znaleziono tej pracy domowej — mogła zostać usunięta.' : error.message);
    }
    return data;
  }
  // ── 🎮 Wszystko od razu (#101): nauczyciel / admin wyłącza wybranym uczniom blokadę „najpierw ✏️ Wpisz” ──
  // null = profil niewczytany, false = brak migracji #101 (UI chowa funkcję), true = jest.
  function hasGamesFree() { return _hasGamesFree; }
  // Czy zalogowany uczeń ma gry bez blokady (z profilu wczytanego w init — bez dodatkowego zapytania)
  function getMyGamesFree() { return !!(_hasGamesFree && _profile && _profile.gamesFree); }
  // Nauczyciel / admin: włącz (true) / wyłącz (false) uczniom z listy (max 200) → liczba uczniów
  // z takim ustawieniem teraz (pominięci: nie moi uczniowie, konta staff); null = brak migracji #101.
  async function setStudentsGamesFree(studentIds, free) {
    const ids = [...new Set((studentIds || []).filter(x => typeof x === 'string' && x))];
    if (!ids.length) return 0;
    if (ids.length > 200) throw new Error('Za dużo uczniów naraz — zaznacz najwyżej 200.');
    if (_hasGamesFree === false) return null;
    const { data, error } = await supabase.rpc('set_students_games_free', { p_student_ids: ids, p_free: !!free });
    if (error) {
      const msg = (error.code || '') + ' ' + (error.message || '');
      if (/set_students_games_free|PGRST202|42883/i.test(msg) && !/NOT_ALLOWED|TOO_MANY|AUTH/.test(msg)) return null;
      if (/NOT_ALLOWED/.test(msg)) throw new Error('Blokadę gier mogą zmieniać tylko nauczyciel i administrator.');
      if (/TOO_MANY/.test(msg)) throw new Error('Za dużo uczniów naraz — zaznacz najwyżej 200.');
      if (/AUTH/.test(msg)) throw new Error('Zaloguj się ponownie.');
      throw new Error(error.message || 'Nie udało się zapisać ustawienia gier.');
    }
    return typeof data === 'number' ? data : (parseInt(data, 10) || 0);
  }

  // ── 🔓 Tryby od razu (#102): wybrane tryby otwarte przed zaliczeniem dnia w ✏️ Wpisz ──
  // null = profil niewczytany, false = brak migracji #102 (UI pokazuje tylko „wszystko / nic” z #101), true = jest.
  function hasOpenModes() { return _hasOpenModes; }
  // Tryby otwarte zalogowanemu uczniowi od razu (z profilu wczytanego w init): ['card', 'quiz', …, 'games']
  function getMyOpenModes() { return (_hasOpenModes && _profile && Array.isArray(_profile.openModes)) ? _profile.openModes.slice() : []; }
  // Nauczyciel / admin: all = true → wszystko od razu (games_free); inaczej wybrane tryby (pusta lista =
  // zwykła blokada). → liczba uczniów z takim ustawieniem teraz; null = brak migracji #102.
  async function setStudentsOpenModes(studentIds, modes, all) {
    const ids = [...new Set((studentIds || []).filter(x => typeof x === 'string' && x))];
    if (!ids.length) return 0;
    if (ids.length > 200) throw new Error('Za dużo uczniów naraz — zaznacz najwyżej 200.');
    if (_hasOpenModes === false) return null;
    const list = [...new Set((modes || []).filter(x => typeof x === 'string' && x))];
    const { data, error } = await supabase.rpc('set_students_open_modes', { p_student_ids: ids, p_modes: list, p_all: !!all });
    if (error) {
      const msg = (error.code || '') + ' ' + (error.message || '');
      if (/set_students_open_modes|PGRST202|42883/i.test(msg) && !/NOT_ALLOWED|TOO_MANY|AUTH/.test(msg)) return null;
      if (/NOT_ALLOWED/.test(msg)) throw new Error('Tryby uczniów mogą zmieniać tylko nauczyciel i administrator.');
      if (/TOO_MANY/.test(msg)) throw new Error('Za dużo uczniów naraz — zaznacz najwyżej 200.');
      if (/AUTH/.test(msg)) throw new Error('Zaloguj się ponownie.');
      throw new Error(error.message || 'Nie udało się zapisać trybów.');
    }
    return typeof data === 'number' ? data : (parseInt(data, 10) || 0);
  }
  // 🔓 Czy dzień „Wpisz” jest już zaliczony w bazie (daily_xp_log.typed — np. na innym urządzeniu).
  // day — dzień polski 'YYYY-MM-DD' (jak claim_typed_day, #94). Błąd / offline → false.
  async function getMyTypedToday(day) {
    if (!_userId || !day) return false;
    try {
      const { data, error } = await supabase.from('daily_xp_log').select('typed')
        .eq('user_id', _userId).eq('day', day).maybeSingle();
      if (error) return false;
      return !!(data && data.typed);
    } catch(e) { return false; }
  }

  // ── 🚀 Tryb na start (#89): nauczyciel / admin ustawia uczniom tryb nauki, do którego
  //    uczeń trafia raz dziennie przy pierwszym wejściu (rozdział — ostatnio uczony) ──
  // Tryby jak setMode('…') w app.html; ta sama lista co CHECK w student-start-mode.sql.
  const START_MODES = ['card', 'quiz', 'tf', 'match', 'type', 'missing', 'gap', 'scramble', 'sentscr', 'typeSent',
    'dictate', 'dictSent', 'speak', 'speakSent'];
  // null = profil jeszcze niewczytany, false = brak migracji #89 (UI chowa funkcję), true = jest.
  function hasStartMode() { return _hasStartMode; }
  // Tryb startowy zalogowanego (z profilu wczytanego w init — bez dodatkowego zapytania); null = brak.
  function getMyStartMode() {
    const m = _profile && _profile.startMode;
    return (_hasStartMode && m && START_MODES.includes(m)) ? m : null;
  }
  // Nauczyciel / admin: ustaw (mode) albo wyłącz (null / '') tryb startowy uczniom z listy (max 200).
  // → liczba uczniów, którym tryb jest teraz ustawiony / wyłączony (pominięci: nie moi uczniowie,
  //   konta nauczycieli / opiekunów); null = brak migracji #89.
  async function setStudentsStartMode(studentIds, mode) {
    const ids = [...new Set((studentIds || []).filter(x => typeof x === 'string' && x))];
    const m = mode ? String(mode).trim() : '';
    if (m && !START_MODES.includes(m)) throw new Error('Nieznany tryb nauki.');
    if (!ids.length) return 0;
    if (ids.length > 200) throw new Error('Za dużo uczniów naraz — zaznacz najwyżej 200.');
    if (_hasStartMode === false) return null;
    const { data, error } = await supabase.rpc('set_students_start_mode', { p_student_ids: ids, p_mode: m || null });
    if (error) {
      const msg = (error.code || '') + ' ' + (error.message || '');
      if (/set_students_start_mode|PGRST202|42883/i.test(msg) && !/NOT_ALLOWED|BAD_MODE|TOO_MANY|AUTH/.test(msg)) return null;
      if (/NOT_ALLOWED/.test(msg)) throw new Error('Tryb na start mogą ustawiać tylko nauczyciel i administrator.');
      if (/BAD_MODE/.test(msg)) throw new Error('Nieznany tryb nauki.');
      if (/TOO_MANY/.test(msg)) throw new Error('Za dużo uczniów naraz — zaznacz najwyżej 200.');
      if (/AUTH/.test(msg)) throw new Error('Zaloguj się ponownie.');
      throw new Error(error.message || 'Nie udało się zapisać trybu na start.');
    }
    return typeof data === 'number' ? data : (parseInt(data, 10) || 0);
  }

  // ═══ #125: prace ze słówek, raport klasy, kod klasy, hasła, plan sprawdzianu, „Potrafię…” ═══
  // Brak migracji → null (UI chowa funkcję); błąd → wyjątek z tekstem dla użytkownika.
  const _no125 = e => !!e && /PGRST202|42883|PGRST205|42P01|42703|PGRST204/.test((e.code || '') + ' ' + (e.message || ''));
  function has125() { return _has125; }
  const _ERR125 = { NOT_ALLOWED: 'To nie jest Twoja klasa.', AUTH: 'Zaloguj się ponownie.', DEMO_ACCOUNT: DEMO_MSG, NOT_STUDENT: 'Do klasy kodem dołącza tylko konto ucznia.',
    TOO_MANY: 'Za dużo prób. Spróbuj ponownie za 10 minut.', BAD_CODE: 'Nie ma klasy o takim kodzie. Sprawdź litery i cyfry.', FULL: 'W tej klasie nie ma już miejsca. Powiedz o tym nauczycielowi.',
    TOO_MANY_CLASSES: 'Jesteś już w 10 klasach. Najpierw opuść jedną z nich.' };
  async function _rpc125(name, args) {
    if (_has125 === false) return null;
    const { data, error } = await supabase.rpc(name, args || {});
    if (_no125(error)) { _has125 = false; return null; }
    if (error) { const k = Object.keys(_ERR125).find(x => (error.message || '').includes(x)); throw new Error(k ? _ERR125[k] : error.message); }
    return data === undefined ? null : data;
  }
  // Prace ze słówek: baza liczy słówka wpisane poprawnie za 1. razem → [{id, score, total, need, done_at, result, left: [{u, w}]}]
  async function homeworkSync(ids) { try { return await _rpc125('homework_sync', { p_ids: ids && ids.length ? ids : null }); } catch(e) { console.warn('[homeworkSync]', e.message); return null; } }
  const classHomework  = (classId, days) => _rpc125('class_homework', { p_class: classId, p_days: days || 60 });
  const classReport    = (classId, from, to) => _rpc125('class_report', { p_class: classId, p_from: from, p_to: to });
  const classHardWords = (classId, days) => _rpc125('class_hard_words', { p_class: classId, p_days: days || 30, p_limit: 60 });
  const classCode      = (classId, action) => _rpc125('class_code', { p_class: classId, p_action: action || 'get' });
  const _join125 = r => { if (r && r.ok === false) throw new Error(_ERR125[r.error] || 'Nie udało się dołączyć do klasy.'); return r; };
  const classCodeInfo  = async code => _join125(await _rpc125('class_code_info', { p_code: String(code || '') }));
  async function classJoin(code) { _demoGuard(); const r = _join125(await _rpc125('class_join', { p_code: String(code || '') })); _myClassesP = null; return r; }
  async function classLeave(classId) { const r = await _rpc125('class_leave', { p_class: classId }); _myClassesP = null; return r; }
  let _myClassesP = null;   // moje klasy (uczeń) — jedno zapytanie na wizytę
  function myClasses(force) { if (force || !_myClassesP) _myClassesP = _userId ? _rpc125('my_classes').catch(() => null) : Promise.resolve([]); return _myClassesP; }
  async function classMembersViaCode(classId) {
    if (_has125 === false) return [];
    const { data, error } = await supabase.from('class_members').select('user_id').eq('class_id', classId).eq('via_code', true);
    if (_no125(error)) { _has125 = false; return []; }
    return (data || []).map(x => x.user_id);
  }
  async function getClassGoal(classId) {
    if (_has125 === false) return null;
    const { data, error } = await supabase.from('classes').select('daily_goal').eq('id', classId).maybeSingle();
    return error ? null : { goal: (data && data.daily_goal) || null };
  }
  async function setClassGoal(classId, goal) {
    const { data, error } = await supabase.from('classes').update({ daily_goal: goal || null }).eq('id', classId).select('id');
    if (error) throw new Error(_no125(error) ? 'Uruchom migrację #125 (class-homework-join-accounts.sql) w Supabase.' : error.message);
    if (!data || !data.length) throw new Error(_ERR125.NOT_ALLOWED);
  }
  // 🔑 Własne hasło: obecne sprawdzane osobnym połączeniem (bez ruszania zapisanej sesji), potem zmiana.
  // Uczeń zmienia hasło sam, gdy pozwolił nauczyciel albo gdy konto założył sam (nauczyciel takiego hasła nie ustawi).
  function getMyPassSelf() { return !!(_profile && (_profile.passSelf || _profile.ownAccount)); }
  async function changeMyPassword(current, next) {
    _demoGuard();
    if (!_userId) throw new Error('Zaloguj się ponownie.');
    if (String(next || '').length < 6) throw new Error('Nowe hasło musi mieć co najmniej 6 znaków.');
    if (current === next) throw new Error('Nowe hasło jest takie samo jak obecne.');
    const { data: s } = await supabase.auth.getSession(), email = s && s.session && s.session.user && s.session.user.email;
    if (!email) throw new Error('Zaloguj się ponownie.');
    let chk = null;
    try {
      const r = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: current }) });
      chk = { ok: r.ok, status: r.status, d: await r.json().catch(() => ({})) };
    } catch(e) {}
    if (!chk || (!chk.ok && chk.status !== 400)) throw new Error('Nie udało się sprawdzić hasła. Spróbuj ponownie za chwilę.');
    if (!chk.ok) throw new Error('Obecne hasło jest nieprawidłowe.');
    // sesja z samego sprawdzenia nie jest potrzebna — zamykamy ją w tle
    fetch(SUPABASE_URL + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + chk.d.access_token } }).catch(() => {});
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) throw new Error(/weak|pwned|leaked/i.test(error.message || '') ? 'To hasło jest zbyt łatwe do odgadnięcia. Wymyśl inne.' : /different/i.test(error.message || '') ? 'Nowe hasło musi być inne niż obecne.' : 'Nie udało się zmienić hasła: ' + error.message);
    try { await _rpc125('my_password_changed'); } catch(e) {}
  }
  const setStudentsPassSelf = (ids, on) => _rpc125('set_students_pass_self', { p_student_ids: ids, p_on: !!on });
  const purgeOldPasswords   = () => _rpc125('purge_old_passwords').catch(() => null);

  // 🗓️ „Mam sprawdzian” (exam_plans) i ✅ „Potrafię…” (unit_selfcheck)
  async function _tab125(p) {
    if (_has125 === false || !_userId) return null;
    const { data, error } = await p();
    if (_no125(error)) { _has125 = false; return null; }
    if (error) throw new Error(error.message);
    return data || [];
  }
  const loadExamPlans  = uid => _tab125(() => supabase.from('exam_plans').select('*').eq('user_id', uid || _userId).order('exam_day', { ascending: false }).limit(20));
  const saveExamPlan   = p => _tab125(() => p.id ? supabase.from('exam_plans').update({ exam_day: p.exam_day, words: p.words, result: p.result || null }).eq('id', p.id).select('*')
    : supabase.from('exam_plans').insert({ user_id: _userId, book_id: p.book_id, units: p.units, exam_day: p.exam_day, words: p.words }).select('*'));
  const deleteExamPlan = id => _tab125(() => supabase.from('exam_plans').delete().eq('id', id).select('id'));
  const loadSelfcheck  = (uid, bookId) => _tab125(() => { let q = supabase.from('unit_selfcheck').select('book_id, unit_key, marks, updated_at').eq('user_id', uid || _userId); if (bookId) q = q.eq('book_id', bookId); return q.limit(500); });
  const saveSelfcheck  = (bookId, unitKey, marks) => _tab125(() => supabase.from('unit_selfcheck').upsert({ user_id: _userId, book_id: bookId, unit_key: unitKey, marks: marks, updated_at: new Date().toISOString() }).select('unit_key'));

  // 🩺 Błędy aplikacji (bez danych osobowych) — każdy błąd raz na wizytę, najwyżej 5
  const _errSent = new Set();
  function logAppError(msg, src, page, ver) {
    const k = msg + '|' + src;
    if (!_userId || _offline || _has125 !== true || _errSent.size >= 5 || _errSent.has(k)) return;
    _errSent.add(k);
    supabase.rpc('log_app_error', { p_msg: String(msg).slice(0, 400), p_src: src || null, p_page: page || null, p_ver: ver || null }).then(() => {}, () => {});
  }
  const loadAppErrors   = () => _tab125(() => supabase.from('app_errors').select('*').order('last_at', { ascending: false }).limit(200));
  const clearAppErrors  = keys => _tab125(() => supabase.from('app_errors').delete().in('key', keys).select('key'));

  // Uczeń: okienko „Nowa praca domowa” zostało pokazane (#88).
  async function markStudentNotesSeen(ids) {
    const list = [...new Set(ids || [])].filter(Boolean).slice(0, 100);
    if (!list.length || _snHasTasks !== true) return 0;
    const { data, error } = await supabase.rpc('student_notes_seen', { p_ids: list });
    return error ? 0 : (data || 0);
  }
  // Jeden zestaw gramatyczny / czytanka po id (praca domowa otwierana z ekranu głównego).
  // null = nie ma albo uczeń go nie widzi (usunięty / czeka na zatwierdzenie — RLS #78).
  async function loadTaskSet(kind, id) {
    if (!id) return null;
    const { data, error } = await supabase.from(kind === 'reading' ? 'reading_sets' : 'grammar_sets').select('*').eq('id', id).limit(1);
    if (error) return null;
    return (data && data[0]) || null;
  }

  async function deleteStudentNote(id) {
    const { data, error } = await supabase.from('student_notes').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || !data.length) throw new Error('Brak uprawnień do usunięcia tej notatki.');
  }

  // Uczeń oznacza pracę domową jako zrobioną / niezrobioną.
  async function setStudentNoteDone(id, done) {
    const { data, error } = await supabase.rpc('student_note_set_done', { p_id: id, p_done: !!done });
    if (error) throw new Error(error.message);
    return data;
  }

  // Samodzielne usunięcie własnego konta („prawo do bycia zapomnianym" — RODO art. 17).
  // Wywołuje funkcję SQL delete_own_account(), która kasuje powiązane dane i auth.users.
  // Po tej operacji sesja przestaje być ważna — klient powinien wylogować użytkownika.
  async function deleteOwnAccount() {
    if (!_userId) throw new Error('Nie jesteś zalogowany.');
    _demoGuard();   // przed kasowaniem grafiki i teł (#112)
    // Zdjęcie profilowe kasujemy ze Storage, zanim zniknie konto (#62).
    try { await removeMyAvatar(); } catch(e) {}
    // 🖼️ Własne tła (#103) — tak samo (resztę sprzątnie kolejka admina).
    try { if (_hasUserBg) await deleteUserBackgrounds(_userId); } catch(e) {}
    const { data, error } = await supabase.rpc('delete_own_account');
    if (error) throw new Error(error.message);
    // Wyloguj i wyczyść lokalną sesję
    try { await supabase.auth.signOut(); } catch(e) {}
    _profile = null;
    _userId = null;
    return data; // 'ok'
  }

  // Wyszukanie jednego profilu po loginie — używane przez panel nauczyciela,
  // który nie ma listy wszystkich uczniów, tylko wpisuje konkretny login.
  // Wyszukanie jednego profilu po loginie. Nauczyciel — tylko wśród
  // uczniów, których sam utworzył. Admin — po każdym loginie.
  async function findProfileByUsername(username) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) return null;
    if (!username) return null;
    let q = supabase
      .from('profiles')
      .select('id, username, xp, level, streak, total_sessions, total_answers, correct_answers, last_study_date, is_admin, is_teacher, plan, created_by, hide_premium_banners')
      .eq('username', username);
    if (!_profile.isAdmin && _profile.isTeacher) {
      q = q.eq('created_by', _userId);
    }
    q = q.limit(1);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data && data[0]) || null;
  }

  async function loadUserProgress(userId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) return [];
    const COLS = 'book_key, unit_key, known_count, total, last_studied, word_states';
    // completed_at — „✅ Zaliczony” (#100); bez migracji kolumny nie ma → bez niej
    let { data, error } = await supabase.from('unit_progress').select(COLS + ', completed_at').eq('user_id', userId);
    if (error && /completed_at/i.test(error.message || '')) ({ data, error } = await supabase.from('unit_progress').select(COLS).eq('user_id', userId));
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function loadClasses() {
    if (!_userId) return [];
    const { data, error } = await supabase
      .from('classes')
      .select('id, name, created_at, class_members(user_id)')
      .eq('admin_id', _userId)
      .order('name');
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function saveClass(name, classId = null) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (classId) {
      const { data, error } = await supabase.from('classes')
        .update({ name }).eq('id', classId).select().single();
      if (error) throw new Error(error.message);
      return data;
    } else {
      // Limit Free: max 8 klas dla nauczyciela Free
      if (_isFreeCreator()) {
        const { count } = await supabase
          .from('classes')
          .select('id', { count: 'exact', head: true })
          .eq('admin_id', _userId);
        if ((count || 0) >= FREE_LIMITS.MAX_CLASSES) {
          throw new Error('LIMIT_CLASSES:' + FREE_LIMITS.MAX_CLASSES);
        }
      }
      const { data, error } = await supabase.from('classes')
        .insert({ name, admin_id: _userId }).select().single();
      if (error) throw new Error(error.message);
      return data;
    }
  }

  async function deleteClass(classId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    const { error } = await supabase.from('classes').delete().eq('id', classId);
    if (error) throw new Error(error.message);
  }

  async function addClassMember(classId, userId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    // Limit Free: max 30 uczniow na klase
    if (_isFreeCreator()) {
      const { count } = await supabase
        .from('class_members')
        .select('user_id', { count: 'exact', head: true })
        .eq('class_id', classId);
      if ((count || 0) >= FREE_LIMITS.MAX_STUDENTS_PER_CLASS) {
        throw new Error('LIMIT_STUDENTS:' + FREE_LIMITS.MAX_STUDENTS_PER_CLASS);
      }
    }
    const { error } = await supabase.from('class_members')
      .upsert({ class_id: classId, user_id: userId });
    if (error) throw new Error(error.message);
  }

  async function removeClassMember(classId, userId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    const { error } = await supabase.from('class_members')
      .delete().eq('class_id', classId).eq('user_id', userId);
    if (error) throw new Error(error.message);
  }

  // ─── PRYWATNE ETYKIETY UZYTKOWNIKOW (user_labels) ──────────
  // Tylko admin/nauczyciel/opiekun. Widoczne tylko dla autora.
  function getMyUserLabels() { return _myLabels || {}; }
  function getUserLabel(targetUserId) { return (_myLabels || {})[targetUserId] || null; }
  function getUserPrivateNote(targetUserId) { return (_myPrivateNotes || {})[targetUserId] || null; }

  // Migracja #35: setUserLabel przyjmuje opcjonalny 2. argument `privateNote`.
  // Pusty string oznacza skasowanie danego pola; wartosc -> upsert.
  // Wsteczna kompatybilnosc: setUserLabel(id, label) bez private_note dziala
  // jak dotad — zapisuje tylko `label`.
  async function setUserLabel(targetUserId, label, privateNote) {
    if (!_userId || !targetUserId) throw new Error('Brak ID uzytkownika');
    const lblTxt = (label == null) ? null : String(label).trim();
    const noteTxt = (privateNote === undefined) ? undefined : String(privateNote || '').trim();
    if (lblTxt && lblTxt.length > 80) throw new Error('Grupa moze miec max 80 znakow');
    if (noteTxt && noteTxt.length > 80) throw new Error('Prywatna etykieta moze miec max 80 znakow');
    if (!lblTxt && !noteTxt) throw new Error('Wpisz Grupe lub Prywatna etykiete');
    const payload = {
      labeler_id: _userId,
      target_user_id: targetUserId,
      label: lblTxt || null,
      updated_at: new Date().toISOString()
    };
    // Dolacz private_note tylko gdy podany — inaczej zostaw obecna wartosc.
    if (noteTxt !== undefined) payload.private_note = noteTxt || null;
    let { error } = await supabase.from('user_labels').upsert(payload);
    // Fallback dla bazy bez migracji #35 (kolumna private_note nie istnieje).
    if (error && /private_note/i.test(error.message)) {
      delete payload.private_note;
      const r2 = await supabase.from('user_labels').upsert(payload);
      error = r2.error;
    }
    if (error) throw new Error(error.message);
    if (lblTxt) _myLabels[targetUserId] = lblTxt; else delete _myLabels[targetUserId];
    if (noteTxt !== undefined) {
      if (noteTxt) _myPrivateNotes[targetUserId] = noteTxt; else delete _myPrivateNotes[targetUserId];
    }
    return { label: lblTxt, privateNote: noteTxt };
  }

  async function deleteUserLabel(targetUserId) {
    if (!_userId || !targetUserId) return;
    const { error } = await supabase
      .from('user_labels')
      .delete().eq('labeler_id', _userId).eq('target_user_id', targetUserId);
    if (error) throw new Error(error.message);
    delete _myLabels[targetUserId];
    delete _myPrivateNotes[targetUserId];
  }

  // ── Admin: Zarządzanie dostępem do podręczników ──────────────

  function getUserBooks() { return _myBooks; }

  async function adminLoadUserBooks(userId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) return [];
    const { data, error } = await supabase
      .from('user_books').select('book_id').eq('user_id', userId);
    if (error) throw new Error(error.message);
    return (data || []).map(r => r.book_id);
  }

  async function adminSetUserBooks(userId, bookIds) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    return adminReplaceBooksMany([userId], bookIds || []);
  }

  // Podręczniki wielu osób jednym zapytaniem (po 50 osób, strony po 1000 wierszy).
  // Zwraca { user_id: [book_id, …] } — także pustą listę dla osób bez przydziałów.
  async function adminLoadUserBooksMany(userIds) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) return {};
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    const map = {};
    ids.forEach(id => { map[id] = []; });
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from('user_books').select('user_id, book_id')
          .in('user_id', chunk)
          .order('user_id').order('book_id')
          .range(from, from + 999);
        if (error) throw new Error(error.message);
        (data || []).forEach(r => {
          const a = map[r.user_id] || (map[r.user_id] = []);
          if (!a.includes(r.book_id)) a.push(r.book_id);
        });
        if (!data || data.length < 1000) break;
      }
    }
    return map;
  }

  // „Zastąp całą listę”: każda z osób ma mieć dokładnie te podręczniki. Najpierw
  // dopisujemy brakujące (UPSERT bez duplikatów), potem usuwamy pozostałe — uczeń
  // nie zostaje ani na chwilę bez podręczników, a dla klasy to 2 zapytania zamiast 2 na osobę.
  async function adminReplaceBooksMany(userIds, bookIds) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    const books = Array.from(new Set((bookIds || []).filter(Boolean)));
    if (!ids.length) return;
    const inList = '(' + books.map(b => '"' + String(b).replace(/["\\]/g, '\\$&') + '"').join(',') + ')';
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      if (books.length) {
        const rows = [];
        chunk.forEach(uid => books.forEach(bid => rows.push({ user_id: uid, book_id: bid })));
        const { error: upErr } = await supabase.from('user_books')
          .upsert(rows, { onConflict: 'user_id,book_id', ignoreDuplicates: true });
        if (upErr) {
          // Baza bez UNIQUE(user_id, book_id) (#25) — dawny sposób: usuń wszystko i wstaw od nowa.
          if (!/on conflict|unique|exclusion/i.test(upErr.message || '')) throw new Error(upErr.message);
          for (const uid of chunk) {
            const { error: delErr } = await supabase.from('user_books').delete().eq('user_id', uid);
            if (delErr) throw new Error(delErr.message);
            const { error: insErr } = await supabase.from('user_books')
              .insert(books.map(bid => ({ user_id: uid, book_id: bid })));
            if (insErr) throw new Error(insErr.message);
          }
          continue;
        }
      }
      let q = supabase.from('user_books').delete().in('user_id', chunk);
      if (books.length) q = q.not('book_id', 'in', inList);
      const { error: delErr } = await q;
      if (delErr) throw new Error(delErr.message);
    }
  }

  // Bulk: przydziel jeden konkretny podręcznik wielu użytkownikom naraz.
  // Zachowuje dotychczasowe przydziały (UPSERT z ignorowaniem duplikatów
  // dzięki UNIQUE(user_id, book_id) z migracji #25). Używane przez panel
  // „🔓 Dostęp" na kafelku podręcznika — admin/nauczyciel przydziela dany
  // podręcznik całej klasie lub wybranej osobie.
  // Zwraca: { added: liczba_nowych, total: liczba_userId }
  async function adminGrantBookAccess(userIds, bookId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (!bookId) throw new Error('Brak book_id.');
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    if (!ids.length) return { added: 0, total: 0 };
    const rows = ids.map(uid => ({ user_id: uid, book_id: bookId }));
    // upsert — jeśli rekord (user_id, book_id) już jest, nic nie rób.
    // Zwracamy tylko nowo dodane wiersze (count via .select()), żeby pokazać
    // realną liczbę zmian. RLS po stronie Supabase odfiltruje cudzych
    // uczniów dla nauczyciela (Postgres odrzuci insert) — wtedy added < total.
    const { data, error } = await supabase
      .from('user_books')
      .upsert(rows, { onConflict: 'user_id,book_id', ignoreDuplicates: true })
      .select('user_id');
    if (error) throw new Error(error.message);
    return { added: (data || []).length, total: ids.length };
  }

  // Bulk: cofnij dostęp do jednego konkretnego podręcznika dla wielu
  // użytkowników naraz. DELETE z user_books gdzie user_id IN (...) AND
  // book_id = .... Zwraca { removed, total }. RLS po stronie Supabase
  // odfiltruje próby usunięcia cudzych uczniów dla nauczyciela.
  async function adminRevokeBookAccess(userIds, bookId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (!bookId) throw new Error('Brak book_id.');
    const ids = Array.from(new Set((userIds || []).filter(Boolean)));
    if (!ids.length) return { removed: 0, total: 0 };
    const { data, error } = await supabase
      .from('user_books')
      .delete()
      .eq('book_id', bookId)
      .in('user_id', ids)
      .select('user_id');
    if (error) throw new Error(error.message);
    return { removed: (data || []).length, total: ids.length };
  }

  // Lista user_id, którzy mają dostęp do danego podręcznika. Używane przez
  // modal „🔓 Dostęp" w trybie Osoba — żeby pokazać kto już ma dostęp
  // (zaznaczone checkboxy / wskaźnik „już ma").
  async function adminListUsersWithBook(bookId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) return [];
    if (!bookId) return [];
    const { data, error } = await supabase
      .from('user_books')
      .select('user_id')
      .eq('book_id', bookId);
    if (error) throw new Error(error.message);
    return (data || []).map(r => r.user_id);
  }

  // ── BOOK ACCESS OVERRIDES (migracja #27) ─────────────────────
  // Cache odczytany raz przy starcie sesji + odświeżany po zmianie.
  // Mapa: book_id → { visible_to_guest, visible_to_student, ..., tier }
  let _bookAccessOverrides = {};

  function getBookAccessOverrides() { return _bookAccessOverrides || {}; }

  async function loadBookAccessOverrides() {
    try {
      const { data, error } = await supabase
        .from('book_access_overrides')
        .select('book_id, visible_to_guest, visible_to_student, visible_to_teacher, visible_to_parent, tier');
      if (error) {
        // Tabela może jeszcze nie istnieć (przed uruchomieniem migracji #27)
        // — w takim przypadku po prostu nie ma override'ów, używamy defaultów.
        console.warn('[loadBookAccessOverrides] niedostępna:', error.message);
        _bookAccessOverrides = {};
        return _bookAccessOverrides;
      }
      const map = {};
      (data || []).forEach(r => { map[r.book_id] = r; });
      _bookAccessOverrides = map;
      return map;
    } catch (e) {
      console.warn('[loadBookAccessOverrides] error:', e.message);
      _bookAccessOverrides = {};
      return _bookAccessOverrides;
    }
  }

  // Zapisz/zaktualizuj override dla podręcznika. Tylko admin (RLS i tak
  // odrzuci, ale sprawdzamy klienckim guardem dla lepszego komunikatu).
  async function adminSaveBookAccessOverride(bookId, settings) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może zmieniać widoczność.');
    if (!bookId) throw new Error('Brak book_id.');
    const tier = (settings.tier === 'premium') ? 'premium' : 'free';
    const payload = {
      book_id: bookId,
      visible_to_guest:   !!settings.visible_to_guest,
      visible_to_student: !!settings.visible_to_student,
      visible_to_teacher: !!settings.visible_to_teacher,
      visible_to_parent:  !!settings.visible_to_parent,
      tier,
      updated_by: _userId,
      updated_at: new Date().toISOString()
    };
    const { data, error } = await supabase
      .from('book_access_overrides')
      .upsert(payload, { onConflict: 'book_id' })
      .select()
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (data) _bookAccessOverrides[bookId] = data;
    return data;
  }

  // Usuń override (powrót do defaultu z data.js).
  async function adminClearBookAccessOverride(bookId) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator może zmieniać widoczność.');
    if (!bookId) throw new Error('Brak book_id.');
    const { error } = await supabase
      .from('book_access_overrides')
      .delete()
      .eq('book_id', bookId);
    if (error) throw new Error(error.message);
    delete _bookAccessOverrides[bookId];
  }

  // ── DICTIONARY IMAGES (migracja #57) ────────────────────────
  // Zdjecia wgrane w Slowniczku obrazkowym (dictionary_words.image_url).
  // Uzywane globalnie: nauka, gry, wydruki — zamiast/oprocz emoji.
  // Cache: "book_id|word_pl" → image_url. Klucz bez unit_key, bo wiekszosc
  // miejsc w app.html zna tylko (bookId, wordPl) i szuka po wszystkich unitach.
  let _dictImages = {};

  function getDictImagesCache() { return _dictImages || {}; }

  // Zwraca URL zdjecia dla slowka (currentBook + pl) lub null.
  function getWordImageUrl(bookId, wordPl) {
    if (!bookId || !wordPl) return null;
    return _dictImages[bookId + '|' + wordPl] || null;
  }

  async function loadDictImagesCache() {
    _dictImages = {};
    try {
      const { data, error } = await sfAllRows(() => supabase
        .from('dictionary_words').select('book_id, word_pl, image_url').order('book_id').order('unit_key').order('word_pl'));
      if (error) return; // migracja #57 nieuruchomiona — brak zdjec, graceful
      (data || []).forEach(r => {
        if (r.image_url) _dictImages[r.book_id + '|' + r.word_pl] = r.image_url;
      });
    } catch (e) {
      console.warn('[loadDictImagesCache] niedostepne:', e && e.message);
    }
  }

  // ── WORD AUDIO (migracje #28 + #41 + #42) ───────────────────
  // Custom nagrania wymowy slowek + ZDAN przykladowych przez admina/nauczyciela.
  // Migracja #41: odrebne kolumny PL/EN dla slow.
  // Migracja #42: dodatkowe 4 kolumny dla zdan przykladowych (sentence PL/EN).
  // Cache: book_id|unit_key|word_pl → { en, pl, sentEn, sentPl } (kazda |null)
  let _wordAudioCache = {};
  // Wykrywane przy pierwszym loadWordAudioCache():
  let _wordAudioBilingual = null; // migracja #41 (audio_url_en/_pl)
  let _wordAudioSentence  = null; // migracja #42 (audio_url_sent_en/_pl)

  function getWordAudioCache() { return _wordAudioCache || {}; }

  function _waKey(bookId, unitKey, wordPl) {
    return bookId + '|' + unitKey + '|' + wordPl;
  }

  // Mapuje (lang, kind) -> klucz w cache.
  // lang: 'en' (domyslny) | 'pl'.  kind: 'word' (domyslny) | 'sentence'.
  function _waCacheKey(lang, kind) {
    const isSent = (kind === 'sentence' || kind === 'sent');
    if (lang === 'pl') return isSent ? 'sentPl' : 'pl';
    return isSent ? 'sentEn' : 'en';
  }

  // Mapuje (lang, kind) -> nazwa kolumny URL i nazwa kolumny path w DB.
  function _waCol(lang, kind) {
    const isSent = (kind === 'sentence' || kind === 'sent');
    const l = (lang === 'pl') ? 'pl' : 'en';
    return {
      url:  isSent ? ('audio_url_sent_' + l)  : ('audio_url_' + l),
      path: isSent ? ('audio_path_sent_' + l) : ('audio_path_' + l)
    };
  }

  // Sprawdza czy istnieje custom nagranie dla slowa/zdania w danym jezyku.
  // lang: 'en' | 'pl', kind: 'word' | 'sentence'. Zwraca URL lub null.
  function getWordAudioUrl(bookId, unitKey, wordPl, lang, kind) {
    if (!bookId || !unitKey || !wordPl) return null;
    const entry = _wordAudioCache[_waKey(bookId, unitKey, wordPl)];
    if (!entry) return null;
    // Wsteczna kompatybilnosc: gdy entry to string (bardzo stary cache), traktuj jak EN word.
    const ck = _waCacheKey(lang, kind);
    if (typeof entry === 'string') return ck === 'en' ? entry : null;
    return entry[ck] || null;
  }

  async function loadWordAudioCache() {
    // Najpierw probujemy nowe kolumny (migracja #41 + #42)
    try {
      const { data, error } = await supabase
        .from('word_audio')
        .select('book_id, unit_key, word_pl, audio_url, audio_url_en, audio_url_pl, audio_url_sent_en, audio_url_sent_pl');
      if (!error) {
        _wordAudioBilingual = true;
        _wordAudioSentence  = true;
        const map = {};
        (data || []).forEach(r => {
          const en      = r.audio_url_en      || r.audio_url || null;
          const pl      = r.audio_url_pl      || null;
          const sentEn  = r.audio_url_sent_en || null;
          const sentPl  = r.audio_url_sent_pl || null;
          if (en || pl || sentEn || sentPl)
            map[_waKey(r.book_id, r.unit_key, r.word_pl)] = { en, pl, sentEn, sentPl };
        });
        _wordAudioCache = map;
        return map;
      }
      console.warn('[loadWordAudioCache] sentence columns niedostepne, fallback:', error.message);
    } catch(e) { /* fall through */ }
    // Fallback: migracja #41 (bilingual word, bez sentence) — sprobuj wezsze SELECT
    try {
      const { data, error } = await supabase
        .from('word_audio')
        .select('book_id, unit_key, word_pl, audio_url, audio_url_en, audio_url_pl');
      if (!error) {
        _wordAudioBilingual = true;
        _wordAudioSentence  = false;
        const map = {};
        (data || []).forEach(r => {
          const en = r.audio_url_en || r.audio_url || null;
          const pl = r.audio_url_pl || null;
          if (en || pl) map[_waKey(r.book_id, r.unit_key, r.word_pl)] = { en, pl, sentEn: null, sentPl: null };
        });
        _wordAudioCache = map;
        return map;
      }
      console.warn('[loadWordAudioCache] bilingual niedostepne, fallback:', error.message);
    } catch(e) { /* fall through */ }
    // Fallback najstarszy: tylko audio_url (przed #41)
    try {
      const { data, error } = await supabase
        .from('word_audio')
        .select('book_id, unit_key, word_pl, audio_url');
      if (error) {
        console.warn('[loadWordAudioCache] niedostepna:', error.message);
        _wordAudioCache = {};
        _wordAudioBilingual = false;
        _wordAudioSentence  = false;
        return _wordAudioCache;
      }
      _wordAudioBilingual = false;
      _wordAudioSentence  = false;
      const map = {};
      (data || []).forEach(r => {
        if (r.audio_url) map[_waKey(r.book_id, r.unit_key, r.word_pl)] = { en: r.audio_url, pl: null, sentEn: null, sentPl: null };
      });
      _wordAudioCache = map;
      return map;
    } catch (e) {
      console.warn('[loadWordAudioCache] error:', e.message);
      _wordAudioCache = {};
      _wordAudioBilingual = false;
      _wordAudioSentence  = false;
      return _wordAudioCache;
    }
  }

  // Upload Blob (z MediaRecorder) do bucket „word-audio" + zapis URL
  // do tabeli word_audio. Tylko admin / nauczyciel.
  // lang: 'en' | 'pl'.  kind: 'word' (domyslnie) | 'sentence'.
  // Nadpisuje istniejace nagranie tego jezyka+kind. Wymaga migracji:
  //  - 'word' PL: migracja #41 (audio_url_pl)
  //  - 'sentence' (oba): migracja #42 (audio_url_sent_*)
  async function uploadWordAudio(blob, bookId, unitKey, wordPl, lang, kind) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (!blob || !bookId || !unitKey || !wordPl) throw new Error('Niepełne dane.');
    if (blob.size === 0) throw new Error('Pusty plik audio.');
    if (blob.size > 1024 * 1024) throw new Error('Plik za duży (>1MB). Skróć nagranie.');
    const l = (lang === 'pl') ? 'pl' : 'en';
    const isSent = (kind === 'sentence' || kind === 'sent');
    const col = _waCol(l, isSent ? 'sentence' : 'word');
    const ck  = _waCacheKey(l, isSent ? 'sentence' : 'word');

    // Sprawdz wymagane migracje
    if (isSent && _wordAudioSentence === false) {
      throw new Error('Brak migracji #42 — uruchom add-sentence-audio.sql w Supabase, żeby móc nagrywać zdania.');
    }
    if (!isSent && l === 'pl' && _wordAudioBilingual === false) {
      throw new Error('Brak migracji #41 — uruchom add-word-audio-bilingual.sql w Supabase, żeby móc nagrywać PL.');
    }

    // Sprawdz istniejacy wiersz — pobierz wszystkie pathy + audio_url (legacy)
    let existingRow = null;
    try {
      const sel = _wordAudioSentence
        ? 'audio_url, audio_path, audio_path_en, audio_path_pl, audio_path_sent_en, audio_path_sent_pl'
        : (_wordAudioBilingual ? 'audio_url, audio_path, audio_path_en, audio_path_pl' : 'audio_url, audio_path');
      const { data: oldRow } = await supabase.from('word_audio')
        .select(sel)
        .eq('book_id', bookId).eq('unit_key', unitKey).eq('word_pl', wordPl)
        .maybeSingle();
      existingRow = oldRow;
      if (oldRow) {
        const oldPath = oldRow[col.path] || (!isSent && l === 'en' ? oldRow.audio_path : null);
        if (oldPath) await supabase.storage.from('word-audio').remove([oldPath]);
      }
    } catch(e) { /* ignoruj */ }

    // Wygeneruj bezpieczna sciezke. Format znacznika czasu: YYYYMMDDHHmm
    // (lokalny czas) — czytelny w nazwie pliku, sortowalny chronologicznie.
    // Granularnosc minutowa — przy szybkim re-upload tego samego slowa w tej
    // samej minucie Supabase upload(upsert:false) zwroci blad konfliktu,
    // user widzi to wprost.
    const safeWord = (wordPl || 'word').toLowerCase()
      .replace(/[ąćęłńóśźż]/g, c => ({ą:'a',ć:'c',ę:'e',ł:'l',ń:'n',ó:'o',ś:'s',ź:'z',ż:'z'})[c] || c)
      .replace(/[^a-z0-9]/g, '_').substring(0, 40);
    const prefix = isSent ? ('sent_' + l) : l;
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const stamp = '' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + pad(now.getHours()) + pad(now.getMinutes());
    const path = `${bookId}/${unitKey}/${prefix}_${stamp}_${safeWord}.webm`;

    // Upload do Storage
    const { error: upErr } = await supabase.storage
      .from('word-audio')
      .upload(path, blob, { contentType: blob.type || 'audio/webm', upsert: false });
    if (upErr) {
      if (/row-level security|unauthorized|403/i.test(upErr.message)) throw new Error('Nagrywać możesz tylko we własnych podręcznikach.');
      throw new Error('Upload nieudany: ' + upErr.message);
    }

    const { data: urlData } = supabase.storage.from('word-audio').getPublicUrl(path);
    const audioUrl = urlData?.publicUrl;
    if (!audioUrl) throw new Error('Nie udało się uzyskać publicznego URL.');

    // Upsert do tabeli
    const upsertPayload = {
      book_id: bookId,
      unit_key: unitKey,
      word_pl: wordPl,
      uploaded_by: _userId,
      uploaded_at: new Date().toISOString()
    };
    upsertPayload[col.url]  = audioUrl;
    upsertPayload[col.path] = path;
    // Dla wstecznej kompatybilnosci nadpisz stare kolumny gdy zapisujemy EN word
    if (!isSent && l === 'en') {
      upsertPayload.audio_url = audioUrl;
      upsertPayload.audio_path = path;
    } else if (!existingRow || !existingRow.audio_url) {
      // DEFENSIVE: migracja #28 ma NOT NULL na audio_url/audio_path. Gdy zapisujemy
      // PL slowo lub zdanie i wiersz nie istnieje (lub legacy column jest NULL),
      // INSERT zlamie NOT NULL constraint. Wypelniamy legacy kolumny biezacym
      // uploadem jako placeholder — bezpieczne, bo zostana nadpisane przy EN word.
      // Migracja #43 (drop-word-audio-not-null.sql) usuwa NOT NULL, po jej
      // uruchomieniu ten branch nadal dziala poprawnie (po prostu uzupelnia).
      upsertPayload.audio_url  = audioUrl;
      upsertPayload.audio_path = path;
    }
    const { error: dbErr } = await supabase.from('word_audio')
      .upsert(upsertPayload, { onConflict: 'book_id,unit_key,word_pl' });
    if (dbErr) throw new Error('Zapis meta: ' + dbErr.message);

    // Aktualizuj cache
    const k = _waKey(bookId, unitKey, wordPl);
    let cur = _wordAudioCache[k];
    if (typeof cur === 'string') cur = { en: cur, pl: null, sentEn: null, sentPl: null };
    if (!cur || typeof cur !== 'object') cur = { en: null, pl: null, sentEn: null, sentPl: null };
    cur[ck] = audioUrl;
    _wordAudioCache[k] = cur;
    return audioUrl;
  }

  // ── PUBLIC CONTACT FORM (migracja #30) ──────────────────────
  // Wiadomości z publicznego formularza kontaktowego (home.html).
  // INSERT przez anon (z RLS CHECK constraints). SELECT/UPDATE/DELETE
  // wymaga admina.

  // Wysyła wiadomość z formularza. Każdy (w tym anon, niezalogowany)
  // może to wywołać. Rzuca błąd lub zwraca true.
  // payload: { name, email, subject, message }
  //
  // UWAGA: NIE używamy `.select()` po `.insert()` — anon nie ma uprawnień
  // SELECT (RLS), a Supabase domyślnie wykonuje RETURNING po INSERT, co
  // skutkuje błędem „new row violates RLS policy" mimo że INSERT się powiódł.
  // Bez .select() insert idzie cicho i poprawnie.
  async function submitContactForm(payload) {
    const name    = (payload.name || '').trim();
    const email   = (payload.email || '').trim();
    const subject = (payload.subject || '').trim() || null;
    const message = (payload.message || '').trim();
    if (name.length < 2 || name.length > 100) throw new Error('Imię musi mieć 2-100 znaków.');
    if (email.length < 5 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Niepoprawny adres e-mail.');
    if (message.length < 5 || message.length > 5000) throw new Error('Wiadomość musi mieć 5-5000 znaków.');
    if (subject && subject.length > 200) throw new Error('Temat za długi (max 200 znaków).');
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent)
      ? String(navigator.userAgent).substring(0, 300)
      : null;
    const { error } = await supabase.from('public_contact_messages').insert({
      name, email, subject, message, user_agent: ua
    });
    if (error) throw new Error(error.message);
    return true;
  }

  async function adminLoadContactMessages(filter) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    let q = supabase.from('public_contact_messages')
      .select('id, name, email, subject, message, is_read, is_replied, notes, user_agent, created_at')
      .order('created_at', { ascending: false });
    if (filter === 'unread')   q = q.eq('is_read', false);
    if (filter === 'replied')  q = q.eq('is_replied', true);
    if (filter === 'pending')  q = q.eq('is_replied', false);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function adminUpdateContactMessage(messageId, fields) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    if (!messageId) throw new Error('Brak ID wiadomości.');
    const upd = {};
    if (fields.is_read !== undefined)    upd.is_read = !!fields.is_read;
    if (fields.is_replied !== undefined) upd.is_replied = !!fields.is_replied;
    if (fields.notes !== undefined)      upd.notes = fields.notes || null;
    const { error } = await supabase.from('public_contact_messages')
      .update(upd).eq('id', messageId);
    if (error) throw new Error(error.message);
  }

  async function adminDeleteContactMessage(messageId) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    if (!messageId) throw new Error('Brak ID.');
    const { error } = await supabase.from('public_contact_messages')
      .delete().eq('id', messageId);
    if (error) throw new Error(error.message);
  }

  async function countUnreadContactMessages() {
    if (!_profile?.isAdmin) return 0;
    try {
      const { data, error } = await supabase.rpc('count_unread_contact_messages');
      if (error) return 0;
      return Number(data) || 0;
    } catch(e) { return 0; }
  }

  // ═══════════════════════════════════════════════════════════════
  //  SKLEP — produkty cyfrowe + analityka (migracja #49: shop-schema.sql)
  // ═══════════════════════════════════════════════════════════════

  // Lista produktów. all=false → tylko opublikowane (dla gości/uczniów);
  // all=true → wszystkie (admin, do zarządzania). RLS i tak pilnuje dostępu.
  async function shopLoadProducts(all) {
    let q = supabase.from('shop_products').select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (!all) q = q.eq('is_published', true);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Loguje zdarzenie analityczne (fire-and-forget; działa też dla anon).
  // eventType: 'view_shop' | 'view_product' | 'click_download' | 'click_link' | 'click_buy'
  async function shopLogEvent(productId, eventType) {
    const allowed = ['view_shop','view_product','click_download','click_link','click_buy'];
    if (!allowed.includes(eventType)) return;
    try {
      await supabase.from('shop_events').insert({
        product_id: productId || null,
        event_type: eventType,
        path:     (typeof location !== 'undefined') ? location.pathname : null,
        referrer: (typeof document !== 'undefined' && document.referrer) ? document.referrer.substring(0, 500) : null,
        user_id:  _userId || null
      });
    } catch (e) { /* analityka nie może psuć UX */ }
  }

  // Zapis produktu (admin). Z polem id → UPDATE, bez → INSERT.
  async function shopAdminSaveProduct(fields) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    const f = fields || {};
    const slug = (f.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    if (!slug) throw new Error('Podaj identyfikator (slug) produktu.');
    if (!(f.title || '').trim()) throw new Error('Podaj tytuł produktu.');
    const priceZl = Number(f.price_zl);
    const priceGrosze = (!f.is_free && priceZl > 0) ? Math.round(priceZl * 100) : 0;
    const row = {
      slug,
      title:        (f.title || '').trim(),
      short_desc:   (f.short_desc || '').trim() || null,
      long_desc:    (f.long_desc || '').trim() || null,
      category:     (f.category || '').trim() || null,
      audience:     ['teacher','student','both','parent'].includes(f.audience) ? f.audience : 'both',
      cover_emoji:  (f.cover_emoji || '📄').trim(),
      cover_url:    (f.cover_url || '').trim() || null,
      price_grosze: priceGrosze,
      is_free:      !!f.is_free || priceGrosze === 0,
      file_url:     (f.file_url || '').trim() || null,
      external_url: (f.external_url || '').trim() || null,
      badge:        (f.badge || '').trim() || null,
      is_published: !!f.is_published,
      sort_order:   Number.isFinite(+f.sort_order) ? +f.sort_order : 0,
      updated_at:   new Date().toISOString()
    };
    let res;
    if (f.id) {
      res = await supabase.from('shop_products').update(row).eq('id', f.id).select().single();
    } else {
      res = await supabase.from('shop_products').insert(row).select().single();
    }
    if (res.error) throw new Error(res.error.message);
    return res.data;
  }

  async function shopAdminDeleteProduct(id) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    if (!id) throw new Error('Brak ID produktu.');
    const { error } = await supabase.from('shop_products').delete().eq('id', id);
    if (error) throw new Error(error.message);
  }

  // Wgranie pliku do bucketu 'shop-files' → zwraca publiczny URL (admin).
  async function shopUploadFile(file, slug) {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    if (!file) throw new Error('Brak pliku.');
    const safe = (slug || 'plik').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'plik';
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const ts = new Date().toISOString().slice(0,16).replace(/[-:T]/g, '');
    const path = `${safe}/${ts}.${ext}`;
    const { error } = await supabase.storage.from('shop-files').upload(path, file, {
      cacheControl: '3600', upsert: false, contentType: file.type || undefined
    });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from('shop-files').getPublicUrl(path);
    return data.publicUrl;
  }

  // Zagregowane statystyki produktów (admin only) — RPC shop_stats.
  async function shopLoadStats() {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    const { data, error } = await supabase.rpc('shop_stats');
    if (error) throw new Error(error.message);
    let visits = 0;
    try {
      const r = await supabase.rpc('shop_total_visits');
      if (!r.error) visits = Number(r.data) || 0;
    } catch (e) {}
    return { products: data || [], shopVisits: visits };
  }

  // Usuwa nagranie z bazy + Storage. Bez (lang, kind) — kasuje WSZYSTKO
  // (oba jezyki, oba rodzaje) + rekord. Z konkretnym (lang, kind) — kasuje
  // tylko jeden wariant (rekord zostaje gdy inne nagrania nadal istnieja).
  async function deleteWordAudio(bookId, unitKey, wordPl, lang, kind) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    if (!bookId || !unitKey || !wordPl) throw new Error('Niepełne dane.');
    const onlyLang = (lang === 'en' || lang === 'pl') ? lang : null;
    const onlyKind = (kind === 'sentence' || kind === 'sent') ? 'sentence'
                   : (kind === 'word') ? 'word' : null;
    const k = _waKey(bookId, unitKey, wordPl);

    // Pobierz wszystkie pathy
    const sel = _wordAudioSentence
      ? 'audio_path, audio_path_en, audio_path_pl, audio_path_sent_en, audio_path_sent_pl'
      : (_wordAudioBilingual ? 'audio_path, audio_path_en, audio_path_pl' : 'audio_path');
    const { data: row } = await supabase.from('word_audio')
      .select(sel)
      .eq('book_id', bookId).eq('unit_key', unitKey).eq('word_pl', wordPl)
      .maybeSingle();
    if (!row) { delete _wordAudioCache[k]; return; }

    // Zbierz pathy do usuniecia w Storage
    const pathsToRemove = [];
    const wantPair = (l, k2) => (!onlyLang || onlyLang === l) && (!onlyKind || onlyKind === k2);
    if (wantPair('en', 'word')) {
      if (row.audio_path_en) pathsToRemove.push(row.audio_path_en);
      else if (row.audio_path && !onlyLang && !onlyKind) pathsToRemove.push(row.audio_path);
    }
    if (wantPair('pl', 'word')     && row.audio_path_pl)      pathsToRemove.push(row.audio_path_pl);
    if (wantPair('en', 'sentence') && row.audio_path_sent_en) pathsToRemove.push(row.audio_path_sent_en);
    if (wantPair('pl', 'sentence') && row.audio_path_sent_pl) pathsToRemove.push(row.audio_path_sent_pl);
    if (pathsToRemove.length) {
      try { await supabase.storage.from('word-audio').remove(pathsToRemove); } catch(e) {}
    }

    if (onlyLang || onlyKind) {
      // Update tylko wybrane wpisy (nie pelne DELETE rekordu)
      const upd = {};
      if (wantPair('en', 'word'))     { upd.audio_url_en      = null; upd.audio_path_en      = null; upd.audio_url = null; upd.audio_path = null; }
      if (wantPair('pl', 'word'))     { upd.audio_url_pl      = null; upd.audio_path_pl      = null; }
      if (wantPair('en', 'sentence')) { upd.audio_url_sent_en = null; upd.audio_path_sent_en = null; }
      if (wantPair('pl', 'sentence')) { upd.audio_url_sent_pl = null; upd.audio_path_sent_pl = null; }
      const { error } = await supabase.from('word_audio')
        .update(upd)
        .eq('book_id', bookId).eq('unit_key', unitKey).eq('word_pl', wordPl);
      if (error) throw new Error(error.message);
      // Cache update
      const cur = _wordAudioCache[k];
      if (cur && typeof cur === 'object') {
        if (wantPair('en', 'word'))     cur.en     = null;
        if (wantPair('pl', 'word'))     cur.pl     = null;
        if (wantPair('en', 'sentence')) cur.sentEn = null;
        if (wantPair('pl', 'sentence')) cur.sentPl = null;
        if (!cur.en && !cur.pl && !cur.sentEn && !cur.sentPl) delete _wordAudioCache[k];
      } else {
        // stary cache (string lub puste) — usun wszystko
        delete _wordAudioCache[k];
      }
      return;
    }

    // Pelne skasowanie (bez filtra lang/kind)
    const { error } = await supabase.from('word_audio')
      .delete()
      .eq('book_id', bookId).eq('unit_key', unitKey).eq('word_pl', wordPl);
    if (error) throw new Error(error.message);
    delete _wordAudioCache[k];
  }

  // ── AUDIO STATS + ORPHAN CLEANUP (migracja #44, admin only) ────
  // Zwraca rozbudowany raport: liczby nagran per (kind, lang), rozmiar
  // Storage per podrecznik, top podrecznikow z najwiecej nagran.
  async function loadAudioStats() {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    // 1) Liczby z tabeli word_audio
    const counts = { wordEn: 0, wordPl: 0, sentEn: 0, sentPl: 0 };
    const perBookCount = {};
    try {
      const { data: rows, error } = await supabase
        .from('word_audio')
        .select('book_id, audio_url, audio_url_en, audio_url_pl, audio_url_sent_en, audio_url_sent_pl');
      if (error) throw new Error(error.message);
      (rows || []).forEach(r => {
        const hWordEn = !!(r.audio_url_en || r.audio_url);
        const hWordPl = !!r.audio_url_pl;
        const hSentEn = !!r.audio_url_sent_en;
        const hSentPl = !!r.audio_url_sent_pl;
        if (hWordEn) counts.wordEn++;
        if (hWordPl) counts.wordPl++;
        if (hSentEn) counts.sentEn++;
        if (hSentPl) counts.sentPl++;
        const total = (hWordEn?1:0) + (hWordPl?1:0) + (hSentEn?1:0) + (hSentPl?1:0);
        if (total > 0) perBookCount[r.book_id] = (perBookCount[r.book_id] || 0) + total;
      });
    } catch(e) {
      console.warn('[loadAudioStats] word_audio:', e.message);
    }

    // 2) Storage stats z RPC (migracja #44)
    let storageBookStats = [];
    let totalBytes = 0;
    let totalFiles = 0;
    try {
      const { data, error } = await supabase.rpc('audio_storage_stats');
      if (error) throw new Error(error.message);
      storageBookStats = (data || []).map(r => ({
        bookId: r.book_id, files: Number(r.file_count) || 0, bytes: Number(r.total_bytes) || 0
      }));
      storageBookStats.forEach(r => { totalBytes += r.bytes; totalFiles += r.files; });
    } catch(e) {
      console.warn('[loadAudioStats] storage RPC niedostepna (potrzebna migracja #44):', e.message);
    }

    // 3) Top 5 podrecznikow z najwiecej nagran (wg liczby w word_audio)
    const top = Object.entries(perBookCount)
      .map(([bookId, count]) => ({ bookId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      counts: { ...counts, total: counts.wordEn + counts.wordPl + counts.sentEn + counts.sentPl },
      storage: { totalBytes, totalFiles, perBook: storageBookStats },
      topBooks: top
    };
  }

  // Lista osieroconych plikow (w Storage, nie w word_audio.audio_path*).
  async function loadAudioOrphans() {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    const { data, error } = await supabase.rpc('audio_orphan_files');
    if (error) throw new Error(error.message);
    return (data || []).map(r => ({
      name: r.name,
      bytes: Number(r.size_bytes) || 0,
      createdAt: r.created_at
    }));
  }

  // Usuwa wszystkie osierocone pliki (batch po 100, Storage API limit).
  // Zwraca {requested, deleted}.
  async function deleteAudioOrphans() {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    const orphans = await loadAudioOrphans();
    if (!orphans.length) return { requested: 0, deleted: 0 };
    const paths = orphans.map(o => o.name);
    let deleted = 0;
    for (let i = 0; i < paths.length; i += 100) {
      const batch = paths.slice(i, i + 100);
      try {
        const { data, error } = await supabase.storage.from('word-audio').remove(batch);
        if (!error) deleted += (data ? data.length : batch.length);
        else console.warn('[deleteAudioOrphans] batch error:', error.message);
      } catch(e) { console.warn('[deleteAudioOrphans] batch ex:', e.message); }
    }
    return { requested: paths.length, deleted };
  }

  async function adminCreateUser(username, password) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    const { data, error } = await supabase.rpc('admin_create_user', {
      p_username: username, p_password: password
    });
    if (error) throw new Error(error.message);
    // Zapisz twórcę, żeby nauczyciel widział "swoich" uczniów.
    const newUserId = (data && data.user_id) || data;
    if (newUserId && typeof newUserId === 'string') {
      try { await supabase.rpc('set_profile_creator', { p_user_id: newUserId }); } catch(e) {}
    }
    return data; // returns new user UUID (lub obiekt {user_id})
  }

  async function adminDeleteUser(userId) {
    if (!_profile?.isAdmin && !_profile?.isTeacher) throw new Error('Brak uprawnień');
    // Zdjęcie profilowe usuwamy ze Storage, póki konto jeszcze istnieje (#62).
    try { await clearUserAvatar(userId); } catch(e) {}
    try { if (_hasUserBg) await deleteUserBackgrounds(userId); } catch(e) {}   // 🖼️ #103
    const { error } = await supabase.rpc('admin_delete_user', { target_user_id: userId });
    if (error) throw new Error(error.message);
    // Konta usunięte kaskadowo (np. opiekun) — pliki z kolejki sprząta admin.
    if (_profile?.isAdmin) { try { await purgeAvatars(); } catch(e) {} }
  }

  // Statystyki logowań (admin) — mapa userId -> { lastSignIn, authCreated }.
  // Czyta auth.users.last_sign_in_at przez RPC (migracja #53). Zwraca {} gdy
  // brak migracji / brak uprawnień, żeby UI nie wywalało się bez tych danych.
  async function adminLoginStats() {
    if (!_profile?.isAdmin && !_profile?.isTeacher) return {};
    try {
      const { data, error } = await supabase.rpc('admin_login_stats');
      if (error) { console.warn('[admin_login_stats]', error.message); return {}; }
      const map = {};
      (data || []).forEach(r => {
        map[r.user_id] = { lastSignIn: r.last_sign_in_at || null, authCreated: r.auth_created_at || null };
      });
      return map;
    } catch(e) { console.warn('[admin_login_stats]', e.message || e); return {}; }
  }

  function getUserId() { return _userId; }

  // ═══════════════════════════════════════════════════════════════
  //  ACTIVITY TRACKING — sesje aktywności + odpowiedzi na słowa
  // ═══════════════════════════════════════════════════════════════
  //  Liczymy tylko CZAS AKTYWNY: jeśli użytkownik nie ruszał myszą
  //  ani klawiaturą >60s, sekundy nie są dodawane (mógł odejść od
  //  komputera). Sesja ma start (klient) i end (klient) — przy
  //  zamknięciu strony korzystamy z fetch keepalive jako fallback.
  //
  //  Wymaga migracji add-activity-tracking.sql (RPC log_activity_event).
  // ═══════════════════════════════════════════════════════════════
  let _activity = {
    cur: null,            // { activity, bookId, unitKey, startedAt, lastActiveAt, secondsActive, meta }
    tickHandle: null,
    accessToken: null     // do fetch keepalive na pagehide
  };

  function _bumpActivity() {
    if (_activity.cur) _activity.cur.lastActiveAt = Date.now();
  }

  function startActivity(activity, opts) {
    if (!activity) return;
    if (_activity.cur) {
      // Domknij poprzednią
      endActivity();
    }
    _activity.cur = {
      activity,
      bookId: (opts && opts.bookId) || null,
      unitKey: (opts && opts.unitKey) || null,
      startedAt: Date.now(),
      lastActiveAt: Date.now(),
      secondsActive: 0,
      meta: (opts && opts.meta) || null
    };
    if (_activity.tickHandle) clearInterval(_activity.tickHandle);
    _activity.tickHandle = setInterval(() => {
      const c = _activity.cur;
      if (!c) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      const idleMs = Date.now() - c.lastActiveAt;
      if (idleMs <= 60000) c.secondsActive++;
    }, 1000);
  }

  async function endActivity(extraMeta) {
    const c = _activity.cur;
    if (!c) return;
    if (_activity.tickHandle) { clearInterval(_activity.tickHandle); _activity.tickHandle = null; }
    const seconds = c.secondsActive;
    const meta = Object.assign({}, c.meta || {}, extraMeta || {});
    _activity.cur = null;
    if (!_userId) return;
    if (seconds < 3) return; // nie loguj migotów
    try {
      await supabase.rpc('log_activity_event', {
        p_kind: 'session',
        p_activity: c.activity,
        p_book_id: c.bookId,
        p_unit_key: c.unitKey,
        p_seconds_active: seconds,
        p_meta: meta
      });
    } catch(e) { /* graceful — migracja może nie być uruchomiona */ }
  }

  async function logActivityOpen(activity, bookId, unitKey, meta) {
    if (!_userId) return;
    try {
      await supabase.rpc('log_activity_event', {
        p_kind: 'game_open',
        p_activity: activity || null,
        p_book_id: bookId || null,
        p_unit_key: unitKey || null,
        p_seconds_active: 0,
        p_meta: meta || null
      });
    } catch(e) {}
  }

  async function logWordAnswer(bookId, unitKey, wordPl, wordEn, correct, extra) {
    _bumpActivity();
    if (!_userId) return;
    try {
      await supabase.rpc('log_activity_event', {
        p_kind: correct ? 'word_correct' : 'word_wrong',
        p_activity: (extra && extra.activity) || (_activity.cur && _activity.cur.activity) || null,
        p_book_id: bookId || null,
        p_unit_key: unitKey || null,
        p_seconds_active: 0,
        p_meta: Object.assign({ pl: wordPl || null, en: wordEn || null }, extra || {})
      });
    } catch(e) {}
  }

  async function loadStudentActivity(userId, days) {
    const d = days || 30;
    const since = new Date(Date.now() - d * 86400000).toISOString();
    const { data, error } = await supabase
      .from('activity_events')
      .select('id, ts, kind, activity, book_id, unit_key, seconds_active, meta')
      .eq('user_id', userId)
      .gte('ts', since)
      .order('ts', { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return data || [];
  }

  // Globalne czyszczenie wpisow >60 dni (tylko admin). Klient-side
  // wywoluje raz dziennie przy logowaniu admina — patrz app.html.
  async function cleanupOldActivityEvents() {
    if (!_profile?.isAdmin) throw new Error('Tylko administrator.');
    const { data, error } = await supabase.rpc('cleanup_old_activity_events');
    if (error) throw new Error(error.message);
    return data || 0;
  }

  async function loadStudentWordStats(userId, days) {
    const d = days || 60;
    const since = new Date(Date.now() - d * 86400000).toISOString();
    const { data, error } = await supabase
      .from('activity_events')
      .select('kind, book_id, unit_key, meta')
      .eq('user_id', userId)
      .gte('ts', since)
      .in('kind', ['word_correct', 'word_wrong'])
      .limit(2000);
    if (error) throw new Error(error.message);
    const map = new Map();
    (data || []).forEach(ev => {
      const pl = ev.meta && ev.meta.pl;
      const en = ev.meta && ev.meta.en;
      if (!pl && !en) return;
      const key = (pl || '') + '|' + (en || '');
      if (!map.has(key)) map.set(key, { pl: pl || '', en: en || '', book_id: ev.book_id, unit_key: ev.unit_key, correct: 0, wrong: 0 });
      const r = map.get(key);
      if (ev.kind === 'word_correct') r.correct++; else r.wrong++;
    });
    return Array.from(map.values());
  }

  // Globalne nasłuchy aktywności + cache tokenu do fetch keepalive
  (function _initActivityListeners() {
    if (typeof document === 'undefined') return;
    ['mousemove', 'keydown', 'click', 'touchstart', 'wheel'].forEach(evt => {
      document.addEventListener(evt, _bumpActivity, { passive: true });
    });
    // Cache access tokena (do beacona przy zamknięciu strony)
    if (typeof window !== 'undefined' && window.supabase && window.supabase.auth) {
      try {
        window.supabase.auth.onAuthStateChange((_event, session) => {
          _activity.accessToken = session && session.access_token || null;
        });
      } catch(e) {}
    }
    // Pagehide — domknij sesję przez fetch keepalive
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => {
        const c = _activity.cur;
        if (!c || !_userId || c.secondsActive < 3) return;
        try {
          const tok = _activity.accessToken;
          fetch((typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : '') + '/rest/v1/rpc/log_activity_event', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : ''),
              'Authorization': 'Bearer ' + (tok || (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '')),
              'Prefer': 'return=minimal'
            },
            body: JSON.stringify({
              p_kind: 'session',
              p_activity: c.activity,
              p_book_id: c.bookId,
              p_unit_key: c.unitKey,
              p_seconds_active: c.secondsActive,
              p_meta: c.meta
            }),
            keepalive: true
          }).catch(() => {});
        } catch(e) {}
      });
    }
  })();

  // ═══════════════════════════════════════════════════════════════
  //  „🟢 TERAZ NA SOWICH FISZKACH" — bieżąca aktywność (migracja #83
  //  user-presence.sql). Aplikacja zgłasza ekran / tryb nauki / grę:
  //  od razu po zmianie (debounce), potem co 30 s — tylko gdy karta jest
  //  widoczna. Karta w tle → jeden sygnał 'hidden'; brak ruchu > 2 min →
  //  'idle'; zamknięcie strony → presence_leave (fetch keepalive).
  //  Bez migracji: pierwszy błąd „brak funkcji" wyłącza moduł (bez spamu).
  //  Gość nic nie wysyła (brak _userId).
  // ═══════════════════════════════════════════════════════════════
  const PRESENCE_BEAT_MS = 90000;      // co 90 s (mały serwer Supabase — mniej zapisów); okno „online” = 3 min
  const PRESENCE_IDLE_MS = 120000;
  const _pres = {
    info: null, key: '', sent: '',       // bieżący stan + ostatnio wysłany podpis (stan|widoczność)
    provider: null,                       // funkcja z app.html zwracająca aktualny stan
    debounce: null, beat: null,
    missing: false, busy: false, again: false,
    lastInput: Date.now()
  };

  function _presMissing(error) {
    return !!error && /PGRST202|42883|42501|Could not find the function|function .*presence_.* does not exist|permission denied for function presence_/i
      .test((error.code || '') + ' ' + (error.message || ''));
  }
  function _presStr(v, max) {
    if (v === null || v === undefined) return null;
    const s = String(v).replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
    return s ? s.slice(0, max) : null;
  }
  function _presNorm(info) {
    info = info || {};
    return {
      page:     _presStr(info.page, 60),
      activity: _presStr(info.activity, 60),
      label:    _presStr(info.label, 200),
      book:     _presStr(info.book, 80),
      unit:     _presStr(info.unit, 80)
    };
  }
  function _presVisState() {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return 'hidden';
    return (Date.now() - _pres.lastInput > PRESENCE_IDLE_MS) ? 'idle' : 'active';
  }
  // true = stan się zmienił
  function _presSetInfo(info) {
    const n = _presNorm(info);
    const key = JSON.stringify(n);
    const changed = key !== _pres.key;
    _pres.info = n; _pres.key = key;
    return changed;
  }
  function _presRefresh() {
    if (!_pres.provider) return;
    try { const i = _pres.provider(); if (i) _presSetInfo(i); } catch(e) {}
  }
  async function _presSend() {
    if (_pres.missing || !_userId || !_pres.info) return;
    if (_pres.busy) { _pres.again = true; return; }
    const st = _presVisState();
    const i = _pres.info;
    _pres.busy = true;
    try {
      const { error } = await supabase.rpc('presence_ping', {
        p_page: i.page, p_activity: i.activity, p_label: i.label,
        p_book: i.book, p_unit: i.unit, p_state: st
      });
      if (error) { if (_presMissing(error)) _presStop(); }
      else _pres.sent = _pres.key + '|' + st;
    } catch(e) { /* sieć — kolejny sygnał za 90 s */ }
    finally {
      _pres.busy = false;
      if (_pres.again && !_pres.missing) { _pres.again = false; setTimeout(_presSend, 250); }
    }
  }
  function _presStop() {
    _pres.missing = true;
    clearTimeout(_pres.debounce);
    if (_pres.beat) { clearInterval(_pres.beat); _pres.beat = null; }
  }
  function _presStartBeat() {
    if (_pres.beat || _pres.missing || typeof window === 'undefined') return;
    _pres.beat = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      _presRefresh();
      _presSend();
    }, PRESENCE_BEAT_MS);
  }

  // Zgłoś bieżącą czynność: { page, activity, label, book, unit }.
  // Ten sam stan nie jest wysyłany ponownie (poza sygnałem co 90 s).
  function presencePing(info) {
    if (!info || _pres.missing) return;
    if (_presSetInfo(info) || !_pres.sent) {
      clearTimeout(_pres.debounce);
      _pres.debounce = setTimeout(_presSend, 700);
    }
    _presStartBeat();
  }
  // app.html podaje funkcję, która zwraca aktualny stan — sygnał co 90 s
  // i powrót karty z tła czytają z niej świeże dane.
  function presenceSetProvider(fn) {
    _pres.provider = (typeof fn === 'function') ? fn : null;
    _presStartBeat();
  }
  // Wyjście. keepalive=true przy zamykaniu strony (fetch przeżywa unload).
  async function presenceLeave(keepalive) {
    if (_pres.missing || !_userId || !_pres.sent) return;
    clearTimeout(_pres.debounce);
    _pres.sent = '';
    if (keepalive) {
      try {
        const tok = _activity.accessToken;
        if (!tok || typeof SUPABASE_URL === 'undefined') return;
        fetch(SUPABASE_URL + '/rest/v1/rpc/presence_leave', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : ''),
            'Authorization': 'Bearer ' + tok,
            'Prefer': 'return=minimal'
          },
          body: '{}',
          keepalive: true
        }).catch(() => {});
      } catch(e) {}
      return;
    }
    try { await supabase.rpc('presence_leave'); } catch(e) {}
  }
  // Admin / nauczyciel / opiekun: kto miał sygnał w ostatnich N minutach.
  // null = brak migracji #83.
  async function loadOnlineNow(minutes) {
    if (!_userId) return [];
    const { data, error } = await supabase.rpc('presence_online', { p_minutes: minutes || 3 });
    if (error) {
      if (_presMissing(error)) return null;
      throw new Error(error.message);
    }
    return data || [];
  }

  (function _initPresenceListeners() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const bump = () => {
      const wasIdle = Date.now() - _pres.lastInput > PRESENCE_IDLE_MS;
      _pres.lastInput = Date.now();
      if (wasIdle && _pres.info && !_pres.missing) { _presRefresh(); _presSend(); }
    };
    ['pointerdown', 'mousemove', 'keydown', 'touchstart', 'wheel'].forEach(evt =>
      document.addEventListener(evt, bump, { passive: true, capture: true }));
    document.addEventListener('visibilitychange', () => {
      if (_pres.missing || !_pres.info) return;
      if (document.visibilityState === 'visible') { _pres.lastInput = Date.now(); _presRefresh(); }
      _presSend();
    });
    window.addEventListener('pagehide', () => { presenceLeave(true); });
    // Powrót z pamięci podręcznej przeglądarki (wstecz/dalej) — znowu jesteśmy.
    window.addEventListener('pageshow', (e) => {
      if (e && e.persisted && _pres.info && !_pres.missing) { _presRefresh(); _presSend(); }
    });
  })();

  // ─── PUBLICZNE API ───────────────────────────────────────────
  return {
    // init / auth
    init,
    flush,
    login,
    register,
    logout,
    // odczyt
    getAccounts,
    getUser,
    // xp
    setXP,
    gainXP,
    setXpSyncHandler,
    // postęp
    saveUnitProgress,
    getUnitProgress,
    getUnitProgressKeys,
    setStateAligner,
    getAdminShifts,
    applyAdminTo: ids => _applyAdminData(ids),   // 📦 słówka z data-wyd.js doszły po starcie
    hasMergeSave: () => _hasMergeSave,
    getReviewQueue,
    getDueForecast,
    getDueIndicesForUnit,
    getBookProgress,
    // seria
    updateStreak,
    // 📅 kalendarz nauki + ❄️ ochrona serii (#118)
    loadStudyCalendar,
    loadClassStudyGrid,
    hasStudyDays,
    dropStudyCalendarCache: _calCacheDrop,
    // statystyki
    recordAnswer,
    // dzienny xp
    getDailyXP,
    addDailyXP,
    // odznaki
    unlockAchievement,
    getAchievements,
    // speed
    saveSpeedScore,
    getSpeedBest,
    // admin
    isAdmin,
    isDemoAccount,          // 🔒 konto demonstracyjne „uczen” (#112)
    demoMessage: DEMO_MSG,
    isTeacher,
    getUserPlan,
    getHidePremiumBanners,
    setUserPlan,
    adminSetAccount,
    adminSetPlanMany,
    adminSetHideBannersMany,
    addAdminRequest,
    getAdminRequests,
    approveAdminRequest,
    adminListAdmins, adminSetAdmin, loadAdminAudit,
    rejectAdminRequest,
    getPendingRequestsCount,
    // zdania przykładowe
    loadSentences,
    getSentence,
    loadWordHints,
    getWordHint,
    saveWordHint,
    getOriginalPl,
    isProfileLoaded,
    getBookPrefs,
    isBookIgnored,
    isBookLearning,
    setBookPref,
    deleteBookProgress,
    saveSentence,
    loadContexts,
    getContexts,
    hasContexts,
    saveContexts,
    // admin — treść
    loadAdminData,
    adminAddWord,
    adminAddWords, adminDeleteWords, adminMoveWords, adminSwapWords, adminLastBatch, bookFileCheck, adminImportBook,
    adminEditWord,
    adminSetSentence,
    adminWordInfo,
    adminDeleteWord,
    adminAddBook,
    adminEditBook,
    adminDeleteBook,
    adminAddUnit,
    adminEditUnit,
    adminDeleteUnit,
    // admin — dostęp do podręczników
    getUserBooks,
    adminLoadUserBooks,
    adminLoadUserBooksMany,
    adminSetUserBooks,
    adminReplaceBooksMany,
    adminGrantBookAccess,
    adminRevokeBookAccess,
    adminListUsersWithBook,
    getBookAccessOverrides,
    loadBookAccessOverrides,
    adminSaveBookAccessOverride,
    adminClearBookAccessOverride,
    getWordAudioCache,
    getWordAudioUrl,
    loadWordAudioCache,
    uploadWordAudio,
    deleteWordAudio,
    getDictImagesCache,
    getWordImageUrl,
    loadDictImagesCache,
    loadAudioStats,
    loadAudioOrphans,
    deleteAudioOrphans,
    submitContactForm,
    adminLoadContactMessages,
    adminUpdateContactMessage,
    adminDeleteContactMessage,
    countUnreadContactMessages,
    shopLoadProducts,
    shopLogEvent,
    shopAdminSaveProduct,
    shopAdminDeleteProduct,
    shopUploadFile,
    shopLoadStats,
    adminCreateUser,
    adminDeleteUser,
    adminLoginStats,
    // admin — klasy
    loadAllProfiles,
    findProfileByUsername,
    deleteOwnAccount,
    // book notes (admin) — od migracji #39 wspierają argument visibility ('public'/'private')
    loadBookNote,
    loadBookNotesBoth,
    getPetServer,
    savePetServer,
    pushSubscribe, pushUpdate, pushUnsubscribe, pushTest,
    aiCall,
    loadGrammarSets,
    myBooksLoad, myBookSave, myBookDelete,   // ✏️ Moje podręczniki (#109)
    wordListsLoad, wordListSave, wordListDelete,   // 📌 Moje listy (#120)
    saveGrammarSet,
    deleteGrammarSet,
    loadReadingSets, saveReadingSet, deleteReadingSet, setContentShared,
    loadReviewQueue, reviewContent, contentReviewCounts, loadTaskBank,
    aiCostStats, loadAiConfig, saveAiLimit, saveAiSetting,
    loadAiChatLogs, deleteAiChatLogs, aiChatFlaggedCount, markAiChatLogsReviewed, loadMyAiDiary,
    loadPetPhrases, savePetPhrases, deletePetPhrases,
    loadClassPets,
    petReact,
    petReactSentToday,
    loadPetInbox,
    loadStudentNotes,
    loadMyStudentNotes,
    saveStudentNote,
    has125, hasWordHomework, homeworkSync, classHomework, classReport, classHardWords, classCode, classCodeInfo, classJoin, classLeave, myClasses, classMembersViaCode,
    getClassGoal, setClassGoal, getMyPassSelf, changeMyPassword, setStudentsPassSelf, purgeOldPasswords, loadExamPlans, saveExamPlan, deleteExamPlan, loadSelfcheck, saveSelfcheck,
    logAppError, loadAppErrors, clearAppErrors,
    deleteStudentNote,
    setStudentNoteDone,
    hasHomeworkTasks, loadTaskAssignments, submitStudentTask, markStudentNotesSeen, loadTaskSet,
    hasStartMode, getMyStartMode, setStudentsStartMode,
    hasGamesFree, getMyGamesFree, setStudentsGamesFree,
    hasOpenModes, getMyOpenModes, setStudentsOpenModes, getMyTypedToday,
    saveBookNote,
    deleteBookNote,
    // book access requests
    requestBookAccess,
    listMyBookAccessRequests,
    listAllBookAccessRequests,
    approveBookAccessRequest,
    rejectBookAccessRequest,
    countPendingBookAccessRequests,
    // word error reports
    createWordErrorReport,
    listWordErrorReports,
    resolveWordErrorReport,
    deleteWordErrorReport,
    countPendingWordErrorReports,
    // parent/opiekun
    isParent,
    isPremium,
    isPromoActive,
    getPromoEndDate,
    getPlanExpiryInfo,
    hasUsedTrial,
    activateTrialIfEligible,
    downgradePlanIfExpired,
    adminExtendPremium,
    adminGrantTrial,
    adminSetHideBanners,
    // Live games (multiplayer)
    createLiveGame,
    joinLiveGame,
    getLiveGame,
    getLiveGamePlayers,
    subscribeLiveGame,
    subscribeLiveGamePlayers,
    unsubscribeLive,
    updateLiveGameStatus,
    deleteLiveGame,
    kickLivePlayer,
    // Live games — Faza 2 (mechanika Quiz)
    submitLiveAnswer,
    getLiveAnswersForQuestion,
    getLiveLeaderboard,
    startLiveGameRound,
    nextLiveQuestion,
    finishLiveGame,
    liveGameRematch,
    // Live games — Faza 3 (mini-gry Live)
    updateLivePlayerScore,
    getFreeLimits,
    getDailyXpHistory,
    logStudyMinutes,
    logTypedDay,
    claimTypedDay,       // ✅ dzień „Wpisz” sprawdzany w bazie (#94)
    logTypedAnswer,
    loadTypedAnswers,
    loadDisabledWeeks,
    setDisabledWeek,
    getMyUserLabels,
    getUserLabel,
    getUserPrivateNote,
    setUserLabel,
    deleteUserLabel,
    getInactiveStudents,
    getInactiveChildren,
    autoDeleteInactiveUsers,
    listMyChildren, childrenWeek,
    fetchProfileById,
    findUserByUsername,
    addChildByCode,
    parentCodeCreate,
    parentCodeGet,
    parentCodeRevoke,
    loadMyParents,
    removeChild,
    loadParentChildLinksForChildren,
    loadClassLeaderboard,
    loadClassRankings,
    loadMyClassRankings,
    loadStaffRankClasses,
    loadStaffClassRankings,
    friendCodeGet, friendCodeNew, friendInvite, friendInviteByCode, friendRespond,
    friendRemove, loadMyFriends, friendSearch, friendPendingCount,
    loadClassRankingLinks,
    saveClassRankingLinks,
    getMyNickname,
    quizCreate, quizGet, quizDelete, quizTeacherList, quizResults, quizOverride,
    quizClose, quizExtend, quizStart, quizSave, quizSubmit, quizMyList,
    getMyAvatarUrl,
    uploadMyAvatar,
    removeMyAvatar,
    clearUserAvatar,
    loadClassAvatars,
    touchLastSeen,
    flushGameSessions,
    loadGlobalLeaderboard,
    loadGameSessions,
    purgeAvatars,
    // 🖼️ Własne tło (#103)
    hasUserBackgrounds, getMyBackgroundInfo, listMyBackgrounds, addMyBackground, deleteBackground,
    payConfig, payCheckout, payLinkCreate, redeemPremiumCode, payMyOrders, myPremiumHistory, refreshMyPlan,
    getPlanExpiresAt, isPlanPermanent, payMyStudents,
    payAdminOrders, payAdminSetPlan, payAdminSetOpenFrom, payAdminCreateCodes, payAdminCodes,
    deleteUserBackgrounds, setMyBackground, getBackgroundFx, setMyBackgroundFx, downloadBackground, signedBackgroundUrls, listStudentBackgrounds,
    purgeUserBackgrounds,
    setMyNickname,
    clearUserNickname,
    loadClassNicknames,
    duelSearchPlayers,
    duelCreate,
    duelMyInvites,
    duelGet,
    duelRespond,
    duelCancel,
    duelAnswer,
    // wiadomości nauczyciela + zaproszenia na żywo (#87)
    getBackupAge,         // 💾 wiek kopii zapasowej (#124)
    teacherMessageSend,
    teacherMessagesSent,
    teacherMessageMark,
    liveInbox,
    duelState,
    duelAnswer2,
    duelLeave,
    subscribeInbox,
    unsubscribeInbox,
    recordBestCombo,
    reportFastAnswers,   // 🛡️ strażnik XP (#93)
    xpGuardList,
    xpAdjustHistory,
    adminAdjustXp,
    reportLearningFlags,     // 🛡️ uczciwa nauka (#94)
    learningFlagsNewCount,
    markLearningFlagsSeen,
    classLearningFlags,
    logStudyActions,         // 📜 przebieg nauki ucznia (#96)
    adminSetStats,           // ✏️ ustaw statystyki ucznia (#97)
    accountCall,             // 🔑 odzyskiwanie hasła e-mailem (#98, Edge Function „account”)
    teacherCompleteUnits,    // ✅ zaliczenie rozdziałów na 100% (#99)
    teacherUnignoreWords,    // ↩️ przywrócenie słówek z „🙈 Ignoruj” ucznia (#108)
    penalizeJunkXp,          // 🧹 −5 XP za byle co (#97)
    studentActionDays,
    studentActionLog,
    updateWellLearned,
    logDailyWords,
    listClassChallenges,
    getChallengeProgress,
    createChallenge,
    deleteChallenge,
    listMyActiveChallenges,
    loadChildActiveChallenges,
    loadAdminStats,
    loadDialogsForBook, hasDialogScope,
    saveDialog,
    deleteDialog,
    parentAssignBookToChild,
    parentUnassignBookFromChild,
    getChildUserBooks,
    // messages/konwersacje
    createConversation,
    listMyConversations,
    listAllConversations,
    getConversationMessages,
    replyToConversation,
    closeConversation,
    countOpenConversations,
    // bulk student creation
    bulkCreateStudentsForClass,
    adminLinkParentToStudent,
    createSingleStudentForClass,
    adminBulkCreateTeachers,
    adminResetUserPassword,
    // activity tracking
    startActivity,
    endActivity,
    logActivityOpen,
    logWordAnswer,
    loadStudentActivity,
    loadStudentWordStats,
    cleanupOldActivityEvents,
    // „🟢 Teraz online" (#83)
    presencePing,
    presenceSetProvider,
    presenceLeave,
    loadOnlineNow,
    // teacher sets
    teacherLoadMySets,
    adminLoadAllTeacherSets,
    teacherGetSet,
    teacherCreateSet,
    teacherUpdateSet,
    teacherDeleteSet,
    teacherLoadWords,
    teacherAddWord,
    teacherAddWordsBulk,
    teacherUpdateWord,
    teacherDeleteWord,
    teacherLoadAssignments,
    teacherAssignSet,
    teacherUnassignSet,
    loadUserProgress,
    loadClasses,
    saveClass,
    deleteClass,
    addClassMember,
    removeClassMember,
    getUserId,
    // 📶 tryb offline (PWA)
    isOffline: () => _offline,
    offlineInfo,
    syncNow: () => _offSync()
  };

})();

// `const` na najwyższym poziomie nie trafia na window — moduły sprawdzające
// `window.DB` (pupil, mapa wiedzy, wyzwania, ranking ucznia) bez tego nie działały.
window.DB = DB;
