/** Wspólne typy danych gry. Klucze odpowiadają dokładnie polom w src/data/*.json. */

/**
 * Jedno słówko z words.json.
 * Pytania PL→EN i EN→PL są generowane z tych pól w questions.ts.
 */
export interface Word {
  /** Unikalne id słówka, np. "jacket". */
  id: string;
  /** Słowo po angielsku, np. "jacket". */
  en: string;
  /** Tłumaczenie po polsku, np. "kurtka". */
  pl: string;
  /** Rozdział podręcznika Stay Brainy 4 (0 = Welcome). */
  unit: number;
  /** Temat słownictwa, np. "clothes". */
  topic: string;
  /** Poziom trudności (1 = podstawowy, 2 = trudniejszy). */
  level: number;
  /** Nazwa pliku ikony w public/assets lub null, gdy ikony nie ma. */
  icon: string | null;
}

/** Zawartość pliku src/data/words.json. */
export interface WordsData {
  version: number;
  words: Word[];
}

/** Trzy błędne odpowiedzi zdania, zawsze różne od poprawnej. */
export type WrongAnswers = [string, string, string];

/**
 * Jedno zdanie z luką z sentences.json (typ „uzupełnij zdanie”).
 */
export interface Sentence {
  /** Unikalne id zdania, np. "s-01". */
  id: string;
  /** Zdanie z dokładnie jedną luką zapisaną jako ___. */
  text: string;
  /** Poprawna odpowiedź na lukę. */
  answer: string;
  /** Trzy błędne odpowiedzi, każda inna od poprawnej i od siebie. */
  wrong: WrongAnswers;
  /** Tłumaczenie zdania po polsku. */
  pl: string;
  /** Rozdział podręcznika Stay Brainy 4 (0 = Welcome). */
  unit: number;
  /** Zagadnienie gramatyczne, np. "possessive adjectives". */
  grammar: string;
}

/** Zawartość pliku src/data/sentences.json. */
export interface SentencesData {
  version: number;
  sentences: Sentence[];
}

/**
 * Płeć głosu wroga. Rozróżnienie jest potrzebne, bo lokalne głosy polskie
 * (np. Microsoft Adam i Paulina) prawie nie reagują na zmianę wysokości,
 * a różnica męski/żeński jest słyszalna od razu.
 */
export type EnemyVoice = 'male' | 'female';

/** Rodzaj akcji wroga w turze wroga. */
export type EnemyActionType = 'attack' | 'block' | 'strong';

/**
 * Jedna akcja wroga z listy `actions` w enemies.json. Wróg wykonuje je po
 * kolei w pętli: „attack” to zwykły cios (miecz), „block” to obrona (wróg
 * dostaje tarczę na następną turę gracza), „strong” to mocny cios (czaszka).
 */
export interface EnemyAction {
  type: EnemyActionType;
  /** Obrażenia (attack/strong) albo punkty tarczy wroga (block). */
  value: number;
}

/**
 * Jeden wróg z enemies.json.
 * Kolejność wpisów to kolejność walk w runie: pierwszy jest najsłabszy.
 */
export interface Enemy {
  /** Unikalne id, np. "slime". Z niego robi się klucz tekstury w Phaserze. */
  id: string;
  /** Nazwa po polsku, pokazywana nad paskiem życia, np. "Śluz". */
  name: string;
  /** Nazwa po angielsku (W-83), używana przy ustawieniu `cardLang = 'en'`. */
  nameEn?: string;
  /** Ścieżka grafiki względem `public/assets/`, np. "kenney-tiny-dungeon/Tiles/tile_0108.png". */
  sprite: string;
  /** Życie wroga: 1–6. */
  hp: number;
  /**
   * Identyfikator głosu Seed-TTS 3.0 (np. "multi_male_gollum_v3_uranus_bigtts").
   * Z tego głosu skrypt `scripts/generate-voices.mjs` nagrywa kwestie wroga
   * do `public/assets/voices/<id>/`. `voice` i `voicePitch`/`voiceRate` zostają
   * wyłącznie jako awaryjny głos przeglądarki (Web Speech API), gdy pliku brak.
   */
  voiceId: string;
  /** Wysokość głosu przy okrzyku (Web Speech API: 0 = bardzo grubo, 2 = piskliwie). */
  voicePitch: number;
  /** Tempo okrzyku (1 = normalnie, więcej = szybciej). */
  voiceRate: number;
  /**
   * Śmieszne okrzyki po angielsku; po trafieniu losujemy jeden z listy.
   * Każdy zaczyna się tagiem emocji w nawiasach kwadratowych, np.
   * `"[excited] Squish!"` — Seed-TTS czyta taki tag jako polecenie aktorskie
   * i nie wypowiada go na głos. W dymku tag jest ukrywany (`stripAudioTags`).
   */
  cries: readonly string[];
  /**
   * Polskie tłumaczenia okrzyków z `cries` — ta sama długość i kolejność.
   * Dymek pokazuje okrzyk po angielsku i pod nim tłumaczenie, żeby dziecko
   * wiedziało, co wróg właśnie powiedział. Tłumaczenia nie mają tagów emocji.
   */
  criesPl: readonly string[];
  /**
   * Płeć głosu, którym wróg mówi po polsku:
   * "female" dla małych i szybkich potworów, "male" dla dużych i ciężkich.
   */
  voice: EnemyVoice;
  /**
   * Śmieszne kwestie po polsku, które wróg mówi po trafieniu.
   * Każda to jedno krótkie zdanie (max 50 znaków bez tagu) poprzedzone tagiem
   * emocji, np. `"[sad] Rozpływam się ze wstydu... glup..."`.
   */
  hitLinesPl: readonly string[];
  /**
   * Angielskie wersje kwestii po trafieniu (W-79) — te same numery i tagi
   * emocji co `hitLinesPl`, proste zdania na poziomie A1.
   */
  hitLinesEn: readonly string[];
  /**
   * Śmieszne polskie przechwałki, które wróg mówi po tym, jak w swojej turze
   * odbierze bohaterowi serce. Dokładnie 8 kwestii, każda z tagiem emocji
   * na początku i najwyżej 60 znaków bez tagu (np. `"[confident] Ha! Jestem mistrzem!"`).
   */
  tauntLinesPl: readonly string[];
  /**
   * Angielskie wersje przechwałek (W-79) — te same numery i tagi emocji
   * co `tauntLinesPl`, proste zdania na poziomie A1.
   */
  tauntLinesEn: readonly string[];
  /**
   * Lista akcji, które wróg wykonuje po kolei w pętli, jedna na koniec każdej
   * tury gracza. Np. Nietoperz: [atak 1, atak 1, atak 2].
   */
  actions: readonly EnemyAction[];
}

/** Zawartość pliku src/data/enemies.json. */
export interface EnemiesData {
  version: number;
  enemies: Enemy[];
}

/** Śmieszny efekt po trafieniu wroga (animacja w scenie walki). */
export type HitEffectId = 'squash' | 'stars' | 'comic' | 'flight';

/** Zawartość pliku src/data/effects.json. */
export interface EffectsData {
  version: number;
  /** Dostępne efekty; scena potrafi odegrać każdy z tej listy. */
  effects: HitEffectId[];
  /** Napisy do dymku komiksowego, np. „BONK!”. */
  comicWords: string[];
}

/** Trzy frakcje kart — każda ma własny styl walki. */
export type FactionId = 'kowale' | 'kupcy' | 'straznicy';

/**
 * Efekt karty, który dzieje się po poprawnej odpowiedzi.
 * `damage` dodaje obrażenia, `heart` leczy, `shield` daje tarczę,
 * `draw` dobiera karty.
 */
export type CardEffectType = 'damage' | 'heart' | 'shield' | 'draw';

export interface CardEffect {
  type: CardEffectType;
  /** O ile punktów działa efekt (np. 1 = jedno serce). */
  value: number;
}

/**
 * Kafelek grafiki karty z paczek Kenney.
 * `set` mówi, z której paczki, `tile` to numer pliku tile_XXXX.png.
 */
export interface CardArt {
  set: 'dungeon' | 'town';
  /** Numer kafelka 16×16 z paczki (patrz public/assets). */
  tile: number;
}

/** Jedna karta z deck.json (cios, tarcza, leczenie albo dobieranie). */
export interface DeckCard {
  /** Unikalne id karty, np. "cios". Talia startowa podaje te id. */
  id: string;
  /** Nazwa po polsku widoczna na karcie, np. "Podwójny cios". */
  name: string;
  /** Nazwa po angielsku (W-83), używana przy ustawieniu `cardLang = 'en'`. */
  nameEn?: string;
  faction: FactionId;
  /** Grafika karty: kafelek Kenney albo null, gdy rysujemy ją w Phaser Graphics. */
  art: CardArt | null;
  /** Obrażenia zadawane wrogowi po poprawnej odpowiedzi. */
  damage: number;
  /** Efekt po poprawnej odpowiedzi albo null, gdy karta tylko bije. */
  effect: CardEffect | null;
  /**
   * Bonus sojuszu: dodatkowy efekt, gdy w tej samej turze zagrano już
   * inną kartę tej frakcji. Null = karta nie ma bonusu.
   */
  ally: CardEffect | null;
}

/** Zawartość pliku src/data/deck.json. */
export interface DeckData {
  version: number;
  /** Id kart w talii startowej, w kolejności przed tasowaniem. */
  startingDeck: string[];
  cards: DeckCard[];
}

/** Zawartość pliku src/data/texts.json — wszystkie napisy interfejsu. */
export interface TextsData {
  version: number;
  /** Klucz napisu (np. "battle.won") → tekst z miejscami {n}. */
  texts: Record<string, string>;
}
