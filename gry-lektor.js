// ═══════════════════════════════════════════════════════════════
//  🔊 Lektor w 6 językach dla gier językowych (rodzajniki, odmiana, alfabet, wymowa).
//  Wczytaj PRZED gramatyka-gry.js. Zestaw GG mówi zawsze po angielsku — ten plik podmienia
//  speechSynthesis.speak na tej stronie, więc GG.say, 🔊 w oknie wyniku i w podsumowaniu mówią
//  językiem ustawionym przez SfLektor.set('de').
//
//  SfLektor.set(lang)               — język strony: en / de / fr / es / it / ru
//  SfLektor.say(tekst, { lang, rate }) — przeczytaj (rate: np. 0.55 = wolno)
//  SfLektor.state(lang)             — 'ok' | 'no' (urządzenie nie ma głosu) | 'try' (lista głosów jeszcze pusta — próbujemy)
//  SfLektor.box(element)            — tu pokaże się informacja o braku głosu (i zniknie, gdy głos się wczyta)
//  Gdy głosu nie ma, uczeń widzi komunikat zamiast ciszy — nic nie jest czytane głosem innego języka.
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';
  const SS = window.speechSynthesis || null;
  const OK = !!SS && typeof window.SpeechSynthesisUtterance !== 'undefined';
  const CODE = { en: 'en-GB', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', it: 'it-IT', ru: 'ru-RU' };
  const NAME = { en: 'angielskiego', de: 'niemieckiego', fr: 'francuskiego', es: 'hiszpańskiego', it: 'włoskiego', ru: 'rosyjskiego' };
  const RATE = { slow: .65, normal: .82, fast: 1 };   // tempo z ustawień konta (jak w aplikacji)
  let lang = 'en', list = [], boxes = [], net = false, toastT = 0, toastAt = 0;

  const norm = s => String(s || '').toLowerCase().replace('_', '-');
  function load() { try { list = OK ? SS.getVoices() || [] : []; } catch (e) { list = []; } }
  function find(l) {
    if (!list.length) load();
    const L = list.filter(v => norm(v.lang).split('-')[0] === l), c = norm(CODE[l]);
    return L.find(v => norm(v.lang) === c && /google/i.test(v.name)) || L.find(v => norm(v.lang) === c) || L[0] || null;
  }
  const state = l => !OK ? 'no' : find(l || lang) ? 'ok' : list.length ? 'no' : 'try';
  function rate() { try { const p = JSON.parse(localStorage.getItem('fiszki_voice_pref') || 'null'); return RATE[p && p.rate] || RATE.normal; } catch (e) { return RATE.normal; } }

  // ── komunikaty ──
  const css = document.createElement('style');
  css.textContent = '.lk-no{text-align:left;max-width:640px;margin:0 auto 14px;background:#fff6e0;color:#4a3200;border:2px solid #f0b43c;border-radius:16px;padding:11px 14px;font-size:15px;line-height:1.45}.lk-no b{color:#7a4300}.lk-no p{margin:0}.lk-no details{margin-top:6px}.lk-no summary{cursor:pointer;min-height:40px;display:flex;align-items:center;font-weight:900;text-decoration:underline}.lk-no ul{margin:2px 0 0;padding-left:20px}'
    + '.lk-toast{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:95;width:max-content;max-width:min(92vw,460px);background:#fff6e0;color:#4a3200;border:2px solid #f0b43c;border-radius:14px;padding:10px 15px;font-weight:800;font-size:15px;box-shadow:0 10px 30px #0006;text-align:center}@media print{.lk-no,.lk-toast{display:none!important}}';
  document.head.appendChild(css);
  const why = l => net ? 'Lektor nie działa bez internetu, dlatego teraz milczy.' : 'Na tym urządzeniu nie ma głosu ' + (NAME[l] || '') + ', dlatego lektor milczy.';
  function paint() {
    boxes = boxes.filter(b => b.isConnected);
    boxes.forEach(b => {
      const st = net ? 'no' : state(lang);
      if (st !== 'no') { b.innerHTML = ''; return; }
      if (b.dataset.l === lang + net && b.firstChild) return;
      b.dataset.l = lang + net;
      b.innerHTML = '<div class="lk-no" role="status"><p>🔇 <b>' + why(lang) + '</b> ' + (b.dataset.note || 'Ćwiczyć można także bez dźwięku.') + '</p>'
        + (net ? '' : '<details><summary>Jak dodać głos?</summary><ul><li>Na komputerze najprościej: otwórz tę stronę w przeglądarce Chrome z włączonym internetem.</li><li>Windows: Ustawienia → Czas i język → Mowa → dodaj głos w tym języku.</li><li>Telefon i tablet: w Ustawieniach wyszukaj słowo „mowa” i pobierz głos w tym języku.</li></ul></details>') + '</div>';
    });
  }
  function toast(force) {
    if (!force && Date.now() - toastAt < 25000) return;
    toastAt = Date.now();
    let t = document.querySelector('.lk-toast'); if (!t) { t = document.createElement('div'); t.className = 'lk-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = '🔇 ' + why(lang); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 3800);
  }

  // ── mówienie ──
  const raw = OK ? SS.speak.bind(SS) : null;
  let tapAt = 0; document.addEventListener('pointerdown', () => { tapAt = Date.now(); }, true);
  function send(u, l) {
    const st = state(l);
    if (st === 'no') { toast(Date.now() - tapAt < 600); setTimeout(() => { if (u.onend) u.onend({}); }, 0); return; }
    const v = find(l);
    if (l !== 'en' || !u.voice) { u.voice = v; u.lang = v ? v.lang.replace('_', '-') : CODE[l]; }
    u.addEventListener('error', e => {
      if (/^(network|language-unavailable|voice-unavailable|synthesis-unavailable|synthesis-failed)$/.test(e.error || '')) { net = e.error === 'network' && !navigator.onLine; toast(false); paint(); }
    });
    u.addEventListener('start', () => { if (net) { net = false; paint(); } });
    raw(u);
  }
  if (OK) {
    try { SS.speak = u => { if (lang !== 'en') { u.text = tidy(u.text); u.rate = rate(); } send(u, u.__lk || lang); }; } catch (e) {}
    load();
    try { SS.addEventListener('voiceschanged', () => { load(); paint(); }); } catch (e) { SS.onvoiceschanged = () => { load(); paint(); }; }
    [400, 1500, 3500].forEach(ms => setTimeout(() => { load(); paint(); }, ms));   // głosy wczytują się z opóźnieniem
  }
  const tidy = t => String(t == null ? '' : t).replace(/<[^>]+>/g, '').replace(/[’]/g, "'").replace(/\s{2,}/g, ' ').trim();
  function say(t, o) {
    o = o || {}; const l = o.lang || lang;
    if (!OK) { toast(true); return; }
    try {
      SS.cancel();
      const u = new SpeechSynthesisUtterance(tidy(t)); u.__lk = l; if (o.end) u.onend = u.onerror = o.end;
      u.rate = o.rate || rate(); u.lang = CODE[l]; const v = find(l); if (v) u.voice = v;
      const r = u.rate; send(u, l); u.rate = r;
    } catch (e) {}
  }
  window.SfLektor = {
    set(l) { lang = CODE[l] ? l : 'en'; paint(); }, get lang() { return lang; }, say, state,
    box(el, note) { if (!el) return; if (note) el.dataset.note = note; if (!boxes.includes(el)) boxes.push(el); paint(); },
    CODE, NAME
  };
})();
