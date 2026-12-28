/* =========================================================================
   E8 English — long-form content, exam configuration & gamification config
   Readings / listenings / writing tasks / mini-theory  (all authored)
   ========================================================================= */
(function (global) {
  'use strict';
  const DEF = { status: 'published', sourceType: 'authored', cefr: 'A2+' };
  function q(o) { return Object.assign({ skillIds: [], hints: [], time: 40 }, DEF, o); }

  /* =========================== READING LAB =========================== */
  const READINGS = [
    {
      id: 'r-school-norway', title: 'A school day in Bergen', level: 'A2+', words: 168,
      topicSkills: ['vocabulary.school'],
      text:
`Hi! My name is Ida and I am fourteen. I live in Bergen, a rainy city on the west coast of Norway.

My school day starts at 8.30, which is late compared to my cousin in Poland. We usually have five or six lessons and a long break at 11.00. In the break almost everybody goes outside, even in winter. Our teachers say that fresh air helps us concentrate, so we put on our coats and go.

We do not have many tests. Instead, we work on projects. Last month my group made a short film about plastic in the sea. It took us three weeks and we showed it to the whole school.

The thing my Polish cousin cannot believe is that we call our teachers by their first names. For us it is completely normal.

After school I usually go to a youth club. It is free and you can play table tennis, borrow a guitar or just talk. I go there almost every day, but on Thursdays I have swimming practice.`,
      questions: [
        q({ id: 'r1-q1', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'What is the text mainly about?',
          options: ['Ida’s everyday school life', 'Sport in Norway', 'A film about the sea', 'Learning Polish'], answer: 0,
          primarySkillId: 'reading.main-idea', difficulty: 2, section: 'reading',
          explanation: 'Cały tekst opisuje dzień szkolny Idy — lekcje, przerwy, projekty, zajęcia po szkole. Film o plastiku to tylko jeden przykład.',
          hints: ['Zapytaj: o czym są WSZYSTKIE akapity, a nie tylko jeden?'],
          solution: 'Ida’s everyday school life', commonMistake: 'Wybieranie szczegółu (film) zamiast myśli głównej.' }),
        q({ id: 'r1-q2', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'What do students do during the long break?',
          options: ['They stay in the classroom.', 'They go outside, also in winter.', 'They work on projects.', 'They visit the youth club.'], answer: 1,
          primarySkillId: 'reading.detail', difficulty: 2, section: 'reading',
          explanation: 'W tekście: „almost everybody goes outside, even in winter”.',
          hints: ['Znajdź akapit o przerwie o 11.00.'], solution: 'They go outside, also in winter.',
          commonMistake: 'Wybór odpowiedzi, która pojawia się w tekście, ale w innym kontekście.' }),
        q({ id: 'r1-q3', type: 'truefalse', instruction: 'Prawda czy fałsz według tekstu?',
          prompt: 'Ida goes to the youth club every day of the week.', answer: false,
          primarySkillId: 'reading.true-false', difficulty: 3, section: 'reading',
          explanation: 'Tekst mówi „almost every day, but on Thursdays I have swimming practice” — czyli NIE codziennie.',
          hints: ['Uważaj na słowo „almost”.'], solution: 'Fałsz — w czwartki ma trening pływacki.',
          commonMistake: 'Ignorowanie słów typu almost, usually, hardly ever.' }),
        q({ id: 'r1-q4', type: 'single', instruction: 'Co oznacza podkreślone słowo w kontekście?',
          prompt: '“Instead, we work on projects.” — the word “instead” means:',
          options: ['also', 'in place of that', 'because of that', 'later'], answer: 1,
          primarySkillId: 'reading.context-vocabulary', difficulty: 3, section: 'reading',
          explanation: '„instead” = zamiast tego. Zdanie przed mówi, że nie mają wielu testów — w zamian robią projekty.',
          hints: ['Przeczytaj zdanie wcześniejsze — co się z czym zamienia?'], solution: 'in place of that',
          commonMistake: 'Mylenie instead (zamiast) z also (również).' })
      ]
    },
    {
      id: 'r-email-visit', title: 'An email from Megan', level: 'A2', words: 132,
      topicSkills: ['vocabulary.travel', 'functions.invitations'],
      text:
`From: megan_h@mailbox.uk
Subject: My visit in May!

Hi Kuba,

Great news — my parents said yes! I'm coming to Poland in the second week of May, so we'll finally meet.

I arrive on Monday at 6 p.m. My flight lands in Kraków, but I can take the train to your town. Could you send me the times? I've never travelled alone by train, so I'm a bit nervous.

I'd love to see the old market square you wrote about, and I really want to try pierogi. My mum says I have to bring her the recipe!

One more thing: what's the weather like in May? I don't know if I should pack a jacket.

Write soon,
Megan`,
      questions: [
        q({ id: 'r2-q1', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'Why is Megan writing this email?',
          options: ['To ask Kuba to visit her.', 'To tell Kuba about her visit and ask for information.', 'To apologise for not coming.', 'To invite Kuba to a party.'], answer: 1,
          primarySkillId: 'reading.main-idea', difficulty: 2, section: 'reading',
          explanation: 'Megan informuje o przyjeździe i prosi o rozkład pociągów oraz informację o pogodzie.',
          hints: ['Zwróć uwagę na pytania w mailu.'], solution: 'To tell Kuba about her visit and ask for information.',
          commonMistake: 'Wybór odpowiedzi na podstawie jednego zdania.' }),
        q({ id: 'r2-q2', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'How does Megan feel about the train journey?',
          options: ['excited and confident', 'a little nervous', 'angry', 'bored'], answer: 1,
          primarySkillId: 'reading.detail', difficulty: 2, section: 'reading',
          explanation: '„I’ve never travelled alone by train, so I’m a bit nervous.”',
          hints: ['Poszukaj przymiotnika opisującego uczucia.'], solution: 'a little nervous', commonMistake: 'Zgadywanie emocji bez oparcia w tekście.' }),
        q({ id: 'r2-q3', type: 'truefalse', instruction: 'Prawda czy fałsz według tekstu?',
          prompt: 'Megan will land in the same town where Kuba lives.', answer: false,
          primarySkillId: 'reading.true-false', difficulty: 3, section: 'reading',
          explanation: 'Samolot ląduje w Krakowie, a do miasta Kuby Megan pojedzie pociągiem.',
          hints: ['Sprawdź zdanie o locie i pociągu.'], solution: 'Fałsz — ląduje w Krakowie.',
          commonMistake: 'Pomijanie słowa „but” zmieniającego sens.' }),
        q({ id: 'r2-q4', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'What does Megan NOT ask Kuba about?',
          options: ['train times', 'the weather', 'the price of tickets', 'nothing — she asks about all of these'], answer: 2,
          primarySkillId: 'reading.inference', difficulty: 3, section: 'reading',
          explanation: 'Pyta o godziny pociągów i pogodę. O ceny biletów nie pyta.',
          hints: ['Wypisz wszystkie pytania z maila i porównaj z opcjami.'], solution: 'the price of tickets',
          commonMistake: 'Odpowiadanie zbyt szybko, bez sprawdzenia każdej opcji.' })
      ]
    },
    {
      id: 'r-sleep', title: 'Why teenagers need more sleep', level: 'B1', words: 152,
      topicSkills: ['vocabulary.health', 'vocabulary.science-tech'],
      text:
`Most doctors agree that teenagers need between eight and ten hours of sleep. In reality, many sleep much less.

Scientists explain that during puberty the body clock changes. Teenagers naturally become sleepy later in the evening, which means that going to bed at nine simply does not work for them. Unfortunately, school still starts early.

Some schools in the United States decided to test a simple idea: they moved the first lesson from 7.30 to 8.45. After a year, students said they felt better, and the number of car accidents involving young drivers in the area fell.

Phones make the problem worse. The light from a screen tells the brain that it is still day, so it is harder to fall asleep. Experts suggest putting the phone away thirty minutes before bed — advice that most teenagers know but few follow.`,
      questions: [
        q({ id: 'r3-q1', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'According to the text, why do teenagers go to bed late?',
          options: ['They have too much homework.', 'Their body clock changes during puberty.', 'They prefer the night.', 'Their parents allow it.'], answer: 1,
          primarySkillId: 'reading.detail', difficulty: 3, section: 'reading',
          explanation: 'Tekst wskazuje przyczynę biologiczną: „during puberty the body clock changes”.',
          hints: ['Szukaj wyjaśnienia naukowców.'], solution: 'Their body clock changes during puberty.',
          commonMistake: 'Wybieranie odpowiedzi zgodnej z własnym doświadczeniem, a nie z tekstem.' }),
        q({ id: 'r3-q2', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'What happened in the schools that changed their timetable?',
          options: ['Students got worse marks.', 'Students felt better and there were fewer accidents.', 'Nothing changed.', 'Lessons became longer.'], answer: 1,
          primarySkillId: 'reading.detail', difficulty: 3, section: 'reading',
          explanation: 'Uczniowie czuli się lepiej, a liczba wypadków spadła.',
          hints: ['Znajdź akapit o szkołach w USA.'], solution: 'Students felt better and there were fewer accidents.',
          commonMistake: 'Dopowiadanie informacji o ocenach, których w tekście nie ma.' }),
        q({ id: 'r3-q3', type: 'truefalse', instruction: 'Prawda czy fałsz według tekstu?',
          prompt: 'The text says that most teenagers follow the advice about phones.', answer: false,
          primarySkillId: 'reading.inference', difficulty: 4, section: 'reading',
          explanation: 'Tekst mówi: „advice that most teenagers know but few follow” — znają ją, ale mało kto stosuje.',
          hints: ['Zwróć uwagę na kontrast „know but few follow”.'], solution: 'Fałsz.',
          commonMistake: 'Mylenie „know” z „follow”.' }),
        q({ id: 'r3-q4', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'The word “fell” in paragraph 3 means:',
          options: ['went down', 'went up', 'stopped', 'started'], answer: 0,
          primarySkillId: 'reading.context-vocabulary', difficulty: 3, section: 'reading',
          explanation: '„fell” to Past Simple od „fall” — spaść, zmniejszyć się.',
          hints: ['Jaka jest forma podstawowa tego czasownika?'], solution: 'went down',
          commonMistake: 'Mylenie fall (spadać) z feel (czuć).' })
      ]
    }
  ];

  /* ========================== LISTENING LAB ==========================
     DEMO AUDIO: teksty są odczytywane przez syntezator mowy przeglądarki
     (SpeechSynthesis). To wyraźnie oznaczona funkcja demonstracyjna —
     docelowo w tym miejscu znajdą się nagrania lektorskie (pliki audio).  */
  const LISTENINGS = [
    {
      id: 'l-station', title: 'Ogłoszenie na dworcu', accent: 'en-GB', accentLabel: '🇬🇧 British English',
      voiceHint: 'female', speed: 1, isDemoTTS: true,
      script: [{ spk: 'Announcement', text: "Good afternoon. The train to Manchester, which was due to leave from platform four at ten past two, will now leave from platform seven at twenty-five past two. We are sorry for the delay, which is caused by the late arrival of the train. Passengers travelling to Liverpool should change at Manchester Piccadilly." }],
      questions: [
        q({ id: 'l1-q1', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'Which platform will the train leave from?', options: ['four', 'seven', 'two', 'ten'], answer: 1,
          primarySkillId: 'listening.detail', difficulty: 3, section: 'listening',
          explanation: 'Peron się zmienił: „will now leave from platform seven”. Peron 4 był pierwotny.',
          hints: ['Uważaj — w nagraniu są dwa numery peronów.'], solution: 'platform seven',
          commonMistake: 'Zapamiętywanie pierwszej usłyszanej liczby.' }),
        q({ id: 'l1-q2', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'What is the new departure time?', options: ['2.10', '2.25', '2.45', '7.25'], answer: 1,
          primarySkillId: 'listening.numbers-times', difficulty: 3, section: 'listening',
          explanation: '„twenty-five past two” = 2.25.',
          hints: ['„past” oznacza „po” pełnej godzinie.'], solution: '2.25',
          commonMistake: 'Mylenie „past” z „to”.' }),
        q({ id: 'l1-q3', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'What should passengers to Liverpool do?', options: ['Wait on platform four.', 'Change trains in Manchester.', 'Buy a new ticket.', 'Take a bus.'], answer: 1,
          primarySkillId: 'listening.gist', difficulty: 3, section: 'listening',
          explanation: '„should change at Manchester Piccadilly” — muszą się przesiąść.',
          hints: ['Ostatnie zdanie dotyczy pasażerów do Liverpoolu.'], solution: 'Change trains in Manchester.',
          commonMistake: 'Zgadywanie na podstawie samej nazwy miasta.' })
      ]
    },
    {
      id: 'l-weekend', title: 'Plany na weekend', accent: 'en-US', accentLabel: '🇺🇸 American English',
      voiceHint: 'mixed', speed: 1, isDemoTTS: true,
      script: [
        { spk: 'Ryan', text: "Hey Maya, do you want to go to the skate park on Saturday?" },
        { spk: 'Maya', text: "I'd love to, but I promised my mom I'd help her in the garden in the morning. Could we go in the afternoon, like around four?" },
        { spk: 'Ryan', text: "Four works. Oh wait — it's supposed to rain on Saturday. Maybe Sunday is safer?" },
        { spk: 'Maya', text: "Sunday I have my cousin's birthday. Let's just meet on Saturday at four and if it rains, we'll go to the climbing gym instead." }
      ],
      questions: [
        q({ id: 'l2-q1', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'When do they finally decide to meet?', options: ['Saturday morning', 'Saturday at four', 'Sunday morning', 'Sunday at four'], answer: 1,
          primarySkillId: 'listening.detail', difficulty: 3, section: 'listening',
          explanation: 'Ostateczna decyzja pada na końcu: „Let’s just meet on Saturday at four”.',
          hints: ['Decyzja zapada w ostatniej wypowiedzi.'], solution: 'Saturday at four',
          commonMistake: 'Wybieranie pierwszej propozycji, zanim padnie decyzja.' }),
        q({ id: 'l2-q2', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'Why can’t Maya meet on Saturday morning?', options: ['She has a birthday party.', 'She is helping her mother.', 'She has a swimming lesson.', 'It is raining.'], answer: 1,
          primarySkillId: 'listening.detail', difficulty: 2, section: 'listening',
          explanation: '„I promised my mom I’d help her in the garden in the morning”.',
          hints: ['Powód pojawia się zaraz po „but”.'], solution: 'She is helping her mother.',
          commonMistake: 'Przypisywanie powodu z innej części dialogu.' }),
        q({ id: 'l2-q3', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'What is their plan if the weather is bad?', options: ['stay at home', 'go to the climbing gym', 'meet on Sunday', 'go to the cinema'], answer: 1,
          primarySkillId: 'listening.intention', difficulty: 3, section: 'listening',
          explanation: '„if it rains, we’ll go to the climbing gym instead”.',
          hints: ['Szukaj zdania warunkowego z „if”.'], solution: 'go to the climbing gym',
          commonMistake: 'Mylenie planu głównego z planem awaryjnym.' })
      ]
    },
    {
      id: 'l-hobby', title: 'Wywiad o nietypowym hobby', accent: 'en-GB', accentLabel: '🇬🇧 British English',
      voiceHint: 'male', speed: 1, isDemoTTS: true,
      script: [
        { spk: 'Host', text: "Today I'm talking to Ben, who is fifteen and builds model bridges. Ben, how did it start?" },
        { spk: 'Ben', text: "My grandfather was an engineer. When I was about nine, he gave me a box of old wooden parts. My first bridge broke immediately, which was actually the best lesson." },
        { spk: 'Host', text: "And now you compete, don't you?" },
        { spk: 'Ben', text: "Yes, last spring my team came second in a national competition. The best part isn't winning though — it's the moment when you put weight on the bridge and it holds." }
      ],
      questions: [
        q({ id: 'l3-q1', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'Who gave Ben his first parts?', options: ['his teacher', 'his grandfather', 'his brother', 'his friend'], answer: 1,
          primarySkillId: 'listening.detail', difficulty: 2, section: 'listening',
          explanation: '„My grandfather … gave me a box of old wooden parts”.',
          hints: ['Rodzina czy szkoła?'], solution: 'his grandfather', commonMistake: 'Mylenie osób wymienionych w nagraniu.' }),
        q({ id: 'l3-q2', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'What does Ben say he enjoys most?', options: ['winning competitions', 'the moment the bridge holds weight', 'working with his team', 'talking on the radio'], answer: 1,
          primarySkillId: 'listening.intention', difficulty: 4, section: 'listening',
          explanation: '„The best part isn’t winning though — it’s the moment when you put weight on the bridge and it holds.”',
          hints: ['Uważaj na „isn’t … though”, które zmienia sens.'], solution: 'the moment the bridge holds weight',
          commonMistake: 'Wybieranie „winning”, bo to słowo pojawia się w nagraniu.' }),
        q({ id: 'l3-q3', type: 'single', instruction: 'Wysłuchaj i wybierz poprawną odpowiedź.',
          prompt: 'How did Ben’s team do last spring?', options: ['They won.', 'They came second.', 'They did not take part.', 'They came last.'], answer: 1,
          primarySkillId: 'listening.detail', difficulty: 3, section: 'listening',
          explanation: '„came second in a national competition” = drugie miejsce.',
          hints: ['„came second” to konkretne miejsce.'], solution: 'They came second.',
          commonMistake: 'Zakładanie zwycięstwa przy słowie „competition”.' })
      ]
    }
  ];

  /* ---- formaty egzaminacyjne: dobieranie wypowiedzi + notatka z lukami ---- */
  LISTENINGS.push(
    {
      id: 'l-speakers', title: 'Cztery osoby o swojej sobocie', accent: 'en-GB', accentLabel: '🇬🇧 British English',
      voiceHint: 'mixed', speed: 1, isDemoTTS: true, format: 'dobieranie',
      script: [
        { spk: 'Speaker 1', text: "We were supposed to cycle to the lake, but it rained all morning, so in the end we just stayed at my place and played board games." },
        { spk: 'Speaker 2', text: "I spent the whole day at the sports hall. Our team lost the first match, but we won the second one, so I came home in a really good mood." },
        { spk: 'Speaker 3', text: "My grandmother taught me how to make her apple pie. It took us three hours and the kitchen was a mess, but it tasted amazing." },
        { spk: 'Speaker 4', text: "I had planned to finish my history project, but my little brother got ill, so I looked after him while my parents were at work." }
      ],
      questions: [
        q({ id: 'l4-q1', type: 'match', instruction: 'Wysłuchaj czterech wypowiedzi i dopasuj do każdej z nich właściwe zdanie. Jedno zdanie zostało podane dodatkowo i nie pasuje do żadnej wypowiedzi.',
          prompt: 'Dopasuj wypowiedzi:',
          pairs: [
            { l: 'Speaker 1', r: 'This person had to change plans because of the weather.' },
            { l: 'Speaker 2', r: 'This person took part in a sports competition.' },
            { l: 'Speaker 3', r: 'This person learnt to cook something.' },
            { l: 'Speaker 4', r: 'This person had to take care of a family member.' }
          ],
          extraOptions: ['This person went shopping with friends.'],
          primarySkillId: 'listening.speaker-matching', difficulty: 3, section: 'listening', time: 100,
          explanation: 'W zadaniach na dobieranie każdą wypowiedź trzeba dopasować do jednego zdania — jedno zdanie zawsze zostaje niewykorzystane. Szukaj sygnałów: „it rained” → pogoda, „our team lost/won” → zawody, „taught me how to make” → nauka gotowania, „looked after him” → opieka.',
          hints: ['Najpierw dopasuj wypowiedzi, których jesteś pewien — zostanie mniej opcji.', 'Zdanie o zakupach nie pasuje do żadnej z czterech wypowiedzi.'],
          solution: 'Speaker 1 – pogoda, Speaker 2 – zawody, Speaker 3 – gotowanie, Speaker 4 – opieka nad bratem.',
          commonMistake: 'Dopasowanie po pojedynczym słowie (np. „team”) zamiast po sensie całej wypowiedzi.' })
      ]
    },
    {
      id: 'l-voicemail', title: 'Wiadomość na poczcie głosowej', accent: 'en-US', accentLabel: '🇺🇸 American English',
      voiceHint: 'female', speed: 1, isDemoTTS: true, format: 'notatka z lukami',
      script: [{ spk: 'Message', text: "Hi Tom, it's Kate. I'm calling about the trip on Friday. The bus leaves at quarter past seven, not at eight, so please be at school by seven o'clock. Remember to bring a packed lunch, because we won't stop at a restaurant. Oh, and the museum is closed that day, so instead we're going to the science centre. See you on Friday!" }],
      questions: [
        q({ id: 'l5-q1', type: 'cloze', instruction: 'Wysłuchaj wiadomości i uzupełnij notatkę. W każdą lukę wpisz jeden wyraz lub liczbę.',
          text: "SCHOOL TRIP — FRIDAY\nThe bus leaves at {1}.\nBe at school by {2} o'clock.\nBring a packed {3}.\nWe are going to the {4} centre.",
          gaps: [
            { accepted: ['7.15', '7:15', 'quarter past seven', '07:15'] },
            { accepted: ['seven', '7'] },
            { accepted: ['lunch'] },
            { accepted: ['science'] }
          ],
          primarySkillId: 'listening.numbers-times', skillIds: ['listening.detail'],
          difficulty: 4, section: 'listening', time: 120,
          explanation: 'W notatkach z lukami zapisujemy dokładnie tę informację, którą słyszymy. Uwaga na zmiany: godzina odjazdu to 7.15 (a nie 8.00), a zamiast muzeum grupa jedzie do centrum nauki.',
          hints: ['Nagranie podaje dwie godziny — jedną odrzuconą i jedną obowiązującą.', 'Zwróć uwagę na słowa „not at…” oraz „instead”.'],
          solution: "bus leaves at 7.15 · be at school by seven · bring a packed lunch · the science centre",
          commonMistake: 'Zapisanie pierwszej usłyszanej liczby lub pierwszego wymienionego miejsca.' })
      ]
    }
  );

  READINGS.push(
    {
      id: 'r-three-teens', title: 'Trzy osoby o swoich pasjach', level: 'A2+', words: 176, format: 'dobieranie',
      topicSkills: ['vocabulary.culture', 'vocabulary.sport'],
      text:
`A. LILY
I started making short films on my phone two years ago. At first they were terrible, but I kept practising. Last month one of my films was shown at a local festival for young film-makers. My parents were surprised — they always thought I spent too much time looking at screens.

B. OMAR
My uncle gave me his old guitar when I was eleven. Nobody in my family plays an instrument, so I learnt everything from videos on the internet. I practise for about half an hour every evening. I don't want to be famous — I just like the feeling when a difficult song finally works.

C. NINA
I joined a climbing club last September because my best friend goes there. Honestly, at the beginning I was scared of heights and I almost gave up after the first lesson. Now I climb twice a week and I'm training for my first competition in spring.`,
      questions: [
        q({ id: 'r4-q1', type: 'match', instruction: 'Przeczytaj teksty i dopasuj do każdego zdania właściwą osobę. Odpowiedź może powtórzyć się więcej niż raz.',
          prompt: 'O której osobie jest mowa?',
          lefts: [
            'This person learnt their skill without a teacher.',
            'This person wanted to give up at the beginning.',
            'This person presented their work to other people.',
            'This person started because of a friend.'
          ],
          rightOptions: ['A. Lily', 'B. Omar', 'C. Nina'],
          answerMap: [1, 2, 0, 2],
          primarySkillId: 'reading.matching', difficulty: 4, section: 'reading', time: 110,
          explanation: 'W dobieraniu każdą informację trzeba znaleźć w konkretnym tekście: Omar uczył się z internetu, Nina bała się i prawie zrezygnowała, film Lily pokazano na festiwalu.',
          hints: ['Podkreśl w tekstach czasowniki mówiące o początku i o efekcie.', 'Ta sama osoba może pasować do więcej niż jednego zdania — sprawdź polecenie w arkuszu.'],
          solution: 'Omar — nauka bez nauczyciela; Nina — chciała zrezygnować i zaczęła przez koleżankę; Lily — pokazała swoją pracę.',
          commonMistake: 'Dopasowanie po powtórzonym słowie zamiast po znaczeniu całego zdania.' }),
        q({ id: 'r4-q2', type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.',
          prompt: 'Which is TRUE about all three teenagers?',
          options: ['They all take part in competitions.', 'They all developed their interest over time.', 'They all learnt from family members.', 'They all want to be famous.'], answer: 1,
          primarySkillId: 'reading.inference', difficulty: 4, section: 'reading',
          explanation: 'Każda z osób rozwijała swoje zainteresowanie stopniowo (dwa lata, codzienne ćwiczenie, treningi dwa razy w tygodniu). Pozostałe zdania dotyczą tylko wybranych osób.',
          hints: ['Sprawdź każdą opcję po kolei przy wszystkich trzech tekstach.'],
          solution: 'They all developed their interest over time.',
          commonMistake: 'Wybór zdania prawdziwego tylko dla jednej osoby.' })
      ]
    },
    {
      id: 'r-gaps-club', title: 'Ogłoszenie szkolnego klubu (zdania do luk)', level: 'A2+', words: 118, format: 'zdania do luk',
      topicSkills: ['vocabulary.school'],
      text:
`SCHOOL PHOTO CLUB — WE ARE BACK!

Do you like taking pictures? Our club meets every Tuesday after lessons in room 12. {1}

You don't need an expensive camera — a phone is completely enough. {2} Last year our members prepared an exhibition in the school corridor and two photos were printed in the local newspaper.

This term we are planning a Saturday trip to the old town. {3} If you would like to join us, write your name on the list next to the library door before 30 September.`,
      questions: [
        q({ id: 'r5-q1', type: 'cloze', instruction: 'Uzupełnij luki w tekście zdaniami A–D. Jedno zdanie zostało podane dodatkowo i nie pasuje do żadnej luki.',
          text: 'Luka 1: {1}   Luka 2: {2}   Luka 3: {3}',
          gaps: [
            { options: ['The first meeting is on 15 September.', 'We will teach you how to use the light around you.', 'Places are limited, so decide quickly.', 'Photos must be sent by email to the teacher.'], answer: 0 },
            { options: ['The first meeting is on 15 September.', 'We will teach you how to use the light around you.', 'Places are limited, so decide quickly.', 'Photos must be sent by email to the teacher.'], answer: 1 },
            { options: ['The first meeting is on 15 September.', 'We will teach you how to use the light around you.', 'Places are limited, so decide quickly.', 'Photos must be sent by email to the teacher.'], answer: 2 }
          ],
          primarySkillId: 'reading.matching', skillIds: ['reading.detail'], difficulty: 4, section: 'reading', time: 130,
          explanation: 'Zdanie pasujące do luki musi łączyć się z tym, co jest PRZED nią i PO niej. Po informacji o spotkaniach pasuje data pierwszego spotkania; po zdaniu o telefonie — obietnica nauki; po informacji o wycieczce — ograniczona liczba miejsc.',
          hints: ['Czytaj zdanie przed luką i po luce, nie samą lukę.', 'Zdanie o wysyłaniu zdjęć e-mailem nie łączy się z żadnym fragmentem.'],
          solution: '1 – data pierwszego spotkania, 2 – nauka pracy ze światłem, 3 – ograniczona liczba miejsc.',
          commonMistake: 'Wybór zdania tylko dlatego, że zawiera podobne słowo (np. „photos”).' })
      ]
    }
  );

  /* =========================== WRITING LAB ===========================
     Ocena jest HEURYSTYCZNA (rule-based) i orientacyjna. Kryteria są
     konfigurowalne — patrz EXAM_CONFIG.writingRules.                      */
  const WRITING_TASKS = [
    {
      id: 'w-town', title: 'E-mail: wizyta koleżanki z Anglii', minWords: 50, maxWords: 120,
      prompt: 'Twoja koleżanka z Anglii przyjedzie do Twojego miasta. Napisz do niej e-mail, w którym:',
      bullets: [
        { id: 'place', label: 'polecisz jedno miejsce, które warto zobaczyć', any: ['museum', 'park', 'castle', 'market', 'square', 'lake', 'river', 'cinema', 'zoo', 'old town', 'gallery', 'stadium'] },
        { id: 'why', label: 'wyjaśnisz, dlaczego jest interesujące', any: ['because', 'since', 'interesting', 'beautiful', 'famous', 'you can see', 'the best'] },
        { id: 'together', label: 'zaproponujesz, co możecie robić razem', any: ['we can', 'we could', 'let’s', "let's", 'how about', 'why don’t we', "why don't we", 'we will', "we'll"] }
      ],
      hints: ['Zacznij od „Hi Megan,” i skończ „See you soon, Kuba”.', 'Każdy podpunkt rozwiń jednym–dwoma zdaniami.']
    },
    {
      id: 'w-school-trip', title: 'Wpis na blogu: wycieczka szkolna', minWords: 50, maxWords: 120,
      prompt: 'Byłeś/aś na wycieczce szkolnej. Napisz wpis na blogu, w którym:',
      bullets: [
        { id: 'where', label: 'napiszesz, dokąd pojechaliście', any: ['went to', 'visited', 'trip to', 'we were in'] },
        { id: 'liked', label: 'opiszesz, co podobało Ci się najbardziej', any: ['the best', 'i liked', 'i loved', 'my favourite', 'the most interesting'] },
        { id: 'problem', label: 'opiszesz jeden problem, który się wydarzył', any: ['unfortunately', 'problem', 'but', 'missed', 'lost', 'late', 'rain'] }
      ],
      hints: ['Wpis na blogu może być mniej formalny niż e-mail.', 'Użyj czasu przeszłego — to relacja z wydarzenia.']
    },
    {
      id: 'w-invite', title: 'E-mail: zaproszenie na urodziny', minWords: 50, maxWords: 120,
      prompt: 'Organizujesz urodziny. Napisz e-mail do kolegi z zagranicy, w którym:',
      bullets: [
        { id: 'invite', label: 'zaprosisz go na przyjęcie', any: ['would you like', 'invite', 'come to my', 'i am having', "i'm having"] },
        { id: 'when', label: 'podasz termin i miejsce', any: ['on saturday', 'on sunday', 'at ', 'o’clock', "o'clock", 'my house', 'at home', 'may', 'june'] },
        { id: 'bring', label: 'napiszesz, co ma ze sobą zabrać', any: ['bring', 'take', 'you need', "don't have to bring", 'do not have to bring'] }
      ],
      hints: ['Zaproszenie: „Would you like to come to…?”', 'Nie zapomnij o zakończeniu maila.']
    }
  ];

  /* ============================ MINI THEORY ============================ */
  const THEORY = {
    'grammar.tenses.present-perfect': {
      when: 'Gdy mówimy o doświadczeniu, o czymś, co trwa do teraz, albo o przeszłym zdarzeniu z widocznym skutkiem TERAZ — i nie podajemy konkretnego momentu.',
      form: 'have / has + III forma czasownika (past participle)',
      examples: ['I have seen this film three times.', 'She has lived here since 2019.', "I've lost my keys — I can't get in."],
      watch: 'Present Perfect NIE łączy się z: yesterday, last week, in 2020, two days ago. Tam potrzebujesz Past Simple.',
      keywords: ['ever', 'never', 'just', 'already', 'yet', 'for', 'since', 'so far', 'recently']
    },
    'grammar.tenses.present-perfect.for-since': {
      when: 'Gdy mówimy, jak długo coś trwa.',
      form: 'for + długość okresu (for two years) • since + punkt w czasie (since 2019)',
      examples: ['We have been friends for ten years.', 'He has had this bike since his birthday.'],
      watch: 'Po polsku mówimy „od” w obu wypadkach — dlatego to najczęstszy błąd.',
      keywords: ['for', 'since', 'how long']
    },
    'grammar.tenses.present-perfect.pp-vs-past-simple': {
      when: 'Present Perfect = doświadczenie / skutek teraz. Past Simple = zamknięte zdarzenie z konkretnym czasem.',
      form: 'have/has + III forma  ⟷  II forma (lub did + bezokolicznik)',
      examples: ['I have been to London. (kiedyś, doświadczenie)', 'I went to London last year. (konkretny czas)'],
      watch: 'Znajdź w zdaniu określenie czasu — ono niemal zawsze rozstrzyga wybór czasu.',
      keywords: ['yesterday', 'last', 'ago', 'ever', 'never', 'just']
    },
    'grammar.modals.mustnt-vs-dont-have-to': {
      when: 'Gdy mówimy o zakazie albo o braku konieczności.',
      form: "mustn't = nie wolno • don't have to / needn't = nie musisz",
      examples: ["You mustn't use your phone during the test.", "You don't have to bring food — there will be a lot."],
      watch: 'Polskie „nie musisz” to NIE mustn’t.',
      keywords: ['must', "mustn't", 'have to', 'need']
    },
    'grammar.structures.conditional-1': {
      when: 'Gdy mówimy o realnej sytuacji w przyszłości i jej skutku.',
      form: 'If + Present Simple, will + bezokolicznik',
      examples: ["If it rains, we'll stay at home.", 'If you study, you will pass.'],
      watch: 'Po „if” nie stawiamy „will”.', keywords: ['if', 'unless', 'will']
    },
    'grammar.structures.comparatives': {
      when: 'Gdy porównujemy dwie rzeczy.',
      form: 'krótkie: -er + than • długie: more + przymiotnik + than • równość: as … as',
      examples: ['My bike is faster than yours.', 'This book is more interesting than the film.', "Tom isn't as tall as Ann."],
      watch: 'Nie łącz dwóch sposobów: „more faster” to błąd.', keywords: ['than', 'as', 'the most', '-er']
    },
    'functions.suggestions': {
      when: 'Gdy proponujesz wspólne działanie.',
      form: "Shall we…? • Let's… • How about + -ing? • Why don't we…?",
      examples: ['Shall we meet at six?', 'How about going to the cinema?'],
      watch: 'Po „How about” zawsze forma z -ing.', keywords: ['shall', "let's", 'how about', "why don't"]
    },
    'language-use.transformations': {
      when: 'Gdy trzeba przekształcić zdanie, zachowując znaczenie.',
      form: 'Sprawdź: 1) co znika, 2) co pojawia się w zdaniu docelowym, 3) ile słów możesz wpisać.',
      examples: ['Ann is taller than Tom. → Tom isn’t as tall as Ann.', 'Let’s go. → Why don’t we go?'],
      watch: 'Nie zmieniaj słowa podanego w poleceniu i nie przekraczaj limitu wyrazów.',
      keywords: ['transformacja', 'as … as', "why don't"]
    }
  };

  /* ====================== EXAM CONFIGURATION (versioned) ======================
     UWAGA: wartości punktów/czasu to KONFIGUROWALNE PLACEHOLDERY.
     needsOfficialVerification = true — przed produkcją należy je ustawić
     zgodnie z aktualną dokumentacją egzaminacyjną.                              */
  const EXAM_CONFIG = {
    id: 'e8-en-2027-draft', examYear: 2027, version: 1, status: 'active',
    effectiveFrom: '2026-09-01', effectiveTo: null,
    needsOfficialVerification: true,
    cefr: 'A2, a w rozumieniu tekstu A2+',
    durationMinutes: 110,
    maxPoints: 55,
    closedPoints: 34,          // zadania zamknięte
    openPoints: 21,            // zadania otwarte
    sections: [
      { id: 'listening', pl: 'Rozumienie ze słuchu', skillRoot: 'listening', points: 12, weight: 12 / 55, taskTypes: ['single', 'truefalse', 'match'], note: 'nagrania odtwarzane dwukrotnie' },
      { id: 'functions', pl: 'Znajomość funkcji językowych', skillRoot: 'functions', points: 10, weight: 10 / 55, taskTypes: ['dialogue', 'match', 'gap-select'], note: 'reakcje w typowych sytuacjach' },
      { id: 'reading', pl: 'Rozumienie tekstów pisanych', skillRoot: 'reading', points: 14, weight: 14 / 55, taskTypes: ['single', 'truefalse', 'match'] },
      { id: 'language-use', pl: 'Znajomość środków językowych', skillRoot: 'language-use', points: 9, weight: 9 / 55, taskTypes: ['gap-select', 'gap-open', 'transform', 'order', 'single'], note: 'luki, parafrazy, tłumaczenie fragmentów' },
      { id: 'writing', pl: 'Wypowiedź pisemna', skillRoot: 'writing', points: 10, weight: 10 / 55, taskTypes: ['writing'], note: 'jedno zadanie otwarte' }
    ],
    writingRules: {
      minWords: 50, maxWords: 120,
      forms: ['e-mail', 'wpis na blogu'],
      lengthNote: 'Liczy się tekst napisany przez ucznia — podane w poleceniu powitanie czy zdanie wprowadzające nie wchodzą do limitu.',
      criteria: [
        { id: 'content', pl: 'Realizacja treści', max: 4 },
        { id: 'coherence', pl: 'Spójność i logika', max: 2 },
        { id: 'range', pl: 'Zakres środków językowych', max: 2 },
        { id: 'accuracy', pl: 'Poprawność środków językowych', max: 2 }
      ],
      disclaimer: 'Ocena orientacyjna, wygenerowana automatycznie na podstawie reguł — nie jest oceną egzaminacyjną.'
    },
    /* Konfiguracja zakresu materiału. Zmiana tych list natychmiast zmienia to,
       co trafia do treningu i symulacji — bez ruszania kodu silnika.          */
    scopeRules: {
      includeExtended: false,
      extendedSkills: ['grammar.structures.conditional-2', 'grammar.structures.so-such'],
      excludedSkills: ['grammar.structures.reported-speech', 'grammar.syntax.question-tags'],
      excludedNote: 'Zagadnienia wykraczające poza wymagania egzaminacyjne dla klasy VIII.'
    },
    /* ---------------------------------------------------------------------
       BLUEPRINT ARKUSZA — odwzorowanie układu oficjalnego arkusza: 14 zadań
       w stałej kolejności, każde o określonym typie i wadze punktowej.
       „Pełna symulacja” buduje arkusz dokładnie według tej listy, dzięki czemu
       uczeń ćwiczy nie tylko treść, ale i FORMAT (dobieranie z dystraktorem,
       notatka z lukami, minidialogi, tłumaczenie fragmentów, parafrazy).
       Kolejność i punktacja są konfigurowalne — patrz needsOfficialVerification. */
    blueprint: [
      { no: 1, section: 'listening', type: 'match', draw: 1, points: 4, pl: 'Dobieranie wypowiedzi', instruction: 'Usłyszysz cztery wypowiedzi. Dopasuj do każdej właściwe zdanie — jedno jest dodatkowe.' },
      { no: 2, section: 'listening', type: 'single', draw: 4, points: 4, pl: 'Wybór wielokrotny', instruction: 'Usłyszysz nagrania. Wybierz właściwą odpowiedź.' },
      { no: 3, section: 'listening', type: 'cloze', draw: 1, points: 4, pl: 'Notatka z lukami', instruction: 'Uzupełnij notatkę zgodnie z treścią nagrania.' },
      { no: 4, section: 'functions', type: 'dialogue', draw: 4, points: 4, pl: 'Dobieranie reakcji', instruction: 'Wybierz właściwą reakcję w podanej sytuacji.' },
      { no: 5, section: 'functions', type: 'match', draw: 1, points: 4, pl: 'Sytuacja – reakcja', instruction: 'Dobierz reakcję do sytuacji. Jedna reakcja jest dodatkowa.' },
      { no: 6, section: 'functions', type: 'gap-select', draw: 2, points: 2, pl: 'Uzupełnianie minidialogów', instruction: 'Uzupełnij dialogi, wybierając brakujący fragment.' },
      { no: 7, section: 'reading', type: 'match', draw: 1, points: 4, pl: 'Dobieranie tekst – zdanie', instruction: 'Przeczytaj teksty i dopasuj do nich zdania.' },
      { no: 8, section: 'reading', type: 'single', draw: 4, points: 4, pl: 'Wybór wielokrotny', instruction: 'Przeczytaj tekst i wybierz właściwą odpowiedź.' },
      { no: 9, section: 'reading', type: 'truefalse', draw: 3, points: 3, pl: 'Prawda / fałsz', instruction: 'Zdecyduj, czy zdanie jest zgodne z tekstem.' },
      { no: 10, section: 'reading', type: 'cloze', gaps: 'options', draw: 1, points: 3, pl: 'Zdania do luk', instruction: 'Uzupełnij luki w tekście podanymi zdaniami. Jedno zdanie jest dodatkowe.' },
      { no: 11, section: 'language-use', type: 'cloze', draw: 1, points: 4, pl: 'Luki w tekście', instruction: 'Uzupełnij luki w tekście.' },
      { no: 12, section: 'language-use', type: 'gap-open', draw: 2, points: 2, pl: 'Tłumaczenie fragmentów', instruction: 'Uzupełnij zdania tłumaczeniem fragmentów podanych w nawiasach.' },
      { no: 13, section: 'language-use', type: 'transform', draw: 3, points: 3, pl: 'Parafrazy i przekształcenia', instruction: 'Uzupełnij zdania tak, aby zachować znaczenie zdań wyjściowych.' },
      { no: 14, section: 'writing', type: 'writing', draw: 1, points: 10, pl: 'Wypowiedź pisemna', instruction: 'Napisz e-mail lub wpis na blogu (50–120 wyrazów), realizując wszystkie podpunkty.' }
    ],
    quickFormats: [
      { id: 'quick', pl: 'Szybki test', minutes: 5, count: 6 },
      { id: 'mini', pl: 'Mini arkusz', minutes: 12, count: 14 },
      { id: 'training', pl: 'Trening egzaminacyjny', minutes: 25, count: 24 },
      { id: 'full', pl: 'Pełna symulacja', minutes: 110, count: 28, blueprint: true, note: 'cały arkusz + wypowiedź pisemna' }
    ]
  };

  /* ====================== PRZEWODNIK PO ZAKRESIE ========================
     Opracowanie własne na podstawie ogólnodostępnych opisów wymagań
     egzaminacyjnych. Nie jest to cytat z dokumentów CKE — przed wdrożeniem
     produkcyjnym zweryfikuj z aktualnym informatorem i komunikatem.        */
  const SCOPE_GUIDE = {
    level: 'Wymagania odpowiadają poziomowi A2, a przy rozumieniu tekstu — A2+. W praktyce oznacza to: prosty, ale poprawny angielski, bez rozbudowanych konstrukcji.',
    grammar: [
      { group: 'Czasy', items: ['Present Simple', 'Present Continuous', 'Past Simple', 'Past Continuous', 'Present Perfect', 'Future Simple (will)', 'be going to'] },
      { group: 'Czasowniki modalne', items: ['can / could', 'may', 'must / have to', 'should', 'would like'] },
      { group: 'Konstrukcje', items: ['strona bierna w czasach prostych', 'okresy warunkowe 0 i 1', 'stopniowanie przymiotników i przysłówków', 'tryb rozkazujący', 'bezokolicznik i forma -ing', 'zdania względne (who / which / that)', 'there is / there are', 'too / enough'] },
      { group: 'Wyrazy i formy', items: ['przedimki a / an / the', 'zaimki: osobowe, dzierżawcze, zwrotne, wskazujące, nieokreślone, względne, pytające', 'rzeczowniki: liczba mnoga (także nieregularna), forma dzierżawcza, wyrazy złożone', 'określenia ilości: some, any, much, many, a lot of, (a) few, (a) little', 'liczebniki główne i porządkowe', 'przyimki miejsca, kierunku, czasu i sposobu', 'czasowniki frazowe', 'spójniki'] },
      { group: 'Zdanie', items: ['tworzenie pytań', 'przeczenia', 'szyk wyrazów'] }
    ],
    excluded: [
      { item: 'mowa zależna', why: 'nie pojawia się w wymaganiach dla klasy VIII' },
      { item: 'question tags', why: 'materiał wykraczający poza zakres egzaminu' },
      { item: 'Past Perfect, Future Continuous, Present Perfect Continuous', why: 'czasy ponad poziom A2/A2+' },
      { item: 'okresy warunkowe 2 i 3', why: 'źródła nie są zgodne co do typu 2 — trzymamy go poza codziennym treningiem jako materiał dodatkowy; typ 3 jest poza zakresem' },
      { item: 'rozbudowana strona bierna (czasy złożone)', why: 'na egzaminie wystarczą czasy proste' }
    ],
    vocabulary: ['człowiek', 'miejsce zamieszkania', 'edukacja', 'praca', 'życie prywatne', 'żywienie',
      'zakupy i usługi', 'podróżowanie i turystyka', 'kultura', 'sport', 'zdrowie', 'nauka i technika',
      'świat przyrody', 'życie społeczne'],
    functions: 'Umiejętność zareagowania w codziennej sytuacji: przywitanie i pożegnanie, przedstawienie się, prośba i propozycja, zaproszenie i odpowiedź na nie, przeprosiny i podziękowania, gratulacje, wyrażenie opinii i upodobań, zgoda i sprzeciw, pytanie o informację i jej udzielenie, prośba o radę i doradzanie, pytanie o pozwolenie, instrukcje oraz reakcja na dobrą i złą wiadomość.',
    writing: 'Jedno zadanie otwarte: e-mail albo wpis na blogu, 50–120 wyrazów, z trzema podpunktami do zrealizowania. Punkty przyznaje się za treść, spójność, zakres i poprawność językową.',
    tips: [
      'Wszystkie trzy podpunkty polecenia muszą być rozwinięte — sama wzmianka zwykle nie wystarcza.',
      'W zadaniach na słuchanie nagranie odtwarzane jest dwa razy; pierwszego odsłuchu użyj na ogólny sens, drugiego na szczegóły.',
      'W środkach językowych najczęściej gubi się punkty na parafrazach i tłumaczeniu fragmentów — te typy zadań ćwiczymy osobno.',
      'Uważaj na słowa-klucze czasu (yesterday, since, already) — one rozstrzygają wybór czasu gramatycznego.'
    ],
    sources: 'Opracowanie własne zespołu E8 English na podstawie ogólnodostępnych opisów wymagań egzaminacyjnych. Zakres i punktacja są konfigurowalne w aplikacji i wymagają potwierdzenia w aktualnym informatorze o egzaminie.'
  };

  /* ========================= GAMIFICATION CONFIG ========================= */
  const LEVELS = [
    { id: 'starter', pl: 'Starter', min: 0, max: 500, emoji: '🌱' },
    { id: 'explorer', pl: 'Explorer', min: 500, max: 1500, emoji: '🧭' },
    { id: 'challenger', pl: 'Challenger', min: 1500, max: 3000, emoji: '⚔️' },
    { id: 'expert', pl: 'Expert', min: 3000, max: 5000, emoji: '🎓' },
    { id: 'master', pl: 'Master', min: 5000, max: 8000, emoji: '👑' },
    { id: 'champion', pl: 'E8 Champion', min: 8000, max: Infinity, emoji: '🏆' }
  ];

  const ACHIEVEMENTS = [
    { id: 'first-steps', emoji: '👣', pl: 'Pierwsze kroki', desc: 'Odpowiedz na 10 pytań.', metric: 'answers', target: 10, xp: 30 },
    { id: 'century', emoji: '💯', pl: 'Setka', desc: 'Odpowiedz na 100 pytań.', metric: 'answers', target: 100, xp: 120 },
    { id: 'on-fire', emoji: '🔥', pl: 'On Fire', desc: 'Ucz się 7 dni z rzędu.', metric: 'streak', target: 7, xp: 150 },
    { id: 'unstoppable', emoji: '🚀', pl: 'Nie do zatrzymania', desc: 'Ucz się 30 dni z rzędu.', metric: 'streak', target: 30, xp: 500 },
    { id: 'bookworm', emoji: '📚', pl: 'Bookworm', desc: 'Rozwiąż 40 zadań z czytania.', metric: 'reading', target: 40, xp: 120 },
    { id: 'listener', emoji: '🎧', pl: 'Listener', desc: 'Rozwiąż 40 zadań ze słuchania.', metric: 'listening', target: 40, xp: 120 },
    { id: 'grammar-ninja', emoji: '🥷', pl: 'Grammar Ninja', desc: '20 poprawnych odpowiedzi gramatycznych z rzędu.', metric: 'grammarStreak', target: 20, xp: 200 },
    { id: 'writer', emoji: '✍️', pl: 'Writer', desc: 'Napisz 5 wypowiedzi pisemnych.', metric: 'writings', target: 5, xp: 150 },
    { id: 'perfect-session', emoji: '⭐', pl: 'Perfekcja', desc: 'Ukończ trening ze 100% poprawności.', metric: 'perfectSessions', target: 1, xp: 100 },
    { id: 'comeback', emoji: '🫡', pl: 'Powrót', desc: 'Wróć do nauki po przerwie dłuższej niż 7 dni.', metric: 'comebacks', target: 1, xp: 60 },
    { id: 'boss-slayer', emoji: '👹', pl: 'Pogromca bossów', desc: 'Pokonaj pierwszego bossa.', metric: 'bossWins', target: 1, xp: 250 },
    { id: 'exam-ready', emoji: '📝', pl: 'Gotowy na próbę', desc: 'Ukończ pierwszą symulację egzaminu.', metric: 'exams', target: 1, xp: 150 },
    { id: 'error-hunter', emoji: '🔍', pl: 'Łowca błędów', desc: 'Opanuj 10 błędów z zeszytu błędów.', metric: 'masteredMistakes', target: 10, xp: 180 }
  ];

  const BOSSES = [
    { id: 'boss-pp', emoji: '👹', pl: 'Present Perfect Master', skillId: 'grammar.tenses.present-perfect', unlockMastery: 45, questions: 8, passPct: 80, xp: 250 },
    { id: 'boss-tenses', emoji: '🐉', pl: 'Strażnik Czasów', skillId: 'grammar.tenses', unlockMastery: 55, questions: 10, passPct: 80, xp: 300 },
    { id: 'boss-functions', emoji: '🧙', pl: 'Mistrz Dialogów', skillId: 'functions', unlockMastery: 50, questions: 8, passPct: 75, xp: 220 },
    { id: 'boss-lu', emoji: '🤖', pl: 'Maszyna Transformacji', skillId: 'language-use', unlockMastery: 55, questions: 8, passPct: 80, xp: 280 }
  ];

  /* =========================== FEATURE FLAGS =========================== */
  const FEATURES = {
    writingLab: true, listeningLab: true, readingLab: true, grammarLab: true,
    bossBattles: true, missions: true, streakFreeze: true,
    examSimulator: true, examPrediction: true,
    parentDashboard: true, parentReports: true, teacherDashboard: true, adminPanel: true,
    rescueMode: true, aiFeedback: false, demoTTS: true, confetti: true
  };

  const PLANS = {
    // ⚠️ Ceny także w e8-english.sql (e8_request_plan — treść prośby do administratora)
    free: { id: 'free', pl: 'Free', price: '0 zł', dailyQuestionLimit: 5, features: ['Codziennie 5 pytań', 'Krótki test raz w miesiącu', 'Podstawowe statystyki i zeszyt błędów', 'Postęp na koncie Sowie Fiszki'] },
    premium: { id: 'premium', pl: 'E8 Premium', price: '24,90 zł/mies.', dailyQuestionLimit: Infinity, features: ['Pełny Smart Training bez limitu', 'Writing Lab i Listening Lab', 'Symulacje egzaminu', 'Zeszyt błędów i analiza', 'Prognoza E8'] },
    family: { id: 'family', pl: 'E8 Family', price: '34,90 zł/mies.', dailyQuestionLimit: Infinity, features: ['E8 Premium dla 3 dzieci', 'Jedna opłata na koncie rodzica', 'Panel rodzica', 'Raport tygodniowy', 'Osobny plan nauki dla każdego dziecka'] }
  };

  global.E8 = global.E8 || {};
  global.E8.content = { READINGS, LISTENINGS, WRITING_TASKS, THEORY, SCOPE_GUIDE };
  global.E8.config = { EXAM_CONFIG, LEVELS, ACHIEVEMENTS, BOSSES, FEATURES, PLANS };
})(typeof window !== 'undefined' ? window : globalThis);
