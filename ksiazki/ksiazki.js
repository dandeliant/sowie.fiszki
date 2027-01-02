/* 📚 /ksiazki — półka 3D i czytnik książek z domeny publicznej (słowo po kliknięciu → polskie znaczenie).
   Teksty: ksiazki/<id>.js (docs/ksiazki/tekst.mjs), słownik: ksiazki/slowa.js (docs/ksiazki/slowa.mjs).
   Miejsce w tekście = { c: rozdział, b: blok (-1 = tytuł), o: znak } — numery stron zależą od ekranu. Opis: docs/FUNKCJE.md „📚 Książki po angielsku”. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ic = n => '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), low = s => s.toLowerCase().replace(/’/g, "'");
const pln = (n, a, b, c) => n + ' ' + (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const ls = { g(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, s(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const K = window.SF_KSIAZKI = window.SF_KSIAZKI || {};

const META = {
  alice: { lines: ['Alice’s Adventures', 'in Wonderland'], title: 'Alice’s Adventures in Wonderland', pl: 'Alicja w Krainie Czarów', author: 'Lewis Carroll', year: 1865, n: 12, pre: 'a', lang: 'en-GB', t: .172, x: -.235, px: -.17, s: .97, icon: '📕', color: '#f783ac',
    d: 'Alicja wskakuje za Białym Królikiem do nory i trafia do świata, w którym nic nie jest normalne.', m: ['12 rozdziałów', 'poziom B1–B2', '41 rysunków z 1865 roku', 'lektor brytyjski'] },
  oz: { lines: ['The Wonderful', 'Wizard of Oz'], title: 'The Wonderful Wizard of Oz', pl: 'Czarnoksiężnik z Krainy Oz', author: 'L. Frank Baum', year: 1900, n: 24, pre: 'o', lang: 'en-US', t: .2, x: .205, px: .067, s: 1, icon: '📗', color: '#06d6a0',
    d: 'Trąba powietrzna porywa dom z Kansas. Dorotka i pies Toto szukają drogi powrotnej.', m: ['24 krótkie rozdziały', 'poziom A2–B1', 'prosty język', 'lektor amerykański'] }
};
const IDS = Object.keys(META), img = (id, c, m) => '/ksiazki/img/' + META[id].pre + (c + 1) + (m ? '-m' : '') + '.webp';

// ── konto i zapis: kto jest zalogowany, tak samo jak w /slownik ──
const user = (() => { try { const u = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; return u === '__guest__' ? '' : u; } catch (e) { return ''; } })();
const KEY = 'sf_ksiazki_' + (user || 'gosc');
const readS = k => { try { const x = JSON.parse(ls.g(k) || 'null'); return x && typeof x === 'object' ? x : null; } catch (e) { return null; } };
const S = Object.assign({ pos: {}, w: {}, opt: {}, del: {} }, readS(KEY));
S.opt = Object.assign({ mode: 'book', fs: 1, font: 'n', th: 'paper', rate: 1, auto: 1 }, S.opt);
const save = () => ls.s(KEY, JSON.stringify(S));
if (user) { const g = readS('sf_ksiazki_gosc'); if (g && g.w && Object.keys(g.w).length) { for (const id of IDS) for (const x of g.w[id] || []) if (!(S.w[id] || []).some(y => low(y.t) === low(x.t))) (S.w[id] = S.w[id] || []).push(x); for (const id of IDS) if (!S.pos[id] && g.pos && g.pos[id]) S.pos[id] = g.pos[id]; g.w = {}; ls.s('sf_ksiazki_gosc', JSON.stringify(g)); save(); setTimeout(() => IDS.forEach(syncBook), 0); } }

// 🎬 ten sam przełącznik co w aplikacji (fiszki_card_anim): '1' / '0', brak = jak w systemie
const sysOff = matchMedia('(prefers-reduced-motion: reduce)');
const anim = () => { const v = ls.g('fiszki_card_anim'); return (v === '1' || (v !== '0' && !sysOff.matches)) && !!Element.prototype.animate; };
const snd = () => ls.g('fiszki_card_sound') !== '0';
function syncAnim() { document.documentElement.classList.toggle('noa', !anim()); $('#noanim').hidden = anim() || ls.g('fiszki_card_anim') === '0'; }
let toastT; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); }

// szelest kartki: krótki szum przez filtr
let AC; function rustle(v = 1) {
  if (!snd()) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const n = AC.sampleRate * .42 | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let y = 0;
    for (let i = 0; i < n; i++) { const p = i / n; y = y * .55 + (Math.random() * 2 - 1) * .45; d[i] = y * Math.pow(Math.sin(Math.PI * Math.pow(p, .62)), 2) * (1 + .7 * Math.sin(p * 46 + Math.sin(p * 90))) * .5; }
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(1500, AC.currentTime); f.frequency.linearRampToValueAtTime(3600, AC.currentTime + .38); g.gain.value = .3 * v;
    s.connect(f); f.connect(g); g.connect(AC.destination); s.start();
  } catch (e) {}
}

// ── wczytywanie ──
const scr = {}; const script = u => scr[u] || (scr[u] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete scr[u]; s.remove(); no(new Error(u)); }; document.head.appendChild(s); }));
const load = id => Promise.all([script('/ksiazki/' + id + '.js'), script('/ksiazki/slowa.js')]).then(() => { prep(K[id]); dict(); return K[id]; });
const plain = b => typeof b === 'string' ? b.replace(/<[^>]+>/g, '') : b.q ? b.q.replace(/<[^>]+>/g, '') : b.v ? b.v.map(l => l ? l[1].replace(/<[^>]+>/g, '') : '').join('\n') : '';
function prep(B) { if (B.ready) return; let n = 0; B.ch.forEach(c => { c.x = c.b.map(plain); c.s = n; c.n = c.x.reduce((a, t) => a + t.length, 0); n += c.n; }); B.n = n; B.ready = true; }
const txtOf = (c, b) => b < 0 ? B.ch[c].t : B.ch[c].x[b] || '';

// ── słownik książek ──
let D = null;
function dict() {
  if (D || !K.slowa) return; D = { W: new Map(), F: new Map(), Z: {} };
  for (const l of K.slowa.w.split('\n')) { const [k, pos, m, base, f] = l.split('|'); if (!k) continue; D.W.set(k, { k, pos, m: m.split('; '), base: base === '1' }); if (f) for (const x of f.split(',')) if (!D.F.has(x)) D.F.set(x, k); }
  for (const id of IDS) { const M = D.Z[id] = new Map(); for (const l of (K.slowa.z[id] || '').split('\n')) { const [s, k, m] = l.split('|'); if (!s) continue; const a = s.split(' '); if (!M.has(a[0])) M.set(a[0], []); M.get(a[0]).push({ a, k: k || s, m }); } }
}
function look(w) {
  const k = low(w), cand = [k]; if (/'s$/.test(k)) cand.push(k.slice(0, -2)); if (/s'$/.test(k)) cand.push(k.slice(0, -1)); if (k.includes('-')) cand.push(k.replace(/-/g, ''), ...k.split('-'));
  for (const c of cand) { const e = D.W.get(c); if (e) return { e, w: c, poss: c !== k && /'s?$/.test(k) }; const f = D.F.get(c); if (f) return { e: D.W.get(f), w: c, poss: c !== k && /'s?$/.test(k) }; }
  return null;
}
const WRD = /[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*’?/gu;
function words(t) { const o = []; for (const m of t.matchAll(WRD)) { let w = m[0]; if (/’$/.test(w) && !/s’$/i.test(w)) w = w.slice(0, -1); o.push({ w, a: m.index, z: m.index + w.length }); } return o; }
function phraseAt(c, b, i, L) {   // najdłuższy zwrot, do którego należy i-te słowo bloku
  const t = txtOf(c, b); let best = null;
  for (let s = Math.max(0, i - 6); s <= i; s++) for (const p of D.Z[id].get(low(L[s].w)) || []) { const e = s + p.a.length - 1; if (e < i || e >= L.length || (best && p.a.length <= best.p.a.length)) continue; let ok = true; for (let j = 1; ok && j < p.a.length; j++) ok = low(L[s + j].w) === p.a[j] && /^\s+$/.test(t.slice(L[s + j - 1].z, L[s + j].a)); if (ok) best = { p, a: L[s].a, z: L[e].z }; }
  return best;
}
// zdania bloku: [od, do]; kropka po Mr., Mrs. i w środku cytatu nie kończy zdania
function sents(t) { const o = []; let a = 0; for (const m of t.matchAll(/[.!?…]+[”’"')\]]*\s+|\n\n/g)) { const e = m.index + m[0].length; if (/\b(Mr|Mrs|Dr|St|Esq)\.\s+$/.test(t.slice(a, e)) || (/^[a-z]/.test(t.slice(e)) && m[0] !== '\n\n')) continue; if (t.slice(a, e).trim()) o.push([a, a + t.slice(a, e).trimEnd().length]); a = e; } if (t.slice(a).trim()) o.push([a, t.trimEnd().length]); return o; }
const sentAt = (c, b, o) => { const t = txtOf(c, b), s = sents(t).find(x => o >= x[0] && o < x[1]) || [0, t.length]; return t.slice(s[0], s[1]).replace(/\s*\n\s*/g, ' '); };

// pasek zgody (consent.js) leży na dole ekranu: półka i strony książki mieszczą się nad nim
function bar() { const e = document.getElementById('sowie-cookie-banner'), h = e && e.style.opacity !== '0' ? e.offsetHeight : 0; if (h === bar.h) return; bar.h = h; document.documentElement.style.setProperty('--cb', h + 'px'); rsH = -999; dispatchEvent(new Event('resize')); }
bar.h = 0; new MutationObserver(bar).observe(document.body, { childList: true }); document.addEventListener('click', e => { if (e.target.id === 'sowie-consent-accept') setTimeout(bar, 30); });

// bardzo niski ekran (telefon poziomo) → zawsze widok czytnika
const LOW = 480, md = () => innerHeight < LOW ? 'er' : S.opt.mode;

// ── półka ──
const orn = c => '<svg class="orn ' + c + '" viewBox="0 0 60 64" aria-hidden="true"><use href="#fl"/></svg>';
const cubo = (id, extra = '') => { const m = META[id]; return '<span class="f bc"></span><span class="f fe"></span><span class="f tp"></span>' + extra
  + '<span class="f sp">' + orn('o1') + '<i class="ln" style="top:14.5%"></i><span class="tt"><span>' + m.lines.join('<br>') + '</span></span><span class="au">' + esc(m.author).replace(/ (?=\S+$)/, '\n') + '</span><i class="ln" style="bottom:28.9%"></i><i class="ln" style="bottom:14.6%"></i>' + orn('o2') + '</span>'
  + '<span class="f cv">' + cover(id) + '</span>'; };
const cover = id => { const m = META[id]; return '<img class="cvi" src="/ksiazki/img/okl-' + id + '.webp" alt="" draggable="false"><span class="cvt" style="font-size:calc(var(--w)*' + (id === 'alice' ? '.082' : '.106') + ')"><b>' + m.lines.join('<br>') + '</b><span>' + esc(m.author) + '</span></span>'; };
function shelf() {
  const rig = $('#rig'), deco = (f, x, s, z, c = '') => '<img class="dec ' + c + '" src="/ksiazki/img/' + f + '.webp" alt="" style="--x:' + x + ';--s:' + s + ';--z:' + z + '">';
  const shade = (x, w, d, z, c = '') => '<i class="sd ' + c + '" style="--x:' + x + ';--w:' + w + ';--d:' + d + ';--z:' + z + '"></i>';
  const stk = (w, h, d, y, b, r) => '<div class="stk h-sm" style="--x:.005;--w:calc(var(--H)*' + w + ');--h:calc(var(--H)*' + h + ');--d:calc(var(--H)*' + d + ');--y:calc(var(--H)*' + y + ');--b:' + b + ';--r:' + r + 'deg;--z:10px"><u></u><s></s><i></i></div>';
  const ph = innerWidth <= 860;
  let h = '', f = '<div class="shw"></div><div class="brd"></div>'
    + shade(ph ? -.365 : -.385, 'calc(var(--H)*.42)', 'calc(var(--H)*.3)', '40px') + shade(.005, 'calc(var(--H)*.66)', 'calc(var(--H)*.5)', '10px', 'h-sm') + shade(ph ? .4 : .42, 'calc(var(--H)*.3)', 'calc(var(--H)*.26)', '10px');
  for (const id of IDS) f += shade(ph ? META[id].px : META[id].x, 'calc(var(--H)*' + META[id].t * 1.1 + ')', 'calc(var(--H)*.78)', '12px');
  h += stk(.62, .1, .46, 0, '#8a4a3a', -4) + stk(.54, .085, .42, .1, '#3d6d6b', 7)
    + deco('sowa', ph ? -.365 : -.385, ph ? .62 : .74, '40px') + '<div class="stk h-sm" style="--x:.005;--w:0px;--h:0px;--y:calc(var(--H)*.185);--z:16px"><img class="dec" src="/ksiazki/img/czajnik.webp" alt="" style="--x:0;--s:.38;--z:0px"></div>' + deco('kwiaty', ph ? .41 : .42, ph ? .78 : .86, '10px');
  for (const id of IDS) { const m = META[id], p = S.pos[id]; h += '<div class="bk b-' + id + '" role="button" tabindex="0" data-id="' + id + '" aria-label="' + esc(m.title + ', ' + m.author + '. ' + m.pl) + '" aria-describedby="tip" style="--x:' + (ph ? m.px : m.x) + ';--s:' + m.s + ';--T:calc(var(--H)*' + m.t + ')">' + cubo(id, p && p.p > 0 ? '<span class="rib"></span>' : '') + '</div>'; }
  $('#rigA').innerHTML = f; $('#rigE').innerHTML = '<div class="edg"></div>'; rig.innerHTML = h;
  if (!shelf.in && anim()) { shelf.in = 1; $$('.bk', rig).forEach((b, i) => b.animate([{ transform: 'translateZ(calc(var(--z0) + 420px)) translateY(-60px) rotateY(-50deg)', opacity: 0 }, { opacity: 1, offset: .35 }, {}], { duration: 1150, delay: 120 + i * 160, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' })); }
}
let hov = null, hovT;
function tip(id, on) {
  const T = $('#tip'), b = id && $('.bk[data-id=' + id + ']'); clearTimeout(hovT);
  if (!on) { hovT = setTimeout(() => { $$('.bk.on').forEach(x => x.classList.remove('on')); T.classList.remove('on'); hov = null; }, 140); return; }
  if (hov === id) return; hov = id; $$('.bk.on').forEach(x => x !== b && x.classList.remove('on')); b.classList.add('on'); load(id).catch(() => {});
  const m = META[id], p = S.pos[id], nw = (S.w[id] || []).length, pc = p ? Math.round(p.p * 100) : 0;
  T.className = 'tip b-' + id; T.innerHTML = '<h2 lang="en">' + esc(m.title) + '</h2><p class="pl">' + esc(m.pl) + ' · ' + esc(m.author) + ', ' + m.year + '</p><p class="d">' + esc(m.d) + '</p><div class="m">' + m.m.map(x => '<span>' + x + '</span>').join('') + '</div>'
    + (p && p.p > 0 ? '<div class="pr">Czytasz rozdział ' + (p.c + 1) + ' · ' + pc + '%' + (nw ? ' · ' + pln(nw, 'zapisane słówko', 'zapisane słówka', 'zapisanych słówek') : '') + '<i style="--p:' + pc + '%"></i></div>' : '')
    + '<button class="btn" data-open="' + id + '">' + (p && p.p > 0 ? 'Czytaj dalej' : 'Otwórz książkę') + '</button>';
  const sc = $('#scene').getBoundingClientRect(), r = $('.sp', b).getBoundingClientRect(), H = b.offsetHeight, w = H * .75;
  let x = r.left - sc.left + r.width / 2 + w * .43 + 22, rt = false; if (x + 332 > innerWidth - 10) { x = r.left - sc.left - w * .17 - 344; rt = true; }
  T.style.left = x + 'px'; T.style.top = Math.max(-40, r.top - sc.top - 26) + 'px'; T.classList.toggle('lf', rt); requestAnimationFrame(() => T.classList.add('on'));
}

// ── układ strony: wymiary i podział na strony ──
let B = null, id = '', two = true, PW = 0, PH = 0, NS = 12, G = {}, pages = {}, cur = { c: 0, i: 0 }, rdOpen = false;
function layout() {
  const vw = innerWidth, vh = innerHeight - bar.h, av = vh - 58 - 54 - (vh < 700 ? 22 : 34); two = vw >= 900 && vw / vh > 1.12;
  if (two) { PH = Math.min(av, 900); PW = Math.min(Math.round(PH * .735), (vw - 150) / 2); PH = Math.min(PH, PW / .66); } else { PW = Math.min(vw - 18, 600); PH = Math.min(av, PW * 1.86); if (PW > PH * .78) PW = PH * .78; }
  PW = Math.floor(PW / NS) * NS; PH = Math.round(PH);
  const fs = clamp(PW / (two ? 27.5 : 21.5), 15.5, 21) * S.opt.fs, mx = Math.round(PW * (two ? .108 : .07)), mt = Math.round(PH * .078), IH = PH - mt - Math.round(PH * .088);
  G = { fs, mx, mt, IH, IW: PW - mx * 2 };
  for (const e of [$('#rd'), $('#meas'), $('#fly')]) { const s = e.style; s.setProperty('--PW', PW + 'px'); s.setProperty('--PH', PH + 'px'); s.setProperty('--fs', fs + 'px'); s.setProperty('--mx', mx + 'px'); s.setProperty('--mt', mt + 'px'); s.setProperty('--IH', IH + 'px'); s.setProperty('--bf', S.opt.font === 'a' ? 'Andika' : 'Newsreader'); }
  $('#book').classList.toggle('one', !two);
}
const chHead = c => '<div class="chh" data-k="a"><small>Chapter ' + (c + 1) + '</small><h2 data-b="-1" data-o="0">' + B.ch[c].t + '</h2><svg aria-hidden="true"><use href="#bar"/></svg></div>';
function blockHTML(c, full) {   // wszystkie bloki rozdziału; full = widok czytnika (rysunki bez limitu wysokości strony)
  let first = true, prev = 'h'; return chHead(c) + B.ch[c].b.map((b, j) => {
    const at = ' data-b="' + j + '" data-o="0"'; let h, k = 'p';
    if (b.f) { const mh = full ? 560 : Math.round(G.IH * (two ? .6 : .52)), w = Math.min(full ? 460 : G.IW * .94, mh * b.w / b.h); h = '<figure data-k="f" data-b="' + j + '"><img src="/ksiazki/img/' + b.f + '.webp" alt="' + esc(b.a) + '" width="' + Math.round(w) + '" height="' + Math.round(w * b.h / b.w) + '"' + (full ? ' loading="lazy"' : '') + ' draggable="false"></figure>'; k = 'f'; }
    else if (b.v) { const tail = id === 'alice' && c === 2 && b.v.length > 40; h = '<div class="v' + (tail ? ' tail' : '') + '" data-k="v"' + at + '>' + b.v.map((l, n) => l ? '<div class="l" style="--i:' + l[0] + ';--n:' + n + '">' + l[1] + '</div>' : '<div class="sb"></div>').join('\n') + '</div>'; k = 'v'; }
    else if (b.q) h = '<p class="bq" data-k="p"' + at + '>' + b.q + '</p>';
    else { h = '<p class="' + (first ? 'first' : prev !== 'p' ? 'ni' : '') + '" data-k="p"' + at + '>' + b + '</p>'; first = false; }
    if (k !== 'f') prev = k; return h; }).join('');
}
// pierwsza pozycja tekstu w elemencie, która leży w wierszu o górze ≥ y
function posAt(el, y) {
  const w = document.createTreeWalker(el, 4), r = document.createRange(); let n;
  const top = (n, i) => { for (; i < n.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getClientRects(); if (q.length && q[q.length - 1].width > 0) return q[q.length - 1].top; } return -1e9; };
  while ((n = w.nextNode())) { let L = n.length; while (L && /\s/.test(n.data[L - 1])) L--; if (!L || top(n, L - 1) < y - 3) continue; let a = 0, z = L - 1; while (a < z) { const m = (a + z) >> 1; if (top(n, m) >= y - 3) z = m; else a = m + 1; } while (a && !/\s/.test(n.data[a - 1]) && top(n, a - 1) >= y - 3) a--; return [n, a]; }
  return null;
}
function lines(el) { const r = document.createRange(), o = [], mx = parseFloat(getComputedStyle(el).lineHeight) * 1.5; r.selectNodeContents(el); for (const q of [...r.getClientRects()].filter(q => q.width > 1 && q.height < mx).sort((a, b) => a.top - b.top)) { const l = o[o.length - 1]; if (l && q.top < l.top + (l.bottom - l.top) * .5) l.bottom = Math.max(l.bottom, q.bottom); else o.push({ top: q.top, bottom: q.bottom }); } return o; }
function paginate(c) {
  if (pages[c]) return pages[c];
  const M = $('#meas'); M.innerHTML = '<div class="txt" style="width:' + G.IW + 'px">' + blockHTML(c) + '</div>'; const root = M.firstChild, H = G.IH, out = [], pend = [];
  let els = [...root.children], pg = [], used = 0; const ht = e => e.getBoundingClientRect().height;
  const flush = () => { if (!pg.length) return; out.push(pg); pg = []; used = 0; while (pend.length && used + pend[0].h <= H) { const f = pend.shift(); pg.push(f.e); used += f.h; } };
  for (let i = 0; i < els.length; i++) {
    const e = els[i], h = ht(e), k = e.dataset.k, av = H - used + 1;
    if (h <= av) { pg.push(e); used += h; continue; }
    if (k === 'f') { if (!pg.length) { pg.push(e); flush(); } else pend.push({ e, h }); continue; }   // rysunek, który się nie mieści, otwiera następną stronę
    if (k === 'a') { if (pg.length) { flush(); i--; } else { pg.push(e); flush(); } continue; }
    const top = e.getBoundingClientRect().top; let rest = null;
    if (k === 'v') {
      const ch = [...e.children]; let n = 0; while (n < ch.length && ch[n].getBoundingClientRect().bottom - top <= av) n++;
      while (n && !ch[n - 1].textContent) n--; if (n < 2 && pg.length) { flush(); i--; continue; } n = Math.max(n, 1);
      rest = e.cloneNode(false); let nd = ch[n]; const mv = []; while (nd) { mv.push(nd); nd = nd.nextSibling; } mv.forEach(x => rest.appendChild(x));
      while (rest.firstElementChild && !rest.firstElementChild.textContent) { const a = rest.firstElementChild, b = a.nextSibling; e.appendChild(a); if (b) e.appendChild(b); }
    } else {
      const L = lines(e); let n = 0; while (n < L.length && L[n].bottom - top <= av + 2) n++;
      if (L.length - n < 2) n = L.length - 2; if (n < 2 && pg.length) { flush(); i--; continue; } n = clamp(n, 1, L.length - 1);
      const p = L.length > 1 && posAt(e, L[n].top); if (!p) { pg.push(e); flush(); continue; }
      const r = document.createRange(); r.setStart(p[0], p[1]); r.setEnd(e, e.childNodes.length); rest = e.cloneNode(false); rest.appendChild(r.extractContents());
    }
    rest.dataset.o = +e.dataset.o + e.textContent.length; rest.classList.remove('first', 'ni'); rest.classList.add('cont'); e.after(rest); els.splice(i + 1, 0, rest); pg.push(e); flush();
  }
  flush(); while (pend.length) { pg.push(pend.shift().e); flush(); }
  const P = [{ k: 'plate' }].concat(out.map(a => ({ k: 't', h: a.map(e => e.outerHTML).join(''), fr: a.map(e => e.dataset.k === 'a' ? [-1, 0] : [+e.dataset.b, +(e.dataset.o || 0), (+(e.dataset.o || 0)) + e.textContent.length]) })), [{ k: 'end' }]);
  if (two && P.length % 2) P.push({ k: 'next' });
  M.textContent = ''; return pages[c] = P;
}
const secs = () => B.ch.length, FRONT = -1;
function plist(c) { if (c === FRONT) return two ? [{ k: 'ep' }, { k: 'title' }] : [{ k: 'title' }]; if (c === secs()) return two ? [{ k: 'fin' }, { k: 'ep' }] : [{ k: 'fin' }]; return paginate(c); }
function pageOf(c, b, o) { const P = plist(c); let r = 1; for (let i = 0; i < P.length; i++) { const f = P[i].fr; if (!f) continue; for (const x of f) if (x[0] === b && o >= x[1] && o < (x[2] || 1e9)) return i; if (f.some(x => x[0] >= 0 && x[0] <= b)) r = i; } return r; }
const spread = i => two ? i - i % 2 : i;

// zawartość jednej strony
function pageHTML(c, i, side) {
  const p = plist(c)[i], cl = 'pg ' + side; if (!p) return '<div class="' + cl + '"></div>'; const m = META[id];
  if (p.k === 'ep') return '<div class="' + cl + ' endp"></div>';
  if (p.k === 'title') return '<div class="' + cl + '"><div class="in tpg"><svg class="orn" viewBox="0 0 60 64" aria-hidden="true"><use href="#fl"/></svg><h2 lang="en">' + esc(m.title) + '</h2><p class="by" lang="en">' + esc(m.author) + ', ' + m.year + '</p><p class="how2">Kliknij dowolne angielskie słowo, np. <span class="ex" lang="en">' + (id === 'alice' ? 'rabbit' : 'scarecrow') + '</span>, a pokaże się polskie znaczenie. Strony przewrócisz strzałkami albo przeciągając kartkę.</p><button class="btn" data-a="' + (S.pos[id] && S.pos[id].p > 0 ? 'resume">Wróć do swojej strony' : 'next">Zacznij czytać') + '</button></div></div>';
  if (p.k === 'plate') return '<div class="' + cl + ' plate"><img src="' + img(id, c) + '" alt="Ilustracja do rozdziału ' + (c + 1) + '" draggable="false"><div class="cap"><i>Chapter ' + (c + 1) + '</i><b lang="en">' + B.ch[c].t + '</b></div></div>';
  if (p.k === 't') return '<div class="' + cl + '"><div class="rh" lang="en">' + (i === 1 ? '' : side === 'L' ? esc(m.title) : B.ch[c].t) + '</div><div class="in txt" lang="en" data-c="' + c + '">' + p.h + '</div><div class="pn">' + num(c, i) + '</div></div>';
  if (p.k === 'end') return '<div class="' + cl + '"><div class="in">' + endHTML(c) + '</div><div class="pn">' + num(c, i) + '</div></div>';
  if (p.k === 'next') return '<div class="' + cl + '"><div class="in nxc">' + (c + 1 < secs() ? '<img src="' + img(id, c + 1) + '" alt="" draggable="false"><small>Następny rozdział</small><b lang="en">' + B.ch[c + 1].t + '</b>' : '<svg width="120" viewBox="0 0 60 64" fill="var(--dc)" aria-hidden="true"><use href="#fl"/></svg>') + '</div></div>';
  return '<div class="' + cl + '"><div class="in tpg"><svg class="orn" viewBox="0 0 60 64" aria-hidden="true"><use href="#fl"/></svg><h2 lang="en">The End</h2><p class="how2">Cała książka po angielsku za Tobą. Brawo!' + ((S.w[id] || []).length ? ' Po drodze ' + ((S.w[id] || []).length === 1 ? 'zapisane jest 1 słówko.' : 'uzbierało się ' + pln(S.w[id].length, 'słówko', 'słówka', 'słówek') + '.') : '') + '</p><button class="btn" data-a="words">Moje słówka</button><button class="btn q" data-a="close">Odłóż na półkę</button></div></div>';
}
const num = (c, i) => { let n = two ? 2 : 1; for (let k = 0; k < c; k++) { if (!pages[k]) return ''; n += pages[k].length; } return n + i + 1; };
const total = () => { let n = two ? 4 : 2; for (let k = 0; k < secs(); k++) { if (!pages[k]) return 0; n += pages[k].length; } return n; };
const keyWords = c => ((K.slowa.r[id] || [])[c] || '').split(',').filter(Boolean).map(x => { const [f, k, b] = x.split(':'); return { f, k, b: +b, e: D.W.get(k) }; }).filter(x => x.e);
function endHTML(c) {
  const room = Math.max(4, Math.floor((G.IH - PW * .07 - 170) / 40)), kw = keyWords(c).slice(0, clamp(room, 4, 10));
  return '<div class="endw" data-c="' + c + '"><h3>Słówka z rozdziału ' + (c + 1) + '</h3><p>Stuknij plus, żeby dodać je do swoich fiszek.</p><ul>' + kw.map(x => '<li><button class="sb2" data-say="' + esc(x.k) + '" aria-label="Posłuchaj: ' + esc(x.k) + '">' + ic('say') + '</button><b lang="en">' + esc(x.k) + '</b><span>' + esc(x.e.m[0]) + '</span>' + addBtn(x.k, x.e.m[0], c, x.b, x.f) + '</li>').join('') + '</ul><div class="rw"><button class="btn" data-a="quiz">Sprawdź się</button><button class="btn q" data-a="nextch">' + (c + 1 < secs() ? 'Następny rozdział' : 'Zakończenie') + '</button></div></div>';
}
const has = t => (S.w[id] || []).some(x => low(x.t) === low(t));
const addBtn = (t, p, c, b, f) => { const on = has(t); return '<button class="sb2' + (on ? ' on' : '') + '" data-add="' + esc(t) + '" data-pl="' + esc(p) + '" data-at="' + c + ',' + b + '" data-f="' + esc(f || t) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Usuń z moich słówek: ' : 'Dodaj do moich słówek: ') + esc(t) + '">' + ic(on ? 'ok' : 'plus') + '</button>'; };

// ── pokazanie rozkładówki ──
let amb = -2;
function ambient(c) { const k = clamp(c, 0, secs() - 1); if (amb === k) return; amb = k; const [a, b] = $$('.amb'), n = a.classList.contains('on') ? b : a, o = n === a ? b : a; n.style.backgroundImage = 'url(' + img(id, k, 1) + ')'; n.classList.add('on'); o.classList.remove('on'); }
function shell() { $('#book').innerHTML = '<div class="bdL"></div><div class="bdR"></div><div class="stL"></div><div class="stR"></div><div class="slot"></div><div class="csh l"></div><div class="csh r"></div><div class="crn"></div>'; }
function setSlot(c, i) { const s = $('#book .slot'); s.innerHTML = two ? pageHTML(c, i, 'L').replace('pg L', 'pg L pL') + pageHTML(c, i + 1, 'R').replace('pg R', 'pg R pR') : pageHTML(c, i, 'R').replace('pg R', 'pg R pR'); return s; }
function show(c, i) {
  hidePop(); i = spread(clamp(i, 0, plist(c).length - 1)); cur = { c, i }; setSlot(c, i); after();
}
function after() {
  const { c, i } = cur, P = plist(c); ambient(c); marks();
  const t = total(), at = where(), pr = at.p; $('#book').style.setProperty('--sl', (2 + pr * 11).toFixed(1) + 'px'); $('#book').style.setProperty('--sr', (13 - pr * 11).toFixed(1) + 'px');
  $('#rNm').textContent = c < 0 ? META[id].title : c >= secs() ? 'The End' : (c + 1) + '. ' + B.ch[c].t;
  setPos(pr, c < 0 ? 'Strona tytułowa' : c >= secs() ? 'Koniec' : t ? 'strona ' + num(c, i) + ' z ' + t : 'rozdział ' + (c + 1));
  $('.nav.pv').disabled = c === FRONT && i === 0; $('.nav.nx').disabled = c === secs() && spread(i) + (two ? 2 : 1) >= P.length;
  if (c >= 0) { S.pos[id] = { c: at.c, b: at.b, o: at.o, p: at.p }; S.last = id; save(); }
}
function setPos(p, t) { const r = $('#rng'); r.value = Math.round(p * 1000); r.style.setProperty('--p', p * 100 + '%'); r.setAttribute('aria-valuetext', t); $('#pos').textContent = t; }
function where() {   // miejsce w tekście odpowiadające widocznym stronom
  const c = clamp(cur.c, 0, secs() - 1), C = B.ch[c]; if (cur.c < 0) return { c: 0, b: -1, o: 0, p: 0 }; if (cur.c >= secs()) return { c, b: C.b.length - 1, o: 0, p: 1 };
  const P = plist(c); let f = null, last = false; for (let i = cur.i; i < Math.min(P.length, cur.i + (two ? 2 : 1)); i++) { if (P[i].fr && !f) f = P[i].fr.find(x => x[2] > x[1]) || P[i].fr[0]; if (P[i].k === 'end' || P[i].k === 'next') last = true; }
  const b = f ? f[0] : last ? C.b.length - 1 : -1, o = f ? f[1] : 0, n = C.x.slice(0, Math.max(0, b)).reduce((a, t) => a + t.length, 0) + o;
  return { c, b, o: last && !f ? txtOf(c, b).length : o, p: clamp((C.s + (last && !f ? C.n : n)) / B.n, .0005, 1), e: last && !f };
}
function nextPos(d) { const n = two ? 2 : 1; let { c, i } = cur; i += d * n; if (i < 0) { c--; if (c < FRONT) return null; i = spread(plist(c).length - 1); } else if (i >= plist(c).length) { c++; if (c > secs()) return null; i = 0; } return { c, i }; }

// ── przewracanie kartki ──
// Kartka = NS pasów, każdy przyczepiony do poprzedniego; brzeg wyprzedza grzbiet, więc papier się wygina.
let leaf = null;
const eio = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
function mkLeaf(front, back) {
  const w = PW / NS, root = document.createElement('div'), st = []; root.className = 'leaf'; let par = root;
  for (let k = 0; k < NS; k++) {
    const s = document.createElement('div'); s.className = 'st'; s.style.cssText = 'width:' + w + 'px;left:' + (k ? w : 0) + 'px';
    s.innerHTML = '<div class="sf" style="left:0;width:' + (w + (k < NS - 1 ? .7 : 0)) + 'px">' + front + '<u></u></div><div class="sf bb" style="left:' + (k ? -.7 : 0) + 'px;width:' + (w + (k ? .7 : 0)) + 'px">' + back + '<u></u></div>';
    const [f, b] = s.children; f.firstChild.style.left = -k * w + 'px'; b.firstChild.style.left = -(PW - (k + 1) * w) + 'px';
    par.appendChild(s); st.push({ s, f: f.lastChild, b: b.lastChild }); par = s;
  }
  return { root, st };
}
function bend(L, t) {
  const o = -180 * eio(clamp(t * 1.22, 0, 1)), n = -180 * eio(clamp(t * 1.22 - .22, 0, 1)), d = (o - n) / (NS - 1);
  L.st.forEach((x, k) => { x.s.style.transform = 'rotateY(' + (k ? d : n).toFixed(3) + 'deg)'; const a = Math.abs(n + d * k) * Math.PI / 180; x.f.style.opacity = (.34 * Math.sin(Math.min(a, Math.PI / 2)) + Math.max(0, -Math.cos(a)) * .1).toFixed(3); x.b.style.opacity = (a < Math.PI / 2 ? .4 : .34 * Math.sin(a) * (1 + .3 * Math.cos(a))).toFixed(3); });
  $('.csh.r').style.opacity = (Math.sin(Math.PI * Math.min(t * 1.15, 1)) * .75 * (t < .6 ? 1 : 2.5 - 2.5 * t)).toFixed(3); $('.csh.l').style.opacity = (t > .45 ? Math.sin(Math.PI * t) * .8 : 0).toFixed(3);
  L.t = t;
}
const settle = async el => { await Promise.race([Promise.all($$('img', el).map(i => i.decode ? i.decode().catch(() => {}) : 0)), new Promise(r => setTimeout(r, 160))]); };
function startFlip(d, target) {   // d = 1 dalej, -1 wstecz; target = dowolne miejsce (spis, suwak), bez niego sąsiednia rozkładówka
  const to = target || nextPos(d); if (!to || leaf) return null; hidePop();
  const a = d > 0 ? cur : to, b = d > 0 ? to : cur;   // a = wcześniejsza rozkładówka
  const L = mkLeaf(pageHTML(a.c, a.i + (two ? 1 : 0), 'R'), two ? pageHTML(b.c, b.i, 'L') : '<div class="pg L"></div>'); L.d = d; L.to = to; L.from = cur; bend(L, d > 0 ? 0 : 1); $('#book').appendChild(L.root);
  const s = $('#book .slot'); s.innerHTML = two ? pageHTML(a.c, a.i, 'L').replace('pg L', 'pg L pL') + pageHTML(b.c, b.i + 1, 'R').replace('pg R', 'pg R pR') : pageHTML(b.c, b.i, 'R').replace('pg R', 'pg R pR');
  ambient(to.c); return leaf = L;
}
function runFlip(L, goal, ms) {
  return new Promise(res => { const t0 = performance.now(), a = L.t; if (goal !== (L.d > 0 ? 0 : 1)) rustle(); const f = async now => { const p = clamp((now - t0) / ms, 0, 1); bend(L, a + (goal - a) * (1 - Math.pow(1 - p, 2.1))); if (p < 1) return requestAnimationFrame(f);
    const done = (goal === 1) === (L.d > 0); cur = done ? L.to : L.from; const s = setSlot(cur.c, cur.i); await settle(s); L.root.remove(); $$('.csh').forEach(x => x.style.opacity = 0); leaf = null; after(); res(done); }; requestAnimationFrame(f); });
}
async function go(d) {
  if (leaf) return; if (md() === 'er') return erChap(d);
  if (!anim()) { const to = nextPos(d); if (to) { show(to.c, to.i); rustle(.7); } return; }
  const L = startFlip(d); if (L) await runFlip(L, d > 0 ? 1 : 0, 900);
}
async function goTo(c, b, o) {   // skok do miejsca: jedna kartka w dobrą stronę
  if (md() === 'er') return erShow(c, b, o);
  while (leaf) await new Promise(r => setTimeout(r, 40));
  const i = spread(c < 0 || c >= secs() || b === 'plate' ? 0 : pageOf(c, b, o)); if (c === cur.c && i === cur.i) return;
  if (!anim()) return show(c, i); const d = c > cur.c || (c === cur.c && i > cur.i) ? 1 : -1, L = startFlip(d, { c, i }); if (L) await runFlip(L, d > 0 ? 1 : 0, 900);
}

// reszta rozdziałów liczy się w przerwach — dopiero wtedy znamy numery stron
let bgT; function countAll() { clearTimeout(bgT); const v = pages, step = () => { if (v !== pages || !rdOpen) return; if (leaf || md() === 'er') { bgT = setTimeout(step, 400); return; } const c = B.ch.findIndex((_, k) => !pages[k]); if (c < 0) { if (!leaf) { $$('#book .slot .pn').forEach((e, n) => { const i = cur.i + (two && !$('.pL .pn') ? 1 : n); e.textContent = num(cur.c, i); }); after(); } return; } paginate(c); bgT = setTimeout(step, 30); }; bgT = setTimeout(step, 250); }

// ── otwieranie i zamykanie ──
let busy = false;
async function open(bid, fromShelf) {
  if (busy || rdOpen) return; busy = true; tip(null, false); const bk = $('.bk[data-id=' + bid + ']'), sp = bk && $('.sp', bk).getBoundingClientRect(); const on = bk && bk.classList.contains('on');
  try { await Promise.race([Promise.all([load(bid), document.fonts.load('18px Newsreader'), document.fonts.load('italic 18px Newsreader'), document.fonts.load('18px Caprasimo'), S.opt.font === 'a' ? document.fonts.load('18px Andika') : 0]), new Promise((_, n) => setTimeout(() => n(new Error('czas')), 20000))]); } catch (e) { busy = false; toast('Nie udało się wczytać książki. Sprawdź internet i spróbuj jeszcze raz.'); return; }
  id = bid; B = K[bid]; pages = {}; amb = -2; layout(); const R = $('#rd'); R.className = 'b-' + bid; $('#pop').className = 'b-' + bid; R.dataset.th = S.opt.th; pattern(R); document.body.classList.add('lock'); syncMode(); syncWords(); shell();
  const p = S.pos[bid], at = p && p.p > .001 ? { c: p.c, i: spread(pageOf(p.c, p.b, p.o)) } : { c: FRONT, i: 0 };
  if (fromShelf) { try { history.pushState({ b: bid }, '', '/ksiazki/' + bid); } catch (e) {} }
  document.title = META[bid].title + ' — czytaj po angielsku z tłumaczeniem · Sowie Fiszki';
  if (md() === 'er') { R.hidden = false; rdOpen = true; erShow(p ? p.c : 0, p ? p.b : -1, p ? p.o : 0); if (anim()) R.animate([{ opacity: 0 }, { opacity: 1 }], 400); busy = false; $('#er').focus({ preventScroll: true }); countAll(); return; }
  show(at.c, at.i); R.hidden = false; rdOpen = true;
  if (anim() && sp) await flyOpen(bid, sp, on, bk);
  busy = false; countAll(); pull(bid);
}
function pattern(R) { const c = id === 'alice' ? '%23f5b33f' : '%23f5b33f'; R.style.setProperty('--pat', "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='84' height='92' viewBox='-12 -14 84 92' fill='" + c + "' fill-opacity='.42'%3E%3Cpath d='M30 63V40c-9-3-14-12-12-24 3 3 6 5 8 9 0-9 1-16 4-23 3 7 4 14 4 23 2-4 5-6 8-9 2 12-3 21-12 24Z'/%3E%3Cpath d='M27 60C15 61 6 55 3 43c12-1 21 5 24 17ZM33 60c12 1 21-5 24-17-12-1-21 5-24 17Z'/%3E%3C/svg%3E\")"); }
const flyBook = bid => { const f = $('#fly'), T = Math.round(PH * META[bid].t); f.innerHTML = '<div class="bk b-' + bid + '" style="--h:' + (PH + 18) + 'px;--w:' + (PW + 11) + 'px;--T:' + T + 'px;width:' + T + 'px;height:' + (PH + 18) + 'px">' + cubo(bid) + '</div>'; f.hidden = false; return { el: f.firstChild, T }; };
function geo() { const r = $('#book').getBoundingClientRect(), W = PW + 11; return { cx: two ? r.left + r.width / 2 - W / 2 : r.left - 4, cy: r.top - 9, W, sh: two ? W / 2 : 0, ccx: innerWidth / 2 }; }
// półka → środek ekranu (grzbiet obraca się na okładkę) → okładka się otwiera
async function flyOpen(bid, sp, on, bk) {
  const R = $('#rd'), bar = $$('.rt,.rb,.nav'), book = $('#book'), g = geo(), { el, T } = flyBook(bid), H = PH + 18, s0 = sp.height / H, end = { x: (two ? innerWidth / 2 : g.cx + g.W / 2) - T / 2, y: g.cy };
  const st = (x, y, z, s, a, rz) => 'translate3d(' + x + 'px,' + y + 'px,' + z + 'px) scale3d(' + s + ',' + s + ',' + s + ') rotateY(' + a + 'deg) rotateZ(' + rz + 'deg)';
  const x0 = sp.left + sp.width / 2 - T / 2, y0 = sp.top + sp.height / 2 - H / 2;
  book.style.visibility = 'hidden'; bk.style.visibility = 'hidden'; bar.forEach(e => e.style.opacity = 0);
  R.animate([{ background: 'rgba(26,16,20,0)' }, { background: '#1a1014' }], { duration: 700, easing: 'ease-out' }); const A = $$('.amb').map(a => a.animate([{ opacity: 0 }, {}], { duration: 900 }));
  rustle(.5);
  await el.animate([{ transform: st(x0, y0, 0, s0, on ? -33 : 0, 0), easing: 'cubic-bezier(.35,0,.3,1)' }, { transform: st(x0 * .55 + end.x * .45, Math.min(y0, end.y) - 10, 120, s0 * .5 + .44, -58, -5), offset: .5, easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: st(end.x, end.y, -T / 2, 1, -90, 0) }], { duration: 1050, fill: 'forwards' }).finished;
  await coverTurn(bid, true, 950); bar.forEach(e => { e.style.opacity = ''; e.animate([{ opacity: 0 }, {}], 350); }); bk.style.visibility = '';
}
async function coverTurn(bid, opening, ms) {
  const book = $('#book'), g = geo(), inner = two ? (setLeft => setLeft ? setLeft.outerHTML.replace(' pL', '') : '<div class="pg L endp"></div>')($('#book .pL')) : '<div class="pg L endp"></div>';
  const c = document.createElement('div'); c.className = 'clf b-' + bid; c.style.setProperty('--w', PW + 11 + 'px'); c.innerHTML = '<div>' + cover(bid) + '<i style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(0,0,0,.4),rgba(255,255,255,.16) 3.5%,rgba(0,0,0,.22) 6%,transparent 10%)"></i></div><div class="cb">' + inner + '</div>';
  book.appendChild(c); await settle(c); const L = [$('.bdL', book), $('.stL', book), $('.pL', book)].filter(Boolean); L.forEach(e => e.style.visibility = 'hidden'); book.style.visibility = ''; $('#fly').hidden = true; $('#fly').innerHTML = '';
  const k = [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(-180deg)' }], x = [{ transform: 'translateX(' + -g.sh + 'px)' }, { transform: 'translateX(0)' }], o = { duration: ms, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' }; if (!opening) { k.reverse(); x.reverse(); }
  rustle(.9); const a = c.animate(k, o), b = book.animate(x, o); await a.finished;
  if (opening) { L.forEach(e => e.style.visibility = ''); await new Promise(r => requestAnimationFrame(r)); c.remove(); b.cancel(); } return () => { c.remove(); b.cancel(); L.forEach(e => e.style.visibility = ''); };
}
async function close(nohist) {
  if (!rdOpen || busy) return; busy = true; while (leaf) await new Promise(r => setTimeout(r, 40)); ttsStop(); hidePop(); $('#set').hidden = true; const bid = id, R = $('#rd'), wasBook = md() === 'book';
  if (!nohist) { try { history.pushState({}, '', '/ksiazki'); } catch (e) {} } document.title = T0; shelf(); const bk = $('.bk[data-id=' + bid + ']');
  if (anim() && wasBook) {
    const bar = $$('.rt,.rb,.nav'); bar.forEach(e => e.style.opacity = 0); const clean = await coverTurn(bid, false, 620), g = geo(), { el, T } = flyBook(bid), H = PH + 18; clean(); $('#book').style.visibility = 'hidden';
    const sp = $('.sp', bk).getBoundingClientRect(), s0 = sp.height / H, st = (x, y, z, s, a, rz) => 'translate3d(' + x + 'px,' + y + 'px,' + z + 'px) scale3d(' + s + ',' + s + ',' + s + ') rotateY(' + a + 'deg) rotateZ(' + rz + 'deg)';
    bk.style.visibility = 'hidden'; R.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, fill: 'forwards', delay: 120 });
    const ex = (two ? innerWidth / 2 : $('#book').getBoundingClientRect().left - 4 + (PW + 11) / 2) - T / 2, ey = $('#book').getBoundingClientRect().top - 9, x0 = sp.left + sp.width / 2 - T / 2, y0 = sp.top + sp.height / 2 - H / 2;
    await el.animate([{ transform: st(ex, ey, -T / 2, 1, -90, 0), easing: 'cubic-bezier(.4,0,.5,1)' }, { transform: st((ex + x0) / 2, Math.min(y0, ey), 90, s0 * .5 + .42, -50, -4), offset: .48, easing: 'cubic-bezier(.3,0,.2,1)' }, { transform: st(x0, y0, 0, s0, 0, 0) }], { duration: 820, fill: 'forwards' }).finished;
    bk.style.visibility = ''; $('#fly').hidden = true; $('#fly').innerHTML = ''; bar.forEach(e => e.style.opacity = ''); $('#book').style.visibility = ''; R.getAnimations().forEach(a => a.cancel());
  } else if (anim()) await R.animate([{ opacity: 1 }, { opacity: 0 }], 260).finished;
  R.hidden = true; $('#er').innerHTML = ''; $('#book').innerHTML = ''; $$('.amb').forEach(a => a.classList.remove('on')); rdOpen = false; busy = false; document.body.classList.remove('lock'); countWords(); if (bk) bk.focus({ preventScroll: true });
}

// ── widok czytnika: cały rozdział do przewijania ──
function erShow(c, b, o) {
  c = clamp(c, 0, secs() - 1); cur = { c, i: 0 }; hidePop(); const E = $('#er'); ambient(c);
  E.innerHTML = '<div class="txt" lang="en" data-c="' + c + '"><img class="pli" src="' + img(id, c) + '" alt="Ilustracja do rozdziału ' + (c + 1) + '">' + blockHTML(c, 1) + '<div lang="pl">' + endHTML(c) + '</div></div>';
  E.scrollTop = 0; if (b > 0 || (b === 0 && o > 0)) { const el = $('[data-b="' + b + '"]', E); if (el) { const r = rng(c, b, o || 0, (o || 0) + 1, E)[0]; E.scrollTop += (r ? r.getBoundingClientRect().top : el.getBoundingClientRect().top) - E.getBoundingClientRect().top - 40; } } $('#rNm').textContent = (c + 1) + '. ' + B.ch[c].t; erPos(); marks();
}
function erPos() { const E = $('#er'), t = E.getBoundingClientRect().top + 30, C = B.ch[cur.c]; let b = -1, o = 0; for (const e of $$('[data-b]', E)) { const r = e.getBoundingClientRect(); if (r.bottom > t) { b = +e.dataset.b; if (r.top < t && r.height) o = Math.floor(txtOf(cur.c, b).length * (t - r.top) / r.height); break; } b = +e.dataset.b; } const n = C.x.slice(0, Math.max(0, b)).reduce((a, x) => a + x.length, 0) + o, p = clamp((C.s + n) / B.n, .0005, 1); setPos(p, 'rozdział ' + (cur.c + 1) + ' z ' + secs()); S.pos[id] = { c: cur.c, b, o, p }; S.last = id; save(); }
function erChap(d) { const E = $('#er'); if (d > 0 && E.scrollTop + E.clientHeight < E.scrollHeight - 30) { E.scrollBy({ top: E.clientHeight * .88, behavior: anim() ? 'smooth' : 'auto' }); return; } if (d < 0 && E.scrollTop > 20) { E.scrollBy({ top: -E.clientHeight * .88, behavior: anim() ? 'smooth' : 'auto' }); return; } const c = cur.c + d; if (c < 0 || c >= secs()) return; erShow(c, -1, 0); if (anim()) E.animate([{ opacity: 0, transform: 'translateX(' + d * 40 + 'px)' }, {}], { duration: 320, easing: 'ease-out' }); }
function syncMode() { const er = md() === 'er'; $('#stage').hidden = er; $('#er').hidden = !er; $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === md())); }
function setMode(m) { if (m === md()) return; if (m === 'book' && innerHeight < LOW) return toast('Obróć telefon pionowo, żeby zobaczyć książkę.'); const p = S.pos[id] || { c: 0, b: -1, o: 0 }; ttsStop(); S.opt.mode = m; save(); syncMode(); if (m === 'er') erShow(p.c, p.b, p.o); else { layout(); shell(); show(p.c, pageOf(p.c, p.b, p.o)); countAll(); } const el = m === 'er' ? $('#er') : $('#book'); if (anim()) el.animate([{ opacity: 0, transform: 'scale(.97)' }, {}], { duration: 320, easing: 'ease-out' }); }
function relay() { if (!rdOpen) return; const p = Object.assign({}, S.pos[id] || { c: 0, b: -1, o: 0 }), fr = cur.c; hidePop(); pages = {}; layout(); syncMode(); if (md() === 'er') return erShow(p.c, p.b, p.o); shell(); if (fr === FRONT || fr >= B.ch.length) show(fr, 0); else show(p.c, pageOf(p.c, p.b, p.o)); countAll(); }

// ── słowo pod palcem ──
const HL = window.CSS && CSS.highlights && window.Highlight; const hl = (n, r) => { if (!HL) return; r && r.length ? CSS.highlights.set(n, new Highlight(...r)) : CSS.highlights.delete(n); };
const view = () => md() === 'er' ? $('#er') : $('#book .slot');
function rng(c, b, a, z, root = view()) {   // zakresy DOM dla znaków a–z bloku (akapit bywa podzielony na dwie strony)
  const o = []; for (const e of $$('[data-c="' + c + '"] [data-b="' + b + '"]', root)) { const s = +(e.dataset.o || 0), L = e.textContent.length, x = Math.max(a, s) - s, y = Math.min(z, s + L) - s; if (y <= x) continue; const w = document.createTreeWalker(e, 4); let n, p = 0; const r = document.createRange(); let ok = 0; while ((n = w.nextNode())) { const q = p + n.length; if (!(ok & 1) && x < q) { r.setStart(n, x - p); ok |= 1; } if (y <= q) { r.setEnd(n, y - p); ok |= 2; break; } p = q; } if (ok === 3) o.push(r); } return o;
}
function hit(x, y) {
  let n, o; if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { n = p.offsetNode; o = p.offset; } } else if (document.caretRangeFromPoint) { const p = document.caretRangeFromPoint(x, y); if (p) { n = p.startContainer; o = p.startOffset; } }
  if (!n || n.nodeType !== 3) return null; const e = n.parentElement.closest('[data-b]'), t = e && e.closest('[data-c]'); if (!e || !t || !view().contains(e)) return null;
  const r = document.createRange(); r.selectNodeContents(e); r.setEnd(n, o); const at = r.toString().length + +(e.dataset.o || 0), c = +t.dataset.c, b = +e.dataset.b, L = words(txtOf(c, b));
  for (const i of [L.findIndex(w => at >= w.a && at < w.z), L.findIndex(w => at === w.z)]) { if (i < 0) continue; const R = rng(c, b, L[i].a, L[i].z); for (const q of R) for (const k of q.getClientRects()) if (x >= k.left - 4 && x <= k.right + 4 && y >= k.top - 4 && y <= k.bottom + 4) return { c, b, i, L, rect: k }; }
  return null;
}
let popAt = null;
const POS = { n: 'rzeczownik', v: 'czasownik', a: 'przymiotnik', d: 'przysłówek' };
function pop(h) {
  const t = txtOf(h.c, h.b), w = h.L[h.i], e = look(w.w), ph = phraseAt(h.c, h.b, h.i, h.L), P = $('#pop'); popAt = h;
  hl('kp', ph ? rng(h.c, h.b, ph.a, ph.z) : []); hl('kw', rng(h.c, h.b, w.a, w.z));
  const row = (en, sub, m, o, sv, f) => '<div class="r"><button class="sb2" data-say="' + esc(en) + '" aria-label="Posłuchaj: ' + esc(en) + '">' + ic('say') + '</button><div class="tx"><div class="w" lang="en">' + esc(en) + (sub ? '<small lang="pl">' + sub + '</small>' : '') + '</div><div class="m">' + esc(m) + '</div>' + (o ? '<div class="o">' + esc(o) + '</div>' : '') + '</div>' + (sv ? addBtn(sv, m, h.c, h.b, f) : '') + '</div>';
  let H = ''; if (ph) H += row(ph.p.k, t.slice(ph.a, ph.z).toLowerCase().replace(/’/g, "'") !== low(ph.p.k) ? 'zwrot' : '', ph.p.m, '', ph.p.k, t.slice(ph.a, ph.z));
  const shown = /^(I|I’.+)$/.test(w.w) || (e && /^\(?(imię|nazw)/.test(e.e.m[0])) || w.a > 1 && /^\p{Lu}/u.test(w.w) && !/[.!?“‘—]\s*[“‘]?$/.test(t.slice(0, w.a)) ? w.w : w.w.toLowerCase();
  if (e) { const base = e.e.k !== e.w ? 'od: ' + esc(e.e.k) : POS[e.e.pos] || ''; H += row(shown, base, e.e.m[0], e.e.m.slice(1).join('; '), /^\(/.test(e.e.m[0]) ? '' : e.e.k, w.w); } else H += row(shown, '', 'Nie mam jeszcze tego słowa.', '', '', '');
  H += '<div class="ft"><button data-sent="' + h.c + ',' + h.b + ',' + w.a + '">' + ic('say') + 'Całe zdanie</button>' + (e && e.e.base ? '<a href="/slownik/' + encodeURIComponent(e.e.k) + '" target="_blank" rel="noopener">Więcej w słowniku</a>' : '') + '</div>';
  P.innerHTML = H; P.className = 'b-' + id; const r = h.rect, W = P.offsetWidth, ht = P.offsetHeight, x = clamp(r.left + r.width / 2 - W / 2, 10, innerWidth - W - 10), up = r.top - ht - 14 > 8 || r.top > innerHeight - r.bottom; P.style.left = x + 'px'; P.style.top = (up ? Math.max(8, r.top - ht - 13) : Math.min(innerHeight - ht - 8, r.bottom + 13)) + 'px'; P.style.setProperty('--ax', clamp(r.left + r.width / 2 - x, 20, W - 20) + 'px'); P.classList.add(up ? 'up' : 'dn', 'on');
  if (!tts.on && S.opt.auto) say(ph && ph.p.a.length < 4 ? t.slice(ph.a, ph.z) : w.w);
}
function hidePop() { if (!popAt) return; popAt = null; $('#pop').classList.remove('on'); hl('kw'); hl('kp'); }
function marks() { if (!HL || !rdOpen) return; const keys = new Set((S.w[id] || []).flatMap(x => [low(x.t), low(x.f || x.t)])), R = []; if (keys.size) for (const e of $$('[data-c] [data-b]', view())) { const c = +e.closest('[data-c]').dataset.c, b = +e.dataset.b, s = +(e.dataset.o || 0), z = s + e.textContent.length; if (!z) continue; for (const w of words(txtOf(c, b))) { if (w.z <= s || w.a >= z) continue; const k = low(w.w); if (keys.has(k) || keys.has(D.F.get(k))) R.push(...rng(c, b, w.a, w.z)); } } hl('kz', R); }

// ── lektor ──
let voices = []; const SP = 'speechSynthesis' in window ? speechSynthesis : null; const lv = () => { try { voices = SP.getVoices() || []; } catch (e) {} }; if (SP) { lv(); SP.addEventListener && SP.addEventListener('voiceschanged', lv); }
const voice = l => { let a = voices.filter(v => v.lang.replace('_', '-') === l); if (!a.length) a = voices.filter(v => v.lang.slice(0, 2) === 'en'); return a.find(v => /natural|google|premium|enhanced/i.test(v.name)) || a[0] || null; };
function utt(t, rate) { const u = new SpeechSynthesisUtterance(t), v = voice(META[id || 'alice'].lang); u.lang = META[id || 'alice'].lang; if (v) u.voice = v; u.rate = rate; return u; }
function say(t) { if (!SP) return toast('Ta przeglądarka nie potrafi czytać na głos.'); ttsStop(); SP.cancel(); SP.speak(utt(t.replace(/’/g, "'"), .9)); }
const tts = { on: false };
function ttsStop() { if (!tts.on) return; tts.on = false; tts.k = {}; try { SP.cancel(); } catch (e) {} hl('ks'); hl('kr'); const b = $('#bTts'); b.classList.remove('on'); b.innerHTML = ic('say') + '<span class="lb">Czytaj na głos</span>'; b.setAttribute('aria-label', 'Czytaj na głos'); }
function ttsGo() {
  if (!SP) return toast('Ta przeglądarka nie potrafi czytać na głos.'); hidePop(); SP.cancel(); const p = where2(); tts.on = true; const b = $('#bTts'); b.classList.add('on'); b.innerHTML = ic('stop') + '<span class="lb">Zatrzymaj</span>'; b.setAttribute('aria-label', 'Zatrzymaj czytanie');
  tts.c = p.c; tts.b = p.b; const L = p.b < 0 ? [[0, 1]] : sents(txtOf(p.c, p.b)); tts.s = Math.max(0, L.findIndex(x => x[1] > p.o)); ttsNext();
}
const where2 = () => { if (md() === 'er') return S.pos[id]; if (cur.c < 0) return { c: 0, b: -1, o: 0 }; const w = where(); if (w.e) return { c: Math.min(w.c + 1, secs() - 1), b: -1, o: 0 }; if (w.b === 0 && !w.o) return { c: w.c, b: -1, o: 0 }; return w; };
async function ttsNext() {
  const k = tts.k = {}; while (true) { const n = B.ch[tts.c].b.length; if (tts.b >= n) { tts.c++; tts.b = -1; tts.s = 0; if (tts.c >= secs()) { ttsStop(); return; } } const t = txtOf(tts.c, tts.b), L = t ? sents(t) : []; if (tts.s < L.length) { tts.L = L[tts.s]; tts.t = t; break; } tts.b++; tts.s = 0; }
  const [a, z] = tts.L, vis = () => rng(tts.c, tts.b, a, a + 1).length > 0;
  if (!vis()) { await goTo(tts.c, tts.b, a); if (tts.k !== k || !tts.on) return; }
  const R = rng(tts.c, tts.b, a, z); hl('ks', R); if (md() === 'er' && R[0]) { const E = $('#er'), r = R[0].getBoundingClientRect(), q = E.getBoundingClientRect(); if (r.bottom > q.bottom - 80 || r.top < q.top + 30) E.scrollBy({ top: r.top - q.top - q.height * .25, behavior: anim() ? 'smooth' : 'auto' }); }
  // długie zdanie → krótsze kawałki (głosy sieciowe Chrome urywają się po ok. 15 s)
  const parts = []; let s = a; const src = tts.t.slice(0, z); while (z - s > 210) { const cut = src.slice(s, s + 210), i = Math.max(cut.lastIndexOf('; '), cut.lastIndexOf(': '), cut.lastIndexOf(', '), cut.lastIndexOf('—')); const e = s + (i > 60 ? i + 1 : cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : 210); parts.push([s, e]); s = e; } parts.push([s, z]);
  const one = i => { if (tts.k !== k || !tts.on) return; if (i >= parts.length) { tts.s++; hl('kr'); setTimeout(() => tts.k === k && tts.on && ttsNext(), 130); return; } const [x, y] = parts[i], u = utt(tts.t.slice(x, y).replace(/’/g, "'").replace(/\n/g, ' ').replace(/—/g, ' – '), S.opt.rate); tts.u = u; let turned = false;
    u.onboundary = e => { if (tts.k !== k || e.name === 'sentence') return; const raw = tts.t.slice(x, y), d = raw.slice(0, e.charIndex).split('—').length - 1, at = x + Math.max(0, e.charIndex - d * 2), w = words(tts.t).find(q => q.z > at); if (!w) return; const r = rng(tts.c, tts.b, w.a, w.z); hl('kr', r); if (!r.length && !turned && md() === 'book') { turned = true; goTo(tts.c, tts.b, w.a).then(() => { if (tts.k === k) hl('ks', rng(tts.c, tts.b, a, z)); }); } };
    u.onend = () => one(i + 1); u.onerror = e => { if (tts.k === k && e.error !== 'canceled' && e.error !== 'interrupted') { ttsStop(); toast('Lektor nie odpowiada. Spróbuj jeszcze raz.'); } }; SP.speak(u); }; one(0);
}

// ── moje słówka → własny podręcznik ucznia (#109): jeden na książkę, rozdział książki = rozdział podręcznika ──
function h53(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
const myId = bid => 'my_ks' + bid + h53(user + '|' + bid), mbKey = 'fiszki_mybooks_' + user;
function bookData(bid, old) {   // dokłada zapisane słówka do danych podręcznika; usunięte tutaj znikają, reszta zostaje
  const m = META[bid], d = old && old.units ? JSON.parse(JSON.stringify(old)) : { name: m.title, icon: m.icon, color: m.color, language: 'en', units: [], next: 1 }, del = new Set(S.del[bid] || []);
  for (const u of d.units) u.w = (u.w || []).filter(w => !del.has(low(w.t || '')));
  for (const x of S.w[bid] || []) { const k = 'u' + (x.c + 1); let u = d.units.find(y => y.k === k); if (d.units.some(y => (y.w || []).some(w => low(w.t || '') === low(x.t)))) continue; if (!u) { u = { k, n: ((x.c + 1) + '. ' + (x.n || 'Chapter ' + (x.c + 1))).slice(0, 60), i: m.icon, w: [] }; d.units.push(u); d.units.sort((a, b) => a.k.slice(1) - b.k.slice(1)); } if (u.w.length < 400) u.w.push({ t: x.t, p: x.p, s: x.s || '', sp: '' }); }
  d.next = Math.max(d.next || 1, m.n + 1); return d;
}
const mbRead = () => { try { const x = JSON.parse(ls.g(mbKey) || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
function mbPut(bid, data, dirty) { const L = mbRead(), k = myId(bid), i = L.findIndex(x => x && x.id === k), r = { id: k, data, dirty }; if (i < 0) L.push(r); else L[i] = r; ls.s(mbKey, JSON.stringify(L)); }
let syT = {}; function syncBook(bid) { if (!user) return; const o = mbRead().find(x => x && x.id === myId(bid)); if (!o && !(S.w[bid] || []).length) return; mbPut(bid, bookData(bid, o && o.data), true); clearTimeout(syT[bid]); syT[bid] = setTimeout(() => pull(bid, true), 1400); }
// z bazą: pobierz wiersz (słówka dodane na innym urządzeniu), połącz, zapisz; bez sieci zostaje „dirty” i zapisze to aplikacja
const sess = () => { try { const k = Object.keys(localStorage).find(x => /^sb-.+-auth-token$/.test(x)); return k && JSON.parse(localStorage.getItem(k)).user; } catch (e) { return null; } };
async function pull(bid, push) {
  const u = user && sess(); if (!u) return;
  try {
    await script('/lib/supabase.js'); await script('/supabase-config.js'); const sb = window.supabase, k = myId(bid), q = await sb.from('my_books').select('data').eq('id', k).maybeSingle(); if (q.error) return; const row = q.data && q.data.data;
    if (row) for (const un of row.units || []) for (const w of un.w || []) if (w.t && !(S.del[bid] || []).includes(low(w.t)) && !(S.w[bid] || []).some(x => low(x.t) === low(w.t))) (S.w[bid] = S.w[bid] || []).push({ t: w.t, p: w.p, s: w.s || '', c: Math.max(0, (+un.k.slice(1) || 1) - 1), n: (un.n || '').replace(/^\d+\.\s*/, '') });
    save(); syncWords(); const loc = mbRead().find(x => x && x.id === k), data = bookData(bid, row || (loc && loc.data)); if (!push && !(loc && loc.dirty)) { if (row) mbPut(bid, data, false); return; }
    const r = await sb.from('my_books').upsert({ id: k, owner_id: u.id, data }, { onConflict: 'id' }).select('id'); if (!r.error && r.data && r.data.length) mbPut(bid, data, false); else if (r.error && /LIMIT_BOOKS/.test(r.error.message)) toast('Masz już 30 własnych podręczników, więc słówka z książki zostają tylko tutaj.');
  } catch (e) {}
}
function toggleWord(b) {
  const t = b.dataset.add, [c, bl] = b.dataset.at.split(',').map(Number); S.w[id] = S.w[id] || []; S.del[id] = S.del[id] || [];
  if (has(t)) { S.w[id] = S.w[id].filter(x => low(x.t) !== low(t)); S.del[id].push(low(t)); S.del[id] = S.del[id].slice(-300); toast('Usunięte z Twoich słówek: ' + t); }
  else { const f = b.dataset.f, x = txtOf(c, bl), w = words(x).find(y => low(y.w) === low(f)), o = w ? w.a : Math.max(0, x.toLowerCase().indexOf(f.toLowerCase())); S.w[id].push({ t, p: b.dataset.pl, f: low(f), s: cutS(sentAt(c, bl, o), f), c, n: B.ch[c].t }); S.del[id] = S.del[id].filter(y => y !== low(t)); toast(user ? 'Dodane do Twoich fiszek: ' + t : 'Zapisane na tym urządzeniu: ' + t); }
  save(); syncBook(id); syncWords();
}
const cutS = (s, f) => { if (s.length <= 280) return s; const i = Math.max(0, s.toLowerCase().indexOf(f.toLowerCase())), a = Math.max(0, s.lastIndexOf(' ', i - 110)), z = s.indexOf(' ', Math.min(s.length - 1, i + 130)); return (a ? '…' : '') + s.slice(a, z < 0 ? s.length : z).trim() + (z < 0 ? '' : '…'); };
function syncWords() { $$('[data-add]').forEach(b => { const on = has(b.dataset.add); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.innerHTML = ic(on ? 'ok' : 'plus'); }); countWords(); marks(); }
function countWords() { $('#nW').textContent = IDS.reduce((a, i) => a + (S.w[i] || []).length, 0); $('#nW2').textContent = (S.w[id] || []).length; }

// ── okna ──
const dlg = $('#dlg'); const openD = (h, cl) => { dlg.className = (cl || '') + (id ? ' b-' + id : ''); dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); }; const head = t => '<div class="dh"><h2>' + t + '</h2><button class="ib" data-a="x" aria-label="Zamknij">' + ic('x') + '</button></div>';
function dWords() {
  const ids = rdOpen ? [id] : IDS, n = ids.reduce((a, i) => a + (S.w[i] || []).length, 0);
  let h = head('Moje słówka z książek') + '<div class="db">';
  if (!n) h += '<p class="note">Jeszcze nic tu nie ma. Otwórz książkę, kliknij słowo i stuknij plus w dymku.</p>';
  else if (user) h += '<p class="note">Te słówka są też w Sowich Fiszkach, w „Moich podręcznikach”. Ćwiczysz je fiszkami, quizem, wpisywaniem i w grach.</p>';
  else h += '<p class="note">Słówka są zapisane tylko w tej przeglądarce. Po zalogowaniu same trafią do Twoich fiszek.</p>';
  for (const i of ids) { const L = S.w[i] || []; if (!L.length) continue; if (!rdOpen) h += '<h3 style="font:400 20px var(--disp);margin-top:16px" lang="en">' + esc(META[i].title) + '</h3>'; let c = -1; for (const x of [...L].sort((a, b) => a.c - b.c)) { if (x.c !== c) { h += (c < 0 ? '' : '</ul>') + '<p class="wg">Rozdział ' + (x.c + 1) + '</p><ul class="wl">'; c = x.c; } h += '<li><button class="sb2" data-say="' + esc(x.t) + '" data-l="' + i + '" aria-label="Posłuchaj: ' + esc(x.t) + '">' + ic('say') + '</button><b lang="en">' + esc(x.t) + '</b><span>' + esc(x.p) + '</span><button class="sb2" data-rm="' + esc(x.t) + '" data-l="' + i + '" aria-label="Usuń: ' + esc(x.t) + '">' + ic('x') + '</button></li>'; } h += '</ul>'; if (user) h += '<a class="btn ' + (i === 'alice' ? 'al' : '') + '" style="--k:#1f7a54" href="/app.html#/book/' + myId(i) + '">Ucz się tych słówek</a>'; }
  if (n && !user) h += '<div class="rw2"><a class="btn" href="/login">Zaloguj się</a></div>';
  openD(h + '</div>');
}
function dToc() { openD(head('Spis rozdziałów') + '<div class="db"><div class="cl">' + B.ch.map((c, i) => '<button data-ch="' + i + '"' + (i === cur.c ? ' class="on" aria-current="true"' : '') + '><img src="' + img(id, i, 1) + '" alt="" loading="lazy"><span><small>Rozdział ' + (i + 1) + '</small><b lang="en">' + c.t + '</b></span></button>').join('') + '</div></div>'); const o = $('.cl .on'); if (o) o.scrollIntoView({ block: 'center' }); }
function setPanel() {
  const o = S.opt, sg = (k, a) => '<div class="seg">' + a.map(x => '<button data-o="' + k + '" data-v="' + x[0] + '" aria-pressed="' + (String(o[k]) === String(x[0])) + '">' + x[1] + '</button>').join('') + '</div>';
  $('#set').innerHTML = '<div class="ln2">Litery<div class="seg"><button data-fs="-1" aria-label="Mniejsze litery" style="font-size:15px">A−</button><button data-fs="1" aria-label="Większe litery" style="font-size:20px">A+</button></div></div><div class="ln2">Czcionka' + sg('font', [['n', 'Książkowa'], ['a', 'Prosta']]) + '</div><div class="ln2">Papier' + sg('th', [['paper', 'Jasny'], ['sepia', 'Sepia'], ['night', 'Noc']]) + '</div><div class="ln2">Lektor' + sg('rate', [[.75, 'Wolno'], [1, 'Zwykle'], [1.15, 'Szybko']]) + '</div><div class="ln2">Animacje<div class="seg"><button data-g="anim" data-v="1" aria-pressed="' + anim() + '">Tak</button><button data-g="anim" data-v="0" aria-pressed="' + !anim() + '">Nie</button></div></div><div class="ln2">Szelest kartek<div class="seg"><button data-g="sound" data-v="1" aria-pressed="' + snd() + '">Tak</button><button data-g="sound" data-v="0" aria-pressed="' + !snd() + '">Nie</button></div></div><div class="ln2">Czytaj kliknięte słowo' + sg('auto', [[1, 'Tak'], [0, 'Nie']]) + '</div>';
}
// 🧠 Sprawdź się: zdanie z rozdziału, cztery polskie znaczenia; najpierw słówka zapisane w tym rozdziale
let Q = null; const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function quiz(c) {
  await script('/distractors.js').catch(() => {});
  const kw = keyWords(c), find = f => { for (let b = 0; b < B.ch[c].x.length; b++) { const w = words(B.ch[c].x[b]).find(x => low(x.w) === low(f)); if (w) return { b, o: w.a }; } return null; };
  const mine = (S.w[id] || []).filter(x => x.c === c).map(x => { const q = find(x.f || x.t), e = D.W.get(low(x.t)); return q ? { f: x.f || x.t, k: x.t, m: x.p, pos: e && e.pos, ...q } : null; }).filter(Boolean);
  const rest = mix(kw.map(x => ({ f: x.f, k: x.k, m: x.e.m[0], pos: x.e.pos, ...(find(x.f) || { b: x.b, o: 0 }) }))).filter(x => !mine.some(y => low(y.k) === low(x.k)));
  const L = mix(mine).slice(0, 6).concat(rest).slice(0, 8), pool = kw.map(x => ({ k: x.k, m: x.e.m[0], pos: x.e.pos })); if (L.length < 3) return toast('W tym rozdziale jest za mało słówek na quiz.'); Q = { c, L: mix(L), i: 0, r: [], pool }; quizStep();
}
function wrongs(q) {   // 3 złe znaczenia: ta sama część mowy, najpierw z rozdziału, potem z całej książki
  const same = L => L.filter(x => x.pos === q.pos && x.m !== q.m).map(x => [x.m, x.k]), all = QW[id] || (QW[id] = B.ch.flatMap((_, c) => keyWords(c)).map(x => ({ k: x.k, m: x.e.m[0], pos: x.e.pos }))), near = same(Q.pool), wide = same(all.length ? all : Q.pool);
  let o = []; try { o = window.generateDistractors ? generateDistractors(q.m, near.concat([[q.m, q.k]]), 3, 0, { typos: false, wide: wide.concat([[q.m, q.k]]), prompt: q.k }) || [] : []; } catch (e) {}
  return [...new Set(o.concat(mix(near.map(x => x[0])), mix(wide.map(x => x[0]))))].filter(x => x !== q.m).slice(0, 3);
}
const QW = {};
function quizStep() {
  const q = Q.L[Q.i], dots = '<div class="dots">' + Q.L.map((_, k) => '<i class="' + (k < Q.r.length ? Q.r[k] ? 'g' : 'b' : k === Q.i ? 'c' : '') + '"></i>').join('') + '</div>';
  if (!q) { const g = Q.r.filter(Boolean).length, bad = Q.L.filter((x, k) => !Q.r[k]); openD(head('Rozdział ' + (Q.c + 1) + ' sprawdzony') + '<div class="db qz">' + dots + '<p style="font:400 34px var(--disp);color:var(--dc)">' + g + ' z ' + Q.L.length + '</p>' + (bad.length ? '<p class="q">Warto powtórzyć:</p><ul class="wl">' + bad.map(x => '<li><b lang="en">' + esc(x.k) + '</b><span>' + esc(x.m) + '</span>' + addBtn(x.k, x.m, Q.c, x.b, x.f) + '</li>').join('') + '</ul>' : '<p class="q">Bez żadnej pomyłki. Świetnie!</p>') + '<div class="rw2"><button class="btn" data-a="quiz2">Jeszcze raz</button><button class="btn q" data-a="x">Wróć do książki</button></div></div>'); return; }
  const op = mix([q.m].concat(wrongs(q))), x = txtOf(Q.c, q.b), s = cutS(sentAt(Q.c, q.b, q.o), q.f), i = s.search(new RegExp('(^|[^\\p{L}])' + q.f.replace(/[’']/g, '[’\']').replace(/[-]/g, '\\-') + '($|[^\\p{L}])', 'iu')), a = i < 0 ? -1 : i + (/^\p{L}/u.test(s.slice(i)) && low(s.slice(i, i + q.f.length)) === low(q.f) ? 0 : 1);
  openD(head('Sprawdź się') + '<div class="db qz">' + dots + '<p class="s" lang="en">' + (a < 0 ? esc(s) : esc(s.slice(0, a)) + '<mark>' + esc(s.slice(a, a + q.f.length)) + '</mark>' + esc(s.slice(a + q.f.length))) + '</p><p class="q">Co tu znaczy „<span lang="en">' + esc(q.f) + '</span>”?</p><div class="op">' + op.map(o => '<button data-q="' + esc(o) + '">' + esc(o) + '</button>').join('') + '</div></div>'); Q.a = q.m;
}
function answer(b) { const ok = b.dataset.q === Q.a; Q.r.push(ok); $$('.op button').forEach(x => { x.disabled = true; if (x.dataset.q === Q.a) x.classList.add('ok'); }); if (!ok) b.classList.add('no'); say(Q.L[Q.i].f); const k = Q; setTimeout(() => { if (Q === k && dlg.open) { Q.i++; quizStep(); } }, ok ? 900 : 2200); }

// ── zdarzenia ──
const ACT = {
  close: () => close(), toc: dToc, words: dWords, next: () => { ttsStop(); go(1); }, prev: () => { ttsStop(); go(-1); }, x: () => dlg.close(), tts: () => tts.on ? ttsStop() : ttsGo(),
  set: () => { const p = $('#set'); p.hidden = !p.hidden; $('#bSet').setAttribute('aria-expanded', !p.hidden); if (!p.hidden) setPanel(); }, quiz: () => quiz(cur.c), quiz2: () => quiz(Q.c),
  nextch: () => { ttsStop(); cur.c + 1 < secs() ? md() === 'er' ? erShow(cur.c + 1, -1, 0) : goTo(cur.c + 1, 'plate') : md() === 'er' ? close() : goTo(secs(), 0, 0); }, anim: () => { ls.s('fiszki_card_anim', '1'); syncAnim(); shelf.in = 0; shelf(); }, resume: () => { const p = S.pos[id]; goTo(p.c, p.b, p.o); }
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button,a,[data-id]'); if (!b) { if (!e.target.closest('#set')) $('#set').hidden = true; if (e.target === dlg) dlg.close(); if (popAt && !e.target.closest('#pop') && !e.target.closest('.txt')) hidePop(); return; }
  if (!b.closest('#set') && b.dataset.a !== 'set') $('#set').hidden = true;
  const d = b.dataset; if (popAt && !b.closest('#pop')) hidePop();
  if (d.a && ACT[d.a]) return ACT[d.a]();
  if (d.open) return open(d.open, true);
  if (d.say) { const k = id; if (d.l) id = d.l; say(d.say); id = k; return; }
  if (d.add) return toggleWord(b);
  if (d.rm) { const k = id; id = d.l; S.w[id] = (S.w[id] || []).filter(x => low(x.t) !== low(d.rm)); (S.del[id] = S.del[id] || []).push(low(d.rm)); save(); syncBook(id); id = k; syncWords(); return dWords(); }
  if (d.sent) { const [c, bl, o] = d.sent.split(',').map(Number); return say(sentAt(c, bl, o)); }
  if (d.ch) { dlg.close(); ttsStop(); return md() === 'er' ? erShow(+d.ch, -1, 0) : goTo(+d.ch, 'plate'); }
  if (d.mode) return setMode(d.mode);
  if (d.q) return answer(b);
  if (d.fs) { S.opt.fs = clamp(Math.round((S.opt.fs + d.fs * .1) * 10) / 10, .8, 1.5); save(); return relay(); }
  if (d.o) { const v = d.o === 'rate' || d.o === 'auto' ? +d.v : d.v; S.opt[d.o] = v; save(); setPanel(); if (d.o === 'th') $('#rd').dataset.th = v; if (d.o === 'font') document.fonts.load('18px ' + (v === 'a' ? 'Andika' : 'Newsreader')).then(relay, relay); return; }
  if (d.g) { ls.s(d.g === 'anim' ? 'fiszki_card_anim' : 'fiszki_card_sound', d.v); syncAnim(); return setPanel(); }
});
// półka: mysz / klawiatura wysuwa, dotyk — pierwsze stuknięcie wysuwa, drugie otwiera
const room = $('#scene'); let touch = false; addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true);
room.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('.bk'); if (b) tip(b.dataset.id, true); else if (e.target.closest('#tip')) clearTimeout(hovT); });
room.addEventListener('pointerout', e => { if (e.pointerType !== 'mouse') return; if (e.target.closest('.bk,#tip')) tip(null, false); });
room.addEventListener('focusin', e => { const b = e.target.closest('.bk'); if (b && b.matches(':focus-visible')) tip(b.dataset.id, true); });
room.addEventListener('focusout', e => { if (!e.relatedTarget || !room.contains(e.relatedTarget)) tip(null, false); });
room.addEventListener('click', e => { const b = e.target.closest('.bk'); if (!b) { if (!e.target.closest('#tip')) tip(null, false); return; } if (touch && hov !== b.dataset.id) return tip(b.dataset.id, true); open(b.dataset.id, true); });
room.addEventListener('keydown', e => { const b = e.target.closest('.bk'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(b.dataset.id, true); } });
addEventListener('pointermove', e => { if (rdOpen || e.pointerType !== 'mouse' || !anim()) return; const r = $('#scene').style; r.setProperty('--rx', (e.clientX / innerWidth * 2 - 1).toFixed(3)); r.setProperty('--ry', (1 - e.clientY / innerHeight * 2).toFixed(3)); });

// książka: przeciąganie kartki, stuknięcie w słowo albo w brzeg strony
const stage = $('#stage'); let dr = null;
stage.addEventListener('pointerdown', e => { if (e.button || leaf || e.target.closest('button,a')) return; dr = { x: e.clientX, y: e.clientY, t: performance.now(), lx: e.clientX, v: 0 }; });
addEventListener('pointermove', e => {
  if (!dr) { if (rdOpen && e.pointerType === 'mouse' && md() === 'book') { const r = $('#book').getBoundingClientRect(); $('#book').classList.toggle('hr', !leaf && e.clientX > r.right - 70 && e.clientX < r.right + 4 && e.clientY > r.bottom - 90 && e.clientY < r.bottom + 4); } return; }
  const dx = e.clientX - dr.x; if (!dr.L) { if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - dr.y)) return; if (!anim()) return; ttsStop(); dr.L = startFlip(dx < 0 ? 1 : -1); if (!dr.L) { dr = null; return; } const r = $('#book').getBoundingClientRect(); dr.rc = Math.max(180, dr.L.d > 0 ? dr.x - r.left : r.right - dr.x); dr.x0 = e.clientX; try { stage.setPointerCapture(e.pointerId); } catch (_) {} }
  dr.v = dr.v * .6 + (e.clientX - dr.lx) * .4; dr.lx = e.clientX; dr.tm = performance.now(); const u = clamp(Math.abs(e.clientX - dr.x0) / dr.rc, 0, 1) * ((e.clientX - dr.x0) * dr.L.d < 0 ? 1 : 0), t = Math.acos(1 - 2 * u) / Math.PI; bend(dr.L, dr.L.d > 0 ? t : 1 - t);
});
const up = e => {
  const d = dr; dr = null; if (!d) return;
  if (d.L) { if (performance.now() - d.tm > 90) d.v = 0; const p = d.L.d > 0 ? d.L.t : 1 - d.L.t, go = (p > .32 && d.v * d.L.d < 6) || d.v * d.L.d < -5; runFlip(d.L, go ? (d.L.d > 0 ? 1 : 0) : (d.L.d > 0 ? 0 : 1), go ? 300 + 420 * (1 - p) : 260); return; }
  if (e.type === 'pointercancel') return; const dx = e.clientX - d.x; if (Math.abs(dx) > 30 && !anim()) return ACT[dx < 0 ? 'next' : 'prev'](); if (Math.abs(dx) > 9 || Math.abs(e.clientY - d.y) > 9) return;
  const h = hit(e.clientX, e.clientY); if (h) { if (popAt && popAt.c === h.c && popAt.b === h.b && popAt.i === h.i) return hidePop(); return pop(h); } const was = popAt; hidePop(); if (was) return;
  const r = $('#book').getBoundingClientRect(), z = two ? .1 : .16, q = (e.clientX - r.left) / r.width; if (q > 1 - z && q <= 1.02) ACT.next(); else if (q < z && q >= -.02) ACT.prev();
};
addEventListener('pointerup', up); addEventListener('pointercancel', up);
const er = $('#er'); let ed = null, erT; er.addEventListener('pointerdown', e => { ed = [e.clientX, e.clientY]; }); er.addEventListener('click', e => { if (e.target.closest('button,a') || (ed && Math.hypot(e.clientX - ed[0], e.clientY - ed[1]) > 9) || String(getSelection())) return; const h = hit(e.clientX, e.clientY); h && !(popAt && popAt.b === h.b && popAt.i === h.i) ? pop(h) : hidePop(); });
er.addEventListener('scroll', () => { if (popAt) hidePop(); clearTimeout(erT); erT = setTimeout(() => { if (rdOpen && md() === 'er' && !tts.turning) erPos(); }, 120); }, { passive: true });
const rg = $('#rng'); rg.addEventListener('input', () => { const p = rg.value / 1000, c = Math.max(0, B.ch.findIndex((x, i) => i === secs() - 1 || B.ch[i + 1].s > p * B.n)); rg.style.setProperty('--p', p * 100 + '%'); $('#pos').textContent = 'rozdział ' + (c + 1); });
rg.addEventListener('change', () => { ttsStop(); const n = rg.value / 1000 * B.n, c = Math.max(0, B.ch.findIndex((x, i) => i === secs() - 1 || B.ch[i + 1].s > n)); let r = n - B.ch[c].s, b = 0; while (b < B.ch[c].x.length - 1 && r >= B.ch[c].x[b].length) r -= B.ch[c].x[b++].length; if (n < 40) return md() === 'er' ? erShow(0, -1, 0) : goTo(FRONT, 0, 0); goTo(c, b, Math.floor(r)).then && setTimeout(after2, 1100); }); const after2 = () => { if (rdOpen && !leaf && md() === 'book') after(); };
addEventListener('keydown', e => {
  if (!rdOpen || dlg.open || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape') { if (popAt) hidePop(); else if (!$('#set').hidden) $('#set').hidden = true; else close(); return; } if (e.target === rg) return;
  if (md() === 'er' && /^(ArrowUp|ArrowDown|Home|End)$/.test(e.key)) return; const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key] || (e.key === ' ' && !e.target.closest('button') ? 1 : 0); if (d) { e.preventDefault(); ttsStop(); go(d); }
});
let rsT, rsW = innerWidth, rsH = innerHeight; addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { if (innerWidth === rsW && Math.abs(innerHeight - rsH) < 90 && innerWidth < 860) return; rsW = innerWidth; rsH = innerHeight; if (rdOpen) relay(); else { shelf.in = 1; shelf(); } }, 220); });
addEventListener('popstate', () => { const m = /^\/ksiazki\/(\w+)/.exec(location.pathname), b = m && META[m[1]] ? m[1] : ''; if (!b && rdOpen) close(true); else if (b && !rdOpen) open(b, false); });
addEventListener('pagehide', () => { if (SP) SP.cancel(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && tts.on && innerWidth < 860) ttsStop(); });

const T0 = document.title; syncAnim(); shelf(); countWords();
const st = /^\/ksiazki\/(\w+)/.exec(location.pathname); if (st && META[st[1]]) open(st[1], false); else if (history.replaceState && /^\/ksiazki\/./.test(location.pathname)) history.replaceState({}, '', '/ksiazki');
window.SF_KS = { go, goTo, quiz, keyWords, get cur() { return cur; }, get two() { return two; }, get pages() { return pages; }, plist, total, hit, S, paginate, pageHTML, get G() { return G; }, rng, get busy() { return busy; }, get leaf() { return leaf; }, anim };
})();
