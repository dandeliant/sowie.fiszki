// ═══════════════════════════════════════════════════════════════
//  👂 Wymowa angielska (brytyjska) — dane do wymowa.html
//  WYM.S — dźwięki: { ipa, n: krótka nazwa, how: jak ułożyć usta, m: rysunek (parametry w wymowa.html), ex: przykład }
//  WYM.G — grupy par minimalnych: { id, n, d, b: [[dźwięk A, dźwięk B, 'słowo=znaczenie/słowo=znaczenie; …']] }
//  WYM.A — akcent: 'ba·'na·na=banan' (apostrof przed sylabą akcentowaną); po = znaczenie, po | rodzaj słowa z 2 sylabami:
//          n — rzeczownik / przymiotnik, v — czasownik, f — słowo z innego języka, x — wyjątek, o — inne
//  Test danych: node .claude/sftest/jez-wym.js
// ═══════════════════════════════════════════════════════════════
window.WYM = {
  S: {
    i: { ipa: 'ɪ', n: 'krótkie „i”', how: 'Krótkie, luźne „i”, trochę w stronę polskiego „y”. Usta lekko rozchylone, bez uśmiechu.', m: [34, 9, 't'], ex: 'ship' },
    ii: { ipa: 'iː', n: 'długie „i”', how: 'Długie „i”. Rozciągnij usta jak do uśmiechu i przytrzymaj dźwięk.', m: [45, 7, 'tb'], ex: 'sheep' },
    ae: { ipa: 'æ', n: 'szerokie „a”, blisko „e”', how: 'Dźwięk między „a” i „e”. Otwórz szeroko usta i rozciągnij kąciki – broda idzie w dół.', m: [42, 20, 'tg'], ex: 'cat' },
    e: { ipa: 'e', n: 'krótkie „e”', how: 'Jak polskie „e”, krótko. Usta otwarte tylko trochę.', m: [37, 12, 't'], ex: 'bed' },
    a: { ipa: 'ʌ', n: 'krótkie „a”', how: 'Krótkie „a”. Usta rozluźnione, otwarte do połowy, bez uśmiechu.', m: [31, 14, 'tg'], ex: 'cup' },
    u: { ipa: 'ʊ', n: 'krótkie „u”', how: 'Krótkie, luźne „u”, trochę w stronę „o”. Usta tylko lekko zaokrąglone.', m: [24, 11, ''], ex: 'look' },
    uu: { ipa: 'uː', n: 'długie „u”', how: 'Długie „u”. Wysuń usta w mały dziubek i przytrzymaj dźwięk.', m: [14, 8, 'r'], ex: 'pool' },
    o: { ipa: 'ɒ', n: 'krótkie „o”', how: 'Krótkie „o”. Usta okrągłe i szeroko otwarte.', m: [26, 20, ''], ex: 'sock' },
    ou: { ipa: 'əʊ', n: '„o” z ruchem ust', how: 'Dwa dźwięki w jednym: zacznij od luźnego „e”, a skończ na „u”. Usta powoli się zaokrąglają.', m: [31, 12, 't', 15, 8, 'r'], ex: 'coat' },
    oo: { ipa: 'ɔː', n: 'długie „o”', how: 'Długie „o”. Usta okrągłe i wysunięte do przodu. Przytrzymaj dźwięk.', m: [19, 14, 'r'], ex: 'short' },
    er: { ipa: 'ɜː', n: 'długie „e” z luźnymi ustami', how: 'Długi dźwięk podobny do „yyy” przy zastanawianiu się, trochę bliżej „e”. Usta rozluźnione, nie okrągłe. Litery „r” nie słychać.', m: [34, 11, 't'], ex: 'bird' },
    th: { ipa: 'θ', n: '„th” bez głosu', how: 'Włóż czubek języka między zęby i dmuchnij. Przyłóż dłoń do gardła – nie powinno drżeć.', m: [36, 13, 'tl'], ex: 'think' },
    dh: { ipa: 'ð', n: '„th” z głosem', how: 'Czubek języka między zębami, tak jak w „think”, ale z głosem – gardło drży.', m: [36, 13, 'tl'], ex: 'they' },
    s: { ipa: 's', n: '„s”', how: 'Jak polskie „s”: zęby blisko siebie, język schowany za nimi.', m: [40, 9, 'tb'], ex: 'sing' },
    z: { ipa: 'z', n: '„z”', how: 'Jak polskie „z”: język za zębami, gardło drży.', m: [40, 9, 'tb'], ex: 'breeze' },
    t: { ipa: 't', n: '„t”', how: 'Czubek języka dotyka dziąseł za górnymi zębami, potem krótki wybuch powietrza.', m: [34, 14, 'tu'], ex: 'tree' },
    d: { ipa: 'd', n: '„d”', how: 'Jak „d”, ale czubek języka dotyka dziąseł za zębami, a nie samych zębów.', m: [34, 14, 'tu'], ex: 'day' },
    f: { ipa: 'f', n: '„f”', how: 'Jak polskie „f”: górne zęby dotykają dolnej wargi. Dmuchaj bez głosu.', m: [36, 9, 'tw'], ex: 'free' },
    v: { ipa: 'v', n: 'jak polskie „w”', how: 'Jak polskie „w”: górne zęby dotykają dolnej wargi, gardło drży.', m: [36, 9, 'tw'], ex: 'vet' },
    w: { ipa: 'w', n: 'jak polskie „ł”', how: 'Jak polskie „ł”: usta w mały dziubek, zęby nie dotykają wargi.', m: [13, 8, 'r'], ex: 'wet' },
    dz: { ipa: 'b d g z', n: 'dźwięczna na końcu', how: 'Ostatni dźwięk to b, d, g albo z, a samogłoska przed nim jest dłuższa. Nie zmieniaj go na p, t, k, s.', m: [0, 1], ex: 'bag' },
    bz: { ipa: 'p t k s', n: 'bezdźwięczna na końcu', how: 'Ostatni dźwięk to p, t, k albo s, a samogłoska przed nim jest krótka, jakby ucięta.', m: [0, 0], ex: 'back' },
    h: { ipa: 'h', n: 'lekkie „h”', how: 'Lekki wydech, jak chuchnięcie na szybę. Delikatniejsze niż polskie „ch”.', m: [34, 15, 'tgh'], ex: 'hill' },
    no: { ipa: '–', n: 'bez „h”', how: 'Słowo zaczyna się od razu samogłoską – bez chuchnięcia.', m: [34, 15, 'tg'], ex: 'ill' },
    sh: { ipa: 'ʃ', n: 'miękkie „sz”', how: 'Miękkie „sz”: usta wysunięte, powietrze płynie bez przerwy.', m: [24, 11, 'tbr'], ex: 'shop' },
    ch: { ipa: 'tʃ', n: 'miękkie „cz”', how: 'Jak „cz”, ale trochę bardziej miękko: język najpierw zatrzymuje powietrze, a potem je puszcza.', m: [24, 11, 'tur'], ex: 'chop' },
    n: { ipa: 'n', n: '„n”', how: 'Czubek języka dotyka dziąseł za górnymi zębami.', m: [34, 14, 'tu'], ex: 'win' },
    ng: { ipa: 'ŋ', n: '„n” jak w „bank”', how: 'Jak „n” w słowie „bank”: tył języka idzie do góry, a czubek leży na dole. Na końcu nie słychać „g”.', m: [33, 15, 'tg'], ex: 'wing' },
    aa: { ipa: 'ɑː', n: 'długie „a”', how: 'Długie, głębokie „a”, jak u lekarza: „aaa”. Usta szeroko otwarte. Litery „r” po brytyjsku nie słychać.', m: [33, 23, 'tg'], ex: 'heart' },
    ei: { ipa: 'eɪ', n: 'jak „ej”', how: 'Jak „ej”: zacznij od „e” i skończ na krótkim „i”. Usta przechodzą do uśmiechu.', m: [36, 13, 't', 43, 7, 'tb'], ex: 'late' }
  },
  G: [
    { id: 'i', n: 'ship – sheep', d: 'krótkie i długie „i”', b: [['i', 'ii', 'ship=statek/sheep=owca; chip=frytka/cheap=tani; bin=kosz na śmieci/bean=fasola; hit=uderzyć/heat=upał; sit=siedzieć/seat=siedzenie; fill=napełniać/feel=czuć; pill=tabletka/peel=obierać; lip=warga/leap=skakać; fit=pasować/feet=stopy; pick=zbierać/peak=szczyt; slip=poślizgnąć się/sleep=spać']] },
    { id: 'ae', n: 'bad – bed', d: 'szerokie „a” i krótkie „e”', b: [['ae', 'e', 'bad=zły/bed=łóżko; man=mężczyzna/men=mężczyźni; pan=patelnia/pen=długopis; sat=siedział/set=zestaw; had=miał/head=głowa; sad=smutny/said=powiedział; tan=opalenizna/ten=dziesięć; gas=gaz/guess=zgadywać; sand=piasek/send=wysyłać; bat=nietoperz/bet=zakład; bag=torba/beg=błagać; marry=poślubić/merry=wesoły']] },
    { id: 'au', n: 'cat – cut', d: 'szerokie „a” i krótkie „a”', b: [['ae', 'a', 'cat=kot/cut=ciąć; cap=czapka/cup=filiżanka; hat=kapelusz/hut=chata; bag=torba/bug=robak; fan=wentylator/fun=zabawa; ran=biegł/run=biegać; ankle=kostka u nogi/uncle=wujek; match=mecz/much=dużo; mad=szalony/mud=błoto']] },
    { id: 'aa', n: 'heart – hut', d: 'długie i krótkie „a”', b: [['aa', 'a', 'heart=serce/hut=chata; cart=wózek/cut=ciąć; barn=stodoła/bun=bułeczka; calm=spokojny/come=przychodzić; dark=ciemny/duck=kaczka; march=maszerować/much=dużo']] },
    { id: 'o', n: 'not – note', d: 'krótkie „o” i „o” z ruchem ust', b: [['o', 'ou', 'not=nie/note=notatka; cost=kosztować/coast=wybrzeże; got=dostał/goat=koza; hop=podskakiwać/hope=nadzieja; want=chcieć/won\'t=nie będzie; sock=skarpetka/soak=moczyć; rod=wędka/road=droga; cot=łóżeczko dziecięce/coat=płaszcz']] },
    { id: 'or', n: 'walk – work', d: 'długie „o” i długie „e”', b: [['oo', 'er', 'walk=spacerować/work=pracować; bored=znudzony/bird=ptak; four=cztery/fur=futro; short=krótki/shirt=koszula; torn=podarty/turn=skręcać; warm=ciepły/worm=robak']] },
    { id: 'u', n: 'full – fool', d: 'krótkie i długie „u”', b: [['u', 'uu', 'full=pełny/fool=głupiec; pull=ciągnąć/pool=basen; look=patrzeć/Luke=Łukasz (imię); soot=sadza/suit=garnitur']] },
    { id: 'ei', n: 'late – let', d: '„ej” i krótkie „e”', b: [['ei', 'e', 'late=późno/let=pozwolić; wait=czekać/wet=mokry; paper=papier/pepper=pieprz; gate=brama/get=dostać; tale=opowieść/tell=powiedzieć; sale=wyprzedaż/sell=sprzedawać; pain=ból/pen=długopis']] },
    { id: 'th', n: 'think – sink', d: '„th” bez głosu i „s”', b: [['th', 's', 'think=myśleć/sink=zlew; thick=gruby/sick=chory; mouth=usta/mouse=mysz; path=ścieżka/pass=podawać; thumb=kciuk/sum=suma; worth=wart/worse=gorszy; tenth=dziesiąty/tense=napięty; fourth=czwarty/force=siła; thing=rzecz/sing=śpiewać; thought=myśl/sort=rodzaj']] },
    { id: 'tt', n: 'three – tree – free', d: '„th” bez głosu, „t” i „f”', b: [['th', 't', 'three=trzy/tree=drzewo; thank=dziękować/tank=zbiornik; thin=cienki/tin=puszka; thigh=udo/tie=krawat; both=oba/boat=łódź; tenth=dziesiąty/tent=namiot'], ['th', 'f', 'three=trzy/free=wolny; thirst=pragnienie/first=pierwszy']] },
    { id: 'dh', n: 'they – day', d: '„th” z głosem, „d” i „z”', b: [['dh', 'd', 'they=oni/day=dzień; then=wtedy/den=nora; there=tam/dare=odważyć się; those=tamte/doze=drzemać; breathe=oddychać/breed=rasa'], ['dh', 'z', 'breathe=oddychać/breeze=wietrzyk; clothing=odzież/closing=zamykanie']] },
    { id: 'v', n: 'vet – wet', d: '„v” i „w”', b: [['v', 'w', 'vest=podkoszulek/west=zachód; vet=weterynarz/wet=mokry; veil=welon/whale=wieloryb; verse=zwrotka/worse=gorszy; viper=żmija/wiper=wycieraczka; vent=otwór wentylacyjny/went=poszedł']] },
    { id: 'dz', n: 'bag – back', d: 'dźwięczna i bezdźwięczna na końcu', b: [['dz', 'bz', 'bag=torba/back=plecy; peas=groszek/peace=pokój; eyes=oczy/ice=lód; cab=taksówka/cap=czapka; prize=nagroda/price=cena; pig=świnia/pick=zbierać; ride=jechać/write=pisać; hard=twardy/heart=serce; rise=wschodzić/rice=ryż; knees=kolana/niece=siostrzenica']] },
    { id: 'h', n: 'hill – ill', d: 'z „h” i bez „h”', b: [['h', 'no', 'hair=włosy/air=powietrze; heat=upał/eat=jeść; hear=słyszeć/ear=ucho; hold=trzymać/old=stary; hand=ręka/and=i; hill=wzgórze/ill=chory; harm=szkoda/arm=ramię; high=wysoki/eye=oko']] },
    { id: 'sh', n: 'shop – chop', d: '„sz” i „cz”', b: [['sh', 'ch', 'ship=statek/chip=frytka; sheep=owca/cheap=tani; shoes=buty/choose=wybierać; wash=myć/watch=oglądać; share=dzielić się/chair=krzesło; sheet=kartka/cheat=oszukiwać; shop=sklep/chop=siekać; dish=naczynie/ditch=rów; cash=gotówka/catch=łapać']] },
    { id: 'ng', n: 'win – wing', d: '„n” i „ng”', b: [['n', 'ng', 'thin=cienki/thing=rzecz; win=wygrać/wing=skrzydło; ran=biegł/rang=dzwonił; ban=zakaz/bang=huk; fan=wentylator/fang=kieł; ton=tona/tongue=język']] }
  ],
  A: [
    // 2 sylaby
    ['\'ta·ble=stół|n', '\'win·dow=okno|n', '\'pen·cil=ołówek|n', '\'tea·cher=nauczyciel|n', 'ho·\'tel=hotel|f', 'gui·\'tar=gitara|f', 'po·\'lice=policja|f', 'ma·\'chine=maszyna|f', 'bal·\'loon=balon|n', 'ca·\'noe=kajak|f', 'gi·\'raffe=żyrafa|f', 'sham·\'poo=szampon|n',
      '\'ca·fé=kawiarnia|n', '\'mu·sic=muzyka|n', '\'doc·tor=lekarz|n', '\'bro·ther=brat|n', 'a·\'go=temu|o', 'to·\'day=dzisiaj|o', 'to·\'night=dziś wieczorem|o', 'be·\'gin=zaczynać|v', 'for·\'get=zapomnieć|v', 're·\'lax=odpoczywać|v', 'ex·\'plain=wyjaśniać|v', 'de·\'cide=decydować|v',
      'a·\'larm=alarm, budzik|x', 'car·\'toon=kreskówka|n', '\'bal·let=balet|n', '\'ga·rage=garaż|n', '\'sa·lad=sałatka|n', '\'pro·ject=projekt|n', '\'stu·dent=student, uczeń|n', 'sur·\'prise=niespodzianka|x', '\'ro·bot=robot|n', 'mi·\'stake=błąd|x', 'a·\'sleep=śpiący|o', '\'break·fast=śniadanie|n', 'be·\'cause=ponieważ|o', '\'moun·tain=góra|n', 'ad·\'dress=adres|x'],
    // 3 sylaby
    ['ba·\'na·na=banan', 'to·\'ma·to=pomidor', 'po·\'ta·to=ziemniak', 'com·\'pu·ter=komputer', '\'e·le·phant=słoń', '\'cro·co·dile=krokodyl', 'kan·ga·\'roo=kangur', '\'oc·to·pus=ośmiornica', '\'ham·bur·ger=hamburger', 'mu·\'se·um=muzeum', 'um·\'brel·la=parasol', '\'ho·li·day=wakacje', 'De·\'cem·ber=grudzień', 'Sep·\'tem·ber=wrzesień', '\'Sa·tur·day=sobota',
      '\'hos·pi·tal=szpital', '\'te·le·phone=telefon', '\'pho·to·graph=zdjęcie', '\'bi·cy·cle=rower', 'vol·\'ca·no=wulkan', 'spa·\'ghet·ti=spaghetti', 'a·\'part·ment=mieszkanie', 'a·\'no·ther=inny, jeszcze jeden', 'to·\'mor·row=jutro', '\'yes·ter·day=wczoraj', 're·\'mem·ber=pamiętać', 'i·\'ma·gine=wyobrażać sobie', 'ex·\'pen·sive=drogi (kosztowny)', 'im·\'por·tant=ważny', 'de·\'li·cious=pyszny',
      'fan·\'tas·tic=fantastyczny', 'mu·\'si·cian=muzyk', '\'dan·ge·rous=niebezpieczny', '\'beau·ti·ful=piękny', '\'won·der·ful=cudowny', '\'a·ni·mal=zwierzę', 'en·gi·\'neer=inżynier', 'vo·lun·\'teer=wolontariusz', 'ca·\'the·dral=katedra', '\'di·no·saur=dinozaur', '\'mi·cro·scope=mikroskop', 'Ja·pa·\'nese=japoński', '\'cu·cum·ber=ogórek', 'ho·\'ri·zon=horyzont'],
    // 4 i więcej
    ['\'he·li·cop·ter=helikopter', 'a·vo·\'ca·do=awokado', 'in·for·\'ma·tion=informacja', 'con·ver·\'sa·tion=rozmowa', 'e·du·\'ca·tion=edukacja', 'pho·\'to·gra·pher=fotograf', 'ge·\'o·gra·phy=geografia', 'bi·\'o·lo·gy=biologia', 'ma·the·\'ma·tics=matematyka', 'ex·\'pe·ri·ment=eksperyment', 'e·lec·\'tri·cian=elektryk', 'e·lec·\'tri·ci·ty=elektryczność', '\'su·per·mar·ket=supermarket', 'u·ni·\'ver·si·ty=uniwersytet', '\'ca·ter·pil·lar=gąsienica',
      '\'wa·ter·me·lon=arbuz', 're·\'fri·ge·ra·tor=lodówka', 'in·\'cre·di·ble=niewiarygodny', 'im·\'pos·si·ble=niemożliwy', 'ce·le·\'bra·tion=uroczystość', 'bi·\'o·gra·phy=biografia', 'tech·\'no·lo·gy=technologia', 'com·mu·ni·\'ca·tion=komunikacja', 'i·ma·gi·\'na·tion=wyobraźnia', 'A·\'me·ri·can=amerykański', 'hip·po·\'po·ta·mus=hipopotam', 'rhi·\'no·ce·ros=nosorożec', 'a·\'qua·ri·um=akwarium', 'par·\'ti·ci·pate=uczestniczyć', 'in·\'tel·li·gent=inteligentny']
  ],
  // wskazówka o akcencie (reguła albo porównanie z polskim); w: słowo, n: liczba sylab, k: numer akcentowanej, kind: rodzaj
  hint(w, n, k, kind) {
    const e = n - k, x = (r, t, c) => r.test(w) && c ? t : '';
    return x(/(tion|sion|cian)$/, 'Słowa na <b>-tion</b>, <b>-sion</b> i <b>-cian</b> mają akcent na sylabie tuż przed tą końcówką.', e === 2)
      || x(/ics?$/, 'Słowa na <b>-ic</b> i <b>-ics</b> mają akcent na sylabie tuż przed tą końcówką.', e === 2 && n > 2)
      || x(/(ity|logy|graphy|grapher)$/, 'Słowa na <b>-ity</b>, <b>-logy</b> i&nbsp;<b>-graphy</b> (też&nbsp;‑grapher) mają akcent na trzeciej sylabie od końca.', e === 3)
      || x(/(eer|oo|oon|ese)$/, 'Końcówki <b>-eer</b>, <b>-oo</b>, <b>-oon</b> i <b>-ese</b> same przyciągają akcent.', e === 1)
      || (kind === 'n' && k === 0 ? 'Większość dwusylabowych rzeczowników ma akcent na <b>pierwszej</b> sylabie.' : kind === 'v' && k === 1 ? 'Wiele dwusylabowych czasowników ma akcent na <b>drugiej</b> sylabie.'
        : kind === 'f' ? 'To słowo przyszło z innego języka – akcent został na <b>końcu</b>.' : kind === 'x' ? 'Uwaga, wyjątek: rzeczownik, a akcent jest na <b>drugiej</b> sylabie. Zapamiętaj!' : '')
      || (n < 3 ? 'Druga sylaba jest mocniejsza, pierwsza – króciutka i słaba.' : e === 2 ? 'Tak jak po polsku: akcent na przedostatniej sylabie.' : 'Po polsku akcent padłby na przedostatnią sylabę, a po angielsku pada na <b>' + ['pierwszą', 'drugą', 'trzecią', 'czwartą'][k] + '</b>.');
  }
};
