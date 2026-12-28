/* ============================================================
   SOWIE FISZKI — Egzaminy: ćwiczenia do teorii z egzaminy-data.js
   T(klucz teorii, wyjaśnienia do ćwiczeń z egzaminy-data.js, nowe zadania)
     · wyjaśnienie = tekst albo [tekst, dodatkowe dobre odpowiedzi…]
   Rodzaje zadań (2 ostatnie pola zawsze: dlaczego tak):
     mc(pytanie z ____, dobra, zła, zła, wyjaśnienie)        — kolejność A/B/C ustawia put()
     gap(zdanie z jedną luką ____, odpowiedź | [odpowiedzi], wyjaśnienie)
     ord('kawałki|zdania|po kolei', znak końcowy, po polsku, wyjaśnienie, [inne dobre zdania])
         kawałek z „~” na początku może też stać na początku zdania
     fix(zdanie z jednym błędem, poprawne, wyjaśnienie, [inne poprawne])
     tr(zdanie, drugie zdanie z ____, WYRAZ | null, [odpowiedzi], wyjaśnienie)
     M(zadanie) — tylko matura (nie pokazuje się w tematach ósmoklasisty)
     X(zadanie) — odpowiedź musi być formą skróconą (question tags: isn't he, a nie is not he)
   Formy skrócone i pełne (don't / do not, 'm / am) są zaliczane same — nie trzeba ich dopisywać.
   *tekst* w wyjaśnieniu = pogrubienie. Po zmianach: node .claude/sftest/egz-unit.js
   ============================================================ */
(function () {
  'use strict';
  const EX = {}, WHY = {};
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const arr = a => (Array.isArray(a) ? a : [a]);
  const mc = (q, a, w1, w2, why) => { const o = [w1, w2]; o.splice((hash(q + a) >>> 9) % 3, 0, a); return { type: 'mc', q, opts: o, a, why }; };
  const gap = (q, a, why) => ({ type: 'gap', q, a, why });
  const ord = (w, end, pl, why, alt) => ({ type: 'order', w: w.split('|'), end, pl, why, alt: alt || [] });
  const fix = (q, a, why, alt) => ({ type: 'fix', q, a: [a].concat(alt || []), why });
  const tr = (q, q2, key, a, why) => ({ type: 'trans', q, q2, key, a: arr(a), why });
  const M = x => { x.m = 1; return x; };
  const X = x => { x.x = 1; return x; };
  const T = (k, why, list) => { WHY[k] = why; EX[k] = list; };

  // ═══ CZASOWNIK ═══
  T('have-got', ['Przy *he / she / it* używamy *has got*: *She has got…*', 'Przeczenie z *they*: *haven\'t got*. Samo *don\'t* łączy się z *have* bez *got*.', 'Pytanie z *got* zaczynamy od *have* albo *has*. Przy *you* – *have*.'], [
    mc("My cousin ____ got two cats and a hamster.", "has", "have", "is", "*My cousin* to *he* albo *she*, więc *has got*."),
    gap("____ your parents got a garden?", "Have", "*Your parents* = *they*, a pytanie zaczynamy od *have*: *Have they got…?*"),
    mc("Does Emma ____ a brother?", "have", "has", "has got", "W pytaniu z *does* czasownik wraca do formy podstawowej: *have*."),
    ord("has|your sister|got|a new phone", "?", "Czy Twoja siostra ma nowy telefon?", "W pytaniu osoba stoi między *has* i *got*."),
    fix("He haven't got a bike.", "He hasn't got a bike.", "Przy *he* przeczenie to *hasn't got*.", ["He doesn't have a bike."]),
    gap("We ____ a computer at home. We use a tablet. (nie mamy)", ["haven't got", "don't have"], "Dwa dobre sposoby: *haven't got* albo *don't have*."),
    gap("Have you got a ruler? – No, I ____.", "haven't", "W krótkiej odpowiedzi powtarzamy tylko *have*, bez *got*.")
  ]);

  T('infinitive', ['Po *want* zawsze *to* + czasownik: *want to learn*.', 'Po czasowniku modalnym *must* nie ma *to*: *must do*.'], [
    mc("She decided ____ at home.", "to stay", "stay", "staying", "Po *decide* używamy *to* + czasownik."),
    gap("We hope ____ (see) you soon.", "to see", "*Hope* łączy się z *to* + czasownik: *hope to see*."),
    mc("Can your brother ____?", "drive", "to drive", "drives", "Po *can* czasownik stoi bez *to* i bez końcówki."),
    gap("My dad ____ (work) in a hospital. He is a nurse.", "works", "Stała praca = Present Simple, a przy *he* dodajemy *-s*."),
    ord("she|wants|to visit|London|~next year", ".", "Ona chce odwiedzić Londyn w przyszłym roku.", "*She wants* (z *-s*), a potem *to* + czasownik."),
    fix("You should to drink more water.", "You should drink more water.", "*Should* to czasownik modalny – po nim nie ma *to*.", ["You ought to drink more water."]),
    gap("They promised ____ (not / be) late.", ["not to be", "to not be"], "Przeczenie bezokolicznika: *not* stoi przed *to* – *not to be*.")
  ]);

  T('aux', ['*Like* to zwykły czasownik, więc pytanie w Present Simple tworzymy z *do*.', 'Czynność teraz: *is* + *working*. Przy *she* – *is*.'], [
    mc("Where ____ you go on holiday last summer?", "did", "do", "were", "*Last summer* = przeszłość, więc pytanie tworzy *did*."),
    mc("____ they finished their project yet?", "Have", "Do", "Are", "*Finished* i *yet* wskazują na Present Perfect, a tu pomaga *have*."),
    gap("This bridge ____ built in 1890.", "was", "Strona bierna w przeszłości: *was* + III forma (*built*)."),
    gap("Does Tom live here? – Yes, he ____.", "does", "W krótkiej odpowiedzi powtarzamy posiłkowy z pytania: *does*."),
    ord("does|your brother|play|any sports", "?", "Czy Twój brat uprawia jakieś sporty?", "*Does* + osoba + czasownik bez *-s*."),
    fix("She don't like spiders.", "She doesn't like spiders.", "Przy *she* przeczenie w Present Simple tworzy *doesn't*."),
    gap("Are you tired? – No, I ____ not.", "am", "Pytanie zaczyna się od *are*, więc w odpowiedzi też jest *be*: *I am not*.")
  ]);

  T('can', ['*Can* nie zmienia się i nie potrzebuje *do*: *Can you…?*', ['*Can* ma jedną formę dla wszystkich osób, także dla *she*.', 'is able to']], [
    mc("My little brother can ____ the alphabet.", "say", "says", "to say", "Po *can* czasownik jest w formie podstawowej: bez *to* i bez *-s*."),
    gap("Sorry, I ____ come to your party. I'm ill. (nie mogę)", ["can't", "am not able to"], "Przeczenie to *can't* albo *cannot*."),
    mc("It's dark in here. I ____ see anything.", "can't", "can", "don't can", "Jest ciemno, więc nic nie widać. Przeczenie tworzymy bez *don't*."),
    ord("can|you|play|the piano", "?", "Czy umiesz grać na pianinie?", "W pytaniu *can* wychodzi przed osobę."),
    fix("She cans swim very well.", "She can swim very well.", "*Can* nigdy nie dostaje końcówki *-s*."),
    gap("Excuse me, ____ I sit here, please? (czy mogę)", ["can", "may", "could", "might"], "Prośba o pozwolenie: *Can I…?*, a grzeczniej *Could I…?* albo *May I…?*")
  ]);

  T('could', ['*Could you…?* to uprzejma prośba. *May to* nie istnieje, a *Do you pass…?* nie jest prośbą.', ['Umiejętność w przeszłości: *could* + czasownik bez *to*.', 'was able to']], [
    mc("When she was three, Zoe ____ already count to a hundred.", "could", "can", "is able to", "*When she was three* = przeszłość, więc *could*."),
    gap("I was so tired that I ____ get up. (nie mogłam / nie mogłem)", ["couldn't", "wasn't able to"], "Przeszłość od *can't* to *couldn't*."),
    mc("____ I use your phone, please? Mine is dead.", "Could", "Would", "Do", "O pozwolenie dla siebie pytamy *Could I…?* *Would* pasuje do *you*: *Would you…?*"),
    ord("could|you|help|me|with my homework", "?", "Czy możesz mi pomóc w pracy domowej? (grzecznie)", "*Could* + *you* + czasownik – to uprzejma prośba."),
    fix("He could to read when he was four.", "He could read when he was four.", "Po *could* nie ma *to*."),
    gap("Take an umbrella. It ____ rain later. (może)", ["could", "may", "might"], "*Could* mówi też, że coś jest możliwe. Tak samo *may* i *might*.")
  ]);

  T('may', ['Grzeczna prośba o pozwolenie: *May I…?* – bez *do* i bez *to*.', ['*May* + czasownik = może tak jest. Pasuje też *might*.', 'might', 'could']], [
    mc("Take a jacket. It ____ be cold this evening.", "may", "mays", "may to", "*May* ma jedną formę: bez *-s* i bez *to*."),
    mc("Where's Ben? – I'm not sure. He ____ be in the library.", "may", "must", "shall", "*I'm not sure* = nie wiem na pewno, więc *may*. *Must* oznaczałoby pewność."),
    gap("____ I leave the room, please? (bardzo grzecznie)", ["May", "Could", "Might", "Can"], "*May I…?* to najbardziej uprzejma prośba o pozwolenie."),
    ord("may|I|borrow|your dictionary", "?", "Czy mogę pożyczyć Twój słownik?", "*May* stoi na początku pytania, zaraz po nim osoba."),
    fix("She may comes later.", "She may come later.", "Po *may* czasownik nie ma końcówki *-s*, nawet przy *she*."),
    gap("We ____ go to the beach tomorrow. We don't know yet. (może nie pójdziemy)", ["may not", "might not"], "Przeczenie to *may not* albo *might not*. Tej formy zwykle nie skracamy."),
    tr("Perhaps Kate is at school.", "Kate ____ at school.", "MAY", ["may be"], "*May be* (dwa słowa) = może być. *Maybe* (jedno słowo) stoi na początku zdania.")
  ]);

  T('might', ['*Might* + czasownik = może, ale mniej pewnie niż przy *may*.'], [
    mc("I'm not sure, but Sophie ____ know the answer.", "might", "must", "has to", "*I'm not sure* = brak pewności, więc *might*."),
    mc("Don't wait for me. I ____ home late tonight.", "might get", "might got", "might to get", "Po *might* stoi forma podstawowa bez *to*."),
    gap("Take some cash. They ____ accept cards. (może nie przyjmują)", ["might not", "may not"], "Przypuszczenie, że czegoś nie ma: *might not* albo *may not*."),
    ord("we|might|be|late|for the meeting", ".", "Możemy się spóźnić na spotkanie.", "*Might* + *be* + przymiotnik."),
    fix("He might to be at work now.", "He might be at work now.", "Po czasowniku modalnym nie ma *to*."),
    tr("Perhaps it will snow tonight.", "It ____ tonight.", "MIGHT", ["might snow"], "*Perhaps … will* zamieniamy na *might* + czasownik."),
    tr("It's possible that they won't come.", "They ____.", "MIGHT", ["might not come"], "Przeczenie *won't come* zmienia się w *might not come*.")
  ]);

  T('must', ['*Mustn\'t* to zakaz. *Don\'t have to* znaczy „nie musisz”, a tu grozi niebezpieczeństwo.', ['Obowiązek: *must* + czasownik. Pasuje też *have to*.', 'have to', 'need to', 'have got to']], [
    mc("All students ____ be quiet during the exam.", "must", "mustn't", "must to", "To obowiązek. *Mustn't be quiet* znaczyłoby, że nie wolno być cicho."),
    gap("You ____ use your phone during the test. (nie wolno)", ["mustn't", "can't", "may not", "aren't allowed to"], "Zakaz to *mustn't*. *Don't have to* znaczyłoby tylko „nie musisz”."),
    mc("There's no answer. They ____ be out.", "must", "mustn't", "must to", "Nikt nie odbiera, więc na pewno ich nie ma: *must be*."),
    ord("you|must|always|stop|at a red light", ".", "Na czerwonym świetle zawsze trzeba się zatrzymać.", "*Always* stoi po *must*, a przed zwykłym czasownikiem."),
    fix("She musts finish her project today.", "She must finish her project today.", "*Must* nie dostaje końcówki *-s*.", ["She has to finish her project today."]),
    gap("You've worked all day. You ____ be tired! (na pewno)", ["must", "have to", "will"], "*Must be* to także wniosek: na pewno tak jest.")
  ]);

  T('should', ['Rada, co warto zrobić: *should* + czasownik.', ['Coś jest niewłaściwe: *shouldn\'t* + czasownik bez *to*.', 'ought not to']], [
    mc("You ____ eat so many sweets. They're bad for your teeth.", "shouldn't", "should", "should to", "Słodycze szkodzą zębom, więc rada jest przecząca: *shouldn't*."),
    gap("What ____ I do? I've lost my keys! (pytam o radę)", ["should", "shall", "do", "can"], "O radę pytamy *What should I do?*"),
    mc("You ____ to apologise to her.", "ought", "should", "must", "Z *to* łączy się tylko *ought*: *ought to apologise*."),
    ord("she|should|see|a doctor|~today", ".", "Ona powinna dziś pójść do lekarza.", "*Should* + forma podstawowa. Określenie czasu zwykle na końcu."),
    fix("He should to go to bed earlier.", "He should go to bed earlier.", "Po *should* nie ma *to*.", ["He ought to go to bed earlier."]),
    gap("You don't look well. You ____ go to school today. (to nie jest dobry pomysł)", ["shouldn't", "ought not to"], "Rada, żeby czegoś nie robić: *shouldn't*."),
    tr("It's a good idea to learn new words every day.", "You ____ new words every day.", "SHOULD", ["should learn"], "*It's a good idea to…* = rada, czyli *should* + czasownik.")
  ]);

  T('will-m', ['Prośba o pomoc: *Will you help me?*'], [
    mc("The phone's ringing. – I ____ it!", "'ll answer", "answered", "answering", "Decyzja w chwili mówienia: *I'll* + czasownik."),
    gap("I promise I ____ tell anyone. (nie powiem)", ["won't", "will never"], "Obietnica z przeczeniem: *won't* = *will not*."),
    mc("Do you think it ____ tomorrow?", "will rain", "is rain", "will rains", "Przewidywanie po *think*: *will* + forma podstawowa."),
    ord("will|you|carry|this bag|for me", "?", "Poniesiesz mi tę torbę?", "Prośba: *Will* + *you* + czasownik."),
    fix("She will helps you with the project.", "She will help you with the project.", "Po *will* nie ma końcówki *-s*."),
    gap("It's cold in here. – OK, I ____ (close) the window.", ["will close", "can close"], "Decyzja podjęta w tej chwili: *I'll close*."),
    tr("I refuse to lend him any more money.", "I ____ him any more money.", "NOT", ["will not lend", "am not going to lend", "am not lending"], "Odmowa: *will not* (*won't*) + czasownik.")
  ]);

  T('shall', ['Propozycja pomocy: *Shall I…?* = Czy mam…?'], [
    mc("It's a lovely day. ____ we go for a walk?", "Shall", "Are", "Have", "Wspólna propozycja: *Shall we…?*"),
    gap("What time ____ we meet? (propozycja)", ["shall", "should", "can", "could"], "Ustalamy coś razem: *What time shall we meet?*"),
    mc("Let's have a break, ____ we?", "shall", "will", "do", "Po *Let's…* na końcu zdania zawsze jest *shall we?*"),
    ord("shall|I|make|you|a cup of tea", "?", "Zrobić Ci herbatę?", "*Shall I* + czasownik + komu + co."),
    fix("Shall we to order a pizza?", "Shall we order a pizza?", "Po *shall* nie ma *to*."),
    tr("Do you want me to help you with that suitcase?", "____ you with that suitcase?", "SHALL", ["Shall I help"], "*Do you want me to…?* = *Shall I…?*"),
    tr("Let's watch a film tonight.", "____ a film tonight?", "SHALL", ["Shall we watch"], "*Let's…* to propozycja dla nas, więc *Shall we…?*")
  ]);

  T('would-m', ['Grzeczna oferta: *Would you like…?*'], [
    mc("I'm sure she ____ help you if you asked.", "would", "will", "does", "Po *if* jest czas przeszły (*asked*), więc w drugiej części *would*."),
    gap("It ____ be nice to live by the sea. (byłoby)", "would", "Sytuacja wyobrażona: *would be* = byłoby."),
    mc("I ____ like to live in a big city. It's too noisy.", "wouldn't", "won't", "am not", "*Wouldn't like to* = nie chciałabym, nie chciałbym."),
    ord("would|you|mind|closing|the door", "?", "Czy możesz zamknąć drzwi? (bardzo grzecznie)", "Po *would you mind* czasownik ma końcówkę *-ing*."),
    fix("I would to buy a bigger flat if I had more money.", "I would buy a bigger flat if I had more money.", "Po *would* nie ma *to*."),
    tr("Do you want a biscuit?", "____ a biscuit?", "WOULD", ["Would you like"], "*Would you like…?* to grzeczniejsza wersja *Do you want…?*"),
    gap("When we were children, Grandad ____ tell us stories every evening. (miał w zwyczaju)", ["would", "used to"], "Powtarzana czynność z przeszłości: *would* albo *used to*.")
  ]);

  T('need-m', ['Jest za darmo, więc nie trzeba płacić: *needn\'t* + czasownik bez *to*.'], [
    mc("You ____ bring any food. We've got plenty.", "don't need to", "don't need", "needn't to", "*Don't need* ma *to*, a *needn't* nie ma *to*."),
    gap("His tooth hurts. He ____ (need) to see a dentist.", "needs", "*Need to* to zwykły czasownik, więc przy *he* ma *-s*."),
    mc("____ he need to pay in cash?", "Does", "Is", "Has", "Pytanie z *need to* tworzymy jak w Present Simple: *Does he need to…?*"),
    ord("do|we|need|to buy|any milk", "?", "Czy musimy kupić mleko?", "*Do* + *we* + *need to* + czasownik."),
    fix("You needn't to worry about the test.", "You needn't worry about the test.", "Po *needn't* nie ma *to*.", ["You don't need to worry about the test.", "You don't have to worry about the test."]),
    tr("It isn't necessary for you to wait.", "You ____ wait.", "NEED", ["don't need to", "need not"], "Brak konieczności: *don't need to* albo *need not*."),
    tr("Is it necessary for me to book a table?", "____ to book a table?", "NEED", ["Do I need"], "Pytanie o konieczność: *Do I need to…?*")
  ]);

  T('used-to', ['*Used to* + czasownik = kiedyś tak było, teraz już nie.'], [
    mc("My grandma ____ work in a bakery, but she's retired now.", "used to", "use to", "is used to", "Dawna praca: *used to* + czasownik. *Is used to* znaczy „jest przyzwyczajona do”."),
    gap("Did you ____ to play with dolls?", "use", "W pytaniu z *did* piszemy *use to*, bez *-d*."),
    mc("____ your parents use to live abroad?", "Did", "Do", "Were", "Mówimy o przeszłości, więc pytanie tworzy *did*."),
    ord("there|used to|be|a cinema|here", ".", "Kiedyś było tu kino.", "*There used to be* = kiedyś było.", ["Here there used to be a cinema."]),
    fix("He didn't used to like vegetables.", "He didn't use to like vegetables.", "Po *didn't* piszemy *use to*, bo przeszłość pokazuje już *did*.", ["He never used to like vegetables."]),
    tr("We lived in Gdańsk, but we don't live there any more.", "We ____ in Gdańsk.", "USED", ["used to live"], "Dawny stan, który się skończył: *used to live*."),
    gap("I ____ like olives, but now I love them. (kiedyś nie lubiłam / nie lubiłem)", ["didn't use to", "never used to", "didn't"], "Przeczenie: *didn't use to* + czasownik.")
  ]);

  T('be-able-to', ['Przyszłość: *will be able to*. *Can* nie łączy się z *will* ani z *am*.'], [
    mc("She ____ able to finish the race, although she was hurt.", "was", "could", "did", "Przed *able to* zawsze stoi *be*, tutaj w przeszłości: *was*."),
    gap("I've never ____ able to whistle.", "been", "Present Perfect: *have* + III forma od *be*, czyli *been*."),
    mc("We hope ____ able to meet you in person.", "to be", "be", "being", "*Hope* łączy się z *to*, dlatego *to be able to*."),
    ord("will|you|be able to|help|us", "?", "Czy będziesz w stanie nam pomóc?", "*Will* + osoba + *be able to* + czasownik."),
    fix("I won't can come to your wedding.", "I won't be able to come to your wedding.", "Po *won't* nie może stać *can*. Zastępuje je *be able to*.", ["I can't come to your wedding."]),
    tr("He can't swim very far.", "He ____ swim very far.", "ABLE", ["isn't able to", "'s not able to"], "*Can't* = *isn't able to*."),
    tr("I managed to find a cheap flight.", "I ____ a cheap flight.", "ABLE", ["was able to find"], "Coś się udało w konkretnej sytuacji: *was able to*.")
  ]);

  T('be-going-to', ['Plan: przy *she* – *is going to*.', 'Widać, że zaraz spadnie. To przewidywanie z tego, co widzimy: *is going to*.'], [
    mc("We ____ to paint my room this weekend. We've bought the paint.", "are going", "will", "go", "Farba kupiona, czyli plan już jest: *are going to*."),
    gap("What ____ you going to do after school?", "are", "Przy *you* używamy *are*: *are you going to…?*"),
    mc("Look at the sky! It ____ rain.", "'s going to", "goes to", "going to", "Przed *going to* musi stać *be*: *It is* = *It's*."),
    ord("is|your brother|going to|study|medicine", "?", "Czy Twój brat zamierza studiować medycynę?", "*Is* + osoba + *going to* + czasownik."),
    fix("They are going buy a new car.", "They are going to buy a new car.", "Brakowało *to*: *going to buy*."),
    gap("I have a test tomorrow, so I ____ (not / watch) TV tonight. (be going to)", "am not going to watch", "Przeczenie: *am not* + *going to* + czasownik.")
  ]);

  T('have-to', ['Przy *she* – *has to*.', 'W niedzielę nie ma obowiązku: *don\'t have to* = nie musimy. *Mustn\'t* to zakaz.'], [
    mc("My sister ____ wear glasses.", "has to", "have to", "must to", "*My sister* = *she*, więc *has to*. Po *must* nie ma *to*."),
    gap("____ you have to wear a uniform at your school?", ["Do", "Did"], "Pytanie z *have to* tworzymy z *do*: *Do you have to…?*"),
    gap("Yesterday I ____ to get up at five. (musiałam / musiałem)", "had", "Przeszłość od *have to* i *must* to *had to*."),
    ord("does|he|have to|work|on Saturdays", "?", "Czy on musi pracować w soboty?", "Po *does* wracamy do formy podstawowej *have to*."),
    fix("You don't have pay. It's free.", "You don't have to pay. It's free.", "Przed czasownikiem potrzebne jest *to*: *have to pay*.", ["You don't need to pay. It's free."]),
    gap("Tomorrow is a holiday, so Dad ____ go to work. (nie musi)", ["doesn't have to", "doesn't need to", "needn't", "won't have to"], "Brak obowiązku przy *he*: *doesn't have to*.")
  ]);

  T('would-like-to', ['Grzeczna propozycja: *Would you like…?* *Do you like…?* pyta, czy ktoś coś lubi.'], [
    mc("I ____ to order a pizza, please.", "'d like", "like", "'m like", "*I'd like to* = chcę, w grzeczny sposób. *I like* = lubię."),
    gap("Would you like ____ (go) to the cinema with us?", "to go", "Po *would like* używamy *to* + czasownik."),
    mc("Would you like ____ sandwich?", "a", "to", "to a", "Przed rzeczownikiem nie ma *to*, jest zwykły przedimek *a*."),
    ord("what|would|you|like|to drink", "?", "Czego chcesz się napić? (grzecznie)", "*What* + *would you like* + *to* + czasownik."),
    fix("She would like visit Rome one day.", "She would like to visit Rome one day.", "Po *would like* przed czasownikiem musi być *to*."),
    gap("Would you like some cake? – Yes, ____. (poproszę)", ["please", "thanks", "thank you"], "Na propozycję odpowiadamy *Yes, please* albo *No, thanks*."),
    tr("She wants to learn Spanish.", "She ____ learn Spanish.", "WOULD", ["would like to", "would love to"], "*Would like to* to grzeczniejsze *want to*.")
  ]);

  T('imperative', ['Zakaz: *Don\'t* + czasownik.', 'Z przymiotnikiem *quiet* potrzebne jest *be*: *Be quiet!*'], [
    mc("____ your hands before lunch.", "Wash", "To wash", "Washing", "Polecenie to sam czasownik w formie podstawowej."),
    gap("Please ____ late tomorrow. We start at eight. (nie spóźnij się)", "don't be", "*Late* to przymiotnik, więc zakaz brzmi *don't be late*."),
    mc("I'm bored. ____ play a game!", "Let's", "Let", "Lets to", "Wspólna propozycja: *Let's* + czasownik bez *to*."),
    ord("don't|forget|to take|your umbrella", "!", "Nie zapomnij wziąć parasola!", "*Don't forget* + *to* + czasownik."),
    fix("Not open the door, please!", "Don't open the door, please!", "Zakaz tworzymy przez *don't*, a nie samo *not*."),
    gap("Go straight on and ____ left at the bank. (skręć)", ["turn", "go"], "Wskazywanie drogi to też polecenia: *go*, *turn*, *stop*.")
  ]);

  T('reg-irreg', ['*Go – went – gone*: II forma to *went*.', '*Last week* = Past Simple, więc II forma: *buy → bought*.'], [
    mc("We ____ a great film last night.", "saw", "seen", "seed", "*Last night* = Past Simple, więc II forma: *see → saw*."),
    gap("She ____ (write) three emails yesterday.", "wrote", "*Write – wrote – written*. W Past Simple używamy II formy."),
    gap("Have you ever ____ (eat) snails?", "eaten", "Po *have* potrzebna jest III forma: *eat – ate – eaten*."),
    mc("The bus ____ at the station and we got off.", "stopped", "stoped", "stopt", "Krótki czasownik podwaja ostatnią literę: *stop → stopped*."),
    ord("they|travelled|to Italy|by train|~last summer", ".", "Zeszłego lata pojechali do Włoch pociągiem.", "*Travel* jest regularny: *travelled*. Czas stoi na końcu albo na początku.", ["They travelled by train to Italy last summer.", "Last summer they travelled by train to Italy."]),
    fix("I buyed a new jacket yesterday.", "I bought a new jacket yesterday.", "*Buy* jest nieregularny: *buy – bought – bought*."),
    gap("take – took – ____", "taken", "III forma od *take* to *taken*.")
  ]);

  T('participles', ['Dziecko płacze, czyli samo coś robi: forma *-ing* – *crying*.', 'Strona bierna potrzebuje III formy: *break – broke – broken*.'], [
    mc("The film was really ____. I almost fell asleep.", "boring", "bored", "bore", "Film nudzi innych, więc *boring*. *Bored* to osoba, która się nudzi."),
    gap("I'm ____ (interest) in old cars.", "interested", "O tym, co ktoś czuje, mówi forma *-ed*: *interested*."),
    gap("Be careful! There's ____ (break) glass on the floor.", "broken", "Szkło jest zbite: III forma *broken* działa jak przymiotnik."),
    ord("the girl|sitting|next to Tom|is|my cousin", ".", "Dziewczyna siedząca obok Toma to moja kuzynka.", "*Sitting* = siedząca, stoi zaraz po osobie, którą opisuje.", ["My cousin is the girl sitting next to Tom."]),
    fix("We were very exciting about the trip.", "We were very excited about the trip.", "Mówimy o uczuciach ludzi: *excited*. *Exciting* to wycieczka."),
    mc("The pictures ____ by Monet are in this room.", "painted", "painting", "paint", "Obrazy zostały namalowane, więc imiesłów bierny *painted*.")
  ]);

  T('state', ['*Like* opisuje uczucie (stan), więc nie ma formy *-ing*, nawet gdy mówimy o teraz.'], [
    mc("I ____ what you mean now.", "understand", "am understanding", "understanding", "*Understand* to czasownik stanu – bez *-ing*."),
    gap("Try this soup. It ____ (taste) wonderful!", "tastes", "*Taste* (= mieć smak) opisuje stan, a przy *it* ma *-s*."),
    gap("Ask Tom, not Anna. She ____ (not / know) the answer.", "doesn't know", "*Know* nie ma formy *-ing*. Przeczenie przy *she*: *doesn't know*."),
    ord("do|you|believe|in ghosts", "?", "Czy wierzysz w duchy?", "*Believe* to czasownik stanu, więc pytamy z *do*."),
    fix("I am needing a new pair of shoes.", "I need a new pair of shoes.", "*Need* opisuje stan, więc używamy Present Simple."),
    mc("Shh! I ____ to the radio.", "'m listening", "listen", "listens", "*Listen* to czynność, a nie stan. Dzieje się teraz, więc *-ing*."),
    mc("This bag ____ to my teacher.", "belongs", "is belonging", "belong", "*Belong* (należeć) to stan, a przy *it* ma *-s*.")
  ]);

  T('phrasal', ['*Get up* = wstawać z łóżka.', '*Look for* = szukać. Teraz trwa czynność: *is looking for*.'], [
    mc("My neighbour looks ____ my cat when we're on holiday.", "after", "for", "up", "*Look after* = opiekować się. *Look for* = szukać, *look up* = sprawdzić w słowniku."),
    gap("Our car broke ____ on the motorway, so we were late.", "down", "*Break down* = zepsuć się (o samochodzie, maszynie)."),
    gap("It's too loud! Please ____ the music down.", ["turn", "keep"], "*Turn down* = ściszyć, *turn up* = podgłośnić."),
    ord("he|gets up|at six|~every day", ".", "On codziennie wstaje o szóstej.", "Czasownik z partykułą *up* trzymają się tu razem."),
    fix("I'm looking after my keys. I can't find them.", "I'm looking for my keys. I can't find them.", "Szukamy, więc *look for*. *Look after* = opiekować się."),
    mc("She ____ a great idea for the school play.", "came up with", "came up", "came down with", "*Come up with* = wymyślić. *Come down with* = zachorować na coś."),
    gap("Don't give ____! You can do it. (nie rezygnuj)", "up", "*Give up* = poddać się, zrezygnować.")
  ]);

  // ═══ CZASY ═══
  T('present-simple', ['Przy *he* dodajemy końcówkę: *go → goes*.', 'Pytanie przy *she*: *Does* + czasownik bez *-s*.', 'Przeczenie przy *they*: *don\'t* + czasownik.'], [
    mc("My parents ____ coffee in the morning.", "drink", "drinks", "drinking", "*My parents* = *they*, więc czasownik bez *-s*."),
    gap("Anna ____ (not / eat) meat. She's a vegetarian.", "doesn't eat", "Przeczenie przy *she*: *doesn't* + czasownik bez *-s*."),
    ord("what time|does|the lesson|start", "?", "O której zaczyna się lekcja?", "Słowo pytające + *does* + osoba lub rzecz + czasownik."),
    gap("____ your dad usually cook dinner? – Yes, he does.", "Does", "W odpowiedzi jest *does*, a zwyczaj to Present Simple."),
    fix("She watchs TV every evening.", "She watches TV every evening.", "Po *-ch* dodajemy *-es*: *watches*."),
    ord("my brother|is|never|late|for school", ".", "Mój brat nigdy nie spóźnia się do szkoły.", "*Never* stoi po *be*, a przed innymi czasownikami.")
  ]);

  T('present-continuous', ['*Listen!* = dzieje się teraz, więc *is* + *crying*.', 'Przy *you* zawsze *are*.'], [
    mc("Be quiet! Your sister ____.", "is sleeping", "sleeps", "sleeping", "Trzeba być cicho, bo śpi teraz: *is* + *sleeping*."),
    gap("Why ____ he wearing a coat? It's hot!", "is", "*Wearing* potrzebuje *be*, a przy *he* jest to *is*."),
    mc("I usually walk to school, but today I ____ the bus.", "'m taking", "take", "takes", "*Usually* = zwyczaj, ale *today* = wyjątek, więc Continuous."),
    gap("Dad's car is still here. He ____ (not / work) at the moment.", "isn't working", "*At the moment* = teraz: *isn't* + *working*."),
    ord("are|you|doing|anything|on Friday", "?", "Czy robisz coś w piątek? (pytam o plany)", "Umówione plany też wyrażamy przez Present Continuous."),
    fix("She is makeing a cake at the moment.", "She is making a cake at the moment.", "Końcowe *-e* znika przed *-ing*: *make → making*."),
    gap("Look! The boys ____ (run) to the bus.", "are running", "*Look!* = teraz. Krótki czasownik podwaja literę: *running*.")
  ]);

  T('present-perfect', [['Praca jest gotowa teraz, więc *have* + III forma.', 'have already finished', 'have just finished'], '*Since* + początek (2020), *for* + długość czasu (*for two years*).'], [
    mc("Have you ever ____ to Scotland?", "been", "went", "go", "Po *have* potrzebna jest III forma: *be – was – been*."),
    gap("She ____ (already / lose) three umbrellas this year.", "has already lost", "*Already* stoi między *has* i III formą."),
    gap("We have known each other ____ ten years.", "for", "*Ten years* to długość czasu, więc *for*."),
    mc("I haven't finished my homework ____.", "yet", "already", "ever", "W przeczeniu na końcu zdania stoi *yet* = jeszcze (nie)."),
    ord("they|have|just|arrived|at the airport", ".", "Właśnie dotarli na lotnisko.", "*Just* stoi między *have* i III formą."),
    fix("I have seen him yesterday.", "I saw him yesterday.", "*Yesterday* mówi dokładnie kiedy, więc Past Simple.", ["I have seen him."])
  ]);

  T('present-perfect-continuous', ['*Have been* + *-ing*: czekanie zaczęło się godzinę temu i trwa dalej.'], [
    mc("She ____ for this company since May.", "has been working", "is working", "works", "*Since May* = od maja do teraz, więc *has been working*."),
    gap("How long have you been ____ (learn) English?", "learning", "Po *have been* czasownik ma *-ing*."),
    ord("it|has|been|raining|~all day", ".", "Pada przez cały dzień.", "*Has been* + *raining* – i dalej pada."),
    fix("I have been knowing her for years.", "I have known her for years.", "*Know* to czasownik stanu, więc bez *-ing*: *have known*."),
    tr("I started reading this book two hours ago and I'm still reading it.", "I ____ this book for two hours.", "READING", ["have been reading"], "Czynność trwa od dwóch godzin do teraz."),
    tr("When did he start playing chess?", "How long ____ chess?", "BEEN", ["has he been playing"], "*How long* pyta o czas trwania do teraz. W pytaniu *has* stoi przed *he*."),
    gap("My eyes are tired because I ____ (look) at a screen since eight o'clock.", ["have been looking", "have looked"], "Widać skutek, a czynność trwa od ósmej: *have been looking*.")
  ]);

  T('past-simple', ['*Last year* = zakończona przeszłość: *buy → bought*.', '*Yesterday* = przeszłość, więc pytanie tworzy *did*.'], [
    mc("We ____ at home last night.", "stayed", "staied", "stay", "Przed *-y* jest samogłoska, więc tylko dodajemy *-ed*: *stayed*."),
    gap("She ____ (not / come) to school yesterday.", "didn't come", "Po *didn't* czasownik jest w formie podstawowej: *come*."),
    gap("When ____ your grandparents get married? – In 1970.", "did", "Rok 1970 to przeszłość, więc *did*."),
    ord("where|did|you|spend|your holidays", "?", "Gdzie spędziliście wakacje?", "*Where* + *did* + osoba + czasownik podstawowy."),
    fix("Did you went to the concert?", "Did you go to the concert?", "Przeszłość pokazuje już *did*, więc dalej forma podstawowa *go*."),
    mc("There ____ a lot of people at the party.", "were", "did", "are been", "*A lot of people* to liczba mnoga, więc *there were*."),
    gap("First we ____ (eat) dinner and then we went for a walk.", "ate", "Czynności po kolei w przeszłości: *eat → ate*.")
  ]);

  T('past-continuous', ['Dokładny moment w przeszłości (*7 p.m.*), więc *was* + *having*.', 'Po *while* czynność trwa. Przy *she* – *was*.'], [
    mc("I ____ a shower when the phone rang.", "was having", "were having", "am having", "Dłuższa czynność w tle: *was* + *-ing*. Przy *I* – *was*."),
    gap("What ____ you doing at six o'clock yesterday?", "were", "Przy *you* w przeszłości używamy *were*."),
    ord("they|were|playing|football|~when it started to rain", ".", "Grali w piłkę, gdy zaczęło padać.", "Najpierw czynność w tle, potem krótsze zdarzenie w Past Simple."),
    fix("She were reading a book at nine o'clock.", "She was reading a book at nine o'clock.", "Przy *she* w przeszłości jest *was*."),
    gap("While we ____ (walk) home, we saw a fox.", ["were walking", "walked"], "Szliśmy (tło) i nagle zobaczyliśmy lisa: *were walking*."),
    mc("It was raining, so we ____ go out.", "didn't", "weren't", "wasn't", "*Go* nie ma *-ing*, więc to Past Simple: *didn't go*.")
  ]);

  T('past-perfect', ['Film zaczął się wcześniej niż nasze przyjście: *had* + III forma.'], [
    mc("I couldn't get in because I ____ my keys at work.", "had left", "have left", "leave", "Klucze zostały wcześniej, zanim ktoś próbował wejść: *had left*."),
    gap("She was nervous because she ____ (never / fly) before.", "had never flown", "*Before* = nigdy przed tamtą chwilą: *had never* + *flown*."),
    ord("the lesson|had|already|started|~when we arrived", ".", "Gdy dotarliśmy na miejsce, lekcja już się zaczęła.", "*Already* stoi między *had* i III formą."),
    fix("After he has finished dinner, he washed up.", "After he had finished dinner, he washed up.", "Kolacja skończyła się przed inną czynnością w przeszłości: *had finished*.", ["After he finished dinner, he washed up."]),
    tr("First they sold the house, and then they moved to Spain.", "They moved to Spain after they ____ the house.", "SOLD", ["had sold", "sold"], "Wcześniejsza z dwóch czynności: *had sold*."),
    tr("It was my first visit to Paris.", "I ____ to Paris before.", "BEEN", ["had never been", "hadn't been"], "Pierwsza wizyta = nigdy wcześniej: *had never been*."),
    mc("By the time the police came, the thieves ____.", "had escaped", "have escaped", "were escape", "*By the time* = zanim. Ucieczka była wcześniej, więc *had* + III forma.")
  ]);

  T('past-perfect-continuous', ['*Had been* + *-ing*: praca trwała jakiś czas przed tamtą chwilą.'], [
    mc("They ____ for two hours before the rescue team found them.", "had been walking", "have been walking", "are walking", "Czynność trwała dwie godziny przed innym zdarzeniem w przeszłości."),
    gap("Her eyes were red. She ____ (cry) for hours before I came.", ["had been crying", "had cried"], "Płacz trwał długo przed moim przyjściem: *had been crying*."),
    ord("how long|had|you|been|waiting|when the bus came", "?", "Jak długo czekaliście, gdy przyjechał autobus?", "*How long* + *had* + osoba + *been* + *-ing*."),
    fix("He had been play tennis for an hour when it started to rain.", "He had been playing tennis for an hour when it started to rain.", "Po *had been* czasownik ma *-ing*."),
    tr("She started learning French in 2010 and moved to France in 2015.", "When she moved to France, she ____ French for five years.", "LEARNING", ["had been learning"], "Nauka trwała 5 lat do chwili przeprowadzki."),
    tr("We began driving at six. We reached the border at noon.", "We ____ for six hours when we reached the border.", "BEEN", ["had been driving"], "Od szóstej do południa = sześć godzin jazdy przed granicą."),
    gap("The ground was wet because it ____ (rain) all night.", ["had been raining", "had rained"], "Skutek w przeszłości i długo trwająca przyczyna: *had been raining*.")
  ]);

  T('future-simple', [['Przewidywanie po *I think*: *will* + *be*.', 'is going to be'], 'Prośba: *Will you…?*'], [
    mc("I'm thirsty. – Wait, I ____ you some water.", "'ll get", "got", "gets", "Decyzja w chwili mówienia: *I'll* + czasownik."),
    gap("Don't worry, I ____ forget your birthday. (nie zapomnę)", ["won't", "will never"], "Obietnica z przeczeniem: *won't*."),
    mc("She probably ____ come. She's ill.", "won't", "isn't", "doesn't", "Mówimy o przyszłości, a *come* bez *-ing* pasuje do *won't*."),
    ord("will|people|live|on Mars|~in the future", "?", "Czy w przyszłości ludzie będą mieszkać na Marsie?", "*Will* + osoba + czasownik."),
    fix("He will to call you later.", "He will call you later.", "Po *will* nie ma *to*."),
    gap("What do you think ____ (happen) in the next chapter?", ["will happen", "is going to happen", "happens"], "Przewidujemy, co się stanie: *will happen*.")
  ]);

  T('future-continuous', ['O ósmej film będzie trwał: *will be* + *-ing*.'], [
    mc("Don't call me at nine. I ____ a meeting.", "'ll be having", "'ll having", "have had", "O dziewiątej spotkanie będzie trwać: *will be* + *having*."),
    gap("This time next week we ____ (lie) on the beach.", ["will be lying", "are going to be lying"], "Czynność w trakcie w przyszłości. Pisownia: *lie → lying*."),
    gap("What ____ you be doing at midnight on New Year's Eve?", "will", "Dalej jest *be doing*, więc brakuje tylko *will*."),
    ord("will|you|be|using|the car|tonight", "?", "Czy będziesz dziś wieczorem używać samochodu?", "*Will* + osoba + *be* + *-ing*. To grzeczne pytanie o czyjeś plany."),
    fix("This time tomorrow I will be fly to Rome.", "This time tomorrow I will be flying to Rome.", "Po *will be* czasownik ma *-ing*: *flying*."),
    tr("My exam starts at ten and finishes at twelve tomorrow.", "At eleven tomorrow I ____ an exam.", "TAKING", ["will be taking", "am going to be taking"], "O jedenastej egzamin będzie trwał: *will be taking*."),
    mc("In ten years' time more people ____ from home.", "will be working", "will working", "are work", "Między *will* i *-ing* musi stać *be*.")
  ]);

  T('future-perfect', ['Do piątku projekt będzie gotowy: *will have* + III forma.'], [
    mc("By the end of the year, she ____ three books.", "will have written", "will have wrote", "has wrote", "*By* = do tego czasu. Po *will have* stoi III forma: *written*."),
    gap("By next June we ____ (live) here for ten years.", ["will have lived", "will have been living"], "Do czerwca minie dziesięć lat: *will have lived*."),
    gap("____ you have finished by six o'clock?", "Will", "Pytanie: *Will* + osoba + *have* + III forma."),
    ord("the shops|will|have|closed|~by the time we get there", ".", "Zanim tam dotrzemy, sklepy będą już zamknięte.", "Po *by the time* o przyszłości mówi Present Simple: *we get*."),
    fix("By tomorrow evening I will have finish the report.", "By tomorrow evening I will have finished the report.", "Po *will have* potrzebna jest III forma: *finished*."),
    tr("They will complete the bridge before next summer.", "The bridge ____ completed by next summer.", "BEEN", ["will have been"], "Strona bierna w Future Perfect: *will have been* + III forma."),
    tr("She's going to finish her studies before 2030.", "By 2030 she ____ her studies.", "HAVE", ["will have finished", "will have completed"], "*Before 2030* = *by 2030*, więc *will have* + III forma.")
  ]);

  T('future-perfect-continuous', ['Za rok minie dziesięć lat i dalej będzie to trwało: *will have been* + *-ing*.'], [
    mc("By midnight they ____ for fifteen hours.", "will have been travelling", "will be travelled", "have been travelled", "Liczymy czas trwania do chwili w przyszłości."),
    gap("By 2030 I ____ (teach) for twenty-five years.", ["will have been teaching", "will have taught"], "*By 2030* + *for twenty-five years* = jak długo do tego czasu."),
    ord("she|will|have been|studying|here|for a year|~by May", ".", "W maju minie rok, odkąd ona tu studiuje.", "*Will have been* + *-ing* + *for* + długość czasu."),
    fix("Next month we will have be living together for a year.", "Next month we will have been living together for a year.", "Po *have* potrzebna jest III forma od *be*: *been*."),
    tr("He started working here nine years ago.", "Next year he ____ here for ten years.", "WORKING", ["will have been working"], "9 lat temu + rok = za rok będzie to dziesięć lat pracy."),
    gap("How long will you have ____ (wait) by the time the doctor sees you?", ["been waiting", "waited"], "*Will have* + *been waiting* podkreśla, jak długo to trwa."),
    mc("When the match ends, they ____ for three hours.", "will have been playing", "will have been played", "have been played", "Oni grają (czynnie), a trwa to do końca meczu: *will have been playing*.")
  ]);

  // ═══ RZECZOWNIK ═══
  T('countable', ['*Money* jest niepoliczalne, więc *How much*.', 'Po *aren\'t* używamy *any*. *Much* nie łączy się z liczbą mnogą *apples*.'], [
    mc("We need ____ bread for the sandwiches.", "some", "a", "many", "*Bread* jest niepoliczalne: bez *a* i bez *many*."),
    gap("Can I have a ____ of water, please? (szklanka)", "glass", "Niepoliczalną wodę liczymy w szklankach: *a glass of water*."),
    gap("How ____ eggs do we need for the cake?", "many", "*Eggs* można policzyć, więc *How many*."),
    ord("there|isn't|much|milk|~in the fridge", ".", "W lodówce nie ma dużo mleka.", "*Milk* jest niepoliczalne: *isn't* i *much*."),
    fix("She gave me a good advice.", "She gave me good advice.", "*Advice* jest niepoliczalne, więc bez *a*. Można powiedzieć *a piece of advice*.", ["She gave me some good advice.", "She gave me a good piece of advice.", "She gave me a piece of good advice."]),
    mc("How much ____ do you do every day?", "homework", "homeworks", "exercises", "*How much* łączy się z rzeczownikiem niepoliczalnym. *Homework* nie ma liczby mnogiej.")
  ]);

  T('plural-nouns', ['*Child* ma nieregularną liczbę mnogą: *children*.', 'Po *-x* dodajemy *-es*: *boxes*.'], [
    mc("There are three ____ in the photo.", "women", "womans", "womens", "Nieregularnie: *woman → women*, tak jak *man → men*."),
    gap("We visited four ____ (city) in a week.", "cities", "Spółgłoska + *y* zmienia się w *-ies*: *city → cities*."),
    gap("Brush your ____ (tooth) twice a day.", "teeth", "Nieregularnie: *tooth → teeth*, *foot → feet*."),
    mc("The farmer has got fifty ____.", "sheep", "sheeps", "sheepes", "*Sheep* w liczbie mnogiej się nie zmienia."),
    ord("these|knives|are|very|sharp", ".", "Te noże są bardzo ostre.", "*Knife → knives*, a przed liczbą mnogą stoi *these*."),
    fix("I saw two mouses in the kitchen.", "I saw two mice in the kitchen.", "Nieregularnie: *mouse → mice*."),
    gap("Autumn is here and the ____ (leaf) are falling.", "leaves", "*-f* zmienia się w *-ves*: *leaf → leaves*.")
  ]);

  T('sing-plural-only', ['*News* kończy się na *-s*, ale ma czasownik w liczbie pojedynczej: *is*.', '*Glasses* (okulary) są zawsze w liczbie mnogiej: *are*.'], [
    mc("Where ____ my scissors?", "are", "is", "does", "*Scissors* to zawsze liczba mnoga, choć nożyczki są jedne."),
    gap("I need a new ____ of jeans. (jedna para)", "pair", "Ubrania z dwiema nogawkami liczymy w parach: *a pair of jeans*."),
    mc("She gave me ____ useful information.", "some", "a", "an", "*Information* jest niepoliczalne, więc nie ma *a* ani *an*."),
    gap("The news ____ on at seven every evening. (be)", ["is", "was"], "*News* łączy się z liczbą pojedynczą: *is*."),
    ord("the furniture|in this room|is|very|old", ".", "Meble w tym pokoju są bardzo stare.", "*Furniture* ma zawsze czasownik w liczbie pojedynczej.", ["In this room the furniture is very old.", "The furniture is very old in this room."]),
    fix("My new trousers is too long.", "My new trousers are too long.", "*Trousers* to liczba mnoga, więc *are*."),
    tr("These trousers were very cheap.", "This ____ very cheap.", "PAIR", ["pair of trousers was", "pair was"], "Gdy liczymy *a pair*, czasownik jest w liczbie pojedynczej: *was*.")
  ]);

  T('possessive', ['Właściciel to jedna osoba: *Tom* + *\'s*.', '*The toys of the children* jest poprawne, ale częściej mówimy *the children\'s toys*.'], [
    gap("This is my ____ (mother) car.", "mother's", "Jedna właścicielka: *mother* + *'s*."),
    mc("I've got two cousins. My ____ names are Adam and Ola.", "cousins'", "cousin's", "cousins", "Dwie osoby, liczba mnoga na *-s*, więc sam apostrof na końcu."),
    gap("The library has a lot of ____ (children) books.", "children's", "*Children* nie kończy się na *-s*, więc dodajemy *'s*."),
    ord("what is|the name|of|your school", "?", "Jak się nazywa Twoja szkoła?", "Przy rzeczach i miejscach często używamy *of*."),
    fix("The end the film was sad.", "The end of the film was sad.", "Przy rzeczach łączymy słowa przez *of*: *the end of the film*.", ["The film's end was sad."]),
    mc("Whose bike is this? – It's ____.", "Kasia's", "Kasia", "of Kasia", "Czyje? *Kasia's* – rzeczownika *bike* nie trzeba powtarzać."),
    gap("My grandparents live in the mountains. My ____ (grandparents) house is very old.", "grandparents'", "Dwoje właścicieli, liczba mnoga na *-s*, więc tylko apostrof.")
  ]);

  T('gender', ['Kobieta, która gra w filmach, to *actress*.'], [
    mc("My sister's son is my ____.", "nephew", "niece", "uncle", "Syn siostry to siostrzeniec: *nephew*. *Niece* to siostrzenica."),
    gap("A king is married to a ____.", "queen", "*King* – król, *queen* – królowa."),
    gap("The ____ (waiter – kobieta) brought us the menu.", "waitress", "Żeńska forma ma tu końcówkę *-ess*: *waitress*."),
    mc("Which word can you use for both a man and a woman?", "police officer", "policeman", "policewoman", "*Police officer* nie mówi, czy to mężczyzna, czy kobieta."),
    ord("her|niece|wants|to be|a police officer", ".", "Jej siostrzenica chce zostać policjantką.", "Nazwa neutralna *police officer* pasuje do każdej osoby."),
    fix("My brother is a great actress.", "My brother is a great actor.", "Mówimy o mężczyźnie, więc *actor*.", ["My sister is a great actress."]),
    tr("My brother has a daughter.", "My brother's daughter is my ____.", null, ["niece"], "Córka brata albo siostry to *niece*.")
  ]);

  T('compound-nouns', ['Liczbę mnogą dostaje najważniejszy wyraz: *sisters-in-law*.', 'Pralka to *washing machine* – maszyna do prania.'], [
    mc("We waited for the school bus at the bus ____.", "stop", "street", "place", "Przystanek autobusowy to *bus stop*."),
    gap("There's an outdoor swimming ____ near our hotel.", "pool", "Basen to *swimming pool*."),
    mc("A person who drives a bus is a bus ____.", "driver", "drive", "driving", "Osoba, która coś robi, ma końcówkę *-er*: *bus driver*."),
    gap("I need some ____ to clean my teeth. (pasta do zębów)", "toothpaste", "*Tooth* + *paste* piszemy razem."),
    ord("my|mother-in-law|makes|great|apple pie", ".", "Moja teściowa robi świetną szarlotkę.", "*Mother-in-law* działa jak *she*, więc *makes* z *-s*."),
    fix("I have two toothbrushs.", "I have two toothbrushes.", "Po *-sh* dodajemy *-es*: *toothbrushes*."),
    gap("It's a sunny day. Don't forget your ____. (okulary przeciwsłoneczne)", "sunglasses", "*Sun* + *glasses* piszemy razem, zawsze w liczbie mnogiej.")
  ]);

  T('plural-adv', ['Przechodzień to *passer*, więc *-s* dostaje właśnie to słowo: *passers-by*.'], [
    mc("Both ____ received a silver medal.", "runners-up", "runner-ups", "runners-ups", "Najważniejszy wyraz to *runner*, więc on dostaje *-s*."),
    gap("Two ____ (mother-in-law) were sitting at the table.", "mothers-in-law", "Główny człon to *mother*: *mothers-in-law*."),
    mc("Price and quality are our two main ____.", "criteria", "criterions", "criterias", "Słowo pochodzi z greki: jedno *criterion*, dwa *criteria*."),
    gap("There are many useful ____ (add-on) for this browser.", "add-ons", "Nie ma tu głównego rzeczownika, więc *-s* stoi na końcu."),
    ord("my|brothers-in-law|both|work|in Dublin", ".", "Obaj moi szwagrowie pracują w Dublinie.", "*Brother-in-law → brothers-in-law*.", ["Both my brothers-in-law work in Dublin."]),
    fix("Several passer-bys helped the old man.", "Several passers-by helped the old man.", "*-s* dostaje główny człon: *passers-by*.", ["Several passersby helped the old man."]),
    tr("Two people who were passing by stopped to help.", "Two ____ to help.", "BY", ["passers-by stopped", "people passing by stopped"], "Osoby, które przechodzą obok, to *passers-by*."),
    gap("Lightning and rainbows are natural ____ (phenomenon).", "phenomena", "Jedno *phenomenon*, kilka *phenomena* – tak samo jak *criterion → criteria*.")
  ]);

  // ═══ PRZEDIMEK ═══
  T('article-a', ['*Elephant* zaczyna się dźwiękiem samogłoski, więc *an*.', 'Przed zawodem stawiamy przedimek. *Teacher* zaczyna się spółgłoską, więc *a*.'], [
    mc("It takes ____ hour to get there.", "an", "a", "—", "Litery *h* w *hour* nie wymawiamy, więc słychać samogłoskę: *an hour*."),
    gap("My uncle is ____ engineer.", "an", "Zawód z przedimkiem, a *engineer* zaczyna się samogłoską."),
    gap("Her brother goes to ____ university in Scotland.", "a", "*University* zaczyna się dźwiękiem „ju”, więc *a*."),
    ord("an|orange|is|a|healthy|snack", ".", "Pomarańcza to zdrowa przekąska.", "*An* przed samogłoską (*orange*), *a* przed spółgłoską (*healthy*).", ["A healthy snack is an orange."]),
    fix("He is student at this school.", "He is a student at this school.", "Przed rzeczownikiem, który mówi, kim ktoś jest, stawiamy *a* albo *an*."),
    mc("I've got ____ useful app on my phone.", "a", "an", "—", "*Useful* zaczyna się dźwiękiem „ju”, więc *a*, choć pierwsza litera to *u*.")
  ]);

  T('article-the', ['Słońce jest tylko jedno, więc *the sun*.', 'Przed instrumentem stawiamy *the*: *play the piano*.'], [
    mc("Who is ____ tallest person in your class?", "the", "a", "—", "Stopień najwyższy zawsze ma *the*."),
    gap("We saw a film last night. ____ film was about dolphins.", ["The", "This", "That"], "O filmie mówimy drugi raz, więc już wiadomo, o który chodzi: *The film*."),
    mc("They went on holiday to ____ USA.", "the", "an", "—", "Nazwa kraju w liczbie mnogiej (*United States*) ma *the*."),
    ord("the Vistula|is|the longest|river|in Poland", ".", "Wisła jest najdłuższą rzeką w Polsce.", "*The* stoi przed nazwą rzeki i przed stopniem najwyższym.", ["The longest river in Poland is the Vistula."]),
    fix("Moon is very bright tonight.", "The moon is very bright tonight.", "Księżyc jest tylko jeden, więc *the moon*."),
    gap("Have you ever sailed down ____ Nile?", "the", "Nazwy rzek mają *the*: *the Nile*, *the Thames*.")
  ]);

  T('article-zero', ['Przed nazwami posiłków nie ma przedimka: *have lunch*.', 'Mówimy o dzieciach w ogóle, więc liczba mnoga bez przedimka.'], [
    mc("My brother goes to ____ school by bike.", "—", "the", "a", "Chodzić do szkoły na lekcje to *go to school*, bez przedimka."),
    mc("____ Mount Everest is the highest mountain in the world.", "—", "The", "A", "Nazwy pojedynczych gór nie mają przedimka."),
    gap("I'm hungry, but it's only 7 a.m. Let's have ____. (śniadanie)", ["breakfast", "some breakfast"], "Bez przedimka: *have breakfast*, *have lunch*, *have dinner*."),
    ord("we|usually|have|breakfast|~at seven", ".", "Zwykle jemy śniadanie o siódmej.", "*Have breakfast* – bez *a* i bez *the*.", ["Usually we have breakfast at seven."]),
    fix("I love the cats. They are my favourite animals.", "I love cats. They are my favourite animals.", "Mówimy o kotach w ogóle, a nie o konkretnych, więc bez *the*."),
    fix("She plays the tennis on Mondays.", "She plays tennis on Mondays.", "Przed nazwą sportu nie ma przedimka, inaczej niż przed instrumentem."),
    mc("I think ____ water is better than cola.", "—", "a", "an", "Woda w ogóle, rzeczownik niepoliczalny: bez przedimka.")
  ]);

  // ═══ PRZYMIOTNIK ═══
  T('adj-comp', ['*Big → bigger*: podwajamy *g*. Słowo *than* wskazuje stopień wyższy.', 'Nieregularnie: *good – better – the best*.'], [
    mc("Maths is ____ than history for me.", "easier", "more easy", "easyer", "*-y* zmienia się w *-ier*: *easy → easier*."),
    gap("This is the ____ (bad) day of my life!", "worst", "Nieregularnie: *bad – worse – the worst*."),
    gap("Your idea is ____ (interesting) than mine.", ["more interesting", "less interesting"], "Długi przymiotnik ma *more*: *more interesting than*."),
    mc("My bag isn't ____ heavy as yours.", "as", "more", "than", "Równość: *as* + przymiotnik + *as*."),
    ord("Tom|is|as tall|as|his dad", ".", "Tom jest tak wysoki jak jego tata.", "*As tall as* – przymiotnik bez końcówki *-er*."),
    fix("This is the most old house in our town.", "This is the oldest house in our town.", "Krótki przymiotnik ma końcówkę *-est*: *the oldest*."),
    tr("No one in my class is taller than Ola.", "Ola is ____ person in my class.", "TALLEST", ["the tallest"], "Nikt nie jest wyższy, czyli Ola jest najwyższa: *the tallest*.")
  ]);

  T('so-such', ['Dalej jest *a nice girl* (rzeczownik), więc *such*.', '*Weather* to rzeczownik, więc *What*. *How* stoi przed samym przymiotnikiem.'], [
    mc("The soup was ____ hot that I couldn't eat it.", "so", "such", "such a", "Po luce jest sam przymiotnik (*hot*), więc *so*."),
    gap("We had ____ a great time at the party! (taki)", "such", "*Such* + *a* + przymiotnik + rzeczownik."),
    mc("____ a lovely surprise!", "What", "How", "Which", "Przed *a* + rzeczownikiem stoi *What*."),
    ord("it|was|such|a|boring|film", ".", "To był taki nudny film.", "Kolejność: *such* + *a* + przymiotnik + rzeczownik."),
    fix("She is so a good friend.", "She is such a good friend.", "Przed *a* + rzeczownikiem używamy *such*, a nie *so*.", ["She is so good a friend."]),
    gap("____ kind of you! Thank you. (jak miło)", ["How", "So", "Very"], "Przed samym przymiotnikiem okrzyk zaczyna *How*."),
    tr("The weather was so bad that we stayed at home.", "It was ____ weather that we stayed at home.", "SUCH", ["such bad"], "*Weather* jest niepoliczalne, więc *such bad weather* bez *a*.")
  ]);

  T('adj-poss', ['Ich pies: *they → their*.', 'Jej klucze: *she → her*.'], [
    mc("Look at that dog! ____ tail is so long.", "Its", "It's", "It", "*Its* = jego. *It's* to skrót od *it is*."),
    gap("My name's Tom and this is ____ sister, Ela. (moja)", "my", "*I → my*. Zaimek stoi przed rzeczownikiem."),
    gap("Come and see ____ new house! We moved in last week. (nasz)", "our", "Nasz, nasza, nasze: *we → our*."),
    mc("My grandparents sold ____ old car.", "their", "they", "theirs", "Przed rzeczownikiem *car* stoi *their*. *Theirs* występuje samo."),
    ord("what|is|his|favourite|sport", "?", "Jaki jest jego ulubiony sport?", "*His* (jego) stoi przed przymiotnikiem i rzeczownikiem."),
    fix("Anna is doing his homework. Don't disturb her.", "Anna is doing her homework. Don't disturb her.", "Anna to *she*, więc *her homework*.")
  ]);

  T('adj-noun', ['*The young* = młodzi ludzie.'], [
    mc("The government should do more for ____.", "the homeless", "the homelesses", "homeless", "*The* + przymiotnik = cała grupa ludzi. Bez *-s* na końcu."),
    gap("The rich ____ (be) getting richer every year.", "are", "*The rich* to wielu ludzi, więc czasownik w liczbie mnogiej."),
    mc("The deaf ____ sign language to communicate.", "use", "uses", "is using", "*The deaf* = osoby niesłyszące, czyli *they*: *use* bez *-s*."),
    ord("the elderly|often|feel|lonely|~in big cities", ".", "Osoby starsze często czują się samotne w dużych miastach.", "*The elderly* = osoby starsze, liczba mnoga: *feel*.", ["Often the elderly feel lonely in big cities."]),
    fix("The blinds use special phones.", "The blind use special phones.", "Przymiotnik w tej roli nie dostaje *-s*. *Blinds* to rolety!", ["Blind people use special phones."]),
    tr("Unemployed people need better support.", "____ need better support.", "THE", ["The unemployed"], "*Unemployed people* = *the unemployed*."),
    tr("The people who were injured were taken to hospital.", "____ were taken to hospital.", "INJURED", ["The injured", "Injured people", "The injured people"], "Ranni to *the injured* – sam przymiotnik z *the*.")
  ]);

  T('adj-percep', ['Po *taste* stoi przymiotnik (*good*), a nie przysłówek (*well*).'], [
    mc("The music sounds ____.", "beautiful", "beautifully", "beauty", "Po *sound* (= brzmieć) używamy przymiotnika."),
    gap("My grandad looks very ____ (happy) in this photo.", "happy", "Po *look* (= wyglądać) przymiotnik się nie zmienia, więc nie *happily*."),
    mc("She looked ____ at the broken vase and said nothing.", "sadly", "sad", "sadness", "Tu *look at* to czynność (patrzeć), więc mówimy jak: *sadly*."),
    ord("this blanket|feels|soft|and|warm", ".", "Ten koc jest w dotyku miękki i ciepły.", "Po *feel* stoją przymiotniki.", ["This blanket feels warm and soft."]),
    fix("The flowers smell sweetly.", "The flowers smell sweet.", "Po *smell* (= pachnieć) stoi przymiotnik: *sweet*."),
    tr("I think your plan is risky.", "Your plan ____ to me.", "SOUNDS", ["sounds risky"], "*Sounds* + przymiotnik = wydaje się (z tego, co słyszę)."),
    fix("She looks like tired.", "She looks tired.", "Przed przymiotnikiem nie ma *like*. *Look like* łączy się z rzeczownikiem.", ["She looks like she is tired."]),
    gap("He looks ____ his father. They have the same eyes. (podobny do)", "like", "Przed rzeczownikiem: *look like* = być podobnym do.")
  ]);

  // ═══ PRZYSŁÓWEK ═══
  T('adv-comp', ['*Than* wskazuje stopień wyższy: *fast → faster*.', ['Najlepiej ze wszystkich: *well – better – the best*.', 'the best']], [
    mc("Can you speak ____, please? I don't understand.", "more slowly", "more slow", "slowlier", "Przysłówki na *-ly* mają *more*: *more slowly*."),
    gap("Ola plays the guitar ____ (well) than me.", "better", "Nieregularnie: *well – better – the best*."),
    gap("You should drive ____ (carefully) than you do.", "more carefully", "*Than* + przysłówek na *-ly*: *more carefully*."),
    mc("Of all the runners, Marek ran ____.", "the fastest", "the faster", "the most fast", "Najszybciej ze wszystkich: *the fastest*."),
    ord("my dad|gets up|earlier|than|me", ".", "Mój tata wstaje wcześniej niż ja.", "*Early → earlier*, a potem *than*."),
    fix("She sings more good than her brother.", "She sings better than her brother.", "Jak śpiewa? Przysłówek *well* ma stopień wyższy *better*.")
  ]);

  T('adv-forms', ['*Hardly ever* = prawie nigdy.'], [
    mc("She works very ____ and deserves a holiday.", "hard", "hardly", "hardy", "*Hard* = ciężko. *Hardly* = prawie wcale."),
    gap("Have you seen any good films ____? (ostatnio)", ["lately", "recently"], "*Lately* = ostatnio, a *late* = późno."),
    gap("We're ____ there. Just five more minutes! (prawie)", ["nearly", "almost"], "*Nearly* = prawie, a *near* = blisko."),
    mc("I'm so tired that I can ____ keep my eyes open.", "hardly", "hard", "hardest", "*Can hardly* = ledwo mogę. Bez *not*, bo *hardly* już przeczy."),
    ord("we|could|hardly|hear|the teacher", ".", "Ledwo słyszeliśmy nauczyciela.", "*Hardly* stoi między *could* i czasownikiem."),
    fix("He arrived lately and missed the beginning.", "He arrived late and missed the beginning.", "Przyszedł późno, więc *late*. *Lately* = ostatnio."),
    tr("There was almost no food left.", "There was ____ food left.", "HARDLY", ["hardly any"], "*Almost no* = *hardly any* = prawie wcale.")
  ]);

  T('too-enough', ['Za gorąca, żeby pić: *too* + przymiotnik.', '*Enough* stoi po przymiotniku: *tall enough*.'], [
    mc("I'm not old ____ to drive a car.", "enough", "too", "very", "Mieć już tyle lat, żeby coś robić: *old enough*."),
    gap("We haven't got ____ chairs for everyone. (wystarczająco dużo)", "enough", "Przed rzeczownikiem *enough* stoi z przodu: *enough chairs*."),
    mc("There are ____ people in here. Let's go outside.", "too many", "too much", "too", "*People* to liczba mnoga, więc *too many*."),
    ord("this coat|is|too|big|for me", ".", "Ten płaszcz jest na mnie za duży.", "*Too* + przymiotnik, a potem dla kogo: *for me*."),
    fix("She isn't enough tall to reach the shelf.", "She isn't tall enough to reach the shelf.", "*Enough* stoi po przymiotniku, odwrotnie niż po polsku."),
    gap("The music is ____ loud. I can't hear you! (za)", "too", "*Too loud* = za głośno, to przeszkadza."),
    tr("The box is so heavy that I can't lift it.", "The box is ____ lift.", "TOO", ["too heavy to", "too heavy for me to"], "*So … that I can't* = *too* + przymiotnik + *to*.")
  ]);

  T('adv-place', ['Przysłówek częstotliwości stoi przed zwykłym czasownikiem: *often goes*.'], [
    mc("My brother ____ late for school.", "is always", "always is", "always", "Przy *be* przysłówek częstotliwości stoi po czasowniku."),
    gap("We ____ (usually / have) lunch at one o'clock.", "usually have", "*Usually* stoi przed zwykłym czasownikiem."),
    gap("Kate ____ (always / be) happy to help.", "is always", "Po *is* stawiamy *always*, inaczej niż przy innych czasownikach."),
    ord("I|never|drink|coffee|~in the evening", ".", "Wieczorem nigdy nie piję kawy.", "*Never* już przeczy, więc nie ma *don't*."),
    ord("he|speaks|English|very well", ".", "On bardzo dobrze mówi po angielsku.", "Najpierw co (*English*), potem jak (*very well*)."),
    fix("She plays very well the piano.", "She plays the piano very well.", "Nie rozdzielamy czasownika i dopełnienia: *plays the piano*."),
    mc("Dad always drives ____.", "carefully", "careful", "care", "Jak jeździ? Przysłówek: *careful → carefully*.")
  ]);

  // ═══ ZAIMEK ═══
  T('pron-subj', ['Kto? *He* – to podmiot. *Him* = jego, jemu.'], [
    mc("Kasia and I are in the same class. ____ are good friends.", "We", "They", "Us", "*Kasia and I* = my, więc *we*."),
    gap("This is Mrs Nowak. ____ is our new teacher.", "She", "*Mrs* to kobieta, więc *she*."),
    gap("Where are my keys? – ____ are on the table.", "They", "Klucze to liczba mnoga, więc *they*, także o rzeczach."),
    mc("Look at this photo. ____ was taken in 1995.", "It", "He", "Its", "Jedna rzecz to *it*."),
    ord("she and I|go|to school|together", ".", "Ona i ja chodzimy razem do szkoły.", "Obie osoby są podmiotem: *she and I*, a nie *her and me*.", ["She and I go together to school."]),
    fix("Her is my best friend.", "She is my best friend.", "W roli podmiotu używamy *she*. *Her* = jej, ją."),
    gap("My dad and I like fishing. ____ go to the lake every Sunday.", "We", "*My dad and I* = my, więc *we*.")
  ]);

  T('pron-poss', ['Po luce nie ma rzeczownika, więc *ours*, a nie *our*.', 'Zaimek stoi sam na końcu zdania: *yours*.'], [
    mc("My phone is old, but ____ is new.", "hers", "her", "she", "*Hers* = jej telefon. Zastępuje *her phone*."),
    gap("That isn't my jacket. ____ is blue. (moja)", "Mine", "*Mine* = *my jacket*. Rzeczownika już nie powtarzamy."),
    mc("A friend of ____ lives in Canada.", "mine", "me", "my", "Mój znajomy = *a friend of mine*."),
    ord("those seats|are|ours|not|theirs", ".", "Tamte miejsca są nasze, a nie ich.", "*Ours* i *theirs* stoją samodzielnie, bez rzeczownika."),
    fix("Is this umbrella your?", "Is this umbrella yours?", "Bez rzeczownika po zaimku używamy *yours*.", ["Is this your umbrella?"]),
    tr("This bike belongs to them.", "This bike is ____.", null, ["theirs", "their bike"], "*Belong to them* = należeć do nich, czyli *theirs*.")
  ]);

  T('pron-refl', ['*He* + sam siebie = *himself*.', ['*We* – sami: *ourselves*.', 'by ourselves']], [
    mc("Look! The kitten is washing ____.", "itself", "it", "its", "Kotek myje sam siebie: *itself*."),
    gap("Did you make this cake ____, Ola? (sama)", ["yourself", "by yourself", "on your own"], "Do jednej osoby: *yourself*. Do kilku: *yourselves*."),
    gap("The children enjoyed ____ at the zoo. (dobrze się bawiły)", "themselves", "Dobrze się bawić to *enjoy oneself*, a przy *they*: *themselves*."),
    mc("I live ____ and I like it that way.", "by myself", "by me", "on myself", "*By myself* = samotnie, bez nikogo."),
    ord("she|taught|herself|to play|the guitar", ".", "Sama nauczyła się grać na gitarze.", "*Teach yourself* = nauczyć się samodzielnie. Przy *she*: *herself*."),
    fix("Help yourself to some sandwiches, everybody!", "Help yourselves to some sandwiches, everybody!", "Mówimy do wielu osób, więc *yourselves*.")
  ]);

  T('pron-dem', ['*Over there* = daleko, a *shoes* to liczba mnoga, więc *those*.'], [
    mc("Come here and look at ____ photo.", "this", "these", "those", "Jedno zdjęcie, blisko: *this*."),
    gap("Can you see ____ boy over there? He's my cousin. (tamtego)", "that", "Jedna osoba, daleko: *that*."),
    gap("____ jeans here are too small for me. (te, blisko)", "These", "Są blisko, a *jeans* to liczba mnoga, więc *these*."),
    mc("(rozmowa przez telefon) Hello, ____ is Adam speaking.", "this", "these", "those", "Przez telefon przedstawiamy się: *This is…*"),
    ord("how much|are|these|trainers", "?", "Ile kosztują te buty sportowe?", "Liczba mnoga: *are* i *these*."),
    fix("This books are mine.", "These books are mine.", "*Books* to liczba mnoga, więc *these*.", ["This book is mine.", "Those books are mine."])
  ]);

  T('pron-int', ['Pytamy o nazwę, czyli co: *What is your name?*', 'Wybieramy z dwóch rzeczy, więc *Which*.'], [
    mc("____ bag is this? – It's mine.", "Whose", "Who's", "Who", "*Whose* = czyj, czyja. *Who's* to skrót od *who is*."),
    gap("____ do you live? – In Kraków.", "Where", "Odpowiedź podaje miejsce, więc pytamy *where*."),
    gap("____ are you crying? – Because I've hurt my knee.", "Why", "Odpowiedź z *because* podaje powód, więc *why*."),
    mc("____ told you about the party?", "Who", "Whose", "Whom", "Pytamy, kto to zrobił: *who* i od razu czasownik."),
    ord("how long|does|the journey|take", "?", "Jak długo trwa podróż?", "*How long* pyta o czas trwania, dalej *does* i czasownik."),
    fix("Who is your favourite subject?", "What is your favourite subject?", "*Who* pyta o osobę, a przedmiot w szkole to rzecz: *what*.", ["Which is your favourite subject?", "Who is your favourite teacher?"]),
    gap("____ old is your brother? – He's twelve.", "How", "O wiek pytamy *How old…?*")
  ]);

  T('pron-rel', ['O rzeczach mówi *which* (albo *that*).', 'O ludziach mówi *who* (albo *that*).'], [
    gap("The boy ____ sits next to me is from Ukraine.", ["who", "that"], "O osobach: *who* albo *that*."),
    mc("That's the girl ____ brother plays for our team.", "whose", "who", "which", "Jej brat = *whose brother*. *Whose* = której, którego."),
    gap("This is the café ____ we first met.", ["where", "in which", "at which"], "O miejscu, w którym coś się stało: *where*."),
    mc("The shoes ____ I bought last week are too small.", "that", "who", "whose", "O rzeczach: *that* albo *which*."),
    ord("the film|that|we|watched|was|very funny", ".", "Film, który obejrzeliśmy, był bardzo zabawny.", "Opis stoi zaraz po słowie *film*."),
    fix("I have a friend which speaks four languages.", "I have a friend who speaks four languages.", "*Friend* to osoba, więc *who*.", ["I have a friend that speaks four languages."]),
    tr("We stayed in a hotel. It had a swimming pool.", "We stayed in a hotel ____ a swimming pool.", "HAD", ["which had", "that had"], "*It* zamieniamy na *which* albo *that* i łączymy zdania.")
  ]);

  T('pron-recip', ['*Each other* = sobie nawzajem.'], [
    mc("My sister and I often lend ____ clothes.", "each other", "ourselves", "themselves", "Ona pożycza mnie, a ja jej: *each other*."),
    gap("The two boys looked at ____ other and laughed.", "each", "*Each other* piszemy jako dwa słowa."),
    gap("People in small villages usually know one ____.", "another", "*One another* = nawzajem, często o większej grupie."),
    ord("we|have known|each other|~for years", ".", "Znamy się od lat.", "*Know each other* = znać się nawzajem."),
    fix("Tom and Ewa love themselves and want to get married.", "Tom and Ewa love each other and want to get married.", "*Themselves* = każde kocha samo siebie. Nawzajem to *each other*.", ["Tom and Ewa love one another and want to get married."]),
    tr("Ania texts Kuba every day and Kuba texts Ania every day.", "Ania and Kuba text ____ every day.", "OTHER", ["each other"], "Czynność w obie strony: *each other*."),
    mc("The twins are wearing ____ jumpers by mistake.", "each other's", "each others", "themselves", "Swetry drugiej osoby: *each other* + *'s*.")
  ]);

  T('pron-indef', ['W zwykłym pytaniu używamy *any*.', '*Books* można policzyć, więc *many*.'], [
    mc("There isn't ____ juice left.", "any", "some", "many", "Przeczenie i rzeczownik niepoliczalny: *any*."),
    gap("How ____ sugar do you put in your tea?", "much", "*Sugar* jest niepoliczalny, więc *how much*."),
    gap("I'm hungry. Is there ____ to eat? (coś)", ["anything", "something"], "W pytaniu zwykle *anything*. *Something* też jest poprawne."),
    mc("We've got ____ minutes before the train leaves.", "a few", "a little", "much", "*Minutes* można policzyć, więc *a few* = kilka."),
    ord("there|is|nobody|at home", ".", "W domu nie ma nikogo.", "*Nobody* już przeczy, więc *is* zostaje bez *not*.", ["At home there is nobody."]),
    fix("I don't know nothing about it.", "I don't know anything about it.", "W zdaniu może być tylko jedno przeczenie: *don't … anything*.", ["I know nothing about it."]),
    gap("Would you like ____ more tea?", ["some", "any"], "Gdy coś proponujemy, zwykle używamy *some*, choć to pytanie.")
  ]);

  T('pron-imp', ['*You* znaczy tu „człowiek, każdy”.'], [
    mc("____ can buy stamps at the post office.", "You", "It", "Your", "Znaczki można kupić (każdy może), więc *you*."),
    gap("____ should always wear a seat belt. (każdy, człowiek)", ["You", "One", "Everyone", "Everybody", "People", "We"], "Ogólna zasada: potocznie *you*, oficjalnie *one*."),
    ord("you|can't|park|your car|here", ".", "Nie wolno tu parkować samochodu.", "*You can't* = nie wolno (nikomu)."),
    mc("In this country ____ drive on the left.", "you", "one", "it", "*Drive* jest bez *-s*, więc *you*. Przy *one* byłoby *drives*."),
    fix("You is never too old to learn.", "You are never too old to learn.", "*You* zawsze łączy się z *are*, także w znaczeniu ogólnym.", ["One is never too old to learn."]),
    tr("It isn't possible to see the sea from here.", "____ see the sea from here.", "YOU", ["You can't", "You aren't able to"], "*It isn't possible to…* = *You can't…* (nie da się).")
  ]);

  T('pron-one', ['*Shoes* to liczba mnoga, więc *ones*.'], [
    mc("Which cake would you like? – The chocolate ____, please.", "one", "ones", "it", "Jedno ciasto: *the chocolate one*."),
    gap("My old glasses were broken, so I bought new ____.", "ones", "*Glasses* to liczba mnoga, więc *new ones*."),
    gap("I don't have a pen. Can you lend me ____? (jeden)", "one", "*One* zastępuje *a pen*."),
    mc("These biscuits are nice, but the ____ my grandma makes are better.", "ones", "one", "them", "*Biscuits* i *are* to liczba mnoga: *the ones*."),
    ord("which|ones|do|you|like|best", "?", "Które podobają Ci się najbardziej?", "*Which ones* = które (z kilku rzeczy)."),
    fix("This T-shirt is too small. Have you got a bigger?", "This T-shirt is too small. Have you got a bigger one?", "Przymiotnik nie może zostać sam, dodajemy *one*.", ["This T-shirt is too small. Have you got a bigger T-shirt?"])
  ]);

  // ═══ LICZEBNIK ═══
  T('num-card', ['Uwaga na pisownię: *five*, ale *fifteen*.', '1000 = *a thousand* albo *one thousand*.'], [
    mc("40 = ____", "forty", "fourty", "fourteen", "*Four*, ale *forty* – bez *u*. 14 to *fourteen*."),
    gap("12 + 8 = ____ (słownie)", "twenty", "12 + 8 = 20, czyli *twenty*."),
    gap("365 = three hundred and ____ (słownie)", "sixty-five", "Dziesiątki i jedności łączymy kreską: *sixty-five*."),
    ord("my grandmother|is|eighty-one|years old", ".", "Moja babcia ma osiemdziesiąt jeden lat.", "O wieku mówimy z *be*, a nie z *have*."),
    fix("There are two hundreds students in my school.", "There are two hundred students in my school.", "Po dokładnej liczbie *hundred* nie ma *-s*."),
    mc("____ of people came to the concert.", "Thousands", "Thousand", "Two thousand", "Tysiące (bez dokładnej liczby) = *thousands of*.")
  ]);

  T('num-ord', ['Trzeci to *third*, a nie *threeth*.', 'Uwaga na pisownię: *five → fifth*.'], [
    mc("Today is the ____ of May.", "twelfth", "twelveth", "twelve", "*Twelve → twelfth*: *-ve* zmienia się w *-f*."),
    gap("My birthday is on the ____ of June. (22.)", ["twenty-second", "22nd"], "Końcówkę zmienia tylko ostatnia cyfra: *twenty-second*."),
    gap("This is the ____ time I've told you! (9.)", ["ninth", "9th"], "*Nine → ninth* – bez *e*."),
    mc("“Elizabeth II” is read “Elizabeth the ____”.", "Second", "Two", "Twice", "Imiona władców czytamy z liczebnikiem porządkowym."),
    ord("her|first day|at school|was|great", ".", "Jej pierwszy dzień w szkole był świetny.", "*First* stoi przed rzeczownikiem *day*."),
    fix("I live on the two floor.", "I live on the second floor.", "Które piętro? Liczebnik porządkowy: *second*.", ["I live on the 2nd floor."])
  ]);

  T('num-frac', [['Trzy ćwiartki, więc liczba mnoga: *three quarters*.', 'fourths']], [
    mc("⅔ = ____", "two thirds", "two third", "second thirds", "Licznik 2 jest większy od 1, więc *thirds* z *-s*."),
    gap("½ = a ____", "half", "Połowa to *a half*, a nie *a second*."),
    gap("⅖ = two ____", "fifths", "Mianownik to liczebnik porządkowy w liczbie mnogiej: *fifths*."),
    mc("2¼ = two and a ____", "quarter", "quarters", "four", "Jedna ćwiartka: *a quarter*, bez *-s*."),
    ord("two thirds|of|the work|is|finished", ".", "Dwie trzecie pracy jest skończone.", "Ułamek + *of* + rzeczownik."),
    fix("Three quarter of the students passed the exam.", "Three quarters of the students passed the exam.", "Trzy ćwiartki, więc *quarters* z *-s*."),
    tr("Fifty per cent of my friends have a pet.", "____ my friends have a pet.", "HALF", ["Half of", "Half"], "50% = połowa: *half of my friends*.")
  ]);

  T('num-dec', ['Cyfry po kropce czytamy pojedynczo: *two point five*.'], [
    mc("3.14 = ____", "three point one four", "three point fourteen", "three comma one four", "Kropka to *point*, a cyfry po niej czytamy osobno."),
    gap("0.7 = nought ____ seven", "point", "Kropkę dziesiętną czytamy *point*."),
    gap("6.25 = six point two ____", "five", "Po kropce czytamy każdą cyfrę: *two five*."),
    mc("Jak zapisać po angielsku „1,5 km”?", "1.5 km", "1,5 km", "1-5 km", "Po angielsku ułamek dziesiętny ma kropkę. Przecinek oddziela tysiące: 1,500."),
    ord("the child's temperature|is|thirty-eight|point|six", ".", "Temperatura dziecka to 38,6.", "38.6 = *thirty-eight point six*."),
    fix("The answer is one point twenty-five.", "The answer is one point two five.", "Po *point* czytamy cyfry pojedynczo: *two five*."),
    gap("10.08 = ten point ____ eight (0)", ["oh", "nought", "zero", "o"], "Zero po kropce czytamy *oh* albo *nought*.")
  ]);

  // ═══ PRZYIMEK ═══
  T('prep-place', ['Na powierzchni stołu: *on*.', 'Ruch do miejsca: *go to school*.'], [
    mc("I'll meet you ____ the bus stop.", "at", "in", "to", "Punkt, w którym na kogoś czekamy: *at the bus stop*."),
    gap("There's a big spider ____ the wall! (na)", "on", "Na powierzchni ściany: *on the wall*."),
    gap("My grandparents live ____ a small village. (w)", "in", "W środku miejsca (wieś, miasto, kraj): *in*."),
    mc("The bank is ____ the post office and the café.", "between", "among", "next", "Między dwoma miejscami: *between … and …*"),
    ord("the cat|is|sleeping|under|the bed", ".", "Kot śpi pod łóżkiem.", "*Under* + miejsce stoi na końcu zdania."),
    fix("We arrived to London at noon.", "We arrived in London at noon.", "*Arrive in* + miasto lub kraj, *arrive at* + budynek. Nigdy *arrive to*.", ["We got to London at noon.", "We came to London at noon."]),
    gap("She walked out ____ the room without a word.", "of", "Ruch na zewnątrz: *out of*.")
  ]);

  T('prep-time', ['Dokładna godzina: *at*.', 'Miesiąc: *in*.'], [
    mc("We don't go to school ____ Sundays.", "on", "in", "at", "Dni tygodnia: *on*."),
    gap("What do you usually do ____ the evening?", ["in", "during"], "Pora dnia: *in the evening*."),
    gap("The shop is closed ____ night. (w nocy)", "at", "Wyjątek: *at night*, choć mówimy *in the morning*."),
    mc("I haven't eaten anything ____ breakfast.", "since", "for", "from", "Od konkretnej chwili do teraz: *since*."),
    ord("my sister|was|born|in|2015", ".", "Moja siostra urodziła się w 2015 roku.", "Przed samym rokiem: *in*."),
    fix("The concert is in Friday evening.", "The concert is on Friday evening.", "Gdy jest nazwa dnia, zawsze *on*: *on Friday evening*.")
  ]);

  T('prep-manner', ['Środek transportu: *by* + pojazd bez przedimka.', 'Narzędzie: *with a knife*.'], [
    mc("It's not far. We can go ____ foot.", "on", "by", "with", "Pieszo to *on foot*, inaczej niż *by bus*."),
    gap("She opened the tin ____ a knife.", ["with", "using"], "Narzędzie w ręku: *with*."),
    gap("You can pay ____ card or in cash.", ["by", "with"], "Sposób zapłaty: *by card*, ale *in cash*."),
    mc("This poem was written ____ a ten-year-old girl.", "by", "with", "from", "Autorka wiersza po stronie biernej: *by*."),
    ord("he|goes|to work|by|bike", ".", "On jeździ do pracy rowerem.", "*By bike* – bez przedimka, na końcu zdania."),
    fix("They travelled to Rome with train.", "They travelled to Rome by train.", "Środek transportu: *by train*.", ["They travelled to Rome on a train.", "They travelled to Rome on the train."])
  ]);

  T('prep-verbs', ['Być dobrym w czymś: *good at*.', 'Bać się czegoś: *afraid of*.'], [
    mc("I'm waiting ____ my brother.", "for", "at", "to", "Czekać na kogoś: *wait for*."),
    gap("We often listen ____ podcasts in the car.", "to", "Słuchać czegoś: *listen to*."),
    gap("It depends ____ the weather.", ["on", "upon"], "Zależeć od czegoś: *depend on*."),
    mc("Our town is famous ____ its old market square.", "for", "of", "with", "Być znanym z czegoś: *famous for*."),
    ord("what|are|you|thinking|about", "?", "O czym myślisz?", "W pytaniu przyimek zostaje na końcu: *think about*."),
    fix("She is interested of history.", "She is interested in history.", "Interesować się czymś: *be interested in*."),
    gap("Are you proud ____ your results?", "of", "Być dumnym z czegoś: *proud of*.")
  ]);

  // ═══ SPÓJNIK ═══
  T('conj', ['Skutek: byłam zmęczona, więc poszłam spać – *so*.', 'Powód: bo wygrała – *because*.'], [
    mc("Do you want tea ____ coffee?", "or", "but", "so", "Wybór: *or* = czy, albo."),
    gap("We'll go to the beach ____ the weather is good. (jeśli)", ["if", "as long as"], "Warunek: *if* = jeśli."),
    gap("I like swimming, ____ I don't like running. (ale)", ["but", "although", "though"], "Przeciwieństwo: *but* = ale."),
    mc("Wash your hands ____ you eat.", "before", "so", "or", "Najpierw mycie rąk, potem jedzenie: *before* = zanim."),
    ord("we|stayed in|because|it|was|raining", ".", "Zostaliśmy w domu, bo padało.", "Po *because* stoi pełne zdanie z podmiotem.", ["Because it was raining, we stayed in."]),
    fix("Although it was cold, but we went swimming.", "Although it was cold, we went swimming.", "Po angielsku jeden spójnik wystarczy: albo *although*, albo *but*.", ["It was cold, but we went swimming."]),
    gap("Please be quiet ____ I'm on the phone. (kiedy)", ["while", "when", "as"], "Dwie rzeczy w tym samym czasie: *while*.")
  ]);

  // ═══ SKŁADNIA ═══
  T('sentences', ['Przy *he* przeczenie w Present Simple to *doesn\'t* + czasownik bez *-s*.'], [
    mc("Pytanie do zdania „She can swim.” to: ____", "Can she swim?", "Does she can swim?", "She can swims?", "*Can* samo tworzy pytanie – wystarczy zamienić kolejność."),
    gap("They ____ (not / be) at home yesterday.", "weren't", "*Be* samo tworzy przeczenie, bez *did*: *weren't*."),
    gap("____ it usually rain here in autumn?", ["Does", "Did"], "*Usually* = zwyczaj, a *it* wymaga *does*."),
    mc("Zaprzeczenie zdania „We went out.” to: ____", "We didn't go out.", "We didn't went out.", "We don't went out.", "Po *didn't* czasownik wraca do formy podstawowej: *go*."),
    ord("my friends|don't|live|near|the school", ".", "Moi znajomi nie mieszkają blisko szkoły.", "Osoba + *don't* + czasownik + reszta."),
    fix("Where you are from?", "Where are you from?", "W pytaniu *are* stoi przed *you*."),
    gap("Tom has finished, but Ola ____. (nie skończyła)", ["hasn't", "hasn't finished"], "*Has finished* tworzy przeczenie przez *hasn't*.")
  ]);

  T('excl', ['Dalej stoi *a* + rzeczownik, więc *What*.', 'Po luce jest sam przymiotnik, więc *How*.'], [
    mc("____ fast he runs!", "How", "What", "Which", "Przed samym przysłówkiem stoi *How*."),
    gap("____ an amazing view!", ["What", "Such"], "Przed *an* + rzeczownikiem stoi *What*."),
    mc("____ lovely flowers!", "What", "How", "What a", "*Flowers* to liczba mnoga, więc *What* bez *a*."),
    ord("what|a|clever|girl|she|is", "!", "Jaka to mądra dziewczyna!", "Po okrzyku szyk zostaje zwykły: *she is*, a nie *is she*."),
    fix("What lovely you look today!", "How lovely you look today!", "*Lovely* stoi tu samo, bez rzeczownika, więc *How*."),
    tr("The garden is very beautiful!", "____ the garden is!", "HOW", ["How beautiful"], "*How* + przymiotnik, a potem zwykły szyk."),
    tr("It was a terrible day!", "____ day it was!", "WHAT", ["What a terrible"], "*What* + *a* + przymiotnik + rzeczownik.")
  ]);

  T('it-subj', ['O pogodzie zawsze mówimy z *it*.'], [
    mc("____ is five o'clock.", "It", "There", "He", "O godzinie mówimy z *it*. Po polsku tego słowa nie widać."),
    gap("____ was raining when we got up.", "It", "Pogoda w przeszłości też ma podmiot *it*."),
    mc("How far ____ to the station?", "is it", "is there", "it is", "O odległości mówimy z *it*, a w pytaniu *is* stoi z przodu."),
    ord("it|takes|an hour|to get|there", ".", "Dotarcie tam zajmuje godzinę.", "*It takes* + czas + *to* + czasownik."),
    fix("Is very hot today.", "It is very hot today.", "Zdanie po angielsku musi mieć podmiot, tutaj *it*."),
    gap("____ is important to sleep well.", "It", "Opinia: *It is* + przymiotnik + *to*…")
  ]);

  T('there-subj', ['*Three books* to liczba mnoga, więc *There are*.', 'Mówimy, że coś gdzieś jest: *There is*.'], [
    mc("____ any milk in the fridge?", "Is there", "Are there", "Is it", "*Milk* jest niepoliczalne, więc *is there*."),
    gap("There ____ a castle here 500 years ago.", ["was", "used to be"], "Przeszłość i jedna rzecz: *there was*."),
    gap("How many students ____ there in your class?", ["are", "were"], "Liczba mnoga, więc *are there*."),
    mc("There ____ two bathrooms and a kitchen in our flat.", "are", "is", "have", "Najbliżej stoi *two bathrooms*, więc *there are*."),
    ord("there|aren't|any|shops|near|my house", ".", "W pobliżu mojego domu nie ma żadnych sklepów.", "Przeczenie w liczbie mnogiej: *there aren't any*.", ["Near my house there aren't any shops."]),
    fix("It is a big park near my school.", "There is a big park near my school.", "Mówimy, że coś gdzieś jest, więc *There is*, a nie *It is*.")
  ]);

  T('two-obj', ['Komu? + co? bez przyimka: *gave me a book*.'], [
    mc("Can you lend ____ your bike?", "me", "to me", "for me", "Gdy osoba stoi przed rzeczą, nie ma przyimka."),
    gap("I bought a present ____ my best friend.", "for", "*Buy* + rzecz + *for* + osoba."),
    gap("She sent a postcard ____ her grandparents.", "to", "*Send* + rzecz + *to* + osoba."),
    ord("he|showed|us|his|new phone", ".", "Pokazał nam swój nowy telefon.", "Najpierw komu (*us*), potem co (*his new phone*)."),
    fix("My aunt gave to me a watch.", "My aunt gave me a watch.", "Osoba przed rzeczą – bez *to*.", ["My aunt gave a watch to me."]),
    mc("Our teacher explained ____.", "the rule to us", "us the rule", "to us rule", "*Explain* zawsze łączy się z *to*: *explain something to somebody*."),
    tr("Dad read a story to us.", "Dad read ____.", "US", ["us a story"], "Osobę przenosimy przed rzecz i usuwamy *to*.")
  ]);

  T('passive', ['Dom nie budował się sam: *was* + III forma *built*.', 'Po angielsku się mówi: *is* + III forma *spoken*.'], [
    mc("The Mona Lisa ____ by Leonardo da Vinci.", "was painted", "painted", "is painting", "Obraz został namalowany, więc *was* + III forma."),
    gap("Football ____ (play) all over the world.", "is played", "Tak jest zwykle, więc Present Simple: *is* + III forma."),
    gap("The thieves were ____ (catch) yesterday.", "caught", "III forma: *catch – caught – caught*."),
    ord("when|was|this castle|built", "?", "Kiedy zbudowano ten zamek?", "W pytaniu *was* stoi przed podmiotem."),
    fix("The cake was maked by my grandma.", "The cake was made by my grandma.", "*Make* jest nieregularny: *make – made – made*."),
    tr("Someone stole my bike last night.", "My bike ____ last night.", "WAS", ["was stolen"], "Nie wiemy, kto to zrobił, więc strona bierna: *was stolen*."),
    M(tr("They will announce the results tomorrow.", "The results ____ tomorrow.", "BE", ["will be announced", "are going to be announced", "are to be announced"], "Przyszłość w stronie biernej: *will be* + III forma."))
  ]);

  T('passive-adv', ['Dzieje się właśnie teraz: *is being* + III forma.'], [
    mc("He is believed ____ the country last week.", "to have left", "to leave", "leaving", "Wyjazd był wcześniej niż *is believed*, więc *to have* + III forma."),
    gap("She was made ____ (apologise) to the whole class.", ["to apologise", "to apologize"], "W stronie biernej po *made* pojawia się *to*."),
    ord("the road|is|being|repaired|~at the moment", ".", "Droga jest właśnie naprawiana.", "*Is being* + III forma = czynność trwa teraz."),
    fix("The report must be finish by Friday.", "The report must be finished by Friday.", "Po *must be* w stronie biernej stoi III forma."),
    tr("People say that he is a millionaire.", "He ____ a millionaire.", "SAID", ["is said to be"], "*People say that he is…* = *He is said to be…*"),
    tr("They made us wait outside.", "We ____ outside.", "MADE", ["were made to wait"], "Czynnie *make us wait*, ale biernie *be made to wait*."),
    tr("Experts think that the painting was stolen in 1990.", "The painting is thought ____ stolen in 1990.", "HAVE", ["to have been"], "Kradzież była w przeszłości, więc *to have been* + III forma.")
  ]);

  T('tags', ['Zdanie jest twierdzące (*is*), więc końcówka jest przecząca: *isn\'t she?*'], [
    mc("You don't eat meat, ____?", "do you", "don't you", "are you", "Zdanie jest przeczące, więc końcówka twierdząca: *do you?*"),
    X(gap("Tom can drive, ____ he?", "can't", "Powtarzamy *can* i dodajemy przeczenie.")),
    X(gap("They went home early, ____ they?", "didn't", "*Went* to Past Simple, więc pomaga *did*: *didn't they?*")),
    mc("I love chocolate. – So ____ I.", "do", "am", "have", "*Love* to Present Simple, więc *So do I* = ja też."),
    ord("you've|never|been|to Paris|have|you", "?", "Nigdy nie byliście w Paryżu, prawda?", "*Never* przeczy, więc końcówka jest twierdząca: *have you?*"),
    fix("She has finished, isn't she?", "She has finished, hasn't she?", "W końcówce powtarzamy *has*, a nie *is*."),
    tr("I haven't seen the film and my brother hasn't seen it either.", "I haven't seen the film and ____ my brother.", "NEITHER", ["neither has"], "Ja też nie: *neither* + *has* + osoba.")
  ]);

  T('indirect-q', ['Po *Do you know where…* szyk jest zwykły: *he is*.'], [
    mc("Could you tell me where the nearest bank ____?", "is", "it is", "does", "*Is* stoi na końcu, bo to już nie jest zwykłe pytanie."),
    gap("I wonder ____ she will come. (czy)", ["if", "whether"], "Polskie „czy” w środku zdania to *if* albo *whether*."),
    mc("I'd like to know when ____.", "the train leaves", "does the train leave", "leaves the train", "W pytaniu pośrednim nie ma *does*, a podmiot stoi z przodu."),
    ord("do|you|know|what time|the film|starts", "?", "Czy wiesz, o której zaczyna się film?", "Po *what time*: *the film starts*, bez *does*."),
    fix("Can you tell me where does he live?", "Can you tell me where he lives?", "Bez *does*, więc *-s* wraca do czasownika: *he lives*."),
    tr("How much does this jacket cost?", "Could you tell me how much this ____?", "COSTS", ["jacket costs"], "Szyk zdania twierdzącego: *this jacket costs*."),
    tr("Is there a chemist's near here?", "Do you know ____ a chemist's near here?", "IF", ["if there is"], "Pytanie bez słowa pytającego łączymy przez *if*.")
  ]);

  T('reported', ['Cofamy czas o krok: *am → was*.'], [
    mc("“I can't swim.” → She said she ____ swim.", "couldn't", "didn't can", "not could", "*Can't* zmienia się w *couldn't*."),
    gap("“I will help you.” → He promised he ____ help me.", "would", "*Will* zmienia się w *would*."),
    gap("“Don't touch it!” → The guard told us ____ touch it.", "not to", "Zakaz: *told somebody not to* + czasownik."),
    ord("she|asked|me|where|I|lived", ".", "Zapytała mnie, gdzie mieszkam.", "W pytaniu zależnym szyk jest zwykły: *I lived*, bez *did*."),
    fix("He said me that he was busy.", "He told me that he was busy.", "*Tell* + osoba, a *say* bez osoby (albo *say to me*).", ["He said that he was busy.", "He said to me that he was busy."]),
    tr("“I bought a new phone,” said Adam.", "Adam said that he ____ a new phone.", "HAD", ["had bought"], "Past Simple cofa się do Past Perfect: *had bought*."),
    tr("“Do you like jazz?” Kate asked me.", "Kate asked me ____ jazz.", "IF", ["if I liked", "if I like"], "Pytanie bez słowa pytającego: *asked if*, dalej zwykły szyk.")
  ]);

  T('coord', ['Skutek głodu to kanapka, więc *so*. *Because* podaje powód.'], [
    mc("It was sunny, ____ it was very cold.", "but", "so", "or", "Słońce i zimno to kontrast: *but*."),
    gap("Hurry up, ____ we'll miss the bus! (bo inaczej)", ["or", "otherwise", "or else"], "Ostrzeżenie: *or* = bo inaczej."),
    gap("He opened the door ____ walked in. (i)", ["and", "and then"], "Dwie czynności po kolei łączy *and*."),
    mc("You can stay here ____ come with us.", "or", "so", "because", "Są dwie możliwości, więc *or*."),
    ord("we|called|her|but|she|didn't answer", ".", "Zadzwoniliśmy do niej, ale nie odebrała.", "*But* łączy dwa pełne zdania."),
    fix("It was late, because we went home.", "It was late, so we went home.", "Powrót do domu to skutek, więc *so*.", ["We went home because it was late.", "Because it was late, we went home.", "It was late, and we went home."])
  ]);

  T('subj-cl', ['*What he said* odpowiada na pytanie „co?” i jest podmiotem zdania.'], [
    mc("____ she told me was a secret.", "What", "That", "Which", "To, co mi powiedziała = *What she told me*."),
    gap("____ he will win is not certain. (czy)", "Whether", "Na początku zdania „czy” to *whether*, a nie *if*."),
    gap("It's strange ____ nobody called. (że)", "that", "*It's strange that…* – prawdziwym podmiotem jest całe zdanie z *that*."),
    ord("what|you|need|is|a good rest", ".", "To, czego potrzebujesz, to porządny odpoczynek.", "Podmiotem jest *What you need*, dlatego dalej stoi *is*.", ["A good rest is what you need."]),
    fix("What you did it was very brave.", "What you did was very brave.", "Podmiot już jest (*What you did*), więc *it* jest zbędne."),
    tr("The thing that I like most is her smile.", "____ is her smile.", "WHAT", ["What I like most", "What I like the most"], "*The thing that* = *what*."),
    tr("Nobody knows her address.", "Where ____ is a mystery.", "LIVES", ["she lives"], "Zwykły szyk po *where*: *she lives*, bez *does*.")
  ]);

  T('pred-cl', ['Po *The truth is* dopowiadamy treść po *that* = że.'], [
    mc("The question is ____ we can afford it.", "whether", "what", "which", "Pytanie brzmi, czy nas stać: *whether* = czy."),
    gap("This is ____ I want for my birthday. (to, co)", "what", "To, co = *what*."),
    mc("That's ____ I met my husband. We both missed the same train.", "how", "what", "which", "Tak właśnie się poznaliśmy: *That's how…*"),
    ord("the problem|is|that|we|have|no time", ".", "Problem w tym, że nie mamy czasu.", "Po *is* stoi *that* i pełne zdanie."),
    fix("The reason is what I was ill.", "The reason is that I was ill.", "Powód jest taki, że…: *that*.", ["The reason is I was ill."]),
    tr("I lost my phone. That's my problem.", "My problem is ____ my phone.", "LOST", ["that I lost", "I lost", "that I have lost", "I have lost"], "Po *is* dopowiadamy całe zdanie z *that*."),
    tr("He was born in this house.", "This house is ____ born.", "WHERE", ["where he was"], "Miejsce, w którym: *where* + zwykły szyk.")
  ]);

  T('obj-cl', ['Co powiedziała? Że jest zajęta: *that*. To słowo można pominąć.'], [
    mc("I don't know ____ he's coming or not.", "whether", "that", "what", "*Whether … or not* = czy … czy nie."),
    gap("Do you remember ____ we parked the car? (gdzie)", "where", "Pytanie w środku zdania: *where* + zwykły szyk."),
    mc("She explained ____ the machine worked.", "how", "what", "who", "Wyjaśniła, jak działa: *how*."),
    ord("I|hope|that|you|will|enjoy|the trip", ".", "Mam nadzieję, że wycieczka Ci się spodoba.", "*I hope that* + pełne zdanie."),
    fix("I think what you are right.", "I think that you are right.", "Myślę, że…: *that*, a nie *what*.", ["I think you are right."]),
    tr("“It's a mistake,” he admitted.", "He admitted ____ a mistake.", "THAT", ["that it was", "that it is"], "Przytaczamy słowa: *that it was*."),
    tr("I'm sure of his innocence.", "I'm sure that ____ innocent.", "IS", ["he is"], "Rzeczownik zamieniamy na zdanie: *he is innocent*.")
  ]);

  T('rel', ['Dom to rzecz, więc *which*.'], [
    mc("The woman ____ lives next door is a vet.", "who", "which", "whose", "*Woman* to osoba, więc *who*."),
    gap("Do you know anyone ____ dad is a pilot?", "whose", "Czyj tata? *Whose dad*."),
    ord("this|is|the town|where|we|were|born", ".", "To miasto, w którym się urodziliśmy.", "*Where* + zwykły szyk: *we were*."),
    fix("The boy who he won the race is my brother.", "The boy who won the race is my brother.", "*Who* jest już podmiotem, więc *he* jest zbędne.", ["The boy that won the race is my brother."]),
    gap("This is the photo ____ I took in Rome. (które)", ["which", "that"], "O rzeczach: *which* albo *that*."),
    tr("Here's the key. It opens the garage.", "Here's the key ____ the garage.", "OPENS", ["which opens", "that opens"], "*It* zamieniamy na *which* albo *that*."),
    M(mc("My uncle, ____ lives in York, is coming to visit.", "who", "that", "which", "Opis w przecinkach nie może mieć *that*."))
  ]);

  T('purpose', ['Po co? *To* + czasownik.'], [
    mc("She's saving money ____ a new bike.", "to buy", "for buy", "buying", "Cel: *to* + czasownik w formie podstawowej."),
    gap("He ran fast ____ catch the bus. (żeby)", ["to", "in order to", "so as to", "so he could", "so that he could"], "Po co biegł? *To catch*."),
    gap("I wrote it down so ____ I wouldn't forget it.", "that", "*So that* + pełne zdanie = żeby."),
    ord("we|went|to the shop|to buy|some fruit", ".", "Poszliśmy do sklepu, żeby kupić owoce.", "Cel stoi na końcu: *to buy*."),
    fix("I'm learning English for travel abroad.", "I'm learning English to travel abroad.", "Przed czasownikiem cel wyraża *to*, a nie *for*.", ["I'm learning English in order to travel abroad.", "I'm learning English for travelling abroad."]),
    tr("I turned off the music because I wanted to sleep.", "I turned off the music ____ sleep.", "TO", ["to", "in order to", "so as to"], "*Because I wanted to* = *to*."),
    M(mc("She spoke quietly so that nobody ____ hear her.", "could", "can", "must", "*Spoke* to przeszłość, więc po *so that* stoi *could*."))
  ]);

  T('time-cl', ['Po *when* o przyszłości używamy Present Simple: *when I get*.'], [
    mc("Brush your teeth ____ you go to bed.", "before", "until", "while", "Najpierw zęby, potem spanie: *before* = zanim."),
    gap("Wait here ____ I come back. (dopóki nie)", ["until", "till"], "*Until* = dopóki nie, aż do chwili."),
    gap("As soon as she ____ (arrive), we'll start.", ["arrives", "has arrived"], "Po *as soon as* o przyszłości nie ma *will*."),
    mc("____ I was doing my homework, my sister was playing.", "While", "During", "Until", "*While* + zdanie. *During* łączy się z rzeczownikiem."),
    ord("she|lived|in a village|when|she|was|little", ".", "Mieszkała na wsi, gdy była mała.", "*When* + pełne zdanie.", ["When she was little, she lived in a village."]),
    fix("I'll call you when I will finish.", "I'll call you when I finish.", "Po *when* nie używamy *will*.", ["I'll call you when I have finished."])
  ]);

  T('place-cl', ['*Where* = tam, gdzie.'], [
    mc("Put the book back ____ you found it.", "where", "when", "which", "Tam, gdzie leżała: *where*."),
    gap("I know a place ____ we can swim. (gdzie)", ["where", "in which"], "Miejsce, w którym można coś robić: *where*."),
    gap("Is this the house ____ Chopin was born?", ["where", "in which"], "Dom, w którym się urodził: *where*."),
    mc("You can sit ____ you like. (gdziekolwiek)", "wherever", "whenever", "whatever", "*Wherever* = gdziekolwiek, *whenever* = kiedykolwiek."),
    ord("this|is|where|my grandparents|live", ".", "Tutaj mieszkają moi dziadkowie.", "Po *where* szyk jest zwykły: *my grandparents live*."),
    fix("The school which I study is very big.", "The school where I study is very big.", "Szkoła, w której się uczę: *where* albo *in which*.", ["The school in which I study is very big.", "The school at which I study is very big.", "The school which I study at is very big.", "The school that I study at is very big.", "The school I study at is very big."])
  ]);

  T('cause-cl', ['Powód zostania w domu: *because*. *So* podaje skutek.'], [
    mc("I can't come ____ I'm ill.", "because", "because of", "so", "Dalej jest zdanie, więc *because* bez *of*."),
    gap("The match was cancelled because ____ the rain.", "of", "Przed rzeczownikiem: *because of the rain*."),
    mc("____ it was my birthday, Mum made a cake.", "As", "So", "But", "*As* na początku zdania = ponieważ."),
    ord("we|were|late|because|the bus|broke down", ".", "Spóźniliśmy się, bo zepsuł się autobus.", "Po *because* stoi pełne zdanie.", ["Because the bus broke down, we were late."]),
    fix("He was tired, because he went to bed early.", "He was tired, so he went to bed early.", "Wczesne pójście spać to skutek zmęczenia, więc *so*.", ["He was tired because he went to bed late.", "He went to bed early because he was tired.", "Because he was tired, he went to bed early."]),
    tr("It was raining, so we stayed at home.", "We stayed at home ____ raining.", "BECAUSE", ["because it was"], "Odwracamy zdanie: najpierw skutek, potem powód."),
    gap("____ are you smiling? – Because I've got good news!", "Why", "Odpowiedź z *because* podaje powód, więc pytamy *why*.")
  ]);

  T('compare-cl', ['Równość: *as tall as*.'], [
    mc("This exercise is ____ difficult than the last one.", "more", "as", "most", "*Than* łączy się ze stopniem wyższym: *more difficult*."),
    gap("My new flat isn't as big ____ my old one.", "as", "*As* + przymiotnik + *as*, także w przeczeniu."),
    gap("She speaks English better ____ I do.", "than", "Po stopniu wyższym (*better*) stoi *than*."),
    ord("he|doesn't|earn|as much|as|his wife", ".", "On nie zarabia tyle co jego żona.", "*As much as* = tyle co."),
    fix("Your car is more fast than mine.", "Your car is faster than mine.", "Krótki przymiotnik ma końcówkę *-er*: *faster*."),
    tr("Tom is taller than Adam.", "Adam isn't ____ Tom.", "TALL", ["as tall as", "so tall as"], "Adam nie jest tak wysoki jak Tom."),
    tr("The red dress is cheaper than the blue one.", "The blue dress is ____ the red one.", "EXPENSIVE", ["more expensive than"], "Odwracamy porównanie, więc przymiotnik jest przeciwny.")
  ]);

  T('concession-cl', ['Zimno, a mimo to pływaliśmy: *Although*.'], [
    mc("____ the heavy traffic, we arrived on time.", "Despite", "Although", "Because", "Dalej jest rzeczownik, więc *despite*. *Although* wymaga zdania."),
    gap("In spite ____ the noise, she fell asleep.", "of", "*In spite of* ma *of*, a *despite* nie ma."),
    gap("Even ____ he's rich, he isn't happy. (chociaż)", ["though", "if"], "*Even though* = chociaż, mimo że."),
    ord("they|won|the match|although|it|was|difficult", ".", "Wygrali mecz, chociaż było trudno.", "Po *although* stoi pełne zdanie.", ["Although it was difficult, they won the match."]),
    fix("Despite he was tired, he kept working.", "Despite being tired, he kept working.", "Po *despite* stoi rzeczownik albo *-ing*, a nie zdanie.", ["Although he was tired, he kept working.", "Though he was tired, he kept working.", "Even though he was tired, he kept working.", "Despite the fact that he was tired, he kept working."]),
    tr("Although it was raining, we went for a walk.", "____ the rain, we went for a walk.", "SPITE", ["In spite of"], "Przed rzeczownikiem *the rain* zamiast *although*."),
    tr("Although she felt ill, she went to school.", "Despite ____, she went to school.", "FEELING", ["feeling ill"], "Po *despite* czasownik ma końcówkę *-ing*.")
  ]);

  T('result-cl', ['Wyszliśmy, bo było późno. Skutek wprowadza *so*.'], [
    mc("I forgot my umbrella, ____ I got wet.", "so", "because", "but", "Zmoknięcie to skutek: *so* = więc."),
    gap("It was very hot, ____ we opened all the windows. (więc)", ["so", "and so"], "Skutek upału: *so*."),
    mc("He studied hard. ____, he passed all his exams.", "As a result", "However", "Although", "*As a result* = w rezultacie. *However* = jednak."),
    ord("the bus|didn't come|so|we|walked|home", ".", "Autobus nie przyjechał, więc poszliśmy do domu pieszo.", "Najpierw przyczyna, potem *so* i skutek."),
    fix("She was ill because she stayed in bed.", "She was ill, so she stayed in bed.", "Leżenie w łóżku to skutek choroby, więc *so*.", ["She stayed in bed because she was ill.", "Because she was ill, she stayed in bed."]),
    tr("We went home because it was late.", "It was ____ went home.", "SO", ["late so we", "so late that we"], "Najpierw przyczyna, potem skutek po *so*.")
  ]);

  T('manner-cl', [['Tak, jak pokazano: *as*. W mowie często także *like* albo *the way*.', 'like', 'the way', 'how', 'just as', 'exactly as']], [
    mc("She looks ____ she hasn't slept all night.", "as if", "as", "so that", "Wygląda, jakby nie spała: *as if*."),
    gap("He talks as ____ he knew everything. (jakby)", ["if", "though"], "*As if* i *as though* znaczą to samo: jakby."),
    mc("Leave everything exactly ____ it is.", "as", "as if", "than", "Tak, jak jest: *as it is*."),
    ord("she|did|it|exactly|as|we|had asked", ".", "Zrobiła to dokładnie tak, jak prosiliśmy.", "*Exactly as* + pełne zdanie."),
    fix("It looks as if it is go to rain.", "It looks as if it is going to rain.", "Po *as if* stoi zwykłe zdanie, a w nim *is going to*."),
    tr("Cook it in the way that your grandma does.", "Cook it ____ grandma does.", "AS", ["as your", "just as your"], "*In the way that* = *as*."),
    tr("He isn't a doctor but he behaves like one.", "He behaves as ____ a doctor.", "WERE", ["if he were", "though he were"], "To nieprawda, więc po *as if* stoi *were*.")
  ]);

  T('degree-cl', ['*Happy* to sam przymiotnik, więc *so happy that*.'], [
    mc("It was ____ loud party that the neighbours couldn't sleep.", "such a", "so", "such", "*Party* można policzyć (jedna impreza), więc *such a*."),
    gap("The test was so easy ____ we finished in ten minutes.", "that", "*So … that* = tak …, że."),
    mc("There were ____ people that we couldn't find a seat.", "so many", "so much", "such many", "*People* to liczba mnoga, więc *so many*."),
    ord("the bag|was|so|heavy|that|we|couldn't|lift it", ".", "Torba była tak ciężka, że nie mogliśmy jej podnieść.", "*So* + przymiotnik + *that* + skutek."),
    fix("She was such happy that she started to cry.", "She was so happy that she started to cry.", "Przed samym przymiotnikiem stoi *so*."),
    tr("The film was so boring that we left.", "It was ____ film that we left.", "SUCH", ["such a boring"], "Dochodzi rzeczownik *film*, więc *such a*."),
    tr("It was such cold water that nobody swam.", "The water was ____ nobody swam.", "COLD", ["so cold that", "so cold"], "Zostaje sam przymiotnik, więc *so … that*.")
  ]);

  T('cond', ['Po *if* nie ma *will*, nawet gdy mówimy o jutrze.', 'Sytuacja wyobrażona: *If I were…, I would…*'], [
    mc("If you mix blue and yellow, you ____ green.", "get", "got", "getting", "Tak jest zawsze (typ 0): Present Simple w obu częściach."),
    gap("If we don't hurry, we ____ (miss) the train.", ["will miss", "are going to miss"], "Realny skutek w przyszłości (typ I): *will miss*."),
    gap("I'll help you if you ____ (ask) me.", "ask", "Po *if* Present Simple, bez *will*."),
    ord("what|will|you|do|if|it|rains", "?", "Co zrobisz, jeśli będzie padać?", "W pytaniu *will* stoi przed *you*, a po *if* jest *rains*.", ["If it rains, what will you do?"]),
    fix("If I will see her, I'll tell her the news.", "If I see her, I'll tell her the news.", "*Will* jest tylko w drugiej części, nie po *if*."),
    mc("You'll be late if you ____ now.", "don't leave", "won't leave", "didn't leave", "Po *if* przeczenie w Present Simple: *don't leave*."),
    M(gap("If I had more time, I ____ (learn) Italian. (typ II)", ["would learn", "could learn", "might learn"], "Po *if* jest *had* (Past Simple), więc dalej *would* + czasownik.")),
    M(tr("She didn't study, so she failed the exam.", "If she had studied, she ____ the exam.", "PASSED", ["would have passed", "could have passed", "might have passed"], "Typ III, przeszłości nie zmienimy: *would have* + III forma."))
  ]);

  T('wish', ['Żal o teraz: po *I wish* stoi czas przeszły – *were*.'], [
    mc("I wish I ____ harder for the last test.", "had studied", "study", "have studied", "Żal o przeszłości: *I wish* + Past Perfect."),
    gap("It's time we ____ (go) home.", "went", "Po *It's time we…* stoi Past Simple, choć mówimy o teraz."),
    mc("She'd rather ____ to the cinema than watch TV.", "go", "to go", "going", "Po *would rather* czasownik stoi bez *to*."),
    ord("I'd rather|stay|at home|~tonight", ".", "Wolę zostać dziś wieczorem w domu.", "*I'd rather* = *I would rather* + czasownik bez *to*."),
    fix("You had better to see a doctor.", "You had better see a doctor.", "Po *had better* nie ma *to*."),
    tr("I'm sorry I can't speak Italian.", "I wish I ____ Italian.", "COULD", ["could speak"], "*Can't* po *I wish* zmienia się w *could*."),
    tr("You should take an umbrella.", "You'd ____ an umbrella.", "BETTER", ["better take"], "Mocna rada: *had better* + czasownik bez *to*.")
  ]);

  T('inf-constr', ['*Want* + osoba + *to* + czasownik.', 'Po *let* + osoba nie ma *to*.'], [
    mc("My parents let me ____ up late on Fridays.", "stay", "to stay", "staying", "*Let somebody do* – bez *to*."),
    gap("It was difficult ____ (understand) him.", ["to understand", "understanding"], "Po przymiotniku stoi *to* + czasownik."),
    gap("She was the first person ____ (arrive).", "to arrive", "*The first* / *the last* + rzeczownik + *to* + czasownik."),
    ord("our teacher|asked|us|to work|in pairs", ".", "Nauczycielka poprosiła nas o pracę w parach.", "*Ask* + osoba + *to* + czasownik."),
    fix("He made me to wait for an hour.", "He made me wait for an hour.", "*Make somebody do* – bez *to*."),
    tr("“Please help me,” Ola said to Jan.", "Ola wanted ____ her.", "TO", ["Jan to help"], "*Want* + osoba + *to* + czasownik."),
    tr("We didn't know what we should do.", "We didn't know ____ do.", "TO", ["what to"], "*What we should do* = *what to do*.")
  ]);

  T('gerund', ['Po *enjoy* czasownik ma zawsze *-ing*.', 'Po przyimku *at* czasownik ma *-ing*.'], [
    mc("Would you mind ____ the door?", "closing", "to close", "close", "Po *mind* stoi forma *-ing*."),
    gap("____ (swim) is good for your health.", ["Swimming", "To swim"], "Czynność jako podmiot zdania: *Swimming*."),
    gap("Have you finished ____ (do) your homework?", "doing", "Po *finish* stoi forma *-ing*."),
    mc("We decided ____ a taxi.", "to take", "taking", "take", "Uwaga: *decide* łączy się z *to*, a nie z *-ing*."),
    ord("my sister|hates|getting up|early", ".", "Moja siostra nie cierpi wcześnie wstawać.", "Po *hate* zwykle *-ing*: *getting up*."),
    fix("I'm interested in learn Spanish.", "I'm interested in learning Spanish.", "Po przyimku *in* czasownik ma *-ing*."),
    M(tr("I really want to see you again.", "I'm looking forward ____ you again.", "SEEING", ["to seeing"], "*Look forward to* ma na końcu przyimek *to*, więc dalej *-ing*."))
  ]);

  T('causative', ['Fryzjer obcina włosy za nas: *had* + rzecz + III forma (*cut*).'], [
    mc("We ____ our house painted last summer.", "had", "did", "were", "Ktoś pomalował dom dla nas: *had* + rzecz + III forma."),
    gap("I need to get my bike ____ (repair).", "repaired", "*Get* + rzecz + III forma."),
    mc("You should get your eyes ____. You can't see the board.", "tested", "test", "testing", "Badanie robi lekarz, więc III forma: *tested*."),
    ord("where|do|you|have|your hair|cut", "?", "Gdzie obcinasz włosy? (u jakiego fryzjera)", "*Have* + *your hair* + *cut* – III forma stoi na końcu."),
    fix("She had her car wash yesterday.", "She had her car washed yesterday.", "Po rzeczy potrzebna jest III forma: *washed*."),
    tr("Someone repaired my laptop for me yesterday.", "I ____ yesterday.", "HAD", ["had my laptop repaired"], "*Had* + rzecz + III forma = ktoś zrobił to za mnie."),
    tr("A photographer is going to take our photo.", "We're going to ____ taken.", "HAVE", ["have our photo"], "*Have our photo taken* = zlecić zrobienie zdjęcia.")
  ]);

  T('causative2', ['Przed *to lend* pasuje *got*. Po *had* nie byłoby *to*.'], [
    mc("I'll have my assistant ____ you the details.", "send", "to send", "sent", "*Have somebody do* – bez *to*."),
    gap("How did you get him ____ (agree)?", "to agree", "*Get somebody to do* – z *to*."),
    mc("I can't get this printer ____.", "to work", "work", "worked", "*Get* + rzecz + *to work* = sprawić, żeby zadziałała."),
    ord("she|got|her dad|to drive|us|home", ".", "Namówiła tatę, żeby zawiózł nas do domu.", "*Get* + osoba + *to* + czasownik."),
    fix("The teacher had the students to write an essay.", "The teacher had the students write an essay.", "Po *have somebody* nie ma *to*.", ["The teacher got the students to write an essay."]),
    tr("I persuaded my brother to lend me his car.", "I ____ lend me his car.", "GOT", ["got my brother to", "got him to"], "*Persuade somebody to do* = *get somebody to do*."),
    tr("The boss told Anna to call the client.", "The boss had ____ the client.", "CALL", ["Anna call"], "*Have* + osoba + czasownik bez *to*.")
  ]);

  // ═══ SKŁADNIA — rozszerzenie ═══
  T('perfect-modal', ['Ziemia jest mokra teraz, więc na pewno padało wcześniej: *must have* + III forma.'], [
    mc("She ____ have seen me in Kraków. I was in London all week.", "can't", "must", "should", "Cały tydzień w Londynie, więc to niemożliwe: *can't have*."),
    gap("You should have ____ (tell) me earlier!", "told", "Po *should have* stoi III forma: *told*."),
    mc("I'm not sure where Tom is. He ____ gone home.", "might have", "might", "must to have", "Przypuszczenie o przeszłości: *might have* + III forma."),
    ord("they|might|have|missed|the last train", ".", "Może nie zdążyli na ostatni pociąg.", "*Might have* + III forma = może tak było."),
    fix("He must has forgotten about the meeting.", "He must have forgotten about the meeting.", "Po czasowniku modalnym zawsze *have*, także przy *he*."),
    tr("I'm sure they left early.", "They ____ early.", "MUST", ["must have left"], "Pewność o przeszłości: *must have* + III forma."),
    tr("It was a mistake to buy that car.", "I ____ that car.", "SHOULD", ["should not have bought", "should never have bought"], "Żal o przeszłości: *shouldn't have* + III forma."),
    tr("Perhaps he didn't hear the question.", "He ____ the question.", "MIGHT", ["might not have heard"], "*Perhaps … didn't* = *might not have* + III forma.")
  ]);

  T('inversion', ['Po *Never* na początku zdania szyk jest jak w pytaniu: *have I seen*.'], [
    mc("Rarely ____ such a talented pianist.", "do we hear", "we hear", "we do hear", "Po *Rarely* na początku: *do* + osoba + czasownik."),
    gap("Not only ____ he late, but he also forgot the tickets.", ["was", "is"], "*He was late* po *Not only* zmienia się w *was he late*."),
    mc("Under no circumstances ____ this door.", "should you open", "you should open", "you open should", "To wyrażenie przeczące, więc *should* stoi przed *you*."),
    ord("little|did|she|know|about|the surprise", ".", "Nie miała pojęcia o niespodziance.", "*Little* na początku = prawie nic, dalej *did she know*."),
    fix("Seldom we eat out these days.", "Seldom do we eat out these days.", "Po *Seldom* na początku potrzebne jest *do*.", ["We seldom eat out these days."]),
    tr("I have never been so embarrassed.", "Never ____ so embarrassed.", "HAVE", ["have I been"], "*Have* przechodzi przed osobę."),
    tr("As soon as we had sat down, the phone rang.", "No sooner ____ down than the phone rang.", "SAT", ["had we sat"], "*No sooner had … than* = ledwo … gdy.")
  ]);

  T('cleft', ['Podkreślamy osobę: *It was Anna who…*'], [
    mc("It was in Rome ____ they got engaged.", "that", "which", "what", "Podkreślamy miejsce, a dalej stoi *that*."),
    gap("____ was my sister who broke the vase, not me.", "It", "Zdanie z podkreśleniem zaczyna się od *It was*."),
    mc("____ annoys me is the noise.", "What", "That", "It", "To, co mnie denerwuje = *What annoys me*."),
    ord("it|was|the noise|that|woke|me|up", ".", "To hałas mnie obudził.", "*It was* + podkreślony element + *that* + reszta."),
    fix("It was Adam which found the key.", "It was Adam who found the key.", "Adam to osoba, więc *who* albo *that*.", ["It was Adam that found the key."]),
    tr("Kate suggested the idea.", "It ____ suggested the idea.", "WHO", ["was Kate who"], "*It was* + osoba + *who*."),
    tr("I need a holiday.", "What ____ a holiday.", "IS", ["I need is"], "*What I need* to podmiot, więc dalej *is*.")
  ]);

  T('inv-cond', ['*If* znika, a *had* przechodzi przed osobę: *Had I known*.'], [
    mc("____ you need any help, just give me a ring.", "Should", "Would", "Had", "*If you should need* bez *if* = *Should you need*."),
    gap("____ I known the truth, I would have acted differently.", "Had", "*If I had known* = *Had I known*."),
    mc("Were ____ to lose his job, they'd have to move.", "he", "him", "he was", "*If he were to lose* = *Were he to lose*. *Were* jest już z przodu."),
    ord("were|he|richer|they|would|travel|more", ".", "Gdyby on był bogatszy, więcej by podróżowali.", "*If he were* = *Were he*.", ["They would travel more were he richer."]),
    fix("Had we left earlier, we would caught the train.", "Had we left earlier, we would have caught the train.", "Typ III: *would have* + III forma.", ["Had we left earlier, we could have caught the train."]),
    tr("If I had known your number, I would have called you.", "____ your number, I would have called you.", "HAD", ["Had I known"], "Bez *if* zaczynamy od *Had* i osoby."),
    tr("If you see Tom, tell him to wait.", "____ Tom, tell him to wait.", "SHOULD", ["Should you see"], "Formalny typ I: *Should you* + czasownik.")
  ]);

  T('mixed-cond', ['Warunek dotyczy przeszłości, ale skutek jest teraz (*now*): *would be*.'], [
    mc("If she weren't so shy, she ____ to him at the party last night.", "would have spoken", "will speak", "would speaking", "Cecha stała, ale skutek był wczoraj: *would have* + III forma."),
    gap("If I ____ (not / miss) the bus, I would be at home now.", "hadn't missed", "Warunek w przeszłości: *had not* + III forma."),
    gap("If we had booked earlier, we ____ (have) better seats now.", ["would have", "could have", "might have"], "Skutek jest teraz, więc *would have* (= mielibyśmy)."),
    ord("you|wouldn't|be|tired|if|you|had slept|more", ".", "Nie bylibyście zmęczeni, gdybyście dłużej spali.", "Skutek teraz (*wouldn't be*), warunek w przeszłości (*had slept*).", ["If you had slept more, you wouldn't be tired."]),
    fix("If he had listened to me, he wouldn't have been in trouble now.", "If he had listened to me, he wouldn't be in trouble now.", "*Now* = skutek teraz, więc *wouldn't be*."),
    tr("I didn't learn to drive, so I can't take you there.", "If I had learnt to drive, I ____ take you there.", "COULD", ["could"], "*Can't* teraz zmienia się w *could*."),
    tr("He is careless, so he broke your phone.", "If he weren't careless, he ____ your phone.", "HAVE", ["would not have broken"], "Cecha stała + skutek w przeszłości: *wouldn't have* + III forma.")
  ]);

  T('emphatic', ['*Do* w zdaniu twierdzącym znaczy „naprawdę”.'], [
    mc("She ____ look like her mother!", "does", "do", "is", "Przy *she* podkreślamy przez *does*, a czasownik traci *-s*."),
    gap("But I ____ call you! You didn't answer. (naprawdę)", "did", "Podkreślenie w przeszłości: *did* + forma podstawowa."),
    mc("____ sit down, please. Make yourself at home.", "Do", "Does", "Did", "Bardzo uprzejme zaproszenie: *Do sit down*."),
    ord("he|does|work|very|hard", ".", "On naprawdę bardzo ciężko pracuje.", "*Does* + *work* (bez *-s*)."),
    fix("She did told me about it, I'm sure.", "She did tell me about it, I'm sure.", "Po *did* stoi forma podstawowa: *tell*.", ["She told me about it, I'm sure."]),
    tr("Believe me, I really love this place.", "Believe me, I ____ this place.", "DO", ["do love"], "*Really* zastępuje podkreślające *do*."),
    tr("He really enjoyed the concert.", "He ____ the concert.", "DID", ["did enjoy"], "Przeszłość pokazuje *did*, więc *enjoy* bez *-ed*.")
  ]);

  T('comp-correl', ['Obie części zaczynają się od *the*: *The more, the merrier*.'], [
    mc("The harder you work, ____ results you get.", "the better", "better", "the best", "*The* + stopień wyższy w obu częściach zdania."),
    gap("The ____ (soon) we leave, the earlier we'll arrive.", "sooner", "Stopień wyższy: *soon → sooner*."),
    mc("____ you spend, the less you save.", "The more", "More", "The most", "Im więcej = *the more*. Bez *the* konstrukcja nie działa."),
    ord("the older|he|gets|the wiser|he|becomes", ".", "Im jest starszy, tym jest mądrzejszy.", "*The* + stopień wyższy + osoba + czasownik, dwa razy.", ["The older he becomes, the wiser he gets."]),
    fix("The more I read, more I know.", "The more I read, the more I know.", "W drugiej części też musi być *the*."),
    tr("When the weather gets warmer, I feel happier.", "The warmer the weather gets, ____ I feel.", "HAPPIER", ["the happier"], "Tym szczęśliwiej = *the happier*."),
    tr("If you drive fast, you use a lot of petrol.", "The ____, the more petrol you use.", "FASTER", ["faster you drive"], "Najpierw stopień wyższy, potem osoba i czasownik.")
  ]);

  const G = typeof window !== 'undefined' ? window : globalThis;
  G.EGZ_EX = EX; G.EGZ_WHY = WHY;
})();
