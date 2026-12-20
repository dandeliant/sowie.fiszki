// FilmLeaf — efekty dźwięku (Web Audio). Ten sam łańcuch działa w podglądzie (AudioContext)
// i w eksporcie (OfflineAudioContext), więc to, co słychać, trafia do pliku.

export const afxActive = (a) => !!a && !!(a.low || a.mid || a.high || (a.voice && a.voice !== 'none') || a.denoise || a.comp || a.pan || (a.norm && a.norm !== 1));
export const afxSig = (a) => (afxActive(a) ? JSON.stringify(a) : '');

const impulses = new WeakMap();
/** Odpowiedź impulsowa „sali” — deterministyczna, żeby podgląd brzmiał jak eksport */
function hallImpulse(ctx) {
  if (impulses.has(ctx)) return impulses.get(ctx);
  const sr = ctx.sampleRate, len = Math.round(sr * 2.4);
  const b = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let seed = ch ? 7919 : 104729;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
  }
  impulses.set(ctx, b);
  return b;
}

function distCurve(k) {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
  return c;
}

/**
 * Buduje łańcuch efektów. Zwraca { input, output, dispose }.
 * when — czas startu oscylatorów (efekt „Robot”) w czasie kontekstu.
 */
export function buildAfx(ctx, a, when = 0) {
  const input = ctx.createGain();
  const nodes = [input];
  const oscs = [];
  let node = input;
  const add = (n) => { node.connect(n); node = n; nodes.push(n); return n; };
  const biq = (type, f, q, g) => {
    const b = ctx.createBiquadFilter();
    b.type = type; b.frequency.value = f;
    if (q != null) b.Q.value = q;
    if (g != null) b.gain.value = g;
    return add(b);
  };
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return add(g); };
  const shaper = (k) => { const w = ctx.createWaveShaper(); w.curve = distCurve(k); w.oversample = '2x'; return add(w); };
  const parallel = (wetNode, wetLevel) => { // sygnał suchy + mokry
    const out = ctx.createGain(), wet = ctx.createGain();
    wet.gain.value = wetLevel;
    node.connect(out);
    node.connect(wetNode.input);
    wetNode.output.connect(wet).connect(out);
    nodes.push(out, wet, ...wetNode.nodes);
    node = out;
  };

  if (a.norm && a.norm !== 1) gain(a.norm);
  if (a.denoise) { biq('highpass', 100, 0.7); biq('lowpass', 7500, 0.7); biq('peaking', 3000, 0.9, 2); }
  if (a.low) biq('lowshelf', 220, null, a.low);
  if (a.mid) biq('peaking', 1200, 0.8, a.mid);
  if (a.high) biq('highshelf', 4500, null, a.high);

  switch (a.voice) {
    case 'robot': {
      const ring = ctx.createGain();
      ring.gain.value = 0;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 50;
      osc.connect(ring.gain);
      osc.start(when);
      oscs.push(osc);
      add(ring);
      gain(1.6);
      break;
    }
    case 'echo': {
      const delay = ctx.createDelay(2), fb = ctx.createGain();
      delay.delayTime.value = 0.28; fb.gain.value = 0.4;
      delay.connect(fb).connect(delay);
      parallel({ input: delay, output: delay, nodes: [delay, fb] }, 0.6);
      break;
    }
    case 'hall': {
      const conv = ctx.createConvolver();
      conv.buffer = hallImpulse(ctx);
      parallel({ input: conv, output: conv, nodes: [conv] }, 0.5);
      break;
    }
    case 'phone': biq('highpass', 500, 0.9); biq('lowpass', 3000, 0.9); shaper(4); gain(0.45); break;
    case 'radio': biq('highpass', 350, 0.8); biq('lowpass', 4200, 0.8); biq('peaking', 1800, 1, 6); shaper(8); gain(0.32); break;
    case 'megaphone': biq('highpass', 700, 1.2); biq('lowpass', 3200, 1.2); biq('peaking', 1500, 1.5, 8); shaper(30); gain(0.22); break;
    case 'underwater': biq('lowpass', 420, 1.6); gain(1.2); break;
    case 'vintage': biq('highpass', 280, 0.7); biq('lowpass', 4800, 0.7); shaper(2.5); gain(0.6); break;
  }

  if (a.comp) {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = -30; c.knee.value = 12; c.ratio.value = 4; c.attack.value = 0.005; c.release.value = 0.25;
    add(c);
    gain(1.9);
  }
  if (a.pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = a.pan; add(pn); }

  return {
    input,
    output: node,
    dispose() {
      for (const o of oscs) { try { o.stop(); } catch {} }
      for (const n of nodes) { try { n.disconnect(); } catch {} }
    },
  };
}

/** Szczyt głośności fragmentu [from, to] s bufora (0..1) — do normalizacji */
export function peakOf(buf, from, to) {
  const sr = buf.sampleRate;
  const a = Math.max(0, Math.floor(from * sr)), b = Math.min(buf.length, Math.ceil(to * sr));
  let pk = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = a; i < b; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > pk) pk = v; }
  }
  return pk;
}
