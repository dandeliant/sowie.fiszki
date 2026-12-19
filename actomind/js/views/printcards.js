// ActoMind – printable double-sided flashcards for the chosen role(s), to cut out and learn anywhere.
// Front: the line right before mine (a partner's cue, my own previous line, or "You start"), with who says it.
// Back: my line (with stage directions and my note). Cards are numbered in script order (number of my line).
// Duplex: the back page is mirrored for flipping on the LONG edge (columns reversed) – the only duplex option, as in
// Sowie Fiszki: a second setting (short edge) had to match the print dialog and a mismatch put other cards on the back
// (report 19.12.2026). Every printed page says which sheet and side it is (a back upside down = short edge in the
// print dialog); "Kartka próbna" prints sheet 1 only, to check the printer before the whole set.
// "fold" prints front | back side by side on one-sided printers (cut the strip, fold in half).
import { h, btn, segmented, switchEl, toast } from '../ui/dom.js';
import { setHeader } from '../ui/shell.js';
import { t, tn } from '../core/i18n.js';
import { settings, setSetting, getProgress, charById, lineStatuses } from '../core/store.js';
import { requireScript, scenePicker } from '../ui/common.js';
import { scenesOf } from '../core/parser.js';
import { segmentsOf, spokenText } from '../core/tokenize.js';

// cap – max characters of one card's text (longer lines are split into parts a, b, …);
// font – the largest size (short lines are printed big), min – the smallest one before the text is cut
export const CARD_SIZES = {
  L: { cols: 2, rows: 4, cap: 620, font: 16, min: 7.5 },
  M: { cols: 2, rows: 5, cap: 430, font: 14, min: 7 },
  S: { cols: 3, rows: 6, cap: 210, font: 11.5, min: 6.5 },
};
const DEFAULTS = { size: 'L', duplex: 'long', dirs: true, notes: true, scenes: true, scene: '', filter: 'all' };

/** Splits a long line into parts of at most `cap` characters – at sentence ends, if needed between words. */
export function splitText(text, cap) {
  const s = String(text || '').trim();
  if (s.length <= cap) return [s];
  const sentences = s.replace(/([.!?…]+["”»)\]]*)\s+/g, '$1\u0001').split('\u0001');
  const pieces = [];
  for (const sen of sentences) {
    if (sen.length <= cap) { pieces.push(sen); continue; }
    let cur = '';
    for (const w of sen.split(/\s+/)) {
      if (cur && (cur + ' ' + w).length > cap) { pieces.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
    }
    if (cur) pieces.push(cur);
  }
  const parts = [];
  let cur = '';
  for (const p of pieces) {
    if (cur && (cur + ' ' + p).length > cap) { parts.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p;
  }
  if (cur) parts.push(cur);
  // a tiny last part (one short sentence) – rather on the previous card, if it still fits reasonably
  if (parts.length > 1) {
    const last = parts[parts.length - 1], prev = parts[parts.length - 2];
    if (last.length < cap * 0.25 && prev.length + last.length + 1 <= cap * 1.15) { parts.pop(); parts[parts.length - 1] = prev + ' ' + last; }
  }
  return parts;
}

/** The end of a text, at most `max` characters, starting at a word ("… last words"). */
export function tailText(text, max) {
  const s = String(text || '').trim();
  if (s.length <= max) return s;
  const ws = s.split(/\s+/);
  let out = '';
  for (let i = ws.length - 1; i >= 0; i--) {
    const nx = out ? ws[i] + ' ' + out : ws[i];
    if (nx.length > max) break;
    out = nx;
  }
  return '… ' + (out || s.slice(-max));
}

/**
 * Cards for the chosen roles, in script order.
 * card: { num, lineId, charId, parenthetical, text, note, scene, front: { kind: 'start'|'sceneStart'|'line'|'mine'|'cont', charId, parenthetical, text, sceneTitle }, dirs: [] }
 */
export function buildCards(script, roles, opts = {}, statuses = null) {
  const o = { ...DEFAULTS, ...opts };
  const sz = CARD_SIZES[o.size] || CARD_SIZES.L;
  const mine = new Set(roles);
  const items = script.items || [];
  const scenes = scenesOf(items);
  const sceneOf = (idx) => scenes.find((s) => idx >= s.start && idx <= s.end) || null;
  const range = o.scene ? scenes.find((s) => s.id === o.scene) : null;
  const shown = (txt) => (o.dirs ? String(txt || '') : spokenText(txt));
  const cueMax = Math.round(sz.cap * 0.8);
  const cards = [];
  let n = 0;
  let anyLineBefore = false;
  items.forEach((it, idx) => {
    if (it.type !== 'line') return;
    const lineBefore = anyLineBefore;
    anyLineBefore = true;
    if (!mine.has(it.charId)) return;
    n++;                                       // number of my line in the whole script (stays the same for one scene)
    if (range && (idx < range.start || idx > range.end)) return;
    if (statuses && o.filter !== 'all') {
      const st = statuses[it.id]?.status;
      if (o.filter === 'hard' && st !== 'hard') return;
      if (o.filter === 'todo' && st === 'mastered') return;
    }
    // the cue: the nearest line before mine (directions in between are kept for the front), or the start of the scene
    let cue = null;
    const dirs = [];
    for (let i = idx - 1; i >= 0; i--) {
      const x = items[i];
      if (x.type === 'direction') { dirs.unshift(x.text); continue; }
      if (x.type === 'line') { cue = x; break; }
      if (x.type === 'scene' || x.type === 'act') break;
    }
    const sc = sceneOf(idx);
    const sceneTitle = sc ? [sc.actTitle, sc.title].filter((v, i, a) => v && a.indexOf(v) === i).join(' · ') : '';
    let front;
    if (cue) front = { kind: mine.has(cue.charId) ? 'mine' : 'line', charId: cue.charId, parenthetical: cue.parenthetical || '', text: tailText(shown(cue.text), cueMax) };
    else front = { kind: lineBefore ? 'sceneStart' : 'start', sceneTitle };
    const parts = splitText(shown(it.text), sz.cap);
    parts.forEach((part, pi) => {
      cards.push({
        num: String(n) + (parts.length > 1 ? String.fromCharCode(97 + pi) : ''),
        lineId: it.id, charId: it.charId, parenthetical: pi === 0 ? (it.parenthetical || '') : '',
        text: part,
        note: o.notes && pi === parts.length - 1 ? (script.notes?.[it.id]?.note || '') : '',
        scene: sceneTitle,
        front: pi === 0 ? front : { kind: 'cont', charId: it.charId, text: tailText(parts[pi - 1], 150) },
        dirs: pi === 0 && o.dirs ? dirs : [],
        split: parts.length > 1,
      });
    });
  });
  return cards;
}

/** Card order on the back page of a duplex sheet: long edge – each row reversed, short edge – rows reversed. */
export function backOrder(slots, cols, rows, duplex) {
  const out = [];
  for (let r = 0; r < rows; r++) {
    const rr = duplex === 'short' ? rows - 1 - r : r;
    const row = slots.slice(rr * cols, rr * cols + cols);
    out.push(...(duplex === 'short' ? row : row.reverse()));
  }
  return out;
}

export default async function printCardsView(root) {
  setHeader(t('pcards.title'));
  const script = await requireScript(root, { needRoles: false });
  if (!script) return;
  const progress = await getProgress(script.id);
  const opts = { ...DEFAULTS, ...(settings.printCards || {}) };
  if (opts.scene && !scenesOf(script.items).some((s) => s.id === opts.scene)) opts.scene = '';
  if (opts.duplex !== 'fold') opts.duplex = 'long';   // dawne „krótka krawędź” → długa (jedyna opcja dwustronna)
  let roles = script.myRoles.filter((id) => charById(script, id));
  const counts = new Map();
  script.items.forEach((it) => { if (it.type === 'line') counts.set(it.charId, (counts.get(it.charId) || 0) + 1); });

  const style = h('style', {}, '@page { size: A4 portrait; margin: 0; }');
  document.head.appendChild(style);
  const save = () => setSetting('printCards', { size: opts.size, duplex: opts.duplex, dirs: opts.dirs, notes: opts.notes, scenes: opts.scenes, scene: opts.scene, filter: opts.filter });

  const roleWrap = h('div', { class: 'row', style: { flexWrap: 'wrap', gap: '6px' } });
  function renderRoles() {
    roleWrap.replaceChildren(...script.characters.filter((c) => counts.get(c.id)).map((c) => h('button', {
      type: 'button', class: 'chip' + (roles.includes(c.id) ? ' gold' : ''), 'aria-pressed': String(roles.includes(c.id)),
      onclick: () => { roles = roles.includes(c.id) ? roles.filter((x) => x !== c.id) : [...roles, c.id]; renderRoles(); render(); },
    }, h('span', { class: 'dot', style: { background: c.color } }), c.name, h('span', { class: 'muted small', style: { marginLeft: '4px' } }, String(counts.get(c.id))))));
  }
  const info = h('div', { class: 'small', style: { marginTop: '10px' } });
  const tip = h('p', { class: 'hint', style: { marginTop: '8px' } });
  const printBtn = btn(t('pcards.printBtn'), () => doPrint(false), { cls: 'btn-primary', icon: 'file' });
  const trialBtn = btn(t('pcards.trialBtn'), () => doPrint(true), { cls: 'btn-ghost', icon: 'file' });
  const sheets = h('div', { class: 'pc-sheets' });
  const sheetsWrap = h('div', { class: 'pc-wrap' }, sheets);

  const panel = h('div', { class: 'card no-print' },
    h('p', { class: 'small muted', style: { marginTop: 0 } }, t('pcards.intro')),
    h('div', { class: 'label' }, t('pcards.roles')), roleWrap,
    h('div', { class: 'hint', style: { margin: '4px 0 10px' } }, t('pcards.rolesHint')),
    h('div', { class: 'grid grid-2 stack-sm' },
      h('div', {},
        h('div', { class: 'label' }, t('pcards.scene')),
        scenePicker(script, opts.scene, (id) => { opts.scene = id || ''; save(); render(); }),
        h('div', { class: 'label', style: { marginTop: '10px' } }, t('pcards.filter')),
        segmented([{ value: 'all', label: t('pcards.fAll') }, { value: 'todo', label: t('pcards.fTodo') }, { value: 'hard', label: t('pcards.fHard') }], opts.filter, (v) => { opts.filter = v; save(); render(); }),
        h('div', { class: 'label', style: { marginTop: '10px' } }, t('pcards.size')),
        segmented([{ value: 'L', label: t('pcards.sizeL') }, { value: 'M', label: t('pcards.sizeM') }, { value: 'S', label: t('pcards.sizeS') }], opts.size, (v) => { opts.size = v; save(); render(); })),
      h('div', {},
        h('div', { class: 'label' }, t('pcards.print')),
        segmented([{ value: 'long', label: t('pcards.long') }, { value: 'fold', label: t('pcards.fold') }], opts.duplex, (v) => { opts.duplex = v; save(); render(); }),
        h('div', { style: { marginTop: '10px' } },
          switchEl(t('pcards.dirs'), opts.dirs, (v) => { opts.dirs = v; save(); render(); }),
          switchEl(t('pcards.notes'), opts.notes, (v) => { opts.notes = v; save(); render(); }),
          switchEl(t('pcards.scenes'), opts.scenes, (v) => { opts.scenes = v; save(); render(); })))),
    info,
    h('div', { class: 'row', style: { marginTop: '12px', flexWrap: 'wrap', gap: '8px' } }, printBtn, trialBtn),
    tip);
  root.append(panel, sheetsWrap);

  let lastCards = [];
  function cardSide(card, side) {
    const sz = CARD_SIZES[opts.size] || CARD_SIZES.L;
    const startCard = side === 'front' && (card.front.kind === 'start' || card.front.kind === 'sceneStart');
    const top = h('div', { class: 'pc-top' }, h('span', { class: 'pc-num' }, card.num),
      opts.scenes && card.scene && !startCard ? h('span', { class: 'pc-scene' }, card.scene) : h('span'));
    if (side === 'back') {
      const c = charById(script, card.charId);
      return h('div', { class: 'pc-card pc-back' },
        top,
        h('div', { class: 'pc-body', style: { fontSize: sz.font + 'pt' } },
          h('div', { class: 'pc-who' }, h('span', { class: 'pc-dot', style: { background: c?.color || '#888' } }), (c?.name || '?').toUpperCase(),
            card.parenthetical ? h('span', { class: 'pc-par' }, ' (' + card.parenthetical + ')') : null,
            card.split ? h('span', { class: 'pc-par' }, ' · ' + t('pcards.partOf', { part: card.num.slice(-1) })) : null),
          textEl(card.text, 'pc-text pc-mine'),
          card.note ? h('div', { class: 'pc-note' }, '✎ ' + card.note) : null),
        h('div', { class: 'pc-foot' }, script.title));
    }
    const f = card.front;
    const body = h('div', { class: 'pc-body', style: { fontSize: sz.font + 'pt' } });
    if (f.kind === 'start' || f.kind === 'sceneStart') {
      body.classList.add('pc-center');
      body.append(h('div', { class: 'pc-start' }, '🎬 ' + t(f.kind === 'start' ? 'pcards.youStart' : 'pcards.youStartScene')),
        f.sceneTitle ? h('div', { class: 'pc-sub' }, f.sceneTitle) : null);
    } else {
      const c = charById(script, f.charId);
      const lbl = f.kind === 'mine' ? t('pcards.myPrev') : f.kind === 'cont' ? t('pcards.cont') : '';
      body.append(h('div', { class: 'pc-who' }, h('span', { class: 'pc-dot', style: { background: c?.color || '#888' } }), (c?.name || '?').toUpperCase(),
        f.parenthetical ? h('span', { class: 'pc-par' }, ' (' + f.parenthetical + ')') : null,
        lbl ? h('span', { class: 'pc-par' }, ' · ' + lbl) : null),
      textEl(f.text, 'pc-text'));
    }
    card.dirs.forEach((d) => body.append(h('div', { class: 'pc-dir' }, d)));
    const me = charById(script, card.charId);
    return h('div', { class: 'pc-card pc-front' }, top, body,
      h('div', { class: 'pc-foot' }, '↻ ' + t('pcards.yourTurn') + ' · ' + (me?.name || '')));
  }
  function textEl(text, cls) {
    return h('div', { class: cls }, segmentsOf(text).map((s) => (s.kind === 'dir' ? h('i', { class: 'pc-d' }, s.text) : s.text)));
  }

  function render() {
    const sz = CARD_SIZES[opts.size] || CARD_SIZES.L;
    sheets.replaceChildren();
    trial = false;
    sheets.classList.remove('pc-trial');
    if (!roles.length) { info.textContent = t('pcards.pickRole'); printBtn.disabled = trialBtn.disabled = true; tip.textContent = ''; return; }
    const statuses = lineStatuses({ ...script, myRoles: roles }, progress);
    const cards = buildCards(script, roles, opts, statuses);
    lastCards = cards;
    printBtn.disabled = trialBtn.disabled = !cards.length;
    if (!cards.length) { info.textContent = t('pcards.none'); tip.textContent = ''; return; }
    const fold = opts.duplex === 'fold';
    const cols = fold ? 2 : sz.cols, rows = sz.rows;
    const per = fold ? rows : cols * rows;
    const sheetsN = Math.ceil(cards.length / per);
    const splitN = new Set(cards.filter((c) => c.split).map((c) => c.lineId)).size;
    info.replaceChildren(h('b', {}, tn('pcards.count', cards.length)), ' · ', tn('pcards.sheets', sheetsN),
      fold ? '' : ' ' + t('pcards.bothSides'),
      splitN ? h('span', { class: 'muted' }, ' · ' + tn('pcards.splitN', splitN)) : '');
    tip.textContent = fold ? t('pcards.tipFold') : t('pcards.tipDuplex');
    trialBtn.style.display = fold ? 'none' : '';
    // on paper, above the cards: which sheet and side this is (a back printed upside down = short edge in the dialog)
    const grid = (cls, mark) => h('div', { class: 'pc-page ' + cls, style: { gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` } },
      h('div', { class: 'pc-mark', 'aria-hidden': 'true' }, mark));
    for (let p = 0; p < sheetsN; p++) {
      const slice = cards.slice(p * per, (p + 1) * per);
      const from = slice[0].num, to = slice[slice.length - 1].num;
      if (fold) {
        const page = grid('pc-fold' + (p === 0 ? ' pc-sheet1' : ''), t('pcards.markFold', { n: p + 1, from, to }));
        for (let i = 0; i < per; i++) {
          const c = slice[i];
          page.append(c ? cardSide(c, 'front') : h('div', { class: 'pc-card pc-empty' }), c ? cardSide(c, 'back') : h('div', { class: 'pc-card pc-empty' }));
        }
        sheets.append(h('div', { class: 'pc-label no-print' }, t('pcards.sideFold', { n: p + 1, from, to })), page);
        continue;
      }
      const slots = Array.from({ length: per }, (_, i) => slice[i] || null);
      const front = grid(p === 0 ? 'pc-sheet1' : '', t('pcards.markFront', { n: p + 1, from, to }));
      slots.forEach((c) => front.append(c ? cardSide(c, 'front') : h('div', { class: 'pc-card pc-empty' })));
      const back = grid('pc-backpage' + (p === 0 ? ' pc-sheet1' : ''), t('pcards.markBack', { n: p + 1, from, to }));
      backOrder(slots, cols, rows, opts.duplex).forEach((c) => back.append(c ? cardSide(c, 'back') : h('div', { class: 'pc-card pc-empty' })));
      sheets.append(h('div', { class: 'pc-label no-print' }, t('pcards.sideFront', { n: p + 1, from, to })), front,
        h('div', { class: 'pc-label no-print' }, t('pcards.sideBack', { n: p + 1 })), back);
    }
    requestAnimationFrame(() => { fitPreview(); fitAll(); });
  }

  // fonts: as large as the card allows (down to the minimum); otherwise the text is cut with a fade
  function fitAll() {
    const sz = CARD_SIZES[opts.size] || CARD_SIZES.L;
    sheets.querySelectorAll('.pc-body').forEach((b) => {
      let f = sz.font;
      b.style.fontSize = f + 'pt';
      while (b.scrollHeight > b.clientHeight + 1 && f > sz.min) { f -= 0.5; b.style.fontSize = f + 'pt'; }
      b.classList.toggle('pc-over', b.scrollHeight > b.clientHeight + 1);
    });
  }
  // on screen the A4 sheets are scaled to the width of the window (print: 100%)
  function fitPreview() {
    const w = sheetsWrap.clientWidth;
    const mm = 210 * 96 / 25.4;
    sheets.style.zoom = w && w < mm + 8 ? String(Math.max(0.3, (w - 8) / mm)) : '';
  }
  // druk w skali 1:1 (bez pomniejszenia podglądu) — litery dopasowane jeszcze raz do prawdziwej wielkości;
  // kartka próbna (trial) = tylko kartka 1 (przód + tył), także gdy przeglądarka wywoła beforeprint drugi raz
  let trial = false;
  function prepPrint() { sheets.style.zoom = ''; sheets.classList.toggle('pc-trial', trial); fitAll(); }
  function doPrint(isTrial) {
    if (!lastCards.length) return;
    trial = !!isTrial && opts.duplex !== 'fold';
    prepPrint();
    const over = sheets.querySelectorAll('.pc-over').length;
    if (over) toast(tn('pcards.overN', over));
    setTimeout(() => window.print(), 60);
  }
  const onResize = () => fitPreview();
  const onAfter = () => { trial = false; sheets.classList.remove('pc-trial'); fitPreview(); fitAll(); };
  window.addEventListener('resize', onResize);
  window.addEventListener('beforeprint', prepPrint);     // także Ctrl+P
  window.addEventListener('afterprint', onAfter);

  renderRoles();
  render();
  return () => {
    style.remove();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('beforeprint', prepPrint);
    window.removeEventListener('afterprint', onAfter);
  };
}
