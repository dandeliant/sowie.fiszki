/* =========================================================================
   E8 English — słuchanie, część 2 (zestawy l6–l30, wszystkie autorskie)
   Dokłada zestawy do E8.content.LISTENINGS (plik data-content.js wczytaj wcześniej).

   Zasady przy dopisywaniu (oprócz tych z data-content-2.js):
   • nagranie czyta syntezator mowy przeglądarki: godziny i ceny zapisuj słowami
     („half past nine”, „forty-five pounds”), bez skrótów z kropką;
   • w dialogu osoby mówią na zmianę, a głosy zmieniają się co wypowiedź:
     `voiceHint` = głos osoby, która zaczyna ('female' / 'male'), druga dostaje
     ten drugi głos — dlatego w parze jest zawsze jedna osoba z każdym głosem;
   • dobieranie: cztery wypowiedzi („Speaker 1”…) + jedno zdanie dodatkowe;
   • zła odpowiedź też musi mieć ślad w nagraniu (zmyłka), a dobra nie może
     wynikać z samego powtórzonego słowa;
   • 45–140 wyrazów w nagraniu; po zmianach: node e8english/tools/test.mjs
   ========================================================================= */
(function (global) {
  'use strict';
  const C = global.E8.content;
  const DEF = { status: 'published', sourceType: 'authored', cefr: 'A2' };
  const GB = { accent: 'en-GB', accentLabel: '🇬🇧 British English', speed: 1, isDemoTTS: true };
  const q = (o) => Object.assign({ skillIds: [], hints: [], time: 45, section: 'listening' }, DEF, o);
  /** wybór A/B/C */
  const one = (o) => q(Object.assign({
    type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.', solution: o.options[o.answer]
  }, o));
  /** dobieranie zdań do czterech wypowiedzi */
  const match = (o) => q(Object.assign({
    type: 'match', prompt: 'Dopasuj wypowiedzi:', time: 100, primarySkillId: 'listening.speaker-matching',
    instruction: 'Wysłuchaj czterech wypowiedzi i dopasuj do każdej z nich właściwe zdanie. Jedno zdanie zostało podane dodatkowo i nie pasuje do żadnej wypowiedzi.'
  }, o));
  /** notatka z lukami */
  const note = (o) => q(Object.assign({
    type: 'cloze', time: 120, primarySkillId: 'listening.numbers-times', skillIds: ['listening.detail'],
    instruction: 'Wysłuchaj nagrania i uzupełnij notatkę. W każdą lukę wpisz jeden wyraz lub liczbę.'
  }, o));
  const add = (l) => C.LISTENINGS.push(Object.assign({}, GB, l));

  /* ------------------------------------------------------------------ l6 */
  add({
    id: 'l-sports-centre', title: 'Automatyczna sekretarka: centrum sportu', voiceHint: 'female',
    topicSkills: ['vocabulary.sport'],
    script: [{ spk: 'Message', text: "Hello, and thank you for calling Riverside Sports Centre. We are open from seven in the morning until ten at night, Monday to Saturday. On Sundays we close at six. The swimming pool is closed this week, because we are repairing the changing rooms, but the gym and the tennis courts are open as usual. If you want to play tennis, please choose a time on our website. We don't take bookings by phone any more. To speak to somebody at the desk, please hold the line." }],
    questions: [
      one({ id: 'l6-q1', prompt: 'What time does the sports centre close on Sundays?',
        options: ['at 6 p.m.', 'at 7 p.m.', 'at 10 p.m.'], answer: 0,
        primarySkillId: 'listening.numbers-times', difficulty: 2,
        explanation: '„On Sundays we close at six.” Dziesiąta wieczorem dotyczy dni od poniedziałku do soboty.',
        hints: ['Niedziela ma inne godziny niż reszta tygodnia.'],
        commonMistake: 'Zaznaczenie godziny zamknięcia z pozostałych dni.' }),
      one({ id: 'l6-q2', prompt: 'What can’t people do at the centre this week?',
        options: ['play tennis', 'go to the gym', 'swim'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„The swimming pool is closed this week” — nie można pływać. Siłownia i korty są „open as usual”.',
        hints: ['Które miejsce jest „closed”, a które „open as usual”?'],
        commonMistake: 'Zapamiętanie wszystkich nazw miejsc bez słów „closed” i „open”.' }),
      one({ id: 'l6-q3', prompt: 'How can people book a tennis court?',
        options: ['by phone', 'online', 'at the desk'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„please choose a time on our website. We don’t take bookings by phone any more.”',
        hints: ['„any more” znaczy, że kiedyś tak było, ale teraz już nie.'],
        commonMistake: 'Wybór telefonu, bo słowo „phone” pada w nagraniu.' })
    ]
  });

  /* ------------------------------------------------------------------ l7 */
  add({
    id: 'l-cafe-order', title: 'Zamówienie w kawiarni', voiceHint: 'female',
    topicSkills: ['vocabulary.food'],
    script: [
      { spk: 'Waitress', text: "Hi there! Are you ready to order?" },
      { spk: 'Customer', text: "Yes, please. Can I have the tomato soup?" },
      { spk: 'Waitress', text: "I'm sorry, we've just sold the last bowl. We've got mushroom soup, or you could have a baked potato with cheese." },
      { spk: 'Customer', text: "I don't really like mushrooms. The potato sounds good. And a glass of apple juice, please." },
      { spk: 'Waitress', text: "With ice?" },
      { spk: 'Customer', text: "No, thanks. I've got a sore throat. Oh, and how much is the carrot cake?" },
      { spk: 'Waitress', text: "It's three pounds fifty, but today it's free with a hot drink." },
      { spk: 'Customer', text: "Really? Then I'll have a hot chocolate instead of the juice. And the cake, of course!" }
    ],
    questions: [
      one({ id: 'l7-q1', prompt: 'What does the customer order as the main dish?',
        options: ['tomato soup', 'mushroom soup', 'a potato'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: 'Zupy pomidorowej już nie ma („we’ve just sold the last bowl”), grzybów klient nie lubi, więc: „The potato sounds good.”',
        hints: ['Pierwsze zamówienie jest niemożliwe. Dlaczego?'],
        commonMistake: 'Wybór pierwszego dania, o które prosi klient.' }),
      one({ id: 'l7-q2', prompt: 'What is the customer going to drink?',
        options: ['cold apple juice', 'hot chocolate', 'water with ice'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„I’ll have a hot chocolate instead of the juice” — klient zmienia zdanie na końcu rozmowy.',
        hints: ['Słuchaj do końca: słowo „instead” oznacza zmianę.'],
        commonMistake: 'Zaznaczenie soku, zanim klient zmieni zdanie.' }),
      one({ id: 'l7-q3', prompt: 'How much will the customer pay for the cake?',
        options: ['nothing', '£3.50', 'half of the normal price'], answer: 0,
        primarySkillId: 'listening.numbers-times', difficulty: 4,
        explanation: '„today it’s free with a hot drink” — klient bierze gorącą czekoladę, więc ciasto ma za darmo.',
        hints: ['Dlaczego klient nagle chce gorący napój?'],
        commonMistake: 'Podanie ceny z nagrania bez połączenia jej z promocją.' })
    ]
  });

  /* ------------------------------------------------------------------ l8 */
  add({
    id: 'l-lost-bag', title: 'Biuro rzeczy znalezionych', voiceHint: 'male',
    topicSkills: ['vocabulary.travel'],
    script: [
      { spk: 'Man', text: "Lost property office, good morning. How can I help?" },
      { spk: 'Girl', text: "Good morning. I left my rucksack on the number twelve bus yesterday afternoon." },
      { spk: 'Man', text: "What does it look like?" },
      { spk: 'Girl', text: "It's dark green, and there's a small plastic dinosaur on the zip." },
      { spk: 'Man', text: "Let me see. I've got a dark green one here, too, but I can't see any dinosaur. What was inside?" },
      { spk: 'Girl', text: "My gym clothes, a library book and an umbrella. Luckily, my purse was in my pocket." },
      { spk: 'Man', text: "Hm, this one is full of school books, so it isn't yours. The drivers bring more things at about eleven. Can you ring me again then?" },
      { spk: 'Girl', text: "I've got lessons until two. Can I come to your office after that?" },
      { spk: 'Man', text: "Of course. We're open until four." }
    ],
    questions: [
      one({ id: 'l8-q1', prompt: 'How is the girl’s rucksack different from the one in the office?',
        options: ['It is another colour.', 'It has a toy on it.', 'It is full of school books.'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: 'Oba są ciemnozielone, ale na plecaku dziewczyny jest „a small plastic dinosaur on the zip”.',
        hints: ['Czego nie widzi pracownik biura na plecaku, który ma przed sobą?'],
        commonMistake: 'Przypisanie książek szkolnych do niewłaściwego plecaka.' }),
      one({ id: 'l8-q2', prompt: 'What did the girl NOT lose?',
        options: ['her purse', 'her gym clothes', 'her umbrella'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„Luckily, my purse was in my pocket.” — portmonetka była w kieszeni, nie w plecaku.',
        hints: ['Na co wskazuje słowo „Luckily”?'],
        commonMistake: 'Pominięcie „NOT” w pytaniu.' }),
      one({ id: 'l8-q3', prompt: 'What will the girl probably do next?',
        options: ['ring the office at eleven', 'talk to the bus driver', 'visit the office after school'], answer: 2,
        primarySkillId: 'listening.intention', difficulty: 3,
        explanation: 'O jedenastej ma lekcje, więc pyta: „Can I come to your office after that?”, a pracownik się zgadza.',
        hints: ['Czy dziewczyna może zadzwonić o jedenastej?'],
        commonMistake: 'Wybór propozycji pracownika, na którą dziewczyna nie ma czasu.' })
    ]
  });

  /* ------------------------------------------------------------------ l9 */
  add({
    id: 'l-speakers-cooking', title: 'Cztery osoby o gotowaniu', voiceHint: 'female', format: 'dobieranie',
    topicSkills: ['vocabulary.food'],
    script: [
      { spk: 'Speaker 1', text: "I never follow a recipe. I just open the fridge, take whatever is there and see what happens. Sometimes it's delicious, and sometimes the dog gets it." },
      { spk: 'Speaker 2', text: "I'm allergic to nuts, so I have to check every label in the shop. That's the main reason why I started making my own snacks." },
      { spk: 'Speaker 3', text: "In our house everybody makes dinner on a different day. Mine is Tuesday. My brother always chooses the easiest thing in the world: toast!" },
      { spk: 'Speaker 4', text: "Last year I could only boil an egg. Then I joined a cooking club, and last week I made three different dishes for my parents' anniversary." }
    ],
    questions: [
      match({ id: 'l9-q1',
        pairs: [
          { l: 'Speaker 1', r: 'This person likes to experiment in the kitchen.' },
          { l: 'Speaker 2', r: 'This person cooks because of a health problem.' },
          { l: 'Speaker 3', r: 'This person’s family shares the cooking.' },
          { l: 'Speaker 4', r: 'This person has made a lot of progress.' }
        ],
        extraOptions: ['This person wants to become a professional cook.'],
        difficulty: 3,
        explanation: '1: „I never follow a recipe” → eksperymenty. 2: „allergic to nuts” → zdrowie. 3: „everybody makes dinner on a different day” → podział pracy. 4: od „I could only boil an egg” do trzech dań → postępy.',
        hints: ['Przy ostatniej osobie porównaj „last year” i „last week”.', 'Nikt nie mówi o swoim przyszłym zawodzie.'],
        solution: '1 – eksperymentuje, 2 – alergia, 3 – gotuje cała rodzina, 4 – duże postępy.',
        commonMistake: 'Wybór zdania o zawodzie kucharza przez słowa „cooking club”.' })
    ]
  });

  /* ----------------------------------------------------------------- l10 */
  add({
    id: 'l-weather-forecast', title: 'Prognoza pogody na weekend', voiceHint: 'male',
    topicSkills: ['vocabulary.nature'],
    script: [{ spk: 'Presenter', text: "And now the weekend weather. Saturday will start with thick fog in the north, so be careful if you're driving early. By midday the fog will disappear and we'll see plenty of sunshine, with temperatures of around nineteen degrees. Enjoy it while you can! On Sunday strong winds will bring rain from the west, and it will feel much colder, with only eleven degrees. If you're planning a picnic, you know which day to choose. The rain will stop on Monday morning, just in time for school." }],
    questions: [
      one({ id: 'l10-q1', prompt: 'What can be a problem for drivers early on Saturday?',
        options: ['strong wind', 'heavy rain', 'fog'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„Saturday will start with thick fog in the north, so be careful if you’re driving early.”',
        hints: ['Co znaczy „be careful”?'],
        commonMistake: 'Przeniesienie wiatru i deszczu z niedzieli na sobotę.' }),
      one({ id: 'l10-q2', prompt: 'What will the temperature be on Sunday?',
        options: ['9°C', '11°C', '19°C'], answer: 1,
        primarySkillId: 'listening.numbers-times', difficulty: 2,
        explanation: '„only eleven degrees”. Dziewiętnaście stopni będzie w sobotę.',
        hints: ['Niedziela będzie zimniejsza od soboty.'],
        commonMistake: 'Zaznaczenie pierwszej usłyszanej liczby.' }),
      one({ id: 'l10-q3', prompt: 'Which day is best for a picnic?',
        options: ['Saturday', 'Sunday', 'Monday'], answer: 0,
        primarySkillId: 'listening.gist', difficulty: 3,
        explanation: 'W sobotę będzie „plenty of sunshine”, a w niedzielę wiatr i deszcz. Prezenter mówi: „you know which day to choose”.',
        hints: ['Prezenter nie podaje dnia wprost. Porównaj pogodę.'],
        commonMistake: 'Wybór niedzieli, bo o pikniku mowa zaraz po niej.' })
    ]
  });

  /* ----------------------------------------------------------------- l11 */
  add({
    id: 'l-note-concert', title: 'Wiadomość o szkolnym koncercie', voiceHint: 'female', format: 'notatka z lukami',
    topicSkills: ['vocabulary.culture'],
    script: [{ spk: 'Mrs Walker', text: "Hi Sam, it's Mrs Walker, the music teacher. I've got some news about the school concert. It won't be in the sports hall, because that's too noisy. We're going to play in the library. The concert starts at six, but I'd like the band to be there at quarter past five. Please wear a white shirt and black trousers. You don't have to bring your guitar stand, we've got enough of them. But please take some water with you, because it gets hot under the lights. See you there!" }],
    questions: [
      note({ id: 'l11-q1',
        text: 'SCHOOL CONCERT\nPlace: the {1}\nThe band must be there at {2}.\nClothes: a {3} shirt and black trousers\nI must bring: some {4}',
        gaps: [
          { accepted: ['library', 'school library'] },
          { accepted: ['5.15', '5:15', '17.15', '17:15', '05:15', 'quarter past five', 'a quarter past five', '5.15 p.m.', '5.15 pm', '5:15 pm'] },
          { accepted: ['white'] },
          { accepted: ['water'] }
        ],
        difficulty: 4,
        explanation: 'Koncert nie będzie w sali sportowej („We’re going to play in the library”). Zespół ma być „at quarter past five”, a nie o szóstej. Stojak na gitarę zostaje w domu, potrzebna jest woda.',
        hints: ['Padają dwie godziny: początek koncertu i godzina dla zespołu.', '„You don’t have to bring…” mówi o rzeczy, której nie trzeba brać.'],
        solution: 'the library · at 5.15 · a white shirt · some water',
        commonMistake: 'Zapisanie pierwszego usłyszanego miejsca i godziny rozpoczęcia koncertu.' })
    ]
  });

  /* ----------------------------------------------------------------- l12 */
  add({
    id: 'l-new-neighbour', title: 'Nowa sąsiadka', voiceHint: 'female',
    topicSkills: ['vocabulary.human', 'vocabulary.home'],
    script: [
      { spk: 'Mia', text: "Have you met the new girl from number nine yet?" },
      { spk: 'Ethan', text: "The tall one with short hair? Yes, I helped her family carry some boxes on Saturday. Her name's Rosa." },
      { spk: 'Mia', text: "What's she like? She looked so serious in the lift this morning. She didn't even say hello." },
      { spk: 'Ethan', text: "Oh, she's just shy. When we started talking about music, she couldn't stop! She plays the drums." },
      { spk: 'Mia', text: "The drums? In our building? Poor Mr Harris downstairs!" },
      { spk: 'Ethan', text: "Don't worry, she practises at school. Actually, she's looking for people to start a band. And you play the bass." },
      { spk: 'Mia', text: "I do! Maybe I'll knock on her door this evening." }
    ],
    questions: [
      one({ id: 'l12-q1', prompt: 'How did Ethan meet Rosa?',
        options: ['They were in the lift together.', 'He helped when she was moving in.', 'He heard her music.'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„I helped her family carry some boxes on Saturday” — Ethan pomagał przy przeprowadzce. W windzie spotkała ją Mia.',
        hints: ['Kto z tej dwójki widział Rosę w windzie?'],
        commonMistake: 'Pomylenie tego, co spotkało Mię, z tym, co spotkało Ethana.' }),
      one({ id: 'l12-q2', prompt: 'What does Ethan think about Rosa?',
        options: ['She is quiet with new people.', 'She is unfriendly to her neighbours.', 'She is too noisy.'], answer: 0,
        primarySkillId: 'listening.gist', difficulty: 3,
        explanation: '„she’s just shy” — Rosa jest nieśmiała, a gdy rozmowa zeszła na muzykę, „she couldn’t stop”.',
        hints: ['Co znaczy „shy”?'],
        commonMistake: 'Wybór opinii Mii zamiast opinii Ethana.' }),
      one({ id: 'l12-q3', prompt: 'Why does Mia want to visit Rosa?',
        options: ['to ask her to play more quietly', 'to help her with the boxes', 'to talk about making music together'], answer: 2,
        primarySkillId: 'listening.intention', difficulty: 4,
        explanation: 'Rosa szuka ludzi „to start a band”, a Mia gra na basie („I do!”), dlatego chce do niej zapukać.',
        hints: ['Co Mia i Rosa mają wspólnego?'],
        commonMistake: 'Myślenie, że Mia idzie się poskarżyć, bo wcześniej żartowała z perkusji.' })
    ]
  });

  /* ----------------------------------------------------------------- l13 */
  add({
    id: 'l-at-the-doctor', title: 'U lekarki', voiceHint: 'female',
    topicSkills: ['vocabulary.health', 'vocabulary.sport'],
    script: [
      { spk: 'Doctor', text: "Hello, Oscar. What's the matter?" },
      { spk: 'Oscar', text: "My foot hurts. I fell off my skateboard on Tuesday. I thought it was nothing, but this morning I couldn't put my shoe on." },
      { spk: 'Doctor', text: "Let me have a look. Can you move it? Good. It isn't broken, but you need to rest it." },
      { spk: 'Oscar', text: "Do I have to stay in bed?" },
      { spk: 'Doctor', text: "No, but don't do any sport for two weeks. Put some ice on your foot three times a day, and keep your leg up when you're sitting." },
      { spk: 'Oscar', text: "Two weeks? But our basketball final is on Friday!" },
      { spk: 'Doctor', text: "Then you can shout for your team from a chair. And Oscar, were you wearing a helmet on Tuesday?" },
      { spk: 'Oscar', text: "Of course. My mum doesn't let me out without it." }
    ],
    questions: [
      one({ id: 'l13-q1', prompt: 'What happened to Oscar on Tuesday?',
        options: ['He had an accident on his skateboard.', 'He broke his leg during a match.', 'He hit his head.'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„I fell off my skateboard on Tuesday.” Lekarka mówi też: „It isn’t broken”.',
        hints: ['Co znaczy „fall off”?'],
        commonMistake: 'Łączenie urazu z meczem koszykówki, który dopiero będzie.' }),
      one({ id: 'l13-q2', prompt: 'What does the doctor tell Oscar to do?',
        options: ['stay in bed for two weeks', 'put something cold on his foot', 'wear bigger shoes'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„Put some ice on your foot three times a day” — lód to „something cold”. Na pytanie o leżenie w łóżku lekarka odpowiada „No”.',
        hints: ['Lekarka radzi położyć na stopę „ice”.'],
        commonMistake: 'Połączenie „two weeks” z leżeniem w łóżku.' }),
      one({ id: 'l13-q3', prompt: 'What can Oscar do at the basketball final?',
        options: ['play for a short time', 'play if he wears a helmet', 'watch his team'], answer: 2,
        primarySkillId: 'listening.intention', difficulty: 4,
        explanation: '„you can shout for your team from a chair” — może kibicować na siedząco, ale nie może grać.',
        hints: ['Ile dni ma trwać przerwa od sportu?', 'Co się robi na meczu, siedząc na krześle?'],
        commonMistake: 'Nieodczytanie żartobliwej odpowiedzi lekarki.' })
    ]
  });

  /* ----------------------------------------------------------------- l14 */
  add({
    id: 'l-young-beekeeper', title: 'Wywiad: pszczoły na dachu szkoły', voiceHint: 'female',
    topicSkills: ['vocabulary.nature', 'vocabulary.work'],
    script: [
      { spk: 'Host', text: "My guest today is Theo, who is sixteen and keeps bees on the roof of his school. Theo, were you afraid at first?" },
      { spk: 'Theo', text: "Terrified! When I was six, a bee stung me, and for years I ran away from every insect. Then a beekeeper visited our school and I tried on his special suit. Inside it I felt completely safe." },
      { spk: 'Host', text: "How much honey do you get?" },
      { spk: 'Theo', text: "About thirty jars a year. We sell most of them at the school fair and buy new plants with the money. One jar isn't for sale, though. My gran gets it." },
      { spk: 'Host', text: "And what's the most important thing you've learnt?" },
      { spk: 'Theo', text: "To move slowly. Bees don't like people who hurry. I'm calmer now, even before tests." }
    ],
    questions: [
      one({ id: 'l14-q1', prompt: 'What helped Theo to stop being afraid of bees?',
        options: ['wearing special clothes', 'eating honey', 'talking to his gran'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„I tried on his special suit. Inside it I felt completely safe.” — „suit” to tu ubranie ochronne.',
        hints: ['W czym Theo poczuł się bezpiecznie?'],
        commonMistake: 'Wybór osoby lub rzeczy z końca rozmowy.' }),
      one({ id: 'l14-q2', prompt: 'What does the school do with the money from the honey?',
        options: ['It gives it to charity.', 'It buys more jars.', 'It buys plants.'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„We sell most of them at the school fair and buy new plants with the money.”',
        hints: ['Szukaj czasownika „buy”.'],
        commonMistake: 'Mylenie tego, co się sprzedaje (jars), z tym, co się kupuje (plants).' }),
      one({ id: 'l14-q3', prompt: 'How has Theo changed since he started keeping bees?',
        options: ['He gets better marks.', 'He is more relaxed.', 'He does everything faster.'], answer: 1,
        primarySkillId: 'listening.gist', difficulty: 3,
        explanation: '„I’m calmer now, even before tests.” — „calmer” i „more relaxed” znaczą: spokojniejszy.',
        hints: ['Jakich ludzi nie lubią pszczoły?'],
        commonMistake: 'Wybór ocen, bo pada słowo „tests”.' })
    ]
  });

  /* ----------------------------------------------------------------- l15 */
  add({
    id: 'l-speakers-late', title: 'Cztery osoby o spóźnieniu', voiceHint: 'male', format: 'dobieranie',
    topicSkills: ['vocabulary.travel', 'functions.apologies'],
    script: [
      { spk: 'Speaker 1', text: "My alarm rang at seven and I switched it off. The next thing I remember is my sister shouting that it was half past eight." },
      { spk: 'Speaker 2', text: "I was already at the bus stop when I looked down and saw that I was wearing two different shoes. I couldn't go to school like that!" },
      { spk: 'Speaker 3', text: "The bridge near my house is closed this week. I tried another road, and ten minutes later I was in a street that I'd never seen before." },
      { spk: 'Speaker 4', text: "There was an old man with two heavy suitcases at the station. I carried them to his platform, and that's how I missed my own train." }
    ],
    questions: [
      match({ id: 'l15-q1', instruction: 'Cztery osoby mówią, dlaczego się spóźniły. Wysłuchaj ich i dopasuj do każdej wypowiedzi właściwe zdanie. Jedno zdanie zostało podane dodatkowo.',
        pairs: [
          { l: 'Speaker 1', r: 'This person fell asleep again.' },
          { l: 'Speaker 2', r: 'This person had to go back home.' },
          { l: 'Speaker 3', r: 'This person got lost.' },
          { l: 'Speaker 4', r: 'This person helped a stranger.' }
        ],
        extraOptions: ['This person’s bus broke down.'],
        difficulty: 4,
        explanation: '1: budzik wyłączony o siódmej, pobudka o 8.30 → znów sen. 2: dwa różne buty na przystanku → powrót do domu. 3: „a street that I’d never seen before” → zgubienie drogi. 4: walizki obcego pana → pomoc.',
        hints: ['Żadna osoba nie mówi o zepsutym autobusie.', 'Pomyśl, co trzeba zrobić, gdy ma się na nogach dwa różne buty.'],
        solution: '1 – zaśnięcie, 2 – powrót do domu, 3 – zgubienie drogi, 4 – pomoc nieznajomemu.',
        commonMistake: 'Dobranie zepsutego autobusu do osoby, która mówi o przystanku („bus stop”).' })
    ]
  });

  /* ----------------------------------------------------------------- l16 */
  add({
    id: 'l-present-for-dad', title: 'Prezent dla taty', voiceHint: 'female',
    topicSkills: ['vocabulary.shopping', 'vocabulary.family-social'],
    script: [
      { spk: 'Chloe', text: "Dad's birthday is on Monday. Have you got any ideas?" },
      { spk: 'Ben', text: "What about a scarf? His old one has got holes in it." },
      { spk: 'Chloe', text: "We gave him a scarf last year. He lost it, remember?" },
      { spk: 'Ben', text: "True. A book, then? There's a new one about the history of cycling." },
      { spk: 'Chloe', text: "He'd love that. How much is it?" },
      { spk: 'Ben', text: "Twenty-two pounds. I've got twelve." },
      { spk: 'Chloe', text: "And I've got nine. We need one more pound. I'll ask Grandma, she won't say no." },
      { spk: 'Ben', text: "Great. And let's bake him a cake." },
      { spk: 'Chloe', text: "You do that, and I'll wrap the present. My last cake was as hard as a brick!" }
    ],
    questions: [
      one({ id: 'l16-q1', prompt: 'What are they going to buy for their dad?',
        options: ['a scarf', 'something to read', 'something for his bike'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: 'Wybierają „a book (…) about the history of cycling” — to książka, choć o rowerach.',
        hints: ['Czy „cycling” to tu prezent, czy temat?'],
        commonMistake: 'Wybór roweru przez słowo „cycling”.' }),
      one({ id: 'l16-q2', prompt: 'How much money have Chloe and Ben got together?',
        options: ['£12', '£22', '£21'], answer: 2,
        primarySkillId: 'listening.numbers-times', difficulty: 4,
        explanation: 'Ben ma dwanaście funtów, Chloe dziewięć: 12 + 9 = 21. Do ceny £22 brakuje „one more pound”.',
        hints: ['Dodaj dwie kwoty albo odejmij od ceny to, czego brakuje.'],
        commonMistake: 'Zaznaczenie ceny książki zamiast sumy, którą mają.' }),
      one({ id: 'l16-q3', prompt: 'What is Chloe going to do?',
        options: ['prepare the present', 'make a cake', 'buy the present alone'], answer: 0,
        primarySkillId: 'listening.intention', difficulty: 3,
        explanation: '„You do that, and I’ll wrap the present.” — Ben piecze ciasto, a Chloe pakuje prezent.',
        hints: ['Dlaczego Chloe nie chce piec?'],
        commonMistake: 'Przypisanie ciasta Chloe, bo to ona o nim opowiada na końcu.' })
    ]
  });

  /* ----------------------------------------------------------------- l17 */
  add({
    id: 'l-castle-tour', title: 'Przewodniczka w zamku', voiceHint: 'female',
    topicSkills: ['vocabulary.culture', 'vocabulary.travel'],
    script: [{ spk: 'Guide', text: "Welcome to Stonebridge Castle. My name's Hannah and I'm your guide. Before we start, a few things. The tour takes about an hour and we'll walk up a lot of steps, so I hope your shoes are comfortable. You can take photos everywhere except in the painting room, because the light is bad for the old pictures. We'll finish in the kitchen, where you can try some bread made from a four-hundred-year-old recipe. The gift shop is closed today, I'm afraid, but you can buy postcards at the ticket office. Right, please follow me to the tower!" }],
    questions: [
      one({ id: 'l17-q1', prompt: 'Where mustn’t visitors take photos?',
        options: ['in the old kitchen', 'at the top of the tower', 'near the paintings'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„You can take photos everywhere except in the painting room” — „except” znaczy „oprócz”.',
        hints: ['Co znaczy „except”?'],
        commonMistake: 'Usłyszenie tylko „You can take photos everywhere”.' }),
      one({ id: 'l17-q2', prompt: 'What can visitors do at the end of the tour?',
        options: ['taste something', 'learn how to bake bread', 'visit the gift shop'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„We’ll finish in the kitchen, where you can try some bread” — „try” znaczy tu spróbować, czyli „taste”.',
        hints: ['Co się robi z chlebem, który ktoś daje do spróbowania?'],
        commonMistake: 'Zrozumienie „recipe” jako zapowiedzi lekcji pieczenia.' }),
      one({ id: 'l17-q3', prompt: 'Where will the group go first?',
        options: ['to the ticket office', 'to the tower', 'to the kitchen'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: 'Ostatnie zdanie: „please follow me to the tower!” — „follow me” znaczy „proszę za mną”.',
        hints: ['Początek trasy jest podany na samym końcu.'],
        commonMistake: 'Wybór miejsca, o którym przewodniczka mówi najwcześniej.' })
    ]
  });

  /* ----------------------------------------------------------------- l18 */
  add({
    id: 'l-note-spanish', title: 'Wiadomość ze szkoły językowej', voiceHint: 'male', format: 'notatka z lukami',
    topicSkills: ['vocabulary.school'],
    script: [{ spk: 'Message', text: "Good morning. This is a message for Julia. I'm calling from the Lingua language school about your Spanish course. The Monday group is full, so we've put you in the Wednesday group. Your first lesson is on the seventh of October, at half past four. It's in room eleven, on the second floor. You don't need to buy a book, because your teacher will give you one. Just bring a notebook. If you have any questions, please send us an email. Goodbye." }],
    questions: [
      note({ id: 'l18-q1',
        text: 'SPANISH COURSE\nDay: {1}\nFirst lesson: 7 October, at {2}\nRoom number: {3}\nI must bring: a {4}',
        gaps: [
          { accepted: ['Wednesday', 'Wednesdays'] },
          { accepted: ['4.30', '4:30', '16.30', '16:30', '04:30', 'half past four', '4.30 p.m.', '4.30 pm', '4:30 pm'] },
          { accepted: ['11', 'eleven'] },
          { accepted: ['notebook'] }
        ],
        difficulty: 3,
        explanation: 'Grupa poniedziałkowa jest pełna, więc „the Wednesday group”. Godzina: „half past four” = 4.30. Sala „room eleven”, a przynieść trzeba „a notebook”, bo książkę da nauczyciel.',
        hints: ['„half past four” to pół godziny PO czwartej.', 'Padają dwa dni tygodnia, ale jeden odpada.'],
        solution: 'Wednesday · 4.30 · room 11 · a notebook',
        commonMistake: 'Zapisanie 3.30 zamiast 4.30, bo po polsku mówimy „wpół do piątej”.' })
    ]
  });

  /* ----------------------------------------------------------------- l19 */
  add({
    id: 'l-school-project', title: 'Rozmowa o projekcie z geografii', voiceHint: 'male',
    topicSkills: ['vocabulary.school'],
    script: [
      { spk: 'Dylan', text: "Hi Zoe, have you started the geography project?" },
      { spk: 'Zoe', text: "I've finished the map. You said you'd write about the animals." },
      { spk: 'Dylan', text: "I know, I know. But my laptop isn't working, so I haven't written a word." },
      { spk: 'Zoe', text: "Dylan! We're showing it to the class on Thursday!" },
      { spk: 'Dylan', text: "That's why I'm calling. Can I come to your place and use your computer?" },
      { spk: 'Zoe', text: "I'm looking after my brother today, and he never stops talking. Let's meet in the school library tomorrow. There are computers there." },
      { spk: 'Dylan', text: "Good idea. I'll bring some photos of wild horses. My uncle took them in Mongolia." },
      { spk: 'Zoe', text: "Real photos? Wow! Nobody else will have anything like that." }
    ],
    questions: [
      one({ id: 'l19-q1', prompt: 'Why is Dylan calling Zoe?',
        options: ['He needs her help.', 'He has finished his part.', 'He wants to change the topic.'], answer: 0,
        primarySkillId: 'listening.intention', difficulty: 2,
        explanation: 'Laptop Dylana nie działa, więc pyta: „Can I come to your place and use your computer?”',
        hints: ['Co jest po słowach „That’s why I’m calling”?'],
        commonMistake: 'Pomylenie części Zoe (gotowa mapa) z częścią Dylana.' }),
      one({ id: 'l19-q2', prompt: 'Where are they going to work together?',
        options: ['at Zoe’s house', 'at Dylan’s house', 'at school'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„Let’s meet in the school library tomorrow.” U Zoe się nie da, bo opiekuje się ona bratem.',
        hints: ['Zoe odrzuca pierwszy pomysł i podaje swój.'],
        commonMistake: 'Zaznaczenie pierwszej propozycji, na którą Zoe się nie zgadza.' }),
      one({ id: 'l19-q3', prompt: 'What does Zoe think about the photos?',
        options: ['They are too old for the project.', 'They will make the project special.', 'They are difficult to find in a library.'], answer: 1,
        primarySkillId: 'listening.gist', difficulty: 4,
        explanation: '„Wow! Nobody else will have anything like that.” — dzięki zdjęciom ich projekt będzie wyjątkowy.',
        hints: ['Co znaczy „nobody else”?'],
        commonMistake: 'Zrozumienie „Nobody else will have…” jako krytyki.' })
    ]
  });

  /* ----------------------------------------------------------------- l20 */
  add({
    id: 'l-holiday-job', title: 'Rozmowa o pracę w parku zwierząt', voiceHint: 'female',
    topicSkills: ['vocabulary.work'],
    script: [
      { spk: 'Manager', text: "So, Adam, why would you like to work at our animal park?" },
      { spk: 'Adam', text: "Because I love animals. I've got a rabbit and two parrots at home." },
      { spk: 'Manager', text: "Lovely. But this job is at the main gate, you know. You'll check tickets and answer questions. You won't be with the animals." },
      { spk: 'Adam', text: "That's fine. I'm good with people, too. Last summer I helped in my aunt's shop." },
      { spk: 'Manager', text: "Good. We need somebody on Saturdays and Sundays, from nine to three. Is that a problem?" },
      { spk: 'Adam', text: "I play handball on Saturdays, but only in the evening, so no, not at all." },
      { spk: 'Manager', text: "Great. The pay is eight pounds an hour, and you'll get a free lunch. Could you start next weekend?" },
      { spk: 'Adam', text: "I can start tomorrow if you want!" }
    ],
    questions: [
      one({ id: 'l20-q1', prompt: 'What will Adam do in this job?',
        options: ['feed the animals', 'work with visitors', 'sell things in a shop'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„You’ll check tickets and answer questions. You won’t be with the animals.” — to praca z gośćmi parku.',
        hints: ['Czyje bilety będzie sprawdzać Adam?'],
        commonMistake: 'Wybór zwierząt, bo to „animal park”, a Adam je lubi.' }),
      one({ id: 'l20-q2', prompt: 'When does Adam play handball?',
        options: ['before work', 'on Sundays', 'after work'], answer: 2,
        primarySkillId: 'listening.numbers-times', difficulty: 4,
        explanation: 'Praca trwa „from nine to three”, a trening jest „only in the evening”, czyli po pracy.',
        hints: ['Porównaj godziny pracy z porą treningu.'],
        commonMistake: 'Założenie, że praca i trening się pokrywają, bo oba są w sobotę.' }),
      one({ id: 'l20-q3', prompt: 'How does Adam feel about the job?',
        options: ['He can’t wait to begin.', 'He is worried about the hours.', 'He is unhappy about the pay.'], answer: 0,
        primarySkillId: 'listening.intention', difficulty: 3,
        explanation: 'Na pytanie o następny weekend odpowiada: „I can start tomorrow if you want!” — bardzo mu zależy.',
        hints: ['Kiedy Adam mógłby zacząć?'],
        commonMistake: 'Uznanie zdania o treningu za obawę.' })
    ]
  });

  /* ----------------------------------------------------------------- l21 */
  add({
    id: 'l-airport', title: 'Ogłoszenie na lotnisku', voiceHint: 'male',
    topicSkills: ['vocabulary.travel'],
    script: [{ spk: 'Announcement', text: "This is an announcement for passengers travelling to Lisbon. We are sorry, but your plane is still in Madrid because of a storm there. It will arrive here at about twenty to six, and we hope that you will leave at half past six. You can get a free sandwich and a drink at the café opposite gate nine. Please take your boarding card with you, because you will need to show it there. Your gate has not changed. It is still gate fifteen. Thank you for your patience." }],
    questions: [
      one({ id: 'l21-q1', prompt: 'What time will the passengers probably leave for Lisbon?',
        options: ['at 5.40', 'at 6.20', 'at 6.30'], answer: 2,
        primarySkillId: 'listening.numbers-times', difficulty: 3,
        explanation: '„we hope that you will leave at half past six” = 6.30. O 5.40 („twenty to six”) samolot dopiero przyleci.',
        hints: ['Jedna godzina to przylot, a druga to odlot.'],
        commonMistake: 'Zaznaczenie godziny przylotu samolotu.' }),
      one({ id: 'l21-q2', prompt: 'Why is the plane late?',
        options: ['because of bad weather', 'because the gate has changed', 'because of a technical problem'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„your plane is still in Madrid because of a storm there” — „storm” to burza, czyli zła pogoda.',
        hints: ['Co znaczy „storm”?'],
        commonMistake: 'Wybór zmiany wyjścia, choć nagranie mówi „has not changed”.' }),
      one({ id: 'l21-q3', prompt: 'What do passengers need if they want free food?',
        options: ['some money', 'a boarding card', 'a passport or ID card'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„Please take your boarding card with you, because you will need to show it there.” — „there” to kawiarnia.',
        hints: ['Co trzeba pokazać w kawiarni?'],
        commonMistake: 'Wybór paszportu, bo kojarzy się z lotniskiem.' })
    ]
  });

  /* ----------------------------------------------------------------- l22 */
  add({
    id: 'l-speakers-sport', title: 'Cztery osoby o swoim sporcie', voiceHint: 'female', format: 'dobieranie',
    topicSkills: ['vocabulary.sport'],
    script: [
      { spk: 'Speaker 1', text: "When I'm running, I don't think about school, marks or problems. I come home tired, but my head is clear and I sleep really well." },
      { spk: 'Speaker 2', text: "To be honest, I'm not very good at volleyball. I go because my three best mates are in the team, and we always eat pizza together after training." },
      { spk: 'Speaker 3', text: "My doctor said my back would hurt less if I swam twice a week. She was right! I hated it at first, and now I can't imagine my week without it." },
      { spk: 'Speaker 4', text: "My mum was a judo champion, and so was my grandfather. There are more medals than plates in our house! I won my first one when I was seven." }
    ],
    questions: [
      match({ id: 'l22-q1',
        pairs: [
          { l: 'Speaker 1', r: 'Sport helps this person to forget about everyday worries.' },
          { l: 'Speaker 2', r: 'This person trains to be with friends.' },
          { l: 'Speaker 3', r: 'This person started because of somebody’s advice.' },
          { l: 'Speaker 4', r: 'This person’s family has done this sport for years.' }
        ],
        extraOptions: ['This person had to stop training after an accident.'],
        difficulty: 3,
        explanation: '1: „I don’t think about school, marks or problems”. 2: „my three best mates are in the team” (mates = koledzy). 3: „My doctor said…” → rada. 4: mama i dziadek byli mistrzami → tradycja w rodzinie.',
        hints: ['„mates” to potocznie „friends”.', 'Czy ktoś przestał trenować?'],
        solution: '1 – odpoczynek od zmartwień, 2 – przyjaciele, 3 – rada lekarki, 4 – rodzinna tradycja.',
        commonMistake: 'Dobranie zdania o wypadku do osoby, którą bolały plecy.' })
    ]
  });

  /* ----------------------------------------------------------------- l23 */
  add({
    id: 'l-film-talk', title: 'Rozmowa po filmie', voiceHint: 'female',
    topicSkills: ['vocabulary.culture', 'functions.opinions'],
    script: [
      { spk: 'Grace', text: "So, what did you think of the film?" },
      { spk: 'Leo', text: "Hm. The trailer was better, if you ask me. All the good jokes were already in the trailer!" },
      { spk: 'Grace', text: "That's true. But the ending was brilliant. I didn't expect it at all." },
      { spk: 'Leo', text: "I did! After ten minutes I knew that the old man was her father." },
      { spk: 'Grace', text: "Well, you're clever. And what about the music?" },
      { spk: 'Leo', text: "OK, the music was great. I'm going to listen to it again at home. But next time I'm choosing the film." },
      { spk: 'Grace', text: "Fine, but I'm not watching one of your zombie films again!" }
    ],
    questions: [
      one({ id: 'l23-q1', prompt: 'What does Leo say about the jokes in the film?',
        options: ['There were too many of them.', 'He didn’t understand them.', 'He knew the best ones before.'], answer: 2,
        primarySkillId: 'listening.gist', difficulty: 4,
        explanation: '„All the good jokes were already in the trailer!” — najlepsze żarty były w zwiastunie, więc nic go nie zaskoczyło.',
        hints: ['Co ogląda się przed filmem: „trailer” czy „ending”?'],
        commonMistake: 'Zrozumienie „better” jako pochwały żartów w filmie.' }),
      one({ id: 'l23-q2', prompt: 'How did Grace feel about the ending?',
        options: ['It surprised her.', 'It was too easy to guess.', 'It made her sad.'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„the ending was brilliant. I didn’t expect it at all.” — nie spodziewała się takiego końca. To Leo wszystko odgadł.',
        hints: ['Co znaczy „I didn’t expect it”?'],
        commonMistake: 'Przypisanie Grace opinii Leo.' }),
      one({ id: 'l23-q3', prompt: 'What did Leo like about the film?',
        options: ['the story', 'the music', 'the zombies'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„the music was great. I’m going to listen to it again at home.”',
        hints: ['Czego Leo chce posłuchać w domu?'],
        commonMistake: 'Wybór zombie, choć to inne filmy, które Leo wybierał wcześniej.' })
    ]
  });

  /* ----------------------------------------------------------------- l24 */
  add({
    id: 'l-phone-repair', title: 'W punkcie naprawy telefonów', voiceHint: 'male',
    topicSkills: ['vocabulary.science-tech', 'vocabulary.shopping'],
    script: [
      { spk: 'Boy', text: "Hello. I dropped my phone and now the screen is black." },
      { spk: 'Woman', text: "Did it fall into water?" },
      { spk: 'Boy', text: "No, onto the kitchen floor. It still rings, but I can't see who's calling." },
      { spk: 'Woman', text: "Then it's only the screen. A new one costs forty-five pounds. It'll be ready on Friday." },
      { spk: 'Boy', text: "Friday? Couldn't you do it today? I need it for a school trip tomorrow morning." },
      { spk: 'Woman', text: "I can do it by six o'clock, but then it's ten pounds more." },
      { spk: 'Boy', text: "OK, let's do that. Will I lose my photos?" },
      { spk: 'Woman', text: "No, they'll all be there. But buy a good case for it. It's cheaper than a second repair!" }
    ],
    questions: [
      one({ id: 'l24-q1', prompt: 'What is wrong with the boy’s phone?',
        options: ['It fell into some water.', 'The screen is broken.', 'It doesn’t ring any more.'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„the screen is black” i „I can’t see who’s calling”. Telefon nadal dzwoni („It still rings”).',
        hints: ['Które części telefonu nadal działają?'],
        commonMistake: 'Wybór wody, o którą tylko pyta pracowniczka.' }),
      one({ id: 'l24-q2', prompt: 'How much is the boy going to pay?',
        options: ['£55', '£45', '£10'], answer: 0,
        primarySkillId: 'listening.numbers-times', difficulty: 4,
        explanation: 'Ekran kosztuje £45, a naprawa tego samego dnia „ten pounds more”: 45 + 10 = 55. Chłopiec się zgadza: „let’s do that”.',
        hints: ['Chłopiec wybiera szybszą naprawę. Ile to kosztuje dodatkowo?'],
        commonMistake: 'Podanie pierwszej ceny bez dopłaty.' }),
      one({ id: 'l24-q3', prompt: 'What does the woman advise the boy to do?',
        options: ['copy his photos', 'come back on Friday', 'protect his phone'], answer: 2,
        primarySkillId: 'listening.intention', difficulty: 3,
        explanation: '„buy a good case for it” — „case” to etui, które chroni telefon.',
        hints: ['Co znaczy „case”?'],
        commonMistake: 'Wybór zdjęć, bo pytanie o nie pada tuż przed radą.' })
    ]
  });

  /* ----------------------------------------------------------------- l25 */
  add({
    id: 'l-note-shelter', title: 'Dzień otwarty w schronisku', voiceHint: 'female', format: 'notatka z lukami',
    topicSkills: ['vocabulary.nature', 'vocabulary.society'],
    script: [{ spk: 'Radio', text: "Are you free this Sunday? The animal shelter in Mill Lane is having an open day. Come and meet thirty dogs, twelve cats and one very old donkey! We open at ten o'clock and close at two. We don't need money, but we do need old blankets, because the nights are getting cold. At noon you can take one of our dogs for a walk in the forest. Children must come with an adult. There is no car park in Mill Lane, so please come by bike or on foot." }],
    questions: [
      note({ id: 'l25-q1',
        text: 'OPEN DAY AT THE ANIMAL SHELTER\nDay: {1}\nIt closes at {2} o’clock.\nI can bring old {3} for the animals.\nAt 12.00: a walk with a {4} in the forest',
        gaps: [
          { accepted: ['Sunday'] },
          { accepted: ['two', '2'] },
          { accepted: ['blankets', 'blanket'] },
          { accepted: ['dog'] }
        ],
        primarySkillId: 'listening.detail', skillIds: ['listening.numbers-times'], difficulty: 3,
        explanation: '„this Sunday”, „We open at ten o’clock and close at two”, „we do need old blankets”, a w południe (at noon) spacer z psem.',
        hints: ['Notatka pyta o godzinę zamknięcia, nie otwarcia.', '„noon” = 12.00'],
        solution: 'Sunday · two o’clock · old blankets · a dog',
        commonMistake: 'Zapisanie godziny otwarcia (ten) zamiast zamknięcia.' })
    ]
  });

  /* ----------------------------------------------------------------- l26 */
  add({
    id: 'l-grandpa-school', title: 'Dziadek wspomina szkołę', voiceHint: 'male',
    topicSkills: ['vocabulary.family-social', 'vocabulary.school'],
    script: [{ spk: 'Grandpa', text: "When I was your age, there was no school bus. I walked four kilometres every day, and in winter our horse pulled me there on a sledge. The other boys were so jealous! There were only nineteen of us in the whole school, and we all sat in one room. The older children helped the younger ones with reading. I wasn't a good student, I'm afraid, except in maths. But I met a girl there who always shared her apples with me. You know her quite well. She's in the kitchen now, making your dinner." }],
    questions: [
      one({ id: 'l26-q1', prompt: 'How did Grandpa get to school in winter?',
        options: ['He walked.', 'A horse took him.', 'He went by bus.'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„in winter our horse pulled me there on a sledge” — zimą saniami, a przez resztę roku pieszo.',
        hints: ['Zimą było inaczej niż w pozostałe dni.'],
        commonMistake: 'Zaznaczenie sposobu, w jaki dziadek chodził do szkoły na co dzień.' }),
      one({ id: 'l26-q2', prompt: 'What was unusual about the school?',
        options: ['Only boys could go there.', 'The children didn’t have maths lessons.', 'There was only one classroom.'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„There were only nineteen of us in the whole school, and we all sat in one room.”',
        hints: ['Ile dzieci chodziło do tej szkoły?'],
        commonMistake: 'Uznanie szkoły za męską przez słowa „the other boys”.' }),
      one({ id: 'l26-q3', prompt: 'Who was the girl with the apples?',
        options: ['Grandpa’s future wife', 'Grandpa’s sister', 'a cook at the school'], answer: 0,
        primarySkillId: 'listening.gist', difficulty: 4,
        explanation: '„You know her quite well. She’s in the kitchen now, making your dinner.” — dziadek mówi o babci.',
        hints: ['Kto w domu dziadka gotuje teraz obiad dla wnuków?'],
        commonMistake: 'Zrozumienie „kitchen” jako kuchni w szkole.' })
    ]
  });

  /* ----------------------------------------------------------------- l27 */
  add({
    id: 'l-green-school', title: 'Radio: szkoła, która oszczędza prąd', voiceHint: 'male',
    topicSkills: ['vocabulary.society', 'vocabulary.nature'],
    script: [
      { spk: 'Host', text: "Ada, your school uses half as much electricity as last year. How did you do it?" },
      { spk: 'Ada', text: "It started with a competition. Each class got points for switching off lights and computers. The winners could choose the songs for the school disco." },
      { spk: 'Host', text: "And who won?" },
      { spk: 'Ada', text: "The youngest pupils! They put a little note on every light switch. Even the teachers were afraid to leave a lamp on." },
      { spk: 'Host', text: "What are you planning next?" },
      { spk: 'Ada', text: "We want to stop using plastic cups in the canteen. It won't be easy, because somebody has to wash the glasses. We're looking for volunteers." },
      { spk: 'Host', text: "And what's the prize this time?" },
      { spk: 'Ada', text: "No prize. Just less rubbish!" }
    ],
    questions: [
      one({ id: 'l27-q1', prompt: 'What did the best class get?',
        options: ['the chance to choose the music', 'a new computer', 'free tickets for a concert'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„The winners could choose the songs for the school disco.” — „songs” to muzyka na dyskotekę.',
        hints: ['Co mogli zrobić „the winners”?'],
        commonMistake: 'Wybór komputera, bo w nagraniu wyłączano komputery.' }),
      one({ id: 'l27-q2', prompt: 'What does the school want to change now?',
        options: ['the lights in the classrooms', 'the rules for young pupils', 'the cups in the canteen'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„We want to stop using plastic cups in the canteen.”',
        hints: ['Słuchaj po pytaniu „What are you planning next?”.'],
        commonMistake: 'Wybór tego, co szkoła już zrobiła.' }),
      one({ id: 'l27-q3', prompt: 'What is the interview mainly about?',
        options: ['organising a school disco', 'helping nature at school', 'problems with the teachers'], answer: 1,
        primarySkillId: 'listening.gist', difficulty: 3,
        explanation: 'Mniej prądu, a potem „less rubbish” (mniej śmieci) — cała rozmowa dotyczy dbania o środowisko w szkole.',
        hints: ['Co łączy wyłączanie światła i rezygnację z plastikowych kubków?'],
        commonMistake: 'Wybór szczegółu (dyskoteka) zamiast głównego tematu.' })
    ]
  });

  /* ----------------------------------------------------------------- l28 */
  add({
    id: 'l-speakers-purpose', title: 'Cztery wiadomości: po co dzwonią?', voiceHint: 'male', format: 'dobieranie',
    topicSkills: ['functions.apologies', 'functions.invitations', 'functions.advice'],
    script: [
      { spk: 'Speaker 1', text: "Hi Jack. I know I promised to help you paint your room today, but I completely forgot and went to the beach. I feel terrible about it. Can I come tomorrow?" },
      { spk: 'Speaker 2', text: "Hello, it's Nina from the second floor. We're showing a film in the garden on Friday evening. Bring a blanket and come at nine. It'll be fun!" },
      { spk: 'Speaker 3', text: "Hi Auntie, it's me. The plants in my room are turning yellow, and I water them every day. You know everything about plants. What am I doing wrong?" },
      { spk: 'Speaker 4', text: "Good morning. I bought a lamp in your shop yesterday, and it stopped working after one hour. It's the second time this month! I'm really not happy." }
    ],
    questions: [
      match({ id: 'l28-q1', instruction: 'Cztery osoby nagrały wiadomości. Wysłuchaj ich i dopasuj do każdej wypowiedzi właściwe zdanie. Jedno zdanie zostało podane dodatkowo.',
        pairs: [
          { l: 'Speaker 1', r: 'This person is saying sorry.' },
          { l: 'Speaker 2', r: 'This person is inviting somebody.' },
          { l: 'Speaker 3', r: 'This person needs advice.' },
          { l: 'Speaker 4', r: 'This person is making a complaint.' }
        ],
        extraOptions: ['This person is thanking somebody for help.'],
        primarySkillId: 'listening.speaker-matching', skillIds: ['listening.intention'], difficulty: 3,
        explanation: '1: „I feel terrible about it” → przeprosiny. 2: „Bring a blanket and come at nine” → zaproszenie. 3: „What am I doing wrong?” → prośba o radę. 4: „it stopped working (…) I’m really not happy” → skarga.',
        hints: ['Nazwij po polsku, czego chce każda osoba.', 'Pierwsza osoba mówi o pomocy, ale czy pomogła?'],
        solution: '1 – przeprosiny, 2 – zaproszenie, 3 – prośba o radę, 4 – skarga.',
        commonMistake: 'Dobranie podziękowania do pierwszej osoby przez słowo „help”.' })
    ]
  });

  /* ----------------------------------------------------------------- l29 */
  add({
    id: 'l-flat-tour', title: 'Gość z wymiany ogląda mieszkanie', voiceHint: 'female',
    topicSkills: ['vocabulary.home', 'vocabulary.family-social'],
    script: [
      { spk: 'Martha', text: "Come in, Pavel! Let me show you round. This is the kitchen. Take anything you like from the fridge, except the chocolate. That's my sister's!" },
      { spk: 'Pavel', text: "OK! And where's the bathroom?" },
      { spk: 'Martha', text: "At the end of the corridor, opposite my parents' bedroom. The door is a bit broken, so push it hard." },
      { spk: 'Pavel', text: "Right. And where am I going to sleep?" },
      { spk: 'Martha', text: "We wanted to give you the living room, but the sofa is really uncomfortable. So you're getting my room, and I'm moving in with my sister." },
      { spk: 'Pavel', text: "Thank you, that's very kind. Oh, one more thing. What's the wifi password?" },
      { spk: 'Martha', text: "You waited five minutes before you asked. That's a record! It's on the fridge." }
    ],
    questions: [
      one({ id: 'l29-q1', prompt: 'Where is Pavel going to sleep?',
        options: ['in the living room', 'in Martha’s room', 'in Martha’s sister’s room'], answer: 1,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„So you’re getting my room, and I’m moving in with my sister.” Salon odpada, bo kanapa jest niewygodna.',
        hints: ['Kto mówi „my room”?'],
        commonMistake: 'Wybór salonu, bo pada jako pierwszy.' }),
      one({ id: 'l29-q2', prompt: 'What does Martha say about the bathroom?',
        options: ['The door is difficult to open.', 'It is next to the kitchen.', 'Only her parents can use it.'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„The door is a bit broken, so push it hard.” — drzwi trzeba mocno pchnąć.',
        hints: ['Co trzeba zrobić z drzwiami?'],
        commonMistake: 'Mylenie „opposite my parents’ bedroom” z łazienką rodziców.' }),
      one({ id: 'l29-q3', prompt: 'In which room can Pavel find the wifi password?',
        options: ['in the living room', 'in the corridor', 'in the kitchen'], answer: 2,
        primarySkillId: 'listening.gist', difficulty: 4,
        explanation: 'Hasło jest „on the fridge”, a lodówkę Martha pokazała na początku, w kuchni („This is the kitchen”).',
        hints: ['Gdzie stoi lodówka?'],
        commonMistake: 'Szukanie nazwy pokoju w ostatnim zdaniu, gdzie jej nie ma.' })
    ]
  });

  /* ----------------------------------------------------------------- l30 */
  add({
    id: 'l-camp-morning', title: 'Poranek na obozie', voiceHint: 'female',
    topicSkills: ['vocabulary.nature', 'vocabulary.travel'],
    script: [{ spk: 'Camp leader', text: "Good morning, campers! I hope you slept well. There's a small change of plan today. We can't go canoeing, because the river is too high after last night's rain, so we're going to build a rope bridge in the forest. Put on long trousers, please, because there are a lot of insects. Breakfast is ready now, and we leave at half past nine, not at nine. Group B, it's your turn to wash up, so please don't disappear after breakfast! And somebody left a wet towel in the hall. It's under my chair, so come and get it." }],
    questions: [
      one({ id: 'l30-q1', prompt: 'Why can’t they go canoeing?',
        options: ['It is raining now.', 'There are too many insects.', 'The river isn’t safe today.'], answer: 2,
        primarySkillId: 'listening.detail', difficulty: 3,
        explanation: '„the river is too high after last night’s rain” — deszcz padał w nocy, a teraz rzeka jest zbyt wysoka.',
        hints: ['Kiedy padał deszcz: teraz czy w nocy?'],
        commonMistake: 'Zaznaczenie deszczu, bo słowo „rain” pada w nagraniu.' }),
      one({ id: 'l30-q2', prompt: 'What time do they leave the camp?',
        options: ['at 8.30', 'at 9.30', 'at 9.00'], answer: 1,
        primarySkillId: 'listening.numbers-times', difficulty: 3,
        explanation: '„we leave at half past nine, not at nine” — „half past nine” = 9.30.',
        hints: ['„half past” to pół godziny PO pełnej godzinie.'],
        commonMistake: 'Tłumaczenie „half past nine” jako „wpół do dziewiątej”.' }),
      one({ id: 'l30-q3', prompt: 'What does Group B have to do?',
        options: ['do the dishes', 'prepare breakfast', 'find a towel'], answer: 0,
        primarySkillId: 'listening.detail', difficulty: 2,
        explanation: '„Group B, it’s your turn to wash up” — „wash up” i „do the dishes” to po angielsku zmywanie naczyń.',
        hints: ['Co się robi z talerzami po śniadaniu?'],
        commonMistake: 'Zrozumienie „wash up” jako mycia się.' })
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
