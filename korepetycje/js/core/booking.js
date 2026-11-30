/* ============================================================
   TutorFlow — booking.js
   📅 Rezerwacja przez link (migracja #106 tutoring-booking.sql).
   • publikuje WOLNE OKNA (godziny pracy − lekcje − niedostępność
     − święta) na kilka tygodni → strona rezerwacja.html?t=…
     (tylko gdy coś się zmieniło — oszczędzamy bazę),
   • pobiera prośby rodziców (propozycje terminów) i trzyma je
     w pamięci: kalendarz, przypomnienia, okno „Propozycja”.
   Bez #106 albo bez internetu — po cichu wyłączone (available=false).
   ============================================================ */
window.TF = window.TF || {};

(function () {
  'use strict';
  const U = window.TF.U;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const Cloud = () => window.TF.Cloud;

  const DEFAULTS = { enabled: false, title: '', intro: '', durations: [60], allowWeekly: true, minNotice: 24, weeks: 4 };
  const B = {
    state: { available: false, checked: false, error: '', page: null, requests: [], lastPublish: null, publishing: false },
    DEFAULTS: DEFAULTS
  };
  let pubTimer = null, pollTimer = null, lastPoll = 0;

  B.settings = function () { return Object.assign({}, DEFAULTS, S().settings().booking || {}); };
  B.saveSettings = function (patch) { S().setSetting({ booking: Object.assign(B.settings(), patch) }); };

  const hasRpc = () => !!(Cloud() && Cloud().rpc);
  const hashKey = () => 'tutorflow:booking-hash:' + ((Cloud() && Cloud().uid && Cloud().uid()) || 'local');

  /** Wolne okna dnia (minuty): godziny pracy − lekcje − niedostępność; święto = brak */
  B.windowsOn = function (dateIso, minDur) {
    const c = C();
    const wh = c.workHoursOn(dateIso);
    if (!wh) return [];
    const busy = S().lessonsOn(dateIso).filter((l) => !c.isCancelled(l) && l.status !== 'rescheduled')
      .map((l) => [U.toMin(l.start), c.lessonEnd(l)])
      .concat(c.blocksOn(dateIso).map((o) => [o.start, o.end]));
    return c.subtractIntervals([[U.toMin(wh.start), U.toMin(wh.end)]], c.mergeIntervals(busy))
      .filter((w) => w[1] - w[0] >= (minDur || 30));
  };

  /** Ładunek do publikacji: [{ d, w: [[od, do], …] }] na `weeks` tygodni od dziś */
  B.payload = function () {
    const st = B.settings();
    const minDur = Math.min.apply(null, st.durations && st.durations.length ? st.durations : [60]);
    const t = U.today();
    const slots = [];
    U.rangeDays(t, U.addDays(t, (st.weeks || 4) * 7 - 1)).forEach((d) => {
      const w = B.windowsOn(d, minDur);
      if (w.length) slots.push({ d: d, w: w });
    });
    return {
      enabled: !!st.enabled, title: st.title || '', intro: st.intro || '', durations: (st.durations || [60]).slice().sort((a, b) => a - b),
      allowWeekly: st.allowWeekly !== false, minNotice: Number(st.minNotice) || 0, weeks: st.weeks || 4, slots: slots
    };
  };

  /** Publikuje wolne okna (gdy force albo coś się zmieniło od ostatniej publikacji) */
  B.publish = async function (force) {
    if (!B.state.available || B.state.publishing) return false;
    const st = B.settings();
    if (!st.enabled && !(B.state.page && B.state.page.enabled)) return false;   // nigdy niewłączone — nic nie wysyłamy
    const p = B.payload();
    const h = JSON.stringify(p);
    let last = null;
    try { last = localStorage.getItem(hashKey()); } catch (e) {}
    if (!force && last === h) return false;
    B.state.publishing = true;
    try {
      const r = await Cloud().rpc('booking_publish', {
        p_enabled: p.enabled, p_title: p.title, p_intro: p.intro, p_durations: p.durations, p_allow_weekly: p.allowWeekly,
        p_min_notice_h: p.minNotice, p_weeks: p.weeks, p_slots: p.slots
      });
      if (r.error) throw r.error;
      const row = Array.isArray(r.data) ? r.data[0] : r.data;
      B.state.page = Object.assign({}, B.state.page || {}, { token: row && row.o_token, enabled: p.enabled, published_at: row && row.o_published_at });
      B.state.lastPublish = new Date().toISOString();
      try { localStorage.setItem(hashKey(), h); } catch (e) {}
      return true;
    } catch (e) {
      B.state.error = (e && e.message) || String(e);
      return false;
    } finally { B.state.publishing = false; }
  };
  B.schedulePublish = function (ms) {
    clearTimeout(pubTimer);
    pubTimer = setTimeout(function () { B.publish(false); }, ms === undefined ? 5000 : ms);
  };

  /** Prośby rodziców (lista z bazy) */
  B.refresh = async function (silent) {
    if (!B.state.available) return;
    lastPoll = Date.now();
    try {
      const r = await Cloud().rpc('booking_list_requests', {});
      if (r.error) throw r.error;
      const before = B.pending().map((x) => x.id).join();
      B.state.requests = (r.data || []).map((x) => ({
        id: x.o_id, date: String(x.o_date).slice(0, 10), start: U.toTime(x.o_start_min), startMin: x.o_start_min, duration: x.o_duration,
        weekly: !!x.o_weekly, name: x.o_student_name, contact: x.o_contact, level: x.o_level || '', note: x.o_note || '',
        status: x.o_status, lessonRef: x.o_lesson_ref || '', createdAt: x.o_created_at, handledAt: x.o_handled_at
      }));
      const after = B.pending().map((x) => x.id).join();
      if (before !== after && !silent && window.TF.Router) window.TF.Router.refresh();
    } catch (e) { B.state.error = (e && e.message) || String(e); }
  };
  B.pending = function () { return B.state.requests.filter((x) => x.status === 'pending'); };
  B.request = function (id) { return B.state.requests.find((x) => x.id === id) || null; };
  B.pendingOn = function (dateIso) { return B.pending().filter((x) => x.date === dateIso); };

  B.setStatus = async function (id, status, lessonRef) {
    const r = await Cloud().rpc('booking_set_status', { p_id: id, p_status: status, p_lesson_ref: lessonRef || null });
    if (r.error) throw r.error;
    const x = B.request(id);
    if (x) { x.status = status; x.lessonRef = lessonRef || x.lessonRef; x.handledAt = new Date().toISOString(); }
    B.schedulePublish(800);   // przyjęta prośba = nowa lekcja → wolne okna się zmieniły
    return true;
  };
  B.remove = async function (id) {
    const r = await Cloud().rpc('booking_delete_request', { p_id: id });
    if (r.error) throw r.error;
    B.state.requests = B.state.requests.filter((x) => x.id !== id);
  };
  B.newToken = async function () {
    const r = await Cloud().rpc('booking_new_token', {});
    if (r.error) throw r.error;
    if (r.data) B.state.page = Object.assign({}, B.state.page || {}, { token: r.data });
    return r.data;
  };
  B.link = function () {
    const tok = B.state.page && B.state.page.token;
    return tok ? location.origin + '/rezerwacja.html?t=' + tok : '';
  };

  /** Prośba → dane nowego ucznia (imię, nazwisko, kontakt) */
  B.studentDraft = function (x) {
    const parts = String(x.name || '').trim().split(/\s+/);
    const contact = String(x.contact || '').trim();
    return {
      firstName: parts[0] || 'Nowy', lastName: parts.slice(1).join(' '),
      email: /@/.test(contact) ? contact : '', phone: /@/.test(contact) ? '' : contact,
      parentContact: contact, level: x.level || '', startDate: x.date,
      note: 'Z rezerwacji przez link' + (x.note ? ': ' + x.note : '')
    };
  };
  /** Istniejący uczeń o tym samym imieniu i nazwisku */
  B.matchStudent = function (x) {
    const n = String(x.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return S().repo('students').all().find((s) => s.status !== 'ended' && (s.firstName + ' ' + s.lastName).trim().toLowerCase().replace(/\s+/g, ' ') === n) || null;
  };

  /** Start: sprawdź, czy jest #106 (strona + prośby), potem publikuj i odpytuj co 5 min */
  B.init = async function () {
    if (B.state.checked || !hasRpc()) return;
    B.state.checked = true;
    try {
      const pg = await Cloud().from('tutoring_booking_pages').select('token,enabled,published_at').maybeSingle();
      if (pg.error) throw pg.error;
      B.state.page = pg.data || null;
      B.state.available = true;
    } catch (e) {
      B.state.available = false;
      B.state.error = (e && e.message) || String(e);
      return;
    }
    await B.refresh(true);
    if (B.settings().enabled || (B.state.page && B.state.page.enabled)) B.publish(false);
    S().on('change', function (ev) {
      if (ev && ev.collection && ['lessons', 'blocks', 'settings', '*', 'series'].indexOf(ev.collection) === -1) return;
      if (B.settings().enabled || (B.state.page && B.state.page.enabled)) B.schedulePublish();
    });
    clearInterval(pollTimer);
    pollTimer = setInterval(function () { if (!document.hidden) B.refresh(); }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Date.now() - lastPoll > 60 * 1000) B.refresh();
    });
    if (window.TF.Router) window.TF.Router.refresh();
  };

  // start po wczytaniu danych (Store 'ready' — App.start)
  if (S() && S().on) S().on('ready', function () { setTimeout(function () { B.init(); }, 1200); });

  window.TF.Booking = B;
})();
