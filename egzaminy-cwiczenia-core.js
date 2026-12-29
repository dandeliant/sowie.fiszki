/* ============================================================
   SOWIE FISZKI — Egzaminy: sprawdzanie zadań i postęp (bez DOM)
   Używa: egzaminy-data.js (EGZ_DATA) + egzaminy-cwiczenia.js (EGZ_EX, EGZ_WHY).
   Test: node .claude/sftest/egz-unit.js
   ============================================================ */
(function () {
  'use strict';
  const G = typeof window !== 'undefined' ? window : globalThis;
  const DAY = 864e5, OLD_DAYS = 21, PASS = 0.8;

  // ── tekst ──
  const norm = s => String(s == null ? '' : s).toLowerCase()
    .replace(/[\u2018\u2019\u201B\u02BC\u00B4`]/g, "'").replace(/[.,!?;:"“”„…()]/g, ' ')
    .replace(/[-\u2010\u2011\u2013\u2014]/g, ' ').replace(/\s+/g, ' ').trim();
  const PRON = 'i|you|he|she|it|we|they|that|this|there|here|what|who|where|when|how|why|which';
  // Wszystkie rozwinięcia form skróconych: „he's” = he is / he has, „I'd” = I would / I had.
  // wide = tekst ucznia: także „my brother's going” = my brother is going.
  function variants(s, wide) {
    let t = ' ' + norm(s) + ' ';
    t = t.replace(/\bcannot\b/g, 'can not').replace(/ can't(?= )/g, ' can not').replace(/ won't(?= )/g, ' will not').replace(/ shan't(?= )/g, ' shall not')
      .replace(/([a-z])n't(?= )/g, '$1 not').replace(/'m(?= )/g, ' am').replace(/'re(?= )/g, ' are').replace(/'ve(?= )/g, ' have').replace(/'ll(?= )/g, ' will');
    let out = [t];
    const fork = (rx, forms) => { for (let g = 0; g < 4; g++) { const next = []; let hit = false; out.forEach(x => { if (rx.test(x)) { hit = true; forms.forEach(f => next.push(x.replace(rx, f))); } else next.push(x); }); out = next; if (!hit) break; } };
    fork(new RegExp("( (?:" + PRON + ")|^ )'s(?= )"), ['$1 is', '$1 has']);
    fork(/'d(?= )/, [' would', ' had']);
    if (wide) { const keep = out.slice(); fork(/([a-z])'s(?= )/, ['$1 is', '$1 has']); out = out.concat(keep); }
    return Array.from(new Set(out.map(x => x.replace(/\s+/g, ' ').trim())));
  }
  const same = (user, good) => { const g = new Set(variants(good)); return variants(user, true).some(x => g.has(x)); };

  // ── zadania tematu: najpierw te z egzaminy-data.js, potem nowe ──
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const arr = a => (Array.isArray(a) ? a : [a]);
  const gaps = q => (String(q || '').match(/_{2,}/g) || []).length;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const cache = {};
  function all(k) {
    if (cache[k]) return cache[k];
    const th = (G.EGZ_DATA && G.EGZ_DATA.th[k]) || {}, why = (G.EGZ_WHY || {})[k] || [], out = [];
    (th.ex || []).forEach((x, i) => {
      const w = arr(why[i]), t = { type: x.type, q: x.q, opts: x.opts, a: arr(x.a).concat(w.slice(1)), why: w[0] || x.hint || '', old: 1 };
      if (x.type === 'mc') t.a = x.a;
      else if (gaps(x.q) > 1) { t.multi = gaps(x.q); if (x.hint) { t.a.push(x.hint); t.full = x.hint; } }   // „I ____ been ____” — można wpisać same brakujące słowa albo całość
      out.push(t);
    });
    ((G.EGZ_EX || {})[k] || []).forEach(x => out.push(Object.assign({}, x, x.type === 'gap' ? { a: arr(x.a) } : null)));
    out.forEach(t => { t.k = k; t.id = k + '~' + hash(t.type + '|' + (t.q || '') + '|' + (t.q2 || '') + '|' + (t.w ? t.w.join(' ') : '')); });
    return (cache[k] = out);
  }
  const tasks = (k, e8) => all(k).filter(t => !(e8 && t.m));   // m = zadanie tylko do matury

  // ── układanka ──
  const chunks = t => t.w.map(x => x.replace(/^~/, ''));
  function sentences(t) {   // wszystkie dobre zdania układanki (bez znaku na końcu)
    const w = chunks(t), out = [w.join(' ')];
    t.w.forEach((x, i) => { if (x[0] === '~') out.push([w[i]].concat(w.filter((y, j) => j !== i)).join(' ')); });
    return out.concat(t.alt || []);
  }
  const answers = t => (t.type === 'order' ? sentences(t) : t.type === 'mc' ? [t.a] : arr(t.a));

  // Sprawdza odpowiedź: { ok, near } — near = brakuje tylko apostrofu (dont → don't), można poprawić bez straty.
  function check(t, ans) {
    if (t.type === 'mc') return { ok: String(ans) === String(t.a), near: false };
    const u = Array.isArray(ans) ? ans.join(' ') : String(ans == null ? '' : ans), good = answers(t);
    const need = t.x ? (g => norm(u) === norm(g)) : (g => same(u, g));   // x = forma skrócona jest konieczna (question tags)
    if (good.some(need)) return { ok: true, near: false };
    const bare = s => norm(s).replace(/'/g, '');
    const near = norm(u).indexOf("'") < 0 && good.some(g => /n't\b|'(m|re|ve|ll|d)\b/.test(norm(g)) && bare(g) === bare(u));
    return { ok: false, near };
  }

  // Pełna dobra odpowiedź do pokazania (tekst); fill = zdanie z wpisaną odpowiedzią: [przed, odpowiedź, po]
  function solution(t) {
    if (t.type === 'order') return cap(chunks(t).join(' ')) + (t.end || '.');
    if (t.full) return t.full;
    return answers(t)[0];
  }
  function fill(t) {
    const s = t.type === 'trans' ? t.q2 : t.type === 'gap' || (t.type === 'mc' && t.a !== '—') ? t.q : null;
    if (!s || gaps(s) !== 1) return null;
    const p = s.split(/_{2,}/), clean = x => x.replace(/\s*\([^)]*\)/g, '');   // bez dopisków „(nie musi)” i „(go)”
    const a = answers(t)[0]; return [clean(p[0]), clean(p[0]).trim() ? a : cap(a), clean(p[1])];
  }

  // ── postęp ── localStorage['egz_prog_<login>'] (gość: 'egz_prog')
  //  { v, mig, t: { klucz: { a: {ok, n, ts}, m: ts ręcznego oznaczenia, c: {id: 0|1} trwające podejście } }, q: { id: [ostatnio dobrze 0|1, dzień, 1 = XP już było] }, un: [stare id bez tematu] }
  function login() {   // tak samo jak currentUserLogin() w game-stats.js
    let u = '';
    try { u = sessionStorage.getItem('fiszki_user') || localStorage.getItem('fiszki_user_persist') || ''; } catch (e) {}
    return u === '__guest__' ? '' : u;
  }
  const key = u => 'egz_prog' + (u ? '_' + u : '');
  let mem = {};   // gdy localStorage nie działa
  function topicKeys() {   // id zagadnienia → klucz teorii
    const D = G.EGZ_DATA, m = {};
    [D.e8, D.matura.podstawa, D.matura.rozszerzenie].forEach(s => s.cats.forEach(c => c.topics.forEach(t => { m[t.id] = t.k; })));
    return m;
  }
  function load() {
    const K = key(login()); let s = null;
    try { s = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) {}
    if (!s || typeof s !== 'object') s = mem[K] || {};
    s.v = 1; s.t = s.t || {}; s.q = s.q || {};
    if (!s.mig) {   // dawne „✓ Przerobione” (egz_done, wspólne dla urządzenia) — przenosimy raz na każde konto, starego zapisu nie usuwamy
      s.mig = 1;
      let old = []; try { old = JSON.parse(localStorage.getItem('egz_done') || '[]'); } catch (e) {}
      const map = topicKeys();
      (Array.isArray(old) ? old : []).forEach(id => { const k = map[id]; if (!k) { (s.un = s.un || []).push(id); return; } const t = s.t[k] = s.t[k] || {}; if (!t.a && !t.m) t.m = Date.now(); });
      if (old && old.length) save(s);
    }
    return s;
  }
  function save(s) { const K = key(login()); mem[K] = s; try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} return s; }
  const edit = fn => { const s = load(), r = fn(s); save(s); return r; };   // zawsze na świeżym zapisie (druga karta)
  const topic = (s, k) => (s.t[k] = s.t[k] || {});

  // Stan tematu: new · started · review (mniej niż 80% albo minęły 3 tygodnie) · done
  function status(s, k, now) {
    const t = s.t[k]; now = now || Date.now();
    const a = t && t.a, m = (t && t.m) || 0, started = t && t.c ? Object.keys(t.c).length : 0;
    if (!a && !m) return { s: started ? 'started' : 'new', n: started };
    const man = m > (a ? a.ts : 0), ts = man ? m : a.ts, old = now - ts > OLD_DAYS * DAY, low = !man && a.ok / a.n < PASS;
    return { s: old || low ? 'review' : 'done', low, old, man, ts, a: a || null, n: started };
  }
  function answer(k, id, ok, attempt) {   // zapis odpowiedzi; zwraca true, gdy to pierwsze dobre rozwiązanie (za to jest XP)
    return edit(s => {
      const p = s.q[id] || [], first = !!ok && !p[2];
      s.q[id] = [ok ? 1 : 0, Math.floor(Date.now() / DAY), ok ? 1 : (p[2] || 0)];
      if (attempt) { const t = topic(s, k); (t.c = t.c || {})[id] = ok ? 1 : 0; }
      return first;
    });
  }
  function finish(k, list) {   // koniec podejścia do tematu
    return edit(s => { const t = topic(s, k), c = t.c || {}; t.a = { ok: list.filter(x => c[x.id] === 1).length, n: list.length, ts: Date.now() }; delete t.c; return t.a; });
  }
  const restart = k => edit(s => { delete topic(s, k).c; });
  const mark = (k, on) => edit(s => { const t = topic(s, k); if (on) t.m = Date.now(); else delete t.m; });
  function wrong(s) {   // zadania z ostatnim błędem, od najdawniejszych
    const out = [];
    Object.keys(s.q).forEach(id => { if (s.q[id][0]) return; const k = id.split('~')[0], t = G.EGZ_DATA.th[k] && all(k).find(x => x.id === id); if (t) out.push({ t, d: s.q[id][1] || 0 }); });
    return out.sort((a, b) => a.d - b.d).map(x => x.t);
  }

  G.EGZ_CORE = { norm, variants, same, check, tasks, all, answers, solution, fill, chunks, sentences, gaps, cap, login, key, load, save, status, answer, finish, restart, mark, wrong, PASS, OLD_DAYS };
})();
