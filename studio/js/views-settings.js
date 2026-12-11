/* ============================================================
   💼 Studio — Ustawienia: dane sprzedawcy, status działalności, rachunki,
   źródła przychodu (stawki ryczałtu), Korepetycje, parametry podatkowe i ZUS
   (z datą „stan na”), kopia zapasowa JSON. Zmiany zapisują się od razu.
   ============================================================ */
(function () {
  'use strict';
  const ST = window.ST;
  const U = ST.U, M = ST.M, UI = ST.UI, H = ST.H;
  const V = ST.V = ST.V || {};
  const esc = U.esc, money = U.money;

  function setPath(o, path, v) {
    const ks = path.split('.');
    let x = o;
    for (let i = 0; i < ks.length - 1; i++) { x[ks[i]] = x[ks[i]] || {}; x = x[ks[i]]; }
    x[ks[ks.length - 1]] = v;
  }
  const num = (v) => { const n = U.parseAmount(v); return isNaN(n) ? null : n; };
  const amt = (v, unit) => v == null || v === '' ? '' : (unit === 'zł' ? Number(v).toFixed(2) : String(v)).replace('.', ',');
  let lastJump = '';

  V.settings = function (el, r) {
    const d = ST.data, s = d.settings;
    const sel = s.seller, stt = s.status, rc = s.receipt, kp = s.kp;
    const st = M.statusInfo(d, U.today());
    const years = Object.keys(s.params).map(Number).sort((a, b) => a - b);
    const py = ST.ui.paramYear && s.params[ST.ui.paramYear] ? ST.ui.paramYear : (s.params[ST.ui.year] ? ST.ui.year : years[years.length - 1]);
    const P = s.params[py];
    const inp = (path, value, a) => UI.input('', value, Object.assign({ 'data-path': path }, a || {})).replace(' name=""', '');
    const card = (id, title, sub, body) => '<section class="card mt-4" id="' + id + '"><div class="card__head"><div><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div></div><div class="card__body">' + body + '</div></section>';

    const sellerHtml = '<div class="form-grid">' +
      UI.field('Imię', inp('seller.firstName', sel.firstName)) + UI.field('Nazwisko', inp('seller.lastName', sel.lastName)) +
      UI.field('Nazwa firmy', inp('seller.businessName', sel.businessName, { placeholder: 'np. Daniel … – Studio (po założeniu JDG)' }), '', 'span2') +
      UI.field('Ulica i numer', inp('seller.street', sel.street)) + UI.field('Kod i miasto', inp('seller.city', sel.city, { placeholder: '00-000 Miasto' })) +
      UI.field('NIP', inp('seller.nip', sel.nip, { placeholder: 'opcjonalnie przed JDG' })) + UI.field('REGON', inp('seller.regon', sel.regon, { placeholder: 'opcjonalnie' })) +
      UI.field('E-mail na rachunku', inp('seller.email', sel.email, { type: 'email', placeholder: 'opcjonalnie' })) + UI.field('Telefon na rachunku', inp('seller.phone', sel.phone, { placeholder: 'opcjonalnie' })) +
      UI.field('Nr konta (do przelewów)', inp('seller.bank', sel.bank, { placeholder: 'opcjonalnie — drukowany przy „Przelew, niezapłacono”' }), '', 'span2') +
      '</div><p class="tiny dim mt-2">Dane trafiają na nowe rachunki. Wystawione rachunki zachowują dane z dnia wystawienia.</p>';

    const statusHtml = '<p class="mb-3"><span class="badge ' + (st.kind === 'jdg' ? 'badge--ok' : st.kind === 'unreg' ? 'badge--brand' : 'badge--warn') + '">' + esc(st.label) + '</span> <span class="small dim">' + esc(st.sub || '') + '</span></p>' +
      '<div class="form-grid">' +
      UI.field('Działalność nierejestrowana — od dnia', inp('status.unregFrom', stt.unregFrom, { type: 'date', 'data-render': '1' }), 'Od kiedy sprzedajesz bez firmy (np. 1.01.2026). Puste = nie dotyczy.') +
      UI.field('JDG — od dnia', inp('status.jdgFrom', stt.jdgFrom, { type: 'date', 'data-render': '1' }), 'Data rozpoczęcia JDG (planowana albo z CEIDG). Do dnia wcześniej — działalność nierejestrowana.') +
      '</div><p class="tiny dim mt-2">Limit działalności nierejestrowanej liczę tylko przed datą JDG. Limit VAT liczę proporcjonalnie od daty JDG (gdy JDG startuje w danym roku). Formę opodatkowania i etap ZUS ustawisz w „Podatki i ZUS”.</p>';

    const fmtPrev = M.formatNumber(rc.format, 7, U.today());
    const receiptHtml = '<div class="form-grid">' +
      UI.field('Nazwa dokumentu', inp('receipt.title', rc.title), 'Domyślnie „Rachunek”. Po zmianie zasad (np. faktura bez VAT) — ustal z księgową.') +
      UI.field('Format numeru', inp('receipt.format', rc.format, { 'data-render': '1' }), 'N — kolejny numer (NNN = 007), MM — miesiąc, RRRR — rok. Przykład: <b>' + esc(fmtPrev) + '</b>') +
      UI.field('Miejsce wystawienia (domyślne)', inp('receipt.place', rc.place, { placeholder: 'np. Warszawa' })) +
      UI.field('Sposób zapłaty (domyślny)', UI.select('', Object.keys(M.PAY_METHODS).map((k) => [k, M.PAY_METHODS[k]]), rc.method, { 'data-path': 'receipt.method' }).replace(' name=""', '')) +
      UI.field('Adnotacja na rachunku (domyślna)', UI.textarea('', rc.annotation, { rows: 3, 'data-path': 'receipt.annotation' }).replace(' name=""', ''),
        'Typowy tekst przy zwolnieniu podmiotowym: „…na podstawie art. 113 ust. 1 ustawy o VAT”. Dla korepetycji źródła wskazują też zwolnienie z art. 43 ust. 1 pkt 27 lub 28 (wtedy podstawa jest obowiązkowa). <b>Ustal treść z księgową.</b>', 'span2') +
      '<div class="span2 col gap-2">' + UI.check('', rc.annotationConfirmed, 'Treść adnotacji potwierdzona z księgową', { 'data-path': 'receipt.annotationConfirmed' }).replace(' name=""', '') +
      UI.check('', rc.signatures !== false, 'Miejsca na podpisy na wydruku', { 'data-path': 'receipt.signatures' }).replace(' name=""', '') + '</div>' +
      '</div><p class="tiny dim mt-2">Numeracja jest ciągła w roku i bez dziur: usunąć można tylko ostatni rachunek, pozostałe się anuluje. KSeF (faktury B2B) — w tej wersji bez integracji.</p>';

    const rateOpts = [['', '— do ustalenia z księgową —']].concat(M.RYCZ_RATES.map((x) => [String(x), String(x).replace('.', ',') + '%']));
    const usedSrc = new Set(d.incomes.map((i) => i.sourceId).concat(d.receipts.map((x) => x.sourceId), d.costs.map((c) => c.sourceId)));
    const srcHtml = '<div class="table-wrap"><table class="table table--compact st-src-table"><thead><tr><th></th><th>Nazwa</th><th>Stawka ryczałtu</th><th title="Sprzedaż zwolniona z art. 43 (np. nauczanie) nie wlicza się do limitu 240 000 zł — ustal z księgową">Poza limitem VAT</th><th>Ukryte</th><th></th></tr></thead><tbody>' +
      s.sources.map((x, i) => '<tr class="' + (x.hidden ? 'st-muted-row' : '') + '">' +
        '<td style="width:58px">' + inp('sources.' + i + '.icon', x.icon, { class: 'input input--sm st-ico-input', maxlength: '4', 'aria-label': 'Ikona' }) + '</td>' +
        '<td><div class="row">' + (M.DEFAULT_SOURCES.some((b) => b.id === x.id) ? '<span class="dim small st-src-code">' + esc(x.id) + '.</span>' : '<span class="st-src-code"></span>') + inp('sources.' + i + '.name', x.name, { class: 'input input--sm', 'aria-label': 'Nazwa źródła' }) + '</div></td>' +
        '<td>' + UI.select('', rateOpts, x.rate == null ? '' : String(x.rate), { class: 'select select--sm', 'data-path': 'sources.' + i + '.rate', 'data-kind': 'rate', 'aria-label': 'Stawka ryczałtu' }).replace(' name=""', '') + '</td>' +
        '<td class="center">' + UI.check('', x.vatExcluded, '', { 'data-path': 'sources.' + i + '.vatExcluded', 'aria-label': 'Poza limitem VAT' }).replace(' name=""', '') + '</td>' +
        '<td class="center">' + UI.check('', x.hidden, '', { 'data-path': 'sources.' + i + '.hidden', 'data-render': '1', 'aria-label': 'Ukryj źródło' }).replace(' name=""', '') + '</td>' +
        '<td>' + (x.custom && !usedSrc.has(x.id) ? '<button class="btn btn--xs btn--ghost" data-act="delSrc" data-id="' + esc(x.id) + '" title="Usuń źródło">🗑</button>' : '') + '</td></tr>').join('') +
      '</tbody></table></div><div class="row mt-3 wrap"><button class="btn btn--sm" data-act="addSrc">+ Dodaj źródło</button><span class="tiny dim">np. TikTok, Instagram, Spotify, Twitch. Ukryte źródło znika z list wyboru, ale jego przychody nadal się liczą.</span></div>' +
      '<p class="tiny dim mt-2">Stawki ryczałtu z ustawy: ' + M.RYCZ_RATES.map((x) => String(x).replace('.', ',') + '%').join(', ') + '. Właściwą stawkę dla każdego źródła ustal z księgową (zależy od rodzaju usługi).</p>';

    const kpHtml = '<div class="col gap-2">' + UI.check('', kp.include, 'Licz wpłaty z Korepetycji jako przychody (źródło C)', { 'data-path': 'kp.include', 'data-render': '1' }).replace(' name=""', '') +
      UI.check('', kp.countDemo, 'Licz także, gdy w Korepetycjach są dane demonstracyjne', { 'data-path': 'kp.countDemo', 'data-render': '1' }).replace(' name=""', '') + '</div>' +
      '<div class="form-grid mt-3">' + UI.field('Licz wpłaty od dnia', inp('kp.from', kp.from, { type: 'date', 'data-render': '1' }), 'Puste = wszystkie. Np. data rozpoczęcia działalności.') + '</div>' +
      '<p class="small mt-3">' + H.kpLine() + ' <button class="btn btn--xs" data-shell="kpRefresh">↻ Odśwież</button></p>' +
      '<h3 class="mt-4 mb-2">🦉 Płatności za Premium (Sowie Fiszki)</h3><div class="col gap-2">' +
      UI.check('', d.settings.sf.include, 'Licz opłacone zamówienia Premium (BLIK / karta przez Stripe) jako przychody (źródło A)', { 'data-path': 'sf.include', 'data-render': '1' }).replace(' name=""', '') + '</div>' +
      '<div class="form-grid mt-3">' + UI.field('Licz płatności od dnia', inp('sf.from', d.settings.sf.from, { type: 'date', 'data-render': '1' }), 'Puste = wszystkie. Tryb testowy Stripe nigdy się nie liczy; zwrot — „nie liczy się”.') + '</div>' +
      '<p class="tiny dim mt-2">Studio tylko czyta Korepetycje — nic w nich nie zmienia. Wpłatę możesz pominąć w Przychodach („Pomiń”). Rachunek z wpłaty: Przychody → „🧾 Rachunek” albo link <code>studio.html#/receipts/new?kpPayment=…</code>.</p>';

    const todo = new Set(P.todo || []);
    const paramsHtml = '<div class="row wrap gap-2 mb-3"><div class="segmented" role="tablist">' + years.map((y) => '<button type="button" data-act="pyear" data-y="' + y + '" class="' + (y === py ? 'is-active' : '') + '">' + y + '</button>').join('') + '</div>' +
      '<button class="btn btn--sm" data-act="addYear">+ Rok ' + (years[years.length - 1] + 1) + '</button>' +
      (M.DEFAULT_PARAMS[py] ? '<button class="btn btn--sm btn--ghost" data-act="resetYear">↺ Przywróć wartości z ' + U.fmtDate(M.DEFAULT_PARAMS[py].asOf) + '</button>' : '') + '</div>' +
      '<div class="form-grid">' + UI.field('Stan na dzień', inp('params.' + py + '.asOf', P.asOf, { type: 'date' })) + '<div></div>' +
      UI.field('Uwagi', UI.textarea('', P.note, { rows: 2, 'data-path': 'params.' + py + '.note' }).replace(' name=""', ''), '', 'span2') + '</div>' +
      M.PARAM_GROUPS.map((g) => '<h3 class="st-h3">' + g.title + '</h3><div class="st-params">' + g.fields.map(([k, label, unit]) =>
        '<div class="st-param' + (todo.has(k) ? ' is-todo' : '') + '"><label for="pp_' + k + '">' + esc(label) + '</label>' +
        '<div class="input-suffix"><input class="input input--sm" id="pp_' + k + '" inputmode="decimal" data-path="params.' + py + '.' + k + '" data-kind="num" data-unit="' + unit + '" value="' + esc(amt(P[k], unit)) + '"><span>' + unit + '</span></div>' +
        '<label class="st-todo" title="Oznacz jako do aktualizacji"><input type="checkbox" data-todo="' + k + '"' + (todo.has(k) ? ' checked' : '') + '> do aktualizacji</label></div>').join('') + '</div>').join('') +
      '<div class="form-grid mt-4">' + UI.field('Źródła (adresy i daty)', UI.textarea('', P.sources, { rows: 7, 'data-path': 'params.' + py + '.sources', class: 'textarea st-mono' }).replace(' name=""', ''), '', 'span2') + '</div>' +
      '<p class="tiny dim mt-2">Wartości są orientacyjne — sprawdzaj je na zus.pl, podatki.gov.pl, biznes.gov.pl. Rok bez własnych parametrów korzysta z najbliższego wcześniejszego.</p>';

    const backupHtml = '<div class="row wrap gap-2"><button class="btn btn--sm" data-act="export">⬇ Eksportuj kopię (JSON)</button>' +
      '<label class="btn btn--sm">⬆ Wczytaj kopię…<input type="file" accept="application/json,.json" data-act="import" hidden></label></div>' +
      '<p class="tiny dim mt-2">Kopia zawiera wszystkie dane Studio (bez wpłat z Korepetycji — te są w Korepetycjach). Wczytanie kopii zastępuje obecne dane.</p>' +
      '<div class="st-danger mt-4"><b>Usuń wszystkie dane Studio</b><p class="tiny dim">Przychody wpisane ręcznie, koszty, rachunki, ustawienia — z konta i z tej przeglądarki. Korepetycje zostają bez zmian.</p>' +
      '<button class="btn btn--sm btn--danger-soft" data-act="wipe">🗑 Usuń wszystko</button></div>';

    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>Ustawienia</h2><p>Zmiany zapisują się od razu na Twoim koncie</p></div>' +
      '<div class="page-head__actions st-jump"><a class="btn btn--xs btn--ghost" href="#/settings/seller">Sprzedawca</a><a class="btn btn--xs btn--ghost" href="#/settings/status">Status</a>' +
      '<a class="btn btn--xs btn--ghost" href="#/settings/receipt">Rachunki</a><a class="btn btn--xs btn--ghost" href="#/settings/sources">Źródła</a><a class="btn btn--xs btn--ghost" href="#/settings/kp">Korepetycje</a>' +
      '<a class="btn btn--xs btn--ghost" href="#/settings/params">Parametry</a><a class="btn btn--xs btn--ghost" href="#/settings/backup">Kopia</a></div></div>' +
      card('set-seller', '🏷️ Dane sprzedawcy', 'Na rachunkach', sellerHtml) +
      card('set-status', '🚦 Status działalności', 'Działalność nierejestrowana → JDG', statusHtml) +
      card('set-receipt', '🧾 Rachunki', 'Numeracja, adnotacja, wydruk', receiptHtml) +
      card('set-sources', '🗂️ Źródła przychodu', 'A–I i Twoje własne; stawki ryczałtu per źródło', srcHtml) +
      card('set-kp', '📒 Korepetycje', 'Wpłaty jako przychody źródła C (tylko odczyt)', kpHtml) +
      card('set-params', '📐 Parametry podatkowe i ZUS', 'Edytowalne, z datą „stan na” i źródłem', paramsHtml) +
      card('set-backup', '💾 Kopia zapasowa', '', backupHtml) + H.disclaimer();

    // przewiń do sekcji tylko po wejściu z linku (nie przy każdym odświeżeniu widoku)
    if (r.parts[1] && lastJump !== location.hash) {
      lastJump = location.hash;
      setTimeout(() => { const t = document.getElementById('set-' + r.parts[1]); if (t) t.scrollIntoView({ block: 'start' }); }, 30);
    }
    if (!r.parts[1]) lastJump = '';

    el.onchange = async (e) => {
      const t = e.target;
      if (t.getAttribute('data-act') === 'import') return importFile(t);
      const todoKey = t.getAttribute('data-todo');
      if (todoKey) {
        return ST.App.commit((dd) => {
          const p = dd.settings.params[py];
          p.todo = (p.todo || []).filter((k) => k !== todoKey);
          if (t.checked) p.todo.push(todoKey);
        }, { render: false });
      }
      const path = t.getAttribute('data-path');
      if (!path) return;
      let v = t.type === 'checkbox' ? t.checked : t.value;
      const kind = t.getAttribute('data-kind');
      if (kind === 'num') {
        const n = num(v);
        if (n == null) { UI.toast('Wpisz liczbę, np. 1441,80', { type: 'bad' }); t.focus(); return; }
        v = n;
      }
      if (kind === 'rate') v = v === '' ? null : Number(v);
      if (typeof v === 'string' && t.tagName !== 'TEXTAREA') v = v.trim();
      if (path === 'receipt.format' && !/N/.test(v)) { UI.toast('Format musi zawierać N (kolejny numer)', { type: 'bad' }); t.value = ST.data.settings.receipt.format; return; }
      if (path === 'status.jdgFrom' && v && U.isDate(ST.data.settings.status.unregFrom) && v <= ST.data.settings.status.unregFrom) {
        UI.toast('Data JDG powinna być późniejsza niż początek działalności nierejestrowanej', { type: 'warn' });
      }
      ST.App.commit((dd) => { setPath(dd.settings, path, v); }, { render: t.hasAttribute('data-render') });
      if (kind === 'num' && t.type !== 'checkbox') t.value = amt(v, t.getAttribute('data-unit'));
    };
    el.onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b || b.tagName === 'INPUT') return;
      const a = b.getAttribute('data-act');
      if (a === 'pyear') { ST.ui.paramYear = +b.getAttribute('data-y'); ST.App.render(); setTimeout(() => document.getElementById('set-params').scrollIntoView({ block: 'start' }), 40); }
      if (a === 'addYear') {
        const ny = years[years.length - 1] + 1;
        const ok = await UI.confirm({ title: 'Dodać parametry na ' + ny + ' r.?', text: 'Skopiuję wartości z ' + years[years.length - 1] + ' r. i oznaczę wszystkie jako „do aktualizacji” — popraw je, gdy będą znane nowe kwoty.', confirmLabel: 'Dodaj rok' });
        if (!ok) return;
        ST.ui.paramYear = ny;
        ST.App.commit((dd) => {
          const c = M.clone(dd.settings.params[years[years.length - 1]]);
          c.asOf = U.today(); c.todo = M.PARAM_KEYS.slice(); c.note = 'Skopiowano z ' + years[years.length - 1] + ' r. — do aktualizacji.';
          dd.settings.params[ny] = c;
        });
      }
      if (a === 'resetYear') {
        const ok = await UI.confirm({ title: 'Przywrócić parametry ' + py + ' r.?', text: 'Wartości wrócą do sprawdzonych ' + U.fmtDate(M.DEFAULT_PARAMS[py].asOf) + ' (Twoje zmiany w tym roku przepadną).', confirmLabel: 'Przywróć' });
        if (ok) ST.App.commit((dd) => { dd.settings.params[py] = M.clone(M.DEFAULT_PARAMS[py]); });
      }
      if (a === 'addSrc') {
        const res = await UI.confirm({ title: 'Nowe źródło przychodu', text: 'Np. TikTok, Instagram, Spotify, Twitch.', focusInput: true, confirmLabel: 'Dodaj',
          html: '<div class="form-grid mt-3"><div class="field"><label for="nsIco">Ikona</label><input class="input" id="nsIco" value="✨" maxlength="4"></div><div class="field"><label for="nsName">Nazwa</label><input class="input" id="nsName" placeholder="np. TikTok — program dla twórców"></div></div>',
          collect: (root) => ({ icon: root.querySelector('#nsIco').value.trim() || '✨', name: root.querySelector('#nsName').value.trim() }) });
        if (!res) return;
        if (!res.name) { UI.toast('Wpisz nazwę źródła', { type: 'bad' }); return; }
        ST.App.commit((dd) => { dd.settings.sources.push({ id: U.uid('src'), icon: res.icon, name: res.name, hidden: false, custom: true, rate: null, vatExcluded: false }); });
      }
      if (a === 'delSrc') {
        const id = b.getAttribute('data-id');
        const x = ST.data.settings.sources.find((q) => q.id === id);
        if (await UI.confirm({ title: 'Usunąć źródło?', text: x ? x.icon + ' ' + x.name : '', confirmLabel: 'Usuń', danger: true })) {
          ST.App.commit((dd) => { dd.settings.sources = dd.settings.sources.filter((q) => q.id !== id); });
        }
      }
      if (a === 'export') {
        U.download('studio-kopia-' + U.today() + '.json', JSON.stringify({ app: 'sowie-fiszki-studio', exportedAt: new Date().toISOString(), data: ST.data }, null, 2), 'application/json;charset=utf-8');
      }
      if (a === 'wipe') {
        const ok = await UI.confirm({ title: 'Usunąć wszystkie dane Studio?', text: 'Znikną przychody wpisane ręcznie, koszty, rachunki i ustawienia — na koncie i w tej przeglądarce. Tego nie da się cofnąć.',
          warning: 'Najpierw zrób kopię zapasową (⬇ Eksportuj kopię).', confirmLabel: 'Usuń wszystko', danger: true });
        if (!ok) return;
        try { await ST.Cloud.clearAll(); UI.toast('Usunięto dane Studio', { type: 'warn' }); ST.App.go('#/dashboard'); }
        catch (err) { UI.toast('Nie udało się usunąć danych', { type: 'bad', desc: (err && err.message) || 'Sprawdź internet.' }); }
      }
    };
  };

  async function importFile(input) {
    const f = input.files && input.files[0];
    input.value = '';
    if (!f) return;
    if (f.size > 5000000) { UI.toast('Plik jest za duży (ponad 5 MB)', { type: 'bad' }); return; }
    let obj = null;
    try { obj = JSON.parse(await f.text()); } catch (e) { UI.toast('To nie jest poprawny plik kopii (JSON)', { type: 'bad' }); return; }
    const data = obj && obj.app === 'sowie-fiszki-studio' ? obj.data : obj;
    if (!data || typeof data !== 'object' || Array.isArray(data) || !data.settings) { UI.toast('W pliku nie ma danych Studio', { type: 'bad' }); return; }
    const m = M.migrate(data);
    const ok = await UI.confirm({ title: 'Wczytać kopię?', text: 'Kopia: ' + m.incomes.length + ' przychodów, ' + m.costs.length + ' kosztów, ' + m.receipts.length + ' rachunków' +
      (obj.exportedAt ? ' (z ' + new Date(obj.exportedAt).toLocaleString('pl-PL') + ')' : '') + '. Obecne dane Studio zostaną zastąpione.', confirmLabel: 'Wczytaj', danger: true });
    if (!ok) return;
    ST.App.commit((dd) => { Object.keys(dd).forEach((k) => delete dd[k]); Object.assign(dd, m); });
    UI.toast('Wczytano kopię', { type: 'ok' });
  }
})();
