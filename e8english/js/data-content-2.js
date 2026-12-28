/* =========================================================================
   E8 English — czytanie, część 2 (zestawy r6–r30, wszystkie autorskie)
   Dokłada zestawy do E8.content.READINGS (plik data-content.js wczytaj wcześniej).

   Zasady przy dopisywaniu:
   • id zestawu „r-…”, id pytań „r<numer>-q<numer>” — nigdy nie zmieniaj ani nie
     używaj ponownie starego id, bo pod nim są zapisane wyniki uczniów;
   • dokładnie jedna dobra odpowiedź; wyjaśnienie po polsku z cytatem z tekstu;
   • A/B/C/D silnik miesza przy każdym podaniu, ale opcje w lukach (cloze)
     i w answerMap zostają w tej kolejności, w jakiej są tutaj — rozkładaj je;
   • tekst 60–180 wyrazów (`words` liczy się samo), poziom A2 / A2+;
   • po zmianach: node e8english/tools/test.mjs
   ========================================================================= */
(function (global) {
  'use strict';
  const C = global.E8.content;
  const DEF = { status: 'published', sourceType: 'authored', cefr: 'A2+' };
  const q = (o) => Object.assign({ skillIds: [], hints: [], time: 45, section: 'reading' }, DEF, o);
  /** wybór A/B/C(/D) */
  const one = (o) => q(Object.assign({
    type: 'single', instruction: 'Wybierz poprawną odpowiedź zgodnie z tekstem.', solution: o.options[o.answer]
  }, o));
  /** znaczenie słowa z kontekstu */
  const word = (o) => one(Object.assign({
    instruction: 'Co oznacza podane słowo lub wyrażenie w tym tekście?', primarySkillId: 'reading.context-vocabulary'
  }, o));
  /** prawda / fałsz */
  const tf = (o) => q(Object.assign({
    type: 'truefalse', instruction: 'Prawda czy fałsz według tekstu?', primarySkillId: 'reading.true-false'
  }, o));
  const add = (r) => C.READINGS.push(Object.assign(r, { words: r.text.replace(/\{\d+\}/g, ' ').trim().split(/\s+/).length }));

  /* ------------------------------------------------------------------ r6 */
  add({
    id: 'r-lost-tortoise', title: 'Ogłoszenie: zaginął żółw', level: 'A2', format: 'ogłoszenie',
    topicSkills: ['vocabulary.nature', 'vocabulary.home'],
    text:
`HAVE YOU SEEN TOBY?

Our tortoise, Toby, disappeared from our garden in Maple Road on Sunday afternoon. He is about as big as a dinner plate, and he has a small blue letter T painted on his shell.

Toby is friendly and he never bites. If you see him, please don't give him bread or milk. A few green leaves are fine. Put him in a box and call us at any time, even late at night.

My little sister Hania made this notice with me. She can't sleep without saying goodnight to him, so please check your gardens and garages!

Igor and Hania, 07700 900 142`,
    questions: [
      one({ id: 'r6-q1', prompt: 'Why did Igor and Hania write this notice?',
        options: ['They want to sell their pet.', 'They have found somebody’s animal.', 'They need help to find their pet.'], answer: 2,
        primarySkillId: 'reading.main-idea', difficulty: 1,
        explanation: 'Żółw „disappeared from our garden”, a autorzy proszą: „please check your gardens and garages”. Szukają swojego zwierzęcia.',
        hints: ['O co autorzy proszą sąsiadów na końcu ogłoszenia?'],
        commonMistake: 'Pomylenie ogłoszenia „zaginął” z ogłoszeniem „znaleziono”.' }),
      one({ id: 'r6-q2', prompt: 'How can people recognise Toby?',
        options: ['by the letter on his shell', 'by the blue colour of his shell', 'by the box he lives in'], answer: 0,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„he has a small blue letter T painted on his shell” — niebieska jest litera, a nie cała skorupa.',
        hints: ['Do czego odnosi się słowo „blue”?'],
        commonMistake: 'Wybór odpowiedzi z „blue” bez sprawdzenia, co jest niebieskie.' }),
      one({ id: 'r6-q3', prompt: 'What can you give Toby to eat?',
        options: ['some bread', 'some leaves', 'some milk'], answer: 1,
        primarySkillId: 'reading.detail', difficulty: 1,
        explanation: '„please don’t give him bread or milk. A few green leaves are fine.”',
        hints: ['Dwie z tych rzeczy są w tekście zakazane.'],
        commonMistake: 'Pominięcie „don’t” przed listą jedzenia.' }),
      tf({ id: 'r6-q4', prompt: 'You can call Igor and Hania during the night.', answer: true, difficulty: 2,
        explanation: '„call us at any time, even late at night” — można dzwonić o każdej porze, także w nocy.',
        hints: ['Znajdź fragment o dzwonieniu.'], solution: 'Prawda — „even late at night”.',
        commonMistake: 'Odpowiadanie na podstawie własnych zwyczajów, a nie tekstu.' })
    ]
  });

  /* ------------------------------------------------------------------ r7 */
  add({
    id: 'r-cafe-menu', title: 'Menu kawiarni nad jeziorem', level: 'A2', format: 'menu',
    topicSkills: ['vocabulary.food'],
    text:
`THE LAKESIDE CAFÉ
Open every day, 9.00–18.00 (in July and August until 20.00)

BREAKFAST (served until 11.30)
Scrambled eggs on toast £5.50
Pancakes with honey or fresh fruit £6.00

LUNCH (from 12.00)
Soup of the day with bread £4.80
Cheese and tomato sandwich £4.50
Fish and chips £9.20
All our soups are vegetarian.

SWEET THINGS
Home-made apple cake £3.40
Ice cream (two scoops) £3.00

DRINKS
Tea or coffee £2.20
Lemonade £2.50

Children under 10 pay half price for lunch dishes.
Sorry, we can't take cards at the moment because our machine is broken.
Dogs are welcome outside, on the terrace.`,
    questions: [
      one({ id: 'r7-q1', prompt: 'It is 12.30. What can you order?',
        options: ['pancakes with honey', 'soup with bread', 'scrambled eggs'], answer: 1,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: 'Śniadania są „served until 11.30”, więc o 12.30 z tych trzech dań zostaje tylko zupa z części LUNCH „from 12.00”.',
        hints: ['Sprawdź godziny przy nazwach części menu.'],
        commonMistake: 'Szukanie samej nazwy dania bez sprawdzenia godzin.' }),
      one({ id: 'r7-q2', prompt: 'How much do fish and chips cost for a nine-year-old child?',
        options: ['£4.60', '£9.20', '£3.00'], answer: 0,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„Children under 10 pay half price for lunch dishes” — połowa z £9.20 to £4.60.',
        hints: ['Przeczytaj uwagi pod cenami.', 'Dziewięciolatek ma mniej niż 10 lat.'],
        commonMistake: 'Podanie ceny z menu bez zniżki dla dzieci.' }),
      one({ id: 'r7-q3', prompt: 'How can you pay in the café now?',
        options: ['only by card', 'by card or in cash', 'only in cash'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„we can’t take cards at the moment because our machine is broken” — zostaje tylko gotówka (cash).',
        hints: ['Co się zepsuło?'],
        commonMistake: 'Zauważenie słowa „cards” bez „can’t”.' }),
      tf({ id: 'r7-q4', prompt: 'In August the café is still open at half past seven in the evening.', answer: true, difficulty: 3,
        explanation: 'W lipcu i sierpniu kawiarnia działa „until 20.00”, a „half past seven in the evening” to 19.30.',
        hints: ['Sprawdź, co jest w nawiasie przy godzinach otwarcia.'], solution: 'Prawda — w sierpniu jest otwarte do 20.00.',
        commonMistake: 'Odczytanie tylko pierwszych godzin (do 18.00).' })
    ]
  });

  /* ------------------------------------------------------------------ r8 */
  add({
    id: 'r-three-rooms', title: 'Trzy osoby o swoich pokojach', level: 'A2+', format: 'dobieranie',
    topicSkills: ['vocabulary.home'],
    text:
`A. FREYA
I share my room with my older sister, and it isn't always easy. She likes everything tidy and I don't. Last year we put a tall bookcase in the middle, so now each of us has her own half. The window is in my half, which I love.

B. MATEUS
My room is at the top of the house. It's quite small, and the ceiling is so low that my dad can't stand up straight in there. In summer it gets really hot, so I sleep with the window open. Still, I wouldn't change it. I painted the walls myself and nobody else comes up here.

C. SANA
We moved house in March, and for the first time I have a room of my own. It's bigger than I need, to be honest. There is only a bed and a desk in it so far, because I'm saving money for a comfortable chair and some plants.`,
    questions: [
      q({ id: 'r8-q1', type: 'match', instruction: 'Przeczytaj teksty i dopasuj do każdego zdania właściwą osobę. Ta sama osoba może pasować więcej niż raz.',
        prompt: 'O której osobie jest mowa?',
        lefts: [
          'This person hasn’t got much furniture yet.',
          'This person decorated the room without help.',
          'This person’s room is divided into two parts.',
          'This person’s room is uncomfortable in warm weather.'
        ],
        rightOptions: ['A. Freya', 'B. Mateus', 'C. Sana'],
        answerMap: [2, 1, 0, 1],
        primarySkillId: 'reading.matching', difficulty: 3, time: 110,
        explanation: 'Sana ma „only a bed and a desk”, Mateus mówi „I painted the walls myself” i „In summer it gets really hot”, a u Freyi „each of us has her own half”.',
        hints: ['Zdania z lewej mówią to samo co teksty, ale innymi słowami.', 'Jedna osoba pasuje do dwóch zdań.'],
        solution: 'Sana — mało mebli; Mateus — pomalowane ściany i upał latem; Freya — pokój podzielony na pół.',
        commonMistake: 'Szukanie takich samych słów zamiast tego samego znaczenia.' }),
      one({ id: 'r8-q2', prompt: 'What is true about both Freya and Mateus?',
        options: ['They share a room.', 'They moved house this year.', 'They want to have a bigger room in the future.', 'They like something about their room.'], answer: 3,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: 'Freya o oknie: „which I love”, Mateus: „I wouldn’t change it”. Pokój dzieli tylko Freya, a przeprowadzka dotyczy Sany.',
        hints: ['Odrzuć zdania, które pasują tylko do jednej osoby.'],
        commonMistake: 'Wybór informacji prawdziwej tylko dla jednej z osób.' })
    ]
  });

  /* ------------------------------------------------------------------ r9 */
  add({
    id: 'r-week-without-phone', title: 'Blog: tydzień bez telefonu', level: 'A2+', format: 'blog',
    topicSkills: ['vocabulary.science-tech', 'vocabulary.family-social'],
    text:
`Last month our class did an experiment: seven days without a mobile phone. Our teacher kept all the phones in her desk, and we could only ring our parents from the school office.

The first two days were awful. I kept putting my hand in my pocket to check something that wasn't there. On the bus I didn't know what to do, so I looked out of the window. I noticed a bakery that was completely new to me, although I go that way every day!

By the end of the week I was sleeping better, and I finished a whole book. The hardest thing was arranging to meet my friends. We had to agree on a time and a place at school, and then everybody really had to be there.

Would I do it again? Yes, but for a weekend, not for a week. My phone is useful. I just don't want it to be the first thing I touch every morning.`,
    questions: [
      one({ id: 'r9-q1', prompt: 'What is the best title for this text?',
        options: ['How to choose a new phone', 'What I learnt without my phone', 'Why our school has banned phones', 'My favourite bus journey'], answer: 1,
        primarySkillId: 'reading.main-idea', difficulty: 2,
        explanation: 'Cały tekst opisuje „seven days without a mobile phone” i to, co się w tym czasie zmieniło. Autobus to tylko szczegół.',
        hints: ['Tytuł musi pasować do wszystkich akapitów.'],
        commonMistake: 'Wybór tytułu, który pasuje do jednego zdania.' }),
      one({ id: 'r9-q2', prompt: 'What did the writer find most difficult?',
        options: ['travelling to school by bus', 'talking to parents', 'making plans with friends', 'finishing a book'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„The hardest thing was arranging to meet my friends.” — „arranging to meet” to właśnie umawianie się.',
        hints: ['Znajdź wyrażenie, które znaczy to samo co „most difficult”.'],
        commonMistake: 'Wybór autobusu, bo „the first two days were awful”.' }),
      word({ id: 'r9-q3', prompt: '“I noticed a bakery that was completely new to me” — “noticed” means:',
        options: ['visited', 'wrote about', 'looked for', 'saw'], answer: 3, difficulty: 3,
        explanation: 'Osoba pisząca „looked out of the window” i zobaczyła piekarnię. „notice” = zauważyć.',
        hints: ['Co można zrobić z piekarnią, patrząc przez okno autobusu?'],
        commonMistake: 'Mylenie „notice” (zauważyć) z „note” (zanotować).' }),
      one({ id: 'r9-q4', prompt: 'What does the writer think about phones now?',
        options: ['They are useful, but we need breaks from them.', 'Students should never be allowed to take them to school.', 'Life is always better without them.', 'They are too expensive for teenagers.'], answer: 0,
        primarySkillId: 'reading.inference', difficulty: 4,
        explanation: '„My phone is useful. I just don’t want it to be the first thing I touch every morning.” — telefon tak, ale z umiarem.',
        hints: ['Opinia jest w ostatnim akapicie.'],
        commonMistake: 'Wybór zbyt mocnego zdania ze słowem „never” albo „always”.' })
    ]
  });

  /* ----------------------------------------------------------------- r10 */
  const BAKER = [
    'Then one day she let him try his own recipe.',
    'However, he always finds time for them on Sunday afternoons.',
    'Unfortunately, the shop is closed at weekends.',
    'His working day begins at four o’clock in the morning.'
  ];
  add({
    id: 'r-gaps-bakery', title: 'Najmłodszy piekarz w mieście (zdania do luk)', level: 'A2+', format: 'zdania do luk',
    topicSkills: ['vocabulary.work', 'vocabulary.food'],
    text:
`THE YOUNGEST BAKER IN TOWN

Seventeen-year-old Callum Reid gets up when most people are fast asleep. {1} By the time his friends are having breakfast, he has already made two hundred bread rolls.

Callum started helping in his aunt's bakery three years ago. At first he only washed the trays and cleaned the floor. {2} Now there is always a queue for his cheese bread on Saturdays, and some customers travel from other towns to buy it.

It isn't an easy job. He is often too tired to go out with his friends in the evening. {3} "They understand," he says. "And they know I'll bring something tasty!"`,
    questions: [
      q({ id: 'r10-q1', type: 'cloze', instruction: 'Uzupełnij luki w tekście zdaniami. Jedno zdanie zostało podane dodatkowo i nie pasuje do żadnej luki.',
        text: 'Luka 1: {1}\nLuka 2: {2}\nLuka 3: {3}',
        gaps: [{ options: BAKER, answer: 3 }, { options: BAKER, answer: 0 }, { options: BAKER, answer: 1 }],
        primarySkillId: 'reading.matching', skillIds: ['reading.detail'], difficulty: 4, time: 130,
        explanation: 'Luka 1: wstaje, gdy inni śpią → praca od czwartej rano. Luka 2: „she” to ciocia, a dalej mowa o jego chlebie. Luka 3: „them” to przyjaciele, a dalej „They understand”. Zamknięty w weekend sklep nie pasuje, bo w sobotę stoi tam kolejka.',
        hints: ['Sprawdź, do kogo odnoszą się słowa „she” i „them”.', 'W tekście jest kolejka w sobotę — które zdanie się z tym kłóci?'],
        solution: '1 – początek pracy o czwartej, 2 – własny przepis, 3 – czas dla przyjaciół w niedzielę.',
        commonMistake: 'Wstawienie zdania o zamkniętym sklepie tylko dlatego, że zaczyna się od „Unfortunately”.' }),
      one({ id: 'r10-q2', prompt: 'What do we learn about Callum’s cheese bread?',
        options: ['It is his aunt’s old recipe.', 'It is only sold in other towns.', 'It is popular with customers.', 'It is cheaper on Saturdays.'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„there is always a queue for his cheese bread” — skoro stoi kolejka, klienci go lubią.',
        hints: ['Co znaczy „queue”?'],
        commonMistake: 'Mylenie „from other towns” (klienci przyjeżdżają) z „in other towns”.' })
    ]
  });

  /* ----------------------------------------------------------------- r11 */
  add({
    id: 'r-note-museum', title: 'Muzeum zabawek (uzupełnij e-mail)', level: 'A2+', format: 'notatka z lukami',
    topicSkills: ['vocabulary.culture'],
    text:
`THE OLD TOY MUSEUM

Do you know how your grandparents played? Come and see more than 900 toys from the last hundred years: wooden trains, paper dolls and the first computer games.

Opening hours: Tuesday–Sunday, 10.00–17.00. The museum is closed on Mondays.
Tickets: adults £8, students £5, children under 6 free.
How to get here: take bus number 14 from the railway station and get off at Castle Street. There is no car park.

NEW! Every Saturday at 11.00 you can build your own kite with our guide. The workshop is free, but you must book a place on our website.

Please do not bring food into the museum. You can leave your bags in the lockers next to the entrance.`,
    questions: [
      q({ id: 'r11-q1', type: 'cloze', instruction: 'Przeczytaj ulotkę i uzupełnij e-mail. W każdą lukę wpisz jeden wyraz lub liczbę.',
        text: 'Hi Leo,\nLet’s go to the toy museum on Saturday! A student ticket costs {1} pounds. We can take bus number {2} from the station. At 11.00 there is a workshop, so we can make a {3} there. And we should have lunch before we go in, because {4} is not allowed in the museum.',
        gaps: [
          { accepted: ['5', 'five'] },
          { accepted: ['14', 'fourteen'] },
          { accepted: ['kite'] },
          { accepted: ['food', 'eating'] }
        ],
        primarySkillId: 'reading.detail', difficulty: 3, time: 120,
        explanation: 'W ulotce: „students £5”, „bus number 14”, „build your own kite” i „Please do not bring food into the museum”.',
        hints: ['Są trzy ceny — szukaj tej dla uczniów.', '„build” w ulotce i „make” w e-mailu znaczą tu to samo.'],
        solution: '5 pounds · bus number 14 · a kite · food',
        commonMistake: 'Wpisanie pierwszej ceny z listy (dla dorosłych).' }),
      one({ id: 'r11-q2', prompt: 'Who doesn’t have to pay for a ticket?',
        options: ['a student', 'a five-year-old girl', 'a person who comes by bus'], answer: 1,
        primarySkillId: 'reading.inference', difficulty: 2,
        explanation: '„children under 6 free” — pięcioletnia dziewczynka ma mniej niż 6 lat.',
        hints: ['Szukaj słowa „free” przy cenach biletów.'],
        commonMistake: 'Połączenie „free” z warsztatem zamiast z biletem.' }),
      tf({ id: 'r11-q3', prompt: 'You can get to the museum by public transport.', answer: true, difficulty: 2,
        explanation: '„take bus number 14 from the railway station” — autobus to transport publiczny (public transport).',
        hints: ['Co znaczy „public transport”?'], solution: 'Prawda — autobusem numer 14.',
        commonMistake: 'Zaznaczenie „fałsz”, bo w tekście nie ma słów „public transport”.' })
    ]
  });

  /* ----------------------------------------------------------------- r12 */
  add({
    id: 'r-hedgehogs', title: 'Jeże w naszych ogrodach', level: 'A2+', format: 'artykuł',
    topicSkills: ['vocabulary.nature'],
    text:
`A hedgehog is a small animal with thousands of sharp spines on its back. When it is frightened, it rolls into a ball and waits until the danger has gone.

Hedgehogs look for food at night. They eat insects and worms, so gardeners love them. In autumn they eat as much as they can, because they sleep through the coldest months of the year.

Life in modern towns is difficult for them. Roads are dangerous, and high fences stop them from moving between gardens. You can help in a simple way: ask an adult to make a small hole at the bottom of your fence. Leave some dry leaves in a quiet corner, too. A hedgehog may use them to make a winter bed.

If you want to give a hedgehog something to drink, put out a bowl of water, not milk. Milk can make it ill.`,
    questions: [
      tf({ id: 'r12-q1', prompt: 'Hedgehogs are usually active during the day.', answer: false, difficulty: 2,
        explanation: '„Hedgehogs look for food at night.” — są aktywne w nocy.',
        hints: ['Kiedy jeże szukają jedzenia?'], solution: 'Fałsz — jeże szukają jedzenia w nocy.',
        commonMistake: 'Zgadywanie bez znalezienia odpowiedniego zdania.' }),
      tf({ id: 'r12-q2', prompt: 'Gardeners are happy when hedgehogs visit their gardens.', answer: true, difficulty: 2,
        explanation: '„They eat insects and worms, so gardeners love them.”',
        hints: ['Szukaj słowa „gardeners”.'], solution: 'Prawda — ogrodnicy je lubią, bo jeże zjadają owady.',
        commonMistake: 'Pominięcie drugiej części zdania po „so”.' }),
      tf({ id: 'r12-q3', prompt: 'High fences make life easier for hedgehogs in towns.', answer: false, difficulty: 3,
        explanation: '„high fences stop them from moving between gardens” — wysokie płoty przeszkadzają jeżom.',
        hints: ['Co znaczy „stop somebody from doing something”?'], solution: 'Fałsz — płoty utrudniają jeżom życie.',
        commonMistake: 'Myślenie, że płot chroni jeża, bo tak podpowiada wyobraźnia, a nie tekst.' }),
      one({ id: 'r12-q4', prompt: 'What does the writer want readers to do?',
        options: ['keep a hedgehog at home as a pet', 'make gardens safe for hedgehogs', 'stop growing plants', 'take hedgehogs to the vet'], answer: 1,
        primarySkillId: 'reading.main-idea', difficulty: 3,
        explanation: '„You can help in a simple way” — dziura w płocie, suche liście i miska wody, czyli ogród przyjazny dla jeży.',
        hints: ['Zobacz, jakie rady są w dwóch ostatnich akapitach.'],
        commonMistake: 'Dopowiadanie rad, których w tekście nie ma.' }),
      word({ id: 'r12-q5', prompt: '“When it is frightened, it rolls into a ball” — “frightened” means:',
        options: ['afraid', 'hungry', 'sleepy', 'angry'], answer: 0, difficulty: 2,
        explanation: 'Jeż zwija się w kulkę i czeka, aż minie „the danger” (niebezpieczeństwo), czyli się boi. „frightened” = przestraszony.',
        hints: ['Na co czeka jeż zwinięty w kulkę?'],
        commonMistake: 'Zgadywanie bez przeczytania końca zdania.' })
    ]
  });

  /* ----------------------------------------------------------------- r13 */
  add({
    id: 'r-email-host-family', title: 'E-mail od rodziny z wymiany', level: 'A2+', format: 'e-mail',
    topicSkills: ['vocabulary.family-social', 'vocabulary.home'],
    text:
`Hi Zuzia,

We're all excited that you're staying with us for two weeks! Let me tell you a bit about my family.

There are five of us: Mum, Dad, my twin brothers and me. The twins are four and they wake up at six, so don't bring an alarm clock. You won't need one! My dad works at the hospital at night. That's why we try to be quiet in the afternoon, when he's asleep.

Everybody helps at home. My job is to feed the dog, and you can choose yours when you arrive: setting the table or watering the plants.

On weekdays we eat dinner at half past six. Is there anything you don't eat? Please tell me soon, because Mum goes shopping on Thursdays.

See you on Saturday!
Ollie`,
    questions: [
      one({ id: 'r13-q1', prompt: 'Why won’t Zuzia need an alarm clock?',
        options: ['Ollie’s dad will wake her up.', 'She can get up late.', 'Two small boys get up early.', 'The dog is noisy in the morning.'], answer: 2,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„The twins are four and they wake up at six” — mali bracia Olliego obudzą wszystkich.',
        hints: ['Kto w tym domu wstaje o szóstej?'],
        commonMistake: 'Wybór osoby lub zwierzęcia z tekstu bez sprawdzenia związku z budzikiem.' }),
      one({ id: 'r13-q2', prompt: 'When does Ollie’s dad sleep?',
        options: ['in the afternoon', 'at night', 'in the evening', 'only at weekends'], answer: 0,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„we try to be quiet in the afternoon, when he’s asleep”. W nocy tata pracuje.',
        hints: ['Tata pracuje w nocy — co robi po południu?'],
        commonMistake: 'Wybór „at night”, bo to wyrażenie stoi obok słowa „dad”.' }),
      one({ id: 'r13-q3', prompt: 'What should Zuzia do before she comes?',
        options: ['choose her job at home', 'buy food for dinner', 'learn how to feed the dog', 'say what food she doesn’t eat'], answer: 3,
        primarySkillId: 'reading.detail', difficulty: 3,
        explanation: '„Is there anything you don’t eat? Please tell me soon”. Zadanie w domu wybierze dopiero „when you arrive”.',
        hints: ['Poszukaj prośby ze słowem „please”.'],
        commonMistake: 'Pomylenie tego, co przed przyjazdem, z tym, co po przyjeździe.' }),
      tf({ id: 'r13-q4', prompt: 'Ollie has got two brothers who are the same age.', answer: true, difficulty: 2,
        explanation: '„my twin brothers” — „twins” to bliźniacy, a obaj mają cztery lata.',
        hints: ['Co znaczy „twins”?'], solution: 'Prawda — bracia Olliego to bliźniacy.',
        commonMistake: 'Nieznajomość słowa „twin”.' })
    ]
  });

  /* ----------------------------------------------------------------- r14 */
  add({
    id: 'r-headings-nurse', title: 'Cztery rady szkolnej pielęgniarki (nagłówki)', level: 'A2', format: 'dobieranie',
    topicSkills: ['vocabulary.health'],
    text:
`FOUR TIPS FROM OUR SCHOOL NURSE

Text 1
You don't feel thirsty in winter, do you? Your body needs water then, too. Keep a bottle on your desk and finish it before the last lesson.

Text 2
Is your school bag heavier than your little cousin? Take out everything you don't need today. Carry the bag on both shoulders, not on one.

Text 3
After thirty minutes in front of a screen, look out of the window for a moment. Find the tree or building that is the furthest away. This short break makes a real difference.

Text 4
You can't learn much on an empty stomach. If you never have time in the morning, prepare a sandwich or some yoghurt with fruit the evening before.`,
    questions: [
      q({ id: 'r14-q1', type: 'match', instruction: 'Dopasuj nagłówek do każdego tekstu. Jeden nagłówek został podany dodatkowo i nie pasuje do żadnego tekstu.',
        prompt: 'Dobierz nagłówki:',
        pairs: [
          { l: 'Text 1', r: 'Drink enough every day' },
          { l: 'Text 2', r: 'Look after your back' },
          { l: 'Text 3', r: 'Give your eyes a rest' },
          { l: 'Text 4', r: 'Don’t skip breakfast' }
        ],
        extraOptions: ['Go to bed earlier'],
        primarySkillId: 'reading.matching', difficulty: 3, time: 110,
        explanation: 'Tekst 1: „needs water”. Tekst 2: ciężka torba i „both shoulders” → plecy. Tekst 3: przerwa od ekranu i patrzenie w dal → oczy. Tekst 4: „empty stomach” i „in the morning” → śniadanie.',
        hints: ['Zapytaj przy każdym tekście: o jaką część ciała lub czynność chodzi?', '„the evening before” nie mówi o spaniu, tylko o przygotowaniu jedzenia.'],
        solution: '1 – picie wody, 2 – plecy, 3 – oczy, 4 – śniadanie.',
        commonMistake: 'Dobranie „Go to bed earlier” do tekstu 4 przez słowo „evening”.' }),
      one({ id: 'r14-q2', prompt: 'What does the nurse say about school bags?',
        options: ['Carry fewer things in them.', 'Buy a smaller and lighter one.', 'Leave them at school.'], answer: 0,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„Take out everything you don’t need today” — w torbie ma być mniej rzeczy.',
        hints: ['Co trzeba wyjąć z torby?'],
        commonMistake: 'Wybór rady, która brzmi rozsądnie, ale nie ma jej w tekście.' })
    ]
  });

  /* ----------------------------------------------------------------- r15 */
  add({
    id: 'r-swap-day', title: 'Dzień wymiany rzeczy', level: 'A2+', format: 'artykuł',
    topicSkills: ['vocabulary.shopping', 'vocabulary.society'],
    text:
`Nobody paid for anything in the sports hall of Greenhill School last Friday, but everybody went home with something new. The student council organised the school's first Swap Day.

The rules were simple. Each student could bring up to five things: clothes, books or games. Everything had to be clean and in good condition. For each thing you got one paper token, and with one token you could choose one thing from the tables.

"I was afraid that people would only bring rubbish," says Maja, who had the idea. "I was wrong! The board games disappeared in ten minutes."

At the end, forty-two jumpers and a lot of children's books were left. The students didn't throw them away. They gave them to a charity shop in the town centre. The next Swap Day will take place in spring, and this time parents will be able to join in.`,
    questions: [
      one({ id: 'r15-q1', prompt: 'How did students get things at Swap Day?',
        options: ['They paid a little money for them.', 'They gave something of their own.', 'They won them in a board game.', 'They bought tokens at the door.'], answer: 1,
        primarySkillId: 'reading.detail', difficulty: 3,
        explanation: 'Za każdą przyniesioną rzecz „you got one paper token”, a za żeton wybierało się inną rzecz. „Nobody paid for anything.”',
        hints: ['Pierwsze zdanie wyklucza dwie odpowiedzi.'],
        commonMistake: 'Uznanie, że żetony (tokens) się kupowało.' }),
      one({ id: 'r15-q2', prompt: 'What happened to the things that nobody took?',
        options: ['They were thrown away.', 'They went back to their owners.', 'They were kept for spring.', 'They were given to a shop.'], answer: 3,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„They gave them to a charity shop in the town centre.”',
        hints: ['Przeczytaj ostatni akapit.'],
        commonMistake: 'Pominięcie „didn’t” w zdaniu „The students didn’t throw them away”.' }),
      one({ id: 'r15-q3', prompt: 'How did Maja feel when she saw what people brought?',
        options: ['pleasantly surprised', 'disappointed', 'bored', 'worried about the parents'], answer: 0,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: 'Maja bała się, że ludzie przyniosą śmieci, a potem mówi: „I was wrong!” — zaskoczyło ją to na plus.',
        hints: ['Porównaj, czego się bała, z tym, co się stało.'],
        commonMistake: 'Zatrzymanie się na słowie „afraid” i pominięcie „I was wrong!”.' }),
      word({ id: 'r15-q4', prompt: '“Everything had to be clean and in good condition” — “in good condition” means:',
        options: ['very expensive', 'completely new', 'not damaged', 'easy to carry'], answer: 2, difficulty: 3,
        explanation: '„in good condition” = w dobrym stanie. Rzeczy były używane, ale nie mogły być zniszczone.',
        hints: ['Czy na wymianę przynosi się rzeczy nowe, czy używane?'],
        commonMistake: 'Mylenie „w dobrym stanie” z „nowe”.' })
    ]
  });

  /* ----------------------------------------------------------------- r16 */
  add({
    id: 'r-chat-saturday', title: 'Czat grupowy: łyżwy w sobotę', level: 'A2', format: 'wiadomości',
    topicSkills: ['vocabulary.family-social', 'functions.suggestions'],
    text:
`GROUP CHAT: SATURDAY

ELLA: Hi everyone! Who wants to go ice skating on Saturday morning?
NOAH: Me! But the rink is full of little kids in the morning. What about the evening?
ELLA: I can't. My grandparents are coming for dinner at six.
PRIYA: I've got a dance class until one. I could be there at two.
NOAH: Two is fine with me. How much is it?
ELLA: £6, or £9 if you need skates.
PRIYA: I've got my own. Noah, what size are your feet? My brother's skates are a 42 and he never uses them.
NOAH: 42! You're a star, Priya!
ELLA: Great, two o'clock then. Let's meet in front of the rink ten minutes earlier and buy the tickets together. And please don't be late this time, Noah!`,
    questions: [
      one({ id: 'r16-q1', prompt: 'When are they going to skate?',
        options: ['in the morning', 'in the afternoon', 'in the evening'], answer: 1,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: 'Ella podsumowuje: „Great, two o’clock then” — druga po południu.',
        hints: ['Ostateczna decyzja jest na końcu rozmowy.'],
        commonMistake: 'Wybór pierwszej propozycji (rano), która się nie sprawdziła.' }),
      one({ id: 'r16-q2', prompt: 'How much will Noah probably pay?',
        options: ['£9', 'nothing', '£6'], answer: 2,
        primarySkillId: 'reading.inference', difficulty: 4,
        explanation: 'Wejście kosztuje £6, a £9 płaci się „if you need skates”. Noah pożyczy łyżwy brata Priyi, więc zapłaci £6.',
        hints: ['Czy Noah musi wypożyczyć łyżwy na lodowisku?'],
        commonMistake: 'Zapomnienie o łyżwach, które przyniesie Priya.' }),
      one({ id: 'r16-q3', prompt: 'What time will they meet in front of the rink?',
        options: ['at 2.10', 'at 2.00', 'at 1.50'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 3,
        explanation: 'Zaczynają o drugiej, ale spotykają się „ten minutes earlier”, czyli o 1.50.',
        hints: ['Co znaczy „ten minutes earlier”?'],
        commonMistake: 'Mylenie „earlier” (wcześniej) z „later” (później).' }),
      one({ id: 'r16-q4', prompt: 'What do we learn about Noah?',
        options: ['He was late in the past.', 'He can’t skate.', 'He looks after little children.'], answer: 0,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„please don’t be late this time, Noah” — skoro „tym razem”, to wcześniej już się spóźnił.',
        hints: ['Zwróć uwagę na słowa „this time”.'],
        commonMistake: 'Pominięcie małych słów, które zmieniają sens (tu: „this time”).' })
    ]
  });

  /* ----------------------------------------------------------------- r17 */
  add({
    id: 'r-pool-rules', title: 'Zasady na basenie', level: 'A2', format: 'regulamin',
    topicSkills: ['vocabulary.sport'],
    text:
`SEAL BAY SWIMMING POOL
Please read before you swim!

• Take a shower before you go into the water.
• Everybody must wear a swimming cap. You can borrow one at the desk for free.
• Children under 8 may use the pool only with an adult.
• The deep pool is for good swimmers. If you can't swim 50 metres, please stay in the small pool.
• You can use armbands and small balls, but large toys are not allowed.
• Don't run! The floor is wet.
• On Thursdays from 4 to 6 p.m. the deep pool is closed because of diving lessons. The small pool is open as usual.

Have you lost something? We keep lost things for two weeks. Ask at the desk.`,
    questions: [
      tf({ id: 'r17-q1', prompt: 'You can use a swimming cap from the desk without paying.', answer: true, difficulty: 2,
        explanation: '„You can borrow one at the desk for free” — „one” to czepek, a „for free” znaczy za darmo.',
        hints: ['Do czego odnosi się słowo „one”?'], solution: 'Prawda — czepek można pożyczyć za darmo.',
        commonMistake: 'Założenie, że za czepek trzeba zapłacić.' }),
      tf({ id: 'r17-q2', prompt: 'A seven-year-old child mustn’t swim here alone.', answer: true, difficulty: 3,
        explanation: '„Children under 8 may use the pool only with an adult” — siedmiolatek potrzebuje opieki dorosłego.',
        hints: ['Czy 7 lat to „under 8”?'], solution: 'Prawda — dziecko poniżej 8 lat musi być z dorosłym.',
        commonMistake: 'Pominięcie słowa „only”.' }),
      tf({ id: 'r17-q3', prompt: 'On Thursdays at five o’clock you can’t swim in any of the pools.', answer: false, difficulty: 3,
        explanation: 'Zamknięty jest tylko głęboki basen: „The small pool is open as usual.”',
        hints: ['W tekście są dwa baseny.'], solution: 'Fałsz — mały basen jest wtedy otwarty.',
        commonMistake: 'Zatrzymanie się na słowie „closed” i nieprzeczytanie następnego zdania.' }),
      one({ id: 'r17-q4', prompt: 'Adam left his goggles at the pool ten days ago. What should he do?',
        options: ['buy new ones, because it is too late', 'ask about them at the desk', 'look for them in the deep pool'], answer: 1,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„We keep lost things for two weeks. Ask at the desk.” Dziesięć dni to mniej niż dwa tygodnie.',
        hints: ['Ile dni to „two weeks”?'],
        commonMistake: 'Nieporównanie dziesięciu dni z dwoma tygodniami.' })
    ]
  });

  /* ----------------------------------------------------------------- r18 */
  add({
    id: 'r-island-no-cars', title: 'Wakacje na wyspie bez samochodów', level: 'A2+', format: 'blog',
    topicSkills: ['vocabulary.travel'],
    text:
`Every summer my parents choose a place for our holiday, and every summer I complain. This year was different.

We stayed on a tiny island in Croatia where cars are not allowed. When we got off the ferry, a man with a small electric cart took our suitcases, and we walked to our flat. It took twenty-five minutes, uphill, in the heat. "This is going to be terrible," I thought.

But then something changed. Because there was no traffic, my parents let me go everywhere alone. I went to the harbour before breakfast to buy fish, and I learnt how to say good morning in Croatian. In the evenings local kids taught me a ball game on the beach. I still don't understand all the rules!

On the last day I was the only person in my family who didn't want to pack. We're going back next July, and this time it was my idea.`,
    questions: [
      one({ id: 'r18-q1', prompt: 'What is the text mainly about?',
        options: ['how the writer began to enjoy a holiday', 'how to travel cheaply to an island in Croatia', 'why cars are bad for nature', 'what people eat in Croatia'], answer: 0,
        primarySkillId: 'reading.main-idea', difficulty: 3,
        explanation: 'Najpierw „This is going to be terrible”, a na końcu „We’re going back next July, and this time it was my idea” — zmieniło się nastawienie do wakacji.',
        hints: ['Porównaj początek i koniec tekstu.'],
        commonMistake: 'Wybór tematu, o którym w tekście jest tylko jedno zdanie.' }),
      one({ id: 'r18-q2', prompt: 'Why did the writer’s parents let their child go out alone?',
        options: ['They were busy every day.', 'There were no cars on the island.', 'Local kids looked after the writer.', 'The flat was near the beach.'], answer: 1,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„Because there was no traffic, my parents let me go everywhere alone.” — „no traffic” = brak ruchu ulicznego.',
        hints: ['Szukaj zdania zaczynającego się od „Because”.'],
        commonMistake: 'Wybór powodu, który brzmi prawdopodobnie, ale nie ma go w tekście.' }),
      word({ id: 'r18-q3', prompt: '“every summer I complain” — “complain” means:',
        options: ['choose the best place', 'stay at home', 'help with the plans', 'say that I’m not happy'], answer: 3, difficulty: 3,
        explanation: '„complain” = narzekać. Podpowiada to następne zdanie: „This year was different”, czyli tym razem było dobrze.',
        hints: ['Miejsce wybierają rodzice. Jak reaguje na to dziecko?'],
        commonMistake: 'Mylenie „complain” z „explain” (wyjaśniać).' }),
      one({ id: 'r18-q4', prompt: 'How did the writer feel on the last day?',
        options: ['happy to go home', 'angry with the parents', 'sad to leave', 'worried about the ferry'], answer: 2,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„I was the only person in my family who didn’t want to pack” — nie chciało się wyjeżdżać.',
        hints: ['Dlaczego ktoś nie chce się pakować?'],
        commonMistake: 'Zrozumienie „didn’t want to pack” jako zwykłego lenistwa.' })
    ]
  });

  /* ----------------------------------------------------------------- r19 */
  add({
    id: 'r-three-summer-jobs', title: 'Trzy wakacyjne prace', level: 'A2+', format: 'dobieranie',
    topicSkills: ['vocabulary.work'],
    text:
`A. KOFI
Last summer I picked strawberries on a farm near my home. We started at five in the morning, before it got too hot. My back hurt all the time, but I laughed more than ever, because there were six of us from the same class.

B. HELENA
I looked after two dogs while my neighbours were away. It sounds easy, but one of them pulled so hard that I fell into a pond! And I didn't earn a penny. The neighbours gave me ten cinema tickets instead, so I can't complain.

C. TOMASZ
My uncle has a bicycle workshop, and I spent July there. At the beginning I only cleaned wheels. By the end I could repair a flat tyre in four minutes! Now my friends bring me their bikes, so I suppose I've already started my own business.`,
    questions: [
      q({ id: 'r19-q1', type: 'match', instruction: 'Przeczytaj teksty i dopasuj do każdego zdania właściwą osobę. Ta sama osoba może pasować więcej niż raz.',
        prompt: 'O której osobie jest mowa?',
        lefts: [
          'This person learnt a useful skill at work.',
          'This person worked with friends from school.',
          'This person got something other than money for the job.',
          'This person had to get up very early.'
        ],
        rightOptions: ['A. Kofi', 'B. Helena', 'C. Tomasz'],
        answerMap: [2, 0, 1, 0],
        primarySkillId: 'reading.matching', difficulty: 3, time: 110,
        explanation: 'Tomasz: „I could repair a flat tyre in four minutes”. Kofi: „six of us from the same class” i „We started at five in the morning”. Helena: „ten cinema tickets instead”.',
        hints: ['Przy zdaniu o zapłacie szukaj słowa „instead”.', 'Dwa zdania dotyczą tej samej osoby.'],
        solution: 'Tomasz — nowa umiejętność; Kofi — praca z kolegami i wczesne wstawanie; Helena — bilety zamiast pieniędzy.',
        commonMistake: 'Łączenie „friends” z Tomaszem, bo tylko w jego tekście jest to słowo.' }),
      one({ id: 'r19-q2', prompt: 'What problem did Helena have at work?',
        options: ['She lost a dog.', 'She got wet.', 'She was late for the cinema.', 'She argued with her neighbours.'], answer: 1,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„I fell into a pond” — kto wpada do stawu, ten jest cały mokry.',
        hints: ['Co znaczy „pond”?'],
        commonMistake: 'Szukanie słowa „wet” w tekście zamiast wniosku.' })
    ]
  });

  /* ----------------------------------------------------------------- r20 */
  const TENT = [
    'A fat ginger cat looked back at us.',
    'We were too scared to speak.',
    'We started right after lunch.',
    'The next day we went home by train.'
  ];
  add({
    id: 'r-gaps-camping', title: 'Pierwsza noc pod namiotem (zdania do luk)', level: 'A2+', format: 'zdania do luk',
    topicSkills: ['vocabulary.travel', 'vocabulary.nature'],
    text:
`OUR FIRST NIGHT IN A TENT

My cousin Bruno and I wanted to sleep in a tent, and in June my aunt finally let us put one up at the bottom of her garden. {1} It took us two hours, because we didn't read the instructions.

In the evening we ate cold pizza and told each other ghost stories. At about midnight we heard a strange noise. Something was walking around the tent! {2} We didn't move for ten minutes.

In the end Bruno switched on his torch and opened the tent. {3} It was eating the rest of our pizza, and it wasn't interested in us at all. We laughed so loudly that my aunt came out in her pyjamas.`,
    questions: [
      q({ id: 'r20-q1', type: 'cloze', instruction: 'Uzupełnij luki w tekście zdaniami. Jedno zdanie zostało podane dodatkowo i nie pasuje do żadnej luki.',
        text: 'Luka 1: {1}\nLuka 2: {2}\nLuka 3: {3}',
        gaps: [{ options: TENT, answer: 2 }, { options: TENT, answer: 1 }, { options: TENT, answer: 0 }],
        primarySkillId: 'reading.matching', skillIds: ['reading.detail'], difficulty: 3, time: 130,
        explanation: 'Luka 1: po niej jest „It took us two hours”, więc mowa o rozstawianiu namiotu. Luka 2: strach i „We didn’t move”. Luka 3: „It was eating the rest of our pizza” — „it” to kot.',
        hints: ['Sprawdź, o czym mówi „it” w zdaniu po luce.', 'Czy w tekście jest mowa o następnym dniu?'],
        solution: '1 – początek pracy po obiedzie, 2 – strach, 3 – rudy kot.',
        commonMistake: 'Wstawienie zdania o powrocie do domu, choć historia kończy się w nocy.' }),
      one({ id: 'r20-q2', prompt: 'Why did it take so long to put up the tent?',
        options: ['It was dark.', 'The tent was too big for the garden.', 'They were eating pizza.', 'They didn’t check how to do it.'], answer: 3,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„because we didn’t read the instructions” — nie sprawdzili w instrukcji, jak to zrobić.',
        hints: ['Szukaj słowa „because” w pierwszym akapicie.'],
        commonMistake: 'Łączenie wydarzeń z wieczora z rozstawianiem namiotu.' })
    ]
  });

  /* ----------------------------------------------------------------- r21 */
  add({
    id: 'r-short-texts-home', title: 'Trzy krótkie teksty: dom, sklep, telefon', level: 'A2', format: 'krótkie teksty',
    topicSkills: ['vocabulary.home', 'vocabulary.shopping'],
    text:
`TEXT 1 (a note on the fridge)
Amelia, I'm at the dentist's with Leo. There's some soup in the green pot. Please warm it up for lunch, but don't put the pot in the microwave, because it's metal! We'll be back at five. Mum

TEXT 2 (a notice in a shop window)
We're moving! From 1 March you will find us at 22 River Street, next to the post office. All shoes in this shop are 30% cheaper until the end of February.

TEXT 3 (a text message)
Hi Dad, I'm still at Viktor's. The last bus left five minutes ago and it's raining. Viktor's mum can't drive me, because her car is at the garage. Can you help?`,
    questions: [
      one({ id: 'r21-q1', prompt: 'TEXT 1: What does Mum want Amelia to do?',
        options: ['wash the green pot', 'heat some food', 'go to the dentist’s'], answer: 1,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„Please warm it up for lunch” — „warm up” i „heat” znaczą podgrzać.',
        hints: ['Poszukaj zdania z „please”.'],
        commonMistake: 'Wybór odpowiedzi ze słowem „pot” lub „dentist”, bo są w notatce.' }),
      one({ id: 'r21-q2', prompt: 'TEXT 2: Why are the shoes cheaper now?',
        options: ['The shop is changing its address.', 'The shop is closing for ever.', 'The shoes are old.'], answer: 0,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„We’re moving! From 1 March you will find us at 22 River Street” — sklep się przeprowadza, ale dalej będzie działał.',
        hints: ['Co się stanie 1 marca?'],
        commonMistake: 'Założenie, że wyprzedaż oznacza likwidację sklepu.' }),
      one({ id: 'r21-q3', prompt: 'TEXT 3: Why is this person writing to Dad?',
        options: ['to say that the bus is late', 'to invite Dad to Viktor’s house', 'to ask Dad to come by car'], answer: 2,
        primarySkillId: 'reading.main-idea', difficulty: 3,
        explanation: 'Autobus już odjechał, mama Viktora nie może podwieźć, a na końcu jest „Can you help?” — to prośba o podwiezienie.',
        hints: ['Czego potrzebuje ktoś, komu uciekł ostatni autobus?'],
        commonMistake: 'Mylenie „the last bus left” (odjechał) z „the bus is late” (spóźnia się).' })
    ]
  });

  /* ----------------------------------------------------------------- r22 */
  add({
    id: 'r-robot-library', title: 'Robot w szkolnej bibliotece', level: 'A2+', format: 'artykuł',
    topicSkills: ['vocabulary.science-tech', 'vocabulary.school'],
    text:
`There is a new assistant in the library of Hillview School. It is one metre tall, it has two big round eyes and its name is Dot. Dot is a robot.

Dot can't put books on the shelves, because it hasn't got any arms. What it can do is talk. Tell Dot what kind of stories you like, and it will suggest three books and show you the right shelf. If you don't understand an English word, Dot can explain it in twelve languages.

The librarian, Mrs Osei, was worried at first. "I thought the children would stop talking to me," she says. In fact, more students visit the library now, and she has less time to drink her tea!

Dot isn't perfect. Last week it told a boy that a cookbook was a horror story. "Well," said Mrs Osei, "I've tried some of those recipes, and perhaps Dot was right."`,
    questions: [
      one({ id: 'r22-q1', prompt: 'How does Dot help students?',
        options: ['It puts books on the shelves.', 'It reads stories to them.', 'It helps them to choose a book.', 'It makes tea for them.'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„it will suggest three books and show you the right shelf” — robot doradza, co przeczytać.',
        hints: ['Czego Dot nie może robić i dlaczego?'],
        commonMistake: 'Wybór czynności, o której tekst mówi „can’t”.' }),
      one({ id: 'r22-q2', prompt: 'What has changed since Dot came to the library?',
        options: ['Mrs Osei has more free time.', 'The library is more popular.', 'Nobody talks to Mrs Osei.', 'There are fewer books.'], answer: 1,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„more students visit the library now” — biblioteka jest popularniejsza, a pani Osei ma mniej czasu.',
        hints: ['„In fact” wprowadza to, co wydarzyło się naprawdę.'],
        commonMistake: 'Wybór tego, czego pani Osei się obawiała, zamiast tego, co się stało.' }),
      tf({ id: 'r22-q3', prompt: 'Dot can explain difficult words only in English.', answer: false, difficulty: 2,
        explanation: '„Dot can explain it in twelve languages” — w dwunastu językach.',
        hints: ['Szukaj liczby w drugim akapicie.'], solution: 'Fałsz — w dwunastu językach.',
        commonMistake: 'Pominięcie słowa „only” w zdaniu do oceny.' }),
      one({ id: 'r22-q4', prompt: 'What does Mrs Osei mean at the end of the text?',
        options: ['She loves horror stories.', 'Robots never make mistakes about books.', 'The boy should learn to cook.', 'Some of the recipes were awful.'], answer: 3,
        primarySkillId: 'reading.inference', difficulty: 4,
        explanation: 'To żart: próbowała przepisów i „perhaps Dot was right”, czyli dania były straszne jak horror.',
        hints: ['Dot nazwał książkę kucharską horrorem. Dlaczego bibliotekarka się z nim zgadza?'],
        commonMistake: 'Odczytanie żartu dosłownie.' })
    ]
  });

  /* ----------------------------------------------------------------- r23 */
  add({
    id: 'r-play-review', title: 'Recenzja szkolnego przedstawienia', level: 'A2+', format: 'recenzja',
    topicSkills: ['vocabulary.culture'],
    text:
`THE WRONG SUITCASE
A review by Jonas Lind

On Thursday evening I saw the drama club's new play, The Wrong Suitcase. Two strangers take each other's suitcase at an airport and try to guess what kind of person the owner is. It's a funny idea, and the audience laughed from beginning to end.

The best thing was the acting. Nadia Farouk, who played the old professor, changed her voice and her walk so well that her own grandmother didn't recognise her! The costumes came from the students' wardrobes and looked great.

I was less happy about the music. It was so loud that we couldn't hear some of the jokes. The play was also quite short: after fifty minutes we were already putting on our coats.

There are two more shows this weekend. Tickets are free, but the hall has only eighty seats, so come early.`,
    questions: [
      one({ id: 'r23-q1', prompt: 'What is the play about?',
        options: ['two people who take the wrong luggage', 'a professor who misses a plane', 'two friends who travel together', 'a grandmother who works at an airport'], answer: 0,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„Two strangers take each other’s suitcase at an airport” — każdy zabiera cudzą walizkę (luggage = bagaż).',
        hints: ['Treść sztuki jest w pierwszym akapicie.'],
        commonMistake: 'Mylenie babci aktorki z bohaterką sztuki.' }),
      one({ id: 'r23-q2', prompt: 'What was the problem with the music?',
        options: ['It was old.', 'It was the same from beginning to end.', 'It made some words hard to hear.', 'It started too late.'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 3,
        explanation: '„It was so loud that we couldn’t hear some of the jokes.”',
        hints: ['Przeczytaj, co jest po „so loud that…”.'],
        commonMistake: 'Wybór typowej wady muzyki zamiast tej z recenzji.' }),
      one({ id: 'r23-q3', prompt: 'Why should people come early this weekend?',
        options: ['The tickets are cheaper then.', 'The play is very long.', 'They can meet the actors.', 'The hall is quite small.'], answer: 3,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„the hall has only eighty seats, so come early” — miejsc może zabraknąć.',
        hints: ['Co znaczy „seats”?'],
        commonMistake: 'Łączenie „come early” z ceną, choć bilety są darmowe.' }),
      word({ id: 'r23-q4', prompt: '“Two strangers take each other’s suitcase” — “strangers” are people who:',
        options: ['behave in a strange way', 'don’t know each other', 'work at an airport', 'come from the same town'], answer: 1, difficulty: 3,
        explanation: '„stranger” = nieznajomy. Bohaterowie muszą „guess what kind of person the owner is”, bo się nie znają.',
        hints: ['Dlaczego muszą zgadywać, kim jest właściciel walizki?'],
        commonMistake: 'Mylenie „stranger” (nieznajomy) ze „strange” (dziwny).' })
    ]
  });

  /* ----------------------------------------------------------------- r24 */
  add({
    id: 'r-note-summer-camp', title: 'Obóz letni (uzupełnij notatkę)', level: 'A2+', format: 'notatka z lukami',
    topicSkills: ['vocabulary.school', 'vocabulary.sport'],
    text:
`SPLASH AND CODE SUMMER CAMP
for students aged 12–15

Mornings are for coding: you will make your own computer game in a team of four. Afternoons are for water sports on Lake Arden. You don't need any experience with computers, but you must be able to swim.

When? 6–12 July or 20–26 July
Where? Arden Forest School. You will sleep in small wooden houses.
How much? £240. The price includes all meals.

What to bring: swimming things, a warm jumper for the evenings and a hat. Leave your laptop at home, because we have computers for everyone.

How to join: fill in the form on our website by 31 May. Your parents will get an email from us within three days.

Questions? Call Mr Benning on 01632 960 114.`,
    questions: [
      q({ id: 'r24-q1', type: 'cloze', instruction: 'Przeczytaj ogłoszenie i uzupełnij notatkę. W każdą lukę wpisz jeden wyraz.',
        text: 'SUMMER CAMP: MY NOTES\nIn the morning: make a computer {1}\nPack a warm {2} for the evenings\nDon’t take a {3}, they have enough computers\nSend the form before the end of {4}',
        gaps: [
          { accepted: ['game'] },
          { accepted: ['jumper', 'sweater', 'pullover'] },
          { accepted: ['laptop', 'computer'] },
          { accepted: ['May'] }
        ],
        primarySkillId: 'reading.detail', difficulty: 3, time: 120,
        explanation: '„you will make your own computer game”, „a warm jumper for the evenings”, „Leave your laptop at home”, formularz „by 31 May”, czyli do końca maja.',
        hints: ['„Leave … at home” to inny sposób na powiedzenie „don’t take”.', '31 to ostatni dzień którego miesiąca z ogłoszenia?'],
        solution: 'game · jumper · laptop · May',
        commonMistake: 'Wpisanie lipca (termin obozu) zamiast maja (termin zgłoszeń).' }),
      one({ id: 'r24-q2', prompt: 'Who can join the camp?',
        options: ['Ida, 13, who can’t swim', 'Marek, 11, who loves coding', 'Rosa, 14, who can’t code'], answer: 2,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: 'Obóz jest dla osób „aged 12–15”, trzeba „be able to swim”, a doświadczenie z komputerami nie jest potrzebne. Pasuje tylko Rosa.',
        hints: ['Sprawdź po kolei: wiek i umiejętność pływania.'],
        commonMistake: 'Sprawdzenie tylko jednego warunku.' }),
      tf({ id: 'r24-q3', prompt: 'You have to pay extra for food at the camp.', answer: false, difficulty: 2,
        explanation: '„The price includes all meals” — posiłki są w cenie.',
        hints: ['Co znaczy „includes”?'], solution: 'Fałsz — jedzenie jest w cenie.',
        commonMistake: 'Nieznajomość słowa „include” (zawierać).' })
    ]
  });

  /* ----------------------------------------------------------------- r25 */
  add({
    id: 'r-interview-phones', title: 'Wywiad: telefon dla babci', level: 'A2+', format: 'wywiad',
    topicSkills: ['vocabulary.society', 'vocabulary.science-tech'],
    text:
`Every Wednesday sixteen-year-old Yusuf Demir teaches older people how to use their phones. We asked him about it.

How did it start?
My gran sent me an empty message every morning. I thought she was joking, but she just didn't know where the letters were! I showed her, and a week later she brought two friends.

How many people come now?
About fifteen. We meet in a café near the park, because the owner gives us free tea.

What is the most difficult thing?
Being patient. Sometimes I explain the same thing five times. But then I remember that my gran taught me how to tie my shoes, and that took a whole summer.

What do you get from it?
Great stories! Mr Kowalczyk, who is 81, used to work on a ship. And I'm never hungry, because somebody always brings a cake.`,
    questions: [
      tf({ id: 'r25-q1', prompt: 'Yusuf’s gran sent him empty messages for fun.', answer: false, difficulty: 3,
        explanation: '„I thought she was joking, but she just didn’t know where the letters were!” — nie umiała pisać na telefonie.',
        hints: ['Co jest po słowie „but”?'], solution: 'Fałsz — babcia nie wiedziała, gdzie są litery.',
        commonMistake: 'Zatrzymanie się na tym, co Yusuf myślał na początku.' }),
      tf({ id: 'r25-q2', prompt: 'Yusuf sometimes has to repeat things many times.', answer: true, difficulty: 2,
        explanation: '„Sometimes I explain the same thing five times.”',
        hints: ['Znajdź odpowiedź na pytanie o najtrudniejszą rzecz.'], solution: 'Prawda — czasem tłumaczy coś pięć razy.',
        commonMistake: 'Szukanie słowa „repeat” zamiast tego samego znaczenia.' }),
      tf({ id: 'r25-q3', prompt: 'The group has to pay for tea in the café.', answer: false, difficulty: 2,
        explanation: '„the owner gives us free tea” — herbata jest za darmo.',
        hints: ['Dlaczego spotykają się właśnie w tej kawiarni?'], solution: 'Fałsz — właściciel daje im herbatę za darmo.',
        commonMistake: 'Pominięcie słowa „free”.' }),
      one({ id: 'r25-q4', prompt: 'Why does Yusuf talk about his shoes?',
        options: ['His gran was patient with him, too.', 'He needs new ones for work.', 'He learns very quickly.', 'They were a present from his gran.'], answer: 0,
        primarySkillId: 'reading.inference', difficulty: 4,
        explanation: 'Babcia uczyła go wiązać buty i „that took a whole summer”. To przypomina mu, że ona też musiała mieć cierpliwość.',
        hints: ['Ile trwała nauka wiązania butów?', 'O jakiej cesze mówi Yusuf w tej odpowiedzi?'],
        commonMistake: 'Szukanie dosłownej informacji o butach zamiast powodu, dla którego o nich mówi.' })
    ]
  });

  /* ----------------------------------------------------------------- r26 */
  add({
    id: 'r-diary-moving', title: 'Pamiętnik: przeprowadzka', level: 'A2+', format: 'pamiętnik',
    topicSkills: ['vocabulary.home', 'vocabulary.human'],
    text:
`Friday, 14 August
Everything I own is in eleven boxes. Mum says the new flat is lighter and has a balcony, but I don't care about balconies. I care about Lena, who lives two floors above me here. From tomorrow she'll be forty minutes away by tram.

Sunday, 16 August
The new flat smells of paint. I couldn't sleep, so I went out onto the balcony at night. A boy on the next balcony was watching the stars through a telescope. He wasn't surprised to see me at all. "Do you want to look at Saturn?" he asked.

Thursday, 20 August
Lena came to visit. I was afraid it would be strange, but we talked until her last tram. I showed her Saturn. She says she wants to come every week now, and I don't think it's only because of me!`,
    questions: [
      one({ id: 'r26-q1', prompt: 'What worried the writer before the move?',
        options: ['sleeping in a new room', 'living far from a friend', 'carrying heavy boxes', 'having a smaller flat'], answer: 1,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„I care about Lena (…) From tomorrow she’ll be forty minutes away by tram.”',
        hints: ['Co jest dla tej osoby ważniejsze niż balkon?'],
        commonMistake: 'Wybór „boxes”, bo to pierwsze zdanie wpisu.' }),
      one({ id: 'r26-q2', prompt: 'What was the boy next door doing at night?',
        options: ['painting his flat', 'talking on the phone', 'looking at the sky', 'waiting for a tram'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„was watching the stars through a telescope” — patrzył na gwiazdy, czyli w niebo.',
        hints: ['Do czego służy teleskop?'],
        commonMistake: 'Wybór „painting”, bo w tekście jest „smells of paint”.' }),
      one({ id: 'r26-q3', prompt: '“I don’t think it’s only because of me!” What else probably brings Lena back?',
        options: ['the boy next door', 'the smell of the new flat', 'the long tram journey', 'the writer’s mum'], answer: 0,
        primarySkillId: 'reading.inference', difficulty: 4,
        explanation: 'Zdanie wcześniej: „I showed her Saturn” — Saturna ogląda się przez teleskop chłopca z sąsiedniego balkonu.',
        hints: ['Co się wydarzyło podczas wizyty Leny?'],
        commonMistake: 'Szukanie odpowiedzi tylko w ostatnim zdaniu.' }),
      one({ id: 'r26-q4', prompt: 'How do the writer’s feelings change in the diary?',
        options: ['from excited to bored', 'from calm to angry', 'from happy to frightened', 'from sad to happier'], answer: 3,
        primarySkillId: 'reading.main-idea', difficulty: 3,
        explanation: 'Najpierw smutek z powodu Leny („she’ll be forty minutes away”), a w ostatnim wpisie wspólny wieczór i plany na kolejne wizyty.',
        hints: ['Porównaj pierwszy i ostatni wpis.'],
        commonMistake: 'Ocena uczuć na podstawie tylko jednego wpisu.' })
    ]
  });

  /* ----------------------------------------------------------------- r27 */
  const PITCH = [
    'Then two sisters, Ingrid and Solveig, decided to start one.',
    'It built a small pitch just for them.',
    'It wasn’t comfortable, but it made them better players.',
    'That is why they decided to play tennis instead.'
  ];
  add({
    id: 'r-gaps-football', title: 'Drużyna bez boiska (zdania do luk)', level: 'A2+', format: 'zdania do luk',
    topicSkills: ['vocabulary.sport'],
    text:
`THE TEAM WITHOUT A PITCH

Three years ago there was no girls' football team in Norvik. {1} They put up posters in all the local schools, and eleven girls came to the first training session.

There was one big problem: the town's only football pitch was always busy. The girls trained in a supermarket car park on Sundays, when the shop was closed. {2} "We learnt to control the ball really well," laughs Ingrid, the captain, "because nobody wanted to run after it into the road."

Last spring the team won the regional cup. A local company read about them in the newspaper and decided to help. {3} It even has lights, so the girls can play in the dark winter months.`,
    questions: [
      q({ id: 'r27-q1', type: 'cloze', instruction: 'Uzupełnij luki w tekście zdaniami. Jedno zdanie zostało podane dodatkowo i nie pasuje do żadnej luki.',
        text: 'Luka 1: {1}\nLuka 2: {2}\nLuka 3: {3}',
        gaps: [{ options: PITCH, answer: 0 }, { options: PITCH, answer: 2 }, { options: PITCH, answer: 1 }],
        primarySkillId: 'reading.matching', skillIds: ['reading.detail'], difficulty: 4, time: 130,
        explanation: 'Luka 1: „They put up posters” — „they” to siostry. Luka 2: trening na parkingu był niewygodny, ale „We learnt to control the ball really well”. Luka 3: „It even has lights” mówi o nowym boisku.',
        hints: ['Kim są „they”, które rozwiesiły plakaty?', 'Dziewczyny wygrały puchar — czy mogły wcześniej zrezygnować z piłki?'],
        solution: '1 – dwie siostry zakładają drużynę, 2 – parking uczy lepszej gry, 3 – firma buduje boisko.',
        commonMistake: 'Wstawienie zdania o tenisie po zdaniu o problemie z boiskiem.' }),
      one({ id: 'r27-q2', prompt: 'Why did the team train in a car park?',
        options: ['They couldn’t use the town’s pitch.', 'They wanted to be near the shops.', 'They needed lights in winter.', 'Their school was closed on Sundays.'], answer: 0,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„the town’s only football pitch was always busy” — boisko było zawsze zajęte.',
        hints: ['Jaki był „one big problem”?'],
        commonMistake: 'Mylenie powodu treningów na parkingu z opisem nowego boiska.' })
    ]
  });

  /* ----------------------------------------------------------------- r28 */
  add({
    id: 'r-three-breakfasts', title: 'Trzy śniadania', level: 'A2+', format: 'dobieranie',
    topicSkills: ['vocabulary.food'],
    text:
`A. AIKO (Japan)
On school days my dad makes rice, grilled fish and soup. My friends from abroad think it looks like dinner! I'm never hungry before lunch. The only bad thing is that I have to wash all the little bowls.

B. LUCA (Italy)
I have a glass of milk and two biscuits, and I eat them standing up. My mum isn't happy about it. By ten o'clock I'm so hungry that I spend my pocket money at the school shop.

C. MARGARET (Scotland)
My breakfast is always porridge with a banana. I eat it with my grandpa, who lives with us and tells me the news from the radio. I could eat faster, but those fifteen minutes are the nicest part of my day.`,
    questions: [
      q({ id: 'r28-q1', type: 'match', instruction: 'Przeczytaj teksty i dopasuj do każdego zdania właściwą osobę. Ta sama osoba może pasować więcej niż raz.',
        prompt: 'O której osobie jest mowa?',
        lefts: [
          'This person doesn’t eat enough in the morning.',
          'This person enjoys the company at breakfast.',
          'This person has a job to do after breakfast.',
          'Somebody in this person’s family doesn’t like their breakfast habits.'
        ],
        rightOptions: ['A. Aiko', 'B. Luca', 'C. Margaret'],
        answerMap: [1, 2, 0, 1],
        primarySkillId: 'reading.matching', difficulty: 4, time: 110,
        explanation: 'Luca o dziesiątej jest „so hungry”, a jego mama „isn’t happy about it”. Margaret lubi czas z dziadkiem („the nicest part of my day”). Aiko musi „wash all the little bowls”.',
        hints: ['„company” znaczy tu towarzystwo, a nie firmę.', 'Jedna osoba pasuje do dwóch zdań.'],
        solution: 'Luca — za małe śniadanie i niezadowolona mama; Margaret — towarzystwo dziadka; Aiko — zmywanie misek.',
        commonMistake: 'Zrozumienie „company” jako „firma”.' }),
      one({ id: 'r28-q2', prompt: 'What surprises Aiko’s friends from abroad?',
        options: ['Her dad gets up very early to cook for her.', 'She isn’t hungry before lunch.', 'Her breakfast is like an evening meal.', 'She eats with her grandpa.'], answer: 2,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„My friends from abroad think it looks like dinner!”',
        hints: ['Szukaj słowa „friends”.'],
        commonMistake: 'Wybór informacji prawdziwej o Aiko, ale niezwiązanej z przyjaciółmi.' })
    ]
  });

  /* ----------------------------------------------------------------- r29 */
  add({
    id: 'r-email-shop', title: 'E-mail do sklepu: zły kask', level: 'A2+', format: 'e-mail',
    topicSkills: ['vocabulary.shopping'],
    text:
`To: BikeBits Online Shop
Subject: Wrong helmet

Dear Sir or Madam,

On 3 May I ordered a helmet from your website (order number 5518). It arrived this morning, two days earlier than you promised, which was a nice surprise. Unfortunately, the colour is wrong. I ordered a yellow one, because I ride to school when it's still dark, and you sent me a black one.

The size is fine and I like the helmet, so I don't want my money back. Could you please send me a yellow one? I need it before 20 May, because our class is going on a cycling trip on that day.

Should I send the black helmet back, and who pays for it?

Yours faithfully,
Elif Yildiz`,
    questions: [
      one({ id: 'r29-q1', prompt: 'Why is Elif writing to the shop?',
        options: ['to order a second black helmet', 'to get her money back', 'to get a different helmet', 'to ask about a missing parcel'], answer: 2,
        primarySkillId: 'reading.main-idea', difficulty: 2,
        explanation: '„Could you please send me a yellow one?” — Elif chce wymienić kask, a nie odzyskać pieniądze („I don’t want my money back”).',
        hints: ['Szukaj prośby zaczynającej się od „Could you please…”.'],
        commonMistake: 'Założenie, że każda skarga to prośba o zwrot pieniędzy.' }),
      one({ id: 'r29-q2', prompt: 'Why does Elif want a yellow helmet?',
        options: ['It matches her bike.', 'It is easy to see in the dark.', 'It is her class’s colour.', 'It is cheaper than a black one.'], answer: 1,
        primarySkillId: 'reading.inference', difficulty: 4,
        explanation: '„because I ride to school when it’s still dark” — jasny kolor lepiej widać po ciemku.',
        hints: ['Kiedy Elif jeździ do szkoły?', 'Który kolor lepiej widać w ciemności: żółty czy czarny?'],
        commonMistake: 'Łączenie koloru z wycieczką klasową, bo oba tematy są w tym samym e-mailu.' }),
      tf({ id: 'r29-q3', prompt: 'The helmet arrived later than Elif expected.', answer: false, difficulty: 2,
        explanation: '„two days earlier than you promised” — przesyłka przyszła wcześniej.',
        hints: ['„earlier” czy „later”?'], solution: 'Fałsz — kask przyszedł dwa dni wcześniej.',
        commonMistake: 'Założenie, że w skardze musi być mowa o opóźnieniu.' }),
      one({ id: 'r29-q4', prompt: 'What does Elif want to know?',
        options: ['when the trip starts', 'which size is best for her', 'why the helmet was late', 'who pays for the return'], answer: 3,
        primarySkillId: 'reading.detail', difficulty: 3,
        explanation: '„Should I send the black helmet back, and who pays for it?”',
        hints: ['Poszukaj pytań w ostatniej części e-maila.'],
        commonMistake: 'Wybór informacji, którą Elif sama podaje, zamiast tej, o którą pyta.' })
    ]
  });

  /* ----------------------------------------------------------------- r30 */
  add({
    id: 'r-short-texts-school', title: 'Trzy krótkie teksty: szkoła, biwak, sprzedaż', level: 'A2', format: 'krótkie teksty',
    topicSkills: ['vocabulary.school', 'vocabulary.nature'],
    text:
`TEXT 1 (an email from a teacher)
Dear all, we won't have our biology test on Friday. Half of the class has got flu, so you'll write it on Monday instead. Get well soon, everybody! Mr Adeyemi

TEXT 2 (a sign at a campsite)
No campfires from June to August! The forest is very dry in summer. You can cook on the gas cookers in the main building.

TEXT 3 (a post on a school website)
I'm selling my telescope. It's three years old, but it works perfectly. I've just bought a bigger one, and there's no space for both in my room. £40. Write to me: Oskar, 8B`,
    questions: [
      one({ id: 'r30-q1', prompt: 'TEXT 1: Why has the teacher changed the date of the test?',
        options: ['Many students are ill.', 'The students asked for more time.', 'The teacher is ill.'], answer: 0,
        primarySkillId: 'reading.detail', difficulty: 2,
        explanation: '„Half of the class has got flu” — połowa klasy ma grypę.',
        hints: ['Co znaczy „flu”?'],
        commonMistake: 'Założenie, że choruje nauczyciel, bo to on pisze.' }),
      one({ id: 'r30-q2', prompt: 'TEXT 2: What does the sign say?',
        options: ['You can’t cook at the campsite in summer.', 'You mustn’t walk in the forest.', 'You mustn’t make fires in summer.'], answer: 2,
        primarySkillId: 'reading.main-idea', difficulty: 3,
        explanation: '„No campfires from June to August!” — latem nie wolno palić ognisk. Gotować można na kuchenkach w budynku.',
        hints: ['Jedna z odpowiedzi kłóci się z ostatnim zdaniem.'],
        commonMistake: 'Uznanie, że zakaz ognisk to zakaz gotowania.' }),
      one({ id: 'r30-q3', prompt: 'TEXT 3: Why is Oskar selling his telescope?',
        options: ['It doesn’t work well.', 'He doesn’t need two telescopes.', 'He needs money for a bigger room.'], answer: 1,
        primarySkillId: 'reading.inference', difficulty: 3,
        explanation: '„I’ve just bought a bigger one, and there’s no space for both in my room” — ma już nowy, a na dwa nie ma miejsca.',
        hints: ['Do czego odnosi się „a bigger one”?'],
        commonMistake: 'Zrozumienie „a bigger one” jako większego pokoju.' })
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
