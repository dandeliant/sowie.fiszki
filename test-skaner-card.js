/* 📷 Test Skaner — karta odpowiedzi i klucz (SVG A4, jednostki = mm).
   Wspólne dla generatora kart (test-skaner-generator.html) i Kreatora testów (test-skaner-kreator.html).
   Geometria karty i format klucza w QR: test-skaner-core.js (TSCore) — skaner czyta dokładnie ten układ.
   Wymaga: test-skaner-core.js i qrcode-generator 1.4.4 (window.qrcode).

   TSCard.build(tasks, { title, version }) → { tasks, text, student, key }   (wyjątek z komunikatem, gdy za dużo zadań)
     tasks: [{ type: 'closed', options: 2–6, correct: 0–5 } | { type: 'open' }]
     version: '' | 'A' | 'B' — napis „Wersja …” na karcie i kluczu (klucz w QR jest zawsze z tej wersji)
   TSCard.print(svgList, host) — strony A4 bez marginesów do #printArea (CSS .sheet w stronie) + window.print() */
(function (root) {
  'use strict';
  var TS = root.TSCore, L = TS.LETTERS;
  var FONT = "Nunito, 'Segoe UI', Arial, Helvetica, sans-serif";

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(x, y, size, txt, extra) { return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" ' + (extra || '') + '>' + esc(txt) + '</text>'; }
  function fitText(txt, size, maxW) { var est = txt.length * size * 0.56; return est > maxW ? ' textLength="' + maxW + '" lengthAdjust="spacingAndGlyphs"' : ''; }

  function qrPath(text) {
    if (typeof root.qrcode !== 'function') throw new Error('Nie wczytano biblioteki kodów QR — sprawdź internet i odśwież stronę.');
    var q = root.qrcode(0, 'Q'); q.addData(text, 'Alphanumeric'); q.make();
    if (q.getModuleCount() > 45) { q = root.qrcode(0, 'M'); q.addData(text, 'Alphanumeric'); q.make(); }
    var n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    return { d: d, n: n };
  }

  function buildSVG(tasks, lay, isKey, qr, opts) {
    var title = String(opts.title || '').trim(), ver = String(opts.version || '').trim();
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" font-family="' + FONT + '">';
    s += '<rect width="210" height="297" fill="#fff"/>';
    // znaczniki w rogach — skaner szuka ich środków
    lay.markers.forEach(function (m) { s += '<rect x="' + (m[0] - 5) + '" y="' + (m[1] - 5) + '" width="10" height="10" fill="#000"/>'; });
    s += T(105, 15.6, 3, 'Test Skaner · Sowie Fiszki', 'text-anchor="middle" fill="#888" font-weight="700"');
    // nagłówek
    var head = isKey ? 'KLUCZ ODPOWIEDZI' + (ver ? ' — WERSJA ' + ver : '') : (title || 'KARTA ODPOWIEDZI');
    s += T(14, 31, 6.4, head, 'font-weight="900" fill="#000"' + fitText(head, 6.4, 136));
    if (isKey) {
      if (title) s += T(14, 38.5, 4, title, 'font-weight="700" fill="#333"' + fitText(title, 4, 136));
      var nOpen = tasks.filter(function (t) { return t.type === 'open'; }).length;
      s += T(14, 47, 3.6, 'Zadań: ' + tasks.length + (nOpen ? ' (w tym otwartych: ' + nOpen + ')' : '') + '. Czarne kratki = poprawne odpowiedzi.', 'fill="#222"');
      s += T(14, 54, 3.3, 'Zeskanuj ten klucz, aby sprawdzić skaner — powinno wyjść 100%.', 'fill="#555"');
    } else {
      var sub = (title ? 'Karta odpowiedzi' : '') + (ver ? (title ? ' · ' : '') + 'WERSJA ' + ver : '');
      if (sub) s += T(14, 37.5, ver ? 4.2 : 3.6, sub, 'font-weight="' + (ver ? 900 : 700) + '" fill="' + (ver ? '#000' : '#444') + '"');
      s += T(14, 47, 3.8, 'Imię i nazwisko:', 'font-weight="700" fill="#000"');
      s += '<line x1="45" y1="47.8" x2="150" y2="47.8" stroke="#000" stroke-width="0.3"/>';
      s += T(14, 56, 3.8, 'Klasa:', 'font-weight="700" fill="#000"');
      s += '<line x1="27" y1="56.8" x2="70" y2="56.8" stroke="#000" stroke-width="0.3"/>';
      s += T(78, 56, 3.8, 'Data:', 'font-weight="700" fill="#000"');
      s += '<line x1="90" y1="56.8" x2="150" y2="56.8" stroke="#000" stroke-width="0.3"/>';
      s += T(14, 65.5, 3.3, 'Zamaluj całą kratkę wybranej odpowiedzi:', 'fill="#222"');
      s += '<rect x="77.5" y="61.6" width="5" height="5" rx="0.8" fill="#000"/>';
      s += T(85, 65.5, 3.3, 'W każdym zadaniu tylko jedna kratka.', 'fill="#222"');
    }
    // kod QR (biały kwadrat = margines ciszy, potrzebny do odczytu)
    var Q = lay.qr, quiet = 4, m = Q.size / (qr.n + 2 * quiet);
    s += '<rect x="' + Q.x + '" y="' + Q.y + '" width="' + Q.size + '" height="' + Q.size + '" fill="#fff"/>';
    s += '<path transform="translate(' + (Q.x + quiet * m) + ' ' + (Q.y + quiet * m) + ') scale(' + m + ')" d="' + qr.d + '" fill="#000" shape-rendering="crispEdges"/>';
    s += T(Q.x + Q.size / 2, Q.y + Q.size + 2.6, 2.4, 'nie zaginaj kodu QR', 'text-anchor="middle" fill="#999"');
    // zadania
    var B = lay.box, hb = B / 2;
    lay.questions.forEach(function (q) {
      s += T(q.numRight, q.cy + 1.45, 4.1, q.nr + '.', 'text-anchor="end" font-weight="900" fill="#000"');
      if (q.type === 'open') {
        var w = Math.min(q.areaW - 1.6, 46);
        s += '<rect x="' + (q.areaX + 0.4) + '" y="' + (q.cy - hb) + '" width="' + w + '" height="' + B + '" rx="1" fill="none" stroke="#999" stroke-width="0.25" stroke-dasharray="1 0.8"/>';
        s += T(q.areaX + 0.4 + w / 2, q.cy + 1, 2.9, 'Ocenia nauczyciel', 'text-anchor="middle" font-style="italic" fill="#777"');
        return;
      }
      q.boxes.forEach(function (b, j) {
        var on = isKey && j === q.correct;
        s += '<rect data-q="' + q.nr + '" data-o="' + j + '" x="' + (b.cx - hb).toFixed(3) + '" y="' + (b.cy - hb).toFixed(3) + '" width="' + B + '" height="' + B + '" rx="0.9" fill="' + (on ? '#000' : '#fff') + '" stroke="#000" stroke-width="0.3"/>';
        s += T(b.cx.toFixed(3), (b.cy + 1.1).toFixed(3), 3.1, L[j], 'text-anchor="middle" font-weight="700" fill="' + (on ? '#fff' : '#a3a3a3') + '"');
      });
    });
    s += T(105, 284.2, 2.6, 'Nie zaginaj karty i nie pisz po czarnych kwadratach ani po kodzie QR.', 'text-anchor="middle" fill="#888"');
    s += '</svg>';
    return s;
  }

  function normTasks(tasks) {
    return (tasks || []).map(function (t, i) {
      return t.type === 'open' ? { nr: i + 1, type: 'open' }
        : { nr: i + 1, type: 'closed', options: t.options, correct: Math.max(0, Math.min(t.correct | 0, t.options - 1)) };
    });
  }

  function build(tasks, opts) {
    opts = opts || {};
    tasks = normTasks(tasks);
    if (!tasks.length) throw new Error('Test nie ma jeszcze żadnych zadań.');
    var lay = TS.layoutFor(3, tasks);
    if (lay.error) throw new Error(lay.error);
    var text = TS.encodeKey(tasks), qr = qrPath(text);
    return { tasks: tasks, text: text, student: buildSVG(tasks, lay, false, qr, opts), key: buildSVG(tasks, lay, true, qr, opts) };
  }

  function print(svgList, host) {
    host = host || document.getElementById('printArea');
    host.innerHTML = svgList.map(function (svg) { return '<div class="sheet">' + svg + '</div>'; }).join('');
    // zostaje do następnego druku (na ekranie i tak niewidoczne) — działa też z asynchronicznym drukiem na telefonach
    setTimeout(function () { root.print(); }, 50);
  }

  root.TSCard = { build: build, print: print, esc: esc };
})(window);
