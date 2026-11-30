/* ============================================================
   TutorFlow — views/booking.js
   📅 Rezerwacje: link dla rodziców (wolne godziny), ustawienia
   strony i prośby o termin (core/booking.js, migracja #106).
   ============================================================ */
(function () {
  'use strict';
  const U = window.TF.U;
  const S = () => window.TF.Store;
  const UI = window.TF.UI;
  const state = { filter: 'pending' };

  /* ---------- 📅 Rezerwacja przez link (core/booking.js, migracja #106) ---------- */
  function settingsCard() {
    const B = window.TF.Booking;
    if (!B) return '';
    if (!B.state.checked) return UI.card('📅 Rezerwacja przez link', '<p class="dim small">Sprawdzam…</p>');
    if (!B.state.available) {
      return UI.card('📅 Rezerwacja przez link',
        '<p class="muted small">Wyślij rodzicom link — sami wybiorą wolną godzinę z Twojego kalendarza, a Ty zaakceptujesz propozycję.</p>' +
        '<div class="insight insight--warn mt-3"><span class="insight__ico">!</span><div class="insight__body small">Rezerwacja jest teraz niedostępna — ' +
        'sprawdź połączenie z internetem. (Administrator: wymaga migracji #106 w Supabase.)</div></div>');
    }
    const st = B.settings();
    const link = B.link();
    const p = B.payload();
    const DUR = [30, 45, 60, 90];
    return UI.card('📅 Rezerwacja przez link',
      '<p class="muted small">Rodzic otwiera link, widzi Twoje <b>wolne godziny</b> (bez lekcji i danych innych uczniów), wybiera termin — jednorazowo albo „co tydzień” — ' +
        'a propozycja pojawia się w Twoim kalendarzu. Ty ją akceptujesz i poprawiasz.</p>' +
      '<form id="bkForm" class="form-grid mt-4">' +
        '<div class="field span2"><label class="switch"><input type="checkbox" name="enabled"' + (st.enabled ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Rezerwacja włączona</span></label></div>' +
        '<div class="field span2"><label>Nagłówek strony</label><input class="input" name="title" maxlength="120" value="' + U.esc(st.title) + '" placeholder="np. Korepetycje z angielskiego — Anna Kowalska"></div>' +
        '<div class="field span2"><label>Kilka słów dla rodzica (opcjonalnie)</label><textarea class="textarea" name="intro" maxlength="600" placeholder="np. Zajęcia u mnie albo online. Po wysłaniu prośby oddzwonię, żeby potwierdzić termin.">' + U.esc(st.intro) + '</textarea></div>' +
        '<div class="field span2"><label>Czas zajęć do wyboru</label><div class="row gap-3 wrap">' + DUR.map((d) =>
          '<label class="check"><input type="checkbox" name="dur' + d + '"' + ((st.durations || []).indexOf(d) !== -1 ? ' checked' : '') + '><span class="check__box">' + window.TF.icon('check', 12) + '</span><span>' + d + ' min</span></label>').join('') + '</div></div>' +
        '<div class="field"><label>Na ile tygodni do przodu</label><select class="select" name="weeks">' + [1, 2, 3, 4, 6, 8].map((n) =>
          '<option value="' + n + '"' + (Number(st.weeks) === n ? ' selected' : '') + '>' + n + ' ' + U.plural(n, 'tydzień', 'tygodnie', 'tygodni') + '</option>').join('') + '</select></div>' +
        '<div class="field"><label>Najwcześniej (wyprzedzenie)</label><select class="select" name="minNotice">' + [[0, 'od razu'], [2, '2 godziny'], [12, '12 godzin'], [24, '1 dzień'], [48, '2 dni'], [72, '3 dni']].map((o) =>
          '<option value="' + o[0] + '"' + (Number(st.minNotice) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" name="allowWeekly"' + (st.allowWeekly !== false ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Rodzic może poprosić o stały termin „co tydzień”</span></label></div>' +
      '</form>' +
      '<p class="tiny dim mt-2">Wolne godziny = godziny pracy − lekcje − niedostępność − święta. Teraz: ' + p.slots.length + ' ' + U.plural(p.slots.length, 'dzień', 'dni', 'dni') +
        ' z wolnymi oknami. Aktualizują się same po każdej zmianie w kalendarzu.</p>' +
      '<div class="row gap-2 wrap mt-3"><button class="btn btn--brand" data-action="bookingSave">Zapisz i opublikuj</button></div>' +
      (link && st.enabled
        ? '<div class="field mt-4"><label>Link dla rodziców</label><div class="row gap-2 wrap"><input class="input bk-link" readonly value="' + U.esc(link) + '" id="bkLink">' +
            '<button class="btn btn--sm" data-action="bookingCopy">' + window.TF.icon('copy', 14) + ' Kopiuj</button>' +
            '<a class="btn btn--sm" href="' + U.esc(link) + '" target="_blank" rel="noopener">Otwórz</a>' +
            '<button class="btn btn--sm" data-action="bookingNewToken" title="Stary link przestanie działać">Nowy link</button></div>' +
            '<span class="hint">Wyślij go SMS-em, e-mailem albo w komunikatorze. „Nowy link” unieważnia poprzedni.</span></div>'
        : ''),
      { subtitle: 'Ustawienia strony i link dla rodziców' });
  }


  /* ---------- prośby ---------- */
  function requestsCard() {
    const B = window.TF.Booking;
    const all = B.state.requests;
    const LBL = { pending: 'czeka', accepted: 'przyjęta', rejected: 'odrzucona', cancelled: 'anulowana' };
    const list = state.filter === 'pending' ? all.filter((x) => x.status === 'pending') : all;
    const tabs = '<div class="segmented mb-3">' +
      '<button class="' + (state.filter === 'pending' ? 'is-active' : '') + '" data-action="bookingFilter" data-f="pending">Czekają (' + B.pending().length + ')</button>' +
      '<button class="' + (state.filter === 'all' ? 'is-active' : '') + '" data-action="bookingFilter" data-f="all">Wszystkie (' + all.length + ')</button></div>';
    const body = list.length
      ? list.map((x) =>
          '<div class="stat-row' + (x.status === 'pending' ? '' : ' is-dim') + '"><span class="stat-row__label"><span>📩 <b>' + U.esc(x.name) + '</b>' +
            (x.level ? ' <span class="tiny dim">· ' + U.esc(x.level) + '</span>' : '') + '<br><span class="tiny dim">' +
            U.esc(U.fmtDate(x.date, 'dow') + ', ' + U.fmtTime(x.start) + ' · ' + x.duration + ' min' + (x.weekly ? ' · co tydzień' : '') + ' · ' + (LBL[x.status] || x.status) + ' · ' + x.contact) +
            '</span></span></span>' +
            '<button class="btn btn--xs' + (x.status === 'pending' ? ' btn--brand' : '') + '" data-action="bookingOpen" data-id="' + x.id + '">' + (x.status === 'pending' ? 'Rozpatrz' : 'Zobacz') + '</button></div>').join('')
      : '<p class="dim small">' + (state.filter === 'pending' ? 'Brak nowych próśb. Wyślij link rodzicom — prośby pojawią się tutaj i w kalendarzu.' : 'Brak próśb.') + '</p>';
    return UI.card('Prośby o termin', tabs + body, { subtitle: 'Rozpatrzone znikają automatycznie po 30 dniach', noPad: false });
  }

  function howCard() {
    return UI.card('Jak to działa?',
      '<ol class="steps small">' +
        '<li><span>Włącz rezerwację i zapisz — opublikujemy Twoje <b>wolne godziny</b> (godziny pracy minus lekcje, niedostępność i święta).</span></li>' +
        '<li><span>Skopiuj link i wyślij rodzicom (SMS, e-mail, komunikator).</span></li>' +
        '<li><span>Rodzic wybiera termin — jednorazowo albo „co tydzień” — i zostawia kontakt.</span></li>' +
        '<li><span>Prośba pojawia się tu, w kalendarzu (📩) i w przypomnieniach. „Akceptuj” dodaje ucznia i zajęcia, które możesz poprawić.</span></li>' +
      '</ol>');
  }

  window.TF.Views.booking = {
    title: 'Rezerwacje',
    subtitle: function () { return 'Link dla rodziców — sami wybierają wolną godzinę'; },
    render: function () {
      const B = window.TF.Booking;
      if (!B) return '';
      if (!B.state.checked) return '<div class="card"><div class="card__body"><p class="dim">Sprawdzam…</p></div></div>';
      if (!B.state.available) {
        return UI.card('📅 Rezerwacja przez link',
          '<p class="muted small">Wyślij rodzicom link — sami wybiorą wolną godzinę z Twojego kalendarza, a Ty zaakceptujesz propozycję.</p>' +
          '<div class="insight insight--warn mt-3"><span class="insight__ico">!</span><div class="insight__body small">Rezerwacja jest teraz niedostępna — ' +
          'sprawdź połączenie z internetem. (Administrator: wymaga migracji #106 w Supabase.)</div></div>') + howCard();
      }
      return '<div class="grid grid-2-1">' +
          '<div class="col gap-4">' + requestsCard() + settingsCard() + '</div>' +
          '<div class="col gap-4">' + howCard() + '</div>' +
        '</div>';
    },
    mount: function () { if (window.TF.Booking && window.TF.Booking.state.available) window.TF.Booking.refresh(); },
    setFilter: function (f) { state.filter = f; }
  };
})();
