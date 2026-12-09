/* =========================================================================
   alarms.js — dane zegara mówiącego: język, format godziny, zapowiedzi,
   minutnik, zapowiedzi lekcji i alarmy z własnymi frazami.
   Sekcja jest częścią kopii zapasowej.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});
  const U = Org.U, S = Org.Store;

  const CLOCK_LANGS = ['pl', 'en', 'de', 'fr', 'ru'];
  const INTERVALS = [{ id: 0, label: 'Wyłączona' }, { id: 1, label: 'Co minutę' }, { id: 5, label: 'Co 5 minut' }, { id: 10, label: 'Co 10 minut' }, { id: 15, label: 'Co kwadrans' }, { id: 30, label: 'Co pół godziny' }, { id: 60, label: 'Co godzinę' }];
  const LESSON_WARN = [0, 1, 2, 3, 5, 10];

  const time = (v, d) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : d);
  function normalizeAlarm(a) {
    a = a && typeof a === 'object' ? a : {};
    const days = Array.isArray(a.days) && a.days.length === 7 ? a.days.map(Boolean) : [true, true, true, true, true, false, false];
    return { id: String(a.id || U.uid('al')).slice(0, 80), time: time(a.time, '07:30'), text: String(a.text || '').slice(0, 140), days, language: CLOCK_LANGS.includes(a.language) ? a.language : 'pl', enabled: a.enabled !== false };
  }
  S.registerSection({
    key: 'clock',
    defaults: () => ({ language: 'pl', hourMode: '24', interval: 0, timerMinutes: 5, lessonWarn: 0, lessonStart: false, alarms: [] }),
    normalize: (raw) => {
      raw = raw && typeof raw === 'object' ? raw : {};
      return {
        language: CLOCK_LANGS.includes(raw.language) ? raw.language : 'pl',
        hourMode: raw.hourMode === '12' ? '12' : '24',
        interval: INTERVALS.some((i) => i.id === Number(raw.interval)) ? Number(raw.interval) : 0,
        timerMinutes: U.clamp(Math.round(Number(raw.timerMinutes) || 5), 1, 180),
        lessonWarn: LESSON_WARN.includes(Number(raw.lessonWarn)) ? Number(raw.lessonWarn) : 0,
        lessonStart: !!raw.lessonStart,
        alarms: (Array.isArray(raw.alarms) ? raw.alarms : []).map(normalizeAlarm).filter((a) => a.text.trim()).sort((a, b) => a.time.localeCompare(b.time))
      };
    },
    merge: (state, incoming) => {
      const ids = new Set(state.clock.alarms.map((a) => a.id));
      state.clock.alarms.push(...incoming.clock.alarms.filter((a) => !ids.has(a.id)));
    }
  });

  /** Tekst zapowiedzi lekcji dla danej chwili (lub pusty). */
  function lessonAnnouncement(now) {
    const c = S.get().clock;
    if (!c.lessonWarn && !c.lessonStart) return '';
    const toMin = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
    const nowMin = toMin(now.time);
    for (const l of S.lessonsOn(now.date)) {
      const cls = S.className(l.classId);
      if (c.lessonWarn && toMin(l.end) - c.lessonWarn === nowMin) return `Za ${c.lessonWarn} ${Org.Speech.plForm(c.lessonWarn, ['minutę', 'minuty', 'minut'])} koniec lekcji${cls ? ' w klasie ' + cls : ''}.`;
      if (c.lessonStart && toMin(l.start) === nowMin) return `Początek lekcji${cls ? ', klasa ' + cls : ''}${l.room ? ', sala ' + l.room : ''}.`;
    }
    return '';
  }
  /** Pierwszy aktywny alarm pasujący do godziny i dnia tygodnia. */
  function dueAlarm(now) {
    const wd = U.weekday(now.date) - 1;
    return S.get().clock.alarms.find((a) => a.enabled && a.time === now.time && a.days[wd]) || null;
  }

  Org.Alarms = { CLOCK_LANGS, INTERVALS, LESSON_WARN, normalizeAlarm, lessonAnnouncement, dueAlarm };
})(typeof window !== 'undefined' ? window : globalThis);
