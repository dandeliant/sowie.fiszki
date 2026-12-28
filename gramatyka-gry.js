// ═══════════════════════════════════════════════════════════════
//  🎯 Gry gramatyczne — wspólna część (wehikul-czasu, podium, reakcja-lancuchowa, fabryka-zdan)
//  Gra dostarcza treść i scenę, a moduł: menu z poziomami, zasadę „jak to działa”, licznik, okno wyniku,
//  powtórkę błędów na końcu, podsumowanie, lektora (en-GB, głos z konta), dźwięki i zapis wyniku.
//
//  GG.init({ id, icon, title, sub, rule, how, levels: [{ id, icon, n, d }], start(lvl) })
//  GG.run(tasks, { show(task, repeat), end(stats) → HTML dopisany do podsumowania })
//    run.wrong(html)                — zła odpowiedź: wyjaśnienie, zadanie zostaje na ekranie
//    run.right({ en, pl, note, delay }) — dobra: następne zadanie (samo albo „Dalej”)
//  🌍 ?lang=fr|de|ru|es|it: treść z gry-jezyki/<język>.js — gra podaje cfg.pack = SFL.pack.<gra> ({ T, R, L }), a moduł bierze z niej
//  podtytuł, zasadę i opisy poziomów; lektor mówi w tym języku, a gwiazdki i postęp są osobne dla każdego języka.
//  Punkty: 10 za dobrą odpowiedź za 1. razem (od serii 5 — 15), 5 w powtórce błędów.
//  window.SF_GAME.correct rośnie tylko za 1. razem — z niego game-stats.js liczy XP (z hamulcem tempa).
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';
  window.SF_GAME = { score: 0, correct: 0 };
  const SL = window.SFL || null;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // animacje: ten sam wybór co „🎬 Animacje” w fiszkach (localStorage fiszki_card_anim), a bez wyboru — ustawienie systemu
  let calm = false;
  function readCalm() {
    let v = null; try { v = localStorage.getItem('fiszki_card_anim'); } catch (e) {}
    calm = v === '0' || (v !== '1' && !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches));
    document.documentElement.classList.toggle('gg-calm', calm);
  }
  readCalm();
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[rnd(a.length)];
  const wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));

  // ── pamięć na urządzeniu (osobno dla każdego loginu) ──
  let login = ''; try { login = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) {}
  if (!login || login === '__guest__') login = 'guest';
  let C = null, mem = {};
  const key = () => 'fiszki_gg_' + C.id + (SL ? '-' + SL.l : '') + '_' + login;
  const load = () => { try { mem = JSON.parse(localStorage.getItem(key()) || '{}') || {}; } catch (e) { mem = {}; } };
  const keep = () => { try { localStorage.setItem(key(), JSON.stringify(mem)); } catch (e) {} };
  const flag = (k, v) => { try { if (v === undefined) return localStorage.getItem('fiszki_gg_' + k) !== '0'; localStorage.setItem('fiszki_gg_' + k, v ? '1' : '0'); } catch (e) { return true; } };
  let voiceOn = flag('voice'), sfxOn = flag('sfx');

  // ── lektor: głos i tempo wybrane na koncie (app.html), domyślnie brytyjski ──
  const EN = { 'uk-female-google': ['Google UK English Female'], 'uk-male': ['Google UK English Male', 'Microsoft George', 'Microsoft Ryan'],
    'us-female': ['Google US English', 'Microsoft Zira', 'Microsoft Jenny', 'Microsoft Aria'], 'us-male': ['Microsoft David', 'Microsoft Guy', 'Microsoft Eric'] };
  const RATE = { slow: .7, normal: .88, fast: 1 };
  const SS = window.speechSynthesis;
  let talking = false, talkT = null;
  function voice() {
    let p = null; try { p = JSON.parse(localStorage.getItem('fiszki_voice_pref') || 'null'); } catch (e) {}
    if (SL) return { v: SL.voice(), r: RATE[p && p.rate] || RATE.normal };
    let vs = []; try { vs = SS.getVoices() || []; } catch (e) {}
    let v = null;
    for (const m of (EN[p && p.voice] || EN['uk-female-google'])) { v = vs.find(x => x.name && x.name.includes(m)); if (v) break; }
    return { v: v || vs.find(x => /^en[-_]GB/i.test(x.lang)) || vs.find(x => /^en/i.test(x.lang)) || null, r: RATE[p && p.rate] || RATE.normal };
  }
  function hush() { talking = false; clearTimeout(talkT); try { SS.cancel(); } catch (e) {} }
  function say(t, force) {
    if (!SS || !t || (!voiceOn && !force)) return;
    hush();
    try {
      const u = new SpeechSynthesisUtterance(String(t)), x = voice();
      if (x.v) u.voice = x.v; u.lang = SL ? SL.bcp : x.v ? x.v.lang : 'en-GB'; u.rate = x.r;
      talking = true; u.onend = u.onerror = () => { talking = false; clearTimeout(talkT); };
      talkT = setTimeout(() => { talking = false; }, 1500 + String(t).length * 110);   // gdy przeglądarka nie zgłosi końca
      SS.speak(u);
    } catch (e) { talking = false; }
  }
  try { SS && SS.getVoices(); } catch (e) {}

  // ── dźwięki (Web Audio, bez plików) ──
  let AC = null;
  const ac = () => { if (!AC) { const A = window.AudioContext || window.webkitAudioContext; if (A) AC = new A(); } if (AC && AC.state === 'suspended') AC.resume(); return AC; };
  function tone(f, t, d, type, g, f2) {
    const a = ac(); if (!a) return;
    const o = a.createOscillator(), v = a.createGain(), s = a.currentTime + t;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + d);
    v.gain.setValueAtTime(0, s); v.gain.linearRampToValueAtTime(g || .12, s + .012); v.gain.exponentialRampToValueAtTime(.0008, s + d);
    o.connect(v); v.connect(a.destination); o.start(s); o.stop(s + d + .03);
  }
  function noise(t, d, g, fr) {
    const a = ac(); if (!a) return;
    const b = a.createBuffer(1, Math.ceil(a.sampleRate * d), a.sampleRate), x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
    const s = a.createBufferSource(), v = a.createGain(), f = a.createBiquadFilter(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = fr || 900; v.gain.value = g || .15;
    s.connect(f); f.connect(v); v.connect(a.destination); s.start(a.currentTime + t);
  }
  const SFX = {
    tap: () => tone(520, 0, .06, 'triangle', .07), tick: () => tone(1500, 0, .025, 'square', .025),
    ok: () => { tone(660, 0, .14, 'triangle'); tone(880, .09, .2, 'triangle'); tone(1320, .18, .26, 'sine', .07); },
    no: () => { tone(220, 0, .2, 'sawtooth', .06, 150); tone(170, .13, .22, 'sawtooth', .05, 110); },
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .1, .32, 'triangle', .11)),
    whoosh: () => { noise(0, .9, .22, 700); tone(180, 0, .9, 'sine', .08, 900); }, clack: () => { noise(0, .05, .5, 2300); tone(300, 0, .06, 'square', .05, 160); },
    boing: () => tone(260, 0, .25, 'sine', .12, 620), belt: () => noise(0, .12, .08, 300)
  };
  const sfx = n => { if (sfxOn && SFX[n]) try { SFX[n](); } catch (e) {} };

  // ── konfetti i napisy „+10” ──
  function confetti(n) {
    if (calm) return;
    const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight; c.className = 'gg-conf'; document.body.appendChild(c);
    const P = Array.from({ length: n || 110 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .5, y: H * .45, a: Math.random() * 6.28, vx: (Math.random() - .5) * 13, vy: -6 - Math.random() * 11, r: Math.random() * 6.28, s: 5 + Math.random() * 7, c: `hsl(${rnd(360)} 90% 60%)` }));
    const t0 = performance.now(); (function f(t) { x.clearRect(0, 0, W, H); const k = (t - t0) / 2600;
      P.forEach(p => { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += .14; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - k); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .6); x.restore(); });
      if (k < 1) requestAnimationFrame(f); else c.remove(); })(t0);
  }
  function float(txt, el) {
    if (calm) return;
    const d = document.createElement('div'), r = el ? el.getBoundingClientRect() : { left: innerWidth / 2 - 20, top: innerHeight / 2, width: 40 };
    d.className = 'gg-float'; d.textContent = txt; document.body.appendChild(d);
    d.style.left = Math.max(6, Math.min(innerWidth - d.offsetWidth - 6, r.left + r.width / 2 - d.offsetWidth / 2)) + 'px'; d.style.top = r.top + 'px'; setTimeout(() => d.remove(), 1150);
  }

  // ── zadania: najpierw te, których dawno nie było ──
  function deck(list, n, tag) {
    const k = 'seen_' + tag, seen = new Set(mem[k] || []);
    let fresh = shuffle(list.filter(t => !seen.has(t.id)));
    if (fresh.length < n) { const old = shuffle(list.filter(t => seen.has(t.id))); seen.clear(); fresh = fresh.concat(old.slice(0, n - fresh.length)); }
    const out = fresh.slice(0, n); out.forEach(t => seen.add(t.id)); mem[k] = [...seen]; keep();
    return out;
  }

  // ── budowa strony ──
  let root, menu, game, end, sheet, lvl = null, R = null;
  function init(cfg) {
    C = cfg; load();
    if (SL && C.pack) {
      const K = C.pack; C.sub = '<b>' + esc(K.T[0]) + '</b><br>' + esc(K.T[1]); C.rule = K.R.map(x => '<p>' + x + '</p>').join(''); C.levels.forEach(l => { if (K.L[l.id]) l.d = K.L[l.id]; });
      document.title = C.title + ' ' + SL.po + ' — Sowie Fiszki';
    }
    game = $('#game'); root = document.createElement('div'); root.className = 'gg'; game.parentNode.insertBefore(root, game);
    root.innerHTML = `<header class="gg-top"><a href="app.html" class="back-link" aria-label="Powrót do Sowie Fiszki"><span class="lg">← Powrót do Sowie Fiszki</span><span class="sh">← Powrót</span></a><span class="gg-sp"></span>
      <button class="gg-ic" id="ggVoice" type="button" title="Lektor" aria-label="Lektor">🔊</button><button class="gg-ic" id="ggSfx" type="button" title="Dźwięki gry" aria-label="Dźwięki gry">🎵</button>
      <button class="htp-btn" id="htpBtn" type="button" aria-haspopup="dialog">ℹ️ Jak grać?</button></header>
      <section class="gg-menu" id="ggMenu"></section><section class="gg-end" id="ggEnd" hidden></section>
      <footer class="gg-foot"><a href="app.html" class="back-link">← Wróć do Sowie Fiszki</a><small>© 2026 Sowie Fiszki</small></footer>`;
    menu = $('#ggMenu'); end = $('#ggEnd'); root.insertBefore(game, end);
    const hud = document.createElement('div'); hud.className = 'gg-hud';
    hud.innerHTML = '<button class="gg-quit" type="button" id="ggQuit" aria-label="Zakończ i wróć do poziomów" title="Zakończ">✕</button><div class="gg-bar" role="progressbar" aria-label="Postęp"><i id="ggBar"></i></div><span class="gg-pill" id="ggRun" hidden></span><span class="gg-pill" id="ggPts">⭐ 0</span>';
    const rep = document.createElement('div'); rep.id = 'ggRep'; rep.style.textAlign = 'center'; rep.hidden = true; rep.innerHTML = '<span class="gg-rep">🔁 Powtórka błędów</span>';
    game.prepend(hud, rep); game.hidden = true;
    sheet = document.createElement('div'); sheet.className = 'gg-sheet'; sheet.setAttribute('role', 'status'); sheet.setAttribute('aria-live', 'polite'); sheet.innerHTML = '<div></div>'; document.body.appendChild(sheet);
    const m = document.createElement('div'); m.className = 'htp-modal'; m.id = 'htpModal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'htpTitle');
    m.innerHTML = `<div class="htp-box"><h2 id="htpTitle">${C.icon} Jak grać? — ${esc(C.title)}</h2><ol>${C.how.map(x => '<li>' + x + '</li>').join('')}</ol><button class="gg-btn" type="button" id="htpClose">Rozumiem!</button></div>`; document.body.appendChild(m);
    let from = null; const shut = () => { m.classList.remove('show'); if (from && from.focus) from.focus({ preventScroll: true }); };
    $('#htpBtn').onclick = () => { from = document.activeElement; m.classList.add('show'); m.firstChild.scrollTop = 0; $('#htpClose').focus({ preventScroll: true }); };
    m.addEventListener('click', e => { if (e.target === m || e.target.id === 'htpClose') shut(); });
    const vb = $('#ggVoice'), sb = $('#ggSfx'), sync = () => { vb.setAttribute('aria-pressed', voiceOn); vb.textContent = voiceOn ? '🔊' : '🔇'; sb.setAttribute('aria-pressed', sfxOn); };
    vb.onclick = () => { voiceOn = !voiceOn; flag('voice', voiceOn); if (!voiceOn) hush(); sync(); }; sb.onclick = () => { sfxOn = !sfxOn; flag('sfx', sfxOn); sync(); if (sfxOn) sfx('tap'); }; sync();
    $('#ggQuit').onclick = () => { if (R && R.done && !confirm('Zakończyć tę rundę i wrócić do poziomów?')) return; showMenu(); };
    document.addEventListener('keydown', e => {
      if (m.classList.contains('show')) { if (e.key === 'Escape') { e.preventDefault(); shut(); } e.stopImmediatePropagation(); return; }
      if (sheet.classList.contains('show') && (e.key === 'Enter' || e.key === ' ') && !(document.activeElement && document.activeElement.classList.contains('gg-say'))) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const b = $('.gg-btn', sheet); if (b) b.click(); }
    }, true);
    showMenu();
  }
  const stars = n => '<span class="gg-st" aria-label="Gwiazdki: ' + n + ' z 3">' + [1, 2, 3].map(i => i <= n ? '⭐' : '<i>⭐</i>').join('') + '</span>';
  function showMenu() {
    hush(); hideSheet(); if (R) { R.dead = true; R = null; } if (C.leave) C.leave(); document.body.classList.remove('gg-on');
    menu.innerHTML = `${C.art || ''}<h1>${C.icon} ${esc(C.title)}</h1><p class="gg-sub">${C.sub}</p><div class="gg-lv">${C.levels.map((l, i) => `<button type="button" data-l="${i}"><span class="li" aria-hidden="true">${l.icon}</span><span><b>${esc(l.n)}</b><small>${esc(l.d)}</small></span>${stars((mem.stars || {})[l.id] || 0)}</button>`).join('')}</div>
      <div class="gg-more">${C.extra ? C.extra(mem) : ''}</div><div class="gg-rule" style="margin-top:14px"><h2>💡 Jak to działa?</h2>${C.rule}</div><button class="gg-anim" type="button" id="ggAnim"></button>`;
    const ab = $('#ggAnim'), an = () => { ab.innerHTML = '🎬 Animacje: <b>' + (calm ? 'wyłączone' : 'włączone') + '</b>'; ab.setAttribute('aria-pressed', !calm); };
    ab.onclick = () => { try { localStorage.setItem('fiszki_card_anim', calm ? '1' : '0'); } catch (e) {} readCalm(); an(); }; an();
    menu.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => begin(C.levels[+b.dataset.l]); });
    menu.hidden = false; game.hidden = end.hidden = true; scrollTo(0, 0);
  }
  function begin(l) { lvl = l; ac(); sfx('tap'); menu.hidden = end.hidden = true; game.hidden = false; document.body.classList.add('gg-on'); scrollTo(0, 0); C.start(l); }

  // ── okno wyniku ──
  let after = null, auto = null;
  function hideSheet() { if (sheet) sheet.classList.remove('show', 'ok', 'no'); clearInterval(auto); auto = null; after = null; }
  function showSheet(kind, html, btn, fn, sayText, ms) {
    hideSheet(); after = fn; const b = sheet.firstChild;
    b.innerHTML = html + `<div class="row">${sayText ? '<button class="gg-say" type="button" aria-label="Posłuchaj zdania">🔊</button>' : ''}<button class="gg-btn" type="button">${btn}</button></div>`;
    b.scrollTop = 0; sheet.classList.add('show', kind);
    const go = () => { const f = after; hideSheet(); if (f) f(); };
    $('.gg-btn', b).onclick = go; const s = $('.gg-say', b); if (s) s.onclick = () => { stopAuto(); say(sayText, true); };
    const stopAuto = () => { clearInterval(auto); auto = null; const t = $('.t', b); if (t) t.remove(); };
    if (ms) { let left = ms; auto = setInterval(() => { left -= 150; if (left <= 0 && !talking) go(); }, 150); b.onpointerdown = e => { if (!e.target.closest('button')) stopAuto(); }; }
  }
  const PRAISE = ['Dobrze!', 'Super!', 'Tak jest!', 'Brawo!', 'Świetnie!', 'O to chodzi!'];

  // ── runda ──
  function run(tasks, H) {
    const r = R = { q: tasks.slice(), i: 0, n: tasks.length, rep: false, miss: [], good: 0, done: 0, combo: 0, best: 0, pts: 0, xp: 0, bad: 0, t0: Date.now() };
    const paint = () => {
      const w = (r.rep ? 1 : r.i / r.n) * 100; $('#ggBar').style.width = w + '%'; $('#ggPts').textContent = '⭐ ' + r.pts;
      const c = $('#ggRun'); c.hidden = r.combo < 2; c.textContent = '🔥 ' + r.combo; $('#ggRep').hidden = !r.rep;
    };
    const next = () => {
      if (r.dead) return;
      if (r.i >= r.q.length) {
        if (r.miss.length && !r.rep) { r.rep = true; r.q = r.miss.slice(); r.i = 0; r.combo = 0; } else { finish(); return; }
      }
      r.bad = 0; r.lock = false; paint(); H.show(r.q[r.i], r.rep, r.i);
    };
    r.wrong = html => {
      if (r.dead || r.lock) return;
      r.bad++; r.combo = 0; if (!r.rep && !r.miss.includes(r.q[r.i])) r.miss.push(r.q[r.i]);
      sfx('no'); paint(); showSheet('no', '<h3>🤔 Jeszcze nie to</h3>' + html, 'Spróbuj jeszcze raz', () => H.retry && H.retry(r.q[r.i], r.bad));
    };
    r.right = o => {
      if (r.dead || r.lock) return; r.lock = true;
      const first = !r.bad && !r.rep; r.done++;
      let p = 5, xp = 0; if (first) { r.good++; r.combo++; r.best = Math.max(r.best, r.combo); p = r.combo >= 5 ? 15 : 10; SF_GAME.correct++; } else if (r.bad) p = r.rep ? 0 : 3;
      r.pts += p; SF_GAME.score += p; if (window.SF_STATS && SF_STATS.tick) xp = SF_STATS.tick(); r.xp += xp;
      sfx('ok'); paint(); const pill = $('#ggPts'); pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop'); if (p) float('+' + p, pill);
      const show = () => { if (r.dead) return; say(o.say || o.en.replace(/<[^>]+>/g, '')); showSheet('ok', `<h3>✅ ${first ? pick(PRAISE) : 'Teraz dobrze!'}${xp ? '<span class="xp">+' + xp + ' XP</span>' : ''}</h3><p class="en">${o.en}</p>${o.pl ? '<p class="pl">' + esc(o.pl) + '</p>' : ''}${o.note ? '<p class="ex">' + o.note + '</p>' : ''}`, 'Dalej', () => { r.i++; next(); }, o.say || o.en.replace(/<[^>]+>/g, ''), 2300); };
      if (o.delay) setTimeout(show, calm ? 50 : o.delay); else show();
    };
    const finish = () => {
      const pc = r.n ? r.good / r.n : 0, st = pc >= .9 ? 3 : pc >= .7 ? 2 : pc >= .4 ? 1 : 0;
      mem.stars = mem.stars || {}; mem.stars[lvl.id] = Math.max(mem.stars[lvl.id] || 0, st); mem.rounds = (mem.rounds || 0) + 1; keep();
      const extra = H.end ? H.end({ good: r.good, n: r.n, stars: st }) || '' : '';
      game.hidden = true; end.hidden = false; document.body.classList.remove('gg-on'); R = null;
      end.innerHTML = `<div class="gg-big" aria-label="Gwiazdki: ${st} z 3">${[1, 2, 3].map(i => `<i class="${i <= st ? '' : 'off'}" style="animation-delay:${i * .16}s">⭐</i>`).join('')}</div><h2>${st === 3 ? 'Mistrzowska runda!' : st === 2 ? 'Bardzo dobra runda!' : st === 1 ? 'Dobry początek!' : 'Runda ukończona!'}</h2>
        <div class="gg-nums"><span><b>${r.good} z ${r.n}</b>dobrze za 1. razem</span><span><b>${r.pts}</b>punktów</span>${r.best > 2 ? `<span><b>🔥 ${r.best}</b>najdłuższa seria</span>` : ''}${r.xp ? `<span><b>+${r.xp}</b>XP na koncie</span>` : ''}</div>${extra}
        ${r.miss.length ? `<div class="gg-err"><h3>🔁 Warto zapamiętać</h3><ul>${r.miss.map((t, i) => `<li><button class="gg-say" type="button" data-s="${i}" aria-label="Posłuchaj zdania">🔊</button><span>${esc(H.text(t))}<small>${esc(t.pl || '')}</small></span></li>`).join('')}</ul></div>` : ''}
        <div class="gg-acts"><button class="gg-btn" type="button" id="ggAgain">🔁 Zagraj jeszcze raz</button><button class="gg-btn alt" type="button" id="ggLv">📋 Poziomy</button></div>`;
      const L = r.miss; end.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => say(H.text(L[+b.dataset.s]), true); });
      $('#ggAgain').onclick = () => begin(lvl); $('#ggLv').onclick = showMenu; scrollTo(0, 0); if (st) { sfx('win'); confetti(60 + st * 40); }
    };
    setTimeout(next, 0);
    return r;
  }
  window.GG = { init, run, deck, say, sfx, hush, confetti, shuffle, pick, rnd, wait, esc, get calm() { return calm; }, mem: () => mem, keep, menu: showMenu, float };
})();
