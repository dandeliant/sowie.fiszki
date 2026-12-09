/* ============================================================
   Korepetycje (Sowie Fiszki) — core/share.js
   🔗 Profil ucznia dla rodziców (migracja #114 tutoring-student-share.sql).
   • Nauczyciel udostępnia profil ucznia pod prywatnym linkiem
     sowiefiszki.com/nauka/uczen/<kod> (strona profil-ucznia.html).
   • Do bazy idzie GOTOWA KOPIA (snapshot) — tylko: imię + inicjał nazwiska,
     przedmiot, poziom, klasa, imię i nazwisko nauczyciela, prace domowe,
     notatki z lekcji (temat, co zrobiliśmy, jak poszło, do poprawy, praca
     domowa, następnym razem, ocena 1–6), cele z postępem, materiały.
     NIGDY: kwot, płatności, kontaktów, adresu, notatek prywatnych, innych uczniów.
   • Po każdej zmianie danych kopia publikuje się sama (po kilku sekundach),
     tylko gdy treść się zmieniła (skrót `h`).
   Bez #114 albo bez internetu — po cichu wyłączone (available=false).
   Nowe pole w profilu → dopisz je w snapshot() i w profil-ucznia.html.
   ============================================================ */
window.TF = window.TF || {};

(function () {
  'use strict';
  const U = window.TF.U;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const UI = () => window.TF.UI;
  const Cloud = () => window.TF.Cloud;

  const SH = { state: { available: false, checked: false, shares: {}, error: '', busy: false } };
  const PATH = '/nauka/uczen/';
  let timer = null;

  const hasRpc = () => !!(Cloud() && Cloud().rpc);
  const rows = (r) => Array.isArray(r.data) ? r.data : (r.data ? [r.data] : []);

  /** Oceny szkolne do wyboru w podsumowaniu lekcji (zapis: „5-”, wyświetlanie: „5−”) */
  SH.GRADES = ['6', '6-', '5+', '5', '5-', '4+', '4', '4-', '3+', '3', '3-', '2+', '2', '2-', '1+', '1'];
  SH.gradeLabel = function (g) { return String(g || '').replace('-', '−'); };
  /** Wartość liczbowa (+ = +0,5, − = −0,25 — jak w e-dziennikach) */
  SH.gradeValue = function (g) {
    const m = /^([1-6])([+-]?)$/.exec(String(g || '').replace('−', '-'));
    if (!m) return null;
    return Number(m[1]) + (m[2] === '+' ? 0.5 : m[2] === '-' ? -0.25 : 0);
  };

  /* ---------- kopia profilu ---------- */
  function clean(o) {
    Object.keys(o).forEach(function (k) { if (o[k] === '' || o[k] === null || o[k] === undefined) delete o[k]; });
    return o;
  }
  const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n || 2000);

  /** Dane profilu ucznia (bez kwot i danych kontaktowych) */
  SH.snapshot = function (sid) {
    const s = S().student(sid);
    if (!s) return null;
    const st = S().settings();
    const t = U.today();
    const c = C();
    const lessons = S().lessonsOf(sid)
      .filter((l) => !c.isCancelled(l) && l.status !== 'rescheduled' && l.date <= t && (l.status === 'done' || l.summary))
      .slice(-80).reverse()
      .map((l) => {
        const sm = l.summary || {};
        return clean({
          d: l.date, t: str(sm.topic || l.topic, 200), done: str(sm.done), perf: str(sm.performance, 1000),
          imp: str(sm.improve, 1000), hw: str(sm.homework, 500), next: str(sm.next, 500),
          g: SH.gradeValue(sm.grade) !== null ? String(sm.grade) : ''
        });
      });
    const hw = U.sortBy(S().repo('homework').where((h) => h.studentId === sid),
      (h) => (h.due || '') + (h.createdAt || ''), 'desc').slice(0, 100)
      .map((h) => clean({ t: str(h.title, 300), due: h.due || '', st: h.status || 'assigned', d: String(h.createdAt || '').slice(0, 10) }));
    const goals = S().repo('goals').where((g) => g.studentId === sid)
      .map((g) => clean({ t: str(g.title, 200), p: Math.max(0, Math.min(100, Number(g.progress) || 0)), dl: g.deadline || '', ok: g.done ? 1 : '' }));
    const mats = U.sortBy(S().repo('materials').where((m) => m.studentId === sid), (m) => m.date || '', 'desc').slice(0, 60)
      .map((m) => clean({ t: str(m.title, 200), ty: m.type || 'link', u: U.safeUrl(m.url), n: str(m.note, 500), d: m.date || '' }));
    const data = clean({
      v: 1,
      name: (str(s.firstName, 60) + ' ' + (s.lastName ? str(s.lastName, 1).toUpperCase() + '.' : '')).trim(),
      subject: str(s.subject || st.subject, 60), level: str(s.level, 40), klasa: str(s.grade, 40),
      tutor: str(st.tutorName, 80),
      ls: lessons, hw: hw, goals: goals, mats: mats
    });
    data.h = SH.hash(data);
    return data;
  };

  /** Skrót treści (FNV-1a 32 bit ×2) — publikujemy tylko po zmianie */
  SH.hash = function (obj) {
    const o = Object.assign({}, obj); delete o.h;
    const txt = JSON.stringify(o);
    let a = 0x811c9dc5, b = 0x01000193 ^ txt.length;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt.charCodeAt(i);
      a ^= ch; a = Math.imul(a, 0x01000193) >>> 0;
      b ^= ch; b = Math.imul(b, 0x5bd1e995) >>> 0; b ^= b >>> 15;
    }
    return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
  };

  /* ---------- operacje ---------- */
  SH.isShared = function (sid) { return !!SH.state.shares[sid]; };
  SH.link = function (sid) {
    const x = SH.state.shares[sid];
    return x && x.token ? location.origin + PATH + x.token : '';
  };

  async function publishOne(sid, force) {
    const data = SH.snapshot(sid);
    if (!data) return false;
    const cur = SH.state.shares[sid];
    if (!force && cur && cur.hash === data.h) return false;
    const r = await Cloud().rpc('student_share_publish', { p_student_ref: sid, p_data: data });
    if (r.error) throw r.error;
    const row = rows(r)[0] || {};
    SH.state.shares[sid] = Object.assign({}, cur || {}, { token: row.o_token || (cur && cur.token), published_at: row.o_published_at, hash: data.h });
    return true;
  }

  /** Udostępnij profil (pierwsza publikacja tworzy link) */
  SH.enable = async function (sid) {
    if (!SH.state.available) throw new Error('Udostępnianie profili wymaga migracji #114');
    await publishOne(sid, true);
    return SH.link(sid);
  };
  SH.newToken = async function (sid) {
    const r = await Cloud().rpc('student_share_new_token', { p_student_ref: sid });
    if (r.error) throw r.error;
    if (r.data && SH.state.shares[sid]) Object.assign(SH.state.shares[sid], { token: r.data, last_viewed_at: null });
    return SH.link(sid);
  };
  SH.disable = async function (sid) {
    const r = await Cloud().rpc('student_share_delete', { p_student_ref: sid });
    if (r.error) throw r.error;
    delete SH.state.shares[sid];
  };

  /** Publikuje zmienione profile; profil usuniętego ucznia wyłącza */
  SH.sync = async function () {
    if (!SH.state.available || SH.state.busy) return;
    SH.state.busy = true;
    try {
      const ids = Object.keys(SH.state.shares);
      for (let i = 0; i < ids.length; i++) {
        const sid = ids[i];
        try {
          if (!S().student(sid)) { if (S().repo('students').all().length) await SH.disable(sid); continue; }
          await publishOne(sid, false);
        } catch (e) { SH.state.error = (e && e.message) || String(e); }
      }
    } finally { SH.state.busy = false; }
  };
  SH.schedule = function (ms) {
    clearTimeout(timer);
    timer = setTimeout(function () { SH.sync(); }, ms === undefined ? 4000 : ms);
  };

  SH.load = async function () {
    const r = await Cloud().rpc('student_share_list', {});
    if (r.error) throw r.error;
    const out = {};
    rows(r).forEach((x) => { out[x.o_student_ref] = { token: x.o_token, published_at: x.o_published_at, last_viewed_at: x.o_last_viewed_at, hash: x.o_hash }; });
    SH.state.shares = out;
  };

  /* ---------- okno „🔗 Profil dla rodziców” ---------- */
  function fmtAt(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return U.fmtDate(U.iso(d), 'medium') + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  SH.dialog = function (sid) {
    const s = S().student(sid);
    if (!s) return;
    const name = (s.firstName + ' ' + s.lastName).trim();
    function body() {
      const x = SH.state.shares[sid];
      const what = '<ul class="kp-share__list">' +
        '<li>🎒 prace domowe (terminy i status)</li><li>📖 notatki z lekcji: temat, co zrobiliście, praca domowa, plan na następny raz</li>' +
        '<li>📝 oceny 1–6 i uwagi („Jak poszło”, „Do poprawy”)</li><li>🎯 cele z postępem · 📚 materiały</li></ul>' +
        '<p class="tiny dim mt-2">Bez kwot, płatności, kontaktów i notatek prywatnych. Uczeń widoczny jako „' +
        U.esc((s.firstName + ' ' + (s.lastName ? s.lastName.charAt(0).toUpperCase() + '.' : '')).trim()) + '”. Link zna tylko ten, komu go wyślesz.</p>';
      if (!x) {
        return '<p class="small">Elegancki raport dla ucznia i rodziców pod prywatnym linkiem <b>sowiefiszki.com/nauka/uczen/…</b> — aktualizuje się sam po każdej zmianie.</p>' +
          '<div class="mt-3"><b class="small">Co zobaczą:</b>' + what + '</div>';
      }
      return '<div class="field"><label>Link do profilu</label>' +
          '<div class="row gap-2"><input class="input grow" readonly value="' + U.esc(SH.link(sid)) + '" data-share-url onfocus="this.select()">' +
          '<button class="btn" data-share="copy">📋 Kopiuj</button></div></div>' +
        '<p class="small dim mt-3">🔄 Aktualizuje się sam po każdej zmianie' + (x.published_at ? ' · ostatnio: ' + U.esc(fmtAt(x.published_at)) : '') + '<br>' +
          '👀 ' + (x.last_viewed_at ? 'Ostatnio otwarty: ' + U.esc(fmtAt(x.last_viewed_at)) : 'Jeszcze nikt go nie otworzył') + '</p>' +
        '<details class="mt-3"><summary class="small">Co zobaczą rodzice?</summary>' + what + '</details>';
    }
    function foot() {
      const x = SH.state.shares[sid];
      return x
        ? '<button class="btn btn--danger-soft" data-share="off">Wyłącz</button><button class="btn" data-share="new" title="Stary link przestanie działać">🔄 Nowy link</button>' +
          '<div class="grow"></div><a class="btn" href="' + U.esc(SH.link(sid)) + '" target="_blank" rel="noopener">↗ Otwórz</a><button class="btn btn--brand" data-modal-close>Gotowe</button>'
        : '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-share="on">🔗 Udostępnij profil</button>';
    }
    const m = UI().modal({ title: '🔗 Profil dla rodziców', subtitle: name, size: 'narrow', body: body(), footer: foot(), key: 'share:' + sid });
    function redraw() {
      m.el.querySelector('.modal__body').innerHTML = body();
      m.el.querySelector('.modal__foot').innerHTML = foot();
    }
    m.el.addEventListener('click', async function (e) {
      const b = e.target.closest('[data-share]');
      if (!b || b.disabled) return;
      const what = b.getAttribute('data-share');
      try {
        if (what === 'copy') {
          const url = SH.link(sid);
          try { await navigator.clipboard.writeText(url); } catch (err) { const i = m.el.querySelector('[data-share-url]'); i.select(); document.execCommand('copy'); }
          UI().toast('Skopiowano link', { type: 'ok', desc: 'Wklej go rodzicom w wiadomości.' });
          return;
        }
        if (what === 'new' && !(await UI().confirm({ title: 'Nowy link?', text: 'Stary link przestanie działać — wyślij rodzicom nowy.', confirmLabel: 'Utwórz nowy link', danger: false }))) return;
        if (what === 'off' && !(await UI().confirm({ title: 'Wyłączyć profil?', text: 'Link przestanie działać, a kopia profilu zniknie z bazy. Dane ucznia w Korepetycjach zostają.', confirmLabel: 'Wyłącz' }))) return;
        b.disabled = true;
        if (what === 'on') { await SH.enable(sid); UI().toast('Profil udostępniony', { type: 'ok', desc: 'Skopiuj link i wyślij go rodzicom.' }); }
        else if (what === 'new') { await SH.newToken(sid); UI().toast('Nowy link gotowy', { type: 'ok' }); }
        else if (what === 'off') { await SH.disable(sid); UI().toast('Profil wyłączony', { type: 'ok' }); }
        redraw();
        if (window.TF.Router) window.TF.Router.refresh();
      } catch (err) {
        b.disabled = false;
        UI().toast('Nie udało się', { type: 'bad', desc: (err && err.message) || String(err) });
      }
    });
    return m;
  };

  /* ---------- start ---------- */
  SH.init = async function () {
    if (SH.state.checked || !hasRpc()) return;
    SH.state.checked = true;
    try { await SH.load(); SH.state.available = true; }
    catch (e) { SH.state.available = false; SH.state.error = (e && e.message) || String(e); return; }
    SH.schedule(2500);
    S().on('change', function (ev) {
      if (!Object.keys(SH.state.shares).length) return;
      if (ev && ev.collection && ['lessons', 'homework', 'goals', 'materials', 'students', 'settings', '*'].indexOf(ev.collection) === -1) return;
      SH.schedule();
    });
    if (window.TF.Router) window.TF.Router.refresh();
  };
  if (S() && S().on) S().on('ready', function () { setTimeout(function () { SH.init(); }, 1500); });

  window.TF.Share = SH;
})();
