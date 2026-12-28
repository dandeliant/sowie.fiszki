/* =========================================================================
   E8 English — wypowiedzi pisemne, część 2 (17 nowych zadań + wzory odpowiedzi)
   Dokłada zadania do E8.content.WRITING_TASKS (plik data-content.js wczytaj
   wcześniej) i wzory odpowiedzi także do trzech pierwszych zadań.

   Pola zadania:
   • bullets[].any  — wyrażenia, po których Writing Lab poznaje, że podpunkt jest
     w tekście (małe litery, prosty apostrof — wersję z ’ dopisuje `any()`).
     Nie wpisuj słów z każdego maila („but”, „in the”), bo podpunkt „zaliczy się” sam;
   • starter        — początek tekstu w pustym polu (podpowiedź, nie treść);
   • sample         — wzór 50–120 słów: wszystkie podpunkty, powitanie, zakończenie,
     łączniki, bez błędów wykrywanych przez silnik (sprawdza to tools/test.mjs).
   ========================================================================= */
(function (global) {
  'use strict';
  const C = global.E8.content;
  const any = (list) => {
    const out = list.slice();
    list.forEach((w) => { if (w.indexOf("'") >= 0) out.push(w.replace(/'/g, '’')); });
    return out;
  };
  const add = (t) => C.WRITING_TASKS.push(Object.assign({ minWords: 50, maxWords: 120 }, t, {
    bullets: t.bullets.map((b) => ({ id: b[0], label: b[1], any: any(b[2]) }))
  }));

  add({
    id: 'w-new-hobby', title: 'Wpis na blogu: moje nowe hobby', starter: 'Hi everyone!',
    prompt: 'Masz nowe hobby. Napisz wpis na blogu, w którym:',
    bullets: [
      ['start', 'napiszesz, co to za hobby i jak się zaczęło', ['started', 'began', 'first time', 'hobby', 'tried']],
      ['like', 'wyjaśnisz, co Ci się w nim podoba', ['i like', 'i love', 'i enjoy', 'the best', 'because', 'my favourite', 'makes me', 'relax']],
      ['readers', 'zachęcisz czytelników, żeby też spróbowali', ['you should', 'try it', "why don't you", 'join', "it's easy", 'you can', 'you could']]
    ],
    hints: ['Początek hobby opisz w czasie przeszłym: „It started when…”.', 'Zachęta: „Why don’t you try it?” albo „You should…”.'],
    sample: 'Hi everyone!\nI\'ve got a new hobby: drawing comics! It started last month when I was ill and had to stay in bed. I was so bored that I drew a funny story about our cat, and my sister couldn\'t stop laughing.\nI love it because I can invent my own world. It also helps me to relax after a long day at school. You don\'t need any expensive things, just paper and a pencil.\nWhy don\'t you try it too? Draw three small pictures about your day and show them to a friend.\nSee you soon,\nKuba'
  });

  add({
    id: 'w-thank-you', title: 'E-mail: podziękowanie za prezent', starter: 'Hi Sean,',
    prompt: 'Kolega z Irlandii przysłał Ci prezent na urodziny. Napisz do niego e-mail, w którym:',
    bullets: [
      ['thanks', 'podziękujesz i napiszesz, co Ci się podoba w prezencie', ['thank']],
      ['use', 'opiszesz, do czego prezent już Ci się przydał', ['i use', 'used it', 'used them', 'i wear', 'wore', 'i played', 'i play', 'i read', 'took it', 'take it', 'already', 'every day', 'every morning', 'every evening', 'yesterday']],
      ['ask', 'zapytasz, jaki prezent on chciałby dostać', ['would you like', 'do you want', 'your birthday', 'what present', 'what kind of', 'do you need']]
    ],
    hints: ['Dziękujemy ZA coś: „Thank you for the…”.', 'Pytanie o prezent: „What would you like to get?”'],
    sample: 'Hi Sean,\nThank you so much for the headphones! I love the colour, and the sound is much better than in my old ones. How did you know that green is my favourite?\nI\'ve already used them a lot. I wear them on the bus every morning, so the journey feels shorter. Yesterday my brother wanted to borrow them, but I said no!\nYour birthday is next month, isn\'t it? What would you like to get? I could send you some Polish sweets or a book about football.\nTake care,\nLena'
  });

  add({
    id: 'w-new-home', title: 'E-mail: przeprowadzka', starter: 'Hi Freja,',
    prompt: 'Twoja rodzina właśnie się przeprowadziła. Napisz e-mail do koleżanki z Danii, w którym:',
    bullets: [
      ['why', 'wyjaśnisz, dlaczego się przeprowadziliście', ['because', 'so we', 'too small', 'new job', 'bigger', 'closer', 'we wanted', 'we needed', 'decided']],
      ['room', 'opiszesz swój nowy pokój', ['my room', 'my new room', 'bedroom', 'my window', 'my desk', 'my bed']],
      ['visit', 'zaprosisz koleżankę do siebie', ['would you like', 'come and', 'visit', 'come to', 'stay with', 'invite']]
    ],
    hints: ['Zacznij od nowiny: „Guess what? We’ve moved house!”', 'Pokój opisz za pomocą „There is…” i „I can see…”.'],
    sample: 'Hi Freja,\nGuess what? We\'ve moved house! Our old flat was too small for five people, and my mum found a new job in Gdynia, so we decided to live closer to the sea.\nMy new room is at the top of the house. It isn\'t big, but it has a huge window and I can see the harbour from my bed. I\'ve painted one wall blue and put all my photos on it.\nWould you like to visit us in July? You can sleep in my room, and we could go to the beach every day.\nWrite soon,\nZosia'
  });

  add({
    id: 'w-school-club', title: 'Wpis na blogu: kółko w mojej szkole', starter: 'Hello everyone!',
    prompt: 'Chodzisz na ciekawe kółko w swojej szkole. Napisz wpis na blogu, w którym:',
    bullets: [
      ['what', 'napiszesz, co to za kółko i kiedy są spotkania', ['club', 'we meet', 'after school', 'after lessons', 'group']],
      ['last', 'opiszesz, co ciekawego ostatnio na nim robiliście', ['last week', 'last month', 'last time', 'last monday', 'last tuesday', 'last wednesday', 'last thursday', 'last friday', 'yesterday', 'recently', 'we made', 'we built', 'we cooked', 'we learnt', 'we learned', 'we went', 'we played', 'we watched']],
      ['join', 'zachęcisz innych, żeby się zapisali', ['join', 'come and', 'come next', 'you should', "why don't you", 'sign up', 'try it']]
    ],
    hints: ['„Kółko” to po angielsku „club”: science club, drama club, chess club.', 'O ostatnim spotkaniu pisz w Past Simple.'],
    sample: 'Hello everyone!\nDo you want to know what I do on Thursdays after school? I go to our science club! We meet in room 12 at three o\'clock, and our teacher always has a crazy idea.\nLast week we built a small rocket from a plastic bottle. It flew over the school roof and landed in a tree! It was so funny that nobody wanted to go home.\nIf you like experiments, you should join us. You don\'t have to be good at physics, but you have to be curious. Come next Thursday and see for yourself!\nBye for now,\nIgor'
  });

  add({
    id: 'w-left-something', title: 'E-mail: coś zostało w Londynie', starter: 'Hi Oliver,',
    prompt: 'Po powrocie z wizyty u kolegi z Londynu nie możesz znaleźć jednej ze swoich rzeczy. Napisz do niego e-mail, w którym:',
    bullets: [
      ['what', 'napiszesz, czego szukasz, i opiszesz tę rzecz', ['i left', "can't find", 'cannot find', 'lost', 'looking for', 'missing', 'forgot']],
      ['where', 'wyjaśnisz, gdzie ta rzecz może być', ['maybe', 'might', 'probably', 'perhaps', 'i think', 'i put it', 'under', 'behind', 'next to', 'bathroom', 'wardrobe', 'in your room', 'last saw']],
      ['send', 'poprosisz kolegę, żeby Ci ją przysłał', ['could you', 'can you', 'send', 'post it']]
    ],
    hints: ['Zostawić coś gdzieś: „I left my… in the…” (nie „forgot in”).', 'Grzeczna prośba: „Could you…, please?”'],
    sample: 'Hi Oliver,\nThanks again for a wonderful week in London! I got home safely, but I\'ve got a small problem. I can\'t find my grey hoodie. It\'s quite old and it has a picture of a fox on the front.\nI think I left it in the bathroom, because I took it off before I washed my hair. It might also be under the bed in the guest room.\nCould you have a look and send it to me, please? Of course, I\'ll pay for it. I know it\'s only a hoodie, but my best friend gave it to me.\nTake care,\nHania'
  });

  add({
    id: 'w-new-pet', title: 'Wpis na blogu: nowe zwierzę w domu', starter: 'Hi everyone!',
    prompt: 'W Twoim domu pojawiło się nowe zwierzę. Napisz wpis na blogu, w którym:',
    bullets: [
      ['look', 'opiszesz, jak zwierzę wygląda i jakie jest', ['small', 'big', 'little', 'brown', 'black', 'white', 'grey', 'friendly', 'funny', 'lazy', 'shy', 'clever', 'fur', 'tail', 'ears', 'eyes', 'cute', 'quiet']],
      ['from', 'opowiesz, skąd się u Was wzięło', ['shelter', 'found', 'got him', 'got her', 'got it', 'get him', 'get her', 'gave', 'bought', 'present', 'street', 'neighbour', 'took him', 'took her']],
      ['care', 'napiszesz, jak się nim opiekujesz', ['feed', 'walk', 'clean', 'look after', 'take care of', 'brush', 'play with', 'give him', 'give her', 'give it', 'the vet']]
    ],
    hints: ['O swoim zwierzęciu pisz „he” albo „she”, a nie „it”.', 'Codzienne obowiązki opisz w Present Simple: „I feed him every morning”.'],
    sample: 'Hi everyone!\nMeet Pesto, the newest member of our family! He\'s a small brown rabbit with one white ear. He\'s very shy with strangers, but he follows me everywhere.\nHow did we get him? Our neighbours were moving abroad and couldn\'t take him with them. They asked for help, so we said yes.\nI feed him before school and clean his cage twice a week. In the evening he runs around my room, and I have to hide all the cables because he loves biting them!\nHave you got a pet?\nSee you soon,\nMaks'
  });

  add({
    id: 'w-healthy-week', title: 'Wpis na blogu: tydzień zdrowego życia', starter: 'Hello everyone!',
    prompt: 'Masz za sobą tydzień zdrowego stylu życia. Napisz wpis na blogu, w którym:',
    bullets: [
      ['change', 'napiszesz, co udało Ci się zmienić', ['instead of', 'stopped', 'started', 'every day', 'every morning', 'no sweets', "didn't eat", 'i ate', 'i drank', 'i slept', 'gave up', 'walked', 'cycled']],
      ['hard', 'opiszesz, co było najtrudniejsze', ['difficult', 'hard', 'the worst', 'problem', 'not easy', "wasn't easy"]],
      ['plan', 'napiszesz, co chcesz robić dalej', ["i'm going to", 'i am going to', 'i will', "i'll", 'i want to', 'my plan', 'from now on', 'next week']]
    ],
    hints: ['„zamiast” to „instead of” + rzecz albo czasownik z -ing.', 'Plany: „I’m going to…”, wrażenia z tygodnia: Past Simple.'],
    sample: 'Hello everyone!\nLast week I decided to live more healthily. I walked to school instead of taking the bus, and I drank water instead of cola. I also went to bed at ten, so I wasn\'t tired in the morning.\nThe hardest moment was Friday evening. My brother ordered a pizza and the whole flat smelt of cheese! I only ate one small piece, but it wasn\'t easy.\nI feel great now, so I\'m going to keep walking to school. However, I won\'t give up chocolate completely!\nWhat healthy habits have you got?\nBye,\nNadia'
  });

  add({
    id: 'w-cook-together', title: 'E-mail: wspólne gotowanie', starter: 'Hi Elias,',
    prompt: 'Kolega ze Szwecji, który lubi gotować, przyjeżdża do Ciebie na weekend. Napisz do niego e-mail, w którym:',
    bullets: [
      ['idea', 'zaproponujesz danie, które razem ugotujecie', ['we could', 'we can', "let's", 'how about', "why don't we", 'would you like', 'shall we', "i'd like to"]],
      ['food', 'napiszesz, z czego robi się to danie', ['made of', 'made from', 'made with', 'potato', 'flour', 'egg', 'cheese', 'meat', 'chicken', 'vegetable', 'sugar', 'mushroom', 'cabbage', 'onion', 'butter', 'fruit', 'apple', 'milk', 'rice', 'pasta']],
      ['ask', 'zapytasz, czego kolega nie je', ['allergic', "don't eat", "don't like", 'do you like', 'do you eat', "can't eat", 'is there anything', 'vegetarian', 'vegan']]
    ],
    hints: ['Propozycja: „How about making…?” (po „how about” czasownik z -ing).', 'Pytanie o alergie: „Are you allergic to anything?”'],
    sample: 'Hi Elias,\nI\'m so happy that you\'re coming on Friday! I know that you love cooking, so how about making pierogi together? They\'re my favourite Polish food.\nWe need flour, water, potatoes, white cheese and an onion. First we make the dough, and then we fill it and close each one by hand. My grandma will help us, because mine always open in the water!\nIs there anything you can\'t eat? If you don\'t like cheese, we could use mushrooms or fruit. Let me know before Thursday.\nSee you soon,\nFranek'
  });

  add({
    id: 'w-sports-day', title: 'Wpis na blogu: szkolny dzień sportu', starter: 'Hi everyone!',
    prompt: 'W Twojej szkole odbył się dzień sportu. Napisz wpis na blogu, w którym:',
    bullets: [
      ['events', 'napiszesz, jakie zawody się odbyły', ['race', 'match', 'running', 'football', 'volleyball', 'basketball', 'jump', 'competition', 'took part', 'relay', 'tennis', 'swimming']],
      ['funny', 'opiszesz najzabawniejszy moment', ['funny', 'funniest', 'laugh', 'fell', 'joke']],
      ['end', 'opiszesz swoje wrażenia na koniec dnia', ['i felt', 'tired', 'happy', 'proud', 'great day', 'best day', 'at the end', 'i enjoyed', 'fantastic']]
    ],
    hints: ['Zajęcie miejsca: „We came third” / „We won”.', '„brać udział” to „take part in”.'],
    sample: 'Hi everyone!\nYesterday we had a sports day at school. There were running races, a volleyball match and a competition for teachers, too! I took part in the relay race with three friends.\nThe funniest moment was when our headmaster tried to jump over a box. He lost his shoe, and it landed in a teacher\'s coffee! Everybody laughed, and he laughed the most.\nWe came third, so we got a box of chocolates. At the end of the day I was tired but really proud, because we worked well as a team.\nWhat sports do you like?\nSee you,\nOliwia'
  });

  add({
    id: 'w-holiday-plans', title: 'E-mail: plany na wakacje', starter: 'Hi Maya,',
    prompt: 'Zbliżają się wakacje. Napisz e-mail do koleżanki z Kanady, w którym:',
    bullets: [
      ['where', 'napiszesz, dokąd i z kim jedziesz', ['with my', 'going to', 'travelling to', 'fly to', 'flying to', "we're visiting", 'staying']],
      ['what', 'opiszesz, co chcesz tam robić', ['i want to', 'we want to', "i'd like to", 'i would like to', "we'll", 'we will', "i'll", 'i will', 'i hope', "we're going to", "i'm going to"]],
      ['ask', 'zapytasz o jej plany', ['what about you', 'your plans', 'are you going', 'what are you doing', 'your holiday', 'your summer', 'where are you']]
    ],
    hints: ['Ustalone plany: „I’m going to Italy in July”.', 'Na końcu zadaj koleżance pytanie, bo tego wymaga trzeci podpunkt.'],
    sample: 'Hi Maya,\nSchool finishes in two weeks and I can\'t wait! In July I\'m going to the mountains with my cousins and my uncle. We\'re staying in a small wooden house without the internet.\nWe\'re going to walk a lot and swim in the river. I\'d also like to see the stars, because the sky is really dark there. My uncle says that we might even see a bear, but I hope it\'ll be far away!\nWhat are your plans for the summer? Are you going camping by the lake again?\nBest wishes,\nTymon'
  });

  add({
    id: 'w-cancel-meeting', title: 'E-mail: zmiana planów', starter: 'Hi Rhys,',
    prompt: 'Kolega z Walii jest teraz w Twoim mieście. Mieliście się spotkać w sobotę, ale nie możesz przyjść. Napisz do niego e-mail, w którym:',
    bullets: [
      ['sorry', 'przeprosisz i odwołasz spotkanie', ['sorry', "i can't", 'i cannot', 'unfortunately', "i'm afraid"]],
      ['reason', 'wyjaśnisz, dlaczego nie możesz przyjść', ['because', 'have to', 'has to', 'i must', "i'm ill", 'broke', 'hospital', 'doctor', 'the problem is']],
      ['new', 'zaproponujesz inny termin', ['how about', 'what about', 'instead', 'another day', 'can we meet', 'could we meet', 'we could meet', "let's meet", 'are you free', 'next week', 'next saturday']]
    ],
    hints: ['Przeprosiny: „I’m really sorry, but I can’t…”.', 'Nowy termin: „How about Sunday afternoon instead?”'],
    sample: 'Hi Rhys,\nI\'m really sorry, but I can\'t meet you on Saturday. I know we wanted to go to the climbing wall, and I was looking forward to it.\nThe problem is that my parents have to work that day, so I must look after my little sister. She\'s only four and she\'s got a cold.\nHow about Sunday afternoon instead? We could meet at two o\'clock in front of the station and go climbing then. If it\'s sunny, we can also get some ice cream in the park.\nIs that OK for you?\nTake care,\nIga'
  });

  add({
    id: 'w-film-recommendation', title: 'Wpis na blogu: polecam ten film', starter: 'Hello film fans!',
    prompt: 'Chcesz polecić innym film lub serial. Napisz wpis na blogu, w którym:',
    bullets: [
      ['about', 'napiszesz, o czym jest ten film lub serial', ['about', 'the story', 'tells', 'main character', 'takes place']],
      ['why', 'wyjaśnisz, dlaczego Ci się podoba', ['because', 'i liked', 'i like', 'i loved', 'i love', 'the best', 'amazing', 'brilliant', 'exciting', 'funny']],
      ['who', 'napiszesz, komu może się spodobać', ['if you like', 'if you love', 'for people', 'for everyone', 'for children', 'for families', 'for teenagers', 'recommend', 'perfect for', 'fans of']]
    ],
    hints: ['O treści filmu pisz w Present Simple.', '„If you like adventure films, you should see it”.'],
    sample: 'Hello film fans!\nLast weekend I watched a film about three friends who live on a small island. One night they find an old radio in the lighthouse, and somebody starts talking to them from the year 1950!\nI loved it because the story was full of surprises. I also liked the music and the beautiful pictures of the sea. The ending was a bit sad, but I won\'t tell you why.\nIf you like adventure films, you should definitely see it. It\'s perfect for a rainy evening with your family.\nWhat should I watch next?\nBye,\nLeon'
  });

  add({
    id: 'w-helping-others', title: 'Wpis na blogu: pomagamy innym', starter: 'Hi everyone!',
    prompt: 'Twoja klasa zrobiła coś dobrego dla innych. Napisz wpis na blogu, w którym:',
    bullets: [
      ['who', 'napiszesz, komu i jak pomogliście', ['help', 'collected', 'we gave', 'raised', 'visited', 'cleaned', 'we sold']],
      ['effect', 'opiszesz, co dała Wasza pomoc', ['happy', 'smile', 'thank', 'money', 'zlotys', 'kilos', 'cried', 'glad', 'better', 'enough', 'can now']],
      ['readers', 'zachęcisz czytelników do pomagania', ['you can', 'you could', 'you should', "why don't you", 'join', "it's easy"]]
    ],
    hints: ['„pomóc komuś coś zrobić”: „help somebody to do something”.', 'Efekt pomocy możesz pokazać na przykładzie jednej osoby.'],
    sample: 'Hi everyone!\nLast month my class did something really special. We visited a home for older people near our school and helped them to make video calls to their families.\nAt first some of them were afraid of the computers, but they learnt very quickly. One lady saw her grandson in Australia for the first time in two years. She was so happy that she hugged all of us!\nYou can do something like that too. You don\'t need any money, just one free afternoon. Why don\'t you ask your neighbours if they need help?\nSee you soon,\nAlicja'
  });

  add({
    id: 'w-phone-advice', title: 'E-mail: rada dla koleżanki', starter: 'Hi Amelia,',
    prompt: 'Koleżanka z Anglii napisała, że spędza za dużo czasu z telefonem. Napisz do niej e-mail, w którym:',
    bullets: [
      ['know', 'napiszesz, że też znasz ten problem', ['i had', 'i also', 'i know', 'me too', 'same problem', 'i used to', 'i understand', 'my phone']],
      ['advice', 'dasz jej dwie rady', ['you should', "why don't you", 'try to', 'if i were you', 'you could', 'turn off', 'put your phone', 'leave your phone']],
      ['together', 'zaproponujesz coś, co możecie zrobić razem', ['we can', 'we could', "let's", 'together', "why don't we"]]
    ],
    hints: ['Rada: „You should…” albo „If I were you, I’d…”.', 'Przeczytaj polecenie: rady mają być DWIE.'],
    sample: 'Hi Amelia,\nThanks for your email. I know exactly how you feel, because I had the same problem last winter. I checked my phone every five minutes, and I couldn\'t finish my homework.\nFirst, you should turn off all the notifications. You could also leave your phone in the kitchen at night and buy an old alarm clock. I sleep much better now.\nI\'ve got an idea. Let\'s do it together! We could both stop using our phones after eight o\'clock for one week, and then write about it.\nWhat do you think?\nTake care,\nAntek'
  });

  add({
    id: 'w-shopping-day', title: 'E-mail: udane zakupy', starter: 'Hi Carmen,',
    prompt: 'W sobotę udało Ci się kupić coś wyjątkowego. Napisz e-mail do koleżanki z Hiszpanii, w którym:',
    bullets: [
      ['where', 'napiszesz, gdzie i z kim były te zakupy', ['with my', 'with a friend', 'shopping', 'market', 'the shop', 'a shop', 'online']],
      ['what', 'opiszesz, co udało Ci się kupić', ['bought', 'i found', 'jacket', 'shoes', 'a bag', 'the price', 'zlotys', 'pounds', 'cheap', 't-shirt', 'jeans']],
      ['funny', 'opowiesz o czymś zabawnym, co się wydarzyło', ['funny', 'laugh', 'suddenly', 'joke', 'fell']]
    ],
    hints: ['„kupić” w Past Simple to „bought”.', 'Zabawną historię zacznij od „Then something funny happened”.'],
    sample: 'Hi Carmen,\nHow are you? On Saturday I went to a flea market with my aunt. It was cold, but there were hundreds of people and you could buy almost everything.\nThe best thing I found was a red leather jacket. It\'s about forty years old, but it looks like new and it only cost thirty zlotys!\nThen something funny happened. A man wanted to buy my aunt\'s own hat, because he thought she was selling it! We laughed all the way home.\nDo you like old things too?\nBest wishes,\nPola'
  });

  add({
    id: 'w-summer-job', title: 'E-mail: praca w wakacje', starter: 'Hi Nikos,',
    prompt: 'W te wakacje pomagasz w pracy komuś z rodziny. Napisz e-mail do kolegi z Grecji, w którym:',
    bullets: [
      ['job', 'napiszesz, na czym polega ta praca', ['i help', "i'm helping", 'i am helping', 'i work', "i'm working", 'i have to', 'my job', 'i serve', 'i clean', 'i feed', 'i carry', 'i sell']],
      ['likes', 'opiszesz, co jest w niej miłe, a co trudne', ['the best', 'i like', 'i love', 'i enjoy', 'the worst', 'difficult', 'hard', 'boring', 'tiring', 'hurts']],
      ['money', 'napiszesz, na co chcesz wydać zarobione pieniądze', ['buy', 'save', 'saving', 'money', 'spend', 'pay for']]
    ],
    hints: ['To, co trwa w te wakacje: „This summer I’m helping…”.', '„oszczędzać na coś” to „save for something”.'],
    sample: 'Hi Nikos,\nThis summer I\'m helping my uncle on his strawberry farm. I get up at five, pick fruit until noon, and then I sell it by the road.\nI love the early mornings, because it\'s quiet and I can eat as many strawberries as I want. However, my back hurts in the evening and the wasps are terrible!\nI\'m saving the money for a second-hand guitar. I already have half of it, so I\'ll probably buy it in September. Then I\'m going to write a song about strawberries!\nWhat are you doing this summer?\nSee you,\nKajtek'
  });

  add({
    id: 'w-exchange-visit', title: 'E-mail: gość z wymiany', starter: 'Hi Aino,',
    prompt: 'Koleżanka z Finlandii przyjeżdża do Twojej szkoły na wymianę i będzie mieszkać u Ciebie. Napisz do niej e-mail, w którym:',
    bullets: [
      ['meet', 'napiszesz, gdzie i kiedy ją odbierzesz', ['airport', 'station', 'pick you up', 'meet you', 'wait for you', 'waiting for you']],
      ['pack', 'doradzisz, co powinna spakować', ['bring', 'pack', 'take a ', 'take some', 'take your', "you'll need", 'you will need', 'you need', "don't forget"]],
      ['plan', 'opiszesz plan na pierwszy dzień', ['first day', 'on monday', 'on sunday', "we're going to", 'we are going to', 'we will', "we'll", 'in the evening']]
    ],
    hints: ['„odebrać kogoś” (np. z lotniska) to „meet” albo „pick up”.', 'Dwa razy pada tu przyszłość: „I’ll meet you…” i „We’re going to…”.'],
    sample: 'Hi Aino,\nOnly five days until your visit! My mum and I will meet you at the airport on Sunday at three o\'clock. I\'ll be wearing a yellow hat, so you won\'t miss me.\nDon\'t forget to bring comfortable shoes, because we walk a lot here. You should also pack a warm jumper. It\'s sunny at the moment, but the evenings are quite cold.\nOn your first day we\'re going to show you our school. After lessons my friends are taking us bowling, and then we\'ll have dinner at home.\nSee you soon,\nWeronika'
  });

  /* --------- wzory odpowiedzi do trzech pierwszych zadań (data-content.js) --------- */
  const OLD = {
    'w-town': {
      starter: 'Hi Megan,',
      sample: 'Hi Megan,\nI\'m so excited that you\'re coming to Toruń! You must see the old town. It\'s beautiful, because many buildings are more than five hundred years old. It\'s also famous for gingerbread, and you can smell it in the streets!\nOn the first day we could visit the gingerbread museum and make our own biscuits. After that, let\'s go for a walk by the river. If the weather is good, we can take a boat and see the whole city from the water.\nWhat else would you like to do?\nSee you soon,\nKuba'
    },
    'w-school-trip': {
      starter: 'Hi everyone!',
      sample: 'Hi everyone!\nLast week my class went to Kraków for two days. We visited the castle, walked around the old town and ate a lot of pretzels.\nThe next day we saw the salt mine in Wieliczka, and I liked it the most. It was cold and dark there, but some rooms looked like a palace!\nUnfortunately, we had one problem. On the way back our bus broke down, so we had to wait for two hours. We were hungry and tired, but our teacher bought ice cream for everybody.\nIt was a great trip!\nBye,\nNatalia'
    },
    'w-invite': {
      starter: 'Hi Tom,',
      sample: 'Hi Tom,\nI\'m going to be fourteen next month and I\'m having a party! Would you like to come? It\'s on the second Saturday in May at four o\'clock, at my house.\nWe\'re going to play games in the garden and then make our own pizzas. My cousin is bringing his guitar, so we can sing too.\nYou don\'t have to bring any food, because my parents are preparing everything. But please take a warm jumper and your favourite board game.\nCan you come? Let me know soon!\nTake care,\nKasia'
    }
  };
  C.WRITING_TASKS.forEach((t) => { if (OLD[t.id]) Object.assign(t, OLD[t.id]); });
})(typeof window !== 'undefined' ? window : globalThis);
