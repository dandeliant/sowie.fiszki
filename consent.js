'use strict';
// ═══════════════════════════════════════════════════════════════
//  SOWIE FISZKI — Cookie Consent Banner (ePrivacy / RODO)
//
//  Apka NIE uzywa cookies do sledzenia ani reklam — tylko
//  funkcjonalnego localStorage (sesja, motyw, ustawienia gier).
//  Mimo to ePrivacy Directive wymaga poinformowania uzytkownika
//  i uzyskania potwierdzenia. Niniejszy baner spelnia ten wymog.
//
//  Inline styles (nie zalezy od CSS reszty strony) — dziala
//  identycznie na index.html, app.html i wszystkich grach.
// ═══════════════════════════════════════════════════════════════
(function(){
  if (typeof window === 'undefined') return;
  // Nie pokazuj w trybie wydruku ani w iframe
  if (window.top !== window.self) return;

  const STORAGE_KEY = 'fiszki_consent_v1';

  function hasConsent(){
    try { return localStorage.getItem(STORAGE_KEY) === '1'; }
    catch(e) { return false; }
  }

  function setConsent(){
    try { localStorage.setItem(STORAGE_KEY, '1'); } catch(e) {}
  }

  // Pełna Polityka jest na osobnej stronie (dostępna bez logowania). Dawne okno ze skrótem miało nieaktualny tekst.
  const POLICY_URL = '/polityka';
  function openPolicy(){ window.open(POLICY_URL, '_blank', 'noopener'); }

  function injectBanner(){
    if (hasConsent()) return;
    if (document.getElementById('sowie-cookie-banner')) return;

    const banner = document.createElement('div');
    banner.id = 'sowie-cookie-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Informacja o przechowywaniu danych');
    banner.setAttribute('aria-live', 'polite');
    banner.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:99999999;background:linear-gradient(180deg,#1e1b4b 0%,#0f172a 100%);color:#fff;padding:14px 18px;box-shadow:0 -8px 32px rgba(0,0,0,.5);border-top:2px solid #a78bfa;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;display:flex;flex-wrap:wrap;align-items:center;gap:14px;justify-content:center';

    banner.innerHTML =
      '<div style="flex:1 1 280px;max-width:760px">' +
        '🍪 <strong>Sowie Fiszki</strong> używa <strong>localStorage</strong> i tokenu sesji Supabase wyłącznie do działania aplikacji ' +
        '(zalogowanie, motyw, ustawienia gier, postępy nauki). ' +
        '<strong>Nie stosujemy cookies analitycznych ani reklamowych.</strong> ' +
        'Klikając „Rozumiem" potwierdzasz zapoznanie się z polityką prywatności. ' +
        '<a href="' + POLICY_URL + '" target="_blank" rel="noopener" id="sowie-policy-link" style="color:#c4b5fd;text-decoration:underline;font-weight:700">Czytaj Politykę prywatności</a>' +
      '</div>' +
      '<button id="sowie-consent-accept" type="button" aria-label="Akceptuję politykę prywatności" style="padding:11px 24px;background:linear-gradient(135deg,#a78bfa,#7c3aed);color:#fff;border:none;border-radius:100px;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit;box-shadow:0 4px 14px rgba(124,58,237,.5);white-space:nowrap">✓ Rozumiem</button>';

    document.body.appendChild(banner);

    document.getElementById('sowie-consent-accept').onclick = function(){
      setConsent();
      banner.style.transition = 'transform .3s ease, opacity .3s ease';
      banner.style.transform = 'translateY(105%)';
      banner.style.opacity = '0';
      setTimeout(function(){ try { banner.remove(); } catch(e) {} }, 320);
    };
  }

  // Hook do otwierania polityki z dowolnego miejsca: window.openPrivacyPolicy()
  window.openPrivacyPolicy = openPolicy;

  // Inject po DOMContentLoaded (lub od razu jesli juz ready)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectBanner);
  } else {
    injectBanner();
  }
})();
