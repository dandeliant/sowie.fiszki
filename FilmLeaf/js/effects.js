// FilmLeaf — biblioteki: filtry, efekty, animacje, przejścia, style tekstu, naklejki

export const FILTERS = [
  { id: 'none', name: 'Brak', p: {} },
  { id: 'vivid', name: 'Żywy', p: { saturate: 1.45, contrast: 1.12, brightness: 1.03 } },
  { id: 'warm', name: 'Ciepły', p: { sepia: 0.2, saturate: 1.2, brightness: 1.04 }, tint: [255, 140, 40, 0.2] },
  { id: 'cool', name: 'Chłodny', p: { saturate: 1.05, hue: -8, brightness: 1.02 }, tint: [60, 140, 255, 0.2] },
  { id: 'vintage', name: 'Vintage', p: { sepia: 0.45, contrast: 0.92, brightness: 1.06, saturate: 0.85 }, tint: [255, 200, 120, 0.14], vignette: 0.45 },
  { id: 'bw', name: 'Czarno-biały', p: { grayscale: 1, contrast: 1.1 } },
  { id: 'noir', name: 'Noir', p: { grayscale: 1, contrast: 1.55, brightness: 0.9 }, vignette: 0.6 },
  { id: 'film', name: 'Film', p: { contrast: 1.18, saturate: 0.82, brightness: 0.98 }, tint: [0, 150, 160, 0.14], vignette: 0.25 },
  { id: 'cinema', name: 'Kino', p: { contrast: 1.25, saturate: 1.1, brightness: 0.95 }, tint: [255, 120, 0, 0.1], vignette: 0.4 },
  { id: 'pastel', name: 'Pastel', p: { saturate: 0.65, brightness: 1.12, contrast: 0.88 }, tint: [255, 180, 220, 0.14] },
  { id: 'dream', name: 'Sen', p: { brightness: 1.12, saturate: 1.15, blur: 0.6 }, tint: [255, 120, 200, 0.16] },
  { id: 'sunset', name: 'Zachód', p: { saturate: 1.3, contrast: 1.05, hue: -12 }, tint: [255, 90, 60, 0.22] },
  { id: 'forest', name: 'Las', p: { saturate: 1.2, hue: 15, contrast: 1.05 }, tint: [40, 160, 80, 0.14] },
  { id: 'faded', name: 'Wyblakły', p: { contrast: 0.8, brightness: 1.1, saturate: 0.75 } },
  { id: 'drama', name: 'Dramat', p: { contrast: 1.4, saturate: 0.75, brightness: 0.92 }, vignette: 0.5 },
  { id: 'neon', name: 'Neon', p: { saturate: 1.8, contrast: 1.2, hue: 25 }, tint: [180, 0, 255, 0.12] },
];

export const filterById = (id) => FILTERS.find((f) => f.id === id) || FILTERS[0];

/** Buduje ctx.filter + nakładkę barwną + winietę dla klipu */
export function buildLook(clip, u, extraBlur = 0, extraHue = 0) {
  const f = filterById(clip.filter);
  const a = clip.filterAmount ?? 1;
  const p = f.p || {};
  const mul = (v) => 1 + ((v ?? 1) - 1) * a;
  const adj = clip.adjust || {};
  let brightness = mul(p.brightness) * (1 + (adj.brightness || 0) * 0.5);
  let contrast = mul(p.contrast) * (1 + (adj.contrast || 0) * 0.6);
  let saturate = mul(p.saturate) * (1 + (adj.saturation || 0));
  const hue = (p.hue || 0) * a + (adj.hue || 0) * 180 + extraHue;
  const sepia = (p.sepia || 0) * a;
  const gray = (p.grayscale || 0) * a;
  const blur = ((p.blur || 0) * a + (adj.blur || 0) * 20) * u + extraBlur;
  const parts = [];
  if (Math.abs(brightness - 1) > 0.001) parts.push(`brightness(${brightness.toFixed(3)})`);
  if (Math.abs(contrast - 1) > 0.001) parts.push(`contrast(${contrast.toFixed(3)})`);
  if (Math.abs(saturate - 1) > 0.001) parts.push(`saturate(${Math.max(0, saturate).toFixed(3)})`);
  if (Math.abs(hue) > 0.01) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  if (sepia > 0.001) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (gray > 0.001) parts.push(`grayscale(${gray.toFixed(3)})`);
  if (blur > 0.05) parts.push(`blur(${blur.toFixed(2)}px)`);
  const tints = [];
  if (f.tint) tints.push([f.tint[0], f.tint[1], f.tint[2], f.tint[3] * a]);
  const temp = adj.temperature || 0;
  if (Math.abs(temp) > 0.01) tints.push(temp > 0 ? [255, 150, 40, temp * 0.3] : [40, 130, 255, -temp * 0.3]);
  const vignette = Math.min(1, (f.vignette || 0) * a + (adj.vignette || 0));
  return { filter: parts.join(' ') || 'none', tints, vignette };
}

export const EFFECTS = [
  { id: 'none', name: 'Brak', icon: '∅' },
  { id: 'shake', name: 'Trzęsienie', icon: '〰' },
  { id: 'pulse', name: 'Puls (beat)', icon: '◎' },
  { id: 'flash', name: 'Błysk', icon: '✦' },
  { id: 'glitch', name: 'Glitch', icon: '▚' },
  { id: 'vhs', name: 'VHS', icon: '▤' },
  { id: 'rainbow', name: 'Tęcza', icon: '◐' },
  { id: 'zoomblur', name: 'Rozmyty zoom', icon: '◉' },
];

export const ANIM_IN = [
  { id: 'none', name: 'Brak' },
  { id: 'fade', name: 'Pojawienie' },
  { id: 'zoomIn', name: 'Powiększenie' },
  { id: 'zoomOut', name: 'Pomniejszenie' },
  { id: 'pop', name: 'Wyskok' },
  { id: 'slideLeft', name: 'Wjazd z prawej' },
  { id: 'slideRight', name: 'Wjazd z lewej' },
  { id: 'slideUp', name: 'Wjazd z dołu' },
  { id: 'slideDown', name: 'Wjazd z góry' },
  { id: 'spin', name: 'Obrót' },
  { id: 'blur', name: 'Wyostrzenie' },
  { id: 'typewriter', name: 'Maszyna do pisania', textOnly: true },
];

export const ANIM_OUT = [
  { id: 'none', name: 'Brak' },
  { id: 'fade', name: 'Zanikanie' },
  { id: 'zoomIn', name: 'Powiększenie' },
  { id: 'zoomOut', name: 'Pomniejszenie' },
  { id: 'slideLeft', name: 'Wyjazd w lewo' },
  { id: 'slideRight', name: 'Wyjazd w prawo' },
  { id: 'slideUp', name: 'Wyjazd w górę' },
  { id: 'slideDown', name: 'Wyjazd w dół' },
  { id: 'spin', name: 'Obrót' },
  { id: 'blur', name: 'Rozmycie' },
];

export const MOTIONS = [
  { id: 'none', name: 'Brak' },
  { id: 'zoomIn', name: 'Najazd (zoom in)' },
  { id: 'zoomOut', name: 'Odjazd (zoom out)' },
  { id: 'panLeft', name: 'Panorama w lewo' },
  { id: 'panRight', name: 'Panorama w prawo' },
  { id: 'panUp', name: 'Panorama w górę' },
  { id: 'panDown', name: 'Panorama w dół' },
];

export const TRANSITIONS = [
  { id: 'none', name: 'Brak' },
  { id: 'dissolve', name: 'Przenikanie' },
  { id: 'fadeBlack', name: 'Przez czerń' },
  { id: 'fadeWhite', name: 'Błysk bieli' },
  { id: 'slideLeft', name: 'Przesunięcie ←' },
  { id: 'slideRight', name: 'Przesunięcie →' },
  { id: 'slideUp', name: 'Przesunięcie ↑' },
  { id: 'coverLeft', name: 'Najazd ←' },
  { id: 'wipeRight', name: 'Wymazanie →' },
  { id: 'wipeDown', name: 'Wymazanie ↓' },
  { id: 'circle', name: 'Koło' },
  { id: 'zoom', name: 'Zoom' },
  { id: 'blur', name: 'Rozmycie' },
  { id: 'spin', name: 'Wir' },
  { id: 'slideDown', name: 'Przesunięcie ↓' },
  { id: 'coverRight', name: 'Najazd →' },
  { id: 'coverUp', name: 'Najazd ↑' },
  { id: 'uncoverLeft', name: 'Odsłonięcie ←' },
  { id: 'wipeLeft', name: 'Wymazanie ←' },
  { id: 'wipeUp', name: 'Wymazanie ↑' },
  { id: 'wipeDiag', name: 'Wymazanie ukośne' },
  { id: 'barnDoor', name: 'Drzwi' },
  { id: 'circleOut', name: 'Koło do środka' },
  { id: 'diamond', name: 'Romb' },
  { id: 'heart', name: 'Serce' },
  { id: 'clock', name: 'Zegar' },
  { id: 'blinds', name: 'Żaluzje' },
  { id: 'blindsV', name: 'Żaluzje pionowe' },
  { id: 'cells', name: 'Mozaika' },
  { id: 'pixelate', name: 'Pikseloza' },
  { id: 'glitch', name: 'Glitch' },
  { id: 'flip', name: 'Obrót karty' },
  { id: 'whip', name: 'Śmignięcie' },
  { id: 'bounce', name: 'Wjazd z odbiciem' },
  { id: 'zoomThrough', name: 'Przelot (zoom)' },
];

/** Efekty głosu / dźwięku (ten sam łańcuch Web Audio w podglądzie i eksporcie) */
export const VOICE_FX = [
  { id: 'none', name: 'Brak' },
  { id: 'robot', name: '🤖 Robot' },
  { id: 'echo', name: '🏔️ Echo' },
  { id: 'hall', name: '⛪ Pogłos (sala)' },
  { id: 'phone', name: '📞 Telefon' },
  { id: 'radio', name: '📻 Radio' },
  { id: 'megaphone', name: '📢 Megafon' },
  { id: 'underwater', name: '🌊 Pod wodą' },
  { id: 'vintage', name: '📀 Stara płyta' },
];

export const BLENDS = [
  ['source-over', 'Normalny'], ['multiply', 'Mnożenie'], ['screen', 'Ekran'], ['overlay', 'Nakładka'],
  ['darken', 'Ciemniej'], ['lighten', 'Jaśniej'], ['color-dodge', 'Rozjaśnianie'], ['color-burn', 'Ściemnianie'],
  ['hard-light', 'Twarde światło'], ['soft-light', 'Miękkie światło'], ['difference', 'Różnica'],
  ['exclusion', 'Wykluczenie'], ['hue', 'Barwa'], ['saturation', 'Nasycenie'], ['color', 'Kolor'], ['luminosity', 'Jasność'],
];

export const FONTS = [
  'Arial', 'Helvetica', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Segoe UI', 'Georgia', 'Times New Roman',
  'Palatino Linotype', 'Garamond', 'Courier New', 'Consolas', 'Impact', 'Arial Black', 'Comic Sans MS',
  'Brush Script MT', 'Lucida Handwriting', 'Franklin Gothic Medium', 'Century Gothic', 'Bahnschrift',
];

export const TEXT_STYLES = [
  { id: 'plain', name: 'Klasyczny', t: { color: '#ffffff', strokeWidth: 0, bgOpacity: 0, shadow: true, glow: false, font: 'Arial', bold: true } },
  { id: 'tiktok', name: 'TikTok', t: { color: '#ffffff', strokeColor: '#000000', strokeWidth: 6, bgOpacity: 0, shadow: false, glow: false, font: 'Arial Black', bold: true } },
  { id: 'subtitle', name: 'Napisy', t: { color: '#ffe14d', strokeColor: '#000000', strokeWidth: 5, bgOpacity: 0, shadow: true, glow: false, font: 'Arial', bold: true, size: 64 } },
  { id: 'label', name: 'Etykieta', t: { color: '#111111', bgColor: '#ffffff', bgOpacity: 1, strokeWidth: 0, shadow: false, glow: false, font: 'Segoe UI', bold: true } },
  { id: 'banner', name: 'Baner', t: { color: '#ffffff', bgColor: '#e5333a', bgOpacity: 1, strokeWidth: 0, shadow: false, glow: false, font: 'Arial Black', bold: true, uppercase: true } },
  { id: 'neon', name: 'Neon', t: { color: '#7df9ff', strokeWidth: 0, bgOpacity: 0, shadow: false, glow: true, font: 'Bahnschrift', bold: true } },
  { id: 'pink', name: 'Róż', t: { color: '#ff5fb8', strokeColor: '#ffffff', strokeWidth: 5, bgOpacity: 0, shadow: true, glow: false, font: 'Arial Black', bold: true } },
  { id: 'movie', name: 'Kinowy', t: { color: '#f3e7c9', strokeWidth: 0, bgOpacity: 0, shadow: true, glow: false, font: 'Georgia', bold: false, italic: false, letterSpacing: 8, uppercase: true } },
  { id: 'comic', name: 'Komiks', t: { color: '#ffd400', strokeColor: '#1a1a1a', strokeWidth: 9, bgOpacity: 0, shadow: false, glow: false, font: 'Impact', bold: false } },
  { id: 'hand', name: 'Odręczny', t: { color: '#ffffff', strokeWidth: 0, bgOpacity: 0, shadow: true, glow: false, font: 'Brush Script MT', bold: false, size: 100 } },
  { id: 'mono', name: 'Maszynowy', t: { color: '#e8e8e8', bgColor: '#000000', bgOpacity: 0.6, strokeWidth: 0, shadow: false, glow: false, font: 'Courier New', bold: true } },
  { id: 'gold', name: 'Złoty', t: { color: '#ffcf4a', strokeColor: '#5a3b00', strokeWidth: 3, bgOpacity: 0, shadow: true, glow: true, font: 'Georgia', bold: true } },
];

export const STICKERS = {
  'Emocje': ['😀', '😂', '🤣', '😍', '🥰', '😎', '🤩', '😮', '😱', '😭', '😡', '🤔', '🙄', '😴', '🥳', '🤯', '😇', '🤗', '😜', '🫠'],
  'Gesty': ['👍', '👎', '👏', '🙌', '🙏', '💪', '👉', '👈', '👆', '👇', '✌️', '🤞', '👋', '🤙', '✋', '🫶'],
  'Symbole': ['❤️', '🔥', '⭐', '✨', '💯', '✅', '❌', '⚠️', '❓', '❗', '💡', '🎯', '🏆', '🎉', '🎁', '💥', '💫', '⚡', '🔔', '📌'],
  'Szkoła': ['📚', '✏️', '📝', '🎓', '🏫', '📖', '🔤', '🔢', '🧠', '🦉', '🌍', '🔬', '🎨', '🎵', '⏰', '📅'],
  'Natura': ['🌞', '🌙', '🌈', '☁️', '❄️', '🌸', '🌻', '🍀', '🌳', '🍂', '🌊', '🐶', '🐱', '🦊', '🐼', '🦄'],
  'Jedzenie': ['🍕', '🍔', '🍟', '🌭', '🍿', '🍩', '🍪', '🎂', '🍦', '🍓', '🍎', '🍌', '☕', '🥤', '🍉', '🥑'],
};
