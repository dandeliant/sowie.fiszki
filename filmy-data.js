// ══════════════════════════════════════════════
//  🎬 Filmy Sowich Fiszek — lista filmów z kanału YouTube @SowieFiszki
//  Używa jej strona /filmy (filmy.html: /filmy, /filmy/instrukcja, /filmy/tutorial, /filmy/shorty)
//  i wyróżniony film na stronie głównej (home.html, sekcja #film).
//
//  Nowy film = nowy wpis NA POCZĄTKU listy (najnowsze pierwsze):
//    id     — identyfikator z adresu YouTube (youtube.com/shorts/<id> albo youtube.com/watch?v=<id>)
//    title  — tytuł na stronie
//    desc   — krótki opis (1–2 zdania)
//    kat    — 'instrukcja' (jak korzystać z Sowich Fiszek), 'tutorial' (krok po kroku) albo 'short' (krótki film)
//    short  — true dla filmów pionowych (YouTube Shorts), false dla zwykłych (poziomych)
//    date   — data dodania (RRRR-MM-DD)
//    home   — true = ten film jest wyróżniony na stronie głównej (jeśli kilka — pierwszy z listy)
//
//  Film ładuje się z YouTube dopiero po kliknięciu ▶ (youtube-nocookie.com) — wcześniej tylko miniatura.
// ══════════════════════════════════════════════
(function () {
  'use strict';
  const FILMS = [
    {
      id: 'ucnVn5uP_9w',
      title: 'Sowie Fiszki — nauka przez zabawę #1',
      desc: 'Krótki film o tym, jak w Sowich Fiszkach uczysz się języka przez zabawę: fiszki, gry i nauka ze słówkami z Twojego podręcznika.',
      kat: 'short', short: true, date: '2026-12-20', home: true
    },
  ];

  const KATS = {
    instrukcja: { icon: '📘', name: 'Instrukcja', title: 'Instrukcja obsługi', sub: 'Jak korzystać z Sowich Fiszek — konto, podręczniki, tryby nauki, gry i panel nauczyciela.' },
    tutorial:   { icon: '🎓', name: 'Tutoriale', title: 'Tutoriale', sub: 'Krok po kroku: jak zrobić konkretną rzecz w Sowich Fiszkach.' },
    short:      { icon: '🎬', name: 'Krótkie filmy', title: 'Krótkie filmy', sub: 'Shorty z kanału YouTube Sowich Fiszek.' }
  };
  const CHANNEL = 'https://www.youtube.com/@SowieFiszki';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const okId = id => /^[\w-]{6,20}$/.test(String(id || ''));
  const thumb = f => 'https://i.ytimg.com/vi/' + f.id + '/' + (f.short ? 'hq2.jpg' : 'hqdefault.jpg');
  const watchUrl = f => f.short ? 'https://www.youtube.com/shorts/' + f.id : 'https://www.youtube.com/watch?v=' + f.id;

  // Odtwarzacz: miniatura z przyciskiem ▶ → po kliknięciu iframe z YouTube (autoplay)
  function playerHtml(f) {
    if (!f || !okId(f.id)) return '';
    return '<div class="sfv-player' + (f.short ? ' sfv-short' : '') + '" data-id="' + esc(f.id) + '">' +
      '<button type="button" class="sfv-play" aria-label="Odtwórz film: ' + esc(f.title) + '">' +
      '<img src="' + thumb(f) + '" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\'https://i.ytimg.com/vi/' + esc(f.id) + '/hqdefault.jpg\'">' +
      '<span class="sfv-btn" aria-hidden="true"><svg viewBox="0 0 68 48" width="68" height="48"><path d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.3.3 34 .3 34 .3s-21.3 0-26.5 1.4a8.5 8.5 0 0 0-6 6C.1 12.9.1 24 .1 24s0 11.1 1.4 16.3a8.5 8.5 0 0 0 6 6C12.7 47.7 34 47.7 34 47.7s21.3 0 26.5-1.4a8.5 8.5 0 0 0 6-6C67.9 35.1 67.9 24 67.9 24s0-11.1-1.4-16.3z" fill="#f00"/><path d="M45 24 27 14v20z" fill="#fff"/></svg></span>' +
      '</button></div>';
  }
  function play(box) {
    const id = box && box.getAttribute('data-id');
    if (!okId(id) || box.querySelector('iframe')) return;
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
    f.title = 'Film z YouTube';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.innerHTML = ''; box.appendChild(f); box.classList.add('sfv-on');
  }
  // Jedno kliknięcie na całej stronie — działa dla wszystkich odtwarzaczy (także dodanych później)
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.sfv-play');
    if (b) { e.preventDefault(); play(b.closest('.sfv-player')); }
  });

  const CSS = `
.sfv-player{position:relative;width:100%;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#000;box-shadow:0 10px 34px rgba(0,0,0,.45);border:1.5px solid rgba(255,255,255,.14)}
.sfv-player.sfv-short{aspect-ratio:9/16;max-width:340px;margin:0 auto}
.sfv-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.sfv-play{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;background:#000;cursor:pointer;display:block}
.sfv-play img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .3s,filter .3s}
.sfv-play:hover img,.sfv-play:focus-visible img{transform:scale(1.03);filter:brightness(1.08)}
.sfv-btn{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);filter:drop-shadow(0 4px 14px rgba(0,0,0,.55));transition:transform .2s}
.sfv-play:hover .sfv-btn,.sfv-play:focus-visible .sfv-btn{transform:translate(-50%,-50%) scale(1.12)}
.sfv-play:focus-visible{outline:3px solid #ffd166;outline-offset:-3px}
.sfv-note{font-size:.72rem;color:#9b8ec4;font-weight:600;margin-top:8px;text-align:center;line-height:1.4}
`;
  function injectCss() {
    if (document.getElementById('sfv-css')) return;
    const s = document.createElement('style'); s.id = 'sfv-css'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  injectCss();

  window.SFFilmy = {
    list: () => FILMS.filter(f => okId(f.id)),
    byKat: k => FILMS.filter(f => okId(f.id) && (!k || f.kat === k)),
    home: () => FILMS.find(f => okId(f.id) && f.home) || null,
    KATS, CHANNEL, esc, playerHtml, watchUrl,
    NOTE: 'Film odtwarza się z YouTube — po kliknięciu ▶ przeglądarka łączy się z serwisem YouTube (Google).'
  };
})();
