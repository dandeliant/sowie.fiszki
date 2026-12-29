/* ══════════════════════════════════════════════
   📖 Czytanki i 🎧 słuchanie do angielskich podręczników „Klasa 1–8” (klasa1–klasa8, po 8 rozdziałów)

   window.SF_READ[<id podręcznika>][<numer rozdziału − 1>] = { r: czytanka, l: słuchanie }
     r: { t: tytuł, b: tekst, q: 5 pytań }
     l: { t: tytuł, k: 'dialog' | 'text', b: tekst dla lektora, q: 4 pytania }
   Pytanie = ['treść', ['odp. A', 'odp. B', 'odp. C'], numer poprawnej odpowiedzi 0–2].
   Akapity i kwestie w tekście rozdziela \n. W dialogu każda linia to „Imię: kwestia”, zawsze jedna osoba
   z imieniem żeńskim (Anna, Emma, Lucy, Kate) i jedna z męskim (Tom, Ben, Jack, Adam) — lektor czyta samą
   kwestię, bez imienia. Jedna czytanka (klasa 5, rozdział 7) to wywiad zapisany tak samo.
   Pytania: klasy 1–3 po polsku, klasy 4–8 po angielsku.

   Kolejność rozdziałów jak w data.js (unit1–unit8). Teksty używają słówek swojego rozdziału — po każdej
   zmianie uruchom: node .claude/sftest/czyt-check.js   (z --lista pokaże też słówka znalezione w tekstach)
   ══════════════════════════════════════════════ */
window.SF_READ = {

  // ══════════ Klasa 1 ══════════
  klasa1: [
    // 1 · Dom
    { r: { t: "Where Is Mum's Phone?",
        b: "Where is Mum's phone? It is not on the table or on the shelf. It is not in the bedroom. Look, there is a box on the floor! The phone is in the box, and my cat is in the box too!",
        q: [
        ['Czego szukamy w domu?', ['klucza mamy', 'telefonu mamy', 'lampy mamy'], 1],
        ['Gdzie na pewno NIE ma telefonu?', ['na półce', 'w pudełku', 'obok kota'], 0],
        ['Gdzie stoi pudełko?', ['na stole', 'na półce', 'na podłodze'], 2],
        ['Kto siedzi w pudełku?', ['kot', 'pies', 'mama'], 0],
        ['Jak kończy się ta historia?', ['telefon się zepsuł', 'telefon się znalazł', 'kot uciekł z domu'], 1]
        ] },
      l: { t: 'Where Is the Key?', k: 'dialog',
        b: "Anna: Where is the key, Tom?\nTom: It is not on the table. It is not on the chair.\nAnna: Is it in the kitchen?\nTom: Look, Anna! It is in the door!",
        q: [
        ['Czego szukają dzieci?', ['telefonu', 'lampy', 'klucza'], 2],
        ['O jakie miejsce pyta Anna?', ['o łazienkę', 'o sypialnię', 'o kuchnię'], 2],
        ['Kto znajduje zgubioną rzecz?', ['Tom', 'Anna', 'mama'], 0],
        ['Gdzie jest klucz?', ['na krześle', 'w drzwiach', 'na stole'], 1]
        ] } },
    // 2 · Szkoła
    { r: { t: 'A Surprise in My Backpack',
        b: "I am Ola. I have got a new backpack. There is a book, a notebook and a pencil case in it. I have got a red pencil and a long ruler. And look, there is Dad's phone!",
        q: [
        ['Co Ola ma nowego?', ['piórnik', 'zeszyt', 'plecak'], 2],
        ['Ile książek jest w plecaku?', ['jedna', 'dwie', 'trzy'], 0],
        ['Jaki kolor ma ołówek?', ['niebieski', 'czerwony', 'żółty'], 1],
        ['Która rzecz jest w plecaku przez pomyłkę?', ['linijka', 'książka', 'telefon'], 2],
        ['Kto będzie dziś szukał telefonu?', ['mama', 'tata', 'Ola'], 1]
        ] },
      l: { t: 'Hello, Children!', k: 'text',
        b: "Hello, children! This is our classroom. There is a big board. I have got paper, paints and glue for you. Let's draw a picture of our school!",
        q: [
        ['Gdzie są dzieci?', ['w klasie', 'w domu', 'w parku'], 0],
        ['Jaka jest tablica?', ['mała', 'duża', 'stara'], 1],
        ['Co dostaną dzieci?', ['papier, nożyczki i klej', 'zeszyt, farby i ołówek', 'papier, farby i klej'], 2],
        ['Co dzieci mają narysować?', ['szkołę', 'swój dom', 'tablicę'], 0]
        ] } },
    // 3 · Kolory i liczby
    { r: { t: 'My Nine Cars',
        b: "I have got nine cars. Four cars are green, two are red and two are blue. One car is yellow. Where is the yellow car? It is in my dog's bed!",
        q: [
        ['Ile aut jest razem?', ['dziewięć', 'dziesięć', 'osiem'], 0],
        ['Ile aut jest zielonych?', ['dwa', 'pięć', 'cztery'], 2],
        ['Jaki kolor ma tylko jedno auto?', ['czerwony', 'niebieski', 'żółty'], 2],
        ['Gdzie jest żółte auto?', ['w posłaniu psa', 'w pudełku', 'w łóżku dziecka'], 0],
        ['Kto pewnie zabrał auto?', ['brat', 'pies', 'kot'], 1]
        ] },
      l: { t: 'A Super Cat', k: 'dialog',
        b: "Kate: What is this, Ben?\nBen: It is a cat, Kate. It is orange and black.\nKate: One, two, three, four, five, six legs?\nBen: Yes! It is a super cat!",
        q: [
        ['Co pokazuje Ben?', ['psa', 'kota', 'ptaka'], 1],
        ['Jakie kolory ma to zwierzę?', ['pomarańczowy i czarny', 'pomarańczowy i biały', 'brązowy i czarny'], 0],
        ['Ile nóg liczy Kate?', ['cztery', 'osiem', 'sześć'], 2],
        ['Dlaczego Kate się dziwi?', ['bo kot jest za mały', 'bo kot ma za dużo nóg', 'bo kot nie ma ogona'], 1]
        ] } },
    // 4 · Moja rodzina
    { r: { t: 'A Hug for Grandma',
        b: "It is Grandma's birthday. Mum has got a big present. Dad has got a cake. I have not got a present, and I am sad. But I have got a big hug for Grandma, and now we are happy!",
        q: [
        ['Kto ma dziś urodziny?', ['mama', 'dziadek', 'babcia'], 2],
        ['Co ma tata?', ['tort', 'prezent', 'kwiaty'], 0],
        ['Dlaczego dziecko jest smutne?', ['bo nie ma tortu', 'bo nie ma prezentu', 'bo nie ma babci'], 1],
        ['Co dziecko daje babci?', ['mocne przytulenie', 'ładny rysunek', 'duży prezent'], 0],
        ['Jak wszyscy czują się na końcu?', ['są smutni', 'są szczęśliwi', 'są źli'], 1]
        ] },
      l: { t: 'Lena and Her Family', k: 'text',
        b: "Hello! My name is Lena. This is my mum, my dad and my brother Max. My uncle has got a baby girl. She is my cousin, and I love her!",
        q: [
        ['Jak ma na imię brat Leny?', ['Max', 'Tom', 'Ben'], 0],
        ['Kto ma małe dziecko?', ['mama', 'babcia', 'wujek'], 2],
        ['Kim dla Leny jest mała dziewczynka?', ['siostrą', 'kuzynką', 'ciocią'], 1],
        ['Co Lena mówi o małej dziewczynce?', ['że jej nie zna', 'że jest smutna', 'że ją kocha'], 2]
        ] } },
    // 5 · Zwierzęta
    { r: { t: 'The Sad Lion',
        b: "The lion is sad. The monkey has got a ball. The parrot and the frog have got a book. The zebra has got a bike, but the lion has not got a friend. Look, here is a small mouse, and the mouse likes the lion!",
        q: [
        ['Jaki jest lew na początku?', ['wesoły', 'smutny', 'zły'], 1],
        ['Kto ma piłkę?', ['żaba', 'zebra', 'małpa'], 2],
        ['Co mają papuga i żaba?', ['piłkę', 'rower', 'książkę'], 2],
        ['Kto lubi lwa?', ['papuga', 'mysz', 'małpa'], 1],
        ['Jak lew może się czuć na końcu?', ['wesoło, bo ma przyjaciela', 'smutno, bo jest sam', 'źle, bo nie ma roweru'], 0]
        ] },
      l: { t: 'What Animal Is It?', k: 'dialog',
        b: "Jack: Is it a fish, Lucy? Is it a snake?\nLucy: No, Jack. It is green.\nJack: Is it a frog or a bird?\nLucy: No! It is my tortoise!",
        q: [
        ['Co robi Jack?', ['zgaduje, jakie to zwierzę', 'szuka swojego zwierzęcia', 'kupuje nowe zwierzę'], 0],
        ['Jaki kolor ma to zwierzę?', ['brązowy', 'zielony', 'żółty'], 1],
        ['Jakie to zwierzę?', ['wąż', 'żaba', 'żółw'], 2],
        ['Czyje jest to zwierzę?', ['Lucy', 'Jacka', 'ich mamy'], 0]
        ] } },
    // 6 · Jedzenie
    { r: { t: 'A Funny Sandwich',
        b: "I have got bread with ham and tomato. My brother has got bread with cheese, chocolate and a banana! I do not like it. Mum does not like it. But Grandpa likes it very much!",
        q: [
        ['Z czym jest kanapka osoby, która opowiada?', ['z serem i bananem', 'z czekoladą i szynką', 'z szynką i pomidorem'], 2],
        ['Czyja kanapka jest dziwna?', ['brata', 'mamy', 'taty'], 0],
        ['Co jest w dziwnej kanapce?', ['ser, czekolada i banan', 'ser, szynka i banan', 'czekolada, pomidor i ser'], 0],
        ['Co mama myśli o dziwnej kanapce?', ['bardzo ją lubi', 'nie lubi jej', 'chce taką samą'], 1],
        ['Komu smakuje dziwna kanapka?', ['mamie', 'dziadkowi', 'tacie'], 1]
        ] },
      l: { t: 'Mum Is at the Shop', k: 'text',
        b: "Hi, it's Mum! I am at the shop. We have got milk and eggs. We have not got bread or cheese. And what do you like: ice cream or cake?",
        q: [
        ['Gdzie jest mama?', ['w domu', 'w szkole', 'w sklepie'], 2],
        ['Co już jest w domu?', ['chleb i ser', 'lody i ciasto', 'mleko i jajka'], 2],
        ['Czego brakuje w domu?', ['mleka i jajek', 'chleba i sera', 'jajek i chleba'], 1],
        ['O co pyta mama?', ['co kupić na deser', 'co jest w lodówce', 'kto jest w domu'], 0]
        ] } },
    // 7 · Zabawki i zabawa
    { r: { t: 'My Old Teddy Bear',
        b: "I have got a robot and a train. I have got a ball, a car and blocks. My teddy bear is old, and it has got one eye. The robot is in the box. But my teddy bear is in my bed!",
        q: [
        ['Jaki jest miś?', ['nowy', 'stary', 'czysty'], 1],
        ['Ile oczu ma miś?', ['dwoje', 'troje', 'jedno'], 2],
        ['Gdzie jest robot?', ['w pudełku', 'w łóżku', 'w pociągu'], 0],
        ['Jakiej zabawki NIE ma w tekście?', ['klocków', 'lalki', 'piłki'], 1],
        ['Która zabawka jest pewnie ulubiona?', ['robot', 'pociąg', 'miś'], 2]
        ] },
      l: { t: "Let's Play!", k: 'dialog',
        b: "Tom: Let's play, Emma! I have got a kite.\nEmma: I like my skateboard, Tom.\nTom: I have got a puzzle and a board game.\nEmma: I like my skateboard!\nTom: I have got a skateboard too!",
        q: [
        ['Czego Tom chce na początku?', ['wspólnej zabawy', 'nowej deskorolki', 'iść do domu'], 0],
        ['Co lubi Emma?', ['deskorolkę', 'latawiec', 'puzzle'], 0],
        ['Co Tom ma oprócz latawca i puzzli?', ['piłkę', 'robota', 'grę planszową'], 2],
        ['Co dzieci pewnie zrobią na końcu?', ['ułożą razem puzzle', 'pojeżdżą na deskorolkach', 'zagrają w grę planszową'], 1]
        ] } },
    // 8 · Moje ciało
    { r: { t: 'My Green Monster',
        b: "My monster is green. It has got a big head and three eyes. It has got a big mouth and two small teeth. It has got one leg. It has got five arms, because it likes hugs!",
        q: [
        ['Ile oczu ma potwór?', ['troje', 'dwoje', 'pięcioro'], 0],
        ['Jakie są zęby potwora?', ['duże', 'małe', 'zielone'], 1],
        ['Ile nóg ma potwór?', ['dwie', 'trzy', 'jedną'], 2],
        ['Po co potworowi pięć rąk?', ['do przytulania', 'do gry w piłkę', 'do jedzenia'], 0],
        ['Jaki jest ten potwór?', ['groźny', 'smutny', 'miły'], 2]
        ] },
      l: { t: 'Touch Your Nose!', k: 'text',
        b: "Touch your head! Touch your nose! One hand is on your tummy. One hand is on your knee. Are you a monkey? Yes, you are!",
        q: [
        ['Czego dotykamy najpierw?', ['nosa', 'kolana', 'głowy'], 2],
        ['Gdzie są ręce na końcu?', ['na brzuchu i na kolanie', 'na głowie i na nosie', 'na uszach i na szyi'], 0],
        ['Jakie zwierzę udajemy?', ['słonia', 'małpę', 'żabę'], 1],
        ['Co to jest?', ['bajka o zoo', 'zabawa ruchowa', 'piosenka o jedzeniu'], 1]
        ] } }
  ],

  // ══════════ Klasa 2 ══════════
  klasa2: [
    // 1 · Dom — jaki?
    { r: { t: 'The Old House',
        b: "There is an old house in our street. It is big, cold and dark. The rooms are empty and quiet. Today there is a new family in the house. Now the rooms are warm, bright and noisy. The old house is happy!",
        q: [
        ['Jaki jest dom na początku?', ['zimny i ciemny', 'ciepły i jasny', 'mały i kolorowy'], 0],
        ['Co jest w pokojach na początku?', ['nowe meble', 'nic, są puste', 'dużo zabawek'], 1],
        ['Kto jest teraz w domu?', ['nowa rodzina', 'stary kot', 'nikt'], 0],
        ['Dlaczego teraz jest głośno?', ['bo pada duży deszcz', 'bo gra tam muzyka', 'bo mieszkają tam ludzie'], 2],
        ['Dlaczego dom jest na końcu szczęśliwy?', ['bo jest bardzo stary', 'bo jest pusty i cichy', 'bo nie jest już sam'], 2]
        ] },
      l: { t: 'A Very Clean Room', k: 'dialog',
        b: "Adam: Look, Lucy! My room is clean.\nLucy: Nice, Adam! What is in the big box?\nAdam: Dirty socks, old toys and a hard sandwich.\nLucy: Your room is clean, but your box is full!",
        q: [
        ['Jaki jest pokój Adama?', ['ciemny', 'czysty', 'pusty'], 1],
        ['O co pyta Lucy?', ['co jest w pudełku', 'gdzie jest łóżko', 'czyje są zabawki'], 0],
        ['Jaka jest kanapka?', ['miękka', 'twarda', 'ciepła'], 1],
        ['Gdzie Adam schował bałagan?', ['pod łóżkiem', 'w szafie', 'w pudełku'], 2]
        ] } },
    // 2 · Szkoła — lekcje i dni tygodnia
    { r: { t: 'Where Is Everybody?',
        b: "It is eight o'clock and I am at school. But the playground is empty. There is no teacher and there is no bell. Where are my friends? Oh no, today is Saturday! The next lesson is on Monday!",
        q: [
        ['Gdzie jest dziecko?', ['w domu', 'w parku', 'w szkole'], 2],
        ['Jakie jest boisko?', ['puste', 'głośne', 'małe'], 0],
        ['Kogo szuka dziecko?', ['mamy i taty', 'kolegów i koleżanek', 'brata i siostry'], 1],
        ['Kiedy jest następna lekcja?', ['w sobotę', 'w poniedziałek', 'w niedzielę'], 1],
        ['Dlaczego nikogo nie ma?', ['bo jest sobota', 'bo jest bardzo późno', 'bo jest wycieczka'], 0]
        ] },
      l: { t: 'Our New Week', k: 'text',
        b: "Hello, pupils! On Monday we have got an English lesson. On Tuesday we need crayons. On Wednesday there is a new girl in our class. Please be her friends!",
        q: [
        ['Co jest w poniedziałek?', ['wycieczka do zoo', 'zabawa na boisku', 'lekcja angielskiego'], 2],
        ['Co będzie potrzebne we wtorek?', ['kredki', 'farby', 'książki'], 0],
        ['Kiedy przyjdzie nowa dziewczynka?', ['we wtorek', 'w piątek', 'w środę'], 2],
        ['O co prosi osoba, która mówi?', ['o ciszę podczas lekcji', 'o miłe przyjęcie nowej koleżanki', 'o porządek na ławkach'], 1]
        ] } },
    // 3 · Ubrania
    { r: { t: 'I Am a Snowman',
        b: "It is very cold today. I put on my jumper, my coat and my boots. I put on my hat, my scarf and my gloves. Now I am warm, but I can't run! Mum looks at me and smiles. 'You are my little snowman!' she says.",
        q: [
        ['Jaka jest dziś pogoda?', ['jest gorąco', 'pada deszcz', 'jest zimno'], 2],
        ['Co dziecko zakłada na ręce?', ['buty', 'rękawiczki', 'szalik'], 1],
        ['Dlaczego dziecko nie może biegać?', ['bo jest bardzo zmęczone', 'bo ma na sobie dużo ubrań', 'bo mama mu nie pozwala'], 1],
        ['Kto się uśmiecha?', ['babcia', 'bałwan', 'mama'], 2],
        ['Kogo mama nazywa bałwankiem?', ['swoje dziecko', 'swojego kota', 'bałwana w ogrodzie'], 0]
        ] },
      l: { t: 'Ready for the Party', k: 'dialog',
        b: "Jack: I'm ready for the party, Emma! Look at my shirt, trousers and jacket.\nEmma: I like your hat, Jack! But look at your shoes.\nJack: They are black.\nEmma: No! One is black and one is brown!",
        q: [
        ['Dokąd idzie Jack?', ['do szkoły', 'na przyjęcie', 'na basen'], 1],
        ['Co podoba się Emmie?', ['kapelusz', 'koszula', 'kurtka'], 0],
        ['Jakie kolory mają buty?', ['czarny i brązowy', 'czarny i biały', 'niebieski i brązowy'], 0],
        ['Co jest nie tak z butami?', ['są za małe', 'są brudne', 'każdy jest inny'], 2]
        ] } },
    // 4 · Pogoda i pory roku
    { r: { t: 'My Friend the Snowman',
        b: "It is winter and it is snowy. I have got a snowman in my garden. He has got a red hat and an umbrella. In spring the sun is warm, and the snowman is very small. In summer there is only a red hat. Don't be sad, my friend is a cloud now!",
        q: [
        ['W jakiej porze roku zaczyna się historia?', ['zimą', 'wiosną', 'latem'], 0],
        ['Co ma bałwan?', ['szalik i rękawiczki', 'kapelusz i parasol', 'kapelusz i szalik'], 1],
        ['Dlaczego wiosną bałwan jest mały?', ['bo pada na niego śnieg', 'bo psuje go pies', 'bo topi go słońce'], 2],
        ['Co zostaje w ogrodzie latem?', ['czerwony kapelusz', 'mały bałwan', 'biały śnieg'], 0],
        ['Czym bałwan jest na końcu?', ['tęczą', 'chmurą', 'wiatrem'], 1]
        ] },
      l: { t: 'Hold Your Hat!', k: 'text',
        b: "Good morning! Here is the weather. It is cloudy and windy, so hold your hat! At one o'clock there is rain. Take your umbrella. At three o'clock there is sun, and look, a rainbow!",
        q: [
        ['Jaka jest pogoda rano?', ['słoneczna i ciepła', 'pochmurna i wietrzna', 'zimna i śnieżna'], 1],
        ['Dlaczego trzeba trzymać czapkę?', ['bo pada deszcz', 'bo świeci słońce', 'bo wieje wiatr'], 2],
        ['Kiedy przyda się parasol?', ['o pierwszej', 'o trzeciej', 'rano'], 0],
        ['Co widać na końcu?', ['burzę', 'śnieg', 'tęczę'], 2]
        ] } },
    // 5 · Na wsi
    { r: { t: 'The Lost Lamb',
        b: "The farmer has got a cow, a horse and ten sheep. But today one little lamb is not in the field. It is not in the barn. It is not under the tree. Look, it is on the tractor! The little lamb wants to be a farmer!",
        q: [
        ['Ile owiec ma farmer?', ['jedną', 'dziesięć', 'dwie'], 1],
        ['Kogo nie ma na polu?', ['jagnięcia', 'konia', 'krowy'], 0],
        ['Gdzie farmer znajduje zgubione zwierzę?', ['w stodole', 'pod drzewem', 'na traktorze'], 2],
        ['Jakie zwierzę ma jeszcze farmer?', ['świnię', 'kozę', 'krowę'], 2],
        ['Co jest śmieszne na końcu?', ['jagnię bawi się w farmera', 'farmer śpi na traktorze', 'krowa siedzi na drzewie'], 0]
        ] },
      l: { t: 'What Is in the Box?', k: 'dialog',
        b: "Kate: What is in the box, Ben? Is it a kitten?\nBen: No, Kate. It is small and yellow.\nKate: Is it a duck?\nBen: No! Its mum is a hen.\nKate: Oh, it's a chick! Can we feed it?\nBen: Yes, we can!",
        q: [
        ['Gdzie jest zwierzątko?', ['na trawie', 'w pudełku', 'w stodole'], 1],
        ['Jaki kolor ma zwierzątko?', ['żółty', 'biały', 'brązowy'], 0],
        ['Kto jest jego mamą?', ['kaczka', 'gęś', 'kura'], 2],
        ['Co dzieci zrobią teraz?', ['umyją zwierzątko', 'nakarmią zwierzątko', 'poszukają jego mamy'], 1]
        ] } },
    // 6 · Posiłki
    { r: { t: 'Dad Is the Cook',
        b: "Today Dad is the cook. We have got chicken, rice and a cucumber salad. But the chicken is black and the rice is hard! We are very hungry, and Dad is sad. 'It's OK, Dad,' says Mum. 'Let's have pizza for dinner!'",
        q: [
        ['Kto dziś gotuje?', ['mama', 'tata', 'babcia'], 1],
        ['Co jest nie tak z kurczakiem?', ['jest zimny', 'jest bardzo mały', 'jest spalony'], 2],
        ['Jaki jest ryż?', ['twardy', 'czarny', 'słodki'], 0],
        ['Jaka jest mama?', ['miła dla taty', 'zła na tatę', 'smutna jak tata'], 0],
        ['Co rodzina zje na obiad?', ['kurczaka', 'pizzę', 'zupę'], 1]
        ] },
      l: { t: "Breakfast at Grandma's", k: 'text',
        b: "Hello, it's Grandma! Come to my house for breakfast on Sunday. I have got bread, butter, honey and tea. Please bring biscuits. And bring your dog! I have got a sausage for him.",
        q: [
        ['Na jaki posiłek zaprasza babcia?', ['na obiad', 'na kolację', 'na śniadanie'], 2],
        ['Kiedy jest spotkanie?', ['w sobotę', 'w niedzielę', 'w poniedziałek'], 1],
        ['Co trzeba przynieść?', ['herbatniki', 'miód', 'masło'], 0],
        ['Dla kogo jest kiełbaska?', ['dla dziadka', 'dla dziecka', 'dla psa'], 2]
        ] } },
    // 7 · Zdrowie i samopoczucie
    { r: { t: 'Doctor Ola',
        b: "Ola's teddy bear is ill today. He has got a headache and a runny nose. Ola is his doctor. She has got medicine and a big plaster for him. Now the bear is sleepy, and the doctor is tired, too. Shh, they sleep in one bed!",
        q: [
        ['Kto jest chory?', ['Ola', 'mama', 'miś'], 2],
        ['Co boli misia?', ['brzuch', 'ucho', 'głowa'], 2],
        ['Kto jest lekarzem w tej zabawie?', ['Ola', 'miś', 'tata'], 0],
        ['Co Ola ma dla misia?', ['herbatę i miód', 'lekarstwo i plaster', 'czapkę i szalik'], 1],
        ['Co Ola robi na końcu?', ['idzie do lekarza', 'śpi obok misia', 'bawi się z misiem'], 1]
        ] },
      l: { t: 'Tom Is Not Ill', k: 'dialog',
        b: "Anna: Are you ill, Tom?\nTom: Yes, Anna. I've got a headache, a tummy ache and a cough. I can't go to school.\nAnna: It's Saturday, Tom! We can go to the zoo!\nTom: The zoo? I'm not ill now. I'm excited!",
        q: [
        ['Co boli Toma?', ['głowa i brzuch', 'ząb i ucho', 'gardło i noga'], 0],
        ['Dlaczego Tom mówi, że jest chory?', ['bo nie chce iść do szkoły', 'bo nie lubi zwierząt', 'bo chce iść do lekarza'], 0],
        ['Jaki jest dzień?', ['piątek', 'sobota', 'poniedziałek'], 1],
        ['Jak Tom czuje się na końcu?', ['jest bardzo śpiący', 'jest zły na Annę', 'jest podekscytowany'], 2]
        ] } },
    // 8 · W mieście
    { r: { t: 'The Little Red Bus',
        b: "I am a little red bus. My city is very big. I stop at the park, the zoo and the museum. I stop at the traffic lights, too. At night the street is quiet and I am tired. Good night, children!",
        q: [
        ['Kto opowiada tę historię?', ['autobus', 'kierowca', 'dziecko'], 0],
        ['Jakie jest miasto?', ['małe', 'stare', 'duże'], 2],
        ['Gdzie zatrzymuje się autobus?', ['przy muzeum', 'przy basenie', 'przy kinie'], 0],
        ['Jaka jest ulica w nocy?', ['głośna', 'kolorowa', 'cicha'], 2],
        ['Dlaczego autobus jest zmęczony?', ['bo jest bardzo stary', 'bo jeździ cały dzień', 'bo stoi na światłach'], 1]
        ] },
      l: { t: 'A Walk in the City', k: 'text',
        b: "Let's walk in the city! Stop at the traffic lights. Now we can cross the road. Go left. Look, there is a café in the park! It's time for ice cream!",
        q: [
        ['Gdzie trzeba się zatrzymać?', ['przy parku', 'na światłach', 'przed kawiarnią'], 1],
        ['W którą stronę idziemy po przejściu przez ulicę?', ['w prawo', 'w lewo', 'prosto'], 1],
        ['Co jest w parku?', ['kawiarnia', 'zoo', 'basen'], 0],
        ['Po co idziemy do kawiarni?', ['na herbatę', 'na obiad', 'na lody'], 2]
        ] } }
  ],

  // ══════════ Klasa 3 ══════════
  klasa3: [
    // 1 · Dom — sprzęty
    { r: { t: 'The Kitchen at Night',
        b: "It is night and the kitchen is dark. 'I am cold,' says the fridge. 'I am hot,' says the kettle. 'I am hungry,' says the microwave. 'Quiet, please!' says the old dishwasher. Then a boy comes in. He takes some milk, puts his cup in the sink and goes back to bed. 'Good night,' says the cooker.",
        q: [
        ['Kiedy dzieje się ta historia?', ['rano', 'po południu', 'w nocy'], 2],
        ['Komu jest zimno?', ['mikrofalówce', 'chłopcu', 'lodówce'], 2],
        ['Kto prosi o ciszę?', ['kuchenka', 'zmywarka', 'chłopiec'], 1],
        ['Po co chłopiec przychodzi do kuchni?', ['po kanapkę', 'po mleko', 'po czystą łyżkę'], 1],
        ['Co jest niezwykłe w tej historii?', ['sprzęty rozmawiają', 'lodówka jest pusta', 'chłopiec gotuje w nocy'], 0]
        ] },
      l: { t: 'Hide-and-Seek', k: 'dialog',
        b: "Lucy: Where are you, Tom? You aren't behind the curtains. You aren't in the wardrobe.\nTom: You can't find me, Lucy!\nLucy: Are you in the bath? No, there's only a towel.\nTom: Ha, ha!\nLucy: Look, the blanket on the sofa has got feet! Hello, Tom!",
        q: [
        ['W co bawią się dzieci?', ['w berka', 'w chowanego', 'w sklep'], 1],
        ['Co jest w wannie?', ['ręcznik', 'koc', 'poduszka'], 0],
        ['Gdzie jest Tom?', ['w łazience pod ręcznikiem', 'w pokoju za zasłonami', 'na kanapie pod kocem'], 2],
        ['Co zdradza kryjówkę Toma?', ['jego stopy', 'jego czapka', 'jego telefon'], 0]
        ] } },
    // 2 · Szkoła — przedmioty i nauka
    { r: { t: 'My Favourite Word',
        b: "We have got an English lesson. The teacher has got a question for us: 'What is your favourite English word?' Ala says 'butterfly'. Kuba says 'football', because he likes PE. I open my dictionary and look at the words. Then the bell rings. 'My favourite word is holidays!' I say.",
        q: [
        ['Jaka to lekcja?', ['angielski', 'polski', 'WF'], 0],
        ['O co pyta nauczyciel?', ['o ulubiony sport', 'o ulubione słowo', 'o najtrudniejsze słowo'], 1],
        ['Dlaczego Kuba wybiera słowo „football”?', ['bo ma nową piłkę', 'bo to krótkie słowo', 'bo lubi WF'], 2],
        ['Gdzie osoba, która opowiada, szuka słowa?', ['w zeszycie', 'w słowniku', 'na tablicy'], 1],
        ['Na co czeka osoba, która opowiada?', ['na lekcję WF', 'na nowy słownik', 'na wakacje'], 2]
        ] },
      l: { t: 'Class Three, Listen!', k: 'text',
        b: "Good morning, class three! Here is your new timetable. On Monday you have got maths and Polish. On Tuesday there is science, and then PE in the gym. On Friday we have got art and music. Please bring your paints on Friday. Have a good week!",
        q: [
        ['O czym mówi nauczyciel?', ['o nowym planie lekcji', 'o wycieczce klasowej', 'o wynikach testu'], 0],
        ['Kiedy jest przyroda?', ['w poniedziałek', 'w piątek', 'we wtorek'], 2],
        ['Gdzie jest WF?', ['na szkolnym boisku', 'w sali gimnastycznej', 'na krytym basenie'], 1],
        ['Na jaką lekcję będą potrzebne farby?', ['na plastykę', 'na przyrodę', 'na matematykę'], 0]
        ] } },
    // 3 · Mój dzień
    { r: { t: "A Dog's Day",
        b: "I am Rocky the dog. I wake up early in the morning, but Tom wakes up late. I don't brush my teeth and I don't comb my hair. Tom goes to school, and I sleep on his bed. In the afternoon Tom comes home. 'It's time to walk the dog!' he says. But I think that I walk Tom! In the evening we go to bed together.",
        q: [
        ['Kto opowiada tę historię?', ['chłopiec', 'pies', 'mama'], 1],
        ['Kto budzi się późno?', ['Tom', 'Rocky', 'nikt'], 0],
        ['Czego Rocky nie robi rano?', ['nie wstaje wcześnie', 'nie śpi na łóżku', 'nie myje zębów'], 2],
        ['Co robi Rocky, gdy Tom jest w szkole?', ['biega po parku', 'czeka przed szkołą', 'śpi na łóżku'], 2],
        ['Co Rocky myśli o spacerach?', ['że to on wyprowadza Toma', 'że spacery są nudne', 'że spacery są za krótkie'], 0]
        ] },
      l: { t: 'Ben Is Late', k: 'dialog',
        b: "Kate: Ben, wake up! It's eight o'clock!\nBen: Oh no, I'm late! I get up, I get dressed, I brush my teeth...\nKate: And breakfast?\nBen: No time! Where's my bag, Kate? Let's go to school!\nKate: Ben, it's eight o'clock in the evening. Go to bed!",
        q: [
        ['Która jest godzina?', ['ósma', 'siódma', 'dziewiąta'], 0],
        ['Czego Ben szuka?', ['butów', 'torby', 'szczoteczki'], 1],
        ['Na co Ben nie ma czasu?', ['na mycie zębów', 'na śniadanie', 'na ubieranie się'], 1],
        ['Dlaczego Ben ma iść do łóżka?', ['bo jest chory', 'bo jest niedziela', 'bo jest wieczór'], 2]
        ] } },
    // 4 · Zawody
    { r: { t: "What Is My Aunt's Job?",
        b: "My aunt has got a great job. She isn't a doctor, but she helps people. She isn't a vet, but she helps cats in tall trees. She isn't a pilot, but she wears a uniform. She isn't a driver, but she has got a very big red car. Do you know her job? Yes, my aunt is a firefighter, and I want to be a firefighter, too!",
        q: [
        ['O kim jest ten tekst?', ['o mamie', 'o siostrze', 'o cioci'], 2],
        ['Komu pomaga ciocia?', ['psom i koniom', 'ludziom i kotom', 'tylko dzieciom'], 1],
        ['Co ciocia nosi w pracy?', ['mundur', 'fartuch', 'kapelusz'], 0],
        ['Jaki samochód ma ciocia w pracy?', ['duży i czerwony', 'mały i szybki', 'stary i zielony'], 0],
        ['Co osoba, która opowiada, myśli o pracy cioci?', ['boi się tej pracy', 'uważa, że jest nudna', 'chce robić to samo'], 2]
        ] },
      l: { t: 'Job Day', k: 'text',
        b: "Hello, and welcome to Job Day! In the gym you can talk to a police officer and a nurse. The cook has got a cake for you. The mechanic has got an old car, and you can help him. At twelve o'clock a singer has got a song for us!",
        q: [
        ['Co to za dzień w szkole?', ['dzień sportu', 'dzień zwierząt', 'dzień zawodów'], 2],
        ['Gdzie jest pielęgniarka?', ['w sali gimnastycznej', 'w szkolnej kuchni', 'na szkolnym boisku'], 0],
        ['Co ma kucharz?', ['zupę', 'ciasto', 'kanapki'], 1],
        ['Komu mogą pomóc dzieci?', ['policjantowi', 'mechanikowi', 'kucharzowi'], 1]
        ] } },
    // 5 · Dzikie zwierzęta i ocean
    { r: { t: 'A Letter from Pip',
        b: "Dear Kangaroo,\nMy name is Pip and I am a penguin. I live next to the cold ocean. I can swim with the seals and the dolphins, but I can't fly. The whale is my best friend. The shark is not my friend! You live in the hot desert. Can you send me some sun, please?\nLove, Pip",
        q: [
        ['Kto pisze list?', ['pingwin', 'kangur', 'wieloryb'], 0],
        ['Czego Pip nie potrafi?', ['pływać', 'pisać', 'latać'], 2],
        ['Kto jest najlepszym przyjacielem Pipa?', ['rekin', 'wieloryb', 'delfin'], 1],
        ['Gdzie mieszka kangur?', ['na gorącej pustyni', 'w zimnym oceanie', 'w zielonej dżungli'], 0],
        ['Dlaczego Pip prosi o słońce?', ['bo u niego jest noc', 'bo u niego jest zimno', 'bo chce się opalać'], 1]
        ] },
      l: { t: 'Look at the Octopus!', k: 'dialog',
        b: "Adam: Look, Emma! Is it a jellyfish?\nEmma: No, Adam. It's an octopus. It has got eight arms.\nAdam: I like the starfish. It has got five arms.\nEmma: And the crab walks left and right!\nAdam: But where is the shark?\nEmma: It's behind you, Adam!",
        q: [
        ['Które zwierzę Adam myli z meduzą?', ['rozgwiazdę', 'kraba', 'ośmiornicę'], 2],
        ['Ile ramion ma rozgwiazda?', ['osiem', 'sześć', 'pięć'], 2],
        ['Jak chodzi krab?', ['w lewo i w prawo', 'do przodu i do tyłu', 'bardzo powoli'], 0],
        ['Gdzie jest rekin?', ['za Emmą', 'za Adamem', 'obok kraba'], 1]
        ] } },
    // 6 · Wakacje
    { r: { t: 'A Postcard from Maja',
        b: "Dear Grandpa,\nWe are on holiday by the sea. The beach is great and the sand is warm. My brother is under a towel, because he hasn't got any sun cream. We sleep in a small tent. I have got a big sandcastle with ten shells. Oh no, here comes a wave! Now I have got a swimming pool!\nLove, Maja",
        q: [
        ['Do kogo pisze Maja?', ['do brata', 'do babci', 'do dziadka'], 2],
        ['Dlaczego brat jest pod ręcznikiem?', ['bo nie ma kremu', 'bo jest mu zimno', 'bo chce spać'], 0],
        ['Gdzie śpi rodzina?', ['w hotelu', 'na łodzi', 'w namiocie'], 2],
        ['Co jest na zamku z piasku?', ['muszelki', 'kamienie', 'kwiaty'], 0],
        ['Co stało się z zamkiem?', ['zepsuł go brat', 'zalała go fala', 'zdmuchnął go wiatr'], 1]
        ] },
      l: { t: 'The Plan for Today', k: 'text',
        b: "Good morning, children! Here is the plan for today. In the morning we walk in the forest. Then we have got a picnic by the lake. Take your swimsuits and your sunglasses. In the evening there is a campfire next to the tents. And bring a good story!",
        q: [
        ['Dokąd dzieci idą rano?', ['nad morze', 'do lasu', 'w góry'], 1],
        ['Gdzie będzie piknik?', ['nad jeziorem', 'w lesie', 'przy namiotach'], 0],
        ['Po co dzieciom stroje kąpielowe?', ['na wieczorne ognisko', 'do kąpieli w jeziorze', 'na spacer po lesie'], 1],
        ['Co trzeba przygotować na wieczór?', ['piosenkę', 'kanapki', 'opowieść'], 2]
        ] } },
    // 7 · Sport i hobby
    { r: { t: 'A New Friend for the Team',
        b: "Our football team has got a match today. We run and kick the ball, but the other team is very good. Then a little dog runs to us. It can't throw and it can't catch, but it loves football! It takes the ball and runs away. Everybody laughs. We don't win the match, but our team has got a new friend!",
        q: [
        ['Jaki to sport?', ['koszykówka', 'siatkówka', 'piłka nożna'], 2],
        ['Jaka jest druga drużyna?', ['bardzo dobra', 'bardzo mała', 'bardzo smutna'], 0],
        ['Co robi pies?', ['strzela gola', 'zabiera piłkę', 'śpi na trawie'], 1],
        ['Co robią ludzie, gdy pies ucieka?', ['śmieją się', 'płaczą', 'krzyczą na psa'], 0],
        ['Jak kończy się mecz?', ['wygraną dzięki psu', 'przegraną, ale jest wesoło', 'kłótnią o piłkę'], 1]
        ] },
      l: { t: "What's Your Hobby?", k: 'dialog',
        b: "Lucy: What's your hobby, Jack?\nJack: I like skiing and ice-skating. And you, Lucy?\nLucy: I like swimming and table tennis.\nJack: I don't like table tennis. I never win!\nLucy: Do you like chess?\nJack: Yes, but I play with my little sister. She's five, and she always wins!",
        q: [
        ['Jakie sporty lubi Jack?', ['pływanie i tenis stołowy', 'narty i łyżwy', 'narty i pływanie'], 1],
        ['Dlaczego Jack nie lubi tenisa stołowego?', ['bo to nudna gra', 'bo nie ma rakietki', 'bo zawsze przegrywa'], 2],
        ['W co Jack gra z siostrą?', ['w szachy', 'w tenisa', 'w piłkę'], 0],
        ['Co jest śmieszne na końcu?', ['siostra nie umie grać', 'Jack gra sam ze sobą', 'mała siostra ogrywa Jacka'], 2]
        ] } },
    // 8 · Komputer i technologia
    { r: { t: 'Ten Messages from Grandma',
        b: "Grandma has got a new tablet. 'Switch on the screen and click here,' I say. 'Now you can write a message.' She takes a photo of her cat and smiles. In the evening I look at my mobile phone. There are ten messages from Grandma! There is a cat in every photo. In the last message there is a question: 'How do I switch off the tablet?'",
        q: [
        ['Co nowego ma babcia?', ['tablet', 'telefon', 'laptop'], 0],
        ['Czego babcia uczy się najpierw?', ['grać w gry', 'drukować zdjęcia', 'włączać ekran'], 2],
        ['Co jest na zdjęciach?', ['nowy tablet', 'dom babci', 'kot babci'], 2],
        ['Kiedy przychodzą wiadomości?', ['rano', 'wieczorem', 'w południe'], 1],
        ['Czego babcia jeszcze nie umie?', ['wyłączyć tabletu', 'napisać wiadomości', 'zrobić zdjęcia'], 0]
        ] },
      l: { t: 'In the Computer Room', k: 'text',
        b: "Hello, class! Switch on your computers, please. The password is 'blue fish'. Now put on your headphones and click on the green picture. There is a short video about whales. Please don't play computer games. I can see all your screens on my laptop!",
        q: [
        ['Jakie jest hasło?', ['niebieska ryba', 'zielona ryba', 'niebieski wieloryb'], 0],
        ['Co trzeba założyć?', ['okulary', 'czapkę', 'słuchawki'], 2],
        ['O czym jest film?', ['o rybach', 'o wielorybach', 'o komputerach'], 1],
        ['Skąd nauczyciel wie, kto gra w gry?', ['słyszy głośną muzykę', 'widzi ekrany dzieci', 'stoi za dziećmi'], 1]
        ] } }
  ],

  // ══════════ Klasa 4 ══════════
  klasa4: [
    // 1 · Dom — czynności
    { r: { t: 'Is This My House?',
        b: "Today is Mum's birthday. She is at work, so we are preparing a surprise. Dad is cooking dinner and Grandpa is repairing the old lamp. I vacuum the living room, water the plants and take out the rubbish. Then my sister and I set the table. Now we are hiding behind the sofa. Mum opens the door and looks around. Everything is so clean! 'Excuse me,' she says. 'Is this really my house?'",
        q: [
        ['Where is Mum at the beginning of the story?', ['In the garden', 'Behind the sofa', 'At work'], 2],
        ['What is Grandpa doing?', ['Cooking dinner', 'Repairing a lamp', 'Vacuuming the room'], 1],
        ['Who sets the table?', ['The two children', 'Dad and Grandpa', 'Mum and Dad'], 0],
        ['Why is the family hiding?', ['They are scared of Mum.', 'They want to surprise Mum.', "They don't want to clean."], 1],
        ["Why does Mum ask, 'Is this really my house?'", ['Because she is lost', 'Because it is very dark', 'Because it is very clean'], 2]
        ] },
      l: { t: 'Who Can Wash Up?', k: 'dialog',
        b: "Anna: Tom, can you wash up, please?\nTom: Sorry, Anna. It's time to feed the dog.\nAnna: Can you sweep the kitchen, then?\nTom: No, I'm looking for my book.\nAnna: OK. I can clear the table and make some pancakes.\nTom: Pancakes? Wait, Anna! I can do the laundry, iron and clean the house!",
        q: [
        ['What does Anna ask Tom to do first?', ['Feed the dog', 'Wash up', 'Sweep the kitchen'], 1],
        ['What is Tom looking for?', ['His book', 'His dog', 'His dinner'], 0],
        ['What does Anna want to make?', ['Sandwiches', 'Soup', 'Pancakes'], 2],
        ['Why does Tom want to help at the end?', ['He wants some pancakes.', 'He loves cleaning.', 'He feels sorry for Anna.'], 0]
        ] } },
    // 2 · Szkoła — czynności i oceny
    { r: { t: 'The Homework Machine',
        b: "Leon is writing a story for his homework. In the story, a boy has got a homework machine. It reads every page, answers every question and never makes a mistake. The boy always gets good grades, but he doesn't understand anything. One day there is a test at school. The teacher asks him to spell the word 'cat'. He can't do it! Leon stops writing and thinks. 'I don't want a machine,' he says. 'I can study with my friends.'",
        q: [
        ['What is Leon doing?', ['Building a machine', 'Doing a test', 'Writing a story'], 2],
        ["What is the problem in Leon's story?", ['The boy gets very bad grades.', "The boy hasn't got any homework.", "The boy doesn't understand anything."], 2],
        ["What can't the boy do in the test?", ['Spell a short word', 'Read a long page', 'Draw a small cat'], 0],
        ['Where is the homework machine?', ["Only in Leon's story", "In Leon's classroom", "In Leon's bedroom"], 0],
        ['What does Leon think at the end?', ['It is good to have a machine.', 'It is good to study with friends.', 'It is bad to write stories.'], 1]
        ] },
      l: { t: 'Before the Test', k: 'text',
        b: "Good morning, everyone. Please listen. Today we have got a short test. There are four tasks on two pages. Read every question and check your answers. When you don't understand something, put up your hand. Don't worry about mistakes! When you finish, draw a happy owl on the last page. I love owls!",
        q: [
        ['How many tasks are there in the test?', ['Two', 'Four', 'Five'], 1],
        ['What can pupils do when they have a problem?', ['Put up their hand', 'Ask a friend', 'Open a book'], 0],
        ['When can the pupils draw an owl?', ['Before the first task', 'During the break', 'After the last task'], 2],
        ['What is the teacher like?', ['Angry and tired', 'Kind and friendly', 'Shy and sad'], 1]
        ] } },
    // 3 · Wygląd i charakter
    { r: { t: 'The Class Photo',
        b: "Hi Emma,\nLook at the photo! This is my class. The boy with curly hair and freckles is Olek. He is sporty and brave. The girl with glasses is Nadia. She is clever and funny. The man with a beard and a moustache is our teacher. He is kind and never shouts. Can you see the dog? That's Figa. She is naughty, but friendly, and she comes to school every day! Where am I? I'm taking the photo!\nLove, Iga",
        q: [
        ['What is the email about?', ["Iga's dog", "Iga's class", "Iga's family"], 1],
        ['Who has got freckles?', ['Olek', 'Nadia', 'The teacher'], 0],
        ['What is the teacher like?', ['He is kind.', 'He is naughty.', 'He is shy.'], 0],
        ['Who is Figa?', ['A pupil', 'A teacher', 'A dog'], 2],
        ["Why can't Emma see Iga in the photo?", ['Iga is ill at home.', 'Iga is holding the camera.', 'Iga is behind the teacher.'], 1]
        ] },
      l: { t: 'Who Is It?', k: 'dialog',
        b: "Ben: Let's play a game, Kate! Think of a person in our family.\nKate: OK, Ben. She's young and she's got blonde hair.\nBen: Is it Aunt Ola?\nKate: No. She's funny, but sometimes she's naughty.\nBen: Has she got glasses?\nKate: No, but she's got freckles.\nBen: I know! It's you, Kate!",
        q: [
        ['What are Ben and Kate doing?', ['Looking at photos', 'Playing a game', 'Waiting for Aunt Ola'], 1],
        ["What colour is the person's hair?", ['Brown', 'Black', 'Blonde'], 2],
        ['What has the person got on her face?', ['Freckles', 'Glasses', 'A plaster'], 0],
        ['Who is the person?', ['Aunt Ola', "Ben's mum", 'Kate'], 2]
        ] } },
    // 4 · Ubrania i dodatki
    { r: { t: 'The Secret in the Pocket',
        b: "Igor is at his grandparents' house. It is raining, and he hasn't got a raincoat. 'Try on my old one,' says Grandpa. The coat is too big and the zip doesn't work, but Igor likes the yellow buttons. He puts his hand in the pocket and finds a small striped box. There is a ring in it! 'That's my ring!' says Grandma. She is very happy. Now Grandma is wearing her ring, and Igor is wearing Grandpa's coat and wellies.",
        q: [
        ['Why does Igor need a coat?', ['It is raining.', 'It is snowing.', 'He is going to a party.'], 0],
        ['What is wrong with the coat?', ['It is too short.', 'It is very dirty.', 'It is too big.'], 2],
        ['Where does Igor find the box?', ['In the pocket', 'In the wardrobe', 'In the garden'], 0],
        ['Whose ring is it?', ["Grandpa's", "Igor's mum's", "Grandma's"], 2],
        ['Why is Grandma very happy?', ['She has got a new coat.', 'She has got her lost ring again.', 'She likes the rain.'], 1]
        ] },
      l: { t: 'The Box of Lost Clothes', k: 'text',
        b: "Attention, please! There is a big box of lost clothes in the school office. We have got three sweatshirts, a striped tracksuit, a belt and one blue shoe. Yes, only one! There is a watch, too, and it still works. Please come before Friday. And one more thing. Mr Nowak, your slippers are here, too!",
        q: [
        ['What is in the box?', ['Lost clothes', 'New clothes', 'Old books'], 0],
        ['How many blue shoes are there?', ['Two', 'Three', 'One'], 2],
        ['When can pupils come?', ['After Friday', 'Before Friday', 'Only on Sunday'], 1],
        ['What is funny at the end?', ['Mr Nowak is wearing one shoe.', "Mr Nowak's slippers are in the box.", "Mr Nowak's watch doesn't work."], 1]
        ] } },
    // 5 · Zakupy spożywcze
    { r: { t: 'The Strange Shopping List',
        b: "Dad and Hania are in the supermarket. Dad is reading the shopping list: 'Flour, sugar, plums and... a crocodile?' Hania takes a packet of nuts and a bottle of oil. 'What's next?' she asks. 'Jam, two peaches and a big dinosaur,' says Dad. He doesn't understand. Then Hania laughs. 'Look, Dad! That's Leo's writing!' Leo is her little brother, and he loves animals. They come home with everything from the list, and with one small toy crocodile, too.",
        q: [
        ['What is strange on the list?', ['A crocodile', 'A bottle of oil', 'Two peaches'], 0],
        ['What does Hania take?', ['Jam and sugar', 'Nuts and oil', 'Flour and plums'], 1],
        ['Who adds the funny words to the list?', ['Hania', 'Dad', 'Leo'], 2],
        ['Why does Leo write about animals?', ['Because he loves them', 'Because he is hungry', 'Because he is angry'], 0],
        ['What do they buy for Leo?', ['A big dinosaur', 'A book about animals', 'A toy crocodile'], 2]
        ] },
      l: { t: "Emma's Soup", k: 'dialog',
        b: "Emma: I'm making soup, Adam. Have we got any onions?\nAdam: Yes, Emma. And here's some cabbage and garlic.\nEmma: Great. Can you give me the salt?\nAdam: Here you are. And mushrooms?\nEmma: No, thanks. I don't like them. Now try the soup!\nAdam: Emma, this isn't salt. It's sugar!",
        q: [
        ['What is Emma making?', ['Soup', 'A salad', 'A pizza'], 0],
        ["What doesn't Emma like?", ['Garlic', 'Mushrooms', 'Onions'], 1],
        ['What is wrong with the soup?', ['It is cold.', 'It is sweet.', 'It is too salty.'], 1],
        ['Who finds the mistake?', ['Emma', 'Their mum', 'Adam'], 2]
        ] } },
    // 6 · Miasto i kierunki
    { r: { t: 'The Treasure Map',
        b: "Filip and Nina have got an old map of their town. 'Start in the square, in front of the church,' reads Nina. They go straight on and turn left at the bank. Then they turn right at the bookshop. There is a red X behind the castle. The children are excited. Is it gold? No, it's a little bakery! An old man is putting warm bread rolls in the window. 'Hello!' he says. 'My bread is a treasure, too!'",
        q: [
        ['Where do the children start?', ['In front of the church', 'Behind the castle', 'Next to the bookshop'], 0],
        ['Where do they turn left?', ['At the bookshop', 'At the bank', 'At the castle'], 1],
        ['What do the children want to find?', ['Bread', 'An old book', 'Gold'], 2],
        ['What is behind the castle?', ['A bank', 'A bakery', 'A church'], 1],
        ["What is the old man's treasure?", ['His map', 'His castle', 'His bread'], 2]
        ] },
      l: { t: 'The City Bus Tour', k: 'text',
        b: "Welcome to our red bus! On the left you can see the theatre. On the right, between the post office and the chemist's, there is a small restaurant. It has got only one table! Now the stadium is in front of us. We finish at the train station. Please don't forget your bags or your children!",
        q: [
        ['Where are the people?', ['On a train', 'In a theatre', 'On a bus'], 2],
        ['What is special about the restaurant?', ['It is very old.', 'It has got one table.', 'It is in the stadium.'], 1],
        ['Where does the tour finish?', ['At the train station', 'At the stadium', 'At the post office'], 0],
        ['What is the guide like?', ['Funny', 'Rude', 'Shy'], 0]
        ] } },
    // 7 · Kraje i języki
    { r: { t: 'The Language of Food',
        b: "It is International Day at our school, and every table is a different country. Daryna comes from Ukraine. She is standing next to a blue and yellow flag. Marco is from Italy. He can speak Italian, English and a little Polish. Li is writing our names in Chinese. My table is Poland, and I am giving people dumplings. 'What language do you speak here?' asks a guest. We look at our plates and laugh. 'The language of food!' says Marco.",
        q: [
        ['What is happening at school?', ['International Day', 'A language test', 'A cooking lesson'], 0],
        ['Where is Daryna from?', ['Italy', 'Ukraine', 'China'], 1],
        ['How many languages can Marco speak?', ['Two', 'Three', 'Four'], 1],
        ['What is Li doing?', ['Cooking dumplings', 'Drawing flags', 'Writing names'], 2],
        ['What does Marco want to say at the end?', ['Food has got very difficult names.', 'Food is only good in Italy.', 'Food helps people to be friends.'], 2]
        ] },
      l: { t: 'Quiz Time!', k: 'dialog',
        b: "Tom: It's quiz time, Anna! What's the capital city of France?\nAnna: That's easy, Tom. It's Paris.\nTom: What language do people speak in Germany?\nAnna: German!\nTom: And in Spain?\nAnna: Spanish, of course.\nTom: Last question. What's the best place in the world?\nAnna: My bed on Sunday morning!",
        q: [
        ['What are Tom and Anna doing?', ['Doing a quiz', 'Doing homework', 'Planning a trip'], 0],
        ['Which country is in the first question?', ['France', 'Germany', 'Spain'], 0],
        ['What does Tom ask about Germany?', ['The capital city', 'The flag', 'The language'], 2],
        ['What does Anna love?', ['Going to Paris', 'Sleeping late on Sunday', 'Speaking German'], 1]
        ] } },
    // 8 · Miesiące i święta
    { r: { t: 'Zuza Loves Parties',
        b: "Zuza loves parties, but her birthday is only once a year, in August. So she has got a plan. In January she celebrates the first snow with her dog. In March there is a party for the first butterfly. In May all her guests wear yellow. In October everybody brings soup. In December the family sings next to the Christmas tree. 'Which month is the best?' asks Grandma. Zuza is writing a new invitation. 'The next one!' she says.",
        q: [
        ["When is Zuza's birthday?", ['In May', 'In January', 'In August'], 2],
        ['Why does Zuza need a plan?', ["She doesn't like her birthday.", 'One party a year is not enough for her.', 'Her friends always forget her birthday.'], 1],
        ['What does Zuza celebrate in March?', ['The first butterfly', 'The first snow', 'The first flower'], 0],
        ['What do the guests do in October?', ['They wear yellow.', 'They sing songs.', 'They bring soup.'], 2],
        ["What does 'The next one!' tell us about Zuza?", ['She is always waiting for a new party.', "She doesn't know the names of the months.", "She doesn't like the parties at home."], 0]
        ] },
      l: { t: 'A Party without Fireworks', k: 'text',
        b: "Hi, this is Olek! I'm having a party on New Year's Eve. Please come at six o'clock and bring a funny hat. There aren't any fireworks, because our cat is scared of them. We celebrate with music and paper stars. I need the names of my guests before the thirtieth of December. See you!",
        q: [
        ['When is the party?', ['On Christmas Day', "On Olek's birthday", "On New Year's Eve"], 2],
        ['What do guests need to bring?', ['A paper star', 'A funny hat', 'Some music'], 1],
        ["Why aren't there any fireworks?", ['The cat is scared of them.', 'They are very expensive.', "Olek doesn't like them."], 0],
        ['What is Olek like?', ['He is rude to his guests.', 'He is kind to his cat.', 'He is scared of parties.'], 1]
        ] } }
  ],

  // ══════════ Klasa 5 ══════════
  klasa5: [
    // 1 · Dom — okolica
    { r: { t: 'The Day the Lift Stopped',
        b: "We live in a block of flats on a housing estate. Our flat is on the tenth floor. Last Saturday the lift stopped, and everybody used the stairs. On the second floor I met Mrs Lis. She had two heavy bags, so I carried them. On the fifth floor a neighbour gave us water. On the seventh floor we stopped and talked for an hour! Before that, I only knew the names on the letterboxes. Now I know the people. The lift is working again, but yesterday I saw three neighbours on the stairs. 'We like talking here,' they said.",
        q: [
        ['What was the problem last Saturday?', ['The stairs were closed.', 'There was no water.', 'The lift stopped working.'], 2],
        ['Why did the writer help Mrs Lis?', ['She had heavy bags.', "She didn't have a key.", 'She was ill that day.'], 0],
        ['What did the people do on the seventh floor?', ['They talked for a long time.', 'They repaired the lift.', 'They had a big dinner.'], 0],
        ['Why were three neighbours on the stairs yesterday?', ['The lift was broken again.', 'They were waiting for Mrs Lis.', 'They wanted to talk.'], 2],
        ['What is the main idea of the story?', ['It is dangerous to use an old lift.', 'A small problem helped people to become friends.', 'It is better to live on the ground floor.'], 1]
        ] },
      l: { t: 'The Noise in the Chimney', k: 'dialog',
        b: "Jack: Emma, did you move house last week?\nEmma: Yes, Jack. Now we live in a detached house in a village.\nJack: Have you got a garden?\nEmma: Yes, with a big lawn and an old swing. But on the first night I heard a noise in the chimney. I was so scared!\nJack: Was it a ghost?\nEmma: No, it was a little bird! Dad opened the window, and it flew away over the gate.",
        q: [
        ['Where does Emma live now?', ['In a village', 'In a big city', 'On a housing estate'], 0],
        ["What is there in Emma's garden?", ['A new bench', 'A small pond', 'An old swing'], 2],
        ['How did Emma feel on the first night?', ['Bored', 'Scared', 'Angry'], 1],
        ['What was in the chimney?', ['A cat', 'A bird', 'A ghost'], 1]
        ] } },
    // 2 · Szkoła — życie szkolne
    { r: { t: 'The Mystery of Locker 13',
        b: "Last Monday there was a note on the noticeboard: 'Open locker 13 during the long break.' My classmates and I ran down the corridor. The locker was open. Inside we found an old biology textbook and a second note: 'Go to the library.' In the library there was a third note: 'Now look in the science lab.' There we saw our head teacher with a huge chocolate cake. 'Well done!' she said. 'This is your prize. Some of you say that reading is boring. But today you read three notes, and nobody was late!'",
        q: [
        ['Where was the first note?', ['On the noticeboard', 'In the library', 'In the locker'], 0],
        ['What was in the locker with the second note?', ['A chocolate cake', 'A small key', 'An old textbook'], 2],
        ['Which place was the last one?', ['The science lab', 'The library', 'The corridor'], 0],
        ['Who prepared the game?', ['A classmate', 'The biology teacher', 'The head teacher'], 2],
        ['What did the head teacher want to show?', ['Cakes are healthy.', 'Reading can be fun.', 'Breaks are too long.'], 1]
        ] },
      l: { t: 'School Radio News', k: 'text',
        b: "Good morning! This is your school radio. Yesterday our classmates won first prize in a geography competition. Well done! Here is more news. The canteen is closed tomorrow, so bring your own lunch. The trip to the mountains is on Thursday. Don't be late, because the coach leaves at seven. And finally, somebody left a violin in the cloakroom. Our caretaker tried to play it yesterday. Please collect it quickly!",
        q: [
        ['What did the pupils win?', ['A football match', 'A geography competition', 'A music contest'], 1],
        ['Why do pupils need their own lunch tomorrow?', ['They are going on a trip.', 'The canteen is closed.', 'The food was bad yesterday.'], 1],
        ['When does the coach leave on Thursday?', ['At seven', 'At eight', 'At eleven'], 0],
        ["Why does the speaker say, 'Collect it quickly'?", ['The caretaker broke the violin.', 'The caretaker wants to buy it.', 'The caretaker played it badly.'], 2]
        ] } },
    // 3 · Krajobraz i przyroda
    { r: { t: 'The Falling Star',
        b: "Dear Diary,\nYesterday Grandpa and I climbed the hill behind his house. We followed a path through the meadow and crossed a cold stream. At the top we sat on a big rock and waited for the sunset. The view of the valley was beautiful. Then the sky became dark and the moon came out. I was cold and I wanted to go home. 'Wait,' said Grandpa. Suddenly I saw a falling star! 'Did you make a wish?' he asked. I smiled, but I didn't tell him. This morning he said, 'Let's go there again tonight!' My wish came true!",
        q: [
        ['What did they cross on the way?', ['A busy road', 'A deep valley', 'A cold stream'], 2],
        ['What did they wait for on the rock?', ['The sunset', 'The sunrise', 'The rain'], 0],
        ['Why did the writer want to go home?', ['Because of the noise', 'Because of the rain', 'Because of the cold'], 2],
        ["What was the writer's wish?", ['To go there again with Grandpa', 'To go home before the night', 'To live in a house on the hill'], 0],
        ['What is the diary page about?', ['A dangerous walk in the dark', 'A special evening with Grandpa', 'A school lesson about stars'], 1]
        ] },
      l: { t: 'Something in the Cave', k: 'dialog',
        b: "Kate: How was your trip to the countryside, Adam?\nAdam: Great, Kate! On Saturday we saw a waterfall, and on Sunday we went into a cave.\nKate: Were you scared?\nAdam: A little. It was dark, and something moved on a rock.\nKate: Was it a snake?\nAdam: No, it was a leaf. The wind moved it.\nKate: So you were scared of a leaf!",
        q: [
        ['When did Adam go into the cave?', ['On Saturday', 'On Friday', 'On Sunday'], 2],
        ['What did Adam see on the rock?', ['A leaf', 'A snake', 'A bat'], 0],
        ['Why did it move?', ['Because of the water', 'Because of the wind', 'Because Adam touched it'], 1],
        ['What does Kate think about the story?', ['It is sad.', 'It is funny.', 'It is boring.'], 1]
        ] } },
    // 4 · Podróże i transport
    { r: { t: 'A Slow Journey',
        b: "Last summer we wanted to visit my uncle on an island. We went to the airport, but the weather was bad and our plane didn't fly. 'No problem,' said Dad. We took a coach to the sea. My seat was next to a passenger with a parrot. It said 'Good morning' all day! Then we sailed on a ferry for three hours. We played cards and saw two dolphins. On the island my uncle met us on his motorbike, but he only had one helmet. So we walked to his house. It was a slow journey, and I loved it.",
        q: [
        ["Why didn't the family fly?", ['The tickets were expensive.', 'They were late for the plane.', 'The weather was bad.'], 2],
        ['Who sat next to the writer on the coach?', ['A person with a dog', 'A person with a parrot', "The writer's uncle"], 1],
        ['How long were they on the ferry?', ['One hour', 'All day', 'Three hours'], 2],
        ['Why did they walk to the house?', ["The motorbike didn't work.", 'There was only one helmet.', "The uncle didn't come."], 1],
        ['What did the writer learn from this journey?', ['A long journey can be great fun.', 'It is always better to fly.', 'It is a bad idea to visit an island.'], 0]
        ] },
      l: { t: 'Platform Four', k: 'text',
        b: "Good morning, passengers! Welcome to platform four. The fast train to the airport left five minutes ago. The next one leaves at half past ten. Please have your tickets ready and don't leave your luggage here. Yesterday we found a guitar, a helmet and a very big cheese! Have a good journey! Do you want to go to the zoo? Then don't get on, because this train doesn't stop there!",
        q: [
        ['Where does the train from platform four go?', ['To the zoo', 'To the airport', 'To the sea'], 1],
        ['When does the next train leave?', ['At half past five', 'In five minutes', 'At half past ten'], 2],
        ['What did people leave at the station yesterday?', ['A guitar and a cheese', 'A ticket and a bag', 'A coat and a helmet'], 0],
        ['Who is on the wrong platform?', ['People who want to see the zoo', 'People who have got a ticket', 'People who want to fly today'], 0]
        ] } },
    // 5 · Gotowanie i smaki
    { r: { t: "Grandpa's Green Pancakes",
        b: "Hello, food fans!\nLast Sunday my grandpa made green pancakes, and here is his recipe. You need two eggs, a cup of milk, a cup of flour and some spinach. First, chop the spinach and put it in a bowl. Add the other ingredients and mix everything with a spoon. Then pour a little into a hot frying pan and fry it for two minutes. Easy! My sister said, 'I don't eat green food!' Then she saw our happy faces and tried one very small slice. It wasn't sour and it wasn't strange. It was delicious! She ate six pancakes.",
        q: [
        ['Why are the pancakes green?', ['There is spinach in them.', 'There is cucumber in them.', 'There are apples in them.'], 0],
        ['What do you do first?', ['Fry the eggs', 'Chop the spinach', 'Pour the milk'], 1],
        ['How long do you fry a pancake?', ['Six minutes', 'Two minutes', 'Ten minutes'], 1],
        ['Why did the sister say no at first?', ["She wasn't hungry.", "She didn't like eggs.", "She didn't like the colour."], 2],
        ["What can we learn from the sister's story?", ['Try new food before you say no.', 'Never eat too many pancakes.', 'Always cook with your grandpa.'], 0]
        ] },
      l: { t: 'One Small Pepper', k: 'dialog',
        b: "Lucy: Is this your soup, Ben? It smells delicious.\nBen: Thanks, Lucy! I boiled it for an hour in a big pot. Here's a spoon.\nLucy: Help! It's so spicy! Water, please!\nBen: Here's a glass. I only added one small pepper.\nLucy: Only one, Ben?\nBen: Well, one red, one yellow and seven green ones.\nLucy: Oh, Ben! What's for dessert? Please say ice cream!",
        q: [
        ['How long did Ben cook the soup?', ['For ten minutes', 'For seven hours', 'For an hour'], 2],
        ['Why does Lucy need water?', ['The soup is too spicy.', 'The soup is too salty.', 'The soup is too sweet.'], 0],
        ['How many peppers did Ben use?', ['One', 'Nine', 'Seven'], 1],
        ['Why does Lucy want ice cream?', ['It is her birthday today.', "She doesn't eat soup.", 'Her mouth feels very hot.'], 2]
        ] } },
    // 6 · Zwierzęta i ich świat
    { r: { t: 'The Owl in the Garage',
        b: "Last autumn I found a young owl in our garage. It couldn't move its left wing. 'Don't touch it,' said Mum. 'It isn't a pet. Its beak and claws are dangerous.' We phoned the animal hospital, and a vet came. She put the owl in a cage. Every Saturday I visited it. It opened one eye, looked at me and went back to sleep. After six weeks its new feathers were strong. We took the owl to the forest and opened the cage. It flew away and didn't look back. But I found one feather on the grass.",
        q: [
        ['What was wrong with the owl?', ["It didn't want to eat.", "It couldn't use its wing.", "It didn't have a nest."], 1],
        ["Why didn't Mum want the writer to touch the owl?", ['It was very dirty.', 'It could hurt somebody.', 'It was asleep.'], 1],
        ['How often did the writer visit the owl?', ['Once a week', 'Every day', 'Once a month'], 0],
        ['Why did they open the cage in the forest?', ['The owl was healthy again.', 'The owl was too big for it.', "The vet didn't want the owl."], 0],
        ['What is the best title for this story?', ['My New Pet', 'A Bad Vet', 'A Wild Visitor'], 2]
        ] },
      l: { t: 'Guess the Animal', k: 'text',
        b: "Welcome to Guess the Animal! Listen carefully. I am very small, but I can carry big things. I haven't got any fur or feathers. I live in a nest with thousands of sisters, and we work all day. I am not dangerous. I am not a bee, because I can't fly. Yesterday I walked into your kitchen and took some sugar. Sorry! What am I? Yes, I am an ant!",
        q: [
        ['What is this recording?', ['A news story', 'A cooking show', 'A riddle'], 2],
        ['What can the animal do?', ['Fly very fast', 'Carry big things', 'Make sweet honey'], 1],
        ['Who lives with the animal?', ['Its sisters', 'Some bees', 'Nobody'], 0],
        ["Why does the animal say 'Sorry'?", ['It broke a cup.', 'It hurt somebody.', 'It took some sugar.'], 2]
        ] } },
    // 7 · Zawody i praca
    { r: { t: 'From Space to Bread',
        b: "Anna: Tom, you are a baker. Was it always your dream job?\nTom: No! As a child I wanted to be an astronaut. Later I worked as an engineer in a factory.\nAnna: Did you like it?\nTom: It was a good way to earn money, and my boss was nice, but I was bored. One day I baked some bread for my office. Everybody smiled! So I opened a small bakery.\nAnna: When do you start work?\nTom: At three in the morning. I always look at the stars.\nAnna: So you are a bit like an astronaut!\nTom: Yes, Anna, but my job smells better!",
        q: [
        ['What did Tom want to be as a child?', ['An astronaut', 'An engineer', 'A baker'], 0],
        ['Why did Tom leave the factory?', ['His boss was not nice.', "He didn't earn any money.", 'He was bored there.'], 2],
        ['What gave Tom the idea for a bakery?', ['His boss had a bakery.', 'People loved his bread.', 'He read about it in a book.'], 1],
        ['What does Tom look at early in the morning?', ['The sunrise', 'The stars', 'His old photos'], 1],
        ['What is the main idea of the interview?', ['You can change your job and be happy.', 'You need to be an engineer first.', "You can't earn money as a baker."], 0]
        ] },
      l: { t: 'My First Day as a Guide', k: 'text',
        b: "Hi, I'm Zosia and I'm a tour guide. It's my dream job! Yesterday was my first day at work, and I was nervous. I showed the castle to a small group: a photographer, a musician, a lawyer and a very old writer. I forgot the name of the king! The old writer smiled and helped me. Later he gave me his book. The title was 'The Kings of Our Castle'!",
        q: [
        ["What is Zosia's job?", ['She is a writer.', 'She is a photographer.', 'She is a tour guide.'], 2],
        ['How did Zosia feel at work yesterday?', ['Bored', 'Angry', 'Nervous'], 2],
        ['What did Zosia forget?', ["The writer's name", "The king's name", 'The way to the castle'], 1],
        ['How did the old man know the answer?', ['He wrote a book about the kings.', 'He worked at the castle every day.', 'He heard the name from the lawyer.'], 0]
        ] } },
    // 8 · Sport i sprzęt
    { r: { t: 'The Chocolate Medal',
        b: "Last month our sports centre organised a cycling race. I practised every day for six weeks, because I wanted to win a medal. On Sunday I came early to warm up. At the start I was fast. Then I saw a small boy next to the road. His bike didn't work, and he looked sad. I stopped and repaired it, and we finished the race together. We were last! The champion got a gold medal. I was ready to go home, but the boy ran to me with a chocolate medal. 'You didn't lose,' he said. 'You are my champion!'",
        q: [
        ['How long did the writer practise for the race?', ['Six weeks', 'One month', 'One week'], 0],
        ['Why did the writer stop during the race?', ['To drink some water', 'To help a boy', 'To take a photo'], 1],
        ['In what place did the writer finish the race?', ['In last place', 'In first place', 'In second place'], 0],
        ['Where did the chocolate medal come from?', ['From the sports centre', 'From the small boy', 'From the champion'], 1],
        ['What is the main idea of the story?', ['It is not important to practise.', 'Chocolate is better than gold.', 'Helping is sometimes better than winning.'], 2]
        ] },
      l: { t: 'A Goal with a Helmet', k: 'dialog',
        b: "Anna: Tom, how was your first ice hockey lesson?\nTom: Funny, Anna! I put on my ice skates and stood up. Then I sat down. On the ice!\nAnna: Oh no! And did you score a goal?\nTom: Yes, but not with my stick. The puck hit my helmet and went into the net!\nAnna: Wow! What did the other players do?\nTom: They clapped. Practise with us on Friday!\nAnna: OK, but I'm bringing a pillow!",
        q: [
        ['What did Tom do for the first time?', ['He watched a match.', 'He bought ice skates.', 'He played ice hockey.'], 2],
        ['How did Tom score a goal?', ['With his helmet', 'With his stick', 'With his skates'], 0],
        ['What did the other players do?', ['They went home.', 'They clapped.', 'They were angry.'], 1],
        ['Why does Anna want to bring a pillow?', ['She wants to sleep there.', 'Tom has got a headache.', 'She thinks that she will fall.'], 2]
        ] } }
  ],

  // ══════════ Klasa 6 ══════════
  klasa6: [
    // 1 · Dom — opisy i wyposażenie
    { r: { t: 'House Number Three',
        b: "Hi Ben,\nWe're going to move next month! Last weekend we saw three houses. The first one was modern and luxurious, but it was the most expensive. The second was cheaper and more spacious, but it was next to a noisy road. The third house is the smallest and the oldest. The rooms are cluttered, but there is a fireplace downstairs and a small wooden room upstairs. When I opened the blinds there, I saw a nest in a tree! Mum sat down in an old armchair and didn't want to get up. So we're going to choose house number three. It won't be perfect, but it will be the cosiest home. Will you visit us?\nTom",
        q: [
        ['What was wrong with the second house?', ['It was near a noisy road.', 'It was the most expensive.', 'It was too small.'], 0],
        ['What did Tom see from the upstairs room?', ['A busy street', 'An old armchair', 'A nest in a tree'], 2],
        ['What tells us that Mum liked the third house?', ['She opened all the blinds.', "She didn't want to stand up.", 'She talked about the price.'], 1],
        ['Why is the family going to choose the third house?', ['It is bigger than the others.', 'It feels like a real home.', 'It is more modern than the others.'], 1],
        ['What is the email mainly about?', ['Repairing an old house', 'Visiting a friend', 'Choosing a new home'], 2]
        ] },
      l: { t: 'A Home for Someone Small', k: 'text',
        b: "Are you looking for a new home? This house is compact, but very comfortable. It is well-lit in the morning and quieter than other houses. There is a soft cushion in the bedroom and some fresh cheese in the kitchen. The wooden door is only five centimetres tall, so cats won't visit you. You will find the house behind the chest of drawers in Mrs Green's flat. Call soon, because it will be gone tomorrow. It's the best home for a tidy little mouse!",
        q: [
        ['Who is this house for?', ['A cat', 'A mouse', 'A child'], 1],
        ['What is good about the door?', ['It is stronger than other doors.', 'It is new and colourful.', 'It is too small for cats.'], 2],
        ['Where is the house?', ['Behind some furniture', 'In a garden', 'Under a big tree'], 0],
        ['Why is it a good idea to call soon?', ['Somebody else will take the house.', 'Mrs Green is going to move.', 'The price will be higher.'], 0]
        ] } },
    // 2 · Szkoła — opisy i osobowość
    { r: { t: 'The Most Forgetful Teacher',
        b: "Mr Maj is the most interesting teacher in our school, and also the most forgetful. He looks for his glasses every morning, and they are always on his head! He is strict, but he is fair. His tests are more difficult than other tests, but his lessons are never boring. Last Monday we were sitting on a coach and waiting for him. He forgot about our school trip! We phoned him. 'Stay calm! I'm coming by bike,' he said. He arrived half an hour later, red and cheerful, with a bag of cakes for everyone. Next time we will be more organised. Kuba will phone him in the evening, and Ola will phone him in the morning.",
        q: [
        ['What is the main idea of the text?', ['A good teacher never forgets anything.', "A great teacher doesn't have to be perfect.", 'School trips are better than lessons.'], 1],
        ['Where were the pupils when they phoned Mr Maj?', ['In the classroom', 'At his house', 'On a coach'], 2],
        ['Why did Mr Maj bring cakes?', ['It was his birthday.', 'He was late and he was sorry.', 'The pupils asked for them.'], 1],
        ["What is the pupils' plan for the next trip?", ['They will remind him twice.', 'They will go without him.', 'They will ask another teacher.'], 0],
        ['How do the pupils feel about Mr Maj?', ['They are afraid of him.', 'They are angry with him.', 'They like him very much.'], 2]
        ] },
      l: { t: 'The Group Project', k: 'dialog',
        b: "Adam: Who will be in our group, Lucy?\nLucy: What about Maja? She's hard-working and very organised.\nAdam: Good idea. And Igor? He's talented, but he's lazy.\nLucy: He isn't lazy, Adam. He's just shy. He'll be more confident with friends.\nAdam: OK! I'll draw the pictures, because I'm the most patient.\nLucy: You? Yesterday you threw your pencil out of the window!\nAdam: That was yesterday. Now I'm going to be calm. Where are the crayons?\nLucy: Where's your pencil? I think they're there, too.",
        q: [
        ['What are Lucy and Adam talking about?', ['Friends for a birthday party', 'People for a group project', 'Players for a school team'], 1],
        ['What does Lucy think about Igor?', ['He is shy, not lazy.', 'He is lazy, not shy.', 'He is not talented.'], 0],
        ['What does Adam want to do in the project?', ['Draw the pictures', 'Write the text', 'Phone their friends'], 0],
        ['Where are the crayons, according to Lucy?', ["In Adam's bag", "On Igor's desk", 'Outside the window'], 2]
        ] } },
    // 3 · Zakupy i pieniądze
    { r: { t: 'My Skateboard Plan',
        b: "Last month I saw a skateboard in a department store. The price was two hundred zlotys, and I only had fifty. It was too expensive for me, so I made a plan. I saved my pocket money and sold my old comics. Three weeks later I went to the shopping centre with a wallet full of coins. There was a sale, and the skateboard was cheaper! On my way home I stopped at the greengrocer's. An old man in front of me didn't have enough cash for his fruit, so I gave him my last two zlotys. He smiled and gave me the biggest apple in his bag. Now I'm going to save again. Next time I'll buy a helmet!",
        q: [
        ["What was the writer's problem at the beginning?", ['The shop was closed that day.', 'The skateboard was too expensive.', 'The skateboard was too big.'], 1],
        ['How did the writer get more money?', ['By selling apples', 'By selling comics', 'By helping an old man'], 1],
        ['Why did the writer pay less for the skateboard?', ['There was a sale.', 'It was an old skateboard.', 'The writer had a gift card.'], 0],
        ['Which title also fits the story?', ['A Bad Day at the Shops', 'My Friend from the Market', 'It Was Worth Waiting'], 2],
        ['Which words describe the writer best?', ['Lazy and selfish', 'Shy and serious', 'Patient and kind'], 2]
        ] },
      l: { t: 'Attention, Customers!', k: 'text',
        b: "Good morning, customers! Welcome to our biggest sale of the year. Today everything in the clothes shop is cheaper, and you will get a discount on all jackets. Keep your receipt, because this evening one lucky person is going to win a bike! You can only pay with cash at checkout number three. A little boy called Leo is at the information desk. He is eating our biscuits, and he says he is going to buy the whole shop. Leo's parents, please come soon!",
        q: [
        ['What is cheaper today?', ['Bikes', 'Clothes', 'Biscuits'], 1],
        ['Why is it a good idea to keep the receipt?', ['You can win a bike.', 'You can get a free jacket.', 'You can change your clothes.'], 0],
        ['What is different at checkout number three?', ['It is only for children.', 'It is closed this morning.', "You can't pay by card there."], 2],
        ['Why is Leo at the information desk?', ['He is waiting for his parents.', 'He is working in the shop.', 'He is buying some biscuits.'], 0]
        ] } },
    // 4 · Zdrowie
    { r: { t: 'The Worst Patient in the World',
        b: "My dad is the worst patient in the world. Last Thursday he had a fever, and the doctor said it was flu. 'Take one pill in the morning and stay in bed,' she said. I was braver when I had a broken leg! Dad used the thermometer every ten minutes. 'I'm going to feel dizzy forever,' he said. Mum gave him some syrup and hot tea. Then my little sister came with her toy first-aid kit. She put a long bandage around his head and told him to sleep. He slept for twelve hours! Today Dad is much better, but the bandage is still on his head. 'I'll take it off tomorrow,' he says. 'It helps more than the pills!'",
        q: [
        ['What was wrong with Dad?', ['He had a broken leg.', 'He had flu.', 'He had an allergy.'], 1],
        ["Why does the writer call Dad 'the worst patient'?", ['He complained all the time.', 'He was ill for a month.', "He didn't want to see a doctor."], 0],
        ['What did the little sister do?', ['She made Dad some hot tea.', 'She played doctor with Dad.', 'She phoned the hospital.'], 1],
        ['What is the text mainly about?', ['A girl who is going to be a doctor', 'A family that is ill all the time', "A dad who isn't brave when he is ill"], 2],
        ["Why is the bandage still on Dad's head?", ["He likes his daughter's help.", 'His head hurts very much.', 'The doctor told him to keep it.'], 0]
        ] },
      l: { t: "Kate's Bandage", k: 'dialog',
        b: "Jack: What happened to your hand, Kate? That's a big bandage!\nKate: I cut it when I was making a sandwich, Jack.\nJack: Did it hurt?\nKate: A little. But then I ran to the bathroom, and I fell. Now I've got a bruise on my knee, too.\nJack: Oh no! Do you need an appointment with a doctor?\nKate: No, I'll get better soon. But I'm not going to cook this week.\nJack: Don't worry. I'll make your lunch. I'm more careful than you. Ouch!\nKate: Jack? Where's the first-aid kit?",
        q: [
        ['How did Kate hurt her hand?', ['She was making food.', 'She was playing outside.', 'She was cleaning the bathroom.'], 0],
        ['Why has Kate got a bruise?', ['She fell off her bike.', 'She hit her knee on the kitchen table.', 'She fell on her way to the bathroom.'], 2],
        ['What does Jack want to do for Kate?', ['Phone the doctor', 'Clean her kitchen', 'Make her lunch'], 2],
        ['What happens to Jack at the end?', ['He finds the first-aid kit.', 'He hurts himself, too.', 'He starts to laugh.'], 1]
        ] } },
    // 5 · Urządzenia i internet
    { r: { t: 'A Weekend in a Box',
        b: "My post about a weekend without screens is already the most popular one on my blog, so here is the story. On Friday evening my sister and I put every device in a box: two phones, a games console and the remote control. 'This will be the longest weekend of my life,' she said. On Saturday I couldn't chat online, so I walked to my friends' houses. We built a kite. It was slower than a drone, but more fun. On Sunday Grandma showed us old photos in an album, not in a computer folder. Now my phone is on the charger, but next month we're going to use the box again. Will you try it? Write a comment!",
        q: [
        ['What did they put in the box?', ['Old photos', 'Paper kites', 'Electronic devices'], 2],
        ['How did the writer talk to friends on Saturday?', ['By writing to them', 'By calling them', 'By visiting them'], 2],
        ['What does the writer say about the kite?', ['It was faster than a drone.', 'It was more fun than a drone.', 'It was more expensive than a drone.'], 1],
        ['How do we know that the writer enjoyed the weekend?', ['They bought a new drone.', 'They are going to do it again.', 'They sold the games console.'], 1],
        ['What does the writer want to tell the readers?', ['Life without screens can be great.', 'Phones are always bad for children.', 'It is easy to write a popular blog.'], 0]
        ] },
      l: { t: 'Three Rules for Your Account', k: 'text',
        b: "Hi, class six! Here are three rules for your new school account. First, never share your password, not even with your best friend. Second, always log out when you finish. Last week Oskar forgot, and there was a silly comment about pizza on his profile. Third, don't click on a strange link. This afternoon I'm going to send you your usernames. And if you forget your password tomorrow, don't worry. I forgot mine this morning!",
        q: [
        ['What is the message about?', ['Using a school account safely', 'Making a new school website', 'Ordering pizza for the class'], 0],
        ["Why was there a comment on Oskar's profile?", ['He shared his password.', 'He clicked on a strange link.', "He didn't log out."], 2],
        ['What will pupils get this afternoon?', ['Their passwords', 'Their usernames', 'Their new computers'], 1],
        ['What do we learn from the last sentence?', ['Teachers forget things, too.', "Teachers don't need passwords.", 'The teacher is angry.'], 0]
        ] } },
    // 6 · Wakacje i zwiedzanie
    { r: { t: 'The Boring Statue',
        b: "Hi Kuba,\nWe're abroad, and it's the funniest holiday ever! Yesterday we wanted to go sightseeing in an old town. First we climbed a tower. It was higher than our block of flats! Then we visited a palace and some ruins. In the main square there was a silver statue of a man. Dad stood next to it, because Mum wanted to take photos. 'This is the most boring monument in the town,' he said. Suddenly the statue turned its head. 'Thank you very much!' it said in Polish. It was a street artist! Everybody laughed, and Dad's face was redder than a tomato. Tomorrow we're going to go hiking. Dad says he will be nicer to the trees.\nLena",
        q: [
        ['What is the email mainly about?', ["Mum's best photo", 'A trip to the mountains', "Dad's funny mistake"], 2],
        ['Why did Dad stand next to the statue?', ['He wanted to read about it.', 'He was tired after the walk.', 'Mum was taking a photo of him.'], 2],
        ['Who was the statue?', ['A famous king', 'A street artist', 'A tour guide'], 1],
        ["Why did Dad's face become red?", ['The artist understood his words.', 'The sun was very hot that day.', 'He was angry with Mum.'], 0],
        ['What does the last sentence show?', ['Dad can laugh at his mistake.', 'Dad is afraid of trees.', "Dad doesn't like hiking."], 0]
        ] },
      l: { t: 'Ready for the Campsite', k: 'dialog',
        b: "Emma: Are you ready for the campsite, Ben?\nBen: Almost, Emma. I've got my sleeping bag, a torch and a compass.\nEmma: Great. It's going to be a real adventure!\nBen: I'm also taking my pillow, my lamp and a big chair.\nEmma: Ben, your bag is bigger than you! We're going to go camping, not move house.\nBen: OK, I'll leave the chair. And where's the tent?\nEmma: The tent? I thought you had it!\nBen: Oh dear. We'll need to book a room in a hotel.",
        q: [
        ['Where are Emma and Ben going?', ['To a new house', 'To a campsite', 'To a big hotel'], 1],
        ["What does Emma think about Ben's bag?", ['It is too old.', 'It is too small.', 'It is too big.'], 2],
        ['What does Ben decide to leave at home?', ['His torch', 'His chair', 'His pillow'], 1],
        ['Why does Ben talk about a hotel?', ["They haven't got a tent.", 'The weather will be bad.', "He doesn't like camping."], 0]
        ] } },
    // 7 · Etapy życia i rodzina
    { r: { t: 'The Empty Page',
        b: "My grandma has got a big photo album. The first photo is from her childhood. She and her brother are twins, and they are wearing the same hats. In the next photo she is a teenager with a guitar. 'I wanted to leave school and be a star,' she says. 'But I decided to go to university.' There she met Grandpa. On the first day they had an argument about music! Two years later there was a wedding. The biggest photo shows all our relatives: their son, two daughters and me. But the last page is empty. 'What will be here?' I ask. Grandma smiles. 'I'm going to retire in May,' she says. 'And I'm going to buy a guitar!'",
        q: [
        ['What is the text mainly about?', ["Grandma's life and plans", "Grandma's favourite music", "Grandma's work at university"], 0],
        ['What did Grandma want to be as a teenager?', ['A teacher', 'A photographer', 'A music star'], 2],
        ['What happened when Grandma met Grandpa?', ['They played the guitar together.', 'They had different ideas about music.', 'They fell in love in one minute.'], 1],
        ['Why is the last page empty?', ['Somebody took the photo.', "Grandma doesn't like it.", 'It is for new photos.'], 2],
        ["What does Grandma's plan tell us?", ['She still has her old dream.', "She doesn't want to stop working.", 'She is going to sell the album.'], 0]
        ] },
      l: { t: 'A Wedding Speech', k: 'text',
        b: "Good evening, everyone! I'm Marta, and today is my brother's wedding. When we were children, he took my toys and I hid his shoes. We always knew how to make up. As a teenager he told all our relatives, 'I'm never going to fall in love!' Then he met Julia. Now she is his wife, and I am the happiest sister in the world. Julia, here's my advice. He is only angry when he is hungry, so always have a sandwich in your bag!",
        q: [
        ['Who is speaking?', ['The sister of the wife', 'The mother of the wife', 'The sister of the husband'], 2],
        ['What did Marta do when she was a child?', ["She hid her brother's shoes.", "She broke her brother's toys.", "She ate her brother's food."], 0],
        ['What did her brother say as a teenager?', ["That he didn't like jokes", "That he didn't want to fall in love", 'That he wanted to have a sister'], 1],
        ["What is Marta's advice for Julia?", ['To laugh at every joke', 'To have some food with her', 'To hide his shoes'], 1]
        ] } },
    // 8 · W restauracji
    { r: { t: 'The Blue Spoon',
        b: "Last Saturday we went to The Blue Spoon for Mum's birthday. We forgot to book a table, so we waited for half an hour. The menu was longer than my history book! I chose tomato soup for a starter and dumplings for the main course. Dad had grilled turkey, and my brother wanted pancakes. But the waitress brought him a plate of raw fish! 'That looks disgusting,' he said. She was very sorry. Five minutes later he got the biggest pancake in the restaurant, and it was free. The food was fresh and tasty, and the bill was smaller than we thought. We left a good tip. We're going to go back next month, but this time we'll phone first!",
        q: [
        ['Why did the family wait for half an hour?', ["They didn't book a table.", 'The cook was very slow.', 'They came too early.'], 0],
        ["What was the waitress's mistake?", ['She brought the wrong dish.', 'She forgot the drinks.', 'She brought the wrong bill.'], 0],
        ['How did she say sorry?', ['With a birthday cake', 'With a free starter', 'With a free pancake'], 2],
        ['What does the writer say about the bill?', ['It was too high.', 'It was a nice surprise.', 'It was wrong.'], 1],
        ['What does the writer think about The Blue Spoon?', ['It is terrible and too expensive.', 'It is nice, but the food is old.', 'It is good, but you need to book.'], 2]
        ] },
      l: { t: 'The New Waitress', k: 'dialog',
        b: "Lucy: Good evening. Are you ready to order?\nTom: Almost. I can't eat dairy products. What is the best dish for me?\nLucy: The grilled fish. It's lighter than the pork, and you can choose a side dish.\nTom: Great. I'll have the fish with a salad.\nLucy: Would you like a starter?\nTom: No, thank you. Is this your first day here?\nLucy: Yes, it is! How do you know?\nTom: You're holding the menu upside down.\nLucy: Oh, I'm so sorry!\nTom: Don't worry. You're the nicest waitress in town!",
        q: [
        ["What can't the man eat?", ['Fish', 'Vegetables', 'Dairy products'], 2],
        ['What does the man choose?', ['Pork and salad', 'Fish and salad', 'Fish and soup'], 1],
        ['How does he know that it is her first day?', ["She doesn't know the names of the dishes.", 'She is holding the menu the wrong way.', 'She brings him the wrong food.'], 1],
        ['What is the man like?', ['Kind and polite', 'Rude and loud', 'Sad and tired'], 0]
        ] } }
  ],

  // ══════════ Klasa 7 ══════════
  klasa7: [
    // 1 · Dom — architektura
    { r: { t: 'Behind the Cellar Wall',
        b: "My parents have just bought an old cottage in the suburbs. It hasn't got any heating yet, and the staircase makes terrible noises, but I've never lived anywhere so exciting. Last week I was looking for a torch in the cellar when I noticed something strange. One part of the brick wall sounded empty. 'We mustn't touch it before we ask an architect,' said Dad. The architect came the next day, looked at the old plans and smiled. 'There must be a room behind this wall,' she said. She took out a few bricks. Behind them we found a tiny room with a wooden table and thirty jars of plum jam from 1962! We haven't tasted it, because nobody should eat jam that is older than their parents. But one jar now stands on the kitchen windowsill, and Mum has decided to build a small library in our secret room.",
        q: [
        ['What do we learn about the cottage?', ['It needs some work.', 'It is new and modern.', 'It is in the city centre.'], 0],
        ['How did the writer find the secret place?', ['It was on the plans of the house.', 'The architect told the family about it.', 'One part of the wall sounded different.'], 2],
        ['Why did Dad want to wait?', ['He wanted to ask an expert first.', 'He was scared of the dark cellar.', "He didn't have time that day."], 0],
        ["Why hasn't the family eaten the jam?", ['It belongs to the architect.', 'It is too old to be safe.', "They don't like plums."], 1],
        ['Which title also fits the story?', ['A Dangerous House', 'A Sweet Secret', 'An Expensive Repair'], 1]
        ] },
      l: { t: 'Who Is at the Door?', k: 'dialog',
        b: "Emma: Jack, have you heard the doorbell? It has rung three times tonight.\nJack: Yes, Emma, but there's nobody there. I've checked the driveway and the terrace.\nEmma: It might be the children from the terraced house across the road.\nJack: It can't be them. They've gone on holiday.\nEmma: Listen, there it is again! Let's look through the hallway window.\nJack: I don't believe it! It's Mrs Lipska's cat. It's sitting on the fence and pressing the button with its paw!\nEmma: It must be cold.\nJack: Or it has smelled our fish. Open the door before it learns to use a key!",
        q: [
        ["Why can't it be the children from across the road?", ['They are already asleep.', 'They are afraid of the cat.', 'They are away on holiday.'], 2],
        ['Who is ringing the doorbell?', ["A neighbour's cat", 'A neighbour', 'A little boy'], 0],
        ['What has Jack already checked?', ['The fence and the garage', 'The hallway and the kitchen', 'The driveway and the terrace'], 2],
        ['What does Jack think the visitor wants?', ['A key', 'Some food', 'A warm bed'], 1]
        ] } },
    // 2 · Szkoła — organizacja i wydarzenia
    { r: { t: 'The Mistakes Club',
        b: "When the student council asked for ideas for a new after-school club, Hania suggested a mistakes club. Everybody laughed. 'Why should we meet to talk about mistakes?' they asked. The club has now existed for one term, and it has become the most popular one in the school. The rules are simple. Attendance isn't compulsory, and you mustn't laugh at anyone. Every week somebody brings a test, an essay or an experiment that went wrong, and the group tries to understand why. 'I've always been afraid of physics,' says Oskar. 'Here I've learned that a mistake is just information.' Teachers have noticed that students revise together and hand in better work. Next month Hania has to give a presentation about the club at another school. Is she nervous? 'A little,' she says. 'But if I make a mistake, I'll have something to talk about!'",
        q: [
        ["How did people react to Hania's idea at first?", ['They thought it was dangerous.', 'They thought it was too expensive.', 'They thought it was silly.'], 2],
        ['What do the members do at the meetings?', ['They find out why things went wrong.', 'They prepare presentations for teachers.', 'They write tests for younger students.'], 0],
        ['How has the club helped Oskar?', ['He has become a physics teacher.', "He isn't so afraid of mistakes now.", 'He has stopped going to physics.'], 1],
        ['What does Hania mean at the end?', ["She is sure that she won't make mistakes.", 'Even a mistake will be useful for her.', "She doesn't want to give the presentation."], 1],
        ['What is the main idea of the article?', ['Good students never make mistakes.', 'After-school clubs should be compulsory.', 'We can learn a lot from our mistakes.'], 2]
        ] },
      l: { t: 'Great News from School', k: 'text',
        b: "Hi Mum, it's me! I've got great news. They've chosen me for the school exchange in Spain! We'll be there for two weeks in May. I'll go to lessons with my partner, Lucía, and we'll do a chemistry project together. It will be good for my foreign language skills, too. But I have to hand in an essay about our town by Friday. I must also cook a Polish dish for Lucía's family, and I can only make toast! Could you teach me how to make dumplings tonight? You should buy a lot of flour. And maybe some pizza, in case it goes wrong!",
        q: [
        ['What is the good news?', ['The speaker has passed an exam.', 'Lucía is coming to Poland.', 'The speaker is going to Spain.'], 2],
        ['What must the speaker do by Friday?', ['Write an essay', 'Finish a chemistry project', 'Buy a plane ticket'], 0],
        ['What does the speaker want Mum to do?', ['Help with the essay', 'Give a cooking lesson', "Phone Lucía's family"], 1],
        ['Why does the speaker talk about pizza?', ['The dumplings might not be good.', "Lucía's family loves pizza.", "Mum doesn't like dumplings."], 0]
        ] } },
    // 3 · Film, muzyka i sztuka
    { r: { t: 'A Horror Film without a Monster',
        b: "Have you ever seen a horror film without a monster? Our school film club has just made one, and I recommend it to everyone. The main character, Lena, plays the violin in an empty theatre. One night she hears somebody playing the drums behind the stage. She looks everywhere, but she can't find anyone. The plot is simple, but the director, sixteen-year-old Iga, knows how to scare the audience with light and silence. There are no expensive special effects. The ending is a big surprise, so I mustn't tell you about it. I can only say that the whole room laughed! The film isn't perfect. The lyrics of the last song are hard to hear, so they should add subtitles. But I've already watched it three times, and each time I've noticed something new. It comes out on the school website on Friday. Don't watch it alone!",
        q: [
        ['What is unusual about this horror film?', ['There is no monster in it.', 'There is no music in it.', 'There is no main character.'], 0],
        ['How does Iga scare the audience?', ['With special effects', 'With loud songs', 'With light and silence'], 2],
        ["Why doesn't the writer describe the ending?", ["The writer hasn't seen it.", 'It would spoil the surprise.', "The writer didn't understand it."], 1],
        ['What could be better in the film?', ['The work of the director', 'The first scene', 'The song at the end'], 2],
        ["What is the writer's opinion of the film?", ['It is boring and too long.', 'It is very good, but not perfect.', 'It is too scary for students.'], 1]
        ] },
      l: { t: 'The Wet Umbrella', k: 'dialog',
        b: "Adam: So, Anna, what do you think of the exhibition?\nAnna: I love the paintings, Adam, especially the portraits. But I don't understand this sculpture. It's just a chair with a wet umbrella on it.\nAdam: It's modern art! The chair might be our home, and the umbrella must be our sad memories.\nAnna: Wow, you know so much about art! I should write that in my review.\nAdam: Wait. Why is that man taking the umbrella?\nAnna: He's opening it. He's going outside. Adam, it's his umbrella!\nAdam: Oh. Well, the chair is still very interesting.",
        q: [
        ['What does Anna like best?', ['The portraits', 'The chair', 'The umbrella'], 0],
        ['What does Adam say about the umbrella?', ['It shows bad weather.', 'It shows sad memories.', 'It shows a happy home.'], 1],
        ['What is the truth about the umbrella?', ['It belongs to a visitor.', 'It is a famous sculpture.', 'It belongs to Adam.'], 0],
        ['How does Adam probably feel at the end?', ['Very proud', 'Really frightened', 'A bit embarrassed'], 2]
        ] } },
    // 4 · Pogoda i klęski żywiołowe
    { r: { t: 'The Dog Who Knew',
        b: "Nobody in the village believed Bary, a ten-year-old dog. On Tuesday the weather forecast promised a warm, quiet evening. But at four o'clock Bary started to bark at the sky. He ran to the campsite by the river and pulled people by their jackets. 'We thought he must be hungry,' says Ewa, who was camping there. Then the temperature fell, and the tourists heard thunder. 'He's trying to warn us!' shouted a boy. Everyone ran to the old school and found shelter there. Twenty minutes later hail as big as eggs destroyed the tents, and a flood covered the whole campsite. But there were no victims. Scientists say that some animals can hear a storm long before we can. Of course, they can't predict every natural disaster. But the people in the village have already decided one thing: when Bary barks, you should listen.",
        q: [
        ['What is the main idea of the story?', ['It is sometimes worth listening to animals.', 'You should never believe a weather forecast.', 'It is always dangerous to go camping.'], 0],
        ['What did the tourists think at first?', ['The dog was afraid of them.', 'The dog wanted to play.', 'The dog wanted some food.'], 2],
        ['Why were there no victims?', ['The storm was not very strong.', 'The tents were very safe.', 'People left the campsite in time.'], 2],
        ["How do scientists explain Bary's behaviour?", ['Animals can predict every disaster.', 'Animals can hear a storm before us.', 'Animals are afraid of the dark sky.'], 1],
        ['What has changed in the village?', ['People trust the dog now.', "People don't camp there now.", "People don't like the forecast."], 0]
        ] },
      l: { t: 'A Weather Warning', k: 'text',
        b: "Good evening. Here is an important message about the weather. A heatwave has reached the south of the country, and tomorrow the temperature may go up to thirty-six degrees. It will also be very humid. We've had almost no rain since June, and the drought has made the forests very dry. You mustn't light a fire near the trees, because a wildfire can start in seconds. Drink a lot of water, and please check on your older neighbours. On Sunday there might be thunder and lightning, and the air will finally be cooler. Until then, stay safe, and don't leave your chocolate in the car!",
        q: [
        ['What is the message mainly about?', ['A terrible winter storm', 'A holiday in the forest', 'Dangerous hot weather'], 2],
        ['Why are the forests in danger?', ['They are very old.', 'They are very dry.', 'They are full of people.'], 1],
        ['Who might need help?', ['Forest workers', 'Older neighbours', 'Car drivers'], 1],
        ['When will it probably be cooler?', ['On Sunday', 'Tomorrow', 'In June'], 0]
        ] } },
    // 5 · Praca i kariera
    { r: { t: 'My First Job Interview',
        b: "I've always wanted to earn my own money, so last month I decided to apply for a job at an animal shelter. It was only a part-time job, but I was terrified. My CV was half a page long! 'I haven't got any experience,' I told my aunt, who is a paramedic. 'Yes, you have!' she said. 'You've looked after three younger brothers. That's the most challenging job in the world!' At the job interview the manager asked me only one question: 'What do you do when everyone is shouting?' I told her about breakfast at my house, and she laughed. I've worked there for four weeks now. The salary is small and I have to clean cages, but my colleagues are great and the work is satisfying. Yesterday an old dog that was afraid of everyone fell asleep on my shoes. I've never moved so slowly in my life!",
        q: [
        ['Why was the writer worried about the CV?', ['It was very short.', 'It was full of mistakes.', 'It was too long.'], 0],
        ['What did the aunt want to say?', ['It is better to work as a paramedic.', 'Working with animals is too difficult.', 'Looking after brothers is real experience.'], 2],
        ['Why did the manager laugh?', ["The writer didn't know the answer.", 'The writer was shouting at her.', 'The story about breakfast was funny.'], 2],
        ['What does the writer think about the job?', ['It is worth doing, even for little money.', 'It is well-paid, but really boring.', 'It is too hard for one person.'], 0],
        ['Why did the writer move so slowly yesterday?', ['The writer was tired after a long day.', 'The dog was sleeping, and it felt safe.', 'The dog was dangerous and very angry.'], 1]
        ] },
      l: { t: 'The Wrong Floor', k: 'dialog',
        b: "Kate: Good morning! You must be Tom. Have you got any experience?\nTom: Yes, I've cut a lot of hair, and people are usually happy.\nKate: Hair? But this is a job interview for a programmer!\nTom: A programmer? I want to apply for a job as a hairdresser!\nKate: The hair salon is on the third floor. This is the fourth.\nTom: Oh no, I'm so sorry! Now I'm late.\nKate: Don't worry. I'll phone my colleague downstairs. But tell me, have you got any computer skills?\nTom: I can switch one on.\nKate: Then it really must be the third floor. Good luck! And Tom, could you cut my hair on Friday?",
        q: [
        ['What job does Tom want?', ['A hairdresser', 'A programmer', 'A manager'], 0],
        ['What mistake has Tom made?', ['He has come on the wrong day.', 'He has forgotten his CV.', 'He has gone to the wrong floor.'], 2],
        ['How does the woman help Tom?', ['She gives him a job.', 'She phones another person.', 'She teaches him about computers.'], 1],
        ['What does the woman think of Tom at the end?', ['He should be a programmer.', 'He might be a good hairdresser.', "He mustn't work with people."], 1]
        ] } },
    // 6 · Sport i rywalizacja
    { r: { t: 'The Honest Captain',
        b: "Our handball team has never won a championship, but last Sunday something better happened. It was the last match of a school tournament, and the score was a draw. One minute before the end, the referee stopped the game. He thought there was a foul and gave the ball to our opponents. Then their captain, Maja, walked up to him. 'It wasn't a foul,' she said. 'I fell because I stepped on my own shoelace.' The whole court went quiet. The referee changed his mind, and we scored. It was our first victory! We didn't want to celebrate without Maja. We invited her to stand with us, and the supporters of both teams clapped for five minutes. You can train every day and even break a record, but honesty is harder. Since that Sunday our teams have practised together every week. And Maja has bought new shoes, without laces!",
        q: [
        ['What was the score one minute before the end?', ["Maja's team was winning.", 'It was equal.', "The writer's team was winning."], 1],
        ['Why did Maja fall?', ['Because of another player', 'Because the court was wet', 'Because of her own shoelace'], 2],
        ['What happened because Maja told the truth?', ['Her team lost the match.', 'Her team won the match.', 'She had to leave the court.'], 0],
        ['Why did all the supporters clap?', ['They wanted the match to finish.', 'They were angry with the referee.', "They admired Maja's honesty."], 2],
        ['What is the message of the story?', ['Being fair is more important than winning.', 'You should always listen to the referee.', 'Good shoes help you to win a match.'], 0]
        ] },
      l: { t: 'A Sport for Everyone', k: 'text',
        b: "Hello, and welcome to Sport for Everyone! My guest can't be here today because of an injury. He fell off his sofa! So I'll tell you my story. I've never been a great athlete. I tried fencing, but I was too slow. I tried rowing and fell into the lake twice. Last year I decided to take up archery. You don't have to be fast or tall. You just have to be calm. I haven't won a tournament yet, but I sleep better now. If you want to keep fit but you hate running, visit your sports club. There must be a sport for you!",
        q: [
        ["Why isn't the guest there?", ['He has a match today.', 'He has had an accident at home.', 'He has fallen into a lake.'], 1],
        ['Why did the speaker stop fencing?', ["The speaker wasn't tall enough.", "The speaker wasn't quick enough.", 'The speaker had an injury.'], 1],
        ['What do you need for archery?', ['You need to be strong.', 'You need to be fast.', 'You need to be calm.'], 2],
        ["What is the speaker's advice?", ['Look for a sport that suits you.', 'Start with running every day.', 'Take part in many tournaments.'], 0]
        ] } },
    // 7 · Podróżowanie
    { r: { t: 'Happy Birthday, Gate Twelve!',
        b: "I've travelled a lot, but I've never had a birthday like this one. We set off at five in the morning. There was a traffic jam on the motorway, and we had to run to check in on time. Then we saw the screen: our flight to Rome was delayed by six hours. I sat on my hand luggage and felt sorry for myself. A woman next to me asked what was wrong, so I told her. She whispered something to a man in uniform. Twenty minutes later the crew of our plane came to gate twelve with a muffin and a small paper candle. They started to sing 'Happy Birthday', and soon the whole departure hall was singing in ten languages! We landed at midnight, so I saw nothing of Rome that day. But I've kept my boarding pass, and it is still on the wall above my bed.",
        q: [
        ['Which title also fits the story?', ['A Wonderful Day in Rome', 'The Lost Suitcase', 'A Party at the Airport'], 2],
        ['Why was the writer sad?', ['They had to wait for many hours.', 'They lost all their tickets.', 'Somebody forgot the birthday cake.'], 0],
        ['How did the crew learn about the birthday?', ["The writer's parents told them.", 'They read it on the boarding pass.', 'A stranger told a man in uniform.'], 2],
        ['What was special about the singing?', ['It lasted for more than six hours.', 'People from many countries joined in.', 'A famous Italian singer was there.'], 1],
        ['Why has the writer kept the boarding pass?', ['It brings back a happy memory.', 'The writer wants to use it again.', 'The writer wants to complain about the flight.'], 0]
        ] },
      l: { t: 'Are We There Yet?', k: 'dialog',
        b: "Lucy: Ben, we've passed that petrol station three times!\nBen: We can't get lost, Lucy. My phone knows the way.\nLucy: Then why are we on the same roundabout again?\nBen: It says, 'Take the second exit.'\nLucy: Show me. What have you typed as our destination?\nBen: 'Hotel Panorama'. Our accommodation is near the motorway.\nLucy: But there are two hotels with that name, and you've chosen the one in Austria!\nBen: Oh. So that's why it says we'll arrive tomorrow morning.\nLucy: Turn around, please. From now on, I'll read the map.\nBen: Are you sure? Austria might be lovely!",
        q: [
        ['How does Lucy know that something is wrong?', ["She can't find the petrol station.", 'She sees the same place again and again.', 'She reads about it on her own phone.'], 1],
        ['What mistake has Ben made?', ['He has chosen the wrong hotel.', 'He has forgotten to buy petrol.', 'He has left the map at home.'], 0],
        ['Where is the hotel they have booked?', ['In the mountains', 'Next to the petrol station', 'Near the motorway'], 2],
        ['What will Lucy do now?', ['Drive the car', 'Show Ben the way', 'Phone the hotel'], 1]
        ] } },
    // 8 · Moda i zakupy
    { r: { t: 'A Jacket with a Story',
        b: "I can't afford expensive clothes, so I've always bought second-hand things. Last autumn I found a checked wool jacket in a small shop. It was a bit old-fashioned, but a real bargain. In the changing room I put my hand in the pocket and found a note: 'I wore this jacket on my first day at work. I hope it brings you luck, too. Klara.' I've worn it to every important exam since then. My friend thinks I should buy something more fashionable, but I've never wanted to exchange it. This spring the jacket became too tight. I washed it, repaired a button and took it back to the shop. Of course, Klara's note is still in the pocket. Under her words I've written: 'It works! I've passed all my exams. Now it's your turn.' So if you ever try on an old jacket, you must check the pockets!",
        q: [
        ['Why does the writer buy second-hand clothes?', ['They cost less money.', 'They are more fashionable.', 'They always have big pockets.'], 0],
        ['What did Klara write in her note?', ['She hoped the jacket would bring luck.', 'She wanted to have her jacket back.', 'She was sorry about the old button.'], 0],
        ['Why did the writer take the jacket back to the shop?', ['It was out of fashion.', "It didn't bring luck.", 'It was too small.'], 2],
        ['Why did the writer add some words to the note?', ['To thank the shop assistant', 'To encourage the next owner', 'To ask Klara for some help'], 1],
        ['What is the main idea of the story?', ['You need special clothes to pass an exam.', 'A small kind act can go from person to person.', 'It is a waste of money to buy new clothes.'], 1]
        ] },
      l: { t: 'A Jumper for a Dog', k: 'dialog',
        b: "Adam: Good morning. I'd like a refund for this jumper.\nKate: Of course, sir. What's wrong with it?\nAdam: The label says it's wool, but it can't be. I've washed it once, and now it only fits my dog!\nKate: Was the water hot?\nAdam: Yes, very hot.\nKate: You must wash wool in cold water. I'm sorry, but we can't give you your money back.\nAdam: I see. I really hate to waste money.\nKate: Well, there's a special offer on cotton jumpers today. They're much easier to wash.\nAdam: Perfect, I'll take one. And have you got a hat for a dog?",
        q: [
        ['What happened to the jumper?', ['It changed colour.', 'It became too small.', 'It lost its buttons.'], 1],
        ["Why can't the man get his money back?", ['He washed the jumper in the wrong way.', 'He lost the receipt for the jumper.', 'He bought the jumper in another shop.'], 0],
        ['What does the shop assistant suggest?', ['Washing the jumper again', 'Giving the jumper to charity', 'Buying a cotton jumper'], 2],
        ['What will probably happen to the old jumper?', ['The shop will sell it.', 'The man will wear it.', 'The dog will wear it.'], 2]
        ] } }
  ],

  // ══════════ Klasa 8 ══════════
  klasa8: [
    // 1 · Dom — nieruchomości
    { r: { t: 'Music and Soup Included',
        b: "When my sister Magda started university, she couldn't find anywhere to live. Most flats in the city were too expensive for a student. Then she saw a strange advert: 'Furnished room. The monthly rent is low, but the tenant must like music and soup.' The landlord, eighty-year-old Mr Wilk, explained his rules. He didn't want a deposit, and all the household bills were included. In return, Magda would have dinner with him twice a week and listen to him play the piano. 'If I moved in with my son, I would have to leave this neighbourhood,' he said, 'and all my friends are here.' Magda signed the tenancy agreement on the same day. That was two years ago. Since then the kitchen has been renovated and the piano has been repaired. Magda has a job now, and she could afford a studio flat. But she isn't planning to move out. 'Where else,' she asks, 'would I get a concert with my tomato soup?'",
        q: [
        ['Why was it hard for Magda to find a place to live?', ['There were no flats near the university.', 'Nobody wanted to live with a student.', 'The prices were too high for her.'], 2],
        ['What did Mr Wilk really want from a tenant?', ['A large deposit', 'Some company', 'Help with the cooking'], 1],
        ["Why didn't Mr Wilk want to live with his son?", ["His son didn't like the piano.", 'He would be far from his friends.', "His son's flat was too small."], 1],
        ["What can we understand from Magda's last words?", ['She enjoys living with Mr Wilk.', "She can't find another flat.", 'She would like to learn to cook.'], 0],
        ['What is the text mainly about?', ["A student who can't pay her bills", 'A problem between a landlord and a tenant', 'An agreement that is good for two people'], 2]
        ] },
      l: { t: 'A Very Quiet Tenant', k: 'dialog',
        b: "Emma: Good morning, you're speaking to the estate agent. How can I help?\nJack: Hello. I'm calling about the studio flat near the park. Is it still available?\nEmma: Yes, it is. The rent is four hundred pounds a month, but electricity isn't included.\nJack: Is there central heating?\nEmma: There is, and it was checked last week. The street is quite lively, though. There's a café downstairs.\nJack: That's fine, I love coffee. When could I see the flat?\nEmma: Another person is coming at five. If you came at four, you would be first.\nJack: Great, I'll be there at four. One last question. Are pets allowed?\nEmma: What kind of pet is it?\nJack: A goldfish. He never makes any noise.\nEmma: Then I'm sure the landlord won't mind!",
        q: [
        ['What must the tenant pay for separately?', ['Electricity', 'Central heating', 'Breakfast in the café'], 0],
        ['What might be a problem for some people?', ['The distance from the park', 'The old heating', 'The noise from the street'], 2],
        ['Why does the man want to come at four?', ['He has to work at five.', 'He wants to be the first visitor.', 'The café closes at five.'], 1],
        ['Why will the landlord probably agree to the pet?', ['It is quiet and small.', 'It is a guard dog.', 'It will live in the café.'], 0]
        ] } },
    // 2 · Szkoła — edukacja i egzaminy
    { r: { t: 'A Letter to Year Eight',
        b: "Dear Year Eight,\nThree years ago I was sitting where you are now, and I couldn't choose a secondary school. My parents dreamed of a famous one in the city. Everybody gave me advice, but nobody asked me what I really enjoyed. The answer was: repairing old radios. Then our school was visited by students from a technical school. They showed us a small lamp that was powered by lemons, and I completely forgot about lunch! That evening I finished my application, two hours before the deadline. Was it easy? No. I needed private lessons in maths before I started to make progress. But now I build robots with my friends, and next year I'm going to take the matura exam. If I pass it, I might go to university. Or perhaps I'll take a gap year first. If I could give you only one piece of advice, it would be this: don't look for the best school. Look for the best school for you.\nGood luck!\nKacper",
        q: [
        ["What was Kacper's problem three years ago?", ["People didn't ask about his interests.", "He didn't get any advice from people.", "He wasn't interested in anything."], 0],
        ['Why did Kacper forget about lunch?', ['He had to finish his application.', "The students' show was so interesting.", 'He was repairing an old radio.'], 1],
        ['What was difficult for Kacper at his new school?', ['Learning maths', 'Making friends', 'Building robots'], 0],
        ["What do we learn about Kacper's future?", ["He is sure that he won't study any more.", 'He wants to change his school.', "He hasn't decided everything yet."], 2],
        ['What is the main message of the letter?', ['Choose the most famous school.', 'Choose a school that suits you.', 'Choose what your parents like.'], 1]
        ] },
      l: { t: 'Study Smarter', k: 'text',
        b: "Hi, and welcome to Study Smarter! Today's question comes from Nina, who has an oral exam on Monday. 'I read my notes for five hours,' she writes, 'but I can't memorise anything!' Nina, five hours is your problem. Nobody can concentrate for so long. Study for twenty-five minutes, and then take a short break. Walk, stretch or talk to your cat. In fact, if you explain a topic to your cat in simple words, you'll soon find out what you don't understand. My own cat helped me to get my degree. He slept during every lecture, but he never complained! And if your phone is next to you, put it in another room. You won't improve in one night, but small steps really work. Good luck!",
        q: [
        ["What is wrong with Nina's way of studying?", ["She doesn't study long enough.", "She doesn't have any notes.", "She doesn't take enough breaks."], 2],
        ['Why is it useful to explain a topic to a cat?', ['You can relax with an animal.', "The cat won't fall asleep.", "You notice what you don't know."], 2],
        ['What does the speaker say about phones?', ['Use them during every break.', 'Keep them in another room.', 'Use them to learn new words.'], 1],
        ['What does the speaker want to do?', ['Help Nina and make her smile', 'Show Nina that she is lazy', 'Advertise a new language course'], 0]
        ] } },
    // 3 · Relacje i charakter
    { r: { t: "The Message I Didn't Send",
        b: "Zosia is the most loyal person I know, and we have a lot in common. But last month I nearly lost her. It started with some gossip in the corridor. 'Everyone knows about your poems,' a girl told me. My face went red. I had only told Zosia about them! I felt terrible, and I typed three angry sentences to her. Then I stopped. If I sent them, I would never be able to take them back. I went to her house instead. Zosia was surprised. 'I can keep a secret,' she said. 'But look at this.' She opened the school website, and there was my poem, with my name under it! I had handed it in with my homework by mistake, and it had been published by our teacher, who loved it. I had to apologise to Zosia, because I hadn't trusted her. 'I'll forgive you,' she said, 'if you read me the next poem first.' Good friends can fall out with each other. But they ask before they judge.",
        q: [
        ['Why was the writer angry with Zosia?', ['Zosia said that the poems were bad.', "Zosia didn't answer the writer's messages.", 'The writer thought Zosia had told a secret.'], 2],
        ["Why didn't the writer send the message?", ['The phone stopped working.', 'Zosia wrote a message first.', 'It would be impossible to undo it.'], 2],
        ['Who put the poem on the website?', ['Zosia', 'The teacher', 'The girl from the corridor'], 1],
        ['How does Zosia feel about the poems?', ['She is interested in them.', 'She thinks they are funny.', 'She is jealous of them.'], 0],
        ['What lesson has the writer learned?', ['Never tell your friends about your hobbies.', 'Talk to your friend before you judge.', 'Always check your homework twice.'], 1]
        ] },
      l: { t: 'A Difficult Friend', k: 'dialog',
        b: "Lucy: You look worried, Tom. What's happened?\nTom: It's Igor. He wants me to miss school tomorrow and go to the lake with the others.\nLucy: And what did you say?\nTom: Nothing. If I said no, they would laugh at me.\nLucy: That's just peer pressure. If they respect you, they'll accept your answer.\nTom: I know, but I get on well with Igor.\nLucy: He's sociable and funny, but he isn't very reliable. Remember the concert?\nTom: Yes. I waited for him for two hours, and he didn't even apologise.\nLucy: So why don't you suggest Saturday instead? You can be a loyal friend and still say no.\nTom: That's a great idea, Lucy. I'll text him now. Would you come with us?\nLucy: Only if you make your famous sandwiches!",
        q: [
        ['What does Igor want Tom to do?', ['To go to a concert', 'To make some sandwiches', 'To miss a day at school'], 2],
        ["Why didn't Tom give Igor an answer?", ['He was afraid that people would laugh.', 'He wanted to ask his parents first.', "He really liked Igor's idea."], 0],
        ['What happened on the day of the concert?', ["Igor didn't come on time.", 'Igor lost the tickets.', 'Tom forgot about it.'], 0],
        ['What will Tom probably write to Igor?', ["That he doesn't like him any more", 'That they can go at the weekend', 'That he will meet him tomorrow'], 1]
        ] } },
    // 4 · Zdrowie
    { r: { t: 'The Teddy Bear Hospital',
        b: "Once a year a very unusual hospital is opened at our university. The patients are teddy bears, and the doctors are medical students. Young children bring their toys and describe the symptoms. Last spring I was invited to help. My first patient was a bear called Puszek. 'He ate a whole jar of honey,' said his owner, a serious boy called Leon. 'Then it might be food poisoning,' said the doctor. She listened to the bear's heart and lungs and wrote a prescription: two hugs a day. The next patient, a rabbit, needed an operation, because its ear was falling off. It was sewn back in five minutes. But the hospital isn't just a game. Many small children are afraid of doctors. If they see how the treatment works, they won't be so scared before their next vaccination. Leon shook the doctor's hand. 'If Puszek gets ill again, we'll come back,' he said. 'But first I'm going to hide the honey.'",
        q: [
        ['Who are the doctors in this hospital?', ['Small children', 'Nursery teachers', 'University students'], 2],
        ['What did the doctor recommend for Puszek?', ['Strong medicine', 'More hugs', 'A small operation'], 1],
        ["What was the rabbit's problem?", ['It had food poisoning.', 'It was afraid of doctors.', 'One of its ears was loose.'], 2],
        ['Why is the hospital opened every year?', ['To repair old toys for poor families', 'To help children to be less afraid of doctors', 'To teach children how to become doctors'], 1],
        ["What do Leon's last words show?", ['He takes the game very seriously.', 'He is angry with the doctor.', "He doesn't like honey any more."], 0]
        ] },
      l: { t: 'The Best Free Medicine', k: 'text',
        b: "Good morning, everyone. I'm a doctor, and today I'm going to talk about something that is free, healthy and often forgotten: sleep. Many teenagers come to me with headaches, and they ask for painkillers. But often the real problem is a phone under the pillow. If you don't get enough sleep, your brain can't remember new information. Your muscles and your mental health need rest, too. Phones aren't always harmful, but at night they should be left in the kitchen. Try it for one week. Go to bed at the same time every evening and eat a balanced diet. If nothing changes, come and see me. And if you fall asleep during my talk, I won't be angry. It will mean you're already following my advice!",
        q: [
        ['What is the talk mainly about?', ['How painkillers work', 'Why sleep is important', 'Why phones are expensive'], 1],
        ['What is often the real reason for the headaches?', ['Using a phone at night', 'Eating too much sugar', 'Doing too much sport'], 0],
        ['Where should phones be at night?', ['Under the pillow', 'Next to the bed', 'In the kitchen'], 2],
        ['What would the doctor do if a student fell asleep?', ['Make a joke about it', 'Wake the student up', 'Stop the talk'], 0]
        ] } },
    // 5 · Nauka i technika
    { r: { t: 'An Owl above the Clouds',
        b: "Last June four students from a small town launched a balloon with a camera, a thermometer and a toy owl. They wanted to measure the temperature high above the Earth and to prove that good research doesn't need an expensive laboratory. The box was made of foam, and a cheap old phone was used to send its position. For two hours everything went well. The balloon climbed to thirty kilometres, much higher than a passenger plane. Then the software crashed. 'If we don't find the box, we'll lose everything,' said Nina, the leader of the team. They looked for three days, but they found nothing. Two months later a farmer called. The box was in his field, and a cow was standing next to it like a guard! The camera wasn't broken. The photos showed a black sky, the blue line of the Earth and a very calm owl. The students are already developing a new version. What would they change? 'We would write our phone number in bigger letters,' says Nina.",
        q: [
        ['What did the students want to show?', ['Good science can be cheap.', 'Animals can live in space.', 'Balloons are faster than planes.'], 0],
        ["Why couldn't the students find the box?", ['It fell into a deep lake.', 'Somebody took it home.', 'It stopped sending its position.'], 2],
        ["Why was the farmer's call so important?", ['The results of the experiment were saved.', 'The students got a new phone from him.', 'The farmer wanted to buy the camera.'], 0],
        ["What does Nina's last answer suggest?", ["The farmer didn't want to call the students.", "The students didn't write any number.", "The farmer couldn't read the number easily."], 2],
        ['Which title also fits the text?', ['A Balloon Trip for Tourists', 'Lost and Found: A Science Adventure', 'The End of a Bad Idea'], 1]
        ] },
      l: { t: 'The Smart Fridge', k: 'dialog',
        b: "Kate: Ben, why are you talking to the fridge?\nBen: Because it has got artificial intelligence, Kate! It was connected to the internet yesterday.\nKate: Great. And what can it do?\nBen: It observes what we eat, and then it orders food. Look, it has just ordered forty litres of milk!\nKate: Forty? I think it's out of order.\nBen: It only needs an update.\nKate: Why don't you switch it off?\nBen: If I switched it off, the ice cream would melt.\nKate: Hmm. And does it collect our personal data?\nBen: Probably. It knows that somebody eats chocolate at midnight.\nKate: Switch it off, Ben. Right now! I'll save the ice cream.",
        q: [
        ['What is wrong with the fridge?', ['It has ordered too much milk.', 'It has stopped talking to Ben.', 'It has lost its connection.'], 0],
        ["Why doesn't Ben want to switch the fridge off at first?", ["He doesn't know how to do it.", 'He is worried about the ice cream.', 'He wants to order more food.'], 1],
        ['Who probably eats chocolate at midnight?', ['Ben', 'Kate', 'Nobody'], 1],
        ['How does Kate feel about the fridge at the end?', ['She thinks it is very useful.', 'She thinks it is too small.', 'She thinks it knows too much.'], 2]
        ] } },
    // 6 · Środowisko naturalne
    { r: { t: 'The Repair Café',
        b: "On the first Saturday of every month our school canteen smells of coffee and hot glue. That is when the repair café is open. People bring things that they would normally throw away: lamps, toasters, jeans and even umbrellas. Everything is repaired by volunteers, and nobody has to pay. The idea came from fourteen-year-old Oliwia. 'We talk a lot about climate change,' she says, 'but I wanted to do something with my hands.' Every new product has a carbon footprint, because energy is needed to make it. If we used our things for longer, we would reduce waste and pollution. So far 312 objects have been saved, and only the broken parts are recycled. The oldest 'patient' was a radio from 1958. It belonged to Mr Banaś, and it had been silent for twenty years. When it suddenly started to play, he asked his wife to dance between the tables. 'That wasn't about the environment,' says Oliwia, 'but it was the best moment of my year.'",
        q: [
        ['What happens at the café?', ['Old things are sold to visitors.', 'Broken things are repaired for free.', 'People learn how to make coffee.'], 1],
        ['Why did Oliwia start the café?', ['She wanted to earn some money.', 'She had to do a school project.', 'She wanted to do something practical.'], 2],
        ['According to the text, why should we use things for longer?', ['New things are usually of poor quality.', 'Making new things harms the environment.', 'It is difficult to recycle old lamps.'], 1],
        ['Why was the moment with the radio so special?', ['It brought joy to an old couple.', 'It was worth a lot of money.', 'It was the first object they repaired.'], 0],
        ['What is the main idea of the article?', ['A simple idea can help both nature and people.', 'Old radios are better than modern ones.', 'Schools should sell more coffee.'], 0]
        ] },
      l: { t: 'Welcome to the Forest', k: 'text',
        b: "Good morning, and welcome to our national park! I'm Marek, your guide. First, a few rules. Please stay on the path, because some very rare species of flowers grow next to it. Don't leave any litter. A plastic bottle can stay in the forest for hundreds of years. Fifty years ago this place was almost destroyed by pollution from coal power stations. Since then thousands of trees have been planted, and the wildlife has come back. Last winter a lynx was filmed near this gate! If we are quiet, we might see some deer. If we are loud, we will only see each other. And be careful with your lunch. The foxes are very clever. If you put your sandwich down, you'll never see it again!",
        q: [
        ['Why should visitors stay on the path?', ['To protect rare flowers', 'To avoid dangerous animals', 'To find the gate again'], 0],
        ['What happened to the forest fifty years ago?', ['It was destroyed by a big fire.', 'It was cut down to build a town.', 'It was badly damaged by pollution.'], 2],
        ['What shows that nature is stronger now?', ['More tourists visit the park.', 'A new power station works there.', 'A lynx has been seen there.'], 2],
        ['What might the foxes do?', ['Hide from the visitors', "Steal the visitors' food", 'Attack the deer'], 1]
        ] } },
    // 7 · Społeczeństwo i prawo
    { r: { t: 'The Thief from Lime Street',
        b: "Last week some strange things disappeared from our street: a garden shoe, a red glove and Mrs Rybicka's sausage. Everyone was talking about the thief. Mr Olszak, who was a judge before he retired, organised a meeting. 'The law must be respected, even in Lime Street!' he said. We decided to vote, and twelve-year-old Pola was chosen as our detective. She asked every witness the same question: 'When did it happen?' The answer was always the same, too: at six in the morning. So the next day Pola hid behind a bush with a camera. At six o'clock somebody crossed the road with a slipper in their mouth. It wasn't a burglar. It was a young fox, and she was carrying toys to her babies! Nobody wanted to arrest her. Instead, we started a small campaign, and old balls and gloves were donated by all the neighbours. If you walked down our street at six, you would see four little foxes playing football. And nobody has stolen a sausage since then!",
        q: [
        ['What was strange about the things that disappeared?', ['They were not worth much.', 'They all belonged to one person.', 'They were very expensive.'], 0],
        ['How did Pola find the thief?', ["She found the slipper in a neighbour's garden.", 'She noticed that the time was always the same.', 'She followed a stranger with a camera.'], 1],
        ['Why did the fox take the things?', ['Her babies were cold.', 'She was afraid of people.', 'Her babies wanted to play.'], 2],
        ['How did the neighbours react to the truth?', ['They moved the foxes to a zoo.', 'They helped the fox family.', 'They called the police.'], 1],
        ['What kind of text is this?', ['A serious report about a dangerous crime', 'An advert for a neighbourhood campaign', 'A funny story about a small mystery'], 2]
        ] },
      l: { t: 'Who Will You Vote For?', k: 'dialog',
        b: "Anna: Adam, who will you vote for in the school election?\nAdam: I'm not sure, Anna. Bartek promises free pizza every Friday.\nAnna: And who would pay for it?\nAdam: Good question. What about Iza?\nAnna: She's a volunteer at a homeless shelter. Last year she organised a charity concert, and a lot of money was donated.\nAdam: Really? She has never told us about that!\nAnna: She doesn't talk much, but she gets things done. She also wants equal rights for younger pupils. They aren't allowed to use the music room.\nAdam: That isn't fair. If I were in Year Four, I'd be angry.\nAnna: So, who is your choice?\nAdam: Iza, of course. But if she wins, I'll ask her about the pizza!",
        q: [
        ["What is the problem with Bartek's promise?", ['Nobody at school likes pizza.', 'It would cost too much money.', 'Friday is not a school day.'], 1],
        ['What do we learn about Iza?', ['She does more than she says.', 'She talks about herself a lot.', 'She has never helped anyone.'], 0],
        ['What does Iza want to change?', ['The rules about the music room', 'The food in the school canteen', 'The date of the school election'], 0],
        ["What does Adam's last sentence tell us?", ['He is going to vote for Bartek.', "He doesn't believe in Iza.", 'He would still like some pizza.'], 2]
        ] } },
    // 8 · Media i kultura
    { r: { t: 'The Giant Duck',
        b: "It started with a headline on social media: 'Giant duck attacks school!' Within an hour the story was shared by two thousand people. By lunchtime a famous influencer wanted an interview with our head teacher. Kasia, the editor of the school newspaper, decided to check the facts. Who was the source of the story? The first post was written by somebody called Duckman. There was only one photo, and something looked wrong. The duck was taller than the door, but it had no shadow! Kasia went to the art room, where the photo was taken. She found a rubber duck from the last school performance, a paper model of the school and a very embarrassed younger boy. 'It was just a joke,' he said. 'I didn't think that people would believe it.' Kasia's article was read by the whole town, but she never gave the boy's name. 'If people asked one question before they clicked, there would be much less fake news,' she wrote. 'How do they know?' The duck now stands on her desk.",
        q: [
        ['What made Kasia think that the photo was false?', ['The duck had no shadow.', 'The duck was too small.', 'The photo was very old.'], 0],
        ['How was the photo made?', ['With a toy and a model', 'With a real duck', 'With a computer program'], 0],
        ['How did Kasia treat the boy?', ['She laughed at him.', 'She protected him.', 'She shouted at him.'], 1],
        ['What does Kasia want people to do?', ['Stop using the internet', 'Read only school newspapers', 'Check where a story comes from'], 2],
        ['Why does Kasia probably keep the duck on her desk?', ['It was a present from the influencer.', 'She wants to use it in a performance.', 'It reminds her to check the facts.'], 2]
        ] },
      l: { t: 'Live from the Theatre', k: 'text',
        b: "Good evening, and welcome to this live broadcast from the town theatre! Tonight we'll see the first performance of a play by a young author, seventeen-year-old Julia. It is based on a poem that was found in her grandmother's kitchen. I watched the rehearsal this morning, and it wasn't easy. The main actor has lost his voice, so his part will be played by the theatre's electrician! He has heard the play so many times that he knows every word. 'If I forget something,' he told me, 'I'll just turn off the lights.' After the show there will be an interview with Julia, and our viewers can send her questions. Oh, the lights have just gone off! I hope that is part of the play.",
        q: [
        ['What is the play based on?', ['A poem', 'A true crime', 'A novel'], 0],
        ["Why can't the main actor play tonight?", ['He forgot the words.', 'He is late.', "He can't speak."], 2],
        ['Why was the electrician chosen?', ['He is a famous actor.', 'He knows the whole text.', "He is the author's father."], 1],
        ['Why is the speaker worried at the end?', ['The interview with the author might be cancelled.', 'The electrician might have forgotten his words.', 'The viewers might not like the poem.'], 1]
        ] } }
  ]
};

// 🎵 Rymowanki do Klasy 1–3 (własne, v1.344): window.SF_RHYME[<podręcznik>][<numer rozdziału − 1>] = [tytuł, 'wers po angielsku|wers po polsku', …]
window.SF_RHYME = {
  klasa1: [
    ["My Little House",
      "Open the door and come with me,|Otwórz drzwi i chodź ze mną,",
      "One little room, now two, now three!|Jeden mały pokój, teraz dwa, teraz trzy!",
      "A lamp, a clock, a cosy bed,|Lampa, zegar, przytulne łóżko,",
      "A soft, soft pillow for my head.|Mięciutka poduszka pod moją głowę."],
    ["In My Bag",
      "A pen, a pencil, a ruler too,|Długopis, ołówek i linijka też,",
      "A big red book and a pot of glue.|Duża czerwona książka i słoiczek kleju.",
      "I pack my bag and off I go,|Pakuję torbę i ruszam w drogę,",
      "Hello, school! Hello, hello!|Witaj, szkoło! Witaj, witaj!"],
    ["One, Two, Three",
      "One, two, three, the leaves are green,|Raz, dwa, trzy, liście są zielone,",
      "The greenest leaves you've ever seen.|Zieleńszych liści jeszcze nie było.",
      "Four, five, six, the sky is blue,|Cztery, pięć, sześć, niebo jest niebieskie,",
      "A big red balloon is there for you!|Jest tam duży czerwony balon dla ciebie!"],
    ["My Family",
      "I love my mum, I love my dad,|Kocham mamę, kocham tatę,",
      "They hug me when I'm feeling sad.|Przytulają mnie, kiedy jest mi smutno.",
      "My sister sings, my brother plays,|Siostra śpiewa, brat się bawi,",
      "We're happy even on rainy days.|Jesteśmy szczęśliwi nawet w deszczowe dni."],
    ["The Frog and the Dog",
      "A little green frog sits on a log,|Mała zielona żaba siedzi na kłodzie,",
      "It says hello to a big brown dog.|Mówi „cześć” dużemu brązowemu psu.",
      "The dog says 'Woof!' The frog says 'No!'|Pies mówi „Hau!”, a żaba mówi „Nie!”",
      "And jump, jump, jump, away they go!|I hop, hop, hop, już ich nie ma!"],
    ["Please, Please, Please",
      "An apple, a pear and a slice of cheese,|Jabłko, gruszka i plasterek sera,",
      "Can I have some? Please, please, please!|Czy mogę trochę dostać? Proszę, proszę, proszę!",
      "A glass of milk, a piece of cake,|Szklanka mleka, kawałek ciasta",
      "And ice cream by the big blue lake!|I lody nad dużym niebieskim jeziorem!"],
    ["Let's Play",
      "I've got a ball, I've got a kite,|Mam piłkę, mam latawiec,",
      "I run and jump from morning till night.|Biegam i skaczę od rana do nocy.",
      "I've got a scooter, I've got a train,|Mam hulajnogę, mam pociąg,",
      "Let's play together in the rain!|Pobawmy się razem na deszczu!"],
    ["Touch Your Nose",
      "Touch your nose and touch your knee,|Dotknij nosa i dotknij kolana,",
      "Clap your hands and count to three.|Klaśnij w dłonie i policz do trzech.",
      "Touch your head and touch your toes,|Dotknij głowy i dotknij palców u stóp,",
      "Shake your leg, and off it goes!|Potrząśnij nogą, i już tańczy!"]
  ],
  klasa2: [
    ["The Mouse in the House",
      "In a big old house, so dark and tall,|W dużym starym domu, ciemnym i wysokim,",
      "There lives a mouse who is very small.|Mieszka mysz, która jest bardzo mała.",
      "The night is cold, the wind is loud,|Noc jest zimna, wiatr jest głośny,",
      "But her bed is warm and the mouse is proud.|Ale jej łóżko jest ciepłe i mysz jest dumna."],
    ["My Week",
      "Monday, Tuesday, hear the bell,|Poniedziałek, wtorek, słychać dzwonek,",
      "Wednesday, Thursday, all is well.|Środa, czwartek, wszystko w porządku.",
      "Friday's here, hip hip hooray,|Jest już piątek, hip, hip, hura,",
      "Saturday, Sunday, time to play!|Sobota, niedziela, czas na zabawę!"],
    ["It's Cold Today",
      "Put on your jumper, put on your coat,|Włóż sweter, włóż płaszcz,",
      "A warm, warm scarf around your throat.|Cieplutki szalik na szyję.",
      "Put on your gloves, put on your hat,|Włóż rękawiczki, włóż czapkę",
      "And find some boots for the little cat!|I znajdź jakieś kozaki dla małego kotka!"],
    ["Four Seasons",
      "Spring brings rain and summer brings sun,|Wiosna przynosi deszcz, a lato słońce,",
      "In autumn we jump in the leaves for fun.|Jesienią dla zabawy skaczemy w liście.",
      "Winter brings snow, so white and so deep,|Zima przynosi śnieg, biały i głęboki,",
      "We build a snowman and then we sleep.|Lepimy bałwana, a potem śpimy."],
    ["On the Farm",
      "The cow says 'Moo!', the sheep says 'Baa!',|Krowa mówi „Muu!”, owca mówi „Bee!”,",
      "The goat is singing 'La, la, la!'|Koza śpiewa „La, la, la!”",
      "The pig and the duck dance in the sun,|Świnka i kaczka tańczą w słońcu,",
      "Life on the farm is so much fun!|Życie na wsi to świetna zabawa!"],
    ["I'm Hungry",
      "Soup for lunch and rice for dinner,|Zupa na lunch i ryż na obiad,",
      "Eat your salad, be a winner!|Zjedz sałatkę, a wygrasz!",
      "Bread and honey, a cup of tea,|Chleb z miodem, filiżanka herbaty,",
      "Breakfast is the best for me!|Śniadanie jest dla mnie najlepsze!"],
    ["Poor Little Bear",
      "Poor little bear has got a cough,|Biedny mały miś ma kaszel,",
      "He takes his hat and jumper off.|Zdejmuje czapkę i sweter.",
      "He rests in bed, he sleeps all day,|Odpoczywa w łóżku, śpi cały dzień,",
      "And now he's ready to go and play!|I już może iść się bawić!"],
    ["Red and Green",
      "Red means stop and green means go,|Czerwone znaczy „stój”, a zielone „idź”,",
      "Look left, look right, now nice and slow.|Spójrz w lewo, spójrz w prawo, teraz powolutku.",
      "Cross the road and wait for the bus,|Przejdź przez ulicę i czekaj na autobus,",
      "The zoo is open, come with us!|Zoo jest otwarte, chodź z nami!"]
  ],
  klasa3: [
    ["The Funny Flat",
      "The kettle sings, the fridge goes 'Hum!',|Czajnik śpiewa, lodówka robi „Hmm!”,",
      "The washing machine plays like a drum.|Pralka gra jak bęben.",
      "The cooker is hot, the pillow is soft,|Kuchenka jest gorąca, poduszka jest miękka,",
      "And my blanket is hiding up in the loft!|A mój koc chowa się na strychu!"],
    ["My Timetable",
      "Maths in the morning, then English and art,|Rano matematyka, potem angielski i plastyka,",
      "I know every word of the story by heart.|Znam każde słowo opowiadania na pamięć.",
      "Music is fun and PE is great,|Muzyka jest fajna, a WF świetny,",
      "So hurry up now and don't be late!|Więc pospiesz się i nie spóźnij się!"],
    ["From Morning to Night",
      "I wake up, get up, brush my teeth,|Budzę się, wstaję, myję zęby,",
      "My socks are on the bed, or underneath?|Moje skarpetki są na łóżku czy pod spodem?",
      "I go to school and then come home,|Idę do szkoły, a potem wracam do domu,",
      "I have a shower and find my comb.|Biorę prysznic i szukam grzebienia.",
      "I read a book, I turn off the light,|Czytam książkę, gaszę światło,",
      "I go to bed and say 'Good night!'|Idę do łóżka i mówię „Dobranoc!”"],
    ["What's Your Job?",
      "A doctor helps you when you're ill,|Lekarz pomaga ci, kiedy chorujesz,",
      "A pilot flies above the hill.|Pilot lata nad wzgórzem.",
      "A cook makes soup, a singer sings,|Kucharz gotuje zupę, piosenkarz śpiewa,",
      "And a vet looks after broken wings.|A weterynarz leczy złamane skrzydła."],
    ["Dance in the Ocean",
      "A shark and a whale went out to play,|Rekin i wieloryb wyszły się pobawić,",
      "They met an octopus on the way.|Po drodze spotkały ośmiornicę.",
      "A crab said 'Dance!' and they danced till ten,|Krab powiedział „Tańczcie!” i tańczyły do dziesiątej,",
      "The dolphin laughed and they danced again!|Delfin się zaśmiał i zatańczyły znowu!"],
    ["On the Beach",
      "Sand on my toes and sun on my nose,|Piasek na palcach stóp i słońce na nosie,",
      "A big wave comes and a big wave goes.|Duża fala przychodzi i duża fala odchodzi.",
      "I build a sandcastle next to the sea,|Buduję zamek z piasku nad morzem,",
      "And a little crab comes to live with me!|A mały krab wprowadza się do mnie!"],
    ["Go, Team, Go!",
      "Kick the ball and throw it high,|Kopnij piłkę i rzuć ją wysoko,",
      "Catch it when it's in the sky.|Złap ją, kiedy jest na niebie.",
      "We run, we jump, we win the game,|Biegamy, skaczemy, wygrywamy mecz",
      "And everybody shouts our name!|I wszyscy wołają naszą nazwę!"],
    ["Switch It Off",
      "Click, click, click, the screen is bright,|Klik, klik, klik, ekran świeci jasno,",
      "My tablet says it's late at night.|Tablet pokazuje, że jest późna noc.",
      "The battery's low, my eyes are red,|Bateria jest słaba, oczy mam czerwone,",
      "Switch it off and go to bed!|Wyłącz go i idź do łóżka!"]
  ]
};
