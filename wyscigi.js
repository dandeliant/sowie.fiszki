// ═══════════════════════════════════════════════════════════════
//  🏁 WYŚCIGI — wspólny moduł 9 gier wyścigowych i strony wyboru świata (wyscigi.html)
//
//  • SF_RACE.WORLDS      — lista światów: plik, nazwa, opis, sterowanie i „Jak grać?”,
//  • SF_RACE.pick()      — ostatnio wybrany podręcznik i rozdział { b, u, w } (wspólny dla wszystkich
//                          wyścigów; localStorage['fiszki_race_pick_<login>']),
//  • SF_RACE.save(b, u)  — wołane przez grę przy starcie (startGame),
//  • SF_RACE.fill(fn)    — ustawia #bookSel / #unitSel gry na zapamiętany wybór (fn = fillUnits gry),
//  • SF_RACE.stats(id)   — rekord w jednej grze i punkty razem, zapisane na tym urządzeniu.
//  W grze, która nie ma własnego przycisku „ℹ️ Jak grać?”, moduł dodaje go sam (okno z instrukcją).
//  Nowy wyścig → wpis w WORLDS + 4 miejsca w pliku gry (docs/GRY-INNE.md).
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';

  // key = nazwa gry w game-stats.js (rekord), slot = klucz postępu gry na urządzeniu: fiszki_<slot>_<login>
  const WORLDS = [
    { id: 'car', file: 'car-racer.html', key: 'carracer', slot: 'racer', icon: '🏎️', name: 'Autostrada', full: 'Wyścig słówek',
      desc: 'Pędzisz nocną autostradą i wjeżdżasz w świecącą obręcz z dobrym słowem.', extra: '', go: 'Jedziemy!',
      act: 'Ustaw auto na pasie z dobrym słowem i <b>przejedź przez obręcz</b>.', boost: '🔥 <b>Nitro</b>', change: 'samochód', lost: 'Po 3 błędach' },
    { id: 'space', file: 'space-racer.html', key: 'spaceracer', slot: 'space', icon: '🚀', name: 'Kosmos', full: 'Kosmiczny wyścig',
      desc: 'Lecisz statkiem po pierścieniu Saturna przez kręgi ze światła.', extra: '', go: 'Startujemy!',
      act: 'Ustaw statek naprzeciwko kręgu z dobrym słowem i <b>przeleć przez niego</b>.', boost: '🔥 <b>Nitro</b>', change: 'statek', lost: 'Po 3 błędach' },
    { id: 'sea', file: 'underwater-racer.html', key: 'underwaterracer', slot: 'sea', icon: '🐠', name: 'Rafa koralowa', full: 'Podwodny wyścig',
      desc: 'Płyniesz łodzią podwodną nad rafą i wpływasz w bańki.', extra: '', go: 'Zanurzamy się!',
      act: 'Ustaw łódź naprzeciwko bańki z dobrym słowem i <b>przepłyń przez nią</b>.', boost: '🔥 <b>Boost</b>', change: 'łódź', lost: 'Po 3 błędach' },
    { id: 'mine', file: 'mine-racer.html', key: 'mineracer', slot: 'mine', icon: '⛏️', name: 'Kopalnia', full: 'Zjazd w kopalni',
      desc: 'Jedziesz wózkiem po torach i przestawiasz zwrotnice.', extra: '✖️ Także matematyka, daty i minerały', go: 'Zjeżdżamy!',
      act: 'Strzałkami przestaw <b>zwrotnicę</b> i wjedź do tunelu z dobrą odpowiedzią. Tuż przed tunelem zwrotnica jest już zablokowana 🔒.', boost: '🪨 <b>Węgiel do pieca</b>', change: 'wózek', lost: 'Po 3 błędach' },
    { id: 'snow', file: 'snowboard-racer.html', key: 'snowboardracer', slot: 'snow', icon: '🏂', name: 'Góry', full: 'Zjazd na snowboardzie',
      desc: 'Slalom między bramkami, a za plecami schodzi lawina!', extra: '🌍 Także stolice państw', go: 'Zjeżdżamy!',
      act: 'Przejedź przez <b>bramkę</b> albo wskocz na <b>rampę</b> z dobrą odpowiedzią. Błędy i wolna jazda przybliżają <b>lawinę</b>.', boost: '💨 <b>Wiatr w plecy</b>', change: 'wygląd', lost: 'Po 3 błędach albo gdy dogoni Cię lawina' },
    { id: 'wing', file: 'wingsuit-racer.html', key: 'wingsuitracer', slot: 'wing', icon: '🪂', name: 'Kanion', full: 'Lot w kanionie',
      desc: 'Szybujesz między czerwonymi skałami przez obręcze z dymu.', extra: '🔁 Dwa kierunki tłumaczenia', go: 'Lecimy!',
      act: 'Przeleć przez <b>obręcz z dymu</b> z dobrym tłumaczeniem.', boost: '🔥 <b>Nitro</b>', change: 'kombinezon', lost: 'Po 3 błędach' },
    { id: 'glitch', file: 'glitch-runner.html', key: 'glitchrunner', slot: 'glitch', icon: '👾', name: 'Cybermiasto', full: 'Neonowy Cyber-Biegacz',
      desc: 'Biegniesz przez neonowy świat i przebijasz szklane bariery.', extra: '🔁 Dwa kierunki tłumaczenia', go: 'Biegniemy!' },
    { id: 'dragon', file: 'dragon-rider.html', key: 'dragonrider', slot: 'dragon', icon: '🐉', name: 'Kraina wulkanów', full: 'Smoczy Jeździec',
      desc: 'Lecisz na smoku, a smok zieje ogniem w dobry portal.', extra: '🔁 Dwa kierunki tłumaczenia', go: 'Na smoka!' },
    { id: 'drone', file: 'fire-drone.html', key: 'firedrone', slot: 'firedrone', icon: '🚁', name: 'Zielona dolina', full: 'Dron strażak',
      desc: 'Gasisz wodą pożary, które mają dobre tłumaczenie.', extra: '🔁 Dwa kierunki tłumaczenia', go: 'Do akcji!' }
  ];

  let login = '';
  try { login = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) {}
  const guest = !login || login === '__guest__';
  const who = guest ? 'guest' : login;
  const PICK = 'fiszki_race_pick_' + who;
  const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
  const books = () => { try { return BOOKS; } catch (e) { return {}; } };        // eslint-disable-line no-undef

  const file = (location.pathname.split('/').pop() || '').toLowerCase();
  const here = WORLDS.find(w => file === w.file || file === w.file.replace('.html', '')) || null;

  // zapamiętany wybór — tylko gdy ta osoba nadal widzi ten podręcznik
  function pick() {
    const p = read(PICK), B = books();
    if (!p || !p.b || !B[p.b] || !B[p.b].units) return null;
    return { b: p.b, u: p.u && p.u !== 'all' && B[p.b].units[p.u] ? p.u : 'all', w: p.w || '' };
  }
  function save(b, u, w) {
    if (!b) return;
    const old = read(PICK) || {};
    try { localStorage.setItem(PICK, JSON.stringify({ b: String(b), u: u ? String(u) : 'all', w: w || (here && here.id) || old.w || '' })); } catch (e) {}
  }
  function fill(fillUnits) {
    const p = pick(), bs = document.getElementById('bookSel');
    if (!p || !bs) return false;
    bs.value = p.b;
    if (bs.value !== p.b) { bs.value = ''; return false; }
    if (fillUnits) fillUnits();
    const us = document.getElementById('unitSel');
    if (us) { us.value = p.u; if (us.value !== p.u) us.value = 'all'; }
    return true;
  }
  function stats(w) {
    const best = guest ? null : read('fiszki_game_best_' + login), pr = read('fiszki_' + w.slot + '_' + who);
    return { best: Math.max(0, Math.round(+(best && best[w.key]) || 0)), total: Math.max(0, Math.round(+(pr && pr.total) || 0)) };
  }

  window.SF_RACE = { WORLDS, here, pick, save, fill, stats };

  if (!here) return;
  // Powiększanie palcami jest dozwolone (menu, instrukcja), ale nie w trakcie jazdy — dwa palce na przyciskach to nie „zoom”.
  const base = document.createElement('style');
  base.textContent = 'html{touch-action:manipulation}body.racing:not(.retyping):not(.picking):not(.pausing) #game,body.racing:not(.retyping):not(.picking):not(.pausing) #game *{touch-action:none}';
  document.head.appendChild(base);
  // Tytuły mają kolorowy napis (tło przycięte do liter) — emoji na początku traciło w nim kolory: dostaje własny kolor.
  const titles = () => document.querySelectorAll('#setup h1,#overlay h1').forEach(h => {
    const t = h.firstChild, x = t && t.nodeType === 3 && /^\s*(\p{Extended_Pictographic}\uFE0F?)(?=\s)/u.exec(t.data);
    if (!x) return;
    const i = document.createElement('span'); i.textContent = x[1]; i.style.webkitTextFillColor = '#fff';
    t.data = t.data.slice(x[0].length); h.insertBefore(i, t);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', titles); else titles();

  // ── ℹ️ Jak grać? — w wyścigach bez własnego przycisku ──
  if (!here.act) return;
  const CSS = `
.htp-btn{position:fixed;z-index:200;top:14px;right:14px;min-height:40px;background:rgba(10,16,32,.62);border:1px solid rgba(255,255,255,.3);color:#fff;font:inherit;font-weight:800;
  font-size:14px;padding:8px 15px;border-radius:999px;cursor:pointer;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 6px 20px #0006}
.htp-btn:hover{background:rgba(255,255,255,.2)} .htp-btn:focus-visible{outline:3px solid #fff;outline-offset:2px}
body.racing .htp-btn{opacity:0;pointer-events:none;visibility:hidden}
.htp-modal{position:fixed;inset:0;z-index:300;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(4,7,15,.78);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.htp-modal.show{display:flex}
.htp-box{width:min(560px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:linear-gradient(180deg,#18213f,#0e1428);border:1px solid rgba(255,255,255,.22);border-radius:22px;
  padding:22px 20px 18px;box-shadow:0 30px 80px #000c;color:#fff;text-align:left}
.htp-box h2{margin:0 0 12px;font-size:22px;font-weight:900;line-height:1.25}
.htp-box ol{margin:0;padding-left:22px;display:grid;gap:9px}
.htp-box li{line-height:1.5;font-size:15px;font-weight:700} .htp-box li b{color:#ffd27a}
.htp-box button{margin-top:18px;width:100%;min-height:48px;border:0;border-radius:14px;background:linear-gradient(135deg,#ffd27a,#ff9a3d);color:#3a1b04;font:inherit;font-weight:900;font-size:17px;cursor:pointer}
.htp-box button:focus-visible{outline:3px solid #fff;outline-offset:3px}
@media print{.htp-btn,.htp-modal{display:none!important}}`;
  function mount() {
    if (document.querySelector('.htp-btn')) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
    const btn = document.createElement('button');
    btn.className = 'htp-btn'; btn.id = 'htpBtn'; btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog'); btn.textContent = 'ℹ️ Jak grać?';
    const m = document.createElement('div');
    m.className = 'htp-modal'; m.id = 'htpModal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'htpTitle');
    m.innerHTML = '<div class="htp-box"><h2 id="htpTitle">' + here.icon + ' Jak grać? — ' + here.full + '</h2><ol>'
      + '<li>Wybierz <b>podręcznik</b> i <b>rozdział</b>' + (here.id === 'mine' || here.id === 'snow' ? ' (albo inny rodzaj pytań)' : '') + ', a potem naciśnij START.</li>'
      + '<li>U góry ekranu pojawi się słowo do przetłumaczenia, a przed Tobą — <b>trzy odpowiedzi</b>.</li>'
      + '<li>' + here.act + ' Dobra odpowiedź to punkty, a kilka pod rząd — jeszcze więcej (combo).</li>'
      + '<li>' + (coarse ? 'Przyciski' : 'Strzałki') + ' <b>⬅️ ➡️</b> — w bok, <b>⬆️</b> — szybciej, <b>⬇️</b> — wolniej.</li>'
      + '<li>' + here.boost + ' (' + (coarse ? 'okrągły przycisk' : 'spacja albo przycisk') + ') — duże przyspieszenie. Używaj, gdy jesteś już na dobrym pasie: pasa nie wybiera za Ciebie!</li>'
      + '<li>Masz <b>❤️❤️❤️ 3 życia</b>. Po złej odpowiedzi przepisujesz poprawną i ruszasz dalej. ' + here.lost + ' — koniec gry i krótki quiz (min. 4 z 5), żeby zagrać jeszcze raz.</li>'
      + '<li>🏁 Co <b>100 pkt</b> nowa runda: trochę szybciej i z nowym wyglądem. Po 200 pkt łącznie możesz zmieniać ' + here.change + '.</li>'
      + '<li><b>⏸</b>' + (coarse ? '' : ' albo <b>Esc</b>') + ' — pauza. Stamtąd przejdziesz też do innego świata wyścigów 🌍.</li>'
      + '</ol><button type="button" id="htpClose">' + here.go + ' ' + here.icon + '</button></div>';
    let from = null;
    const open = () => { from = document.activeElement; m.classList.add('show'); m.firstChild.scrollTop = 0; m.querySelector('#htpClose').focus({ preventScroll: true }); };
    const close = () => { m.classList.remove('show'); if (from && document.contains(from) && from.focus) from.focus(); };
    btn.onclick = open;
    m.addEventListener('click', e => { if (e.target === m || e.target.id === 'htpClose') close(); });
    // okno zatrzymuje klawisze — gra pod spodem nie reaguje na strzałki ani spację
    window.addEventListener('keydown', e => {
      if (!m.classList.contains('show')) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') { e.preventDefault(); m.querySelector('#htpClose').focus(); }
      else if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.stopImmediatePropagation();
    }, true);
    const back = document.querySelector('.back-link');
    if (back && back.nextSibling) { back.parentNode.insertBefore(m, back.nextSibling); back.parentNode.insertBefore(btn, m); }
    else { document.body.appendChild(btn); document.body.appendChild(m); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
