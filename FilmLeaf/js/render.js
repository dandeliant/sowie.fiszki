// FilmLeaf — kompozytor klatek. Ten sam kod rysuje podgląd i eksport (WYSIWYG).
import { clipLen, clipEnd, clipsOnTrack, srcTimeAt, transformAt } from './model.js';
import { buildLook } from './effects.js';
import { easings, hash01, clamp, hexToRgba } from './util.js';

/**
 * Lista warstw widocznych w chwili t (kolejność rysowania: od dołu do góry).
 * Warstwa: { clip, media, localT, srcTime, trans: {type, p, role} | null }
 */
export function computeLayers(p, t) {
  const layers = [];
  const vis = p.tracks.filter((tr) => tr.kind !== 'audio' && !tr.hidden);
  for (let i = vis.length - 1; i >= 0; i--) {
    const tr = vis[i];
    const clips = clipsOnTrack(p, tr.id);
    for (let k = 0; k < clips.length; k++) {
      const c = clips[k];
      const s = c.start, e = clipEnd(c);
      const prev = clips[k - 1], next = clips[k + 1];
      let tin = 0, tout = 0;
      if (c.transition?.type && c.transition.type !== 'none' && prev && Math.abs(clipEnd(prev) - s) < 0.05) {
        tin = Math.min(c.transition.dur, clipLen(prev), clipLen(c));
      }
      if (next && next.transition?.type && next.transition.type !== 'none' && Math.abs(next.start - e) < 0.05) {
        tout = Math.min(next.transition.dur, clipLen(next), clipLen(c));
      }
      const vs = s - tin / 2, ve = e + tout / 2;
      if (t < vs || t >= ve) continue;
      const media = c.mediaId ? p.media[c.mediaId] : null;
      if (c.mediaId && (!media || media.missing)) continue;
      const L = { clip: c, media, localT: t - s, t, srcTime: c.type === 'video' ? srcTimeAt(c, t, media) : 0, trans: null };
      if (tin > 0 && t < s + tin / 2) L.trans = { type: c.transition.type, p: (t - vs) / tin, role: 'in' };
      else if (tout > 0 && t >= e - tout / 2) L.trans = { type: next.transition.type, p: (t - (e - tout / 2)) / tout, role: 'out' };
      layers.push(L);
    }
  }
  return layers;
}

/** Rysuje całą klatkę. getSource(layer) zwraca drawable (video/canvas/ImageBitmap) albo null. Zwraca ramki (do zaznaczania). */
export function drawFrame(ctx, W, H, p, layers, getSource) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.fillStyle = p.settings.bg || '#000';
  ctx.fillRect(0, 0, W, H);
  const boxes = [];
  for (const L of layers) {
    const src = L.clip.type === 'text' ? null : getSource(L);
    if (L.clip.type !== 'text' && !src) continue;
    try {
      const b = drawLayer(ctx, W, H, L, src);
      if (b) boxes.push(b);
    } catch (e) { /* klatka niegotowa — pomiń */ }
  }
  ctx.restore();
  return boxes;
}

function drawLayer(ctx, W, H, L, src) {
  const c = L.clip;
  const u = Math.min(W, H) / 1080;
  const len = clipLen(c);
  const lt = L.localT;
  const tf = transformAt(c, lt);
  const m = { tf, alpha: tf.opacity ?? 1, dx: 0, dy: 0, sMul: 1, sxMul: 1, rot: 0, blur: 0, hue: 0, typeP: 1, pixel: 0, glitch: 0 };
  let reveal = null; // funkcja rysująca ścieżkę odsłaniania (przejścia z maską)
  let evenOdd = false;
  let overlay = null;

  // --- animacje wejścia / wyjścia ---
  const ai = c.animIn, ao = c.animOut;
  if (ai && ai.type !== 'none' && ai.dur > 0 && lt < ai.dur) applyAnim(m, ai.type, clamp(lt / ai.dur, 0, 1), true, W, H, u);
  if (ao && ao.type !== 'none' && ao.dur > 0 && lt > len - ao.dur) applyAnim(m, ao.type, clamp((len - lt) / ao.dur, 0, 1), false, W, H, u);

  // --- ruch kamery (Ken Burns) ---
  if (c.motion && c.motion !== 'none' && len > 0) {
    const q = clamp(lt / len, 0, 1);
    switch (c.motion) {
      case 'zoomIn': m.sMul *= 1 + 0.22 * q; break;
      case 'zoomOut': m.sMul *= 1.22 - 0.22 * q; break;
      case 'panLeft': m.sMul *= 1.15; m.dx += (0.5 - q) * 0.12 * W; break;
      case 'panRight': m.sMul *= 1.15; m.dx -= (0.5 - q) * 0.12 * W; break;
      case 'panUp': m.sMul *= 1.15; m.dy += (0.5 - q) * 0.12 * H; break;
      case 'panDown': m.sMul *= 1.15; m.dy -= (0.5 - q) * 0.12 * H; break;
    }
  }

  // --- efekty ---
  const ef = c.effect || { type: 'none' };
  const I = ef.intensity ?? 0.5;
  switch (ef.type) {
    case 'shake': {
      const f = Math.floor(lt * 24);
      m.dx += (hash01(f) - 0.5) * 50 * u * I * 2;
      m.dy += (hash01(f + 999) - 0.5) * 50 * u * I * 2;
      m.rot += (hash01(f + 77) - 0.5) * 3 * I;
      break;
    }
    case 'pulse': { const ph = (lt * 2) % 1; m.sMul *= 1 + 0.14 * I * Math.pow(1 - ph, 3); break; }
    case 'rainbow': m.hue += lt * 240 * I; break;
    case 'zoomblur': { const s = 0.5 + 0.5 * Math.sin(lt * 5); m.sMul *= 1 + 0.08 * I * s; m.blur += I * 6 * u * s; break; }
  }

  // --- przejścia ---
  const tr = L.trans;
  if (tr) {
    const pp = clamp(tr.p, 0, 1);
    const e = easings.inOutCubic(pp);
    const isIn = tr.role === 'in';
    const R = Math.hypot(W, H) / 2;
    switch (tr.type) {
      case 'dissolve': if (isIn) m.alpha *= pp; break;
      case 'fadeBlack': case 'fadeWhite': {
        const col = tr.type === 'fadeBlack' ? '#000' : '#fff';
        if (isIn) { if (pp < 0.5) m.alpha = 0; else overlay = { color: col, a: clamp(1 - (pp - 0.5) * 2, 0, 1) }; }
        else overlay = { color: col, a: clamp(pp * 2, 0, 1) };
        break;
      }
      case 'slideLeft': if (isIn) m.dx += (1 - e) * W; else m.dx -= e * W; break;
      case 'slideRight': if (isIn) m.dx -= (1 - e) * W; else m.dx += e * W; break;
      case 'slideUp': if (isIn) m.dy += (1 - e) * H; else m.dy -= e * H; break;
      case 'coverLeft': if (isIn) m.dx += (1 - e) * W; break;
      case 'wipeRight': if (isIn) reveal = (x) => x.rect(0, 0, e * W, H); break;
      case 'wipeDown': if (isIn) reveal = (x) => x.rect(0, 0, W, e * H); break;
      case 'circle': if (isIn) reveal = (x) => x.arc(W / 2, H / 2, Math.max(0.1, e * R), 0, Math.PI * 2); break;
      case 'slideDown': if (isIn) m.dy -= (1 - e) * H; else m.dy += e * H; break;
      case 'coverRight': if (isIn) m.dx -= (1 - e) * W; break;
      case 'coverUp': if (isIn) m.dy += (1 - e) * H; break;
      case 'uncoverLeft': if (isIn) reveal = (x) => x.rect(W * (1 - e), 0, W * e + 1, H); else m.dx -= e * W; break;
      case 'wipeLeft': if (isIn) reveal = (x) => x.rect(W * (1 - e), 0, W * e, H); break;
      case 'wipeUp': if (isIn) reveal = (x) => x.rect(0, H * (1 - e), W, H * e); break;
      case 'wipeDiag': if (isIn) reveal = (x) => { const d = e * (W + H) * 1.02; x.moveTo(0, 0); x.lineTo(d, 0); x.lineTo(0, d); x.closePath(); }; break;
      case 'barnDoor': if (isIn) reveal = (x) => x.rect((W / 2) * (1 - e), 0, W * e, H); break;
      case 'circleOut': if (isIn) { evenOdd = true; reveal = (x) => { const r = Math.max(0.1, (1 - e) * R); x.rect(0, 0, W, H); x.moveTo(W / 2 + r, H / 2); x.arc(W / 2, H / 2, r, 0, Math.PI * 2); }; } break;
      case 'diamond': if (isIn) reveal = (x) => { const r = e * (W + H) * 0.52; x.moveTo(W / 2, H / 2 - r); x.lineTo(W / 2 + r, H / 2); x.lineTo(W / 2, H / 2 + r); x.lineTo(W / 2 - r, H / 2); x.closePath(); }; break;
      case 'heart': if (isIn) reveal = (x) => heartPath(x, W / 2, H / 2, e * Math.max(W, H) * 2.6); break;
      case 'clock': if (isIn) reveal = (x) => { x.moveTo(W / 2, H / 2); x.arc(W / 2, H / 2, R * 1.05, -Math.PI / 2, -Math.PI / 2 + e * Math.PI * 2); x.closePath(); }; break;
      case 'blinds': if (isIn) reveal = (x) => { const n = 8, bh = H / n; for (let i = 0; i < n; i++) x.rect(0, i * bh, W, bh * e + 0.5); }; break;
      case 'blindsV': if (isIn) reveal = (x) => { const n = 10, bw = W / n; for (let i = 0; i < n; i++) x.rect(i * bw, 0, bw * e + 0.5, H); }; break;
      case 'cells': if (isIn) reveal = (x) => {
        const cols = 14, rows = Math.max(1, Math.round((cols * H) / W)), cw = W / cols, ch = H / rows;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (hash01(i * 7.13 + j * 13.37) < pp * 1.04) x.rect(i * cw, j * ch, cw + 0.6, ch + 0.6);
      }; break;
      case 'pixelate': { const peak = 1 - Math.abs(pp - 0.5) * 2; m.pixel = Math.max(m.pixel, 1 + peak * 46 * u); if (isIn) m.alpha *= clamp((pp - 0.42) / 0.16, 0, 1); break; }
      case 'glitch': {
        const peak = 1 - Math.abs(pp - 0.5) * 2;
        m.glitch = Math.max(m.glitch, 0.35 + peak);
        m.dx += (hash01(Math.floor(pp * 40) + 5) - 0.5) * 70 * u * peak;
        if (isIn && pp < 0.5) m.alpha = 0;
        break;
      }
      case 'flip':
        if (isIn) { if (pp < 0.5) m.alpha = 0; else m.sxMul *= Math.max(0.001, easings.outCubic((pp - 0.5) * 2)); }
        else if (pp < 0.5) m.sxMul *= Math.max(0.001, 1 - easings.inCubic(pp * 2)); else m.alpha = 0;
        break;
      case 'whip': { if (isIn) m.dx += (1 - e) * W * 1.1; else m.dx -= e * W * 1.1; m.blur += Math.sin(Math.PI * pp) * 40 * u; break; }
      case 'bounce': if (isIn) m.dx += (1 - easings.outBack(pp)) * W; break;
      case 'zoomThrough':
        if (isIn) { m.sMul *= 1 + 1.5 * (1 - e); m.blur += (1 - e) * 22 * u; m.alpha *= clamp(pp * 2.2, 0, 1); }
        else { m.sMul *= 1 + 2.5 * e; m.blur += e * 22 * u; }
        break;
      case 'zoom': if (isIn) { m.sMul *= 0.6 + 0.4 * e; m.alpha *= e; } else { m.sMul *= 1 + 0.6 * e; m.alpha *= 1 - e; } break;
      case 'blur': if (isIn) { m.blur += (1 - e) * 30 * u; m.alpha *= e; } else m.blur += e * 30 * u; break;
      case 'spin': if (isIn) { m.rot -= (1 - e) * 180; m.sMul *= 0.5 + 0.5 * e; m.alpha *= e; } else { m.rot += e * 180; m.sMul *= 1 - 0.5 * e; m.alpha *= 1 - e; } break;
    }
  }

  if (m.alpha <= 0.002 && !overlay) return null;

  ctx.save();
  ctx.globalAlpha = clamp(m.alpha, 0, 1);
  ctx.globalCompositeOperation = c.blend || 'source-over';
  if (reveal) {
    ctx.beginPath();
    reveal(ctx);
    ctx.clip(evenOdd ? 'evenodd' : 'nonzero');
  }
  let box = null;
  if (m.alpha > 0.002) {
    box = c.type === 'text' ? drawText(ctx, W, H, u, c, m) : drawVisual(ctx, W, H, u, c, src, m, lt, I);
  }
  ctx.restore();
  if (overlay && overlay.a > 0) {
    ctx.save();
    ctx.globalAlpha = overlay.a;
    ctx.fillStyle = overlay.color;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  return box;
}

function heartPath(x, cx, cy, s) {
  const k = s / 2;
  x.moveTo(cx, cy + k * 0.9);
  x.bezierCurveTo(cx - k * 1.3, cy + k * 0.1, cx - k * 0.75, cy - k * 1.05, cx, cy - k * 0.4);
  x.bezierCurveTo(cx + k * 0.75, cy - k * 1.05, cx + k * 1.3, cy + k * 0.1, cx, cy + k * 0.9);
  x.closePath();
}

function applyAnim(m, type, k, isIn, W, H, u) {
  const e = easings.outCubic(k);
  switch (type) {
    case 'fade': m.alpha *= k; break;
    case 'zoomIn': m.sMul *= isIn ? 0.3 + 0.7 * e : 1 + 0.8 * (1 - e); m.alpha *= k; break;
    case 'zoomOut': m.sMul *= isIn ? 1.8 - 0.8 * e : 0.3 + 0.7 * e; m.alpha *= k; break;
    case 'pop': m.sMul *= Math.max(0.01, easings.outBack(k)); m.alpha *= Math.min(1, k * 3); break;
    case 'slideLeft': m.dx += isIn ? (1 - e) * W : -(1 - e) * W; break;
    case 'slideRight': m.dx += isIn ? -(1 - e) * W : (1 - e) * W; break;
    case 'slideUp': m.dy += isIn ? (1 - e) * H : -(1 - e) * H; break;
    case 'slideDown': m.dy += isIn ? -(1 - e) * H : (1 - e) * H; break;
    case 'spin': m.rot += (1 - e) * (isIn ? -360 : 360); m.sMul *= 0.3 + 0.7 * e; m.alpha *= k; break;
    case 'blur': m.blur += (1 - k) * 30 * u; m.alpha *= Math.min(1, 0.25 + k); break;
    case 'typewriter': if (isIn) m.typeP = k; break;
  }
}

function srcSize(src) {
  return [src.videoWidth || src.naturalWidth || src.width || 0, src.videoHeight || src.naturalHeight || src.height || 0];
}

function drawVisual(ctx, W, H, u, c, src, m, lt, I) {
  const [sw0, sh0] = srcSize(src);
  if (!sw0 || !sh0) return null;
  const cr = c.crop || { l: 0, t: 0, r: 0, b: 0 };
  const sx = cr.l * sw0, sy = cr.t * sh0;
  const sw = sw0 * (1 - cr.l - cr.r), sh = sh0 * (1 - cr.t - cr.b);
  if (sw < 2 || sh < 2) return null;
  const tf = m.tf || c.transform;

  // tło: rozmyta kopia / kolor (popularne przy pionowych filmach)
  if (c.bgFill === 'blur') {
    ctx.save();
    const cs = Math.max(W / sw, H / sh) * 1.12;
    ctx.filter = `blur(${Math.round(36 * u)}px) brightness(0.75) saturate(1.2)`;
    ctx.drawImage(src, sx, sy, sw, sh, (W - sw * cs) / 2, (H - sh * cs) / 2, sw * cs, sh * cs);
    ctx.restore();
  } else if (c.bgFill === 'color') {
    ctx.save();
    ctx.fillStyle = c.bgColor || '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  const fitS = c.fit === 'cover' ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh);
  const scale = (tf.scale ?? 1) * m.sMul;
  const w = sw * fitS * scale, hh = sh * fitS * scale;
  const cx = W / 2 + (tf.x || 0) * W + m.dx;
  const cy = H / 2 + (tf.y || 0) * H + m.dy;
  const angle = (((tf.rotation || 0) + m.rot) * Math.PI) / 180;

  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale((tf.flipH ? -1 : 1) * m.sxMul, tf.flipV ? -1 : 1);

  const look = buildLook(c, u, m.blur, m.hue);
  const ef = c.effect?.type || 'none';
  let filter = look.filter;
  if (ef === 'vhs') filter = (filter === 'none' ? '' : filter + ' ') + `saturate(${1 - 0.35 * I}) contrast(${1 + 0.15 * I})`;
  ctx.filter = filter || 'none';

  // źródło po obróbce: usunięcie tła kolorem, pikseloza
  let img = src, ix = sx, iy = sy, iw = sw, ih = sh;
  if (c.chroma?.on) {
    const k = chromaKey(img, ix, iy, iw, ih, Math.abs(w), W, c.chroma);
    if (k) { img = k; ix = 0; iy = 0; iw = k.width; ih = k.height; }
  }
  if (m.pixel > 1.5) {
    const pc = pixelCanvas(img, ix, iy, iw, ih, Math.abs(w), Math.abs(hh), m.pixel);
    img = pc; ix = 0; iy = 0; iw = pc.width; ih = pc.height;
    ctx.imageSmoothingEnabled = false;
  }
  const gl = Math.max(ef === 'glitch' && hash01(Math.floor(lt * 4) + 13) < 0.65 ? I : 0, m.glitch);
  if (gl > 0) drawGlitch(ctx, img, ix, iy, iw, ih, w, hh, lt, gl, u);
  else ctx.drawImage(img, ix, iy, iw, ih, -w / 2, -hh / 2, w, hh);
  ctx.imageSmoothingEnabled = true;
  ctx.filter = 'none';

  // barwienie (filtr + temperatura)
  if (look.tints.length) {
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    const baseA = ctx.globalAlpha;
    for (const [r, g, b, a] of look.tints) {
      ctx.globalAlpha = clamp(a * 1.6, 0, 1) * baseA;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(-w / 2, -hh / 2, w, hh);
    }
    ctx.restore();
  }
  // winieta
  if (look.vignette > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    const rr = Math.hypot(w, hh) / 2;
    const g = ctx.createRadialGradient(0, 0, rr * 0.35, 0, 0, rr);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${clamp(look.vignette, 0, 1) * 0.9})`);
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -hh / 2, w, hh);
    ctx.restore();
  }
  // efekty nakładane
  if (ef === 'flash') {
    const ph = (lt * 1.5) % 1;
    const a = I * 0.85 * Math.pow(1 - ph, 4);
    if (a > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.fillStyle = '#fff';
      ctx.fillRect(-w / 2, -hh / 2, w, hh); ctx.restore();
    }
  } else if (ef === 'vhs') {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.18 + 0.25 * I;
    ctx.fillStyle = '#000';
    const step = Math.max(2, Math.round(4 * u));
    for (let y = -hh / 2; y < hh / 2; y += step * 2) ctx.fillRect(-w / 2, y, w, step);
    // przesuwający się pasek zakłóceń
    const by = -hh / 2 + ((lt * 0.35) % 1) * hh;
    ctx.globalAlpha = 0.12 + 0.2 * I;
    ctx.fillStyle = '#fff';
    ctx.fillRect(-w / 2, by, w, Math.max(2, 10 * u));
    ctx.globalAlpha = 0.9;
    ctx.font = `700 ${Math.round(Math.min(w, hh) * 0.05)}px "Courier New", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#fff';
    if (Math.floor(lt * 1.2) % 2 === 0) ctx.fillText('PLAY ►', -w / 2 + w * 0.04, -hh / 2 + hh * 0.05);
    ctx.restore();
  }

  return { id: c.id, cx, cy, w: Math.abs(w), h: Math.abs(hh), rot: angle };
}

/* ---------- Usuwanie tła kolorem (chroma key, jak green screen) ---------- */
let _key = null, _keyCtx = null;
function chromaKey(src, sx, sy, sw, sh, drawW, W, ch) {
  let kw = Math.round(Math.min(sw, Math.max(16, drawW), W * 1.5));
  let kh = Math.round((kw * sh) / sw);
  const maxPx = 2.4e6;
  if (kw * kh > maxPx) { const f = Math.sqrt(maxPx / (kw * kh)); kw = Math.round(kw * f); kh = Math.round(kh * f); }
  if (kw < 2 || kh < 2) return null;
  if (!_key) { _key = document.createElement('canvas'); _keyCtx = _key.getContext('2d', { willReadFrequently: true }); }
  if (_key.width !== kw || _key.height !== kh) { _key.width = kw; _key.height = kh; } else _keyCtx.clearRect(0, 0, kw, kh);
  _keyCtx.drawImage(src, sx, sy, sw, sh, 0, 0, kw, kh);
  const im = _keyCtx.getImageData(0, 0, kw, kh);
  const d = im.data;
  // kluczowanie „różnicą koloru”: o tym, czy piksel jest tłem, decyduje przewaga kanału tła (np. G) nad pozostałymi,
  // względem tej samej przewagi w wybranym kolorze — biel, szarości i skóra zostają nietknięte
  const n = parseInt(String(ch.color || '#00d639').slice(1), 16) || 0x00d639;
  const K = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const keyCh = K[1] >= K[0] && K[1] >= K[2] ? 1 : K[2] >= K[0] ? 2 : 0;
  const o1 = keyCh === 0 ? 1 : 0, o2 = keyCh === 2 ? 1 : 2;
  const kDiff = Math.max(20, K[keyCh] - Math.max(K[o1], K[o2]));
  const sim = ch.sim ?? 0.4, spill = ch.spill ?? 0.6;
  const thr = Math.max(0.05, 1 - sim * 1.6);
  const soft = Math.max(0.01, (ch.smooth ?? 0.08) * 2.5);
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i + keyCh], mx = d[i + o1] > d[i + o2] ? d[i + o1] : d[i + o2];
    if (v <= mx) continue; // kanał tła nie dominuje — na pewno nie tło
    let a = (thr - (v - mx) / kDiff) / soft;
    if (a <= 0) { d[i + 3] = 0; continue; }
    if (spill > 0) d[i + keyCh] = v - (v - mx) * spill; // usuń poświatę koloru tła
    if (a < 1) d[i + 3] = d[i + 3] * a;
  }
  _keyCtx.putImageData(im, 0, 0);
  return _key;
}

let _pix = null;
function pixelCanvas(src, sx, sy, sw, sh, dw, dh, px) {
  const pw = Math.max(1, Math.round(dw / px)), ph = Math.max(1, Math.round(dh / px));
  if (!_pix) _pix = document.createElement('canvas');
  if (_pix.width !== pw || _pix.height !== ph) { _pix.width = pw; _pix.height = ph; }
  const x = _pix.getContext('2d');
  x.clearRect(0, 0, pw, ph);
  x.drawImage(src, sx, sy, sw, sh, 0, 0, pw, ph);
  return _pix;
}

function drawGlitch(ctx, src, sx, sy, sw, sh, w, hh, lt, I, u) {
  const seed = Math.floor(lt * 12);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * sh, y1 = ((i + 1) / n) * sh;
    const dy0 = -hh / 2 + (i / n) * hh;
    const dh = hh / n;
    const off = hash01(seed * 31 + i) > 0.55 ? (hash01(seed * 17 + i * 3) - 0.5) * 120 * u * I : 0;
    ctx.drawImage(src, sx, sy + y0, sw, y1 - y0, -w / 2 + off, dy0, w, dh + 0.5);
  }
  // przesunięcie kanału
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.35 * I;
  ctx.filter = 'hue-rotate(160deg) saturate(3)';
  ctx.drawImage(src, sx, sy, sw, sh, -w / 2 + 8 * u * I, -hh / 2, w, hh);
  ctx.restore();
}

/* ---------- Tekst ---------- */
function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    if (!para) { out.push(''); continue; }
    const words = para.split(/(\s+)/);
    let line = '';
    for (const w of words) {
      const test = line + w;
      if (line && ctx.measureText(test).width > maxW && w.trim()) { out.push(line.trimEnd()); line = w.trimStart(); }
      else line = test;
    }
    out.push(line);
  }
  return out;
}

export function textFont(T, u) {
  return `${T.italic ? 'italic ' : ''}${T.bold ? '700' : '400'} ${Math.max(1, T.size * u)}px "${T.font}", "Segoe UI Emoji", sans-serif`;
}

function drawText(ctx, W, H, u, c, m) {
  const T = c.text;
  const tf = m.tf || c.transform;
  const content = T.uppercase ? String(T.content).toUpperCase() : String(T.content);
  const size = Math.max(1, T.size * u);
  ctx.font = textFont(T, u);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(T.letterSpacing || 0) * u}px`;
  const baseScale = Math.max(0.05, tf.scale ?? 1);
  const maxW = Math.max(size, ((T.boxWidth || 0.9) * W) / baseScale);
  const lines = wrapLines(ctx, content, maxW);
  const lh = size * 1.22;
  const widths = lines.map((l) => ctx.measureText(l).width);
  const tw = Math.max(1, ...widths);
  const th = lines.length * lh;
  const hasBg = (T.bgOpacity || 0) > 0;
  const padX = hasBg ? size * 0.45 : size * 0.12, padY = hasBg ? size * 0.25 : size * 0.08;
  const bw = tw + padX * 2, bh = th + padY * 2;

  const scale = baseScale * m.sMul;
  const cx = W / 2 + (tf.x || 0) * W + m.dx;
  const cy = H / 2 + (tf.y || 0) * H + m.dy;
  const angle = (((tf.rotation || 0) + m.rot) * Math.PI) / 180;
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale * (tf.flipH ? -1 : 1) * m.sxMul, scale * (tf.flipV ? -1 : 1));
  if (m.blur > 0.05) ctx.filter = `blur(${m.blur.toFixed(1)}px)`;

  if (hasBg) {
    ctx.fillStyle = hexToRgba(T.bgColor, T.bgOpacity);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-bw / 2, -bh / 2, bw, bh, size * 0.22);
    else ctx.rect(-bw / 2, -bh / 2, bw, bh);
    ctx.fill();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = T.align || 'center';
  const ax = T.align === 'left' ? -tw / 2 : T.align === 'right' ? tw / 2 : 0;

  const total = lines.reduce((s, l) => s + l.length, 0);
  let remaining = m.typeP < 1 ? Math.floor(total * m.typeP) : Infinity;

  lines.forEach((line, i) => {
    let txt = line;
    if (remaining !== Infinity) { txt = line.slice(0, Math.max(0, remaining)); remaining -= line.length; }
    if (!txt) return;
    const y = -th / 2 + lh * (i + 0.5);
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    if (T.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 10 * u; ctx.shadowOffsetY = 4 * u; }
    if (T.strokeWidth > 0) {
      ctx.strokeStyle = T.strokeColor;
      ctx.lineWidth = T.strokeWidth * u * 2;
      ctx.strokeText(txt, ax, y);
      ctx.shadowColor = 'transparent';
    }
    if (T.glow) {
      ctx.shadowColor = T.color; ctx.shadowBlur = 28 * u; ctx.shadowOffsetY = 0;
      ctx.fillStyle = T.color;
      ctx.fillText(txt, ax, y);
    }
    ctx.fillStyle = T.color;
    ctx.fillText(txt, ax, y);
    ctx.shadowColor = 'transparent';
  });
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  return { id: c.id, cx, cy, w: bw * scale, h: bh * scale, rot: angle };
}

/** Czy punkt (x,y) leży w obróconej ramce */
export function hitBox(b, x, y) {
  const dx = x - b.cx, dy = y - b.cy;
  const cos = Math.cos(-b.rot), sin = Math.sin(-b.rot);
  const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}
