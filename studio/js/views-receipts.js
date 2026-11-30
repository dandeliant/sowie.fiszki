/* ============================================================
   💼 Studio — Rachunki: lista, formularz (także z wpłaty w Korepetycjach:
   #/receipts/new?kpPayment=<id>), podgląd A4 / druk, anulowanie, usuwanie ostatniego.
   Numeracja ciągła w roku (format w Ustawieniach, domyślnie N/RRRR), bez dziur:
   usunąć można tylko ostatni rachunek roku, pozostałe — anulować (zostają z numerem).
   ============================================================ */
(function () {
  'use strict';
  const ST = window.ST;
  const U = ST.U, M = ST.M, UI = ST.UI, H = ST.H;
  const V = ST.V = ST.V || {};
  const esc = U.esc, money = U.money;
  const qty = (n) => String(U.round2(n)).replace('.', ',');

  V.receipts = function (el, r) {
    const sub = r.parts[1];
    if (sub === 'new' || sub === 'edit') return form(el, r);
    if (sub === 'view') return view(el, r.parts[2]);
    return list(el);
  };

  /* ---------------- lista ---------------- */
  function list(el) {
    const d = ST.data, Y = ST.ui.year;
    const recs = M.receiptsOfYear(d, Y).reverse();
    const total = U.sum(recs.filter((x) => x.status !== 'cancelled'), M.receiptTotal);
    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>Rachunki ' + Y + '</h2><p>Numeracja ciągła w roku: ' + esc(d.settings.receipt.format) + ' · następny numer: <b>' +
      esc(M.formatNumber(d.settings.receipt.format, M.nextSeq(d, Y), Y + '-' + U.pad(Math.min(12, new Date().getMonth() + 1)) + '-01')) + '</b></p></div>' +
      '<div class="page-head__actions">' + H.yearSelect('year', Y) + '<button class="btn btn--sm" data-act="csv">⬇ CSV</button><a class="btn btn--sm btn--brand" href="#/receipts/new">+ Nowy rachunek</a></div></div>' +
      sellerWarn() +
      (recs.length ? '<div class="card"><div class="table-wrap"><table class="table table--compact st-table"><thead><tr><th>Numer</th><th>Wystawiony</th><th>Nabywca</th><th>Pozycje</th><th class="num">Kwota</th><th>Status</th><th></th></tr></thead><tbody>' +
        recs.map((x) => '<tr data-href="#/receipts/view/' + esc(x.id) + '" data-clickable class="' + (x.status === 'cancelled' ? 'st-muted-row' : '') + '"><td class="nowrap"><b>' + esc(x.number) + '</b></td>' +
          '<td class="nowrap">' + U.fmtDate(x.issueDate) + '</td><td>' + esc((x.buyer && x.buyer.name) || '—') + '</td>' +
          '<td class="truncate" style="max-width:280px">' + esc(((x.items || [])[0] || {}).desc || '') + ((x.items || []).length > 1 ? ' (+' + (x.items.length - 1) + ')' : '') + '</td>' +
          '<td class="num"><b>' + money(M.receiptTotal(x)) + '</b></td>' +
          '<td>' + (x.status === 'cancelled' ? '<span class="badge badge--bad">anulowany</span>' : (x.kpPaymentId ? '<span class="badge badge--brand">📒 Korepetycje</span>' : '<span class="badge badge--ok">wystawiony</span>')) + '</td>' +
          '<td class="actions-cell"><a class="btn btn--xs btn--ghost" href="#/receipts/view/' + esc(x.id) + '">Podgląd</a></td></tr>').join('') +
        '</tbody></table></div><div class="card__foot small">Razem (bez anulowanych): <b>' + money(total) + '</b></div></div>'
        : '<div class="card">' + UI.empty('🧾', 'Brak rachunków w ' + Y + ' r.', 'Wystaw pierwszy rachunek — albo w Przychodach kliknij „🧾 Rachunek” przy wpłacie z Korepetycji.', '<a class="btn btn--brand" href="#/receipts/new">+ Nowy rachunek</a>') + '</div>');
    el.onchange = (e) => { if (e.target.name === 'year') { ST.ui.year = +e.target.value; ST.App.render(); } };
    el.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (b && b.getAttribute('data-act') === 'csv') { U.download('studio-rachunki-' + Y + '.csv', M.csvReceipts(ST.data, M.receiptsOfYear(ST.data, Y)), 'text/csv;charset=utf-8'); return; }
      if (e.target.closest('a,button')) return;
      const tr = e.target.closest('[data-href]');
      if (tr) ST.App.go(tr.getAttribute('data-href'));
    };
  }
  function sellerOk(s) { return !!((s.firstName && s.lastName) || s.businessName) && !!s.street && !!s.city; }
  function sellerWarn() {
    return sellerOk(ST.data.settings.seller) ? '' : '<div class="st-note st-note--warn">✍️ Uzupełnij <b>dane sprzedawcy</b> (imię i nazwisko, adres) w <a class="st-link" href="#/settings">Ustawieniach</a> — bez nich nie wystawisz rachunku.</div>';
  }

  /* ---------------- formularz ---------------- */
  function blank() {
    const st = ST.data.settings.receipt, t = U.today();
    return { issueDate: t, saleDate: t, place: st.place || '', buyer: { name: '', address: '', nip: '' }, items: [{ desc: '', qty: 1, unit: 'usł.', price: '' }],
      method: st.method || 'cash', paid: true, dueDate: '', sourceId: (H.visibleSources()[0] || { id: 'A' }).id, kpPaymentId: null, incomeId: null, annotation: st.annotation || '', note: '' };
  }
  function form(el, r) {
    const d = ST.data, edit = r.parts[1] === 'edit';
    let draft, info = '', orig = null;
    ST.App._waitKp = false;
    if (edit) {
      orig = d.receipts.find((x) => x.id === r.parts[2]);
      if (!orig) { el.innerHTML = UI.empty('🧾', 'Nie ma takiego rachunku', '', '<a class="btn" href="#/receipts">← Rachunki</a>'); return; }
      if (orig.status === 'cancelled') { el.innerHTML = UI.empty('🚫', 'Rachunek ' + orig.number + ' jest anulowany', 'Anulowanego rachunku nie zmienia się — wystaw nowy.', '<a class="btn btn--brand" href="#/receipts/new?copy=' + esc(orig.id) + '">Wystaw ponownie</a> <a class="btn" href="#/receipts">← Rachunki</a>'); return; }
      draft = M.clone(orig);
    } else if (r.query.kpPayment) {
      const id = r.query.kpPayment;
      const existing = d.receipts.find((x) => x.kpPaymentId === id && x.status !== 'cancelled');
      if (existing) {
        el.innerHTML = UI.empty('🧾', 'Ta wpłata ma już rachunek ' + existing.number, 'Wystawiony ' + U.fmtDate(existing.issueDate) + ' na ' + money(M.receiptTotal(existing)) + '.',
          '<a class="btn btn--brand" href="#/receipts/view/' + esc(existing.id) + '">Pokaż rachunek</a> <a class="btn" href="#/income">← Przychody</a>');
        return;
      }
      const p = M.kpPayments(ST.kp).find((x) => x.id === id);
      if (!p) {
        if (!ST.kp || ST.kp.loading) {
          ST.App._waitKp = true;
          el.innerHTML = '<div class="empty"><div class="empty__art" style="font-size:30px">📒</div><h3>Wczytuję wpłatę z Korepetycji…</h3><p>Chwileczkę.</p></div>';
          return;
        }
        ST.App._waitKp = true;   // po „↻ Odśwież” sprawdzimy jeszcze raz
        el.innerHTML = UI.empty('📒', 'Nie znalazłem tej wpłaty w Korepetycjach', (ST.kp && ST.kp.error ? esc(ST.kp.error) + '. ' : '') + 'Mogła zostać usunięta albo nie jest jeszcze zapisana na koncie. Spróbuj odświeżyć.',
          '<button class="btn" data-shell="kpRefresh">↻ Odśwież z Korepetycji</button> <a class="btn btn--brand" href="#/receipts/new">Pusty rachunek</a>');
        return;
      }
      draft = M.receiptFromKp(d, p, U.today());
      info = '📒 Z wpłaty w Korepetycjach: ' + U.fmtDate(p.date) + ' · ' + money(p.amount) + (p.studentName ? ' · ' + p.studentName : '') + (p.parentContact ? ' (kontakt do rodzica: ' + p.parentContact + ')' : '') +
        '. Wpłata pokaże numer rachunku i nie policzy się podwójnie.';
    } else if (r.query.income) {
      const inc = d.incomes.find((x) => x.id === r.query.income);
      const existing = inc && d.receipts.find((x) => x.incomeId === inc.id && x.status !== 'cancelled');
      if (existing) { ST.App.go('#/receipts/view/' + existing.id); return; }
      draft = blank();
      if (inc) {
        Object.assign(draft, { saleDate: inc.date, sourceId: inc.sourceId, incomeId: inc.id, method: M.PAY_METHODS[inc.method] ? inc.method : draft.method });
        draft.buyer.name = inc.counterparty || '';
        draft.items = [{ desc: inc.desc || M.sourceById(d, inc.sourceId).name, qty: 1, unit: 'usł.', price: inc.amount }];
        info = '💰 Do przychodu z ' + U.fmtDate(inc.date) + ' (' + money(inc.amount) + ') — nie policzy się podwójnie.';
      }
    } else if (r.query.copy) {
      const src = d.receipts.find((x) => x.id === r.query.copy);
      draft = blank();
      if (src) {
        ['place', 'buyer', 'items', 'method', 'paid', 'sourceId', 'annotation', 'note', 'saleDate'].forEach((k) => { draft[k] = M.clone(src[k]); });
        if (src.status === 'cancelled') { draft.kpPaymentId = src.kpPaymentId || null; draft.incomeId = src.incomeId || null; info = 'Nowy rachunek w miejsce anulowanego ' + src.number + '.'; }
      }
    } else draft = blank();

    const st = d.settings.receipt;
    const srcOpts = d.settings.sources.filter((s) => !s.hidden || s.id === draft.sourceId).map((s) => [s.id, M.sourceLabel(d, s.id)]);
    const year = U.yearOf(draft.issueDate);
    const numberInfo = edit ? '<b>' + esc(orig.number) + '</b>' : 'zostanie nadany: <b id="rcNo">' + esc(M.formatNumber(st.format, M.nextSeq(d, year), draft.issueDate)) + '</b>';
    el.innerHTML =
      '<div class="page-head"><div class="page-head__text"><h2>' + (edit ? 'Edytuj rachunek' : 'Nowy rachunek') + '</h2><p>Numer: ' + numberInfo + '</p></div>' +
      '<div class="page-head__actions"><a class="btn btn--sm" href="' + (edit ? '#/receipts/view/' + esc(orig.id) : '#/receipts') + '">Anuluj</a><button class="btn btn--sm btn--brand" data-act="save">💾 Zapisz rachunek</button></div></div>' +
      sellerWarn() +
      (info ? '<div class="st-note st-note--info">' + esc(info) + '</div>' : '') +
      (edit ? '<div class="st-note">✏️ Jeśli rachunek trafił już do klienta, zamiast go zmieniać lepiej go <b>anulować</b> i wystawić nowy.</div>' : '') +
      '<form id="rcForm" novalidate>' +
      '<div class="grid grid-2">' +
        '<div class="card"><div class="card__head"><h2>📄 Dokument</h2></div><div class="card__body form-grid">' +
          UI.field('Data wystawienia', UI.input('issueDate', draft.issueDate, { type: 'date', required: true })) +
          UI.field('Data sprzedaży / wykonania usługi', UI.input('saleDate', draft.saleDate, { type: 'date', required: true })) +
          UI.field('Miejsce wystawienia', UI.input('place', draft.place, { placeholder: 'np. Warszawa' })) +
          UI.field('Źródło przychodu', UI.select('sourceId', srcOpts, draft.sourceId)) +
        '</div></div>' +
        '<div class="card"><div class="card__head"><h2>👤 Nabywca <span class="dim small">(opcjonalnie)</span></h2></div><div class="card__body form-grid">' +
          UI.field('Imię i nazwisko / nazwa', UI.input('buyerName', draft.buyer.name, { placeholder: 'np. Jan Kowalski' }), '', 'span2') +
          UI.field('Adres', UI.textarea('buyerAddress', draft.buyer.address, { rows: 2, placeholder: 'ulica, kod, miasto' }), '', 'span2') +
          UI.field('NIP nabywcy', UI.input('buyerNip', draft.buyer.nip, { placeholder: 'tylko firma' })) +
        '</div></div>' +
      '</div>' +
      '<div class="card mt-4"><div class="card__head"><h2>🧾 Pozycje</h2><button type="button" class="btn btn--sm" data-act="addItem">+ Pozycja</button></div>' +
        '<div class="card__body"><div id="rcItems"></div>' +
        '<div class="st-total-box"><div>Razem do zapłaty: <b id="rcTotal"></b></div><div class="small muted">Słownie: <span id="rcWords"></span></div></div></div></div>' +
      '<div class="grid grid-2 mt-4">' +
        '<div class="card"><div class="card__head"><h2>💳 Zapłata</h2></div><div class="card__body form-grid">' +
          UI.field('Sposób zapłaty', UI.select('method', Object.keys(M.PAY_METHODS).map((k) => [k, M.PAY_METHODS[k]]), draft.method)) +
          UI.field('Termin zapłaty', UI.input('dueDate', draft.dueDate, { type: 'date' }), 'Puste = bez terminu') +
          '<div class="span2">' + UI.check('paid', draft.paid !== false, 'Zapłacono') + '</div>' +
        '</div></div>' +
        '<div class="card"><div class="card__head"><h2>📝 Adnotacja i uwagi</h2></div><div class="card__body form-grid">' +
          UI.field('Adnotacja na rachunku', UI.textarea('annotation', draft.annotation, { rows: 3 }),
            st.annotationConfirmed ? 'Tekst domyślny ustawisz w Ustawieniach → Rachunki.' : '⚠️ Treść adnotacji potwierdź z księgową (Ustawienia → Rachunki).', 'span2') +
          UI.field('Uwagi (drukowane)', UI.input('note', draft.note, { placeholder: 'opcjonalnie' }), '', 'span2') +
        '</div></div>' +
      '</div></form>' +
      '<div class="row mt-4" style="justify-content:flex-end"><button class="btn btn--brand" data-act="save">💾 Zapisz rachunek</button></div>';

    const itemsEl = el.querySelector('#rcItems');
    const items = draft.items.map((x) => Object.assign({ unit: 'usł.' }, x));
    function drawItems() {
      itemsEl.innerHTML = '<div class="st-items">' + items.map((it, i) =>
        '<div class="st-item" data-i="' + i + '">' +
          '<div class="field st-item__desc"><label for="it_d' + i + '">Nazwa towaru lub usługi</label><input class="input" id="it_d' + i + '" data-f="desc" value="' + esc(it.desc) + '" placeholder="np. Korepetycje z języka angielskiego — listopad 2026"></div>' +
          '<div class="field st-item__qty"><label for="it_q' + i + '">Ilość</label><input class="input" id="it_q' + i + '" data-f="qty" inputmode="decimal" value="' + esc(typeof it.qty === 'number' ? qty(it.qty) : String(it.qty == null ? '' : it.qty)) + '"></div>' +
          '<div class="field st-item__unit"><label for="it_u' + i + '">J.m.</label><input class="input" id="it_u' + i + '" data-f="unit" value="' + esc(it.unit || '') + '"></div>' +
          '<div class="field st-item__price"><label for="it_p' + i + '">Cena jedn. (zł)</label><input class="input" id="it_p' + i + '" data-f="price" inputmode="decimal" value="' + esc(typeof it.price === 'number' ? U.amount(it.price).replace(/ /g, ' ') : String(it.price == null ? '' : it.price)) + '"></div>' +
          '<div class="st-item__val"><span class="tiny dim">Wartość</span><b data-val>' + money(M.lineValue({ qty: U.parseAmount(it.qty) || 0, price: U.parseAmount(it.price) || 0 })) + '</b></div>' +
          '<button type="button" class="icon-btn icon-btn--sm st-item__del" data-act="delItem" data-i="' + i + '" title="Usuń pozycję" aria-label="Usuń pozycję"' + (items.length < 2 ? ' disabled' : '') + '>✕</button>' +
        '</div>').join('') + '</div>';
      totals();
    }
    function readItems() {
      itemsEl.querySelectorAll('.st-item').forEach((row) => {
        const i = +row.getAttribute('data-i');
        row.querySelectorAll('[data-f]').forEach((inp) => { items[i][inp.getAttribute('data-f')] = inp.value; });
      });
    }
    function totals() {
      let t = 0;
      itemsEl.querySelectorAll('.st-item').forEach((row) => {
        const q = U.parseAmount(row.querySelector('[data-f=qty]').value), p = U.parseAmount(row.querySelector('[data-f=price]').value);
        const v = M.lineValue({ qty: q || 0, price: p || 0 });
        row.querySelector('[data-val]').textContent = money(v);
        t += v;
      });
      el.querySelector('#rcTotal').textContent = money(t);
      el.querySelector('#rcWords').textContent = U.slownie(t);
    }
    drawItems();

    el.oninput = (e) => {
      if (e.target.closest('.st-item')) totals();
      if (!edit && e.target.name === 'issueDate' && U.isDate(e.target.value)) {
        const no = el.querySelector('#rcNo');
        if (no) no.textContent = M.formatNumber(st.format, M.nextSeq(ST.data, U.yearOf(e.target.value)), e.target.value);
      }
    };
    el.onchange = el.oninput;
    el.onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.getAttribute('data-act');
      if (a === 'addItem') { readItems(); items.push({ desc: '', qty: 1, unit: items[items.length - 1].unit || 'usł.', price: '' }); drawItems(); itemsEl.querySelectorAll('[data-f=desc]')[items.length - 1].focus(); }
      if (a === 'delItem') { readItems(); items.splice(+b.getAttribute('data-i'), 1); drawItems(); }
      if (a === 'save') await save();
    };

    async function save() {
      const fEl = el.querySelector('#rcForm');
      UI.clearErrors(fEl);
      readItems();
      const v = UI.values(fEl);
      const seller = ST.data.settings.seller;
      if (!sellerOk(seller)) { UI.toast('Najpierw uzupełnij dane sprzedawcy', { type: 'bad', desc: 'Ustawienia → Dane sprzedawcy (imię i nazwisko, adres).' }); return; }
      if (!U.isDate(v.issueDate)) return UI.fieldError(fEl, 'issueDate', 'Wpisz datę wystawienia.');
      if (!U.isDate(v.saleDate)) return UI.fieldError(fEl, 'saleDate', 'Wpisz datę sprzedaży.');
      if (v.dueDate && !U.isDate(v.dueDate)) return UI.fieldError(fEl, 'dueDate', 'Popraw termin zapłaty.');
      const its = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i], q = U.parseAmount(it.qty), p = U.parseAmount(it.price);
        const blankRow = !String(it.desc).trim() && !String(it.price).trim();
        if (blankRow && items.length > 1) continue;
        const row = itemsEl.querySelector('.st-item[data-i="' + i + '"]');
        const bad = (f, msg) => { const inp = row.querySelector('[data-f=' + f + ']'); inp.focus(); UI.toast(msg, { type: 'bad' }); };
        if (!String(it.desc).trim()) return bad('desc', 'Wpisz nazwę pozycji ' + (i + 1) + '.');
        if (!(q > 0)) return bad('qty', 'Ilość w pozycji ' + (i + 1) + ' musi być większa od zera.');
        if (!(p >= 0)) return bad('price', 'Popraw cenę w pozycji ' + (i + 1) + ' (np. 80,00).');
        its.push({ desc: String(it.desc).trim(), qty: q, unit: String(it.unit || '').trim(), price: p });
      }
      if (!its.length || U.sum(its, M.lineValue) <= 0) { UI.toast('Rachunek musi mieć kwotę większą od zera', { type: 'bad' }); return; }
      const y = U.yearOf(v.issueDate);
      if (edit && y !== orig.year) return UI.fieldError(fEl, 'issueDate', 'Rachunek ma numer z ' + orig.year + ' r. — data wystawienia musi zostać w tym roku. Inny rok = anuluj i wystaw nowy.');
      if (!edit) {
        const last = M.receiptsOfYear(ST.data, y).slice(-1)[0];
        if (last && last.issueDate > v.issueDate) {
          const ok = await UI.confirm({ title: 'Data wcześniejsza niż na poprzednim rachunku', text: 'Ostatni rachunek ' + last.number + ' ma datę ' + U.fmtDate(last.issueDate) + '. Numery powinny rosnąć razem z datami. Zapisać mimo to?', confirmLabel: 'Zapisz mimo to' });
          if (!ok) return;
        }
      }
      const rec = {
        issueDate: v.issueDate, saleDate: v.saleDate, place: v.place.trim(), sourceId: v.sourceId,
        buyer: { name: v.buyerName.trim(), address: v.buyerAddress.trim(), nip: v.buyerNip.trim() },
        items: its, method: v.method, dueDate: v.dueDate || '', paid: !!v.paid, annotation: v.annotation.trim(), note: v.note.trim(),
        kpPaymentId: draft.kpPaymentId || null, incomeId: draft.incomeId || null
      };
      let id;
      ST.App.commit((dd) => {
        if (edit) { Object.assign(dd.receipts.find((x) => x.id === orig.id), rec, { updatedAt: new Date().toISOString() }); id = orig.id; }
        else {
          const seq = M.nextSeq(dd, y);
          id = U.uid('rc');
          dd.receipts.push(Object.assign({
            id: id, year: y, seq: seq, number: M.formatNumber(dd.settings.receipt.format, seq, v.issueDate), status: 'issued',
            title: dd.settings.receipt.title || 'Rachunek', seller: M.clone(dd.settings.seller), signatures: dd.settings.receipt.signatures !== false,
            createdAt: new Date().toISOString()
          }, rec));
        }
      }, { render: false });
      ST.App._waitKp = false;
      UI.toast(edit ? 'Zapisano zmiany' : 'Wystawiono rachunek', { desc: ST.data.receipts.find((x) => x.id === id).number + ' · ' + money(U.sum(its, M.lineValue)) });
      ST.App.go('#/receipts/view/' + id);
    }
  }

  /* ---------------- arkusz A4 ---------------- */
  V.receiptSheet = function (x) {
    const s = x.seller || ST.data.settings.seller;
    const lines = (arr) => arr.filter((l) => l && String(l).trim()).map((l) => '<div>' + esc(l) + '</div>').join('');
    const sellerName = [s.firstName, s.lastName].filter(Boolean).join(' ');
    const total = M.receiptTotal(x);
    return '<article class="st-sheet' + (x.status === 'cancelled' ? ' is-cancelled' : '') + '">' +
      (x.status === 'cancelled' ? '<div class="st-sheet__stamp">ANULOWANY</div>' : '') +
      '<div class="st-sheet__meta"><div>' + (x.place ? esc(x.place) + ', ' : '') + 'dnia ' + U.fmtDate(x.issueDate) + '</div><div>Data sprzedaży: ' + U.fmtDate(x.saleDate) + '</div></div>' +
      '<h1 class="st-sheet__title">' + esc(x.title || 'Rachunek') + ' nr ' + esc(x.number) + '</h1>' +
      '<div class="st-sheet__parties">' +
        '<div><h3>Sprzedawca</h3>' + lines([s.businessName, sellerName, s.street, s.city]) + (s.nip ? '<div>NIP: ' + esc(s.nip) + '</div>' : '') + (s.regon ? '<div>REGON: ' + esc(s.regon) + '</div>' : '') +
          lines([s.email, s.phone]) + '</div>' +
        '<div><h3>Nabywca</h3>' + (x.buyer && (x.buyer.name || x.buyer.address) ? lines([x.buyer.name].concat(String(x.buyer.address || '').split(/\n/))) + (x.buyer.nip ? '<div>NIP: ' + esc(x.buyer.nip) + '</div>' : '') : '<div class="st-sheet__dim">—</div>') + '</div>' +
      '</div>' +
      '<table class="st-sheet__table"><thead><tr><th>Lp.</th><th>Nazwa towaru lub usługi</th><th class="num">Ilość</th><th>J.m.</th><th class="num">Cena jedn.</th><th class="num">Wartość</th></tr></thead><tbody>' +
        (x.items || []).map((it, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(it.desc) + '</td><td class="num">' + qty(it.qty) + '</td><td>' + esc(it.unit || '') + '</td><td class="num">' + money(it.price) + '</td><td class="num">' + money(M.lineValue(it)) + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td colspan="5" class="num">Razem do zapłaty:</td><td class="num"><b>' + money(total) + '</b></td></tr></tfoot></table>' +
      '<div class="st-sheet__words">Słownie: ' + esc(U.slownie(total)) + '</div>' +
      '<div class="st-sheet__pay">Sposób zapłaty: <b>' + esc(M.PAY_METHODS[x.method] || x.method || '') + '</b>' +
        (x.paid !== false ? ' · <b>zapłacono</b>' : (x.dueDate ? ' · termin zapłaty: <b>' + U.fmtDate(x.dueDate) + '</b>' : '')) +
        (x.method === 'transfer' && s.bank && x.paid === false ? '<br>Nr konta: ' + esc(s.bank) : '') + '</div>' +
      (x.annotation ? '<div class="st-sheet__note">' + esc(x.annotation) + '</div>' : '') +
      (x.note ? '<div class="st-sheet__note">' + esc(x.note) + '</div>' : '') +
      (x.status === 'cancelled' ? '<div class="st-sheet__note"><b>Rachunek anulowany</b> ' + U.fmtDate(x.cancelledAt) + (x.cancelReason ? ' — ' + esc(x.cancelReason) : '') + '</div>' : '') +
      (x.signatures !== false ? '<div class="st-sheet__sign"><div>podpis osoby upoważnionej do odbioru</div><div>podpis osoby upoważnionej do wystawienia</div></div>' : '') +
      '</article>';
  };

  /* ---------------- podgląd ---------------- */
  function view(el, id) {
    const d = ST.data;
    const x = d.receipts.find((r) => r.id === id);
    if (!x) { el.innerHTML = UI.empty('🧾', 'Nie ma takiego rachunku', '', '<a class="btn" href="#/receipts">← Rachunki</a>'); return; }
    const last = M.isLastOfYear(d, x);
    let link = '';
    if (x.kpPaymentId) {
      const p = M.kpPayments(ST.kp).find((q) => q.id === x.kpPaymentId);
      link = p ? '📒 Wpłata w Korepetycjach: ' + U.fmtDate(p.date) + ' · ' + money(p.amount) + (p.studentName ? ' · ' + p.studentName : '') + ' — <a class="st-link" href="korepetycje.html#/payments">otwórz w Korepetycjach</a>'
        : '📒 Rachunek do wpłaty z Korepetycji' + (ST.kp && ST.kp.ok ? ' — tej wpłaty nie ma już w Korepetycjach, więc rachunek liczy się sam jako przychód.' : '.');
    } else if (x.incomeId) {
      const inc = d.incomes.find((i) => i.id === x.incomeId);
      link = inc ? '💰 Do przychodu z ' + U.fmtDate(inc.date) + ' (' + money(inc.amount) + ')' : '💰 Przychód, do którego wystawiono rachunek, został usunięty — rachunek liczy się sam.';
    }
    el.innerHTML =
      '<div class="page-head st-noprint"><div class="page-head__text"><h2>' + esc(x.title || 'Rachunek') + ' ' + esc(x.number) + '</h2><p>' +
        (x.status === 'cancelled' ? '<span class="badge badge--bad">anulowany</span> ' : '<span class="badge badge--ok">wystawiony</span> ') + money(M.receiptTotal(x)) + ' · ' + esc(H.src(x.sourceId || M.KP_SOURCE)) + '</p></div>' +
      '<div class="page-head__actions"><a class="btn btn--sm" href="#/receipts">← Rachunki</a>' +
        '<button class="btn btn--sm btn--brand" data-act="print">🖨️ Drukuj / PDF</button>' +
        (x.status !== 'cancelled' ? '<a class="btn btn--sm" href="#/receipts/edit/' + esc(x.id) + '">✏️ Edytuj</a><button class="btn btn--sm" data-act="cancel">🚫 Anuluj rachunek</button>'
          : '<a class="btn btn--sm" href="#/receipts/new?copy=' + esc(x.id) + '">Wystaw ponownie</a>') +
        (last ? '<button class="btn btn--sm btn--danger-soft" data-act="delete">🗑 Usuń</button>' : '') +
      '</div></div>' +
      (link ? '<div class="st-note st-noprint">' + link + '</div>' : '') +
      (!last ? '<p class="tiny dim st-noprint">Usunąć można tylko ostatni rachunek w roku (numeracja bez dziur) — ten możesz anulować.</p>' : '') +
      '<div class="st-sheet-wrap">' + V.receiptSheet(x) + '</div>';
    el.onclick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.getAttribute('data-act');
      if (a === 'print') window.print();
      if (a === 'cancel') {
        const reason = await UI.confirm({
          title: 'Anulować rachunek ' + x.number + '?', text: 'Rachunek zostanie z numerem i napisem „ANULOWANY” — numeracja nie ma dziur. Nie będzie liczony jako przychód.',
          html: '<div class="field mt-3"><label for="stCancelWhy">Powód (opcjonalnie)</label><input class="input" id="stCancelWhy" placeholder="np. błędna kwota — wystawiono nowy"></div>',
          confirmLabel: 'Anuluj rachunek', cancelLabel: 'Nie', danger: true, focusInput: true,
          collect: (root) => ({ why: root.querySelector('#stCancelWhy').value.trim() })
        });
        if (!reason) return;
        ST.App.commit((dd) => { const r = dd.receipts.find((q) => q.id === x.id); r.status = 'cancelled'; r.cancelledAt = U.today(); r.cancelReason = reason.why || ''; });
        UI.toast('Anulowano rachunek ' + x.number, { type: 'warn' });
      }
      if (a === 'delete') {
        const ok = await UI.confirm({ title: 'Usunąć rachunek ' + x.number + '?', text: 'To ostatni rachunek w ' + x.year + ' r., więc można go usunąć — następny dostanie ten sam numer. Tego nie da się cofnąć.', confirmLabel: 'Usuń', danger: true });
        if (!ok) return;
        ST.App.commit((dd) => { dd.receipts = dd.receipts.filter((q) => q.id !== x.id); }, { render: false });
        UI.toast('Usunięto rachunek ' + x.number);
        ST.App.go('#/receipts');
      }
    };
  }
})();
