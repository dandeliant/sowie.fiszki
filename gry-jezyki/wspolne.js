// ═══════════════════════════════════════════════════════════════
//  🌍 Gry i generatory w innych językach (SW v1.347) — wspólna część
//  Strona wczytuje ten plik przed swoim skryptem. Adres z ?lang=fr|de|ru|es|it przełącza grę na dany język:
//    SFL       — null po angielsku (strona działa jak zawsze), inaczej { l, bcp, name, po: 'po francusku', … } i funkcje niżej;
//    SFL.pack  — treść z gry-jezyki/<język>.js (SFL_PACK = { wehikul, podium, reakcja, fabryka, emoji, ceny, swieta }).
//  Liczby 0–999 słowami, godziny i ceny są tutaj (sprawdza je node .claude/sftest/jezyki-unit.js).
//  Test stron: .claude/sftest/jez-t.js
// ═══════════════════════════════════════════════════════════════
(function (root) {
  'use strict';
  const LG = { fr: ['fr-FR', 'francuski', 'po francusku', '🇫🇷'], de: ['de-DE', 'niemiecki', 'po niemiecku', '🇩🇪'], ru: ['ru-RU', 'rosyjski', 'po rosyjsku', '🇷🇺'],
    es: ['es-ES', 'hiszpański', 'po hiszpańsku', '🇪🇸'], it: ['it-IT', 'włoski', 'po włosku', '🇮🇹'] };

  // ── liczby 0–999 słowami ──
  const N = {
    fr(n) {
      const O = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'], T = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante' };
      if (n < 20) return O[n];
      if (n < 70) { const u = n % 10; return T[n / 10 | 0] + (u === 1 ? ' et un' : u ? '-' + O[u] : ''); }
      if (n < 80) return n === 71 ? 'soixante et onze' : 'soixante-' + O[n - 60];
      if (n < 100) return n === 80 ? 'quatre-vingts' : 'quatre-vingt-' + O[n - 80];
      const h = n / 100 | 0, r = n % 100; return (h > 1 ? O[h] + ' cent' + (r ? '' : 's') : 'cent') + (r ? ' ' + N.fr(r) : '');
    },
    de(n) {
      const O = ['null', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn'], T = ['', '', 'zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'];
      if (n < 20) return O[n];
      if (n < 100) { const u = n % 10; return (u ? (u === 1 ? 'ein' : O[u]) + 'und' : '') + T[n / 10 | 0]; }
      const h = n / 100 | 0, r = n % 100; return (h > 1 ? O[h] : 'ein') + 'hundert' + (r ? N.de(r) : '');
    },
    ru(n, f) {   // f = 1: rodzaj żeński (одна минута, две копейки)
      const O = ['ноль', f ? 'одна' : 'один', f ? 'две' : 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять', 'десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'],
        T = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'], H = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];
      if (n < 20) return O[n];
      if (n < 100) return T[n / 10 | 0] + (n % 10 ? ' ' + O[n % 10] : '');
      return H[n / 100 | 0] + (n % 100 ? ' ' + N.ru(n % 100, f) : '');
    },
    es(n, m) {   // m = 1: przed rzeczownikiem męskim (veintiún euros, treinta y un euros)
      const O = ['cero', m ? 'un' : 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', m ? 'veintiún' : 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'],
        T = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'], H = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
      if (n < 30) return O[n];
      if (n < 100) return T[n / 10 | 0] + (n % 10 ? ' y ' + O[n % 10] : '');
      if (n === 100) return 'cien';
      return H[n / 100 | 0] + (n % 100 ? ' ' + N.es(n % 100, m) : '');
    },
    it(n) {
      const O = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'], T = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
      if (n < 20) return O[n];
      if (n < 100) { const u = n % 10, t = T[n / 10 | 0]; return !u ? t : (u === 1 || u === 8 ? t.slice(0, -1) : t) + (u === 3 ? 'tré' : O[u]); }
      const h = n / 100 | 0, r = n % 100; const w = r ? (r === 3 ? 'tré' : N.it(r)) : ''; return (h > 1 ? O[h] : '') + (/^ott/.test(w) ? 'cent' : 'cento') + w;   // centotto, centottanta
    }
  };
  const ruPl = (n, a, b, c) => { const d = n % 100, u = n % 10; return d > 10 && d < 20 ? c : u === 1 ? a : u > 1 && u < 5 ? b : c; };   // рубль, рубля, рублей

  // ── godziny: time(h12, minuta, h24) → [wzór, inne poprawne wersje…] ──
  const RG = ['', 'первого', 'второго', 'третьего', 'четвёртого', 'пятого', 'шестого', 'седьмого', 'восьмого', 'девятого', 'десятого', 'одиннадцатого', 'двенадцатого'];
  const RB = ['', 'одной', 'двух', 'трёх', 'четырёх', 'пяти', 'шести', 'семи', 'восьми', 'девяти', 'десяти', 'одиннадцати', 'двенадцати', 'тринадцати', 'четырнадцати', 'пятнадцати', 'шестнадцати', 'семнадцати', 'восемнадцати', 'девятнадцати', 'двадцати'];
  const TM = {
    fr(h, m, H) {
      const nx = h % 12 + 1, H2 = H == null ? null : (H + 1) % 24;
      const hr = (x, X) => x === 12 ? (X === 0 ? 'minuit' : 'midi') : x === 1 ? 'une heure' : N.fr(x) + ' heures', off = N.fr(h).replace(/^un$/, 'une') + (h === 1 ? ' heure' : ' heures');
      if (!m) return ['Il est ' + hr(h, H) + '.', 'Il est ' + off + '.'];
      if (m === 30) return ['Il est ' + hr(h, H) + ' et demi' + (h === 12 ? '' : 'e') + '.', 'Il est ' + hr(h, H) + ' et demie.', 'Il est ' + off + ' trente.'];
      const min = N.fr(m).replace(/(^|\s|-)un$/, '$1une');
      if (m < 30) return ['Il est ' + hr(h, H) + ' ' + (m === 15 ? 'et quart' : min) + '.', 'Il est ' + off + ' ' + min + '.'];
      const l = 60 - m, lm = N.fr(l).replace(/(^|\s|-)un$/, '$1une');
      return ['Il est ' + hr(nx, H2) + ' moins ' + (l === 15 ? 'le quart' : lm) + '.', 'Il est ' + off + ' ' + min + '.'];
    },
    de(h, m) {
      const nx = h % 12 + 1, w = N.de, uhr = (h === 1 ? 'ein' : w(h)) + ' Uhr', min = x => x % 5 ? w(x).replace(/^eins$/, 'eine') + (x === 1 ? ' Minute' : ' Minuten') : w(x);
      const off = 'Es ist ' + uhr + (m ? ' ' + w(m) : '') + '.';
      if (!m) return [off, 'Es ist ' + w(h) + '.'];
      if (m === 15) return ['Es ist Viertel nach ' + w(h) + '.', off];
      if (m === 30) return ['Es ist halb ' + w(nx) + '.', off];
      if (m === 45) return ['Es ist Viertel vor ' + w(nx) + '.', off];
      if (m === 25) return ['Es ist fünf vor halb ' + w(nx) + '.', off, 'Es ist fünfundzwanzig nach ' + w(h) + '.'];
      if (m === 35) return ['Es ist fünf nach halb ' + w(nx) + '.', off, 'Es ist fünfundzwanzig vor ' + w(nx) + '.'];
      return ['Es ist ' + (m < 30 ? min(m) + ' nach ' + w(h) : min(60 - m) + ' vor ' + w(nx)) + '.', off, 'Es ist ' + (m < 30 ? w(m) + ' nach ' + w(h) : w(60 - m) + ' vor ' + w(nx)) + '.'];
    },
    ru(h, m) {
      const nx = h % 12 + 1, hr = x => x === 1 ? 'час' : N.ru(x) + ' ' + ruPl(x, 'час', 'часа', 'часов'), bare = x => x === 1 ? 'час' : N.ru(x), min = x => N.ru(x, 1) + ' ' + ruPl(x, 'минута', 'минуты', 'минут');
      const gen = x => x <= 20 ? RB[x] : 'двадцати ' + RB[x - 20], off = 'Сейчас ' + (h === 1 ? 'час' : hr(h)) + (m ? ' ' + min(m) : '') + '.', off2 = m ? 'Сейчас ' + (h === 1 ? 'час' : bare(h)) + ' ' + N.ru(m, 1) + '.' : 'Сейчас ровно ' + hr(h) + '.';
      if (!m) return [off, off2].concat(h === 1 ? ['Сейчас один час.'] : []);
      if (m === 30) return ['Сейчас половина ' + RG[nx] + '.', 'Сейчас пол-' + RG[nx] + '.', off, off2];
      if (m === 15) return ['Сейчас четверть ' + RG[nx] + '.', 'Сейчас пятнадцать минут ' + RG[nx] + '.', off, off2];
      if (m < 30) return ['Сейчас ' + min(m) + ' ' + RG[nx] + '.', off, off2];
      if (m === 45) return ['Сейчас без четверти ' + bare(nx) + '.', 'Сейчас без пятнадцати ' + bare(nx) + '.', off, off2];
      const l = 60 - m; return ['Сейчас без ' + gen(l) + (l % 5 ? ' ' + (l % 10 === 1 && l !== 11 ? 'минуты' : 'минут') : '') + ' ' + bare(nx) + '.', 'Сейчас без ' + gen(l) + ' ' + bare(nx) + '.', 'Сейчас без ' + gen(l) + ' минут ' + bare(nx) + '.', off, off2];
    },
    es(h, m) {
      const nx = h % 12 + 1, hr = x => x === 1 ? 'Es la una' : 'Son las ' + N.es(x), off = hr(h) + (m ? ' y ' + N.es(m) : '') + '.';
      if (!m) return [hr(h) + '.', hr(h) + ' en punto.'];
      if (m === 30) return [hr(h) + ' y media.', off, hr(h) + ' treinta.'];
      if (m < 30) return [m === 15 ? hr(h) + ' y cuarto.' : off, off, hr(h) + ' ' + N.es(m) + '.'];
      return [hr(nx) + ' menos ' + (m === 45 ? 'cuarto' : N.es(60 - m)) + '.', hr(nx) + ' menos ' + N.es(60 - m) + '.', off, hr(h) + ' ' + N.es(m) + '.'];
    },
    it(h, m, H) {
      const nx = h % 12 + 1, hr = x => x === 1 ? 'È l’una' : 'Sono le ' + N.it(x), off = hr(h) + (m ? ' e ' + N.it(m) : '') + '.';
      if (!m) return [hr(h) + '.', hr(h) + ' in punto.'].concat(h === 12 ? [H === 0 ? 'È mezzanotte.' : 'È mezzogiorno.'] : []);
      if (m === 30) return [hr(h) + ' e mezza.', hr(h) + ' e mezzo.', off];
      if (m < 30) return [m === 15 ? hr(h) + ' e un quarto.' : off, off];
      return [hr(nx) + ' meno ' + (m === 45 ? 'un quarto' : N.it(60 - m)) + '.', hr(nx) + ' meno ' + N.it(60 - m) + '.', off].concat(m === 45 ? [hr(h) + ' e tre quarti.'] : []);
    }
  };
  const TH = {   // podpowiedzi do zegara: [pełna godzina, kwadrans po, wpół, za kwadrans, minuty po, minuty przed]
    fr: ['Pełna godzina: <b>Il est … heure(s)</b>.', 'Kwadrans po: godzina + <b>et quart</b>.', 'Wpół do: ta sama godzina + <b>et demie</b> (po polsku mówimy już o następnej).', 'Za kwadrans: następna godzina + <b>moins le quart</b>.', 'Minuty mówimy od razu po godzinie, bez łącznika.', 'Minuty przed pełną godziną: następna godzina + <b>moins</b> + ile brakuje.'],
    de: ['Pełna godzina: <b>Es ist … Uhr</b>.', 'Kwadrans po: <b>Viertel nach</b> + godzina.', 'Wpół do: <b>halb</b> + następna godzina, tak jak po polsku.', 'Za kwadrans: <b>Viertel vor</b> + następna godzina.', 'Minuty po godzinie: <b>… nach …</b>, a przy 25 minutach <b>fünf vor halb</b> + następna godzina.', 'Minuty przed godziną: <b>… vor …</b>, a przy 35 minutach <b>fünf nach halb</b> + następna godzina.'],
    ru: ['Pełna godzina: 1 <b>час</b>, 2–4 <b>часа</b>, 5–12 <b>часов</b>.', 'Kwadrans po: <b>четверть</b> + następna godzina w dopełniaczu (третьего = trwa trzecia).', 'Wpół do: <b>половина</b> + następna godzina w dopełniaczu.', 'Za kwadrans: <b>без четверти</b> + następna godzina.', 'Minuty po: <b>… минут</b> + następna godzina w dopełniaczu.', 'Minuty przed: <b>без</b> + ile brakuje (dopełniacz) + następna godzina.'],
    es: ['Pełna godzina: <b>Es la una</b>, ale <b>Son las dos, tres…</b>', 'Kwadrans po: godzina + <b>y cuarto</b>.', 'Wpół do: ta sama godzina + <b>y media</b> (po polsku mówimy już o następnej).', 'Za kwadrans: następna godzina + <b>menos cuarto</b>.', 'Minuty po: godzina + <b>y</b> + minuty.', 'Minuty przed: następna godzina + <b>menos</b> + ile brakuje.'],
    it: ['Pełna godzina: <b>È l’una</b>, ale <b>Sono le due, tre…</b>', 'Kwadrans po: godzina + <b>e un quarto</b>.', 'Wpół do: ta sama godzina + <b>e mezza</b> (po polsku mówimy już o następnej).', 'Za kwadrans: następna godzina + <b>meno un quarto</b>.', 'Minuty po: godzina + <b>e</b> + minuty.', 'Minuty przed: następna godzina + <b>meno</b> + ile brakuje.']
  };
  // zegar 24-godzinny (13–23): „Il est treize heures quinze”, „Es ist dreizehn Uhr fünfzehn”…
  const T24 = {
    fr: (H, m) => 'Il est ' + N.fr(H).replace(/un$/, 'une') + ' heures' + (m ? ' ' + N.fr(m).replace(/(^|\s|-)un$/, '$1une') : ''), de: (H, m) => 'Es ist ' + N.de(H) + ' Uhr' + (m ? ' ' + N.de(m) : ''),
    ru: (H, m) => 'Сейчас ' + N.ru(H) + ' ' + ruPl(H, 'час', 'часа', 'часов') + (m ? ' ' + N.ru(m, 1) + ' ' + ruPl(m, 'минута', 'минуты', 'минут') : ''),
    es: (H, m) => 'Son las ' + (H === 21 ? 'veintiuna' : N.es(H)) + (m ? ' y ' + N.es(m) : ''), it: (H, m) => 'Sono le ' + N.it(H) + (m ? ' e ' + N.it(m) : '')
  };
  const timeTip = (l, m) => TH[l][!m ? 0 : m === 15 ? 1 : m === 30 ? 2 : m === 45 ? 3 : m < 30 ? 4 : 5];

  // ── ceny: price(P, c, waluta) → [wzór, inne poprawne wersje…]; P — całość, c — setne ──
  const CU = {   // [l. poj., l. mn. (ru: 2–4, 5+)] i setne
    fr: { eur: ['euro', 'euros', 'centime', 'centimes'], usd: ['dollar', 'dollars', 'cent', 'cents'] },
    de: { eur: ['Euro', 'Euro', 'Cent', 'Cent'], usd: ['Dollar', 'Dollar', 'Cent', 'Cent'] },
    es: { eur: ['euro', 'euros', 'céntimo', 'céntimos'], usd: ['dólar', 'dólares', 'centavo', 'centavos'] },
    it: { eur: ['euro', 'euro', 'centesimo', 'centesimi'], usd: ['dollaro', 'dollari', 'centesimo', 'centesimi'] }
  };
  const PR = {
    fr(P, c, k) { const C = CU.fr[k], a = N.fr(P) + ' ' + C[P > 1 ? 1 : 0], s = N.fr(c) + ' ' + C[c > 1 ? 3 : 2]; return !P ? [s] : !c ? [a] : [a + ' ' + N.fr(c), a + ' et ' + s, a + ' ' + s]; },
    de(P, c, k) { const C = CU.de[k], x = n => n === 1 ? 'ein' : N.de(n), a = x(P) + ' ' + C[0], s = x(c) + ' ' + C[2]; return !P ? [s] : !c ? [a] : [a + ' ' + N.de(c), a + ' und ' + s, a + ' ' + s]; },
    es(P, c, k) { const C = CU.es[k], a = N.es(P, 1) + ' ' + C[P > 1 ? 1 : 0], s = N.es(c, 1) + ' ' + C[c > 1 ? 3 : 2]; return !P ? [s] : !c ? [a] : [a + ' con ' + N.es(c), a + ' con ' + s, a + ' y ' + s, a + ' ' + N.es(c)]; },
    it(P, c, k) { const C = CU.it[k], x = n => n === 1 ? 'un' : N.it(n), a = x(P) + ' ' + C[P > 1 ? 1 : 0], s = x(c) + ' ' + C[c > 1 ? 3 : 2]; return !P ? [s] : !c ? [a] : [a + ' e ' + N.it(c), a + ' e ' + s, a + ' ' + N.it(c)]; },
    ru(P, c, k) { if (k === 'rub') { const a = N.ru(P) + ' ' + ruPl(P, 'рубль', 'рубля', 'рублей'), s = N.ru(c, 1) + ' ' + ruPl(c, 'копейка', 'копейки', 'копеек'); return !P ? [s] : !c ? [a] : [a + ' ' + s, a + ' и ' + s, a + ' ' + N.ru(c, 1)]; }
      const a = N.ru(P) + ' ' + (k === 'eur' ? 'евро' : ruPl(P, 'доллар', 'доллара', 'долларов')), s = N.ru(c) + ' ' + ruPl(c, 'цент', 'цента', 'центов'); return !P ? [s] : !c ? [a] : [a + ' ' + s, a + ' и ' + s, a + ' ' + N.ru(c)]; }
  };

  // porównanie wpisanej odpowiedzi: bez wielkości liter, znaków przestankowych, akcentów i łączników
  const flat = s => String(s).toLowerCase().replace(/ß/g, 'ss').replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/[.,!?¿¡;:"„”«»…]/g, ' ').replace(/[-–]/g, ' ').replace(/\s+/g, ' ').trim();
  const same = (a, list) => { const x = flat(a); return [].concat(list).some(b => flat(b) === x); };

  // flaga do nagłówków jako rysunek — Windows zamiast emoji flagi pokazuje litery „FR”
  const FL = { fr: ['0 0 1 2 #0055a4', '1 0 1 2 #fff', '2 0 1 2 #ef4135'], it: ['0 0 1 2 #009246', '1 0 1 2 #fff', '2 0 1 2 #ce2b37'], de: ['0 0 3 .67 #000', '0 .66 3 .68 #d00', '0 1.33 3 .67 #ffce00'], ru: ['0 0 3 .67 #fff', '0 .66 3 .68 #0039a6', '0 1.33 3 .67 #d52b1e'], es: ['0 0 3 .5 #aa151b', '0 .5 3 1 #f1bf00', '0 1.5 3 .5 #aa151b'], pl: ['0 0 3 1 #fff', '0 1 3 1 #dc143c'] };
  const FLAG = root.SFL_FLAG = l => FL[l] ? '<svg viewBox="0 0 3 2" aria-hidden="true" style="display:inline-block;height:.72em;width:1.08em;vertical-align:-.04em;border-radius:.12em;box-shadow:0 0 0 1px rgba(0,0,0,.22);-webkit-text-fill-color:initial">' + FL[l].map(r => { const [x, y, w, h, c] = r.split(' '); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`; }).join('') + '</svg>' : '';
  const make = l => ({ l, bcp: LG[l][0], name: LG[l][1], po: LG[l][2], flag: LG[l][3], flagH: FLAG(l), num: (n, f) => N[l](n, f), time: (h, m, H) => [...new Set(TM[l](h, m, H).concat(H > 12 ? [T24[l](H, m) + '.'] : []))], timeTip: m => timeTip(l, m), price: (P, c, k) => [...new Set(PR[l](P, c, k || 'eur'))], cur: CU[l], ruPl, flat, same, pack: null,
    // głos w języku strony (lepszy „naturalny”, gdy jest); null = przeglądarka dobierze sama po u.lang
    voice() { let v = []; try { v = speechSynthesis.getVoices().filter(x => x.lang && x.lang.toLowerCase().replace('_', '-').startsWith(l)); } catch (e) {} return v.find(x => /natural|google/i.test(x.name)) || v.find(x => x.lang.replace('_', '-') === LG[l][0]) || v[0] || null; },
    utter(t, rate) { const u = new SpeechSynthesisUtterance(t), v = this.voice(); if (v) u.voice = v; u.lang = LG[l][0]; u.rate = rate || .9; return u; },
    speak(t, rate) { if (!t || !('speechSynthesis' in root)) return; speechSynthesis.cancel(); speechSynthesis.speak(this.utter(t, rate)); },
    // napisy na stronie: { selektor: 'tekst' } albo [stary tekst → nowy] w całym elemencie
    ui(map) { Object.keys(map).forEach(s => document.querySelectorAll(s).forEach(e => { e.innerHTML = map[s]; })); },
    swap(rootEl, pairs) { const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) continue; const t = n.nodeValue.trim(); if (t && Object.prototype.hasOwnProperty.call(pairs, t)) n.nodeValue = n.nodeValue.replace(t, pairs[t]); } }
  });
  if (typeof module !== 'undefined' && module.exports) { module.exports = { make, LG }; return; }

  const pack = !(document.currentScript && document.currentScript.hasAttribute('data-nopack'));   // data-nopack — strona nie potrzebuje treści z <język>.js
  let q = null; try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  root.SFL = LG[q] ? make(q) : null;
  root.SFL_ADD = p => { if (root.SFL) root.SFL.pack = p; };
  if (root.SFL) {
    if (pack) document.write('<script src="gry-jezyki/' + q + '.js"><\/script>');   // treść języka przed skryptem strony
    // „← Powrót” prowadzi do folderu gier tego języka, a opis strony dla Google (po angielsku) znika
    const fix = () => { document.querySelectorAll('a[href="app.html"]').forEach(a => a.setAttribute('href', 'app.html#/apps/' + q)); document.querySelectorAll('.sf-about').forEach(e => { e.style.display = 'none'; }); };
    document.addEventListener('DOMContentLoaded', () => { fix(); setTimeout(fix, 0); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
