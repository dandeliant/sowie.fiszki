// Pasek na starych losowankach: „Ta losowanka jest teraz w Generatorze mówienia → otwórz”.
// Użycie: zaraz po <body> → <script src="mowienie-pasek.js" data-t="id-tematu"></script>  (temat z mowienie-data.js; test: .claude/sftest/mow-old.html)
(function () {
  'use strict';
  var s = document.currentScript, t = s && s.getAttribute('data-t'); if (!t || !document.body) return;
  var css = document.createElement('style');
  css.textContent = '.mow-bar{box-sizing:border-box;position:relative;z-index:20;flex:none;width:calc(100% - 16px);max-width:820px;margin:8px auto 10px;padding:5px 6px 5px 14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 12px;' +
    'background:#fffaf0;color:#3b2a5e;border:1px solid #e5d6ae;border-radius:14px;font:600 14px/1.35 "Nunito",system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;letter-spacing:normal;text-transform:none;text-shadow:none;box-shadow:0 2px 8px rgba(40,25,70,.12)}' +
    '.mow-bar a{display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:10px;background:#5b3f9e;color:#fff;font-weight:800;text-decoration:none;white-space:nowrap}' +
    '.mow-bar a:hover{background:#4a3185}.mow-bar a:focus-visible{outline:3px solid #ffb703;outline-offset:2px}@media print{.mow-bar{display:none!important}}';
  document.head.appendChild(css);
  var b = document.createElement('aside'); b.className = 'mow-bar'; b.setAttribute('aria-label', 'Nowsza wersja tej losowanki');
  b.innerHTML = '<span>🗣️ Ta losowanka jest teraz w Generatorze mówienia</span><a href="mowienie.html?t=' + encodeURIComponent(t) + '">Otwórz&nbsp;→</a>';
  s.parentNode.insertBefore(b, s);
  var c = getComputedStyle(document.body);      // strona ułożona w poziomie — pasek ma być nad treścią, nie obok
  if (c.display === 'flex' && c.flexDirection.indexOf('row') === 0) { document.body.style.flexWrap = 'wrap'; document.body.style.alignContent = 'flex-start'; b.style.flex = '0 0 calc(100% - 16px)'; }
  // przyklejone przyciski w rogach („Jak grać?”, „Powrót”) nie mogą zasłaniać paska — wtedy pasek schodzi pod nie
  function place() {
    b.style.marginTop = '';
    for (var k = 0; k < 2; k++) {
      var r = b.getBoundingClientRect(), y = window.pageYOffset, low = 0;
      [].forEach.call(document.querySelectorAll('a,button'), function (e) {
        if (b.contains(e)) return; var q = e.getBoundingClientRect(), fixed = 0, p = e;
        if (!q.width || q.top > 90 || q.height > 90) return;
        for (; p && p !== document.body; p = p.parentElement) { var ps = getComputedStyle(p); if (ps.position === 'fixed') fixed = 2; else if (ps.position === 'absolute' && !fixed) fixed = 1; if (/overlay|modal/.test(p.className)) return; }
        if (!fixed) return; var top = fixed === 2 ? q.top : q.top + y, bot = top + q.height, bt = r.top + y;
        if (q.left < r.right && q.right > r.left && top < bt + r.height && bot > bt) low = Math.max(low, bot - bt);
      });
      if (!low) return; b.style.marginTop = (parseFloat(getComputedStyle(b).marginTop) + low + 6) + 'px';
    }
  }
  document.addEventListener('DOMContentLoaded', place); window.addEventListener('load', place); window.addEventListener('resize', place);
})();
