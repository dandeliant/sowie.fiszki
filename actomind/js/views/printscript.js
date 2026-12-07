// ActoMind – printing the whole script (or one scene) in one of four styles (🦉 Sowie Fiszki, prośba właściciela 7.12.2026):
//   pro   – professional manuscript: Courier 12 pt, names centred in capitals, dialogue indented, page number top right;
//   tnr   – plain document: Times New Roman 12 pt, 1.5 line spacing, 2.5 cm margins, page number at the bottom;
//   neat  – nicely formatted: names in a column in the character colours, scene rules, running title and "page x / y";
//   fancy – beautifully made: framed title page with ornaments, cast in colours, decorated acts and scenes, drop caps.
// Options: title page, cast, stage directions, my role highlighted, acts/scenes on a new page, line numbers, one scene.
// Page numbers and running titles use @page margin boxes (Chrome / Edge 131+; other browsers simply skip them).
import { h, btn, switchEl, toast } from '../ui/dom.js';
import { setHeader, navigate } from '../ui/shell.js';
import { t, fmtDate } from '../core/i18n.js';
import { getScript, setActiveScript, settings, setSetting, charById } from '../core/store.js';
import { scenePicker, itemsInScene } from '../ui/common.js';
import { scenesOf } from '../core/parser.js';
import { segmentsOf } from '../core/tokenize.js';

export const PRINT_STYLES = ['pro', 'tnr', 'neat', 'fancy'];
const DEFAULTS = { style: 'neat', title: true, cast: true, dirs: true, mine: true, breaks: false, numbers: false, scene: '' };

// labels printed on paper – in the language of the script, not of the interface
const DOC = {
  pl: { cast: 'Osoby', castFancy: 'Osoby dramatu', end: 'Koniec', version: 'Wersja z', role: 'Moja rola', script: 'Scenariusz', lines: ['kwestia', 'kwestie', 'kwestii'] },
  en: { cast: 'Characters', castFancy: 'Dramatis personae', end: 'The End', version: 'Draft of', role: 'My role', script: 'Script', lines: ['line', 'lines', 'lines'] },
};
const plural = (L, n) => {
  if (L === DOC.en) return n === 1 ? L.lines[0] : L.lines[1];
  const d = n % 10, dd = n % 100;
  return n === 1 ? L.lines[0] : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? L.lines[1] : L.lines[2];
};

// page set-up per style (mm): margins, page numbers and running title in the margin boxes
const PAGE = {
  pro: { m: '25mm 25mm 25mm 38mm', num: '@top-right { content: counter(page) "."; font: 12pt "Courier New", Courier, monospace; color: #000; }' },
  tnr: { m: '25mm', num: '@bottom-center { content: counter(page); font: 12pt "Times New Roman", Times, serif; color: #000; }' },
  neat: { m: '18mm 18mm 20mm', num: '@bottom-center { content: counter(page) " / " counter(pages); font: 8.5pt system-ui, "Segoe UI", Arial, sans-serif; color: #888; }', head: '@top-left { content: "{T}"; font: 8.5pt system-ui, "Segoe UI", Arial, sans-serif; color: #999; letter-spacing: 0.08em; text-transform: uppercase; vertical-align: bottom; padding-bottom: 4mm; }' },
  fancy: { m: '17mm 19mm 19mm', num: '@bottom-center { content: "— " counter(page) " —"; font: italic 10.5pt "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif; color: #8a6a2c; vertical-align: top; padding-top: 4mm; }', head: '@top-center { content: "{T}"; font: italic 9.5pt "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif; color: #8a6a2c; letter-spacing: 0.12em; vertical-align: bottom; padding-bottom: 3mm; border-bottom: 0.5pt solid #c9a45c; }' },
};

/** Character colour darkened for paper (light colours such as gold are hard to read on white). */
export function ink(hex, k = 0.72) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return '#555';
  const n = parseInt(m[1], 16);
  const ch = (v) => Math.round(v * k).toString(16).padStart(2, '0');
  return '#' + ch(n >> 16) + ch((n >> 8) & 255) + ch(n & 255);
}

const cssStr = (s) => String(s || '').replace(/[\\"]/g, '\\$&').replace(/[\r\n]+/g, ' ').slice(0, 90);

/** @page rules for the chosen style (title page without number / running title). */
export function pageCss(style, title, hasTitlePage) {
  const p = PAGE[style] || PAGE.neat;
  const head = p.head ? p.head.replace('{T}', cssStr(title)) : '';
  return `@page { size: A4 portrait; margin: ${p.m}; ${p.num} ${head} }`
    + (hasTitlePage ? ' @page :first { @top-left { content: none; } @top-center { content: none; border: 0; } @top-right { content: none; } @bottom-center { content: none; } }' : '')
    + (style === 'neat' && !hasTitlePage ? ' @page :first { @top-left { content: none; } }' : '');
}

/** Ornament (fancy): two mirrored flourishes with a diamond in the middle. */
function ornament(cls = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 240 24');
  svg.setAttribute('class', 'sp-orn ' + cls);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round">'
    + '<path d="M106 12 C92 12 86 3 74 3 C62 3 58 12 66 15 C72 17 76 10 70 8"/>'
    + '<path d="M134 12 C148 12 154 3 166 3 C178 3 182 12 174 15 C168 17 164 10 170 8"/>'
    + '<path d="M66 15 C50 20 30 14 8 12"/><path d="M174 15 C190 20 210 14 232 12"/></g>'
    + '<path d="M120 4 L128 12 L120 20 L112 12 Z" fill="currentColor"/><circle cx="104" cy="12" r="1.8" fill="currentColor"/><circle cx="136" cy="12" r="1.8" fill="currentColor"/>';
  return svg;
}

/** Builds the printable document (also used for the small samples on the style tiles). */
export function buildDoc(script, o, { sample = false } = {}) {
  const L = DOC[script.lang === 'en' ? 'en' : 'pl'];
  const style = PRINT_STYLES.includes(o.style) ? o.style : 'neat';
  const mine = new Set(o.mine ? script.myRoles : []);
  const doc = h('div', { class: `sp-doc sp-${style}` + (o.numbers ? ' sp-numbers' : '') + (sample ? ' sp-sample' : '') });
  const counts = new Map();
  const lineNo = new Map();
  script.items.forEach((it) => {
    if (it.type !== 'line') return;
    counts.set(it.charId, (counts.get(it.charId) || 0) + 1);
    lineNo.set(it.id, lineNo.size + 1);
  });
  const cast = script.characters.filter((c) => counts.get(c.id));
  const roleNames = script.myRoles.map((id) => charById(script, id)?.name).filter(Boolean);
  const scene = o.scene ? scenesOf(script.items).find((s) => s.id === o.scene) : null;
  const sub = String(o.sub || '').trim();
  const fancy = style === 'fancy';

  // ── title page (pro, fancy) or a title block at the top of the first page (tnr, neat) ──
  if (o.title && !sample) {
    const page = style === 'pro' || fancy;
    const castEl = o.cast && cast.length ? castList(cast, counts, L, style, mine) : null;
    const t1 = h('section', { class: 'sp-title' + (page ? ' sp-titlepage' : '') },
      fancy ? h('div', { class: 'sp-frame' },
        h('div', { class: 'sp-kicker' }, L.script),
        ornament(),
        h('h1', {}, script.title),
        sub ? h('div', { class: 'sp-sub' }, sub) : null,
        scene ? h('div', { class: 'sp-sub' }, scene.title) : null,
        ornament('flip'),
        castEl,
        h('div', { class: 'sp-titlefoot' }, roleNames.length && o.mine ? L.role + ': ' + roleNames.join(', ') + ' · ' : '', L.version + ' ' + fmtDate(Date.now())))
        : [
          h('h1', {}, script.title),
          sub ? h('div', { class: 'sp-sub' }, sub) : null,
          scene ? h('div', { class: 'sp-sub' }, scene.title) : null,
          roleNames.length && o.mine ? h('div', { class: 'sp-role' }, L.role + ': ' + roleNames.join(', ')) : null,
          style === 'pro' ? h('div', { class: 'sp-titlefoot' }, L.version + ' ' + fmtDate(Date.now())) : null,
          style === 'pro' ? null : castEl,
        ]);
    doc.appendChild(t1);
    // pro: the cast on its own page after the title page, like in a stage-play manuscript
    if (style === 'pro' && castEl) doc.appendChild(h('section', { class: 'sp-castpage' }, castEl));
  } else if (o.cast && cast.length && !sample) {
    doc.appendChild(h('section', { class: 'sp-title sp-castonly' }, castList(cast, counts, L, style, mine)));
  }

  // ── the text ──
  let items = scene ? itemsInScene(script, scene.id) : script.items;
  if (sample) items = items.filter((i) => i.type === 'line').slice(0, 2);
  const body = h('div', { class: 'sp-body' });
  if (scene && scene.actTitle && !scene.implicit) body.appendChild(h('div', { class: 'sp-act sp-first-head' }, scene.actTitle));
  if (scene && scene.implicit && scene.title) body.appendChild(h('div', { class: 'sp-act sp-first-head' }, scene.title));
  let started = false;   // something printed already (the first heading has no top margin)
  let spoke = false;     // a line printed already → acts / scenes may start a new page (not after an opening direction)
  let dropNext = fancy;  // fancy: drop cap on the first line of the text and after each heading
  items.forEach((it) => {
    if (it.type === 'act' || it.type === 'scene') {
      const brk = o.breaks && spoke && !sample;
      const el = h('div', { class: (it.type === 'act' ? 'sp-act' : 'sp-scene') + (brk ? ' sp-break' : '') + (started ? '' : ' sp-first-head') });
      if (fancy && it.type === 'act') el.append(ornament('small'), h('span', {}, it.text), ornament('small flip'));
      else el.append(h('span', {}, it.text));
      body.appendChild(el);
      dropNext = fancy;
      started = true;
      return;
    }
    if (it.type === 'direction') {
      if (!o.dirs) return;
      const tx = it.text.trim();
      body.appendChild(h('div', { class: 'sp-dir' }, style === 'tnr' && !/^[(\[]/.test(tx) ? '(' + tx + ')' : tx));
      started = true;
      return;
    }
    if (it.type !== 'line') return;
    const c = charById(script, it.charId);
    const segs = segmentsOf(it.text).filter((s) => o.dirs || s.kind === 'speech');
    const say = h('span', { class: 'sp-say' });   // inline wrapper – the highlighter of "my role" follows the text lines
    segs.forEach((s) => say.appendChild(s.kind === 'dir' ? h('span', { class: 'sp-idir' }, s.text) : document.createTextNode(s.text)));
    if (!o.dirs) say.textContent = say.textContent.replace(/\s{2,}/g, ' ').trim();
    if (!say.textContent.trim()) return;
    const textEl = h('div', { class: 'sp-text' }, say);
    const isMine = mine.has(it.charId);
    const drop = dropNext && segs[0]?.kind === 'speech' && /^\s*\p{L}/u.test(segs[0].text);
    dropNext = false;
    const color = c?.color || '#777';
    const colored = style === 'neat' || fancy;
    const who = h('div', { class: 'sp-who', style: colored ? { color: ink(color) } : null },
      fancy ? h('span', { class: 'sp-gem', style: { background: color } }) : null,
      h('span', { class: 'sp-name' }, c?.name || '?'),
      it.parenthetical && style !== 'pro' ? h('span', { class: 'sp-paren' }, '(' + it.parenthetical + ')') : null,
      style === 'tnr' ? ':' : null);
    const line = h('div', { class: 'sp-line' + (isMine ? ' sp-mine' : '') + (drop ? ' sp-drop' : '') },
      o.numbers ? h('span', { class: 'sp-num' }, String(lineNo.get(it.id) || '')) : null,
      who,
      it.parenthetical && style === 'pro' ? h('div', { class: 'sp-paren' }, '(' + it.parenthetical + ')') : null,
      textEl);
    body.appendChild(line);
    started = true;
    spoke = true;
  });
  doc.appendChild(body);
  if (!scene && !sample && spoke) {
    doc.appendChild(h('div', { class: 'sp-end' }, fancy ? ornament('small') : null, h('span', {}, style === 'pro' ? L.end.toUpperCase() + '.' : L.end), fancy ? ornament('small flip') : null));
  }
  return doc;
}

function castList(cast, counts, L, style, mine) {
  return h('div', { class: 'sp-cast' },
    h('div', { class: 'sp-cast-h' }, style === 'fancy' ? L.castFancy : L.cast + (style === 'tnr' ? ':' : '')),
    h('ul', {}, cast.map((c) => h('li', { class: mine.has(c.id) ? 'sp-mine' : '' },
      style === 'neat' || style === 'fancy' ? h('span', { class: 'sp-gem', style: { background: c.color || '#777' } }) : null,
      h('span', { class: 'sp-name', style: style === 'neat' || style === 'fancy' ? { color: ink(c.color || '#777') } : null }, c.name),
      style === 'pro' ? null : h('span', { class: 'sp-cnt' }, ' · ' + counts.get(c.id) + ' ' + plural(L, counts.get(c.id)))))));
}

export default async function printScriptView(root, params) {
  const script = await getScript(params.id);
  if (!script) { navigate('#/scripts'); return; }
  await setActiveScript(script.id);
  setHeader(t('pscript.title'));
  const saved = settings.printScript || {};
  const o = { ...DEFAULTS, ...saved, scene: '' };
  o.sub = (saved.subs || {})[script.id] || '';
  if (!script.myRoles.length) o.mine = false;
  const save = () => {
    const subs = { ...((settings.printScript || {}).subs || {}) };
    if (o.sub) subs[script.id] = o.sub.slice(0, 200); else delete subs[script.id];
    setSetting('printScript', { style: o.style, title: o.title, cast: o.cast, dirs: o.dirs, mine: script.myRoles.length ? o.mine : (saved.mine ?? DEFAULTS.mine), breaks: o.breaks, numbers: o.numbers, subs });
  };

  const pageStyle = h('style', {});
  const paper = h('div', { class: 'sp-paper' });
  const wrap = h('div', { class: 'sp-wrap' }, paper);

  const tiles = h('div', { class: 'sp-styles', role: 'radiogroup', 'aria-label': t('pscript.style') });
  const renderTiles = () => {
    tiles.replaceChildren(...PRINT_STYLES.map((s) => h('button', {
      type: 'button', class: 'sp-tile', role: 'radio', 'aria-checked': String(o.style === s),
      onclick: () => { o.style = s; save(); renderTiles(); render(); },
    },
    h('span', { class: 'sp-tile-sample' }, buildDoc(script, { ...o, style: s, numbers: false }, { sample: true })),
    h('strong', {}, t('pscript.s_' + s)),
    h('span', { class: 'small muted' }, t('pscript.d_' + s)))));
  };

  const subIn = h('input', { type: 'text', maxlength: '200', value: o.sub, placeholder: t('pscript.subPh'), 'aria-label': t('pscript.sub') });
  subIn.addEventListener('input', () => { o.sub = subIn.value; render(); });
  subIn.addEventListener('change', save);
  const sw = (key, label, hint, disabled) => {
    const el = switchEl(label, o[key], (v) => { o[key] = v; save(); render(); }, hint);
    if (disabled) { el.querySelector('input').disabled = true; el.classList.add('disabled'); }
    return el;
  };
  const panel = h('div', { class: 'card no-print' },
    h('p', { class: 'small muted', style: { marginTop: 0 } }, t('pscript.intro')),
    h('div', { class: 'label' }, t('pscript.style')),
    tiles,
    h('div', { class: 'grid grid-2 stack-sm', style: { marginTop: '14px' } },
      h('div', {},
        h('div', { class: 'label' }, t('pscript.scene')),
        scenePicker(script, '', (id) => { o.scene = id || ''; render(); }),
        h('div', { class: 'label', style: { marginTop: '10px' } }, t('pscript.sub')),
        subIn),
      h('div', {},
        sw('title', t('pscript.optTitle')),
        sw('cast', t('pscript.optCast')),
        sw('dirs', t('pscript.optDirs')),
        sw('mine', t('pscript.optMine'), script.myRoles.length ? null : t('pscript.optMineNone'), !script.myRoles.length),
        sw('breaks', t('pscript.optBreaks')),
        sw('numbers', t('pscript.optNumbers')))),
    h('div', { class: 'row', style: { marginTop: '14px' } },
      btn(t('pscript.printBtn'), () => doPrint(), { cls: 'btn-primary', icon: 'file' }),
      h('a', { class: 'btn btn-ghost', href: '#/script/' + script.id }, t('pscript.back'))),
    h('p', { class: 'small muted', style: { marginBottom: 0 } }, t('pscript.tip')));

  root.append(pageStyle, panel, h('div', { class: 'section-title no-print' }, t('pscript.preview')), wrap);

  function render() {
    paper.replaceChildren(buildDoc(script, o));
    paper.className = 'sp-paper sp-paper-' + o.style;
    pageStyle.textContent = pageCss(o.style, script.title, !!o.title && (o.style === 'pro' || o.style === 'fancy'));
    fit();
  }
  // the preview is a real A4 width, scaled down to fit the screen
  function fit() {
    paper.style.zoom = '';
    const avail = wrap.clientWidth;
    const w = paper.offsetWidth;
    if (avail && w > avail) paper.style.zoom = String(Math.max(0.3, (avail - 2) / w));
  }
  function doPrint() {
    if (!paper.textContent.trim()) { toast(t('pscript.empty')); return; }
    setTimeout(() => window.print(), 60);
  }
  const before = () => { paper.style.zoom = ''; };
  window.addEventListener('resize', fit);
  window.addEventListener('beforeprint', before);
  window.addEventListener('afterprint', fit);
  renderTiles();
  render();
  return () => {
    window.removeEventListener('resize', fit);
    window.removeEventListener('beforeprint', before);
    window.removeEventListener('afterprint', fit);
  };
}
