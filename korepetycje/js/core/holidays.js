/* ============================================================
   TutorFlow — holidays.js
   Święta państwowe (liczone automatycznie, także Wielkanoc
   i Boże Ciało) oraz przerwy szkolne: przerwa świąteczna,
   ferie zimowe wg województwa, przerwa wiosenna, wakacje.

   Ferie i przerwy podaje MEN na każdy rok szkolny — nowy rok
   dopisz w SCHOOL_YEARS (źródło: kalendarz roku szkolnego MEN).
   ============================================================ */
window.TF = window.TF || {};

(function () {
  'use strict';
  const U = window.TF.U;

  const VOIVODESHIPS = [
    'dolnośląskie', 'kujawsko-pomorskie', 'lubelskie', 'lubuskie', 'łódzkie', 'małopolskie',
    'mazowieckie', 'opolskie', 'podkarpackie', 'podlaskie', 'pomorskie', 'śląskie',
    'świętokrzyskie', 'warmińsko-mazurskie', 'wielkopolskie', 'zachodniopomorskie'
  ];

  /* Kalendarz roku szkolnego (MEN). Ferie zimowe: tury → województwa. */
  const SCHOOL_YEARS = {
    '2026/2027': {
      xmas: ['2026-12-23', '2026-12-31'],
      spring: ['2027-03-25', '2027-03-30'],
      summer: ['2027-06-26', '2027-08-31'],
      ferie: [
        { from: '2027-01-18', to: '2027-01-31', woj: ['dolnośląskie', 'łódzkie', 'opolskie', 'podkarpackie', 'podlaskie', 'śląskie'] },
        { from: '2027-02-01', to: '2027-02-14', woj: ['lubelskie', 'mazowieckie', 'pomorskie', 'świętokrzyskie'] },
        { from: '2027-02-15', to: '2027-02-28', woj: ['kujawsko-pomorskie', 'lubuskie', 'małopolskie', 'warmińsko-mazurskie', 'wielkopolskie', 'zachodniopomorskie'] }
      ]
    }
  };

  /** Niedziela Wielkanocna (algorytm Meeusa/Jonesa/Butchera) → 'RRRR-MM-DD' */
  function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  const _cache = {};
  /** Święta państwowe (dni wolne od pracy) w danym roku: [{ date, name, icon }] */
  function publicHolidays(year) {
    if (_cache[year]) return _cache[year];
    const e = easter(year);
    const fixed = (md, name, icon) => ({ date: year + '-' + md, name: name, icon: icon });
    const list = [
      fixed('01-01', 'Nowy Rok', '🎆'),
      fixed('01-06', 'Trzech Króli', '👑'),
      { date: e, name: 'Wielkanoc', icon: '🐣' },
      { date: U.addDays(e, 1), name: 'Poniedziałek Wielkanocny', icon: '🐣' },
      fixed('05-01', 'Święto Pracy', '🎈'),
      fixed('05-03', 'Święto Konstytucji 3 Maja', '🇵🇱'),
      { date: U.addDays(e, 49), name: 'Zielone Świątki', icon: '🕊️' },
      { date: U.addDays(e, 60), name: 'Boże Ciało', icon: '⛪' },
      fixed('08-15', 'Wniebowzięcie NMP', '⛪'),
      fixed('11-01', 'Wszystkich Świętych', '🕯️'),
      fixed('11-11', 'Narodowe Święto Niepodległości', '🇵🇱'),
      fixed('12-25', 'Boże Narodzenie', '🎄'),
      fixed('12-26', 'Drugi dzień świąt', '🎄')
    ];
    if (year >= 2025) list.push(fixed('12-24', 'Wigilia', '🎄'));   // dzień wolny od pracy od 2025 r.
    list.sort((a, b) => (a.date < b.date ? -1 : 1));
    _cache[year] = list;
    return list;
  }

  /** Święto w danym dniu albo null */
  function holiday(dateIso) {
    if (!dateIso) return null;
    return publicHolidays(Number(dateIso.slice(0, 4))).find((h) => h.date === dateIso) || null;
  }

  /** Przerwy szkolne (dla województwa — ferie; reszta wspólna): [{ kind, name, icon, from, to }] */
  function schoolBreaks(voivodeship) {
    const out = [];
    Object.keys(SCHOOL_YEARS).forEach((sy) => {
      const y = SCHOOL_YEARS[sy];
      if (y.xmas) out.push({ kind: 'xmas', key: 'xmas-' + sy, name: 'Przerwa świąteczna w szkołach', icon: '🎄', from: y.xmas[0], to: y.xmas[1] });
      (y.ferie || []).forEach((f) => {
        if (voivodeship && f.woj.indexOf(voivodeship) !== -1) {
          out.push({ kind: 'ferie', key: 'ferie-' + sy, name: 'Ferie zimowe (' + voivodeship + ')', icon: '⛷️', from: f.from, to: f.to });
        }
      });
      if (y.spring) out.push({ kind: 'spring', key: 'spring-' + sy, name: 'Wiosenna przerwa świąteczna', icon: '🐣', from: y.spring[0], to: y.spring[1] });
      if (y.summer) out.push({ kind: 'summer', key: 'summer-' + sy, name: 'Wakacje', icon: '☀️', from: y.summer[0], to: y.summer[1] });
    });
    return out;
  }

  /** Czy mamy dane o feriach na rok szkolny, w którym jest ta data */
  function schoolYearOf(dateIso) {
    const y = Number(dateIso.slice(0, 4)), m = Number(dateIso.slice(5, 7));
    return m >= 9 ? y + '/' + (y + 1) : (y - 1) + '/' + y;
  }
  function hasSchoolData(dateIso) { return !!SCHOOL_YEARS[schoolYearOf(dateIso)]; }

  /** Przerwy szkolne obejmujące dzień */
  function breaksOn(dateIso, voivodeship) {
    return schoolBreaks(voivodeship).filter((b) => dateIso >= b.from && dateIso <= b.to);
  }

  window.TF.Holidays = {
    VOIVODESHIPS: VOIVODESHIPS, SCHOOL_YEARS: SCHOOL_YEARS,
    easter: easter, publicHolidays: publicHolidays, holiday: holiday,
    schoolBreaks: schoolBreaks, breaksOn: breaksOn, schoolYearOf: schoolYearOf, hasSchoolData: hasSchoolData
  };
})();
