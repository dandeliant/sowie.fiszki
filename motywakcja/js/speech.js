/* =========================================================================
   speech.js — wspólna usługa mowy (Web Speech API) i dźwięków (Web Audio):
   - czytanie długich tekstów z dzieleniem na fragmenty (obejście błędu Chrome,
     który przerywa wypowiedzi dłuższe niż ok. 15 s),
   - token przerwania: nowy odczyt / „Stop” unieważnia stare wywołania onend,
   - dobór głosu (offline preferowane głosy lokalne),
   - godzina słownie w 5 językach (pl, en-GB, de, fr, ru) z poprawną gramatyką,
   - „dzwonki” i fanfary.
   ========================================================================= */
(function (global) {
  'use strict';
  const Org = (global.Org = global.Org || {});

  const LANGS = [
    { id: 'pl', label: 'Polski', short: 'PL', bcp: 'pl-PL' },
    { id: 'en', label: 'English', short: 'EN', bcp: 'en-GB' },
    { id: 'de', label: 'Deutsch', short: 'DE', bcp: 'de-DE' },
    { id: 'fr', label: 'Français', short: 'FR', bcp: 'fr-FR' },
    { id: 'ru', label: 'Русский', short: 'RU', bcp: 'ru-RU' },
    { id: 'es', label: 'Español', short: 'ES', bcp: 'es-ES' }
  ];
  const bcpOf = (lang) => (LANGS.find((l) => l.id === lang) || LANGS[0]).bcp;

  /* ---------- Dzielenie tekstu na fragmenty ---------- */
  function chunkText(text, maxLen) {
    maxLen = maxLen || 180;
    let rest = String(text || '').replace(/\s+/g, ' ').trim();
    const out = [];
    while (rest.length > maxLen) {
      const head = rest.slice(0, maxLen);
      let splitAt = 0;
      const sentence = head.match(/.*[.!?…]\s/);
      if (sentence) splitAt = sentence[0].length;
      if (splitAt < maxLen * 0.5) { const idx = head.lastIndexOf(','); if (idx > maxLen * 0.4) splitAt = idx + 1; }
      if (splitAt < maxLen * 0.3) { const idx = head.lastIndexOf(' '); if (idx > 0) splitAt = idx; }
      if (splitAt <= 0) splitAt = maxLen;
      out.push(rest.slice(0, splitAt).trim());
      rest = rest.slice(splitAt).trim();
    }
    if (rest) out.push(rest);
    return out.filter(Boolean);
  }

  /* ---------- Głosy ---------- */
  const synth = global.speechSynthesis;
  let voices = [];
  function loadVoices() { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } }
  if (synth) {
    loadVoices();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
  }
  function pickVoice(lang) {
    if (!voices.length) loadVoices();
    const bcp = bcpOf(lang).toLowerCase();
    const prefix = bcp.slice(0, 2);
    let pool = voices.filter((v) => (v.lang || '').toLowerCase().replace('_', '-') === bcp);
    if (!pool.length) pool = voices.filter((v) => (v.lang || '').toLowerCase().startsWith(prefix));
    if (!pool.length) return null;
    // Bez internetu głosy sieciowe (Google, „Online”) milczą — wybieramy lokalne
    if (global.navigator && global.navigator.onLine === false) {
      const local = pool.filter((v) => v.localService);
      if (local.length) pool = local;
    }
    const prefs = lang === 'en'
      ? [/google.*(uk|british)/i, /microsoft.*(libby|sonia|ryan|hazel|george|abbi|alfie|bella|maisie|noah|olivia|thomas)/i, /^(daniel|kate|serena|oliver|martha|arthur|stephanie)/i, /natural|neural|online|wavenet/i]
      : [/google/i, /microsoft.*(natural|neural|online|wavenet)/i, /natural|neural|wavenet/i];
    for (const re of prefs) { const v = pool.find((x) => re.test(x.name)); if (v) return v; }
    return pool[0];
  }
  function hasVoice(lang) { loadVoices(); return !!pickVoice(lang); }

  /* ---------- Mowa ---------- */
  let token = 0;
  let current = null; // { owner, label }
  const listeners = [];
  function onState(fn) { listeners.push(fn); }
  function emit() { listeners.forEach((fn) => { try { fn(current); } catch (e) { console.error(e); } }); }
  function isSupported() { return !!(synth && global.SpeechSynthesisUtterance); }
  function isBusy() { return !!current; }

  /**
   * Czyta tekst. opts: { lang, owner, label, rate, onWord(charIndex), onEnd() }
   * Zwraca false, gdy mowa jest niedostępna.
   */
  function speak(text, opts) {
    opts = opts || {};
    if (!isSupported()) return false;
    const chunks = chunkText(text);
    if (!chunks.length) return false;
    const my = ++token;
    try { synth.cancel(); } catch (e) { /* ignoruj */ }
    current = { owner: opts.owner || 'app', label: opts.label || '', text: String(text) };
    emit();
    const voice = pickVoice(opts.lang || 'pl');
    let i = 0;
    const next = () => {
      if (my !== token) return;
      if (i >= chunks.length) {
        current = null;
        emit();
        if (opts.onEnd) opts.onEnd();
        return;
      }
      const u = new global.SpeechSynthesisUtterance(chunks[i++]);
      u.lang = bcpOf(opts.lang || 'pl');
      if (voice) u.voice = voice;
      u.rate = opts.rate || 0.95;
      u.pitch = 1;
      u.volume = 1;
      if (opts.onWord) u.onboundary = (e) => { if (my === token && e.name === 'word') opts.onWord(e.charIndex); };
      u.onend = () => setTimeout(next, 40);
      u.onerror = () => setTimeout(next, 40);
      try { synth.speak(u); } catch (e) { setTimeout(next, 40); }
    };
    setTimeout(next, 80); // Chrome potrzebuje chwili po cancel()
    return true;
  }
  function stop() {
    token++;
    try { if (synth) synth.cancel(); } catch (e) { /* ignoruj */ }
    if (current) { current = null; emit(); }
  }

  /* ---------- Dźwięki ---------- */
  let audioCtx = null;
  function ctx() {
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function ding(freq, dur) {
    const c = ctx();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq / 2, t + dur);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.2);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.3);
  }
  function fanfare() {
    const c = ctx();
    if (!c) return;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const t = c.currentTime + i * 0.18;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + 0.55);
    });
  }

  /* ---------- Liczebniki i godzina słownie ---------- */
  function plForm(n, forms) {
    const a = Math.abs(n);
    if (a === 1) return forms[0];
    const l10 = a % 10, l100 = a % 100;
    return l10 >= 2 && l10 <= 4 && !(l100 >= 12 && l100 <= 14) ? forms[1] : forms[2];
  }
  const PL = {
    ord: ['pierwsza', 'druga', 'trzecia', 'czwarta', 'piąta', 'szósta', 'siódma', 'ósma', 'dziewiąta', 'dziesiąta', 'jedenasta', 'dwunasta', 'trzynasta', 'czternasta', 'piętnasta', 'szesnasta', 'siedemnasta', 'osiemnasta', 'dziewiętnasta', 'dwudziesta', 'dwudziesta pierwsza', 'dwudziesta druga', 'dwudziesta trzecia', 'dwudziesta czwarta'],
    ones: ['zero', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć', 'dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'],
    tens: ['', '', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt']
  };
  const plCard = (n) => (n < 20 ? PL.ones[n] : PL.tens[Math.floor(n / 10)] + (n % 10 ? ' ' + PL.ones[n % 10] : ''));
  function polishTime(h, m, mode) {
    const idx = mode === '24' ? (h === 0 ? 23 : h - 1) : ((h % 12) || 12) - 1;
    return `godzina ${PL.ord[idx]}${m > 0 ? ' ' + plCard(m) : ''}`;
  }
  const EN_NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three', 'twenty-four', 'twenty-five', 'twenty-six', 'twenty-seven', 'twenty-eight', 'twenty-nine'];
  function englishTime(h, m) {
    const h12 = (h % 12) || 12, nx = ((h + 1) % 12) || 12;
    if (m === 0) return `it's ${EN_NUM[h12]} o'clock`;
    if (m === 15) return `it's a quarter past ${EN_NUM[h12]}`;
    if (m === 30) return `it's half past ${EN_NUM[h12]}`;
    if (m === 45) return `it's a quarter to ${EN_NUM[nx]}`;
    if (m < 30) return `it's ${EN_NUM[m]}${m % 5 === 0 ? '' : m === 1 ? ' minute' : ' minutes'} past ${EN_NUM[h12]}`;
    const r = 60 - m;
    return `it's ${EN_NUM[r]}${r % 5 === 0 ? '' : r === 1 ? ' minute' : ' minutes'} to ${EN_NUM[nx]}`;
  }
  const DE_ONES = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'];
  const DE_TENS = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig'];
  // „ein” przed „und” i przed „Uhr” (einundzwanzig, ein Uhr)
  const deCard = (n) => (n < 20 ? DE_ONES[n] : (n % 10 ? (n % 10 === 1 ? 'ein' : DE_ONES[n % 10]) + 'und' : '') + DE_TENS[Math.floor(n / 10)]);
  function germanTime(h, m, mode) {
    const h12 = (h % 12) || 12;
    const hourWord = (x) => (x === 1 ? 'ein' : deCard(x));
    const hw = mode === '24' ? hourWord(h) : hourWord(h12);
    const nx = h12 % 12 + 1;
    const nxw = deCard(nx);
    if (m === 0) return `Es ist ${hw} Uhr`;
    if (m === 15) return `Es ist Viertel nach ${mode === '24' ? deCard(h) : deCard(h12)}`;
    if (m === 30) return `Es ist halb ${nxw}`;
    if (m === 45) return `Es ist Viertel vor ${nxw}`;
    if (m < 30) return `Es ist ${deCard(m)} nach ${mode === '24' ? deCard(h) : deCard(h12)}`;
    return `Es ist ${deCard(60 - m)} vor ${nxw}`;
  }
  const FR_NUM = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  const FR_TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante'];
  const frCard = (n) => (n < 20 ? FR_NUM[n] : n % 10 === 0 ? FR_TENS[n / 10] : n % 10 === 1 ? `${FR_TENS[Math.floor(n / 10)]} et un` : `${FR_TENS[Math.floor(n / 10)]}-${FR_NUM[n % 10]}`);
  function frenchTime(h, m) {
    const hourPhrase = (x) => {
      if (x === 0 || x === 24) return 'minuit';
      if (x === 12) return 'midi';
      const v = x % 12;
      return v === 1 ? 'une heure' : `${frCard(v)} heures`;
    };
    if (m === 0) return `Il est ${hourPhrase(h)}`;
    if (m === 15) return `Il est ${hourPhrase(h)} et quart`;
    if (m === 30) return `Il est ${hourPhrase(h)} et demie`;
    if (m === 45) return `Il est ${hourPhrase((h + 1) % 24)} moins le quart`;
    if (m < 30) return `Il est ${hourPhrase(h)} ${frCard(m)}`;
    return `Il est ${hourPhrase((h + 1) % 24)} moins ${frCard(60 - m)}`;
  }
  const RU_M = ['ноль', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
  const RU_F = ['ноль', 'одна', 'две'].concat(RU_M.slice(3));
  const RU_TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят'];
  const ruCard = (n, fem) => { const ones = fem ? RU_F : RU_M; return n < 20 ? ones[n] : RU_TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : ''); };
  const ruForm = (n, f) => { const a = n % 100, l = n % 10; if (a >= 11 && a <= 14) return f[2]; if (l === 1) return f[0]; if (l >= 2 && l <= 4) return f[1]; return f[2]; };
  function russianTime(h, m, mode) {
    if (m === 0 && h === 0) return 'Сейчас полночь';
    if (m === 0 && h === 12) return 'Сейчас полдень';
    const hh = mode === '24' ? h : ((h % 12) || 12);
    return `Сейчас ${ruCard(hh, false)} ${ruForm(hh, ['час', 'часа', 'часов'])}${m > 0 ? ` ${ruCard(m, true)} ${ruForm(m, ['минута', 'минуты', 'минут'])}` : ''}`;
  }
  function timePhrase(lang, h, m, mode) {
    switch (lang) {
      case 'en': return englishTime(h, m);
      case 'de': return germanTime(h, m, mode);
      case 'fr': return frenchTime(h, m);
      case 'ru': return russianTime(h, m, mode);
      default: return polishTime(h, m, mode);
    }
  }

  /* ---------- Komunikaty minutnika w każdym języku ---------- */
  const TIMER_TEXT = {
    pl: {
      minutes: (n) => (n === 1 ? 'została jedna minuta' : `${plForm(n, ['', 'zostały', 'zostało'])} ${n} ${plForm(n, ['minuta', 'minuty', 'minut'])}`),
      seconds: (n) => (n === 1 ? 'została jedna sekunda' : `${plForm(n, ['', 'zostały', 'zostało'])} ${n} ${plForm(n, ['sekunda', 'sekundy', 'sekund'])}`),
      done: 'Koniec czasu!'
    },
    en: { minutes: (n) => (n === 1 ? 'one minute left' : `${n} minutes left`), seconds: (n) => (n === 1 ? 'one second left' : `${n} seconds left`), done: "Time's up!" },
    de: { minutes: (n) => (n === 1 ? 'noch eine Minute' : `noch ${n} Minuten`), seconds: (n) => (n === 1 ? 'noch eine Sekunde' : `noch ${n} Sekunden`), done: 'Die Zeit ist um!' },
    fr: { minutes: (n) => (n === 1 ? 'il reste une minute' : `il reste ${n} minutes`), seconds: (n) => (n === 1 ? 'il reste une seconde' : `il reste ${n} secondes`), done: 'Le temps est écoulé !' },
    ru: { minutes: (n) => `осталось ${n} ${ruForm(n, ['минута', 'минуты', 'минут'])}`, seconds: (n) => `осталось ${n} ${ruForm(n, ['секунда', 'секунды', 'секунд'])}`, done: 'Время вышло!' }
  };
  const timerText = (lang) => TIMER_TEXT[lang] || TIMER_TEXT.pl;

  Org.Speech = { LANGS, bcpOf, chunkText, speak, stop, isBusy, isSupported, hasVoice, pickVoice, onState, ding, fanfare, timePhrase, polishTime, englishTime, germanTime, frenchTime, russianTime, timerText, plForm };
})(typeof window !== 'undefined' ? window : globalThis);
