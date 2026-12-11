/* ============================================================
   💼 Studio — model.js
   Kształt danych, wartości domyślne (źródła A–I, parametry podatkowe
   i ZUS z datą „stan na”), rejestr przychodów (ręczne + Korepetycje +
   rachunki, bez dublowania), limity, terminy, szacunek podatku i ZUS.
   Czyste funkcje — bez DOM (testy w Node).
   ============================================================ */
(function (root) {
  'use strict';
  const ST = root.ST = root.ST || {};
  const U = ST.U || (typeof require !== 'undefined' ? require('./util.js') : null);
  const { round2, sum, isDate, yearOf, monthOf, pad, addDays, quarterRange, daysBetween, daysInYear, plural, nextWorkday, fmtDate, MONTHS } = U;
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------------- Źródła przychodu A–I ---------------- */
  const DEFAULT_SOURCES = [
    { id: 'A', icon: '🦉', name: 'Sowie Fiszki — subskrypcje Premium' },
    { id: 'B', icon: '🛒', name: 'Sklep z materiałami cyfrowymi (PDF, e-booki)' },
    { id: 'C', icon: '📒', name: 'Korepetycje z angielskiego' },
    { id: 'D', icon: '📷', name: 'Fotografia (banki zdjęć, zlecenia)' },
    { id: 'E', icon: '🎬', name: 'Filmy (YouTube / AdSense, współprace, barter)' },
    { id: 'F', icon: '🎨', name: 'Malowanie i rysunek na zamówienie' },
    { id: 'G', icon: '🌐', name: 'Strony internetowe' },
    { id: 'H', icon: '📘', name: 'Facebook — zarobki za wyświetlenia (Meta)' },
    { id: 'I', icon: '🎵', name: 'Muzyka z AI (DistroKid)' }
  ];
  const KP_SOURCE = 'C';
  const SF_SOURCE = 'A';   // 🦉 Sowie Fiszki — płatności za Premium (#116, Stripe)

  /* stawki ryczałtu z ustawy (podatki.gov.pl „Stawki i limity”, 2026); 12,5% to nie osobna stawka —
     dotyczy nadwyżki ponad 100 000 zł przy 8,5% (np. najem) */
  const RYCZ_RATES = [17, 15, 14, 12, 10, 8.5, 5.5, 3, 2];

  const PAY_METHODS = {
    cash: 'Gotówka', transfer: 'Przelew', blik: 'BLIK', card: 'Karta',
    online: 'Płatność online (PayPal, Stripe…)', barter: 'Barter (wartość rynkowa)', other: 'Inny'
  };
  const KP_METHODS = { cash: 'cash', transfer: 'transfer', blik: 'blik', card: 'card' };
  const KP_METHOD_LABEL = { cash: 'Gotówka', transfer: 'Przelew', blik: 'BLIK', card: 'Karta', package: 'Pakiet lekcji' };

  const COST_CATEGORIES = {
    software:  { icon: '💻', label: 'Oprogramowanie i subskrypcje' },
    hosting:   { icon: '🌐', label: 'Hosting, domeny, internet' },
    equipment: { icon: '🖥️', label: 'Sprzęt (komputer, aparat, mikrofon)' },
    materials: { icon: '📚', label: 'Materiały i książki' },
    office:    { icon: '🖨️', label: 'Biuro i druk' },
    phone:     { icon: '📱', label: 'Telefon' },
    transport: { icon: '🚗', label: 'Dojazdy i transport' },
    ads:       { icon: '📣', label: 'Reklama i promocja' },
    services:  { icon: '🧾', label: 'Usługi (księgowość, prawne)' },
    training:  { icon: '🎓', label: 'Szkolenia' },
    fees:      { icon: '🏦', label: 'Opłaty i prowizje (bank, platformy)' },
    other:     { icon: '•',  label: 'Inne' }
  };

  const TAX_FORMS = {
    undecided: 'Jeszcze nie wybrana',
    ryczalt: 'Ryczałt od przychodów ewidencjonowanych',
    skala: 'Skala podatkowa (12% / 32%)',
    liniowy: 'Podatek liniowy (19%)'
  };
  const ZUS_MODES = {
    auto: 'Automatycznie od daty JDG (ulga na start → preferencyjny → dalej)',
    ulga: 'Ulga na start (tylko składka zdrowotna)',
    pref: 'Preferencyjny ZUS (24 miesiące)',
    malyplus: 'Mały ZUS Plus',
    full: 'Pełny ZUS',
    employee: 'Etat z pensją ≥ płaca minimalna (tylko zdrowotna)'
  };
  const ZUS_STAGE_SHORT = { ulga: 'Ulga na start', pref: 'Preferencyjny', malyplus: 'Mały ZUS Plus', full: 'Pełny ZUS', employee: 'Etat (zbieg)', none: '—' };

  const DEFAULT_ANNOTATION = 'Sprzedawca zwolniony podmiotowo z podatku VAT na podstawie art. 113 ust. 1 ustawy o VAT.';

  /* ---------------- Parametry podatkowe i ZUS (edytowalne w Ustawieniach) ----------------
     Sprawdzone 30.11.2026 — źródła w polu „sources”; „todo” = wartości do aktualizacji. */
  const DEFAULT_PARAMS = {
    2026: {
      asOf: '2026-11-30',
      todo: [],
      note: '',
      sources: [
        'Płaca minimalna 2026 i zdrowotna: https://www.zus.pl/-/informacja-w-sprawie-podstawy-wymiaru-składki-oraz-kwoty-składki-na-ubezpieczenie-zdrowotne-w-2026-r. (2.02.2026)',
        'Składki społeczne 2026: https://www.zus.pl/-/nowe-wysokości-składek-na-ubezpieczenia-społeczne-w-2026-r. (30.12.2025)',
        'Wypadkowa 1,67% (do 9 ubezpieczonych): https://www.zus.pl/-/złóż-informację-zus-iwa-o-danych-do-ustalenia-stopy-procentowej-składki-na-ubezpieczenie-wypadkowe',
        'Mały ZUS Plus: https://www.biznes.gov.pl/pl/portal/00284 (31.12.2025) · Ulga na start: https://www.biznes.gov.pl/pl/portal/00285',
        'Limit odliczenia zdrowotnej (liniowy): https://podatki.gov.pl/ulgi-i-odliczenia/odliczenie-skladek-na-ubezpieczenie-zdrowotne-pit (23.11.2026)',
        'PIT — skala, liniowy, stawki ryczałtu: https://podatki.gov.pl/podatki-firmowe/pit/stawki-i-limity (15.12.2025)',
        'Działalność nierejestrowana: https://podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana (26.11.2026)',
        'Zwolnienie z VAT 240 000 zł: https://podatki.gov.pl/podatki-firmowe/vat/poradniki-i-informatory/zwolnienie-podmiotowe-od-podatku-vat (26.11.2026)'
      ].join('\n'),
      minWage: 4806,
      avgWageForecast: 9420,
      unregQuarterLimit: 10813.5,
      vatLimit: 240000,
      zusPrefBase: 1441.8,
      zusFullBase: 5652,
      rateEmer: 19.52, rateRent: 8, rateChor: 2.45, rateWyp: 1.67, rateFp: 2.45,
      malyPlusMin: 1441.8, malyPlusMax: 5652, malyPlusRevLimit: 120000,
      healthScaleRate: 9, healthLinRate: 4.9,
      healthMin: 432.54, healthMinJan: 314.96, linHealthDeductLimit: 14100,
      ryczAvgWage: 9228.64, ryczT1Limit: 60000, ryczT2Limit: 300000, ryczH1: 498.35, ryczH2: 830.58, ryczH3: 1495.04,
      pitRate1: 12, pitRate2: 32, pitThreshold: 120000, pitReducing: 3600, linRate: 19
    },
    2027: {
      asOf: '2026-11-30',
      todo: ['linHealthDeductLimit', 'ryczAvgWage', 'ryczH1', 'ryczH2', 'ryczH3', 'malyPlusRevLimit'],
      note: 'Zdrowotna na ryczałcie i limit odliczenia na liniowym na 2027 r. nie są jeszcze znane — wpisane wartości z 2026 r. (do aktualizacji). ' +
        'Skala PIT bez zmian: prezydent zawetował 27.11.2026 ustawę zmieniającą progi od 2027 r.',
      sources: [
        'Płaca minimalna 2027 (4950 zł): https://eli.gov.pl/eli/DU/2026/1213 (Dz.U. 2026 poz. 1213, 15.09.2026)',
        'Prognozowane przeciętne wynagrodzenie 2027 (10 033 zł): https://eli.gov.pl/api/acts/MP/2026/1098/text/I/M20261098.pdf (M.P. 2026 poz. 1098, 4.11.2026)',
        'ZUS 2027 (wyliczone; sumy zgodne z): https://www.infakt.pl/blog/zus-2027-duzy-i-maly-zus-w-gore/ (23.10.2026)',
        'Weto ustawy o progach PIT od 2027: https://tvn24.pl/biznes/z-kraju/prezydent-karol-nawrocki-zawetowal-ustawe-podnoszaca-progi-podatkowe-st9356538 (27.11.2026)',
        'Działalność nierejestrowana (225% płacy minimalnej): https://podatki.gov.pl/poradniki-i-informatory/dzialalnosc-nierejestrowana'
      ].join('\n'),
      minWage: 4950,
      avgWageForecast: 10033,
      unregQuarterLimit: 11137.5,
      vatLimit: 240000,
      zusPrefBase: 1485,
      zusFullBase: 6019.8,
      rateEmer: 19.52, rateRent: 8, rateChor: 2.45, rateWyp: 1.67, rateFp: 2.45,
      malyPlusMin: 1485, malyPlusMax: 6019.8, malyPlusRevLimit: 120000,
      healthScaleRate: 9, healthLinRate: 4.9,
      healthMin: 445.5, healthMinJan: 432.54, linHealthDeductLimit: 14100,
      ryczAvgWage: 9228.64, ryczT1Limit: 60000, ryczT2Limit: 300000, ryczH1: 498.35, ryczH2: 830.58, ryczH3: 1495.04,
      pitRate1: 12, pitRate2: 32, pitThreshold: 120000, pitReducing: 3600, linRate: 19
    }
  };

  /* opisy pól parametrów (Ustawienia → Parametry) */
  const PARAM_GROUPS = [
    { title: 'Płaca i limity', fields: [
      ['minWage', 'Płaca minimalna (miesięcznie)', 'zł'],
      ['avgWageForecast', 'Prognozowane przeciętne wynagrodzenie (do pełnego ZUS)', 'zł'],
      ['unregQuarterLimit', 'Limit działalności nierejestrowanej na kwartał (225% płacy minimalnej)', 'zł'],
      ['vatLimit', 'Limit zwolnienia z VAT (rocznie)', 'zł']
    ] },
    { title: 'Składki społeczne ZUS', fields: [
      ['zusPrefBase', 'Podstawa preferencyjnego ZUS (30% płacy minimalnej)', 'zł'],
      ['zusFullBase', 'Podstawa pełnego ZUS (60% prognozowanego wynagrodzenia)', 'zł'],
      ['rateEmer', 'Emerytalna', '%'], ['rateRent', 'Rentowa', '%'], ['rateChor', 'Chorobowa (dobrowolna)', '%'],
      ['rateWyp', 'Wypadkowa', '%'], ['rateFp', 'Fundusz Pracy (przy pełnym ZUS)', '%'],
      ['malyPlusMin', 'Mały ZUS Plus — najniższa podstawa', 'zł'], ['malyPlusMax', 'Mały ZUS Plus — najwyższa podstawa', 'zł'],
      ['malyPlusRevLimit', 'Mały ZUS Plus — limit przychodu z poprzedniego roku', 'zł']
    ] },
    { title: 'Składka zdrowotna', fields: [
      ['healthScaleRate', 'Skala — stawka od dochodu', '%'], ['healthLinRate', 'Liniowy — stawka od dochodu', '%'],
      ['healthMin', 'Najniższa składka miesięcznie (skala / liniowy, od lutego)', 'zł'],
      ['healthMinJan', 'Najniższa składka w styczniu (z poprzedniego roku składkowego)', 'zł'],
      ['linHealthDeductLimit', 'Liniowy — roczny limit odliczenia zdrowotnej', 'zł'],
      ['ryczAvgWage', 'Ryczałt — przeciętne wynagrodzenie z IV kw. poprzedniego roku', 'zł'],
      ['ryczT1Limit', 'Ryczałt — próg 1 przychodu rocznego (do)', 'zł'], ['ryczT2Limit', 'Ryczałt — próg 2 przychodu rocznego (do)', 'zł'],
      ['ryczH1', 'Ryczałt — składka miesięczna do progu 1', 'zł'], ['ryczH2', 'Ryczałt — składka miesięczna do progu 2', 'zł'],
      ['ryczH3', 'Ryczałt — składka miesięczna powyżej progu 2', 'zł']
    ] },
    { title: 'Podatek dochodowy', fields: [
      ['pitRate1', 'Skala — stawka do progu', '%'], ['pitRate2', 'Skala — stawka ponad próg', '%'],
      ['pitThreshold', 'Skala — próg', 'zł'], ['pitReducing', 'Skala — kwota zmniejszająca podatek (rocznie)', 'zł'],
      ['linRate', 'Podatek liniowy', '%']
    ] }
  ];
  const PARAM_KEYS = PARAM_GROUPS.reduce((a, g) => a.concat(g.fields.map((f) => f[0])), []);

  /* ---------------- Dane domyślne i migracja ---------------- */
  function defaultSettings() {
    return {
      seller: { firstName: '', lastName: '', businessName: '', street: '', city: '', nip: '', regon: '', email: '', phone: '', bank: '' },
      status: { unregFrom: '', jdgFrom: '' },
      receipt: { title: 'Rachunek', format: 'N/RRRR', annotation: DEFAULT_ANNOTATION, annotationConfirmed: false, place: '', method: 'cash', dueDays: 0, signatures: true },
      tax: { form: 'undecided', zusMode: 'auto', afterPref: 'full', chorobowe: false, malyPlusBase: 0, period: 'month', reducingUsed: false },
      kp: { include: true, from: '', countDemo: false },
      sf: { include: true, from: '' },
      sources: DEFAULT_SOURCES.map((s) => ({ id: s.id, icon: s.icon, name: s.name, hidden: false, custom: false, rate: null, vatExcluded: false })),
      params: clone(DEFAULT_PARAMS)
    };
  }
  function defaultData() {
    return { v: 1, settings: defaultSettings(), incomes: [], costs: [], receipts: [], deadlinesDone: {}, customDeadlines: [], kpSkip: {} };
  }
  function migrate(raw) {
    const base = defaultData();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    const d = Object.assign(base, raw);
    const def = defaultSettings();
    const s = d.settings = Object.assign({}, def, (raw.settings && typeof raw.settings === 'object') ? raw.settings : {});
    ['seller', 'status', 'receipt', 'tax', 'kp', 'sf'].forEach((k) => { s[k] = Object.assign({}, def[k], (s[k] && typeof s[k] === 'object') ? s[k] : {}); });
    // źródła: zachowaj zapisane, dopisz brakujące wbudowane
    const src = Array.isArray(s.sources) ? s.sources.filter((x) => x && x.id) : [];
    def.sources.forEach((b) => { if (!src.some((x) => x.id === b.id)) src.push(b); });
    // kolejność: A–I, potem własne (w kolejności dodania)
    const rank = (x) => { const i = DEFAULT_SOURCES.findIndex((b) => b.id === x.id); return i === -1 ? 100 : i; };
    s.sources = src.map((x, i) => ({ x, i })).sort((a, b) => (rank(a.x) - rank(b.x)) || (a.i - b.i))
      .map(({ x }) => Object.assign({ icon: '•', name: x.id, hidden: false, custom: !DEFAULT_SOURCES.some((b) => b.id === x.id), rate: null, vatExcluded: false }, x));
    // parametry: lata z domyślnych + brakujące pola
    const P = (s.params && typeof s.params === 'object') ? s.params : {};
    Object.keys(DEFAULT_PARAMS).forEach((y) => { if (!P[y]) P[y] = clone(DEFAULT_PARAMS[y]); });
    Object.keys(P).forEach((y) => {
      const ref = DEFAULT_PARAMS[y] || DEFAULT_PARAMS[latestDefaultYear()];
      P[y] = Object.assign({}, clone(ref), P[y]);
      if (!Array.isArray(P[y].todo)) P[y].todo = [];
    });
    s.params = P;
    ['incomes', 'costs', 'receipts', 'customDeadlines'].forEach((k) => { d[k] = Array.isArray(d[k]) ? d[k] : []; });
    ['deadlinesDone', 'kpSkip'].forEach((k) => { d[k] = (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) ? d[k] : {}; });
    d.v = 1;
    return d;
  }
  const latestDefaultYear = () => Math.max.apply(null, Object.keys(DEFAULT_PARAMS).map(Number));
  /** parametry na rok (brak roku → najbliższy wcześniejszy / najstarszy znany) */
  function params(data, year) {
    const P = data.settings.params;
    if (P[year]) return P[year];
    const ys = Object.keys(P).map(Number).sort((a, b) => a - b);
    const earlier = ys.filter((y) => y <= year);
    return P[earlier.length ? earlier[earlier.length - 1] : ys[0]];
  }
  /** czy rok ma własne parametry (inaczej — „przyjęto z roku X”) */
  const paramsYearFor = (data, year) => {
    const P = data.settings.params;
    if (P[year]) return year;
    const ys = Object.keys(P).map(Number).sort((a, b) => a - b);
    const earlier = ys.filter((y) => y <= year);
    return earlier.length ? earlier[earlier.length - 1] : ys[0];
  };

  const sourceById = (data, id) => data.settings.sources.find((s) => s.id === id) || { id: id, icon: '•', name: 'Źródło ' + id, rate: null };
  const sourceLabel = (data, id) => { const s = sourceById(data, id); return s.icon + ' ' + (DEFAULT_SOURCES.some((b) => b.id === s.id) ? s.id + '. ' : '') + s.name; };

  /* ---------------- Korepetycje (tylko odczyt dokumentu z tutoring_load) ---------------- */
  function kpPayments(kp) {
    if (!kp || !Array.isArray(kp.payments)) return [];
    const byId = (arr) => { const o = {}; (Array.isArray(arr) ? arr : []).forEach((x) => { if (x && x.id) o[x.id] = x; }); return o; };
    const students = byId(kp.students), lessons = byId(kp.lessons), packages = byId(kp.packages);
    return kp.payments.filter((p) => p && p.id && (p.status || 'paid') === 'paid' && Number(p.amount) > 0 && isDate(p.date)).map((p) => {
      const s = students[p.studentId] || null;
      const ls = (Array.isArray(p.lessonIds) ? p.lessonIds : []).map((id) => lessons[id]).filter(Boolean);
      const pkg = p.packageId ? packages[p.packageId] : null;
      return {
        id: p.id, date: String(p.date).slice(0, 10), amount: round2(p.amount), method: p.method || '',
        studentId: p.studentId || null,
        studentName: s ? [s.firstName, s.lastName].filter(Boolean).join(' ').trim() : '',
        parentContact: s ? (s.parentContact || '') : '',
        lessonCount: ls.length || (Array.isArray(p.lessonIds) ? p.lessonIds.length : 0),
        lessonDates: ls.map((l) => String(l.date || '').slice(0, 10)).filter(isDate).sort(),
        packageCount: pkg ? Number(pkg.lessonsCount) || 0 : 0,
        note: p.note || ''
      };
    });
  }
  function lessonsLabel(n) { return n + ' ' + plural(n, ['lekcja', 'lekcje', 'lekcji']); }
  function kpDesc(p) {
    if (p.packageCount && !p.lessonCount) return 'Korepetycje — pakiet ' + lessonsLabel(p.packageCount);
    if (p.lessonCount) return 'Korepetycje — ' + lessonsLabel(p.lessonCount);
    return 'Korepetycje' + (p.note ? ' — ' + p.note : '');
  }
  /** „listopad 2026” · „październik–listopad 2026” · „grudzień 2026–styczeń 2027” */
  function monthsLabel(dates) {
    const keys = Array.from(new Set(dates.map((d) => d.slice(0, 7)))).sort();
    if (!keys.length) return '';
    const lab = (k) => MONTHS[+k.slice(5, 7) - 1];
    const a = keys[0], b = keys[keys.length - 1];
    if (a === b) return lab(a) + ' ' + a.slice(0, 4);
    if (a.slice(0, 4) === b.slice(0, 4)) return lab(a) + '–' + lab(b) + ' ' + a.slice(0, 4);
    return lab(a) + ' ' + a.slice(0, 4) + '–' + lab(b) + ' ' + b.slice(0, 4);
  }
  /* ---------------- 🦉 Płatności za Premium (#116 — pay_admin_orders, tylko odczyt) ----------------
     Liczą się opłacone zamówienia (bez trybu testowego Stripe); zwrot = „nie liczy się”.
     Data przychodu = dzień zaksięgowania płatności (czas polski). Prowizja Stripe — tylko informacyjnie. */
  const SF_METHOD = { blik: 'BLIK', card: 'karta', p24: 'Przelewy24', link: 'Stripe Link' };
  const SF_KIND = { self: 'za siebie', child: 'za dziecko', students: 'za uczniów', gift: 'kody podarunkowe', link: 'rodzic z linku' };
  function sfPayments(sf) {
    if (!sf || !Array.isArray(sf.orders)) return [];
    return sf.orders.filter((o) => o && o.id && !o.test && (o.status === 'paid' || o.status === 'refunded') && o.paid_at && Number(o.amount_gr) > 0).map((o) => {
      const d = new Date(o.paid_at);
      const date = isNaN(d) ? String(o.paid_at).slice(0, 10) : d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Warsaw' });
      return {
        id: o.id, date: date, amount: round2(o.amount_gr / 100), fee: round2((Number(o.fee_gr) || 0) / 100),
        method: SF_METHOD[o.method] || o.method || '', kind: o.kind, months: Number(o.months) || 0, qty: Number(o.qty) || 1,
        buyer: o.buyer || '', who: Array.isArray(o.who) ? o.who : [], refunded: o.status === 'refunded'
      };
    });
  }
  function sfDesc(p) {
    const m = p.months + ' ' + plural(p.months, ['mies.', 'mies.', 'mies.']);
    return 'Sowie Fiszki Premium — ' + m + (p.qty > 1 ? ' × ' + p.qty : '') + ' (' + (SF_KIND[p.kind] || p.kind) + ')';
  }
  /** czy wpłaty z Korepetycji są liczone (włączone i nie dane demonstracyjne) */
  const kpActive = (data, kp) => !!data.settings.kp.include && !!kp && !(kp.demo && !data.settings.kp.countDemo);

  /* ---------------- Rachunki ---------------- */
  const lineValue = (it) => round2((Number(it.qty) || 0) * (Number(it.price) || 0));
  const receiptTotal = (r) => sum(r.items || [], lineValue);
  function formatNumber(fmt, seq, date) {
    const y = yearOf(date), m = monthOf(date);
    return String(fmt || 'N/RRRR').replace(/RRRR|RR|MM|N+/g, (t) => t === 'RRRR' ? String(y) : t === 'RR' ? String(y).slice(2) : t === 'MM' ? pad(m) : String(seq).padStart(t.length, '0'));
  }
  const receiptsOfYear = (data, y) => data.receipts.filter((r) => r.year === y).sort((a, b) => a.seq - b.seq);
  const nextSeq = (data, y) => receiptsOfYear(data, y).reduce((m, r) => Math.max(m, r.seq || 0), 0) + 1;
  const isLastOfYear = (data, r) => r.seq === nextSeq(data, r.year) - 1;
  function receiptFromKp(data, p, todayStr) {
    const st = data.settings.receipt;
    const n = p.lessonCount || p.packageCount;
    const ml = monthsLabel(p.lessonDates.length ? p.lessonDates : [p.date]);
    return {
      issueDate: todayStr < p.date ? p.date : todayStr,
      saleDate: p.date,
      place: st.place || '',
      buyer: { name: p.studentName || '', address: '', nip: '' },
      items: [{ desc: 'Korepetycje z języka angielskiego — ' + ml + (n ? ', ' + lessonsLabel(n) : ''), qty: 1, unit: 'usł.', price: p.amount }],
      method: KP_METHODS[p.method] || st.method || 'cash',
      paid: true,
      dueDate: '',
      sourceId: KP_SOURCE,
      kpPaymentId: p.id,
      incomeId: null,
      annotation: st.annotation || '',
      note: ''
    };
  }

  /* ---------------- Rejestr przychodów ----------------
     • wpłaty z Korepetycji (data wpłaty, źródło C) — z numerem rachunku, jeśli wystawiony;
     • przychody wpisane ręcznie — z numerem rachunku, jeśli wystawiony;
     • rachunki bez wpłaty/przychodu (albo gdy wpłatę usunięto w Korepetycjach) — same są przychodem.
     Anulowany rachunek nie jest przychodem. Wpłaty pominięte („kpSkip”) widać, ale się nie liczą. */
  function ledger(data, kp, sf) {
    const rows = [];
    const recByKp = {}, recByInc = {};
    data.receipts.forEach((r) => {
      if (r.status === 'cancelled') return;
      if (r.kpPaymentId) recByKp[r.kpPaymentId] = r;
      if (r.incomeId) recByInc[r.incomeId] = r;
    });
    const kpCounted = new Set();
    if (kp && Array.isArray(kp.payments)) {
      const active = kpActive(data, kp), from = data.settings.kp.from;
      kpPayments(kp).forEach((p) => {
        const r = recByKp[p.id];
        let why = '';
        if (!active) why = data.settings.kp.include ? 'demo' : 'off';
        else if (from && p.date < from) why = 'before';
        else if (data.kpSkip[p.id]) why = 'skip';
        if (!why) kpCounted.add(p.id);
        rows.push({
          key: 'kp:' + p.id, kind: 'kp', id: p.id, date: p.date, sourceId: KP_SOURCE, amount: p.amount,
          desc: kpDesc(p), counterparty: p.studentName, method: KP_METHOD_LABEL[p.method] || p.method || '',
          docNo: r ? r.number : '', receiptId: r ? r.id : null, counted: !why, why: why, kp: p
        });
      });
    }
    if (sf && Array.isArray(sf.orders)) {
      const on = !!data.settings.sf.include, from = data.settings.sf.from;
      sfPayments(sf).forEach((p) => {
        let why = '';
        if (!on) why = 'off';
        else if (p.refunded) why = 'refund';
        else if (from && p.date < from) why = 'before';
        rows.push({
          key: 'sf:' + p.id, kind: 'sf', id: p.id, date: p.date, sourceId: SF_SOURCE, amount: p.amount,
          desc: sfDesc(p), counterparty: p.buyer || (p.kind === 'link' ? 'rodzic (link)' : ''), method: p.method,
          docNo: '', receiptId: null, counted: !why, why: why, sf: p
        });
      });
    }
    const incIds = new Set();
    data.incomes.forEach((i) => {
      incIds.add(i.id);
      const r = recByInc[i.id];
      rows.push({
        key: 'inc:' + i.id, kind: 'manual', id: i.id, date: i.date, sourceId: i.sourceId, amount: round2(i.amount),
        desc: i.desc || '', counterparty: i.counterparty || '', method: PAY_METHODS[i.method] || i.method || '',
        docNo: r ? r.number : (i.docNo || ''), receiptId: r ? r.id : null, counted: true, why: '', inc: i
      });
    });
    data.receipts.forEach((r) => {
      if (r.status === 'cancelled') return;
      if (r.incomeId && incIds.has(r.incomeId)) return;
      if (r.kpPaymentId && kpCounted.has(r.kpPaymentId)) return;
      const first = (r.items || [])[0];
      rows.push({
        key: 'rec:' + r.id, kind: 'receipt', id: r.id, date: r.saleDate || r.issueDate, sourceId: r.sourceId || KP_SOURCE,
        amount: receiptTotal(r), desc: first ? first.desc + ((r.items || []).length > 1 ? ' (+' + (r.items.length - 1) + ')' : '') : '',
        counterparty: (r.buyer && r.buyer.name) || '', method: PAY_METHODS[r.method] || r.method || '',
        docNo: r.number, receiptId: r.id, counted: true, why: '', kpMissing: !!r.kpPaymentId
      });
    });
    rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.key < b.key ? -1 : 1)));
    return rows;
  }
  const counted = (rows) => rows.filter((r) => r.counted);
  const inRange = (d, a, b) => d >= a && d <= b;
  const revenue = (rows, a, b, filter) => sum(rows.filter((r) => r.counted && inRange(r.date, a, b) && (!filter || filter(r))), (r) => r.amount);
  const costTotal = (data, a, b) => sum(data.costs.filter((c) => inRange(c.date, a, b)), (c) => c.amount);
  /** tabela roku: miesiące × (przychód, koszty, wg źródeł) */
  function yearTable(data, rows, year) {
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const a = year + '-' + pad(m) + '-01', b = U.iso(new Date(year, m, 0));
      const bySource = {};
      rows.forEach((r) => { if (r.counted && inRange(r.date, a, b)) bySource[r.sourceId] = round2((bySource[r.sourceId] || 0) + r.amount); });
      const rev = revenue(rows, a, b), cost = costTotal(data, a, b);
      months.push({ m, from: a, to: b, revenue: rev, costs: cost, income: round2(rev - cost), bySource });
    }
    const quarters = [1, 2, 3, 4].map((q) => {
      const ms = months.slice(q * 3 - 3, q * 3);
      const bySource = {};
      ms.forEach((x) => Object.keys(x.bySource).forEach((k) => { bySource[k] = round2((bySource[k] || 0) + x.bySource[k]); }));
      const rev = sum(ms, (x) => x.revenue), cost = sum(ms, (x) => x.costs);
      return { q, revenue: rev, costs: cost, income: round2(rev - cost), bySource };
    });
    const bySource = {};
    months.forEach((x) => Object.keys(x.bySource).forEach((k) => { bySource[k] = round2((bySource[k] || 0) + x.bySource[k]); }));
    const rev = sum(months, (x) => x.revenue), cost = sum(months, (x) => x.costs);
    return { year, months, quarters, total: { revenue: rev, costs: cost, income: round2(rev - cost), bySource } };
  }

  /* ---------------- Status i limity ---------------- */
  function statusInfo(data, d) {
    const s = data.settings.status;
    const J = isDate(s.jdgFrom) ? s.jdgFrom : '', R = isDate(s.unregFrom) ? s.unregFrom : '';
    if (J && d >= J) return { kind: 'jdg', label: 'JDG od ' + fmtDate(J), sub: R ? 'Wcześniej działalność nierejestrowana (od ' + fmtDate(R) + ' do ' + fmtDate(addDays(J, -1)) + ')' : '' };
    if (R && d < R) return { kind: 'none', label: 'Działalność od ' + fmtDate(R), sub: 'Jeszcze nie rozpoczęta' + (J ? ' · JDG od ' + fmtDate(J) : '') };
    if (!R && !J) return { kind: 'unset', label: 'Ustaw status działalności', sub: 'Ustawienia → Status działalności' };
    return { kind: 'unreg', label: 'Działalność nierejestrowana' + (J ? ' do ' + fmtDate(addDays(J, -1)) : ''), sub: J ? '→ JDG od ' + fmtDate(J) : 'Data założenia JDG — jeszcze nieustalona' };
  }
  /** okres działalności nierejestrowanej przecięty z [a, b] (albo null) */
  function unregWindow(data, a, b) {
    const s = data.settings.status;
    let from = a, to = b;
    if (isDate(s.unregFrom) && s.unregFrom > from) from = s.unregFrom;
    if (isDate(s.jdgFrom)) { const last = addDays(s.jdgFrom, -1); if (last < to) to = last; }
    if (!isDate(s.unregFrom) && !isDate(s.jdgFrom)) return { from: a, to: b, assumed: true };
    return from <= to ? { from, to } : null;
  }
  function unregInfo(data, rows, year) {
    const p = params(data, year);
    const quarters = [1, 2, 3, 4].map((q) => {
      const [a, b] = quarterRange(year, q);
      const w = unregWindow(data, a, b);
      const rev = w ? revenue(rows, w.from, w.to) : 0;
      const limit = p.unregQuarterLimit;
      return { q, from: a, to: b, window: w, active: !!w, revenue: rev, limit, left: round2(limit - rev), pct: limit ? rev / limit : 0, over: !!w && rev > limit };
    });
    return { year, applies: quarters.some((x) => x.active), quarters, limit: p.unregQuarterLimit };
  }
  function vatInfo(data, rows, year) {
    const s = data.settings.status, p = params(data, year);
    // początek działalności dla tego roku: JDG założona w tym roku → od daty JDG (jak w założeniach);
    // JDG później / brak daty → od początku działalności nierejestrowanej
    const J = isDate(s.jdgFrom) ? s.jdgFrom : '', R = isDate(s.unregFrom) ? s.unregFrom : '';
    const start = (J && yearOf(J) <= year) ? J : (R || J);
    let limit = p.vatLimit, proportional = false, days = daysInYear(year);
    if (start && yearOf(start) === year && start > year + '-01-01') {
      days = daysBetween(start, year + '-12-31') + 1;
      limit = round2(p.vatLimit * days / daysInYear(year));
      proportional = true;
    }
    if (start && yearOf(start) > year) return { year, applies: false, limit: p.vatLimit, revenue: 0, pct: 0 };
    const excluded = new Set(data.settings.sources.filter((x) => x.vatExcluded).map((x) => x.id));
    const rev = revenue(rows, year + '-01-01', year + '-12-31', (r) => !excluded.has(r.sourceId));
    return { year, applies: true, limit, full: p.vatLimit, proportional, start, days, revenue: rev, left: round2(limit - rev), pct: limit ? rev / limit : 0, over: rev > limit, excluded: Array.from(excluded) };
  }

  /* ---------------- ZUS ---------------- */
  /** etap ZUS w miesiącu (y, m); jStart — data założenia JDG (dla trybu „auto”) */
  function zusStage(data, y, m, jStart) {
    const t = data.settings.tax;
    const J = jStart || data.settings.status.jdgFrom;
    if (t.zusMode && t.zusMode !== 'auto') return t.zusMode;
    if (!isDate(J)) return 'full';
    const idx = (y - yearOf(J)) * 12 + (m - monthOf(J));
    if (idx < 0) return 'none';
    const ulga = J.slice(8, 10) === '01' ? 6 : 7;   // niepełny miesiąc startu + 6 pełnych miesięcy
    if (idx < ulga) return 'ulga';
    if (idx < ulga + 24) return 'pref';
    return t.afterPref === 'malyplus' ? 'malyplus' : 'full';
  }
  function social(p, stage, t) {
    let base = 0;
    if (stage === 'pref') base = p.zusPrefBase;
    else if (stage === 'malyplus') base = Math.min(p.malyPlusMax, Math.max(p.malyPlusMin, Number(t.malyPlusBase) || p.malyPlusMin));
    else if (stage === 'full') base = p.zusFullBase;
    const z = { stage, base: round2(base), emer: 0, rent: 0, wyp: 0, chor: 0, fp: 0, total: 0 };
    if (!base) return z;
    const c = (r) => round2(base * r / 100);
    z.emer = c(p.rateEmer); z.rent = c(p.rateRent); z.wyp = c(p.rateWyp);
    z.chor = t.chorobowe ? c(p.rateChor) : 0;
    z.fp = (stage === 'full' || stage === 'malyplus') && base >= p.minWage ? c(p.rateFp) : 0;
    z.total = round2(z.emer + z.rent + z.wyp + z.chor + z.fp);
    return z;
  }
  const healthMinFor = (data, y, m) => { const p = params(data, y); return m === 1 ? (Number(p.healthMinJan) || p.healthMin) : p.healthMin; };

  /* ---------------- Szacunek podatku i ZUS (orientacyjnie!) ----------------
     scope 'jdg' — od daty założenia JDG (przychody od tej daty); 'year' — symulacja: jakby JDG działała cały rok. */
  function estimate(data, rows, year, form, scope) {
    const st = data.settings, t = st.tax, p = params(data, year);
    const J = isDate(st.status.jdgFrom) ? st.status.jdgFrom : '';
    let from = year + '-01-01';
    const to = year + '-12-31';
    let jStart;
    if (scope === 'jdg') {
      if (!J || yearOf(J) > year) return { empty: true, reason: J ? 'later' : 'nojdg', form };
      if (J > from) from = J;
      jStart = J;
    } else {
      jStart = (J && J < from) ? J : from;
    }
    const m0 = monthOf(from);
    const months = [];
    for (let m = m0; m <= 12; m++) {
      const a = m === m0 ? from : year + '-' + pad(m) + '-01', b = U.iso(new Date(year, m, 0));
      const bySource = {};
      rows.forEach((r) => { if (r.counted && inRange(r.date, a, b)) bySource[r.sourceId] = round2((bySource[r.sourceId] || 0) + r.amount); });
      const stage = zusStage(data, year, m, jStart);
      const z = social(p, stage, t);
      months.push({ m, from: a, to: b, revenue: sum(Object.keys(bySource), (k) => bySource[k]), costs: costTotal(data, a, b), bySource, stage, social: z, healthMin: healthMinFor(data, year, m) });
    }
    const revenueY = sum(months, (x) => x.revenue), costsY = sum(months, (x) => x.costs), socialY = sum(months, (x) => x.social.total);
    const minsY = sum(months, (x) => x.healthMin);
    const res = { form, scope, year, from, to, months, revenue: revenueY, costs: costsY, social: socialY, health: 0, tax: 0, missingRates: [], notes: [], paramsYear: paramsYearFor(data, year) };
    if (form === 'ryczalt') {
      const tier = revenueY <= p.ryczT1Limit ? 1 : revenueY <= p.ryczT2Limit ? 2 : 3;
      const hm = [p.ryczH1, p.ryczH2, p.ryczH3][tier - 1];
      months.forEach((x) => { x.health = hm; });
      res.tier = tier; res.healthMonthly = hm;
      res.health = sum(months, (x) => x.health);
      const ded = round2(socialY + res.health * 0.5);
      res.deduction = ded;
      const bySource = {};
      months.forEach((x) => Object.keys(x.bySource).forEach((k) => { bySource[k] = round2((bySource[k] || 0) + x.bySource[k]); }));
      res.bySource = Object.keys(bySource).map((k) => {
        const src = sourceById(data, k), rev = bySource[k];
        const share = revenueY ? rev / revenueY : 0;
        const base = Math.max(0, Math.round(rev - ded * share));
        const rate = src.rate == null || src.rate === '' ? null : Number(src.rate);
        if (rate == null && rev > 0) res.missingRates.push(k);
        return { sourceId: k, revenue: rev, base, rate, tax: rate == null ? 0 : Math.round(base * rate / 100) };
      });
      res.tax = res.bySource.reduce((s2, x) => s2 + x.tax, 0);
    } else {
      const rate = form === 'liniowy' ? p.healthLinRate : p.healthScaleRate;
      months.forEach((x) => { x.health = Math.max(x.healthMin, round2(Math.max(0, x.revenue - x.costs - x.social.total) * rate / 100)); });
      const income = round2(revenueY - costsY - socialY);
      res.income = income;
      res.health = Math.max(minsY, round2(Math.max(0, income) * rate / 100));
      if (form === 'skala') {
        const base = Math.max(0, Math.round(income));
        const red = t.reducingUsed ? 0 : p.pitReducing;
        const thr = p.pitThreshold, r1 = p.pitRate1 / 100, r2 = p.pitRate2 / 100;
        res.taxBase = base;
        res.tax = Math.max(0, Math.round(base <= thr ? base * r1 - red : thr * r1 - red + (base - thr) * r2));
      } else {
        const hd = Math.min(res.health, p.linHealthDeductLimit);
        res.healthDeduct = hd;
        const base = Math.max(0, Math.round(income - hd));
        res.taxBase = base;
        res.tax = Math.max(0, Math.round(base * p.linRate / 100));
      }
    }
    res.total = round2(res.social + res.health + res.tax);
    res.net = round2(res.revenue - res.costs - res.total);
    res.burden = res.revenue ? res.total / res.revenue : 0;
    return res;
  }
  /** część roku przed JDG (działalność nierejestrowana) — przychód, koszty, dochód */
  function unregYear(data, rows, year) {
    const w = unregWindow(data, year + '-01-01', year + '-12-31');
    if (!w) return null;
    const rev = revenue(rows, w.from, w.to), cost = costTotal(data, w.from, w.to);
    return { from: w.from, to: w.to, assumed: !!w.assumed, revenue: rev, costs: cost, income: round2(rev - cost), tax12: Math.max(0, Math.round(Math.max(0, rev - cost) * 0.12)) };
  }

  /* ---------------- Terminy ---------------- */
  function taxName(form) { return form === 'ryczalt' ? 'Ryczałt' : form === 'undecided' ? 'Zaliczka na podatek / ryczałt' : 'Zaliczka na PIT'; }
  function annualForm(form) { return form === 'ryczalt' ? 'PIT-28' : form === 'liniowy' ? 'PIT-36L' : form === 'skala' ? 'PIT-36' : 'PIT-36 / PIT-36L / PIT-28 (wg formy opodatkowania)'; }
  /** terminy z datami przesuniętymi na dzień roboczy, w przedziale [from, to] */
  function deadlines(data, from, to) {
    const s = data.settings.status, t = data.settings.tax;
    const out = [];
    const add = (key, due, title, note, kind) => {
      const d = nextWorkday(due);
      if (d < from || d > to) return;
      out.push({ key, date: d, due, moved: d !== due, title, note: note || '', kind, done: !!data.deadlinesDone[key] });
    };
    const J = isDate(s.jdgFrom) ? s.jdgFrom : '', R = isDate(s.unregFrom) ? s.unregFrom : '';
    const endY = yearOf(to);
    if (J) {
      let y = yearOf(J), m = monthOf(J);
      while (y < endY || (y === endY && m <= monthOf(to))) {
        const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
        const due = ny + '-' + pad(nm) + '-20';
        const stage = zusStage(data, y, m);
        const healthOnly = stage === 'ulga' || stage === 'employee';
        add('zus-' + y + '-' + pad(m), due,
          (healthOnly ? 'ZUS — składka zdrowotna za ' : 'ZUS — składki za ') + MONTHS[m - 1] + ' ' + y,
          (healthOnly ? (stage === 'ulga' ? 'Ulga na start: płacisz tylko składkę zdrowotną. ' : 'Zbieg z etatem: tylko składka zdrowotna (potwierdź z księgową). ') : '') +
          'Dokument DRA i wpłata do 20. dnia następnego miesiąca.', 'zus');
        const q = Math.ceil(m / 3);
        if (t.period === 'quarter') {
          if (m % 3 === 0) add('tax-' + y + '-q' + q, due, taxName(t.form) + ' za ' + U.QUARTERS[q - 1] + ' kwartał ' + y,
            m === 12 ? 'Za IV kwartał — do 20 stycznia (albo z zeznaniem rocznym, jeśli złożysz je i zapłacisz wcześniej).' : 'Wpłata kwartalna do 20. dnia po kwartale.', 'tax');
        } else {
          add('tax-' + y + '-' + pad(m), due, taxName(t.form) + ' za ' + MONTHS[m - 1] + ' ' + y,
            m === 12 ? 'Za grudzień — do 20 stycznia (albo z zeznaniem rocznym, jeśli złożysz je i zapłacisz wcześniej).' : 'Wpłata do 20. dnia następnego miesiąca.', 'tax');
        }
        m++; if (m > 12) { m = 1; y++; }
      }
    }
    const startY = Math.min.apply(null, [R, J].filter(Boolean).map(yearOf).concat([yearOf(from)]));
    for (let y = startY; y <= endY; y++) {
      const ys = y + '-01-01', ye = y + '-12-31';
      const unreg = !!R && R <= ye && (!J || J > ys);
      const jdg = !!J && J <= ye;
      if (unreg || jdg) {
        const parts = [];
        if (jdg) parts.push(annualForm(t.form) + ' — JDG');
        if (unreg && !(jdg && t.form === 'skala')) parts.push('PIT-36 — działalność nierejestrowana (przychody z innych źródeł)');
        add('annual-' + y, (y + 1) + '-04-30', 'Zeznanie roczne za ' + y + ': ' + parts.join(' + '),
          'Od 15 lutego do 30 kwietnia. Przy działalności nierejestrowanej przychody wpisujesz w PIT-36 razem z innymi dochodami (np. z etatu).', 'annual');
      }
      if (jdg) add('health-' + y, (y + 1) + '-05-20', 'Roczne rozliczenie składki zdrowotnej za ' + y, 'W dokumencie DRA za kwiecień, do 20 maja.', 'annual');
    }
    (data.customDeadlines || []).forEach((c) => {
      if (!isDate(c.date) || c.date < from || c.date > to) return;
      out.push({ key: 'c:' + c.id, id: c.id, date: c.date, due: c.date, moved: false, title: c.title || 'Przypomnienie', note: c.note || '', kind: 'custom', done: !!c.done });
    });
    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.key < b.key ? -1 : 1)));
    return out;
  }

  /* ---------------- CSV dla księgowej ---------------- */
  const ORIGIN = { kp: 'Korepetycje', sf: 'Płatności Premium', manual: 'Wpisany ręcznie', receipt: 'Rachunek' };
  function csvIncomes(data, rows) {
    const out = [['Data', 'Źródło', 'Opis', 'Kontrahent', 'Sposób zapłaty', 'Nr dokumentu / rachunku', 'Kwota (zł)', 'Pochodzenie', 'Liczone']];
    rows.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((r) => {
      out.push([r.date, sourceLabel(data, r.sourceId).replace(/^\S+\s/, ''), r.desc, r.counterparty, r.method, r.docNo || '', U.num2(r.amount), ORIGIN[r.kind] || '', r.counted ? 'tak' : 'nie']);
    });
    return U.csv(out);
  }
  function csvCosts(data, list) {
    const out = [['Data', 'Kategoria', 'Opis', 'Kontrahent', 'Nr dokumentu', 'Źródło (działalność)', 'Kwota (zł)']];
    list.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).forEach((c) => {
      out.push([c.date, (COST_CATEGORIES[c.category] || COST_CATEGORIES.other).label, c.desc || '', c.counterparty || '', c.docNo || '',
        c.sourceId ? sourceLabel(data, c.sourceId).replace(/^\S+\s/, '') : '', U.num2(c.amount)]);
    });
    return U.csv(out);
  }
  function csvReceipts(data, list) {
    const out = [['Numer', 'Data wystawienia', 'Data sprzedaży', 'Nabywca', 'Adres nabywcy', 'Pozycje', 'Kwota (zł)', 'Sposób zapłaty', 'Status', 'Źródło']];
    list.slice().sort((a, b) => (a.year - b.year) || (a.seq - b.seq)).forEach((r) => {
      out.push([r.number, r.issueDate, r.saleDate, (r.buyer && r.buyer.name) || '', (r.buyer && r.buyer.address) || '',
        (r.items || []).map((it) => it.desc + ' × ' + String(it.qty).replace('.', ',')).join(' | '), U.num2(receiptTotal(r)),
        PAY_METHODS[r.method] || r.method || '', r.status === 'cancelled' ? 'ANULOWANY' + (r.cancelReason ? ' — ' + r.cancelReason : '') : 'wystawiony',
        sourceLabel(data, r.sourceId || KP_SOURCE).replace(/^\S+\s/, '')]);
    });
    return U.csv(out);
  }
  function csvSummary(data, table) {
    const srcs = data.settings.sources.filter((s) => !s.hidden || table.total.bySource[s.id]);
    const head = ['Okres', 'Przychód (zł)', 'Koszty (zł)', 'Dochód (zł)'].concat(srcs.map((s) => s.name + ' (zł)'));
    const line = (label, x) => [label, U.num2(x.revenue), U.num2(x.costs), U.num2(x.income)].concat(srcs.map((s) => U.num2(x.bySource[s.id] || 0)));
    const out = [head];
    table.months.forEach((x) => out.push(line(MONTHS[x.m - 1] + ' ' + table.year, x)));
    table.quarters.forEach((x) => out.push(line(U.QUARTERS[x.q - 1] + ' kwartał ' + table.year, x)));
    out.push(line('Rok ' + table.year, table.total));
    return U.csv(out);
  }

  ST.M = {
    DEFAULT_SOURCES, KP_SOURCE, RYCZ_RATES, PAY_METHODS, KP_METHOD_LABEL, COST_CATEGORIES, TAX_FORMS, ZUS_MODES, ZUS_STAGE_SHORT,
    DEFAULT_ANNOTATION, DEFAULT_PARAMS, PARAM_GROUPS, PARAM_KEYS,
    defaultData, defaultSettings, migrate, params, paramsYearFor, sourceById, sourceLabel, clone,
    kpPayments, kpDesc, kpActive, monthsLabel, lessonsLabel, sfPayments, SF_SOURCE,
    lineValue, receiptTotal, formatNumber, receiptsOfYear, nextSeq, isLastOfYear, receiptFromKp,
    ledger, counted, revenue, costTotal, yearTable, statusInfo, unregWindow, unregInfo, vatInfo,
    zusStage, social, healthMinFor, estimate, unregYear, deadlines, annualForm,
    csvIncomes, csvCosts, csvReceipts, csvSummary
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ST.M;
})(typeof window !== 'undefined' ? window : globalThis);
