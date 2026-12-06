/* =========================================================================
   E8 English — UI primitives (presentation only)
   Rendering strategy: functions return HTML strings; interaction happens via
   delegated [data-act] handlers in app.js. Keeps views small and testable.
   ========================================================================= */
(function (global) {
  'use strict';
  const E = global.E8.engine;

  /* ------------------------------- helpers ------------------------------ */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------ formatting ---------------------------- */
  const fmt = {
    pct: (v) => (v == null ? '—' : Math.round(v) + '%'),
    pp: (v) => (v == null ? '' : (v > 0 ? '+' : '') + Math.round(v * 10) / 10 + ' p.p.'),
    minutes(min) {
      if (min == null) return '—';
      const h = Math.floor(min / 60), m = Math.round(min % 60);
      return h ? h + ' h ' + m + ' min' : m + ' min';
    },
    seconds(sec) {
      const m = Math.floor(sec / 60), s = Math.round(sec % 60);
      return m + ' min ' + String(s).padStart(2, '0') + ' s';
    },
    clock(sec) {
      const m = Math.floor(Math.max(0, sec) / 60), s = Math.floor(Math.max(0, sec) % 60);
      return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    },
    days(n) {
      if (n == null) return '—';
      const last = n % 10, last2 = n % 100;
      if (n === 1) return '1 dzień';
      if (last >= 2 && last <= 4 && !(last2 >= 12 && last2 <= 14)) return n + ' dni';
      return n + ' dni';
    },
    date(d) {
      const x = new Date(d);
      return x.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });
    },
    dateLong(d) {
      return new Date(d).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
    },
    ago(d) {
      const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
      if (days <= 0) return 'dziś';
      if (days === 1) return 'wczoraj';
      if (days < 7) return days + ' dni temu';
      return fmt.date(d);
    }
  };

  function masteryColor(score) { return E.masteryLevel(score).color; }

  /* --------------------------- progress ring ---------------------------- */
  function ring(opts) {
    const o = Object.assign({ value: 0, size: 132, stroke: 12, color: null, label: '', sub: '', big: true }, opts);
    const v = o.value == null ? 0 : Math.max(0, Math.min(100, o.value));
    const r = (o.size - o.stroke) / 2;
    const c = 2 * Math.PI * r;
    const off = c * (1 - v / 100);
    const color = o.color || masteryColor(o.value);
    const fs = o.big ? Math.round(o.size * 0.245) : Math.round(o.size * 0.22);
    return `<div class="ring-wrap" style="width:${o.size}px;height:${o.size}px">
      <svg class="ring" width="${o.size}" height="${o.size}" viewBox="0 0 ${o.size} ${o.size}" aria-hidden="true">
        <circle cx="${o.size / 2}" cy="${o.size / 2}" r="${r}" fill="none" stroke="${o.track || 'var(--ring-track)'}" stroke-width="${o.stroke}"/>
        <circle cx="${o.size / 2}" cy="${o.size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${o.stroke}"
          stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${c.toFixed(1)}"
          data-ring-target="${off.toFixed(1)}" transform="rotate(-90 ${o.size / 2} ${o.size / 2})"/>
      </svg>
      <div class="ring-center" style="width:${o.size}px;height:${o.size}px">
        <div><div class="v" style="font-size:${fs}px">${o.value == null ? '—' : Math.round(o.value) + (o.unit || '%')}</div>
        ${o.label ? `<div class="l">${esc(o.label)}</div>` : ''}
        ${o.sub ? `<div class="tiny muted">${esc(o.sub)}</div>` : ''}</div>
      </div>
    </div>`;
  }
  /** Animuje wszystkie ringi w kontenerze (wywoływane po wstawieniu do DOM). */
  function animateRings(root) {
    $$('[data-ring-target]', root || document).forEach((el) => {
      const t = el.getAttribute('data-ring-target');
      if (reducedMotion()) { el.style.strokeDashoffset = t; return; }
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.strokeDashoffset = t; }));
    });
    $$('[data-bar-target]', root || document).forEach((el) => {
      const t = el.getAttribute('data-bar-target');
      if (reducedMotion()) { el.style.width = t; return; }
      requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = t; }));
    });
  }

  function bar(value, opts) {
    const o = opts || {};
    const v = value == null ? 0 : Math.max(0, Math.min(100, value));
    const color = o.color || masteryColor(value);
    return `<div class="bar ${o.cls || ''}" role="progressbar" aria-valuenow="${Math.round(v)}" aria-valuemin="0" aria-valuemax="100"${o.label ? ` aria-label="${esc(o.label)}"` : ''}>
      <i style="width:0;background:${color}" data-bar-target="${v}%"></i></div>`;
  }

  function masteryBadge(score, opts) {
    const lvl = E.masteryLevel(score);
    const o = opts || {};
    return `<span class="badge-mastery" style="background:${lvl.color}">${lvl.emoji} ${score == null ? 'brak danych' : Math.round(score) + '%'}${o.showLabel ? ' · ' + lvl.pl : ''}</span>`;
  }

  /* ------------------------------- charts ------------------------------- */
  function lineChart(opts) {
    const o = Object.assign({ points: [], height: 170, color: 'var(--brand-500)', area: true, yMin: null, yMax: null, unit: '%' }, opts);
    const pts = o.points.filter((p) => p.y != null);
    if (pts.length < 2) return emptyState('📈', 'Za mało danych', 'Wykres pojawi się po kilku sesjach nauki.');
    const W = 640, H = o.height, PAD = { l: 34, r: 12, t: 14, b: 24 };
    const ys = pts.map((p) => p.y);
    const minY = o.yMin != null ? o.yMin : Math.max(0, Math.floor((Math.min.apply(null, ys) - 6) / 10) * 10);
    const maxY = o.yMax != null ? o.yMax : Math.min(100, Math.ceil((Math.max.apply(null, ys) + 6) / 10) * 10);
    const span = Math.max(1, maxY - minY);
    const X = (i) => PAD.l + (i / (pts.length - 1)) * (W - PAD.l - PAD.r);
    const Y = (v) => PAD.t + (1 - (v - minY) / span) * (H - PAD.t - PAD.b);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
    const areaD = `${d} L${X(pts.length - 1).toFixed(1)},${Y(minY)} L${X(0).toFixed(1)},${Y(minY)} Z`;
    const ticks = [minY, Math.round((minY + maxY) / 2), maxY];
    const labelEvery = Math.ceil(pts.length / 6);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(o.aria || 'Wykres postępu')}" style="height:${H}px">
      ${ticks.map((t) => `<line class="grid-line" x1="${PAD.l}" y1="${Y(t)}" x2="${W - PAD.r}" y2="${Y(t)}"/>
        <text class="axis-label" x="4" y="${Y(t) + 3}">${t}${o.unit}</text>`).join('')}
      ${o.area ? `<path class="area" d="${areaD}" fill="${o.color}"/>` : ''}
      <path class="line" d="${d}" stroke="${o.color}"/>
      ${pts.map((p, i) => `<circle class="dot" cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${i === pts.length - 1 ? 5 : 3.2}" fill="${o.color}"><title>${esc(p.label || '')}: ${p.y}${o.unit}</title></circle>`).join('')}
      ${pts.map((p, i) => (i % labelEvery === 0 || i === pts.length - 1) ? `<text class="axis-label" x="${X(i)}" y="${H - 6}" text-anchor="middle">${esc(p.label || '')}</text>` : '').join('')}
    </svg>`;
  }

  function barChart(opts) {
    const o = Object.assign({ bars: [], height: 190, unit: '', max: null }, opts);
    if (!o.bars.length) return emptyState('📊', 'Brak danych', 'Zacznij trening, aby zobaczyć statystyki.');
    const W = 640, H = o.height, PAD = { l: 8, r: 8, t: 12, b: 40 };
    const max = o.max || Math.max.apply(null, o.bars.map((b) => b.value)) || 1;
    const bw = (W - PAD.l - PAD.r) / o.bars.length;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(o.aria || 'Wykres słupkowy')}" style="height:${H}px">
      ${o.bars.map((b, i) => {
        const h = Math.max(2, ((b.value / max) * (H - PAD.t - PAD.b)));
        const x = PAD.l + i * bw + bw * 0.18, w = bw * 0.64, y = H - PAD.b - h;
        return `<rect class="barcol" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${b.color || 'var(--brand-500)'}"><title>${esc(b.label)}: ${b.value}${o.unit}</title></rect>
        <text class="axis-label" x="${(x + w / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle">${b.value}${o.unit}</text>
        <text class="axis-label" x="${(x + w / 2).toFixed(1)}" y="${H - PAD.b + 15}" text-anchor="middle">${esc(b.short || b.label).slice(0, 12)}</text>`;
      }).join('')}
    </svg>`;
  }

  /** Kalendarz aktywności (intensywność = liczba zadań danego dnia). */
  function activityCalendar(days, count) {
    const n = count || 91;
    const cells = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const k = E.util.dayKey(d);
      const rec = days[k];
      const a = rec ? rec.answers : 0;
      const level = a === 0 ? 0 : a < 6 ? 1 : a < 12 ? 2 : a < 20 ? 3 : 4;
      const colors = ['var(--surface-3)', 'color-mix(in srgb,var(--mint-500) 28%,transparent)', 'color-mix(in srgb,var(--mint-500) 50%,transparent)', 'color-mix(in srgb,var(--mint-500) 75%,transparent)', 'var(--mint-600)'];
      cells.push(`<div class="cal-day" style="background:${colors[level]}" title="${fmt.dateLong(d)}: ${a} zadań"></div>`);
    }
    return `<div class="calendar">${cells.join('')}</div>
      <div class="cal-legend" style="margin-top:10px"><span>mniej</span>
        <i style="background:var(--surface-3)"></i>
        <i style="background:color-mix(in srgb,var(--mint-500) 28%,transparent)"></i>
        <i style="background:color-mix(in srgb,var(--mint-500) 50%,transparent)"></i>
        <i style="background:color-mix(in srgb,var(--mint-500) 75%,transparent)"></i>
        <i style="background:var(--mint-600)"></i><span>więcej</span></div>`;
  }

  /** Kafelki heatmapy umiejętności. */
  function heatTiles(items, opts) {
    const o = opts || {};
    return `<div class="heatmap-grid" style="grid-template-columns:repeat(auto-fill,minmax(${o.min || 132}px,1fr))">
      ${items.map((it) => {
        const color = masteryColor(it.value);
        const lvl = E.masteryLevel(it.value);
        return `<button class="heat-tile" style="background:${it.value == null ? 'var(--surface-3)' : color};${it.value == null ? 'color:var(--text-2)' : ''}"
          data-act="${o.act || 'skill-detail'}" data-skill="${esc(it.id)}"
          aria-label="${esc(it.pl)}: ${it.value == null ? 'brak danych' : it.value + '%'}, ${lvl.pl}">
          <span>${esc(it.pl)}</span>
          <span class="pct">${it.value == null ? '—' : it.value + '%'} <span style="font-size:.7rem;opacity:.85">${lvl.emoji}</span></span>
        </button>`;
      }).join('')}</div>`;
  }

  function skillRow(o) {
    const S = global.E8.skills;
    const sc = o.id ? S.scopeOf(o.id) : 'core';
    const lbl = S.SCOPE_LABELS[sc];
    const scopeChip = lbl ? ` <span class="chip ${lbl.chip}" style="font-size:.66rem;padding:1px 7px" title="${esc(lbl.tip)}">${esc(lbl.pl)}</span>` : '';
    return `<button class="skillrow" data-act="${o.act || 'skill-detail'}" data-skill="${esc(o.id)}"${sc !== 'core' ? ' style="opacity:.72"' : ''}>
      <span class="skillrow-name">${o.emoji ? o.emoji + ' ' : ''}${esc(o.pl)}${scopeChip}${o.note ? ` <span class="tiny muted">${esc(o.note)}</span>` : ''}</span>
      <span class="skillrow-val" style="color:${masteryColor(o.value)}">${o.value == null ? '—' : o.value + '%'}</span>
      ${bar(o.value)}
    </button>`;
  }

  function emptyState(icon, title, text, cta) {
    return `<div class="empty"><div class="big">${icon}</div><div><h3>${esc(title)}</h3>
      <p class="small muted" style="max-width:44ch;margin-top:6px">${esc(text)}</p></div>${cta || ''}</div>`;
  }

  function statCard(o) {
    return `<div class="card tight ${o.cls || ''}">
      <div class="stat">
        <span class="stat-label">${o.emoji ? o.emoji + ' ' : ''}${esc(o.label)}</span>
        <span class="stat-value ${o.small ? 'sm' : ''}" style="${o.color ? 'color:' + o.color : ''}">${o.value}</span>
        ${o.sub ? `<span class="stat-sub">${o.sub}</span>` : ''}
      </div></div>`;
  }

  /* ------------------------------- toasts ------------------------------- */
  function toast(o) {
    const host = $('#toast-host');
    const el = document.createElement('div');
    el.className = 'toast ' + (o.kind || '');
    el.innerHTML = `<div style="font-size:1.4rem;line-height:1">${o.emoji || '✅'}</div>
      <div style="min-width:0"><div class="b">${esc(o.title)}</div>
      ${o.text ? `<div class="small" style="opacity:.85">${esc(o.text)}</div>` : ''}</div>`;
    host.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0'; el.style.transform = 'translateY(-8px)';
      setTimeout(() => el.remove(), 320);
    }, o.duration || 3600);
    announce(o.title + (o.text ? '. ' + o.text : ''));
  }
  function announce(msg) { const l = $('#sr-live'); if (l) l.textContent = msg; }

  /* ------------------------------- modal -------------------------------- */
  let lastFocus = null;
  function modal(o) {
    const host = $('#modal-host');
    lastFocus = document.activeElement;
    host.innerHTML = `<div class="modal-back" data-act="modal-close-bg" role="presentation">
      <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(o.title || 'Okno')}">
        ${o.title ? `<div class="spread" style="margin-bottom:14px"><h2>${esc(o.title)}</h2>
          <button class="btn btn-ghost btn-icon" data-act="modal-close" aria-label="Zamknij">✕</button></div>` : ''}
        <div>${o.body || ''}</div>
        ${o.actions ? `<div class="row wrap" style="margin-top:20px;justify-content:flex-end">${o.actions}</div>` : ''}
      </div></div>`;
    animateRings(host);
    const first = host.querySelector('button,[href],input,select,textarea');
    if (first) first.focus();
    return closeModal;
  }
  function closeModal() {
    const host = $('#modal-host');
    if (host) host.innerHTML = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ------------------------------ confetti ------------------------------ */
  function confetti(opts) {
    if (reducedMotion() || !global.E8.config.FEATURES.confetti) return;
    const canvas = $('#fx-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
    ctx.scale(dpr, dpr);
    const colors = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#0ea5e9', '#8b5cf6'];
    const n = (opts && opts.count) || 90;
    const parts = Array.from({ length: n }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.5,
      y: innerHeight * 0.35 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 11 - 3,
      s: 5 + Math.random() * 7, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      c: colors[Math.floor(Math.random() * colors.length)], life: 0
    }));
    let raf;
    (function frame() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let alive = false;
      parts.forEach((p) => {
        p.life++; p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.vx *= 0.995;
        if (p.y < innerHeight + 40) alive = true;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.globalAlpha = Math.max(0, 1 - p.life / 150);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.62);
        ctx.restore();
      });
      if (alive) raf = requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, innerWidth, innerHeight); cancelAnimationFrame(raf); }
    })();
  }

  /* ------------------------- misc small components ---------------------- */
  function chip(text, kind) { return `<span class="chip ${kind || ''}">${text}</span>`; }
  function sectionTitle(title, right) {
    return `<div class="spread" style="margin:6px 0 12px"><h2>${esc(title)}</h2>${right || ''}</div>`;
  }
  function lockNote(text) {
    return `<div class="lock-note"><span style="font-size:1.4rem">🔒</span>
      <div style="flex:1"><div class="b small">${esc(text)}</div>
      <div class="tiny muted">Ta funkcja jest częścią planu E8 Premium.</div></div>
      <button class="btn btn-sm btn-primary" data-act="go" data-route="pricing">Zobacz Premium</button></div>`;
  }
  function disclaimer(text) {
    return `<p class="tiny muted" style="margin-top:10px">ℹ️ ${esc(text)}</p>`;
  }

  global.E8.ui = {
    $, $$, esc, fmt, ring, animateRings, bar, masteryBadge, masteryColor,
    lineChart, barChart, activityCalendar, heatTiles, skillRow, emptyState, statCard,
    toast, announce, modal, closeModal, confetti, chip, sectionTitle, lockNote, disclaimer, reducedMotion
  };
})(typeof window !== 'undefined' ? window : globalThis);
