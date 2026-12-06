/*!
 * Test Skaner — wspólny rdzeń generatora i skanera.
 *
 *  1. Format klucza zapisany w kodzie QR na karcie.
 *  2. Geometria karty (JEDNO źródło prawdy: generator rysuje z tych liczb, skaner z nich czyta).
 *  3. Rozpoznawanie zdjęcia karty (czyste JS, bez OpenCV): znaczniki w rogach → perspektywa → QR → kratki.
 *
 * Zasada zgodności: wydrukowanych kart nie da się „zaktualizować”. Każda zmiana geometrii
 * lub formatu QR = nowa wersja (TS4…), a stare wersje (v2, v3) zostają w tym pliku na zawsze.
 *
 * Wymaga globalnego jsQR (https://cdn.jsdelivr.net/npm/jsqr@1.4.0) tylko do skanowania.
 */
(function (root) {
  'use strict';

  var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  var MAX_TASKS = 120;

  function tsError(code, message, extra) {
    var e = new Error(message);
    e.code = code;
    if (extra) for (var k in extra) e[k] = extra[k];
    return e;
  }

  /* =====================================================================
   * 1. KLUCZ W KODZIE QR
   * ---------------------------------------------------------------------
   * v3 (od grudnia 2026): "TS3:" + tokeny, tylko znaki trybu alfanumerycznego QR
   *   cyfra 2–6  → liczba opcji dla kolejnych zadań,
   *   litera A–F → zadanie zamknięte z tą poprawną odpowiedzią,
   *   "*"        → zadanie otwarte (ocenia nauczyciel).
   *   Np. "TS3:4ABDC*3BA" = zad. 1–4: A–D (klucz A,B,D,C), 5: otwarte, 6–7: A–C (B, A).
   *   ≈ 1 znak na zadanie → mały, „gruby” kod QR, łatwy do odczytania aparatem.
   * v2 (karty drukowane do 2026): JSON {"v":2,"t":[[liczbaOpcji, indeksPoprawnej], …]}, [0,0] = otwarte.
   * ===================================================================== */
  function encodeKey(tasks) {
    var s = 'TS3:', cur = 0;
    for (var i = 0; i < tasks.length; i++) {
      var t = tasks[i];
      if (t.type === 'open') { s += '*'; continue; }
      if (t.options !== cur) { s += String(t.options); cur = t.options; }
      s += LETTERS[t.correct];
    }
    return s;
  }

  function decodeKey(text) {
    var raw = String(text == null ? '' : text).trim();
    var tasks = [];
    if (/^TS3:/i.test(raw)) {
      var body = raw.slice(4).toUpperCase(), cur = 0;
      for (var i = 0; i < body.length; i++) {
        var ch = body[i];
        if (ch >= '2' && ch <= '6') { cur = +ch; continue; }
        if (ch === '*') { tasks.push({ nr: tasks.length + 1, type: 'open' }); continue; }
        var idx = LETTERS.indexOf(ch);
        if (idx < 0 || !cur || idx >= cur) throw tsError('BAD_QR', 'Uszkodzony kod QR karty (znak „' + ch + '”).');
        tasks.push({ nr: tasks.length + 1, type: 'closed', options: cur, correct: idx });
      }
      if (!tasks.length || tasks.length > MAX_TASKS) throw tsError('BAD_QR', 'Kod QR karty ma złą liczbę zadań.');
      return { version: 3, tasks: tasks, text: raw };
    }
    if (raw.charAt(0) === '{') {
      var p;
      try { p = JSON.parse(raw); } catch (e) { throw tsError('BAD_QR', 'Kod QR nie pochodzi z generatora kart.'); }
      if (!p || !Array.isArray(p.t) || !p.t.length || p.t.length > 200) throw tsError('BAD_QR', 'Kod QR nie pochodzi z generatora kart.');
      for (var j = 0; j < p.t.length; j++) {
        var en = p.t[j];
        if (!Array.isArray(en) || en.length < 2) throw tsError('BAD_QR', 'Uszkodzony kod QR karty.');
        if (+en[0] === 0) { tasks.push({ nr: j + 1, type: 'open' }); continue; }
        var o = Math.max(2, Math.min(6, en[0] | 0));
        tasks.push({ nr: j + 1, type: 'closed', options: o, correct: Math.max(0, Math.min(o - 1, en[1] | 0)) });
      }
      return { version: 2, tasks: tasks, text: raw };
    }
    throw tsError('FOREIGN_QR', 'Ten kod QR nie pochodzi z generatora kart Test Skaner.');
  }

  /* =====================================================================
   * 2. GEOMETRIA KARTY
   * ===================================================================== */

  // v3 — jednostki: milimetry na arkuszu A4 (210 × 297). Wszystko ≥ 9 mm od krawędzi (margines drukarki).
  var V3 = {
    W: 210, H: 297,
    MARK: 10,                                        // bok czarnego kwadratu w rogu
    MC: [[14, 14], [196, 14], [196, 283], [14, 283]], // środki znaczników: LG, PG, PD, LD
    QR: { x: 158, y: 23, size: 38 },                 // biały kwadrat z kodem (z marginesem ciszy w środku)
    GRID: { x0: 11, x1: 199, y0: 72, y1: 274 },
    BOX: 6.4, PX: 8.4, NUMW: 10, MINGAP: 3, MAXGAP: 14,
    ROWMIN: 7.5, ROWMAX: 12, PREFROWS: 15,
    SCALE: 6                                         // px na mm w obrazie po wyprostowaniu (skaner)
  };

  function layoutV3(tasks) {
    var n = tasks.length, K = 0, i;
    for (i = 0; i < n; i++) if (tasks[i].type !== 'open') K = Math.max(K, tasks[i].options);
    if (!K) K = 3;
    K = Math.max(2, K);
    var G = V3.GRID, gridW = G.x1 - G.x0, gridH = G.y1 - G.y0;
    var colW = V3.NUMW + K * V3.PX;
    var maxCols = Math.max(1, Math.floor((gridW + V3.MINGAP) / (colW + V3.MINGAP)));
    var rowsMax = Math.floor(gridH / V3.ROWMIN);
    var cols = Math.min(maxCols, Math.max(1, Math.ceil(n / V3.PREFROWS)));
    if (cols * rowsMax < n) cols = Math.ceil(n / rowsMax);
    if (cols > maxCols || n < 1) {
      return { error: 'Za dużo zadań na jednej karcie: przy ' + K + ' odpowiedziach mieści się najwyżej ' + (maxCols * rowsMax) + ' zadań.' };
    }
    var rows = Math.ceil(n / cols);
    var pitchY = Math.min(V3.ROWMAX, gridH / rows);
    var gap = cols > 1 ? Math.min(V3.MAXGAP, (gridW - cols * colW) / (cols - 1)) : 0;
    var totalW = cols * colW + (cols - 1) * gap;
    var left = G.x0 + (gridW - totalW) / 2;
    var questions = [];
    for (i = 0; i < n; i++) {
      var t = tasks[i], c = Math.floor(i / rows), r = i % rows;
      var colX = left + c * (colW + gap), cy = G.y0 + (r + 0.5) * pitchY;
      var q = { nr: i + 1, type: t.type, col: c, row: r, cy: cy, colX: colX, numRight: colX + V3.NUMW - 1.6,
                areaX: colX + V3.NUMW, areaW: K * V3.PX, boxes: [] };
      if (t.type !== 'open') {
        q.options = t.options; q.correct = t.correct;
        for (var j = 0; j < t.options; j++) q.boxes.push({ cx: colX + V3.NUMW + (j + 0.5) * V3.PX, cy: cy });
      }
      questions.push(q);
    }
    return {
      version: 3, W: V3.W, H: V3.H, markers: V3.MC, markerSize: V3.MARK, qr: V3.QR,
      box: V3.BOX, pitchX: V3.PX, pitchY: pitchY, cols: cols, rows: rows, K: K,
      questions: questions, scale: V3.SCALE, channel: 'luma', inner: 0.58
    };
  }

  // v2 — stare karty (SVG 1200 × 1700, jednostki SVG). Liczby 1:1 z dawnego generator.html — NIE ZMIENIAĆ.
  var V2 = { W: 1200, H: 1700, MC: [[60, 60], [1140, 60], [1140, 1640], [60, 1640]], MARK: 60, QR: { x: 920, y: 100, size: 180, frame: true } };
  function layoutV2(tasks) {
    var n = tasks.length, maxPerCol = Math.ceil(n / 2);
    var rowH = Math.max(32, Math.min(70, Math.floor(1280 / maxPerCol)));
    var questions = [];
    for (var i = 0; i < n; i++) {
      var t = tasks[i], isLeft = i < maxPerCol, rowIdx = isLeft ? i : i - maxPerCol;
      var colX = isLeft ? 80 : 600, cy = 320 + (rowIdx + 0.5) * rowH;
      var q = { nr: i + 1, type: t.type, col: isLeft ? 0 : 1, row: rowIdx, cy: cy, boxes: [] };
      if (t.type !== 'open') {
        q.options = t.options; q.correct = t.correct;
        for (var j = 0; j < t.options; j++) q.boxes.push({ cx: colX + 100 + j * 60, cy: cy });
      }
      questions.push(q);
    }
    return {
      version: 2, W: V2.W, H: V2.H, markers: V2.MC, markerSize: V2.MARK,
      qr: V2.QR, box: 38, pitchX: 60, pitchY: rowH,
      questions: questions, scale: 1, channel: 'red', inner: 0.55
    };
  }

  function layoutFor(version, tasks) { return version === 2 ? layoutV2(tasks) : layoutV3(tasks); }

  /* =====================================================================
   * 3. ROZPOZNAWANIE
   * ===================================================================== */

  function toGray(rgba, w, h, channel) {
    var n = w * h, g = new Uint8ClampedArray(n), i, j;
    if (channel === 'red') for (i = 0, j = 0; i < n; i++, j += 4) g[i] = rgba[j];
    else for (i = 0, j = 0; i < n; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    return g;
  }

  function downscale(g, w, h, f) {
    if (f <= 1) return { g: g, w: w, h: h, f: 1 };
    var W = Math.floor(w / f), H = Math.floor(h / f), out = new Uint8ClampedArray(W * H), ff = f * f;
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var s = 0;
        for (var dy = 0; dy < f; dy++) { var i = (y * f + dy) * w + x * f; for (var dx = 0; dx < f; dx++) s += g[i++]; }
        out[y * W + x] = s / ff;
      }
    }
    return { g: out, w: W, h: H, f: f };
  }

  function integral(a, w, h) {
    var W = w + 1, I = new Float64Array(W * (h + 1));
    for (var y = 0; y < h; y++) {
      var row = 0, o = (y + 1) * W, p = y * W, s = y * w;
      for (var x = 0; x < w; x++) { row += a[s + x]; I[o + x + 1] = I[p + x + 1] + row; }
    }
    return I;
  }

  function rectSum(I, W, x0, y0, x1, y1) { return I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]; }

  // Próg lokalny (Bradley): piksel „ciemny”, gdy jest o t ciemniejszy od średniej okna.
  function binAdaptive(g, w, h, r, t) {
    var I = integral(g, w, h), W = w + 1, m = new Uint8Array(w * h), k = 1 - t;
    for (var y = 0; y < h; y++) {
      var y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (var x = 0; x < w; x++) {
        var x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        var area = (x1 - x0) * (y1 - y0);
        if (g[y * w + x] * area < rectSum(I, W, x0, y0, x1, y1) * k) m[y * w + x] = 1;
      }
    }
    return m;
  }

  function otsu(g) {
    var hist = new Float64Array(256), n = g.length, i;
    for (i = 0; i < n; i++) hist[g[i]]++;
    var sum = 0; for (i = 0; i < 256; i++) sum += i * hist[i];
    var sumB = 0, wB = 0, best = 0, thr = 127;
    for (i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue;
      var wF = n - wB; if (!wF) break;
      sumB += i * hist[i];
      var mB = sumB / wB, mF = (sum - sumB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; thr = i; }
    }
    return thr;
  }

  function binGlobal(g, thr) { var m = new Uint8Array(g.length); for (var i = 0; i < g.length; i++) if (g[i] <= thr) m[i] = 1; return m; }

  // Spójne obszary (8-sąsiedztwo) ze statystykami kształtu.
  function blobs(m, w, h, minArea, maxArea) {
    var seen = new Uint8Array(w * h), stack = new Int32Array(w * h), out = [];
    for (var s = 0; s < w * h; s++) {
      if (!m[s] || seen[s]) continue;
      var sp = 0; stack[sp++] = s; seen[s] = 1;
      var area = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, minx = w, maxx = 0, miny = h, maxy = 0;
      while (sp) {
        var i = stack[--sp], x = i % w, y = (i - x) / w;
        area++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y;
        for (var dy = -1; dy <= 1; dy++) {
          var yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (var dx = -1; dx <= 1; dx++) {
            var xx = x + dx; if (xx < 0 || xx >= w) continue;
            var j = yy * w + xx;
            if (m[j] && !seen[j]) { seen[j] = 1; stack[sp++] = j; }
          }
        }
      }
      if (area >= minArea && area <= maxArea) {
        out.push({ area: area, sx: sx, sy: sy, sxx: sxx, syy: syy, sxy: sxy, minx: minx, maxx: maxx, miny: miny, maxy: maxy });
      }
    }
    return out;
  }

  // Kandydaci na znaczniki: pełne, zwarte, prawie kwadratowe plamy (odporne na obrót), ciemne na jasnym papierze.
  function markerCandidates(list, w, h, g, Ig) {
    var out = [], IW = w + 1;
    function boxMean(cx, cy, r) {
      var x0 = Math.max(0, Math.round(cx - r)), x1 = Math.min(w, Math.round(cx + r)), y0 = Math.max(0, Math.round(cy - r)), y1 = Math.min(h, Math.round(cy + r));
      if (x1 <= x0 || y1 <= y0) return { s: 0, a: 0 };
      return { s: rectSum(Ig, IW, x0, y0, x1, y1), a: (x1 - x0) * (y1 - y0) };
    }
    for (var k = 0; k < list.length; k++) {
      var b = list[k];
      if (b.minx === 0 || b.miny === 0 || b.maxx === w - 1 || b.maxy === h - 1) continue;
      var bw = b.maxx - b.minx + 1, bh = b.maxy - b.miny + 1;
      if (b.area / (bw * bh) < 0.45) continue;
      var mx = b.sx / b.area, my = b.sy / b.area;
      var cxx = b.sxx / b.area - mx * mx + 1 / 12, cyy = b.syy / b.area - my * my + 1 / 12, cxy = b.sxy / b.area - mx * my;
      var det = cxx * cyy - cxy * cxy; if (det <= 0) continue;
      var tr = cxx + cyy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
      var l1 = tr / 2 + disc, l2 = tr / 2 - disc;
      if (l2 <= 0 || Math.sqrt(l1 / l2) > 1.9) continue;
      var solid = b.area / (12 * Math.sqrt(det));          // 1.0 dla pełnego prostokąta, ~0.3 dla ramki
      if (solid < 0.8 || solid > 1.25) continue;
      // wokół znacznika musi być papier: pierścień (0,8…1,3 boku od środka) wyraźnie jaśniejszy niż środek
      var side = Math.sqrt(b.area), cIn = boxMean(mx, my, side * 0.3), rOut = boxMean(mx, my, side * 1.3), rIn = boxMean(mx, my, side * 0.8);
      var inner = cIn.s / Math.max(1, cIn.a), ring = (rOut.s - rIn.s) / Math.max(1, rOut.a - rIn.a);
      if (!(ring > 40 && inner < 0.7 * ring)) continue;
      out.push({ x: mx, y: my, area: b.area, solid: solid });
    }
    return out;
  }

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  // Wybór 4 znaczników: największy wypukły czworokąt o proporcjach kartki, z plamami podobnej wielkości.
  function bestQuad(cands) {
    if (cands.length < 4) return null;
    cands = cands.slice().sort(function (a, b) { return b.area - a.area; }).slice(0, 22);
    var n = cands.length, best = null, bestScore = 0;
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) for (var c = b + 1; c < n; c++) for (var d = c + 1; d < n; d++) {
      var P = [cands[a], cands[b], cands[c], cands[d]];
      var amax = P[0].area, amin = P[3].area;
      if (amin < 0.3 * amax) continue;
      var mx = (P[0].x + P[1].x + P[2].x + P[3].x) / 4, my = (P[0].y + P[1].y + P[2].y + P[3].y) / 4;
      P.sort(function (p, q) { return Math.atan2(p.y - my, p.x - mx) - Math.atan2(q.y - my, q.x - mx); });
      var ok = true, area2 = 0;
      for (var i = 0; i < 4; i++) {
        var p0 = P[i], p1 = P[(i + 1) % 4], p2 = P[(i + 2) % 4];
        var cr = (p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x);
        if (cr <= 0) { ok = false; break; }
        area2 += p0.x * p1.y - p1.x * p0.y;
      }
      if (!ok) continue;
      var Aq = Math.abs(area2) / 2;
      var s0 = dist(P[0], P[1]), s1 = dist(P[1], P[2]), s2 = dist(P[2], P[3]), s3 = dist(P[3], P[0]);
      if (Math.min(s0, s2) / Math.max(s0, s2) < 0.55 || Math.min(s1, s3) / Math.max(s1, s3) < 0.55) continue;
      var e1 = (s0 + s2) / 2, e2 = (s1 + s3) / 2, ar = Math.min(e1, e2) / Math.max(e1, e2);
      if (ar < 0.45 || ar > 0.92) continue;
      var expArea = Aq * 0.00205;                        // (10×10)/(182×269) w v3, (60×60)/(1080×1580) w v2
      if (amax > 3.2 * expArea || amin < 0.3 * expArea) continue;
      if (Aq > bestScore) { bestScore = Aq; best = P; }
    }
    if (!best) return null;
    // zacznij od punktu najbliżej lewego górnego rogu obrazu (kolejność zgodna z ruchem wskazówek)
    var start = 0;
    for (var k = 1; k < 4; k++) if (best[k].x + best[k].y < best[start].x + best[start].y) start = k;
    return [0, 1, 2, 3].map(function (i) { return best[(start + i) % 4]; });
  }

  function findMarkers(gray, w, h) {
    var f = Math.max(1, Math.round(Math.max(w, h) / 1000));
    var ds = downscale(gray, w, h, f);
    var minA = 12, maxA = ds.w * ds.h * 0.02;
    var tries = [
      function () { return binAdaptive(ds.g, ds.w, ds.h, Math.round(Math.max(ds.w, ds.h) / 9), 0.3); },
      function () { return binGlobal(ds.g, otsu(ds.g)); },
      function () { return binAdaptive(ds.g, ds.w, ds.h, Math.round(Math.max(ds.w, ds.h) / 6), 0.15); }
    ];
    var lastCount = 0, Ig = integral(ds.g, ds.w, ds.h);
    for (var t = 0; t < tries.length; t++) {
      var m = tries[t]();
      var cands = markerCandidates(blobs(m, ds.w, ds.h, minA, maxA), ds.w, ds.h, ds.g, Ig);
      lastCount = Math.max(lastCount, cands.length);
      var q = bestQuad(cands);
      if (q) {
        var off = (f - 1) / 2;
        return { pts: q.map(function (p) { return { x: p.x * f + off, y: p.y * f + off, area: p.area * f * f }; }), strategy: t, candidates: cands.length };
      }
    }
    return { pts: null, candidates: lastCount };
  }

  // Homografia 3×3 (wiersz po wierszu) przekształcająca 4 punkty src → dst.
  function homography(src, dst) {
    var A = [], i, r, c, k;
    for (i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (c = 0; c < 8; c++) {
      var p = c;
      for (r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      var tmp = A[c]; A[c] = A[p]; A[p] = tmp;
      if (Math.abs(A[c][c]) < 1e-12) return null;
      for (r = 0; r < 8; r++) {
        if (r === c) continue;
        var fct = A[r][c] / A[c][c];
        for (k = c; k < 9; k++) A[r][k] -= fct * A[c][k];
      }
    }
    var h = [];
    for (i = 0; i < 8; i++) h.push(A[i][8] / A[i][i]);
    h.push(1);
    return h;
  }

  function applyH(H, x, y) {
    var z = H[6] * x + H[7] * y + H[8];
    return { x: (H[0] * x + H[1] * y + H[2]) / z, y: (H[3] * x + H[4] * y + H[5]) / z };
  }

  function invertH(H) {
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7], i = H[8];
    var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    var det = a * A + b * B + c * C;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
            B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
            C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
  }

  // Wyprostowanie fragmentu karty: (x0,y0) w jednostkach układu, ppu = px na jednostkę.
  function warp(src, sw, sh, H, x0, y0, ppu, ow, oh) {
    var out = new Uint8ClampedArray(ow * oh), step = 1 / ppu;
    for (var v = 0; v < oh; v++) {
      var Y = y0 + (v + 0.5) * step, X = x0 + 0.5 * step;
      var nx = H[0] * X + H[1] * Y + H[2], ny = H[3] * X + H[4] * Y + H[5], nz = H[6] * X + H[7] * Y + H[8];
      var dax = H[0] * step, day = H[3] * step, daz = H[6] * step, o = v * ow;
      for (var u = 0; u < ow; u++, nx += dax, ny += day, nz += daz) {
        var ix = nx / nz, iy = ny / nz;
        if (ix < 0 || iy < 0 || ix >= sw - 1 || iy >= sh - 1) { out[o + u] = 255; continue; }
        var xi = ix | 0, yi = iy | 0, fx = ix - xi, fy = iy - yi, p = yi * sw + xi;
        var top = src[p] + (src[p + 1] - src[p]) * fx, bot = src[p + sw] + (src[p + sw + 1] - src[p + sw]) * fx;
        out[o + u] = top + (bot - top) * fy;
      }
    }
    return out;
  }

  function grayToRGBA(g) {
    var out = new Uint8ClampedArray(g.length * 4);
    for (var i = 0, j = 0; i < g.length; i++, j += 4) { out[j] = out[j + 1] = out[j + 2] = g[i]; out[j + 3] = 255; }
    return out;
  }

  // ---- QR ----
  var QR_REGION = {
    3: { x0: 152, y0: 20.5, x1: 201, y1: 66, ppu: 10 },           // mm
    2: { x0: 900, y0: 80, x1: 1120, y1: 300, ppu: 2.4 }            // jednostki SVG starej karty
  };

  function jsqr(g, w, h, invert) {
    var f = root.jsQR;
    if (typeof f !== 'function') throw tsError('NO_JSQR', 'Nie wczytano biblioteki do odczytu kodów QR (brak internetu?). Odśwież stronę.');
    return f(grayToRGBA(g), w, h, { inversionAttempts: invert ? 'attemptBoth' : 'dontInvert' });
  }

  // Odczyt QR z wyprostowanego obszaru w prawym górnym rogu (dla danej hipotezy orientacji).
  function qrFromRegion(gray, sw, sh, pts, version) {
    var L = version === 2 ? { markers: V2.MC, qr: V2.QR } : { markers: V3.MC, qr: V3.QR };
    var H = homography(L.markers, pts.map(function (p) { return [p.x, p.y]; }));
    if (!H) return null;
    var R = QR_REGION[version];
    var ow = Math.round((R.x1 - R.x0) * R.ppu), oh = Math.round((R.y1 - R.y0) * R.ppu);
    var g = warp(gray, sw, sh, H, R.x0, R.y0, R.ppu, ow, oh);
    var attempts = version === 2 ? [0, 1, 3] : [0];               // v2: czarna ramka tuż przy kodzie → wybielamy ją
    for (var a = 0; a < attempts.length; a++) {
      var gg = g;
      if (attempts[a]) {
        gg = new Uint8ClampedArray(g);
        var m = attempts[a], qx0 = L.qr.x + m, qy0 = L.qr.y + m, qx1 = L.qr.x + L.qr.size - m, qy1 = L.qr.y + L.qr.size - m;
        for (var v = 0; v < oh; v++) {
          var Y = R.y0 + (v + 0.5) / R.ppu;
          for (var u = 0; u < ow; u++) {
            var X = R.x0 + (u + 0.5) / R.ppu;
            if (X < qx0 || X > qx1 || Y < qy0 || Y > qy1) gg[v * ow + u] = 255;
          }
        }
      }
      var code = jsqr(gg, ow, oh, false);
      if (code && code.data) {
        var loc = code.location, cx = (loc.topLeftCorner.x + loc.topRightCorner.x + loc.bottomLeftCorner.x + loc.bottomRightCorner.x) / 4,
            cy = (loc.topLeftCorner.y + loc.topRightCorner.y + loc.bottomLeftCorner.y + loc.bottomRightCorner.y) / 4;
        var img = applyH(H, R.x0 + cx / R.ppu, R.y0 + cy / R.ppu);
        return { text: code.data, centerImg: img };
      }
    }
    return null;
  }

  // Tło papieru (jasność kartki) liczone w kafelkach → mapa „ciemności” 0..1 odporna na cień i szary papier.
  function darknessMap(g, w, h, T) {
    var tw = Math.ceil(w / T), th = Math.ceil(h / T), p = new Float32Array(tw * th), hist = new Int32Array(256), tx, ty, x, y, i;
    for (ty = 0; ty < th; ty++) for (tx = 0; tx < tw; tx++) {
      hist.fill(0);
      var x0 = tx * T, y0 = ty * T, x1 = Math.min(w, x0 + T), y1 = Math.min(h, y0 + T), cnt = 0;
      for (y = y0; y < y1; y++) for (x = x0; x < x1; x++) { hist[g[y * w + x]]++; cnt++; }
      var need = cnt * 0.1, acc = 0, v = 255;
      for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= need) { v = i; break; } }
      p[ty * tw + tx] = v;
    }
    var q = new Float32Array(tw * th), r = new Float32Array(tw * th);
    for (ty = 0; ty < th; ty++) for (tx = 0; tx < tw; tx++) {
      var mx = 0;
      for (y = Math.max(0, ty - 1); y <= Math.min(th - 1, ty + 1); y++) for (x = Math.max(0, tx - 1); x <= Math.min(tw - 1, tx + 1); x++) mx = Math.max(mx, p[y * tw + x]);
      q[ty * tw + tx] = mx;
    }
    for (ty = 0; ty < th; ty++) for (tx = 0; tx < tw; tx++) {
      var s = 0, c = 0;
      for (y = Math.max(0, ty - 1); y <= Math.min(th - 1, ty + 1); y++) for (x = Math.max(0, tx - 1); x <= Math.min(tw - 1, tx + 1); x++) { s += q[y * tw + x]; c++; }
      r[ty * tw + tx] = Math.max(40, s / c);
    }
    var d = new Float32Array(w * h);
    for (y = 0; y < h; y++) {
      var fy = Math.min(th - 1, Math.max(0, (y + 0.5) / T - 0.5)), y0i = Math.floor(fy), y1i = Math.min(th - 1, y0i + 1), wy = fy - y0i;
      for (x = 0; x < w; x++) {
        var fx = Math.min(tw - 1, Math.max(0, (x + 0.5) / T - 0.5)), x0i = Math.floor(fx), x1i = Math.min(tw - 1, x0i + 1), wx = fx - x0i;
        var a = r[y0i * tw + x0i] + (r[y0i * tw + x1i] - r[y0i * tw + x0i]) * wx;
        var b = r[y1i * tw + x0i] + (r[y1i * tw + x1i] - r[y1i * tw + x0i]) * wx;
        var paper = a + (b - a) * wy, val = 1 - g[y * w + x] / paper;
        d[y * w + x] = val < 0 ? 0 : val > 1 ? 1 : val;
      }
    }
    return d;
  }

  function percentile(arr, p) {
    if (!arr.length) return 0;
    var s = arr.slice().sort(function (a, b) { return a - b; });
    return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1) + 0.5)))];
  }
  function median(arr) { return percentile(arr, 0.5); }

  // Progi decyzji (nadwyżka ciemności ponad pustą kratkę, 0..1)
  var T = { BLANK: 0.10, MULTI_REL: 0.5, SURE: 0.2 };

  // Pomiar kratek: wyprostowanie całej karty, lokalne dopasowanie wierszy, średnia ciemność wnętrza kratek.
  function readSheet(gray, sw, sh, H, layout) {
    var ppu = layout.scale, W = Math.round(layout.W * ppu), Hh = Math.round(layout.H * ppu);
    var can = warp(gray, sw, sh, H, 0, 0, ppu, W, Hh);
    var dk = darknessMap(can, W, Hh, 24);
    var I = integral(dk, W, Hh), IW = W + 1, IG = integral(can, W, Hh);
    var half = layout.box * ppu / 2, inner = layout.box * ppu * layout.inner / 2;
    function sq(Im, cx, cy, r) {
      var x0 = Math.max(0, Math.round(cx - r)), x1 = Math.min(W, Math.round(cx + r)), y0 = Math.max(0, Math.round(cy - r)), y1 = Math.min(Hh, Math.round(cy + r));
      if (x1 <= x0 || y1 <= y0) return { s: 0, a: 1 };
      return { s: rectSum(Im, IW, x0, y0, x1, y1), a: (x1 - x0) * (y1 - y0) };
    }
    function band(cx, cy, r0, r1) { var A = sq(I, cx, cy, r1), B = sq(I, cx, cy, r0); return (A.s - B.s) / Math.max(1, A.a - B.a); }
    // obrys kratki ciemny, pas tuż za nim jasny → wysoki wynik tylko w dokładnym położeniu kratki
    function ringScore(cx, cy) { return band(cx, cy, half - 1.7, half + 1.7) - band(cx, cy, half + 3, half + 7); }
    // jasność papieru tuż wokół kratki (80. percentyl pasa) — odporna na cień i szary papier
    function localPaper(cx, cy) {
      var r0 = half + 3, r1 = half + 8, vals = [];
      var x0 = Math.max(0, Math.round(cx - r1)), x1 = Math.min(W, Math.round(cx + r1)), y0 = Math.max(0, Math.round(cy - r1)), y1 = Math.min(Hh, Math.round(cy + r1));
      for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) {
        if (Math.abs(x + 0.5 - cx) < r0 && Math.abs(y + 0.5 - cy) < r0) continue;
        vals.push(can[y * W + x]);
      }
      return Math.max(30, percentile(vals, 0.8));
    }

    var qs = layout.questions;
    function rowScore(q, dx, dy) {
      var sc = 0;
      for (var j = 0; j < q.boxes.length; j++) sc += ringScore(q.boxes[j].cx * ppu + dx, q.boxes[j].cy * ppu + dy);
      return sc - 0.0015 * (dx * dx + dy * dy);          // przy remisie wybierz pozycję przewidzianą
    }
    function search(q, ox, oy, R, step) {
      var best = -1e9, bx = ox, by = oy;
      for (var dy = -R; dy <= R; dy += step) for (var dx = -R; dx <= R; dx += step) {
        var sc = rowScore(q, ox + dx, oy + dy);
        if (sc > best) { best = sc; bx = ox + dx; by = oy + dy; }
      }
      return { dx: bx, dy: by };
    }
    // mediana przesunięć sąsiednich wierszy w tej samej kolumnie (odrzuca pojedyncze pomyłki)
    function smooth(offs, span) {
      return offs.map(function (o, i) {
        if (!o) return null;
        var xs = [], ys = [];
        for (var k = 0; k < offs.length; k++) { var p = offs[k]; if (p && qs[k].col === qs[i].col && Math.abs(qs[k].row - qs[i].row) <= span) { xs.push(p.dx); ys.push(p.dy); } }
        return { dx: median(xs), dy: median(ys) };
      });
    }
    // 1) zgrubnie ±0,4 odstępu (pofalowana kartka, lekko krzywy obiektyw), 2) wygładzenie, 3) dokładnie ±3 px
    var Rc = Math.max(4, Math.round(0.4 * Math.min(layout.pitchX, layout.pitchY) * ppu));
    var coarse = qs.map(function (q) { return q.boxes.length ? search(q, 0, 0, Rc, 2) : null; });
    var mid = smooth(coarse, 2);
    var fine = qs.map(function (q, i) { return q.boxes.length ? search(q, mid[i].dx, mid[i].dy, 3, 1) : null; });
    var offs = smooth(fine, 1);

    var cells = [], align = [], all = [], qi, j;
    for (qi = 0; qi < qs.length; qi++) {
      var q = qs[qi];
      if (!q.boxes.length) { cells.push(null); continue; }
      var o = offs[qi], row = [];
      for (j = 0; j < q.boxes.length; j++) {
        var cx = q.boxes[j].cx * ppu + o.dx, cy = q.boxes[j].cy * ppu + o.dy;
        var s = sq(IG, cx, cy, inner), paper = localPaper(cx, cy);
        var d = Math.min(1, Math.max(0, 1 - (s.s / s.a) / paper));
        row.push({ x: cx, y: cy, d: d });
        all.push(d);
        align.push(ringScore(cx, cy));
      }
      cells.push(row);
    }
    return { can: can, W: W, H: Hh, ppu: ppu, cells: cells, all: all, align: align.length ? median(align) : 0, half: half };
  }

  function decide(layout, sheet) {
    var qs = layout.questions, K = 6, j;
    var gP20 = percentile(sheet.all, 0.2);
    var base = [];
    for (j = 0; j < K; j++) {
      var v = [];
      for (var qi = 0; qi < qs.length; qi++) if (sheet.cells[qi] && sheet.cells[qi][j]) v.push(sheet.cells[qi][j].d);
      base[j] = v.length >= 4 ? Math.min(percentile(v, 0.25), gP20 + 0.08) : gP20;
    }
    var answers = [];
    for (qi = 0; qi < qs.length; qi++) {
      var q = qs[qi];
      if (!sheet.cells[qi]) { answers.push({ nr: q.nr, type: 'open', status: 'open', marked: null }); continue; }
      var e = sheet.cells[qi].map(function (c, k) { return Math.max(0, c.d - base[k]); });
      var order = e.map(function (x, k) { return k; }).sort(function (a, b) { return e[b] - e[a]; });
      var e1 = e[order[0]], e2 = e[order[1]] || 0;
      var a = { nr: q.nr, type: 'closed', options: q.options, correct: q.correct, e: e.map(function (x) { return +x.toFixed(3); }), marked: null, marks: [] };
      if (e1 < T.BLANK) a.status = 'blank';
      else if (e2 >= T.BLANK && e2 >= T.MULTI_REL * e1) {
        a.status = 'multi';
        a.marks = order.filter(function (k) { return e[k] >= T.BLANK && e[k] >= T.MULTI_REL * e1; }).sort();
      } else {
        a.status = 'ok'; a.marked = order[0]; a.marks = [order[0]];
        a.uncertain = e1 < T.SURE || e2 >= 0.08;
      }
      a.top = e1;
      answers.push(a);
    }
    // znak dużo słabszy niż typowy znak tego ucznia (cień, gumka, ślad ołówka) → do sprawdzenia przez nauczyciela
    var strong = answers.filter(function (a) { return a.status === 'ok'; }).map(function (a) { return a.top; });
    if (strong.length >= 3) {
      var typical = median(strong);
      answers.forEach(function (a) { if (a.status === 'ok' && a.top < 0.5 * typical) a.uncertain = true; });
    }
    answers.forEach(function (a) { delete a.top; });
    return answers;
  }

  function grade(key, answers) {
    var got = 0, max = 0;
    for (var i = 0; i < answers.length; i++) {
      var a = answers[i], t = key.tasks[i];
      if (!t || t.type === 'open') continue;
      max++;
      a.correct = t.correct;
      a.ok = a.status === 'ok' && a.marked === t.correct;
      if (a.ok) got++;
    }
    return { got: got, max: max, pct: max ? Math.round(got / max * 1000) / 10 : 0 };
  }

  function now() { return (root.performance && performance.now) ? performance.now() : Date.now(); }

  /**
   * Główna funkcja: ImageData (zdjęcie / klatka wideo) → wynik.
   * opts.knownKey — klucz z poprzedniej karty (używany, gdy QR na tym zdjęciu jest nieczytelny).
   * Rzuca Error z polem code: NO_MARKERS, NO_QR, FOREIGN_QR, BAD_QR, ALIGN, NO_JSQR (komunikaty po polsku).
   */
  function scan(imageData, opts) {
    opts = opts || {};
    var t0 = now(), tm = {};
    var w = imageData.width, h = imageData.height, rgba = imageData.data;
    var luma = toGray(rgba, w, h, 'luma');
    var mk = findMarkers(luma, w, h);
    tm.markers = Math.round(now() - t0);
    if (!mk.pts) throw tsError('NO_MARKERS', 'Nie widzę 4 czarnych kwadratów w rogach karty.', { candidates: mk.candidates, timing: tm });
    var pts = mk.pts;

    // hipotezy orientacji: rotacje kolejności rogów; najpierw te, w których krótszy bok jest „górą”
    var hyps = [0, 1, 2, 3].map(function (r) {
      var p = [pts[r], pts[(r + 1) % 4], pts[(r + 2) % 4], pts[(r + 3) % 4]];
      var top = dist(p[0], p[1]) + dist(p[2], p[3]), side = dist(p[1], p[2]) + dist(p[3], p[0]);
      return { r: r, p: p, pri: (top < side ? 0 : 2) + (r === 0 || r === 2 ? 0 : 1) };
    }).sort(function (a, b) { return a.pri - b.pri; });

    var key = null, hyp = null, qrText = null, keySource = 'qr', foreign = null;
    for (var i = 0; i < hyps.length && !key; i++) {
      for (var vv = 0; vv < 2 && !key; vv++) {
        var res = qrFromRegion(luma, w, h, hyps[i].p, vv === 0 ? 3 : 2);
        if (!res) continue;
        try { key = decodeKey(res.text); hyp = hyps[i]; qrText = res.text; }
        catch (e) { foreign = e; }
      }
    }
    tm.qr = Math.round(now() - t0);
    if (!key && !opts.fast) {
      // ostatnia szansa: QR w całym (pomniejszonym) obrazie → z jego położenia wynika orientacja
      var f = Math.max(1, Math.ceil(Math.max(w, h) / 1600)), ds = downscale(luma, w, h, f);
      var code = jsqr(ds.g, ds.w, ds.h, true);
      if (code && code.data) {
        try {
          var k2 = decodeKey(code.data), L2 = layoutFor(k2.version, k2.tasks);
          var lc = code.location, qc = { x: (lc.topLeftCorner.x + lc.bottomRightCorner.x) / 2 * f, y: (lc.topLeftCorner.y + lc.bottomRightCorner.y) / 2 * f };
          var bestD = 1e18;
          hyps.forEach(function (hp) {
            var Hh = homography(L2.markers, hp.p.map(function (p) { return [p.x, p.y]; }));
            if (!Hh) return;
            var c = applyH(Hh, L2.qr.x + L2.qr.size / 2, L2.qr.y + L2.qr.size / 2), dd = dist(c, qc);
            if (dd < bestD) { bestD = dd; hyp = hp; }
          });
          key = k2; qrText = code.data;
        } catch (e) { foreign = e; }
      }
    }
    if (!key && opts.knownKey) { key = opts.knownKey; keySource = 'session'; }
    if (!key) {
      if (foreign) throw foreign;
      throw tsError('NO_QR', 'Nie mogę odczytać kodu QR karty (prawy górny róg).', { quad: pts, timing: tm });
    }

    var layout = layoutFor(key.version, key.tasks);
    if (layout.error) throw tsError('BAD_QR', layout.error);
    var gray = layout.channel === 'red' ? toGray(rgba, w, h, 'red') : luma;
    var cand = hyp ? [hyp] : hyps.filter(function (hp) { return hp.pri < 2; });
    var best = null;
    for (var c = 0; c < cand.length; c++) {
      var Hc = homography(layout.markers, cand[c].p.map(function (p) { return [p.x, p.y]; }));
      if (!Hc) continue;
      var sheet = readSheet(gray, w, h, Hc, layout);
      if (!best || sheet.align > best.sheet.align) best = { sheet: sheet, hyp: cand[c], H: Hc };
    }
    tm.read = Math.round(now() - t0);
    var minAlign = layout.version === 2 ? 0.05 : 0.08;
    if (!best || best.sheet.align < minAlign) {
      throw tsError('ALIGN', 'Karta jest nieostra albo krzywo wykryta — kratki nie pasują do wzoru.', { quad: pts, align: best ? best.sheet.align : 0, timing: tm });
    }
    var answers = decide(layout, best.sheet);
    var score = grade(key, answers);
    tm.total = Math.round(now() - t0);
    return {
      version: key.version, key: key, keySource: keySource, qrText: qrText || key.text,
      layout: layout, answers: answers, score: score, quad: best.hyp.p, align: +best.sheet.align.toFixed(3),
      sheet: { gray: best.sheet.can, w: best.sheet.W, h: best.sheet.H, ppu: best.sheet.ppu, cells: best.sheet.cells, half: best.sheet.half },
      timing: tm, image: { w: w, h: h }, markerStrategy: mk.strategy
    };
  }

  // Tylko szybkie wykrycie kartki (podgląd na żywo): zwraca rogi albo null.
  function detectQuad(imageData) {
    var luma = toGray(imageData.data, imageData.width, imageData.height, 'luma');
    return findMarkers(luma, imageData.width, imageData.height).pts;
  }

  function answerLabel(a) {
    if (!a || a.type === 'open') return '';
    if (a.status === 'blank') return '—';
    if (a.status === 'multi') return a.marks.map(function (k) { return LETTERS[k]; }).join('+');
    return LETTERS[a.marked];
  }

  root.TSCore = {
    LETTERS: LETTERS, MAX_TASKS: MAX_TASKS, V3: V3,
    encodeKey: encodeKey, decodeKey: decodeKey, layoutFor: layoutFor,
    scan: scan, detectQuad: detectQuad, grade: grade, answerLabel: answerLabel,
    _internal: { homography: homography, applyH: applyH, invertH: invertH, findMarkers: findMarkers, toGray: toGray, T: T }
  };
})(typeof window !== 'undefined' ? window : this);
