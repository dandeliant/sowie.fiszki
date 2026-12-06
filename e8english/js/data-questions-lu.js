/* =========================================================================
   E8 English — ŚRODKI JĘZYKOWE: tłumaczenie fragmentów + transformacje
   80 autorskich zadań w formacie egzaminacyjnym:
     20 × tłumaczenie fragmentu — gramatyka (po jednym na zagadnienie)
     20 × tłumaczenie fragmentu — słownictwo (wszystkie zakresy tematyczne)
     20 × transformacja zdania — gramatyka
     20 × transformacja zdania — słownictwo i kolokacje
   Każde zadanie: skill główny + zagadnienie poboczne (do profilu wiedzy),
   wyjaśnienie po polsku, stopniowane podpowiedzi, typowy błąd.
   ========================================================================= */
(function (global) {
  'use strict';
  const BANK = global.E8.bank;
  const G = 'grammar.tenses.', S = 'grammar.structures.', V = 'vocabulary.', LU = 'language-use.';
  const DEF = { status: 'published', sourceType: 'authored', cefr: 'A2+', section: 'language-use' };

  /** Tłumaczenie fragmentu zdania (zadanie otwarte). */
  function T(o) {
    return Object.assign({
      type: 'gap-open',
      instruction: 'Uzupełnij zdanie tak, aby było tłumaczeniem fragmentu podanego w nawiasie.',
      primarySkillId: LU + 'translation-fragments',
      time: 55, hints: [], skillIds: []
    }, DEF, o);
  }
  /** Transformacja zdania z zachowaniem znaczenia. */
  function TR(o) {
    return Object.assign({
      type: 'transform',
      instruction: 'Uzupełnij drugie zdanie tak, aby zachowało znaczenie zdania wyjściowego.',
      primarySkillId: LU + 'transformations',
      time: 60, hints: [], skillIds: []
    }, DEF, o);
  }

  const ITEMS = [
    /* ================================================================== *
     *  A. TŁUMACZENIE FRAGMENTÓW — GRAMATYKA (20)
     * ================================================================== */
    T({ id: 'tg-01', prompt: 'My sister ___ (wstaje) at six every morning.',
      accepted: ['gets up', 'wakes up'], skillIds: [G + 'present-simple.s-ending'], difficulty: 2,
      explanation: 'Rutyna w Present Simple, a podmiot to „my sister” (he/she/it) — czasownik dostaje końcówkę -s: gets up.',
      hints: ['Kto wykonuje czynność — trzecia osoba liczby pojedynczej?'],
      solution: 'My sister gets up at six every morning.',
      commonMistake: 'Pominięcie końcówki -s („get up”).' }),

    T({ id: 'tg-02', prompt: '___ (Czy lubisz) watching horror films?',
      accepted: ['do you like', 'do you enjoy'], skillIds: [G + 'present-simple.questions-negations'], difficulty: 2,
      explanation: 'Pytanie o upodobania w Present Simple z „you” tworzymy operatorem do: Do you like…?',
      hints: ['Potrzebujesz operatora pytającego przed podmiotem.'],
      solution: 'Do you like watching horror films?',
      commonMistake: 'Are you like… — mieszanie „be” z operatorem „do”.' }),

    T({ id: 'tg-03', prompt: 'Be quiet! The baby ___ (śpi).',
      accepted: ['is sleeping', "'s sleeping"], skillIds: [G + 'present-continuous.now-vs-routine'], difficulty: 2,
      explanation: 'Czynność trwa w tej chwili („Be quiet!”), więc używamy Present Continuous: is + sleeping.',
      hints: ['To dzieje się teraz, a nie codziennie.'],
      solution: 'The baby is sleeping.',
      commonMistake: 'Present Simple („sleeps”) przy czynności trwającej w tej chwili.' }),

    T({ id: 'tg-04', prompt: 'I usually walk to school, but today I ___ (jadę) by bus.',
      accepted: ['am going', "'m going", 'am travelling', 'am traveling'],
      skillIds: [G + 'present-simple-vs-continuous'], difficulty: 3,
      explanation: 'Kontrast „usually” (rutyna, Present Simple) i „today” (wyjątek teraz, Present Continuous).',
      hints: ['Słowo „today” zapowiada odstępstwo od rutyny.', 'Potrzebujesz formy be + -ing.'],
      solution: 'Today I am going by bus.',
      commonMistake: 'Użycie Present Simple w obu częściach zdania.' }),

    T({ id: 'tg-05', prompt: 'We ___ (poszliśmy) to the cinema last Friday.',
      accepted: ['went'], skillIds: [G + 'past-simple.irregular'], difficulty: 2,
      explanation: '„last Friday” to zamknięty moment w przeszłości → Past Simple. Czasownik go jest nieregularny: go – went – gone.',
      hints: ['Znajdź określenie czasu w zdaniu.'],
      solution: 'We went to the cinema last Friday.',
      commonMistake: 'Forma „goed” albo Present Perfect przy „last Friday”.' }),

    T({ id: 'tg-06', prompt: 'Where ___ (byłeś) yesterday evening?',
      accepted: ['were you'], skillIds: [G + 'past-simple.questions-negations'], difficulty: 3,
      explanation: 'Pytanie z czasownikiem „be” w czasie przeszłym tworzymy przez inwersję: Where were you…? (bez „did”).',
      hints: ['Czasownik „be” nie potrzebuje operatora „did”.'],
      solution: 'Where were you yesterday evening?',
      commonMistake: 'Where did you be… — dokładanie „did” do czasownika be.' }),

    T({ id: 'tg-07', prompt: 'When I called her, she ___ (oglądała) TV.',
      accepted: ['was watching'], skillIds: [G + 'past-continuous.vs-past-simple'], difficulty: 3,
      explanation: 'Czynność dłuższa, przerwana krótszą („when I called”) → Past Continuous: was + watching.',
      hints: ['Która czynność trwała, a która ją przerwała?'],
      solution: 'When I called her, she was watching TV.',
      commonMistake: 'Dwa razy Past Simple w zdaniu z „when”.' }),

    T({ id: 'tg-08', prompt: 'I ___ (skończyłem) my homework, so I can play now.',
      accepted: ['have finished', "'ve finished", 'have done', "'ve done"],
      skillIds: [G + 'present-perfect.have-has-participle'], difficulty: 3,
      explanation: 'Skutek widoczny teraz („so I can play now”) → Present Perfect: have + III forma.',
      hints: ['Liczy się rezultat w chwili obecnej, a nie moment zakończenia.'],
      solution: 'I have finished my homework.',
      commonMistake: 'Past Simple, gdy w zdaniu liczy się aktualny skutek.' }),

    T({ id: 'tg-09', prompt: 'They have been friends ___ (od) five years.',
      accepted: ['for'], skillIds: [G + 'present-perfect.for-since'], difficulty: 3,
      explanation: 'Polskie „od” tłumaczymy jako for przy DŁUGOŚCI okresu (five years) i since przy PUNKCIE w czasie (2019).',
      hints: ['Czy „five years” to data, czy długość okresu?'],
      solution: 'They have been friends for five years.',
      commonMistake: 'Automatyczne tłumaczenie „od” jako since.' }),

    T({ id: 'tg-10', prompt: '___ (Czy byłeś kiedyś) to Scotland?',
      accepted: ['have you ever been'], skillIds: [G + 'present-perfect.ever-never'], difficulty: 4,
      explanation: 'Pytanie o doświadczenie życiowe: Have you ever been…? — „ever” stoi między podmiotem a III formą.',
      hints: ['To pytanie o doświadczenie, nie o konkretną datę.', 'Użyj have + you + ever + been.'],
      solution: 'Have you ever been to Scotland?',
      commonMistake: 'Were you ever in Scotland — kalka z polskiego.' }),

    T({ id: 'tg-11', prompt: 'She ___ (kupiła) this bike two weeks ago.',
      accepted: ['bought'], skillIds: [G + 'present-perfect.pp-vs-past-simple'], difficulty: 3,
      explanation: 'Wyrażenie „ago” zawsze łączy się z Past Simple, nigdy z Present Perfect.',
      hints: ['Zwróć uwagę na słowo „ago”.'],
      solution: 'She bought this bike two weeks ago.',
      commonMistake: 'has bought … ago — najczęstszy błąd w tym typie zadania.' }),

    T({ id: 'tg-12', prompt: "Don't worry, I ___ (pomogę ci).",
      accepted: ['will help you', "'ll help you"], skillIds: [G + 'future-simple.spontaneous'], difficulty: 2,
      explanation: 'Decyzja podjęta w chwili mówienia (obietnica pomocy) → will + czasownik.',
      hints: ['Czy to zaplanowana wcześniej decyzja, czy spontaniczna?'],
      solution: "Don't worry, I will help you.",
      commonMistake: 'be going to przy spontanicznej obietnicy.' }),

    T({ id: 'tg-13', prompt: 'Look at those clouds! It ___ (będzie padać).',
      accepted: ['is going to rain', "'s going to rain"], skillIds: [G + 'be-going-to.vs-will'], difficulty: 3,
      explanation: 'Widzimy dowód w teraźniejszości (chmury), więc używamy be going to.',
      hints: ['Masz dowód, że to się stanie — jakiej formy wtedy używamy?'],
      solution: 'It is going to rain.',
      commonMistake: 'will przy widocznych oznakach.' }),

    T({ id: 'tg-14', prompt: 'You ___ (musisz) wear a helmet on the bike.',
      accepted: ['must', 'have to'], skillIds: ['grammar.modals.must-have-to'], difficulty: 2,
      explanation: 'Obowiązek wyrażamy przez must (zasada) lub have to (konieczność zewnętrzna).',
      hints: ['To nakaz, nie rada.'],
      solution: 'You must wear a helmet.',
      commonMistake: 'should — to tylko rada, a nie obowiązek.' }),

    T({ id: 'tg-15', prompt: "You ___ (nie musisz) pay — the entrance is free today.",
      accepted: ["don't have to", 'do not have to', "needn't", 'need not'],
      skillIds: ['grammar.modals.mustnt-vs-dont-have-to'], difficulty: 4,
      explanation: '„nie musisz” = brak konieczności → don’t have to. „mustn’t” znaczy „nie wolno” i całkowicie zmienia sens.',
      hints: ['Czy to zakaz, czy brak konieczności?', 'Wejście jest darmowe — nikt niczego nie zakazuje.'],
      solution: "You don't have to pay.",
      commonMistake: "You mustn't pay — sugeruje zakaz płacenia." }),

    T({ id: 'tg-16', prompt: 'You look tired. You ___ (powinieneś) go to bed earlier.',
      accepted: ['should', 'ought to'], skillIds: ['grammar.modals.should'], difficulty: 2,
      explanation: 'Rada to should + czasownik w formie podstawowej.',
      hints: ['Radzisz coś koledze — jaki to modal?'],
      solution: 'You should go to bed earlier.',
      commonMistake: 'must — zbyt kategoryczne jak na radę.' }),

    T({ id: 'tg-17', prompt: '___ (Czy mogę) borrow your pen for a moment?',
      accepted: ['may i', 'can i', 'could i'], skillIds: ['grammar.modals.may', 'functions.permission'], difficulty: 3,
      explanation: 'O pozwolenie pytamy: May I…? (grzecznie) lub Can I…? / Could I…? Po modalnym nie ma „to”.',
      hints: ['Pytasz o pozwolenie, nie o umiejętność.'],
      solution: 'May I borrow your pen?',
      commonMistake: 'May I to borrow… — zbędne „to”.' }),

    T({ id: 'tg-18', prompt: 'I ___ (chciałbym) a cup of tea, please.',
      accepted: ['would like', "'d like"], skillIds: ['grammar.modals.would-like', 'functions.requests'], difficulty: 3,
      explanation: 'Grzeczna prośba w kawiarni czy sklepie: I would like (I’d like) + rzeczownik.',
      hints: ['„Poproszę” to nie to samo co „lubię”.'],
      solution: 'I would like a cup of tea, please.',
      commonMistake: 'I like a cup of tea — znaczy „lubię herbatę”, a nie „poproszę herbatę”.' }),

    T({ id: 'tg-19', prompt: 'This exercise is ___ (trudniejsze niż) the previous one.',
      accepted: ['more difficult than', 'harder than'], skillIds: [S + 'comparatives'], difficulty: 3,
      explanation: 'Długie przymiotniki stopniujemy przez more + przymiotnik + than (difficult → more difficult than).',
      hints: ['Nie łącz dwóch sposobów stopniowania naraz.'],
      solution: 'This exercise is more difficult than the previous one.',
      commonMistake: 'more difficulter — podwójne stopniowanie.' }),

    T({ id: 'tg-20', prompt: 'The letters ___ (są wysyłane) every morning.',
      accepted: ['are sent'], skillIds: [S + 'passive-voice'], difficulty: 4,
      explanation: 'Strona bierna w Present Simple: am/is/are + III forma. Podmiot „letters” jest w liczbie mnogiej → are sent.',
      hints: ['Kto wysyła listy, nie jest tu ważne.', 'Potrzebujesz be + III forma czasownika send.'],
      solution: 'The letters are sent every morning.',
      commonMistake: 'is sent przy podmiocie w liczbie mnogiej.' }),

    /* ================================================================== *
     *  B. TŁUMACZENIE FRAGMENTÓW — SŁOWNICTWO (20)
     * ================================================================== */
    T({ id: 'tv-01', prompt: 'My cousin is tall and she ___ (ma kręcone włosy).',
      accepted: ['has curly hair', "'s got curly hair", 'has got curly hair'],
      skillIds: [V + 'human'], difficulty: 3,
      explanation: 'Wygląd opisujemy przez have got / have: she has (got) curly hair.',
      hints: ['Po angielsku włosy się „ma”, a nie „jest się z nimi”.'],
      solution: 'She has curly hair.',
      commonMistake: 'she is curly hair — dosłowne tłumaczenie.' }),

    T({ id: 'tv-02', prompt: 'We live ___ (na drugim piętrze) of an old block of flats.',
      accepted: ['on the second floor'], skillIds: [V + 'home', 'grammar.nouns.numerals'], difficulty: 3,
      explanation: 'Piętra podajemy liczebnikiem porządkowym z przyimkiem on: on the second floor.',
      hints: ['Potrzebny jest liczebnik porządkowy, nie główny.'],
      solution: 'We live on the second floor.',
      commonMistake: 'in the two floor.' }),

    T({ id: 'tv-03', prompt: 'I hope I will ___ (zdać egzamin) in May.',
      accepted: ['pass the exam', 'pass my exam', 'pass an exam'], skillIds: [V + 'school', V + 'collocations'], difficulty: 3,
      explanation: '„zdać egzamin” to pass an exam. Uwaga: „take an exam” znaczy tylko „przystąpić do egzaminu”.',
      hints: ['Zdać ≠ podejść do egzaminu.'],
      solution: 'I hope I will pass the exam in May.',
      commonMistake: 'take the exam w znaczeniu „zdać”.' }),

    T({ id: 'tv-04', prompt: 'My mum ___ (pracuje jako) a nurse in a hospital.',
      accepted: ['works as'], skillIds: [V + 'work'], difficulty: 2,
      explanation: 'Zawód po angielsku podajemy z przyimkiem as: work as a nurse.',
      hints: ['Potrzebny jest przyimek po czasowniku „work”.'],
      solution: 'My mum works as a nurse.',
      commonMistake: 'works like a nurse — „like” znaczy „podobnie jak”.' }),

    T({ id: 'tv-05', prompt: 'My parents ___ (wzięli ślub) fifteen years ago.',
      accepted: ['got married'], skillIds: [V + 'family-social'], difficulty: 3,
      explanation: '„wziąć ślub” to get married (a „być żonatym/zamężną” to be married).',
      hints: ['Chodzi o wydarzenie, nie o stan.'],
      solution: 'My parents got married fifteen years ago.',
      commonMistake: 'were married — to opis stanu, nie ślubu.' }),

    T({ id: 'tv-06', prompt: 'Could I have ___ (szklankę wody), please?',
      accepted: ['a glass of water'], skillIds: [V + 'food'], difficulty: 2,
      explanation: 'Rzeczowniki niepoliczalne mierzymy pojemnikiem: a glass of water, a cup of tea, a bottle of juice.',
      hints: ['Woda jest niepoliczalna — potrzebujesz „pojemnika”.'],
      solution: 'Could I have a glass of water?',
      commonMistake: 'a water.' }),

    T({ id: 'tv-07', prompt: "Excuse me, can I ___ (przymierzyć) these jeans?",
      accepted: ['try on', 'try these on'], skillIds: [V + 'shopping', V + 'phrasal-verbs'], difficulty: 3,
      explanation: '„przymierzyć” to czasownik frazowy try on (można też: try them on).',
      hints: ['To czasownik złożony z przyimkiem.'],
      solution: 'Can I try on these jeans?',
      commonMistake: 'try — bez „on” znaczy tylko „spróbować”.' }),

    T({ id: 'tv-08', prompt: 'We have to ___ (przesiąść się) in Berlin.',
      accepted: ['change trains', 'change', 'change train'], skillIds: [V + 'travel'], difficulty: 4,
      explanation: 'Przesiadka to change trains (albo po prostu change). Nie używamy tu „transfer”.',
      hints: ['Po angielsku „zmieniamy pociągi”.'],
      solution: 'We have to change trains in Berlin.',
      commonMistake: 'change the train to another.' }),

    T({ id: 'tv-09', prompt: 'The film ___ (jest oparty na) a true story.',
      accepted: ['is based on'], skillIds: [V + 'culture', 'grammar.prepositions.dependent'], difficulty: 4,
      explanation: 'Stały związek: be based on something.',
      hints: ['To utarte wyrażenie z przyimkiem.'],
      solution: 'The film is based on a true story.',
      commonMistake: 'is based at / on the true story.' }),

    T({ id: 'tv-10', prompt: 'My brother ___ (trenuje) three times a week.',
      accepted: ['trains', 'practises', 'practices', 'works out'], skillIds: [V + 'sport'], difficulty: 3,
      explanation: 'Regularne treningi to train / practise. Uwaga na końcówkę -s w Present Simple.',
      hints: ['Podmiot to „my brother” — pamiętaj o końcówce.'],
      solution: 'My brother trains three times a week.',
      commonMistake: 'Pominięcie -s w trzeciej osobie.' }),

    T({ id: 'tv-11', prompt: "I can't go to school today. I've got ___ (katar).",
      accepted: ['a runny nose', 'a cold'], skillIds: [V + 'health'], difficulty: 4,
      explanation: 'Dolegliwości opisujemy przez have got: a runny nose (katar), a sore throat (ból gardła), a headache (ból głowy).',
      hints: ['To utarte wyrażenie o objawach.'],
      solution: "I've got a runny nose.",
      commonMistake: 'I have snot / I am cold — druga forma znaczy „jest mi zimno”.' }),

    T({ id: 'tv-12', prompt: 'My phone is dead — I need to ___ (naładować) it.',
      accepted: ['charge', 'recharge'], skillIds: [V + 'science-tech'], difficulty: 3,
      explanation: 'Ładowanie urządzenia to charge. „Load” znaczy „załadować” w sensie ciężaru lub danych.',
      hints: ['Chodzi o baterię.'],
      solution: 'I need to charge it.',
      commonMistake: 'load the phone.' }),

    T({ id: 'tv-13', prompt: 'Take your boots — ___ (pada śnieg) in the mountains.',
      accepted: ['it is snowing', "it's snowing", 'it snows'], skillIds: [V + 'nature'], difficulty: 3,
      explanation: 'Zjawiska pogodowe opisujemy z podmiotem „it”: it is raining, it is snowing.',
      hints: ['Po angielsku pogoda zawsze potrzebuje podmiotu.'],
      solution: "It's snowing in the mountains.",
      commonMistake: 'Is snowing — brak podmiotu „it”.' }),

    T({ id: 'tv-14', prompt: 'My sister ___ (jest wolontariuszką) at an animal shelter.',
      accepted: ['is a volunteer', 'volunteers', 'works as a volunteer'], skillIds: [V + 'society'], difficulty: 4,
      explanation: 'Można powiedzieć: she is a volunteer albo she volunteers. Pamiętaj o przedimku „a” przed nazwą roli.',
      hints: ['Przed nazwą zawodu lub roli stoi przedimek „a”.'],
      solution: 'My sister is a volunteer at an animal shelter.',
      commonMistake: 'is volunteer — brak przedimka.' }),

    T({ id: 'tv-15', prompt: 'I always ___ (popełniam błędy) in spelling.',
      accepted: ['make mistakes'], skillIds: [V + 'collocations'], difficulty: 3,
      explanation: 'Kolokacja: make a mistake / make mistakes. Nie „do a mistake”.',
      hints: ['Błędy się „robi”, ale którym czasownikiem?'],
      solution: 'I always make mistakes in spelling.',
      commonMistake: 'do mistakes.' }),

    T({ id: 'tv-16', prompt: 'Please ___ (wyłącz) the lights when you leave.',
      accepted: ['turn off', 'switch off'], skillIds: [V + 'phrasal-verbs', S + 'imperative'], difficulty: 3,
      explanation: '„wyłączyć” to turn off / switch off. Polecenie tworzymy samą formą podstawową czasownika.',
      hints: ['To czasownik frazowy w trybie rozkazującym.'],
      solution: 'Please turn off the lights.',
      commonMistake: 'close the lights — kalka z polskiego „zamknąć”.' }),

    T({ id: 'tv-17', prompt: 'Excuse me, can I pay ___ (kartą)?',
      accepted: ['by card', 'by credit card'], skillIds: [V + 'shopping', 'grammar.prepositions.manner'], difficulty: 3,
      explanation: 'Sposób płatności: pay by card / pay in cash.',
      hints: ['To utarte wyrażenie z zakupów.'],
      solution: 'Can I pay by card?',
      commonMistake: 'pay with card / pay by cash.' }),

    T({ id: 'tv-18', prompt: 'Our flight ___ (jest opóźniony) by two hours.',
      accepted: ['is delayed'], skillIds: [V + 'travel', S + 'passive-voice'], difficulty: 4,
      explanation: 'Opóźnienie lotu: the flight is delayed (strona bierna od delay).',
      hints: ['Kto opóźnia lot, nie jest ważne — potrzebna jest forma bierna.'],
      solution: 'Our flight is delayed by two hours.',
      commonMistake: 'is late by two hours — możliwe potocznie, ale w komunikatach używa się „delayed”.' }),

    T({ id: 'tv-19', prompt: 'My brother ___ (jest dobry z) maths and physics.',
      accepted: ['is good at'], skillIds: [V + 'school', 'grammar.prepositions.dependent'], difficulty: 3,
      explanation: 'Stały związek: be good at something.',
      hints: ['Po „good” potrzebny jest konkretny przyimek.'],
      solution: 'My brother is good at maths.',
      commonMistake: 'good in maths / good from maths.' }),

    T({ id: 'tv-20', prompt: "She can't eat cake because she's ___ (na diecie).",
      accepted: ['on a diet'], skillIds: [V + 'health', V + 'collocations'], difficulty: 3,
      explanation: 'Kolokacja: be on a diet.',
      hints: ['To wyrażenie z przyimkiem „on”.'],
      solution: "She's on a diet.",
      commonMistake: 'in a diet.' }),

    /* ================================================================== *
     *  C. TRANSFORMACJE — GRAMATYKA (20)
     * ================================================================== */
    TR({ id: 'xg-01', prompt: 'My brother swims better than me.', lead: "I don't swim ___ my brother.",
      accepted: ['as well as', 'so well as'], skillIds: [S + 'comparatives'], difficulty: 4,
      explanation: 'Porównanie równości w przeczeniu: not as + przysłówek + as. „better” pochodzi od „well”, więc: as well as.',
      hints: ['Użyj konstrukcji as … as.', 'Od „better” wracamy do formy podstawowej „well”.'],
      solution: "I don't swim as well as my brother.",
      commonMistake: "don't swim as good as — „good” to przymiotnik, a tu potrzebny jest przysłówek." }),

    TR({ id: 'xg-02', prompt: 'It is not necessary to book a table.', lead: 'You ___ book a table.',
      accepted: ["don't have to", 'do not have to', "needn't", 'need not'],
      skillIds: ['grammar.modals.mustnt-vs-dont-have-to'], difficulty: 4,
      explanation: 'Brak konieczności to don’t have to / needn’t. „mustn’t” oznaczałoby zakaz rezerwacji.',
      hints: ['Zdanie mówi, że rezerwacja nie jest konieczna — nie że jest zakazana.'],
      solution: "You don't have to book a table.",
      commonMistake: "You mustn't book a table." }),

    TR({ id: 'xg-03', prompt: 'Smoking is forbidden in this building.', lead: 'You ___ smoke in this building.',
      accepted: ["mustn't", 'must not', "can't", 'cannot'], skillIds: ['grammar.modals.must-have-to'], difficulty: 4,
      explanation: 'Zakaz wyrażamy przez mustn’t (albo can’t). To przeciwieństwo „don’t have to”.',
      hints: ['„forbidden” to zakaz, a nie brak konieczności.'],
      solution: "You mustn't smoke in this building.",
      commonMistake: "don't have to — całkowicie zmienia sens." }),

    TR({ id: 'xg-04', prompt: "Let's watch a film tonight.", lead: 'Shall ___ a film tonight?',
      accepted: ['we watch'], skillIds: ['functions.suggestions'], difficulty: 3,
      explanation: 'Propozycję „Let’s…” zamieniamy na pytanie Shall we + czasownik?',
      hints: ['Po „Shall” stoi podmiot, a potem czasownik w formie podstawowej.'],
      solution: 'Shall we watch a film tonight?',
      commonMistake: 'Shall we to watch — zbędne „to”.' }),

    TR({ id: 'xg-05', prompt: 'How about going to the swimming pool?', lead: 'Why ___ go to the swimming pool?',
      accepted: ["don't we", 'do not we'], skillIds: ['functions.suggestions', LU + 'transformations'], difficulty: 4,
      explanation: 'Ta sama funkcja (propozycja) w innej konstrukcji: Why don’t we + czasownik?',
      hints: ['Po „Why” potrzebujesz przeczącego operatora i podmiotu.'],
      solution: "Why don't we go to the swimming pool?",
      commonMistake: 'Why we don’t go — zły szyk.' }),

    TR({ id: 'xg-06', prompt: 'They built this school in 1985.', lead: 'This school ___ in 1985.',
      accepted: ['was built'], skillIds: [S + 'passive-voice'], difficulty: 4,
      explanation: 'Strona bierna w Past Simple: was/were + III forma. Podmiotem staje się to, co zostało zbudowane.',
      hints: ['Kto budował, przestaje być ważny.'],
      solution: 'This school was built in 1985.',
      commonMistake: 'were built przy podmiocie w liczbie pojedynczej.' }),

    TR({ id: 'xg-07', prompt: 'Somebody stole my bike last night.', lead: 'My bike ___ last night.',
      accepted: ['was stolen'], skillIds: [S + 'passive-voice'], difficulty: 4,
      explanation: 'Gdy sprawca jest nieznany („somebody”), naturalna jest strona bierna: was stolen.',
      hints: ['Zacznij od tego, co się stało z rowerem.'],
      solution: 'My bike was stolen last night.',
      commonMistake: 'was stole — po „was” musi stać III forma (stolen).' }),

    TR({ id: 'xg-08', prompt: 'I started playing the guitar three years ago.', lead: 'I ___ the guitar for three years.',
      accepted: ['have played', "'ve played", 'have been playing'],
      skillIds: [G + 'present-perfect.for-since'], difficulty: 4,
      explanation: 'Czynność trwa do teraz + „for three years” → Present Perfect: have + III forma.',
      hints: ['„for three years” to sygnał jednego konkretnego czasu.'],
      solution: 'I have played the guitar for three years.',
      commonMistake: 'I play the guitar for three years — kalka z polskiego.' }),

    TR({ id: 'xg-09', prompt: 'The last time I saw Marek was in June.', lead: 'I ___ Marek since June.',
      accepted: ["haven't seen", 'have not seen'], skillIds: [G + 'present-perfect.for-since'], difficulty: 5,
      explanation: '„od czerwca go nie widziałem” → przeczenie w Present Perfect + since: haven’t seen … since June.',
      hints: ['Skoro ostatni raz był w czerwcu, to od tego czasu go nie widziałeś.', 'Potrzebujesz formy przeczącej Present Perfect.'],
      solution: "I haven't seen Marek since June.",
      commonMistake: "I didn't see him since June." }),

    TR({ id: 'xg-10', prompt: "This is the most boring book I have ever read.", lead: 'I ___ read a more boring book.',
      accepted: ['have never', "'ve never", "haven't ever", 'have not ever'],
      skillIds: [G + 'present-perfect.ever-never'], difficulty: 5,
      explanation: 'Stopień najwyższy zamieniamy na przeczenie z „never” w Present Perfect.',
      hints: ['Jeśli to najnudniejsza książka, to nigdy nie czytałeś nudniejszej.'],
      solution: 'I have never read a more boring book.',
      commonMistake: 'I never read — brak Present Perfect.' }),

    TR({ id: 'xg-11', prompt: 'Tom is twelve. Anna is twelve, too.', lead: 'Tom is ___ Anna.',
      accepted: ['as old as', 'the same age as'], skillIds: [S + 'comparatives'], difficulty: 3,
      explanation: 'Równość wyrażamy konstrukcją as + przymiotnik + as.',
      hints: ['Oboje mają tyle samo lat.'],
      solution: 'Tom is as old as Anna.',
      commonMistake: 'as older as.' }),

    TR({ id: 'xg-12', prompt: "She can't come to the party because she is ill.", lead: 'She is ill, ___ she can’t come to the party.',
      accepted: ['so'], skillIds: ['grammar.syntax.linking-words'], difficulty: 3,
      explanation: '„because” wprowadza przyczynę, a „so” — skutek. Po zamianie kolejności zmienia się spójnik.',
      hints: ['Która część jest teraz przyczyną, a która skutkiem?'],
      solution: "She is ill, so she can't come to the party.",
      commonMistake: 'Pozostawienie „because” mimo zmiany kolejności zdań.' }),

    TR({ id: 'xg-13', prompt: 'Although it was raining, we went for a walk.', lead: 'It was raining, ___ we went for a walk.',
      accepted: ['but'], skillIds: ['grammar.syntax.linking-words'], difficulty: 3,
      explanation: '„Although” i „but” wyrażają kontrast, ale w innym szyku zdania.',
      hints: ['Obie części zdania się „kłócą” — potrzebny spójnik kontrastu.'],
      solution: 'It was raining, but we went for a walk.',
      commonMistake: 'so — sugerowałoby skutek, nie kontrast.' }),

    TR({ id: 'xg-14', prompt: 'Remember to lock the door.', lead: "Don't ___ to lock the door.",
      accepted: ['forget'], skillIds: [S + 'imperative', S + 'gerund-infinitive'], difficulty: 3,
      explanation: '„Remember to do” = „Don’t forget to do”. Po obu czasownikach stoi bezokolicznik z „to”.',
      hints: ['Szukasz przeciwieństwa czasownika „remember”.'],
      solution: "Don't forget to lock the door.",
      commonMistake: "Don't forget locking — inna konstrukcja, inne znaczenie." }),

    TR({ id: 'xg-15', prompt: 'I prefer tea to coffee.', lead: 'I like tea ___ coffee.',
      accepted: ['more than', 'better than'], skillIds: [S + 'comparatives', 'functions.preferences'], difficulty: 4,
      explanation: 'Preferencję można wyrazić przez prefer A to B albo like A more/better than B.',
      hints: ['Po „like” potrzebujesz stopnia wyższego z „than”.'],
      solution: 'I like tea more than coffee.',
      commonMistake: 'like tea than coffee — brak stopnia wyższego.' }),

    TR({ id: 'xg-16', prompt: "Take an umbrella or you will get wet.", lead: 'If you ___ take an umbrella, you will get wet.',
      accepted: ["don't", 'do not'], skillIds: [S + 'conditional-1'], difficulty: 4,
      explanation: 'First Conditional: If + Present Simple (tu w przeczeniu), will + bezokolicznik.',
      hints: ['Po „if” nie stawiamy „will”.'],
      solution: "If you don't take an umbrella, you will get wet.",
      commonMistake: 'If you won’t take…' }),

    TR({ id: 'xg-17', prompt: 'Where does Kate live?', lead: 'Do you know where ___?',
      accepted: ['kate lives', 'she lives'], skillIds: ['grammar.syntax.question-forms', 'grammar.syntax.word-order'], difficulty: 5,
      explanation: 'W pytaniu zależnym wraca zwykły szyk zdania: podmiot + orzeczenie, bez operatora „does”.',
      hints: ['Po „Do you know where…” nie powtarzamy operatora pytania.', 'Pamiętaj o końcówce -s przy „she”.'],
      solution: 'Do you know where Kate lives?',
      commonMistake: 'Do you know where does Kate live?' }),

    TR({ id: 'xg-18', prompt: 'The water is too cold to swim in.', lead: "The water isn't ___ to swim in.",
      accepted: ['warm enough', 'hot enough'], skillIds: [S + 'too-enough'], difficulty: 4,
      explanation: '„too cold” zamieniamy na „not warm enough”. Pamiętaj: enough stoi PO przymiotniku.',
      hints: ['Zamień przymiotnik na przeciwny i użyj „enough”.'],
      solution: "The water isn't warm enough to swim in.",
      commonMistake: 'enough warm — zła kolejność.' }),

    TR({ id: 'xg-19', prompt: 'There are only a few people in the park.', lead: "There aren't ___ people in the park.",
      accepted: ['many'], skillIds: ['grammar.determiners.much-many'], difficulty: 3,
      explanation: 'W przeczeniu przy rzeczowniku policzalnym w liczbie mnogiej używamy many.',
      hints: ['„people” to rzeczownik policzalny w liczbie mnogiej.'],
      solution: "There aren't many people in the park.",
      commonMistake: 'much people.' }),

    TR({ id: 'xg-20', prompt: 'I have never eaten sushi before.', lead: 'It is the first time I ___ sushi.',
      accepted: ['have eaten', "'ve eaten", 'have tried'], skillIds: [G + 'present-perfect.ever-never'], difficulty: 5,
      explanation: 'Po zwrocie „It is the first time…” używamy Present Perfect.',
      hints: ['Skoro nigdy wcześniej, to teraz jest pierwszy raz.', 'Po „the first time” stoi have + III forma.'],
      solution: 'It is the first time I have eaten sushi.',
      commonMistake: 'It is the first time I eat sushi.' }),

    /* ================================================================== *
     *  D. TRANSFORMACJE — SŁOWNICTWO I KOLOKACJE (20)
     * ================================================================== */
    TR({ id: 'xv-01', prompt: 'My dad prepares dinner every evening.', lead: 'My dad ___ dinner every evening.',
      accepted: ['cooks', 'makes'], skillIds: [V + 'food', V + 'collocations'], difficulty: 3,
      explanation: 'Posiłki się gotuje lub przygotowuje: cook dinner / make dinner. Nie „do dinner”.',
      hints: ['Która kolokacja łączy się z posiłkiem?'],
      solution: 'My dad cooks dinner every evening.',
      commonMistake: 'does dinner.' }),

    TR({ id: 'xv-02', prompt: 'I must clean and tidy my room today.', lead: 'I have to ___ the housework today.',
      accepted: ['do'], skillIds: [V + 'collocations', V + 'home'], difficulty: 3,
      explanation: 'Kolokacja: do the housework (podobnie: do the shopping, do homework).',
      hints: ['Prace domowe się „robi” — którym czasownikiem?'],
      solution: 'I have to do the housework today.',
      commonMistake: 'make the housework.' }),

    TR({ id: 'xv-03', prompt: 'She takes care of her little brother after school.', lead: 'She ___ her little brother after school.',
      accepted: ['looks after', 'takes care of'], skillIds: [V + 'phrasal-verbs', V + 'family-social'], difficulty: 3,
      explanation: 'take care of = look after (opiekować się).',
      hints: ['Szukasz czasownika frazowego o opiece.'],
      solution: 'She looks after her little brother.',
      commonMistake: 'looks for — to znaczy „szuka”.' }),

    TR({ id: 'xv-04', prompt: 'The plane left the ground on time.', lead: 'The plane ___ on time.',
      accepted: ['took off'], skillIds: [V + 'phrasal-verbs', V + 'travel'], difficulty: 4,
      explanation: 'Start samolotu to take off (Past Simple: took off).',
      hints: ['To czasownik frazowy używany na lotnisku.'],
      solution: 'The plane took off on time.',
      commonMistake: 'take offed / started.' }),

    TR({ id: 'xv-05', prompt: "I don't know this word — I need to check it in a dictionary.", lead: 'I need to ___ this word.',
      accepted: ['look up', 'check'], skillIds: [V + 'phrasal-verbs', V + 'school'], difficulty: 4,
      explanation: 'Sprawdzić słowo w słowniku to look something up.',
      hints: ['To czasownik frazowy z „up”.'],
      solution: 'I need to look up this word.',
      commonMistake: 'look for this word — to znaczy „szukać” czegoś zgubionego.' }),

    TR({ id: 'xv-06', prompt: 'The shop is open from nine in the morning.', lead: 'The shop ___ at nine.',
      accepted: ['opens'], skillIds: [V + 'shopping', G + 'present-simple.s-ending'], difficulty: 3,
      explanation: 'Godziny otwarcia podajemy czasownikiem: the shop opens at nine (Present Simple, końcówka -s).',
      hints: ['Zamień przymiotnik „open” na czasownik.'],
      solution: 'The shop opens at nine.',
      commonMistake: 'open at nine — brak końcówki -s.' }),

    TR({ id: 'xv-07', prompt: 'We did not win the match yesterday.', lead: 'We ___ the match yesterday.',
      accepted: ['lost'], skillIds: [V + 'sport', G + 'past-simple.irregular'], difficulty: 3,
      explanation: 'Przeciwieństwo „win” to „lose”; w Past Simple: lost.',
      hints: ['Potrzebujesz czasownika przeciwnego w czasie przeszłym.'],
      solution: 'We lost the match yesterday.',
      commonMistake: 'losed / didn’t won.' }),

    TR({ id: 'xv-08', prompt: 'The exam was not difficult at all.', lead: 'The exam was very ___.',
      accepted: ['easy', 'simple'], skillIds: [V + 'school'], difficulty: 2,
      explanation: 'Przeczenie „not difficult” zamieniamy na przymiotnik o przeciwnym znaczeniu: easy.',
      hints: ['Poszukaj antonimu słowa „difficult”.'],
      solution: 'The exam was very easy.',
      commonMistake: 'Pozostawienie przeczenia razem z antonimem („wasn’t easy”).' }),

    TR({ id: 'xv-09', prompt: 'My room is very untidy today.', lead: 'My room is a ___ today.',
      accepted: ['mess'], skillIds: [V + 'home'], difficulty: 4,
      explanation: 'Utarte wyrażenie: my room is a mess (bałagan).',
      hints: ['Po przedimku „a” potrzebny jest rzeczownik.'],
      solution: 'My room is a mess today.',
      commonMistake: 'is a messy — „messy” to przymiotnik.' }),

    TR({ id: 'xv-10', prompt: 'Kate rides a horse very well.', lead: 'Kate is very good ___ riding a horse.',
      accepted: ['at'], skillIds: [V + 'sport', 'grammar.prepositions.dependent'], difficulty: 3,
      explanation: 'Stały związek: be good at + rzeczownik lub forma z -ing.',
      hints: ['Po „good” zawsze ten sam przyimek.'],
      solution: 'Kate is very good at riding a horse.',
      commonMistake: 'good in riding.' }),

    TR({ id: 'xv-11', prompt: 'Can you help me, please?', lead: 'Can you do me a ___, please?',
      accepted: ['favour', 'favor'], skillIds: [V + 'collocations', 'functions.requests'], difficulty: 4,
      explanation: 'Utarty zwrot: do somebody a favour (wyświadczyć przysługę).',
      hints: ['Po „do me a…” stoi rzeczownik oznaczający przysługę.'],
      solution: 'Can you do me a favour, please?',
      commonMistake: 'make me a favour.' }),

    TR({ id: 'xv-12', prompt: 'I am sorry that I was late.', lead: 'I ___ for being late.',
      accepted: ['apologise', 'apologize', 'am sorry'], skillIds: ['functions.apologies'], difficulty: 4,
      explanation: 'Formalne przeprosiny: I apologise for + rzeczownik lub forma z -ing.',
      hints: ['Szukasz czasownika oznaczającego „przepraszać”.'],
      solution: 'I apologise for being late.',
      commonMistake: 'I apologise for be late.' }),

    TR({ id: 'xv-13', prompt: 'She has got a headache.', lead: 'Her ___ hurts.',
      accepted: ['head'], skillIds: [V + 'health'], difficulty: 3,
      explanation: 'Ból można wyrazić dwojako: have got a headache albo my head hurts.',
      hints: ['Rozbij słowo „headache” na dwie części.'],
      solution: 'Her head hurts.',
      commonMistake: 'Her headache hurts — powtórzenie znaczenia.' }),

    TR({ id: 'xv-14', prompt: 'We reserved a table for six people.', lead: 'We ___ a table for six people.',
      accepted: ['booked'], skillIds: [V + 'shopping', V + 'collocations'], difficulty: 3,
      explanation: 'reserve = book (rezerwować). Uwaga: „order” dotyczy jedzenia lub towaru.',
      hints: ['Stolik się rezerwuje — jakim czasownikiem?'],
      solution: 'We booked a table for six people.',
      commonMistake: 'ordered a table.' }),

    TR({ id: 'xv-15', prompt: 'The bus did not arrive on time.', lead: 'The bus was ___.',
      accepted: ['late', 'delayed'], skillIds: [V + 'travel'], difficulty: 3,
      explanation: '„nie przyjechał na czas” = był spóźniony: was late / was delayed.',
      hints: ['Potrzebny przymiotnik po czasowniku „was”.'],
      solution: 'The bus was late.',
      commonMistake: 'was not on time late — podwójne przeczenie.' }),

    TR({ id: 'xv-16', prompt: 'Peter is not at home at the moment.', lead: 'Peter is ___ at the moment.',
      accepted: ['out', 'away', 'not in'], skillIds: [V + 'home'], difficulty: 4,
      explanation: 'Zwrot „be out” znaczy „nie ma go w domu / wyszedł”.',
      hints: ['Krótkie słówko określające, że ktoś wyszedł.'],
      solution: 'Peter is out at the moment.',
      commonMistake: 'is outside — to znaczy „na zewnątrz budynku”, w którym się znajdujesz.' }),

    TR({ id: 'xv-17', prompt: 'He is afraid of big dogs.', lead: 'He is ___ of big dogs.',
      accepted: ['scared', 'frightened', 'terrified'], skillIds: [V + 'human'], difficulty: 3,
      explanation: 'Synonimy: afraid of = scared of = frightened of.',
      hints: ['Poszukaj synonimu słowa „afraid”.'],
      solution: 'He is scared of big dogs.',
      commonMistake: 'is scared from dogs — po „scared” stoi „of”.' }),

    TR({ id: 'xv-18', prompt: 'How much does this jacket cost?', lead: 'What is the ___ of this jacket?',
      accepted: ['price', 'cost'], skillIds: [V + 'shopping'], difficulty: 4,
      explanation: 'Pytanie o cenę można zadać dwojako: How much does it cost? albo What is the price of…?',
      hints: ['Po „the” potrzebny jest rzeczownik oznaczający cenę.'],
      solution: 'What is the price of this jacket?',
      commonMistake: 'What is the cost price — mieszanie dwóch konstrukcji.' }),

    TR({ id: 'xv-19', prompt: 'I go running every morning before school.', lead: 'I ___ jogging every morning before school.',
      accepted: ['go'], skillIds: [V + 'sport', V + 'collocations'], difficulty: 2,
      explanation: 'Z aktywnościami zakończonymi na -ing używamy czasownika go: go jogging, go swimming, go shopping.',
      hints: ['Który czasownik łączy się z formami na -ing?'],
      solution: 'I go jogging every morning.',
      commonMistake: 'do jogging / play jogging.' }),

    TR({ id: 'xv-20', prompt: 'My grandmother taught me how to bake bread.', lead: 'I ___ how to bake bread from my grandmother.',
      accepted: ['learnt', 'learned'], skillIds: [V + 'food', G + 'past-simple.irregular'], difficulty: 4,
      explanation: 'Para teach – learn: ktoś uczy (teach), a ktoś się uczy (learn). W Past Simple: taught / learnt.',
      hints: ['Zamień perspektywę: babcia uczyła, więc ty…'],
      solution: 'I learnt how to bake bread from my grandmother.',
      commonMistake: 'I teached / I learned somebody — mylenie teach z learn.' })
  ];

  ITEMS.forEach((item) => {
    BANK.QUESTIONS.push(item);
    BANK.byId[item.id] = item;
  });
})(typeof window !== 'undefined' ? window : globalThis);
