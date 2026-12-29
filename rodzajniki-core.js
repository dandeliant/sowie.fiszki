// ═══════════════════════════════════════════════════════════════
//  🏘️ Rodzajniki — zasady gry rodzajniki.html (bez DOM, działa też w Node: .claude/sftest/jez-rodz.js)
//
//  RODZ.pool(lang, words)  → lista zadań z listy słówek [polski, słówko, emoji…] — tylko rzeczowniki z rodzajnikiem (SF_ART z data.js)
//     zadanie: { id, l, a: 'das', n: 'Haus', pl, em, set: ['der','die','das'], many: liczba mnoga, alt: drugi poprawny rodzajnik }
//  RODZ.hidden(pool)       → zadania „ukryty rodzaj” ze słówek z l’ (francuski, włoski): { …, g: 'm'|'f' }
//  RODZ.rule(t, art)       → krótka wskazówka (HTML) albo '' — tylko prawdziwe reguły; wyjątki są nazwane wyjątkami.
//     Reguła pokazuje się tylko wtedy, gdy zgadza się z rodzajnikiem słówka, więc nigdy nie prowadzi do złej odpowiedzi.
//  Słówka, których rodzaju nie widać i nie da się zapytać uczciwie (les …, słowa o dwóch rodzajach), są pomijane.
// ═══════════════════════════════════════════════════════════════
(function (root) {
  'use strict';
  const W = s => new Set(s.trim().split(/\s+/)), P = s => new Set(s.split(',').map(x => x.trim()).filter(Boolean));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const b = s => '<b>' + esc(s) + '</b>';
  const ap = s => String(s).replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();

  const SETS = { de: ['der', 'die', 'das'], es: ['el', 'la'], fr: ['le', 'la', "l'"], it: ['il', 'lo', 'la', "l'"] };
  const MANY = { es: ['los', 'las'], it: ['i', 'gli', 'le'] };   // de: „die” (z etykietą „liczba mnoga”), fr: „les” nic nie mówi — pomijamy

  // ── niemiecki ──
  // liczba mnoga zapisana z „die” (słówko nie zdradza tego samo)
  const DE_PL = W(`Farben Weintrauben Trauben Bauklötze Haare Zähne Schuhe Stiefel Socken Handschuhe Nudeln Pommes Kopfschmerzen Zahnschmerzen Bauchschmerzen Ohrenschmerzen Halsschmerzen Rückenschmerzen Schmerzen Vorhänge Ferien
    Kopfhörer Hausaufgaben Sommersprossen Turnschuhe Sandalen Hausschuhe Gummistiefel Ohrringe Frühstücksflocken Cornflakes Bohnen Nüsse Chips Skier Schlittschuhe Rollos Ruinen Zwillinge Meeresfrüchte Milchprodukte Piroggen Spezialeffekte
    Untertitel Haushaltskosten Kosten Arbeitsgemeinschaften Daten Treibhausgase Abgase Abfälle Wahlen Nachrichten Falschmeldungen Medien Leggings Eltern Großeltern Geschwister Leute Menschen Kinder Möbel Lebensmittel Getränke Süßigkeiten
    Kekse Eier Bücher Tiere Haustiere Blumen Bäume Augen Ohren Hände Füße Beine Arme Finger Zehen Äpfel Birnen Bananen Erdbeeren Kirschen Tomaten Kartoffeln Karotten Freunde Schüler Klamotten Gewürze Kräuter Berge Alpen Niederlande USA`);
  // słowa, przy których słowniki podają dwa rodzajniki (pierwszy — ten z podręcznika — jest częstszy albo szkolny)
  const DE_ALT = { Laptop: 'der das', Joghurt: 'der das', Keks: 'der das', Sandwich: 'das der', Terminal: 'das der', 'Check-in': 'der das', Link: 'der das', App: 'die das', Jeans: 'die' };
  const DE_INF = /(schwimmen|fahren|laufen|skaten|turnen|reiten|klettern|snowboarden|surfen|rudern|fechten|schießen|schwänzen|rennen|wissen|mieten|essen|leben|lesen|kochen|tanzen|singen|schreiben|wandern|einkaufen|lernen|spielen|treffen|vertrauen|lächeln|angeln|segeln|joggen|zeichnen)$/;
  const DE_MAN = /^(Lehrer|Schüler|Verkäufer|Fahrer|Mechaniker|Bauarbeiter|Sänger|Schauspieler|Musiker|Künstler|Bäcker|Kellner|Elektriker|Klempner|Rettungsschwimmer|Reiseleiter|Spieler|Fußballspieler|Meister|Buchhalter|Programmierer|Rettungssanitäter|Übersetzer|Modedesigner|Arbeitgeber|Mitarbeiter|Sportler|Gegner|Schiedsrichter|Mieter|Immobilienmakler|Vermieter|Mitbewohner|Vegetarier|Bürger|Einbrecher|Richter|Zuschauer|Follower|Influencer|Wissenschaftler|Schriftsteller|Politiker|Schulleiter|Trainer|Arbeiter|Gärtner|Maler|Briefträger|Polizeibeamter|Dolmetscher|Betreuer|Pfleger|Krankenpfleger|Designer|Erfinder|Besucher|Käufer|Tänzer)$/;
  const DE_DEV = /^(Computer|Drucker|Wasserkocher|Lautsprecher|Fernseher|Hubschrauber|Spitzer|Staubsauger|Scanner|Wecker|Taschenrechner|Toaster|Rasenmäher|Kugelschreiber|Föhner)$/;
  const DE_DAY = W('Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag Januar Februar März April Mai Juni Juli August September Oktober November Dezember Frühling Sommer Herbst Winter');
  const DE_WET = W('Regen Schnee Wind Nebel Frost Hagel Sturm Blitz Donner Hurrikan Schneefall');
  const DE_ADJ = W('Erwachsene Büroangestellte Angestellte Verwandte Freiwillige Bekannte Jugendliche Deutsche Kranke Reisende Verletzte');
  const DE_BOY = /^(Junge|Affe|Löwe|Neffe|Hase|Kunde|Arbeitskollege|Kollege|Zeuge|Rabe|Bulle|Pole|Franzose|Russe|Experte|Klassenkamerad)$/;
  // ostatnia część złożenia (decyduje o rodzajniku); reszta — z listy słówek
  const DE_END = { Tag: 'der', Schirm: 'der', Maschine: 'die', Schrank: 'der', Buch: 'das', Stift: 'der', Arzt: 'der', Mann: 'der', Zeug: 'das', Schuh: 'der', Haus: 'das', Platz: 'der', Baum: 'der', Bogen: 'der', Plan: 'der', Kuchen: 'der',
    Karte: 'die', Brille: 'die', Gurt: 'der', Mappe: 'die', Ball: 'der', Bahn: 'die', Fahrt: 'die', Rad: 'das', Weg: 'der', Stelle: 'die', Hof: 'der', Bär: 'der', Stern: 'der', Schein: 'der', Wagen: 'der', Rock: 'der', Anzug: 'der', Stück: 'das',
    Fleisch: 'das', Spiel: 'das', Zentrum: 'das', Halle: 'die', Tuch: 'das', Geld: 'das', Kette: 'die', Tür: 'die', Tisch: 'der', Tasche: 'die', Creme: 'die', Seite: 'die', Kasten: 'der', Schalter: 'der', Verkehr: 'der', Werk: 'das', Welle: 'die',
    Kraft: 'die', Zeit: 'die', Wanne: 'die', Boot: 'das', Kissen: 'das', Regal: 'das', Schule: 'die', Zimmer: 'das', Unterricht: 'der', Bank: 'die', Burg: 'die', Uhr: 'die', Stadt: 'die', Wort: 'das', Fußball: 'der', Anlage: 'die', Mangel: 'der',
    Gespräch: 'das', Mittel: 'das', Fach: 'das', Turm: 'der', Sack: 'der', Führer: 'der', Hörnchen: 'das', Schweinchen: 'das', Liste: 'die', Tafel: 'die', Kontrolle: 'die', Pass: 'der', Wecker: 'der', Fest: 'das', Schweiß: 'der', Fall: 'der', Bericht: 'der',
    Tier: 'das', Hafen: 'der', Ballon: 'der', Eimer: 'der', Gericht: 'das', Ofen: 'der', Hahn: 'der', Laden: 'der', Verkauf: 'der', Feuer: 'das', Film: 'der', Job: 'der', Sport: 'der', Kurs: 'der', Vertrag: 'der', Beben: 'das', Ziel: 'das',
    Wandel: 'der', Feier: 'die', Frau: 'die', Block: 'der', Gang: 'der', Becken: 'das', Bad: 'das', Gebiet: 'das', Angebot: 'das', Markt: 'der', Kamerad: 'der', Messer: 'das' };
  const DE_ENDX = W('Armband Gepäckband Kompass Vermieter Anzug Aufzug Behandlung Schriftsteller');   // tu końcówka tylko przypadkiem wygląda jak inne słowo
  const DE_FULL = { Osterei: 'Ei', Gartentor: 'Tor', Reisebus: 'Bus', Haustier: 'Tier' };

  // ── hiszpański ──
  const ES_ELFEM = { agua: 'aguas', águila: 'águilas', ala: 'alas', aula: 'aulas', hacha: 'hachas', alma: 'almas', arma: 'armas', área: 'áreas', hada: 'hadas', ama: 'amas', ave: 'aves', hambre: '', asma: '' };
  const ES_FO = { mano: '', foto: 'fotografía', moto: 'motocicleta', radio: '' };
  const ES_MA = W('día mediodía mapa sofá planeta pijama tranvía problema tema clima idioma sistema programa poema yoga dilema drama esquema aroma panda gorila koala');
  const ES_TWO = /^((?!vista|entrevista|revista|pista|autopista|lista|conquista|arista).*ista|cantante|adolescente|estudiante|testigo|astronauta|piloto|contable|rival|influencer|internauta|atleta|colega|joven|representante|ayudante)$/;
  const ES_BOTH = { mar: 1, azúcar: 1, testigo: 1, juez: 1, sartén: 1, internet: 1 };

  // ── francuski ──
  const FR_M = P(`aéroport,avion,enregistrement,embarquement,excédent de bagages,œil,ongle,orteil,estomac,os,escalier,évier,oncle,anniversaire,oiseau,éléphant,hippopotame,escargot,œuf,été,automne,hiver,arc-en-ciel,orage,agneau,arbre,arrêt de bus,oreiller,anglais,emploi du temps,acteur,hôpital,uniforme,uniforme scolaire,ours,ours polaire,océan,ordinateur,ordinateur portable,écran,écran tactile,appareil,appareil photo,exercice,imperméable,oignon,ail,ananas,œuf de Pâques,invité,appartement,étage,ascenseur,immeuble,étang,hélicoptère,autocar,ingrédient,animal,animal de compagnie,aigle,écureuil,ingénieur,écrivain,électricien,avocat,agent d'entretien,employé,employé de bureau,athlétisme,argent,argent liquide,argent de poche,hôtel,adolescent,accompagnement,en-cas,avertissement,examen,examen écrit,examen oral,exposé,échange scolaire,épisode,éclair,ouragan,abri,ambulancier,agent de sécurité,employeur,emploi à temps plein,emploi à mi-temps,entretien d'embauche,aviron,aller simple,embouteillage,hébergement,équipage,agent immobilier,internat,antidouleur,antibiotique,espace,environnement,article,abonné,influenceur,auteur,ami,homme,enfant de chœur,habit,autobus,âne,abricot,avocat,exemple,objet,hamburger,espagnol,italien,allemand`);
  const FR_F = P(`arrivée,oreille,épaule,assiette,étagère,horloge,école,école primaire,école buissonnière,image,araignée,eau,écharpe,oie,herbe,armoire,éducation physique,informatique,histoire,heure,infirmière,étoile,étoile de mer,équipe,imprimante,huile,église,Europe,Allemagne,Espagne,Italie,Ukraine,année,invitation,entrée,aire de jeux,excursion,île,abeille,aile,usine,équitation,escalade,allergie,ambulance,application,attraction touristique,aventure,enfance,addition,omelette,allée,expérience,expérience scientifique,intrigue,exposition,inondation,avalanche,éruption volcanique,escrime,autoroute,agence de voyages,offre spéciale,expulsion,électricité,université,infection,opération,ordonnance,urgence,intoxication alimentaire,alimentation équilibrée,addiction,invention,intelligence artificielle,énergie renouvelable,éolienne,espèce,empreinte carbone,amende,association caritative,égalité des droits,amie,orange,idée,actrice,Angleterre,Irlande,Autriche,humeur,odeur,erreur,aubergine,allumette,énergie`);
  const FR_NC = P(`été,automne,hiver,anglais,espagnol,italien,allemand,ail,eau,huile,herbe,informatique,éducation physique,Europe,Allemagne,Espagne,Italie,Ukraine,Angleterre,Irlande,Autriche,athlétisme,équitation,escalade,escrime,aviron,enfance,argent,argent liquide,argent de poche,électricité,espace,environnement,hébergement,alimentation équilibrée,intelligence artificielle,énergie renouvelable,école buissonnière,égalité des droits,enregistrement,embarquement,artisanat`);
  const FR_AGE = W('plage page cage nage image rage');
  const FR_TWO = /^((?!liste|piste).*iste|scientifique|photographe|pilote|camarade|collègue|secrétaire|propriétaire|locataire|colocataire|bénévole|juge|architecte|astronaute|adversaire|élève|adulte|guide)$/;
  const FR_BOTH = { juge: 1, 'après-midi': 1 };
  const FR_PRE = /^(petite?|grande?|gros(?:se)?|bon(?:ne)?|beau|belle|nouve(?:au|lle)|vieux|vieille|jeune|premi(?:er|ère)|haute?|mauvaise?|joli|jolie) (?=\S)/;

  // ── włoski ──
  const IT_M = P(`armadietto,orologio,astuccio,uccello,elefante,ippopotamo,uovo,uovo di Pasqua,orsacchiotto,aquilone,occhio,orecchio,alunno,amico,autunno,inverno,arcobaleno,ombrello,agnello,albero,albero di Natale,autobus,armadio,asciugamano,inglese,orario,orario delle lezioni,attore,ospedale,orso,orso polare,oceano,hobby,altoparlante,errore,esercizio,impermeabile,anello,olio,aglio,ananas,ufficio,ufficio postale,angolo,incrocio,anno,invito,appartamento,ascensore,intervallo,aereo,elicottero,aeroporto,ingrediente,animale,animale domestico,artiglio,ingegnere,idraulico,avvocato,addetto alle pulizie,impiegato,hockey su ghiaccio,account,hotel,adulto,antipasto,ingresso,architetto,elogio,esame,esame scritto,esame orale,esperimento,episodio,uragano,incendio,avversario,arbitro,infortunio,arrivo,ingorgo,alloggio,equipaggio,affare,immobile,affitto,inquilino,istituto tecnico,antidolorifico,antibiotico,osso,aggiornamento,ambiente,inquinamento,articolo,autore,uomo,italiano,oggetto,esempio,indirizzo,inizio`);
  const IT_F = P(`uva,acqua,amica,estate,anatra,oca,erba,insalata,educazione artistica,educazione fisica,informatica,ora,infermiera,onda,anguria,Europa,Italia,Ucraina,entrata,altalena,isola,alba,aquila,ape,ala,equitazione,arrampicata,atletica leggera,influenza,allergia,ambulanza,app,attrazione turistica,avventura,infanzia,omelette,ondata di caldo,alluvione,eruzione vulcanica,esperienza,abilità,autostrada,agenzia di viaggi,offerta speciale,aria condizionata,elettricità,istruzione,università,infezione,operazione,emergenza,intossicazione alimentare,invenzione,intelligenza artificiale,energia rinnovabile,impronta di carbonio,organizzazione benefica,intervista,arancia,attrice,idea,età,auto,unghia,etichetta,uscita,estetica,Inghilterra,Austria,Irlanda,automobile,edicola`);
  const IT_NC = P(`autunno,inverno,estate,inglese,italiano,acqua,uva,erba,aglio,olio,informatica,educazione artistica,educazione fisica,Europa,Italia,Ucraina,Inghilterra,Austria,Irlanda,equitazione,arrampicata,atletica leggera,hockey su ghiaccio,infanzia,aria condizionata,elettricità,istruzione,inquinamento,ambiente,intelligenza artificiale,energia rinnovabile`);
  const IT_FO = { mano: '', foto: 'fotografia', moto: 'motocicletta', radio: '', metro: 'metropolitana' };
  const IT_MA = W('problema cinema tema programma sistema clima pigiama papà gorilla pianeta panda diploma poema dramma schema aroma panorama koala');
  const IT_TWO = /^((?!vista|intervista|rivista|pista|lista|conquista|provvista).*ista|cantante|nipote|collega|cliente|parente|preside|dipendente|contabile|insegnante|giudice|testimone|atleta|pilota|follower|influencer|senzatetto|ospite|autista|astronauta|adolescente|elettricista)$/;
  const IT_BOTH = { giudice: 1, testimone: 1 };
  const IT_LO = /^(s[bcdfghlmnpqrtvz]|z|y|gn|ps|pn|x)/i;

  let BASE = {};   // niemiecki: rzeczownik (jedno słowo) → rodzajnik, z całej listy słówek (złożenia)
  function noun(l, w) {   // „das Haus” → { a: 'das', n: 'Haus' } albo null
    w = ap(w);
    const R = root.SF_ART && root.SF_ART[l], m = R && w.match(R);
    if (!m || /[\/.!?;:…("„]/.test(w)) return null;
    const a = m[0].trim().toLowerCase(), n = w.slice(m[0].length).trim();
    if (m[0].trim() !== a) return null;                       // wielka litera = początek zdania
    if (l === 'de' && !/^(?:[a-zäöüß][\wäöüß-]*\s)*[A-ZÄÖÜ][\wäöüßÄÖÜ-]*$/.test(n)) return null;   // „das Bett machen” to nie rzeczownik
    if (n.split(' ').length > 5) return null;
    return { a, n };
  }
  const isEm = s => typeof s === 'string' && s && s.length <= 16 && !/[\p{L}\p{N}]/u.test(s.replace(/\ufe0f/g, ''));
  function pool(l, words, base) {
    const out = [], had = new Set();
    if (l === 'de' && base) BASE = base;
    words.forEach(w => {
      if (!w || !w[0] || !w[1]) return;
      const x = noun(l, w[1]); if (!x) return;
      const id = x.a + ' ' + x.n; if (had.has(id)) return;
      const t = { id, l, a: x.a, n: x.n, pl: String(w[0]), em: isEm(w[2]) ? w[2] : '', set: SETS[l], many: false };
      const last = l === 'de' ? x.n.split(' ').pop() : x.n;
      if (l === 'de') { if (x.a === 'die' && (DE_PL.has(last) || /^(persönlichen|sozialen)/.test(x.n))) t.many = true; const al = DE_ALT[x.n]; if (al) { const o = al.split(' ').find(k => k !== x.a); if (o) t.alt = o; } if (x.n === 'Jeans') return; }
      else if (l === 'fr') { if (!SETS.fr.includes(x.a)) return; if (FR_BOTH[x.n]) { if (x.a === "l'") t.two = 1; else t.alt = x.a === 'le' ? 'la' : 'le'; } }
      else if (MANY[l].includes(x.a)) { t.many = true; t.set = MANY[l]; }
      else if (!SETS[l].includes(x.a)) return;
      if (l === 'es' && !t.many && ES_BOTH[x.n]) t.alt = x.a === 'el' ? 'la' : 'el';
      if (l === 'it' && IT_BOTH[x.n] && /^(il|la)$/.test(x.a)) t.alt = x.a === 'il' ? 'la' : 'il';
      had.add(id); out.push(t);
    });
    return out;
  }
  function deBase(words) { const B = {}; words.forEach(w => { const x = w && w[1] && noun('de', w[1]); if (x && !/ /.test(x.n) && !DE_PL.has(x.n)) B[x.n] = B[x.n] && B[x.n] !== x.a ? '?' : x.a; }); return B; }

  function gender(l, n) { const M = l === 'fr' ? FR_M : IT_M, F = l === 'fr' ? FR_F : IT_F; return M.has(n) ? 'm' : F.has(n) ? 'f' : ''; }
  function hidden(list) { return list.filter(t => t.a === "l'" && gender(t.l, t.n)).map(t => ({ ...t, id: 'h:' + t.id, g: gender(t.l, t.n), nc: (t.l === 'fr' ? FR_NC : IT_NC).has(t.n) })); }
  const indef = t => t.l === 'fr' ? (t.g === 'm' ? 'un ' : 'une ') + t.n : (t.g === 'm' ? 'un ' : "un'") + t.n;

  // ═══ wskazówki ═══
  function deRule(t) {
    const a = t.a, last = t.n.split(' ').pop(), n = last.toLowerCase();
    if (t.many) return 'To liczba mnoga, a w liczbie mnogiej zawsze jest <b>die</b>.';
    if (a === 'der' && DE_DAY.has(last)) return 'Dni tygodnia, miesiące i pory roku mają <b>der</b>.';
    if (a === 'der' && DE_WET.has(last)) return 'Większość słów o pogodzie (deszcz, śnieg, wiatr) ma <b>der</b>.';
    if (DE_ADJ.has(last)) return 'To słowo pochodzi od przymiotnika: <b>der</b> – o mężczyźnie, <b>die</b> – o kobiecie.';
    const inf = a === 'das' && !/verfahren$/.test(n) && n.match(DE_INF);
    if (inf) { const B = inf[1][0].toUpperCase() + inf[1].slice(1); return 'Czasownik użyty jako rzeczownik ma zawsze <b>das</b>: ' + esc(inf[1]) + ' → <b>das ' + esc(B) + '</b>' + (B !== last ? ' → <b>das ' + esc(last) + '</b>' : '') + '.'; }
    if (DE_FULL[last]) return 'W długich słowach decyduje ostatnia część: <b>' + a + ' ' + DE_FULL[last] + '</b> → <b>' + a + ' ' + esc(last) + '</b>.';
    const m = a === 'die' && n.match(/(ung|heit|keit|schaft|tät)$/); if (m) return 'Końcówka <b>-' + m[1] + '</b> → zawsze <b>die</b>.';
    // złożenia: decyduje ostatnia część
    if (!DE_ENDX.has(last) && !/chen$/.test(n)) {
      let best = '';
      const all = Object.keys(DE_END).concat(Object.keys(BASE));
      for (const x of all) { const art = DE_END[x] || BASE[x], y = x.toLowerCase(); if (art === a && y.length >= 3 && n.length >= y.length + 2 && n.endsWith(y) && y.length > best.length && (DE_END[x] || okEnd(x, last))) best = x; }
      if (best) return 'W długich słowach decyduje ostatnia część: <b>' + a + ' ' + esc(best) + '</b> → <b>' + a + ' ' + esc(last) + '</b>.';
    }
    if (a === 'das') {
      if (/(chen|lein)$/.test(n) && !/zeichen$/.test(n)) return 'Końcówki <b>-chen</b> i <b>-lein</b> (zdrobnienia) mają zawsze <b>das</b>.';
      if (/ment$/.test(n)) return 'Słowa na <b>-ment</b> mają zwykle <b>das</b>.';
      if (/[^a]um$/.test(n)) return 'Słowa na <b>-um</b> mają zwykle <b>das</b>.';
      if (/nis$/.test(n) && n !== 'tennis') return 'Słowa na <b>-nis</b> mają zwykle <b>das</b>.';
      if (/ma$/.test(n)) return 'Słowa obce na <b>-ma</b> mają często <b>das</b>.';
      if (/^ge/.test(n) && !/^(geld|gepäckband)$/.test(n)) return 'Słowa zaczynające się na <b>Ge-</b> mają często <b>das</b>.';
      if (/[^o]o$/.test(n)) return 'Obce słowa na <b>-o</b> mają zwykle <b>das</b>.';
    }
    if (a === 'die') {
      if (/ion$/.test(n)) return 'Słowa na <b>-ion</b> mają prawie zawsze <b>die</b>.';
      if (/ei$/.test(n)) return 'Słowa z końcówką <b>-ei</b> mają <b>die</b>.';
      if (/ik$/.test(n)) return 'Słowa na <b>-ik</b> mają zwykle <b>die</b>.';
      if (/ur$/.test(n) && !/uhr$/.test(n)) return 'Słowa na <b>-ur</b> mają zwykle <b>die</b>.';
      if (/in$/.test(n) && BASE[last.slice(0, -2)] === 'der') return 'Końcówka <b>-in</b> oznacza kobietę: der ' + esc(last.slice(0, -2)) + ' → <b>die ' + esc(last) + '</b>.';
      if (/e$/.test(n)) return 'Większość słów na <b>-e</b> ma <b>die</b>.';
    }
    if (a === 'der') {
      if (DE_MAN.test(last)) return 'Osoby i zawody na <b>-er</b> (gdy mówimy o mężczyźnie) mają <b>der</b>.';
      if (DE_DEV.test(last)) return 'Urządzenia, których nazwa kończy się na <b>-er</b>, mają zwykle <b>der</b>.';
      if (/ling$/.test(n) && n.length > 5) return 'Słowa na <b>-ling</b> mają <b>der</b>.';
      if (/ismus$/.test(n)) return 'Słowa na <b>-ismus</b> mają zawsze <b>der</b>.';
      if (/tor$/.test(n) && n.length > 4) return 'Słowa na <b>-tor</b> mają zwykle <b>der</b>.';
      if (/(honig|käfig|essig|könig)$/.test(n)) return 'Słowa na <b>-ig</b> mają zwykle <b>der</b>.';
      if (DE_BOY.test(last) && /e$/.test(n)) return 'Kończy się na -e, ale oznacza osobę albo zwierzę rodzaju męskiego, dlatego <b>der</b>.';
      if (/[^e]e$/.test(n)) return 'Uwaga, wyjątek: większość słów na -e ma die, a tu jest <b>der</b>.';
    }
    if (a === 'das' && /(auge|ende|knie|gemüse|gebäude|getreide|interesse)$/.test(n)) return 'Uwaga, wyjątek: większość słów na -e ma die, a tu jest <b>das</b>.';
    return '';
  }
  // „die Ecke” nie jest końcówką „die Decke” — takie przypadkowe zgodności odrzucamy
  const DE_BAD = { Ecke: 1, Ei: 1, Ohr: 1, Eis: 1, Art: 1, Arm: 1, Rock: 1, Ast: 1, Tor: 1, See: 1, Öl: 1, Bär: 0, Ente: 1, Ring: 0, Hai: 1, Wal: 1, Tee: 1, Zeh: 1, Reis: 1, Eule: 1, Akte: 1, Gas: 1, Ort: 1, Oma: 1, Uhr: 0, Tal: 1, Rad: 0, Name: 1, App: 1, Lob: 1, Wind: 1, Reise: 1, Rasen: 1, Igel: 1, Hut: 1, Schal: 1, Bett: 1, Band: 1, Blatt: 0, Sand: 1, Bus: 1, Mais: 1, Fan: 1, Taste: 1, Ast2: 1 };
  function okEnd(x, last) { if (DE_BAD[x]) return false; const p = last.slice(0, last.length - x.length); return /[aeiouäöüy]/i.test(p) && p.length >= 2; }

  function esRule(t) {
    const h = t.n.split(' ')[0].toLowerCase(), a = t.a, gran = /^(gran|antiguo|grandes|buen|nuevo|nueva|primer|primera) /.test(t.n);
    if (gran) return '';
    if (t.many) {
      if (a === 'los' && /os$/.test(h)) return 'Liczba mnoga na <b>-os</b> → <b>los</b>.';
      if (a === 'las' && /as$/.test(h)) return 'Liczba mnoga na <b>-as</b> → <b>las</b>.';
      if (a === 'las' && /(ciones|siones|dades|tades)$/.test(h)) return 'Słowa na <b>-ción, -sión, -dad</b> są żeńskie, więc w liczbie mnogiej <b>las</b>.';
      if (a === 'los' && /(ores|ajes)$/.test(h)) return 'Słowa na <b>-or</b> i <b>-aje</b> są zwykle męskie, więc w liczbie mnogiej <b>los</b>.';
      return '';
    }
    if (a === 'el' && h in ES_ELFEM) return 'Podchwytliwe! <b>' + esc(h) + '</b> to rodzaj żeński, ale przed akcentowanym „a” mówi się <b>el</b>.' + (ES_ELFEM[h] ? ' W liczbie mnogiej już zwyczajnie: <b>las ' + ES_ELFEM[h] + '</b>.' : '');
    if (a === 'la' && h in ES_FO) return 'Uwaga, wyjątek: kończy się na -o, ale jest żeńskie: <b>la ' + esc(h) + '</b>' + (ES_FO[h] ? ' (skrót od <b>la ' + ES_FO[h] + '</b>)' : '') + '.';
    if (a === 'el' && ES_MA.has(h)) return /ma$/.test(h) && h !== 'pijama' ? 'Uwaga: wiele słów na <b>-ma</b> (problema, idioma, tema) jest męskich.' : 'Uwaga, wyjątek: kończy się na -a, ale jest męskie: <b>el ' + esc(h) + '</b>.';
    if (ES_TWO.test(h) && t.n.indexOf(' ') < 0) return 'To słowo jest takie samo dla mężczyzny i kobiety: <b>el ' + esc(h) + '</b> – on, <b>la ' + esc(h) + '</b> – ona. Tłumaczenie mówi, o kogo chodzi.';
    if (a === 'la') {
      let m = h.match(/(ción|sión)$/); if (m) return 'Końcówka <b>-' + m[1] + '</b> → zawsze <b>la</b>.';
      m = h.match(/(dad|tad|tud)$/); if (m) return 'Końcówka <b>-' + m[1] + '</b> → <b>la</b>.';
      if (/umbre$/.test(h)) return 'Słowa na <b>-umbre</b> mają zwykle <b>la</b>.';
      if (/[aá]$/.test(h)) return 'Słowa na <b>-a</b> mają zwykle <b>la</b>.';
    } else {
      if (DAYES.has(h)) return 'Dni tygodnia mają <b>el</b>.';
      if (/aje$/.test(h)) return 'Słowa na <b>-aje</b> mają <b>el</b>.';
      if (/or$/.test(h)) return 'Słowa na <b>-or</b> mają zwykle <b>el</b>.';
      if (/[^i]ón$/.test(h)) return 'Słowa na <b>-ón</b> (ale nie -ción i -sión) mają zwykle <b>el</b>.';
      if (/o$/.test(h)) return 'Słowa na <b>-o</b> mają prawie zawsze <b>el</b>.';
    }
    return '';
  }
  const DAYES = W('lunes martes miércoles jueves viernes sábado domingo');

  function frRule(t) {
    const a = t.a, h = t.n.split(' ')[0].toLowerCase();
    if (a === "l'") return 'Przed samogłoską i niemym <b>h</b> zamiast le albo la piszemy <b>l’</b>.';
    if (FR_PRE.test(t.n)) return '';
    if (FR_TWO.test(h)) return 'To słowo jest takie samo dla mężczyzny i kobiety: <b>le ' + esc(h) + '</b> – on, <b>la ' + esc(h) + '</b> – ona. Tłumaczenie mówi, o kogo chodzi.';
    if (a === 'la') {
      let m = h.match(/(tion|sion|xion)$/); if (m) return 'Końcówka <b>-' + m[1] + '</b> → <b>la</b>.';
      if (FR_AGE.has(h)) return 'Uwaga, wyjątek: słowa na -age mają zwykle le, ale mówimy <b>la plage, la page, la cage</b>.';
      if (h === 'peau') return 'Uwaga, wyjątek: słowa na -eau mają zwykle le, ale mówimy <b>la peau</b>.';
      m = h.match(/(ette|elle|esse|euse|ille|ure|ance|ence|ique|aison|ière|ine|ade|ude)$/); if (m) return 'Słowa na <b>-' + m[1] + '</b> mają zwykle <b>la</b>.';
      if (/[^h]té$/.test(h)) return 'Słowa na <b>-té</b> (publicité, société) mają zwykle <b>la</b>.';
      if (/ée$/.test(h)) return 'Słowa na <b>-ée</b> mają zwykle <b>la</b>.';
      if (/^(france|pologne|chine|grande-bretagne|belgique|suisse|russie|grèce|suède|norvège|croatie|turquie)$/.test(h)) return 'Nazwy państw na <b>-e</b> mają zwykle <b>la</b>.';
      if (/[^u]ie$/.test(h)) return 'Słowa na <b>-ie</b> mają zwykle <b>la</b>.';
    } else {
      if (/^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|printemps)$/.test(h)) return 'Dni tygodnia i pory roku są męskie: <b>le</b>.';
      if (/^(polonais|français|anglais|allemand|russe|chinois)$/.test(h)) return 'Nazwy języków są męskie: <b>le</b>.';
      if (/^(musée|lycée|trophée)$/.test(h)) return 'Uwaga, wyjątek: słowa na -ée mają zwykle la, ale mówimy <b>le musée, le lycée</b>.';
      let m = h.match(/(ment|isme|phone|eau|age|oir|ier|al|ail)$/); if (m && h !== 'mal') return 'Słowa na <b>-' + m[1] + '</b> mają zwykle <b>le</b>.';
      if (/[^r]et$/.test(h) && h.length > 4) return 'Słowa na <b>-et</b> mają zwykle <b>le</b>.';
      if (/in$/.test(h) && h.length > 4) return 'Słowa na <b>-in</b> mają zwykle <b>le</b>.';
      if (/(ateur|teur|deur|geur|neur|veur|seur)$/.test(h)) return 'Osoby i urządzenia na <b>-eur</b> mają zwykle <b>le</b>.';
    }
    return '';
  }

  function itStart(n) { const m = n.match(/^(gn|ps|pn|s[^aeiou]|z|y|x)/i); return m ? m[1].toLowerCase() : ''; }
  function itRule(t) {
    const a = t.a, n = t.n, h = n.split(' ')[0].toLowerCase(), one = n.indexOf(' ') < 0;
    if (a === "l'") return 'Przed samogłoską zamiast lo albo la piszemy <b>l’</b>.';
    if (a === 'lo') return IT_LO.test(n) ? 'Słowo męskie zaczyna się na <b>' + esc(itStart(n)) + '-</b>, dlatego <b>lo</b> (tak jest przed z, y, gn, ps i przed s + spółgłoska).' : '';
    if (a === 'gli') return /^[aeiou]/i.test(n) ? 'Słowo męskie zaczyna się samogłoską, więc w liczbie mnogiej <b>gli</b>.' : IT_LO.test(n) ? 'Słowo męskie zaczyna się na <b>' + esc(itStart(n)) + '-</b>, więc w liczbie mnogiej <b>gli</b> (tak jak lo).' : '';
    if (a === 'le') return /e$/.test(h) ? 'Żeńska liczba mnoga: <b>le</b>. Słowa na -a zmieniają końcówkę na <b>-e</b> (scarpa → scarpe).' : 'Żeńska liczba mnoga: zawsze <b>le</b>.';
    if (a === 'i') return 'Męska liczba mnoga przed zwykłą spółgłoską: <b>i</b>.';
    if (IT_TWO.test(h) && one) return 'To słowo jest takie samo dla mężczyzny i kobiety: <b>il ' + esc(h) + '</b> – on, <b>la ' + esc(h) + '</b> – ona. Tłumaczenie mówi, o kogo chodzi.';
    if (a === 'la') {
      if (h in IT_FO) return 'Uwaga, wyjątek: kończy się na -o, ale jest żeńskie: <b>la ' + esc(h) + '</b>' + (IT_FO[h] ? ' (skrót od <b>la ' + IT_FO[h] + '</b>)' : '') + '.';
      if (/(zione|sione)$/.test(h)) return 'Słowa na <b>-zione</b> i <b>-sione</b> mają zawsze <b>la</b>.';
      if (/(tà|tù)$/.test(h)) return 'Słowa na <b>-tà</b> i <b>-tù</b> mają <b>la</b>.';
      if (/a$/.test(h)) return 'Słowa na <b>-a</b> mają zwykle <b>la</b>.';
    } else {
      if (IT_MA.has(h)) return /ma$/.test(h) && h !== 'pigiama' && h !== 'cinema' ? 'Uwaga: wiele słów na <b>-ma</b> (problema, tema, clima) jest męskich.' : 'Uwaga, wyjątek: kończy się na -a, ale jest męskie: <b>il ' + esc(h) + '</b>.';
      if (/ore$/.test(h)) return 'Słowa na <b>-ore</b> są męskie: <b>il</b>.';
      if (/o$/.test(h)) return 'Słowa na <b>-o</b> są prawie zawsze męskie, a przed zwykłą spółgłoską stoi <b>il</b>.';
      if (/[^aeiouàèéìòù]$/.test(h) && one) return 'Obce słowa zakończone spółgłoską są zwykle męskie: <b>il</b>.';
      if (/ì$/.test(h)) return 'Dni tygodnia są męskie (tylko niedziela – la domenica): <b>il</b>.';
    }
    return '';
  }
  function hidRule(t) {
    const h = t.n.split(' ')[0].toLowerCase(), g = t.g, w = t.nc ? '' : ' Zapamiętaj ze słowem <b>' + esc(indef(t)) + '</b>.';
    let r = '', m;
    if (t.l === 'fr') {
      if (g === 'f' && (m = h.match(/(tion|sion|ance|ence|ette|ée|ure|ie|ique|ité)$/)) && h !== 'incendie') r = 'Słowa na <b>-' + m[1] + '</b> są zwykle żeńskie.';
      else if (g === 'm' && h !== 'image' && (m = h.match(/(ment|age|eau|isme|ier|eur|oir)$/))) r = 'Słowa na <b>-' + m[1] + '</b> są zwykle męskie.';
      else if (h === 'image') r = 'Uwaga, wyjątek: słowa na -age są zwykle męskie, ale <b>image</b> jest żeńskie.';
      else if (h === 'eau') r = 'Uwaga, wyjątek: słowa na -eau są zwykle męskie, ale <b>eau</b> jest żeńskie.';
      else if (/^(été|automne|hiver)$/.test(h)) r = 'Pory roku są męskie.';
      else if (/^(europe|allemagne|espagne|italie|ukraine|angleterre|irlande|autriche)$/.test(h)) r = 'Nazwy państw i kontynentów na -e są zwykle żeńskie.';
    } else {
      if (g === 'f' && /(zione|sione)$/.test(h)) r = 'Słowa na <b>-zione</b> są zawsze żeńskie.';
      else if (g === 'f' && /tà$/.test(h)) r = 'Słowa na <b>-tà</b> są żeńskie.';
      else if (g === 'f' && /a$/.test(h)) r = 'Słowa na <b>-a</b> są zwykle żeńskie.';
      else if (g === 'm' && /o$/.test(h)) r = 'Słowa na <b>-o</b> są prawie zawsze męskie.';
      else if (g === 'm' && /ore$/.test(h)) r = 'Słowa na <b>-ore</b> są męskie.';
    }
    return (r + w).trim() || 'Zapamiętaj: <b>' + esc(t.a + t.n) + '</b> to rodzaj ' + (g === 'm' ? 'męski' : 'żeński') + '.';
  }
  // dlaczego nie ten rodzajnik (forma, nie rodzaj): lo / l’ użyte w złym miejscu
  function notThis(t, p) {
    if (t.g) return '';
    if (p === "l'" && t.a !== "l'") {
      if (/^h/i.test(t.n) && t.l === 'fr') return 'Przy tym słowie rodzajnika nie skracamy, choć zaczyna się na <b>h</b> (to tak zwane h przydechowe): <b>' + esc(full(t)) + '</b>.';
      return t.l === 'fr' ? '<b>l’</b> piszemy tylko przed samogłoską i niemym <b>h</b>.' : '<b>l’</b> piszemy tylko przed samogłoską.';
    }
    if (p === 'lo' && t.a === 'il') return '<b>lo</b> stoi tylko przed z, y, gn, ps i przed s + spółgłoska.';
    if (p === 'gli' && t.a === 'i') return '<b>gli</b> stoi tylko przed samogłoską, z, y, gn, ps i przed s + spółgłoska.';
    return '';
  }
  const full = (t, a) => { a = a || t.a; return a === "l'" ? "l'" + t.n : a + ' ' + t.n; };
  function rule(t) { return t.g ? hidRule(t) : t.l === 'de' ? deRule(t) : t.l === 'es' ? esRule(t) : t.l === 'fr' ? frRule(t) : itRule(t); }

  root.RODZ = { pool, hidden, rule, notThis, full, noun, deBase, gender, indef, SETS, MANY };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RODZ;
})(typeof window !== 'undefined' ? window : globalThis);
