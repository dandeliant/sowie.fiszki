/* 📷 Test Skaner — dostęp dla kont nauczyciela, opiekuna i administratora Sowich Fiszek.
   Ładowany w <head> generatora i skanera PO supabase-js i supabase-config.js (window.supabase = klient).
   Do czasu sprawdzenia konta treść strony jest ukryta (klasa ts-locked na <html>).
   Rola zapamiętana na 12 h (localStorage 'fiszki_ts_ok') — bez zapytania do bazy przy każdym wejściu,
   a w klasie bez internetu skaner działa dalej. Zdjęcia i wyniki nie trafiają do bazy.
   window.TSGate.ready → Promise { uid, admin, teacher, parent, premium, ai, online } po odblokowaniu
   (Kreator testów: zapis testów na koncie, AI — admin albo nauczyciel Premium; Premium jak db.js isPremium():
   promocja do 31.01.2027 albo plan premium / teacher niewygasły). */
(function () {
  'use strict';
  var html = document.documentElement;
  var OK_KEY = 'fiszki_ts_ok', TTL = 12 * 3600 * 1000;
  var PROMO_END = new Date('2027-02-01T00:00:00').getTime();   // jak db.js isPromoActive()
  var resolveReady;
  window.TSGate = { info: null, ready: new Promise(function (res) { resolveReady = res; }) };
  function roleInfo(uid, p, online) {
    p = p || {};
    var exp = p.exp ? new Date(p.exp).getTime() : 0;
    var premium = !!(p.a || Date.now() < PROMO_END || ((p.plan === 'premium' || p.plan === 'teacher') && (!exp || exp > Date.now())));
    return { uid: uid, admin: !!p.a, teacher: !!p.t, parent: !!p.p, premium: premium, ai: !!(p.a || (p.t && premium)), online: !!online };
  }
  html.classList.add('ts-locked');

  var css = document.createElement('style');
  css.textContent =
    'html.ts-locked body>*:not(#tsGate){display:none!important}' +
    '#tsGate{max-width:520px;margin:12vh auto 0;padding:26px 22px;border-radius:22px;text-align:center;' +
    'background:rgba(255,255,255,.07);border:1.5px solid rgba(255,255,255,.14);box-shadow:0 14px 40px rgba(0,0,0,.3);' +
    'font-family:Nunito,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#e8e8ff}' +
    '#tsGate .ic{font-size:3rem;line-height:1}#tsGate h1{margin:12px 0 8px;font-size:1.35rem;font-weight:900;color:#ffd166}' +
    '#tsGate p{margin:0 0 18px;line-height:1.5;color:rgba(232,232,255,.78)}' +
    '#tsGate .row{display:flex;flex-direction:column;gap:10px}' +
    '#tsGate a,#tsGate button{display:block;min-height:50px;padding:14px 16px;border-radius:16px;font:inherit;font-weight:900;font-size:1rem;' +
    'text-decoration:none;cursor:pointer;border:1.5px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#fff}' +
    '#tsGate .main{background:linear-gradient(135deg,#8a5cff,#6a3df0);border-color:transparent}' +
    '#tsGate .wait{opacity:.7;font-weight:700}';
  document.head.appendChild(css);

  function page() {
    var p = (location.pathname.split('/').pop() || '').toLowerCase();
    return /^[a-z0-9_-]+\.html$/.test(p) ? p : 'test-skaner.html';
  }
  function readOk() { try { return JSON.parse(localStorage.getItem(OK_KEY) || 'null'); } catch (e) { return null; } }
  function writeOk(uid, r) { try { if (uid) localStorage.setItem(OK_KEY, JSON.stringify({ uid: uid, at: Date.now(), r: r })); else localStorage.removeItem(OK_KEY); } catch (e) { /* tryb prywatny */ } }

  var unlocked = false;
  function unlock(info) {
    unlocked = true;
    window.TSGate.info = info || null;
    resolveReady(info || null);
    html.classList.remove('ts-locked');
    var g = document.getElementById('tsGate'); if (g) g.remove();
  }
  function onBody(fn) { if (document.body) fn(); else document.addEventListener('DOMContentLoaded', fn); }
  function show(kind) {
    onBody(function () {
      if (unlocked) return;   // „Sprawdzam konto…” spóźnione po szybkim odblokowaniu
      var g = document.getElementById('tsGate');
      if (!g) { g = document.createElement('div'); g.id = 'tsGate'; g.setAttribute('role', 'alert'); document.body.insertBefore(g, document.body.firstChild); }
      var login = 'index.html?redirect=' + encodeURIComponent(page());
      var V = {
        wait: ['⏳', 'Sprawdzam konto…', 'Chwileczkę.', ''],
        login: ['🔒', 'Test Skaner jest dla nauczycieli',
          'Zaloguj się kontem nauczyciela (albo opiekuna) Sowich Fiszek, aby drukować karty odpowiedzi i sprawdzać testy aparatem telefonu.',
          '<a class="main" href="' + login + '">🔑 Zaloguj się</a><a href="test-skaner.html">ℹ️ Co to jest Test Skaner?</a><a href="home.html">← Strona główna Sowich Fiszek</a>'],
        role: ['👩‍🏫', 'Test Skaner jest dla nauczycieli',
          'To konto nie jest kontem nauczyciela ani opiekuna. Jeśli uczysz i chcesz korzystać z Test Skanera, napisz do nas: sowie.fiszki@gmail.com.',
          '<a class="main" href="app.html">← Wróć do Sowie Fiszki</a><a href="' + login + '">🔑 Zaloguj się innym kontem</a>'],
        offline: ['📡', 'Nie mogę sprawdzić konta',
          'Brak połączenia z internetem albo serwer chwilowo nie odpowiada. Sprawdź połączenie i spróbuj ponownie.',
          '<button class="main" type="button" id="tsGateRetry">↻ Spróbuj ponownie</button><a href="app.html">← Wróć do Sowie Fiszki</a>']
      }[kind];
      g.innerHTML = '<div class="ic" aria-hidden="true">' + V[0] + '</div><h1>' + V[1] + '</h1><p' + (kind === 'wait' ? ' class="wait"' : '') + '>' + V[2] + '</p><div class="row">' + V[3] + '</div>';
      var r = document.getElementById('tsGateRetry');
      if (r) r.addEventListener('click', function () { show('wait'); check(); });
    });
  }

  async function check() {
    var sb = window.supabase;
    var cached = readOk();
    if (!sb || typeof sb.from !== 'function' || !sb.auth) {   // biblioteka z CDN się nie wczytała
      if (cached && cached.uid) return unlock(roleInfo(cached.uid, cached.r, false));
      return show('offline');
    }
    var session = null;
    try { session = (await sb.auth.getSession()).data.session; } catch (e) { session = null; }
    if (!session || !session.user) { writeOk(null); return show('login'); }
    var uid = session.user.id;
    if (cached && cached.uid === uid && cached.r && Date.now() - (cached.at || 0) < TTL) return unlock(roleInfo(uid, cached.r, true));
    try {
      var r = await sb.from('profiles').select('is_admin,is_teacher,is_parent,plan,plan_expires_at').eq('id', uid).maybeSingle();
      if (r.error && /plan/.test(r.error.message || '')) r = await sb.from('profiles').select('is_admin,is_teacher,is_parent').eq('id', uid).maybeSingle();
      if (r.error) throw r.error;
      var p = r.data || {};
      if (p.is_admin || p.is_teacher || p.is_parent) {
        var rr = { a: !!p.is_admin, t: !!p.is_teacher, p: !!p.is_parent, plan: p.plan || null, exp: p.plan_expires_at || null };
        writeOk(uid, rr); return unlock(roleInfo(uid, rr, true));
      }
      writeOk(null); return show('role');
    } catch (e) {
      if (cached && cached.uid === uid) return unlock(roleInfo(uid, cached.r, false));   // offline w klasie — rola sprawdzona wcześniej
      return show('offline');
    }
  }

  show('wait');
  check();
})();
