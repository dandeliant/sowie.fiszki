/* =========================================================================
   E8 English — question components
   One reusable renderer + controller per question type.
   render(question)  -> HTML
   new Controller(root, question) -> {response, isReady, lock(result), reveal}
   ========================================================================= */
(function (global) {
  'use strict';
  const U = global.E8.ui, E = global.E8.engine;
  const esc = U.esc;
  const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];

  /* deterministyczne tasowanie — ta sama kolejność przy powrocie do pytania */
  function seededShuffle(arr, seedStr) {
    let h = 0;
    for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) >>> 0;
    const rnd = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
    return arr.map((v, i) => ({ v, i, k: rnd() })).sort((a, b) => a.k - b.k);
  }

  function promptHTML(q) {
    const raw = esc(q.prompt || '');
    return raw.replace(/_{2,}/g, '<span class="gap" data-gap>?</span>');
  }
  function contextHTML(q) {
    if (!q.context) return '';
    return `<div class="q-context">${esc(q.context).replace(/^([A-Z][A-Za-z ]{0,18}):/gm, '<b>$1:</b>')}</div>`;
  }

  /** Tekst do czytania: {1} w tekście to miejsce na zdanie — pokazujemy „(1) ______”. */
  function passageHTML(text) {
    return esc(text || '').replace(/\{(\d+)\}/g, '<b style="white-space:nowrap">($1) ______</b>');
  }
  /** Luki z całymi zdaniami: lista zdań A–D nad zadaniem, w lukach same litery (jak w arkuszu). */
  function sentenceBank(q) {
    const g = q.gaps || [];
    if (!g.length || !g.every((x) => Array.isArray(x.options))) return null;
    const first = g[0].options;
    if (!first.some((o) => o.length > 24) || !g.every((x) => x.options.join('|') === first.join('|'))) return null;
    return first;
  }

  /* ------------------------------- render ------------------------------- */
  function render(q, opts) {
    const o = opts || {};
    let body = '';
    switch (q.type) {
      case 'single': case 'gap-select': case 'dialogue':
        body = optionsHTML(q.options, 'radio'); break;
      case 'truefalse':
        body = optionsHTML(['Prawda (poprawne)', 'Fałsz (błędne)'], 'radio'); break;
      case 'multi':
        body = optionsHTML(q.options, 'check'); break;
      case 'gap-open':
        body = `<label class="field"><span class="sr-only">Twoja odpowiedź</span>
          <input class="input-line" data-input type="text" autocomplete="off" autocapitalize="off" spellcheck="false"
            placeholder="Wpisz brakujące słowo…" aria-label="Twoja odpowiedź"></label>
          <p class="tiny muted" style="margin-top:8px">Wpisz tylko brakujący fragment.</p>`; break;
      case 'transform':
        body = `<div class="q-context" style="border-left-color:var(--mint-500)">${esc(q.prompt)}</div>
          <div class="field"><label>Uzupełnij drugie zdanie:</label>
          <div class="row" style="align-items:center;gap:6px;flex-wrap:wrap;font-size:1.06rem;font-weight:650">
            ${leadHTML(q.lead)}
          </div></div>`; break;
      case 'order': {
        const tokens = seededShuffle(q.tokens || [], q.id);
        body = `<div class="stack sm">
          <div class="token-line" data-line aria-label="Twoje zdanie"></div>
          <div class="token-pool" data-pool>
            ${tokens.map((t) => `<button type="button" class="token" data-token="${esc(t.v)}">${esc(t.v)}</button>`).join('')}
          </div>
          <p class="tiny muted">Kliknij wyrazy, aby ułożyć zdanie. Kliknij wyraz w zdaniu, aby go cofnąć.</p></div>`;
        break;
      }
      case 'match': {
        if (q.answerMap) {                       // dobieranie z powtarzalnymi opcjami (A/B/C)
          body = `<div class="match-grid">
            <div class="stack sm">${q.lefts.map((l, i) => `<button type="button" class="match-item" data-left="${i}">${esc(l)}</button>`).join('')}</div>
            <div class="stack sm">${q.rightOptions.map((r2, i) => `<button type="button" class="match-item" data-right="${i}">${esc(r2)}</button>`).join('')}</div>
          </div><p class="tiny muted" style="margin-top:10px">Kliknij zdanie z lewej, a potem właściwą osobę/tekst z prawej. Ta sama odpowiedź może pojawić się więcej niż raz.</p>`;
          break;
        }
        // dystraktory: w arkuszu egzaminacyjnym jedna opcja jest zawsze zbędna
        const extras = (q.extraOptions || []).map((text, i) => ({ text, orig: -1 - i }));
        const right = seededShuffle(q.pairs.map((p, i) => ({ text: p.r, orig: i })).concat(extras), q.id + 'r');
        body = `<div class="match-grid">
          <div class="stack sm">${q.pairs.map((p, i) => `<button type="button" class="match-item" data-left="${i}">${esc(p.l)}</button>`).join('')}</div>
          <div class="stack sm">${right.map((r) => `<button type="button" class="match-item" data-right="${r.v.orig}">${esc(r.v.text)}</button>`).join('')}</div>
        </div><p class="tiny muted" style="margin-top:10px">Kliknij element z lewej, a potem pasujący z prawej.${extras.length ? ' Uwaga: ' + (extras.length === 1 ? 'jedna opcja jest zbędna' : extras.length + ' opcje są zbędne') + '.' : ''}</p>`;
        break;
      }
      case 'cloze': {
        // tekst z ponumerowanymi lukami — jak zadania „uzupełnij luki” w arkuszu
        const bank = sentenceBank(q);
        const html = esc(q.text || '').replace(/\{(\d+)\}/g, (m2, num) => {
          const i = +num - 1;
          const g = (q.gaps || [])[i];
          if (!g) return m2;
          if (g.options) {
            return `<select class="input-line" data-gap-idx="${i}" style="display:inline-block;width:auto;min-width:${bank ? 88 : 120}px;max-width:100%;padding:5px 10px;margin:2px 3px" aria-label="Luka ${num}">
              <option value="">— ${num} —</option>
              ${g.options.map((op, oi) => `<option value="${oi}">${bank ? KEYS[oi] : esc(op)}</option>`).join('')}</select>`;
          }
          return `<input class="input-line" data-gap-idx="${i}" type="text" autocomplete="off" spellcheck="false"
            style="display:inline-block;width:auto;max-width:170px;padding:5px 10px;margin:2px 3px" placeholder="${num}${g.hintWord ? ' (' + esc(g.hintWord) + ')' : ''}" aria-label="Luka ${num}">`;
        });
        body = `${bank ? `<ul class="stack sm" style="margin-bottom:12px">${bank.map((op, oi) => `<li class="row" style="gap:10px;align-items:flex-start">
            <b style="color:var(--brand-600)">${KEYS[oi]}.</b><span>${esc(op)}</span></li>`).join('')}</ul>` : ''}
          <div class="q-context" style="border-left-color:var(--mint-500);line-height:2.2">${html}</div>
          <p class="tiny muted">Każda luka jest punktowana osobno.</p>`;
        break;
      }
      default:
        body = `<p class="muted">Nieobsługiwany typ zadania: ${esc(q.type)}</p>`;
    }
    const showPrompt = q.type !== 'transform';
    return `<div class="q-body" data-qtype="${esc(q.type)}" data-qid="${esc(q.id)}">
      <p class="q-instruction">${esc(q.instruction)}</p>
      ${o.hidePassage ? '' : contextHTML(q)}
      ${showPrompt && q.prompt ? `<p class="q-prompt">${promptHTML(q)}</p>` : ''}
      ${body}
    </div>`;
  }

  function leadHTML(lead) {
    const parts = String(lead || '___').split(/_{2,}/);
    return parts.map((p, i) => (i === 0 ? '' : `<input class="input-line" data-input style="max-width:230px;display:inline-block" type="text" autocomplete="off" spellcheck="false" aria-label="Uzupełnij lukę">`) + esc(p)).join(' ');
  }

  function optionsHTML(options, mode) {
    return `<div class="opt-list" role="${mode === 'check' ? 'group' : 'radiogroup'}">
      ${(options || []).map((op, i) => `<button type="button" class="opt" data-opt="${i}" role="${mode === 'check' ? 'checkbox' : 'radio'}" aria-checked="false">
        <span class="key">${mode === 'check' ? '☐' : KEYS[i]}</span><span>${esc(op)}</span></button>`).join('')}</div>`;
  }

  /* ----------------------------- controller ----------------------------- */
  function Controller(root, q, onChange) {
    this.root = root; this.q = q; this.onChange = onChange || function () { };
    this.response = null; this.locked = false;
    this.matchPick = null; this.matchMap = {};
    this.order = [];
    this._bind();
  }
  Controller.prototype._bind = function () {
    const self = this, q = this.q, root = this.root;
    const multi = q.type === 'multi';

    U.$$('[data-opt]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        if (self.locked) return;
        const i = +btn.getAttribute('data-opt');
        if (multi) {
          const cur = new Set(self.response || []);
          if (cur.has(i)) cur.delete(i); else cur.add(i);
          self.response = Array.from(cur).sort();
          U.$$('[data-opt]', root).forEach((b) => {
            const on = self.response.indexOf(+b.getAttribute('data-opt')) >= 0;
            b.classList.toggle('selected', on);
            b.setAttribute('aria-checked', on ? 'true' : 'false');
            b.querySelector('.key').textContent = on ? '☑' : '☐';
          });
        } else {
          self.response = q.type === 'truefalse' ? (i === 0) : i;
          U.$$('[data-opt]', root).forEach((b) => {
            const on = b === btn;
            b.classList.toggle('selected', on);
            b.setAttribute('aria-checked', on ? 'true' : 'false');
          });
          const gap = U.$('[data-gap]', root);
          if (gap && q.options && q.options[i]) gap.textContent = q.options[i];
        }
        self.onChange(self.isReady());
      });
    });

    U.$$('[data-input]', root).forEach((inp) => {
      inp.addEventListener('input', () => {
        if (self.locked) return;
        const vals = U.$$('[data-input]', root).map((x) => x.value.trim()).filter((v) => v !== '');
        self.response = vals.join(' ');
        self.onChange(self.isReady());
      });
    });

    U.$$('[data-token]', root).forEach((tok) => {
      tok.addEventListener('click', () => {
        if (self.locked) return;
        const line = U.$('[data-line]', root);
        const pool = U.$('[data-pool]', root);
        if (tok.parentElement === pool) line.appendChild(tok); else pool.appendChild(tok);
        self.order = U.$$('[data-token]', line).map((t) => t.getAttribute('data-token'));
        self.response = self.order;
        self.onChange(self.isReady());
      });
    });

    U.$$('[data-gap-idx]', root).forEach((el) => {
      const evt = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        if (self.locked) return;
        const map = self.response && typeof self.response === 'object' && !Array.isArray(self.response) ? self.response : {};
        const i = +el.getAttribute('data-gap-idx');
        const raw = el.value;
        if (raw === '') delete map[i];
        else map[i] = el.tagName === 'SELECT' ? +raw : raw;
        self.response = map;
        self.onChange(self.isReady());
      });
    });

    U.$$('[data-left]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        if (self.locked) return;
        U.$$('[data-left]', root).forEach((b) => b.classList.remove('picked'));
        btn.classList.add('picked');
        self.matchPick = +btn.getAttribute('data-left');
      });
    });
    U.$$('[data-right]', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        if (self.locked || self.matchPick == null) return;
        const rightIdx = +btn.getAttribute('data-right');
        // przy zwykłym dobieraniu jedna opcja może być użyta tylko raz;
        // przy dobieraniu typu „A/B/C” (answerMap) odpowiedzi mogą się powtarzać
        if (!q.answerMap) {
          Object.keys(self.matchMap).forEach((k) => { if (self.matchMap[k] === rightIdx) delete self.matchMap[k]; });
        }
        self.matchMap[self.matchPick] = rightIdx;
        self.response = self.matchMap;
        self._paintMatch();
        self.matchPick = null;
        self.onChange(self.isReady());
      });
    });
  };
  Controller.prototype._paintMatch = function () {
    const root = this.root, map = this.matchMap, q = this.q;
    const leftText = (i) => (q.answerMap ? q.lefts[i] : q.pairs[i].l);
    const rightText = (i) => (q.answerMap ? q.rightOptions[i] : (i >= 0 ? q.pairs[i].r : (q.extraOptions || [])[-1 - i] || '—'));
    U.$$('[data-left]', root).forEach((b) => {
      const i = +b.getAttribute('data-left');
      b.classList.remove('picked');
      b.classList.toggle('done', map[i] != null);
      const label = map[i] != null ? ' → ' + rightText(map[i]) : '';
      b.innerHTML = esc(leftText(i)) + (label ? `<span class="tiny" style="opacity:.7">${esc(label)}</span>` : '');
    });
    U.$$('[data-right]', root).forEach((b) => {
      const i = +b.getAttribute('data-right');
      b.classList.toggle('done', Object.keys(map).some((k) => map[k] === i));
    });
    // dystraktor wybrany przez ucznia zostaje zaznaczony jak każda inna opcja
  };
  Controller.prototype.isReady = function () {
    const q = this.q, r = this.response;
    if (r == null) return false;
    if (q.type === 'multi') return Array.isArray(r) && r.length > 0;
    if (q.type === 'order') return Array.isArray(r) && r.length === (q.tokens || []).length;
    if (q.type === 'match') return Object.keys(r).length === (q.answerMap ? q.answerMap.length : (q.pairs || []).length);
    if (q.type === 'cloze') return Object.keys(r).length === (q.gaps || []).length;
    if (q.type === 'gap-open' || q.type === 'transform') return String(r).trim().length > 0;
    return true;
  };
  Controller.prototype.selectIndex = function (i) {
    const btn = U.$(`[data-opt="${i}"]`, this.root);
    if (btn) btn.click();
  };
  /** Przywraca dobieranie albo luki (powrót do zadania w trybie egzaminacyjnym). */
  Controller.prototype.restoreMap = function (prev) {
    if (!prev || typeof prev !== 'object' || Array.isArray(prev)) return;
    this.response = Object.assign({}, prev);
    if (this.q.type === 'match') { this.matchMap = this.response; this._paintMatch(); }
    else U.$$('[data-gap-idx]', this.root).forEach((el) => {
      const v = this.response[+el.getAttribute('data-gap-idx')];
      if (v != null) el.value = String(v);
    });
    this.onChange(this.isReady());
  };
  Controller.prototype.focusFirst = function () {
    const inp = U.$('[data-input]', this.root) || U.$('[data-gap-idx]', this.root);
    if (inp && inp.tagName !== 'SELECT') inp.focus();
  };
  /** Blokuje pytanie i pokazuje poprawność (bez ujawniania rozwiązania przy multi/order). */
  Controller.prototype.lock = function (result) {
    this.locked = true;
    const q = this.q, root = this.root;
    U.$$('[data-opt]', root).forEach((b) => {
      const i = +b.getAttribute('data-opt');
      b.disabled = true;
      const isAnswer = q.type === 'truefalse' ? ((i === 0) === q.answer)
        : q.type === 'multi' ? (q.answers || []).indexOf(i) >= 0 : i === q.answer;
      const chosen = b.classList.contains('selected');
      if (isAnswer) b.classList.add('correct');
      else if (chosen) b.classList.add('wrong');
    });
    U.$$('[data-input]', root).forEach((inp) => {
      inp.disabled = true;
      inp.classList.add(result.isCorrect ? 'correct' : 'wrong');
    });
    U.$$('[data-token]', root).forEach((t) => { t.disabled = true; });
    if (q.type === 'cloze') {
      const resp = this.response || {};
      const bank = sentenceBank(q);
      U.$$('[data-gap-idx]', root).forEach((el) => {
        const i = +el.getAttribute('data-gap-idx');
        const g = (q.gaps || [])[i];
        el.disabled = true;
        const okGap = g && (g.options ? resp[i] === g.answer : global.E8.engine.textMatches(resp[i], g.accepted));
        el.classList.add(okGap ? 'correct' : 'wrong');
        if (!okGap && g) {
          const good = g.options ? (bank ? KEYS[g.answer] : g.options[g.answer]) : (g.accepted || [])[0];
          const tag = document.createElement('span');
          tag.className = 'chip good';
          tag.style.cssText = 'margin-left:4px;font-size:.7rem';
          tag.textContent = '✅ ' + good;
          el.insertAdjacentElement('afterend', tag);
        }
      });
    }
    if (q.type === 'match') {
      U.$$('[data-left]', root).forEach((b) => {
        const i = +b.getAttribute('data-left');
        const want = q.answerMap ? q.answerMap[i] : i;
        b.classList.add(this.matchMap[i] === want ? 'done' : 'miss');
      });
    }
    const gap = U.$('[data-gap]', root);
    if (gap && !result.isCorrect && q.options && typeof q.answer === 'number') gap.textContent = q.options[q.answer];
  };

  /* ------------------------------ feedback ------------------------------ */
  function feedback(q, result, opts) {
    const o = opts || {};
    if (result.isCorrect) {
      return `<div class="feedback ok" role="status">
        <h3>✅ Świetnie!${result.partial === 1 && q.type === 'match' ? ' Wszystkie pary poprawne.' : ''}</h3>
        <p class="small">${esc(q.explanation || '')}</p>
        ${q.solution ? `<div class="solution">${esc(q.solution)}</div>` : ''}
      </div>`;
    }
    const hints = (q.hints || []);
    return `<div class="feedback no" role="status">
      <h3>🤔 Jeszcze nie — zobaczmy dlaczego.</h3>
      ${result.partial > 0 ? `<p class="small">Częściowo dobrze: ${Math.round(result.partial * 100)}%.</p>` : ''}
      <div class="stack sm" style="margin-top:6px">
        ${hints.length && !o.revealAll ? `<div data-hints>
            <button class="btn btn-sm btn-ghost" data-act="hint" data-level="0">💡 Podpowiedź 1</button>
          </div>` : ''}
        <div class="why"><b>Dlaczego?</b><br>${esc(q.explanation || '')}</div>
        <div class="solution">✅ <b>${esc(result.expected || q.solution || '')}</b></div>
        ${q.commonMistake ? `<details class="disclosure"><summary>Typowy błąd w tym zadaniu</summary>
          <p class="small muted" style="margin-top:8px">${esc(q.commonMistake)}</p></details>` : ''}
        <div class="row wrap tiny">
          <button class="btn btn-sm btn-ghost" data-act="explain-more">📖 Wyjaśnij dokładniej</button>
          <button class="btn btn-sm btn-ghost" data-act="report-q" data-qid="${esc(q.id)}">⚠️ Zgłoś problem</button>
        </div>
      </div></div>`;
  }

  /** Mini-teoria dopasowana do umiejętności pytania (jeśli istnieje). */
  function theoryFor(skillId) {
    const T = global.E8.content.THEORY;
    const chain = global.E8.skills.selfAndAncestors(skillId).map((n) => n.id);
    for (const id of chain) if (T[id]) return { id, data: T[id] };
    return null;
  }
  function theoryHTML(entry) {
    if (!entry) return `<p class="muted small">Dla tego zagadnienia nie mamy jeszcze notatki teoretycznej.</p>`;
    const t = entry.data;
    return `<div class="stack sm">
      <div><span class="chip brand">Kiedy używamy?</span><p class="small" style="margin-top:6px">${esc(t.when)}</p></div>
      <div><span class="chip info">Konstrukcja</span><p class="small" style="margin-top:6px"><b>${esc(t.form)}</b></p></div>
      <div><span class="chip good">Przykłady</span><ul class="stack sm" style="margin-top:6px">
        ${t.examples.map((e) => `<li class="small">• ${esc(e)}</li>`).join('')}</ul></div>
      <div><span class="chip warn">Uwaga na…</span><p class="small" style="margin-top:6px">${esc(t.watch)}</p></div>
      ${t.keywords ? `<div class="tag-list">${t.keywords.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</div>` : ''}
    </div>`;
  }

  global.E8.q = { render, Controller, feedback, theoryFor, theoryHTML, seededShuffle, passageHTML };
})(typeof window !== 'undefined' ? window : globalThis);
