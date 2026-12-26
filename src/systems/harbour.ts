/**
 * Zasady wyprawy na ryby (W-99): co słychać, które ryby pływają obok,
 * hol z zielonym polem (W-138) i list w butelce (W-142). Czysty TypeScript bez Phasera.
 */

import { pickChapterGroup } from './chapters';
import { pickChapterWord } from './difficulty';
import {
  HARBOUR_TIMES,
  type FishSpecies,
  type HarbourData,
  type HarbourSentence,
  type HarbourTime,
  type HarbourZone,
} from './harbourData';
import type { Rng } from './rng';
import type { Word } from './types';
import type { WordProgressMap } from './wordStages';

/** Jedno łowienie: jedna z ryb „mówi” to, co słychać. */
export interface HarbourRound {
  readonly zone: HarbourZone;
  /** Tekst do przeczytania na głos. */
  readonly spoken: string;
  /** Polskie znaczenie, pokazywane po odpowiedzi. */
  readonly meaning: string;
  readonly options: readonly string[];
  readonly correct: number;
  /** Słówka, które ta odpowiedź ćwiczy. */
  readonly wordIds: readonly string[];
  /** Id słówka albo zdania, do powtórki po pudle. */
  readonly sourceId: string;
  /** Całe zdanie; w Głębinie bywa też słowo, gdy brakuje zdań z ukończonych lekcji (W-188). */
  readonly sentence: boolean;
}

/** Słowo albo zdanie po pudle; wraca w rzucie `due` lub później. */
export interface MissedCatch {
  readonly sourceId: string;
  readonly sentence: boolean;
  readonly due: number;
}

export interface HarbourTrip {
  readonly casts: number;
  readonly time: HarbourTime;
  /** Skończone rzuty: true = ryba w koszu. */
  readonly results: readonly boolean[];
  /** Ile razy gracz dobrze wskazał rybę ze słuchu. */
  readonly heard: number;
  readonly used: readonly string[];
  readonly missed: readonly MissedCatch[];
  readonly bottleDone: boolean;
}

export interface HarbourContext {
  readonly config: HarbourData;
  readonly chapter: number;
  readonly words: readonly Word[];
  readonly sentences: readonly HarbourSentence[];
  readonly progress: WordProgressMap;
  readonly rng: Rng;
}

export function createTrip(casts: number, rng: Rng): HarbourTrip {
  return {
    casts,
    time: rng.pick(HARBOUR_TIMES),
    results: [],
    heard: 0,
    used: [],
    missed: [],
    bottleDone: false,
  };
}

export function isTripOver(trip: HarbourTrip): boolean {
  return trip.results.length >= trip.casts;
}

/** List w butelce wpada raz, po czwartym rzucie. */
export function isBottleDue(trip: HarbourTrip, config: HarbourData): boolean {
  return !trip.bottleDone && !isTripOver(trip) && trip.results.length >= config.bottle.afterCast;
}

/** Kończy rzut. Źle usłyszane słowo wraca po kilku rzutach. */
export function finishCast(
  trip: HarbourTrip,
  round: HarbourRound,
  outcome: { readonly heard: boolean; readonly caught: boolean },
  config: HarbourData,
): HarbourTrip {
  const missed = trip.missed.filter((item) => item.sourceId !== round.sourceId);
  return {
    ...trip,
    results: [...trip.results, outcome.caught],
    heard: trip.heard + (outcome.heard ? 1 : 0),
    used: [...trip.used, round.sourceId],
    missed: outcome.heard
      ? missed
      : [
          ...missed,
          {
            sourceId: round.sourceId,
            sentence: round.sentence,
            due: trip.results.length + config.missedReturnsAfter,
          },
        ],
  };
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

/** Czy jedno polskie znaczenie zawiera drugie, np. „tablica” i „tablica ogłoszeń”. */
function meaningsOverlap(a: string, b: string): boolean {
  const tokens = (value: string): string => ` ${normalize(value).replace(/[(),]/gu, ' ').replace(/\s+/gu, ' ').trim()} `;
  const left = tokens(a);
  const right = tokens(b);
  return left.includes(right) || right.includes(left);
}

/** Najmniejsza liczba zmian litery, która zamienia jedno słowo w drugie. */
export function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const swap = row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min(swap, row[j]! + 1, next[j - 1]! + 1));
    }
    row = next;
  }
  return row[b.length]!;
}

/** Podobieństwo pisowni 0–1; w tych słówkach dobrze oddaje podobne brzmienie. */
export function similarity(a: string, b: string): number {
  const left = normalize(a).replace(/[^a-z]/gu, '');
  const right = normalize(b).replace(/[^a-z]/gu, '');
  const longest = Math.max(left.length, right.length);
  return longest === 0 ? 0 : 1 - editDistance(left, right) / longest;
}

/** Od tej wartości słowa brzmią na tyle podobnie, że warto je pomylić. */
const SIMILAR_ENOUGH = 0.4;
/** Tyle słów sprawdzamy, zanim weźmiemy takie bez podobnych par. */
const BAY_TRIES = 8;

/** Słowa najbardziej podobne do podanego, od najbliższego. */
export function similarWords(word: Word, words: readonly Word[], count: number): Word[] {
  const seen = new Set([normalize(word.en)]);
  return words
    .map((item) => ({ item, score: similarity(word.en, item.en) }))
    .sort((a, b) => b.score - a.score)
    .filter(({ item }) => {
      const key = normalize(item.en);
      if (seen.has(key) || normalize(item.pl) === normalize(word.pl)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, count)
    .map(({ item }) => item);
}

function withOptions(
  rng: Rng,
  correct: string,
  wrong: readonly string[],
): { options: string[]; correct: number } {
  const options = rng.shuffle([correct, ...wrong]);
  return { options, correct: options.indexOf(correct) };
}

/** Pomylone słowo albo zdanie, które powinno już wrócić. */
function dueSource(trip: HarbourTrip, sentence: boolean): string | null {
  const due = trip.missed.find(
    (item) => item.sentence === sentence && item.due <= trip.results.length,
  );
  return due?.sourceId ?? null;
}

function pickFreshWord(context: HarbourContext, trip: HarbourTrip, exclude: readonly string[]): Word {
  return pickChapterWord(context.rng, context.words, context.chapter, context.progress, [
    ...trip.used,
    ...exclude,
  ]);
}

/** Słowo ze słuchu i polskie znaczenia do wyboru. */
function meaningRound(
  context: HarbourContext,
  trip: HarbourTrip,
  zone: 'shallow' | 'deep',
): HarbourRound {
  const { config, words, rng } = context;
  const returned = words.find((item) => item.id === dueSource(trip, false));
  const word = returned ?? pickFreshWord(context, trip, []);
  const wrong: string[] = [];
  const others = rng.shuffle(words.filter((item) => item.id !== word.id));
  const near = others.filter((item) => item.topic === word.topic);
  for (const item of [...near, ...others]) {
    if (wrong.length >= config.choices[zone] - 1) break;
    if (normalize(item.en) === normalize(word.en)) continue;
    if ([word.pl, ...wrong].some((meaning) => meaningsOverlap(meaning, item.pl))) continue;
    wrong.push(item.pl);
  }
  return {
    zone,
    spoken: word.en,
    meaning: word.pl,
    ...withOptions(rng, word.pl, wrong),
    wordIds: [word.id],
    sourceId: word.id,
    sentence: false,
  };
}

function bayRound(context: HarbourContext, trip: HarbourTrip): HarbourRound {
  const { config, words, rng } = context;
  const needed = config.choices.bay - 1;
  const returned = words.find((item) => item.id === dueSource(trip, false));
  let best: { word: Word; similar: Word[]; score: number } | null = null;
  const tried: string[] = [];
  for (let attempt = 0; attempt < BAY_TRIES; attempt += 1) {
    const word = returned ?? pickFreshWord(context, trip, tried);
    tried.push(word.id);
    // Z kilku najbliższych losujemy, żeby to samo słowo nie miało zawsze tych samych sąsiadów.
    const similar = similarWords(word, words, needed + 1);
    const score = similarity(word.en, similar[needed - 1]?.en ?? '');
    if (best === null || score > best.score) best = { word, similar, score };
    if (returned !== undefined || score >= SIMILAR_ENOUGH) break;
  }
  const { word, similar } = best!;
  const wrong = [similar[0]!, ...rng.shuffle(similar.slice(1))].slice(0, needed);
  return {
    zone: 'bay',
    spoken: word.en,
    meaning: word.pl,
    ...withOptions(rng, word.en, wrong.map((item) => item.en)),
    wordIds: [word.id],
    sourceId: word.id,
    sentence: false,
  };
}

function deepRound(context: HarbourContext, trip: HarbourTrip): HarbourRound {
  const { chapter, rng } = context;
  const open = context.sentences.filter((item) => item.unit <= chapter);
  const fresh = open.filter((item) => !trip.used.includes(item.id));
  const returned = open.find((item) => item.id === dueSource(trip, true));
  if (returned === undefined && fresh.length === 0) return meaningRound(context, trip, 'deep');
  const sentence = returned ?? rng.pick(pickChapterGroup(rng, fresh, chapter));
  return {
    zone: 'deep',
    spoken: sentence.en,
    meaning: sentence.pl,
    ...withOptions(rng, sentence.pl, sentence.wrong),
    wordIds: sentence.words,
    sourceId: sentence.id,
    sentence: true,
  };
}

export function createHarbourRound(
  context: HarbourContext,
  trip: HarbourTrip,
  zone: HarbourZone,
): HarbourRound {
  if (zone === 'shallow') return meaningRound(context, trip, 'shallow');
  return zone === 'bay' ? bayRound(context, trip) : deepRound(context, trip);
}

/** Losuje gatunek: nieznane biorą częściej, a rzadkie tylko o swojej porze. */
export function drawFish(
  config: HarbourData,
  zone: HarbourZone,
  time: HarbourTime,
  album: Readonly<Record<string, number>>,
  rng: Rng,
): FishSpecies {
  const pool = config.fish
    .filter((fish) => fish.zone === zone && (fish.time === 'any' || fish.time === time))
    .map((fish) => ({
      fish,
      weight:
        config.weights[fish.time] * (album[fish.id] === undefined ? config.weights.undiscovered : 1),
    }));
  let roll = rng.next() * pool.reduce((sum, item) => sum + item.weight, 0);
  for (const { fish, weight } of pool) {
    roll -= weight;
    if (roll < 0) return fish;
  }
  return pool[pool.length - 1]!.fish;
}

/**
 * Gatunki ryb przy odpowiedziach, każdy inny (W-152). Przy dobrej odpowiedzi pływa
 * wylosowana ryba, a obok inne, które biorą o tej samej porze: cień nie zdradza odpowiedzi.
 */
export function drawShoal(
  config: HarbourData,
  round: HarbourRound,
  time: HarbourTime,
  album: Readonly<Record<string, number>>,
  rng: Rng,
): FishSpecies[] {
  const hooked = drawFish(config, round.zone, time, album, rng);
  const others = rng.shuffle(
    config.fish.filter(
      (fish) =>
        fish.zone === round.zone &&
        fish.id !== hooked.id &&
        (fish.time === 'any' || fish.time === time),
    ),
  );
  const shoal = others.slice(0, round.options.length - 1);
  shoal.splice(round.correct, 0, hooked);
  return shoal;
}

/** Długość ryby; po ponownym słuchaniu ryby są mniejsze. */
export function drawFishSize(
  config: HarbourData,
  fish: FishSpecies,
  repeated: boolean,
  rng: Rng,
): number {
  const [small, big] = fish.cm;
  const limit = repeated ? config.repeatedSizePercent / 100 : 1;
  return Math.round(small + (big - small) * limit * (0.2 + 0.8 * rng.next()));
}

// --- Hol ---

/** Położenia liczą się od 0 (góra wskaźnika) do 1 (dół). */
export interface ReelState {
  readonly seconds: number;
  /** Wysokość zielonego pola. */
  readonly zone: number;
  /** Środek zielonego pola i jego prędkość. */
  readonly field: number;
  readonly speed: number;
  readonly fish: number;
  readonly fishTarget: number;
  readonly nextMove: number;
  /** Od 0 (uciekła) do 1 (złowiona). */
  readonly progress: number;
  /** Czas zwijania, gdy ryba cały czas jest w polu. */
  readonly fillSeconds: number;
  readonly difficulty: number;
  readonly inside: boolean;
}

export type ReelOutcome = 'pulling' | 'caught' | 'lost';

const FIELD_UP = 2.1;
const FIELD_DOWN = 1.7;
/** Tarcie pola na klatkę przy 60 klatkach na sekundę. */
const FIELD_DRAG = 0.985;
const FIELD_BOUNCE = 0.25;

export function createReel(
  config: HarbourData,
  zone: HarbourZone,
  zonePercent: number,
  fillSeconds: number,
  repeated: boolean,
): ReelState {
  const percent = zonePercent + (repeated ? 0 : config.reel.firstListenBonus);
  return {
    seconds: 0,
    zone: percent / 100,
    field: 0.5,
    speed: 0,
    fish: 0.5,
    fishTarget: 0.5,
    nextMove: 0,
    progress: config.reel.startProgress,
    fillSeconds,
    difficulty: config.reel.difficulty[zone],
    inside: true,
  };
}

/** Jeden krok holu: trzymany palec podnosi pole, puszczony je opuszcza. */
export function stepReel(
  config: HarbourData,
  reel: ReelState,
  holding: boolean,
  delta: number,
  rng: Rng,
): ReelState {
  const dt = Math.min(Math.max(0, delta), 0.05);
  const seconds = reel.seconds + dt;
  if (seconds < config.reel.biteSeconds) return { ...reel, seconds };

  let { fishTarget, nextMove } = reel;
  if (seconds > nextMove) {
    fishTarget = 0.12 + rng.next() * 0.76;
    nextMove = seconds + 1.5 - reel.difficulty * 0.5 + rng.next() * 0.7;
  }
  const fish = reel.fish + (fishTarget - reel.fish) * dt * (1.2 + reel.difficulty);

  let speed = (reel.speed + (holding ? -FIELD_UP : FIELD_DOWN) * dt) * Math.pow(FIELD_DRAG, dt * 60);
  let field = reel.field + speed * dt;
  const half = reel.zone / 2;
  if (field < half) {
    field = half;
    speed = 0;
  } else if (field > 1 - half) {
    field = 1 - half;
    speed *= -FIELD_BOUNCE;
  }

  const inside = Math.abs(fish - field) <= half;
  const change = inside ? 1 / reel.fillSeconds : -config.reel.leakPerSecond;
  const progress = Math.min(1, Math.max(0, reel.progress + change * dt));
  return { ...reel, seconds, field, speed, fish, fishTarget, nextMove, progress, inside };
}

export function reelOutcome(reel: ReelState): ReelOutcome {
  if (reel.progress >= 1) return 'caught';
  return reel.progress <= 0 ? 'lost' : 'pulling';
}

// --- List w butelce ---

export interface BottleRound {
  /** Słowa w kolejności, w której je słychać. */
  readonly sequence: readonly Word[];
  readonly options: readonly Word[];
  /** Ile słów gracz wskazał już dobrze. */
  readonly found: number;
  readonly result: 'open' | 'won' | 'lost';
}

export function createBottle(context: HarbourContext): BottleRound {
  const { config, words, rng } = context;
  const chosen: Word[] = [];
  while (chosen.length < config.bottle.choices) {
    const word = pickChapterWord(
      rng,
      words.filter((item) => !chosen.some((other) => meaningsOverlap(other.pl, item.pl))),
      context.chapter,
      context.progress,
    );
    chosen.push(word);
  }
  return {
    sequence: chosen.slice(0, config.bottle.words),
    options: rng.shuffle(chosen),
    found: 0,
    result: 'open',
  };
}

/** Tekst do przeczytania: przecinki dają krótkie przerwy. */
export function bottleSpeech(bottle: BottleRound): string {
  return bottle.sequence.map((word) => word.en).join(', ');
}

export function tapBottle(bottle: BottleRound, index: number): BottleRound {
  const word = bottle.options[index];
  if (bottle.result !== 'open' || word === undefined) return bottle;
  const position = bottle.sequence.indexOf(word);
  if (position >= 0 && position < bottle.found) return bottle;
  if (position !== bottle.found) return { ...bottle, result: 'lost' };
  const found = bottle.found + 1;
  return { ...bottle, found, result: found === bottle.sequence.length ? 'won' : 'open' };
}
