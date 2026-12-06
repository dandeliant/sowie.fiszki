/* =========================================================================
   E8 English — Skill taxonomy (E8 Knowledge Graph)
   Hierarchical tree: area -> group -> topic -> subtopic
   Every node has a stable dot-path id used by questions and mastery records.
   examWeight (w) is CONFIGURABLE and marked needsOfficialVerification —
   it expresses "how much this can move the exam score", not CKE statistics.
   ========================================================================= */
(function (global) {
  'use strict';

  /** @typedef {{slug:string, pl:string, en?:string, icon?:string, w?:number, note?:string, c?:any[]}} RawNode */

  /** @type {RawNode[]} */
  const TREE = [
    /* ------------------------------ GRAMMAR ------------------------------ */
    {
      slug: 'grammar', pl: 'Gramatyka', en: 'Grammar', icon: '🎯', w: 1.15, section: 'language-use',
      c: [
        {
          slug: 'tenses', pl: 'Czasy', c: [
            { slug: 'present-simple', pl: 'Present Simple', c: [
              { slug: 's-ending', pl: 'końcówka -s (he/she/it)', w: 1.2 },
              { slug: 'questions-negations', pl: 'pytania i przeczenia (do/does)' },
              { slug: 'adverbs-frequency', pl: 'przysłówki częstotliwości' } ] },
            { slug: 'present-continuous', pl: 'Present Continuous', c: [
              { slug: 'form', pl: 'budowa be + -ing' },
              { slug: 'now-vs-routine', pl: 'teraz vs rutyna' } ] },
            { slug: 'present-simple-vs-continuous', pl: 'Present Simple vs Continuous', w: 1.15 },
            { slug: 'past-simple', pl: 'Past Simple', c: [
              { slug: 'regular', pl: 'czasowniki regularne' },
              { slug: 'irregular', pl: 'czasowniki nieregularne', w: 1.15 },
              { slug: 'questions-negations', pl: 'pytania i przeczenia (did)' } ] },
            { slug: 'past-continuous', pl: 'Past Continuous', c: [
              { slug: 'form', pl: 'budowa was/were + -ing' },
              { slug: 'vs-past-simple', pl: 'Past Continuous vs Past Simple', w: 1.1 } ] },
            { slug: 'present-perfect', pl: 'Present Perfect', w: 1.25, c: [
              { slug: 'have-has-participle', pl: 'have/has + III forma' },
              { slug: 'ever-never', pl: 'ever / never' },
              { slug: 'just-already-yet', pl: 'just / already / yet' },
              { slug: 'for-since', pl: 'for / since', w: 1.2 },
              { slug: 'pp-vs-past-simple', pl: 'Present Perfect vs Past Simple', w: 1.35 } ] },
            { slug: 'future-simple', pl: 'Future Simple (will)', c: [
              { slug: 'predictions', pl: 'przewidywania' },
              { slug: 'spontaneous', pl: 'decyzje spontaniczne' } ] },
            { slug: 'be-going-to', pl: 'be going to', c: [
              { slug: 'plans', pl: 'plany i zamiary' },
              { slug: 'vs-will', pl: 'going to vs will', w: 1.1 } ] }
          ]
        },
        {
          slug: 'modals', pl: 'Czasowniki modalne', c: [
            { slug: 'can-could', pl: 'can / could (umiejętność, prośba)' },
            { slug: 'may', pl: 'may (pozwolenie)' },
            { slug: 'must-have-to', pl: 'must / have to', w: 1.1 },
            { slug: 'mustnt-vs-dont-have-to', pl: "mustn't vs don't have to", w: 1.15 },
            { slug: 'should', pl: 'should (rady)' },
            { slug: 'would-like', pl: 'would like (grzeczne prośby)' }
          ]
        },
        {
          slug: 'structures', pl: 'Konstrukcje', c: [
            { slug: 'comparatives', pl: 'stopniowanie — comparative', w: 1.1 },
            { slug: 'superlatives', pl: 'stopniowanie — superlative' },
            { slug: 'conditional-0', pl: 'zero conditional' },
            { slug: 'conditional-1', pl: 'first conditional', w: 1.1 },
            { slug: 'conditional-2', pl: 'second conditional', scope: 'extended', note: 'poza podstawowym zakresem E8 — źródła nie są zgodne, ćwiczenie dodatkowe' },
            { slug: 'passive-voice', pl: 'strona bierna (Present/Past/Future Simple)', w: 1.1, note: 'tylko czasy proste' },
            { slug: 'reported-speech', pl: 'mowa zależna', scope: 'out', note: 'nie wchodzi w zakres egzaminu ósmoklasisty' },
            { slug: 'relative-clauses', pl: 'zdania względne (who/which/that)' },
            { slug: 'gerund-infinitive', pl: 'gerund vs bezokolicznik', w: 1.1 },
            { slug: 'imperative', pl: 'tryb rozkazujący' },
            { slug: 'too-enough', pl: 'too / enough' },
            { slug: 'so-such', pl: 'so / such', scope: 'extended', note: 'poza podstawowym zakresem E8 — ćwiczenie dodatkowe' },
            { slug: 'there-is-are', pl: 'there is / there are' }
          ]
        },
        {
          slug: 'determiners', pl: 'Określniki', c: [
            { slug: 'articles', pl: 'przedimki a/an/the' },
            { slug: 'some-any', pl: 'some / any / no' },
            { slug: 'much-many', pl: 'much / many / a lot of' },
            { slug: 'few-little', pl: '(a) few / (a) little' },
            { slug: 'countable-uncountable', pl: 'policzalne / niepoliczalne' }
          ]
        },
        {
          slug: 'nouns', pl: 'Rzeczowniki', c: [
            { slug: 'plural-irregular', pl: 'liczba mnoga nieregularna' },
            { slug: 'possessive-s', pl: 'forma dzierżawcza (’s)' },
            { slug: 'compound', pl: 'rzeczowniki złożone' },
            { slug: 'numerals', pl: 'liczebniki główne i porządkowe' }
          ]
        },
        {
          slug: 'pronouns', pl: 'Zaimki', c: [
            { slug: 'personal-object', pl: 'zaimki osobowe i dopełnieniowe' },
            { slug: 'possessives', pl: 'dzierżawcze (my/mine)' },
            { slug: 'reflexive', pl: 'zwrotne (myself)' },
            { slug: 'indefinite', pl: 'nieokreślone (somebody, anything)' },
            { slug: 'demonstratives', pl: 'wskazujące (this/that/these/those)' }
          ]
        },
        {
          slug: 'prepositions', pl: 'Przyimki', w: 1.1, c: [
            { slug: 'time', pl: 'przyimki czasu (in/on/at)' },
            { slug: 'place', pl: 'przyimki miejsca' },
            { slug: 'movement', pl: 'przyimki kierunku i ruchu' },
            { slug: 'manner', pl: 'przyimki sposobu (by, with)' },
            { slug: 'dependent', pl: 'przyimki po czasownikach/przymiotnikach', w: 1.15 }
          ]
        },
        {
          slug: 'syntax', pl: 'Składnia', c: [
            { slug: 'question-forms', pl: 'tworzenie pytań', w: 1.15 },
            { slug: 'word-order', pl: 'szyk zdania' },
            { slug: 'negation', pl: 'przeczenia' },
            { slug: 'linking-words', pl: 'spójniki i wyrażenia łączące', w: 1.1 },
            { slug: 'question-tags', pl: 'question tags', scope: 'out', note: 'nie wchodzi w zakres egzaminu ósmoklasisty' }
          ]
        },
        {
          slug: 'word-formation', pl: 'Słowotwórstwo', c: [
            { slug: 'nouns', pl: 'tworzenie rzeczowników' },
            { slug: 'adjectives', pl: 'tworzenie przymiotników' },
            { slug: 'negative-prefixes', pl: 'przedrostki przeczące (un-, im-)' }
          ]
        }
      ]
    },

    /* ---------------------------- VOCABULARY ---------------------------- */
    {
      slug: 'vocabulary', pl: 'Słownictwo', en: 'Vocabulary', icon: '📚', w: 1.0, section: 'language-use',
      /* 14 zakresów tematycznych zgodnych z wymaganiami egzaminacyjnymi
         (+ 2 kategorie przekrojowe: kolokacje i czasowniki frazowe) */
      c: [
        { slug: 'human', pl: 'Człowiek (wygląd, charakter, uczucia)' },
        { slug: 'home', pl: 'Miejsce zamieszkania' },
        { slug: 'school', pl: 'Edukacja' },
        { slug: 'work', pl: 'Praca' },
        { slug: 'family-social', pl: 'Życie prywatne' },
        { slug: 'food', pl: 'Żywienie' },
        { slug: 'shopping', pl: 'Zakupy i usługi' },
        { slug: 'travel', pl: 'Podróżowanie i turystyka' },
        { slug: 'culture', pl: 'Kultura' },
        { slug: 'sport', pl: 'Sport' },
        { slug: 'health', pl: 'Zdrowie' },
        { slug: 'science-tech', pl: 'Nauka i technika' },
        { slug: 'nature', pl: 'Świat przyrody' },
        { slug: 'society', pl: 'Życie społeczne' },
        { slug: 'collocations', pl: 'Kolokacje', w: 1.15 },
        { slug: 'phrasal-verbs', pl: 'Czasowniki frazowe', w: 1.1 }
      ]
    },

    /* ----------------------------- FUNCTIONS ---------------------------- */
    {
      slug: 'functions', pl: 'Funkcje językowe', en: 'Functions', icon: '💬', w: 1.1, section: 'functions',
      c: [
        { slug: 'greetings', pl: 'Powitania i pożegnania' },
        { slug: 'introductions', pl: 'Przedstawianie się' },
        { slug: 'requests', pl: 'Proszenie o coś' },
        { slug: 'offers', pl: 'Proponowanie pomocy' },
        { slug: 'suggestions', pl: 'Propozycje wspólnych działań', w: 1.15 },
        { slug: 'invitations', pl: 'Zapraszanie i reagowanie' },
        { slug: 'apologies', pl: 'Przepraszanie' },
        { slug: 'thanks', pl: 'Podziękowania' },
        { slug: 'congratulations', pl: 'Gratulacje i życzenia' },
        { slug: 'preferences', pl: 'Wyrażanie upodobań' },
        { slug: 'opinions', pl: 'Wyrażanie opinii' },
        { slug: 'agreement', pl: 'Zgadzanie się' },
        { slug: 'disagreement', pl: 'Niezgadzanie się' },
        { slug: 'asking-information', pl: 'Pytanie o informacje' },
        { slug: 'giving-information', pl: 'Udzielanie informacji' },
        { slug: 'advice', pl: 'Prośba o radę i doradzanie' },
        { slug: 'permission', pl: 'Pytanie o pozwolenie' },
        { slug: 'instructions', pl: 'Instrukcje i polecenia' },
        { slug: 'reactions', pl: 'Reagowanie na wiadomości', w: 1.2 }
      ]
    },

    /* ---------------------------- LANGUAGE USE --------------------------- */
    {
      slug: 'language-use', pl: 'Środki językowe', en: 'Language Use', icon: '🧩', w: 1.2, section: 'language-use',
      c: [
        { slug: 'gap-choice', pl: 'Uzupełnianie luk — wybór' },
        { slug: 'gap-open', pl: 'Uzupełnianie luk — otwarte', w: 1.15 },
        { slug: 'transformations', pl: 'Transformacje zdań', w: 1.3 },
        { slug: 'translation-fragments', pl: 'Tłumaczenie fragmentów', w: 1.2 },
        { slug: 'dialogue-completion', pl: 'Uzupełnianie dialogów' },
        { slug: 'word-building', pl: 'Słowotwórstwo w kontekście' }
      ]
    },

    /* ------------------------------ READING ------------------------------ */
    {
      slug: 'reading', pl: 'Czytanie', en: 'Reading', icon: '📖', w: 1.0, section: 'reading',
      c: [
        { slug: 'main-idea', pl: 'Główna myśl tekstu' },
        { slug: 'detail', pl: 'Szczegółowe informacje' },
        { slug: 'matching', pl: 'Dobieranie tekst–zdanie' },
        { slug: 'true-false', pl: 'Prawda / fałsz' },
        { slug: 'context-vocabulary', pl: 'Znaczenie z kontekstu' },
        { slug: 'inference', pl: 'Wnioskowanie', w: 1.1 }
      ]
    },

    /* ----------------------------- LISTENING ----------------------------- */
    {
      slug: 'listening', pl: 'Słuchanie', en: 'Listening', icon: '🎧', w: 1.0, section: 'listening',
      c: [
        { slug: 'gist', pl: 'Ogólny sens wypowiedzi' },
        { slug: 'detail', pl: 'Szczegóły wypowiedzi' },
        { slug: 'speaker-matching', pl: 'Dobieranie wypowiedzi' },
        { slug: 'numbers-times', pl: 'Liczby, ceny, godziny', w: 1.1 },
        { slug: 'intention', pl: 'Intencja mówiącego' }
      ]
    },

    /* ------------------------------ WRITING ------------------------------ */
    {
      slug: 'writing', pl: 'Pisanie', en: 'Writing', icon: '✍️', w: 1.1, section: 'writing',
      c: [
        { slug: 'task-completion', pl: 'Realizacja wszystkich elementów', w: 1.3 },
        { slug: 'organisation', pl: 'Spójność i logika' },
        { slug: 'range', pl: 'Bogactwo językowe' },
        { slug: 'accuracy', pl: 'Poprawność językowa' },
        { slug: 'conventions', pl: 'Forma wypowiedzi (e-mail/wpis)' }
      ]
    }
  ];

  /* ------------------------------ flatten ------------------------------ */
  /** @type {Record<string, any>} */
  const byId = Object.create(null);
  const all = [];

  /**
   * scope — czy zagadnienie wchodzi w zakres egzaminu ósmoklasisty:
   *   'core'     – tak, ćwiczymy domyślnie
   *   'extended' – źródła nie są zgodne albo jest to materiał ponadprogramowy;
   *                dostępne jako ćwiczenie dodatkowe, poza domyślnym treningiem
   *   'out'      – nie wchodzi w zakres; nie pojawia się w treningu ani w symulacji
   * Dziedziczy się w dół drzewa i jest konfigurowalne (patrz EXAM_CONFIG.scopeRules).
   */
  function walk(nodes, parentId, depth, inheritedWeight, section, inheritedScope) {
    return nodes.map((raw) => {
      const id = parentId ? parentId + '.' + raw.slug : raw.slug;
      const w = raw.w != null ? raw.w : inheritedWeight;
      const scope = raw.scope || (inheritedScope === 'core' ? 'core' : inheritedScope);
      const node = {
        id,
        slug: raw.slug,
        pl: raw.pl,
        en: raw.en || raw.pl,
        icon: raw.icon || null,
        depth,
        parentId: parentId || null,
        examWeight: w,
        examSection: raw.section || section || null,
        scope,
        note: raw.note || null,
        childIds: [],
        isArea: depth === 0,
        needsOfficialVerification: true
      };
      byId[id] = node;
      all.push(node);
      if (raw.c && raw.c.length) {
        node.childIds = walk(raw.c, id, depth + 1, w, node.examSection, scope).map((n) => n.id);
      }
      return node;
    });
  }
  const areas = walk(TREE, null, 0, 1, null, 'core');

  function get(id) { return byId[id] || null; }
  function children(id) { const n = get(id); return n ? n.childIds.map(get) : []; }
  function ancestors(id) {
    const out = []; let n = get(id);
    while (n && n.parentId) { n = get(n.parentId); if (n) out.push(n); }
    return out;
  }
  function selfAndAncestors(id) { const n = get(id); return n ? [n].concat(ancestors(id)) : []; }
  function descendants(id) {
    const out = []; const stack = [id];
    while (stack.length) {
      const cur = get(stack.pop()); if (!cur) continue;
      cur.childIds.forEach((c) => { out.push(get(c)); stack.push(c); });
    }
    return out;
  }
  function leaves(id) {
    const d = descendants(id).filter((n) => n.childIds.length === 0);
    return d.length ? d : (get(id) ? [get(id)] : []);
  }
  function areaOf(id) {
    const chain = selfAndAncestors(id);
    return chain.length ? chain[chain.length - 1] : null;
  }
  function label(id) { const n = get(id); return n ? n.pl : id; }
  /** Zakres egzaminacyjny węzła (z dziedziczeniem). */
  function scopeOf(id) { const n = get(id); return n ? (n.scope || 'core') : 'core'; }
  /** Czy ćwiczymy to zagadnienie w domyślnym treningu / symulacji egzaminu? */
  function inScope(id, opts) {
    const s = scopeOf(id);
    if (s === 'core') return true;
    if (s === 'extended') return !!(opts && opts.includeExtended);
    return false;
  }
  const SCOPE_LABELS = {
    core: null,
    extended: { pl: 'materiał dodatkowy', chip: 'warn', tip: 'Poza podstawowym zakresem E8 — źródła nie są zgodne. Nie wchodzi do codziennego treningu.' },
    out: { pl: 'poza zakresem E8', chip: 'bad', tip: 'To zagadnienie nie jest sprawdzane na egzaminie ósmoklasisty — nie zabieramy na nie Twojego czasu.' }
  };
  /** Human readable breadcrumb, e.g. "Gramatyka › Czasy › Present Perfect › for / since" */
  function path(id) { return selfAndAncestors(id).reverse().map((n) => n.pl).join(' › '); }

  global.E8 = global.E8 || {};
  global.E8.skills = {
    TREE, all, areas, byId, SCOPE_LABELS,
    get, children, ancestors, selfAndAncestors, descendants, leaves, areaOf, label, path, scopeOf, inScope,
    ids: Object.keys(byId),
    AREA_IDS: areas.map((a) => a.id)
  };
})(typeof window !== 'undefined' ? window : globalThis);
