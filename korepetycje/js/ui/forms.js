/* ============================================================
   TutorFlow — forms.js
   Wszystkie formularze aplikacji. Każdy zwraca działający modal,
   waliduje dane, zapisuje przez Store.ops i odświeża widok.
   ============================================================ */
window.TF = window.TF || {};

(function () {
  'use strict';
  const U = window.TF.U;
  const M = window.TF.Models;
  const S = () => window.TF.Store;
  const C = () => window.TF.Compute;
  const UI = () => window.TF.UI;
  const icon = window.TF.icon;

  const F = {};

  /* ============================================================
     POMOCNIKI
     ============================================================ */
  function read(form) {
    const out = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name) return;
      if (el.type === 'checkbox') out[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; }
      else if (el.type === 'number') out[el.name] = el.value === '' ? null : Number(el.value);
      else out[el.name] = el.value;
    });
    return out;
  }

  const GRADES = () => (window.TF.Share && window.TF.Share.GRADES) || ['6', '6-', '5+', '5', '5-', '4+', '4', '4-', '3+', '3', '3-', '2+', '2', '2-', '1+', '1'];
  const gradeLabel = (g) => String(g || '').replace('-', '−');

  function studentOptions(selected, opts) {
    opts = opts || {};
    let list = U.sortBy(S().repo('students').all().filter((s) => opts.all ? true : s.status !== 'ended'),
      (s) => s.lastName + s.firstName);
    // 👁️ tryb przy uczniu — bez listy innych uczniów, tylko ten z formularza
    if (window.TF.Privacy && window.TF.Privacy.on()) list = S().repo('students').all().filter((s) => s.id === selected);
    return (opts.emptyLabel ? '<option value="">' + U.esc(opts.emptyLabel) + '</option>' : '') +
      list.map((s) => '<option value="' + s.id + '"' + (s.id === selected ? ' selected' : '') + '>' +
        U.esc(s.firstName + ' ' + s.lastName) + (s.level ? ' · ' + U.esc(s.level) : '') + '</option>').join('');
  }

  function selectFrom(dict, name, selected, cls) {
    return '<select class="select ' + (cls || '') + '" name="' + name + '">' +
      Object.keys(dict).map((k) => '<option value="' + k + '"' + (k === selected ? ' selected' : '') + '>' +
        U.esc(dict[k].label) + '</option>').join('') + '</select>';
  }

  function field(label, inner, hint) {
    return '<div class="field"><label>' + U.esc(label) + '</label>' + inner +
      (hint ? '<span class="hint">' + U.esc(hint) + '</span>' : '') + '</div>';
  }

  function afterSave(modal, msg, desc) {
    if (modal) modal.close();
    UI().toast(msg, { type: 'ok', desc: desc });
    window.TF.Router.refresh();
  }

  /* ============================================================
     LEKCJA — 🔁 POWTARZAJ (blok formularza)
     ============================================================ */
  const DOW_ACC = ['w poniedziałek', 'we wtorek', 'w środę', 'w czwartek', 'w piątek', 'w sobotę', 'w niedzielę'];
  const REPEAT_PRESETS = [
    ['none', 'Nie powtarzaj'], ['weekly', 'Co tydzień'], ['biweekly', 'Co 2 tygodnie'],
    ['monthly', 'Co miesiąc'], ['yearly', 'Co rok'], ['custom', 'Niestandardowo…']
  ];
  const REPEAT_ENDS = [['count', 'Po liczbie lekcji'], ['until', 'Do daty'], ['never', 'Bez końca']];

  function unitWord(unit, n) {
    const f = M.RECUR_FREQ[unit].forms;
    return U.plural(Number(n) || 1, f[0], f[1], f[2]);
  }

  /** Reguła → stan kontrolek formularza */
  function ruleToUi(rule, anchor) {
    const ui = { preset: 'none', interval: 1, unit: 'week', days: [], end: 'count', count: 10, until: '' };
    if (!rule) return ui;
    const r = S().ops.normRule(rule, anchor);
    ui.interval = r.interval; ui.unit = r.freq; ui.days = r.days ? r.days.slice() : [];
    ui.end = r.end; ui.count = r.count || 10; ui.until = r.until || '';
    ui.preset = 'custom';
    if (!r.days) {
      Object.keys(M.RECUR_PRESETS).forEach(function (k) {
        const p = M.RECUR_PRESETS[k];
        if (p.freq === r.freq && p.interval === r.interval) ui.preset = k;
      });
    }
    return ui;
  }

  /** Podpowiedź końca serii: koniec roku szkolnego (30 czerwca) albo +3 miesiące */
  function suggestUntil(date) {
    const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
    const june = (m >= 7 ? y + 1 : y) + '-06-30';
    return june > U.addDays(date, 14) ? june : U.addMonths(date, 3);
  }

  function repeatBlock(ui) {
    return '<div class="field span2 repeat-box" id="repeatBox">' +
      '<label for="repSel">🔁 Powtarzaj</label>' +
      '<div class="repeat-row">' +
        '<select class="select" name="repPreset" id="repSel">' + REPEAT_PRESETS.map(function (p) {
          return '<option value="' + p[0] + '"' + (ui.preset === p[0] ? ' selected' : '') + '>' + p[1] + '</option>';
        }).join('') + '</select>' +
        '<span class="repeat-row" id="repCustom"' + (ui.preset === 'custom' ? '' : ' hidden') + '>' +
          '<span class="small">co</span>' +
          '<input class="input input--sm repeat-num" type="number" name="repInterval" min="1" max="99" step="1" value="' +
            ui.interval + '" aria-label="Co ile">' +
          '<select class="select select--sm repeat-unit" name="repUnit" aria-label="Jednostka">' +
            ['day', 'week', 'month', 'year'].map(function (u) {
              return '<option value="' + u + '"' + (ui.unit === u ? ' selected' : '') + '>' + unitWord(u, ui.interval) + '</option>';
            }).join('') + '</select>' +
        '</span>' +
      '</div>' +
      '<div id="repDays" class="mt-3"' + (ui.preset === 'custom' && ui.unit === 'week' ? '' : ' hidden') + '>' +
        '<span class="label">Dni tygodnia</span>' +
        '<div class="day-toggles">' + U.DOW_SHORT.map(function (n, i) {
          const on = ui.days.indexOf(i) !== -1;
          return '<button type="button" class="day-toggle' + (on ? ' is-on' : '') + '" data-rday="' + i + '" aria-pressed="' + on + '">' + n + '</button>';
        }).join('') + '</div>' +
      '</div>' +
      '<div id="repEndWrap" class="mt-3"' + (ui.preset === 'none' ? ' hidden' : '') + '>' +
        '<span class="label">Koniec</span>' +
        '<div class="repeat-row wrap">' +
          '<div class="segmented" id="repEndSeg">' + REPEAT_ENDS.map(function (e) {
            return '<button type="button" data-end="' + e[0] + '"' + (ui.end === e[0] ? ' class="is-active"' : '') + '>' + e[1] + '</button>';
          }).join('') + '</div>' +
          '<span class="repeat-row" id="repCountWrap"' + (ui.end === 'count' ? '' : ' hidden') + '>' +
            '<input class="input input--sm repeat-num" type="number" name="repCount" min="1" max="500" step="1" value="' + ui.count + '" aria-label="Liczba lekcji">' +
            '<span class="small dim" id="repCountWord">' + U.plural(ui.count, 'lekcja', 'lekcje', 'lekcji') + '</span></span>' +
          '<span id="repUntilWrap"' + (ui.end === 'until' ? '' : ' hidden') + '>' +
            '<input class="input input--sm" type="date" name="repUntil" value="' + U.esc(ui.until) + '" aria-label="Ostatni dzień serii"></span>' +
        '</div>' +
        '<input type="hidden" name="repEnd" value="' + ui.end + '">' +
      '</div>' +
      '<span class="hint" id="repHint"></span>' +
    '</div>';
  }

  /** Stan kontrolek → reguła (null = „Nie powtarzaj”) */
  function readRule(form, days) {
    const p = form.elements.repPreset.value;
    if (p === 'none') return null;
    let rule;
    if (p === 'custom') {
      rule = { freq: form.elements.repUnit.value, interval: Number(form.elements.repInterval.value) || 1 };
      if (rule.freq === 'week' && days.length) rule.days = days.slice();
    } else {
      rule = { freq: M.RECUR_PRESETS[p].freq, interval: M.RECUR_PRESETS[p].interval };
    }
    rule.end = form.elements.repEnd.value;
    if (rule.end === 'count') rule.count = Number(form.elements.repCount.value) || 0;
    if (rule.end === 'until') rule.until = form.elements.repUntil.value || '';
    return rule;
  }

  /** „Co tydzień we wtorek”, „Co miesiąc, 31. dnia”, „Co rok, 3 grudnia” */
  function ruleSentence(rule, date) {
    const ops = S().ops;
    const r = ops.normRule(rule, date);
    const label = U.cap(ops.ruleLabel(r, date));
    if (r.freq === 'week' && !r.days) return label + ' ' + DOW_ACC[U.dow(date)];
    if (r.freq === 'month') return label + ', ' + U.parse(date).getDate() + '. dnia' +
      (U.parse(date).getDate() > 28 ? ' (w krótszych miesiącach — ostatniego dnia)' : '');
    if (r.freq === 'year') return label + ', ' + U.fmtDate(date, 'day');
    return label;
  }

  /** Polskie „zmieni się 1 lekcja / zmienią się 2 lekcje / zmieni się 5 lekcji” */
  function willChange(n) {
    return U.plural(n, 'zmieni się', 'zmienią się', 'zmieni się') + ' ' + U.lessonsLabel(n);
  }

  /* ============================================================
     LEKCJA — dodawanie, edycja, kopiowanie
     draft: { id } edycja | { studentId, date, start, … } nowa |
            { copyFrom: lekcja, … } kopia (formularz nowej lekcji z danymi oryginału)
     ============================================================ */
  F.lesson = function (draft) {
    draft = draft || {};
    const editing = !!draft.id;
    const lesson = editing ? S().repo('lessons').byId(draft.id) : null;
    if (editing && !lesson) {
      UI().toast('Tych zajęć już nie ma', { type: 'warn', desc: 'Mogły zostać usunięte na innym urządzeniu.' });
      return null;
    }
    const st = S().settings();
    const students = S().repo('students').all();

    if (!students.length) {
      UI().toast('Najpierw dodaj ucznia', { type: 'warn', desc: 'Lekcję można przypisać tylko do istniejącego ucznia.' });
      return F.student();
    }

    const copy = !editing && draft.copyFrom ? draft.copyFrom : null;
    const d = editing ? lesson : Object.assign({
      studentId: draft.studentId || '',
      date: draft.date || U.today(),
      start: draft.start || (st.workHours && st.workHours.start) || '16:00',
      duration: draft.duration || st.defaultDuration || 60,
      mode: draft.mode || st.defaultMode,
      subject: draft.subject || '',
      topic: draft.topic || '',
      price: draft.price !== undefined ? draft.price : null,
      paymentStatus: draft.paymentStatus === 'free' ? 'free' : 'unpaid',
      note: draft.note || ''
    }, {});

    const durButtons = M.DURATIONS.map((v) =>
      '<button type="button" class="' + (v === d.duration ? 'is-active' : '') + '" data-dur="' + v + '">' + v + '</button>').join('') +
      '<button type="button" class="' + (M.DURATIONS.indexOf(d.duration) === -1 ? 'is-active' : '') + '" data-dur="custom">Własny</button>';

    /* Lekcja z serii — informacja; o zakresie zmian pytamy przy zapisie (jak Kalendarz Google) */
    const series = editing ? S().ops.seriesInfo(d.id) : null;
    const initialRule = series ? series.rule : null;
    const ruleAnchor = series ? series.anchor : d.date;
    const ui = ruleToUi(initialRule, ruleAnchor);
    if (!editing && draft.repeatPreset === 'weekly') {   // np. propozycja „co tydzień o tej porze” z rezerwacji
      ui.preset = 'weekly'; ui.end = 'until'; ui.until = suggestUntil(d.date);
    }
    const seriesBox = series
      ? '<div class="field span2 scope-box">' +
          '<label>🔁 Lekcja cykliczna: ' + U.esc(series.rhythmLabel) + (series.endLabel ? ' · ' + U.esc(series.endLabel) : '') + '</label>' +
          '<span class="hint">W serii ' + U.lessonsLabel(series.total) + ' (' +
            U.fmtDate(series.first.date, 'medium') + ' – ' + U.fmtDate(series.last.date, 'medium') + '). ' +
            'Przy zapisie i usuwaniu zapytamy, czy zmiana dotyczy tylko tej lekcji, tej i następnych, czy wszystkich w serii. ' +
            'Odbyte, opłacone i odwołane lekcje zostają bez zmian.</span>' +
        '</div>'
      : '';

    const body =
      '<form id="lessonForm" class="form-grid">' +
        seriesBox +
        '<div class="field span2"><label>Uczeń</label>' +
          '<select class="select" name="studentId" required>' + studentOptions(d.studentId, { emptyLabel: '— wybierz ucznia —' }) + '</select></div>' +

        field('Data', '<input class="input" type="date" name="date" value="' + d.date + '" required' + (copy ? ' autofocus' : '') + '>') +
        field('Godzina rozpoczęcia', '<input class="input" type="time" name="start" value="' + d.start + '" step="300" required>') +

        '<div class="field span2"><label>Czas trwania</label>' +
          '<div class="segmented" id="durSeg">' + durButtons + '</div>' +
          '<div id="durCustomWrap" ' + (M.DURATIONS.indexOf(d.duration) === -1 ? '' : 'hidden') + ' style="margin-top:8px">' +
            '<div class="input-suffix"><input class="input" type="number" name="duration" min="15" max="300" step="5" value="' + d.duration + '"><span>min</span></div>' +
          '</div>' +
          '<input type="hidden" name="durationPreset" value="' + (M.DURATIONS.indexOf(d.duration) === -1 ? 'custom' : d.duration) + '">' +
        '</div>' +

        field('Typ zajęć',
          '<select class="select" name="mode">' +
            '<option value="onsite"' + (d.mode === 'onsite' ? ' selected' : '') + '>Stacjonarne</option>' +
            '<option value="online"' + (d.mode === 'online' ? ' selected' : '') + '>Online</option></select>') +
        field('Przedmiot', '<input class="input" name="subject" value="' + U.esc(d.subject || '') + '" placeholder="np. Angielski">') +

        field('Cena', '<div class="input-suffix"><input class="input" type="number" name="price" min="0" step="any" value="' +
          (d.price === null ? '' : d.price) + '" required><span>' + U.curSymbol() + '</span></div>', 'Podstawia się automatycznie ze stawki ucznia') +
        field('Status płatności', selectFrom(
          { unpaid: M.PAYMENT_STATUS.unpaid, paid: M.PAYMENT_STATUS.paid, package: M.PAYMENT_STATUS.package, free: M.PAYMENT_STATUS.free },
          'paymentStatus', d.paymentStatus)) +

        (editing
          ? field('Temat zajęć', '<input class="input" name="topic" value="' + U.esc(d.topic || '') + '" placeholder="np. Present Perfect">') +
            field('Status zajęć', selectFrom(M.LESSON_STATUS, 'status', lesson.status))
          : '<div class="field span2"><label>Temat zajęć</label><input class="input" name="topic" value="' + U.esc(d.topic || '') +
            '" placeholder="np. Present Perfect"></div>') +

        repeatBlock(ui) +

        '<div class="field span2"><label>Notatka</label>' +
          '<textarea class="textarea" name="note" placeholder="Np. przynieść arkusz, sprawdzić pracę domową…">' + U.esc(d.note || '') + '</textarea></div>' +

        '<div class="span2" id="conflictBox"></div>' +
      '</form>';

    const modal = UI().modal({
      key: 'lesson-form',
      onClose: function () { if (!lessonSaved && draft.onCancel) draft.onCancel(); },
      title: editing ? 'Edytuj zajęcia' : (copy ? 'Kopiuj zajęcia' : 'Dodaj zajęcia'),
      subtitle: editing
        ? U.fmtDate(d.date, 'dow') + (series ? ' · lekcja cykliczna, ' + series.rhythmLabel : '')
        : copy
          ? 'Kopia: ' + S().studentName(copy.studentId) + ', ' + U.fmtDate(copy.date, 'dow') + ', ' + U.fmtTime(copy.start) + ' — zmień datę lub godzinę'
          : 'Kliknij wolne okno w kalendarzu, aby dodać jeszcze szybciej',
      size: 'wide',
      body: body,
      footer:
        (editing ? '<button class="btn btn--danger-soft" data-del-lesson>' + icon('trash', 15) + ' Usuń</button>' +
          '<button class="btn" data-copy-lesson title="Nowe zajęcia z tymi samymi danymi">📄 Kopiuj</button>'
          : '<button class="btn" data-as-block title="Zaznacz ten czas jako niedostępny (np. praca w innej szkole, odpoczynek)">⛔ Niedostępność</button>') +
        '<div class="grow"></div>' +
        '<button class="btn" data-modal-close>Anuluj</button>' +
        '<button class="btn btn--brand" data-save-lesson>' + (editing ? 'Zapisz zmiany' : 'Dodaj zajęcia') + '</button>',
      footerSplit: editing
    });

    const form = modal.el.querySelector('#lessonForm');
    const asBlock = modal.el.querySelector('[data-as-block]');
    if (draft.onSaved && asBlock) asBlock.hidden = true;
    if (asBlock) asBlock.addEventListener('click', function () {
      const st0 = form.elements.start.value || d.start;
      const pre = form.elements.durationPreset.value;
      const dur0 = Number(pre === 'custom' ? form.elements.duration.value : pre) || 60;
      modal.close();
      F.block({ date: form.elements.date.value || d.date, start: st0, end: U.addMin(st0, dur0) });
    });
    const durSeg = modal.el.querySelector('#durSeg');
    const durCustom = modal.el.querySelector('#durCustomWrap');
    const conflictBox = modal.el.querySelector('#conflictBox');
    const repSel = form.elements.repPreset;
    const repCustom = modal.el.querySelector('#repCustom');
    const repDays = modal.el.querySelector('#repDays');
    const repEndWrap = modal.el.querySelector('#repEndWrap');
    const repEndSeg = modal.el.querySelector('#repEndSeg');
    const repHint = modal.el.querySelector('#repHint');
    let priceTouched = editing || (copy && d.price !== null);
    let lessonSaved = false;
    const chosenDays = ui.days.slice();

    function currentDuration() {
      const preset = form.elements.durationPreset.value;
      if (preset === 'custom') return Number(form.elements.duration.value) || 60;
      return Number(preset);
    }
    function syncPrice() {
      if (priceTouched) return;
      const sid = form.elements.studentId.value;
      if (!sid) return;
      form.elements.price.value = S().ops.priceFor(sid, currentDuration());
    }
    function syncSubject() {
      const s = S().student(form.elements.studentId.value);
      if (s && !form.elements.subject.value) form.elements.subject.value = s.subject || '';
      if (s && !editing) {
        const modeSel = form.elements.mode;
        if (!draft.mode) modeSel.value = s.mode;
      }
    }

    function currentRule() { return readRule(form, chosenDays); }
    function ruleChanged() {
      const r = currentRule();
      if (!series) return !!r;
      return !S().ops.sameRule(r, initialRule, ruleAnchor);
    }

    /** Podgląd serii: ile terminów, do kiedy, ile kolizji */
    function seriesPreview(drafted) {
      const rule = currentRule();
      if (!rule) return '';
      if (series) {
        if (!ruleChanged()) return '';
        return '<div class="insight insight--info mt-2"><span class="insight__ico">🔁</span><div class="insight__body">' +
          '<strong>Zmieniasz powtarzanie serii</strong><p>Przy zapisie wybierzesz: ta i następne lekcje albo wszystkie w serii. ' +
          'Odbyte, opłacone i odwołane lekcje zostaną bez zmian.</p></div></div>';
      }
      const dates = S().ops.ruleProjection(drafted.date, rule);
      if (!dates.length) {
        return '<div class="insight insight--warn mt-2"><span class="insight__ico">!</span><div class="insight__body">' +
          '<strong>Brak terminów w tej serii</strong><p>Sprawdź datę końca i dni tygodnia.</p></div></div>';
      }
      const ignore = editing ? d.id : null;
      const rows = dates.map(function (dt) {
        const busy = !(editing && dt === drafted.date) &&
          S().ops.findConflicts({ date: dt, start: drafted.start, duration: drafted.duration }, ignore).length > 0;
        return { date: dt, blocked: busy };
      });
      const blocked = rows.filter((r) => r.blocked);
      const okRows = rows.filter((r) => !r.blocked);
      const last = rows[rows.length - 1];
      const r = S().ops.normRule(rule, drafted.date);

      let html = '<div class="insight insight--' + (blocked.length ? 'warn' : 'info') + ' mt-2">' +
        '<span class="insight__ico">' + icon('calendar', 15) + '</span><div class="insight__body">' +
        '<strong>Seria: ' + U.lessonsLabel(rows.length) + ' do ' + U.fmtDate(last.date, 'medium') + '</strong>' +
        '<p>' + rows.slice(0, 4).map(function (x) {
          return (x.blocked ? '<s>' : '') + U.fmtDate(x.date, 'short') + (x.blocked ? '</s>' : '');
        }).join(', ') + (rows.length > 4 ? ', …' : '') + '</p>';
      if (r.end === 'never' || (r.end === 'until' && r.until > last.date)) {
        html += '<p class="small dim">Kolejne terminy dołożymy automatycznie — zawsze na ' + S().ops.RECUR_HORIZON_MONTHS + ' miesięcy do przodu.</p>';
      }
      if (blocked.length) {
        const ile = okRows.length + ' ' + U.plural(okRows.length, 'lekcję', 'lekcje', 'lekcji');
        html += '<p style="color:var(--warn-500)"><b>' + blocked.length + ' ' +
          U.plural(blocked.length, 'termin koliduje', 'terminy kolidują', 'terminów koliduje') +
          '</b> z istniejącymi zajęciami — ' +
          U.plural(blocked.length, 'pominiemy go', 'pominiemy je', 'pominiemy je') +
          (okRows.length ? ' i dodamy ' + ile + '.' : '. Nie zostanie dodana żadna lekcja.') + '</p>';
      }
      return html + '</div></div>';
    }

    function checkConflicts() {
      const sid = form.elements.studentId.value;
      const dur = currentDuration();
      const drafted = { date: form.elements.date.value, start: form.elements.start.value, duration: dur };
      if (!drafted.date || !drafted.start) { conflictBox.innerHTML = ''; return; }
      const clash = S().ops.findConflicts(drafted, editing ? d.id : null);
      if (clash.length) {
        conflictBox.innerHTML = '<div class="insight insight--bad"><span class="insight__ico">!</span><div class="insight__body">' +
          '<strong>Ta godzina jest już zajęta</strong><p>' +
          clash.map((l) => U.fmtTime(l.start) + '–' + U.fmtTime(C().lessonEndTime(l)) + ' · ' + U.esc(S().studentName(l.studentId))).join('<br>') +
          '</p></div></div>';
      } else {
        const inWork = C().isWorkDay(drafted.date);
        conflictBox.innerHTML = inWork ? '' :
          '<div class="insight insight--warn"><span class="insight__ico">!</span><div class="insight__body">' +
          '<strong>To poza Twoimi godzinami pracy</strong><p>Możesz dodać zajęcia, ale nie wliczą się do wykorzystania grafiku.</p></div></div>';
      }
      const blocked = C().blocksOverlapping(drafted);
      if (blocked.length) {
        conflictBox.innerHTML += '<div class="insight insight--bad mt-2"><span class="insight__ico">⛔</span><div class="insight__body">' +
          '<strong>W tym czasie masz niedostępność</strong><p>' +
          blocked.map((o) => U.esc(F.blockTitle(o.block)) + ' · ' + U.esc(F.blockTime(o.block))).join('<br>') +
          '</p><p class="small dim">Możesz dodać zajęcia mimo to.</p></div></div>';
      }
      conflictBox.innerHTML += seriesPreview(drafted);
      if (sid) {
        const s = S().student(sid);
        const due = C().unpaidTotal(sid);
        if (due > 0 && s) {
          conflictBox.innerHTML += '<div class="insight insight--warn mt-2"><span class="insight__ico">💰</span><div class="insight__body">' +
            '<strong>' + U.esc(s.firstName) + ' ma zaległość ' + U.money(due) + '</strong><p>Warto przypomnieć o płatności przed kolejnymi zajęciami.</p></div></div>';
        }
      }
    }

    /** Pokazuje/ukrywa części bloku „🔁 Powtarzaj” i podpisuje wybraną regułę */
    function syncRepeat() {
      const p = repSel.value;
      const unit = form.elements.repUnit.value;
      const n = Number(form.elements.repInterval.value) || 1;
      repCustom.hidden = p !== 'custom';
      repDays.hidden = !(p === 'custom' && unit === 'week');
      repEndWrap.hidden = p === 'none';
      Array.prototype.forEach.call(form.elements.repUnit.options, function (o) { o.textContent = unitWord(o.value, n); });
      const end = form.elements.repEnd.value;
      modal.el.querySelector('#repCountWrap').hidden = end !== 'count';
      modal.el.querySelector('#repUntilWrap').hidden = end !== 'until';
      modal.el.querySelector('#repCountWord').textContent = U.plural(Number(form.elements.repCount.value) || 0, 'lekcja', 'lekcje', 'lekcji');
      Array.prototype.forEach.call(repEndSeg.children, function (b) { b.classList.toggle('is-active', b.getAttribute('data-end') === end); });

      const rule = currentRule();
      const date = form.elements.date.value;
      if (!rule || !date) { repHint.textContent = editing ? '' : 'Lekcja jednorazowa.'; return; }
      let txt = ruleSentence(rule, date);
      if (rule.end === 'count') txt += ' · razem ' + U.lessonsLabel(Number(rule.count) || 0);
      else if (rule.end === 'until') txt += rule.until ? ' · do ' + U.fmtDate(rule.until, 'long') : ' · wybierz ostatni dzień';
      else txt += ' · bez końca (lekcje planujemy ' + S().ops.RECUR_HORIZON_MONTHS + ' miesięcy do przodu)';
      repHint.textContent = txt + '.';
    }

    durSeg.addEventListener('click', function (e) {
      const b = e.target.closest('[data-dur]');
      if (!b) return;
      Array.prototype.forEach.call(durSeg.children, (x) => x.classList.remove('is-active'));
      b.classList.add('is-active');
      const val = b.getAttribute('data-dur');
      form.elements.durationPreset.value = val;
      if (val === 'custom') { durCustom.hidden = false; form.elements.duration.focus(); }
      else { durCustom.hidden = true; form.elements.duration.value = val; }
      syncPrice(); checkConflicts();
    });

    form.addEventListener('change', function (e) {
      if (e.target.name === 'price') priceTouched = true;
      if (e.target.name === 'studentId') { syncSubject(); syncPrice(); }
      if (e.target.name === 'duration') { syncPrice(); }
      if (e.target.name === 'repPreset' && e.target.value === 'custom' && !chosenDays.length) {
        // niestandardowo: domyślnie dzień tygodnia tej lekcji
        const dw = U.dow(form.elements.date.value || U.today());
        chosenDays.push(dw);
        const b = repDays.querySelector('[data-rday="' + dw + '"]');
        if (b) { b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true'); }
      }
      syncRepeat();
      checkConflicts();
    });
    form.addEventListener('input', function (e) {
      if (/^rep(Count|Interval|Until)$/.test(e.target.name)) { syncRepeat(); checkConflicts(); }
    });
    repDays.addEventListener('click', function (e) {
      const b = e.target.closest('[data-rday]');
      if (!b) return;
      const v = Number(b.getAttribute('data-rday'));
      const i = chosenDays.indexOf(v);
      if (i === -1) chosenDays.push(v); else chosenDays.splice(i, 1);
      b.classList.toggle('is-on', i === -1);
      b.setAttribute('aria-pressed', String(i === -1));
      syncRepeat();
      checkConflicts();
    });
    repEndSeg.addEventListener('click', function (e) {
      const b = e.target.closest('[data-end]');
      if (!b) return;
      form.elements.repEnd.value = b.getAttribute('data-end');
      if (form.elements.repEnd.value === 'until' && !form.elements.repUntil.value) {
        form.elements.repUntil.value = suggestUntil(form.elements.date.value || U.today());
      }
      syncRepeat();
      checkConflicts();
    });

    /** Tylko te pola, które użytkownik faktycznie zmienił */
    function collectChanges(v) {
      const cand = {
        studentId: v.studentId,
        date: v.date,
        start: v.start,
        duration: v.duration,
        mode: v.mode,
        subject: v.subject || '',
        topic: v.topic || '',
        price: Number(v.price) || 0,
        paymentStatus: v.paymentStatus,
        note: v.note || ''
      };
      if (v.status) cand.status = v.status;
      const out = {};
      Object.keys(cand).forEach(function (k) {
        const was = lesson[k] === undefined || lesson[k] === null ? '' : lesson[k];
        if (String(cand[k]) !== String(was)) out[k] = cand[k];
      });
      return out;
    }

    /** Pełne dane lekcji z formularza (szablon nowych terminów serii) */
    function formData(v) {
      return {
        studentId: v.studentId, date: v.date, start: v.start, duration: v.duration,
        mode: v.mode, subject: v.subject || '', topic: v.topic || '', price: Number(v.price) || 0,
        paymentStatus: v.paymentStatus, note: v.note || ''
      };
    }

    /** Reguła z formularza musi mieć sens, zanim cokolwiek zapiszemy */
    function validRule(rule, date) {
      if (!rule) return true;
      if (rule.end === 'count' && !(Number(rule.count) >= 1)) {
        UI().toast('Podaj liczbę lekcji w serii', { type: 'warn' });
        form.elements.repCount.focus();
        return false;
      }
      if (rule.end === 'until' && (!rule.until || rule.until < date)) {
        UI().toast('Ostatni dzień serii musi być po dacie pierwszej lekcji', { type: 'warn' });
        form.elements.repUntil.focus();
        return false;
      }
      if (!S().ops.ruleProjection(date, rule).length) {
        UI().toast('Ta reguła nie daje żadnego terminu', { type: 'warn', desc: 'Sprawdź dni tygodnia i datę końca.' });
        return false;
      }
      return true;
    }

    function seriesDoneDesc(res, rule, from) {
      const r = S().ops.normRule(rule, from);
      const last = res.created.length ? res.created[res.created.length - 1].date : from;
      return U.cap(S().ops.ruleLabel(r, from)) + ' · od ' + U.fmtDate(from, 'medium') + ' do ' + U.fmtDate(last, 'medium') +
        (res.skipped.length ? ' · pominięto ' + res.skipped.length + ' ' +
          U.plural(res.skipped.length, 'kolidujący termin', 'kolidujące terminy', 'kolidujących terminów') : '') +
        (r.end === 'never' ? ' · kolejne dołożymy automatycznie' : '');
    }

    /* ---------- zapis lekcji z serii: pytamy o zakres ---------- */
    function saveSeriesLesson(v, changes, rule, changedRule) {
      const ops = S().ops;
      const data = formData(v);
      const when = U.fmtDate(d.date, 'dow') + ', ' + U.fmtTime(d.start);
      const options = [];
      const preview = {};

      if (changedRule) {
        options.push({ value: 'one', label: 'Tylko ta lekcja', disabled: true, desc: 'Zmiana powtarzania dotyczy całej serii.' });
        ['future', 'all'].forEach(function (scope) {
          const plan = ops.planReschedule(d.id, data, changes, rule, scope);
          preview[scope] = plan;
          const from = scope === 'all' ? (plan.anchor || series.first.date) : v.date;
          let desc;
          if (!rule) {
            desc = plan.remove.length
              ? 'Ta lekcja zostanie pojedyncza, usuniemy ' + U.lessonsAcc(plan.remove.length, 'zaplanowaną', 'zaplanowane', 'zaplanowanych') +
                (scope === 'future' ? ' po niej.' : ' z serii.')
              : 'Ta lekcja zostanie pojedyncza.';
          } else {
            const parts = [];
            if (plan.create.length) parts.push('nowe: ' + plan.create.length);
            if (plan.remove.length) parts.push('usunięte: ' + plan.remove.length);
            if (plan.update.length) parts.push('zachowane: ' + plan.update.length);
            if (plan.skipped.length + plan.blocked.length) parts.push('pominięte (kolizje): ' + (plan.skipped.length + plan.blocked.length));
            desc = (scope === 'all' ? 'Cała seria od ' : 'Od ') + U.fmtDate(from, 'medium') + ': ' +
              ops.ruleLabel(plan.rule, plan.anchor) + ', ' +
              (plan.rule.end === 'never' ? 'bez końca' : 'ostatnia ' + U.fmtDate(plan.tail, 'medium')) +
              (parts.length ? ' · lekcje ' + parts.join(', ') : '') + '.';
          }
          options.push({ value: scope, label: scope === 'future' ? 'Ta i następne' : 'Wszystkie w serii', desc: desc });
        });
      } else {
        options.push({ value: 'one', label: 'Tylko ta lekcja', desc: when + ' — pozostałe lekcje serii bez zmian.' });
        ['future', 'all'].forEach(function (scope) {
          const pre = ops.previewSeriesChanges(d.id, changes, scope);
          preview[scope] = pre;
          const n = pre.ok.length;
          let desc = n ? U.cap(willChange(n)) : 'Żadna lekcja się nie zmieni';
          if (scope === 'future') desc += ' (od ' + U.fmtDate(d.date, 'medium') + ')';
          if (pre.blocked.length) desc += ' · pominiemy ' + pre.blocked.length + ' (kolizje)';
          if (changes.date !== undefined && scope !== 'one') desc += ' · zmiana daty przesunie je o tyle samo dni';
          options.push({ value: scope, label: scope === 'future' ? 'Ta i następne' : 'Wszystkie w serii', desc: desc + '.', disabled: !n });
        });
      }

      UI().choice({
        title: changedRule ? 'Zmienić powtarzanie serii?' : 'Zapisać zmiany w lekcji cyklicznej?',
        subtitle: S().studentName(d.studentId) + ' · ' + series.rhythmLabel,
        options: options,
        value: draft.scope || (changedRule ? 'future' : 'one'),
        note: series.lockedCount ? 'Odbyte, opłacone, odwołane i przeszłe lekcje tej serii (' + series.lockedCount + ') zostają bez zmian.' : '',
        confirmLabel: 'Zapisz'
      }).then(function (scope) {
        if (!scope || !modal.isOpen()) return;
        if (scope === 'one') {
          S().ops.updateLesson(d.id, changes);
          afterSave(modal, 'Zajęcia zaktualizowane', 'Zmiana dotyczy tylko tego terminu');
          return;
        }
        if (changedRule) {
          const plan = ops.planReschedule(d.id, data, changes, rule, scope);   // świeży plan
          const res = ops.applyReschedule(plan);
          if (!res) { UI().toast('Nie udało się zapisać zmian', { type: 'bad' }); return; }
          afterSave(modal, rule ? 'Seria zmieniona' : 'Lekcja nie jest już cykliczna',
            (rule ? ops.ruleLabel(plan.rule, plan.anchor) + ' · ' : '') +
            [res.created ? 'dodano ' + res.created : '', res.removed ? 'usunięto ' + res.removed : '',
              res.skipped ? 'pominięto ' + res.skipped + ' (kolizje)' : ''].filter(Boolean).join(', '));
          return;
        }
        const res = ops.applySeriesChanges(d.id, changes, scope);
        if (!res.updated) {
          UI().toast('Nie zapisano żadnej zmiany', { type: 'bad', desc: 'Wszystkie terminy kolidowałyby z innymi zajęciami.' });
          return;
        }
        afterSave(modal, 'Zaktualizowano ' + U.lessonsLabel(res.updated) + ' z serii',
          res.skipped.length ? 'Pominięto ' + res.skipped.length + ' z powodu kolizji' : '');
      });
    }

    modal.el.querySelector('[data-save-lesson]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      v.duration = currentDuration();
      if (!v.studentId) { UI().toast('Wybierz ucznia', { type: 'warn' }); return; }
      const rule = currentRule();
      if (!validRule(rule, v.date)) return;

      if (editing) {
        const changes = collectChanges(v);
        const changedRule = ruleChanged();
        if (!Object.keys(changes).length && !changedRule) {
          modal.close();
          UI().toast('Nic się nie zmieniło', { type: 'info', duration: 2200 });
          return;
        }
        if (series) { saveSeriesLesson(v, changes, rule, changedRule); return; }
        if (!rule) {
          S().ops.updateLesson(d.id, changes);
          afterSave(modal, 'Zajęcia zaktualizowane', '');
          return;
        }
        // pojedyncza lekcja → cykliczna (ta lekcja jest pierwszą w serii)
        const res = S().ops.createSeries(formData(v), rule, { baseLessonId: d.id, basePatch: changes });
        afterSave(modal, 'Lekcja jest teraz cykliczna', U.lessonsLabel(res.created.length + 1) + ' · ' + seriesDoneDesc(res, rule, v.date));
        return;
      }

      const data = formData(v);
      if (!rule) {
        const added = S().ops.addLesson(data);
        lessonSaved = true;
        afterSave(modal, copy ? 'Kopia zajęć dodana' : 'Zajęcia dodane', U.fmtDate(v.date, 'dow') + ', ' + U.fmtTime(v.start));
        if (draft.onSaved) draft.onSaved(added && added.id, data);
        return;
      }
      const res = S().ops.createSeries(data, rule);
      if (!res.created.length) {
        UI().toast('Nie dodano żadnych zajęć', {
          type: 'bad',
          desc: 'Wszystkie terminy tej serii kolidują z istniejącymi zajęciami. Zmień godzinę lub dzień.'
        });
        return;   // okno zostaje otwarte, żeby dało się poprawić
      }
      lessonSaved = true;
      afterSave(modal, U.lessonsLabel(res.created.length) + ' ' + U.plural(res.created.length, 'dodana', 'dodane', 'dodanych'),
        seriesDoneDesc(res, rule, v.date));
      if (draft.onSaved) draft.onSaved(res.created[0] && res.created[0].id, data);
    });

    const delBtn = modal.el.querySelector('[data-del-lesson]');
    if (delBtn) delBtn.addEventListener('click', function () { F.deleteLesson(d.id, function () { modal.close(); }); });

    const copyBtn = modal.el.querySelector('[data-copy-lesson]');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        // kopia z tym, co jest teraz w formularzu (oryginał zostaje bez zmian)
        const v = read(form);
        v.duration = currentDuration();
        modal.close(true);
        F.copyLesson(Object.assign({}, lesson, formData(v), { id: lesson.id }));
      });
    }

    if (d.price === null || d.price === undefined || (!editing && !copy)) syncPrice();
    syncRepeat();
    checkConflicts();
    return modal;
  };

  /** „📄 Kopiuj” — formularz NOWEJ lekcji z danymi oryginału (bez płatności, status: zaplanowana) */
  F.copyLesson = function (src) {
    const l = typeof src === 'string' ? S().repo('lessons').byId(src) : src;
    if (!l) return null;
    return F.lesson({
      copyFrom: l,
      studentId: l.studentId, date: l.date, start: l.start, duration: l.duration,
      mode: l.mode, subject: l.subject, topic: l.topic, price: l.price, note: l.note,
      paymentStatus: l.paymentStatus === 'free' ? 'free' : 'unpaid'
    });
  };

  /**
   * Usuwanie zajęć — z formularza i z menu lekcji. Lekcja z serii pyta o zakres
   * jak Kalendarz Google; zamknięte lekcje (odbyte, opłacone, odwołane, przeszłe)
   * znikają tylko przy „Tylko ta lekcja”.
   */
  /* ============================================================
     LISTA LEKCJI SERII DO ZAZNACZENIA (odwoływanie / usuwanie)
     cfg: { lessons, current, eligible(l) → bool, rangeLabel }
     → { html, mount(el, onChange(ids)), selected(), refresh(), scrollToCurrent() }
     ============================================================ */
  function lessonTag(l) {
    if (l.status === 'done') return 'odbyta';
    if (C().isCancelled(l)) return 'odwołana';
    if (l.status === 'rescheduled') return 'przełożona';
    if (l.status === 'no_show') return 'nieobecność';
    if (l.paymentStatus === 'paid' || l.paymentId) return 'opłacona';
    if (l.paymentStatus === 'package' || l.packageId) return 'z pakietu';
    if (C().isPast(l)) return 'przeszła';
    return '';
  }
  function lessonsAccus(n) { return n + ' ' + U.plural(n, 'lekcję', 'lekcje', 'lekcji'); }

  function seriesPicker(cfg) {
    const cur = cfg.current;
    const list = cfg.lessons;
    const byId = {};
    list.forEach(function (x) { byId[x.id] = x; });
    const first = list.length ? list[0].date : cur.date;
    const last = list.length ? list[list.length - 1].date : cur.date;
    const rows = list.map(function (x) {
      const ok = !!cfg.eligible(x);
      const tag = lessonTag(x);
      const isCur = x.id === cur.id;
      return '<label class="check sp-row' + (isCur ? ' is-current' : '') + (ok ? '' : ' is-disabled') + '">' +
        '<input type="checkbox" value="' + x.id + '" data-date="' + x.date + '"' + (ok && isCur ? ' checked' : '') + (ok ? '' : ' disabled') + '>' +
        '<span class="check__box">' + icon('check', 12) + '</span>' +
        '<span class="sp-row__date">' + U.DOW_SHORT[U.dow(x.date)].toLowerCase() + ', ' + U.esc(U.fmtDate(x.date, 'medium')) + '</span>' +
        '<span class="sp-row__time">' + U.esc(U.fmtTime(x.start)) + '</span>' +
        (isCur ? '<span class="sp-row__tag sp-row__tag--cur">ta lekcja</span>' : '') +
        (tag ? '<span class="sp-row__tag">' + tag + '</span>' : '') +
      '</label>';
    }).join('');
    const html =
      '<div class="sp">' +
        '<div class="sp-range">' +
          '<span class="small">' + U.esc(cfg.rangeLabel || 'Zaznacz') + ' od</span>' +
          '<input class="input input--sm" type="date" data-sp-from value="' + cur.date + '" aria-label="Od dnia">' +
          '<span class="small">do</span>' +
          '<input class="input input--sm" type="date" data-sp-to value="' + cur.date + '" aria-label="Do dnia">' +
        '</div>' +
        '<div class="sp-quick">' +
          '<button type="button" class="btn btn--xs" data-sp-q="future">Ta i następne</button>' +
          '<button type="button" class="btn btn--xs" data-sp-q="all">Wszystkie</button>' +
          '<button type="button" class="btn btn--xs" data-sp-q="none">Odznacz</button>' +
        '</div>' +
        '<div class="sp-list" data-sp-list role="group" aria-label="Lekcje w serii">' + rows + '</div>' +
        '<div class="sp-sum small" data-sp-sum></div>' +
      '</div>';

    let root = null, onChange = null;
    function boxes() { return root ? Array.prototype.slice.call(root.querySelectorAll('[data-sp-list] input:not([disabled])')) : []; }
    function selected() { return boxes().filter(function (b) { return b.checked; }).map(function (b) { return b.value; }); }
    function setRange(from, to) {
      boxes().forEach(function (b) {
        const d = b.getAttribute('data-date');
        b.checked = (!from || d >= from) && (!to || d <= to);
      });
    }
    function refresh() {
      if (!root) return;
      const ids = selected();
      const ls = ids.map(function (id) { return byId[id]; }).filter(Boolean);
      const sumEl = root.querySelector('[data-sp-sum]');
      if (!ls.length) sumEl.innerHTML = '<span class="dim">Nic nie zaznaczono.</span>';
      else {
        const value = U.sum(ls, function (x) { return Number(x.price) || 0; });
        sumEl.innerHTML = 'Zaznaczone: <b>' + U.lessonsLabel(ls.length) + '</b>' +
          (ls.length > 1 ? ' · ' + U.fmtDate(ls[0].date, 'medium') + ' – ' + U.fmtDate(ls[ls.length - 1].date, 'medium') : ' · ' + U.fmtDate(ls[0].date, 'medium')) +
          (value ? ' · ' + U.money(value) : '');
      }
      if (onChange) onChange(ids);
    }
    function mount(el, cb) {
      root = el; onChange = cb;
      const fromI = root.querySelector('[data-sp-from]'), toI = root.querySelector('[data-sp-to]');
      root.addEventListener('change', function (e) {
        if (e.target === fromI || e.target === toI) {
          if (fromI.value && toI.value && toI.value < fromI.value) {
            if (e.target === fromI) toI.value = fromI.value; else fromI.value = toI.value;
          }
          setRange(fromI.value, toI.value);
        }
        refresh();
      });
      root.addEventListener('click', function (e) {
        const q = e.target.closest('[data-sp-q]');
        if (!q) return;
        const k = q.getAttribute('data-sp-q');
        if (k === 'future') { fromI.value = cur.date; toI.value = last; setRange(cur.date, ''); }
        else if (k === 'all') { fromI.value = first; toI.value = last; setRange('', ''); }
        else boxes().forEach(function (b) { b.checked = false; });
        refresh();
      });
      refresh();
    }
    function scrollToCurrent() {
      if (!root) return;
      const listEl = root.querySelector('[data-sp-list]');
      const c = root.querySelector('.sp-row.is-current');
      if (listEl && c) listEl.scrollTop = Math.max(0, c.offsetTop - listEl.offsetTop - 40);
    }
    return { html: html, mount: mount, selected: selected, refresh: refresh, scrollToCurrent: scrollToCurrent };
  }

  F.deleteLesson = function (id, done) {
    const l = S().repo('lessons').byId(id);
    if (!l) return;
    const who = S().studentName(l.studentId);
    const when = U.fmtDate(l.date, 'dow') + ', ' + U.fmtTime(l.start);
    function finish(title, desc) {
      if (done) done();
      UI().toast(title, { type: 'ok', desc: desc });
      window.TF.Router.refresh();
    }
    const series = S().ops.seriesInfo(id);
    if (!series) {
      UI().confirm({ title: 'Usunąć te zajęcia?', text: when + ' — ' + who, confirmLabel: 'Usuń zajęcia' }).then(function (ok) {
        if (!ok) return;
        S().ops.deleteSeries(id, 'one');
        finish('Zajęcia usunięte', when);
      });
      return;
    }
    function desc(scope) {
      const p = S().ops.previewDelete(id, scope);
      if (!p.remove.length) return { text: 'Nic do usunięcia — wszystkie lekcje w tym zakresie są już odbyte, opłacone lub odwołane.', n: 0 };
      const value = U.sum(p.remove.filter((x) => x.status === 'planned'), (x) => Number(x.price) || 0);
      return {
        n: p.remove.length,
        text: 'Usuniemy ' + U.lessonsAcc(p.remove.length, 'zaplanowaną', 'zaplanowane', 'zaplanowanych') +
          (p.remove.length > 1 ? ' (' + U.fmtDate(p.remove[0].date, 'medium') + ' – ' + U.fmtDate(p.remove[p.remove.length - 1].date, 'medium') + ')' : '') +
          (value ? ' · −' + U.money(value) + ' w prognozie' : '') +
          (p.keep.length ? ' · ' + p.keep.length + ' zostanie w historii' : '') + '.'
      };
    }
    const fut = desc('future'), all = desc('all');
    // lista: tylko lekcje, które da się usunąć z serii (zaplanowane, nieopłacone, przyszłe) + ta lekcja
    const picker = seriesPicker({
      lessons: series.all, current: l, rangeLabel: 'Usuń zajęcia',
      eligible: (x) => x.id === l.id || !S().ops.isLocked(x)
    });
    const opts = [
      ['one', 'Tylko ta lekcja', when + '.', false],
      ['future', 'Ta i następne', fut.text, !fut.n],
      ['all', 'Wszystkie w serii', all.text, !all.n],
      ['pick', 'Wybrane lekcje', 'Zaznacz lekcje na liście albo wybierz okres „od … do …”.', false]
    ];
    const modal = UI().modal({
      key: 'lesson-delete',
      title: 'Usunąć lekcję cykliczną?',
      subtitle: who + ' · ' + series.rhythmLabel,
      body:
        '<div class="choice-list" role="radiogroup" id="delScope">' + opts.map(function (o) {
          return '<label class="choice' + (o[3] ? ' is-disabled' : '') + '">' +
            '<input type="radio" name="delScope" value="' + o[0] + '"' + (o[0] === 'one' ? ' checked' : '') + (o[3] ? ' disabled' : '') + '>' +
            '<span class="choice__dot"></span>' +
            '<span class="choice__text"><b>' + U.esc(o[1]) + '</b><small>' + U.esc(o[2]) + '</small></span></label>';
        }).join('') + '</div>' +
        '<div id="delPick" class="mt-3" hidden>' + picker.html + '</div>' +
        (series.lockedCount ? '<div class="insight insight--info mt-3"><span class="insight__ico">🔒</span><div class="insight__body small">' +
          'Odbyte, opłacone, odwołane i przeszłe lekcje zostają w historii — taką lekcję usuniesz pojedynczo („Tylko ta lekcja”).</div></div>' : ''),
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button>' +
        '<button class="btn btn--danger" data-del-go>Usuń</button>',
      noAutofocus: true
    });
    const pickWrap = modal.el.querySelector('#delPick');
    const goBtn = modal.el.querySelector('[data-del-go]');
    const scope = function () { const c = modal.el.querySelector('input[name="delScope"]:checked'); return c ? c.value : 'one'; };
    picker.mount(pickWrap, function (ids) {
      goBtn.textContent = scope() === 'pick' ? 'Usuń zaznaczone (' + ids.length + ')' : 'Usuń';
      goBtn.disabled = scope() === 'pick' && !ids.length;
    });
    modal.el.querySelector('#delScope').addEventListener('change', function () {
      pickWrap.hidden = scope() !== 'pick';
      if (!pickWrap.hidden) picker.scrollToCurrent();
      picker.refresh();
    });
    goBtn.addEventListener('click', function () {
      const sc = scope();
      if (sc === 'pick') {
        const ids = picker.selected();
        if (!ids.length) { UI().toast('Zaznacz co najmniej jedną lekcję', { type: 'warn' }); return; }
        modal.close();
        const res = S().ops.deleteLessons(ids);
        finish('Usunięto ' + lessonsAccus(res.removed), who + ' · ' + series.rhythmLabel);
        return;
      }
      modal.close();
      const res = S().ops.deleteSeries(id, sc);
      finish(sc === 'one' ? 'Zajęcia usunięte' : U.lessonsLabel(res.removed) + ' ' + U.plural(res.removed, 'usunięta', 'usunięte', 'usuniętych'),
        sc === 'one' ? when : (res.kept ? res.kept + ' ' + U.plural(res.kept, 'zamknięta została', 'zamknięte zostały', 'zamkniętych zostało') + ' w historii' : 'Seria zakończona'));
    });
    return modal;
  };

  /* ============================================================
     UCZEŃ
     opts.copyOf — id ucznia, z którego zrobiono tę kopię (rodzeństwo)
     ============================================================ */
  F.student = function (id, opts) {
    opts = opts || {};
    const editing = !!id;
    const st = S().settings();
    const s = editing ? S().student(id) : M.Student({});
    if (editing && !s) { UI().toast('Tego ucznia już nie ma', { type: 'warn' }); return null; }
    const orig = opts.copyOf ? S().student(opts.copyOf) : null;
    const suffix = S().ops.COPY_SUFFIX || ' (kopia)';

    /* ---- Cennik: stawki 30/45/90/120 min wyliczają się ze stawki za 60 min
       i są zaokrąglane w górę do pełnych 5 zł (M.autoRate → U.roundPrice).
       Kwoty wpisane ręcznie zostają — nie nadpisujemy ich. ---- */
    const OTHER = M.DURATIONS.filter((d) => d !== 60);
    const base0 = Number(s.rates && s.rates[60]) || st.defaultPrice || 80;
    const rateVal = {}, isAuto = {}, rounded = [];
    rateVal[60] = base0;
    OTHER.forEach(function (d) {
      const stored = Number(s.rates && s.rates[d]) || 0;
      const auto = M.autoRate(base0, d);
      if (!stored) { rateVal[d] = auto; isAuto[d] = true; }
      else if (stored === auto) { rateVal[d] = stored; isAuto[d] = true; }
      else if (M.isLegacyAutoRate(stored, base0, d) && stored % U.PRICE_STEP !== 0) {
        // kwota wyliczona kiedyś bez zaokrąglania (np. 48 zł) → od razu pełne 5 zł
        rateVal[d] = U.roundPrice(stored); isAuto[d] = true;
        rounded.push(d + ' min: ' + stored + ' → ' + rateVal[d] + ' ' + U.curSymbol());
      } else { rateVal[d] = stored; isAuto[d] = false; }
    });

    const rateFields = M.DURATIONS.map((d) =>
      '<div class="field"><label>' + d + ' min' + (d !== 60 ? ' <span class="rate-auto" data-auto-tag="' + d + '"' +
        (isAuto[d] ? '' : ' hidden') + '>auto</span>' : '') + '</label><div class="input-suffix">' +
      '<input class="input input--sm" type="number" name="rate' + d + '" min="0" step="any" inputmode="decimal" value="' + (rateVal[d] || '') + '"' +
        (d !== 60 ? ' placeholder="' + M.autoRate(base0, d) + '"' : '') + '>' +
      '<span>' + U.curSymbol() + '</span></div></div>').join('');

    const body =
      '<form id="studentForm">' +
        (orig ? '<div class="insight insight--brand mb-4"><span class="insight__ico">📄</span><div class="insight__body">' +
          '<strong>Kopia ucznia: ' + U.esc(S().studentName(orig.id)) + '</strong>' +
          '<p>Skopiowaliśmy kontakt, cennik i ustawienia — bez lekcji i płatności. Wpisz imię (np. rodzeństwa) i popraw szczegóły; ' +
          'po zmianie imienia dopisek „(kopia)” zniknie z nazwiska.</p></div></div>' : '') +
        '<div class="form-grid">' +
          field('Imię', '<input class="input" name="firstName" value="' + U.esc(s.firstName) + '" required autofocus>') +
          field('Nazwisko', '<input class="input" name="lastName" value="' + U.esc(s.lastName) + '">') +
          field('Telefon', '<input class="input" name="phone" value="' + U.esc(s.phone) + '" placeholder="+48 …">') +
          field('E-mail', '<input class="input" type="email" name="email" value="' + U.esc(s.email) + '">') +
          field('Kontakt do rodzica', '<input class="input" name="parentContact" value="' + U.esc(s.parentContact) + '">') +
          field('Klasa', '<input class="input" name="grade" value="' + U.esc(s.grade) + '" placeholder="np. 8 SP">') +
          field('Szkoła', '<input class="input" name="school" value="' + U.esc(s.school) + '">') +
          field('Poziom', '<input class="input" name="level" value="' + U.esc(s.level) + '" placeholder="np. B1, matura">') +
          field('Przedmiot', '<input class="input" name="subject" value="' + U.esc(s.subject || st.subject) + '">') +
          field('Data rozpoczęcia', '<input class="input" type="date" name="startDate" value="' + s.startDate + '">') +
          field('Tryb',
            '<select class="select" name="mode">' +
              '<option value="onsite"' + (s.mode === 'onsite' ? ' selected' : '') + '>Stacjonarnie</option>' +
              '<option value="online"' + (s.mode === 'online' ? ' selected' : '') + '>Online</option></select>') +
          field('Status', selectFrom(M.STUDENT_STATUS, 'status', s.status)) +
          field('Preferowany dzień',
            '<select class="select" name="preferredDay"><option value="">—</option>' +
              U.DOW_LONG.map((n, i) => '<option value="' + i + '"' + (s.preferredDay === i ? ' selected' : '') + '>' + U.cap(n) + '</option>').join('') +
            '</select>') +
          field('Preferowana godzina', '<input class="input" type="time" name="preferredTime" value="' + U.esc(s.preferredTime) + '" step="300">') +
          '<div class="field span2"><label>Adres lub platforma online</label>' +
            '<input class="input" name="location" value="' + U.esc(s.location) + '" placeholder="np. ul. Kwiatowa 5 / Google Meet"></div>' +
          '<div class="field span2"><label>🎥 Link do lekcji online (Meet, Zoom, Teams)</label>' +
            '<input class="input" type="text" name="meetUrl" inputmode="url" autocomplete="off" spellcheck="false" value="' + U.esc(s.meetUrl || '') + '" placeholder="https://meet.google.com/abc-defg-hij">' +
            '<span class="hint">Przy lekcjach online pojawi się przycisk „🎥 Dołącz”. Puste — użyjemy Twojego stałego linku z Ustawień.</span></div>' +
          '<div class="field span2"><label class="switch"><input type="checkbox" name="group"' + (s.group ? ' checked' : '') + '>' +
            '<span class="switch__track"></span><span>Zajęcia grupowe</span></label></div>' +
        '</div>' +

        '<div class="section"><div class="section__head"><h2>Cennik ucznia</h2>' +
          '<button type="button" class="btn btn--xs" id="autoRates">Przelicz ze stawki 60 min</button></div>' +
          (rounded.length ? '<div class="insight insight--info mb-3" id="ratesRounded"><span class="insight__ico">💰</span><div class="insight__body">' +
            '<strong>Zaokrągliliśmy wyliczone stawki do pełnych 5 zł</strong><p>' + U.esc(rounded.join(' · ')) +
            '. Zapisz zmiany, żeby je zachować.</p></div></div>' : '') +
          '<div class="form-grid rate-grid">' + rateFields + '</div>' +
          '<p class="tiny dim mt-2">Stawki za 30, 45, 90 i 120 min (oznaczone „auto”) liczą się same ze stawki za 60 min ' +
            'i są zaokrąglane w górę do pełnych ' + U.PRICE_STEP + ' ' + U.curSymbol() + '. Kwota wpisana ręcznie zostaje bez zmian.</p>' +
        '</div>' +
      '</form>';

    const modal = UI().modal({
      key: 'student-form',
      title: editing ? (orig ? 'Edytuj kopię ucznia' : 'Edytuj ucznia') : 'Nowy uczeń',
      subtitle: editing ? S().studentName(id) : 'Podstawowe dane wystarczą — resztę uzupełnisz później',
      size: 'wide',
      body: body,
      footer: (editing && !orig ? '<button class="btn" data-copy-student title="Nowy uczeń z tymi samymi danymi (np. rodzeństwo)">📄 Kopiuj ucznia</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button>' +
        '<button class="btn btn--brand" data-save>' + (editing ? 'Zapisz zmiany' : 'Dodaj ucznia') + '</button>',
      footerSplit: editing && !orig
    });

    const form = modal.el.querySelector('#studentForm');
    function setAuto(d, on) {
      isAuto[d] = on;
      const tag = modal.el.querySelector('[data-auto-tag="' + d + '"]');
      if (tag) tag.hidden = !on;
    }
    function recalc(all) {
      const base = Number(form.elements.rate60.value) || st.defaultPrice || 80;
      OTHER.forEach(function (d) {
        const el = form.elements['rate' + d];
        el.placeholder = M.autoRate(base, d);
        if (all || isAuto[d]) { el.value = M.autoRate(base, d); setAuto(d, true); }
      });
    }
    form.addEventListener('input', function (e) {
      const m = /^rate(\d+)$/.exec(e.target.name || '');
      if (!m) return;
      const d = Number(m[1]);
      if (d === 60) recalc(false);                      // nowa stawka bazowa → przelicz tylko „auto”
      else setAuto(d, e.target.value === '');           // wpisana ręcznie — nie nadpisujemy
    });
    modal.el.querySelector('#autoRates').addEventListener('click', function () {
      recalc(true);
      const box = modal.el.querySelector('#ratesRounded');
      if (box) box.remove();
      UI().toast('Cennik przeliczony', { type: 'ok', desc: 'Kwoty zaokrąglone w górę do pełnych ' + U.PRICE_STEP + ' ' + U.curSymbol() + '. Możesz je dowolnie skorygować.' });
    });

    const copyBtn = modal.el.querySelector('[data-copy-student]');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      modal.close(true);
      F.copyStudent(id);
    });

    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      const base = Number(v.rate60) || st.defaultPrice || 80;
      const rates = {};
      M.DURATIONS.forEach((d) => {
        const val = Number(v['rate' + d]);
        rates[d] = val > 0 ? val : M.autoRate(base, d);   // puste pole = stawka wyliczona
      });
      let lastName = v.lastName;
      if (orig && v.firstName.trim() !== orig.firstName.trim() && lastName.slice(-suffix.length) === suffix) {
        lastName = lastName.slice(0, -suffix.length);
      } else if (orig && v.firstName.trim() !== orig.firstName.trim() && lastName === suffix.trim()) {
        lastName = '';
      }
      const payload = {
        firstName: v.firstName, lastName: lastName, phone: v.phone, email: v.email,
        parentContact: v.parentContact, grade: v.grade, school: v.school, level: v.level,
        subject: v.subject, startDate: v.startDate, mode: v.mode, status: v.status,
        preferredDay: v.preferredDay === '' ? null : Number(v.preferredDay),
        preferredTime: v.preferredTime, location: v.location, group: !!v.group, rates: rates,
        meetUrl: U.safeUrl(v.meetUrl)
      };
      if ((v.meetUrl || '').trim() && !payload.meetUrl) {
        UI().toast('Nieprawidłowy link do lekcji', { type: 'warn', desc: 'Wklej pełny adres zaczynający się od https://' });
        return;
      }
      if (payload.status === 'ended' && !s.endDate) payload.endDate = U.today();
      if (payload.status !== 'ended') payload.endDate = null;

      if (editing) {
        S().repo('students').update(id, payload);
        afterSave(modal, 'Dane ucznia zapisane', orig ? S().studentName(id) : '');
      } else {
        const created = S().ops.addStudent(payload);
        modal.close();
        UI().toast('Uczeń dodany', {
          type: 'ok', desc: S().studentName(created.id),
          actionLabel: 'Dodaj lekcję',
          onAction: function () { F.lesson({ studentId: created.id }); }
        });
        window.TF.Router.go('#/students/' + created.id);
      }
    });
    return modal;
  };

  /** „📄 Kopiuj ucznia” — kopia danych (bez lekcji i płatności) i od razu jej edycja */
  F.copyStudent = function (id) {
    const orig = S().student(id);
    if (!orig) return null;
    const c = S().ops.copyStudent(id);
    if (!c) return null;
    window.TF.Router.go('#/students/' + c.id);
    const m = F.student(c.id, { copyOf: id });
    UI().toast('Utworzono kopię ucznia', {
      type: 'ok', desc: S().studentName(c.id) + ' — bez lekcji i płatności',
      actionLabel: 'Cofnij',
      onAction: function () {
        if (m && m.isOpen()) m.close();
        S().ops.deleteStudent(c.id);
        window.TF.Router.go('#/students/' + id);
        UI().toast('Kopia usunięta', { type: 'info', duration: 2200 });
      }
    });
    return m;
  };

  /* ============================================================
     PŁATNOŚĆ
     ============================================================ */
  F.payment = function (prefill) {
    prefill = prefill || {};
    if (prefill.id) return F.editPayment(prefill.id);
    const sid = prefill.studentId || '';
    const suggested = sid ? C().unpaidTotal(sid) : 0;

    const body =
      '<form id="payForm" class="form-grid">' +
        '<div class="field span2"><label>Uczeń</label>' +
          '<select class="select" name="studentId" required>' + studentOptions(sid, { emptyLabel: '— wybierz —', all: true }) + '</select>' +
          '<span class="hint" id="dueHint"></span></div>' +
        field('Kwota', '<div class="input-suffix"><input class="input" type="number" name="amount" min="0" step="any" value="' +
          (prefill.amount || suggested || '') + '" required autofocus><span>' + U.curSymbol() + '</span></div>') +
        field('Data', '<input class="input" type="date" name="date" value="' + (prefill.date || U.today()) + '">') +
        field('Metoda', selectFrom(M.PAYMENT_METHOD, 'method', prefill.method || 'transfer')) +
        field('Rozliczenie',
          '<label class="check" style="height:40px"><input type="checkbox" name="allocate" checked>' +
          '<span class="check__box">' + icon('check', 12) + '</span><span class="small">Rozlicz nieopłacone lekcje</span></label>') +
        '<div class="field span2"><label>Notatka</label><input class="input" name="note" value="' + U.esc(prefill.note || '') + '"></div>' +
        '<div class="span2" id="payPreview"></div>' +
      '</form>';

    const modal = UI().modal({
      title: 'Zarejestruj płatność',
      subtitle: 'Wpłata automatycznie pokryje najstarsze nieopłacone zajęcia',
      body: body,
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button>' +
        '<button class="btn btn--brand" data-save>Zapisz płatność</button>'
    });

    const form = modal.el.querySelector('#payForm');
    const hint = modal.el.querySelector('#dueHint');
    const preview = modal.el.querySelector('#payPreview');

    function refresh() {
      const id = form.elements.studentId.value;
      if (!id) { hint.textContent = ''; preview.innerHTML = ''; return; }
      const due = C().unpaidTotal(id);
      const unpaid = U.sortBy(C().unpaidLessons(id), (l) => l.date);
      hint.textContent = due > 0
        ? 'Do zapłaty: ' + U.money(due) + ' (' + U.lessonsLabel(unpaid.length) + ')'
        : 'Brak zaległości — wpłata zostanie zapisana jako nadpłata.';
      if (unpaid.length) {
        preview.innerHTML = '<div class="card card--flat" style="background:var(--surface-2)"><div class="card__body--tight">' +
          '<div class="small dim mb-2">Nieopłacone zajęcia</div>' +
          unpaid.slice(0, 6).map((l) => '<div class="row-between small" style="padding:3px 0">' +
            '<span>' + U.fmtDate(l.date) + ' · ' + U.fmtTime(l.start) + '</span>' +
            '<strong class="mono">' + U.money(C().lessonValue(l)) + '</strong></div>').join('') +
          (unpaid.length > 6 ? '<div class="tiny dim mt-2">…i ' + (unpaid.length - 6) + ' więcej</div>' : '') +
          '</div></div>';
      } else preview.innerHTML = '';
    }
    form.addEventListener('change', function (e) {
      if (e.target.name === 'studentId') {
        refresh();
        const due = C().unpaidTotal(e.target.value);
        if (due > 0) form.elements.amount.value = due;
      }
    });
    refresh();

    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      if (!v.studentId) { UI().toast('Wybierz ucznia', { type: 'warn' }); return; }
      const p = S().ops.addPayment({
        studentId: v.studentId, amount: Number(v.amount) || 0, date: v.date,
        method: v.method, note: v.note
      }, v.allocate);
      afterSave(modal, 'Płatność zapisana',
        U.money(p.amount) + ' · ' + S().studentName(v.studentId) +
        (p.lessonIds.length ? ' · rozliczono ' + U.lessonsLabel(p.lessonIds.length) : ''));
    });
    return modal;
  };

  /** ✏️ Edycja wpłaty: metoda (gotówka / przelew / karta / BLIK…), kwota, data, opis.
   *  Rozliczone nią zajęcia zostają opłacone; ucznia można zmienić tylko we wpłacie bez zajęć. */
  F.editPayment = function (id) {
    const p = S().repo('payments').byId(id);
    if (!p) return null;
    const linked = (p.lessonIds || []).map((lid) => S().repo('lessons').byId(lid)).filter(Boolean);
    const linkedVal = U.sum(linked, (l) => C().lessonValue(l));
    const methods = Object.assign({}, M.PAYMENT_METHOD);
    if (p.method !== 'package') delete methods.package;   // „Pakiet” — tylko wpłaty za pakiet

    const body =
      '<form id="payEditForm" class="form-grid">' +
        '<div class="field span2"><label>Uczeń</label>' +
          (linked.length
            ? '<input class="input" value="' + U.esc(S().studentName(p.studentId)) + '" disabled>' +
              '<span class="hint">Wpłata rozlicza zajęcia tego ucznia — ucznia nie można zmienić.</span>'
            : '<select class="select" name="studentId" required>' + studentOptions(p.studentId, { emptyLabel: '— wybierz —', all: true }) + '</select>') +
        '</div>' +
        '<div class="field span2"><label>Metoda</label><div class="segmented" id="payMethodSeg">' +
          Object.keys(methods).map((k) => '<button type="button" class="' + (k === p.method ? 'is-active' : '') + '" data-method="' + k + '">' +
            methods[k].icon + ' ' + U.esc(methods[k].label) + '</button>').join('') +
          '</div><input type="hidden" name="method" value="' + U.esc(p.method || 'transfer') + '"></div>' +
        field('Kwota', '<div class="input-suffix"><input class="input" type="number" name="amount" min="0" step="any" value="' +
          (Number(p.amount) || 0) + '" required><span>' + U.curSymbol() + '</span></div>') +
        field('Data', '<input class="input" type="date" name="date" value="' + U.esc(p.date || U.today()) + '" required>') +
        '<div class="field span2"><label>Opis</label><input class="input" name="note" value="' + U.esc(p.note || '') + '" placeholder="np. Lekcja 04.12.2026"></div>' +
        (linked.length
          ? '<div class="span2"><div class="card card--flat" style="background:var(--surface-2)"><div class="card__body--tight">' +
              '<div class="small dim mb-2">Rozliczone tą wpłatą: ' + U.lessonsLabel(linked.length) + ' (' + U.money(linkedVal) + ')</div>' +
              U.sortBy(linked, (l) => l.date + l.start).slice(0, 6).map((l) => '<div class="row-between small" style="padding:3px 0">' +
                '<span>' + U.fmtDate(l.date) + ' · ' + U.fmtTime(l.start) + (l.topic ? ' · ' + U.esc(l.topic) : '') + '</span>' +
                '<strong class="mono">' + U.money(C().lessonValue(l)) + '</strong></div>').join('') +
              (linked.length > 6 ? '<div class="tiny dim mt-2">…i ' + (linked.length - 6) + ' więcej</div>' : '') +
            '</div></div><div id="payAmtWarn"></div></div>'
          : '') +
      '</form>';

    const modal = UI().modal({
      key: 'payment-edit',
      title: 'Edytuj płatność',
      subtitle: S().studentName(p.studentId) + ' · ' + U.money(p.amount) + ' · ' + U.fmtDate(p.date),
      body: body,
      footer: '<button class="btn btn--danger-soft" data-del-payment>' + icon('trash', 15) + ' Usuń</button>' +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button>' +
        '<button class="btn btn--brand" data-save>Zapisz zmiany</button>',
      footerSplit: true
    });
    const form = modal.el.querySelector('#payEditForm');
    modal.el.querySelectorAll('#payMethodSeg [data-method]').forEach(function (b) {
      b.addEventListener('click', function () {
        modal.el.querySelectorAll('#payMethodSeg [data-method]').forEach((x) => x.classList.toggle('is-active', x === b));
        form.elements.method.value = b.getAttribute('data-method');
      });
    });
    const warn = modal.el.querySelector('#payAmtWarn');
    function checkAmount() {
      if (!warn) return;
      const a = Number(form.elements.amount.value) || 0;
      warn.innerHTML = a + 0.001 < linkedVal
        ? '<div class="insight insight--warn mt-2"><span class="insight__ico">!</span><div class="insight__body small">' +
          'Kwota jest mniejsza niż wartość rozliczonych zajęć (' + U.money(linkedVal) + ') — zajęcia zostaną oznaczone jako opłacone.</div></div>'
        : '';
    }
    form.elements.amount.addEventListener('input', checkAmount);
    checkAmount();

    modal.el.querySelector('[data-del-payment]').addEventListener('click', function () {
      modal.close();
      setTimeout(function () { window.TF.App.deletePayment(p.id); }, 160);
    });
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      const patch = { method: v.method || p.method, amount: Number(v.amount) || 0, date: v.date || p.date, note: v.note || '' };
      if (!linked.length && v.studentId) patch.studentId = v.studentId;
      const up = S().ops.updatePayment(p.id, patch);
      if (!up) { UI().toast('Nie znaleziono płatności', { type: 'bad' }); return; }
      const m = M.PAYMENT_METHOD[up.method] || { icon: '', label: up.method };
      afterSave(modal, 'Płatność poprawiona', U.money(up.amount) + ' · ' + m.icon + ' ' + m.label + ' · ' + U.fmtDate(up.date));
    });
    return modal;
  };

  /* ============================================================
     PAKIET LEKCJI
     ============================================================ */
  F.package = function (prefill) {
    prefill = prefill || {};
    const body =
      '<form id="pkgForm" class="form-grid">' +
        '<div class="field span2"><label>Uczeń</label><select class="select" name="studentId" required>' +
          studentOptions(prefill.studentId, { emptyLabel: '— wybierz —' }) + '</select></div>' +
        field('Liczba lekcji', '<input class="input" type="number" name="lessonsCount" min="2" max="60" value="10" required autofocus>') +
        field('Cena za lekcję', '<div class="input-suffix"><input class="input" type="number" name="pricePerLesson" min="0" step="any" value="' +
          (S().settings().defaultPrice || 80) + '" required><span>' + U.curSymbol() + '</span></div>') +
        field('Data zakupu', '<input class="input" type="date" name="purchasedDate" value="' + U.today() + '">') +
        field('Opłacony', '<label class="check" style="height:40px"><input type="checkbox" name="paid" checked>' +
          '<span class="check__box">' + icon('check', 12) + '</span><span class="small">Zapisz od razu jako wpłatę</span></label>') +
        '<div class="span2"><div class="calc-result"><div class="calc-result__big" id="pkgTotal">—</div>' +
          '<div class="calc-result__sub">wartość pakietu</div></div></div>' +
      '</form>';

    const modal = UI().modal({
      title: 'Sprzedaj pakiet lekcji', size: 'narrow', body: body,
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Zapisz pakiet</button>'
    });
    const form = modal.el.querySelector('#pkgForm');
    const total = modal.el.querySelector('#pkgTotal');
    function calc() {
      const n = Number(form.elements.lessonsCount.value) || 0;
      const p = Number(form.elements.pricePerLesson.value) || 0;
      total.textContent = U.money(n * p);
    }
    form.addEventListener('input', calc);
    calc();

    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      if (!v.studentId) { UI().toast('Wybierz ucznia', { type: 'warn' }); return; }
      S().ops.addPackage({
        studentId: v.studentId, lessonsCount: Number(v.lessonsCount),
        pricePerLesson: Number(v.pricePerLesson), purchasedDate: v.purchasedDate, paid: !!v.paid
      });
      afterSave(modal, 'Pakiet zapisany', v.lessonsCount + ' lekcji dla ' + S().studentName(v.studentId));
    });
    return modal;
  };

  /* ============================================================
     WYDATEK
     ============================================================ */
  F.expense = function (id) {
    const editing = !!id;
    const e = editing ? S().repo('expenses').byId(id) : M.Expense({});
    const body =
      '<form id="expForm" class="form-grid">' +
        field('Kwota', '<div class="input-suffix"><input class="input" type="number" name="amount" min="0" step="1" value="' +
          (e.amount || '') + '" required autofocus><span>' + U.curSymbol() + '</span></div>') +
        field('Data', '<input class="input" type="date" name="date" value="' + e.date + '">') +
        '<div class="field span2"><label>Kategoria</label>' +
          '<select class="select" name="category">' + Object.keys(M.EXPENSE_CATEGORY).map((k) =>
            '<option value="' + k + '"' + (k === e.category ? ' selected' : '') + '>' +
            M.EXPENSE_CATEGORY[k].icon + '  ' + U.esc(M.EXPENSE_CATEGORY[k].label) + '</option>').join('') + '</select></div>' +
        '<div class="field span2"><label>Opis</label><input class="input" name="description" value="' + U.esc(e.description) + '" placeholder="np. Podręcznik B2"></div>' +
      '</form>';

    const modal = UI().modal({
      title: editing ? 'Edytuj wydatek' : 'Dodaj wydatek', size: 'narrow', body: body,
      footer: (editing ? '<button class="btn btn--danger-soft" data-del>' + icon('trash', 15) + '</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Zapisz</button>'
    });
    const form = modal.el.querySelector('#expForm');
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      if (editing) S().repo('expenses').update(id, { amount: Number(v.amount), date: v.date, category: v.category, description: v.description });
      else S().repo('expenses').add(M.Expense(v));
      afterSave(modal, 'Wydatek zapisany');
    });
    const del = modal.el.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      UI().confirm({ title: 'Usunąć wydatek?', text: e.description || U.money(e.amount) }).then((ok) => {
        if (!ok) return;
        S().repo('expenses').remove(id);
        afterSave(modal, 'Wydatek usunięty');
      });
    });
    return modal;
  };

  /* ============================================================
     ZADANIE
     ============================================================ */
  F.task = function (id, prefill) {
    const editing = !!id;
    const t = editing ? S().repo('tasks').byId(id) : M.Task(prefill || {});
    const body =
      '<form id="taskForm" class="form-grid">' +
        '<div class="field span2"><label>Zadanie</label><input class="input" name="title" value="' + U.esc(t.title) +
          '" placeholder="np. Sprawdzić pracę Anny" required autofocus></div>' +
        field('Priorytet', selectFrom(M.PRIORITY, 'priority', t.priority)) +
        field('Termin', '<input class="input" type="date" name="due" value="' + (t.due || '') + '">') +
        '<div class="field span2"><label>Powiązany uczeń</label><select class="select" name="studentId">' +
          studentOptions(t.studentId, { emptyLabel: '— brak —' }) + '</select></div>' +
      '</form>';
    const modal = UI().modal({
      title: editing ? 'Edytuj zadanie' : 'Nowe zadanie', size: 'narrow', body: body,
      footer: (editing ? '<button class="btn btn--danger-soft" data-del>' + icon('trash', 15) + '</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Zapisz</button>'
    });
    const form = modal.el.querySelector('#taskForm');
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      const payload = { title: v.title, priority: v.priority, due: v.due || null, studentId: v.studentId || null };
      if (editing) S().repo('tasks').update(id, payload);
      else S().repo('tasks').add(M.Task(payload));
      afterSave(modal, 'Zadanie zapisane');
    });
    const del = modal.el.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      UI().confirm({ title: 'Usunąć zadanie?', text: t.title }).then((ok) => {
        if (!ok) return;
        S().repo('tasks').remove(id);
        afterSave(modal, 'Zadanie usunięte');
      });
    });
    return modal;
  };

  /* ============================================================
     NOTATKA
     ============================================================ */
  F.note = function (prefill, id) {
    const editing = !!id;
    const n = editing ? S().repo('notes').byId(id) : M.Note(prefill || {});
    const body =
      '<form id="noteForm">' +
        '<div class="form-grid">' +
          '<div class="field span2"><label>Uczeń</label><select class="select" name="studentId">' +
            studentOptions(n.studentId, { emptyLabel: '— notatka ogólna —', all: true }) + '</select></div>' +
          field('Data', '<input class="input" type="date" name="date" value="' + n.date + '">') +
          field('Typ',
            '<select class="select" name="kind">' +
              '<option value="private"' + (n.kind === 'private' ? ' selected' : '') + '>Prywatna</option>' +
              '<option value="progress"' + (n.kind === 'progress' ? ' selected' : '') + '>Postęp</option>' +
              '<option value="lesson"' + (n.kind === 'lesson' ? ' selected' : '') + '>Z lekcji</option></select>') +
        '</div>' +
        '<div class="field mt-4"><label>Treść</label><textarea class="textarea" name="text" style="min-height:130px" required autofocus placeholder="Np. Uczeń dobrze radzi sobie z czytaniem, ale nadal ma problem z Present Perfect.">' + U.esc(n.text) + '</textarea></div>' +
      '</form>';
    const modal = UI().modal({
      title: editing ? 'Edytuj notatkę' : 'Nowa notatka', body: body,
      footer: (editing ? '<button class="btn btn--danger-soft" data-del>' + icon('trash', 15) + '</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Zapisz</button>'
    });
    const form = modal.el.querySelector('#noteForm');
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      const payload = { studentId: v.studentId || null, date: v.date, kind: v.kind, text: v.text };
      if (editing) S().repo('notes').update(id, payload);
      else S().repo('notes').add(M.Note(payload));
      afterSave(modal, 'Notatka zapisana');
    });
    const del = modal.el.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      UI().confirm({ title: 'Usunąć notatkę?', text: (n.text || '').slice(0, 90) }).then((ok) => {
        if (!ok) return;
        S().repo('notes').remove(id);
        afterSave(modal, 'Notatka usunięta');
      });
    });
    return modal;
  };

  /* ============================================================
     MATERIAŁ
     ============================================================ */
  F.material = function (prefill, id) {
    const editing = !!id;
    const m = editing ? S().repo('materials').byId(id) : M.Material(prefill || {});
    const body =
      '<form id="matForm" class="form-grid">' +
        '<div class="field span2"><label>Tytuł</label><input class="input" name="title" value="' + U.esc(m.title) +
          '" placeholder="np. Present Perfect — karta ćwiczeń" required autofocus></div>' +
        field('Typ', selectFrom(M.MATERIAL_TYPE, 'type', m.type)) +
        field('Data', '<input class="input" type="date" name="date" value="' + m.date + '">') +
        '<div class="field span2"><label>Uczeń</label><select class="select" name="studentId">' +
          studentOptions(m.studentId, { emptyLabel: '— materiał wspólny —' }) + '</select></div>' +
        '<div class="field span2"><label>Link (opcjonalnie)</label><input class="input" name="url" value="' + U.esc(m.url) + '" placeholder="https://…"></div>' +
        '<div class="field span2"><label>Notatka</label><textarea class="textarea" name="note">' + U.esc(m.note) + '</textarea></div>' +
      '</form>';
    const modal = UI().modal({
      title: editing ? 'Edytuj materiał' : 'Dodaj materiał', body: body,
      footer: (editing ? '<button class="btn btn--danger-soft" data-del>' + icon('trash', 15) + '</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Zapisz</button>'
    });
    const form = modal.el.querySelector('#matForm');
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      const payload = { title: v.title, type: v.type, date: v.date, studentId: v.studentId || null, url: v.url, note: v.note };
      if (editing) S().repo('materials').update(id, payload);
      else S().repo('materials').add(M.Material(payload));
      afterSave(modal, 'Materiał zapisany');
    });
    const del = modal.el.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      UI().confirm({ title: 'Usunąć materiał?', text: m.title }).then((ok) => {
        if (!ok) return;
        S().repo('materials').remove(id);
        afterSave(modal, 'Materiał usunięty');
      });
    });
    return modal;
  };

  /* ============================================================
     CEL UCZNIA
     ============================================================ */
  F.goal = function (studentId, id) {
    const editing = !!id;
    const g = editing ? S().repo('goals').byId(id) : M.Goal({ studentId: studentId });
    const body =
      '<form id="goalForm" class="form-grid">' +
        '<div class="field span2"><label>Cel</label><input class="input" name="title" value="' + U.esc(g.title) +
          '" placeholder="np. Egzamin ósmoklasisty — 80%" required autofocus></div>' +
        '<div class="field span2"><label>Postęp: <b id="gpv">' + g.progress + '%</b></label>' +
          '<input type="range" name="progress" min="0" max="100" step="5" value="' + g.progress + '" style="width:100%"></div>' +
        field('Termin', '<input class="input" type="date" name="deadline" value="' + (g.deadline || '') + '">') +
        field('Ukończony', '<label class="check" style="height:40px"><input type="checkbox" name="done"' + (g.done ? ' checked' : '') + '>' +
          '<span class="check__box">' + icon('check', 12) + '</span><span class="small">Cel osiągnięty</span></label>') +
      '</form>';
    const modal = UI().modal({
      title: editing ? 'Edytuj cel' : 'Nowy cel', size: 'narrow', body: body,
      footer: (editing ? '<button class="btn btn--danger-soft" data-del>' + icon('trash', 15) + '</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Zapisz</button>'
    });
    const form = modal.el.querySelector('#goalForm');
    form.addEventListener('input', function (e) {
      if (e.target.name === 'progress') modal.el.querySelector('#gpv').textContent = e.target.value + '%';
    });
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      const payload = { title: v.title, progress: Number(v.progress), deadline: v.deadline || null, done: !!v.done, studentId: g.studentId };
      if (editing) S().repo('goals').update(id, payload);
      else S().repo('goals').add(M.Goal(payload));
      afterSave(modal, 'Cel zapisany');
    });
    const del = modal.el.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      UI().confirm({ title: 'Usunąć cel?', text: g.title }).then((ok) => {
        if (!ok) return;
        S().repo('goals').remove(id);
        afterSave(modal, 'Cel usunięty');
      });
    });
    return modal;
  };

  /* ============================================================
     PRACA DOMOWA
     ============================================================ */
  F.homework = function (studentId, id) {
    const editing = !!id;
    const h = editing ? S().repo('homework').byId(id) : M.Homework({ studentId: studentId, due: U.addDays(U.today(), 7) });
    const body =
      '<form id="hwForm" class="form-grid">' +
        '<div class="field span2"><label>Zadanie domowe</label><input class="input" name="title" value="' + U.esc(h.title) +
          '" placeholder="np. ćw. 3–5 s. 41" required autofocus></div>' +
        field('Termin', '<input class="input" type="date" name="due" value="' + (h.due || '') + '">') +
        field('Status', selectFrom(M.HOMEWORK_STATUS, 'status', h.status)) +
        '<div class="field span2"><label>Uczeń</label><select class="select" name="studentId" required>' +
          studentOptions(h.studentId, { emptyLabel: '— wybierz —' }) + '</select></div>' +
      '</form>';
    const modal = UI().modal({
      title: editing ? 'Edytuj pracę domową' : 'Zadaj pracę domową', size: 'narrow', body: body,
      footer: (editing ? '<button class="btn btn--danger-soft" data-del>' + icon('trash', 15) + '</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Zapisz</button>'
    });
    const form = modal.el.querySelector('#hwForm');
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      const payload = { title: v.title, due: v.due || null, status: v.status, studentId: v.studentId };
      if (editing) S().repo('homework').update(id, payload);
      else S().repo('homework').add(M.Homework(payload));
      afterSave(modal, 'Praca domowa zapisana');
    });
    const del = modal.el.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      UI().confirm({ title: 'Usunąć pracę domową?', text: h.title }).then((ok) => {
        if (!ok) return;
        S().repo('homework').remove(id);
        afterSave(modal, 'Usunięto');
      });
    });
    return modal;
  };

  /* ============================================================
     PODSUMOWANIE PO LEKCJI
     ============================================================ */
  F.lessonSummary = function (lessonId, opts) {
    const l = S().repo('lessons').byId(lessonId);
    if (!l) return;
    // 👁️ tryb przy uczniu — bez kwoty i bez „Oznacz jako opłacone”
    const safe = !!((opts && opts.safe) || (window.TF.Privacy && window.TF.Privacy.on()));
    const s = S().student(l.studentId);
    const sum = l.summary || {};
    const body =
      '<form id="sumForm">' +
        '<div class="field"><label>Temat lekcji</label><input class="input" name="topic" value="' + U.esc(sum.topic || l.topic || '') +
          '" placeholder="np. Present Perfect vs Past Simple" autofocus></div>' +
        '<div class="field mt-4"><label>Co zrobiliście?</label><textarea class="textarea" name="done" placeholder="Przerobiony materiał, ćwiczenia…">' + U.esc(sum.done || '') + '</textarea></div>' +
        '<div class="form-grid mt-4">' +
          '<div class="field"><label>Jak uczeń sobie radził?</label><input class="input" name="performance" value="' + U.esc(sum.performance || '') + '"></div>' +
          '<div class="field"><label>Co poprawić?</label><input class="input" name="improve" value="' + U.esc(sum.improve || '') + '"></div>' +
          '<div class="field"><label>Praca domowa</label><input class="input" name="homework" value="' + U.esc(sum.homework || '') + '"></div>' +
          '<div class="field"><label>Co następnym razem?</label><input class="input" name="next" value="' + U.esc(sum.next || '') + '"></div>' +
          // 📝 ocena z lekcji (1–6) — widać ją w 🔗 profilu dla rodziców (core/share.js)
          '<div class="field"><label>Ocena z lekcji (opcjonalnie)</label><select class="select" name="grade"><option value="">— bez oceny —</option>' +
            GRADES().map((g) => '<option value="' + g + '"' + (String(sum.grade || '') === g ? ' selected' : '') + '>' + U.esc(gradeLabel(g)) + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        (safe ? '' : '<div class="mt-4"><label class="check"><input type="checkbox" name="markPaid"' + (l.paymentStatus === 'paid' ? ' checked disabled' : '') + '>' +
          '<span class="check__box">' + icon('check', 12) + '</span>' +
          '<span class="small">Oznacz jako opłacone (' + U.money(l.price) + ')</span></label></div>') +
      '</form>';

    const modal = UI().modal({
      title: 'Zakończ lekcję',
      subtitle: (s ? S().studentName(s.id) + ' · ' : '') + U.fmtDate(l.date, 'dow') + ', ' + U.fmtTime(l.start),
      body: body,
      footer: '<button class="btn" data-modal-close>Pomiń</button><div class="grow"></div>' +
        '<button class="btn btn--ok" data-save>' + icon('check', 15) + ' Zapisz i zakończ</button>'
    });
    const form = modal.el.querySelector('#sumForm');
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      const v = read(form);
      S().ops.setStatus(l.id, 'done');
      S().ops.saveLessonSummary(l.id, {
        topic: v.topic, done: v.done, performance: v.performance,
        improve: v.improve, homework: v.homework, next: v.next, grade: v.grade || ''
      });
      // metoda jak ostatnia wpłata ucznia; lekcja z pakietu (setStatus) albo bezpłatna — bez osobnej płatności
      if (!safe && v.markPaid && C().isDue(l)) S().ops.payLesson(l.id);
      afterSave(modal, 'Lekcja zakończona', v.topic || 'Zapisano notatkę i postęp');
    });
    return modal;
  };

  /* ============================================================
     ODWOŁANIE LEKCJI (z regułą płatności)
     ============================================================ */
  F.cancelLesson = function (lessonId) {
    const l = S().repo('lessons').byId(lessonId);
    if (!l) return;
    const pol = S().settings().cancellationPolicy || {};
    const hrs = pol.hours || 24;
    const suggested = S().ops.cancellationChargeable(l);
    const mins = C().minutesUntil(l);
    const series = S().ops.seriesInfo(l.id);
    const picker = series ? seriesPicker({
      lessons: series.all, current: l, rangeLabel: 'Odwołaj zajęcia',
      eligible: (x) => x.status === 'planned'
    }) : null;

    const body =
      '<form id="cancForm">' +
        (series
          ? '<div class="field"><label>Które zajęcia odwołać?</label>' +
              '<div class="segmented" id="scopeSeg" style="width:100%">' +
                '<button type="button" class="is-active" data-scope="one" style="flex:1">Tylko ta lekcja</button>' +
                '<button type="button" data-scope="pick" style="flex:1">🔁 Wybrane z serii</button>' +
              '</div><input type="hidden" name="scope" value="one">' +
              '<div id="cancPick" class="mt-3" hidden>' + picker.html + '</div></div>'
          : '') +
        '<div class="field' + (series ? ' mt-4' : '') + '"><label>Kto odwołuje?</label>' +
          '<div class="segmented" id="whoSeg" style="width:100%">' +
            '<button type="button" class="is-active" data-who="cancelled_student" style="flex:1">Uczeń</button>' +
            '<button type="button" data-who="cancelled_tutor" style="flex:1">Ja</button>' +
            '<button type="button" data-who="cancelled_other" style="flex:1" title="Święto, ferie, siła wyższa — bez opłaty, nie liczy się do statystyk odwołań">Inny powód</button>' +
            '<button type="button" data-who="rescheduled" style="flex:1">Przekładam</button>' +
          '</div><input type="hidden" name="who" value="cancelled_student"></div>' +

        '<div id="policyBox" class="mt-4"></div>' +

        '<div class="mt-4" id="chargeWrap"><label class="check"><input type="checkbox" name="chargeable"' + (suggested ? ' checked' : '') + '>' +
          '<span class="check__box">' + icon('check', 12) + '</span>' +
          '<span class="small" id="chargeLabel">Naliczyć opłatę ' + U.money(l.price) + '</span></label></div>' +

        '<div class="field mt-4" id="newDateWrap" hidden><label>Nowy termin</label>' +
          '<div class="row gap-2"><input class="input" type="date" name="newDate" value="' + U.addDays(l.date, 7) + '">' +
          '<input class="input" type="time" name="newStart" value="' + l.start + '" step="300"></div>' +
          '<div id="newSlotClash" class="mt-2"></div></div>' +

        '<div class="field mt-4"><label>Powód (opcjonalnie)</label><input class="input" name="reason" placeholder="np. choroba"></div>' +
      '</form>';

    const modal = UI().modal({
      title: 'Odwołaj zajęcia', size: series ? undefined : 'narrow',
      subtitle: S().studentName(l.studentId) + ' · ' + U.fmtDate(l.date, 'dow') + ', ' + U.fmtTime(l.start) +
        (series ? ' · lekcja cykliczna, ' + series.rhythmLabel : ''),
      body: body,
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Wróć</button>' +
        '<button class="btn btn--danger" data-save>Potwierdź</button>'
    });

    const form = modal.el.querySelector('#cancForm');
    const seg = modal.el.querySelector('#whoSeg');
    const policyBox = modal.el.querySelector('#policyBox');
    const chargeWrap = modal.el.querySelector('#chargeWrap');
    const chargeLabel = modal.el.querySelector('#chargeLabel');
    const newDateWrap = modal.el.querySelector('#newDateWrap');
    const reschedBtn = seg.querySelector('[data-who="rescheduled"]');
    const pickWrap = modal.el.querySelector('#cancPick');
    const saveBtn = modal.el.querySelector('[data-save]');
    let chargeTouched = false;

    const pickMode = () => !!series && form.elements.scope.value === 'pick';
    function setWho(w) {
      form.elements.who.value = w;
      Array.prototype.forEach.call(seg.children, (x) => x.classList.toggle('is-active', x.getAttribute('data-who') === w));
    }
    function setCharge(v) { if (!chargeTouched) form.elements.chargeable.checked = v; }
    // przełożenie: czy nowy termin nie zachodzi na inne zajęcia
    function checkNewSlot() {
      const box = modal.el.querySelector('#newSlotClash');
      if (!box) return;
      const clash = form.elements.newDate.value && form.elements.newStart.value
        ? S().ops.findConflicts({ date: form.elements.newDate.value, start: form.elements.newStart.value, duration: l.duration }, l.id) : [];
      box.innerHTML = clash.length
        ? '<div class="insight insight--bad"><span class="insight__ico">!</span><div class="insight__body"><strong>Ta godzina jest już zajęta</strong><p>' +
          clash.map((x) => U.fmtTime(x.start) + ' · ' + U.esc(S().studentName(x.studentId))).join('<br>') + '</p></div></div>'
        : '';
    }
    form.elements.newDate.addEventListener('change', checkNewSlot);
    form.elements.newStart.addEventListener('change', checkNewSlot);

    function renderPolicy() {
      const multi = pickMode();
      reschedBtn.hidden = multi;                     // przełożenie — tylko pojedynczej lekcji
      if (multi && form.elements.who.value === 'rescheduled') setWho('cancelled_student');
      const who = form.elements.who.value;
      saveBtn.textContent = 'Potwierdź';
      if (who === 'rescheduled') {
        policyBox.innerHTML = '<div class="insight insight--info"><span class="insight__ico">🔄</span><div class="insight__body">' +
          '<strong>Przełożenie</strong><p>Lekcja przejdzie na nowy termin — razem z ' +
          (l.paymentStatus === 'paid' ? 'płatnością' : l.paymentStatus === 'package' ? 'pakietem' : 'notatkami') +
          '. Stary termin zniknie z kalendarza.</p></div></div>';
        chargeWrap.hidden = true; newDateWrap.hidden = false;
        checkNewSlot();
        return;
      }
      newDateWrap.hidden = true; chargeWrap.hidden = false;

      if (multi) {
        const ls = picker.selected().map((id) => S().repo('lessons').byId(id)).filter(Boolean);
        saveBtn.textContent = 'Odwołaj zaznaczone (' + ls.length + ')';
        saveBtn.disabled = !ls.length;
        if (who === 'cancelled_tutor') {
          policyBox.innerHTML = '<div class="insight insight--info"><span class="insight__ico">i</span><div class="insight__body">' +
            '<strong>Odwołanie z Twojej strony</strong><p>Bez opłaty.</p></div></div>';
          chargeWrap.hidden = true;
          return;
        }
        if (who === 'cancelled_other') {
          policyBox.innerHTML = '<div class="insight insight--info"><span class="insight__ico">🗓️</span><div class="insight__body">' +
            '<strong>Przyczyna niezależna (np. święto, ferie)</strong><p>Bez opłaty — nie liczy się do statystyk odwołań.</p></div></div>';
          chargeWrap.hidden = true;
          return;
        }
        const late = ls.filter((x) => S().ops.cancellationChargeable(x));
        if (late.length) {
          policyBox.innerHTML = '<div class="insight insight--warn"><span class="insight__ico">!</span><div class="insight__body">' +
            '<strong>' + (late.length === ls.length ? (late.length === 1 ? 'Ta lekcja jest odwołana' : 'Wszystkie są odwołane') : late.length + ' z ' + ls.length + ' ' + U.plural(ls.length, 'lekcji', 'lekcji', 'lekcji') + ' odwołanych') +
            ' później niż ' + hrs + ' h przed zajęciami</strong>' +
            '<p>Zgodnie z Twoją zasadą ' + (late.length === 1 ? 'jest płatna' : 'są płatne') + (late.length < ls.length ? '; pozostałe — bez opłaty' : '') + '.</p></div></div>';
          chargeLabel.textContent = 'Naliczyć opłatę za ' + late.length + ' ' + U.plural(late.length, 'lekcję odwołaną', 'lekcje odwołane', 'lekcji odwołanych') + ' za późno (' + U.money(U.sum(late, (x) => Number(x.price) || 0)) + ')';
          setCharge(true);
        } else {
          policyBox.innerHTML = '<div class="insight insight--ok"><span class="insight__ico">✓</span><div class="insight__body">' +
            '<strong>Odwołanie w terminie</strong><p>Powyżej ' + hrs + ' h przed zajęciami — bez opłaty.</p></div></div>';
          chargeWrap.hidden = true;
        }
        return;
      }

      saveBtn.disabled = false;
      chargeLabel.textContent = 'Naliczyć opłatę ' + U.money(l.price);
      if (who === 'cancelled_tutor') {
        policyBox.innerHTML = '<div class="insight insight--info"><span class="insight__ico">i</span><div class="insight__body">' +
          '<strong>Odwołanie z Twojej strony</strong><p>Domyślnie bez opłaty.</p></div></div>';
        setCharge(false);
        return;
      }
      if (who === 'cancelled_other') {
        policyBox.innerHTML = '<div class="insight insight--info"><span class="insight__ico">🗓️</span><div class="insight__body">' +
          '<strong>Przyczyna niezależna (np. święto, ferie)</strong><p>Bez opłaty — nie liczy się do statystyk odwołań. ' +
          'Cały dzień albo kilka dni odwołasz w kalendarzu: „🗓️ Odwołaj dzień / okres”.</p></div></div>';
        chargeTouched = false;
        setCharge(false);
        chargeWrap.hidden = true;
        return;
      }
      if (suggested) {
        policyBox.innerHTML = '<div class="insight insight--warn"><span class="insight__ico">!</span><div class="insight__body">' +
          '<strong>Zajęcia odwołane z wyprzedzeniem krótszym niż ' + hrs + ' h</strong>' +
          '<p>Zgodnie z Twoją zasadą lekcja jest płatna' + (mins > 0 ? ' (zostało ' + U.relTime(mins) + ')' : '') + '.</p></div></div>';
      } else {
        policyBox.innerHTML = '<div class="insight insight--ok"><span class="insight__ico">✓</span><div class="insight__body">' +
          '<strong>Odwołanie w terminie</strong><p>Powyżej ' + hrs + ' h przed zajęciami — bez opłaty.</p></div></div>';
      }
      setCharge(suggested);
    }
    seg.addEventListener('click', function (e) {
      const b = e.target.closest('[data-who]');
      if (!b) return;
      setWho(b.getAttribute('data-who'));
      chargeTouched = false;
      renderPolicy();
    });
    form.elements.chargeable.addEventListener('change', function () { chargeTouched = true; });
    if (series) {
      const scopeSeg = modal.el.querySelector('#scopeSeg');
      scopeSeg.addEventListener('click', function (e) {
        const b = e.target.closest('[data-scope]');
        if (!b) return;
        form.elements.scope.value = b.getAttribute('data-scope');
        Array.prototype.forEach.call(scopeSeg.children, (x) => x.classList.toggle('is-active', x === b));
        pickWrap.hidden = !pickMode();
        if (pickMode()) picker.scrollToCurrent();
        chargeTouched = false;
        renderPolicy();
      });
      picker.mount(pickWrap, function () { if (pickMode()) renderPolicy(); });
    }
    renderPolicy();

    saveBtn.addEventListener('click', function () {
      const v = read(form);
      if (pickMode()) {
        const ids = picker.selected();
        if (!ids.length) { UI().toast('Zaznacz co najmniej jedną lekcję', { type: 'warn' }); return; }
        const res = S().ops.cancelLessons(ids, v.who, {
          charge: v.who === 'cancelled_student' && v.chargeable ? 'policy' : false,
          reason: v.reason
        });
        afterSave(modal, 'Odwołano ' + lessonsAccus(res.cancelled),
          res.charged ? 'Opłata za ' + lessonsAccus(res.charged) + ' (' + U.money(res.value) + ')' : 'Bez opłaty');
        return;
      }
      if (v.who === 'rescheduled') {
        if (!v.newDate || !v.newStart) { UI().toast('Wybierz nowy termin', { type: 'warn' }); return; }
        // ta sama lekcja na nowy termin (z płatnością) — bez kopii w starym miejscu
        S().ops.rescheduleLesson(l.id, v.newDate, v.newStart, v.reason);
        afterSave(modal, 'Lekcja przełożona', 'Nowy termin: ' + U.fmtDate(v.newDate, 'dow') + ', ' + U.fmtTime(v.newStart) +
          (l.paymentStatus === 'paid' ? ' · płatność przeszła razem z lekcją' : ''));
      } else {
        S().ops.setStatus(l.id, v.who, {
          chargeable: !!v.chargeable,
          note: v.reason ? 'Odwołane: ' + v.reason : l.note
        });
        afterSave(modal, 'Zajęcia odwołane', v.chargeable ? 'Naliczono opłatę ' + U.money(l.price) : 'Bez opłaty');
      }
    });
    return modal;
  };

  /* ============================================================
     PRZEŁOŻENIE (szybkie)
     ============================================================ */
  F.reschedule = function (lessonId) {
    const l = S().repo('lessons').byId(lessonId);
    if (!l) return;
    const body =
      '<form id="rsForm" class="form-grid">' +
        field('Nowa data', '<input class="input" type="date" name="date" value="' + U.addDays(l.date, 7) + '" required autofocus>') +
        field('Nowa godzina', '<input class="input" type="time" name="start" value="' + l.start + '" step="300" required>') +
        '<div class="span2" id="rsConflict"></div>' +
      '</form>';
    const modal = UI().modal({
      title: 'Przełóż zajęcia', size: 'narrow',
      subtitle: S().studentName(l.studentId) + ' · obecnie ' + U.fmtDate(l.date, 'dow') + ', ' + U.fmtTime(l.start),
      body: body,
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button><button class="btn btn--brand" data-save>Przenieś</button>'
    });
    const form = modal.el.querySelector('#rsForm');
    const box = modal.el.querySelector('#rsConflict');
    function check() {
      const clash = S().ops.findConflicts({ date: form.elements.date.value, start: form.elements.start.value, duration: l.duration }, l.id);
      box.innerHTML = clash.length
        ? '<div class="insight insight--bad"><span class="insight__ico">!</span><div class="insight__body"><strong>Ta godzina jest już zajęta</strong><p>' +
          clash.map((x) => U.fmtTime(x.start) + ' · ' + U.esc(S().studentName(x.studentId))).join('<br>') + '</p></div></div>'
        : '';
    }
    form.addEventListener('change', check);
    check();
    modal.el.querySelector('[data-save]').addEventListener('click', function () {
      if (!form.reportValidity()) return;
      const v = read(form);
      S().ops.rescheduleLesson(l.id, v.date, v.start);
      afterSave(modal, 'Zajęcia przeniesione', U.fmtDate(v.date, 'dow') + ', ' + U.fmtTime(v.start));
    });
    return modal;
  };

  /* ============================================================
     SZYBKIE DODAWANIE
     ============================================================ */
  /* ============================================================
     NIEDOSTĘPNOŚĆ — praca w innej szkole, zajęte, odpoczynek
     draft: { id[, date] } edycja (date = kliknięty dzień — do „usuń tylko ten dzień”) |
            { date, start, end, kind, repeat } nowa
     ============================================================ */
  F.blockTitle = function (b) {
    const k = M.BLOCK_KIND[b.kind] || M.BLOCK_KIND.busy;
    return k.icon + ' ' + (b.title || k.label);
  };
  F.blockTime = function (b) {
    if (b.allDay) return 'cały dzień';
    return U.fmtTime(b.start) + '–' + (b.end === '24:00' ? '24:00' : U.fmtTime(b.end));
  };
  /** „co tydzień: pon, śr · 8:00–14:00 · do 30 cze 2027” / „Środa, 3 grudnia · 8:00–14:00” */
  F.blockLabel = function (b) {
    let when;
    if (b.repeat === 'weekly') {
      when = 'co tydzień: ' + (b.days || []).slice().sort().map((i) => U.DOW_SHORT[i].toLowerCase()).join(', ');
      if (b.dateFrom && b.dateFrom > U.today()) when += ' · od ' + U.fmtDate(b.dateFrom, 'medium');
      if (b.dateTo) when += ' · do ' + U.fmtDate(b.dateTo, 'medium');
    } else {
      when = b.dateTo && b.dateTo !== b.dateFrom
        ? U.fmtDate(b.dateFrom, 'medium') + ' – ' + U.fmtDate(b.dateTo, 'medium')
        : U.fmtDate(b.dateFrom, 'dow');
    }
    return when + ' · ' + F.blockTime(b);
  };

  F.block = function (draft) {
    draft = draft || {};
    const editing = !!draft.id;
    const b = editing ? S().repo('blocks').byId(draft.id) : null;
    if (editing && !b) {
      UI().toast('Tej niedostępności już nie ma', { type: 'warn', desc: 'Mogła zostać usunięta na innym urządzeniu.' });
      return null;
    }
    const date0 = draft.date || U.today();
    const d = editing ? b : M.Block({
      kind: draft.kind || 'school',
      repeat: draft.repeat || (draft.start ? 'once' : 'weekly'),
      dateFrom: date0,
      dateTo: draft.start ? date0 : '',
      days: [U.dow(date0)],
      start: draft.start || '08:00',
      end: draft.end || (draft.start ? U.addMin(draft.start, 60) : '15:00')
    });
    const days = (d.repeat === 'weekly' ? d.days : [U.dow(d.dateFrom)]).slice();
    const kinds = Object.keys(M.BLOCK_KIND);
    const PH = { school: 'np. SP nr 12', busy: 'np. wizyta u lekarza, zebranie', rest: 'np. czas dla siebie, urlop' };

    const body =
      '<form id="blockForm" class="form-grid">' +
        '<div class="field span2"><label>Rodzaj</label>' +
          '<div class="segmented block-kinds" id="blkKind">' + kinds.map((k) =>
            '<button type="button" data-kind="' + k + '"' + (d.kind === k ? ' class="is-active"' : '') + '>' +
              M.BLOCK_KIND[k].icon + ' ' + U.esc(M.BLOCK_KIND[k].label) + '</button>').join('') + '</div>' +
          '<input type="hidden" name="kind" value="' + d.kind + '"></div>' +
        '<div class="field span2"><label>Nazwa (opcjonalnie)</label>' +
          '<input class="input" name="title" maxlength="80" value="' + U.esc(d.title) + '" placeholder="' + U.esc(PH[d.kind]) + '"></div>' +

        '<div class="field span2"><label>Kiedy</label>' +
          '<div class="segmented" id="blkRepeat">' +
            '<button type="button" data-repeat="once"' + (d.repeat === 'once' ? ' class="is-active"' : '') + '>Jednorazowo</button>' +
            '<button type="button" data-repeat="weekly"' + (d.repeat === 'weekly' ? ' class="is-active"' : '') + '>🔁 Co tydzień</button>' +
          '</div><input type="hidden" name="repeat" value="' + d.repeat + '"></div>' +

        '<div class="field span2" id="blkDaysWrap"' + (d.repeat === 'weekly' ? '' : ' hidden') + '><label>Dni tygodnia</label>' +
          '<div class="day-toggles" id="blkDays">' + U.DOW_SHORT.map((n, i) => {
            const on = days.indexOf(i) !== -1;
            return '<button type="button" class="day-toggle' + (on ? ' is-on' : '') + '" data-bday="' + i + '" aria-pressed="' + on + '">' + n + '</button>';
          }).join('') + '</div></div>' +

        field('Od dnia', '<input class="input" type="date" name="dateFrom" value="' + d.dateFrom + '" required>') +
        '<div class="field"><label id="blkToLabel">' + (d.repeat === 'weekly' ? 'Do dnia (puste = bez końca)' : 'Do dnia') + '</label>' +
          '<input class="input" type="date" name="dateTo" value="' + (d.dateTo || '') + '">' +
          '<button type="button" class="btn btn--xs mt-2" id="blkSchoolYear"' + (d.repeat === 'weekly' ? '' : ' hidden') + '>do końca roku szkolnego</button></div>' +

        '<div class="field span2"><label class="switch"><input type="checkbox" name="allDay"' + (d.allDay ? ' checked' : '') + '>' +
          '<span class="switch__track"></span><span>Cały dzień</span></label></div>' +
        '<div class="field" data-blk-time' + (d.allDay ? ' hidden' : '') + '><label>Od godziny</label>' +
          '<input class="input" type="time" name="start" step="300" value="' + (d.allDay ? '08:00' : d.start) + '"></div>' +
        '<div class="field" data-blk-time' + (d.allDay ? ' hidden' : '') + '><label>Do godziny</label>' +
          '<input class="input" type="time" name="end" step="300" value="' + (d.allDay || d.end === '24:00' ? '23:59' : d.end) + '"></div>' +

        '<div class="field span2"><label>Notatka (opcjonalnie)</label>' +
          '<input class="input" name="note" maxlength="200" value="' + U.esc(d.note || '') + '"></div>' +
        '<div class="span2" id="blkInfo"></div>' +
      '</form>';

    const modal = UI().modal({
      key: 'block-form',
      title: editing ? 'Edytuj niedostępność' : 'Dodaj niedostępność',
      subtitle: 'Praca w innej szkole, zajęty czas albo odpoczynek — w kalendarzu na czerwono',
      size: 'wide',
      body: body,
      footer: (editing ? '<button class="btn btn--danger-soft" data-del-block>' + icon('trash', 15) + ' Usuń</button>' : '') +
        '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button>' +
        '<button class="btn btn--brand" data-save-block>' + (editing ? 'Zapisz zmiany' : 'Dodaj niedostępność') + '</button>',
      footerSplit: editing
    });

    const form = modal.el.querySelector('#blockForm');
    const info = modal.el.querySelector('#blkInfo');
    const daysWrap = modal.el.querySelector('#blkDaysWrap');

    function values() {
      const v = read(form);
      const weekly = v.repeat === 'weekly';
      return {
        kind: v.kind, title: (v.title || '').trim(), repeat: v.repeat,
        dateFrom: v.dateFrom, dateTo: weekly ? (v.dateTo || '') : (v.dateTo || v.dateFrom),
        days: weekly ? days.slice().sort() : [],
        allDay: !!v.allDay,
        start: v.allDay ? '00:00' : v.start,
        end: v.allDay ? '24:00' : (v.end === '23:59' ? '24:00' : v.end),
        note: (v.note || '').trim()
      };
    }
    function problem(v) {
      if (!v.dateFrom) return 'Wybierz datę.';
      if (v.repeat === 'weekly' && !v.days.length) return 'Wybierz co najmniej jeden dzień tygodnia.';
      if (v.dateTo && v.dateTo < v.dateFrom) return 'Data „do” jest wcześniejsza niż „od”.';
      if (!v.allDay && (!v.start || !v.end || U.toMin(v.end) <= U.toMin(v.start))) return 'Godzina końca musi być późniejsza niż początku.';
      return '';
    }
    /** Podsumowanie + lekcje, które wypadają w tym czasie (do 8 tygodni naprzód) */
    function refresh() {
      const v = values();
      const err = problem(v);
      if (err) {
        info.innerHTML = '<div class="insight insight--warn"><span class="insight__ico">!</span><div class="insight__body">' + U.esc(err) + '</div></div>';
        return;
      }
      const probe = M.Block(Object.assign({}, v, { skip: editing ? (b.skip || []) : [] }));
      const from = v.dateFrom > U.today() ? v.dateFrom : U.today();
      let to = v.repeat === 'weekly' ? U.addDays(from, 55) : (v.dateTo || v.dateFrom);
      if (v.repeat === 'weekly' && v.dateTo && v.dateTo < to) to = v.dateTo;
      if (v.repeat === 'once' && U.diffDays(from, to) > 120) to = U.addDays(from, 120);
      const s0 = v.allDay ? 0 : U.toMin(v.start), e0 = v.allDay ? 1440 : U.toMin(v.end);
      const hits = [];
      if (to >= from) U.rangeDays(from, to).forEach((dt) => {
        if (!C().blockOccurs(probe, dt)) return;
        S().lessonsOn(dt).forEach((l) => {
          if (C().isCancelled(l) || l.status === 'rescheduled') return;
          const ls = U.toMin(l.start), le = C().lessonEnd(l);
          if (ls < e0 && s0 < le) hits.push(l);
        });
      });
      let html = '<div class="insight insight--info"><span class="insight__ico">⛔</span><div class="insight__body">' +
        '<strong>' + U.esc(F.blockTitle(probe)) + ' · ' + U.esc(F.blockLabel(probe)) + '</strong>' +
        '<p>W kalendarzu na czerwono. Te godziny nie pojawią się w wolnych terminach, a w wykorzystaniu grafiku liczą się jako zajęte.</p></div></div>';
      if (hits.length) {
        html += '<div class="insight insight--warn mt-2"><span class="insight__ico">!</span><div class="insight__body">' +
          '<strong>' + hits.length + ' ' + U.plural(hits.length, 'lekcja wypada', 'lekcje wypadają', 'lekcji wypada') + ' w tym czasie</strong><p>' +
          hits.slice(0, 4).map((l) => U.fmtDate(l.date, 'short') + ' ' + U.fmtTime(l.start) + ' · ' + U.esc(S().studentName(l.studentId))).join('<br>') +
          (hits.length > 4 ? '<br>…' : '') + '</p><p class="small dim">Zostaną w kalendarzu — przenieś je, jeśli trzeba.</p></div></div>';
      }
      info.innerHTML = html;
    }

    modal.el.querySelector('#blkKind').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-kind]');
      if (!btn) return;
      form.elements.kind.value = btn.getAttribute('data-kind');
      Array.prototype.forEach.call(this.children, (x) => x.classList.toggle('is-active', x === btn));
      form.elements.title.placeholder = PH[form.elements.kind.value] || '';
      refresh();
    });
    modal.el.querySelector('#blkRepeat').addEventListener('click', function (e) {
      const btn = e.target.closest('[data-repeat]');
      if (!btn) return;
      const r = btn.getAttribute('data-repeat');
      form.elements.repeat.value = r;
      Array.prototype.forEach.call(this.children, (x) => x.classList.toggle('is-active', x === btn));
      daysWrap.hidden = r !== 'weekly';
      modal.el.querySelector('#blkSchoolYear').hidden = r !== 'weekly';
      modal.el.querySelector('#blkToLabel').textContent = r === 'weekly' ? 'Do dnia (puste = bez końca)' : 'Do dnia';
      if (r === 'weekly') {
        if (!days.length) {
          const dw = U.dow(form.elements.dateFrom.value || U.today());
          days.push(dw);
          const t = daysWrap.querySelector('[data-bday="' + dw + '"]');
          if (t) { t.classList.add('is-on'); t.setAttribute('aria-pressed', 'true'); }
        }
        if (form.elements.dateTo.value === form.elements.dateFrom.value) form.elements.dateTo.value = '';
      } else if (!form.elements.dateTo.value) {
        form.elements.dateTo.value = form.elements.dateFrom.value;
      }
      refresh();
    });
    daysWrap.addEventListener('click', function (e) {
      const t = e.target.closest('[data-bday]');
      if (!t) return;
      const v = Number(t.getAttribute('data-bday'));
      const i = days.indexOf(v);
      if (i === -1) days.push(v); else days.splice(i, 1);
      t.classList.toggle('is-on', i === -1);
      t.setAttribute('aria-pressed', String(i === -1));
      refresh();
    });
    modal.el.querySelector('#blkSchoolYear').addEventListener('click', function () {
      form.elements.dateTo.value = suggestUntil(form.elements.dateFrom.value || U.today());
      refresh();
    });
    form.addEventListener('change', function (e) {
      if (e.target.name === 'allDay') {
        modal.el.querySelectorAll('[data-blk-time]').forEach((x) => { x.hidden = e.target.checked; });
      }
      if (e.target.name === 'dateFrom' && form.elements.repeat.value === 'once' &&
          (!form.elements.dateTo.value || form.elements.dateTo.value < e.target.value)) {
        form.elements.dateTo.value = e.target.value;
      }
      refresh();
    });
    form.addEventListener('input', function (e) { if (e.target.name === 'start' || e.target.name === 'end') refresh(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });

    modal.el.querySelector('[data-save-block]').addEventListener('click', function () {
      const v = values();
      const err = problem(v);
      if (err) { refresh(); UI().toast(err, { type: 'warn' }); return; }
      if (editing) {
        const upd = M.Block(Object.assign({}, b, v, { id: b.id, createdAt: b.createdAt, skip: b.skip || [] }));
        S().repo('blocks').update(b.id, upd);
        afterSave(modal, 'Niedostępność zapisana', F.blockTitle(upd) + ' · ' + F.blockLabel(upd));
      } else {
        const nb = S().repo('blocks').add(M.Block(v));
        afterSave(modal, 'Dodano niedostępność', F.blockTitle(nb) + ' · ' + F.blockLabel(nb));
      }
    });
    const del = modal.el.querySelector('[data-del-block]');
    if (del) del.addEventListener('click', function () { F.deleteBlock(b.id, draft.date, modal); });

    refresh();
    return modal;
  };

  /** Usuwanie: przy powtarzaniu co tydzień — „tylko ten dzień” albo całość */
  F.deleteBlock = function (id, date, modal) {
    const b = S().repo('blocks').byId(id);
    if (!b) return;
    const oneDay = b.repeat === 'weekly' && date && C().blockOccurs(b, date);
    const done = function (msg) {
      if (modal) modal.close();
      UI().toast(msg, { type: 'ok', desc: F.blockTitle(b) });
      window.TF.Router.refresh();
    };
    if (oneDay) {
      UI().choice({
        title: 'Usunąć niedostępność?', subtitle: F.blockTitle(b),
        options: [
          { value: 'day', label: 'Tylko ' + U.fmtDate(date, 'dow'), desc: 'W pozostałe tygodnie zostaje.' },
          { value: 'all', label: 'Całą niedostępność', desc: F.blockLabel(b) }
        ],
        confirmLabel: 'Usuń', danger: true
      }).then(function (v) {
        if (v === 'day') {
          S().repo('blocks').update(id, { skip: (b.skip || []).concat([date]) });
          done('Usunięto niedostępność w tym dniu');
        } else if (v === 'all') {
          S().repo('blocks').remove(id);
          done('Niedostępność usunięta');
        }
      });
      return;
    }
    UI().confirm({ title: 'Usunąć niedostępność?', text: F.blockTitle(b) + '\n' + F.blockLabel(b) }).then(function (ok) {
      if (!ok) return;
      S().repo('blocks').remove(id);
      done('Niedostępność usunięta');
    });
  };

  /* ============================================================
     ODWOŁANIE DNIA / OKRESU — święta, ferie, dzień wolny (przyczyny niezależne)
     draft: { from, to, reason }
     ============================================================ */
  /* ============================================================
     📤 EKSPORT DO KALENDARZA (Google / telefon / Outlook):
     plik .ics z zakresu albo „➕ Google” przy pojedynczych zajęciach
     draft: { range: future|thisWeek|nextWeek|day|custom, date }
     ============================================================ */
  F.exportCalendar = function (draft) {
    draft = draft || {};
    const IC = window.TF.ICal;
    const saved = S().settings().icalExport || {};
    const o = { names: ['full', 'first', 'none'].indexOf(saved.names) !== -1 ? saved.names : 'full' };
    let kind = draft.range || (draft.date ? 'day' : 'nextWeek');
    const RANGES = [['future', 'Wszystkie przyszłe'], ['thisWeek', 'Ten tydzień'], ['nextWeek', 'Następny tydzień'], ['day', 'Wybrany dzień'], ['custom', 'Od – do']];
    const NAMES = [['full', 'Imię i nazwisko'], ['first', 'Tylko imię'], ['none', 'Bez danych ucznia']];
    const ALARMS = [[0, 'bez przypomnienia'], [10, '10 min przed'], [30, '30 min przed'], [60, '1 godz. przed'], [1440, '1 dzień przed']];
    const alarm0 = saved.alarm === undefined ? 30 : Number(saved.alarm) || 0;
    const seg = (id, list, val) => '<div class="segmented" id="' + id + '" style="flex-wrap:wrap">' + list.map((x) =>
      '<button type="button" data-v="' + x[0] + '"' + (String(x[0]) === String(val) ? ' class="is-active"' : '') + '>' + U.esc(x[1]) + '</button>').join('') + '</div>';
    const d0 = draft.date || U.today();
    const body =
      '<form id="icForm">' +
        '<div class="field"><label>Które zajęcia?</label>' + seg('icRange', RANGES, kind) + '</div>' +
        '<div class="row gap-2 mt-3" id="icDates" style="flex-wrap:wrap;align-items:center">' +
          '<input class="input" type="date" name="from" value="' + d0 + '" style="width:auto">' +
          '<span class="dim" id="icSep">–</span><input class="input" type="date" name="to" value="' + U.addDays(d0, 6) + '" style="width:auto">' +
        '</div>' +
        '<div class="field mt-4"><label>Co widać w tytule wydarzenia?</label>' + seg('icNames', NAMES, o.names) +
          '<span class="hint">Kalendarz Google to usługa zewnętrzna — jeśli udostępniasz go innym osobom, wybierz „Bez danych ucznia”.</span></div>' +
        '<div class="row gap-3 mt-3" style="flex-wrap:wrap;align-items:center">' +
          '<label class="switch"><input type="checkbox" name="details"' + (saved.details !== false ? ' checked' : '') + '>' +
            '<span class="switch__track"></span><span>Szczegóły: temat, link do lekcji online, adres</span></label>' +
          '<select class="select select--sm" name="alarm" style="width:auto">' + ALARMS.map((a) =>
            '<option value="' + a[0] + '"' + (a[0] === alarm0 ? ' selected' : '') + '>🔔 ' + a[1] + '</option>').join('') + '</select>' +
        '</div>' +
        '<div id="icList" class="mt-4"></div>' +
        '<details class="mt-3"><summary class="small"><b>Jak dodać plik do Kalendarza Google?</b></summary>' +
          '<ol class="small mt-2" style="padding-left:18px;line-height:1.6">' +
            '<li>Kliknij <b>„Pobierz plik .ics”</b>.</li>' +
            '<li>Na komputerze otwórz <a href="' + IC.GOOGLE_IMPORT + '" target="_blank" rel="noopener">Kalendarz Google → Ustawienia → Importuj i eksportuj</a>.</li>' +
            '<li>„Wybierz plik z komputera” → wskaż pobrany plik → wybierz kalendarz (np. osobny „Korepetycje”) → <b>Importuj</b>.</li>' +
            '<li>Na telefonie najprościej użyć przycisków <b>➕ Google</b> przy zajęciach — otwierają Kalendarz Google z gotowym wydarzeniem.</li>' +
          '</ol>' +
          '<p class="tiny dim">Ponowny import nie dubluje zajęć — każde ma stały identyfikator, więc kalendarz zaktualizuje np. przełożoną godzinę. ' +
          'Zajęć odwołanych już po imporcie kalendarz sam nie usunie — usuń je tam ręcznie. Plik .ics otworzysz też w Kalendarzu Apple i w Outlooku.</p>' +
        '</details>' +
      '</form>';
    const modal = UI().modal({
      key: 'export-calendar',
      title: '📤 Eksport do kalendarza Google',
      subtitle: 'Plik .ics z wybranymi zajęciami albo „➕ Google” przy pojedynczych zajęciach',
      size: 'wide',
      body: body,
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Zamknij</button>' +
        '<button class="btn btn--brand" data-ic-go>⬇️ Pobierz plik .ics</button>',
      noAutofocus: true
    });
    const form = modal.el.querySelector('#icForm');
    const listEl = modal.el.querySelector('#icList');
    const datesEl = modal.el.querySelector('#icDates');
    const goBtn = modal.el.querySelector('[data-ic-go]');

    const opts = () => ({ names: o.names, details: form.elements.details.checked, alarm: Number(form.elements.alarm.value) || 0 });
    const range = () => IC.range(kind, form.elements.from.value, form.elements.to.value);
    function save() { S().setSetting({ icalExport: opts() }); }
    function render() {
      datesEl.hidden = kind !== 'day' && kind !== 'custom';
      form.elements.to.hidden = kind !== 'custom';
      modal.el.querySelector('#icSep').hidden = kind !== 'custom';
      const r = range(), x = opts(), ls = IC.lessons(r);
      const show = kind === 'day' ? 60 : 12;
      listEl.innerHTML =
        '<div class="insight insight--' + (ls.length ? 'info' : 'warn') + '"><span class="insight__ico">📅</span><div class="insight__body">' +
          '<strong>' + (ls.length ? U.lessonsLabel(ls.length) : 'Brak zajęć') + '</strong> · ' + U.esc(IC.rangeLabel(r)) +
          (ls.length ? '' : '<p>W tym zakresie nie ma zaplanowanych zajęć.</p>') + '</div></div>' +
        (ls.length ? '<div class="mt-2">' + ls.slice(0, show).map((l) =>
          '<div class="row gap-2 small" style="padding:5px 0;border-bottom:1px solid var(--border);align-items:center">' +
            '<span class="dim" style="min-width:150px">' + U.esc(U.fmtDate(l.date, 'dow')) + ', ' + U.esc(U.fmtTime(l.start)) + '</span>' +
            '<span class="grow">' + U.esc(IC.title(l, x)) + '</span>' +
            '<a class="btn btn--xs" target="_blank" rel="noopener" href="' + U.esc(IC.googleUrl(l, x)) + '" title="Otwórz Kalendarz Google z tym wydarzeniem">➕ Google</a>' +
          '</div>').join('') +
          (ls.length > show ? '<div class="tiny dim mt-1">… i ' + U.lessonsLabel(ls.length - show) + ' więcej — wszystkie są w pliku .ics</div>' : '') + '</div>' : '');
      goBtn.disabled = !ls.length;
      goBtn.textContent = ls.length ? '⬇️ Pobierz plik .ics (' + U.lessonsLabel(ls.length) + ')' : '⬇️ Pobierz plik .ics';
    }
    function segClick(id, fn) {
      const el = modal.el.querySelector('#' + id);
      el.addEventListener('click', function (e) {
        const b = e.target.closest('[data-v]');
        if (!b) return;
        Array.prototype.forEach.call(el.children, (x) => x.classList.toggle('is-active', x === b));
        fn(b.getAttribute('data-v'));
        render();
      });
    }
    segClick('icRange', (v) => { kind = v; });
    segClick('icNames', (v) => { o.names = v; save(); });
    form.addEventListener('change', function (e) {
      if (e.target.name === 'from' && form.elements.to.value < e.target.value) form.elements.to.value = U.addDays(e.target.value, 6);
      if (e.target.name === 'details' || e.target.name === 'alarm') save();
      render();
    });
    goBtn.addEventListener('click', function () {
      const r = range(), ls = IC.lessons(r);
      if (!ls.length) return;
      IC.download(ls, r, opts());
      UI().toast('Pobrano plik kalendarza', {
        type: 'ok', duration: 9000,
        desc: IC.fileName(r) + ' · ' + U.lessonsLabel(ls.length) + '. Zaimportuj go w Kalendarzu Google: Ustawienia → Importuj i eksportuj.',
        actionLabel: 'Otwórz import',
        onAction: function () { window.open(IC.GOOGLE_IMPORT, '_blank', 'noopener'); }
      });
    });
    render();
    return modal;
  };

  const PERIOD_REASONS = ['Święto', 'Ferie', 'Wakacje', 'Dzień wolny w szkole', 'Choroba', 'Wyjazd'];
  F.cancelPeriod = function (draft) {
    draft = draft || {};
    const from0 = draft.from || U.today();
    const to0 = draft.to && draft.to >= from0 ? draft.to : from0;
    const body =
      '<form id="perForm" class="form-grid">' +
        field('Od dnia', '<input class="input" type="date" name="from" value="' + from0 + '" required>') +
        field('Do dnia', '<input class="input" type="date" name="to" value="' + to0 + '" required>') +
        '<div class="field span2"><label>Powód</label>' +
          '<div class="chips mb-2" id="perReasons">' + PERIOD_REASONS.map((r) =>
            '<button type="button" class="chip" data-reason="' + U.esc(r) + '">' + U.esc(r) + '</button>').join('') + '</div>' +
          '<input class="input" name="reason" maxlength="80" placeholder="np. Boże Narodzenie" value="' + U.esc(draft.reason || '') + '"></div>' +
        '<div class="field span2"><label class="switch"><input type="checkbox" name="asBlock" checked>' +
          '<span class="switch__track"></span><span>Zaznacz te dni jako niedostępne (⛔ w kalendarzu, bez wolnych terminów)</span></label></div>' +
        '<div class="span2" id="perList"></div>' +
      '</form>';
    const modal = UI().modal({
      key: 'cancel-period',
      title: 'Odwołaj zajęcia w dniu / okresie',
      subtitle: 'Np. święta, ferie, dzień wolny — z przyczyn niezależnych od Ciebie, bez opłaty',
      size: 'wide',
      body: body,
      footer: '<div class="grow"></div><button class="btn" data-modal-close>Anuluj</button>' +
        '<button class="btn btn--danger" data-per-go>Odwołaj zajęcia</button>',
      noAutofocus: true
    });
    const form = modal.el.querySelector('#perForm');
    const listEl = modal.el.querySelector('#perList');
    const goBtn = modal.el.querySelector('[data-per-go]');
    const off = {};   // lekcje odznaczone przez użytkownika (odbędą się)

    function range() {
      const f = form.elements.from.value;
      let t = form.elements.to.value || f;
      if (t < f) t = f;
      return [f, t];
    }
    function periodText() {
      const r = range();
      return r[0] === r[1] ? U.fmtDate(r[0], 'dow') : U.fmtDate(r[0], 'medium') + ' – ' + U.fmtDate(r[1], 'medium');
    }
    function selected() {
      return Array.prototype.slice.call(listEl.querySelectorAll('.per-list input:checked')).map((b) => b.value);
    }
    function updateSum() {
      const ids = selected();
      const ls = ids.map((id) => S().repo('lessons').byId(id)).filter(Boolean);
      const asBlock = form.elements.asBlock.checked;
      const sumEl = listEl.querySelector('#perSum');
      if (sumEl) {
        const value = U.sum(ls, (x) => Number(x.price) || 0);
        const studs = U.uniq(ls.map((x) => x.studentId)).length;
        const paid = ls.filter((x) => x.paymentStatus === 'paid' || x.paymentStatus === 'package' || x.paymentId || x.packageId).length;
        sumEl.innerHTML = ls.length
          ? 'Odwołamy <b>' + lessonsAccus(ls.length) + '</b> · ' + U.studentsLabel(studs) + (value ? ' · −' + U.money(value) + ' w prognozie' : '') +
            ' · bez opłaty' +
            (paid ? '<br><span style="color:var(--warn-500)">' + paid + ' ' + U.plural(paid, 'lekcja jest opłacona', 'lekcje są opłacone', 'lekcji jest opłaconych') +
              ' z góry — rozlicz ' + U.plural(paid, 'ją', 'je', 'je') + ' z uczniem (zwrot albo przeniesienie).</span>' : '')
          : '<span class="dim">Nic nie zaznaczono — zajęcia się odbędą.</span>';
      }
      goBtn.textContent = ls.length ? 'Odwołaj zajęcia (' + ls.length + ')' : (asBlock ? 'Zaznacz dni jako niedostępne' : 'Odwołaj zajęcia');
      goBtn.disabled = !ls.length && !asBlock;
    }
    function render() {
      const r = range();
      if (!r[0]) { listEl.innerHTML = ''; goBtn.disabled = true; return; }
      if (U.diffDays(r[0], r[1]) > 366) {
        listEl.innerHTML = '<div class="insight insight--warn"><span class="insight__ico">!</span><div class="insight__body">Wybierz okres krótszy niż rok.</div></div>';
        goBtn.disabled = true;
        return;
      }
      const all = S().lessonsBetween(r[0], r[1]);
      const ls = all.filter((x) => x.status === 'planned');
      const other = all.length - ls.length;
      if (!ls.length) {
        listEl.innerHTML = '<div class="insight insight--info"><span class="insight__ico">i</span><div class="insight__body">' +
          '<strong>' + U.esc(U.cap(periodText())) + ': brak zaplanowanych zajęć</strong>' +
          '<p>' + (other ? 'Pozostałe ' + U.lessonsLabel(other) + ' są już odbyte albo odwołane. ' : '') +
          'Możesz tylko zaznaczyć te dni jako niedostępne.</p></div></div>';
        updateSum();
        return;
      }
      const byDay = U.groupBy(ls, (x) => x.date);
      listEl.innerHTML =
        '<div class="row wrap gap-2 mb-2"><span class="small"><b>Zajęcia w tym okresie</b> — odznacz te, które się odbędą</span>' +
          '<div class="grow"></div><button type="button" class="btn btn--xs" data-per-all>Zaznacz wszystkie</button></div>' +
        '<div class="sp-list per-list">' + Object.keys(byDay).sort().map((d) =>
          '<div class="per-day">' + U.esc(U.cap(U.fmtDate(d, 'dow'))) + '</div>' +
          byDay[d].map((x) => {
            const tag = lessonTag(x);
            return '<label class="check sp-row"><input type="checkbox" value="' + x.id + '"' + (off[x.id] ? '' : ' checked') + '>' +
              '<span class="check__box">' + icon('check', 12) + '</span>' +
              '<span class="sp-row__time">' + U.esc(U.fmtTime(x.start)) + '</span>' +
              '<span class="sp-row__date">' + U.esc(S().studentName(x.studentId)) + (S().ops.isRecurring(x) ? ' <i class="rec-ico" title="Lekcja cykliczna">🔁</i>' : '') + '</span>' +
              (tag ? '<span class="sp-row__tag">' + tag + '</span>' : '') +
              '<span class="sp-row__time">' + U.money(x.price) + '</span></label>';
          }).join('')).join('') + '</div>' +
        '<div class="sp-sum small" id="perSum"></div>' +
        (other ? '<p class="tiny dim mt-2">Odbyte i już odwołane zajęcia z tego okresu (' + other + ') zostają bez zmian.</p>' : '');
      updateSum();
    }

    form.addEventListener('change', function (e) {
      if (e.target.name === 'from' && form.elements.to.value < e.target.value) form.elements.to.value = e.target.value;
      if (e.target.name === 'to' && e.target.value < form.elements.from.value) form.elements.from.value = e.target.value;
      if (e.target.name === 'from' || e.target.name === 'to') { render(); return; }
      if (e.target.closest && e.target.closest('.per-list')) {
        if (e.target.checked) delete off[e.target.value]; else off[e.target.value] = true;
      }
      updateSum();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    modal.el.querySelector('#perReasons').addEventListener('click', function (e) {
      const b = e.target.closest('[data-reason]');
      if (!b) return;
      form.elements.reason.value = b.getAttribute('data-reason');
      Array.prototype.forEach.call(this.children, (x) => x.classList.toggle('is-active', x === b));
    });
    listEl.addEventListener('click', function (e) {
      if (!e.target.closest('[data-per-all]')) return;
      Object.keys(off).forEach((k) => { delete off[k]; });
      listEl.querySelectorAll('.per-list input').forEach((b) => { b.checked = true; });
      updateSum();
    });

    goBtn.addEventListener('click', function () {
      const r = range();
      if (!r[0]) return;
      const ids = selected();
      const reason = (form.elements.reason.value || '').trim();
      const asBlock = form.elements.asBlock.checked;
      if (!ids.length && !asBlock) return;
      const res = ids.length
        ? S().ops.cancelLessons(ids, 'cancelled_other', { charge: false, reason: reason || 'przyczyna niezależna' })
        : { cancelled: 0, before: [] };
      let blk = null;
      if (asBlock) {
        blk = S().repo('blocks').add(M.Block({
          kind: 'rest', title: reason || 'Odwołane zajęcia', repeat: 'once',
          dateFrom: r[0], dateTo: r[1], allDay: true, note: 'Odwołanie zajęć w okresie'
        }));
      }
      const label = periodText();
      modal.close();
      UI().toast(res.cancelled ? 'Odwołano ' + lessonsAccus(res.cancelled) : 'Dni zaznaczone jako niedostępne', {
        type: 'ok',
        desc: U.cap(label) + (reason ? ' · ' + reason : '') + (blk && res.cancelled ? ' · ⛔ dni niedostępne' : ''),
        actionLabel: 'Cofnij',
        onAction: function () {
          S().ops.restoreLessons(res.before);
          if (blk) S().repo('blocks').remove(blk.id);
          UI().toast('Cofnięto odwołanie', { type: 'ok', desc: U.cap(label) });
          window.TF.Router.refresh();
        }
      });
      window.TF.Router.refresh();
    });

    render();
    return modal;
  };

/* ============================================================
     📩 PROPOZYCJA TERMINU OD RODZICA (rezerwacja przez link, core/booking.js)
     ============================================================ */
  function contactLinks(c) {
    const v = String(c || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return '<a class="btn btn--sm" href="mailto:' + U.esc(v) + '">' + icon('mail', 14) + ' Napisz e-mail</a>';
    const tel = v.replace(/[^\d+]/g, '');
    if (tel.length >= 9 && tel.length <= 15) {
      return '<a class="btn btn--sm" href="tel:' + U.esc(tel) + '">' + icon('phone', 14) + ' Zadzwoń</a>' +
        '<a class="btn btn--sm" href="sms:' + U.esc(tel) + '">💬 SMS</a>';
    }
    return '';
  }

  F.bookingRequest = function (id) {
    const B = window.TF.Booking;
    const x = B && B.request(id);
    if (!x) { UI().toast('Tej propozycji już nie ma', { type: 'warn' }); return null; }
    const match = B.matchStudent(x);
    const end = U.toTime(x.startMin + x.duration);
    const when = U.fmtDate(x.date, 'dow') + ', ' + U.fmtTime(x.start) + '–' + U.fmtTime(end);
    const clash = S().ops.findConflicts({ date: x.date, start: x.start, duration: x.duration });
    const blocked = C().blocksOverlapping({ date: x.date, start: x.start, duration: x.duration });
    const pending = x.status === 'pending';
    const stLabel = { pending: 'czeka na decyzję', accepted: 'przyjęta', rejected: 'odrzucona', cancelled: 'anulowana' }[x.status] || x.status;
    const body =
      '<div class="col gap-3">' +
        '<div class="insight insight--' + (pending ? 'brand' : 'info') + '"><span class="insight__ico">📩</span><div class="insight__body">' +
          '<strong>' + U.esc(when) + (x.weekly ? ' · 🔁 co tydzień o tej porze' : ' · jednorazowo') + '</strong>' +
          '<p>Lekcja ' + x.duration + ' min · status: ' + stLabel + '</p></div></div>' +
        '<div class="dl">' +
          '<dt>Uczeń</dt><dd><b>' + U.esc(x.name) + '</b>' + (x.level ? ' · ' + U.esc(x.level) : '') + '</dd>' +
          '<dt>Kontakt</dt><dd>' + U.esc(x.contact) + '</dd>' +
          (x.note ? '<dt>Wiadomość</dt><dd style="white-space:pre-line">' + U.esc(x.note) + '</dd>' : '') +
          '<dt>Wysłano</dt><dd>' + (x.createdAt ? U.esc(U.fmtDate(String(x.createdAt).slice(0, 10), 'medium')) : '—') + '</dd>' +
        '</div>' +
        '<div class="row gap-2 wrap">' + contactLinks(x.contact) + '</div>' +
        (clash.length ? '<div class="insight insight--bad"><span class="insight__ico">!</span><div class="insight__body"><strong>Ta godzina jest już zajęta</strong><p>' +
          clash.map((l) => U.fmtTime(l.start) + ' · ' + U.esc(S().studentName(l.studentId))).join('<br>') + '</p></div></div>' : '') +
        (blocked.length ? '<div class="insight insight--warn"><span class="insight__ico">⛔</span><div class="insight__body">W tym czasie masz niedostępność: ' +
          U.esc(F.blockTitle(blocked[0].block)) + '</div></div>' : '') +
        (pending ? '<div class="field"><label>Uczeń w Korepetycjach</label><select class="select" id="bkStudent">' +
          '<option value="__new">➕ Nowy uczeń: ' + U.esc(x.name) + '</option>' +
          studentOptions(match ? match.id : '', {}) + '</select>' +
          '<span class="hint">' + (match ? 'Znaleźliśmy ucznia o tym imieniu i nazwisku.' : 'Dodamy nowego ucznia z danymi z prośby (możesz je potem poprawić).') + '</span></div>' : '') +
      '</div>';
    const modal = UI().modal({
      key: 'booking-' + x.id,
      title: pending ? 'Propozycja terminu od rodzica' : 'Prośba o termin',
      subtitle: x.name + ' · ' + when,
      body: body,
      footer: (pending
        ? '<button class="btn btn--danger-soft" data-bk-reject>Odrzuć</button><div class="grow"></div>' +
          '<button class="btn" data-modal-close>Później</button>' +
          '<button class="btn btn--brand" data-bk-accept>✅ Akceptuj i dodaj zajęcia</button>'
        : '<button class="btn btn--danger-soft" data-bk-delete>' + icon('trash', 15) + ' Usuń z listy</button><div class="grow"></div><button class="btn" data-modal-close>Zamknij</button>'),
      footerSplit: true
    });
    const sel = modal.el.querySelector('#bkStudent');
    if (sel && match) sel.value = match.id;

    const acc = modal.el.querySelector('[data-bk-accept]');
    if (acc) acc.addEventListener('click', function () {
      let sid = sel.value, created = null;
      if (sid === '__new') { created = S().ops.addStudent(B.studentDraft(x)); sid = created.id; }
      modal.close();
      F.lesson({
        studentId: sid, date: x.date, start: x.start, duration: x.duration,
        mode: (S().student(sid) || {}).mode,
        note: 'Z rezerwacji przez link' + (x.note ? ': ' + x.note : ''),
        repeatPreset: x.weekly ? 'weekly' : undefined,
        onSaved: function (lessonId) {
          B.setStatus(x.id, 'accepted', lessonId).then(function () {
            UI().toast('Propozycja przyjęta', { type: 'ok', desc: x.name + ' · ' + when });
            window.TF.Router.refresh();
          }, function () { UI().toast('Nie udało się oznaczyć propozycji', { type: 'warn', desc: 'Zajęcia są dodane — oznacz propozycję ponownie później.' }); });
        },
        onCancel: function () {
          // nowy uczeń bez żadnych zajęć — nie zostawiamy „sierot”
          if (created && !S().lessonsOf(created.id).length) S().repo('students').remove(created.id);
          UI().toast('Propozycja czeka dalej', { type: 'info', desc: 'Nie dodano zajęć.' });
        }
      });
    });
    const rej = modal.el.querySelector('[data-bk-reject]');
    if (rej) rej.addEventListener('click', function () {
      UI().confirm({ title: 'Odrzucić propozycję?', text: x.name + ' — ' + when + '\nTermin znów będzie wolny na stronie rezerwacji. Daj znać rodzicowi (telefon / e-mail).',
        confirmLabel: 'Odrzuć' }).then(function (ok) {
        if (!ok) return;
        B.setStatus(x.id, 'rejected').then(function () {
          modal.close();
          UI().toast('Propozycja odrzucona', { type: 'ok', desc: x.name });
          window.TF.Router.refresh();
        }, function (e) { UI().toast('Nie udało się', { type: 'bad', desc: (e && e.message) || '' }); });
      });
    });
    const del = modal.el.querySelector('[data-bk-delete]');
    if (del) del.addEventListener('click', function () {
      B.remove(x.id).then(function () { modal.close(); UI().toast('Usunięto z listy', { type: 'ok' }); window.TF.Router.refresh(); },
        function (e) { UI().toast('Nie udało się', { type: 'bad', desc: (e && e.message) || '' }); });
    });
    return modal;
  };

  F.quickAdd = function (anchorEl) {
    const items = [
      { label: 'Dodaj lekcję', icon: 'calendar', onClick: function () { F.lesson({}); } },
      { label: 'Dodaj niedostępność', icon: 'clock', onClick: function () { F.block({}); } },
      { label: 'Dodaj ucznia', icon: 'users', onClick: function () { F.student(); } },
      { label: 'Dodaj płatność', icon: 'wallet', onClick: function () { F.payment(); } },
      { sep: true },
      { label: 'Dodaj zadanie', icon: 'check', onClick: function () { F.task(); } },
      { label: 'Dodaj notatkę', icon: 'note', onClick: function () { F.note(); } },
      { label: 'Dodaj materiał', icon: 'book', onClick: function () { F.material(); } },
      { sep: true },
      { label: 'Dodaj wydatek', icon: 'receipt', onClick: function () { F.expense(); } },
      { label: 'Sprzedaj pakiet', icon: 'card', onClick: function () { F.package(); } }
    ];
    if (anchorEl) return UI().menu(anchorEl, items);

    const body = '<div class="grid grid-2 gap-3">' + items.filter((i) => !i.sep).map((it, i) =>
      '<button class="btn btn--block" data-qa="' + i + '" style="height:64px;justify-content:flex-start;gap:12px">' +
      '<span class="kpi__icon">' + icon(it.icon, 16) + '</span>' + U.esc(it.label) + '</button>').join('') + '</div>';
    const modal = UI().modal({ title: 'Co chcesz dodać?', size: 'narrow', body: body, noAutofocus: true });
    const real = items.filter((i) => !i.sep);
    modal.el.addEventListener('click', function (e) {
      const b = e.target.closest('[data-qa]');
      if (!b) return;
      modal.close();
      real[+b.getAttribute('data-qa')].onClick();
    });
    return modal;
  };

  F.read = read;
  F.studentOptions = studentOptions;
  window.TF.Forms = F;
})();
