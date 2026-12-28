// ═══════════════════════════════════════════════════════════════
//  🗣️ Generator mówienia — treść (tematy, listy słów, wzory zdań)
//  Strona: mowienie.html · logika: mowienie-core.js · test: node .claude/sftest/mow-data.js
//
//  TEMAT  { id, t: tytuł, i: emoji, g: grupa, lv: poziom, en: temat po angielsku, d: opis,
//           old: ['stara-strona.html'], more: [['strona.html','nazwa']], sets: [ZESTAW, …] }
//  ZESTAW { n: nazwa, task: polecenie, f: wzór (tekst albo lista — po jednym na każdą kwestię),
//           pick: { klucz: LISTA }  — z każdej listy losuje się jeden element,
//           ok(p)    → false = tego połączenia nie losuj,
//           tiles(p) → kafelki { e, en, pl } (bez tego: wylosowane elementy),
//           lines(p) → kwestie { t: po angielsku, pl, w: 'A' | 'B' (rozmowa), or: [inne wersje do pokazania],
//                      alt: [wersje tylko zaliczane], soft: [nazwy własne], spell: 1 (literowanie) },
//           tip: krótka wskazówka gramatyczna }
//  „…” we wzorze albo w zdaniu = uczeń kończy po swojemu.
//  Po zmianie uruchom test — sprawdza a / an, liczbę mnogą, trzecią osobę i podwójne spacje
//  we wszystkich połączeniach. Mapa rozdziałów: SF_SPEAK_UNITS (na końcu) i kopia w mowienie-map.js.
// ═══════════════════════════════════════════════════════════════
(function (root) {
'use strict';

// ─────────────── Narzędzia językowe ───────────────
const T = (cols, rows) => { const K = cols.split('|'); return rows.trim().split('\n').map(r => { const v = r.trim().split('|'), o = {}; K.forEach((k, i) => { if (v[i]) o[k] = v[i]; }); return o; }); };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const low = s => s.charAt(0).toLowerCase() + s.slice(1);
const by = (list, keys, f) => keys.split(',').map(k => { const x = list.find(o => o[f || 'en'] === k.trim()); if (!x) throw new Error('brak na liście: ' + k); return x; });
const uniq = a => [...new Set(a)];

// a / an — według wymowy
const an = w => /^(uni|eu|use|ufo|one)/i.test(w) ? 'a' : /^(hour|honest|x-ray|mp3|8|11|18)/i.test(w) || /^[aeiou]/i.test(w) ? 'an' : 'a';
const a = w => an(w) + ' ' + w;
// końcówka -s (3. osoba i liczba mnoga)
const IRR3 = { be: 'is', have: 'has', do: 'does', go: 'goes' };
const addS = w => IRR3[w] || (/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|sh|ch|x|z|o)$/.test(w) && !/(photo|piano|radio|video|kilo|avocado|burrito|taco|kiwi)$/.test(w) ? w + 'es' : w + 's');
const s3 = ph => { const [v, ...r] = ph.split(' '); return [addS(v), ...r].join(' '); };
const IRRP = { mouse: 'mice', man: 'men', woman: 'women', child: 'children', sheep: 'sheep', fish: 'fish', deer: 'deer', person: 'people', knife: 'knives', wolf: 'wolves', leaf: 'leaves', elf: 'elves', tooth: 'teeth', foot: 'feet', octopus: 'octopuses', dice: 'dice', shelf: 'shelves', scarf: 'scarves', hippo: 'hippos', rhino: 'rhinos', kangaroo: 'kangaroos', flamingo: 'flamingos' };
const pl = w => { const m = /^(.*\s)?(\S+)$/.exec(w); return (m[1] || '') + (IRRP[m[2]] || addS(m[2])); };
// forma -ing
const DBL = /^(run|swim|sit|get|put|cut|chat|shop|jog|hop|skip|stop|win|plan|travel|begin|chop|clap|dig|hug|knit|wrap|rub|snorkel|set|let|hit|sit|win|spin|beg|tap|drop|slip|trap|grab)$/;
const ing = ph => { const [v, ...r] = ph.split(' '); const w = v === 'ski' ? 'skiing' : v === 'die' || v === 'lie' ? v.slice(0, -2) + 'ying' : DBL.test(v) ? v + v.slice(-1) + 'ing' : /[^aeiouy]e$|ge$|ue$|ke$|ve$/.test(v) && !/(ee|ye|oe)$/.test(v) ? v.slice(0, -1) + 'ing' : v + 'ing'; return [w, ...r].join(' '); };
const isS = p => p.n === 3;                                                // he / she / it / Tom
const cj = (p, ph) => (isS(p) ? s3(ph) : ph).replace(/\{my\}/g, p.my);      // I play / he plays
const base = (p, ph) => ph.replace(/\{my\}/g, p.my);
const ger = (p, ph) => ing(ph).replace(/\{my\}/g, p.my);
const does = p => (isS(p) ? 'does' : 'do'), has = p => (isS(p) ? 'has' : 'have'), be = p => (p.n === 1 ? 'am' : isS(p) ? 'is' : 'are');
const n_t = v => ({ am: 'am not', can: "can't" }[v] || v + "n't");           // isn't, doesn't, haven't, can't

// Polskie czasowniki: „1. os. · 2. os. · oni · bezokolicznik” — resztę dopowiada PLV
const PV = {}; `gram grasz grają grać;robię robisz robią robić;jem jesz jedzą jeść;piję pijesz piją pić;śpię śpisz śpią spać;czytam czytasz czytają czytać;piszę piszesz piszą pisać;oglądam oglądasz oglądają oglądać;
słucham słuchasz słuchają słuchać;chodzę chodzisz chodzą chodzić;idę idziesz idą iść;jeżdżę jeździsz jeżdżą jeździć;jadę jedziesz jadą jechać;latam latasz latają latać;lecę lecisz lecą lecieć;pływam pływasz pływają pływać;biegam biegasz biegają biegać;
biegnę biegniesz biegną biec;tańczę tańczysz tańczą tańczyć;śpiewam śpiewasz śpiewają śpiewać;rysuję rysujesz rysują rysować;maluję malujesz malują malować;gotuję gotujesz gotują gotować;piekę pieczesz pieką piec;sprzątam sprzątasz sprzątają sprzątać;
myję myjesz myją myć;szczotkuję szczotkujesz szczotkują szczotkować;czeszę czeszesz czeszą czesać;ubieram ubierasz ubierają ubierać;wstaję wstajesz wstają wstawać;budzę budzisz budzą budzić;kładę kładziesz kładą kłaść;biorę bierzesz biorą brać;
odrabiam odrabiasz odrabiają odrabiać;uczę uczysz uczą uczyć;pracuję pracujesz pracują pracować;pomagam pomagasz pomagają pomagać;spotykam spotykasz spotykają spotykać;odwiedzam odwiedzasz odwiedzają odwiedzać;dzwonię dzwonisz dzwonią dzwonić;
rozmawiam rozmawiasz rozmawiają rozmawiać;mówię mówisz mówią mówić;kupuję kupujesz kupują kupować;płacę płacisz płacą płacić;wydaję wydajesz wydają wydawać;zwracam zwracasz zwracają zwracać;noszę nosisz noszą nosić;mam masz mają mieć;
wyprowadzam wyprowadzasz wyprowadzają wyprowadzać;karmię karmisz karmią karmić;podlewam podlewasz podlewają podlewać;wynoszę wynosisz wynoszą wynosić;łowię łowisz łowią łowić;zbieram zbierasz zbierają zbierać;buduję budujesz budują budować;
puszczam puszczasz puszczają puszczać;nurkuję nurkujesz nurkują nurkować;nakładam nakładasz nakładają nakładać;urządzam urządzasz urządzają urządzać;rozpalam rozpalasz rozpalają rozpalać;wędruję wędrujesz wędrują wędrować;spaceruję spacerujesz spacerują spacerować;
odpoczywam odpoczywasz odpoczywają odpoczywać;bawię bawisz bawią bawić;żegluję żeglujesz żeglują żeglować;serfuję serfujesz serfują serfować;surfuję surfujesz surfują surfować;trenuję trenujesz trenują trenować;ćwiczę ćwiczysz ćwiczą ćwiczyć;skaczę skaczesz skaczą skakać;
wspinam wspinasz wspinają wspinać;gwiżdżę gwiżdżesz gwiżdżą gwizdać;mieszkam mieszkasz mieszkają mieszkać;znam znasz znają znać;rozumiem rozumiesz rozumieją rozumieć;wierzę wierzysz wierzą wierzyć;myślę myślisz myślą myśleć;uważam uważasz uważają uważać;
lubię lubisz lubią lubić;uwielbiam uwielbiasz uwielbiają uwielbiać;nienawidzę nienawidzisz nienawidzą nienawidzić;wolę wolisz wolą woleć;chcę chcesz chcą chcieć;potrzebuję potrzebujesz potrzebują potrzebować;używam używasz używają używać;pochodzę pochodzisz pochodzą pochodzić;
czuję czujesz czują czuć;kończę kończysz kończą kończyć;zaczynam zaczynasz zaczynają zaczynać;wychodzę wychodzisz wychodzą wychodzić;wracam wracasz wracają wracać;podróżuję podróżujesz podróżują podróżować;prowadzę prowadzisz prowadzą prowadzić;zabieram zabierasz zabierają zabierać;
spędzam spędzasz spędzają spędzać;spóźniam spóźniasz spóźniają spóźniać;zapominam zapominasz zapominają zapominać;gubię gubisz gubią gubić;oddaję oddajesz oddają oddawać;stoję stoisz stoją stać;siedzę siedzisz siedzą siedzieć;leżę leżysz leżą leżeć;
czekam czekasz czekają czekać;patrzę patrzysz patrzą patrzeć;widzę widzisz widzą widzieć;słyszę słyszysz słyszą słyszeć;mogę możesz mogą móc;muszę musisz muszą musieć;umiem umiesz umieją umieć;potrafię potrafisz potrafią potrafić;opalam opalasz opalają opalać;zwiedzam zwiedzasz zwiedzają zwiedzać;
opiekuję opiekujesz opiekują opiekować;śmieję śmiejesz śmieją śmiać;uśmiecham uśmiechasz uśmiechają uśmiechać;płaczę płaczesz płaczą płakać;jestem jesteś są być;bywam bywasz bywają bywać;wysyłam wysyłasz wysyłają wysyłać;szukam szukasz szukają szukać;dostaję dostajesz dostają dostawać;
relaksuję relaksujesz relaksują relaksować;układam układasz układają układać;opowiadam opowiadasz opowiadają opowiadać;fotografuję fotografujesz fotografują fotografować;kolekcjonuję kolekcjonujesz kolekcjonują kolekcjonować;żyję żyjesz żyją żyć;opalam opalasz opalają opalać`
  .replace(/\n/g, '').split(';').forEach(r => { const [i, y, t, inf] = r.trim().split(' '); if (!inf) return; const h = i === 'jestem' ? 'jest' : y.slice(0, -2); PV[i] = i === 'jestem' ? [i, y, h, 'jesteśmy', 'jesteście', t, inf] : [i, y, h, h + 'my', h + 'cie', t, inf]; });
// plv('gram w tenisa', 2) → „gra w tenisa”; 6 = bezokolicznik. Czasownik może stać na dowolnym miejscu („nie gram…”, „zawsze gram…”)
const plv = (ph, ix) => { let done = false; const r = ph.split(' ').map(w => { if (done) return w; const f = PV[w]; if (!f) return w; done = true; return f[ix]; }).join(' '); if (!done) throw new Error('brak polskiego czasownika: ' + ph); return r; };
const inf = ph => plv(ph, 6);
// liczebnik + polski rzeczownik: 1 jabłko, 3 jabłka, 7 jabłek
const plN = (n, sg, pl2, gen) => (n === 1 ? sg : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? pl2 : gen);
const NUMF = { 1: ['jeden', 'jedna', 'jedno'], 2: ['dwa', 'dwie', 'dwa'], 3: ['trzy', 'trzy', 'trzy'], 4: ['cztery', 'cztery', 'cztery'], 5: ['pięć', 'pięć', 'pięć'] };

// Liczby słowami
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ', ,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
const num = n => n < 20 ? ONES[n] : n < 100 ? TENS[n / 10 | 0] + (n % 10 ? '-' + ONES[n % 10] : '') :
  n < 1000 ? ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' and ' + num(n % 100) : '') :
  n < 1e6 ? num(n / 1000 | 0) + ' thousand' + (n % 1000 ? (n % 1000 < 100 ? ' and ' : ' ') + num(n % 1000) : '') : 'one million';
const ORDW = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
const ordW = n => { const w = num(n), m = /^(.*[- ])?(\w+)$/.exec(w); return (m[1] || '') + (ORDW[m[2]] || (/y$/.test(m[2]) ? m[2].slice(0, -1) + 'ieth' : m[2] + 'th')); };
const yearW = y => y >= 2000 && y < 2010 ? 'two thousand' + (y % 10 ? ' and ' + ONES[y % 10] : '') : y % 100 === 0 ? num(y / 100 | 0) + ' hundred' : y % 100 < 10 ? num(y / 100 | 0) + ' oh ' + ONES[y % 10] : num(y / 100 | 0) + ' ' + num(y % 100);
const range = (x, y, st) => { const r = []; for (let i = x; i <= y; i += st || 1) r.push(i); return r; };

// ─────────────── Osoby ───────────────
// n: 1 = I, 3 = he/she/it, 2 = you/we/they; ix — osoba w polskim czasowniku; my / me — zaimki; pr — zaimek zastępujący imię
const PP = T('en|e|n|ix|my|me|pr|pl', `
I|🙋|1|0|my|me|I|Ja
You|🫵|2|1|your|you|you|Ty
He|👦|3|2|his|him|he|On
She|👧|3|2|her|her|she|Ona
We|👫|2|3|our|us|we|My
They|👥|2|5|their|them|they|Oni`);
const NAMES = T('en|e|n|ix|my|me|pr|pl', `
Tom|👦|3|2|his|him|he|Tom
Ben|👦🏽|3|2|his|him|he|Ben
Max|👦🏼|3|2|his|him|he|Max
Emma|👧|3|2|her|her|she|Emma
Mia|👧🏽|3|2|her|her|she|Mia
Lily|👧🏼|3|2|her|her|she|Lily
My mum|👩|3|2|her|her|she|Moja mama
My dad|👨|3|2|his|him|he|Mój tata
My sister|👧🏻|3|2|her|her|she|Moja siostra
My brother|👦🏻|3|2|his|him|he|Mój brat
My parents|👨‍👩‍👧|2|5|their|them|they|Moi rodzice
My friends|👫|2|5|their|them|they|Moi znajomi
Tom and Mia|👫|2|5|their|them|they|Tom i Mia`);
[PP, NAMES].forEach(L => L.forEach(p => { p.n = +p.n; p.ix = +p.ix; p.who = 1; p.mid = p.en === 'I' ? 'I' : /^(You|He|She|We|They|My )/.test(p.en) ? low(p.en) : p.en; p.plq = /^(Ja|Ty|On|Ona|My|Oni|Moj|Moi|Mój)/.test(p.pl) ? low(p.pl) : p.pl; }));
const [I, YOU, HE, SHE, WE, THEY] = PP, ALLP = PP.concat(NAMES), THIRD = [HE, SHE].concat(NAMES.filter(isS));
// krótka forma „to be”: I'm / Tom's / My parents are
const Im = p => p.en === 'I' ? "I'm" : isS(p) ? p.en + "'s" : /^(You|We|They)$/.test(p.en) ? p.en + "'re" : p.en + ' are';
const Ive = p => /^(I|You|We|They)$/.test(p.en) ? p.en + "'ve" : isS(p) ? p.en + "'s" : p.en + ' have';
const soft = (...p) => p.filter(x => x && NAMES.includes(x) && !/^(My|The|Our) /.test(x.en)).map(x => x.en);

// ✅ / ❌ — jaka ma być odpowiedź
const YN = [{ y: 1, e: '✅', en: 'yes', pl: 'tak' }, { y: 0, e: '❌', en: 'no', pl: 'nie' }];
const SIGN = [{ s: '+', e: '➕', en: 'statement', pl: 'zdanie twierdzące' }, { s: '-', e: '➖', en: 'negative', pl: 'przeczenie' }, { s: '?', e: '❓', en: 'question', pl: 'pytanie' }];
const FEEL = [{ k: 'love', e: '😍', en: 'love', pl: 'uwielbiam' }, { k: 'like', e: '😊', en: 'like', pl: 'lubię' }, { k: 'no', e: '😐', en: "don't like", pl: 'nie lubię' }, { k: 'hate', e: '😖', en: 'hate', pl: 'nie znoszę' }];
const Q = { e: '❓', en: '', pl: '' };

// ─────────────── Jedzenie ───────────────
// u: 1 = niepoliczalne, o: 1 = używane tylko w liczbie mnogiej; pl — mianownik, x — „lubię …” (biernik), g — „nie lubię …” (dopełniacz)
// policzalne: p — liczba mnoga; pl / x / g — liczba pojedyncza / mnoga / dopełniacz mnogiej
const FC = T('en|p|e|pl|x|g|r', `
apple||🍎|jabłko|jabłka|jabłek|n
banana||🍌|banan|banany|bananów|m
orange||🍊|pomarańcza|pomarańcze|pomarańczy|f
lemon||🍋|cytryna|cytryny|cytryn|f
pear||🍐|gruszka|gruszki|gruszek|f
peach||🍑|brzoskwinia|brzoskwinie|brzoskwiń|f
plum||🟣|śliwka|śliwki|śliwek|f
strawberry||🍓|truskawka|truskawki|truskawek|f
kiwi||🥝|kiwi|kiwi|kiwi|n
pineapple||🍍|ananas|ananasy|ananasów|m
watermelon||🍉|arbuz|arbuzy|arbuzów|m
avocado||🥑|awokado|awokado|awokado|n
carrot||🥕|marchewka|marchewki|marchewek|f
cucumber||🥒|ogórek|ogórki|ogórków|m
mushroom||🍄|pieczarka|pieczarki|pieczarek|f
onion||🧅|cebula|cebule|cebul|f
potato||🥔|ziemniak|ziemniaki|ziemniaków|m
tomato||🍅|pomidor|pomidory|pomidorów|m
red pepper||🫑|czerwona papryka|czerwone papryki|czerwonych papryk|f
egg||🥚|jajko|jajka|jajek|n
biscuit||🍪|herbatnik|herbatniki|herbatników|m
doughnut||🍩|pączek|pączki|pączków|m
pancake||🥞|naleśnik|naleśniki|naleśników|m
sandwich||🥪|kanapka|kanapki|kanapek|f
burger||🍔|burger|burgery|burgerów|m
hot dog||🌭|hot dog|hot dogi|hot dogów|m
smoothie||🥤|koktajl|koktajle|koktajli|m`);
FC.forEach(f => { f.p = f.p || pl(f.en); f.a = a(f.en); });
const FO = T('p|e|pl|x|g', `
grapes|🍇|winogrona|winogrona|winogron
cherries|🍒|wiśnie|wiśnie|wiśni
blueberries|🫐|borówki|borówki|borówek
beans|🫘|fasola|fasolę|fasoli
peas|🫛|groszek|groszek|groszku
chips|🍟|frytki|frytki|frytek
crisps|🥔|chipsy|chipsy|chipsów
sweets|🍬|cukierki|cukierki|cukierków
nuts|🥜|orzechy|orzechy|orzechów
meatballs|🧆|klopsiki|klopsiki|klopsików
sausages|🌭|kiełbaski|kiełbaski|kiełbasek
noodles|🍜|kluski|kluski|klusek`);
FO.forEach(f => { f.en = f.p; f.o = 1; });
const FU = T('en|e|pl|x|g|m', `
bread|🍞|chleb|chleb|chleba
butter|🧈|masło|masło|masła
cheese|🧀|ser|ser|sera
ham|🥓|szynka|szynkę|szynki
meat|🥩|mięso|mięso|mięsa
chicken|🍗|kurczak|kurczaka|kurczaka
fish|🐟|ryba|ryby|ryb
rice|🍚|ryż|ryż|ryżu
pasta|🍝|makaron|makaron|makaronu
soup|🍲|zupa|zupę|zupy
salad|🥗|sałatka|sałatkę|sałatki
cabbage|🥬|kapusta|kapustę|kapusty
spinach|🍃|szpinak|szpinak|szpinaku
broccoli|🥦|brokuły|brokuły|brokułów|p
corn|🌽|kukurydza|kukurydzę|kukurydzy
cereal|🥣|płatki śniadaniowe|płatki śniadaniowe|płatków śniadaniowych|p
toast|🍞|tosty|tosty|tostów|p
pizza|🍕|pizza|pizzę|pizzy
yoghurt|🥣|jogurt|jogurt|jogurtu
cake|🍰|ciasto|ciasto|ciasta
chocolate|🍫|czekolada|czekoladę|czekolady
ice cream|🍦|lody|lody|lodów|p
honey|🍯|miód|miód|miodu
popcorn|🍿|popcorn|popcorn|popcornu
milk|🥛|mleko|mleko|mleka
water|💧|woda|wodę|wody
juice|🧃|sok|sok|soku
orange juice|🍊|sok pomarańczowy|sok pomarańczowy|soku pomarańczowego
tea|🍵|herbata|herbatę|herbaty
coffee|☕|kawa|kawę|kawy
sugar|🍚|cukier|cukier|cukru`);
FU.forEach(f => { f.p = f.en; f.u = 1; });
const FALL = FC.concat(FO, FU);
const fd = keys => keys.split(',').map(k => { const x = FALL.find(o => o.en === k.trim() || o.p === k.trim()); if (!x) throw new Error('brak jedzenia: ' + k); return x; });
const FX = L => L.map(f => Object.assign({}, f, { te: f.p, tp: f.x }));                 // kafelek w liczbie mnogiej: apples / jabłka
const somE = f => (f.u || f.o ? 'some ' + f.p : f.a);                                      // some milk / an apple

// ─────────────── Kraje ───────────────
const CTRY = T('en|nat|e|city|pl|pln|cont', `
Poland|Polish|🇵🇱|Warsaw|Polska|z Polski|Europe
the UK|British|🇬🇧|London|Wielka Brytania|z Wielkiej Brytanii|Europe
Ireland|Irish|🇮🇪|Dublin|Irlandia|z Irlandii|Europe
France|French|🇫🇷|Paris|Francja|z Francji|Europe
Spain|Spanish|🇪🇸|Madrid|Hiszpania|z Hiszpanii|Europe
Portugal|Portuguese|🇵🇹|Lisbon|Portugalia|z Portugalii|Europe
Italy|Italian|🇮🇹|Rome|Włochy|z Włoch|Europe
Germany|German|🇩🇪|Berlin|Niemcy|z Niemiec|Europe
Austria|Austrian|🇦🇹|Vienna|Austria|z Austrii|Europe
Switzerland|Swiss|🇨🇭|Bern|Szwajcaria|ze Szwajcarii|Europe
the Netherlands|Dutch|🇳🇱|Amsterdam|Holandia|z Holandii|Europe
Belgium|Belgian|🇧🇪|Brussels|Belgia|z Belgii|Europe
Denmark|Danish|🇩🇰|Copenhagen|Dania|z Danii|Europe
Norway|Norwegian|🇳🇴|Oslo|Norwegia|z Norwegii|Europe
Sweden|Swedish|🇸🇪|Stockholm|Szwecja|ze Szwecji|Europe
Finland|Finnish|🇫🇮|Helsinki|Finlandia|z Finlandii|Europe
Greece|Greek|🇬🇷|Athens|Grecja|z Grecji|Europe
the Czech Republic|Czech|🇨🇿|Prague|Czechy|z Czech|Europe
Slovakia|Slovak|🇸🇰|Bratislava|Słowacja|ze Słowacji|Europe
Ukraine|Ukrainian|🇺🇦|Kyiv|Ukraina|z Ukrainy|Europe
Hungary|Hungarian|🇭🇺|Budapest|Węgry|z Węgier|Europe
Croatia|Croatian|🇭🇷|Zagreb|Chorwacja|z Chorwacji|Europe
Turkey|Turkish|🇹🇷|Ankara|Turcja|z Turcji|Asia
China|Chinese|🇨🇳|Beijing|Chiny|z Chin|Asia
Japan|Japanese|🇯🇵|Tokyo|Japonia|z Japonii|Asia
India|Indian|🇮🇳|New Delhi|Indie|z Indii|Asia
Thailand|Thai|🇹🇭|Bangkok|Tajlandia|z Tajlandii|Asia
Egypt|Egyptian|🇪🇬|Cairo|Egipt|z Egiptu|Africa
Kenya|Kenyan|🇰🇪|Nairobi|Kenia|z Kenii|Africa
Morocco|Moroccan|🇲🇦|Rabat|Maroko|z Maroka|Africa
the USA|American|🇺🇸|Washington D.C.|USA|z USA|North America
Canada|Canadian|🇨🇦|Ottawa|Kanada|z Kanady|North America
Mexico|Mexican|🇲🇽|Mexico City|Meksyk|z Meksyku|North America
Argentina|Argentinian|🇦🇷|Buenos Aires|Argentyna|z Argentyny|South America
Brazil|Brazilian|🇧🇷|Brasilia|Brazylia|z Brazylii|South America
Australia|Australian|🇦🇺|Canberra|Australia|z Australii|Australia
Iceland|Icelandic|🇮🇸|Reykjavik|Islandia|z Islandii|Europe
Lithuania|Lithuanian|🇱🇹|Vilnius|Litwa|z Litwy|Europe
Latvia|Latvian|🇱🇻|Riga|Łotwa|z Łotwy|Europe
Estonia|Estonian|🇪🇪|Tallinn|Estonia|z Estonii|Europe
Slovenia|Slovenian|🇸🇮|Ljubljana|Słowenia|ze Słowenii|Europe
Romania|Romanian|🇷🇴|Bucharest|Rumunia|z Rumunii|Europe
Bulgaria|Bulgarian|🇧🇬|Sofia|Bułgaria|z Bułgarii|Europe
Cyprus|Cypriot|🇨🇾|Nicosia|Cypr|z Cypru|Europe
Indonesia|Indonesian|🇮🇩|Jakarta|Indonezja|z Indonezji|Asia
South Korea|South Korean|🇰🇷|Seoul|Korea Południowa|z Korei Południowej|Asia
Saudi Arabia|Saudi|🇸🇦|Riyadh|Arabia Saudyjska|z Arabii Saudyjskiej|Asia
Tunisia|Tunisian|🇹🇳|Tunis|Tunezja|z Tunezji|Africa
Madagascar|Madagascan|🇲🇬|Antananarivo|Madagaskar|z Madagaskaru|Africa
Cuba|Cuban|🇨🇺|Havana|Kuba|z Kuby|North America`);
// „Jestem narodowości polskiej” i polska nazwa stolicy
`Poland:polski:Warszawa;the UK:brytyjski:Londyn;Ireland:irlandzki:Dublin;France:francuski:Paryż;Spain:hiszpański:Madryt;Portugal:portugalski:Lizbona;Italy:włoski:Rzym;Germany:niemiecki:Berlin;Austria:austriacki:Wiedeń;Switzerland:szwajcarski:Berno;the Netherlands:holenderski:Amsterdam;Belgium:belgijski:Bruksela;
Denmark:duński:Kopenhaga;Norway:norweski:Oslo;Sweden:szwedzki:Sztokholm;Finland:fiński:Helsinki;Greece:grecki:Ateny;the Czech Republic:czeski:Praga;Slovakia:słowacki:Bratysława;Ukraine:ukraiński:Kijów;Hungary:węgierski:Budapeszt;Croatia:chorwacki:Zagrzeb;Turkey:turecki:Ankara;China:chiński:Pekin;Japan:japoński:Tokio;India:indyjski:Nowe Delhi;
Thailand:tajski:Bangkok;Egypt:egipski:Kair;Kenya:kenijski:Nairobi;Morocco:marokański:Rabat;the USA:amerykański:Waszyngton;Canada:kanadyjski:Ottawa;Mexico:meksykański:Meksyk;Argentina:argentyński:Buenos Aires;Brazil:brazylijski:Brasília;Australia:australijski:Canberra;Iceland:islandzki:Reykjavík;Lithuania:litewski:Wilno;Latvia:łotewski:Ryga;
Estonia:estoński:Tallinn;Slovenia:słoweński:Lublana;Romania:rumuński:Bukareszt;Bulgaria:bułgarski:Sofia;Cyprus:cypryjski:Nikozja;Indonesia:indonezyjski:Dżakarta;South Korea:południowokoreański:Seul;Saudi Arabia:saudyjski:Rijad;Tunisia:tunezyjski:Tunis;Madagascar:malgaski:Antananarywa;Cuba:kubański:Hawana`
  .replace(/\n/g, '').split(';').forEach(r => { const [k, n, c] = r.split(':'), x = CTRY.find(o => o.en === k); x.npl = 'narodowości ' + n + 'ej'; x.cpl = c; });
const PCONT = { Europe: 'w Europie', Asia: 'w Azji', Africa: 'w Afryce', 'North America': 'w Ameryce Północnej', 'South America': 'w Ameryce Południowej', Australia: 'w Australii' };

// ─────────────── Czynności ───────────────
// en — forma podstawowa ({my} = zaimek osoby), pl — 1. osoba; g — grupa: home, food, day, fun, sport, out, school, health
// d — pora dnia, w której czynność ma sens (m rano, a po południu, e wieczorem); bez d = zawsze
const ACT = T('en|e|pl|g|d', `
get up|🌅|wstaję|day|m
wake up|⏰|budzę się|day|m
get dressed|👕|ubieram się|day|m
brush {my} teeth|🪥|myję zęby|day|me
comb {my} hair|💇|czeszę włosy|day|m
have a shower|🚿|biorę prysznic|day|me
have a bath|🛁|biorę kąpiel|day|e
have breakfast|🥞|jem śniadanie|day|m
have lunch|🍱|jem obiad|day|a
have dinner|🍽️|jem kolację|day|e
go to school|🏫|chodzę do szkoły|day|m
go home|🏠|wracam do domu|day|a
have lessons|📖|mam lekcje|day|ma
do {my} homework|📝|odrabiam lekcje|day|ae
meet {my} friends|👫|spotykam się ze znajomymi|day|ae
watch TV|📺|oglądam telewizję|day|ae
relax|🛋️|odpoczywam|day|ae
go to bed|🛏️|kładę się spać|day|e
go to bed early|😴|wcześnie kładę się spać|health|e
make {my} bed|🛏️|ścielę łóżko|home|m
tidy {my} room|🧹|sprzątam pokój|home|ae
set the table|🍴|nakrywam do stołu|home
clear the table|🍽️|sprzątam ze stołu|home
do the washing-up|🧽|zmywam naczynia|home
load the dishwasher|🫧|wkładam naczynia do zmywarki|home
unload the dishwasher|🥣|wyjmuję naczynia ze zmywarki|home
do the shopping|🛒|robię zakupy|home
do the ironing|👔|prasuję ubrania|home
iron the clothes|👚|prasuję ubrania|home
do the gardening|🌻|pracuję w ogrodzie|home
dust the furniture|🪑|ścieram kurz z mebli|home
vacuum the carpet|🌀|odkurzam dywan|home
water the plants|🪴|podlewam rośliny|home
wash the car|🚗|myję samochód|home
wash the windows|🪟|myję okna|home
take the rubbish out|🗑️|wynoszę śmieci|home
recycle rubbish|♻️|segreguję śmieci|home
open the curtains|🪟|odsłaniam zasłony|home|m
close the curtains|🌃|zasłaniam zasłony|home|e
turn the radiator on|🔥|włączam kaloryfer|home
turn the radiator off|❄️|wyłączam kaloryfer|home
turn the radiator up|🌡️|podkręcam kaloryfer|home
turn the radiator down|🌡️|przykręcam kaloryfer|home
put the washing in the washing machine|🧺|wkładam pranie do pralki|home
take the washing out of the washing machine|🧺|wyjmuję pranie z pralki|home
put {my} clothes away|👕|odkładam ubrania na miejsce|home
feed the dog|🐕|karmię psa|home
feed the cat|🐈|karmię kota|home
feed the fish|🐠|karmię rybki|home
walk the dog|🦮|wyprowadzam psa|home
look after {my} little sister|👧|opiekuję się młodszą siostrą|home
look after {my} little brother|👦|opiekuję się młodszym bratem|home
help with the cooking|🍲|pomagam w gotowaniu|home
cut up the fruit|🍎|kroję owoce|home
cut up the vegetables|🥕|kroję warzywa|home
wash the fruit|🍇|myję owoce|home
wash the vegetables|🥦|myję warzywa|home
make breakfast|🍳|robię śniadanie|food|m
make lunch|🥪|robię obiad|food|a
make dinner|👩‍🍳|robię kolację|food|e
make a cake|🎂|piekę ciasto|food
bake cupcakes|🧁|piekę babeczki|food
cook|🍳|gotuję|food
have lunch at home|🏠|jem obiad w domu|food|a
have lunch at a pizzeria|🍕|jem obiad w pizzerii|food|a
have lunch in the school canteen|🍱|jem obiad w szkolnej stołówce|food|a
get lunch from a takeaway|🥡|kupuję obiad na wynos|food|a
get lunch from a kebab stall|🌯|kupuję kebab w budce|food|a
eat fast food|🍔|jem fast foody|food
eat cereal|🥣|jem płatki śniadaniowe|food|m
eat sweets|🍬|jem słodycze|food
eat fruit and vegetables|🥗|jem owoce i warzywa|food
eat three meals a day|🍽️|jem trzy posiłki dziennie|health|-
eat {my} five a day|🥗|jem pięć porcji warzyw i owoców dziennie|health|-
drink still water|💧|piję wodę niegazowaną|food
drink sparkling water|🫧|piję wodę gazowaną|food
drink fizzy drinks|🥤|piję napoje gazowane|food
drink a lot of water|💦|piję dużo wody|health
do exercise|💪|ćwiczę|health
get enough sleep|💤|śpię wystarczająco długo|health|-
have a well-balanced diet|🥦|mam zdrową dietę|health|-
limit {my} time online|📵|ograniczam czas w internecie|health|-
spend time outdoors|🌳|spędzam czas na dworze|health
spend time with {my} family|👨‍👩‍👧|spędzam czas z rodziną|health
make time to relax|🛀|znajduję czas na odpoczynek|health
play football|⚽|gram w piłkę nożną|sport
play basketball|🏀|gram w koszykówkę|sport
play volleyball|🏐|gram w siatkówkę|sport
play tennis|🎾|gram w tenisa|sport
play table tennis|🏓|gram w tenisa stołowego|sport
play badminton|🏸|gram w badmintona|sport
play hockey|🏒|gram w hokeja|sport
play baseball|⚾|gram w baseball|sport
do karate|🥋|trenuję karate|sport
do taekwondo|🥋|trenuję taekwondo|sport
go swimming|🏊|chodzę na basen|sport
go cycling|🚴|jeżdżę na rowerze|sport
go jogging|🏃|biegam|sport
go skiing|⛷️|jeżdżę na nartach|sport
go ice-skating|⛸️|jeżdżę na łyżwach|sport
go rollerblading|🛼|jeżdżę na rolkach|sport
go skateboarding|🛹|jeżdżę na deskorolce|sport
go sailing|⛵|pływam żaglówką|sport
go windsurfing|🏄|pływam na windsurfingu|sport
go to football training|⚽|chodzę na treningi piłki nożnej|sport
go to {my} dance class|💃|chodzę na zajęcia taneczne|sport
go to the sports centre|🏋️|chodzę do centrum sportowego|sport
ride a bike|🚲|jeżdżę na rowerze|sport
ride a horse|🐴|jeżdżę konno|sport
sing|🎤|śpiewam|fun
dance|💃|tańczę|fun
draw|✏️|rysuję|fun
paint pictures|🎨|maluję obrazki|fun
read a book|📖|czytam książkę|fun
write stories|✍️|piszę opowiadania|fun
tell jokes|😂|opowiadam dowcipy|fun
whistle|😗|gwiżdżę|fun
read music|🎼|czytam nuty|fun
play chess|♟️|gram w szachy|fun
play the piano|🎹|gram na pianinie|fun
play the guitar|🎸|gram na gitarze|fun
play computer games|🎮|gram w gry komputerowe|fun
listen to music|🎧|słucham muzyki|fun
download music|🎵|ściągam muzykę|fun
chat on {my} phone|📱|rozmawiam przez telefon|fun
surf the internet|🌐|przeglądam internet|fun
post comments|💬|piszę komentarze w internecie|fun
take photos|📸|robię zdjęcia|fun
do crosswords|📝|rozwiązuję krzyżówki|fun
make a poster|🖌️|robię plakat|fun
hang out with {my} friends|👯|spędzam czas ze znajomymi|fun
go out|🚪|wychodzę z domu|fun
go to the cinema|🎬|chodzę do kina|fun|ae
go to the park|🏞️|chodzę do parku|fun
go for a walk|🚶|chodzę na spacer|fun
go window-shopping|🛍️|oglądam wystawy sklepowe|fun
study hard|📚|pilnie się uczę|school
study for {my} exams|📚|uczę się do egzaminów|school
change {my} shoes at school|👟|zmieniam buty w szkole|school|m
cheat in tests|🙈|ściągam na sprawdzianach|school|-
use {my} phone in class|📵|używam telefonu na lekcji|school|-
return {my} library books on time|📚|oddaję książki do biblioteki na czas|school|-
return {my} library books late|📚|oddaję książki do biblioteki po terminie|school|-
drop litter|🚯|śmiecę|out|-
go hiking|🥾|chodzę po górach|out
walk in the woods|🌲|spaceruję po lesie|out
go canoeing on the river|🛶|pływam kajakiem po rzece|out
explore caves|🔦|zwiedzam jaskinie|out|-
make a fire|🔥|rozpalam ognisko|out|e
put on insect repellent|🦟|pryskam się środkiem na komary|out
stay on the path|👣|trzymam się ścieżki|out|-
take a torch|🔦|zabieram latarkę|out|-`);
`ścielę ścielisz ścielą ścielić;nakrywam nakrywasz nakrywają nakrywać;zmywam zmywasz zmywają zmywać;wkładam wkładasz wkładają wkładać;wyjmuję wyjmujesz wyjmują wyjmować;prasuję prasujesz prasują prasować;ścieram ścierasz ścierają ścierać;odkurzam odkurzasz odkurzają odkurzać;
segreguję segregujesz segregują segregować;odsłaniam odsłaniasz odsłaniają odsłaniać;zasłaniam zasłaniasz zasłaniają zasłaniać;włączam włączasz włączają włączać;wyłączam wyłączasz wyłączają wyłączać;podkręcam podkręcasz podkręcają podkręcać;przykręcam przykręcasz przykręcają przykręcać;
odkładam odkładasz odkładają odkładać;kroję kroisz kroją kroić;ograniczam ograniczasz ograniczają ograniczać;znajduję znajdujesz znajdują znajdować;ściągam ściągasz ściągają ściągać;przeglądam przeglądasz przeglądają przeglądać;rozwiązuję rozwiązujesz rozwiązują rozwiązywać;
zmieniam zmieniasz zmieniają zmieniać;śmiecę śmiecisz śmiecą śmiecić;pryskam pryskasz pryskają pryskać;trzymam trzymasz trzymają trzymać;otwieram otwierasz otwierają otwierać;kosztuję kosztujesz kosztują kosztować;rozglądam rozglądasz rozglądają rozglądać;przykładam przykładasz przykładają przykładać`
  .replace(/\n/g, '').split(';').forEach(r => { const [i, y, t, f] = r.trim().split(' '), h = y.slice(0, -2); PV[i] = [i, y, h, h + 'my', h + 'cie', t, f]; });
const act = keys => by(ACT, keys);
const actG = (g, no) => ACT.filter(x => g.split(',').includes(x.g) && !(no || []).includes(x.en));
const inDay = (x, part) => !x.d || (x.d !== '-' && x.d.includes(part));      // part: m / a / e
// kafelek czynności: „tidy … room” zamiast {my}
const actTile = (x, extra) => Object.assign({ e: x.e, en: x.en.replace(/\{my\}/g, '…'), pl: x.pl }, extra);
const plInfTile = x => ({ e: x.e, en: x.en.replace(/\{my\}/g, '…'), pl: inf(x.pl) });

// ─────────────── Zegar ───────────────
const TM = []; [0, 15, 30, 45, 5, 10, 20, 25, 35, 40, 50, 55].forEach(m => range(1, 12).forEach(h => {
  const H = ONES[h], N = ONES[h % 12 + 1], W = { 5: 'five', 10: 'ten', 15: 'quarter', 20: 'twenty', 25: 'twenty-five' };
  const w = !m ? H + " o'clock" : m === 30 ? 'half past ' + H : m < 30 ? W[m] + ' past ' + H : W[60 - m] + ' to ' + N;
  const dig = m ? H + ' ' + (m < 10 ? 'oh ' + ONES[m] : num(m)) : H, al = [dig]; if (m === 15) al.push('a ' + w); if (m === 45) al.push('a ' + w);
  TM.push({ h, m, w, dig, al, e: String.fromCodePoint(0x1F550 + (h + 11) % 12 + (m >= 15 && m < 45 ? 12 : 0)), en: h + ':' + (m < 10 ? '0' : '') + m, pl: '' });
}));
const TQ = TM.filter(t => t.m % 15 === 0);
// godzina pasująca do pory dnia
const TPART = { m: h => h >= 6 && h <= 10, a: h => h === 12 || h <= 4, e: h => h >= 6 && h <= 10 };
const timeOk = (x, t) => !x.d ? true : x.d !== '-' && [...x.d].some(k => TPART[k] && TPART[k](t.h));

// ─────────────── Zwierzęta, ubrania, przedmioty ───────────────
// pl — mianownik; ak — biernik l. poj. (mam psa); x — biernik l. mn. (lubię psy); g — dopełniacz l. mn.; k: pet, farm, wild, sea, mini
const ANI = T('en|p|e|pl|ak|x|g|k', `
dog||🐶|pies|psa|psy|psów|pet
cat||🐱|kot|kota|koty|kotów|pet
rabbit||🐰|królik|królika|króliki|królików|pet
hamster||🐹|chomik|chomika|chomiki|chomików|pet
fish||🐠|rybka|rybkę|ryby|ryb|pet
parrot||🦜|papuga|papugę|papugi|papug|pet
turtle||🐢|żółw|żółwia|żółwie|żółwi|pet
mouse||🐭|mysz|mysz|myszy|myszy|pet
horse||🐴|koń|konia|konie|koni|farm
cow||🐄|krowa|krowę|krowy|krów|farm
sheep||🐑|owca|owcę|owce|owiec|farm
pig||🐷|świnia|świnię|świnie|świń|farm
goat||🐐|koza|kozę|kozy|kóz|farm
chicken||🐔|kurczak|kurczaka|kurczaki|kurczaków|farm
duck||🦆|kaczka|kaczkę|kaczki|kaczek|farm
goose|geese|🪿|gęś|gęś|gęsi|gęsi|farm
lion||🦁|lew|lwa|lwy|lwów|wild
tiger||🐯|tygrys|tygrysa|tygrysy|tygrysów|wild
elephant||🐘|słoń|słonia|słonie|słoni|wild
giraffe||🦒|żyrafa|żyrafę|żyrafy|żyraf|wild
zebra||🦓|zebra|zebrę|zebry|zebr|wild
monkey||🐵|małpa|małpę|małpy|małp|wild
bear||🐻|niedźwiedź|niedźwiedzia|niedźwiedzie|niedźwiedzi|wild
wolf||🐺|wilk|wilka|wilki|wilków|wild
fox||🦊|lis|lisa|lisy|lisów|wild
panda||🐼|panda|pandę|pandy|pand|wild
koala||🐨|koala|koalę|koale|koali|wild
kangaroo||🦘|kangur|kangura|kangury|kangurów|wild
crocodile||🐊|krokodyl|krokodyla|krokodyle|krokodyli|wild
hippo||🦛|hipopotam|hipopotama|hipopotamy|hipopotamów|wild
penguin||🐧|pingwin|pingwina|pingwiny|pingwinów|wild
owl||🦉|sowa|sowę|sowy|sów|wild
snake||🐍|wąż|węża|węże|węży|wild
frog||🐸|żaba|żabę|żaby|żab|mini
spider||🕷️|pająk|pająka|pająki|pająków|mini
butterfly||🦋|motyl|motyla|motyle|motyli|mini
bee||🐝|pszczoła|pszczołę|pszczoły|pszczół|mini
dolphin||🐬|delfin|delfina|delfiny|delfinów|sea
whale||🐋|wieloryb|wieloryba|wieloryby|wielorybów|sea
shark||🦈|rekin|rekina|rekiny|rekinów|sea
octopus||🐙|ośmiornica|ośmiornicę|ośmiornice|ośmiornic|sea`);
ANI.forEach(x => { x.p = x.p || pl(x.en); x.a = a(x.en); });
const aniK = k => ANI.filter(x => k.split(',').includes(x.k));
const PLUR = L => L.map(x => Object.assign({}, x, { te: x.p, tp: x.x }));

// ubrania i dodatki; o: 1 = tylko liczba mnoga (jeans); ak — biernik; c — jaka pogoda: z(imno), g(orąco), d(eszcz), w(ciepło)
const CLO = T('en|e|pl|ak|o|c', `
T-shirt|👕|koszulka|koszulkę||gw
shirt|👔|koszula|koszulę||w
jumper|🧶|sweter|sweter||z
hoodie|🧥|bluza z kapturem|bluzę z kapturem||w
jacket|🧥|kurtka|kurtkę||wd
warm coat|🧥|ciepły płaszcz|ciepły płaszcz||z
raincoat|🧥|płaszcz przeciwdeszczowy|płaszcz przeciwdeszczowy||d
waterproof jacket|🧥|kurtka przeciwdeszczowa|kurtkę przeciwdeszczową||d
dress|👗|sukienka|sukienkę||g
skirt|👗|spódnica|spódnicę||w
scarf|🧣|szalik|szalik||z
woolly hat|🧢|wełniana czapka|wełnianą czapkę||z
sun hat|👒|kapelusz przeciwsłoneczny|kapelusz przeciwsłoneczny||g
cap|🧢|czapka z daszkiem|czapkę z daszkiem||gw
umbrella|☂️|parasol|parasol||d
jeans|👖|dżinsy|dżinsy|1|w
trousers|👖|spodnie|spodnie|1|zw
shorts|🩳|krótkie spodenki|krótkie spodenki|1|g
socks|🧦|skarpetki|skarpetki|1|z
shoes|👞|buty|buty|1|w
trainers|👟|buty sportowe|buty sportowe|1|w
warm boots|🥾|ciepłe buty|ciepłe buty|1|z
wellies|🥾|kalosze|kalosze|1|d
sandals|🩴|sandały|sandały|1|g
gloves|🧤|rękawiczki|rękawiczki|1|z
sunglasses|🕶️|okulary przeciwsłoneczne|okulary przeciwsłoneczne|1|g`);
CLO.forEach(x => { x.p = x.o ? x.en : pl(x.en); x.a = x.o ? x.en : a(x.en); });
const clo = (keys) => by(CLO, keys);

const SUBJ = T('en|e|pl|x|g', `
English|🇬🇧|angielski|angielski|angielskiego
Polish|📖|polski|polski|polskiego
maths|➗|matematyka|matematykę|matematyki
science|🔬|przyroda|przyrodę|przyrody
art|🎨|plastyka|plastykę|plastyki
music|🎵|muzyka|muzykę|muzyki
history|📜|historia|historię|historii
geography|🌍|geografia|geografię|geografii
biology|🧬|biologia|biologię|biologii
chemistry|🧪|chemia|chemię|chemii
physics|🧲|fizyka|fizykę|fizyki
PE|🤸|WF|WF|WF-u
IT|💻|informatyka|informatykę|informatyki`);
// sport i czas wolny jako rzeczownik / -ing: „lubię …”, „nie lubię …”
const HOB = T('en|e|x|g|k', `
football|⚽|piłkę nożną|piłki nożnej|s
basketball|🏀|koszykówkę|koszykówki|s
volleyball|🏐|siatkówkę|siatkówki|s
tennis|🎾|tenis|tenisa|s
hockey|🏒|hokej|hokeja|s
karate|🥋|karate|karate|s
swimming|🏊|pływać|pływać|s
cycling|🚴|jeździć na rowerze|jeździć na rowerze|s
running|🏃|biegać|biegać|s
skiing|⛷️|jeździć na nartach|jeździć na nartach|s
ice-skating|⛸️|jeździć na łyżwach|jeździć na łyżwach|s
skateboarding|🛹|jeździć na deskorolce|jeździć na deskorolce|s
dancing|💃|tańczyć|tańczyć|f
drawing|✏️|rysować|rysować|f
singing|🎤|śpiewać|śpiewać|f
cooking|🍳|gotować|gotować|f
watching TV|📺|oglądać telewizję|oglądać telewizji|f
watching films|🎬|oglądać filmy|oglądać filmów|f
playing computer games|🎮|grać w gry komputerowe|grać w gry komputerowe|f
reading books|📚|czytać książki|czytać książek|f
listening to music|🎧|słuchać muzyki|słuchać muzyki|f
taking photos|📸|robić zdjęcia|robić zdjęć|f
camping|🏕️|biwakować|biwakować|f
fishing|🎣|łowić ryby|łowić ryb|f
music|🎵|muzykę|muzyki|o
books|📚|książki|książek|o
cars|🚗|samochody|samochodów|o
robots|🤖|roboty|robotów|o
flowers|🌸|kwiaty|kwiatów|o
snow|❄️|śnieg|śniegu|o
the beach|🏖️|plażę|plaży|o
the rain|🌧️|deszcz|deszczu|o`);
HOB.forEach(x => { x.pl = x.x; }); SUBJ.forEach(x => {});
const hob = k => HOB.filter(x => k.includes(x.k));

// Przeczenie po polsku: „jem śniadanie” → „nie jem śniadania” (dopełniacz; wyrazy po przyimku bez zmian)
const NGW = {}; `zęby zębów;włosy włosów;prysznic prysznica;kąpiel kąpieli;śniadanie śniadania;obiad obiadu;kolację kolacji;lekcje lekcji;telewizję telewizji;łóżko łóżka;pokój pokoju;naczynia naczyń;zakupy zakupów;ubrania ubrań;kurz kurzu;dywan dywanu;rośliny roślin;samochód samochodu;okna okien;okno okna;zasłony zasłon;kaloryfer kaloryfera;
pranie prania;rybki rybek;owoce owoców;warzywa warzyw;ciasto ciasta;babeczki babeczek;kebab kebabu;fast_foody fast_foodów;płatki płatków;śniadaniowe śniadaniowych;słodycze słodyczy;trzy trzech;posiłki posiłków;pięć pięciu;wodę wody;niegazowaną niegazowanej;gazowaną gazowanej;napoje napojów;gazowane gazowanych;zdrową zdrowej;dietę diety;czas czasu;
obrazki obrazków;książkę książki;książki książek;opowiadania opowiadań;dowcipy dowcipów;nuty nut;muzykę muzyki;internet internetu;komentarze komentarzy;zdjęcia zdjęć;krzyżówki krzyżówek;plakat plakatu;wystawy wystaw;sklepowe sklepowych;buty butów;jaskinie jaskiń;ognisko ogniska;latarkę latarki;latawiec latawca;piknik pikniku;muszelki muszelek;
zamek zamku;ryby ryb;pracę pracy;domową domowej;list listu;obraz obrazu;zwierzęta zwierząt;listy listów;lody lodów;mundurek mundurka;mundur munduru;kask kasku;pieniądze pieniędzy;pociąg pociągu;autobus autobusu;telefon telefonu;chorych chorych;drzewa drzew;filmy filmów;pliki plików;zdjęcie zdjęcia;wiadomości wiadomości`
  .replace(/\n/g, '').split(';').forEach(r => { const [x, g] = r.trim().replace(/_/g, ' ').split(/ (?=\S+$)/); if (/ /.test(x)) { const w = r.trim().split(' '); NGW[w[0].replace('_', ' ')] = w[1].replace('_', ' '); } else NGW[x] = g; });
const PREP = /^(na|w|we|do|z|ze|o|po|przez|za|u|od|dla|przy|pod|nad)$/;
const ngen = ph => { const w = ph.replace('fast foody', 'fast_foody').split(' '); return w.map((x, i) => (i && PREP.test(w[i - 1]) ? x : x === 'fast_foody' ? 'fast foodów' : NGW[x] || x)).join(' '); };
const nie = (ph, ix) => 'nie ' + plv(ngen(ph), ix);
NGW.plakaty = 'plakatów';
`znoszę znosisz znoszą znosić;nakrywam nakrywasz nakrywają nakrywać;prasuję prasujesz prasują prasować;oddaję oddajesz oddają oddawać;polecam polecasz polecają polecać`.split(';').forEach(r => { const [i, y, t, f] = r.split(' '), h = y.slice(0, -2); PV[i] = [i, y, h, h + 'my', h + 'cie', t, f]; });
// „gram w tenisa” + osoba → „Tom gra w tenisa” / „Gram w tenisa” (zaimek pomijamy tylko w 1. i 2. osobie)
const plS = (p, ph) => (NAMES.includes(p) || p.ix === 2 || p.ix === 5 ? p.pl + ' ' + plv(ph, p.ix) : cap(plv(ph, p.ix)));
const plSn = (p, ph) => (NAMES.includes(p) || p.ix === 2 || p.ix === 5 ? p.pl + ' ' + nie(ph, p.ix) : cap(nie(ph, p.ix)));
const plQ = (p, ph) => 'Czy ' + (p.ix > 1 && p.ix !== 3 ? p.plq + ' ' : '') + plv(ph, p.ix);
const YES = (p, aux) => `Yes, ${p.pr} ${aux}.`, NO = (p, aux) => `No, ${p.pr} ${n_t(aux)}.`;

// ─────────────── Grupy tematów ───────────────
const GROUPS = [
  { id: 'me', i: '🙋', t: 'O sobie' }, { id: 'like', i: '❤️', t: 'Lubię, nie lubię' }, { id: 'food', i: '🍎', t: 'Jedzenie' }, { id: 'town', i: '🏙️', t: 'Miasto i zakupy' },
  { id: 'animals', i: '🐾', t: 'Zwierzęta' }, { id: 'outdoor', i: '🌦️', t: 'Pogoda i na dworze' }, { id: 'day', i: '🗓️', t: 'Dzień i czas wolny' }, { id: 'place', i: '📍', t: 'Gdzie?' },
  { id: 'grammar', i: '🧩', t: 'Gramatyka' }, { id: 'num', i: '🔢', t: 'Liczby, daty, godziny' }, { id: 'free', i: '🎲', t: 'Obrazki' }];
const TOPICS = [], add = t => TOPICS.push(t);

// ═══════════════ 🙋 O SOBIE ═══════════════
const FIRST = T('en|e|pr|my', `
Kate|👧|she|her
Mandy|👩|she|her
Tom|👦|he|his
Lucy|👧🏼|she|her
Jack|👦🏼|he|his
Emma|👧🏽|she|her
Ben|👦🏽|he|his
Anna|👩‍🦰|she|her
Sam|🧒|he|his
Max|👦🏻|he|his
Olivia|👱‍♀️|she|her
Alex|🧑|he|his
Nina|👧🏻|she|her
Leo|👦🏾|he|his
Mia|👧🏾|she|her
Oscar|🧒🏽|he|his`);
FIRST.forEach(x => { x.pl = x.en; });
const SURN = 'Gloom Smith Brown Green Black White Stone Wood Fox Hill Long Young Bell Cook Reed Day Taylor Wilson Walker Clark Morris Cooper Baker Kelly'.split(' ').map(s => ({ en: s, pl: 'nazwisko', e: '🪪', sp: s.toUpperCase().split('').join('-') }));
const PETN = T('en|k|e|kp', `
Bonehead|dog|🐶|pies
Spark|cat|🐱|kot
Rex|dog|🐶|pies
Bella|cat|🐱|kotka
Milo|hamster|🐹|chomik
Coco|parrot|🦜|papuga
Shadow|cat|🐱|kot
Lucky|dog|🐶|pies
Daisy|rabbit|🐰|królik
Rocky|dog|🐶|pies
Nemo|fish|🐠|rybka
Kitty|cat|🐱|kotka
Speedy|turtle|🐢|żółw`);
PETN.forEach(x => { x.pl = x.kp + ' ' + x.en; x.te = x.en + ' (' + x.k + ')'; });
const AGE = (x, y) => range(x, y).map(n => ({ n, e: '🎂', en: num(n), pl: String(n), te: String(n), tp: n + ' lat' }));
const AGEK = AGE(7, 15), C1 = by(CTRY, 'Poland,Spain,France,Italy,Germany,the UK,Ireland,Greece,Turkey,Portugal,Australia,the USA,Canada,Ukraine');
const hello = [{ e: '👋', en: 'Hi', pl: 'Cześć' }];

add({ id: 'introduce', t: 'Przedstaw się', en: 'Introduce yourself', i: '👋', g: 'me', lv: '4–6', d: 'Imię, nazwisko, kraj, wiek i zwierzak — oraz rozmowa z literowaniem nazwiska.', old: ['introduce_yourself.html'], sets: [
  { n: 'Przedstaw się', task: 'Jesteś tą osobą. Przedstaw się pełnymi zdaniami.', f: ['My first name is …', 'My surname is …', "I'm from …", '… is my pet …', "I'm … years old."],
    pick: { n: FIRST, s: SURN, c: C1, p: PETN, a: AGEK }, lab: { n: 'imię', s: 'nazwisko', c: 'kraj', p: 'zwierzak', a: 'wiek' },
    lines: p => [{ t: `My first name is ${p.n.en}.`, pl: `Mam na imię ${p.n.en}.`, soft: [p.n.en], alt: [`My name is ${p.n.en}.`, `I'm ${p.n.en}.`] }, { t: `My surname is ${p.s.en}.`, pl: `Nazywam się ${p.s.en}.`, soft: [p.s.en] },
      { t: `I'm from ${p.c.en}.`, pl: `Jestem ${p.c.pln}.` }, { t: `${p.p.en} is my pet ${p.p.k}.`, pl: `${p.p.en} to ${/a$/.test(p.p.kp) ? 'moja' : 'mój'} ${p.p.kp}.`, or: [`I've got a ${p.p.k}. Its name is ${p.p.en}.`], soft: [p.p.en] },
      { t: `I'm ${p.a.en} years old.`, pl: `Mam ${p.a.n} lat.`, alt: [`I'm ${p.a.en}.`] }] },
  { n: 'Rozmowa', task: 'Rozmowa dwóch osób: A pyta, B odpowiada jako wylosowana postać.', f: ["Hello! What's your name?", "My name's …", 'How do you spell your surname?', '… - … - … - …', 'Where are you from?', "I'm from …", 'How old are you?', "I'm …", 'Have you got a pet?', 'Yes, … is my pet …'],
    pick: { n: FIRST, s: SURN, c: C1, p: PETN, a: AGEK }, lab: { n: 'imię', s: 'nazwisko', c: 'kraj', p: 'zwierzak', a: 'wiek' },
    lines: p => [{ w: 'A', t: "Hello! What's your name?", pl: 'Cześć! Jak masz na imię?', alt: ["What's your name?"] }, { w: 'B', t: `My name's ${p.n.en}.`, pl: `Mam na imię ${p.n.en}.`, soft: [p.n.en], alt: [`I'm ${p.n.en}.`] },
      { w: 'A', t: 'How do you spell your surname?', pl: 'Jak literuje się twoje nazwisko?' }, { w: 'B', t: p.s.sp, pl: `Nazwisko: ${p.s.en}`, spell: 1 },
      { w: 'A', t: 'Where are you from?', pl: 'Skąd jesteś?' }, { w: 'B', t: `I'm from ${p.c.en}.`, pl: `Jestem ${p.c.pln}.` },
      { w: 'A', t: 'How old are you?', pl: 'Ile masz lat?' }, { w: 'B', t: `I'm ${p.a.en}.`, pl: `Mam ${p.a.n} lat.`, alt: [`I'm ${p.a.en} years old.`] },
      { w: 'A', t: 'Have you got a pet?', pl: 'Masz jakieś zwierzę?', alt: ['Do you have a pet?'] }, { w: 'B', t: `Yes, ${p.p.en} is my pet ${p.p.k}.`, pl: `Tak, ${p.p.en} to ${/a$/.test(p.p.kp) ? 'moja' : 'mój'} ${p.p.kp}.`, or: [`Yes, I have. I've got a ${p.p.k}.`], soft: [p.p.en] }] }] });

const CITY = { Krakow: 'Kraków', Gdansk: 'Gdańsk', Wroclaw: 'Wrocław', Poznan: 'Poznań', 'New York': 'Nowy Jork', Edinburgh: 'Edynburg', Mumbai: 'Mumbaj', Warsaw: 'Warszawa', London: 'Londyn', 'New Delhi': 'Nowe Delhi' }, cityP = v => CITY[v] || v;
const CC = T('c|v', `Poland|Warsaw,Krakow,Gdansk,Wroclaw,Poznan
the UK|London,Manchester,Liverpool,Edinburgh,Bristol,Birmingham
the USA|New York,Los Angeles,Chicago,Miami,Boston,Seattle
Australia|Sydney,Melbourne,Brisbane,Perth,Adelaide,Canberra
India|Mumbai,New Delhi,Bangalore,Chennai,Jaipur`).flatMap(r => r.v.split(',').map(v => { const c = by(CTRY, r.c)[0]; return { c, en: v, e: c.e, pl: c.pl, te: v + ', ' + c.en, tp: cityP(v) + ', ' + c.pl }; }));
const SPORT = T('en|e|pl', `
football|⚽|piłka nożna
basketball|🏀|koszykówka
tennis|🎾|tenis
swimming|🏊|pływanie
cycling|🚴|jazda na rowerze
volleyball|🏐|siatkówka
baseball|⚾|baseball
ice hockey|🏒|hokej na lodzie
skiing|⛷️|jazda na nartach
surfing|🏄|surfing
skateboarding|🛹|jazda na deskorolce
running|🏃|bieganie
boxing|🥊|boks
karate|🥋|karate
yoga|🧘|joga
golf|⛳|golf
rugby|🏉|rugby
horse riding|🏇|jazda konna
table tennis|🏓|tenis stołowy
badminton|🏸|badminton`);
const aboutLines = (p, me) => { const S = me ? null : p.w, h = me ? '' : S.pr, X = cap(h), c = p.v.c;
  return me ? [{ w: 'A', t: 'Where are you from?', pl: 'Skąd jesteś?' }, { w: 'B', t: `I'm from ${c.en}.`, pl: `Jestem ${c.pln}.` }, { w: 'A', t: 'What nationality are you?', pl: 'Jakiej jesteś narodowości?', alt: ["What's your nationality?"] }, { w: 'B', t: `I'm ${c.nat}.`, pl: `Jestem ${c.npl}.` },
    { w: 'A', t: 'Where do you live?', pl: 'Gdzie mieszkasz?' }, { w: 'B', t: `I live in ${p.v.en}.`, pl: `Mieszkam w mieście ${cityP(p.v.en)}.`, soft: [p.v.en] }, { w: 'A', t: `Do you like ${p.s.en}?`, pl: `Czy lubisz ten sport: ${p.s.pl}?` }, { w: 'B', t: p.y.y ? 'Yes, I do.' : "No, I don't.", pl: p.y.y ? 'Tak.' : 'Nie.' },
    { w: 'A', t: 'What time is it?', pl: 'Która jest godzina?', alt: ["What's the time?"] }, { w: 'B', t: `It's ${p.t.w}.`, pl: `Jest ${p.t.en}.`, alt: p.t.al.map(x => `It's ${x}.`) }]
  : [{ w: 'A', t: `Where is ${h} from?`, pl: `Skąd ${S.pr === 'he' ? 'on' : 'ona'} jest?` }, { w: 'B', t: `${X}'s from ${c.en}.`, pl: `${S.pr === 'he' ? 'On' : 'Ona'} jest ${c.pln}.` }, { w: 'A', t: `What nationality is ${h}?`, pl: `Jakiej ${S.pr === 'he' ? 'on' : 'ona'} jest narodowości?` }, { w: 'B', t: `${X}'s ${c.nat}.`, pl: `${S.pr === 'he' ? 'On' : 'Ona'} jest ${c.npl}.` },
    { w: 'A', t: `Where does ${h} live?`, pl: `Gdzie ${S.pr === 'he' ? 'on' : 'ona'} mieszka?` }, { w: 'B', t: `${X} lives in ${p.v.en}.`, pl: `${S.pr === 'he' ? 'On' : 'Ona'} mieszka w mieście ${cityP(p.v.en)}.`, soft: [p.v.en] }, { w: 'A', t: `Does ${h} like ${p.s.en}?`, pl: `Czy ${S.pr === 'he' ? 'on' : 'ona'} lubi ten sport: ${p.s.pl}?` }, { w: 'B', t: p.y.y ? `Yes, ${h} does.` : `No, ${h} doesn't.`, pl: p.y.y ? 'Tak.' : 'Nie.' },
    { w: 'A', t: 'What time is it?', pl: 'Która jest godzina?', alt: ["What's the time?"] }, { w: 'B', t: `It's ${p.t.w}.`, pl: `Jest ${p.t.en}.`, alt: p.t.al.map(x => `It's ${x}.`) }]; };
add({ id: 'about-me', t: 'O mnie, o nim, o niej', en: 'About me / about him / about her', i: '🪪', g: 'me', lv: '4–6', d: 'Pięć pytań do wylosowanej postaci: skąd jest, narodowość, miasto, sport, godzina.', old: ['about_me_generator.html'], sets: [
  { n: 'O mnie (I)', task: 'Jesteś tą osobą. Odpowiedz na pytania: I’m…, I live in…', f: ['Where are you from?', "I'm from …", 'What nationality are you?', "I'm …", 'Where do you live?', 'I live in …', 'Do you like …?', "Yes, I do. / No, I don't.", 'What time is it?', "It's …"],
    pick: { v: CC, s: SPORT, y: YN, t: TQ }, tiles: p => [{ e: '🙋', en: 'I', pl: 'ja' }, p.v, Object.assign({}, p.s, { e: p.s.e + p.y.e }), p.t], lines: p => aboutLines(p, true) },
  { n: 'O nim / o niej', task: 'Opowiedz o tej osobie: he / she.', f: ['Where is he / she from?', "He's / She's from …", 'What nationality is he / she?', "He's / She's …", 'Where does he / she live?', 'He / She lives in …', 'Does he / she like …?', "Yes, he / she does. / No, he / she doesn't.", 'What time is it?', "It's …"],
    pick: { w: FIRST, v: CC, s: SPORT, y: YN, t: TQ }, tiles: p => [{ e: p.w.e, en: p.w.en + ' (' + p.w.pr + ')', pl: p.w.en }, p.v, Object.assign({}, p.s, { e: p.s.e + p.y.e }), p.t], lines: p => aboutLines(p, false) }] });

const MON = T('en|pl|plx', `January|styczeń|styczniu
February|luty|lutym
March|marzec|marcu
April|kwiecień|kwietniu
May|maj|maju
June|czerwiec|czerwcu
July|lipiec|lipcu
August|sierpień|sierpniu
September|wrzesień|wrześniu
October|październik|październiku
November|listopad|listopadzie
December|grudzień|grudniu`); MON.forEach((m, i) => { m.e = '📅'; m.pln = (i + 1); });
const MGEN = 'stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'.split(' ');
const DAYS31 = range(1, 28).map(n => ({ n, e: '🔢', en: ordW(n), te: n + (/1[123]$/.test(n) ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'), pl: n + '.' }));
const BDW = T('en|e|my|pr|pl', `
He|👦|his|he|On
She|👧|her|she|Ona
Tom|👨|his|he|Tom
Mia|👩|her|she|Mia
My grandma|👵|her|she|Moja babcia
My grandpa|👴|his|he|Mój dziadek`); BDW.forEach(x => { x.mid = /^(He|She|My)/.test(x.en) ? low(x.en) : x.en; });
const lat = n => plN(n, 'rok', 'lata', 'lat');
add({ id: 'birthday', t: 'Wiek i urodziny', en: 'Age and birthdays', i: '🎂', g: 'me', lv: '4–6', d: 'Ile ma lat? Kiedy ma urodziny? Wiek, miesiące i daty.', old: ['birthday.html'], sets: [
  { n: 'Wiek i miesiąc', task: 'Powiedz, ile ta osoba ma lat i w którym miesiącu ma urodziny.', f: ['… is …', 'His / Her birthday is in …'], pick: { w: BDW, a: AGE(5, 90), m: MON },
    ok: p => /grand/.test(p.w.en) ? p.a.n >= 55 : p.a.n < 60, lines: p => [{ t: `${p.w.en === 'He' || p.w.en === 'She' ? p.w.en + "'s" : p.w.en + ' is'} ${p.a.en}.`, pl: `${p.w.pl} ma ${p.a.n} ${lat(p.a.n)}.`, or: [`${cap(p.w.pr)}'s ${p.a.en} years old.`], alt: [`${p.w.en} is ${p.a.en} years old.`], soft: /^(Tom|Mia)$/.test(p.w.en) ? [p.w.en] : [] },
      { t: `${cap(p.w.my)} birthday is in ${p.m.en}.`, pl: `${p.w.pr === 'he' ? 'Jego' : 'Jej'} urodziny są w ${p.m.plx}.` }] },
  { n: 'Pytania', task: 'A pyta, B odpowiada.', f: ['How old is …?', "He's / She's …", 'When is his / her birthday?', 'His / Her birthday is in …'], pick: { w: BDW, a: AGE(5, 90), m: MON }, ok: p => /grand/.test(p.w.en) ? p.a.n >= 55 : p.a.n < 60,
    lines: p => [{ w: 'A', t: `How old is ${p.w.mid.replace(/^my/, 'your')}?`, pl: `Ile lat ma ${low(p.w.pl).replace(/^mój/, 'twój').replace(/^moja/, 'twoja').replace(/^tom/, 'Tom').replace(/^mia$/, 'Mia')}?`, soft: /^(Tom|Mia)$/.test(p.w.en) ? [p.w.en] : [] }, { w: 'B', t: `${cap(p.w.pr)}'s ${p.a.en}.`, pl: `Ma ${p.a.n} ${lat(p.a.n)}.`, alt: [`${cap(p.w.pr)}'s ${p.a.en} years old.`] },
      { w: 'A', t: `When is ${p.w.my} birthday?`, pl: `Kiedy ma urodziny?` }, { w: 'B', t: `${cap(p.w.my)} birthday is in ${p.m.en}.`, pl: `${p.w.pr === 'he' ? 'Jego' : 'Jej'} urodziny są w ${p.m.plx}.`, alt: [`It's in ${p.m.en}.`] }] },
  { n: 'Dokładna data', task: 'Powiedz datę urodzin. Zapis: 21st May, czytamy: the twenty-first of May.', f: ['When is your birthday?', 'My birthday is on the … of …'], pick: { d: DAYS31, m: MON }, tiles: p => [{ e: '🎂', en: p.d.te + ' ' + p.m.en, pl: p.d.n + ' ' + MGEN[p.m.pln - 1] }],
    lines: p => [{ w: 'A', t: 'When is your birthday?', pl: 'Kiedy masz urodziny?' }, { w: 'B', t: `My birthday is on the ${p.d.en} of ${p.m.en}.`, pl: `Mam urodziny ${p.d.n} ${MGEN[p.m.pln - 1]}.`, alt: [`It's on the ${p.d.en} of ${p.m.en}.`, `My birthday is on ${p.m.en} the ${p.d.en}.`, `My birthday is on ${p.d.en} ${p.m.en}.`, `My birthday is ${p.m.en} ${p.d.en}.`] }], tip: 'on + dokładna data, ale: in + sam miesiąc' }] });

// Skąd jesteś?
const FAM = T('en|e|n|pr|pl', `
your mum|👩|3|she|twoja mama
your dad|👨|3|he|twój tata
your sister|👧|3|she|twoja siostra
your brother|👦|3|he|twój brat
your grandma|👵|3|she|twoja babcia
your grandpa|👴|3|he|twój dziadek
your parents|👫|2|they|twoi rodzice
your grandparents|👵👴|2|they|twoi dziadkowie`);
const CONT = T('en|e|pl', `Europe|🌍|Europa
Asia|🌏|Azja
Africa|🌍|Afryka
North America|🌎|Ameryka Północna
South America|🌎|Ameryka Południowa`);
const P5 = [HE, SHE, YOU, WE, THEY], zK = c => c.pln;
const WHERE = T('en|e|pl', `
at home|🏠|w domu
at school|🏫|w szkole
at a summer camp|🏕️|na obozie
on holiday|🧳|na wakacjach
in the park|🌳|w parku
in the garden|🪴|w ogrodzie
in a café|☕|w kawiarni
at the swimming pool|🏊|na basenie
at the cinema|🎬|w kinie
on the beach|🏖️|na plaży`);
const beP = p => ({ 1: 'jestem', 2: '', 3: 'jest' }[p.n] || ['jestem', 'jesteś', 'jest', 'jesteśmy', 'jesteście', 'są'][p.ix]);
add({ id: 'where-from', t: 'Skąd jesteś?', en: 'Where are you from?', i: '🌍', g: 'me', lv: '4–6', d: 'Kraje, narodowości, kontynenty i stolice. Rozmowa o sobie i o rodzinie.', old: ['countries_nationalities.html', 'where-are-you-from.html'], sets: [
  { n: 'Ja', task: 'Odpowiedz: skąd jesteś i jakiej jesteś narodowości?', f: ['Where are you from?', "I'm from …", "What's your nationality?", "I'm …"], pick: { c: CTRY },
    lines: p => [{ w: 'A', t: 'Where are you from?', pl: 'Skąd jesteś?' }, { w: 'B', t: `I'm from ${p.c.en}.`, pl: `Jestem ${zK(p.c)}.` }, { w: 'A', t: "What's your nationality?", pl: 'Jakiej jesteś narodowości?', alt: ['What nationality are you?'] }, { w: 'B', t: `I'm ${p.c.nat}.`, pl: `Jestem ${p.c.npl}.` }] },
  { n: 'On, ona, my, oni', task: 'Zapytaj o tę osobę i odpowiedz.', f: ['Where is he / are they from?', "He's / They're from …", "What's his / their nationality?", "He's / They're …"], pick: { w: P5, c: CTRY },
    lines: p => { const W = p.w, y = W === YOU ? I : W; return [{ w: 'A', t: `Where ${be(W)} ${W.mid} from?`, pl: `Skąd ${W.plq} ${beP(W)}?` }, { w: 'B', t: `${Im(y)} from ${p.c.en}.`, pl: `${cap(beP(y))} ${zK(p.c)}.` }, { w: 'A', t: `What's ${W.my} nationality?`, pl: `Jaka jest ${{ he: 'jego', she: 'jej', you: 'twoja', we: 'nasza', they: 'ich' }[W.mid]} narodowość?` }, { w: 'B', t: `${Im(y)} ${p.c.nat}.`, pl: `${cap(beP(y))} ${p.c.npl}.` }]; } },
  { n: 'Czy … jest z …?', task: 'Pytanie i krótka odpowiedź. Przy ❌ popraw: skąd naprawdę?', f: ['Is … from …?', "Yes, he / she is. / No, he / she isn't. He's / She's from …"], pick: { w: FAM, g: C1, c: C1 }, tiles: p => [p.w, Object.assign({}, p.g, { lab: 'pytanie', tp: p.g.pl }), Object.assign({}, p.c, { lab: 'naprawdę' })],
    ok: p => p.g === p.c || p.g.en.charCodeAt(0) % 3 !== p.c.en.charCodeAt(1) % 3, lines: p => { const three = p.w.n === '3', B = three ? 'Is' : 'Are', yes = p.g === p.c, X = cap(p.w.pr); return [{ w: 'A', t: `${B} ${p.w.en} from ${p.g.en}?`, pl: `Czy ${p.w.pl} ${three ? 'jest' : 'są'} ${zK(p.g)}?` },
      { w: 'B', t: yes ? `Yes, ${p.w.pr} ${three ? 'is' : 'are'}.` : `No, ${p.w.pr} ${three ? "isn't" : "aren't"}. ${X}${three ? "'s" : "'re"} from ${p.c.en}.`, pl: yes ? 'Tak.' : `Nie. ${three ? 'Jest' : 'Są'} ${zK(p.c)}.` }]; } },
  { n: 'Kontynenty', task: 'Czy ten kraj leży na tym kontynencie?', f: ['Is … in …?', "Yes, it is. / No, it isn't. It's in …"], pick: { c: CTRY.filter(c => c.cont !== 'Australia' && !/Turkey|Cyprus/.test(c.en)), k: CONT }, lines: p => { const ye = p.c.cont === p.k.en; return [{ w: 'A', t: `Is ${p.c.en} in ${p.k.en}?`, pl: `Czy ten kraj (${p.c.pl}) leży ${PCONT[p.k.en]}?` }, { w: 'B', t: ye ? 'Yes, it is.' : `No, it isn't. It's in ${p.c.cont}.`, pl: ye ? 'Tak.' : `Nie. Leży ${PCONT[p.c.cont]}.` }]; } },
  { n: 'Stolice', task: 'Zapytaj o stolicę i odpowiedz.', f: ["What's the capital of …?", 'The capital of … is …'], pick: { c: CTRY }, tiles: p => [p.c, { e: '🏛️', en: p.c.city, pl: p.c.cpl }], lines: p => [{ w: 'A', t: `What's the capital of ${p.c.en}?`, pl: `Jaka jest stolica tego kraju (${p.c.pl})?` }, { w: 'B', t: `The capital of ${p.c.en} is ${p.c.city}.`, pl: `Stolica to ${p.c.cpl}.`, alt: [`It's ${p.c.city}.`], soft: [p.c.city] }] },
  { n: 'Gdzie są?', task: 'Gdzie jest ta osoba? Uważaj na at / in / on.', f: ['Where is he / are they?', "He's / They're at / in / on …"], pick: { w: P5, m: WHERE }, tiles: p => [p.w, Object.assign({}, p.m, { te: p.m.en.replace(/^(at|in|on) (the |a )?/, '… ') })], lines: p => { const y = p.w === YOU ? I : p.w; return [{ w: 'A', t: `Where ${be(p.w)} ${p.w.mid}?`, pl: `Gdzie ${p.w.plq} ${beP(p.w)}?` }, { w: 'B', t: `${Im(y)} ${p.m.en}.`, pl: `${cap(beP(y))} ${p.m.pl}.` }]; } }] });

// 🛂 Paszport — wywiad z wylosowaną postacią
const MRAND = CTRY, HEI = range(130, 180).map(n => ({ n, e: '📏', en: n + ' cm', pl: n + ' cm' })), VIS = CTRY.filter(c => !/Poland/.test(c.en));
const ACT1 = by(ACT, 'go for a walk,go to the park,watch TV,draw,listen to music,play volleyball,go swimming,surf the internet,play football,play computer games,play chess,dance,go to the cinema,read a book,play the piano,play the guitar,ride a bike,meet {my} friends,cook,relax');
const DREAM = T('en|e|pl', `
be a writer|✍️|być pisarzem / pisarką
be a lawyer|⚖️|pracować w kancelarii prawnej
be a musician|🎸|grać zawodowo muzykę
be a doctor|🩺|leczyć ludzi
be a scientist|🔬|zajmować się nauką
be an artist|🎨|tworzyć sztukę
be an actor|🎭|grać w filmach
be famous|🌟|być sławną osobą
be a successful YouTuber|📹|mieć popularny kanał na YouTubie
travel around the world|🌍|podróżować po świecie
visit a lot of countries|🧳|odwiedzić dużo krajów
go to Hollywood|🎬|pojechać do Hollywood
go to Tokyo|🗼|pojechać do Tokio
visit the UK|🇬🇧|odwiedzić Wielką Brytanię
visit the USA|🇺🇸|odwiedzić USA
write a book|📖|napisać książkę
act in a film|🎥|zagrać w filmie`); DREAM[0].pl = 'pisać książki zawodowo';
const HSP = by(SPORT, 'football,basketball,tennis,swimming,cycling,volleyball,skiing,surfing,skateboarding,karate,table tennis,badminton').map(s => Object.assign({}, s, { v: /^(football|basketball|tennis|volleyball|table tennis|badminton)$/.test(s.en) ? 'played ' + s.en : s.en === 'karate' ? 'done karate' : null, was: s.en }));
const TEA = T('en', `Mr Smith
Mrs Brown
Miss Taylor
Ms Walker
Mr Cooper
Mrs Bell
Mr Clark
Miss Hill`); TEA.forEach(x => { x.e = '🧑‍🏫'; x.pl = x.en; });
const GRD = T('en|pl|n', `A|celująca|6
B|bardzo dobra|5
C|dobra|4
D|dostateczna|3
E|dopuszczająca|2
F|niedostateczna|1`); GRD.forEach(x => { x.e = '💯'; x.tp = 'ocena ' + x.pl; });
const HANG = T('en|e|pl', `the arcade|🕹️|salon gier
the beach|🏖️|plaża
the shopping centre|🛍️|centrum handlowe
the café|☕|kawiarnia
the lake|🏞️|jezioro
the park|🌳|park
the cinema|🎬|kino
the countryside|🌾|wieś
the swimming pool|🏊|basen
the library|📚|biblioteka`);
// „What's your favourite …?” — [co, zaimek pytający, polska nazwa, przykłady]
const FAV = [['hangout', "What's", 'miejsce spotkań', HANG.map(x => [x.en, x.e, x.pl])],
  ['singer or band', "Who's", 'piosenkarz lub zespół', 'The Beatles,Elvis Presley,Michael Jackson,Elton John,Madonna,Queen,Ed Sheeran,Taylor Swift,Coldplay,Adele'.split(',').map(x => [x, '🎤', x])],
  ['actor', "Who's", 'aktor lub aktorka', 'Emma Watson,Tom Hanks,Daniel Radcliffe,Emma Stone,Morgan Freeman,Audrey Hepburn'.split(',').map(x => [x, '🎭', x])],
  ['film', "What's", 'film', 'Avatar,Titanic,The Lion King,Frozen,Beauty and the Beast,Minions,Black Panther'.split(',').map(x => [x, '🎬', x])],
  ['website', "What's", 'strona internetowa', 'YouTube,Wikipedia,Spotify,Netflix'.split(',').map(x => [x, '🌐', x])],
  ['computer game', "What's", 'gra komputerowa', 'Minecraft,Age of Empires,FIFA,The Sims'.split(',').map(x => [x, '🖥️', x])],
  ['mobile game', "What's", 'gra na telefon', 'Subway Surfers,Fruit Ninja,Angry Birds,Brawl Stars,Roblox'.split(',').map(x => [x, '📱', x])],
  ['superhero', "Who's", 'superbohater lub superbohaterka', 'Batman,Superman,Supergirl,Iron Man,Captain America,Catwoman,Thor,Aquaman'.split(',').map(x => [x, '🦸', x])],
  ['animal', "What's", 'zwierzę', ANI.map(x => ['the ' + x.en, x.e, x.pl])],
  ['food', "What's", 'jedzenie', FALL.filter(f => !/^(water|sugar|butter)$/.test(f.en)).map(f => [f.p, f.e, f.x])],
  ['subject', "What's", 'przedmiot w szkole', SUBJ.map(x => [x.en, x.e, x.pl])],
  ['colour', "What's", 'kolor', [['red', '🔴', 'czerwony'], ['blue', '🔵', 'niebieski'], ['green', '🟢', 'zielony'], ['yellow', '🟡', 'żółty'], ['purple', '🟣', 'fioletowy'], ['orange', '🟠', 'pomarańczowy'], ['black', '⚫', 'czarny'], ['brown', '🟤', 'brązowy'], ['pink', '🩷', 'różowy']]]];
const FAVL = FAV.flatMap(([k, w, kp, L]) => L.map(([en, e, plx]) => ({ k, w, kp, en, e, pl: plx, name: /singer|actor|film|website|game|superhero/.test(k) })));
const OUT1 = T('en|e|pl', `blue jumper|🧶|niebieski sweter
white T-shirt|👕|biała koszulka
red hoodie|🧥|czerwona bluza z kapturem
green shirt|👔|zielona koszula
purple jacket|🧥|fioletowa kurtka
yellow dress|👗|żółta sukienka`), OUT2 = T('en|e|pl', `grey cap|🧢|szara czapka z daszkiem
striped scarf|🧣|szalik w paski
warm hat|🧢|ciepła czapka
black belt|🥋|czarny pasek`), OUT3 = T('en|e|pl', `black trousers|👖|czarne spodnie
blue jeans|👖|niebieskie dżinsy
white trainers|👟|białe buty sportowe
black boots|🥾|czarne wysokie buty
green shoes|👞|zielone buty
orange socks|🧦|pomarańczowe skarpetki
denim shorts|🩳|dżinsowe spodenki`);
OUT2[3].e = '➰';
const PHON = ['501 220 384', '602 715 940', '793 448 126', '555 019 273', '660 832 517', '518 904 336', '722 631 085', '534 277 169'].map(x => ({ e: '📱', en: x, pl: 'numer telefonu' }));
const WET = [{ k: 0, e: '☀️', en: "it's sunny", pl: 'jest słonecznie', q: "What do you do when it's sunny?", a: "When it's sunny, I ", qp: 'Co robisz, kiedy świeci słońce?', ap: 'Kiedy świeci słońce, ' }, { k: 0, e: '🌧️', en: 'it rains', pl: 'pada deszcz', q: 'What do you do when it rains?', a: 'When it rains, I ', qp: 'Co robisz, kiedy pada deszcz?', ap: 'Kiedy pada deszcz, ' },
  { k: 0, e: '🏖️', en: 'on holiday', pl: 'na wakacjach', q: 'What do you do on holiday?', a: 'On holiday, I ', qp: 'Co robisz na wakacjach?', ap: 'Na wakacjach ' }, { k: 0, e: '🏫', en: 'after school', pl: 'po szkole', q: 'What do you do after school?', a: 'After school, I ', qp: 'Co robisz po szkole?', ap: 'Po szkole ' }, { k: 1, e: '❄️', en: 'if it snows tomorrow', pl: 'jeśli jutro spadnie śnieg', q: 'What will you do if it snows tomorrow?', a: "If it snows tomorrow, I'll ", qp: 'Co zrobisz, jeśli jutro spadnie śnieg?', ap: 'Jeśli jutro spadnie śnieg, będę ' }];
add({ id: 'passport', t: 'Paszport — wywiad', en: 'Passport interview', i: '🛂', g: 'me', lv: '7–8', d: 'Wywiad z wylosowaną postacią: dane z paszportu, podróże, szkoła, ulubione rzeczy, plany i marzenia.', old: ['citylife_speaking.html'], sets: [
  { n: 'Paszport', task: 'Jesteś tą osobą. Odpowiedz na pytania.', f: ["What's your name?", 'My name is …', "What's your surname?", 'My surname is …', "What's your nationality?", "I'm …", 'How old are you?', "I'm … years old.", 'When is your birthday?', 'My birthday is on the … of …', 'Where were you born?', 'I was born in …', 'How tall are you?', "I'm … cm tall."],
    pick: { n: FIRST, s: SURN, c: CTRY, a: AGE(9, 15), d: DAYS31, m: MON, h: HEI }, ok: p => p.h.n >= 125 + (p.a.n - 9) * 4 && p.h.n <= 145 + (p.a.n - 9) * 6,
    tiles: p => [Object.assign({}, p.n, { en: p.n.en + ' ' + p.s.en, pl: 'imię i nazwisko' }), Object.assign({}, p.c, { te: p.c.en + ', ' + p.c.city, tp: p.c.pl + ', ' + p.c.cpl }), { e: '🎂', en: p.d.te + ' ' + p.m.en, pl: p.d.n + ' ' + MGEN[p.m.pln - 1] }, p.a, p.h],
    lines: p => [{ w: 'A', t: "What's your name?", pl: 'Jak masz na imię?' }, { w: 'B', t: `My name is ${p.n.en}.`, pl: `Mam na imię ${p.n.en}.`, soft: [p.n.en], alt: [`I'm ${p.n.en}.`] }, { w: 'A', t: "What's your surname?", pl: 'Jak masz na nazwisko?' }, { w: 'B', t: `My surname is ${p.s.en}.`, pl: `Nazywam się ${p.s.en}.`, soft: [p.s.en] },
      { w: 'A', t: "What's your nationality?", pl: 'Jakiej jesteś narodowości?', alt: ['What nationality are you?'] }, { w: 'B', t: `I'm ${p.c.nat}.`, pl: `Jestem ${p.c.npl}.`, or: [`I'm from ${p.c.en}.`] }, { w: 'A', t: 'How old are you?', pl: 'Ile masz lat?' }, { w: 'B', t: `I'm ${p.a.en} years old.`, pl: `Mam ${p.a.n} lat.`, alt: [`I'm ${p.a.en}.`] },
      { w: 'A', t: 'When is your birthday?', pl: 'Kiedy masz urodziny?' }, { w: 'B', t: `My birthday is on the ${p.d.en} of ${p.m.en}.`, pl: `Mam urodziny ${p.d.n} ${MGEN[p.m.pln - 1]}.`, alt: [`My birthday is on ${p.m.en} the ${p.d.en}.`, `It's on the ${p.d.en} of ${p.m.en}.`] }, { w: 'A', t: 'Where were you born?', pl: 'Gdzie jest twoje miejsce urodzenia?' }, { w: 'B', t: `I was born in ${p.c.city}.`, pl: `Moje miejsce urodzenia to ${p.c.cpl}.`, soft: [p.c.city] },
      { w: 'A', t: 'How tall are you?', pl: 'Ile masz wzrostu?' }, { w: 'B', t: `I'm ${p.h.n} cm tall.`, pl: `Mam ${p.h.n} cm wzrostu.` }] },
  { n: 'Podróże', task: 'Mów w imieniu tej osoby: które kraje zna z podróży, a którego nie?', f: ['Which countries have you visited?', "I've visited …, … and …", 'Have you ever been to …?', 'Yes, I have.', 'Have you ever been to …?', "No, I haven't. I've never been there."], pick: { a: VIS, b: VIS, c: VIS, d: VIS }, ok: p => new Set([p.a, p.b, p.c, p.d]).size === 4,
    tiles: p => [Object.assign({}, p.a, { lab: '✅ tak' }), Object.assign({}, p.b, { lab: '✅ tak' }), Object.assign({}, p.c, { lab: '✅ tak' }), Object.assign({}, p.d, { lab: '❌ nie' })],
    lines: p => [{ w: 'A', t: 'Which countries have you visited?', pl: 'Jakie kraje już znasz z podróży?' }, { w: 'B', t: `I've visited ${p.a.en}, ${p.b.en} and ${p.c.en}.`, pl: `Odwiedzone kraje: ${p.a.pl}, ${p.b.pl} i ${p.c.pl}.` }, { w: 'A', t: `Have you ever been to ${p.a.en}?`, pl: `Czy znasz ten kraj z podróży: ${p.a.pl}?` }, { w: 'B', t: 'Yes, I have.', pl: 'Tak.' },
      { w: 'A', t: `Have you ever been to ${p.d.en}?`, pl: `Czy znasz ten kraj z podróży: ${p.d.pl}?` }, { w: 'B', t: "No, I haven't. I've never been there.", pl: 'Nie, nigdy.', alt: ["No, I haven't."] }] },
  { n: 'Hobby i marzenia', task: 'Opowiedz o hobby i marzeniach tej osoby (mów: I…).', f: ["What's your hobby?", 'My hobby is …', 'How long have you … ?', 'For … years.', "What's your dream?", 'My dream is to …', 'What do you want to do in the future?', 'In the future, I want to …'], pick: { s: HSP, y: range(2, 9).map(n => ({ n, e: '⏳', en: num(n) + ' years', pl: n + ' ' + lat(n) })), d: DREAM, f: DREAM }, ok: p => p.d !== p.f,
    tiles: p => [p.s, p.y, Object.assign({}, p.d, { te: 'dream: ' + p.d.en, lab: 'marzenie' }), Object.assign({}, p.f, { te: 'future: ' + p.f.en, lab: 'przyszłość' })],
    lines: p => [{ w: 'A', t: "What's your hobby?", pl: 'Jakie masz hobby?' }, { w: 'B', t: `My hobby is ${p.s.en}.`, pl: `Moje hobby to ${p.s.pl}.`, or: [`I'm into ${p.s.en}.`] }, { w: 'A', t: p.s.v ? `How long have you ${p.s.v}?` : `How long have you been into ${p.s.en}?`, pl: `Jak długo trwa to hobby (${p.s.pl})?` }, { w: 'B', t: `For ${num(p.y.n)} years.`, pl: `Od ${p.y.n} lat.` },
      { w: 'A', t: "What's your dream?", pl: 'Jakie jest twoje marzenie?' }, { w: 'B', t: `My dream is to ${p.d.en}.`, pl: `Moje marzenie: ${p.d.pl}.` }, { w: 'A', t: 'What do you want to do in the future?', pl: 'Co chcesz robić w przyszłości?' }, { w: 'B', t: `In the future, I want to ${p.f.en}.`, pl: `W przyszłości chcę ${p.f.pl}.`, alt: [`I want to ${p.f.en}.`] }] },
  { n: 'Szkoła', task: 'Odpowiedz o szkole tej osoby.', f: ["Who's your form teacher?", 'My form teacher is …', "What's your best subject?", 'My best subject is …', 'What are you bad at?', "I'm bad at …", 'What grade did you get in …?', 'I got … in …'], pick: { t: TEA, a: SUBJ, b: SUBJ, g: GRD }, ok: p => p.a !== p.b && p.g.n >= 4,
    tiles: p => [Object.assign({}, p.t, { lab: 'wychowawca / wychowawczyni' }), Object.assign({}, p.a, { lab: '👍 najlepiej' }), Object.assign({}, p.b, { lab: '👎 najgorzej' }), Object.assign({}, p.g, { te: p.g.en + ' — ' + p.a.en })],
    lines: p => [{ w: 'A', t: "Who's your form teacher?", pl: 'Kto uczy twoją klasę jako wychowawca lub wychowawczyni?' }, { w: 'B', t: `My form teacher is ${p.t.en}.`, pl: `To ${p.t.en}.`, soft: [p.t.en] }, { w: 'A', t: "What's your best subject?", pl: 'Z którego przedmiotu masz najlepsze wyniki?' }, { w: 'B', t: `My best subject is ${p.a.en}.`, pl: `Mój najlepszy przedmiot to ${p.a.pl}.`, or: [`I'm good at ${p.a.en}.`] },
      { w: 'A', t: 'What are you bad at?', pl: 'Co idzie ci słabo?' }, { w: 'B', t: `I'm bad at ${p.b.en}.`, pl: `Słabo idzie mi ${p.b.pl}.` }, { w: 'A', t: `What grade did you get in ${p.a.en}?`, pl: `Jaką masz ocenę? (${p.a.pl})` }, { w: 'B', t: `I got ${an(p.g.en)} ${p.g.en} in ${p.a.en}.`.replace(' a A ', ' an A ').replace(/ a (F) /, ' an $1 '), pl: `Moja ocena: ${p.g.pl}.` }] },
  { n: 'Ulubione', task: 'Zapytaj, co ta osoba lubi najbardziej, i odpowiedz.', f: ["What's / Who's your favourite …?", 'My favourite … is …'], pick: { x: FAVL }, tiles: p => [{ e: '⭐', en: 'favourite ' + p.x.k, pl: 'ulubione: ' + p.x.kp }, p.x],
    lines: p => [{ w: 'A', t: `${p.x.w} your favourite ${p.x.k}?`, pl: `Ulubione — ${p.x.kp}?` }, { w: 'B', t: `My favourite ${p.x.k} is ${p.x.en}.`, pl: `Moje ulubione: ${p.x.pl}.`, soft: p.x.name ? [p.x.en] : [] }] },
  { n: 'Co robisz, kiedy…?', task: 'Co robi ta osoba? Uważaj: If it snows, I’ll…', f: ['What do you do when …?', 'When …, I …'], pick: { w: WET, a: ACT1 }, tiles: p => [p.w, actTile(p.a)], ok: p => !(p.w.k || /rain/.test(p.w.en)) || !/walk|park|bike|football/.test(p.a.en) || (p.w.k && /walk|park/.test(p.a.en)),
    lines: p => [{ w: 'A', t: p.w.q, pl: p.w.qp }, { w: 'B', t: p.w.a + base(I, p.a.en) + '.', pl: p.w.ap + (p.w.k ? inf(p.a.pl) : p.a.pl) + '.' }] },
  { n: 'Ubrania', task: 'Powiedz, co ta osoba ma na sobie i co zwykle nosi.', f: ['What are you wearing?', "I'm wearing a …, a … and …", 'What do you usually wear?', 'I usually wear a … and …'], pick: { a: OUT1, b: OUT2, c: OUT3 }, lines: p => [{ w: 'A', t: 'What are you wearing?', pl: 'Co masz na sobie?' }, { w: 'B', t: `I'm wearing ${a(p.a.en)}, ${a(p.b.en)} and ${p.c.en}.`, pl: `Mam na sobie: ${p.a.pl}, ${p.b.pl} i ${p.c.pl}.` }, { w: 'A', t: 'What do you usually wear?', pl: 'Co zwykle nosisz?' }, { w: 'B', t: `I usually wear ${a(p.a.en)} and ${p.c.en}.`, pl: `Zwykle noszę: ${p.a.pl} i ${p.c.pl}.` }] },
  { n: 'Telefon i e-mail', task: 'Podaj numer telefonu (cyfra po cyfrze) i adres e-mail. @ = at, kropka = dot.', f: ["What's your phone number?", 'My phone number is …', "What's your email address?", 'My email address is …'], pick: { t: PHON, n: FIRST, s: SURN }, tiles: p => [p.t, { e: '📧', en: low(p.n.en) + '.' + low(p.s.en) + '@example.com', pl: 'e-mail' }],
    lines: p => [{ w: 'A', t: "What's your phone number?", pl: 'Jaki masz numer telefonu?' }, { w: 'B', t: `My phone number is ${p.t.en}.`, pl: `Mój numer telefonu to ${p.t.en}.`, digits: 1 }, { w: 'A', t: "What's your email address?", pl: 'Jaki masz adres e-mail?' }, { w: 'B', t: `My email address is ${low(p.n.en)}.${low(p.s.en)}@example.com.`, pl: `Mój adres e-mail to ${low(p.n.en)}.${low(p.s.en)}@example.com.`, soft: [p.n.en, p.s.en] }] }] });

// ═══════════════ ❤️ LUBIĘ, NIE LUBIĘ ═══════════════
const likeQA = (word, x, g, y) => [{ w: 'A', t: `Do you like ${word}?`, pl: `Czy lubisz ${x}?` }, y ? { w: 'B', t: `Yes, I do. I like ${word}.`, pl: `Tak. Lubię ${x}.`, alt: ['Yes, I do.', `Yes, I like ${word}.`] } : { w: 'B', t: `No, I don't. I don't like ${word}.`, pl: `Nie. Nie lubię ${g}.`, alt: ["No, I don't.", `No, I don't like ${word}.`] }];
const F20 = fd('soup,salad,pizza,cabbage,chips,meatballs,pasta,chicken,bananas,sausages,sandwiches,cereal,yoghurt,apples,eggs,watermelons,strawberries,red peppers,pears,potatoes');
const FLIKE = FALL.filter(f => !/^(water|sugar|butter|beans)$/.test(f.en));
const MEAL = T('en|e|pl|na', `
breakfast|🌅|śniadanie|na śniadanie
lunch|☀️|obiad|na obiad
dinner|🌙|kolacja|na kolację
a snack|🍪|przekąska|na przekąskę`);
const MFIT = { breakfast: 'bananas,sandwiches,cereal,yoghurt,apples,eggs,sausages,strawberries,toast,bread,cheese,ham,pancakes', lunch: 'soup,salad,pizza,chips,meatballs,pasta,chicken,potatoes,fish,rice,sausages', dinner: 'soup,salad,sandwiches,pizza,eggs,sausages,toast,fish,pancakes', 'a snack': 'bananas,yoghurt,apples,strawberries,pears,grapes,nuts,biscuits,popcorn,oranges,carrots' };
const MF = uniq(Object.values(MFIT).join(',').split(',')), MFOOD = fd(MF.join(','));
const lt = (n, L) => ({ n, task: 'A pyta, B odpowiada zgodnie ze znakiem ✅ / ❌.', f: ['Do you like …?', "Yes, I do. I like … / No, I don't. I don't like …"], pick: { x: L, y: YN }, lines: p => likeQA(p.x.te || p.x.en, p.x.x || p.x.pl, p.x.g, p.y.y) });
add({ id: 'do-you-like', t: 'Do you like…?', en: 'Do you like…?', i: '😋', g: 'like', lv: '1–3', d: 'Pytania o jedzenie, zwierzęta, sport, szkołę i czas wolny. Odpowiedzi: Yes, I do. / No, I don’t.', old: ['speaking_studio.html', 'do-you-like-food.html'], sets: [
  lt('Jedzenie', FX(F20)), lt('Więcej jedzenia', FX(FLIKE)), lt('Zwierzęta', PLUR(ANI.filter(x => !/goose|octopus|wolf|bee/.test(x.en)))), lt('Sport', hob('s')), lt('Szkoła', SUBJ), lt('Czas wolny', hob('f')), lt('Różne rzeczy', hob('o')),
  { n: 'Lubię / nie lubię', task: 'Powiedz, co czujesz: 😊 lubię, 😐 nie lubię, 😍 uwielbiam.', f: "I like … / I don't like … / I love …", pick: { f: FEEL.slice(0, 3), x: FX(FLIKE) }, lines: p => { const w = p.x.p; return p.f.k === 'no' ? { t: `I don't like ${w}.`, pl: `Nie lubię ${p.x.g}.` } : { t: `I ${p.f.k} ${w}.`, pl: `${p.f.k === 'love' ? 'Uwielbiam' : 'Lubię'} ${p.x.x}.`, alt: p.f.k === 'like' ? [`I like ${w} very much.`, `I really like ${w}.`] : [] }; } },
  { n: 'Co jesz na …?', task: 'A pyta o posiłek, B odpowiada pełnym zdaniem.', f: ['What do you have for …?', 'I have … for …'], pick: { m: MEAL, x: FX(MFOOD) }, ok: p => MFIT[p.m.en].split(',').includes(p.x.p), lines: p => [{ w: 'A', t: `What do you have for ${p.m.en}?`, pl: `Co jesz ${p.m.na}?`, alt: [`What do you eat for ${p.m.en}?`] }, { w: 'B', t: `I have ${p.x.p} for ${p.m.en}.`, pl: `${cap(p.m.na)} jem ${p.x.x}.`, or: [`I eat ${p.x.p} for ${p.m.en}.`] }] }] });

const LK = ['Lubię', 'lubię'], gerL = (p, en) => /^go \S+ing( |$)/.test(en) ? base(p, en.slice(3)) : ger(p, en);
const LSP = by(ACT, 'play badminton,play basketball,go cycling,play football,play hockey,go ice-skating,go rollerblading,go sailing,go skateboarding,go skiing,go swimming,play table tennis,do taekwondo,play tennis,play volleyball,go windsurfing'),
  LHE = by(ACT, 'brush {my} teeth,do exercise,drink a lot of water,eat fruit and vegetables,go to bed early,spend time outdoors,spend time with {my} family'),
  LDA = by(ACT, 'do {my} homework,get up,go to bed,go to school,have a shower,have breakfast,have dinner,have lessons,have lunch,tidy {my} room,watch TV,do the washing-up,do the shopping'),
  LHO = by(ACT, 'go jogging,sing,write stories,hang out with {my} friends,listen to music,make a poster,bake cupcakes,play computer games,play the piano,ride a bike,ride a horse,read a book,take photos,dance,cook').map(x => x.en === 'read a book' ? Object.assign({}, x, { en: 'read books', pl: 'czytam książki' }) : x.en === 'make a poster' ? Object.assign({}, x, { en: 'make posters', pl: 'robię plakaty' }) : x);
const LP = [I, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma,My brother,My sister,My friends'));
const FPL = { love: 'uwielbiam', like: 'lubię', hate: 'nie znoszę' };
const likeS = p => { const q = p.p, G = gerL(q, p.a.en), k = p.f.k; return k === 'no' ? { t: `${q.en} ${isS(q) ? "doesn't" : "don't"} like ${G}.`, pl: plS(q, 'nie lubię') + ' ' + inf(ngen(p.a.pl)) + '.', soft: soft(q) } : { t: `${q.en} ${isS(q) ? addS(k) : k} ${G}.`, pl: plS(q, FPL[k]) + ' ' + inf(k === 'hate' ? ngen(p.a.pl) : p.a.pl) + '.', soft: soft(q) }; };
const lSet = (n, L) => ({ n, task: 'Ułóż zdanie: osoba + uczucie + czynność z końcówką -ing.', f: '… love / like / don’t like / hate + -ing', pick: { p: LP, f: FEEL, a: L }, tiles: p => [p.p, p.f, actTile(p.a, { pl: inf(p.a.pl) })], lines: likeS, tip: 'he / she / Tom → loves, likes, doesn’t like, hates' });
add({ id: 'likes-dislikes', t: 'Lubi czy nie lubi?', en: 'Likes and dislikes (love / like / hate + -ing)', i: '❤️', g: 'like', lv: '4–6', d: 'I love swimming. She doesn’t like getting up. — cztery uczucia, czynności z -ing i pytania.', old: ['likes_dislikes_generator.html'], sets: [lSet('Sport', LSP), lSet('Zdrowie', LHE), lSet('Codzienne czynności', LDA), lSet('Hobby', LHO),
  { n: 'Pytania', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Do you / Does he like …ing?', "Yes, … do / does. / No, … don't / doesn't."], pick: { p: [YOU, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma,My brother,My friends')), a: LSP.concat(LHO, LDA), y: YN }, tiles: p => [p.p, actTile(p.a, { pl: inf(p.a.pl) }), p.y],
    lines: p => { const q = p.p, A = q === YOU ? I : q, m = q.mid.replace(/^my/, 'your'); return [{ w: 'A', t: `${cap(does(q))} ${m} like ${gerL(q, p.a.en)}?`, pl: plQ(q, 'lubię').replace(/ mój /, ' twój ').replace(/ moja /, ' twoja ').replace(/ moi /, ' twoi ') + ' ' + inf(p.a.pl) + '?', soft: soft(q) }, { w: 'B', t: p.y.y ? YES(A, does(A)) : NO(A, does(A)), pl: p.y.y ? 'Tak.' : 'Nie.' }]; } }] });

// ═══════════════ 🍎 JEDZENIE ═══════════════
const FA1 = {}; 'apple:jabłko,banana:banana,orange:pomarańczę,lemon:cytrynę,egg:jajko,sandwich:kanapkę,burger:burgera,hot dog:hot doga,pancake:naleśnika,doughnut:pączka,biscuit:herbatnik,smoothie:koktajl,pear:gruszkę,peach:brzoskwinię,tomato:pomidora,carrot:marchewkę,kiwi:kiwi,plum:śliwkę'.split(',').forEach(x => { const [k, v] = x.split(':'); FA1[k] = v; });
const JE1 = { m: 'jeden', f: 'jedna', n: 'jedno' };
const NM = range(2, 5).map(n => ({ n, e: ['2️⃣', '3️⃣', '4️⃣', '5️⃣'][n - 2], en: num(n), pl: String(n) }));
const cntPl = (n, sg, x, g, r) => (n === 1 ? `Jest ${n} ${sg}` : plN(n, 0, 1, 2) === 1 ? `Są ${n} ${x}` : `Jest ${n} ${g}`);
const FCN = FC.filter(f => f.en !== 'smoothie').concat(FC.filter(f => f.en === 'smoothie')), F1 = FC.map(f => Object.assign({}, f, { te: f.en })), FM = FX(FC.concat(FO, FU));
const isare = f => (f.u ? 'is' : 'are');
const RID = T('k|a|b|c|pa|pb|pc', `
pizza|It's Italian food.|It's round.|It's got cheese and tomatoes on it.|To włoskie jedzenie.|Jest okrągła.|Ma na wierzchu ser i pomidory.
pasta|It's Italian food.|It can be long or short.|You eat it with tomato sauce.|To włoskie jedzenie.|Może być długi albo krótki.|Je się go z sosem pomidorowym.
ice cream|It's cold.|It's sweet.|You eat it in summer.|Są zimne.|Są słodkie.|Je się je latem.
sausages|They're made from meat.|They're long.|You eat them with ketchup.|Są z mięsa.|Są długie.|Je się je z keczupem.
biscuits|They're sweet.|They're small.|You eat them with tea.|Są słodkie.|Są małe.|Je się je do herbaty.
cake|It's sweet.|You eat it on your birthday.|It's got candles on it.|Jest słodkie.|Je się je w urodziny.|Ma na wierzchu świeczki.
cheese|It's yellow.|It's made from milk.|Mice love it.|Jest żółty.|Robi się go z mleka.|Myszy go uwielbiają.
strawberries|They're fruit.|They're red.|They're small and sweet.|To owoce.|Są czerwone.|Są małe i słodkie.
bread|It's brown or white.|You make sandwiches with it.|You buy it at the baker's.|Jest ciemny albo jasny.|Robi się z niego kanapki.|Kupuje się go w piekarni.
ham|It's meat.|It's pink.|You put it in a sandwich.|To mięso.|Jest różowa.|Wkłada się ją do kanapki.
chicken|It's meat.|It comes from a bird.|You eat it with chips.|To mięso.|Pochodzi od ptaka.|Je się go z frytkami.
pineapple|It's a fruit.|It's yellow inside.|It's got green leaves on top.|To owoc.|W środku jest żółty.|Ma na górze zielone liście.
lemon|It's a fruit.|It's yellow.|It's sour.|To owoc.|Jest żółta.|Jest kwaśna.
blueberries|They're fruit.|They're blue.|They're very small.|To owoce.|Są niebieskie.|Są bardzo małe.
grapes|They're fruit.|They're green or purple.|They're small and round.|To owoce.|Są zielone albo fioletowe.|Są małe i okrągłe.
potato|It's a vegetable.|It's brown outside.|You make chips with it.|To warzywo.|Na zewnątrz jest brązowy.|Robi się z niego frytki.
mushroom|It's white or brown.|It grows in the forest.|You put it on pizza.|Jest biała albo brązowa.|Rośnie w lesie.|Daje się ją na pizzę.
rice|It's white.|It's very small.|Lots of people in Asia eat it every day.|Jest biały.|Jest bardzo drobny.|Wielu ludzi w Azji je go codziennie.
beans|They're vegetables.|They're small.|You can buy them in a tin.|To warzywa.|Są małe.|Można je kupić w puszce.
cabbage|It's a vegetable.|It's green and round.|It's big.|To warzywo.|Jest zielona i okrągła.|Jest duża.
cucumber|It's a vegetable.|It's green and long.|You put it in a salad.|To warzywo.|Jest zielony i długi.|Dodaje się go do sałatki.
onion|It's a vegetable.|It's white or brown.|It makes you cry.|To warzywo.|Jest biała albo brązowa.|Płacze się od niej.
carrot|It's a vegetable.|It's orange and long.|Rabbits love it.|To warzywo.|Jest pomarańczowa i długa.|Króliki ją uwielbiają.
red pepper|It's a vegetable.|It's red.|It's crunchy.|To warzywo.|Jest czerwona.|Jest chrupiąca.
tomato|It's red and round.|You put it in a salad.|You make ketchup with it.|Jest czerwony i okrągły.|Dodaje się go do sałatki.|Robi się z niego keczup.
egg|It comes from a chicken.|It's white or brown.|You eat it for breakfast.|Znosi je kura.|Jest białe albo brązowe.|Je się je na śniadanie.
honey|It's sweet.|It's yellow.|Bees make it.|Jest słodki.|Jest żółty.|Robią go pszczoły.
milk|It's white.|You drink it.|It comes from a cow.|Jest białe.|Pije się je.|Daje je krowa.
banana|It's a fruit.|It's long and yellow.|Monkeys love it.|To owoc.|Jest długi i żółty.|Małpy go uwielbiają.`);
RID.forEach(r => { const f = fd(r.k)[0]; r.f = f; r.e = f.e; r.en = r.k; r.pl = f.pl; });
const PLACEF = T('en|e|pl', `in the fridge|🧊|w lodówce
on the table|🪑|na stole
in the basket|🧺|w koszyku
in the kitchen|🍳|w kuchni`), NOF = /^(ice cream|soup|tea|coffee|pizza|salad)$/;
const GOOD = T('en|e|pl|b', `delicious|😋|pyszne|1
tasty|😋|smaczne|1
great|👍|świetne|1
horrible|🤢|okropne|
disgusting|🤮|obrzydliwe|`);
add({ id: 'food-there-is', t: 'There is… / There are…', en: 'Food: there is / there are', i: '🥕', g: 'food', lv: '4–6', d: 'Jedzenie z a / an, some, any, a lot of i liczbami. Twierdzenia, przeczenia, pytania, prośby i zagadki.', old: ['food_speaking_generator.html', 'there-is-food.html'], sets: [
  { n: 'a / an', task: 'Powiedz, że jest jedna sztuka. Uważaj: a czy an?', f: 'There is a / an …', pick: { x: F1, w: PLACEF }, ok: p => !NOF.test(p.x.en), lines: p => ({ t: `There is ${p.x.a} ${p.w.en}.`, pl: `${cap(p.w.pl)} jest ${p.x.pl}.` }) },
  { n: 'Liczby 2–5', task: 'Powiedz, ile ich jest.', f: 'There are two / three / four / five …', pick: { n: NM, x: FX(FC) }, lines: p => ({ t: `There are ${p.n.en} ${p.x.p}.`, pl: cntPl(p.n.n, p.x.pl, p.x.x, p.x.g) + '.' }) },
  { n: 'some / a lot of', task: 'Trochę czy dużo? Niepoliczalne → is, liczba mnoga → are.', f: 'There is / There are + some / a lot of …', pick: { q: [{ q: 'some', e: '🤏', en: 'some', pl: 'trochę / kilka' }, { q: 'a lot of', e: '🏔️', en: 'a lot of', pl: 'dużo' }], x: FM }, lines: p => ({ t: `There ${isare(p.x)} ${p.q.q} ${p.x.p}.`, pl: `Jest ${p.q.q === 'some' ? (p.x.u || p.x.o ? 'trochę' : 'kilka') : 'dużo'} ${p.x.g}.` }) },
  { n: 'any — przeczenie', task: 'Powiedz, że tego nie ma.', f: "There isn't any … / There aren't any …", pick: { x: FM, w: PLACEF.slice(0, 1).concat(PLACEF.slice(3)) }, ok: p => !(NOF.test(p.x.en) && /fridge/.test(p.w.en)), tiles: p => [{ e: '🚫', en: 'any', pl: 'nie ma' }, p.x, p.w], lines: p => ({ t: `There ${isare(p.x)}n't any ${p.x.p} ${p.w.en}.`, pl: `${cap(p.w.pl)} nie ma ${p.x.g}.` }) },
  { n: 'Pytania', task: 'A pyta, czy to jest. B odpowiada.', f: ['Is there any … / Are there any …?', "Yes, there is / are. / No, there isn't / aren't."], pick: { x: FM, y: YN }, lines: p => [{ w: 'A', t: `${cap(isare(p.x))} there any ${p.x.p}?`, pl: `Czy ${p.x.u && p.x.m !== 'p' && p.x.en !== 'fish' ? 'jest' : 'są'} ${p.x.u && p.x.m !== 'p' ? p.x.pl.replace(/^ryba$/, 'ryby') : p.x.u ? p.x.pl : p.x.x}?` }, { w: 'B', t: p.y.y ? `Yes, there ${isare(p.x)}.` : `No, there ${isare(p.x)}n't.`, pl: p.y.y ? `Tak, ${p.x.u && p.x.m !== 'p' ? 'jest' : 'są'}.` : 'Nie, nie ma.' }] },
  { n: 'Can I have…?', task: 'Poproś o jedzenie. Druga osoba podaje.', f: ['Can I have a / some …, please?', 'Here you are.'], pick: { x: fd(Object.keys(FA1).join(',')).map(f => Object.assign({}, f, { te: f.en, k1: 1 })).concat(FX(FO.concat(FU))) }, lines: p => [{ w: 'A', t: `Can I have ${somE(p.x)}, please?`, pl: `Poproszę ${p.x.k1 ? FA1[p.x.en] : p.x.x}.`, alt: [`Could I have ${somE(p.x)}, please?`] }, { w: 'B', t: 'Here you are.', pl: 'Proszę.', alt: ['Here you go.'] }] },
  { n: 'Opinia', task: 'Jak smakuje? Powiedz: It’s… (niepoliczalne) albo They’re… (liczba mnoga).', f: ['Do you like the …?', "Yes, I do. It's / They're … / No, I don't. It's / They're …"], pick: { x: FX(FLIKE), o: GOOD }, lines: p => { const X = p.x.u ? "It's" : "They're"; return [{ w: 'A', t: `Do you like the ${p.x.p}?`, pl: `Czy ci to smakuje: ${p.x.u ? p.x.pl : p.x.x}?` }, { w: 'B', t: p.o.b ? `Yes, I do. ${X} ${p.o.en}.` : `No, I don't. ${X} ${p.o.en}.`, pl: `${p.o.b ? 'Tak' : 'Nie'}. ${cap(p.o.pl)}!`, alt: [`${X} ${p.o.en}.`] }]; } },
  { n: 'Zagadki', task: 'A opisuje jedzenie bez nazwy, B zgaduje.', f: ["It's … / They're … What is it? / What are they?", "It's a … / They're …"], pick: { r: RID }, lines: p => { const f = p.r.f, m = p.r.k === f.p && !f.u; return [{ w: 'A', t: `${p.r.a} ${p.r.b} ${p.r.c} ${m ? 'What are they?' : 'What is it?'}`, pl: `${p.r.pa} ${p.r.pb} ${p.r.pc} Co to jest?` }, { w: 'B', t: m ? `They're ${f.p}.` : f.u ? `It's ${f.p}.` : `It's ${f.a}.`, pl: `To ${f.u ? f.pl : m ? f.x : f.pl}.`, alt: f.en === 'pizza' || f.en === 'cake' ? [`It's a ${f.en}.`] : [] }]; } }] });

// smaki — tylko połączenia zgodne z prawdą
const TASTE = T('en|e|pl|l|n|ap', `
fruit juice|🧃|sok owocowy|sweet,sour|salty|sok owocowy
water|💧|woda||sweet,salty,sour,bitter|wodę
sandwiches|🥪|kanapki|salty|bitter,sour|kanapki
chicken|🍗|kurczak|salty|sweet,sour|kurczaka
salad|🥗|sałatka|sour|sweet,salty|sałatkę
yoghurt|🥣|jogurt|sour,sweet|salty,bitter|jogurt
crisps|🥔|chipsy|salty|sweet,sour|chipsy
chocolate|🍫|czekolada|sweet,bitter|salty,sour|czekoladę
strawberries|🍓|truskawki|sweet|salty,bitter|truskawki
ice cream|🍦|lody|sweet|salty,sour,bitter|lody
lemons|🍋|cytryny|sour|sweet,salty|cytryny
honey|🍯|miód|sweet|salty,sour|miód
coffee|☕|kawa|bitter|salty,sour|kawę
grapefruits|🍊|grejpfruty|sour,bitter|salty|grejpfruty
popcorn|🍿|popcorn|salty,sweet|sour,bitter|popcorn`);
const TPG = { 'fruit juice': 'soku owocowego', water: 'wody', sandwiches: 'kanapek', chicken: 'kurczaka', salad: 'sałatki', yoghurt: 'jogurtu', crisps: 'chipsów', chocolate: 'czekolady', strawberries: 'truskawek', 'ice cream': 'lodów', lemons: 'cytryn', honey: 'miodu', coffee: 'kawy', grapefruits: 'grejpfrutów', popcorn: 'popcornu' };
const TPLU = /^(sandwiches|crisps|strawberries|lemons|grapefruits)$/, TW = { sweet: 'słodki', salty: 'słony', sour: 'kwaśny', bitter: 'gorzki' };
const TASTES = T('en|e|pl', `sweet|🍭|słodki
salty|🧂|słony
sour|🍋|kwaśny
bitter|☕|gorzki`);
const HSN = [HE, SHE].concat(by(NAMES, 'Tom,Emma,Ben,Mia')), tOk = p => p.y.y ? (p.x.l || '').split(',').includes(p.t.en) : p.x.n.split(',').includes(p.t.en);
add({ id: 'food-thoughts', t: 'Smaki i opinie', en: 'Food and tastes: I think it’s sweet', i: '🍋', g: 'food', lv: '4–6', d: 'Kto co lubi i jak to smakuje: sweet, salty, sour, bitter.', old: ['food-thoughts.html'], sets: [
  { n: 'On / ona lubi', task: 'Powiedz, co ta osoba lubi (✅) albo czego nie lubi (❌) i jaki to ma smak.', f: ["He / She likes … / He / She doesn't like …", "I think it's / they're …"], pick: { p: HSN, z: YN, x: TASTE, t: TASTES }, ok: p => (p.x.l || '').split(',').includes(p.t.en), tiles: p => [p.p, Object.assign({}, p.x, { e: p.z.e + p.x.e }), p.t],
    lines: p => [{ t: `${p.p.en} ${p.z.y ? 'likes' : "doesn't like"} ${p.x.en}.`, pl: p.z.y ? `${p.p.pl} lubi ${p.x.ap}.` : `${p.p.pl} nie lubi ${TPG[p.x.en]}.`, soft: soft(p.p) }, { t: `I think ${TPLU.test(p.x.en) ? "they're" : "it's"} ${p.t.en}.`, pl: `Moim zdaniem to jest ${TW[p.t.en].replace(/i$/, 'ie').replace(/y$/, 'e')}.` }] },
  { n: 'Jaki to smak?', task: 'A pyta o smak, B odpowiada: ✅ tak, ❌ nie.', f: ["Is / Are … …? / Do you think … is / are …?", "Yes, I think it's / they're … / No, it isn't / they aren't …"], pick: { x: TASTE, t: TASTES, y: YN }, ok: tOk, lines: p => { const m = TPLU.test(p.x.en); return [{ w: 'A', t: `${m ? 'Are' : 'Is'} ${p.x.en} ${p.t.en}?`, pl: `Czy to jest ${TW[p.t.en].replace(/i$/, 'ie').replace(/y$/, 'e')}: ${p.x.pl}?`, or: [`Do you think ${p.x.en} ${m ? 'are' : 'is'} ${p.t.en}?`] }, { w: 'B', t: p.y.y ? `Yes, I think ${m ? "they're" : "it's"} ${p.t.en}.` : `No, ${m ? "they aren't" : "it isn't"} ${p.t.en}.`, pl: p.y.y ? 'Tak, tak myślę.' : 'Nie.', alt: p.y.y ? [`Yes, ${m ? 'they are' : 'it is'}.`] : [`No, ${m ? "they aren't" : "it isn't"}.`, `No, I don't think ${m ? "they're" : "it's"} ${p.t.en}.`] }]; } }] });

const HM = T('en|p|e|sg|x|g', `
egg||🥚|jajko|jajka|jajek
chick||🐣|kurczątko|kurczątka|kurczątek
pencil||✏️|ołówek|ołówki|ołówków
nut||🌰|orzech|orzechy|orzechów
mosquito||🦟|komar|komary|komarów
snail||🐌|ślimak|ślimaki|ślimaków
piece of cheese|pieces of cheese|🧀|kawałek sera|kawałki sera|kawałków sera
dog||🐕|pies|psy|psów
apple||🍎|jabłko|jabłka|jabłek
parrot||🦜|papuga|papugi|papug
book||📕|książka|książki|książek
ball||⚽|piłka|piłki|piłek
star||⭐|gwiazda|gwiazdy|gwiazd
fish||🐟|ryba|ryby|ryb
mouse||🐭|mysz|myszy|myszy
child||🧒|dziecko|dzieci|dzieci
flower||🌷|kwiat|kwiaty|kwiatów
strawberry||🍓|truskawka|truskawki|truskawek
box||📦|pudełko|pudełka|pudełek
key||🔑|klucz|klucze|kluczy`);
HM.forEach(x => { x.p = x.p || pl(x.en); x.pl = x.x; x.te = x.p; });
const NT = (L) => L.map(n => ({ n, en: num(n), pl: '', te: '', big: String(n), e: '' }));
const hmSet = (n, L) => ({ n, task: 'A pyta, ile ich jest. B odpowiada.', f: ['How many … are there?', 'There are … . / There is one … .'], pick: { x: HM, n: NT(L) }, lines: p => [{ w: 'A', t: `How many ${p.x.p} are there?`, pl: `Ile jest ${p.x.g}?` }, p.n.n === 1 ? { w: 'B', t: `There is one ${p.x.en}.`, pl: `Jest 1 ${p.x.sg}.`, alt: [`There is ${a(p.x.en)}.`] } : { w: 'B', t: `There are ${p.n.en} ${p.x.p}.`, pl: cntPl(p.n.n, p.x.sg, p.x.x, p.x.g) + '.' }] });
add({ id: 'how-many', t: 'How many…?', en: 'How many … are there?', i: '🔢', g: 'num', lv: '1–3', d: 'Ile jest jajek, psów, ołówków? There is one… / There are ten…', old: ['how-many.html'], sets: [hmSet('Liczby 1–10', range(1, 10)), hmSet('Liczby 11–20', range(11, 20)), hmSet('Liczby 20–100', range(20, 100)), hmSet('Dziesiątki', range(10, 100, 10))] });

// Kwantyfikatory: h = zdania „There are … here”, w = zdania „We have …”; r — rodzaj (m, f, n, o = osoby)
const QC = T('en|p|e|sg|x|g|r|h', `
book||📚|książka|książki|książek|f
car||🚗|samochód|samochody|samochodów|m
child||🧒|dziecko|dzieci|dzieci|n|1
dog||🐶|pies|psy|psów|m
friend||🧑‍🤝‍🧑|przyjaciel|przyjaciele|przyjaciół|o
house||🏠|dom|domy|domów|m|1
idea||💡|pomysł|pomysły|pomysłów|m
problem||⚠️|problem|problemy|problemów|m
question||❓|pytanie|pytania|pytań|n
student||🎓|uczeń|uczniowie|uczniów|o|1
apple||🍎|jabłko|jabłka|jabłek|n
egg||🥚|jajko|jajka|jajek|n
tomato||🍅|pomidor|pomidory|pomidorów|m
chair||🪑|krzesło|krzesła|krzeseł|n|1
table||🛋️|stół|stoły|stołów|m|1
room||🚪|pokój|pokoje|pokoi|m|1
window||🪟|okno|okna|okien|n|1
tree||🌳|drzewo|drzewa|drzew|n|1
flower||🌸|kwiat|kwiaty|kwiatów|m|1
bird||🐦|ptak|ptaki|ptaków|m|1
city||🏙️|miasto|miasta|miast|n|1
song||🎵|piosenka|piosenki|piosenek|f
film||🎬|film|filmy|filmów|m
mountain||⛰️|góra|góry|gór|f|1
jacket||🧥|kurtka|kurtki|kurtek|f
phone||📱|telefon|telefony|telefonów|m
ticket||🎫|bilet|bilety|biletów|m
cat||🐱|kot|koty|kotów|m
plan||🗺️|plan|plany|planów|m
gift||🎁|prezent|prezenty|prezentów|m
letter||✉️|list|listy|listów|m
message||💬|wiadomość|wiadomości|wiadomości|f`);
QC.forEach(x => { x.p = x.p || pl(x.en); x.te = x.p; x.pl = x.sg + ' / ' + x.x; });
const QU = T('en|e|pl|g|k', `
water|💧|woda|wody|l
milk|🥛|mleko|mleka|l
bread|🍞|chleb|chleba|l
money|💰|pieniądze|pieniędzy|l
time|⏰|czas|czasu|l
sugar|🍚|cukier|cukru|l
salt|🧂|sól|soli|l
rice|🍚|ryż|ryżu|l
coffee|☕|kawa|kawy|l
tea|🍵|herbata|herbaty|l
food|🍽️|jedzenie|jedzenia|l
butter|🧈|masło|masła|l
meat|🥩|mięso|mięsa|l
cheese|🧀|ser|sera|l
oil|🫒|olej|oleju|l
pasta|🍝|makaron|makaronu|l
juice|🧃|sok|soku|l
music|🎵|muzyka|muzyki
advice|💡|rady|rad
information|ℹ️|informacje|informacji
news|📰|wiadomości|wiadomości
work|💼|praca|pracy
homework|📝|praca domowa|pracy domowej
traffic|🚦|ruch uliczny|ruchu ulicznego
furniture|🛋️|meble|mebli
luggage|🧳|bagaż|bagażu
sand|🏖️|piasek|piasku
snow|❄️|śnieg|śniegu
rain|🌧️|deszcz|deszczu
noise|🔊|hałas|hałasu
love|❤️|miłość|miłości
happiness|😊|szczęście|szczęścia
electricity|⚡|prąd|prądu
equipment|🧰|sprzęt|sprzętu
knowledge|🧠|wiedza|wiedzy`);
const g3 = (r, m, f, n) => (r === 'f' ? f : r === 'n' ? n : m);
const TH = x => x.h ? ['There are ', ' here.', 'Jest tu ', 'Nie ma tu '] : ['We have ', '.', 'Mamy ', 'Nie mamy '];
const QCD = [
  { en: 'no', pl: 'żaden, żadnych', e: '0️⃣', s: x => ({ t: TH(x)[0] + 'no ' + x.p + TH(x)[1], pl: TH(x)[3] + 'żadnych ' + x.g + '.' }) },
  { en: 'few / not many', pl: 'mało, niewiele', e: '🤏', s: x => ({ t: TH(x)[0] + 'few ' + x.p + TH(x)[1], pl: TH(x)[2] + 'mało ' + x.g + '.', or: [x.h ? `There aren't many ${x.p} here.` : `We don't have many ${x.p}.`], alt: x.h ? [] : [`We haven't got many ${x.p}.`] }) },
  { en: 'a few / several', pl: 'kilka', e: '🖐️', s: x => ({ t: TH(x)[0] + 'a few ' + x.p + TH(x)[1], pl: TH(x)[2] + (x.r === 'o' ? 'kilku ' : 'kilka ') + x.g + '.', or: ['several', 'some', 'a couple of'].map(q => TH(x)[0] + q + ' ' + x.p + TH(x)[1]) }) },
  { en: 'many / a lot of', pl: 'wiele, dużo', e: '🏔️', s: x => ({ t: TH(x)[0] + 'a lot of ' + x.p + TH(x)[1], pl: TH(x)[2] + 'dużo ' + x.g + '.', or: ['many', 'plenty of', 'lots of'].map(q => TH(x)[0] + q + ' ' + x.p + TH(x)[1]) }) },
  { en: 'too many', pl: 'za dużo', e: '🤯', s: x => ({ t: TH(x)[0] + 'too many ' + x.p + TH(x)[1], pl: TH(x)[2] + 'za dużo ' + x.g + '.' }) },
  { en: 'both', pl: 'oba, obie', e: '✌️', np: 1, s: x => ({ t: `Both ${x.p} are great.`, pl: `${g3(x.r, 'Oba', 'Obie', 'Oba')} ${x.x} są świetne.`, alt: [`Both of these ${x.p} are great.`] }), no: 'child,problem' },
  { en: 'every / each', pl: 'każdy', e: '☝️', s: x => ({ t: `Every ${x.en} is different.`, pl: `${g3(x.r, 'Każdy', 'Każda', 'Każde')} ${x.sg} jest ${g3(x.r, 'inny', 'inna', 'inne')}.`, or: [`Each ${x.en} is different.`] }) },
  { en: 'all', pl: 'wszystkie', e: '💯', np: 1, s: x => ({ t: `All the ${x.p} are different.`, pl: `Wszystkie ${x.x} są inne.`, alt: [`All ${x.p} are different.`, `All of the ${x.p} are different.`] }) },
  { en: 'neither', pl: 'żaden z dwóch', e: '🙅', np: 1, s: x => ({ t: `Neither ${x.en} is perfect.`, pl: `${g3(x.r, 'Żaden', 'Żadna', 'Żadne')} z tych dwóch ${x.g} nie jest ${g3(x.r, 'idealny', 'idealna', 'idealne')}.` }), no: 'child' },
  { en: 'how many?', pl: 'ile? ilu?', e: '❓', s: x => ({ t: x.h ? `How many ${x.p} are there?` : `How many ${x.p} do you have?`, pl: x.h ? `${x.r === 'o' ? 'Ilu' : 'Ile'} jest ${x.g}?` : `${x.r === 'o' ? 'Ilu' : 'Ile'} masz ${x.g}?`, alt: x.h ? [] : [`How many ${x.p} have you got?`] }) }];
const LF = x => (x.k ? ' left.' : '.'), LP2 = x => (x.k ? 'Zostało ' : 'Jest ');
const QUD = [
  { en: 'no', pl: 'żaden, nie ma', e: '0️⃣', s: x => ({ t: `There's no ${x.en}${LF(x)}`, pl: x.k ? `Nie ma już ${x.g}.` : `Nie ma ${x.g}.`, or: [`There isn't any ${x.en}${LF(x)}`] }) },
  { en: 'little / not much', pl: 'mało, niewiele', e: '🤏', s: x => ({ t: `There's little ${x.en}${LF(x)}`, pl: LP2(x) + `mało ${x.g}.`, or: [`There isn't much ${x.en}${LF(x)}`] }) },
  { en: 'a little / some', pl: 'trochę', e: '🥄', s: x => ({ t: `There's a little ${x.en}${LF(x)}`, pl: LP2(x) + `trochę ${x.g}.`, or: [`There's some ${x.en}${LF(x)}`] }) },
  { en: 'a lot of', pl: 'dużo', e: '🏔️', s: x => ({ t: `There's a lot of ${x.en}${LF(x)}`, pl: LP2(x) + `dużo ${x.g}.`, or: [`There's plenty of ${x.en}${LF(x)}`], alt: [`There's lots of ${x.en}${LF(x)}`] }) },
  { en: 'too much', pl: 'za dużo', e: '🤯', s: x => ({ t: `There's too much ${x.en}.`, pl: `Jest za dużo ${x.g}.` }), no: 'love,happiness,knowledge' },
  { en: 'all', pl: 'całe, wszystko', e: '💯', lf: 1, s: x => ({ t: `All the ${x.en} is gone.`, pl: `Nie zostało ani trochę ${x.g}.`, alt: [`All of the ${x.en} is gone.`] }) },
  { en: 'how much?', pl: 'ile?', e: '❓', s: x => ({ t: x.k ? `How much ${x.en} do we have?` : `How much ${x.en} is there?`, pl: x.k ? `Ile mamy ${x.g}?` : `Ile jest ${x.g}?`, alt: x.k ? [`How much ${x.en} have we got?`, `How much ${x.en} is there?`] : [] }), no: 'love,happiness,knowledge' }];
const QC0 = { q: QCD, x: QC };
add({ id: 'quantifiers', t: 'Mało, dużo, każdy, oba…', en: 'Quantifiers: few, many, every, both, much…', i: '⚖️', g: 'grammar', lv: '7–8', d: 'Określniki ilości z rzeczownikami policzalnymi i niepoliczalnymi — z polskiego na angielski.', old: ['trener-kwantyfikatorow.html'], sets: [
  { n: 'Policzalne', task: 'Ułóż zdanie z tym określnikiem i rzeczownikiem.', f: 'few / a few / many / every / both … + rzeczownik policzalny', pick: QC0, ok: p => !(p.q.np && p.x.r === 'o') && !(p.q.no || '').split(',').includes(p.x.en), lines: p => p.q.s(p.x), tip: 'every, each, neither → liczba pojedyncza' },
  { n: 'Niepoliczalne', task: 'Ułóż zdanie z tym określnikiem i rzeczownikiem.', f: 'little / a little / a lot of / too much … + rzeczownik niepoliczalny', pick: { q: QUD, x: QU }, ok: p => !(p.q.lf && !p.x.k) && !(p.q.no || '').split(',').includes(p.x.en) && !(p.q.lf && p.x.en === 'time'), lines: p => p.q.s(p.x), tip: 'z niepoliczalnymi zawsze is' }] });

// Together 7, rozdział 1: There is / was … — sztuka i media
const AW = { g: ['in the gallery', 'w galerii'], w: ['on this website', 'na tej stronie'], c: ['in the city', 'w mieście'], f: ['at the festival', 'na festiwalu'], s: ['in the studio', 'w pracowni'] };
const ART = T('en|e|sg|gs|x|g|r|w', `
painting|🖼️|obraz|obrazu|obrazy|obrazów|m|g
portrait|👤|portret|portretu|portrety|portretów|m|g
mural|🎨|mural|muralu|murale|murali|m|c
sculpture|🗿|rzeźba|rzeźby|rzeźby|rzeźb|f|g
landscape|🏞️|pejzaż|pejzażu|pejzaże|pejzaży|m|g
installation|🛠️|instalacja|instalacji|instalacje|instalacji|f|g
exhibit|🏺|eksponat|eksponatu|eksponaty|eksponatów|m|g
cave painting|🖌️|malowidło jaskiniowe|malowidła jaskiniowego|malowidła jaskiniowe|malowideł jaskiniowych|n|g
article|📰|artykuł|artykułu|artykuły|artykułów|m|w
headline|📑|nagłówek|nagłówka|nagłówki|nagłówków|m|w
influencer|🤳|influencer|influencera|influencerzy|influencerów|o|f
exhibition|🏛️|wystawa|wystawy|wystawy|wystaw|f|c
festival|🎪|festiwal|festiwalu|festiwale|festiwali|m|c
poster|📃|plakat|plakatu|plakaty|plakatów|m|c
photo|📷|zdjęcie|zdjęcia|zdjęcia|zdjęć|n|w
statue|🗽|posąg|posągu|posągi|posągów|m|c
visitor|🧍|gość|gościa|goście|gości|o|g
artist|👩‍🎨|artysta|artysty|artyści|artystów|o|f`);
ART.forEach(x => { x.p = pl(x.en); x.te = x.p; x.pl = x.sg + ' / ' + x.x; });
const ARTU = T('en|e|pl|g|r|w', `
digital art|💻|sztuka cyfrowa|sztuki cyfrowej|f|g
modern art|🎨|sztuka współczesna|sztuki współczesnej|f|g
street art|🧱|sztuka uliczna|sztuki ulicznej|f|c
photography|🎞️|fotografia|fotografii|f|g
art|🖌️|sztuka|sztuki|f|c
content|📲|treści|treści|p|w
music|🎵|muzyka|muzyki|f|f
information|ℹ️|informacje|informacji|p|w
paint|🪣|farba|farby|f|s
water|💧|woda|wody|f|s`);
const WHEN = [{ k: 0, e: '⏱️', en: 'now', pl: 'teraz' }, { k: 1, e: '⏪', en: 'yesterday', pl: 'wczoraj' }];
const DC = [['a', '+-?', 'jeden'], ['some', '+', 'kilka'], ['any', '-?', 'żadnych / jakieś'], ['no', '+', 'żadnych'], ['many', '+-?', 'wiele'], ['too many', '+', 'za dużo'], ['a lot of', '+-?', 'dużo'], ['lots of', '+', 'mnóstwo'], ['a few', '+', 'kilka'], ['how many', '?', 'ile']],
  DU = [['some', '+', 'trochę'], ['any', '-?', 'nic / trochę'], ['no', '+', 'wcale'], ['much', '-?', 'dużo'], ['too much', '+', 'za dużo'], ['a lot of', '+-?', 'dużo'], ['lots of', '+', 'mnóstwo'], ['a little', '+', 'trochę'], ['how much', '?', 'ile']];
const mkD = L => L.flatMap(([d, s, p]) => [...s].map(z => ({ d, s: z, e: { '+': '➕', '-': '➖', '?': '❓' }[z], en: d, pl: p })));
const artS = (p, cnt) => { const { d, x, w } = p, past = w.k, [we, wp] = AW[x.w], one = d.d === 'a', sg = !cnt || one, B = past ? (sg ? 'was' : 'were') : (sg ? 'is' : 'are'), N = one ? a(x.en) : cnt ? x.p : x.en, tl = ' ' + we + (past ? ' yesterday' : ''), P = past ? 'Wczoraj ' + wp : cap(wp), byl = past ? 'było' : 'jest', G = x.g, C2 = past ? 'czy wczoraj ' + wp : 'czy ' + wp;
  if (/^how/.test(d.d)) return { t: `${cap(d.d)} ${N} ${B} there${tl}?`, pl: `${x.r === 'o' ? 'Ilu' : 'Ile'} ${G} ${byl} ${past ? 'wczoraj ' : ''}${wp}?` };
  const D = one ? N : d.d + ' ' + N, qn = { some: cnt ? (x.r === 'o' ? 'kilku' : 'kilka') : 'trochę', many: x.r === 'o' ? 'wielu' : 'wiele', much: 'dużo', 'too many': 'za dużo', 'too much': 'za dużo', 'a lot of': 'dużo', 'lots of': 'mnóstwo', 'a few': x.r === 'o' ? 'kilku' : 'kilka', 'a little': 'trochę' }[d.d];
  const was = past ? (x.r === 'p' ? 'były' : g3(x.r, 'był', 'była', 'było')) : (x.r === 'p' ? 'są' : 'jest'), nb = past ? 'nie było' : 'nie ma';
  if (d.s === '+') return { t: `There ${B} ${D}${tl}.`, pl: one ? `${P} ${was} ${x.sg}.` : d.d === 'no' ? `${P} ${nb} ${cnt ? 'żadnych ' : ''}${G}.` : `${P} ${byl} ${qn} ${G}.` };
  if (d.s === '-') return { t: `There ${B}n't ${D}${tl}.`, pl: one ? `${P} ${nb} ${x.gs}.` : d.d === 'any' ? `${P} ${nb} ${cnt ? 'żadnych ' : ''}${G}.` : `${P} ${nb} ${d.d === 'many' ? 'wielu' : 'dużo'} ${G}.` };
  return { t: `${cap(B)} there ${D}${tl}?`, pl: cap(C2) + ' ' + (one ? `${was} ${x.sg}` : d.d === 'any' ? (cnt ? `${past ? (x.r === 'o' ? 'byli' : 'były') : 'są'} ${x.r === 'o' ? 'jacyś' : 'jakieś'} ${x.x}` : `${was} ${x.pl}`) : `${byl} ${qn} ${G}`) + '?' }; };
add({ id: 'art-there-is', t: 'Sztuka i media: there is / was', en: 'Art and media: there is / are / was / were', i: '🖼️', g: 'grammar', lv: '7–8', d: 'There are too many visitors in the gallery. Were there any sculptures yesterday? — określniki, teraz i wczoraj.', old: ['together7_quantifiers.html'], sets: [
  { n: 'Policzalne', task: 'Ułóż zdanie (➕ ➖ ❓) z tym określnikiem. now = is / are, yesterday = was / were.', f: "There is / are / was / were + … ; There isn't … ; Is there …?", pick: { d: mkD(DC), x: ART, w: WHEN }, tiles: p => [p.d, p.x, { e: '📍', en: AW[p.x.w][0], pl: AW[p.x.w][1] }, p.w], lines: p => artS(p, true) },
  { n: 'Niepoliczalne', task: 'Ułóż zdanie (➕ ➖ ❓). Z niepoliczalnymi zawsze is / was.', f: "There is / was + … ; There isn't … ; Is there …?", pick: { d: mkD(DU), x: ARTU, w: WHEN }, tiles: p => [p.d, p.x, { e: '📍', en: AW[p.x.w][0], pl: AW[p.x.w][1] }, p.w], lines: p => artS(p, false) }] });

// Restauracja
const RF = FX(fd('chips,soup,cabbage,meatballs,salad,chicken,pasta,yoghurt,rice,fish,ice cream,water,juice,coffee,tea,pizza,noodles')).concat(fd('sandwich,burger,hot dog,smoothie').map(f => Object.assign({}, f, { te: f.en, k1: 1, x: FA1[f.en] })));
const DRI = FX(fd('water,juice,coffee,tea,orange juice,milk')), RMEAL = RF.filter(f => !/^(water|juice|coffee|tea|smoothie)$/.test(f.en));
const ORDER = [{ e: '🗣️', en: 'Can I have…?', pl: 'Czy mogę prosić…?', s: x => `Can I have ${x}, please?` }, { e: '🗣️', en: "I'd like…", pl: 'Poproszę…', s: x => `I'd like ${x}, please.` }, { e: '🗣️', en: 'Could I have…?', pl: 'Czy można prosić…?', s: x => `Could I have ${x}, please?` }, { e: '🗣️', en: "I'll have…", pl: 'Wezmę…', s: x => `I'll have ${x}, please.` }, { e: '🗣️', en: 'Can I order…?', pl: 'Czy mogę zamówić…?', s: x => `Can I order ${x}, please?` }];
const WC = ['Of course. One moment, please.|Oczywiście. Chwileczkę.', 'Of course! Coming right up.|Oczywiście! Już podaję.', 'Certainly. One moment, please.|Oczywiście. Proszę chwilę poczekać.', 'Yes, of course. Right away.|Tak, oczywiście. Już podaję.'].map(x => { const [en, pl] = x.split('|'); return { en, pl, e: '🤵' }; });
const WS = ['Here you are. Enjoy your meal!|Proszę bardzo. Smacznego!', 'There you go. Enjoy your meal!|Proszę. Smacznego!'].map(x => { const [en, pl] = x.split('|'); return { en, pl, e: '🍽️' }; }), WT = ['Thank you.|Dziękuję.', 'Thank you very much.|Dziękuję bardzo.', 'Thanks a lot!|Wielkie dzięki!'].map(x => { const [en, pl] = x.split('|'); return { en, pl, e: '🙏' }; });
const ordF = o => o.en.replace(/…\??$/, m => ' …, please' + (m === '…' ? '.' : '?'));
const ordPl = (o, x) => ({ 'Can I have…?': `Czy mogę prosić ${x}?`, "I'd like…": `Poproszę ${x}.`, 'Could I have…?': `Czy można prosić ${x}?`, "I'll have…": `Wezmę ${x}.`, 'Can I order…?': `Czy mogę zamówić ${x}?` }[o.en]);
add({ id: 'restaurant', t: 'W restauracji', en: 'At the restaurant', i: '🍽️', g: 'food', lv: '4–6', d: 'Zamów jedzenie i porozmawiaj z kelnerem. Pięć sposobów zamawiania.', old: ['restaurant_dialog.html'], sets: [
  { n: 'Zamawiam', task: 'Zamów to danie. Użyj podanego początku.', f: p => ordF(p.o), pick: { o: ORDER, x: RF }, lines: p => ({ t: p.o.s(somE(p.x)), pl: ordPl(p.o, p.x.x), alt: ORDER.map(o => o.s(somE(p.x))) }) },
  { n: 'Rozmowa', task: 'A — gość, B — kelner lub kelnerka. Zagrajcie całą scenkę.', f: p => [ordF(p.o), p.c.en, p.s.en, p.t.en], pick: { o: ORDER, x: RF, c: WC, s: WS, t: WT }, tiles: p => [p.x, { e: '👤', en: 'customer', pl: 'gość' }, { e: '🤵', en: 'waiter / waitress', pl: 'kelner / kelnerka' }],
    lines: p => [{ w: 'A', t: p.o.s(somE(p.x)), pl: ordPl(p.o, p.x.x), alt: ORDER.map(o => o.s(somE(p.x))) }, { w: 'B', t: p.c.en, pl: p.c.pl, alt: WC.map(x => x.en) }, { w: 'B', t: p.s.en, pl: p.s.pl, alt: WS.map(x => x.en) }, { w: 'A', t: p.t.en, pl: p.t.pl, alt: WT.map(x => x.en) }] },
  { n: 'Danie i napój', task: 'B przyjmuje zamówienie, A zamawia danie i napój.', f: ['Are you ready to order?', "Yes. I'd like …, please.", 'Would you like anything to drink?', 'Yes, … , please.'], pick: { x: RMEAL, d: DRI }, lines: p => [{ w: 'B', t: 'Are you ready to order?', pl: 'Czy można już przyjąć zamówienie?' }, { w: 'A', t: `Yes. I'd like ${somE(p.x)}, please.`, pl: `Tak. Poproszę ${p.x.x}.` }, { w: 'B', t: 'Would you like anything to drink?', pl: 'Czy podać coś do picia?' }, { w: 'A', t: `Yes, some ${p.d.p}, please.`, pl: `Tak, poproszę ${p.d.x}.` }] }] });

// ═══════════════ 🏙️ MIASTO I ZAKUPY ═══════════════
const SHOP = T('en|e|pl|ak|x|g|r', `
toy shop|🧸|sklep z zabawkami|sklepu z zabawkami|sklepy z zabawkami|sklepów z zabawkami|m
bakery|🥖|piekarnia|piekarni|piekarnie|piekarni|f
pet shop|🐶|sklep zoologiczny|sklepu zoologicznego|sklepy zoologiczne|sklepów zoologicznych|m
sweet shop|🍬|sklep ze słodyczami|sklepu ze słodyczami|sklepy ze słodyczami|sklepów ze słodyczami|m
shoe shop|👟|sklep z butami|sklepu z butami|sklepy z butami|sklepów z butami|m
clothes shop|👗|sklep z ubraniami|sklepu z ubraniami|sklepy z ubraniami|sklepów z ubraniami|m
bookshop|📚|księgarnia|księgarni|księgarnie|księgarni|f
school|🏫|szkoła|szkoły|szkoły|szkół|f
hospital|🏥|szpital|szpitala|szpitale|szpitali|m
restaurant|🍽️|restauracja|restauracji|restauracje|restauracji|f
hotel|🏨|hotel|hotelu|hotele|hoteli|m
train station|🚉|dworzec kolejowy|dworca kolejowego|dworce kolejowe|dworców kolejowych|m
post office|📮|poczta|poczty|poczty|poczt|f
supermarket|🛒|supermarket|supermarketu|supermarkety|supermarketów|m
sports centre|⚽|centrum sportowe|centrum sportowego|centra sportowe|centrów sportowych|n
chemist's|💊|apteka|apteki|apteki|aptek|f`);
SHOP.forEach(x => { x.p = x.en === "chemist's" ? "chemist's" : pl(x.en); x.a = a(x.en); });
const STR = 'New,Old,Toy,Pink,Bakery,Cat,Dog,Kids,Cabbage,Butterfly,Owl,English,Rabbit,Bank,Train,Clock,Ship,Flag,Ladybird,Snake,Telephone,Green'.split(',').map(s => ({ en: s + ' Street', e: '🪧', pl: 'ulica ' + s + ' Street' }));
const N14 = range(1, 4).map(n => ({ n, e: ['1️⃣', '2️⃣', '3️⃣', '4️⃣'][n - 1], en: n === 1 ? 'one' : num(n), pl: String(n) }));
const onStr = L => L.map(x => x.replace(/ in (\w+ Street)/, ' on $1'));
add({ id: 'shops', t: 'Szukam sklepu', en: 'Shops: I’m looking for…', i: '🏪', g: 'town', lv: '4–6', d: 'I’m looking for a bakery. There are two toy shops in Cat Street. Pytanie o drogę.', old: ['shops_speaking_generator.html'], sets: [
  { n: 'Szukam…', task: 'Powiedz, że szukasz tego miejsca.', f: "I'm looking for a …", pick: { s: SHOP, x: [{ e: '🔎', en: 'looking for', pl: 'szukam' }] }, tiles: p => [p.x, p.s], lines: p => ({ t: `I'm looking for ${p.s.a}.`, pl: `Szukam ${p.s.ak}.` }) },
  { n: 'Na ulicy jest…', task: 'Powiedz, ile ich jest na tej ulicy.', f: 'There is a … / There are two … in … Street.', pick: { n: N14, s: SHOP, u: STR }, ok: p => !(p.s.en === "chemist's" && p.n.n > 1), lines: p => { const t = p.n.n === 1 ? `There is ${p.s.a} in ${p.u.en}.` : `There are ${p.n.en} ${p.s.p} in ${p.u.en}.`; return { t, pl: `Na ulicy ${p.u.en} ${low(cntPl(p.n.n, p.s.pl, p.s.x, p.s.g)).replace('jest 1 ', 'jest ')}.`, alt: onStr([t]).concat(p.n.n === 1 ? [`There is one ${p.s.en} in ${p.u.en}.`] : []), soft: [p.u.en.split(' ')[0]] }; } },
  { n: 'Rozmowa na ulicy', task: 'A szuka miejsca, B pomaga.', f: ["Excuse me, I'm looking for a …", "There's a … in … Street.", 'Thank you very much.', "You're welcome."], pick: { s: SHOP, u: STR }, lines: p => [{ w: 'A', t: `Excuse me, I'm looking for ${p.s.a}.`, pl: `Przepraszam, szukam ${p.s.ak}.` }, { w: 'B', t: `There's ${p.s.a} in ${p.u.en}.`, pl: `Na ulicy ${p.u.en} jest ${p.s.pl}.`, alt: [`There's ${p.s.a} on ${p.u.en}.`], soft: [p.u.en.split(' ')[0]] }, { w: 'A', t: 'Thank you very much.', pl: 'Dziękuję bardzo.', alt: ['Thank you.', 'Thanks a lot.'] }, { w: 'B', t: "You're welcome.", pl: 'Nie ma za co.', alt: ['No problem.'] }] },
  { n: 'Czy jest tu…?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Is there a … near here?', "Yes, there is. / No, there isn't."], pick: { s: SHOP, y: YN }, lines: p => [{ w: 'A', t: `Is there ${p.s.a} near here?`, pl: `Czy w pobliżu jest ${p.s.pl}?` }, { w: 'B', t: p.y.y ? 'Yes, there is.' : "No, there isn't.", pl: p.y.y ? 'Tak, jest.' : 'Nie, nie ma.' }] }] });

const TOWN = T('en|e|pl|go|g', `
aquarium|🐠|oceanarium|do oceanarium|oceanarium
park|🌳|park|do parku|parku
funfair|🎡|wesołe miasteczko|do wesołego miasteczka|wesołego miasteczka
swimming pool|🏊|basen|na basen|basenu
ice rink|⛸️|lodowisko|na lodowisko|lodowiska
zoo|🦁|zoo|do zoo|zoo
beach|🏖️|plaża|na plażę|plaży
water park|🌊|park wodny|do parku wodnego|parku wodnego
cinema|🎬|kino|do kina|kina
museum|🏛️|muzeum|do muzeum|muzeum
sports centre|🏟️|centrum sportowe|do centrum sportowego|centrum sportowego
library|📚|biblioteka|do biblioteki|biblioteki
shopping centre|🛍️|centrum handlowe|do centrum handlowego|centrum handlowego
café|☕|kawiarnia|do kawiarni|kawiarni`);
TOWN.forEach(x => { x.a = a(x.en); });
const REPLY = T('en|pl|e', `Great idea!|Świetny pomysł!|👍
Yes, let's go!|Tak, chodźmy!|🏃
No, thanks. I'm tired.|Nie, dzięki. Nie mam siły.|😴`);
const SAFE = T('en|pl|e', `Stop!|Zatrzymaj się!|🛑
Stand on the pavement.|Stań na chodniku.|🧍
Look left.|Spójrz w lewo.|👈
Look right.|Spójrz w prawo.|👉
Listen.|Słuchaj.|👂
Cross the road.|Przejdź przez ulicę.|🚶
Don't cross the road!|Nie przechodź przez ulicę!|🚫
Wait for the green light.|Poczekaj na zielone światło.|🟢`);
add({ id: 'town', t: 'W mieście', en: 'In our town: Is there…? Let’s go to…!', i: '🎡', g: 'town', lv: '1–3', d: 'Miejsca w mieście: Is there a zoo? Let’s go to the park! I want to go to the beach. Bezpieczne przechodzenie przez ulicę.', old: ['tiger2_town_speaking.html', 'bugsteam2_town_speaking.html'], sets: [
  { n: 'Is there…?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Is there a … in town?', "Yes, there is. / No, there isn't."], pick: { x: TOWN, y: YN }, lines: p => [{ w: 'A', t: `Is there ${p.x.a} in town?`, pl: `Czy w mieście jest ${p.x.pl}?`, alt: [`Is there ${p.x.a}?`, `Is there ${p.x.a} in your town?`] }, { w: 'B', t: p.y.y ? 'Yes, there is.' : "No, there isn't.", pl: p.y.y ? 'Tak, jest.' : 'Nie, nie ma.' }] },
  { n: "Let's go!", task: 'A proponuje, B odpowiada.', f: ["Let's go to the …!", "Great idea! / Yes, let's go! / No, thanks. …"], pick: { x: TOWN, r: REPLY }, lines: p => [{ w: 'A', t: `Let's go to the ${p.x.en}!`, pl: `Chodźmy ${p.x.go}!` }, { w: 'B', t: p.r.en, pl: p.r.pl, alt: REPLY.map(r => r.en) }] },
  { n: 'Do you want to…?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Do you want to go to the …?', "Yes, I do. / No, I don't."], pick: { x: TOWN, y: YN }, lines: p => [{ w: 'A', t: `Do you want to go to the ${p.x.en}?`, pl: `Czy chcesz iść ${p.x.go}?` }, { w: 'B', t: p.y.y ? 'Yes, I do.' : "No, I don't.", pl: p.y.y ? 'Tak, chcę.' : 'Nie, nie chcę.' }] },
  { n: 'I want to go to…', task: 'Powiedz, dokąd chcesz iść.', f: 'I want to go to the …', pick: { x: TOWN }, lines: p => ({ t: `I want to go to the ${p.x.en}.`, pl: `Chcę iść ${p.x.go}.` }) },
  { n: 'W naszym mieście', task: 'Powiedz, co jest w naszym mieście.', f: "In our town, there's a … and a …", pick: { x: TOWN, z: TOWN }, ok: p => p.x !== p.z, lines: p => ({ t: `In our town, there's ${p.x.a} and ${p.z.a}.`, pl: `W naszym mieście jest ${p.x.pl} i ${p.z.pl}.` }) },
  { n: 'Przez ulicę', task: 'Powiedz tę zasadę bezpiecznego przechodzenia przez ulicę.', f: 'Stop! · Look … · Listen. · Stand on the …', pick: { s: SAFE }, tiles: p => [{ e: p.s.e, en: '', pl: p.s.pl }], lines: p => ({ t: p.s.en, pl: p.s.pl }) }] });

// Present Perfect: ever / never / already / just — sklepy i zakupy
const PLP = { byl: 'był', kupowal: 'kupował', kupil: 'kupił', wydawal: 'wydawał', wydal: 'wydał', oddawal: 'oddawał', oddal: 'oddał', placil: 'płacił', zaplacil: 'zapłacił', ogladal: 'oglądał' };
const past = (st, p) => { const s = PLP[st], f = p.pr === 'she' ? s + 'a' : null, m = s.slice(0, -1) + 'li', w = s + 'y'; return p.ix === 0 ? `${s}em / ${s}am` : p.ix === 1 ? `${s}eś / ${s}aś` : p.ix === 2 ? f || s : p.ix === 3 ? `${m}śmy / ${w}śmy` : m; };
const SPL = T('en|e|pl|loc|m1|m2|c1|c2', `
baker's|🥖|piekarnia|w piekarni|W torbie są świeże bułki.|Pachnie świeżym chlebem.|Piekarnia jest teraz zamknięta.|W torbie nie ma pieczywa.
chemist's|💊|apteka|w aptece|W ręku jest recepta od lekarza.|Potrzebne są leki na przeziębienie.|Apteka otwiera się dopiero za godzinę.|Leki są już w domu.
corner shop|🏪|sklep osiedlowy|w sklepie osiedlowym|Skończyło się mleko.|Brakuje chleba na kolację.|Sklep jest po drugiej stronie miasta.|Lodówka jest pełna.
florist's|🌸|kwiaciarnia|w kwiaciarni|Jutro są urodziny babci.|Potrzebny jest bukiet róż.|Kwiaciarnia jest zamknięta o tej porze.|To uczulenie na kwiaty!
greengrocer's|🥦|warzywniak|w warzywniaku|Potrzebne są warzywa na zupę.|W torbie jest dużo jabłek.|Warzywniak jest dziś zamknięty.|W domu nikt nie je warzyw.
newsagent's|📰|kiosk z gazetami|w kiosku z gazetami|Na stole leży nowa gazeta.|Brakuje najnowszej krzyżówki.|Kiosk jest zamknięty w niedzielę.|Wiadomości można czytać w telefonie.`);
// pp — z „have”, ing — z „must be”, i — kto co robił (ever), n — przeczenie, d — zrobione; t — teraźniejszy, tn — przeczenie
const SVB = [
  { en: 'buy something online', e: '💻', pp: 'bought something online', ing: 'buying something online', pl: 'kupować przez internet', i: p => past('kupowal', p) + ' coś przez internet', n: p => 'nie ' + past('kupowal', p) + ' niczego przez internet', d: p => past('kupil', p) + ' coś przez internet', t: 'kupuję coś przez internet', tn: 'kupować niczego przez internet', m1: 'Na ekranie jest przycisk „Kup teraz”.', c1: 'Nie działa internet.' },
  { en: 'buy something second-hand', e: '♻️', pp: 'bought something second-hand', ing: 'buying something second-hand', pl: 'kupować używane rzeczy', i: p => past('kupowal', p) + ' coś używanego', n: p => 'nie ' + past('kupowal', p) + ' niczego używanego', d: p => past('kupil', p) + ' coś używanego', t: 'kupuję coś używanego', tn: 'kupować niczego używanego', m1: 'To targ z używanymi rzeczami.', c1: 'W tym sklepie wszystko jest nowe.' },
  { en: 'go window-shopping', e: '🪟', pp: 'been window-shopping', ing: 'window-shopping', pl: 'oglądać wystawy sklepowe', i: p => past('ogladal', p) + ' wystawy sklepowe', n: p => 'nie ' + past('ogladal', p) + ' wystaw sklepowych', d: p => past('ogladal', p) + ' wystawy sklepowe', t: 'oglądam wystawy sklepowe', tn: 'oglądać wystaw sklepowych', m1: 'To długi spacer obok sklepów, ale bez zakupów.', c1: 'Wszystkie sklepy są daleko stąd.' },
  { en: 'spend money on clothes', e: '👗', pp: 'spent money on clothes', ing: 'spending money on clothes', pl: 'wydawać pieniądze na ubrania', i: p => past('wydawal', p) + ' pieniądze na ubrania', n: p => 'nie ' + past('wydawal', p) + ' pieniędzy na ubrania', d: p => past('wydal', p) + ' pieniądze na ubrania', t: 'wydaję pieniądze na ubrania', tn: 'wydawać pieniędzy na ubrania', m1: 'Szafa jest pełna nowych ubrań.', c1: 'Kieszonkowe już się skończyło.' },
  { en: 'take something back to the shop', e: '👟', pp: 'taken something back to the shop', ing: 'taking something back to the shop', pl: 'oddawać coś do sklepu', i: p => past('oddawal', p) + ' coś do sklepu', n: p => 'nie ' + past('oddawal', p) + ' niczego do sklepu', d: p => past('oddal', p) + ' coś do sklepu', t: 'oddaję coś do sklepu', tn: 'oddawać niczego do sklepu', m1: 'Nowe buty są za małe.', c1: 'Nie ma paragonu.' },
  { en: 'pay by credit card', e: '💳', pp: 'paid by credit card', ing: 'paying by credit card', pl: 'płacić kartą kredytową', i: p => past('placil', p) + ' kartą kredytową', n: p => 'nie ' + past('placil', p) + ' kartą kredytową', d: p => past('zaplacil', p) + ' kartą kredytową', t: 'płacę kartą kredytową', tn: 'płacić kartą kredytową', m1: 'W portfelu nie ma gotówki.', c1: 'Ten sklep nie przyjmuje kart.' },
  { en: 'pay for the shopping', e: '🛒', pp: 'paid for the shopping', ing: 'paying for the shopping', pl: 'płacić za zakupy', i: p => past('placil', p) + ' za zakupy', n: p => 'nie ' + past('placil', p) + ' za zakupy', d: p => past('zaplacil', p) + ' za zakupy', t: 'płacę za zakupy', tn: 'płacić za zakupy', m1: 'Pełny koszyk stoi przy kasie.', c1: 'Portfel został w samochodzie.' },
  { en: 'pay in cash', e: '💵', pp: 'paid in cash', ing: 'paying in cash', pl: 'płacić gotówką', i: p => past('placil', p) + ' gotówką', n: p => 'nie ' + past('placil', p) + ' gotówką', d: p => past('zaplacil', p) + ' gotówką', t: 'płacę gotówką', tn: 'płacić gotówką', m1: 'Karta została w domu.', c1: 'W portfelu nie ma ani grosza.' }];
const PPAT = [{ k: 'ever', e: '❓', en: 'ever', pl: 'kiedyś' }, { k: 'never', e: '🚫', en: 'never', pl: 'nigdy' }, { k: 'already', e: '✅', en: 'already', pl: 'już' }, { k: 'just', e: '⚡', en: 'just', pl: 'właśnie' }];
const PPS = [I, YOU, HE, SHE, WE, THEY].concat(by(NAMES, 'Tom,Emma')), plW = p => (NAMES.includes(p) || p.ix > 1 && p.ix !== 3 ? p.pl + ' ' : '');
const perf = (p, k, pp, di, dn, dd) => { const H = has(p), S = p.en; return k === 'ever' ? { t: `${cap(H)} ${p.mid} ever ${pp}?`, pl: `Czy ${plW(p) ? p.plq + ' ' : ''}kiedyś ${di(p)}?`, soft: soft(p) } : k === 'never' ? { t: `${S} ${H} never ${pp}.`, pl: cap(`${plW(p)}nigdy ${dn(p)}.`), soft: soft(p) } : { t: `${S} ${H} ${k} ${pp}.`, pl: cap(`${plW(p)}${k === 'just' ? 'właśnie' : 'już'} ${dd(p)}.`), soft: soft(p) }; };
add({ id: 'shops-perfect', t: 'Zakupy: ever, never, already, just', en: 'Shopping: Present Perfect', i: '🛍️', g: 'town', lv: '7–8', d: 'Have you ever paid in cash? She has just been to the baker’s. — Present Perfect ze sklepami.', old: ['present_perfect_speaking.html'], sets: [
  { n: 'Sklepy', task: 'Ułóż zdanie w Present Perfect: have / has been to…', f: 'Have … ever been to …? / … have / has never / already / just been to …', pick: { k: PPAT, p: PPS, x: SPL }, tiles: p => [p.k, p.p, Object.assign({}, p.x, { te: "the " + p.x.en })], lines: p => { const b = q => past('byl', q) + ' ' + p.x.loc; return perf(p.p, p.k.k, `been to the ${p.x.en}`, b, q => 'nie ' + b(q), b); } },
  { n: 'Zakupy', task: 'Ułóż zdanie w Present Perfect. Pamiętaj o 3. formie czasownika.', f: 'Have … ever + 3. forma? / … have / has never / already / just + 3. forma', pick: { k: PPAT, p: PPS, x: SVB }, tiles: p => [p.k, p.p, { e: p.x.e, en: p.x.en, pl: p.x.pl }], lines: p => perf(p.p, p.k.k, p.x.pp, p.x.i, p.x.n, p.x.d) }] });
const MCP = [YOU, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma,My mum,My dad')), MC = [{ y: 1, e: '✅', en: 'must', pl: 'na pewno' }, { y: 0, e: '❌', en: "can't", pl: 'to niemożliwe' }];
const HINT = ['m1', 'm2'];
add({ id: 'shops-must-cant', t: 'Na pewno / to niemożliwe', en: 'Must be / can’t be (certainty)', i: '🕵️', g: 'town', lv: '7–8', d: 'Wskazówka i wniosek: She must be at the baker’s. He can’t be paying in cash.', old: ['must_cant_speaking.html'], sets: [
  { n: 'Gdzie jest?', task: 'Przeczytaj wskazówkę i wyciągnij wniosek: must be / can’t be at…', f: "… must be at the … / … can't be at the …", pick: { m: MC, p: MCP, x: SPL, h: [{ i: 1 }, { i: 2 }] }, tiles: p => [{ e: '💡', en: '', pl: p.x[(p.m.y ? 'm' : 'c') + p.h.i] }, p.p, p.x, p.m], lines: p => { const q = p.p; return { t: `${q.en} ${p.m.y ? 'must' : "can't"} be at the ${p.x.en}.`, pl: p.m.y ? `${plW(q)}na pewno ${beP(q)} ${p.x.loc}.`.replace(/^./, c => c.toUpperCase()) : `${plW(q)}nie ${plv('mogę', q.ix)} być ${p.x.loc}.`.replace(/^./, c => c.toUpperCase()), soft: soft(q) }; }, tip: 'must = na pewno tak · can’t = to niemożliwe' },
  { n: 'Co robi?', task: 'Przeczytaj wskazówkę i wyciągnij wniosek: must be / can’t be + -ing.', f: "… must be …ing / … can't be …ing", pick: { m: MC, p: MCP, x: SVB }, tiles: p => [{ e: '💡', en: '', pl: p.m.y ? p.x.m1 : p.x.c1 }, p.p, { e: p.x.e, en: p.x.en, pl: p.x.pl }, p.m], lines: p => { const q = p.p; return { t: `${q.en} ${p.m.y ? 'must' : "can't"} be ${p.x.ing}.`, pl: cap(p.m.y ? `${plW(q)}na pewno ${plv(p.x.t, q.ix)}.` : `${plW(q)}nie ${plv('mogę', q.ix)} ${p.x.tn}.`), soft: soft(q) }; }, tip: 'be + -ing, bo to dzieje się teraz' }] });

// Rzeczy i ubrania: whose, how much, have got. r — rodzaj (m, f, pl = tylko liczba mnoga), min–max — sensowna cena
const IT = T('en|e|sg|x|r|lo|hi|cat|ak', `
charger|🔌|ładowarka|ładowarki|f|5|25|t|ładowarkę
comb|💇|grzebień|grzebienie|m|1|5|t|grzebień
hairbrush|🪮|szczotka do włosów|szczotki do włosów|f|3|15|t|szczotkę do włosów
headphones|🎧|słuchawki|słuchawki|pl|10|150|t|słuchawki
key|🔑|klucz|klucze|m|1|10|t|klucz
memory stick|💾|pendrive|pendrive'y|m|4|30|t|pendrive
purse|👛|portmonetka|portmonetki|f|8|40|t|portmonetkę
remote|📺|pilot|piloty|m|5|30|t|pilota
smartphone|📱|smartfon|smartfony|m|80|500|t|smartfon
umbrella|☂️|parasol|parasole|m|5|30|t|parasol
wallet|💼|portfel|portfele|m|8|60|t|portfel
cap|🧢|czapka z daszkiem|czapki z daszkiem|f|5|25|c|czapkę z daszkiem
dress|👗|sukienka|sukienki|f|15|90|c|sukienkę
jacket|🧥|kurtka|kurtki|f|25|150|c|kurtkę
sandals|🩴|sandały|sandały|pl|10|45|c|sandały
shirt|👔|koszula|koszule|f|12|50|c|koszulę
shoes|👞|buty|buty|pl|20|120|c|buty
shorts|🩳|krótkie spodenki|krótkie spodenki|pl|8|35|c|krótkie spodenki
skirt|👗|spódnica|spódnice|f|12|50|c|spódnicę
socks|🧦|skarpetki|skarpetki|pl|2|12|c|skarpetki
sweater|🧶|sweter|swetry|m|15|70|c|sweter
trainers|👟|buty sportowe|buty sportowe|pl|25|140|c|buty sportowe
trousers|👖|spodnie|spodnie|pl|15|70|c|spodnie
T-shirt|👕|koszulka|koszulki|f|5|30|c|koszulkę`);
IT.forEach(x => { x.o = x.r === 'pl'; x.p = x.o ? x.en : pl(x.en); x.pl = x.sg; x.lo = +x.lo; x.hi = +x.hi; x.a = x.o ? x.en : a(x.en); });
const IT2 = IT.flatMap(x => x.o ? [Object.assign({ m: 1 }, x)] : [Object.assign({ m: 0 }, x), Object.assign({}, x, { m: 1, te: x.p, tp: x.x, e: x.e + x.e })]);
const CURS = { '£': ['pound', 'pounds', 'pence', 'funt', 'funty', 'funtów', 'pensów'], $: ['dollar', 'dollars', 'cents', 'dolar', 'dolary', 'dolarów', 'centów'], '€': ['euro', 'euros', 'cents', 'euro', 'euro', 'euro', 'centów'] };
const PRI = (from, to, step, cs, cur) => range(from, to, step).flatMap(n => cs.map(c => { const C = CURS[cur], w = `${num(n)} ${C[n === 1 ? 0 : 1]}`, cw = c ? num(c) : ''; return { n, c, big: cur + n + (c ? '.' + (c < 10 ? '0' : '') + c : ''), w: w + (c ? ' ' + cw : ''), al: c ? [`${w} ${cw} ${C[2]}`, `${w} and ${cw} ${C[2]}`, `${num(n)} ${cw}`] : [], pl: `${n} ${plN(n, C[3], C[4], C[5])}${c ? ' ' + c : ''}`, en: '', te: '', tp: '' }; }));
const prSet = (n, P, extra) => Object.assign({ n, task: 'A pyta o cenę (is / are!), B odpowiada: It’s… / They’re…', f: ['How much is this / are these …?', "It's … / They're …"], pick: { x: IT2, p: P }, ok: p => p.p.n >= p.x.lo && p.p.n <= p.x.hi, tiles: p => [p.x, Object.assign({}, p.p, { e: '🏷️' })],
  lines: p => { const m = p.x.m; return [{ w: 'A', t: m ? `How much are these ${p.x.p}?` : `How much is this ${p.x.en}?`, pl: m ? `Ile kosztują te ${p.x.x}?` : `Ile kosztuje ${p.x.r === 'f' ? 'ta' : 'ten'} ${p.x.sg}?`, alt: [m ? `How much are the ${p.x.p}?` : `How much is the ${p.x.en}?`, m ? `How much are those ${p.x.p}?` : `How much is that ${p.x.en}?`] }, { w: 'B', t: `${m ? "They're" : "It's"} ${p.p.w}.`, pl: `${m ? 'Kosztują' : 'Kosztuje'} ${p.p.pl}.`, alt: p.p.al.map(z => `${m ? "They're" : "It's"} ${z}.`) }]; } }, extra);
add({ id: 'how-much', t: 'Ile to kosztuje?', en: 'How much is this? How much are these?', i: '💷', g: 'town', lv: '4–6', d: 'Pytanie o cenę i odpowiedź w funtach, dolarach i euro: It’s twenty pounds fifty.', old: [], more: [['how-much-price.html', 'Ile to kosztuje? (sklep z cenami, układanie i słuchanie)']], sets: [prSet('Do £20', PRI(1, 20, 1, [0], '£')), prSet('Z pensami', PRI(1, 20, 1, [50, 99, 25], '£')), prSet('Do £100', PRI(20, 100, 5, [0, 99], '£')), prSet('Do £500', PRI(100, 500, 10, [0], '£').filter(x => x.n > 100 || 1)), prSet('Dolary', PRI(2, 60, 3, [0, 50], '$')), prSet('Euro', PRI(2, 60, 3, [0, 50], '€')),
  { n: 'W sklepie', task: 'Zagrajcie rozmowę w sklepie: A — klient lub klientka, B — sprzedawca lub sprzedawczyni.', f: ['Can I help you?', "Yes. How much is this / are these …?", "It's … / They're …", "OK. I'll take it / them."], pick: { x: IT2, p: PRI(2, 60, 1, [0, 50], '£') }, ok: p => p.p.n >= p.x.lo && p.p.n <= p.x.hi, tiles: p => [p.x, Object.assign({}, p.p, { e: '🏷️' })], lines: p => { const m = p.x.m; return [{ w: 'B', t: 'Can I help you?', pl: 'W czym mogę pomóc?' }, { w: 'A', t: m ? `Yes. How much are these ${p.x.p}?` : `Yes. How much is this ${p.x.en}?`, pl: m ? `Tak. Ile kosztują te ${p.x.x}?` : `Tak. Ile kosztuje ${p.x.r === 'f' ? 'ta' : 'ten'} ${p.x.sg}?` }, { w: 'B', t: `${m ? "They're" : "It's"} ${p.p.w}.`, pl: `${m ? 'Kosztują' : 'Kosztuje'} ${p.p.pl}.`, alt: p.p.al.map(z => `${m ? "They're" : "It's"} ${z}.`) }, { w: 'A', t: m ? "OK. I'll take them." : "OK. I'll take it.", pl: m ? 'Dobrze, wezmę je.' : `Dobrze, wezmę ${p.x.r === 'f' ? 'ją' : 'go'}.` }]; } }] });

// ═══════════════ 🐾 ZWIERZĘTA ═══════════════
const EL = T('en|p|e|pl|eats|lives', `
lizard||🦎|jaszczurki|insects|desert
rhino||🦏|nosorożce|grass,fruit|grasslands
shark||🦈|rekiny|meat,fish|sea
gorilla||🦍|goryle|fruit,vegetables,insects|jungle
kangaroo|kangaroos|🦘|kangury|grass,vegetables|grasslands
cheetah||🐆|gepardy|meat|grasslands
whale||🐋|wieloryby|fish|sea
tiger||🐅|tygrysy|meat,fish|jungle
elephant||🐘|słonie|fruit,vegetables,grass|grasslands
crocodile||🐊|krokodyle|meat,fish|river
camel||🐫|wielbłądy|grass|desert
hippo||🦛|hipopotamy|grass|river`);
EL.forEach(x => { x.p = x.p || pl(x.en); x.te = x.p; });
const EF = T('en|e|pl|g', `fruit|🍎|owoce|owoców
vegetables|🥕|warzywa|warzyw
meat|🍖|mięso|mięsa
fish|🐟|ryby|ryb
insects|🐛|owady|owadów
grass|🌿|trawę|trawy`), EPL = T('en|e|pl|loc', `jungle|🌴|dżungla|w dżungli
desert|🏜️|pustynia|na pustyni
sea|🌊|morze|w morzu
grasslands|🌾|sawanna|na sawannie
river|🏞️|rzeka|w rzece`);
const EAMB = { rhino: 'vegetables', kangaroo: 'fruit', whale: 'insects', elephant: '', camel: 'vegetables,fruit', hippo: 'vegetables,fruit', tiger: '', gorilla: 'grass', lizard: 'fruit,vegetables,meat' };
const wantE = L => (L.length > 2 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L.join(' and '));
const eF = k => EF.find(f => f.en === k);
add({ id: 'animals-eat-live', t: 'Co jedzą? Gdzie żyją?', en: 'Do tigers eat meat? Do they live in the jungle?', i: '🐅', g: 'animals', lv: '1–3', d: 'Pytania o jedzenie i miejsce życia zwierząt. Yes, they do. / No, they don’t. They eat…', old: ['bugs3_animals_eat_live.html'], sets: [
  { n: 'Co jedzą? (eat)', task: 'A pyta, B odpowiada zgodnie z prawdą.', f: ['Do … eat …?', "Yes, they do. They eat … / No, they don't. They eat …"], pick: { a: EL, f: EF }, ok: p => !(EAMB[p.a.en] || '').split(',').includes(p.f.en), lines: p => { const E = p.a.eats.split(','), y = E.includes(p.f.en); return [{ w: 'A', t: `Do ${p.a.p} eat ${p.f.en}?`, pl: `Czy ${p.a.pl} jedzą ${p.f.pl}?` }, { w: 'B', t: y ? `Yes, they do. They eat ${p.f.en}.` : `No, they don't. They eat ${wantE(E)}.`, pl: y ? `Tak. Jedzą ${p.f.pl}.` : `Nie. Jedzą ${E.map(k => eF(k).pl).join(', ').replace(/, ([^,]*)$/, ' i $1')}.`, alt: [y ? 'Yes, they do.' : "No, they don't."] }]; } },
  { n: 'Gdzie żyją? (live in)', task: 'A pyta, B odpowiada zgodnie z prawdą.', f: ['Do … live in the …?', "Yes, they do. They live in the … / No, they don't. They live in the …"], pick: { a: EL, f: EPL }, ok: p => !(/tiger|crocodile|hippo/.test(p.a.en) && /river|grasslands/.test(p.f.en) && p.a.lives !== p.f.en) && !(p.a.en === 'gorilla' && p.f.en === 'grasslands') && !(p.a.en === 'lizard' && p.f.en !== 'desert' && p.f.en !== 'sea') && !(p.a.en === 'elephant' && p.f.en === 'jungle'), lines: p => { const y = p.a.lives === p.f.en, L = EPL.find(x => x.en === p.a.lives); return [{ w: 'A', t: `Do ${p.a.p} live in the ${p.f.en}?`, pl: `Czy ${p.a.pl} żyją ${p.f.loc}?`, alt: p.f.en === 'grasslands' ? [`Do ${p.a.p} live in grasslands?`] : [] }, { w: 'B', t: y ? `Yes, they do. They live in the ${L.en}.` : `No, they don't. They live in the ${L.en}.`, pl: `${y ? 'Tak' : 'Nie'}. Żyją ${L.loc}.`, alt: [y ? 'Yes, they do.' : "No, they don't."] }]; } }] });

const AFD = T('en|e|x|g', `honey|🍯|miód|miodu
worms|🪱|robaki|robaków
meat|🥩|mięso|mięsa
bones|🦴|kości|kości
grass|🌿|trawę|trawy
bananas|🍌|banany|bananów
fish|🐟|ryby|ryb
carrots|🥕|marchewki|marchewek
cheese|🧀|ser|sera
bread|🍞|chleb|chleba
leaves|🍃|liście|liści
peppers|🫑|paprykę|papryki
apples|🍎|jabłka|jabłek
milk|🥛|mleko|mleka
pizza|🍕|pizzę|pizzy`); AFD.forEach(x => { x.pl = x.x; });
// [zwierzę, co lubi, czego na pewno nie je]
const AFL = T('en|e|pl|f|no', `
bear|🐻|niedźwiedź|honey|grass,cheese,peppers
chick|🐥|kurczątko|worms|pizza,bones,milk
crocodile|🐊|krokodyl|meat|carrots,bananas,apples,grass,cheese,bread,leaves
dog|🐶|pies|bones|leaves,peppers,bananas,grass
goat|🐐|koza|grass|meat,fish,bones,worms
lion|🦁|lew|meat|carrots,leaves,bananas,apples,bread,peppers,cheese
monkey|🐒|małpa|bananas|bones,fish,meat,cheese
penguin|🐧|pingwin|fish|carrots,bananas,grass,honey,bread,leaves,apples
rabbit|🐰|królik|carrots|meat,fish,bones,worms,honey
mouse|🐭|mysz|cheese|bones,leaves,grass,peppers`);
const nieA = f => (/^(koza|małpa|mysz)$/.test(f) ? 'Ona' : f === 'kurczątko' ? 'Ono' : 'On');
add({ id: 'animals-food', t: 'Co lubi miś?', en: 'The bear likes honey. It doesn’t like…', i: '🐻', g: 'animals', lv: '1–3', d: 'Trzy krótkie zdania o zwierzęciu: likes, doesn’t like, eats.', old: ['speaking_cards_animals.html'], sets: [
  { n: 'Karty zwierząt', task: 'Powiedz trzy zdania o tym zwierzęciu.', f: ['The … likes …', "It doesn't like …", 'It eats …'], pick: { a: AFL, x: AFD }, ok: p => p.a.no.split(',').includes(p.x.en), tiles: p => { const f = AFD.find(x => x.en === p.a.f); return [p.a, Object.assign({}, f, { e: '❤️' + f.e }), Object.assign({}, p.x, { e: '🚫' + p.x.e })]; },
    lines: p => { const f = AFD.find(x => x.en === p.a.f), q = nieA(p.a.pl); return [{ t: `The ${p.a.en} likes ${f.en}.`, pl: `${cap(p.a.pl)} lubi ${f.x}.`, alt: [`${cap(a(p.a.en))} likes ${f.en}.`] }, { t: `It doesn't like ${p.x.en}.`, pl: `${q} nie lubi ${p.x.g}.` }, { t: `It eats ${f.en}.`, pl: `${q} je ${f.x}.` }]; } },
  { n: 'Pytania', task: 'A pyta o zwierzę, B odpowiada.', f: ['Does the … like …?', "Yes, it does. / No, it doesn't."], pick: { a: AFL, x: AFD }, ok: p => p.a.no.split(',').includes(p.x.en) || p.a.f === p.x.en, lines: p => { const y = p.a.f === p.x.en; return [{ w: 'A', t: `Does the ${p.a.en} like ${p.x.en}?`, pl: `Czy ${p.a.pl} lubi ${p.x.x}?` }, { w: 'B', t: y ? 'Yes, it does.' : "No, it doesn't.", pl: y ? 'Tak.' : 'Nie.' }]; } }] });

const PETS = by(ANI, 'rabbit,fish,turtle,hamster,parrot,mouse,frog,snake,dog,cat,horse,spider').concat(T('en|e|pl|ak', `kitten|🐈|kotek|kotka
puppy|🐶|szczeniak|szczeniaka
lizard|🦎|jaszczurka|jaszczurkę
bird|🐦|ptak|ptaka`)); PETS.forEach(x => { x.a = a(x.en); });
const PETP = [HE, SHE].concat(T('en|e|pr', `Emma|👧|she
Oliver|👦|he
Sophie|👧🏼|she
Jack|👦🏼|he
Zoe|👧🏾|she
Theo|👦🏾|he
Lily|👩‍🦰|she
Max|👨‍🦱|he
Amy|👧🏻|she
Tom|👦🏻|he`).map(x => Object.assign(x, { n: 3, ix: 2, pl: x.en, plq: x.en, mid: x.en })));
const petS = p => (p === HE || p === SHE ? [] : [p.en]), PETG = { fish: 'rybki', mouse: 'myszy' }, gpet = x => (PETG[x.en] || (/ę$/.test(x.ak) ? x.ak.slice(0, -1).replace(/g$/, 'gi').replace(/k$/, 'ki').replace(/b$/, 'by') + (/[gkb]ę$/.test(x.ak) ? '' : 'y') : x.ak)).replace(/lówy$/, 'li');
add({ id: 'pet', t: 'Czy ma zwierzątko?', en: 'Has he got a pet?', i: '🐹', g: 'animals', lv: '1–3', d: 'Has she got a rabbit? Yes, she has. / No, she hasn’t.', old: [], more: [['has_he_got_a_pet.html', 'Has he / she got a pet? — zgadnij, jakie zwierzątko jest w pudełku']], sets: [
  { n: 'On / ona', task: 'A pyta o zwierzątko tej osoby, B odpowiada: ✅ / ❌.', f: ['Has he / she got a …?', "Yes, he / she has. He / She has got a … / No, he / she hasn't."], pick: { p: PETP, x: PETS, y: YN }, tiles: p => [p.p, p.x, p.y], lines: p => { const S = cap(p.p.pr); return [{ w: 'A', t: `Has ${p.p.pr} got ${p.x.a}?`, pl: `Czy ${p.p.pr === 'he' ? 'on' : 'ona'} ma ${p.x.ak}?`, alt: petS(p.p).length ? [`Has ${p.p.en} got ${p.x.a}?`] : [], soft: petS(p.p) }, p.y.y ? { w: 'B', t: `Yes, ${p.p.pr} has. ${S} has got ${p.x.a}.`, pl: `Tak. Ma ${p.x.ak}.`, alt: [`Yes, ${p.p.pr} has.`] } : { w: 'B', t: `No, ${p.p.pr} hasn't. ${S} hasn't got ${p.x.a}.`, pl: `Nie. Nie ma ${gpet(p.x)}.`, alt: [`No, ${p.p.pr} hasn't.`] }]; } },
  { n: 'Ja i ty', task: 'A pyta: Have you got…? B odpowiada: ✅ / ❌.', f: ['Have you got a …?', "Yes, I have. / No, I haven't."], pick: { x: PETS, y: YN }, lines: p => [{ w: 'A', t: `Have you got ${p.x.a}?`, pl: `Czy masz ${p.x.ak}?` }, { w: 'B', t: p.y.y ? `Yes, I have. I've got ${p.x.a}.` : "No, I haven't.", pl: p.y.y ? `Tak. Mam ${p.x.ak}.` : 'Nie.', alt: p.y.y ? ['Yes, I have.'] : [`No, I haven't. I haven't got ${p.x.a}.`] }] },
  { n: 'Mam zwierzątko', task: 'Powiedz, jakie zwierzątko ma ta osoba.', f: "I've got a … / He's got a …", pick: { p: [I, YOU, HE, SHE, WE, THEY], x: PETS }, lines: p => ({ t: `${Ive(p.p)} got ${p.x.a}.`, pl: plS(p.p, 'mam') + ` ${p.x.ak}.` }) }] });

// ═══════════════ 🌦️ POGODA I NA DWORZE ═══════════════
const WADJ = { warm: 'ciepło', sunny: 'słonecznie', hot: 'gorąco', mild: 'łagodnie', rainy: 'deszczowo', cool: 'chłodno', windy: 'wietrznie', cold: 'zimno', snowy: 'śnieżnie', foggy: 'mgliście', freezing: 'mroźno', dry: 'sucho' };
const WEM = { warm: '🌤️', sunny: '☀️', hot: '🥵', mild: '🙂', rainy: '🌧️', cool: '🍃', windy: '💨', cold: '🥶', snowy: '🌨️', foggy: '🌫️', freezing: '❄️', dry: '🏜️' };
const SEAS = T('en|e|pl', `spring|🌷|wiosną
summer|🏖️|latem
autumn|🍂|jesienią
winter|⛄|zimą`);
const WC2 = T('k|spring|summer|autumn|winter|loc', `
Spain|warm,sunny|hot,sunny|mild,rainy|cool,windy|w Hiszpanii
Poland|mild,sunny|warm,sunny|cool,rainy|cold,snowy|w Polsce
the UK|mild,rainy|warm,rainy|cool,foggy|cold,windy|w Wielkiej Brytanii
Italy|warm,sunny|hot,sunny|mild,rainy|cool,rainy|we Włoszech
France|mild,sunny|warm,sunny|cool,windy|cold,rainy|we Francji
Greece|warm,sunny|hot,sunny|warm,sunny|cool,rainy|w Grecji
Norway|cool,sunny|cool,rainy|cold,windy|freezing,snowy|w Norwegii
Canada|cool,rainy|warm,sunny|cool,windy|freezing,snowy|w Kanadzie
the USA|warm,sunny|hot,sunny|mild,windy|cold,snowy|w USA
Egypt|hot,sunny|hot,dry|warm,sunny|mild,sunny|w Egipcie
Japan|mild,sunny|hot,rainy|mild,windy|cold,snowy|w Japonii
India|hot,sunny|hot,rainy|warm,sunny|mild,sunny|w Indiach
Iceland|cool,windy|cool,rainy|cold,windy|freezing,snowy|w Islandii
Brazil|warm,rainy|hot,sunny|warm,rainy|warm,sunny|w Brazylii
Australia|warm,sunny|hot,sunny|mild,rainy|cool,rainy|w Australii`);
WC2.forEach(x => { const c = by(CTRY, x.k)[0]; x.en = c.en; x.e = c.e; x.pl = c.pl; });
const wT = k => { const [x, y] = k.split(','); return { e: WEM[x] + WEM[y], en: x + ', ' + y, pl: WADJ[x] + ', ' + WADJ[y] }; }, wS = (k, s) => { const [x, y] = k.split(','); return { t: `It's ${x} and ${y} in ${s.en}.`, pl: `${cap(s.pl)} jest ${WADJ[x]} i ${WADJ[y]}.` }; };
const WTOD = Object.keys(WADJ).filter(k => !/mild|dry|cool/.test(k)).map(k => ({ en: k, e: WEM[k], pl: WADJ[k] })).concat([{ en: 'cloudy', e: '☁️', pl: 'pochmurno' }]);
add({ id: 'weather', t: 'Jaka jest pogoda?', en: 'What’s the weather like?', i: '🌦️', g: 'outdoor', lv: '1–3', d: 'Pogoda dziś i w czterech porach roku w różnych krajach.', old: ['weather_generator.html'], sets: [
  { n: 'Dzisiaj', task: 'A pyta o pogodę, B odpowiada.', f: ["What's the weather like today?", "It's …"], pick: { w: WTOD, x: [{ e: '📆', en: 'today', pl: 'dzisiaj' }] }, lines: p => [{ w: 'A', t: "What's the weather like today?", pl: 'Jaka jest dziś pogoda?', alt: ["What's the weather like?"] }, { w: 'B', t: `It's ${p.w.en} today.`, pl: `Dzisiaj jest ${p.w.pl}.`, alt: [`It's ${p.w.en}.`] }] },
  { n: 'Kraje i pory roku', task: 'Powiedz, jaka tam jest pogoda o tej porze roku.', f: ["What's the weather like in … in …?", "It's … and … in …"], pick: { c: WC2, s: SEAS }, tiles: p => [p.c, p.s, wT(p.c[p.s.en])], lines: p => [{ w: 'A', t: `What's the weather like in ${p.c.en} in ${p.s.en}?`, pl: `Jaka jest pogoda ${p.c.loc} ${p.s.pl}?` }, Object.assign({ w: 'B' }, wS(p.c[p.s.en], p.s), { alt: [wS(p.c[p.s.en], p.s).t.replace(/ in \w+\.$/, '.')] })] },
  { n: 'Cały rok', task: 'Opisz pogodę w tym kraju w czterech porach roku.', f: ["It's … and … in spring.", "It's … and … in summer.", "It's … and … in autumn.", "It's … and … in winter."], pick: { c: WC2 }, tiles: p => [p.c].concat(SEAS.map(s => { const w = wT(p.c[s.en]); return { e: s.e, en: s.en + ': ' + w.en, pl: s.pl + ': ' + w.pl }; })), lines: p => SEAS.map(s => wS(p.c[s.en], s)) }] });

// Pogoda i ubrania (have got)
const WCL = T('en|e|pl|c', `cold|🥶|zimno|z
freezing|❄️|mroźno|z
snowy|🌨️|śnieżnie|z
warm|🌤️|ciepło|w
hot|🥵|gorąco|g
sunny|☀️|słonecznie|g
rainy|🌧️|deszczowo|d
wet|💦|mokro|d
cloudy|☁️|pochmurno|w`);
const CL1 = CLO.filter(x => !/^(shoes|socks|trousers|shirt|skirt|jeans|dress)$/.test(x.en)), CP = [I, HE, SHE, WE, THEY].concat(by(NAMES, 'Tom,Emma,My brother,My sister')), clF = (p, x) => (x.o ? x.en : p.n === 2 ? x.p : x.a);
const clPl = (p, x) => x.ak, CLG = { 'warm boots': 'ciepłych butów', gloves: 'rękawiczek', shorts: 'krótkich spodenek', sandals: 'sandałów', sunglasses: 'okularów przeciwsłonecznych', trainers: 'butów sportowych', wellies: 'kaloszy', 'T-shirt': 'koszulki', jumper: 'swetra', hoodie: 'bluzy z kapturem', jacket: 'kurtki', 'warm coat': 'ciepłego płaszcza', raincoat: 'płaszcza przeciwdeszczowego', 'waterproof jacket': 'kurtki przeciwdeszczowej', scarf: 'szalika', 'woolly hat': 'wełnianej czapki', 'sun hat': 'kapelusza przeciwsłonecznego', cap: 'czapki z daszkiem', umbrella: 'parasola' };
const NEEDS = { z: 'T-shirt,shorts,sandals,sun hat', g: 'jumper,warm coat,scarf,woolly hat,gloves,warm boots', d: 'sun hat,sunglasses,sandals,shorts', w: 'gloves,warm boots,woolly hat,scarf' };
add({ id: 'weather-clothes', t: 'Pogoda i ubrania', en: 'Weather and clothes (have got / wear)', i: '🧣', g: 'outdoor', lv: '4–6', d: 'It’s cold today. Tom has got a scarf, but he hasn’t got gloves.', old: ['have-got-weather.html'], sets: [
  { n: 'Ma, ale nie ma…', task: 'Powiedz o pogodzie, a potem co ta osoba ma (✅), a czego nie ma (❌).', f: ["It's … today.", "… have / has got …, but … haven't / hasn't got …"], pick: { w: WCL, p: CP, a: CL1, b: CL1 }, ok: p => p.a !== p.b && p.a.c.includes(p.w.c) && p.b.c.includes(p.w.c), tiles: p => [p.w, p.p, Object.assign({}, p.a, { e: '✅' + p.a.e }), Object.assign({}, p.b, { e: '❌' + p.b.e })],
    lines: p => { const q = p.p, H = has(q); return [{ t: `It's ${p.w.en} today.`, pl: `Dzisiaj jest ${p.w.pl}.` }, { t: `${q.en} ${H} got ${clF(q, p.a)}, but ${q.pr} ${H}n't got ${clF(q, p.b)}.`, pl: `${plS(q, 'mam')} ${p.a.ak}, ale nie ${plv('mam', q.ix)} ${CLG[p.b.en]}.`, soft: soft(q) }]; } },
  { n: 'Co założyć?', task: 'A mówi o pogodzie, B radzi, co założyć.', f: ["It's … today.", 'Put on your …! / Take your umbrella!'], pick: { w: WCL, a: CL1 }, ok: p => p.a.c.includes(p.w.c), lines: p => [{ w: 'A', t: `It's ${p.w.en} today.`, pl: `Dzisiaj jest ${p.w.pl}.` }, { w: 'B', t: p.a.en === 'umbrella' ? 'Take your umbrella!' : `Put on your ${p.a.en}!`, pl: p.a.en === 'umbrella' ? 'Weź parasol!' : `Załóż ${p.a.ak}!` }] },
  { n: 'Co mam na sobie?', task: 'Powiedz, co ta osoba ma teraz na sobie.', f: '… am / is / are wearing …', pick: { p: CP, a: CLO.filter(x => x.en !== 'umbrella') }, ok: p => !(/^(skirt|dress)$/.test(p.a.en) && (p.p.pr === 'he' || p.p.n === 2)), lines: p => ({ t: `${Im(p.p)} wearing ${clF(p.p, p.a)}.`, pl: `${plS(p.p, 'mam')} na sobie ${p.a.ak}.`, soft: soft(p.p) }) }] });

// Na plaży / na dworze — Present Continuous
const BEACH = T('en|e|pl|w', `
collect shells|🐚|zbieram muszelki|b
make a sandcastle|🏰|buduję zamek z piasku|b
play volleyball|🏐|gram w siatkówkę|b,p
play frisbee|🥏|gram we frisbee|b,p
play badminton|🏸|gram w badmintona|b,p
swim|🏊|pływam|b,l
fish|🎣|łowię ryby|l,r
snorkel|🤿|nurkuję z rurką|b
put on sun cream|🧴|smaruję się kremem z filtrem|b
fly a kite|🪁|puszczam latawiec|b,v,p
take photos|📸|robię zdjęcia|b,m,f,c,v,l,p
have a picnic|🧺|urządzam piknik|b,f,l,v,p
make a fire|🔥|rozpalam ognisko|v
hike|🥾|wędruję|m,f
ride a bike|🚲|jeżdżę na rowerze|p,v,c
walk|🚶|spaceruję|b,m,f,c,v,p`);
`smaruję smarujesz smarują smarować`.split(';').forEach(r => { const [i, y, t, f] = r.split(' '), h = y.slice(0, -2); PV[i] = [i, y, h, h + 'my', h + 'cie', t, f]; });
const BPL = T('k|en|e|pl', `b|on the beach|🏖️|na plaży
m|in the mountains|⛰️|w górach
f|in the forest|🌲|w lesie
l|by the lake|🏞️|nad jeziorem
c|in the city|🏙️|w mieście
v|in the village|🏘️|na wsi
p|in the park|🌳|w parku`);
const fishFix = s => s; const BP7 = [I, YOU, HE, SHE, WE, THEY].concat(by(NAMES, 'Tom,Emma,My sister,My friends'));
const pcS = (p, x) => ({ t: `${Im(p)} ${ger(p, x.en)}.`, pl: plS(p, x.pl) + '.', soft: soft(p) });
const pcQ = (q, x, y, tail, tpl) => { const A = q === YOU ? I : q; return [{ w: 'A', t: `${cap(be(q))} ${q.mid.replace(/^my /, 'your ')} ${ger(q, x.en)}${tail || ''}?`, pl: plQ(q, x.pl).replace(/ moja /, ' twoja ').replace(/ moi /, ' twoi ') + (tpl || '') + '?', soft: soft(q) }, { w: 'B', t: y ? `Yes, ${A.pr} ${be(A)}.` : A === I ? "No, I'm not." : `No, ${A.pr} ${be(A)}n't.`, pl: y ? 'Tak.' : 'Nie.' }]; };
const SEA = T('en|e|pl|ak', `
shark|🦈|rekin|rekina
dolphin|🐬|delfin|delfina
starfish|⭐|rozgwiazda|rozgwiazdę
crab|🦀|krab|kraba
octopus|🐙|ośmiornica|ośmiornicę
jellyfish|🪼|meduza|meduzę
turtle|🐢|żółw|żółwia
whale|🐋|wieloryb|wieloryba
fish|🐟|ryba|rybę
snail|🐌|ślimak|ślimaka
seahorse|🐴|konik morski|konika morskiego`); SEA.forEach(x => { x.a = a(x.en); });
const BB = BEACH.filter(x => x.w.includes('b') && !/^(walk|take|have)/.test(x.en)).concat(BEACH.filter(x => x.en === 'fish'));
add({ id: 'beach', t: 'Na plaży', en: 'At the beach: She’s flying a kite', i: '🏖️', g: 'outdoor', lv: '1–3', d: 'Co robią teraz? I’m swimming. They’re collecting shells. — i zwierzęta morskie.', old: ['tiger3_beach_speaking.html'], sets: [
  { n: 'Co robią?', task: 'Powiedz, co ta osoba robi teraz.', f: "I'm / He's / They're …ing", pick: { p: BP7, x: BB }, tiles: p => [p.p, actTile(p.x)], lines: p => pcS(p.p, p.x) },
  { n: 'Pytania', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Are you / Is he / Are they …ing?', "Yes, I am. / No, he isn't."], pick: { p: [YOU, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma')), x: BB, y: YN }, tiles: p => [p.p, actTile(p.x), p.y], lines: p => pcQ(p.p, p.x, p.y.y) },
  { n: 'Morskie zwierzęta', task: 'Powiedz, co widzisz.', f: ["Look! It's a …", 'I can see a … and a …'], pick: { a: SEA, b: SEA }, ok: p => p.a !== p.b, lines: p => [{ t: `Look! It's ${p.a.a}.`, pl: `Patrz! To ${p.a.pl}.`, alt: [`It's ${p.a.a}.`] }, { t: `I can see ${p.a.a} and ${p.b.a}.`, pl: `Widzę ${p.a.ak} i ${p.b.ak}.` }] }] });
add({ id: 'outdoor', t: 'Na dworze', en: 'Outdoor activities: What are you doing?', i: '🥾', g: 'outdoor', lv: '1–3', d: 'What are you doing? I’m having a picnic in the forest. Where are you?', old: ['bugsteam3_outdoor_speaking.html'], sets: [
  { n: 'What are you doing?', task: 'A pyta, B mówi, co robi i gdzie.', f: ['What are you / is he doing?', "I'm / He's …ing in the …"], pick: { p: [YOU, HE, SHE, THEY], x: BEACH, m: BPL }, ok: p => p.x.w.split(',').includes(p.m.k), tiles: p => [p.p, actTile(p.x), p.m], lines: p => { const A = p.p === YOU ? I : p.p, s = pcS(A, p.x); return [{ w: 'A', t: `What ${be(p.p)} ${p.p.mid} doing?`, pl: `Co ${p.p.ix > 1 ? p.p.plq + ' ' : ''}${{ 1: 'robisz', 2: 'robi', 5: 'robią' }[p.p.ix]}?` }, { w: 'B', t: s.t.replace(/\.$/, '') + ` ${p.m.en}.`, pl: s.pl.replace(/\.$/, '') + ` ${p.m.pl}.`, alt: [s.t] }]; } },
  { n: 'Where are you?', task: 'A pyta, gdzie jest ta osoba. B odpowiada.', f: ['Where are you / is he?', "I'm / He's …"], pick: { p: [YOU, HE, SHE, THEY], m: BPL }, lines: p => { const A = p.p === YOU ? I : p.p; return [{ w: 'A', t: `Where ${be(p.p)} ${p.p.mid}?`, pl: `Gdzie ${p.p.ix > 1 ? p.p.plq + ' ' : ''}${beP(p.p)}?` }, { w: 'B', t: `${Im(A)} ${p.m.en}.`, pl: `${cap(beP(A))} ${p.m.pl}.` }]; } },
  { n: 'Tak czy nie?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Are you / Is she …ing?', "Yes, I am. / No, she isn't."], pick: { p: [YOU, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma')), x: BEACH, y: YN }, tiles: p => [p.p, actTile(p.x), p.y], lines: p => pcQ(p.p, p.x, p.y.y) }] });

// ═══════════════ 🤒 ZDROWIE ═══════════════
const ILL = T('en|e|pl|ak|adv|bare', `
headache|🤕|ból głowy|Boli mnie głowa|lie down and rest;drink some water;go to bed early|
stomach ache|🤢|ból brzucha|Boli mnie brzuch|drink some tea;see a doctor;lie down and rest|1
toothache|🦷|ból zęba|Boli mnie ząb|see a dentist|1
earache|👂|ból ucha|Boli mnie ucho|see a doctor;wear a warm hat|1
sore throat|😖|ból gardła|Boli mnie gardło|drink some warm tea;see a doctor|
cough|😮‍💨|kaszel|Mam kaszel|drink some warm tea;see a doctor;stay at home|
cold|🤧|przeziębienie|Jestem przeziębiony / przeziębiona|stay in bed;drink some warm tea;stay at home|
temperature|🤒|gorączka|Mam gorączkę|stay in bed;see a doctor|
cut on my finger|🩹|skaleczenie palca|Mam skaleczony palec|wash it;put a plaster on it|`);
const ILLP = { 'headache': 'głowa', 'stomach ache': 'brzuch', 'toothache': 'ząb', 'earache': 'ucho', 'sore throat': 'gardło' };
const ADVI = T('en|e|pl', `lie down and rest|🛋️|położyć się i odpocząć
drink some water|💧|napić się wody
go to bed early|😴|wcześnie iść spać
drink some tea|🍵|napić się herbaty
drink some warm tea|🍵|napić się ciepłej herbaty
see a doctor|🩺|iść do lekarza
see a dentist|🦷|iść do dentysty
wear a warm hat|🧢|nosić ciepłą czapkę
stay at home|🏠|zostać w domu
stay in bed|🛏️|zostać w łóżku
wash it|🚿|przemyć ranę
put a plaster on it|🩹|przykleić plaster`);
const HABI = act('drink a lot of water,do exercise,eat fruit and vegetables,spend time outdoors').concat(T('en|e|pl', `wash {my} hands|🧼|myję ręce
sleep well|😴|dobrze śpię
eat well|🥗|dobrze się odżywiam
play outside|⚽|bawię się na dworze`)); `odżywiam odżywiasz odżywiają odżywiać;bawię bawisz bawią bawić`.split(';').forEach(r => { const [i, y, t, f] = r.split(' '), h = y.slice(0, -2); PV[i] = [i, y, h, h + 'my', h + 'cie', t, f]; }); NGW.ręce = 'rąk';
const illA = (x, p) => { const s = x.en.replace('my', (p || I).my); return a(s); }, illAl = (x, h) => (x.bare ? [h + x.en + '.'] : []);
const illPl = (x, p) => { const g = { Tom: 'Toma', Ben: 'Bena', Max: 'Maxa', Emma: 'Emmę', Mia: 'Mię', Lily: 'Lily', 'My mum': 'Moją mamę', 'My dad': 'Mojego tatę', 'My sister': 'Moją siostrę', 'My brother': 'Mojego brata', He: 'Jego', She: 'Ją' }[p.en]; return ILLP[x.en] ? `${g} boli ${ILLP[x.en]}.` : `${p.pl} ma ${{ cough: 'kaszel', cold: 'katar i przeziębienie', temperature: 'gorączkę' }[x.en] || 'skaleczony palec'}.`; };
const NDAY = x => (/sleep/.test(x.en) ? 'night' : 'day');
const PWHO = by(NAMES, 'Tom,Ben,Max,Emma,Mia,My mum,My dad,My sister,My brother');
add({ id: 'illness', t: 'Co ci dolega?', en: "What's the matter? I've got a headache", i: '🤒', g: 'me', lv: '4–6', d: 'Choroby i rady: I’ve got a sore throat. – You should drink some warm tea. Zdrowe nawyki.', old: ['whats_the_matter.html'], sets: [
  { n: 'Co ci dolega?', task: 'A pyta, B mówi, co mu lub jej dolega.', f: ["What's the matter?", "I'm not feeling well. I've got a …"], pick: { x: ILL, z: [{ e: '🩺', en: '', pl: 'u lekarza' }] }, tiles: p => [p.x], lines: p => [{ w: 'A', t: "What's the matter?", pl: 'Co ci dolega?', alt: ["What's wrong?"] }, { w: 'B', t: `I'm not feeling well. I've got ${illA(p.x)}.`, pl: `Źle się czuję. ${p.x.ak}.`, alt: [`I'm feeling ill. I've got ${illA(p.x)}.`, `I've got ${illA(p.x)}.`].concat(illAl(p.x, "I've got ")) }] },
  { n: 'Co się stało tej osobie?', task: 'A pyta o tę osobę, B odpowiada.', f: ["What's the matter with …?", "He's / She's got a …"], pick: { p: PWHO, x: ILL }, lines: p => [{ w: 'A', t: `What's the matter with ${p.p.mid.replace(/^my /, 'your ')}?`, pl: `Co dolega tej osobie: ${p.p.pl.replace(/^Moja/, 'twoja').replace(/^Mój/, 'twój')}?`, soft: soft(p.p) }, { w: 'B', t: `${cap(p.p.pr)}'s got ${illA(p.x, p.p)}.`, pl: illPl(p.x, p.p).replace(/^\S+ (mamę|tatę|siostrę|brata)/i, '$&'), alt: [`${p.p.en} has got ${illA(p.x, p.p)}.`].concat(illAl(p.x, cap(p.p.pr) + "'s got ")) }] },
  { n: 'Dobra rada', task: 'A mówi, co dolega. B daje radę: You should…', f: ["I've got a …", 'You should …'], pick: { x: ILL, r: ADVI }, ok: p => p.x.adv.split(';').includes(p.r.en), lines: p => [{ w: 'A', t: `I've got ${illA(p.x)}.`, pl: `${p.x.ak}.`, alt: illAl(p.x, "I've got ") }, { w: 'B', t: `You should ${p.r.en}.`, pl: `Trzeba ${p.r.pl}.`, alt: [`You need to ${p.r.en}.`] }] },
  { n: 'Zdrowe nawyki', task: 'A pyta o zdrowy nawyk, B odpowiada: ✅ / ❌.', f: ['Do you … every day?', "Yes, I do. / No, I don't."], pick: { x: HABI, y: YN }, tiles: p => [actTile(p.x), p.y], lines: p => [{ w: 'A', t: `Do you ${base(YOU, p.x.en)} every ${NDAY(p.x)}?`, pl: `Czy codziennie ${plv(p.x.pl, 1)}?` }, { w: 'B', t: p.y.y ? `Yes, I do. I ${base(I, p.x.en)} every ${NDAY(p.x)}.` : "No, I don't.", pl: p.y.y ? `Tak. Codziennie ${p.x.pl}.` : 'Nie.', alt: p.y.y ? ['Yes, I do.'] : [`No, I don't. I don't ${base(I, p.x.en)} every ${NDAY(p.x)}.`] }] }] });

// ═══════════════ 📆 DZIEŃ I NAWYKI ═══════════════
const WEEK = T('en|sg|e|pl|we', `Mondays|Monday|1️⃣|W poniedziałki|
Tuesdays|Tuesday|2️⃣|We wtorki|
Wednesdays|Wednesday|3️⃣|W środy|
Thursdays|Thursday|4️⃣|W czwartki|
Fridays|Friday|5️⃣|W piątki|
Saturdays|Saturday|6️⃣|W soboty|1
Sundays|Sunday|7️⃣|W niedziele|1`);
// czynności w kolejności dnia
const DAYO = act('get up,make {my} bed,have breakfast,go to school,have lunch,go home,do {my} homework,meet {my} friends,tidy {my} room,play football,watch TV,relax,have dinner,read a book,go to bed');
DAYO.forEach((x, i) => { x.o = i; });
const DAYN = act('go to school,do {my} homework,tidy {my} room,watch TV,play football,meet {my} friends,do the shopping,go jogging,paint pictures,write stories,go swimming,play computer games,help with the cooking,read a book');
const FRQ = T('en|e|pl|w|n', `never|0️⃣|nigdy|0|1
hardly ever|🤏|prawie nigdy|0|1
rarely|🌑|rzadko|0|
sometimes|🌓|czasami|0|
often|🌔|często|0|
usually|🌕|zwykle|0|
always|💯|zawsze|0|`);
const RACT = act('get up,make {my} bed,have breakfast,go to school,have lunch at home,have lunch at a pizzeria,have lunch in the school canteen,get lunch from a takeaway,do the shopping,have dinner,watch TV,go to the cinema,do the washing-up,set the table,clear the table,load the dishwasher,unload the dishwasher,water the plants,dust the furniture,iron the clothes,tidy {my} room,vacuum the carpet,take the rubbish out,put {my} clothes away,wash the windows,wash the car,feed the dog,feed the cat,feed the fish,walk the dog,look after {my} little sister,look after {my} little brother,help with the cooking,cut up the fruit,cut up the vegetables,wash the fruit,wash the vegetables,drink sparkling water,drink still water,drink fizzy drinks,eat fast food,eat sweets,eat {my} five a day,eat three meals a day,get enough sleep,have a well-balanced diet,limit {my} time online,make time to relax,spend time outdoors,spend time with {my} family,meet {my} friends,relax,go to bed');
const RACT2 = RACT.filter(x => !/^(get up|have dinner|go to bed)$/.test(x.en));
const RP = [I, YOU, HE, SHE, WE, THEY].concat(by(NAMES, 'Tom,Emma,My mum,My dad,My sister,My brother'));
const frS = (p, x, f) => ({ t: `${p.en} ${f.en} ${cj(p, x.en)}.`, pl: cap(`${plW(p)}${f.pl} ${f.n ? nie(x.pl, p.ix) : plv(x.pl, p.ix)}.`), soft: soft(p) });
const PARTD = [{ k: 'm', e: '🌅', en: 'in the morning', pl: 'rano' }, { k: 'a', e: '☀️', en: 'in the afternoon', pl: 'po południu' }, { k: 'e', e: '🌙', en: 'in the evening', pl: 'wieczorem' }];
const TACT = act('get up,have breakfast,go to school,have lunch,go home,do {my} homework,have dinner,go to bed,have a shower,watch TV,walk the dog'); 
const Q4 = [HE, SHE].concat(by(NAMES, 'Tom,Emma,My brother,My sister')), QP = p => p.mid.replace(/^my /, 'your '), plQP = p => p.plq.replace(/^moja /, 'twoja ').replace(/^mój /, 'twój ').replace(/^moi /, 'twoi ');
const wkT = L => L.map(x => actTile(x));
add({ id: 'routine', t: 'Mój dzień', en: 'My daily routine', i: '⏰', g: 'day', lv: '4–6', d: 'On Mondays, I get up and go to school. What time does he have dinner? She always makes her bed.', old: ['daily_routine_generator.html', 'speaking_cards_together5.html'], sets: [
  { n: 'Dni tygodnia', task: 'Powiedz, co robisz w ten dzień tygodnia.', f: 'On …days, I … and …', pick: { d: WEEK, a: DAYO, b: DAYO }, ok: p => p.a.o < p.b.o && !(p.d.we && /school|homework|go home/.test(p.a.en + p.b.en)), tiles: p => [{ e: p.d.e, en: 'on ' + p.d.en, pl: low(p.d.pl) }].concat(wkT([p.a, p.b])), lines: p => ({ t: `On ${p.d.en}, I ${base(I, p.a.en)} and ${base(I, p.b.en)}.`, pl: `${p.d.pl} ${plv(p.a.pl, 0)} i ${plv(p.b.pl, 0)}.`, alt: [`On ${p.d.sg}, I ${base(I, p.a.en)} and ${base(I, p.b.en)}.`, `I ${base(I, p.a.en)} and ${base(I, p.b.en)} on ${p.d.en}.`] }) },
  { n: 'Czego nie robię', task: 'Powiedz, czego nie robisz w ten dzień (przeczenie i „or”).', f: "On …days, I don't … or …", pick: { d: WEEK, a: DAYN, b: DAYN }, ok: p => p.a !== p.b && !(!p.d.we && /school|homework/.test(p.a.en + p.b.en)), tiles: p => [{ e: p.d.e, en: 'on ' + p.d.en, pl: low(p.d.pl) }].concat([p.a, p.b].map(x => actTile(x, { e: '❌' + x.e }))), lines: p => ({ t: `On ${p.d.en}, I don't ${base(I, p.a.en)} or ${base(I, p.b.en)}.`, pl: `${p.d.pl} ${nie(p.a.pl, 0)} ani ${nie(p.b.pl, 0)}.`, alt: [`On ${p.d.sg}, I don't ${base(I, p.a.en)} or ${base(I, p.b.en)}.`] }) },
  { n: 'Jak często?', task: 'Powiedz, jak często ta osoba to robi.', f: '… never / rarely / sometimes / often / usually / always …', pick: { p: RP, f: FRQ, x: RACT2 }, tiles: p => [p.p, p.f, actTile(p.x)], lines: p => frS(p.p, p.x, p.f), tip: 'He / she / Tom → czasownik z końcówką -s' },
  { n: 'O której godzinie?', task: 'A pyta o godzinę, B odpowiada.', f: ['What time do you / does he …?', 'I … at … / He …s at …'], pick: { p: [YOU].concat(Q4), x: TACT, t: TQ }, ok: p => timeOk(p.x, p.t) && !(p.x.en === 'get up' && p.t.h > 8) && !(/school/.test(p.x.en) && p.t.h > 8) && !(p.x.en === 'go home' && p.t.h === 12) && !(p.x.en === 'go to bed' && p.t.h < 8), tiles: p => [p.p, actTile(p.x), { e: p.t.e, en: p.t.en, pl: '', big: p.t.en }],
    lines: p => { const A = p.p === YOU ? I : p.p; return [{ w: 'A', t: `What time ${does(p.p)} ${QP(p.p)} ${base(p.p, p.x.en)}?`, pl: `O której godzinie ${p.p === YOU ? '' : plQP(p.p) + ' '}${plv(p.x.pl, p.p.ix)}?`, soft: soft(p.p), alt: [`When ${does(p.p)} ${QP(p.p)} ${base(p.p, p.x.en)}?`] }, { w: 'B', t: `${cap(A.pr)} ${cj(A, p.x.en)} at ${p.t.w}.`, pl: `${cap(plv(p.x.pl, A.ix))} o ${p.t.en}.`, alt: p.t.al.map(z => `${cap(A.pr)} ${cj(A, p.x.en)} at ${z}.`), digits: 0 }]; } },
  { n: 'Kiedy? Rano czy wieczorem?', task: 'A pyta kiedy, B odpowiada.', f: ['When do you / does she …?', 'I … in the morning. / She …s in the evening.'], pick: { p: [YOU].concat(Q4), x: ACT.filter(x => x.d && x.d !== '-' && !/^(go home|open|close)/.test(x.en)), k: PARTD }, ok: p => p.x.d.includes(p.k.k), tiles: p => [p.p, actTile(p.x), p.k], lines: p => { const A = p.p === YOU ? I : p.p; return [{ w: 'A', t: `When ${does(p.p)} ${QP(p.p)} ${base(p.p, p.x.en)}?`, pl: `Kiedy ${p.p === YOU ? '' : plQP(p.p) + ' '}${plv(p.x.pl, p.p.ix)}?`, soft: soft(p.p) }, { w: 'B', t: `${cap(A.pr)} ${cj(A, p.x.en)} ${p.k.en}.`, pl: `${cap(plv(p.x.pl, A.ix))} ${p.k.pl}.` }]; } }] });

// Więcej osób do Present Simple
const WHOX = T('en|e|n|ix|my|me|pr|pl', `My aunt|👩‍🦱|3|2|her|her|she|Moja ciocia
My grandma|👵|3|2|her|her|she|Moja babcia
My grandpa|👴|3|2|his|him|he|Mój dziadek
My teacher|👩‍🏫|3|2|her|her|she|Moja nauczycielka
My cousin|👦🏽|3|2|his|him|he|Mój kuzyn
My classmates|🧑‍🤝‍🧑|2|5|their|them|they|Moi koledzy i koleżanki
The boys|👬|2|5|their|them|they|Chłopcy
The girls|👭|2|5|their|them|they|Dziewczynki
Our friends|👫|2|5|their|them|they|Nasi znajomi
My brother and I|👦🙋|2|3|our|us|we|Mój brat i ja
Ellie and Alfie|👧👦|2|5|their|them|they|Ellie i Alfie
John|👨|3|2|his|him|he|John
Nadia|👩|3|2|her|her|she|Nadia
Luke|👦🏻|3|2|his|him|he|Luke
Julia|👧🏼|3|2|her|her|she|Julia`);
WHOX.forEach(p => { p.n = +p.n; p.ix = +p.ix; p.who = 1; p.mid = /^(My|The|Our) /.test(p.en) ? low(p.en) : p.en; p.plq = /^(Mój|Moj|Moi|Nasi|Chł|Dziew)/.test(p.pl) ? low(p.pl) : p.pl; NAMES.push(p); });
const WHOA = PP.concat(NAMES.filter(p => !/^(Ben|Max|Mia|Lily)$/.test(p.en))), WHOQ = WHOA.filter(p => !/^(I|We|My brother and I)$/.test(p.en));
const FRW = T('en|e|pl|w', `every day|📆|codziennie|d
twice a day|2️⃣|dwa razy dziennie|t
once a week|1️⃣|raz w tygodniu|w
twice a week|2️⃣|dwa razy w tygodniu|w
twice a month|🗓️|dwa razy w miesiącu|w
from time to time|🌓|od czasu do czasu|w
every Monday|📅|w każdy poniedziałek|w
every Saturday|📅|w każdą sobotę|w
every Sunday|📅|w każdą niedzielę|w
on Mondays|📅|w poniedziałki|w
on Saturdays|📅|w soboty|w
on Sundays|📅|w niedziele|w`);
const TWICE = /^(brush|feed|walk the dog|drink|do exercise|wash the fruit|set the table|clear the table|do the washing-up)/, SCH = /school|library|class|exams|tests|lessons/;
const frOk = (x, f) => / on$/.test(x.en) && /^on /.test(f.en) ? false : (x.d === '-' || x.d && !/^(watch|meet|go to the cinema|have lunch at|make|get lunch|relax|tidy|do \{my|get up|go to bed early)/.test(x.en)) ? f.w === 'd' && !/ a day$/.test(x.en) : f.w === 't' ? TWICE.test(x.en) : !(SCH.test(x.en) && /Sat|Sun/.test(f.en));
const FADV = FRQ.filter(f => /^(always|usually|often|sometimes|never)$/.test(f.en));
const HOS = L => ({ task: 'A pyta: How often…? B odpowiada.', f: ['How often do / does … …?', '… every … / once a week / twice a week / from time to time.'], pick: { p: WHOQ, x: L, f: FRW }, ok: p => frOk(p.x, p.f), tiles: p => [p.p, actTile(p.x), p.f],
  lines: p => { const A = p.p === YOU ? I : p.p; return [{ w: 'A', t: `How often ${does(p.p)} ${QP(p.p)} ${base(p.p, p.x.en)}?`, pl: `Jak często ${p.p === YOU ? '' : plQP(p.p) + ' '}${plv(p.x.pl, p.p.ix)}?`, soft: soft(p.p) }, { w: 'B', t: `${cap(A.pr)} ${cj(A, p.x.en)} ${p.f.en}.`, pl: `${cap(plv(p.x.pl, A.ix))} ${p.f.pl}.`, alt: [`${cap(p.f.en)}.`, A === I ? '' : `${A.en} ${cj(A, p.x.en)} ${p.f.en}.`].filter(Boolean), soft: soft(A) }]; } });
const HOG = { home: actG('home').filter(x => !/^(open|close)/.test(x.en)), food: actG('food'), fun: actG('fun,sport'), day: actG('day,health').filter(x => x.d !== '-' || !/ a day$/.test(x.en)), out: actG('school,out') };
const SGN = (p, x, f, s) => { const adv = FADV.includes(f) || f.k === 'm', b = base(p, x.en), d = does(p); if (s === '+') return { t: adv ? `${p.en} ${f.en} ${cj(p, x.en)}.` : `${p.en} ${cj(p, x.en)} ${f.en}.`, pl: adv ? cap(`${plW(p)}${f.pl} ${f.n ? nie(x.pl, p.ix) : plv(x.pl, p.ix)}.`) : `${plS(p, x.pl)} ${f.pl}.` }; if (s === '-') return { t: adv ? `${p.en} ${d}n't ${f.en} ${b}.` : `${p.en} ${d}n't ${b} ${f.en}.`, pl: adv ? cap(`${plW(p)}${f.en === 'usually' ? 'zwykle ' + nie(x.pl, p.ix) : (f.en === 'often' ? 'nieczęsto ' : `nie ${f.pl} `) + plv(x.pl, p.ix)}.`) : `${plSn(p, x.pl)} ${f.pl}.` }; return { t: adv ? `${cap(d)} ${p.mid} ${f.en} ${b}?` : `${cap(d)} ${p.mid} ${b} ${f.en}?`, pl: adv ? cap(`czy ${plW(p) ? p.plq + ' ' : ''}${f.pl} ${plv(x.pl, p.ix)}?`) : `${plQ(p, x.pl)} ${f.pl}?` }; };
const SGA = [].concat(HOG.home, HOG.food, HOG.fun, HOG.day, HOG.out).filter(x => !/^(cheat|drop)/.test(x.en) || 1);
add({ id: 'how-often', t: 'Jak często?', en: 'How often do you…?', i: '📅', g: 'day', lv: '4–6', d: 'Present Simple z określeniami częstotliwości: How often does she walk the dog? – She walks the dog every day.', old: ['how-often.html'], sets: [
  Object.assign({ n: 'Prace domowe' }, HOS(HOG.home)), Object.assign({ n: 'Jedzenie' }, HOS(HOG.food)), Object.assign({ n: 'Hobby i sport' }, HOS(HOG.fun)), Object.assign({ n: 'Zwykły dzień' }, HOS(HOG.day)), Object.assign({ n: 'Szkoła i przyroda' }, HOS(HOG.out)),
  { n: 'Always, never…', task: 'Ułóż zdanie: ➕ twierdzące, ➖ przeczące albo ❓ pytanie. Przysłówek stoi przed czasownikiem.', f: "… always …s. / … doesn't often … / Does … usually …?", pick: { s: SIGN, p: WHOA, f: FADV, x: SGA }, ok: p => !(p.s.s === '-' && /^(never|sometimes)$/.test(p.f.en)) && !(p.s.s === '?' && (p.f.en === 'never' || p.p === I)), tiles: p => [p.s, p.p, p.f, actTile(p.x)], lines: p => Object.assign(SGN(p.p, p.x, p.f, p.s.s), { soft: soft(p.p) }) },
  { n: 'Every day, on Mondays…', task: 'Ułóż zdanie: ➕ twierdzące, ➖ przeczące albo ❓ pytanie. Określenie czasu stoi na końcu.', f: "… …s every day. / … doesn't … on Mondays. / Does … … twice a week?", pick: { s: SIGN, p: WHOA, f: FRW, x: SGA }, ok: p => frOk(p.x, p.f) && !(p.s.s === '?' && p.p === I) && p.f.w !== 't' && p.f.en !== 'from time to time', tiles: p => [p.s, p.p, actTile(p.x), p.f], lines: p => Object.assign(SGN(p.p, p.x, p.f, p.s.s), { soft: soft(p.p) }) }] });

// Present Simple — rozmowa pełnymi zdaniami (dawna „Speaking Game”)
`rozumiem rozumiesz rozumieją rozumieć;wierzę wierzysz wierzą wierzyć;uważam uważasz uważają uważać;mówię mówisz mówią mówić;pracuję pracujesz pracują pracować;mieszkam mieszkasz mieszkają mieszkać;noszę nosisz noszą nosić;kupuję kupujesz kupują kupować;podróżuję podróżujesz podróżują podróżować;odwiedzam odwiedzasz odwiedzają odwiedzać;piekę pieczesz pieką piec;biorę bierzesz biorą brać`.split(';').forEach(r => { const [i, y, t, f] = r.split(' '), h = y.slice(0, -2); PV[i] = [i, y, h, h + 'my', h + 'cie', t, f]; });
const PSYN = T('a|b|ea|eb|pa|pb', `
watch football on TV|watch basketball|⚽|🏀|oglądam piłkę nożną w telewizji|oglądam koszykówkę
play the guitar|play the piano|🎸|🎹|gram na gitarze|gram na pianinie
like swimming|like cycling|🏊|🚴|lubię pływać|lubię jeździć na rowerze
speak Spanish|speak French|🇪🇸|🇫🇷|mówię po hiszpańsku|mówię po francusku
read science-fiction books|read adventure books|🚀|🗺️|czytam książki science fiction|czytam książki przygodowe
work as a doctor|work as a teacher|🩺|🧑‍🏫|pracuję w szpitalu jako lekarz lub lekarka|pracuję w szkole
drink coffee in the morning|drink tea|☕|🍵|piję rano kawę|piję herbatę
eat meat|eat vegetables|🥩|🥦|jem mięso|jem warzywa
live in London|live in Paris|🇬🇧|🗼|mieszkam w Londynie|mieszkam w Paryżu
live in the city|live in the countryside|🏙️|🌾|mieszkam w mieście|mieszkam na wsi
read books|read newspapers|📚|📰|czytam książki|czytam gazety
live in a flat|live in a house|🏢|🏠|mieszkam w mieszkaniu|mieszkam w domu
believe in UFOs|believe in ghosts|🛸|👻|wierzę w UFO|wierzę w duchy
understand maths|understand chemistry|➕|🧪|rozumiem matematykę|rozumiem chemię
like playing tennis|like playing basketball|🎾|🏀|lubię grać w tenisa|lubię grać w koszykówkę
write with a pen|write with a pencil|🖊️|✏️|piszę długopisem|piszę ołówkiem
travel by bus|travel by train|🚌|🚆|podróżuję autobusem|podróżuję pociągiem
listen to classical music|listen to rock music|🎻|🎸|słucham muzyki klasycznej|słucham muzyki rockowej
watch happy films|watch sad films|😊|😢|oglądam wesołe filmy|oglądam smutne filmy
do {my} homework at the desk|do it at the kitchen table|🪑|🍽️|odrabiam lekcje przy biurku|odrabiam lekcje przy stole w kuchni
go to the gym three times a week|go once a month|💪|📅|chodzę na siłownię trzy razy w tygodniu|chodzę raz w miesiącu
ride a horse|ride a bike|🏇|🚲|jeżdżę konno|jeżdżę na rowerze`);
Object.assign(NGW, { gazety: 'gazet', książki: 'książek', piłkę: 'piłki', nożną: 'nożnej', koszykówkę: 'koszykówki', kawę: 'kawy', herbatę: 'herbaty', mięso: 'mięsa', przygodowe: 'przygodowych', wesołe: 'wesołych', smutne: 'smutnych', matematykę: 'matematyki', chemię: 'chemii' });
const PSWH = T('w|q|a|b|ea|eb|pq|pa|pb', `
What|want to eat|want an apple|want a pear|🍎|🍐|Co ~chcę zjeść|chcę zjeść jabłko|chcę zjeść gruszkę
What|wear at work|wear a jumper|wear a shirt|🧶|👔|Co ~noszę w pracy|noszę sweter|noszę koszulę
What|wear at school|wear a T-shirt|wear a shirt|👕|👔|Co ~noszę w szkole|noszę koszulkę|noszę koszulę
What|do after breakfast|brush {my} teeth|have a shower|🪥|🚿|Co ~robię po śniadaniu|myję zęby|biorę prysznic
What|do after school|read books|watch TV|📚|📺|Co ~robię po szkole|czytam książki|oglądam telewizję
What|do to relax|listen to music|play video games|🎧|🎮|Co ~robię dla relaksu|słucham muzyki|gram w gry wideo
How often|go to the cinema|often go to the cinema|hardly ever go to the cinema|🎬|🤷|Jak często ~chodzę do kina|często chodzę do kina|rzadko chodzę do kina
How often|go swimming|often go swimming|hardly ever go swimming|🏊|🤷|Jak często ~chodzę na basen|często chodzę na basen|rzadko chodzę na basen
How often|do the shopping|do the shopping every day|do the shopping once a week|📆|🛒|Jak często ~robię zakupy|robię zakupy codziennie|robię zakupy raz w tygodniu
How often|bake a cake|bake a cake once a week|bake a cake once a month|🎂|📅|Jak często ~piekę ciasto|piekę ciasto raz w tygodniu|piekę ciasto raz w miesiącu
What|buy at the supermarket|buy bread|buy bananas|🍞|🍌|Co ~kupuję w supermarkecie|kupuję chleb|kupuję banany
What|use in the kitchen|use a knife|use a spoon|🔪|🥄|Czego ~używam w kuchni|używam noża|używam łyżki
Where|go for a walk at weekends|go for a walk in the forest|go for a walk on the beach|🌲|🏖️|Gdzie ~chodzę na spacer w weekendy|chodzę na spacer do lasu|chodzę na spacer na plażę
Where|live|live in Poland|live in the USA|🇵🇱|🇺🇸|Gdzie ~mieszkam|mieszkam w Polsce|mieszkam w USA
Where|come from|come from Spain|come from France|🇪🇸|🇫🇷|Skąd ~pochodzę|pochodzę z Hiszpanii|pochodzę z Francji
What|take to school|take a sandwich|take a schoolbag|🥪|🎒|Co ~zabieram do szkoły|zabieram kanapkę|zabieram plecak
How|feel in the evening|feel tired|feel great|😴|😊|Jak ~czuję się wieczorem|czuję się źle, bo to był długi dzień|czuję się świetnie
Who|visit every Sunday|visit {my} grandparents|visit {my} friends|👴👵|👥|Kogo ~odwiedzam w każdą niedzielę|odwiedzam dziadków|odwiedzam znajomych
Which fruit|prefer|prefer oranges|prefer lemons|🍊|🍋|Które owoce ~wolę|wolę pomarańcze|wolę cytryny
What time|finish work|finish work at six o'clock|finish work at ten o'clock|🕕|🕙|O której godzinie ~kończę pracę|kończę pracę o szóstej|kończę pracę o dziesiątej
What|hate|hate frogs|hate mice|🐸|🐭|Czego ~nienawidzę|nienawidzę żab|nienawidzę myszy`);
PSWH.find(x => x.pa.startsWith('czuję się źle')).pa = 'czuję zmęczenie';
const PSFX = T('q|a|e|en|pq|pa', `
How much does this jacket cost?|It costs ten pounds.|🧥💷|£10|Ile kosztuje ta kurtka?|Kosztuje dziesięć funtów.
How much does this cap cost?|It costs fifteen pounds.|🧢💷|£15|Ile kosztuje ta czapka?|Kosztuje piętnaście funtów.
When does the bus leave?|It leaves in five minutes.|🚌|5 min|Kiedy odjeżdża autobus?|Odjeżdża za pięć minut.
When does the train leave?|It leaves in twenty minutes.|🚆|20 min|Kiedy odjeżdża pociąg?|Odjeżdża za dwadzieścia minut.
Does it often rain in the UK?|Yes, it does. It often rains in the UK.|🇬🇧🌧️|✅|Czy w Wielkiej Brytanii często pada deszcz?|Tak. W Wielkiej Brytanii często pada deszcz.
Does it often snow in Egypt?|No, it doesn't. It's usually hot and sunny.|🇪🇬❄️|❌|Czy w Egipcie często pada śnieg?|Nie. Zwykle jest gorąco i słonecznie.
Does this smartwatch belong to you?|Yes, it does. It belongs to me.|⌚|✅|Czy ten smartwatch należy do ciebie?|Tak. Należy do mnie.
Does this phone belong to you?|No, it doesn't. It belongs to my sister.|📱|❌|Czy ten telefon należy do ciebie?|Nie. Należy do mojej siostry.
What does your cat often do?|It often sleeps.|🐱😴|sleep|Co często robi twój kot?|Często śpi.
What does your dog like doing?|It likes playing with a ball.|🐶🎾|play with a ball|Co lubi robić twój pies?|Lubi bawić się piłką.
When do your parents get up?|They get up at six o'clock.|👨‍👩‍👧🕕|6:00|O której wstają twoi rodzice?|Wstają o szóstej.
What do people in Italy often eat?|They often eat spaghetti.|🇮🇹🍝|spaghetti|Co często jedzą ludzie we Włoszech?|Często jedzą spaghetti.
What do people in Japan often eat?|They often eat sushi.|🇯🇵🍣|sushi|Co często jedzą ludzie w Japonii?|Często jedzą sushi.
What do people do at the disco?|They dance.|🪩💃|dance|Co robią ludzie na dyskotece?|Tańczą.
What do people need at the swimming pool?|They need a towel.|🏊🧖|a towel|Czego ludzie potrzebują na basenie?|Potrzebują ręcznika.
How often does your grandma bake a cake?|She bakes a cake twice a month.|👵🎂|twice a month|Jak często twoja babcia piecze ciasto?|Piecze ciasto dwa razy w miesiącu.
Do you think tennis is the best sport?|No, I don't. I think football is the best sport.|🎾⚽|❌|Czy uważasz, że tenis to najlepszy sport?|Nie. Uważam, że piłka nożna to najlepszy sport.`);
const PSP = [YOU, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma')), CH = [{ c: 'a' }, { c: 'b' }];
add({ id: 'present-simple', t: 'Pełnym zdaniem', en: 'Present Simple: questions and answers', i: '💬', g: 'day', lv: '4–6', d: 'Odpowiadanie pełnym zdaniem: Do you play the guitar? – No, I don’t. I play the piano.', old: ['speaking_game_present_simple.html'], sets: [
  { n: 'Tak albo nie', task: 'A pyta. B odpowiada pełnym zdaniem: ✅ tak albo ❌ nie i poprawia.', f: ['Do you / Does he …?', "Yes, I do. I … / No, he doesn't. He …"], pick: { p: PSP, x: PSYN, y: YN }, tiles: p => [p.p, p.y.y ? { e: '✅' + p.x.ea, en: p.x.a.replace('{my}', '…'), pl: p.x.pa } : { e: '❌' + p.x.ea, en: p.x.a.replace('{my}', '…'), pl: p.x.pa }, p.y.y ? null : { e: '✅' + p.x.eb, en: p.x.b, pl: p.x.pb }],
    lines: p => { const q = p.p, A = q === YOU ? I : q, S = cap(A.pr); return [{ w: 'A', t: `${cap(does(q))} ${q.mid} ${base(q, p.x.a)}?`, pl: plQ(q, p.x.pa) + '?', soft: soft(q) }, p.y.y ? { w: 'B', t: `Yes, ${A.pr} ${does(A)}. ${S} ${cj(A, p.x.a)}.`, pl: `Tak. ${cap(plv(p.x.pa, A.ix))}.`, alt: [`Yes, ${A.pr} ${cj(A, p.x.a)}.`, `Yes, ${A.pr} ${does(A)}.`] } : { w: 'B', t: `No, ${A.pr} ${does(A)}n't. ${S} ${cj(A, p.x.b)}.`, pl: `Nie. ${cap(plv(p.x.pb, A.ix))}.`, alt: [`No, ${A.pr} ${does(A)}n't ${base(A, p.x.a)}. ${S} ${cj(A, p.x.b)}.`, `No, ${A.pr} ${does(A)}n't.`] }]; } },
  { n: 'What? Where? How often?', task: 'A pyta, B odpowiada pełnym zdaniem według obrazka.', f: ['What / Where / How often do you …?', 'I … / He …s'], pick: { p: PSP, x: PSWH, c: CH }, tiles: p => [p.p, { e: '❓', en: p.x.w + '…', pl: '' }, { e: p.c.c === 'a' ? p.x.ea : p.x.eb, en: p.x[p.c.c].replace('{my}', '…'), pl: p.x['p' + p.c.c] }],
    lines: p => { const q = p.p, A = q === YOU ? I : q; return [{ w: 'A', t: `${p.x.w} ${does(q)} ${q.mid} ${base(q, p.x.q)}?`, pl: plv(p.x.pq.replace('~', ''), q.ix).replace(/^(Co|Jak często|Gdzie|Skąd|Jak|Kogo|Które owoce|O której godzinie|Czego) /, (m) => m + (q === YOU ? '' : q.plq + ' ')) + '?', soft: soft(q) }, { w: 'B', t: `${cap(A.pr)} ${/^(often|hardly ever) /.test(p.x[p.c.c]) ? p.x[p.c.c].replace(/^(often|hardly ever) (.*)$/, (m, f, r) => f + ' ' + cj(A, r)) : cj(A, p.x[p.c.c])}.`, pl: `${cap(plv(p.x['p' + p.c.c], A.ix))}.` }]; } },
  { n: 'Różne pytania', task: 'A pyta, B odpowiada pełnym zdaniem.', f: ['…?', '…'], pick: { x: PSFX }, tiles: p => [{ e: p.x.e, en: p.x.en, pl: '' }], lines: p => [{ w: 'A', t: p.x.q, pl: p.x.pq }, { w: 'B', t: p.x.a, pl: p.x.pa }] }] });

// Present Simple i Present Continuous
const SCV = T('en|e|pl|pc', `
set the table|🍴|nakrywam do stołu
watch TV|📺|oglądam telewizję
study English|📘|uczę się angielskiego
have lunch|🍱|jem obiad
run in the park|🏃|biegam w parku|biegnę przez park
swim in the pool|🏊|pływam w basenie
go to school|🏫|chodzę do szkoły|idę do szkoły
play football|⚽|gram w piłkę nożną
read a book|📖|czytam książkę
eat breakfast|🥞|jem śniadanie
do {my} homework|📝|odrabiam lekcje
wash the dishes|🧽|myję naczynia
clean {my} room|🧹|sprzątam pokój
ride a bike|🚲|jeżdżę na rowerze|jadę na rowerze
listen to music|🎧|słucham muzyki
write a letter|✉️|piszę list
cook dinner|🍳|gotuję kolację
drink water|💧|piję wodę
make a cake|🎂|piekę ciasto
paint a picture|🎨|maluję obraz
open the window|🪟|otwieram okno
dance|💃|tańczę
tidy the desk|🗂️|porządkuję biurko
help {my} mum|🤝|pomagam mamie`); NGW.biurko = 'biurka'; NGW.kolację = 'kolacji';
`idę idziesz idą iść;jadę jedziesz jadą jechać;biegnę biegniesz biegną biec;porządkuję porządkujesz porządkują porządkować`.split(';').forEach(r => { const [i, y, t, f] = r.split(' '), h = y.slice(0, -2); PV[i] = [i, y, h, h + 'my', h + 'cie', t, f]; });
const SCP = [I, YOU, HE, SHE, WE, THEY].concat(by(NAMES, 'Tom,My sister,My friends,Our friends'));
const SCT = T('en|pl|k|n', `always|zawsze|m|
usually|zwykle|m|
often|często|m|
sometimes|czasami|m|
never|nigdy|m|1
rarely|rzadko|m|
every day|codziennie|e|
every morning|codziennie rano|e|
on Mondays|w poniedziałki|e|
twice a week|dwa razy w tygodniu|e|
at the weekend|w weekend|e|`), CCT = T('en|pl|k', `now|teraz|e
right now|właśnie teraz|e
at the moment|w tej chwili|e
today|dzisiaj|e
Look!|Patrz!|f
Listen!|Posłuchaj!|f`);
[SCT, CCT].forEach((L, i) => L.forEach(x => { x.e = i ? '🔴' : '🔁'; x.c = i; }));
const SCS = p => { const q = p.p, x = p.x, t = p.t, s = p.s.s, X = plW(q); if (!t.c) { if (t.k === 'm') return SGN(q, x, t, s); return SGN(q, x, t, s); }
  const P = x.pc || x.pl, B = base(q, ing(x.en)); if (t.k === 'f') return { t: `${t.en} ${Im(q)} ${B}!`, pl: `${t.pl} ${plS(q, P)}!`, alt: [`${t.en} ${Im(q)} ${B}.`] };
  return s === '+' ? { t: `${Im(q)} ${B} ${t.en}.`, pl: `${plS(q, P)} ${t.pl}.` } : s === '-' ? { t: `${q === I ? "I'm not" : `${q.en} ${be(q)}n't`} ${B} ${t.en}.`, pl: `${plSn(q, P)} ${t.pl}.` } : { t: `${cap(be(q))} ${q.mid} ${B} ${t.en}?`, pl: `${plQ(q, P)} ${t.pl}?` }; };
const scOk = p => !(p.s.s === '?' && p.p === I) && !(/^(never|rarely)$/.test(p.t.en) && p.s.s !== '+') && !(p.t.en === 'sometimes' && p.s.s === '-') && !(p.t.k === 'f' && (p.s.s !== '+' || /^(I|You|We)$/.test(p.p.en))) && !(p.t.en === 'Listen!' && !/music|dance/.test(p.x.en)) && !(/breakfast/.test(p.x.en) && /week|Mon/.test(p.t.en)) && !(/school/.test(p.x.en) && /weekend|twice/.test(p.t.en)) && !(p.x.en === 'eat breakfast' && p.t.en === 'every morning' && 0);
const scSet = (n, T0, task, f) => ({ n, task, f, pick: { s: SIGN, p: SCP, x: SCV, t: T0 }, ok: scOk, tiles: p => [p.s, p.p, actTile(p.x), p.t], lines: p => Object.assign(SCS(p), { soft: soft(p.p) }) });
CCT.find(x => x.en === 'Listen!').ok = 1;
add({ id: 'simple-continuous', t: 'Zwykle czy teraz?', en: 'Present Simple or Present Continuous?', i: '🕒', g: 'grammar', lv: '4–6', d: 'Zwrot czasu podpowiada czas: every day → Present Simple, now → Present Continuous.', old: ['present-simple-continuous.html'], sets: [
  scSet('Zwykle (Simple)', SCT, 'Ułóż zdanie w Present Simple: ➕, ➖ albo ❓.', "… always …s. / … don't … every day. / Does … …?"),
  scSet('Teraz (Continuous)', CCT, 'Ułóż zdanie w Present Continuous: ➕, ➖ albo ❓.', "… is …ing now. / … aren't …ing. / Is … …ing?"),
  Object.assign(scSet('Mieszanka', SCT.concat(CCT), 'Wybierz właściwy czas po zwrocie czasu i ułóż zdanie.', '🔁 → Present Simple · 🔴 → Present Continuous'), { tip: '🔁 zwykle, powtarza się → Simple · 🔴 dzieje się teraz → Continuous' })] });

// ═══════════════ 📍 MIEJSCA I PRZYIMKI ═══════════════
const WPL = T('en|art|e|pl|loc|farm', `fire station|the|🚒|remiza strażacka|w remizie
post office|a|📮|poczta|na poczcie
factory|a|🏭|fabryka|w fabryce
airport|an|✈️|lotnisko|na lotnisku
warehouse|a|📦|magazyn|w magazynie
bank|a|🏦|bank|w banku
office|an|🏢|biuro|w biurze
town hall|the|🏛️|ratusz|w ratuszu
supermarket|a|🛒|supermarket|w supermarkecie
hospital|a|🏥|szpital|w szpitalu
school|a|🏫|szkoła|w szkole
farm|a|🚜|gospodarstwo rolne|w gospodarstwie rolnym|1`), WPP = [I, YOU, HE, SHE, WE, THEY].concat(by(NAMES, 'My mum,My dad,Tom,Emma,My parents,Tom and Mia'));
const beS = (p, s, rest) => (s === '+' ? `${p.en} ${be(p)} ${rest}.` : s === '-' ? (p === I ? `I'm not ${rest}.` : `${p.en} ${be(p)}n't ${rest}.`) : `${cap(be(p))} ${p.mid} ${rest}?`);
const bePl = (p, s, rest) => (s === '?' ? `Czy ${p.ix > 1 && p.ix !== 3 ? p.plq + ' ' : ''}${beP(p)} ${rest}?` : cap(`${plW(p)}${s === '-' ? 'nie ' : ''}${beP(p)} ${rest}.`));
const prepSet = (n, prep, task, f, tip) => ({ n, task, f, tip, pick: { s: SIGN, p: WPP, w: WPL.filter(x => !(prep === 'in' && x.en === 'school' && 0)) }, ok: p => !(p.s.s === '?' && p.p === I), lines: p => ({ t: beS(p.p, p.s.s, `${p.w.farm ? 'on' : prep} the ${p.w.en}`), pl: bePl(p.p, p.s.s, p.w.loc), soft: soft(p.p) }) });
add({ id: 'workplaces', t: 'Miejsca pracy: at, in, on', en: 'Workplaces: work at, be at, be in', i: '🏢', g: 'place', lv: '4–6', d: 'My mum works at a bank. Tom isn’t in the office. We’re on the farm.', old: ['at_in_on.html'], sets: [
  { n: 'Pracować (at)', task: 'Ułóż zdanie: ➕, ➖ albo ❓. Miejsce pracy: at (ale: on a farm).', f: "… works at a … / … doesn't work at a … / Does … work at a …?", pick: { s: SIGN, p: WPP, w: WPL }, ok: p => !(p.s.s === '?' && p.p === I), lines: p => { const q = p.p, r = `${p.w.farm ? 'on' : 'at'} ${p.w.art} ${p.w.en}`, d = does(q), s = p.s.s; return { t: s === '+' ? `${q.en} ${cj(q, 'work')} ${r}.` : s === '-' ? `${q.en} ${d}n't work ${r}.` : `${cap(d)} ${q.mid} work ${r}?`, pl: s === '+' ? `${plS(q, 'pracuję')} ${p.w.loc}.` : s === '-' ? `${plSn(q, 'pracuję')} ${p.w.loc}.` : `${plQ(q, 'pracuję')} ${p.w.loc}?`, alt: p.w.farm ? [] : ['in', 'at'].map(z => (s === '+' ? `${q.en} ${cj(q, 'work')} ${z} ${p.w.art} ${p.w.en}.` : '')).filter(Boolean), soft: soft(q) }; } },
  prepSet('Być na miejscu (at)', 'at', 'Ułóż zdanie: ➕, ➖ albo ❓. Miejsce pobytu: at the… (ale: on the farm).', "… is at the … / … isn't at the … / Is … at the …?"),
  prepSet('Być w środku (in)', 'in', 'Ułóż zdanie: ➕, ➖ albo ❓. Wewnątrz budynku: in the… (ale: on the farm).', "… is in the … / … isn't in the … / Is … in the …?")] });

const PRP = T('en|pl|k|c', `in|w|in|loc
on|na|on|loc
under|pod|under|ins
next to|obok|next|gen
behind|za|behind|ins
in front of|przed|front|ins`);
const PTH = T('en|e|pl|x|g', `ball|⚽|piłka|piłki|f
cat|🐱|kot|koty|m
teddy bear|🧸|miś|misie|m
book|📕|książka|książki|f
apple|🍎|jabłko|jabłka|n
cap|🧢|czapka|czapki|f
toy car|🚗|autko|autka|n
mouse|🐭|mysz|myszy|f`); PTH.forEach(x => { x.p = pl(x.en); });
const PBX = T('en|e|pl|loc|ins|gen|no', `box|📦|pudełko|pudełku|pudełkiem|pudełka|
bag|👜|torba|torbie|torbą|torby|
table|🟫|stół|stole|stołem|stołu|in
chair|🪑|krzesło|krześle|krzesłem|krzesła|in
bed|🛏️|łóżko|łóżku|łóżkiem|łóżka|in
sofa|🛋️|kanapa|kanapie|kanapą|kanapy|in`);
const prT = p => ({ e: '', en: p.r.en, pl: p.r.pl, pos: { k: p.r.k, a: p.t.e, b: p.b.e, n: p.m && p.m.m ? 2 : 1 } }), prPl = p => `${p.r.pl} ${p.b[p.r.c]}`;
add({ id: 'prepositions', t: 'Gdzie jest piłka?', en: 'in, on, under, next to, behind, in front of', i: '📦', g: 'place', lv: '1–3', d: 'Przyimki miejsca: The ball is under the box. Where is the cat? – It’s behind the sofa.', old: [], more: [['prepositions-3d.html', 'Prepositions 3D — pudełko, które można obracać']], sets: [
  { n: 'Piłka i pudełko', task: 'Powiedz, gdzie jest piłka (albo gdzie są piłki).', f: 'The ball is … the box. / The balls are … the box.', pick: { r: PRP, m: [{ m: 0 }, { m: 1 }] }, tiles: p => [prT({ r: p.r, t: PTH[0], b: PBX[0], m: p.m })], lines: p => ({ t: `The ${p.m.m ? 'balls are' : 'ball is'} ${p.r.en} the box.`, pl: `${p.m.m ? 'Piłki są' : 'Piłka jest'} ${prPl({ r: p.r, b: PBX[0] })}.` }) },
  { n: 'Różne rzeczy', task: 'Powiedz, gdzie to jest.', f: 'The … is … the …', pick: { t: PTH, r: PRP, b: PBX }, ok: p => p.b.no !== p.r.en, tiles: p => [p.t, prT(p), p.b], lines: p => ({ t: `The ${p.t.en} is ${p.r.en} the ${p.b.en}.`, pl: `${cap(p.t.pl)} jest ${prPl(p)}.` }) },
  { n: 'Where is…?', task: 'A pyta, B odpowiada.', f: ['Where is the …? / Where are the …?', "It's … the … / They're … the …"], pick: { t: PTH, r: PRP, b: PBX, m: [{ m: 0 }, { m: 1 }] }, ok: p => p.b.no !== p.r.en, tiles: p => [p.m.m ? { e: p.t.e + p.t.e, en: p.t.p, pl: p.t.x } : p.t, prT(p), p.b], lines: p => [{ w: 'A', t: p.m.m ? `Where are the ${p.t.p}?` : `Where is the ${p.t.en}?`, pl: p.m.m ? `Gdzie są ${p.t.x}?` : `Gdzie jest ${p.t.pl}?` }, { w: 'B', t: `${p.m.m ? "They're" : "It's"} ${p.r.en} the ${p.b.en}.`, pl: `${p.m.m ? 'Są' : 'Jest'} ${prPl(p)}.` }] }] });

const TOYS = T('en|e|pl|g', `skateboard|🛹|deskorolka|f
kite|🪁|latawiec|m
doll|🪆|lalka|f
board game|🎲|gra planszowa|f
scooter|🛴|hulajnoga|f
car|🚗|samochód|m
bike|🚲|rower|m
computer game|🎮|gra komputerowa|f
ball|⚽|piłka|f
teddy bear|🧸|miś|m
robot|🤖|robot|m`), TLOC = T('en|pl|k|b', `in the cupboard|w szafce|in|🗄️
on the table|na stole|on|🟫
under the table|pod stołem|under|🟫
in the box|w pudełku|in|📦
under the bed|pod łóżkiem|under|🛏️
on the chair|na krześle|on|🪑`);
const mój = g => ({ f: 'moja', m: 'mój', n: 'moje' }[g]), twój = g => ({ f: 'twoja', m: 'twój', n: 'twoje' }[g]);
const MADE = T('en|e|pl|g|m', `pencil|✏️|ołówek|m|wood
book|📖|książka|f|paper
doll|🪆|lalka|f|plastic
bike|🚲|rower|m|metal
table|🟫|stół|m|wood
newspaper|📰|gazeta|f|paper
key|🔑|klucz|m|metal
toy robot|🤖|robot|m|plastic
bottle|🧴|butelka|f|plastic
chair|🪑|krzesło|n|wood
spoon|🥄|łyżka|f|metal`), MAT = T('en|e|pl', `wood|🪵|drewna
paper|📄|papieru
plastic|🧴|plastiku
metal|⚙️|metalu`);
const tlT = (l, t) => ({ e: '', en: l.en, pl: l.pl, pos: { k: l.k, a: t.e, b: l.b, n: 1 } });
add({ id: 'where-is-toy', t: 'Gdzie jest deskorolka?', en: 'Where is my skateboard? What’s it made of?', i: '🛹', g: 'place', lv: '1–3', d: 'Zabawki: Where’s my kite? It’s under the table. Z czego to jest: made of wood.', old: ['where_is_my_skateboard.html'], sets: [
  { n: 'Gdzie to jest?', task: 'A pyta o zabawkę, B odpowiada.', f: ['Where is my …?', "It's …"], pick: { t: TOYS, l: TLOC }, ok: p => !(p.t.en === 'bike' && p.l.k !== 'under'), tiles: p => [p.t, tlT(p.l, p.t)], lines: p => [{ w: 'A', t: `Where is my ${p.t.en}?`, pl: `Gdzie jest ${mój(p.t.g)} ${p.t.pl}?` }, { w: 'B', t: `It's ${p.l.en}.`, pl: `Jest ${p.l.pl}.` }] },
  { n: 'Zgadywanie', task: 'B chowa zabawkę, A zgaduje: Is it…?', f: ['Is it …?', "Yes, it is. / No, it isn't. It's …"], pick: { t: TOYS, l: TLOC, g: TLOC }, ok: p => p.t.en !== 'bike', tiles: p => [p.t, Object.assign({}, p.g, { e: '🤔' }), tlT(p.l, p.t)], lines: p => { const y = p.l === p.g; return [{ w: 'A', t: `Is it ${p.g.en}?`, pl: `Czy to jest ${p.g.pl}?` }, { w: 'B', t: y ? 'Yes, it is.' : `No, it isn't. It's ${p.l.en}.`, pl: y ? 'Tak.' : `Nie. Jest ${p.l.pl}.`, alt: y ? [] : ["No, it isn't."] }]; } },
  { n: 'Z czego to jest?', task: 'A pyta, z czego zrobiona jest ta rzecz. B odpowiada.', f: ["What's your … made of?", "It's made of …"], pick: { m: MADE, y: MAT }, ok: p => p.m.m === p.y.en, lines: p => [{ w: 'A', t: `What's your ${p.m.en} made of?`, pl: `Z czego jest ${twój(p.m.g)} ${p.m.pl}?` }, { w: 'B', t: `It's made of ${p.y.en}.`, pl: `Jest z ${p.y.pl}.`, alt: [`My ${p.m.en} is made of ${p.y.en}.`] }] }] });

// ═══════════════ 💪 UMIEM ═══════════════
const CAN = T('en|e|x', `swim|🏊|pływać
dance|💃|tańczyć
sing|🎤|śpiewać
ride a bike|🚲|jeździć na rowerze
play football|⚽|grać w piłkę nożną
play basketball|🏀|grać w koszykówkę
play tennis|🎾|grać w tenisa
play the piano|🎹|grać na pianinie
play the guitar|🎸|grać na gitarze
draw|✏️|rysować
cook|🍳|gotować
run fast|🏃|szybko biegać
jump high|🦘|wysoko skakać
climb a tree|🌳|wspinać się na drzewo
skate|⛸️|jeździć na łyżwach
roller-skate|🛼|jeździć na rolkach
ski|⛷️|jeździć na nartach
ride a horse|🐴|jeździć konno
read|📖|czytać
write|✍️|pisać
whistle|😗|gwizdać
play chess|♟️|grać w szachy`); CAN.forEach(x => { x.pl = x.x; });
const CANP = [I, YOU, HE, SHE, WE, THEY].concat(by(NAMES, 'Tom,Emma,My sister,My brother')), WEL = [{ en: 'well', e: '👍', pl: 'dobrze' }, { en: 'very well', e: '🌟', pl: 'bardzo dobrze' }];
const CANW = CAN.filter(x => !/fast|high|tree/.test(x.en)), CPLC = T('en|e|pl|l|pp', `play football|⚽|gram w piłkę nożną|in the park|w parku
ride a bike|🚲|jeżdżę na rowerze|in the park|w parku
roller-skate|🛼|jeżdżę na rolkach|in the park|w parku
swim|🏊|pływam|in the swimming pool|na basenie
walk|🚶|chodzę|in the mountains|po górach
ski|⛷️|jeżdżę na nartach|in the mountains|w górach
skate|⛸️|jeżdżę na łyżwach|at the ice rink|na lodowisku
play tennis|🎾|gram w tenisa|at the sports centre|w centrum sportowym
play basketball|🏀|gram w koszykówkę|at school|w szkole
play with my dog|🐶|bawię się z psem|in the garden|w ogrodzie`); CPLC.forEach(x => { x.pe = x.l; });
add({ id: 'can', t: 'Umiem, nie umiem', en: 'I can swim. Can you…?', i: '💪', g: 'me', lv: '1–3', d: 'Umiejętności: I can ride a bike. Can you swim? – Yes, I can. / No, I can’t.', old: [], sets: [
  { n: 'Umie czy nie?', task: 'Powiedz, co ta osoba umie (✅) albo czego nie umie (❌).', f: "… can … / … can't …", pick: { p: CANP, x: CAN, y: YN }, lines: p => ({ t: `${p.p.en} ${p.y.y ? 'can' : "can't"} ${p.x.en}.`, pl: cap(`${plW(p.p)}${p.y.y ? '' : 'nie '}${plv('umiem', p.p.ix)} ${p.x.x}.`), soft: soft(p.p) }) },
  { n: 'Can you…?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Can you / he / she …?', "Yes, I can. / No, he can't."], pick: { p: [YOU, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma')), x: CAN, y: YN }, lines: p => { const A = p.p === YOU ? I : p.p; return [{ w: 'A', t: `Can ${p.p.mid} ${p.x.en}?`, pl: `${plQ(p.p, 'umiem')} ${p.x.x}?`, soft: soft(p.p) }, { w: 'B', t: p.y.y ? `Yes, ${A.pr} can.` : `No, ${A.pr} can't.`, pl: p.y.y ? 'Tak.' : 'Nie.' }]; } },
  { n: 'Dobrze, bardzo dobrze', task: 'Powiedz, jak dobrze ta osoba to umie.', f: '… can … well / very well.', pick: { p: CANP, x: CANW, w: WEL }, lines: p => ({ t: `${p.p.en} can ${p.x.en} ${p.w.en}.`, pl: cap(`${plW(p.p)}${plv('umiem', p.p.ix)} ${p.w.pl} ${p.x.x}.`), soft: soft(p.p) }) },
  { n: 'Umiem…, ale nie umiem…', task: 'Powiedz, co umiesz (✅), a czego nie umiesz (❌).', f: "I can …, but I can't …", pick: { x: CAN, z: CAN }, ok: p => p.x !== p.z, tiles: p => [Object.assign({}, p.x, { e: '✅' + p.x.e }), Object.assign({}, p.z, { e: '❌' + p.z.e })], lines: p => ({ t: `I can ${p.x.en}, but I can't ${p.z.en}.`, pl: `Umiem ${p.x.x}, ale nie umiem ${p.z.x}.` }) },
  { n: 'Gdzie to robisz?', task: 'A pyta, gdzie to robisz. B odpowiada.', f: ['Where do you …?', 'I … in the park.'], pick: { x: CPLC, z: [{ e: '📍', en: '', pl: '' }] }, tiles: p => [p.x, { e: '📍', en: p.x.l, pl: p.x.pp }], lines: p => [{ w: 'A', t: `Where do you ${p.x.en.replace('my', 'your')}?`, pl: `Gdzie ${plv(p.x.pl, 1)}?` }, { w: 'B', t: `I ${p.x.en} ${p.x.l}.`, pl: `${cap(p.x.pl)} ${p.x.pp}.` }] }] });

// ═══════════════ 🧩 GRAMATYKA ═══════════════
// Przymiotnik w rodzaju: nudny → nudna / nudne
const adjPl = (x, g) => x.split(' ').map((w, i) => (i ? w : g === 'm' ? w : g === 'f' ? w.replace(/ni$/, 'nia').replace(/(y|i)$/, 'a') : w.replace(/([kg])i$/, '$1ie').replace(/ni$/, 'nie').replace(/y$/, 'e'))).join(' ');
const pG = p => (/^(he)$/.test(p.pr) ? 'm' : p.pr === 'she' ? 'f' : ''), adjP = (p, x, v) => (p.ix === 2 ? adjPl(x, pG(p)) : p.ix < 2 ? `${x} / ${adjPl(x, 'f')}` : v);
const BEW = T('en|e|pl|v|k', `from Australia|🇦🇺|z Australii||f
from Egypt|🇪🇬|z Egiptu||f
from China|🇨🇳|z Chin||f
from Poland|🇵🇱|z Polski||f
from Canada|🇨🇦|z Kanady||f
funny|😂|zabawny|zabawni|a
nice|😊|miły|mili|a
friendly|🤗|przyjazny|przyjaźni|a
clever|🧠|mądry|mądrzy|a
helpful|🤝|pomocny|pomocni|a
kind|💛|życzliwy|życzliwi|a
quiet|🤫|cichy|cisi|a
shy|🙈|nieśmiały|nieśmiali|a
sporty|🏅|wysportowany|wysportowani|a
popular|🌟|popularny|popularni|a
tired|😴|zmęczony|zmęczeni|a
hungry|🍽️|głodny|głodni|a`), HGW = T('en|e|ak|g', `a T-shirt|👕|koszulkę|koszulki
jeans and trainers|👖👟|dżinsy i buty sportowe|dżinsów ani butów sportowych
sandals and socks|🩴🧦|sandały i skarpetki|sandałów ani skarpetek
a hat|🎩|kapelusz|kapelusza
a book|📕|książkę|książki
a computer|💻|komputer|komputera
a desk|🪑|biurko|biurka
a notebook|📓|zeszyt|zeszytu
a pen|🖊️|długopis|długopisu
a pencil|✏️|ołówek|ołówka
a pencil case|👝|piórnik|piórnika
a rubber|🧼|gumkę do mazania|gumki do mazania
a schoolbag|🎒|plecak|plecaka
a crayon|🖍️|kredkę|kredki
a felt-tip pen|🖍️|flamaster|flamastra
a gel pen|🖋️|długopis żelowy|długopisu żelowego
a glue stick|🧴|klej w sztyfcie|kleju w sztyfcie
a ruler|📏|linijkę|linijki
a charger|🔌|ładowarkę|ładowarki
a comb|💇|grzebień|grzebienia
a hairbrush|🪮|szczotkę do włosów|szczotki do włosów
headphones|🎧|słuchawki|słuchawek
a key|🔑|klucz|klucza
a memory stick|💾|pendrive|pendrive'a
a purse|👛|portmonetkę|portmonetki
a remote|📺|pilota|pilota
a smartphone|📱|smartfon|smartfona
a tissue|🤧|chusteczkę|chusteczki
an umbrella|☂️|parasol|parasola`); HGW.forEach(x => { x.pl = x.ak; });
const BHP = WHOA.filter(p => !/^(The girls|My classmates)$/.test(p.en));
const beL = p => { const q = p.p, s = p.s.s, x = p.x; return { t: s === '+' && /^(I|You|He|She|We|They)$/.test(q.en) ? `${Im(q)} ${x.en}.` : beS(q, s, x.en), pl: x.k === 'f' ? bePl(q, s, x.pl) : bePl(q, s, adjP(q, x.pl, x.v)), soft: soft(q) }; };
const hgL = p => { const q = p.p, s = p.s.s, x = p.x, H = has(q); return { t: s === '+' ? `${/^(I|You|He|She|We|They)$/.test(q.en) ? Ive(q) : `${q.en} ${H}`} got ${x.en}.` : s === '-' ? `${q.en} ${H}n't got ${/ and /.test(x.en) ? x.en.replace(' and ', ' or ') : x.en}.` : `${cap(H)} ${q.mid} got ${x.en}?`, alt: s === '-' && / and /.test(x.en) ? [`${q.en} ${H}n't got ${x.en}.`] : [], pl: s === '?' ? `${plQ(q, 'mam')} ${x.ak}?` : s === '+' ? `${plS(q, 'mam')} ${x.ak}.` : cap(`${plW(q)}nie ${plv('mam', q.ix)} ${x.g}.`), soft: soft(q) }; };
const noIQ = p => !(p.s.s === '?' && p.p === I);
add({ id: 'be-have-got', t: 'Być czy mieć?', en: 'to be or have got?', i: '⚖️', g: 'grammar', lv: '4–6', d: 'She’s from Egypt. / She’s got a hat. Kiedy am, is, are, a kiedy have got, has got.', old: ['be-have-got.html'], sets: [
  { n: 'to be', task: 'Ułóż zdanie z am / is / are: ➕, ➖ albo ❓.', f: "… is … / … isn't … / Is … …?", pick: { s: SIGN, p: BHP, x: BEW }, ok: noIQ, lines: beL },
  { n: 'have got', task: 'Ułóż zdanie z have got / has got: ➕, ➖ albo ❓.', f: "… has got … / … hasn't got … / Has … got …?", pick: { s: SIGN, p: BHP, x: HGW }, ok: noIQ, lines: hgL },
  { n: 'Mieszanka', task: 'Zdecyduj: to be czy have got? Potem ułóż zdanie.', f: 'Jaki? Skąd? → am / is / are · Co ma? → have got / has got', pick: { s: SIGN, p: BHP, x: BEW.concat(HGW) }, ok: noIQ, lines: p => (p.x.k ? beL(p) : hgL(p)) },
  { n: 'Pytanie i odpowiedź', task: 'A pyta, B krótko odpowiada: ✅ / ❌.', f: ['Is he …? / Has she got …?', "Yes, he is. / No, she hasn't."], pick: { p: [YOU, HE, SHE, THEY].concat(by(NAMES, 'Tom,Emma')), x: BEW.concat(HGW), y: YN }, lines: p => { const q = p.p, A = q === YOU ? I : q, B = p.x.k; const l = (B ? beL : hgL)({ p: q, x: p.x, s: { s: '?' } }), v = B ? be(A) : has(A); return [Object.assign({ w: 'A' }, l), { w: 'B', t: p.y.y ? `Yes, ${A.pr} ${v}.` : v === 'am' ? "No, I'm not." : `No, ${A.pr} ${v}n't.`, pl: p.y.y ? 'Tak.' : 'Nie.' }]; } }] });

// Zaimki: me, you, him, her, it, us, them
const OPB = T('a|b|w|p|pa|pb', `
I'm looking for Robert.|I have to talk to ___.|Robert|him|Szukam Roberta.|Muszę z nim porozmawiać.
This is my project.|Do you like ___?|project|it|To jest mój projekt.|Podoba ci się?
We are having problems with this exercise.|Can you help ___?|we|us|Mamy kłopot z tym zadaniem.|Czy możesz nam pomóc?
I often visit my cousins in Cracow.|I think I'll see ___ next weekend, too.|cousins|them|Często odwiedzam kuzynów w Krakowie.|Myślę, że zobaczę ich też w następny weekend.
You can't do this by yourself.|I can help ___.|you|you|Nie dasz rady zrobić tego w pojedynkę.|Mogę ci pomóc.
My mum is a good cook.|I often cook with ___.|mum|her|Moja mama dobrze gotuje.|Często z nią gotuję.
I'm looking for my pen.|I can't find ___.|pen|it|Szukam długopisu.|Nie mogę go znaleźć.
Those boys are Tom and Peter.|Do you know ___?|Tom and Peter|them|Ci chłopcy to Tom i Peter.|Czy ich znasz?
Tina has got a big problem.|We have to help ___.|Tina|her|Tina ma duży kłopot.|Musimy jej pomóc.
I am having problems with my phone.|Can you hear ___ now?|I|me|Mam kłopot z telefonem.|Czy teraz mnie słyszysz?
Paul lives in that house over there.|Let's go and see ___.|Paul|him|Paul mieszka w tamtym domu.|Chodźmy go odwiedzić.
We are going camping this weekend.|Would you like to go with ___?|we|us|W ten weekend jedziemy pod namiot.|Chcesz pojechać z nami?`);
const OPW = T('en|e|o|k|a|d|i', `
I|🙋|me|p|mnie|mi|mną
you|🫵|you|p|cię|ci|tobą
he|👦|him|p|go|mu|nim
she|👧|her|p|ją|jej|nią
we|👫|us|p|nas|nam|nami
they|👥|them|p|ich|im|nimi
my mum|👩|her|p|ją|jej|nią
my dad|👨|him|p|go|mu|nim
my sister|👧🏻|her|p|ją|jej|nią
my brother|👦🏻|him|p|go|mu|nim
my grandparents|👴👵|them|p|ich|im|nimi
my friends|👫|them|p|ich|im|nimi
Tom|👦|him|p|go|mu|nim
Anna|👧🏼|her|p|ją|jej|nią
Tom and Peter|👬|them|p|ich|im|nimi
Mrs Smith|👩‍🏫|her|p|ją|jej|nią
Mr Brown|👨‍🏫|him|p|go|mu|nim
my brother and I|👦🙋|us|p|nas|nam|nami
our neighbours|🏘️|them|p|ich|im|nimi
my cat|🐱|it|t|go|mu|nim
the dog|🐶|it|t|go|mu|nim
my phone|📱|it|t|go|mu|nim
my books|📚|them|t|je|im|nimi
my bike|🚲|it|t|go|mu|nim
this song|🎵|it|t|ją|jej|nią
these shoes|👟|them|t|je|im|nimi
the keys|🔑|them|t|je|im|nimi`); OPW.forEach(x => { x.pl = '→ ?'; });
const OPL = { him: 'niego', her: 'nią', it: 'to', me: 'mnie', you: 'ciebie', us: 'nas', them: 'nich' };
const OPF = T('en|k|s|pl', `
Look at ___!|a||Spójrz na {n}!
Can you see ___?|a|you|Czy {a} widzisz?
I like ___ very much.|a|I|Bardzo {a} lubię.
I'm looking for ___.|a|I|Szukam {g}.
I can't find ___.|a|I|Nie mogę {g2} znaleźć.
Do you like ___?|a|you|Czy {a} lubisz?
Take a photo of ___!|a||Zrób {d} zdjęcie!
I often help ___.|p|I|Często {d} pomagam.
Can you call ___?|p|you|Czy możesz do {g} zadzwonić?
Let's wait for ___.|p|we|Poczekajmy na {n}.
I play football with ___.|p|I|Gram z {i} w piłkę nożną.
Do you know ___?|p|you|Czy {a} znasz?
Please give this book to ___.|p||Daj {d} tę książkę, proszę.
I'm talking to ___.|p|I|Rozmawiam z {i}.
We often visit ___.|p|we|Często {a} odwiedzamy.
Listen to ___!|p||Posłuchaj {g}!
Can you hear ___?|p|you|Czy {a} słyszysz?
This present is for ___.|p||Ten prezent jest dla {g}.
I want to buy ___.|t|I|Chcę {a} kupić.
Can I borrow ___?|t|I|Czy mogę {a} pożyczyć?
Please don't touch ___!|t||Proszę, nie dotykaj {g}!
I use ___ every day.|t|I|Używam {g} codziennie.
Put ___ on the table, please.|t||Połóż {a} na stole, proszę.`);
const opPl = (f, w) => { const fem = w.a === 'ją', plr = w.o === 'them', G = plr ? 'ich' : { me: 'mnie', you: 'ciebie', us: 'nas' }[w.o] || (fem ? 'jej' : 'go'), Gp = plr ? 'nich' : { me: 'mnie', you: 'ciebie', us: 'nas' }[w.o] || (fem ? 'niej' : 'niego'), N = plr ? (w.k === 't' ? 'nie' : 'nich') : { me: 'mnie', you: 'ciebie', us: 'nas' }[w.o] || (fem ? 'nią' : 'niego'); return f.pl.replace('{a}', w.a).replace('{d}', w.d).replace(' z {i}', (w.i === 'mną' ? ' ze ' : ' z ') + w.i).replace('{i}', w.i).replace('{n}', N).replace('{g2}', G).replace(/(do|dla) \{g\}/, '$1 ' + Gp).replace('{g}', G); };
add({ id: 'object-pronouns', t: 'Mnie, ciebie, jego…', en: 'Object pronouns: me, you, him, her, it, us, them', i: '👉', g: 'grammar', lv: '4–6', d: 'Zamiast imienia lub rzeczy wstaw zaimek: Look at Tom! → Look at him!', old: ['object-pronouns.html'], sets: [
  { n: 'Dwa zdania', task: 'Przeczytaj pierwsze zdanie i powiedz drugie z właściwym zaimkiem.', f: 'me · you · him · her · it · us · them', pick: { x: OPB, z: [{ e: '👉', en: '', pl: '' }] }, tiles: p => [{ e: '💬', en: p.x.a, pl: p.x.pa }, { e: '👉', en: p.x.b, pl: '' }], lines: p => ({ t: p.x.b.replace('___', p.x.p), pl: p.x.pb }) },
  { n: 'Wstaw zaimek', task: 'Powiedz całe zdanie. Zamiast osoby lub rzeczy z obrazka użyj zaimka.', f: 'I → me · he → him · she → her · we → us · they → them', pick: { w: OPW, f: OPF }, ok: p => (p.f.k === 'a' || p.f.k === p.w.k) && !(p.w.o === 'me' && p.f.s === 'I') && !(p.w.o === 'us' && /^(I|we)$/.test(p.f.s)) && !(p.w.o === 'you' && (p.f.s === 'you' || !p.f.s && !/present/.test(p.f.en))), tiles: p => [{ e: p.w.e, en: p.w.en, pl: '' }, { e: '👉', en: p.f.en, pl: '' }], lines: p => ({ t: p.f.en.replace('___', p.w.o), pl: opPl(p.f, p.w) }) }] });

// Zawody: have to, miejsce pracy
const JOB = T('sg|p|e|plS|plP|do|act|w', `
scientist||🔬|naukowiec|naukowcy|do experiments|robić eksperymenty|
plumber||🔧|hydraulik|hydraulicy|fix leaks|naprawiać przecieki|
cashier||💵|kasjer lub kasjerka|kasjerzy|give change to customers|wydawać resztę klientom|in a supermarket
nurse||💉|pielęgniarka|pielęgniarki|look after patients|opiekować się pacjentami|in a hospital
farmer||🚜|rolnik|rolnicy|grow crops|uprawiać rośliny|on a farm
engineer||🏗️|inżynier|inżynierowie|build bridges|budować mosty|
lawyer||⚖️|prawnik|prawnicy|help people with the law|pomagać ludziom w sprawach prawnych|in an office
police officer||👮|policjant|policjanci|catch criminals|łapać przestępców|at the police station
firefighter||🚒|strażak|strażacy|put out fires|gasić pożary|at the fire station
vet||🐾|weterynarz|weterynarze|help animals|pomagać zwierzętom|
teacher||🧑‍🏫|nauczyciel|nauczyciele|teach students|uczyć uczniów|in a school
actor||🎭|aktor|aktorzy|act in a play or a film|grać w sztuce lub filmie|
hairdresser||💇|fryzjer|fryzjerzy|cut hair|strzyc włosy|
writer||✍️|pisarz|pisarze|write books|pisać książki|
mechanic||🔩|mechanik|mechanicy|fix cars|naprawiać samochody|
pilot||✈️|pilot|piloci|fly planes|pilotować samoloty|at an airport
postman|postmen|📮|listonosz|listonosze|deliver parcels and letters|dostarczać paczki i listy|in a post office
waiter||🍽️|kelner|kelnerzy|serve food|podawać jedzenie|in a restaurant
shop assistant||🛍️|sprzedawca|sprzedawcy|sell products|sprzedawać produkty|in a supermarket
sports centre manager||🏟️|kierownik centrum sportowego|kierownicy centrum sportowego|give instructions to the other workers|dawać polecenia innym pracownikom|
bank worker||🏦|pracownik banku|pracownicy banku|count money|liczyć pieniądze|in a bank`);
JOB.forEach(x => { x.p = x.p || pl(x.sg); x.en = x.sg; x.pl = x.plS; });
const JACT = JOB.map(x => ({ en: x.do, e: x.e, pl: x.act, j: x })), JW = T('en|pl|e', `in a supermarket|w supermarkecie|🛒
in a hospital|w szpitalu|🏥
on a farm|w gospodarstwie rolnym|🚜
in an office|w biurze|🏢
at the police station|na komendzie policji|🚓
at the fire station|w remizie|🚒
in a school|w szkole|🏫
at an airport|na lotnisku|✈️
in a post office|na poczcie|📮
in a restaurant|w restauracji|🍽️
in a bank|w banku|🏦
in a factory|w fabryce|🏭`), NUMS = [{ m: 1, e: '👥', en: 'plural', pl: 'liczba mnoga' }, { m: 0, e: '👤', en: 'singular', pl: 'liczba pojedyncza' }];
// dwa zawody, które robią podobne rzeczy — nie pytamy o nie podchwytliwie
const JAMB = (j, x) => j !== x.j && /engineer|mechanic|plumber|shop assistant|cashier|bank worker|sports centre|teacher|police/.test(j.sg) && /engineer|mechanic|plumber|shop assistant|cashier|bank worker|sports centre|teacher|vet|lawyer/.test(x.j.sg);
const jT = p => (p.m.m ? { e: p.j.e, en: p.j.p, pl: p.j.plP } : { e: p.j.e, en: p.j.sg, pl: p.j.plS });
const jQA = (p, q, y, qp, long) => { const m = p.m.m, s = m ? 'they' : 'he or she', d = m ? 'do' : 'does'; return [{ w: 'A', t: q, pl: qp }, { w: 'B', t: y ? `Yes, they ${m ? 'do' : 'do'}.` : "No, they don't.", pl: y ? 'Tak.' : 'Nie.', alt: m ? [] : y ? ['Yes, he does.', 'Yes, she does.'] : ["No, he doesn't.", "No, she doesn't."] }]; };
add({ id: 'have-to-jobs', t: 'Co muszą robić?', en: 'Jobs: Do nurses have to…?', i: '👷', g: 'grammar', lv: '4–6', d: 'Pytania o zawody: Do firefighters have to put out fires? Does a pilot work at an airport?', old: ['brainy6_have_to.html'], sets: [
  { n: 'have to', task: 'A pyta, co musi robić osoba w tym zawodzie. B odpowiada zgodnie z prawdą.', f: ['Do …s have to …? / Does a … have to …?', "Yes, they do. / No, they don't."], pick: { m: NUMS, j: JOB, x: JACT }, ok: p => !JAMB(p.j, p.x), tiles: p => [p.m, jT(p), p.x], lines: p => jQA(p, p.m.m ? `Do ${p.j.p} have to ${p.x.en}?` : `Does ${a(p.j.sg)} have to ${p.x.en}?`, p.x.j === p.j, `Czy ${p.m.m ? p.j.plP + ' muszą' : p.j.plS + ' musi'} ${p.x.pl}?`) },
  { n: 'Gdzie pracują?', task: 'A pyta o miejsce pracy, B odpowiada zgodnie z prawdą.', f: ['Do …s work at / in / on …?', "Yes, they do. / No, they don't."], pick: { m: NUMS, j: JOB.filter(x => x.w), x: JW }, tiles: p => [p.m, jT(p), p.x], lines: p => jQA(p, p.m.m ? `Do ${p.j.p} work ${p.x.en}?` : `Does ${a(p.j.sg)} work ${p.x.en}?`, p.x.en === p.j.w, `Czy ${p.m.m ? p.j.plP + ' pracują' : p.j.plS + ' pracuje'} ${p.x.pl}?`) },
  { n: 'Opisz zawód', task: 'Powiedz, co trzeba robić w tym zawodzie.', f: '…s have to …', pick: { j: JOB, z: [{ e: '💼' }] }, tiles: p => [{ e: p.j.e, en: p.j.p, pl: p.j.plP }, { e: '💼', en: p.j.do, pl: p.j.act }], lines: p => ({ t: `${cap(p.j.p)} have to ${p.j.do}.`, pl: `${cap(p.j.plP)} muszą ${p.j.act}.` }) }] });

// Modals: can, could, have to
const MDA = T('en|al|e|pl|ng|c', `
connect to the printer||🖨️|łączyć się z drukarką||t
download music||🎵|ściągać muzykę|ściągać muzyki|t
download films|download movies|🎬|ściągać filmy|ściągać filmów|t
download files||📥|ściągać pliki|ściągać plików|t
download photos|download pictures|🖼️|ściągać zdjęcia|ściągać zdjęć|t
shut down the computer|turn off the computer;switch off the computer|💻|wyłączać komputer|wyłączać komputera|t
send files||📤|wysyłać pliki|wysyłać plików|t
send photos|send pictures|📸|wysyłać zdjęcia|wysyłać zdjęć|t
send messages||💬|wysyłać wiadomości||t
restart the computer||🔄|uruchamiać komputer od nowa|uruchamiać komputera od nowa|t
check the information|check information|🔎|sprawdzać informacje|sprawdzać informacji|t
click the button|click on the button|🖱️|klikać przycisk|klikać przycisku|t
delete files||🗑️|usuwać pliki|usuwać plików|t
delete apps||📵|usuwać aplikacje|usuwać aplikacji|t
delete photos|delete pictures|🗑️|usuwać zdjęcia|usuwać zdjęć|t
fix the computer|repair the computer|🛠️|naprawiać komputer|naprawiać komputera|t
install a game|install the game|🎮|instalować grę|instalować gry|t
install an app|install the app|📲|instalować aplikację|instalować aplikacji|t
log in to {my} email|log into {my} email|🔐|logować się do poczty||t
log out of Facebook||🚪|wylogować się z Facebooka||t
save photos|save pictures|💾|zapisywać zdjęcia|zapisywać zdjęć|t
save files||💾|zapisywać pliki|zapisywać plików|t
share photos|share pictures|🔗|dzielić się zdjęciami||t
surf the internet|surf the net|🌐|przeglądać internet|przeglądać internetu|t
follow influencers||👀|obserwować influencerów||t
reply to messages|answer messages|↩️|odpowiadać na wiadomości||t
post on Facebook|write a post on Facebook|📝|dodawać wpisy na Facebooku|dodawać wpisów na Facebooku|t
get a phone|get a mobile phone|📱|dostać telefon|dostać telefonu|t
go to training|go to practice|👟|iść na trening||s
kick the ball||⚽|kopać piłkę|kopać piłki|s
save the shot|make a save|🧤|obronić strzał|obronić strzału|s
throw the ball||🤾|rzucać piłkę|rzucać piłki|s
score a goal||🥅|strzelić gola||s
race||🏁|ścigać się||s
train||🏋️|trenować||s
win||🥇|wygrać||s
win the cup|win a cup|🏆|wygrać puchar|wygrać pucharu|s
win a trophy|win the trophy|🏆|zdobyć trofeum||s
score points||🔢|zdobywać punkty|zdobywać punktów|s
draw||🤝|zremisować||s
eat fast food||🍔|jeść fast foody|jeść fast foodów|f
eat unhealthy food|eat junk food|🍟|jeść niezdrowe jedzenie|jeść niezdrowego jedzenia|f
eat fruit||🍎|jeść owoce|jeść owoców|f
eat vegetables||🥕|jeść warzywa|jeść warzyw|f
eat healthy food||🥗|jeść zdrowe jedzenie|jeść zdrowego jedzenia|f
eat healthy snacks||🥜|jeść zdrowe przekąski|jeść zdrowych przekąsek|f
drink water||💧|pić wodę|pić wody|f
drink milk||🥛|pić mleko|pić mleka|f
drink juice||🧃|pić sok|pić soku|f
go to school||🏫|chodzić do szkoły||o
go to church||⛪|chodzić do kościoła||o
fix the car|repair the car|🚗|naprawiać samochód|naprawiać samochodu|o`); MDA.forEach(x => { x.al = x.al ? x.al.split(';') : []; x.ng = x.ng || x.pl; });
const MOD = [{ k: 'can', e: '💪', en: 'can', pl: 'mogę' }, { k: 'could', e: '⏪', en: 'could', pl: 'można było (przeszłość)' }, { k: 'have', e: '❗', en: 'have to', pl: 'muszę' }], MP = [I, YOU, HE, SHE, WE, THEY];
MOD[0].pl = 'mogę, umiem'; const MOGL = [['mogłem / mogłam'], ['mogłeś / mogłaś'], [''], ['mogliśmy / mogłyśmy'], [''], ['mogli']];
const mdPl = (p, k) => (k === 'could' ? (p.ix === 2 ? (p.pr === 'he' ? 'mógł' : 'mogła') : MOGL[p.ix][0]) : plv(k === 'can' ? 'mogę' : 'muszę', p.ix));
const mdL = p => { const q = p.p, k = p.k.k, s = p.s.s, g = v => { const V = base(q, v); return k === 'have' ? (s === '+' ? `${q.en} ${has(q)} to ${V}.` : s === '-' ? `${q.en} ${does(q)}n't have to ${V}.` : `${cap(does(q))} ${q.mid} have to ${V}?`) : s === '+' ? `${q.en} ${k} ${V}.` : s === '-' ? `${q.en} ${k === 'can' ? "can't" : "couldn't"} ${V}.` : `${cap(k)} ${q.mid} ${V}?`; };
  const v = mdPl(q, k), N = s === '-' ? v.split(' / ').map(z => 'nie ' + z).join(' / ') : v, who = q.ix > 1 && q.ix !== 3 ? q.plq + ' ' : ''; return { t: g(p.x.en), alt: p.x.al.map(g).concat(k === 'have' && s === '+' ? [`${q.en} must ${base(q, p.x.en)}.`] : []), pl: cap(`${s === '?' ? 'czy ' : ''}${who}${N} ${s === '-' ? p.x.ng : p.x.pl}${s === '?' ? '?' : '.'}`) }; };
const mdS = (n, ks) => ({ n, task: `Ułóż zdanie z ${ks.map(k => (k === 'have' ? 'have to' : k)).join(' / ')}: ➕, ➖ albo ❓.`, f: { can: "… can … / … can't … / Can … …?", could: "… could … / … couldn't … / Could … …?", have: "… have to / has to … / … don't / doesn't have to … / Do / Does … have to …?" }[ks[0]].concat(ks.length > 1 ? ' (can · could · have to)' : ''), pick: { k: MOD.filter(m => ks.includes(m.k)), s: SIGN, p: MP, x: MDA }, ok: noIQ, tiles: p => [p.k, p.s, p.p, actTile(p.x)], lines: mdL });
add({ id: 'modals', t: 'Mogę, muszę, nie mogłem', en: 'Modals: can, could, have to', i: '💪', g: 'grammar', lv: '7–8', d: 'Komputer, sport i jedzenie z can, could i have to: She couldn’t delete the photos.', old: ['modals.html'], sets: [mdS('can', ['can']), mdS('could', ['could']), mdS('have to', ['have']), mdS('Mieszanka', ['can', 'could', 'have'])] });
TOPICS[TOPICS.length - 1].t = 'Mogę i muszę'; 

// too / enough / very / so / quite / a bit / extremely
const ADJT = T('en|e|pl|x', `boring|😴|nudny|
difficult|😤|trudny|
easy|🙂|łatwy|
long|📏|długi|
short|🤏|krótki|
sad|😢|smutny|
funny|😂|śmieszny|
strange|👽|dziwny|
scary|😱|straszny|
expensive|💰|drogi|
cheap|🪙|tani|
small|🐭|mały|
big|🐘|duży|
heavy|🏋️|ciężki|
old|👴|stary|
clean|✨|czysty|
hot|🔥|gorący|
cold|🧊|zimny|
salty|🧂|słony|
sweet|🍭|słodki|
spicy|🌶️|ostry|
tasty|😋|smaczny|
fast|🏃|szybki|
slow|🐌|powolny|
shy|🙈|nieśmiały|
hungry|🍽️|głodny|
tired|🥱|zmęczony|
young|👶|młody|
talented|🎨|utalentowany|
noisy|📢|głośny|
pretty|💐|ładny|
close|📍|blisko|
delicious|🤤|pyszny|1
tiny|🐜|malutki|1
amazing|🤩|niesamowity|1
ancient|🗿|starożytny|1
furious|😡|wściekły|1
hilarious|🤣|przezabawny|1
awful|🤮|okropny|1
beautiful|🌸|piękny|
cute|🥰|uroczy|`), TADK = {}; ADJT.forEach(x => { TADK[x.en] = x; });
const SBJT = T('en|e|pl|g|adj', `The film|🎬|Film|m|boring,long,short,sad,funny,strange,scary,amazing,awful,hilarious
The book|📖|Książka|f|boring,difficult,easy,long,short,sad,funny,strange,scary,amazing
The exercise|📝|Zadanie|n|difficult,easy,long,short,boring
The bag|👜|Torba|f|small,big,heavy,expensive,cheap,old,tiny,pretty
The T-shirt|👕|Koszulka|f|small,big,long,short,expensive,old,clean,pretty,awful
The soup|🍲|Zupa|f|hot,cold,salty,spicy,tasty,delicious,awful
The cake|🎂|Ciasto|n|sweet,big,small,tasty,delicious
The car|🚗|Samochód|m|old,small,big,slow,fast,expensive,noisy,amazing
The castle|🏰|Zamek|m|old,big,ancient,scary,beautiful
The dog|🐶|Pies|m|old,big,small,slow,fast,noisy,cute,hungry,tired,tiny
The garden|🏡|Ogród|m|small,big,beautiful,tiny,pretty
He|👦|On|m|shy,hungry,tired,young,old,talented,sad,funny,fast,slow,noisy,furious
She|👧|Ona|f|shy,hungry,tired,young,old,talented,sad,funny,fast,slow,noisy,furious
Tom|👦🏼|Tom|m|shy,hungry,tired,young,talented,sad,funny,fast,slow,noisy,furious
Emma|👧🏽|Emma|f|shy,hungry,tired,young,talented,sad,funny,fast,slow,noisy,furious`);
const softN = s => (/^(Tom|Emma)$/.test(s.en) ? [s.en] : []), adjOk = (s, x) => s.adj.split(',').includes(x.en), TW8 = (s, x) => adjPl(x.pl, s.g);
const MDF = T('en|e|pl|x', `very|💥|bardzo|
extremely|🚀|niezwykle|
quite|👌|dość|
a bit|🤏|trochę|
so|❗|tak|1
really|🌟|naprawdę|1`);
const TTO = T('a|b|e|pl', `The soup is too hot|eat|🍲🔥|Zupa jest za gorąca, żeby ją jeść.
The tea is too hot|drink|🍵🔥|Herbata jest za gorąca, żeby ją pić.
The box is too heavy|carry|📦🏋️|Pudło jest za ciężkie, żeby je nieść.
It's too cold|swim|🥶🏊|Jest za zimno, żeby pływać.
It's too windy|play badminton|💨🏸|Jest zbyt wietrznie, żeby grać w badmintona.
He's too young|drive a car|👶🚗|On jest za młody, żeby prowadzić samochód.
She's too tired|play|🥱⚽|Ona jest zbyt zmęczona, żeby się bawić.
He's too shy|sing on stage|🙈🎤|On jest zbyt nieśmiały, żeby śpiewać na scenie.
I'm too hungry|wait|🍽️⏳|Mam za duży głód, żeby czekać.
The water is too cold|have a bath|🛁🧊|Woda jest za zimna, żeby się kąpać.
It's too late|go to the park|🌙🏞️|Jest za późno, żeby iść do parku.
The book is too difficult|read|📖😤|Książka jest za trudna, żeby ją czytać.
The jacket is too small|wear|🧥🤏|Kurtka jest za mała, żeby ją nosić.
It's too dark|read|🌑📖|Jest za ciemno, żeby czytać.
The bike is too old|ride|🚲👴|Rower jest za stary, żeby na nim jeździć.`);
const TEN = T('a|b|e|pl', `He's tall enough|reach the shelf|🧍📚|On jest wystarczająco wysoki, żeby sięgnąć do półki.
She's old enough|go to school|👧🏫|Ona jest wystarczająco duża, żeby chodzić do szkoły.
It's warm enough|swim in the lake|☀️🏊|Jest wystarczająco ciepło, żeby pływać w jeziorze.
The tea is cool enough|drink|🍵👌|Herbata jest już wystarczająco chłodna, żeby ją pić.
She's strong enough|carry the box|💪📦|Ona jest wystarczająco silna, żeby nieść pudło.
The bag is big enough|hold all my books|🎒📚|Torba jest wystarczająco duża na wszystkie moje książki.
He isn't old enough|drive a car|👦🚗|On jest jeszcze za młody, żeby prowadzić samochód.
It isn't warm enough|have a picnic|🌧️🧺|Nie jest wystarczająco ciepło na piknik.
I'm not tall enough|play basketball|🙋🏀|Mam za mało wzrostu, żeby grać w koszykówkę.
She isn't fast enough|win the race|🐌🏁|Ona nie jest wystarczająco szybka, żeby wygrać wyścig.`);
TTO.concat(TEN).forEach(x => { x.en = x.a + ' …'; });
const grA = ADJT.filter(x => !x.x && x.en !== 'close');
add({ id: 'too-enough', t: 'Za bardzo, wystarczająco', en: 'too, enough, very, so, quite, a bit', i: '🌡️', g: 'grammar', lv: '4–6', d: 'The soup is too hot. The bag isn’t big enough. He’s a bit shy.', old: ['too-enough-generator.html'], sets: [
  { n: 'too (za bardzo)', task: 'Powiedz, że to jest za bardzo jakieś.', f: '… is too …', pick: { s: SBJT, x: grA }, ok: p => adjOk(p.s, p.x) && !/^(tasty|talented|pretty|beautiful|cute|clean|funny)$/.test(p.x.en), lines: p => ({ t: `${p.s.en} is too ${p.x.en}.`, pl: `${p.s.pl} jest za ${TW8(p.s, p.x)}.`, alt: [`${p.s.en} is way too ${p.x.en}.`], soft: softN(p.s) }), tip: 'too stoi PRZED przymiotnikiem' },
  { n: 'enough (wystarczająco)', task: 'Powiedz, że to jest (✅) albo nie jest (❌) wystarczająco jakieś.', f: "… is … enough. / … isn't … enough.", pick: { s: SBJT, x: grA, y: YN }, ok: p => adjOk(p.s, p.x) && !/^(boring|sad|tired|hungry|noisy|shy|strange|heavy|cute|pretty|beautiful|expensive|slow)$/.test(p.x.en) && !(p.x.en === 'old' && !/^(He|She)$/.test(p.s.en)), lines: p => ({ t: `${p.s.en} ${p.y.y ? 'is' : "isn't"} ${p.x.en} enough.`, pl: `${p.s.pl} ${p.y.y ? '' : 'nie '}jest wystarczająco ${TW8(p.s, p.x)}.`, soft: softN(p.s) }), tip: 'enough stoi PO przymiotniku' },
  { n: 'very, quite, a bit…', task: 'Powiedz zdanie ze wskazanym słówkiem przed przymiotnikiem.', f: '… is very / quite / a bit / extremely / so / really …', pick: { s: SBJT, m: MDF, x: ADJT.filter(x => x.en !== 'close') }, ok: p => adjOk(p.s, p.x) && !(p.x.x && !p.m.x) && !(p.m.en === 'a bit' && /^(tasty|talented|beautiful|cute|pretty|clean|easy|cheap|funny|fast|young)$/.test(p.x.en)), lines: p => ({ t: `${p.s.en} is ${p.m.en} ${p.x.en}.`, pl: `${p.s.pl} jest ${p.m.en === 'so' ? (p.s.g === 'm' ? 'taki' : p.s.g === 'f' ? 'taka' : 'takie') : p.m.pl} ${TW8(p.s, p.x)}.`, soft: softN(p.s) }) },
  { n: 'too … to', task: 'Dokończ: za … , żeby coś zrobić.', f: '… is too … to …', pick: { x: TTO, z: [{ e: '➡️' }] }, tiles: p => [{ e: p.x.e, en: p.x.a + ' …', pl: '' }, { e: '➡️', en: p.x.b, pl: '' }], lines: p => ({ t: `${p.x.a} to ${p.x.b}.`, pl: p.x.pl }) },
  { n: '… enough to', task: 'Dokończ: wystarczająco … , żeby coś zrobić.', f: "… is … enough to … / … isn't … enough to …", pick: { x: TEN, z: [{ e: '➡️' }] }, tiles: p => [{ e: p.x.e, en: p.x.a + ' …', pl: '' }, { e: '➡️', en: p.x.b, pl: '' }], lines: p => ({ t: `${p.x.a} to ${p.x.b}.`, pl: p.x.pl }) }] });

// Whose? this / that / these / those
const DEM = T('en|e|m|f|n|o', `this|👇|ten|ta|to|
that|👉|tamten|tamta|tamto|
these|👇👇|te|te|te|1
those|👉👉|tamte|tamte|tamte|1`); DEM.forEach(x => { x.pl = x.o ? x.m : [x.m, x.f, x.n].join(' / '); });
const OWN = T('en|e|po|pr|m|f|o|g', `I|🙋|my|mine|mój|moja|moje|
you|🫵|your|yours|twój|twoja|twoje|
Tom|👦|his|his||||Toma
Max|👦🏼|his|his||||Maxa
Dad|👨|his|his||||taty
Grandpa|👴|his|his||||dziadka
Anna|👧|her|hers||||Anny
Mia|👧🏽|her|hers||||Mii
Mum|👩|her|hers||||mamy
Grandma|👵|her|hers||||babci
we|👫|our|ours|nasz|nasza|nasze|
Tom and Anna|👫|their|theirs||||Toma i Anny
Grandma and Grandpa|👵👴|their|theirs||||babci i dziadka`); OWN.forEach(x => { x.pl = x.g || ''; });
const ownPl = (o, g) => o.g || { m: o.m, f: o.f, n: o.o, pl: o.o }[g], WIT = [].concat(IT.filter(x => !x.o).map(x => Object.assign({ m: 0 }, x)), IT.filter(x => !x.o).map(x => Object.assign({}, x, { m: 1, te: x.p, tp: x.x, e: x.e + x.e })), IT.filter(x => x.o).map(x => Object.assign({ m: 1 }, x)));
const whOk = p => !!p.d.o === !!p.x.m, demP = (d, x) => (x.m ? d.m : { m: d.m, f: d.f }[x.r]), wN = x => (x.m ? x.p : x.en), czyj = x => (x.m ? 'Czyje są' : x.r === 'f' ? 'Czyja jest' : 'Czyj jest'), wPl = x => (x.m ? x.x : x.sg), wG = x => (x.m ? 'pl' : x.r);
add({ id: 'whose', t: 'Czyje to jest?', en: 'Whose is this? It’s mine', i: '🧦', g: 'grammar', lv: '4–6', d: 'Whose cap is this? – It’s Anna’s cap. It’s hers. this, that, these, those.', old: [], more: [['whose-this-that.html', 'Czyje to jest? (scena blisko – daleko, układanie i pisanie)']], sets: [
  { n: 'Whose…?', task: 'A pyta, czyje to jest. B odpowiada: his, hers, mine…', f: ['Whose … is this / that? Whose … are these / those?', "It's mine / hers. They're his / ours."], pick: { d: DEM, x: WIT, o: OWN }, ok: p => whOk(p) && !(p.o.po === 'his' && /dress|skirt/.test(p.x.en)), tiles: p => [p.d, p.x, p.o], lines: p => { const B = p.x.m ? 'They\'re' : "It's", po = p.o.g && !/ and /.test(p.o.en) ? p.o.en + "'s" : null; return [{ w: 'A', t: `Whose ${wN(p.x)} ${p.x.m ? 'are' : 'is'} ${p.d.en}?`, pl: `${czyj(p.x)} ${demP(p.d, p.x)} ${wPl(p.x)}?` }, { w: 'B', t: `${B} ${p.o.pr}.`, pl: p.o.g ? `${p.x.m ? 'Należą' : 'Należy'} do ${p.o.g}.` : `${p.x.m ? 'Są' : 'Jest'} ${ownPl(p.o, wG(p.x))}.`, alt: [`${B} ${p.o.po} ${wN(p.x)}.`].concat(po ? [`${B} ${po}.`, `${B} ${po} ${wN(p.x)}.`] : []) }]; } },
  { n: 'To moja czapka', task: 'Powiedz, czyje to jest: my, your, his, her, our, their.', f: "This is my … / Those are her …", pick: { d: DEM, x: WIT, o: OWN }, ok: p => whOk(p) && !(p.o.po === 'his' && /dress|skirt/.test(p.x.en)), tiles: p => [p.d, p.x, p.o], lines: p => ({ t: `${cap(p.d.en)} ${p.x.m ? 'are' : 'is'} ${p.o.po} ${wN(p.x)}.`, pl: `${/^th(at|ose)$/.test(p.d.en) ? 'Tamto to' : 'To'} ${p.o.g ? wPl(p.x) + ' ' + p.o.g : ownPl(p.o, wG(p.x)) + ' ' + wPl(p.x)}.`, alt: p.o.g ? [`${cap(p.d.en)} ${p.x.m ? 'are' : 'is'} ${/ and /.test(p.o.en) ? p.o.en.replace(/$/, "'s") : p.o.en + "'s"} ${wN(p.x)}.`] : [] }) },
  { n: 'this, that, these, those', task: 'Zapytaj: What’s this? What are those? i odpowiedz.', f: ["What's this / that? What are these / those?", "It's a … / They're …"], pick: { d: DEM, x: WIT }, ok: whOk, lines: p => [{ w: 'A', t: p.x.m ? `What are ${p.d.en}?` : `What's ${p.d.en}?`, pl: p.x.m ? (p.d.en === 'these' ? 'Co to jest? (kilka rzeczy)' : 'Co to jest tam? (kilka rzeczy)') : p.d.en === 'this' ? 'Co to jest?' : 'Co to jest tam?' }, { w: 'B', t: p.x.m ? `They're ${p.x.p}.` : `It's ${p.x.a}.`, pl: `To ${wPl(p.x)}.` }] }] });

// at / in / on — czas
const AIO = T('w|p|ex|pl|e', `
Monday|on|I have English ___.|Mam angielski w poniedziałek.|📘
Tuesday|on|We swim ___.|Pływamy we wtorek.|🏊
Wednesday|on|She works ___.|Ona pracuje w środę.|💼
Thursday|on|We play football ___.|Gramy w piłkę nożną w czwartek.|⚽
Friday|on|We meet ___.|Spotykamy się w piątek.|👫
Saturday|on|I sleep late ___.|W sobotę długo śpię.|😴
Sunday|on|We rest ___.|Odpoczywamy w niedzielę.|🛋️
Sunday morning|on|She runs ___.|Ona biega w niedzielę rano.|🏃
Friday evening|on|We watch a film ___.|W piątek wieczorem oglądamy film.|🎬
my birthday|on|I get presents ___.|W urodziny dostaję prezenty.|🎁
Christmas Day|on|We eat a lot ___.|W Boże Narodzenie dużo jemy.|🎄
the first of May|on|School is closed ___.|1 maja szkoła jest zamknięta.|🏫
New Year's Day|on|We relax ___.|W Nowy Rok odpoczywamy.|🎆
January|in|It's cold ___.|W styczniu jest zimno.|🥶
February|in|We ski ___.|W lutym jeździmy na nartach.|⛷️
March|in|Spring starts ___.|Wiosna zaczyna się w marcu.|🌱
April|in|It often rains ___.|W kwietniu często pada.|🌧️
May|in|Flowers grow ___.|W maju rosną kwiaty.|🌷
June|in|School ends ___.|Szkoła kończy się w czerwcu.|🎒
July|in|My holiday is ___.|Moje wakacje są w lipcu.|🏖️
August|in|We travel ___.|W sierpniu podróżujemy.|🧳
September|in|School starts ___.|Szkoła zaczyna się we wrześniu.|🏫
October|in|The leaves fall ___.|W październiku spadają liście.|🍂
November|in|It's foggy ___.|W listopadzie jest mgła.|🌫️
December|in|It snows ___.|W grudniu pada śnieg.|🌨️
spring|in|Birds sing ___.|Wiosną śpiewają ptaki.|🐦
summer|in|We swim ___.|Latem pływamy.|🏊
autumn|in|It's windy ___.|Jesienią jest wietrznie.|💨
winter|in|It's cold ___.|Zimą jest zimno.|⛄
the morning|in|I drink tea ___.|Rano piję herbatę.|🍵
the afternoon|in|I do my homework ___.|Po południu odrabiam lekcje.|📝
the evening|in|We watch TV ___.|Wieczorem oglądamy telewizję.|📺
twenty fifteen|in|My sister was born ___.|Moja siostra urodziła się w 2015 roku.|👶
six o'clock|at|I get up ___.|Wstaję o szóstej.|🌅
seven o'clock|at|I wake up ___.|Budzę się o siódmej.|⏰
half past eight|at|The bus comes ___.|Autobus przyjeżdża o 8:30.|🚌
nine o'clock|at|School starts ___.|Lekcje zaczynają się o dziewiątej.|🏫
quarter past ten|at|We have a break ___.|Mamy przerwę o 10:15.|🥪
ten o'clock|at|I go to bed ___.|Kładę się spać o dziesiątej.|🛏️
quarter to one|at|The film starts ___.|Film zaczyna się o 12:45.|🎬
one o'clock|at|We have lunch ___.|Jemy obiad o pierwszej.|🍽️
half past two|at|The train leaves ___.|Pociąg odjeżdża o 14:30.|🚆
three o'clock|at|School ends ___.|Lekcje kończą się o piętnastej.|🎒
twenty past five|at|I come home ___.|Wracam do domu o 17:20.|🏠
quarter to ten|at|The shop closes ___.|Sklep zamyka się o 21:45.|🏪
midnight|at|The party ends ___.|Impreza kończy się o północy.|🎉
noon|at|We eat lunch ___.|Jemy obiad w południe.|🍲
night|at|Owls hunt ___.|Sowy polują w nocy.|🦉
the weekend|at|I relax ___.|W weekend odpoczywam.|🛋️
lunchtime|at|We talk ___.|Rozmawiamy w porze obiadu.|💬`), AIOS = (n, k, tip) => ({ n, task: 'Powiedz całe zdanie i wstaw właściwy przyimek: at, in albo on.', f: 'at + godzina · on + dzień · in + miesiąc, rok, pora roku', tip, pick: { x: AIO.filter(x => !k || x.p === k), z: [{ e: '🕒' }] }, tiles: p => [{ e: p.x.e, en: p.x.ex.replace('___', '…'), pl: '' }, { e: '🕒', en: '… ' + p.x.w, pl: '' }], lines: p => ({ t: p.x.ex.replace('___', p.x.p + ' ' + p.x.w), pl: p.x.pl, alt: p.x.w === 'twenty fifteen' ? ['My sister was born in two thousand and fifteen.', 'My sister was born in 2015.'] : [] }) });
add({ id: 'at-in-on-time', t: 'at, in, on: kiedy?', en: 'Prepositions of time: at, in, on', i: '🕒', g: 'grammar', lv: '4–6', d: 'on Monday, in July, at six o’clock — przyimki czasu w całych zdaniach.', old: [], more: [['at-in-on-generator.html', 'At / In / On — ćwiczenia, teoria i karty do druku']], sets: [AIOS('Mieszanka'), AIOS('on (dni i daty)', 'on'), AIOS('in (miesiące, pory)', 'in'), AIOS('at (godziny)', 'at')] });

// Yes / No
const LK8 = T('en|e|pl', `football|⚽|piłkę nożną
music|🎵|muzykę
books|📚|książki
dancing|💃|tańczyć
swimming|🏊|pływać
dogs|🐶|psy
cats|🐱|koty
cars|🚗|samochody
robots|🤖|roboty
flowers|🌸|kwiaty
the beach|🏖️|plażę
skiing|⛷️|jeździć na nartach
school|🏫|szkołę
maths|➕|matematykę
English|🇬🇧|angielski
art|🎨|plastykę
the rain|🌧️|deszcz
snow|❄️|śnieg
dinosaurs|🦖|dinozaury
superheroes|🦸|superbohaterów
pizza|🍕|pizzę
ice cream|🍦|lody
apples|🍎|jabłka
bananas|🍌|banany
chocolate|🍫|czekoladę
cheese|🧀|ser
eggs|🥚|jajka
burgers|🍔|burgery
spaghetti|🍝|spaghetti
cake|🎂|ciasto
fish|🐟|ryby
carrots|🥕|marchewki
strawberries|🍓|truskawki
grapes|🍇|winogrona
oranges|🍊|pomarańcze
watermelon|🍉|arbuza
sweets|🍬|słodycze
biscuits|🍪|ciastka`), SCHO = T('en|e|pl|ak', `pencil|✏️|ołówek|ołówek
book|📕|książka|książkę
ruler|📏|linijka|linijkę
school bag|🎒|plecak|plecak
pen|🖊️|długopis|długopis
notebook|📓|zeszyt|zeszyt
computer|💻|komputer|komputer
rubber|🧼|gumka do mazania|gumkę do mazania
calculator|🧮|kalkulator|kalkulator
globe|🌍|globus|globus
clock|🕐|zegar|zegar
chair|🪑|krzesło|krzesło`), FMQ = T('q|y|n|e|pl', `Has he got a brother?|Yes, he has.|No, he hasn't.|👦👦|Czy on ma brata?
Has she got a sister?|Yes, she has.|No, she hasn't.|👧👧|Czy ona ma siostrę?
Have you got a brother?|Yes, I have.|No, I haven't.|👦|Czy masz brata?
Have you got a sister?|Yes, I have.|No, I haven't.|👧|Czy masz siostrę?
Has he got a baby brother?|Yes, he has.|No, he hasn't.|👶|Czy on ma malutkiego brata?
Is she your mum?|Yes, she is.|No, she isn't.|👩|Czy ona jest twoją mamą?
Is he your dad?|Yes, he is.|No, he isn't.|👨|Czy on jest twoim tatą?
Is she your grandma?|Yes, she is.|No, she isn't.|👵|Czy ona jest twoją babcią?
Is he your grandpa?|Yes, he is.|No, he isn't.|👴|Czy on jest twoim dziadkiem?
Is he your uncle?|Yes, he is.|No, he isn't.|🧔|Czy on jest twoim wujkiem?
Is she your aunt?|Yes, she is.|No, she isn't.|👩‍🦱|Czy ona jest twoją ciocią?
Is he your cousin?|Yes, he is.|No, he isn't.|🧑|Czy on jest twoim kuzynem?`);
const FEAT = T('en|e|pl', `a long tail|〰️|długi ogon
big ears|👂|duże uszy
two legs|2️⃣🦵|dwie nogi
four legs|4️⃣🦵|cztery nogi
a long neck|🧣|długą szyję
wings|🪽|skrzydła
sharp teeth|🦷|ostre zęby
spots|🔘|kropki lub plamki
stripes|🦓|paski
a trunk|🐘|trąbę
fur|🧥|futro
a beak|🐤|dziób`), FA = { elephant: ['big ears,four legs,a trunk', 'a long tail,fur,sharp teeth'], giraffe: ['four legs,a long neck,spots', 'a long tail,fur,big ears'], zebra: ['four legs,stripes', 'a long tail,fur,big ears,sharp teeth'], lion: ['a long tail,four legs,sharp teeth,fur', 'big ears'], tiger: ['a long tail,four legs,sharp teeth,stripes,fur', 'big ears'], crocodile: ['a long tail,four legs,sharp teeth', ''], monkey: ['a long tail,fur', 'four legs,two legs,big ears,sharp teeth'], parrot: ['two legs,wings,a beak', 'a long tail'], penguin: ['two legs,wings,a beak', 'fur'], owl: ['two legs,wings,a beak', 'big ears,spots'], rabbit: ['big ears,four legs,fur', 'sharp teeth'], mouse: ['a long tail,big ears,four legs,fur', 'sharp teeth'], snake: ['', 'a long tail,sharp teeth,stripes,spots,a long neck'] };
const FANI = Object.keys(FA).map(k => ANI.find(x => x.en === k)), WRQ = CLO.filter(x => !/^(umbrella)$/.test(x.en)).concat([{ en: 'hat', a: 'a hat', e: '🎩', ak: 'kapelusz' }]).filter((x, i, L) => L.findIndex(z => z.en === x.en) === i);
const ISIT = by(ANI, 'dog,cat,lion,elephant,tiger,monkey,cow,pig,sheep,duck,rabbit,horse,frog,penguin').concat(SCHO, T('en|e|pl', `apple|🍎|jabłko
sandwich|🥪|kanapka
coat|🧥|płaszcz
jumper|🧶|sweter
cake|🎂|ciasto
egg|🥚|jajko`));
add({ id: 'yes-no', t: 'Tak czy nie?', en: 'Yes / No questions', i: '✅', g: 'grammar', lv: '1–3', d: 'Krótkie pytania i odpowiedzi: Is it a dog? Do you like…? Has it got a long tail? Are you wearing…?', old: ['yes_no_speaking.html'], sets: [
  { n: 'Is it a…?', task: 'A pyta: Is it a…? B patrzy na obrazek i odpowiada zgodnie z prawdą.', f: ['Is it a …?', "Yes, it is. / No, it isn't. It's a …"], pick: { x: ISIT, z: ISIT, y: YN }, ok: p => (p.y.y ? p.x === p.z : p.x !== p.z), tiles: p => [Object.assign({}, p.x, { lab: 'na obrazku' }), { e: '❓', en: p.z.en, pl: p.z.pl, lab: 'zapytaj o' }], lines: p => [{ w: 'A', t: `Is it ${a(p.z.en)}?`, pl: `Czy to ${p.z.pl}?` }, { w: 'B', t: p.y.y ? 'Yes, it is.' : `No, it isn't. It's ${a(p.x.en)}.`, pl: p.y.y ? 'Tak.' : `Nie. To ${p.x.pl}.`, alt: p.y.y ? [] : ["No, it isn't."] }] },
  { n: 'Do you like…?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Do you like …?', "Yes, I do. / No, I don't."], pick: { x: LK8, y: YN }, lines: p => [{ w: 'A', t: `Do you like ${p.x.en}?`, pl: `Czy lubisz ${p.x.pl}?` }, { w: 'B', t: p.y.y ? 'Yes, I do.' : "No, I don't.", pl: p.y.y ? 'Tak.' : 'Nie.' }] },
  { n: 'Przybory szkolne', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Have you got a …?', "Yes, I have. / No, I haven't."], pick: { x: SCHO, y: YN }, lines: p => [{ w: 'A', t: `Have you got ${a(p.x.en)}?`, pl: `Czy masz ${p.x.ak}?` }, { w: 'B', t: p.y.y ? 'Yes, I have.' : "No, I haven't.", pl: p.y.y ? 'Tak.' : 'Nie.' }] },
  { n: 'Rodzina', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Is he your …? / Has she got a …?', "Yes, he is. / No, she hasn't."], pick: { x: FMQ, y: YN }, tiles: p => [{ e: p.x.e, en: '', pl: p.x.pl }, p.y], lines: p => [{ w: 'A', t: p.x.q, pl: p.x.pl }, { w: 'B', t: p.y.y ? p.x.y : p.x.n, pl: p.y.y ? 'Tak.' : 'Nie.' }] },
  { n: 'Jakie to zwierzę?', task: 'A pyta o wygląd zwierzęcia, B odpowiada zgodnie z prawdą.', f: ['Has it got …?', "Yes, it has. / No, it hasn't."], pick: { a: FANI, x: FEAT }, ok: p => !FA[p.a.en][1].split(',').includes(p.x.en), lines: p => { const y = FA[p.a.en][0].split(',').includes(p.x.en); return [{ w: 'A', t: `Has it got ${p.x.en}?`, pl: `Czy ma ${p.x.pl}?` }, { w: 'B', t: y ? 'Yes, it has.' : "No, it hasn't.", pl: y ? 'Tak.' : 'Nie.' }]; } },
  { n: 'Ubrania', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Are you wearing …?', "Yes, I am. / No, I'm not."], pick: { x: WRQ, y: YN }, lines: p => [{ w: 'A', t: `Are you wearing ${p.x.o ? p.x.en : p.x.a}?`, pl: `Czy masz na sobie ${p.x.ak}?` }, { w: 'B', t: p.y.y ? 'Yes, I am.' : "No, I'm not.", pl: p.y.y ? 'Tak.' : 'Nie.' }] }] });

// ═══════════════ 🔢 LICZBY, DATY, GODZINY ═══════════════
const fmtN = n => (n > 9999 ? String(n).replace(/\B(?=(\d{3})+$)/g, ' ') : String(n)), NUMO = L => L.map(n => ({ n, big: fmtN(n), e: '', en: '', pl: '' }));
const nT = p => [{ e: '', en: '', pl: '', big: p.n.big }], nAlt = n => [String(n)].concat(n >= 100 ? [num(n).replace(/^one (hundred|thousand)/, 'a $1'), num(n).replace(/ and /g, ' ')] : []).filter(x => x !== num(n));
const nSet = (n, L) => ({ n, task: 'Przeczytaj liczbę po angielsku.', f: 'np. 125 = one hundred and twenty-five', pick: { n: NUMO(L), z: [{ e: '🔢' }] }, tiles: nT, lines: p => ({ t: cap(num(p.n.n)) + '.', pl: `Liczba ${p.n.big}.`, alt: nAlt(p.n.n).map(x => cap(x) + '.') }) });
const some = (from, to, st, off) => range(from, to, st).map((n, i) => n + (i * (off || 0)) % st).filter(n => n <= to);
const CALC = [{ k: '+', e: '➕', en: 'plus', pl: 'plus' }, { k: '-', e: '➖', en: 'minus', pl: 'minus' }, { k: 'x', e: '✖️', en: 'times', pl: 'razy' }];
const calcV = p => (p.k.k === '+' ? p.a.n + p.b.n : p.k.k === '-' ? p.a.n - p.b.n : p.a.n * p.b.n);
add({ id: 'numbers', t: 'Liczby', en: 'Numbers', i: '🔢', g: 'num', lv: '1–3', d: 'Czytanie liczb od 1 do miliona, działania i temperatura.', old: ['generator-cyfr.html'], sets: [
  nSet('Od 1 do 20', range(1, 20)), nSet('Od 1 do 100', range(1, 100)), nSet('Od 100 do 1000', some(100, 999, 7, 3).concat(range(100, 1000, 100))), nSet('Do miliona', some(1000, 9999, 97, 31).concat(some(10000, 999999, 9973, 377), [10000, 100000, 500000, 1000000])),
  { n: 'Działania', task: 'A czyta działanie, B podaje wynik.', f: ["What's … plus / minus / times …?", "It's …"], pick: { a: NUMO(range(1, 20)), k: CALC, b: NUMO(range(1, 10)) }, ok: p => calcV(p) >= 0 && calcV(p) <= 100, tiles: p => [{ e: '', en: '', pl: '', big: `${p.a.n} ${{ '+': '+', '-': '−', x: '×' }[p.k.k]} ${p.b.n}` }], lines: p => [{ w: 'A', t: `What's ${num(p.a.n)} ${p.k.en} ${num(p.b.n)}?`, pl: `Ile to jest ${p.a.n} ${p.k.pl} ${p.b.n}?`, alt: [`What is ${p.a.n} ${p.k.en} ${p.b.n}?`] }, { w: 'B', t: `It's ${num(calcV(p))}.`, pl: `${calcV(p)}.`, alt: [`It's ${calcV(p)}.`, cap(num(calcV(p))) + '.'] }] },
  { n: 'Temperatura', task: 'Powiedz, ile jest stopni. ❄️ poniżej zera: minus.', f: "It's … degrees. / It's minus … degrees.", pick: { n: range(-25, 35).filter(n => n).map(n => ({ n, big: (n < 0 ? '−' : '') + Math.abs(n) + '°C', e: '', en: '', pl: '' })), z: [{ e: '🌡️' }] }, tiles: p => [{ e: p.n.n < 0 ? '❄️' : p.n.n > 24 ? '☀️' : '🌡️', en: '', pl: '', big: p.n.big }], lines: p => { const N = Math.abs(p.n.n), s = N === 1 ? 'degree' : 'degrees'; return { t: `It's ${p.n.n < 0 ? 'minus ' : ''}${num(N)} ${s}.`, pl: `Jest ${p.n.n < 0 ? 'minus ' : ''}${N} ${plN(N, 'stopień', 'stopnie', 'stopni')}.`, alt: [`It's ${p.n.n < 0 ? 'minus ' : ''}${N} ${s}.`] }; } }] });
const YR = L => L.map(y => ({ y, big: String(y), e: '', en: '', pl: '' })), yAlt = y => { const o = [String(y)], h = y / 100 | 0, r = y % 100; if (y > 2000 && y < 2010) o.push('two thousand ' + ONES[r], 'twenty oh ' + ONES[r]); if (y >= 2010) o.push('two thousand and ' + num(r)); if (y < 2000 && r && r < 10) o.push(num(h) + ' hundred and ' + num(r)); if (y < 2000 && r > 9) o.push(num(h) + ' hundred and ' + num(r)); return o; };
const ySet = (n, L) => ({ n, task: 'Przeczytaj rok po angielsku.', f: 'np. 1985 = nineteen eighty-five · 2005 = two thousand and five', pick: { n: YR(L), z: [{ e: '📜' }] }, tiles: nT, lines: p => ({ t: `In ${yearW(p.n.y)}.`, pl: `W ${p.n.y} roku.`, alt: yAlt(p.n.y).flatMap(x => [`In ${x}.`, cap(x) + '.']).concat(cap(yearW(p.n.y)) + '.') }) });
add({ id: 'years', t: 'Lata i daty', en: 'Years in English', i: '📜', g: 'num', lv: '4–6', d: 'Jak czytać lata: 1985 → nineteen eighty-five, 2005 → two thousand and five.', old: ['years-in-english.html'], sets: [ySet('Od 1900 do 1999', range(1900, 1999)), ySet('Od 2000 do 2030', range(2000, 2030)), ySet('Dawne lata', range(1100, 1899)),
  { n: 'Rok urodzenia', task: 'A pyta o rok urodzenia, B odpowiada.', f: ['When were you born?', 'I was born in …'], pick: { n: YR(range(1950, 2022)), z: [{ e: '👶' }] }, tiles: nT, lines: p => [{ w: 'A', t: 'When were you born?', pl: 'W którym roku się urodziłeś / urodziłaś?', alt: ['What year were you born?', 'What year were you born in?'] }, { w: 'B', t: `I was born in ${yearW(p.n.y)}.`, pl: `Urodziłem / urodziłam się w ${p.n.y} roku.`, alt: yAlt(p.n.y).map(x => `I was born in ${x}.`) }] }] });
const tmT = p => [{ e: p.t.e, en: '', pl: '', big: p.t.en }], tmL = p => [{ w: 'A', t: 'What time is it?', pl: 'Która jest godzina?', alt: ["What's the time?"] }, { w: 'B', t: `It's ${p.t.w}.`, pl: `Jest ${p.t.en}.`, alt: p.t.al.map(x => `It's ${x}.`) }], tmS = (n, L, f) => ({ n, task: 'A pyta o godzinę, B odpowiada.', f: ['What time is it?', f], pick: { t: L, z: [{ e: '⏰' }] }, tiles: tmT, lines: tmL });
const TM1 = range(1, 12).flatMap(h => [3, 7, 13, 18, 22, 27, 34, 41, 48, 52, 59, 1].map(m => { const N = ONES[h % 12 + 1], mm = m < 30 ? m : 60 - m, u = mm === 1 ? 'minute' : 'minutes'; return { h, m, e: '⏱️', en: h + ':' + (m < 10 ? '0' : '') + m, w: `${num(mm)} ${u} ${m < 30 ? 'past ' + ONES[h] : 'to ' + N}`, al: [ONES[h] + ' ' + (m < 10 ? 'oh ' + ONES[m] : num(m)), `${num(mm)} ${m < 30 ? 'past ' + ONES[h] : 'to ' + N}`], pl: '' }; }));
add({ id: 'time', t: 'Która godzina?', en: 'What time is it?', i: '🕐', g: 'num', lv: '4–6', d: 'Godziny po angielsku: o’clock, half past, quarter to, ten past…', old: [], more: [['learn-to-tell-the-time.html', 'Zegar — nauka odczytywania godzin z wyborem odpowiedzi i czasem']], sets: [tmS("o'clock i half past", TM.filter(t => t.m % 30 === 0), "It's … o'clock. / It's half past …"), tmS('quarter past / to', TM.filter(t => t.m % 30 === 15), "It's quarter past … / It's quarter to …"), tmS('Co 5 minut', TM.filter(t => t.m % 15), "It's … past … / It's … to …"), tmS('Co do minuty', TM1, "It's … minutes past … / It's … minutes to …"),
  { n: 'Kiedy to jest?', task: 'A pyta o godzinę zajęć, B odpowiada.', f: ['What time is …?', "It's at …"], pick: { x: T('en|e|pl', `the film|🎬|film
the concert|🎵|koncert
the match|⚽|mecz
your English lesson|📘|twój angielski
the party|🎉|przyjęcie
your dance class|💃|twoja lekcja tańca`), t: TQ }, tiles: p => [p.x, { e: p.t.e, en: '', pl: '', big: p.t.en }], lines: p => [{ w: 'A', t: `What time is ${p.x.en}?`, pl: `O której godzinie jest ${p.x.pl}?` }, { w: 'B', t: `It's at ${p.t.w}.`, pl: `O ${p.t.en}.`, alt: p.t.al.map(x => `It's at ${x}.`).concat(`At ${p.t.w}.`) }] }] });

// ═══════════════ 🎲 OBRAZKI I WZORY ZDAŃ ═══════════════
// ak — biernik (mam psa); x — liczba mnoga; t: u = niepoliczalne, o = tylko liczba mnoga
const OBR = { animals: ANI.concat(T('en|p|e|pl|ak|x', `
snail||🐌|ślimak|ślimaka|ślimaki
bee||🐝|pszczoła|pszczołę|pszczoły
ant||🐜|mrówka|mrówkę|mrówki
eagle||🦅|orzeł|orła|orły
llama||🦙|lama|lamę|lamy
gorilla||🦍|goryl|goryla|goryle
deer|deer|🦌|jeleń|jelenia|jelenie
whale||🐳|wieloryb|wieloryba|wieloryby
dolphin||🐬|delfin|delfina|delfiny
shark||🦈|rekin|rekina|rekiny
octopus||🐙|ośmiornica|ośmiornicę|ośmiornice
crab||🦀|krab|kraba|kraby
lobster||🦞|homar|homara|homary
caterpillar||🐛|gąsienica|gąsienicę|gąsienice
ladybird||🐞|biedronka|biedronkę|biedronki
scorpion||🦂|skorpion|skorpiona|skorpiony
dragon||🐲|smok|smoka|smoki
dinosaur||🦖|dinozaur|dinozaura|dinozaury
peacock||🦚|paw|pawia|pawie
camel||🐪|wielbłąd|wielbłąda|wielbłądy
squirrel||🐿️|wiewiórka|wiewiórkę|wiewiórki
hedgehog||🦔|jeż|jeża|jeże
bat||🦇|nietoperz|nietoperza|nietoperze
unicorn||🦄|jednorożec|jednorożca|jednorożce
rooster||🐓|kogut|koguta|koguty`)),
food: T('en|e|pl|ak|x|t', `
strawberry|🍓|truskawka|truskawkę|truskawki|
cherry|🍒|wiśnia|wiśnię|wiśnie|
doughnut|🍩|pączek|pączka|pączki|
pizza|🍕|pizza|pizzę|pizze|
banana|🍌|banan|banana|banany|
apple|🍏|jabłko||jabłka|
orange|🍊|pomarańcza|pomarańczę|pomarańcze|
watermelon|🍉|arbuz|arbuza|arbuzy|
biscuit|🍪|ciastko||ciastka|
cake|🍰|ciasto||ciasta|
birthday cake|🎂|tort urodzinowy||torty urodzinowe|
sweet|🍬|cukierek|cukierka|cukierki|
egg|🥚|jajko||jajka|
croissant|🥐|rogalik|rogalika|rogaliki|
carrot|🥕|marchewka|marchewkę|marchewki|
tomato|🍅|pomidor|pomidora|pomidory|
mushroom|🍄|grzyb|grzyba|grzyby|
lemon|🍋|cytryna|cytrynę|cytryny|
pear|🍐|gruszka|gruszkę|gruszki|
peach|🍑|brzoskwinia|brzoskwinię|brzoskwinie|
pineapple|🍍|ananas|ananasa|ananasy|
kiwi|🥝|kiwi||kiwi|
coconut|🥥|kokos|kokosa|kokosy|
avocado|🥑|awokado||awokado|
burger|🍔|burger|burgera|burgery|
hot dog|🌭|hot dog|hot doga|hot dogi|
taco|🌮|taco||taco|
burrito|🌯|burrito||burrito|
pancake|🥞|naleśnik|naleśnika|naleśniki|
pretzel|🥨|precel|precla|precle|
pie|🥧|placek|placek|placki|
sandwich|🥪|kanapka|kanapkę|kanapki|
spaghetti|🍝|spaghetti|||u
popcorn|🍿|popcorn|||u
ice cream|🍦|lody|||u
chocolate|🍫|czekolada|czekoladę||u
milk|🥛|mleko|||u
honey|🍯|miód|||u
bread|🍞|chleb|||u
cheese|🧀|ser|||u
salad|🥗|sałatka|sałatkę||u
sweetcorn|🌽|kukurydza|kukurydzę||u
broccoli|🥦|brokuły|||u
sushi|🍣|sushi|||u
soup|🍲|zupa|zupę||u
coffee|☕|kawa|kawę||u
tea|🍵|herbata|herbatę||u
juice|🧃|sok|||u
grapes|🍇|winogrona|||o
chips|🍟|frytki|||o
noodles|🍜|makaron|||o`),
places: T('en|e|pl|ak|x', `
school|🏫|szkoła|szkołę|szkoły
post office|🏤|poczta|pocztę|poczty
factory|🏭|fabryka|fabrykę|fabryki
hotel|🏨|hotel||hotele
stadium|🏟️|stadion||stadiony
house|🏠|dom||domy
hospital|🏥|szpital||szpitale
bank|🏦|bank||banki
museum|🏛️|muzeum||muzea
castle|🏰|zamek||zamki
church|⛪|kościół||kościoły
beach|🏖️|plaża|plażę|plaże
island|🏝️|wyspa|wyspę|wyspy
mountain|🏔️|góra|górę|góry
volcano|🌋|wulkan||wulkany
city|🌃|miasto||miasta
bridge|🌉|most||mosty
circus|🎪|cyrk||cyrki
shop|🏪|sklep||sklepy
office|🏢|biuro||biura
fountain|⛲|fontanna|fontannę|fontanny
train station|🚉|dworzec||dworce
airport|✈️|lotnisko||lotniska`),
people: T('en|e|pl|ak|x', `
alien|👽|kosmita|kosmitę|kosmici
dancer|💃|tancerka|tancerkę|tancerki
clown|🤡|klaun|klauna|klauni
ghost|👻|duch|ducha|duchy
wizard|🧙|czarodziej|czarodzieja|czarodzieje
cook|🧑‍🍳|kucharz|kucharza|kucharze
detective|🕵️|detektyw|detektywa|detektywi
superhero|🦸|superbohater|superbohatera|superbohaterowie
mermaid|🧜‍♀️|syrenka|syrenkę|syrenki
fairy|🧚‍♀️|wróżka|wróżkę|wróżki
prince|🤴|książę|księcia|książęta
princess|👸|księżniczka|księżniczkę|księżniczki
king|👑|król|króla|królowie
astronaut|🧑‍🚀|astronauta|astronautę|astronauci
police officer|👮|policjant|policjanta|policjanci
firefighter|🧑‍🚒|strażak|strażaka|strażacy
doctor|🧑‍⚕️|lekarz|lekarza|lekarze
nurse|👩‍⚕️|pielęgniarka|pielęgniarkę|pielęgniarki
teacher|🧑‍🏫|nauczyciel|nauczyciela|nauczyciele
artist|🧑‍🎨|artysta|artystę|artyści
farmer|🧑‍🌾|rolnik|rolnika|rolnicy
programmer|🧑‍💻|programista|programistę|programiści
scientist|🧑‍🔬|naukowiec|naukowca|naukowcy
mechanic|🧑‍🔧|mechanik|mechanika|mechanicy
pilot|🧑‍✈️|pilot|pilota|piloci
judge|🧑‍⚖️|sędzia|sędziego|sędziowie
singer|🧑‍🎤|piosenkarka|piosenkarkę|piosenkarki
builder|👷|budowlaniec|budowlańca|budowlańcy
baby|👶|niemowlę||niemowlęta
boy|👦|chłopiec|chłopca|chłopcy
girl|👧|dziewczynka|dziewczynkę|dziewczynki
grandma|👵|babcia|babcię|babcie
grandpa|👴|dziadek|dziadka|dziadkowie`),
things: T('en|e|pl|ak|x|t', `
telephone|☎️|telefon||telefony|
camera|📸|aparat||aparaty|
pencil|✏️|ołówek||ołówki|
pen|🖊️|długopis||długopisy|
ruler|📏|linijka|linijkę|linijki|
notebook|📔|zeszyt||zeszyty|
book|📘|książka|książkę|książki|
backpack|🎒|plecak||plecaki|
guitar|🎸|gitara|gitarę|gitary|
trumpet|🎺|trąbka|trąbkę|trąbki|
violin|🎻|skrzypce|||p
piano|🎹|pianino||pianina|
drum|🥁|bęben||bębny|
microphone|🎤|mikrofon||mikrofony|
radio|📻|radio||radia|
laptop|💻|laptop|laptopa|laptopy|
printer|🖨️|drukarka|drukarkę|drukarki|
battery|🔋|bateria|baterię|baterie|
torch|🔦|latarka|latarkę|latarki|
candle|🕯️|świeca|świecę|świece|
light bulb|💡|żarówka|żarówkę|żarówki|
key|🔑|klucz||klucze|
hammer|🔨|młotek||młotki|
fork|🍴|widelec||widelce|
spoon|🥄|łyżka|łyżkę|łyżki|
plate|🍽️|talerz||talerze|
bottle|🧴|butelka|butelkę|butelki|
basket|🧺|koszyk||koszyki|
handbag|👜|torebka|torebkę|torebki|
ball|⚽|piłka|piłkę|piłki|
puzzle|🧩|układanka|układankę|układanki|
balloon|🎈|balon||balony|
present|🎁|prezent||prezenty|
ring|💍|pierścionek||pierścionki|
watch|⌚|zegarek||zegarki|
diamond|💎|diament||diamenty|
umbrella|☂️|parasol||parasole|
map|🗺️|mapa|mapę|mapy|
suitcase|🧳|walizka|walizkę|walizki|
trophy|🏆|puchar||puchary|
medal|🏅|medal||medale|
headphones|🎧|słuchawki|||o
scissors|✂️|nożyczki|||o`),
clothes: T('en|e|pl|ak|x|t', `
T-shirt|👕|koszulka|koszulkę|koszulki|
dress|👗|sukienka|sukienkę|sukienki|
tie|👔|krawat||krawaty|
coat|🧥|płaszcz||płaszcze|
scarf|🧣|szalik||szaliki|
cap|🧢|czapka z daszkiem|czapkę z daszkiem|czapki z daszkiem|
top hat|🎩|cylinder||cylindry|
crown|👑|korona|koronę|korony|
shoe|👞|but|buta|buty|
jeans|👖|dżinsy|||o
gloves|🧤|rękawiczki|||o
socks|🧦|skarpetki|||o
sunglasses|🕶️|okulary przeciwsłoneczne|||o
glasses|👓|okulary|||o
trainers|👟|buty sportowe|||o
high heels|👠|szpilki|||o
boots|👢|kozaki|||o`),
vehicles: T('en|e|pl|ak|x', `
car|🚗|samochód||samochody
taxi|🚕|taksówka|taksówkę|taksówki
bus|🚌|autobus||autobusy
ambulance|🚑|karetka|karetkę|karetki
fire engine|🚒|wóz strażacki||wozy strażackie
police car|🚓|radiowóz||radiowozy
tractor|🚜|traktor||traktory
motorbike|🏍️|motocykl||motocykle
bike|🚲|rower||rowery
scooter|🛴|hulajnoga|hulajnogę|hulajnogi
train|🚂|pociąg||pociągi
tram|🚊|tramwaj||tramwaje
helicopter|🚁|helikopter||helikoptery
plane|🛩️|samolot||samoloty
rocket|🚀|rakieta|rakietę|rakiety
UFO|🛸|UFO||UFO
sailing boat|⛵|żaglówka|żaglówkę|żaglówki
ship|🚢|statek||statki
speedboat|🚤|motorówka|motorówkę|motorówki`),
nature: T('en|e|pl|ak|x', `
cloud|☁️|chmura|chmurę|chmury
storm|⛈️|burza|burzę|burze
snowflake|❄️|płatek śniegu||płatki śniegu
snowman|⛄|bałwan|bałwana|bałwany
rainbow|🌈|tęcza|tęczę|tęcze
wave|🌊|fala|falę|fale
star|⭐|gwiazda|gwiazdę|gwiazdy
tree|🌳|drzewo||drzewa
palm tree|🌴|palma|palmę|palmy
cactus|🌵|kaktus|kaktusa|kaktusy
leaf|🍃|liść||liście
tulip|🌷|tulipan|tulipana|tulipany
rose|🌹|róża|różę|róże
sunflower|🌻|słonecznik|słonecznika|słoneczniki
daisy|🌼|stokrotka|stokrotkę|stokrotki
campfire|🔥|ognisko||ogniska`) };
Object.assign(IRRP, { deer: 'deer', octopus: 'octopuses', cactus: 'cactuses', snowman: 'snowmen', leaf: 'leaves', scarf: 'scarves', UFO: 'UFOs' });
OBR.animals = OBR.animals.filter((x, i, L) => L.findIndex(z => z.en === x.en) === i);
Object.keys(OBR).forEach(k => OBR[k].forEach(x => { x.ak = x.ak || x.pl; x.t = x.t || ''; x.o = x.o || x.t === 'o'; x.u = x.t === 'u'; if (!x.o && !x.u) { x.a = a(x.en); if (x.t !== 'p') x.p = x.p || pl(x.en); } }));
const OALL = Object.keys(OBR).flatMap(k => OBR[k]), OC = OALL.filter(x => x.a), art = x => x.a || x.en, some8 = x => (x.a ? x.a : 'some ' + x.en);
const ONE = [{ e: '🖼️' }], PIC = p => [p.x];
const wSet = (n, k) => ({ n, task: 'Powiedz, co widzisz na obrazku.', f: ["What's this? / What are these?", "It's a / an … / They're …"], pick: { x: OBR[k], z: ONE }, tiles: PIC, lines: p => [{ w: 'A', t: p.x.o ? 'What are these?' : "What's this?", pl: 'Co to jest?', alt: p.x.o ? ['What are they?'] : ['What is it?'] }, { w: 'B', t: p.x.o ? `They're ${p.x.en}.` : `It's ${art(p.x)}.`, pl: `To ${p.x.pl}.`, alt: p.x.o ? [`These are ${p.x.en}.`] : [`This is ${art(p.x)}.`, cap(p.x.en) + '.', cap(art(p.x)) + '.'] }] });
const GOTP = [{ p: YOU, q: 'Have you' }, { p: HE, q: 'Has he' }, { p: SHE, q: 'Has she' }].map(x => ({ e: x.p.e, en: x.p.en, pl: x.p.pl, q: x.q, P: x.p }));
// Wzory z dawnej strony „Square speaking”: jedno zdanie do każdego obrazka
const KIND = x => (OBR.animals.includes(x) ? 'a' : OBR.people.includes(x) ? 'l' : OBR.food.includes(x) ? 'f' : OBR.places.includes(x) ? 'm' : OBR.vehicles.includes(x) ? 'v' : OBR.nature.includes(x) ? 'n' : OBR.clothes.includes(x) ? 'c' : 't');
const RODZ = x => (/^(kosmita|astronauta|artysta|programista|sędzia|książę|kierowca)$/.test(x.pl) ? 'm' : /^(mysz|gęś)$/.test(x.pl) ? 'f' : /a$/.test(x.pl) ? 'f' : /[oeęi]$|um$/.test(x.pl) ? 'n' : 'm');      // był / była / było
const BYL = { m: 'był sobie', f: 'była sobie', n: 'było sobie' };
const PHR = [
  ['👀', 'Look! It’s…', 'Patrz! To…', 'alfmvnct', "Look! It's …", x => `Look! It's ${x.a}.`, x => `Patrz! To ${x.pl}.`],
  ['🤩', 'Wow! What a…!', 'Wow! Co za…!', 'alfmvnct', 'Wow! What a / an …!', x => `Wow! What ${x.a}!`, x => `Wow! Co za ${x.pl}!`],
  ['📍', 'There is…', 'Jest…', 'alfmvnct', 'There is a / an … in the picture.', x => `There is ${x.a} in the picture.`, x => `Na obrazku jest ${x.pl}.`],
  ['🔢', 'There are some…', 'Są…', 'alfmvnct', 'There are some … in the picture.', x => `There are some ${x.p} in the picture.`, x => `Na obrazku są ${x.x}.`, x => x.p],
  ['🙏', 'I’d like…, please.', 'Poproszę…', 'fct', "I'd like a / an …, please.", x => `I'd like ${x.a}, please.`, x => `Poproszę ${x.ak}.`],
  ['🛒', 'I want…', 'Chcę…', 'fvct', 'I want a / an …', x => `I want ${x.a}.`, x => `Chcę ${x.ak}.`],
  ['👉', 'Show me…, please.', 'Pokaż mi…', 'alfmvnct', 'Show me a / an …, please.', x => `Show me ${x.a}, please.`, x => `Pokaż mi ${x.ak}, proszę.`],
  ['⏪', 'Yesterday I saw…', 'Wczoraj…', 'almvn', 'Yesterday I saw a / an …', x => `Yesterday I saw ${x.a}.`, x => `Wczoraj widziałem / widziałam ${x.ak}.`],
  ['⏩', 'Tomorrow I’m going to draw…', 'Jutro narysuję…', 'alfmvnct', "Tomorrow I'm going to draw a / an …", x => `Tomorrow I'm going to draw ${x.a}.`, x => `Jutro narysuję ${x.ak}.`],
  ['🔭', 'I’m looking at…', 'Patrzę na…', 'almvn', "I'm looking at a / an …", x => `I'm looking at ${x.a}.`, x => `Patrzę na ${x.ak}.`],
  ['✅', 'I’ve just seen…', 'Właśnie…', 'almvn', "I've just seen a / an …", x => `I've just seen ${x.a}.`, x => `Właśnie widziałem / widziałam ${x.ak}.`],
  ['📖', 'Once upon a time…', 'Dawno, dawno temu…', 'al', 'Once upon a time there was a / an …', x => `Once upon a time there was ${x.a}.`, x => `Dawno, dawno temu ${BYL[RODZ(x)]} ${x.pl}.`],
  ['🤔', 'It looks like…', 'To wygląda jak…', 'alfmvnct', 'It looks like a / an …', x => `It looks like ${x.a}.`, x => `To wygląda jak ${x.pl}.`],
  ['💭', 'In my dream I saw…', 'We śnie…', 'almvn', 'In my dream I saw a / an …', x => `In my dream I saw ${x.a}.`, x => `We śnie widziałem / widziałam ${x.ak}.`],
  ['⭐', 'My favourite is…', 'Najbardziej podoba mi się…', 'alfmvnct', 'My favourite is the …', x => `My favourite is the ${x.en}.`, x => `Najbardziej podoba mi się ${x.pl}.`]
].map(([e, en, pl, k, f, s, z, need]) => ({ e, en, pl, k, f, s, z, need }));
const DLG = [
  ['📍', 'Is there…?', 'Czy jest…?', 'alfmvnct', x => [`Is there ${x.a} in the picture?|Czy na obrazku jest ${x.pl}?`, 'Yes, there is.|Tak.'], ['Is there a / an … in the picture?', 'Yes, there is.']],
  ['🔢', 'How many…?', 'Ile…?', 'alfmvnct', x => [`How many ${x.p} are there?|${cap(x.x)} — ile ich jest?`, `There's one.|${{ m: 'Jeden', f: 'Jedna', n: 'Jedno' }[RODZ(x)]}.`], ['How many … are there?', "There's one."], x => x.p],
  ['👀', 'Can you see…?', 'Czy widzisz…?', 'alfmvnct', x => [`Can you see ${x.a}?|Czy widzisz ${x.ak}?`, `Yes, I can see ${x.a}.|Tak, widzę ${x.ak}.`], ['Can you see a / an …?', 'Yes, I can see a / an …']],
  ['🙏', 'Can I have…?', 'Poproszę…', 'fct', x => [`Can I have ${x.a}, please?|Poproszę ${x.ak}.`, 'Here you are.|Proszę.'], ['Can I have a / an …, please?', 'Here you are.']],
  ['⭐', 'What’s your favourite?', 'Co najbardziej lubisz?', 'alfmvnct', x => [`What's your favourite?|Co podoba ci się najbardziej?`, `My favourite is the ${x.en}.|Najbardziej podoba mi się ${x.pl}.`], ["What's your favourite?", 'My favourite is the …']],
  ['🤫', 'Guess!', 'Zgadnij!', 'alfmvnct', x => ["I'm thinking of something. What is it?|Myślę o czymś. Co to jest?", `Is it ${x.a}?|Czy to ${x.pl}?`, 'Yes, it is!|Tak!'], ["I'm thinking of something. What is it?", 'Is it a / an …?', 'Yes, it is!']]
].map(([e, en, pl, k, L, f, need]) => ({ e, en, pl, k, L, f, need }));
const IFW = T('w|e|en|do|e2|pi|pd', `
a bird|🐦|bird|I'd fly to Africa|🌍|ptakiem|poleciałbym / poleciałabym do Afryki
a fish|🐠|fish|I'd live in the sea|🌊|rybą|mieszkałbym / mieszkałabym w morzu
a cat|🐱|cat|I'd sleep all day|😴|kotem|spałbym / spałabym cały dzień
a dog|🐶|dog|I'd play in the park|🌳|psem|bawiłbym / bawiłabym się w parku
a monkey|🐵|monkey|I'd eat bananas every day|🍌|małpą|jadłbym / jadłabym codziennie banany
an elephant|🐘|elephant|I'd drink a lot of water|💧|słoniem|piłbym / piłabym dużo wody
a bee|🐝|bee|I'd make honey|🍯|pszczołą|robiłbym / robiłabym miód
a penguin|🐧|penguin|I'd live in Antarctica|🧊|pingwinem|mieszkałbym / mieszkałabym na Antarktydzie
a dragon|🐉|dragon|I'd live in a castle|🏰|smokiem|mieszkałbym / mieszkałabym w zamku
a superhero|🦸|superhero|I'd help people|🤝|superbohaterem / superbohaterką|pomagałbym / pomagałabym ludziom
an astronaut|🧑‍🚀|astronaut|I'd fly to the Moon|🌙|astronautą / astronautką|poleciałbym / poleciałabym na Księżyc
a cook|🧑‍🍳|cook|I'd make pizza every day|🍕|kucharzem / kucharką|robiłbym / robiłabym codziennie pizzę
a teacher|🧑‍🏫|teacher|I wouldn't give any homework|📚|nauczycielem / nauczycielką|nie zadawałbym / nie zadawałabym prac domowych
a pilot|🧑‍✈️|pilot|I'd travel around the world|✈️|pilotem / pilotką|podróżowałbym / podróżowałabym po całym świecie`);
add({ id: 'pictures', t: 'Obrazki i zdania', en: 'Pictures: What’s this? Have you got…?', i: '🖼️', g: 'free', lv: '1–3', d: 'Ponad 220 obrazków: zwierzęta, jedzenie, miejsca, ludzie, rzeczy, ubrania, pojazdy i przyroda — z wieloma wzorami zdań, od What’s this? po If I were…', old: ['square_speaking.html'], more: [['emoji_grid.html', 'Emoji Vocabulary Grid — siatka obrazków z quizem i zapisem do PNG']], sets: [
  wSet('Zwierzęta', 'animals'), wSet('Jedzenie', 'food'), wSet('Miejsca', 'places'), wSet('Ludzie', 'people'), wSet('Rzeczy', 'things'), wSet('Ubrania', 'clothes'), wSet('Pojazdy', 'vehicles'), wSet('Przyroda', 'nature'),
  { n: 'Dużo rzeczy', task: 'Powiedz, co to jest — w liczbie mnogiej.', f: ['What are they?', "They're …s."], pick: { x: OC.filter(x => x.p && !/^(UFO)$/.test(x.en)), z: ONE }, tiles: p => [{ e: p.x.e + p.x.e, en: p.x.p, pl: p.x.x }], lines: p => [{ w: 'A', t: 'What are they?', pl: 'Co to jest?', alt: ['What are these?'] }, { w: 'B', t: `They're ${p.x.p}.`, pl: `To ${p.x.x}.`, alt: [`These are ${p.x.p}.`] }] },
  { n: 'I can see…', task: 'Powiedz, co widzisz.', f: 'I can see a / an / some …', pick: { x: OALL, z: ONE }, tiles: PIC, lines: p => ({ t: `I can see ${some8(p.x)}.`, pl: `Widzę ${p.x.ak}.`, alt: [`I see ${some8(p.x)}.`].concat(p.x.a ? [] : [`I can see ${p.x.en}.`]) }) },
  { n: 'Is it a…?', task: 'A zgaduje, B odpowiada: ✅ / ❌.', f: ['Is it a …?', "Yes, it is. / No, it isn't."], pick: { x: OC, y: YN }, lines: p => [{ w: 'A', t: `Is it ${p.x.a}?`, pl: `Czy to ${p.x.pl}?` }, { w: 'B', t: p.y.y ? 'Yes, it is.' : "No, it isn't.", pl: p.y.y ? 'Tak.' : 'Nie.' }] },
  { n: 'Have you got…?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Have you / Has he got a …?', "Yes, I have. I've got a … / No, he hasn't."], pick: { q: GOTP, x: [].concat(OBR.things, OBR.clothes, OBR.vehicles, ANI.filter(x => x.k === 'pet')).filter(x => !/UFO|ship|rocket|fire engine|police car|ambulance|top hat|crown/.test(x.en)), y: YN }, lines: p => { const A = p.q.P === YOU ? I : p.q.P; return [{ w: 'A', t: `${p.q.q} got ${art(p.x)}?`, pl: `Czy ${A === I ? 'masz' : A.plq + ' ma'} ${p.x.ak}?`, alt: p.x.o ? [`${p.q.q} got any ${p.x.en}?`] : [] }, { w: 'B', t: p.y.y ? `Yes, ${A.pr} ${has(A)}. ${Ive(A)} got ${art(p.x)}.` : `No, ${A.pr} ${has(A)}n't.`, pl: p.y.y ? `Tak. ${A === I ? 'Mam' : 'Ma'} ${p.x.ak}.` : 'Nie.', alt: p.y.y ? [`Yes, ${A.pr} ${has(A)}.`] : [`No, ${A.pr} ${has(A)}n't. ${cap(A.pr)} ${has(A)}n't got ${art(p.x)}.`] }]; } },
  { n: 'Do you like…?', task: 'A pyta, B odpowiada: ✅ / ❌.', f: ['Do you like …?', "Yes, I do. I like … / No, I don't."], pick: { x: [].concat(OBR.animals, OBR.food), y: YN }, lines: p => { const w = p.x.a ? p.x.p : p.x.en, q = p.x.a ? p.x.x : p.x.ak; return [{ w: 'A', t: `Do you like ${w}?`, pl: `Czy lubisz ${q}?` }, { w: 'B', t: p.y.y ? `Yes, I do. I like ${w}.` : "No, I don't.", pl: p.y.y ? `Tak. Lubię ${q}.` : 'Nie.', alt: p.y.y ? ['Yes, I do.'] : [`No, I don't. I don't like ${w}.`] }]; } },
  { n: 'Różne zdania', task: 'Powiedz o obrazku zdanie z podanym początkiem.', f: p => p.f.f, pick: { f: PHR, x: OC }, ok: p => p.f.k.includes(KIND(p.x)) && (!p.f.need || p.f.need(p.x)) && !(p.x.en === 'UFO' && p.f.e === '🔢'), lines: p => ({ t: p.f.s(p.x), pl: p.f.z(p.x) }) },
  { n: 'Krótkie rozmowy', task: 'A zaczyna, B odpowiada.', f: p => p.f.f, pick: { f: DLG, x: OC }, ok: p => p.f.k.includes(KIND(p.x)) && (!p.f.need || p.f.need(p.x)), lines: p => p.f.L(p.x).map((s, i) => { const [t, z] = s.split('|'); return { w: i % 2 ? 'B' : 'A', t, pl: z }; }) },
  { n: 'If I were…', task: 'Dokończ marzenie: If I were…, I’d…', tip: 'I’d = I would. Po If I… mówimy were.', f: "If I were a / an …, I'd …", pick: { x: IFW, z: ONE }, tiles: p => [{ e: p.x.e, en: p.x.en, pl: '' }, { e: p.x.e2, en: p.x.do.replace(/^I('d| would)/, '… would').replace(/^I wouldn't/, "… wouldn't"), pl: '' }], lines: p => ({ t: `If I were ${p.x.w}, ${p.x.do}.`, pl: `Gdybym ${/ \/ /.test(p.x.pi) ? 'był ' + p.x.pi.replace(' / ', ' / była ') : 'był / była ' + p.x.pi}, ${p.x.pd}.`, alt: [`If I was ${p.x.w}, ${p.x.do}.`] }) }] });

// ═══════════════ 📚 TEMATY PRZY ROZDZIAŁACH ═══════════════
// SF_SPEAK_UNITS = { idPodręcznika: { unitN: [id tematów] } } — ta sama mapa jest w lekkim mowienie-map.js
const MAPTXT = `
klasa1|2:be-have-got yes-no;3:numbers;4:introduce;5:animals-food pictures pet;6:do-you-like food-there-is;7:where-is-toy;8:yes-no
klasa2|2:at-in-on-time;3:weather-clothes;4:weather;5:animals-eat-live;6:likes-dislikes do-you-like;7:illness;8:town
klasa3|2:be-have-got prepositions;3:routine present-simple time;4:workplaces have-to-jobs;5:animals-eat-live;6:beach outdoor;7:can present-simple
klasa4|1:how-often present-simple;2:whose simple-continuous;3:be-have-got;4:weather-clothes whose;5:quantifiers how-many;6:town;7:where-from passport;8:birthday at-in-on-time
klasa5|1:town;3:outdoor;4:prepositions;5:food-thoughts restaurant;6:animals-eat-live;7:workplaces have-to-jobs;8:can how-often
klasa6|1:prepositions;2:too-enough;3:how-much shops;4:illness;5:modals;6:beach passport;7:birthday years;8:restaurant
klasa7|2:modals;4:weather;5:have-to-jobs;6:can;8:how-much too-enough
klasa8|3:object-pronouns;4:illness
startEn1|2:be-have-got;3:numbers weather-clothes;4:introduce likes-dislikes;5:animals-eat-live;6:do-you-like;7:illness;8:town weather
startEn2|3:routine birthday;4:have-to-jobs be-have-got;5:how-much shops;6:where-from;7:can;8:town modals
startEn3|1:town;5:restaurant;6:workplaces how-much;7:illness;8:modals
startEn4|3:art-there-is;4:weather;6:illness
numbers|1:numbers;2:numbers;3:numbers;4:numbers years
ordinals|1:birthday;2:birthday;3:birthday
pronouns|1:be-have-got;2:object-pronouns;3:whose;4:whose
tiger1|1:whose;3:introduce;4:food-there-is;5:animals-food can;6:where-is-toy
tiger2|1:prepositions;2:pet animals-food;3:weather-clothes;5:illness;6:town
tiger3|1:likes-dislikes;3:food-thoughts;4:routine;5:can;6:beach
kidscan1|5:can;6:do-you-like
joinbugsteam1|1:numbers;2:where-is-toy;3:yes-no;4:animals-food;5:do-you-like
bugsteam2|1:weather-clothes weather;2:animals-food;3:prepositions;5:do-you-like;6:town can
bugsteam3|1:animals-eat-live;3:routine;5:shops;6:outdoor
beHappy2|6:weather-clothes weather;7:animals-food;8:outdoor
superheroes2|1:prepositions;2:food-there-is do-you-like;3:routine
superheroes3|2:workplaces have-to-jobs;3:illness;5:prepositions
stayBrainy4|1:numbers;2:where-from be-have-got;3:whose how-much;5:can;6:food-there-is;7:time how-often;8:town
stepsplus4|2:be-have-got;5:animals-eat-live pet;7:routine how-often;8:present-simple
stepsplus5|2:how-many;6:where-from;7:about-me;myTown:town
together4|1:numbers introduce;2:weather-clothes;3:whose how-much;5:do-you-like quantifiers;6:about-me;7:routine how-often
together5|2:how-many;4:illness;5:too-enough;6:birthday;8:weather
together6|1:modals;2:modals;5:illness;6:simple-continuous;7:shops-perfect shops-must-cant shops
together7|1:art-there-is;5:how-much;6:workplaces;8:weather
brainy5|1:where-from weather;3:present-simple;4:how-often;6:shops;8:birthday
brainy6|1:have-to-jobs;2:prepositions;3:object-pronouns;4:animals-eat-live;5:food-thoughts restaurant;6:illness;7:modals
brainy7|2:weather-clothes;4:how-much;6:modals
link5|1:where-from passport;2:have-to-jobs;3:shops;8:quantifiers restaurant
englishA1|1:introduce;2:weather-clothes;3:where-is-toy;4:be-have-got;5:can;6:routine time;7:animals-eat-live
englishA2|2:shops how-much;5:illness;6:how-many quantifiers
goldExperienceA2|1:about-me likes-dislikes;4:how-much;8:weather;9:quantifiers
travelEnglish|1:passport;3:restaurant`;
const SF_SPEAK_UNITS = {};
MAPTXT.trim().split('\n').forEach(l => { const [b, r] = l.split('|'), o = SF_SPEAK_UNITS[b] = {}; r.split(';').forEach(u => { const [k, ids] = u.split(':'); o[/^\d/.test(k) ? 'unit' + k : k] = ids.split(' '); }); });

const API = { SF_SPEAK: { GROUPS, TOPICS }, SF_SPEAK_UNITS };
Object.assign(root, API);
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
