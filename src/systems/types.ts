/** Wspólne typy danych gry. Klucze odpowiadają dokładnie polom w src/data/*.json. */

import type { LocalizedList, LocalizedText } from './i18n';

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
  /** Numer rozdziału gry (0 = Wstęp). */
  unit: number;
  /** Temat słownictwa, np. "clothes". */
  topic: string;
  /** Poziom trudności (1 = podstawowy, 2 = trudniejszy). */
  level: number;
  /** Nazwa pliku ikony w public/assets lub null, gdy ikony nie ma. */
  icon: string | null;
  /** Liczba mnoga (np. „headphones”); potrzebne w kopalni do this/these (W-94). */
  plural?: boolean;
  /** Rzecz lub osoba, która pasuje do this/that/these/those (W-117). */
  thing?: boolean;
}

/** Zawartość pliku src/data/words.json. */
export interface WordsData {
  version: number;
  words: Word[];
}

/**
 * Liczby i progi kopalni z `src/data/mine.json` (W-94, W-95).
 * Wszystkie wartości zmienia się tutaj, nie w kodzie scen.
 */
export interface MineStrikeData {
  /** Przelot znacznika z brzegu na brzeg paska na pierwszej złotej żyle (ms). */
  sweepMs: number;
  /** O tyle krócej na każdej następnej złotej żyle (ms). */
  fasterMs: number;
  /** Szybciej już nie będzie (ms). */
  fastestMs: number;
  /** Połowa szerokości złotego pola; cały pasek to 1. */
  perfectHalf: number;
  /** Połowa szerokości pola „dobrze”, razem ze złotym w środku. */
  goodHalf: number;
  /** O ile trafienie zbliża do zguby Czekusia. */
  perfectDig: number;
  goodDig: number;
  /** Tyle trzeba uzbierać, żeby ją odkopać. */
  digToFind: number;
}

export interface MineData {
  version: number;
  /** Liczba skał na poziomach 1–10. */
  rocks: number;
  /** Liczba skał od poziomu `deepFrom`. */
  rocksDeep: number;
  /** Od tego poziomu są 4 skały. */
  deepFrom: number;
  /** Poziomy z this/that/these/those (włącznie). */
  demonstrativeFrom: number;
  demonstrativeTo: number;
  /** Od tego rozdziału gry kopalnia ćwiczy this/that/these/those (W-117). */
  demonstrativeFromChapter: number;
  /** Od tego poziomu błędne skały pochodzą z tego samego tematu. */
  topicFrom: number;
  /** Od tego poziomu działa lampa z limitem `lampSeconds`. */
  lampFrom: number;
  lampSeconds: number;
  /** Od tego poziomu na zmianę słowa i zdania z luką. */
  sentenceFrom: number;
  sentenceSeconds: number;
  /** Co ile poziomów jest „Złota żyła!”. */
  goldEvery: number;
  goldMultiplier: number;
  /** Uderzenie w środek po dobrej odpowiedzi na złotej żyle (W-196). */
  strike: MineStrikeData;
  /** Po tylu pęknięciach strop się wali. */
  cracksToCollapse: number;
  /** Przez ile dzielimy rudę przy zawaleniu (2 = traci połowę). */
  collapseDivisor: number;
  /** Pomylone słowo wraca po `missedReturnMin`–`missedReturnMax` poziomach. */
  missedReturnMin: number;
  missedReturnMax: number;
  /** Ile sekund widać poprawną parę po złej skale (min. 2 s, W-94). */
  wrongFeedbackSeconds: number;
  /** Co ile poziomów odblokowuje się przystanek windy. */
  stopsEvery: number;
  /** Przejście poziomu `medalBronze` daje brązowy medal itd. */
  medalBronze: number;
  medalSilver: number;
  medalGold: number;
  /** Ile opanowanych słówek rozdziału potrzeba do złotego medalu. */
  goldMasteredWords: number;
  /** Warsztat przy kopalni: ceny, poziomy i wartości ulepszeń (W-111). */
  workshop: WorkshopData;
}

/** Jedno ulepszenie w warsztacie — ceny kolejnych poziomów i wartości. */
export interface WorkshopUpgradePrices {
  /** Cena każdego kolejnego poziomu; długość = liczba poziomów. */
  prices: number[];
}

export interface WorkshopPickaxeData extends WorkshopUpgradePrices {
  /** Dodatkowy procent rudy dla poziomu 0, 1, 2, 3 (0, 25, 50, 100). */
  orePercent: number[];
}

export interface WorkshopLampData extends WorkshopUpgradePrices {
  /** Dodatkowe sekundy na słowo dla kolejnych poziomów. */
  wordBonusSeconds: number[];
  /** Dodatkowe sekundy na zdanie dla kolejnych poziomów. */
  sentenceBonusSeconds: number[];
}

export interface WorkshopSupportData extends WorkshopUpgradePrices {
  /** Pęknięcia do zawalenia dla kolejnych poziomów (3, 4, 5). */
  cracks: number[];
}

/** Liczby warsztatu z `mine.json` (W-111). */
export interface WorkshopData {
  /** Ile opanowanych słówek (ze wszystkich rozdziałów) wymaga najwyższy poziom każdego ulepszenia. */
  masteredWordsForTop: number;
  pickaxe: WorkshopPickaxeData;
  lamp: WorkshopLampData;
  support: WorkshopSupportData;
}

/** Kupione poziomy trzech ulepszeń (0 = brak, W-111). */
export interface MineUpgrades {
  pickaxe: number;
  lamp: number;
  support: number;
}

/** Jedna komora w kopalni: rysunek 76×58, gdzie znak = kolor (W-108). */
export interface MineRoom {
  id: string;
  /** Ostatnia cyfra poziomu, do której należy komora (0–9). */
  levelDigit: number;
  rows: string[];
}

/** Zawartość pliku `src/data/mineRooms.json` (W-108). */
export interface MineRoomsData {
  version: number;
  width: number;
  height: number;
  /** Stałe kolory znaków: `#rrggbb`. */
  palette: Record<string, string>;
  /** Znaki kolorowane z krainy, np. `L` → `rock.0`, `n` → `next.ore.0`. */
  biomePalette: Record<string, string>;
  rooms: MineRoom[];
}

/** Rysunki warsztatu z `workshopArt.json` (W-111). */
export interface WorkshopArtData {
  version: number;
  width: number;
  height: number;
  palette: Record<string, string>;
  /** Kolory metalu `1` i `2` dla poziomów 0 (żelazo), 1 (brąz), 2 (srebro), 3 (złoto), 4 (diament), 5 (rubin). */
  materials: Array<Record<'1' | '2', string>>;
  art: {
    pickaxe: string[];
    lamp: string[];
    support: string[];
  };
  /** Osobny rysunek dla wybranych poziomów (W-178); bez wpisu zostaje rysunek z `art`. */
  levelArt: Partial<Record<'pickaxe' | 'lamp' | 'support', Record<string, string[]>>>;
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
  /** Numer rozdziału gry (0 = Wstęp). */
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
  /** Nazwa w językach gry, np. `{ "pl": "Śluz", "en": "Slime" }`. */
  name: LocalizedText;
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
   * Śmieszne okrzyki w językach gry; po trafieniu losujemy jeden z listy.
   * Angielskie zaczynają się tagiem emocji w nawiasach kwadratowych, np.
   * `"[excited] Squish!"` — Seed-TTS czyta taki tag jako polecenie aktorskie
   * i nie wypowiada go na głos. W dymku tag jest ukrywany (`stripAudioTags`).
   * Polskie okrzyki są bez tagów (to tłumaczenia pokazywane pod angielskim).
   */
  cries: LocalizedList;
  /**
   * Płeć głosu, którym wróg mówi po polsku:
   * "female" dla małych i szybkich potworów, "male" dla dużych i ciężkich.
   */
  voice: EnemyVoice;
  /**
   * Śmieszne kwestie, które wróg mówi po trafieniu, w językach gry.
   * Każda to jedno krótkie zdanie (max 50 znaków bez tagu) poprzedzone tagiem
   * emocji, np. `"[sad] Rozpływam się ze wstydu... glup..."`. Wersje językowe
   * mają te same numery i tagi emocji.
   */
  hitLines: LocalizedList;
  /**
   * Śmieszne przechwałki, które wróg mówi po tym, jak w swojej turze odbierze
   * bohaterowi serce. Dokładnie 8 kwestii w każdym języku, każda z tagiem
   * emocji na początku i najwyżej 60 znaków bez tagu.
   */
  tauntLines: LocalizedList;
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
  /** Napisy do dymku komiksowego w językach gry, np. „BONK!”. */
  comicWords: LocalizedList;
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
  /** Nazwa karty w językach gry, np. `{ "pl": "Podwójny atak", "en": "Double Strike" }`. */
  name: LocalizedText;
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
  /** Jakość z kuźni: 1 brąz, 2 srebro, 3 złoto. Brak = zwykła karta, nie ma jej w deck.json. */
  quality?: 1 | 2 | 3;
}

/** Zawartość pliku src/data/deck.json. */
export interface DeckData {
  version: number;
  /** Id kart w talii startowej, w kolejności przed tasowaniem. */
  startingDeck: string[];
  cards: DeckCard[];
}

/** Jedna mini gra na ekranie wyboru (W-97). Nowa gra = wpis w games.json. */
export interface GameEntry {
  /** Identyfikator gry, np. "arena" albo "mine". */
  id: string;
  /** Klucz tytułu pola w texts.json, np. "menu.arena". */
  titleKey: string;
  /** Klucz napisu z rekordem/podpisem pod tytułem. */
  detailKey: string;
  /** Ścieżka obrazka karty względem `public/assets/` (kafelek Kenney). */
  icon: string;
  /** Klucz napisu na przycisku; domyślnie „Graj”. */
  playKey: string;
  /** Które lekcje zestawu otwierają grę (W-184): jedna, wszystkie albo żadna. */
  lock: 'first' | 'all' | null;
  /** Lekcje z innych zestawów, których gra też wymaga: numer zestawu i id lekcji (W-188). */
  lockExtra: Record<string, string[]>;
}

/** Zawartość pliku src/data/games.json. */
export interface GamesData {
  version: number;
  games: GameEntry[];
}

/** Rodzaj drzewa na mapie wyspy (W-113). Części rysuje `worldMapArt.ts`. */
export type WorldTreeKind = 'tallGreen' | 'tallGold' | 'smallGreen' | 'smallGold' | 'round';

/** Jedno drzewo z worldTrees.json: rodzaj, x lewej krawędzi i y stopy (wiersz pod pniem). */
export interface WorldTree {
  kind: WorldTreeKind;
  x: number;
  y: number;
}

/** Zawartość pliku src/data/worldTrees.json — wpis `[rodzaj, x, y]`. */
export interface WorldTreesData {
  version: number;
  trees: Array<[WorldTreeKind, number, number]>;
}

/** Jedna osoba widowni areny: [x w segmencie, y, numer koszuli, numer wyglądu]. */
export type ArenaCrowdEntry = [number, number, number, number];

/** Zawartość pliku src/data/arenaArt.json (W-114). */
export interface ArenaArtData {
  version: number;
  /** Szerokość segmentu muru w dużych pikselach. */
  width: number;
  /** Od którego wiersza powtarza się ciemna podłoga pod kartami. */
  repeatFromRow: number;
  palette: Record<string, string>;
  shirts: string[];
  /** Pary [skóra, włosy] dla widowni. */
  looks: Array<[string, string]>;
  outline: string;
  crowd: ArenaCrowdEntry[];
  rows: string[];
}

/** Forma zdania w kuźni; każda drużyna kuje inną (W-125). */
export type SentenceForm = 'statement' | 'negative' | 'question';

/** Jedno zdanie do ułożenia w kuźni z `forgeSentences.json` (W-123). */
export interface ForgeSentence {
  id: string;
  /** Numer rozdziału gry (0 = Wstęp). */
  unit: number;
  form: SentenceForm;
  en: string;
  pl: string;
  /** Żużel: słowo, które nie pasuje do zdania (W-126). */
  extra: string;
  /** Id słówek z words.json, które to zdanie ćwiczy (W-131). */
  words: string[];
  /** Lekcje Szkoły o gramatyce tego zdania; bez nich gra o nie nie pyta (W-188). */
  lessons: string[];
  /** Inne poprawne kolejności tych samych słów. */
  alt?: string[];
  /** Pierwsze słowo zawsze ma wielką literę (imię albo „I”). */
  properStart?: boolean;
}

export interface ForgeSentencesData {
  version: number;
  sentences: ForgeSentence[];
}

/** Liczby jednej jakości karty (brąz, srebro, złoto; W-128). */
export interface ForgeQualityData {
  id: 'bronze' | 'silver' | 'gold';
  /** Cena w rudzie; pobierana dopiero po udanym kuciu. */
  cost: number;
  /** Ile gorących zdań trzeba (z hartowaniem). */
  hotNeeded: number;
  baseSeconds: number;
  wordSeconds: number;
  slag: boolean;
  /** Płytki bez wielkiej litery na początku i znaku na końcu. */
  plainTiles: boolean;
}

/** Rozbudowa kuźni: ceny poziomów i wartości dla poziomu 0, 1, 2… (W-130). */
export interface ForgeUpgradesData {
  masteredWordsForTop: number;
  hearth: { prices: number[]; timePercent: number[] };
  bellows: { prices: number[]; uses: number[] };
}

/** Kupione poziomy rozbudowy kuźni (0 = brak). */
export interface ForgeUpgrades {
  hearth: number;
  bellows: number;
}

/** Zawartość pliku `src/data/forge.json` (W-101). */
export interface ForgeData {
  /** Ile wykutych kart wchodzi samo do talii startowej i którą kartę zastępują (W-161). */
  deckSlots: number;
  replacedCard: string;
  version: number;
  sentencesPerForging: number;
  /** Ile zdań z listy powtórek może trafić do jednego kucia. */
  maxFromRetry: number;
  retryLimit: number;
  recentLimit: number;
  /** Jaką część ciepła zabiera pomyłka (0,2 = 20%). */
  mistakeHeatLoss: number;
  /** Po tylu pomyłkach w jednym miejscu świeci dobra płytka. */
  mistakesToHint: number;
  forms: Record<FactionId, SentenceForm>;
  qualities: ForgeQualityData[];
  startingBronze: string[];
  albumOrder: Record<FactionId, string[]>;
  upgrades: ForgeUpgradesData;
  /** Ile kart danej jakości daje medal kuźni. */
  medalCards: number;
}

/** Zawartość pliku src/data/texts.json — wszystkie napisy interfejsu. */
export interface TextsData {
  version: number;
  /** Klucz napisu (np. "battle.won") → tekst w językach gry, z miejscami {n}. */
  texts: Record<string, LocalizedText>;
}
