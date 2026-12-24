/**
 * Mini gra Kopalnia — sama logika bez Phasera (W-94, W-95, W-96).
 *
 * Gracz widzi polskie słowo (albo zdanie z luką) i skały z angielskimi napisami;
 * dokładnie jedna skała jest dobra. Dobra skała daje rudę i schodzi poziom niżej,
 * zła pęka strop. Po trzecim pęknięciu strop się wali i zostaje połowa rudy
 * (zaokrąglenie na korzyść gracza). Winda kończy wyprawę z całą rudą.
 *
 * Wszystkie liczby są w `src/data/mine.json`, losowanie idzie przez `rng.ts`.
 * Czysty TypeScript — da się testować w Vitest.
 */

import { pickChapterGroup } from './chapters';
import { pickChapterWord } from './difficulty';
import type { Rng } from './rng';
import type { MineData, MineUpgrades, Sentence, Word } from './types';
import type { WordProgressMap } from './wordStages';
import { countMasteredWords } from './wordStages';
import { createEmptyUpgrades } from './workshop';

/** Konfiguracja kopalni; `orePercent` dodaje warsztat po ulepszeniu kilofa (W-111). */
export type MineConfig = MineData & { readonly orePercent?: number };

export type MineStatus = 'active' | 'elevator' | 'collapsed';
export type MineRoundKind = 'word' | 'sentence';
export type Proximity = 'near' | 'far';
export type Demonstrative = 'this' | 'that' | 'these' | 'those';

/** Medal zdobyty w kopalni; kolejność od najsłabszego. */
export const MEDALS = ['none', 'bronze', 'silver', 'gold'] as const;
export type Medal = (typeof MEDALS)[number];

/** Postęp kopalni w jednym rozdziale: rekord, przystanki i medal (W-118). */
export interface MineChapterState {
  /** Najgłębszy przebyty poziom (0 = jeszcze nie było wyprawy). */
  deepestLevel: number;
  /** Odblokowane na stałe przystanki windy (5, 10, 15…). */
  stops: number[];
  /** Najlepszy zdobyty medal — nie da się go stracić. */
  bestMedal: Medal;
}

/** Część wspólna dla wszystkich rozdziałów: ruda i warsztat (W-118). */
export interface MineSharedState {
  /** Zebrana ruda, która czeka na wydanie w warsztacie (W-101, W-111). */
  ore: number;
  /** Kupione poziomy kilofa, lampy i podpory (W-111). */
  upgrades: MineUpgrades;
}

/** Kopalnia widziana z jednego rozdziału — na tym pracuje wyprawa i warsztat. */
export type MineSaveState = MineChapterState & MineSharedState;

/** Trwały postęp kopalni w `SaveData`: wspólna ruda i osobne rozdziały (W-95, W-118). */
export interface MineSave extends MineSharedState {
  /** Numer rozdziału → postęp; brak wpisu = jeszcze nie było wyprawy. */
  chapters: Record<string, MineChapterState>;
}

export function createEmptyMineSave(): MineSave {
  return { ore: 0, upgrades: createEmptyUpgrades(), chapters: {} };
}

export function createEmptyMineState(): MineSaveState {
  return {
    deepestLevel: 0,
    stops: [],
    ore: 0,
    bestMedal: 'none',
    upgrades: createEmptyUpgrades(),
  };
}

/** Postęp wybranego rozdziału razem ze wspólną rudą i warsztatem. */
export function mineForChapter(save: MineSave, chapter: number): MineSaveState {
  return {
    ...createEmptyMineState(),
    ...save.chapters[String(chapter)],
    ore: save.ore,
    upgrades: save.upgrades,
  };
}

/** Odkłada postęp rozdziału do zapisu; inne rozdziały zostają bez zmian. */
export function withMineChapter(save: MineSave, chapter: number, mine: MineSaveState): MineSave {
  const { deepestLevel, stops, bestMedal, ore, upgrades } = mine;
  return {
    ore,
    upgrades,
    chapters: { ...save.chapters, [String(chapter)]: { deepestLevel, stops, bestMedal } },
  };
}

export function isMedal(value: unknown): value is Medal {
  return typeof value === 'string' && (MEDALS as readonly string[]).includes(value);
}

export interface MineRock {
  /** Napis na skale: angielskie słowo albo wyrażenie z this/that/these/those. */
  readonly label: string;
  readonly correct: boolean;
}

/** Jedno pytanie w kopalni: słowo albo zdanie z luką. */
export interface MineRound {
  readonly level: number;
  readonly kind: MineRoundKind;
  /** Id słówka z words.json (tylko rundy ze słowem); do zapisu stopnia W-96. */
  readonly wordId: string | null;
  readonly sentenceId: string | null;
  /** Co widzi gracz na górze: polskie słowo albo zdanie z `___`. */
  readonly prompt: string;
  /** Poprawna odpowiedź (pełny napis dobrej skały). */
  readonly answer: string;
  /** Czy słowo jest w liczbie mnogiej (W-94, pole `plural`). */
  readonly plural: boolean;
  /** Wybrane this/that/these/those na poziomach 6–10 albo null. */
  readonly demonstrative: Demonstrative | null;
  /** Podpowiedź „tu, blisko” / „tam, daleko” na poziomach 6–10 albo null. */
  readonly proximity: Proximity | null;
  readonly rocks: readonly MineRock[];
  /** Limit czasu w sekundach (lampa 10 s, zdanie 20 s) albo null bez limitu. */
  readonly timeLimitSeconds: number | null;
}

/** Pomylone słowo, które ma wrócić w tej samej wyprawie po kilku poziomach. */
export interface MissedWord {
  readonly wordId: string;
  readonly dueLevel: number;
}

export interface MineRun {
  readonly status: MineStatus;
  readonly startLevel: number;
  readonly level: number;
  /** Najgłębszy poziom przebyty w tej wyprawie (do rekordu W-95). */
  readonly deepestLevel: number;
  /** Ruda zdobyta w tej wyprawie (po zawaleniu już połowa). */
  readonly ore: number;
  readonly cracks: number;
  /** Bieżące pytanie; null po zakończeniu wyprawy. */
  readonly round: MineRound | null;
  readonly missed: readonly MissedWord[];
  readonly lastWordId: string | null;
  readonly lastSentenceId: string | null;
}

export interface MineContext {
  readonly config: MineData;
  /** Wybrany rozdział; `words` i `sentences` zawierają go i wcześniejsze (W-117). */
  readonly chapter: number;
  readonly words: readonly Word[];
  readonly sentences: readonly Sentence[];
  readonly progress: WordProgressMap;
  readonly rng: Rng;
}

export interface MineAnswerResult {
  readonly run: MineRun;
  readonly correct: boolean;
  /** Ruda zdobyta w tym ruchu (0 przy złej skale). */
  readonly oreGained: number;
  /** Czy trafiono „Złotą żyłę!” (poziom 5, 10, 15…). */
  readonly golden: boolean;
  /** Indeks dobrej skały w odgadniętym pytaniu (do pokazania pary po pudle). */
  readonly correctIndex: number;
  readonly correctLabel: string;
  /** Id słówka odpowiedzi (tylko gdy pytanie było słowem). */
  readonly wordId: string | null;
  readonly sentenceId: string | null;
  readonly collapsed: boolean;
}

/** Poziom, od którego są 4 skały zamiast 3. */
function rocksForLevel(level: number, config: MineData): number {
  return level >= config.deepFrom ? config.rocksDeep : config.rocks;
}

/** Limit czasu dla pytania danego rodzaju. */
export function timeLimitForLevel(
  level: number,
  kind: MineRoundKind,
  config: MineData,
): number | null {
  if (kind === 'sentence') {
    return level >= config.sentenceFrom ? config.sentenceSeconds : null;
  }
  return level >= config.lampFrom ? config.lampSeconds : null;
}

/** Czy poziom daje „Złotą żyłę!” (5, 10, 15…). */
export function isGoldenLevel(level: number, config: MineData): boolean {
  return level >= 1 && Number.isInteger(level) && level % config.goldEvery === 0;
}

/** Ile rudy daje następna skała na tym poziomie (z mnożnikiem złotej żyły i kilofa). */
export function oreForLevel(
  level: number,
  config: MineData,
  orePercent = (config as MineConfig).orePercent ?? 0,
): number {
  if (!Number.isFinite(level) || level < 1) return 0;
  const rounded = Math.floor(level);
  const base = rounded * (isGoldenLevel(rounded, config) ? config.goldMultiplier : 1);
  const bonus = Number.isFinite(orePercent) ? Math.max(0, orePercent) : 0;
  // Zaokrąglenie w górę na korzyść gracza (W-111).
  return Math.ceil((base * (100 + bonus)) / 100);
}

export function demonstrativeFor(plural: boolean, proximity: Proximity): Demonstrative {
  if (proximity === 'near') return plural ? 'these' : 'this';
  return plural ? 'those' : 'that';
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function shuffleRocks(
  rng: Rng,
  correct: string,
  wrong: readonly string[],
): MineRock[] {
  const rocks: MineRock[] = [
    { label: correct, correct: true },
    ...wrong.map((label) => ({ label, correct: false })),
  ];
  return rng.shuffle(rocks);
}

/** Wybiera słowo: najpierw pomylone, którym minął termin powrotu, potem losowo z wagami. */
function selectWord(
  context: MineContext,
  level: number,
  lastWordId: string | null,
  missed: readonly MissedWord[],
): { word: Word; missed: MissedWord[]; returned: boolean } {
  const { words, chapter, progress, rng } = context;
  if (words.length === 0) {
    throw new RangeError('mine: pusta lista słówek');
  }

  const ids = new Set(words.map((word) => word.id));
  const due = missed
    .filter((entry) => ids.has(entry.wordId) && entry.dueLevel <= level && entry.wordId !== lastWordId)
    .sort((a, b) => a.dueLevel - b.dueLevel);

  const dueEntry = due[0];
  if (dueEntry !== undefined) {
    const word = words.find((item) => item.id === dueEntry.wordId)!;
    return {
      word,
      missed: missed.filter((entry) => entry !== dueEntry),
      returned: true,
    };
  }

  const excluded = missed
    .map((entry) => entry.wordId)
    .filter((id) => ids.has(id));
  const excludeIds = lastWordId === null ? excluded : [...excluded, lastWordId];
  let word = pickChapterWord(rng, words, chapter, progress, excludeIds);
  if (lastWordId !== null && word.id === lastWordId && words.length > 1) {
    // Gdy wykluczenia objęły prawie wszystko, wolimy inne słowo niż powtórkę z rzędu.
    const withoutLast = words.filter((item) => item.id !== lastWordId);
    word = pickChapterWord(rng, withoutLast, chapter, progress);
  }

  return { word, missed: [...missed], returned: false };
}

function buildWordRound(
  context: MineContext,
  level: number,
  lastWordId: string | null,
  missed: readonly MissedWord[],
): { round: MineRound; missed: MissedWord[] } {
  const { config, words, rng } = context;
  const selected = selectWord(context, level, lastWordId, missed);
  const word = selected.word;
  const plural = word.plural === true;
  const timeLimitSeconds = timeLimitForLevel(level, 'word', config);

  const demonstrativeLevel =
    level >= config.demonstrativeFrom && level <= config.demonstrativeTo;
  // this/that tylko przy rzeczach i dopiero od rozdziału, który tego uczy (W-117).
  if (
    demonstrativeLevel &&
    word.thing === true &&
    context.chapter >= config.demonstrativeFromChapter
  ) {
    const proximity: Proximity = rng.chance(0.5) ? 'near' : 'far';
    const correctDemonstrative = demonstrativeFor(plural, proximity);
    const correct = `${correctDemonstrative} ${word.en}`;
    const wrongDistance = `${demonstrativeFor(plural, proximity === 'near' ? 'far' : 'near')} ${word.en}`;
    const wrongNumber = `${demonstrativeFor(!plural, proximity)} ${word.en}`;
    const rocks = shuffleRocks(rng, correct, [wrongDistance, wrongNumber]);
    return {
      round: {
        level,
        kind: 'word',
        wordId: word.id,
        sentenceId: null,
        prompt: word.pl,
        answer: correct,
        plural,
        demonstrative: correctDemonstrative,
        proximity,
        rocks,
        timeLimitSeconds,
      },
      missed: selected.missed,
    };
  }

  const rockCount = rocksForLevel(level, config);
  const wrongNeeded = rockCount - 1;
  const seen = new Set<string>([normalize(word.en)]);
  const wrong: string[] = [];
  const sameTopic = words.filter((item) => item.id !== word.id && item.topic === word.topic);
  const others = words.filter((item) => item.id !== word.id);
  const sameUnit = others.filter((item) => item.unit === word.unit);
  const pools =
    demonstrativeLevel || level >= config.topicFrom
      ? [sameTopic, sameUnit, others]
      : [sameUnit, others];

  for (const pool of pools) {
    for (const candidate of rng.shuffle(pool)) {
      const key = normalize(candidate.en);
      if (seen.has(key)) continue;
      seen.add(key);
      wrong.push(candidate.en);
      if (wrong.length >= wrongNeeded) break;
    }
    if (wrong.length >= wrongNeeded) break;
  }
  if (wrong.length < wrongNeeded) {
    throw new RangeError(`mine: za mało różnych słówek na skały (${word.id})`);
  }

  return {
    round: {
      level,
      kind: 'word',
      wordId: word.id,
      sentenceId: null,
      prompt: word.pl,
      answer: word.en,
      plural,
      demonstrative: null,
      proximity: null,
      rocks: shuffleRocks(rng, word.en, wrong),
      timeLimitSeconds,
    },
    missed: selected.missed,
  };
}

function buildSentenceRound(
  context: MineContext,
  level: number,
  lastSentenceId: string | null,
): MineRound {
  const { config, chapter, rng } = context;
  const sentences = context.sentences.filter((sentence) => sentence.unit <= chapter);
  if (sentences.length === 0) {
    throw new RangeError('mine: brak zdań w rozdziale');
  }
  const withoutLast = sentences.filter((sentence) => sentence.id !== lastSentenceId);
  const pool = withoutLast.length > 0 ? withoutLast : sentences;
  const sentence = rng.pick(pickChapterGroup(rng, pool, chapter));

  const seen = new Set<string>([normalize(sentence.answer)]);
  const wrong: string[] = [];
  for (const candidate of sentence.wrong) {
    const key = normalize(candidate);
    if (seen.has(key)) {
      throw new RangeError(`mine: powtórzona błędna odpowiedź w zdaniu ${sentence.id}`);
    }
    seen.add(key);
    wrong.push(candidate);
  }
  if (wrong.length !== config.rocksDeep - 1) {
    throw new RangeError(`mine: zdanie ${sentence.id} ma złą liczbę błędnych odpowiedzi`);
  }

  return {
    level,
    kind: 'sentence',
    wordId: null,
    sentenceId: sentence.id,
    prompt: sentence.text,
    answer: sentence.answer,
    plural: false,
    demonstrative: null,
    proximity: null,
    rocks: shuffleRocks(rng, sentence.answer, wrong),
    timeLimitSeconds: timeLimitForLevel(level, 'sentence', config),
  };
}

/** Rodzaj pytania na poziomie: od `sentenceFrom` na zmianę słowo i zdanie (21 słowo, 22 zdanie). */
export function roundKindForLevel(level: number, config: MineData): MineRoundKind {
  if (level >= config.sentenceFrom && (level - config.sentenceFrom) % 2 === 1) {
    return 'sentence';
  }
  return 'word';
}

function buildRound(
  context: MineContext,
  level: number,
  lastWordId: string | null,
  lastSentenceId: string | null,
  missed: readonly MissedWord[],
): { round: MineRound; missed: MissedWord[]; lastSentenceId: string | null } {
  const hasSentences = context.sentences.some(
    (sentence) => sentence.unit <= context.chapter,
  );
  const kind = hasSentences ? roundKindForLevel(level, context.config) : 'word';

  if (kind === 'sentence') {
    const round = buildSentenceRound(context, level, lastSentenceId);
    return { round, missed: [...missed], lastSentenceId: round.sentenceId };
  }

  const built = buildWordRound(context, level, lastWordId, missed);
  return { round: built.round, missed: built.missed, lastSentenceId };
}

/** Zaczyna wyprawę na wybranym przystanku (domyślnie poziom 1). */
export function startMineRun(context: MineContext, startLevel = 1): MineRun {
  if (!Number.isInteger(startLevel) || startLevel < 1) {
    throw new RangeError(`mine: zły poziom startowy ${String(startLevel)}`);
  }
  const built = buildRound(context, startLevel, null, null, []);
  return {
    status: 'active',
    startLevel,
    level: startLevel,
    deepestLevel: 0,
    ore: 0,
    cracks: 0,
    round: built.round,
    missed: built.missed,
    lastWordId: null,
    lastSentenceId: built.lastSentenceId,
  };
}

/**
 * Odpowiedź na skałę. Przy złej skale poziom się nie zmienia i pęka strop;
 * po `cracksToCollapse` pęknięciach zostaje połowa rudy (ceil — na korzyść gracza).
 */
export function answerMineRock(
  run: MineRun,
  context: MineContext,
  rockIndex: number,
): MineAnswerResult {
  if (run.status !== 'active' || run.round === null) {
    throw new RangeError('mine: wyprawa już skończona');
  }
  const round = run.round;
  if (!Number.isInteger(rockIndex) || rockIndex < 0 || rockIndex >= round.rocks.length) {
    throw new RangeError(`mine: zły numer skały ${String(rockIndex)}`);
  }

  const rock = round.rocks[rockIndex]!;
  const correctIndex = round.rocks.findIndex((item) => item.correct);
  const wordId = round.kind === 'word' ? round.wordId : null;
  const sentenceId = round.kind === 'sentence' ? round.sentenceId : null;
  const nextLastWordId = wordId ?? run.lastWordId;
  const nextLastSentenceId = sentenceId ?? run.lastSentenceId;

  if (rock.correct) {
    const config = context.config;
    const gained = oreForLevel(run.level, config);
    const golden = isGoldenLevel(run.level, config);
    const nextLevel = run.level + 1;
    const base: MineRun = {
      ...run,
      level: nextLevel,
      deepestLevel: Math.max(run.deepestLevel, run.level),
      ore: run.ore + gained,
      lastWordId: nextLastWordId,
      lastSentenceId: nextLastSentenceId,
      round: null,
    };
    const built = buildRound(context, nextLevel, base.lastWordId, base.lastSentenceId, run.missed);
    return {
      run: { ...base, round: built.round, missed: built.missed, lastSentenceId: built.lastSentenceId },
      correct: true,
      oreGained: gained,
      golden,
      correctIndex,
      correctLabel: round.answer,
      wordId,
      sentenceId,
      collapsed: false,
    };
  }

  const config = context.config;
  let missed = run.missed;
  if (wordId !== null && !missed.some((entry) => entry.wordId === wordId)) {
    const dueLevel = run.level + context.rng.int(config.missedReturnMin, config.missedReturnMax);
    missed = [...missed, { wordId, dueLevel }];
  }
  const cracks = run.cracks + 1;

  if (cracks >= config.cracksToCollapse) {
    const remaining = Math.ceil(run.ore / config.collapseDivisor);
    return {
      run: {
        ...run,
        status: 'collapsed',
        cracks,
        ore: remaining,
        round: null,
        missed,
        lastWordId: nextLastWordId,
        lastSentenceId: nextLastSentenceId,
      },
      correct: false,
      oreGained: 0,
      golden: false,
      correctIndex,
      correctLabel: round.answer,
      wordId,
      sentenceId,
      collapsed: true,
    };
  }

  const base: MineRun = {
    ...run,
    cracks,
    missed,
    lastWordId: nextLastWordId,
    lastSentenceId: nextLastSentenceId,
    round: null,
  };
  const built = buildRound(context, run.level, base.lastWordId, base.lastSentenceId, missed);
  return {
    run: { ...base, round: built.round, missed: built.missed, lastSentenceId: built.lastSentenceId },
    correct: false,
    oreGained: 0,
    golden: false,
    correctIndex,
    correctLabel: round.answer,
    wordId,
    sentenceId,
    collapsed: false,
  };
}

/** Winda: kończy wyprawę i zostawia całą rudę (W-94). */
export function elevatorMineRun(run: MineRun): MineRun {
  if (run.status !== 'active') return run;
  return { ...run, status: 'elevator', round: null };
}

/** Liczba przebytych poziomów = najgłębszy przebyty poziom (już bez „stoimy niżej”). */
export function passedLevelForDeepest(deepestLevel: number): number {
  if (!Number.isFinite(deepestLevel)) return 0;
  return Math.max(0, Math.floor(deepestLevel));
}

/** Przystanki odblokowane przez rekord głębokości (5, 10, … do najgłębszego przebytego poziomu). */
export function stopsForDeepest(deepestLevel: number, config: MineData): number[] {
  const deepest = Math.max(0, Math.floor(deepestLevel));
  const stops: number[] = [];
  for (let stop = config.stopsEvery; stop <= deepest; stop += config.stopsEvery) {
    stops.push(stop);
  }
  return stops;
}

function mergeStops(a: readonly number[], b: readonly number[]): number[] {
  return [...new Set([...a, ...b])].filter((stop) => Number.isInteger(stop) && stop > 0).sort((x, y) => x - y);
}

/** Poziomy startowe windy: 1 oraz wszystkie odblokowane przystanki. */
export function availableMineStarts(mine: MineSaveState, config: MineData): number[] {
  const stops = mergeStops(mine.stops, stopsForDeepest(mine.deepestLevel, config));
  return [1, ...stops.filter((stop) => stop !== 1)];
}

/**
 * Przystanki do okienka startu: zawsze poziom 1 i najwyżej `maxDeepest`
 * najgłębszych przystanków, żeby przy wielkim rekordzie okienko zmieściło się
 * na ekranie (W-95).
 */
export function limitMineStarts(starts: readonly number[], maxDeepest = 8): number[] {
  const unique = [...new Set(starts.filter((stop) => Number.isInteger(stop) && stop > 0))]
    .sort((a, b) => a - b);
  const deepest = unique.filter((stop) => stop !== 1);
  const limit = Math.max(0, Math.floor(maxDeepest));
  const kept = deepest.slice(Math.max(0, deepest.length - limit));
  return [1, ...kept];
}

function medalRank(medal: Medal): number {
  return MEDALS.indexOf(medal);
}

export function betterMedal(a: Medal, b: Medal): Medal {
  return medalRank(a) >= medalRank(b) ? a : b;
}

/** Medal należny za przebyte poziomy i liczbę opanowanych słówek (W-95). */
export function medalFor(
  passedLevel: number,
  masteredWords: number,
  config: MineData,
): Medal {
  const passed = Math.max(0, Math.floor(passedLevel));
  if (
    passed >= config.medalGold &&
    masteredWords >= config.goldMasteredWords
  ) {
    return 'gold';
  }
  if (passed >= config.medalSilver) return 'silver';
  if (passed >= config.medalBronze) return 'bronze';
  return 'none';
}

/** Ile opanowanych słówek brakuje do złotego medalu (0, gdy nie brakuje tylko słówek). */
export function goldWordsMissing(
  passedLevel: number,
  masteredWords: number,
  config: MineData,
): number {
  if (passedLevel < config.medalGold) return 0;
  const missing = config.goldMasteredWords - Math.max(0, masteredWords);
  return Math.max(0, missing);
}

export interface MineSettlement {
  readonly mine: MineSaveState;
  readonly newRecord: boolean;
  readonly oreBanked: number;
  readonly newStops: number[];
  readonly medal: Medal;
  readonly newMedal: boolean;
  readonly goldWordsMissing: number;
}

/**
 * Zapisuje zakończoną wyprawę do trwałego stanu (W-95):
 * rekord głębokości, przystanki, medal i ruda. Przerwana wyprawa
 * (`status: 'active'`) nic nie zmienia — ruda z niej przepada.
 * `words` to słówka wybranego rozdziału: od nich zależy złoty medal (W-118).
 */
export function settleMineRun(
  run: MineRun,
  mine: MineSaveState,
  words: readonly Word[],
  progress: WordProgressMap,
  config: MineData,
): MineSettlement {
  if (run.status === 'active') {
    return {
      mine,
      newRecord: false,
      oreBanked: 0,
      newStops: [],
      medal: mine.bestMedal,
      newMedal: false,
      goldWordsMissing: 0,
    };
  }

  const masteredWords = countMasteredWords(progress, words);
  const deepest = Math.max(mine.deepestLevel, run.deepestLevel);
  const newRecord = run.deepestLevel > mine.deepestLevel;
  const oreBanked = run.ore;
  const stops = mergeStops(mine.stops, stopsForDeepest(deepest, config));
  const newStops = stops.filter((stop) => !mine.stops.includes(stop));
  const passed = passedLevelForDeepest(deepest);
  const earned = medalFor(passed, masteredWords, config);
  const bestMedal = betterMedal(mine.bestMedal, earned);
  const newMedal = bestMedal !== mine.bestMedal;
  const missing = bestMedal === 'gold' ? 0 : goldWordsMissing(passed, masteredWords, config);

  return {
    mine: {
      deepestLevel: deepest,
      stops,
      ore: mine.ore + oreBanked,
      bestMedal,
      upgrades: mine.upgrades,
    },
    newRecord,
    oreBanked,
    newStops,
    medal: bestMedal,
    newMedal,
    goldWordsMissing: missing,
  };
}
