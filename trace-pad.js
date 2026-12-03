// ═══════════════════════════════════════════════════════════════
//  SOWIE FISZKI — ✍️ TracePad: pole do pisania po śladzie (canvas)
//
//  Używają: tracing.html (tryb „✍️ Ćwicz na ekranie”) i app.html (tryb nauki).
//  Czysty JS, bez bibliotek i bez zależności od strony (jeden <style> z klasami tp-).
//
//  window.TracePad = {
//    loadFont(): Promise<void>   — ładuje MyTracingFont z 'MyTracingFont.ttf' (ścieżka względna
//                                  do strony); idempotentne; błąd → rozwiązuje się bez czcionki
//    create(host, opts): pad
//  }
//  opts = { text, font?, height?, doneAt? (0.72), minAccuracy? (0.55), onProgress?(p), onDone?(r) }
//    p = { coverage, accuracy } (0..1) — w trakcie rysowania (najwyżej raz na klatkę)
//    r = { coverage, accuracy, strokes, ms } — raz, gdy coverage >= doneAt i accuracy >= minAccuracy
//  pad = { reset(), destroy(), setText(t), result(), el,
//          showPattern(on) }   ← dodatkowo: ukrywa/pokazuje ślad (tryb „z pamięci”), ocena bez zmian
//
//  Wygląd: zmienne CSS na hoście (albo wyżej) — --tp-bg, --tp-line-top, --tp-line-mid,
//  --tp-line-base, --tp-line-desc, --tp-pattern, --tp-pattern-dot, --tp-ink ('rainbow' albo kolor),
//  --tp-glow, --tp-fill ('rainbow' albo kolor), --tp-mark. Klasa „tp-dark” na hoście = ciemna tablica.
//  Kolory czytane przy rysowaniu wzoru (create / setText / zmiana rozmiaru).
//
//  Ocena: maska wzoru na siatce co 3 px (litery lekko pogrubione) — coverage = część komórek wzoru
//  pokrytych tuszem (linia + 5 px tolerancji), accuracy = średnia waga „blisko wzoru” komórek środka
//  linii tuszu (1 przy literze, maleje do 0 ok. 9–16 px dalej); gdy tuszu jest > 2,4× więcej niż
//  droga po literach (szkielet maski) — bazgranie — accuracy maleje proporcjonalnie.
//  Ruch w pionie: litery wymagają chodzenia góra–dół (szkielet), a „zamalowanie” słowa poziomymi
//  kreskami — nie; gdy tusz przeszedł w pionie < VMIN drogi pionowej liter, accuracy maleje do 0
//  (drżenie ręki < VSTEP px się nie liczy).
//  Liczone przyrostowo przy każdym punkcie (bez przeliczania całości); onProgress najwyżej raz na
//  klatkę, onDone po oderwaniu palca / rysika (dziecko kończy rozpoczętą literę).
//  Zmiana rozmiaru (obrót telefonu): wzór przerysowany, tusz przeniesiony na nowe litery
//  (punkty zapisane względem linii tekstu); gdy zmieni się podział na linie — tusz od nowa.
// ═══════════════════════════════════════════════════════════════
(function () {
  'use strict';
  if (window.TracePad) return;

  const FONT_NAME = 'MyTracingFont';
  const FONT_URL = 'MyTracingFont.ttf';
  const DEF_FONT = "'MyTracingFont', 'Nunito', sans-serif";
  const G = 3;              // krok siatki oceny (px CSS)
  const TOL = 5;            // tolerancja pokrycia wokół linii tuszu (px)
  const MAX_LINES = 3;
  const ECON = 2.4;          // ile razy więcej tuszu niż „droga po literach” bez kary (2–3 obrysowania)
  const VMIN = 0.45;         // min. część drogi pionowej liter, którą musi przejść tusz (bez kary)
  const VSTEP = 6;           // ruch w pionie liczony od zmiany o ≥ VSTEP px (drżenie ręki się nie liczy)

  const RAINBOW = ['#e11d48', '#f97316', '#d99a06', '#16a34a', '#0891b2', '#2563eb', '#7c3aed', '#db2777'];
  const DEFAULTS = {
    '--tp-line-top': '#93c5fd', '--tp-line-mid': '#f9a8a8', '--tp-line-base': '#f87171', '--tp-line-desc': '#c7dcfb',
    '--tp-pattern': '#e2e6ee', '--tp-pattern-dot': '#97a1b3', '--tp-ink': 'rainbow', '--tp-glow': 'rgba(124,58,237,.35)',
    '--tp-fill': 'rainbow', '--tp-mark': '#22c55e'
  };

  const CSS = [
    '.tp-pad{position:relative;display:block;width:100%;overflow:hidden;box-sizing:border-box;',
    'border-radius:var(--tp-radius,18px);background:var(--tp-bg,linear-gradient(180deg,#fffef9 0%,#fbf6e9 100%));',
    'box-shadow:var(--tp-shadow,0 10px 28px rgba(0,0,0,.28),inset 0 0 0 1px rgba(80,60,20,.10));',
    'touch-action:none;-ms-touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;',
    '-webkit-tap-highlight-color:transparent;cursor:crosshair;outline:none;transition:box-shadow .45s ease;}',
    '.tp-pad>canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;}',
    '.tp-pad .tp-pattern{transition:opacity .7s ease;}',
    '.tp-pad.tp-pat-off .tp-pattern{opacity:0;}',
    '.tp-pad .tp-ink{transition:opacity .7s ease;}',
    '.tp-pad.tp-done{cursor:default;animation:tp-pop .7s ease;',
    'box-shadow:var(--tp-done-shadow,0 0 0 3px rgba(250,204,21,.9),0 0 30px rgba(250,204,21,.5),0 10px 28px rgba(0,0,0,.28));}',
    '.tp-pad.tp-done .tp-ink{opacity:var(--tp-done-ink,.22);}',
    '@keyframes tp-pop{0%{transform:scale(1)}35%{transform:scale(1.022)}100%{transform:scale(1)}}',
    '.tp-dark .tp-pad,.tp-pad.tp-dark{--tp-bg:linear-gradient(180deg,#22283f 0%,#1a1f33 100%);',
    '--tp-shadow:0 10px 28px rgba(0,0,0,.4),inset 0 0 0 1px rgba(255,255,255,.10);',
    '--tp-line-top:rgba(147,197,253,.55);--tp-line-mid:rgba(252,165,165,.45);--tp-line-base:rgba(248,113,113,.75);',
    '--tp-line-desc:rgba(191,219,254,.22);--tp-pattern:rgba(255,255,255,.13);--tp-pattern-dot:rgba(255,255,255,.6);',
    '--tp-glow:rgba(255,255,255,.35);--tp-done-ink:.3;}',
    '@media (prefers-reduced-motion:reduce){.tp-pad,.tp-pad>canvas{animation:none!important;transition:none!important;}}'
  ].join('');

  function injectCss() {
    if (document.getElementById('tp-style')) return;
    const s = document.createElement('style');
    s.id = 'tp-style';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  const pads = new Set();

  // ═══ Czcionka ═══
  let fontP = null;
  const famOf = (f) => String(f.family || '').replace(/["']/g, '').trim();
  function findFace(loadedOnly) {
    let hit = null;
    try {
      document.fonts.forEach((f) => { if (!hit && famOf(f) === FONT_NAME && (!loadedOnly || f.status === 'loaded')) hit = f; });
    } catch (e) {}
    return hit;
  }
  function loadFont() {
    if (fontP) return fontP;
    fontP = new Promise((resolve) => {
      let fin = false;
      const done = () => { if (!fin) { fin = true; resolve(); } };
      try {
        if (!document.fonts || typeof FontFace === 'undefined') { done(); return; }
        if (findFace(true)) { done(); return; }
        const css = findFace(false);                                 // @font-face strony (np. tracing.html)
        const face = css || new FontFace(FONT_NAME, "url('" + FONT_URL + "')");
        face.load().then((f) => {
          try { if (!css) document.fonts.add(f); } catch (e) {}
          done();
          pads.forEach((p) => p._fontChanged());                     // pola narysowane czcionką zastępczą
        }, done);
        setTimeout(done, 8000);
      } catch (e) { done(); }
    });
    return fontP;
  }

  // ═══ Pomiar tekstu (wspólny niewidoczny canvas) ═══
  const mctx = document.createElement('canvas').getContext('2d');
  function fontMetrics(font) {
    try {
      mctx.font = '100px ' + font;
      const up = (c) => mctx.measureText(c).actualBoundingBoxAscent || 0;
      const dn = (c) => mctx.measureText(c).actualBoundingBoxDescent || 0;
      const asc = Math.max.apply(null, 'lbdhkfTHLB'.split('').map(up)) || 72;
      const xh = up('x') || up('o') || 46;
      const desc = Math.max.apply(null, 'gjpqy'.split('').map(dn)) || 24;
      return { asc: asc / 100, xh: Math.min(xh, asc * 0.9) / 100, desc: desc / 100 };
    } catch (e) { return { asc: 0.72, xh: 0.46, desc: 0.24 }; }
  }
  function measure(s, font) {
    mctx.font = '100px ' + font;
    const m = mctx.measureText(s);
    const adv = m.width || s.length * 55;
    let left = m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight;
    if (!(isFinite(left) && isFinite(right)) || (left === 0 && right === 0)) { left = 0; right = adv; }
    return {
      w: Math.max(left + right, 1) / 100, left: left / 100, right: right / 100,
      asc: (m.actualBoundingBoxAscent || 0) / 100, desc: (m.actualBoundingBoxDescent || 0) / 100
    };
  }

  // Miejsca podziału: spacja albo po łączniku („brother-in-law” → „brother-” / „in-law”)
  function pieces(text) {
    const out = [];
    text.split(' ').forEach((word) => {
      if (!word) return;
      const parts = word.replace(/-(?=.)/g, '-\u0001').split('\u0001');
      parts.forEach((p, i) => out.push({ s: p, sp: i === parts.length - 1 }));
    });
    return out;
  }
  function joinPieces(ps) {
    let s = '';
    ps.forEach((p, i) => { s += p.s; if (p.sp && i < ps.length - 1) s += ' '; });
    return s;
  }
  function splits(n, k) {          // wszystkie podziały n kawałków na k linii (indeksy początków)
    const res = [];
    if (k === 1) return [[0]];
    if (k === 2) { for (let a = 1; a < n; a++) res.push([0, a]); return res; }
    for (let a = 1; a < n - 1; a++) for (let b = a + 1; b < n; b++) res.push([0, a, b]);
    return res;
  }

  // Długość „drogi po literach” w komórkach siatki: szkielet maski (pocienianie Zhang–Suen)
  function skeletonCells(src, W, H) {
    const m = new Uint8Array(src);
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : m[y * W + x];
    const nb = new Array(8);
    for (let it = 0, changed = true; changed && it < 40; it++) {
      changed = false;
      for (let step = 0; step < 2; step++) {
        const del = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          if (!m[y * W + x]) continue;
          nb[0] = at(x, y - 1); nb[1] = at(x + 1, y - 1); nb[2] = at(x + 1, y); nb[3] = at(x + 1, y + 1);
          nb[4] = at(x, y + 1); nb[5] = at(x - 1, y + 1); nb[6] = at(x - 1, y); nb[7] = at(x - 1, y - 1);
          let b = 0, a = 0;
          for (let i = 0; i < 8; i++) { b += nb[i]; if (!nb[i] && nb[(i + 1) & 7]) a++; }
          if (b < 2 || b > 6 || a !== 1) continue;
          if (step === 0 ? (nb[0] && nb[2] && nb[4]) || (nb[2] && nb[4] && nb[6]) : (nb[0] && nb[2] && nb[6]) || (nb[0] && nb[4] && nb[6])) continue;
          del.push(y * W + x);
        }
        for (let i = 0; i < del.length; i++) m[del[i]] = 0;
        if (del.length) changed = true;
      }
    }
    let n = 0, dy = 0;
    for (let i = 0; i < m.length; i++) {
      if (!m[i]) continue;
      n++;
      const x = i % W, y = (i - x) / W;
      if (at(x, y + 1) || at(x - 1, y + 1) || at(x + 1, y + 1)) dy++;   // krok w dół = G px drogi w pionie
    }
    return { n, dy };
  }

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const frac = (v, d) => { v = +v; return isFinite(v) && v > 0 && v <= 1 ? v : d; };
  const normText = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const reduceMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  // ═══ Pole ═══
  function create(host, opts) {
    if (!host || !host.appendChild) throw new Error('TracePad.create: brak elementu host');
    injectCss();
    opts = opts || {};
    const o = {
      text: normText(opts.text),
      font: opts.font || DEF_FONT,
      height: +opts.height > 0 ? +opts.height : 0,
      doneAt: frac(opts.doneAt, 0.72),
      minAccuracy: frac(opts.minAccuracy, 0.55),
      onProgress: typeof opts.onProgress === 'function' ? opts.onProgress : null,
      onDone: typeof opts.onDone === 'function' ? opts.onDone : null
    };

    const el = document.createElement('div');
    el.className = 'tp-pad';
    el.setAttribute('role', 'img');
    const mk = (cls) => { const c = document.createElement('canvas'); c.className = cls; el.appendChild(c); return c; };
    const cvGuide = mk('tp-guides'), cvPat = mk('tp-pattern'), cvInk = mk('tp-ink'), cvFx = mk('tp-fx');
    host.appendChild(el);

    // stan
    let W = 0, H = 0, dpr = 1, rawDpr = 0, L = null, col = DEFAULTS;
    let cols = 0, rows = 0, pat = null, near = null, cov = null, inkC = null;
    let patN = 0, covN = 0, inkN = 0, inkNearN = 0, skN = 0, skDy = 0, inkDy = 0, dyAnchor = 0;
    let disk = [], lw = 10;
    let strokes = [], cur = null, activeId = null, rect = null, strokeCount = 0;
    let t0 = 0, tDone = 0, done = false, destroyed = false, patVisible = true;
    let progRaf = 0, animRaf = 0, layoutRaf = 0;
    let inkStyle = '#7c3aed', fillStyle = '#7c3aed';

    function cssVar(name) {
      let v = '';
      try { v = getComputedStyle(el).getPropertyValue(name).trim(); } catch (e) {}
      return v || DEFAULTS[name];
    }
    function readColors() {
      const c = {};
      Object.keys(DEFAULTS).forEach((k) => { c[k] = cssVar(k); });
      return c;
    }

    // ── Układ: rozmiar czcionki, podział na linie, położenie linii ──
    function computeLayout(width) {
      const font = o.font, M = fontMetrics(font);
      const baseH = o.height || (width < 420 ? 165 : width < 720 ? 190 : 210);
      const padX = clamp(width * 0.045, 10, 30);
      const availW = Math.max(40, width - 2 * padX);
      const ps = pieces(o.text);
      const GAP = 0.16;
      const evalSplit = (starts, h) => {
        const lines = starts.map((s, i) => joinPieces(ps.slice(s, starts[i + 1] == null ? ps.length : starts[i + 1])));
        const ms = lines.map((s) => measure(s, font));
        const up = Math.max(M.asc, ...ms.map((m) => m.asc));
        const dn = Math.max(M.desc, ...ms.map((m) => m.desc));
        const padY = Math.max(8, h * 0.07);
        const totalEm = lines.length * (up + dn) + (lines.length - 1) * GAP;
        const fsH = (h - 2 * padY) / totalEm;
        const fsW = availW / Math.max(...ms.map((m) => m.w));
        return { lines, ms, up, dn, fs: Math.min(fsH, fsW, 320), h, padY };
      };
      let best = null;
      if (!ps.length) best = evalSplit([0], baseH);
      for (let k = 1; k <= MAX_LINES && k <= ps.length; k++) {
        const h = o.height || Math.round(baseH * (k === 1 ? 1 : k === 2 ? 1.55 : 2.05));
        let bk = null;
        const ss = splits(ps.length, k);
        if (ss.length > 400) continue;
        ss.forEach((st) => { const r = evalSplit(st, h); if (!bk || r.fs > bk.fs) bk = r; });
        if (bk && (!best || bk.fs > best.fs * 1.2)) best = bk;
      }
      const fs = Math.max(8, best.fs), h = best.h;
      const blockH = best.lines.length * (best.up + best.dn) * fs + (best.lines.length - 1) * GAP * fs;
      let y = (h - blockH) / 2;
      let minX = Infinity, maxX = -Infinity;
      const lines = best.lines.map((s, i) => {
        const m = best.ms[i];
        const base = y + best.up * fs;
        y += (best.up + best.dn + GAP) * fs;
        const x0 = width / 2 - (m.right - m.left) * fs / 2;          // środek „atramentu” litery na środku pola
        minX = Math.min(minX, x0 - m.left * fs); maxX = Math.max(maxX, x0 + m.right * fs);
        return { s, x0, base, left: x0 - m.left * fs, right: x0 + m.right * fs };
      });
      return { W: width, H: h, fs, M, lines, minX, maxX, font };
    }

    function fontStr() { return L.fs.toFixed(2) + 'px ' + L.font; }

    // ── Rysowanie: linie pomocnicze, wzór, maska ──
    function hline(g, y, color, w, dash) {
      g.save();
      g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []);
      g.beginPath(); g.moveTo(Math.max(6, W * 0.02), y); g.lineTo(W - Math.max(6, W * 0.02), y); g.stroke();
      g.restore();
    }
    function drawGuides() {
      const g = cvGuide.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const fs = L.fs, M = L.M;
      L.lines.forEach((ln) => {
        hline(g, ln.base - M.asc * fs, col['--tp-line-top'], 1.5);
        hline(g, ln.base - M.xh * fs, col['--tp-line-mid'], 1.5, [9, 7]);
        hline(g, ln.base, col['--tp-line-base'], 2.2);
        hline(g, ln.base + M.desc * fs, col['--tp-line-desc'], 1.2, [3, 6]);
        if (!patVisible) {            // ślad ukryty — znaczniki: gdzie zacząć i gdzie skończyć
          const r = clamp(fs * 0.035, 3, 6), yb = ln.base;
          g.save();
          g.fillStyle = col['--tp-mark'];
          g.beginPath(); g.arc(ln.left, yb, r, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 0.55; g.strokeStyle = col['--tp-mark']; g.lineWidth = 2.5; g.lineCap = 'round';
          g.beginPath(); g.moveTo(ln.right, yb - M.xh * fs * 0.6); g.lineTo(ln.right, yb + 2); g.stroke();
          g.restore();
        }
      });
    }
    function drawText(g, mode) {
      g.font = fontStr();
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      L.lines.forEach((ln) => {
        if (mode === 'track' || mode === 'fill' || mode === 'mask') g.fillText(ln.s, ln.x0, ln.base);
        g.strokeText(ln.s, ln.x0, ln.base);
      });
    }
    function drawPattern() {
      const g = cvPat.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const fs = L.fs;
      // szeroki jasny „tor” po literach
      g.save();
      g.fillStyle = col['--tp-pattern']; g.strokeStyle = col['--tp-pattern'];
      g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = Math.max(4, fs * 0.075);
      drawText(g, 'track');
      g.restore();
      // kropkowany kontur liter
      g.save();
      g.strokeStyle = col['--tp-pattern-dot']; g.lineCap = 'round'; g.lineJoin = 'round';
      g.lineWidth = clamp(fs * 0.02, 1.4, 3.2);
      g.setLineDash([0.01, clamp(fs * 0.045, 3.5, 8)]);
      drawText(g, 'dots');
      g.restore();
    }
    function buildMask() {
      cols = Math.max(1, Math.ceil(W / G)); rows = Math.max(1, Math.ceil(H / G));
      const c = document.createElement('canvas'); c.width = cols; c.height = rows;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.setTransform(1 / G, 0, 0, 1 / G, 0, 0);
      g.fillStyle = '#000'; g.strokeStyle = '#000'; g.lineJoin = 'round';
      g.lineWidth = Math.max(1.5, L.fs * 0.025);                     // lekko pogrubione litery
      drawText(g, 'mask');
      const d = g.getImageData(0, 0, cols, rows).data;
      const n = cols * rows;
      pat = new Uint8Array(n); patN = 0;
      for (let i = 0; i < n; i++) if (d[i * 4 + 3] > 70) { pat[i] = 1; patN++; }
      // odległość od wzoru (mapa „chamfer” 3-4) → strefa „blisko wzoru” dla dokładności
      const INF = 1e6, dist = new Float32Array(n);
      for (let i = 0; i < n; i++) dist[i] = pat[i] ? 0 : INF;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const i = y * cols + x; let v = dist[i];
        if (x > 0) v = Math.min(v, dist[i - 1] + 3);
        if (y > 0) {
          v = Math.min(v, dist[i - cols] + 3);
          if (x > 0) v = Math.min(v, dist[i - cols - 1] + 4);
          if (x < cols - 1) v = Math.min(v, dist[i - cols + 1] + 4);
        }
        dist[i] = v;
      }
      for (let y = rows - 1; y >= 0; y--) for (let x = cols - 1; x >= 0; x--) {
        const i = y * cols + x; let v = dist[i];
        if (x < cols - 1) v = Math.min(v, dist[i + 1] + 3);
        if (y < rows - 1) {
          v = Math.min(v, dist[i + cols] + 3);
          if (x < cols - 1) v = Math.min(v, dist[i + cols + 1] + 4);
          if (x > 0) v = Math.min(v, dist[i + cols - 1] + 4);
        }
        dist[i] = v;
      }
      // waga „blisko wzoru”: 1 do d1 od brzegu liter, potem maleje do 0 przy d2
      const d1 = clamp(L.fs * 0.03, 3, 6) / G * 3, d2 = clamp(L.fs * 0.09, 9, 16) / G * 3;   // jednostki mapy: G/3 px
      near = new Float32Array(n);
      for (let i = 0; i < n; i++) { const v = dist[i]; near[i] = v <= d1 ? 1 : v >= d2 ? 0 : (d2 - v) / (d2 - d1); }
      const sk = skeletonCells(pat, cols, rows); skN = sk.n; skDy = sk.dy * G;
      cov = new Uint8Array(n); inkC = new Uint8Array(n);
      covN = 0; inkN = 0; inkNearN = 0; inkDy = 0;
      // „pieczątka” pokrycia: linia tuszu + tolerancja
      const R = (lw / 2 + TOL) / G, Ri = Math.ceil(R);
      disk = [];
      for (let dy = -Ri; dy <= Ri; dy++) for (let dx = -Ri; dx <= Ri; dx++) if (dx * dx + dy * dy <= (R + 0.35) * (R + 0.35)) disk.push(dx, dy);
    }

    function makeGrad(g, spec) {
      if (spec && spec !== 'rainbow') return spec;
      const gr = g.createLinearGradient(Math.max(0, L.minX - 10), 0, Math.min(W, L.maxX + 10), 0);
      RAINBOW.forEach((c, i) => gr.addColorStop(i / (RAINBOW.length - 1), c));
      return gr;
    }
    function inkCtx() {
      const g = cvInk.getContext('2d');
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = lw;
      g.strokeStyle = inkStyle; g.fillStyle = inkStyle;
      g.shadowColor = col['--tp-glow']; g.shadowBlur = Math.max(4, lw * 0.7);
      return g;
    }

    // ── Ocena (przyrostowo) ──
    function stamp(px, py) {
      const cx = Math.floor(px / G), cy = Math.floor(py / G);
      if (cx >= 0 && cy >= 0 && cx < cols && cy < rows) {
        const i = cy * cols + cx;
        if (!inkC[i]) { inkC[i] = 1; inkN++; inkNearN += near[i]; }
      }
      for (let k = 0; k < disk.length; k += 2) {
        const x = cx + disk[k], y = cy + disk[k + 1];
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const j = y * cols + x;
        if (!cov[j]) { cov[j] = 1; if (pat[j]) covN++; }
      }
    }
    function stampSeg(x1, y1, x2, y2) {
      const d = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(d / (G * 0.7)));
      for (let k = 1; k <= n; k++) stamp(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n);
      const v = Math.abs(y2 - dyAnchor);
      if (v >= VSTEP) { inkDy += v; dyAnchor = y2; }   // droga w pionie (bez drżenia ręki)
    }
    const coverage = () => (patN ? Math.min(1, covN / patN) : 0);
    // dokładność = średnia waga „blisko wzoru” komórek środka linii tuszu; gdy tuszu jest dużo więcej,
    // niż wymaga droga po literach (szkielet wzoru), to bazgranie — dokładność maleje proporcjonalnie
    const accuracy = () => {
      if (!inkN) return 0;
      let a = inkNearN / inkN;
      if (skN) a *= Math.min(1, (ECON * skN) / inkN);
      if (skDy >= 12 * G) a *= Math.min(1, inkDy / (VMIN * skDy));   // poziome „zamalowywanie” bez ruchu góra–dół
      return a;
    };

    // ── Punkty tuszu względem linii tekstu (przeżyją zmianę rozmiaru) ──
    function toUnits(x, y) {
      let li = 0, bd = Infinity;
      L.lines.forEach((ln, i) => { const d = Math.abs(y - (ln.base - L.M.xh * L.fs / 2)); if (d < bd) { bd = d; li = i; } });
      const ln = L.lines[li];
      return [li, (x - ln.x0) / L.fs, (y - ln.base) / L.fs];
    }
    function fromUnits(p) {
      const ln = L.lines[Math.min(p[0], L.lines.length - 1)];
      return [ln.x0 + p[1] * L.fs, ln.base + p[2] * L.fs];
    }

    // ── Pociągnięcia ──
    function beginStroke(x, y) {
      cur = { pts: [toUnits(x, y)], lx: x, ly: y, mx: x, my: y };
      dyAnchor = y;
      strokes.push(cur);
      const g = inkCtx();
      g.beginPath(); g.arc(x, y, lw / 2, 0, Math.PI * 2); g.fill();
      stamp(x, y);
    }
    function extendStroke(x, y) {
      if (Math.hypot(x - cur.lx, y - cur.ly) < 1.2) return;
      const mx = (cur.lx + x) / 2, my = (cur.ly + y) / 2;
      const g = inkCtx();
      g.beginPath(); g.moveTo(cur.mx, cur.my); g.quadraticCurveTo(cur.lx, cur.ly, mx, my); g.stroke();
      stampSeg(cur.lx, cur.ly, x, y);
      cur.mx = mx; cur.my = my; cur.lx = x; cur.ly = y;
      cur.pts.push(toUnits(x, y));
    }
    function endStroke() {
      if (!cur) return;
      const g = inkCtx();
      g.beginPath(); g.moveTo(cur.mx, cur.my); g.lineTo(cur.lx, cur.ly); g.stroke();
      cur = null;
    }
    function replayInk() {
      const g = inkCtx();
      strokes.forEach((s) => {
        const pts = s.pts.map(fromUnits);
        if (!pts.length) return;
        let [lx, ly] = pts[0], mx = lx, my = ly;
        dyAnchor = ly;
        g.beginPath(); g.arc(lx, ly, lw / 2, 0, Math.PI * 2); g.fill();
        stamp(lx, ly);
        g.beginPath(); g.moveTo(lx, ly);
        for (let i = 1; i < pts.length; i++) {
          const [x, y] = pts[i], nx = (lx + x) / 2, ny = (ly + y) / 2;
          g.quadraticCurveTo(lx, ly, nx, ny);
          stampSeg(lx, ly, x, y);
          lx = x; ly = y; mx = nx; my = ny;
        }
        g.lineTo(lx, ly); g.stroke();
        if (s === cur) { s.lx = lx; s.ly = ly; s.mx = mx; s.my = my; }
      });
    }

    // ── Układ + przerysowanie (create, setText, zmiana rozmiaru, czcionka) ──
    function relayout(force) {
      if (destroyed) return;
      const width = el.clientWidth || host.clientWidth || 0;
      if (!width) return;                                             // pole ukryte — poczekaj na rozmiar
      const raw = Math.min(window.devicePixelRatio || 1, 2.5);
      if (!force && L && Math.abs(width - W) < 1 && raw === rawDpr) return;
      const oldLines = L ? L.lines.length : 0;
      const nl = computeLayout(width);
      let ndpr = raw;
      if (nl.W * nl.H * ndpr * ndpr > 3.2e6) ndpr = Math.max(1, Math.sqrt(3.2e6 / (nl.W * nl.H)));
      L = nl; W = nl.W; H = nl.H; dpr = ndpr; rawDpr = raw;
      el.style.height = H + 'px';
      [cvGuide, cvPat, cvInk, cvFx].forEach((c) => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
      [cvInk, cvFx].forEach((c) => c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0));
      col = readColors();
      lw = clamp(Math.round(L.fs * 0.085), 7, 18);
      const g0 = cvInk.getContext('2d');
      inkStyle = makeGrad(g0, col['--tp-ink']);
      fillStyle = makeGrad(cvFx.getContext('2d'), col['--tp-fill']);
      drawGuides();
      drawPattern();
      buildMask();
      el.setAttribute('aria-label', 'Pole do pisania po śladzie: ' + o.text);
      if (oldLines && oldLines !== L.lines.length) { strokes = []; cur = null; }   // inny podział — tusz od nowa
      replayInk();
      if (done) paintFill(1, null);
    }
    function scheduleLayout() {
      if (layoutRaf || destroyed) return;
      layoutRaf = requestAnimationFrame(() => { layoutRaf = 0; relayout(false); });
    }

    // ── Postęp i zaliczenie ──
    function scheduleProgress() {
      if (!progRaf) progRaf = requestAnimationFrame(() => { progRaf = 0; emitProgress(); });
    }
    function emitProgress() {
      if (progRaf) { cancelAnimationFrame(progRaf); progRaf = 0; }
      if (destroyed || done || !L) return;
      if (o.onProgress) { try { o.onProgress({ coverage: r3(coverage()), accuracy: r3(accuracy()) }); } catch (e) { console.error(e); } }
      // zaliczenie po oderwaniu palca / rysika — dziecko kończy rozpoczętą literę
      if (!done && L && inkN && activeId === null && coverage() >= o.doneAt && accuracy() >= o.minAccuracy) finish();
    }
    function finish() {
      done = true; tDone = Date.now();
      if (cur) endStroke();
      el.classList.add('tp-done');
      const r = api.result();
      animateFill();
      if (o.onDone) { try { o.onDone(r); } catch (e) { console.error(e); } }
    }

    // ── Animacja: wzór „wypełnia się” kolorem od lewej do prawej + iskierki ──
    function paintFill(p, sparks) {
      const g = cvFx.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const x = L.minX - 12 + (L.maxX - L.minX + 24) * p;
      g.save();
      g.beginPath(); g.rect(0, 0, x, H); g.clip();
      g.fillStyle = fillStyle; g.strokeStyle = fillStyle;
      g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = Math.max(2, L.fs * 0.045);
      g.shadowColor = col['--tp-glow']; g.shadowBlur = Math.max(6, L.fs * 0.06);
      drawText(g, 'fill');
      g.restore();
      if (sparks) sparks.forEach((s) => {
        const a = Math.max(0, 1 - s.age / s.life);
        if (!a) return;
        g.save();
        g.globalAlpha = a; g.translate(s.x, s.y); g.rotate(s.rot);
        g.fillStyle = s.c;
        const r = s.r * (0.6 + 0.4 * a);
        g.beginPath();
        for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4, rr = i % 2 ? r * 0.32 : r; g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
        g.closePath(); g.fill();
        g.restore();
      });
    }
    function animateFill() {
      if (animRaf) cancelAnimationFrame(animRaf);
      if (reduceMotion()) { paintFill(1, null); return; }
      const DUR = 850, start = performance.now(), sparks = [];
      const SC = ['#fde047', '#ffffff', '#f9a8d4', '#a5f3fc', '#fdba74'];
      let last = start;
      const tick = (now) => {
        if (destroyed || !done) { animRaf = 0; return; }
        const t = Math.min(1, (now - start) / DUR), p = 1 - Math.pow(1 - t, 3), dt = now - last;
        last = now;
        if (t < 1) {
          const x = L.minX - 12 + (L.maxX - L.minX + 24) * p;
          for (let k = 0; k < 2; k++) {
            const ln = L.lines[Math.floor(Math.random() * L.lines.length)];
            sparks.push({
              x: x + (Math.random() - 0.5) * 10, y: ln.base - Math.random() * L.M.asc * L.fs,
              vx: (Math.random() - 0.3) * 0.12, vy: -0.05 - Math.random() * 0.12,
              r: 3 + Math.random() * 5, rot: Math.random() * 3, age: 0, life: 420 + Math.random() * 380,
              c: SC[Math.floor(Math.random() * SC.length)]
            });
          }
        }
        sparks.forEach((s) => { s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += dt * 0.004; });
        for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].age >= sparks[i].life) sparks.splice(i, 1);
        paintFill(p, sparks);
        if (t < 1 || sparks.length) animRaf = requestAnimationFrame(tick);
        else { animRaf = 0; paintFill(1, null); }
      };
      animRaf = requestAnimationFrame(tick);
    }

    // ── Wskaźnik (mysz, palec, rysik) ──
    function pos(e) { return [e.clientX - rect.left, e.clientY - rect.top]; }
    function onDown(e) {
      if (destroyed || done || !L || activeId !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      activeId = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      rect = el.getBoundingClientRect();
      if (!t0) t0 = Date.now();
      strokeCount++;
      const [x, y] = pos(e);
      beginStroke(x, y);
      scheduleProgress();
    }
    function onMove(e) {
      if (e.pointerId !== activeId || !cur || done) return;
      e.preventDefault();
      let list = null;
      try { list = e.getCoalescedEvents ? e.getCoalescedEvents() : null; } catch (err) {}
      (list && list.length ? list : [e]).forEach((ev) => { const [x, y] = pos(ev); extendStroke(x, y); });
      scheduleProgress();
    }
    function onUp(e) {
      if (e.pointerId !== activeId) return;
      activeId = null;
      if (cur) endStroke();
      try { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
      emitProgress();
    }
    const noDef = (e) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);
    el.addEventListener('contextmenu', noDef);
    el.addEventListener('touchstart', noDef, { passive: false });   // iOS: bez lupy, przewijania i podwójnego stuknięcia
    el.addEventListener('touchmove', noDef, { passive: false });
    el.addEventListener('dragstart', noDef);

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(scheduleLayout); ro.observe(el); }
    window.addEventListener('resize', scheduleLayout);

    function clearInk() {
      strokes = []; cur = null; activeId = null; strokeCount = 0;
      t0 = 0; tDone = 0; done = false;
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      if (progRaf) { cancelAnimationFrame(progRaf); progRaf = 0; }
      el.classList.remove('tp-done');
      [cvInk, cvFx].forEach((c) => { const g = c.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); });
      if (cov) { cov.fill(0); inkC.fill(0); }
      covN = 0; inkN = 0; inkNearN = 0; inkDy = 0;
    }

    const api = {
      el,
      reset() { if (!destroyed) clearInk(); },
      setText(t) {
        if (destroyed) return;
        o.text = normText(t);
        clearInk();
        L = null;
        relayout(true);
      },
      result() {
        return {
          coverage: r3(coverage()), accuracy: r3(accuracy()), strokes: strokeCount,
          ms: t0 ? Math.max(0, (done ? tDone : Date.now()) - t0) : 0
        };
      },
      showPattern(on) {
        if (destroyed) return;
        patVisible = !!on;
        el.classList.toggle('tp-pat-off', !patVisible);
        if (L) drawGuides();
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        [animRaf, progRaf, layoutRaf].forEach((r) => { if (r) cancelAnimationFrame(r); });
        if (ro) ro.disconnect();
        window.removeEventListener('resize', scheduleLayout);
        pads.delete(api);
        if (el.parentNode) el.parentNode.removeChild(el);
      },
      _fontChanged() { if (!destroyed && L) relayout(true); }
    };
    pads.add(api);
    relayout(true);
    if (!L) scheduleLayout();
    loadFont();
    return api;
  }

  window.TracePad = { loadFont, create };
})();
