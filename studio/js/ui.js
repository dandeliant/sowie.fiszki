/* ============================================================
   💼 Studio — ui.js
   Okna (modal), potwierdzenia, powiadomienia (toast) — na klasach
   CSS z Korepetycji (components.css), bez zależności.
   ============================================================ */
(function () {
  'use strict';
  const ST = window.ST = window.ST || {};
  const U = ST.U;
  const UI = {};
  ST.H = ST.H || {};   // pomocniki widoków — wypełnia app.js
  const stack = [];

  UI.toast = function (title, opts) {
    opts = opts || {};
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const type = opts.type || 'ok';
    const el = document.createElement('div');
    el.className = 'toast toast--' + type;
    el.innerHTML = '<span class="toast__icon">' + ({ ok: '✓', bad: '!', warn: '!', info: 'i' }[type] || '✓') + '</span>' +
      '<div class="toast__body"><strong>' + U.esc(title) + '</strong>' + (opts.desc ? '<p>' + U.esc(opts.desc) + '</p>' : '') + '</div>';
    root.appendChild(el);
    setTimeout(() => { el.classList.add('is-out'); setTimeout(() => el.remove(), 220); }, opts.ms || 3600);
  };

  function sync() { document.body.classList.toggle('has-modal', stack.length > 0); }

  /** UI.modal({title, subtitle, body, footer, size, onMount, onClose}) → api {el, body, close} */
  UI.modal = function (cfg) {
    cfg = cfg || {};
    const root = document.getElementById('modalRoot');
    const scrim = document.createElement('div');
    scrim.className = 'modal-scrim';
    scrim.innerHTML =
      '<div class="modal ' + (cfg.size === 'wide' ? 'modal--wide' : cfg.size === 'narrow' ? 'modal--narrow' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="modal__head"><div><h2>' + U.esc(cfg.title || '') + '</h2>' + (cfg.subtitle ? '<p>' + U.esc(cfg.subtitle) + '</p>' : '') + '</div>' +
        '<button type="button" class="icon-btn" data-close aria-label="Zamknij">✕</button></div>' +
        '<div class="modal__body">' + (cfg.body || '') + '</div>' +
        (cfg.footer ? '<div class="modal__foot">' + cfg.footer + '</div>' : '') +
      '</div>';
    root.appendChild(scrim);
    document.body.style.overflow = 'hidden';
    let closed = false;
    const api = { el: scrim, body: scrim.querySelector('.modal__body'), close: close, isOpen: () => !closed };
    function close() {
      if (closed) return;
      closed = true;
      const i = stack.indexOf(api);
      if (i !== -1) stack.splice(i, 1);
      sync();
      scrim.remove();
      if (!stack.length) document.body.style.overflow = '';
      if (cfg.onClose) cfg.onClose();
    }
    let downOnScrim = false;
    scrim.addEventListener('pointerdown', (e) => { downOnScrim = e.target === scrim; });
    scrim.addEventListener('click', (e) => {
      if (e.target === scrim && downOnScrim && cfg.dismissible !== false) return close();
      if (e.target.closest('[data-close]')) close();
    });
    stack.push(api);
    sync();
    if (cfg.onMount) cfg.onMount(api);
    setTimeout(() => {
      const f = scrim.querySelector('[autofocus]') || scrim.querySelector('.modal__body input:not([type=hidden]):not([type=checkbox]), .modal__body select, .modal__body textarea');
      if (f && !cfg.noAutofocus) { try { f.focus(); } catch (e) {} }
    }, 50);
    return api;
  };
  UI.closeTop = function () { const m = stack[stack.length - 1]; if (m) { m.close(); return true; } return false; };

  /** UI.confirm({title, text, warning, confirmLabel, cancelLabel, danger}) → Promise<boolean> */
  UI.confirm = function (cfg) {
    cfg = cfg || {};
    return new Promise((resolve) => {
      let done = false;
      const m = UI.modal({
        title: cfg.title || 'Na pewno?', size: 'narrow', dismissible: cfg.dismissible !== false, noAutofocus: true,
        body: '<p class="st-confirm-text">' + U.esc(cfg.text || '') + '</p>' + (cfg.warning ? '<div class="st-note st-note--warn mt-3">' + U.esc(cfg.warning) + '</div>' : '') +
          (cfg.html || ''),
        footer: '<button type="button" class="btn" data-no>' + U.esc(cfg.cancelLabel || 'Anuluj') + '</button>' +
          '<button type="button" class="btn ' + (cfg.danger ? 'btn--danger' : 'btn--brand') + '" data-yes>' + U.esc(cfg.confirmLabel || 'Tak') + '</button>',
        onMount(api) {
          api.el.querySelector('[data-yes]').addEventListener('click', () => { done = true; const v = cfg.collect ? cfg.collect(api.el) : true; api.close(); resolve(v); });
          api.el.querySelector('[data-no]').addEventListener('click', () => { done = true; api.close(); resolve(false); });
          setTimeout(() => { const b = api.el.querySelector(cfg.focusInput ? 'input,textarea' : '[data-yes]'); if (b) b.focus(); }, 40);
        },
        onClose() { if (!done) resolve(false); }
      });
      return m;
    });
  };

  /* ---------- pola formularza ---------- */
  const attrs = (o) => Object.keys(o || {}).filter((k) => k !== 'class' && o[k] !== undefined && o[k] !== null && o[k] !== false)
    .map((k) => o[k] === true ? k : k + '="' + U.esc(o[k]) + '"').join(' ');
  const cls = (a, def) => 'class="' + U.esc((a && a.class) || def) + '"';
  let fid = 0;
  UI.field = function (label, control, hint, extra) {
    // etykieta powiązana z polem (for/id) — czytniki ekranu i klik w etykietę
    let forAttr = '';
    if (/^<(input|select|textarea)\b/.test(control) && !/\sid="/.test(control.slice(0, control.indexOf('>')))) {
      const id = 'stf' + (++fid);
      control = control.replace(/^<(input|select|textarea)\b/, '<$1 id="' + id + '"');
      forAttr = ' for="' + id + '"';
    }
    return '<div class="field ' + (extra || '') + '"><label' + forAttr + '>' + label + '</label>' + control + (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
  };
  UI.input = (name, value, a) => '<input ' + cls(a, 'input') + ' name="' + name + '" value="' + U.esc(value == null ? '' : value) + '" ' + attrs(a) + '>';
  UI.textarea = (name, value, a) => '<textarea ' + cls(a, 'textarea') + ' name="' + name + '" ' + attrs(a) + '>' + U.esc(value || '') + '</textarea>';
  UI.select = function (name, options, value, a) {
    return '<select ' + cls(a, 'select') + ' name="' + name + '" ' + attrs(a) + '>' + options.map((o) => {
      const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
      return '<option value="' + U.esc(v) + '"' + (String(v) === String(value == null ? '' : value) ? ' selected' : '') + '>' + U.esc(l) + '</option>';
    }).join('') + '</select>';
  };
  UI.check = (name, checked, label, a) => '<label class="check"><input type="checkbox" name="' + name + '"' + (checked ? ' checked' : '') + ' ' + attrs(a) + '>' +
    '<span class="check__box"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg></span><span>' + label + '</span></label>';
  /** wartości pól formularza (checkbox → boolean) */
  UI.values = function (rootEl) {
    const o = {};
    rootEl.querySelectorAll('input[name], select[name], textarea[name]').forEach((el) => {
      o[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return o;
  };
  UI.fieldError = function (rootEl, name, msg) {
    const el = rootEl.querySelector('[name="' + name + '"]');
    if (!el) { UI.toast(msg, { type: 'bad' }); return; }
    const f = el.closest('.field');
    if (f) {
      let e = f.querySelector('.err');
      if (!e) { e = document.createElement('span'); e.className = 'err'; f.appendChild(e); }
      e.textContent = msg;
    }
    try { el.focus(); } catch (x) {}
  };
  UI.clearErrors = (rootEl) => rootEl.querySelectorAll('.field .err').forEach((e) => e.remove());

  UI.progress = function (pct, label) {
    const p = Math.max(0, Math.min(1, pct || 0));
    const cls = pct >= 1 ? 'progress--bad' : pct >= 0.8 ? 'progress--warn' : 'progress--ok';
    return '<div class="progress progress--lg ' + cls + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(p * 100) + '"' +
      (label ? ' aria-label="' + U.esc(label) + '"' : '') + '><span style="width:' + (p * 100).toFixed(1) + '%"></span></div>';
  };
  UI.empty = (icon, title, text, action) => '<div class="empty"><div class="empty__art" style="font-size:30px">' + icon + '</div><h3>' + U.esc(title) + '</h3>' +
    (text ? '<p>' + text + '</p>' : '') + (action || '') + '</div>';

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') UI.closeTop(); });

  ST.UI = UI;
})();
