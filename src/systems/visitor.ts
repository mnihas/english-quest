/**
 * Czekuś, cierpliwy gość (W-167): czasem siedzi na mapie, na widowni areny albo na
 * pomoście przystani. Dotknięty mówi zdanie i raz dziennie daje rudę,
 * a za kolejne spotkania są nagrody i nowe czapki (W-168).
 * Czysty TypeScript bez Phasera; rysuje go `ui/visitor.ts`.
 */

import rawVisitor from '../data/visitor.json';
import type { Rng } from './rng';
import type { SaveData } from './save';
import { safeCount } from './upgrades';
import { VISITOR_HATS, type VisitorHat } from './visitorArt';
import { DANCE_IDS, type DanceId } from './visitorDance';
import { ALL_FINDS } from './findsData';
import { createEmptyMeal, sanitizeMeal, type MealSave } from './visitorMealSave';
import { isDateKey } from './wordStages';

/** Minigry, w których wygląda z prawego górnego rogu (W-169). */
export const PEEK_PLACES = ['mine', 'forge', 'bazaar', 'school'] as const;
export type PeekPlace = (typeof PEEK_PLACES)[number];
export const VISITOR_PLACES = ['map', 'arena', 'harbour', ...PEEK_PLACES] as const;
export type VisitorPlace = (typeof VISITOR_PLACES)[number];

/**
 * Żarty: na haczyku (W-176), w kolejce na bazarze (W-177), w windzie kopalni (W-179),
 * drzemka na mapie (W-180), wystraszony wróg (W-181) i karta w kuźni (W-182).
 */
export const VISITOR_JOKES = ['hook', 'queue', 'lift', 'nap', 'scare', 'card'] as const;
export type VisitorJoke = (typeof VISITOR_JOKES)[number];
/** Wszystko, dla czego Czekuś ma zdania i nagrania. */
export const VISITOR_LINE_PLACES = [...VISITOR_PLACES, ...VISITOR_JOKES, 'intro', 'potato'] as const;
export type VisitorLinePlace = (typeof VISITOR_LINE_PLACES)[number];

/** Zdanie do nauki: zawsze para PL i EN, jak w `sentences.json`. */
export interface VisitorLine {
  readonly en: string;
  readonly pl: string;
}

/** Nagroda za podaną liczbę spotkań; Czekuś od tej chwili nosi nową czapkę. */
export interface VisitorPrize {
  readonly meetings: number;
  readonly hat: VisitorHat;
  readonly ore: number;
  readonly coins: number;
}

export interface VisitorData {
  readonly version: number;
  /** Czekuś jest średnio raz na tyle wejść na ekran. */
  readonly oneIn: number;
  /** W minigrze wygląda średnio raz na tyle spokojnych chwil. */
  readonly peekOneIn: Readonly<Record<PeekPlace, number>>;
  /** Tańczy średnio po tylu udanych grach (W-175). */
  readonly danceOneIn: number;
  /**
   * Żart raz na tyle złowionych ryb (`hook`), dni na bazarze (`queue`),
   * zjazdów do kopalni (`lift`), wejść na mapę (`nap`), nowych wrogów (`scare`)
   * i udanych kuć (`card`).
   */
  readonly jokeOneIn: Readonly<Record<VisitorJoke, number>>;
  /** Ruda za pierwsze spotkanie danego dnia. */
  readonly giftOre: number;
  /** Od najmniejszej liczby spotkań. */
  readonly prizes: readonly VisitorPrize[];
  readonly lines: Readonly<Record<VisitorLinePlace, readonly VisitorLine[]>>;
}

export const VISITOR_DATA: VisitorData = parseVisitorData(rawVisitor);

export interface VisitorSave {
  /** Dzień ostatniego prezentu (data lokalna); null = jeszcze żadnego. */
  readonly lastGift: string | null;
  /** Policzone spotkania, najwyżej jedno dziennie w każdym miejscu. */
  readonly meetings: number;
  /** Miejsce → dzień ostatniego policzonego spotkania. */
  readonly met: Readonly<Partial<Record<VisitorPlace, string>>>;
  /** Tańce, które gracz widział (W-174). */
  readonly dances: readonly DanceId[];
  /** Zguby odkopane w kopalni (W-196). */
  readonly finds: readonly string[];
  /** Ile już odkopano z następnej zguby. */
  readonly dug: number;
  /** Brzuch i prośba (W-200, W-201). */
  readonly meal: MealSave;
}

/** Sprawdza czapki i kolejność nagród przy starcie gry. */
function parseVisitorData(
  data: Omit<VisitorData, 'prizes'> & {
    readonly prizes: ReadonlyArray<Omit<VisitorPrize, 'hat'> & { readonly hat: string }>;
  },
): VisitorData {
  let previous = 0;
  const prizes = data.prizes.map((prize) => {
    const hat = VISITOR_HATS.find((id) => id === prize.hat);
    if (hat === undefined || prize.meetings <= previous) {
      throw new Error(`visitor.json: zła nagroda ${JSON.stringify(prize)}`);
    }
    previous = prize.meetings;
    return { ...prize, hat };
  });
  return { ...data, prizes };
}

export function createEmptyVisitorSave(): VisitorSave {
  return { lastGift: null, meetings: 0, met: {}, dances: [], finds: [], dug: 0, meal: createEmptyMeal() };
}

export function sanitizeVisitorSave(value: unknown): VisitorSave {
  if (typeof value !== 'object' || value === null) return createEmptyVisitorSave();
  const entry = value as Partial<Record<keyof VisitorSave, unknown>>;
  const dates = (typeof entry.met === 'object' && entry.met !== null ? entry.met : {}) as Partial<
    Record<VisitorPlace, unknown>
  >;
  const met: Partial<Record<VisitorPlace, string>> = {};
  for (const place of VISITOR_PLACES) {
    const date = dates[place];
    if (isDateKey(date)) met[place] = date;
  }
  const dances: readonly unknown[] = Array.isArray(entry.dances) ? entry.dances : [];
  const finds: readonly unknown[] = Array.isArray(entry.finds) ? entry.finds : [];
  return {
    lastGift: isDateKey(entry.lastGift) ? entry.lastGift : null,
    meetings: safeCount(entry.meetings),
    met,
    dances: DANCE_IDS.filter((id) => dances.includes(id)),
    finds: ALL_FINDS.map((find) => find.id).filter((id) => finds.includes(id)),
    dug: safeCount(entry.dug),
    meal: sanitizeMeal(entry.meal),
  };
}

export function isVisitorHere(rng: Rng, data: VisitorData = VISITOR_DATA): boolean {
  return rng.chance(1 / data.oneIn);
}

export function isPeekTime(
  rng: Rng,
  place: PeekPlace,
  data: VisitorData = VISITOR_DATA,
): boolean {
  return rng.chance(1 / data.peekOneIn[place]);
}

export function isJokeTime(rng: Rng, joke: VisitorJoke, data: VisitorData = VISITOR_DATA): boolean {
  return rng.chance(1 / data.jokeOneIn[joke]);
}

/** Losuje zdanie, inne niż poprzednie. */
export function pickVisitorLine(
  place: VisitorLinePlace,
  previous: VisitorLine | null,
  rng: Rng,
  data: VisitorData = VISITOR_DATA,
): VisitorLine {
  return rng.pick(data.lines[place].filter((line) => line !== previous));
}

/** Plik nagrania (W-170), np. `visitor/map-1.mp3` albo `visitor/map-pl-1.mp3`. */
export function visitorVoiceFile(
  place: VisitorLinePlace,
  line: VisitorLine,
  lang: 'en' | 'pl',
  data: VisitorData = VISITOR_DATA,
): string {
  const number = data.lines[place].indexOf(line) + 1;
  return `visitor/${place}${lang === 'pl' ? '-pl' : ''}-${String(number)}.mp3`;
}

/** Czapka z ostatniej zdobytej nagrody. */
export function visitorHat(save: VisitorSave, data: VisitorData = VISITOR_DATA): VisitorHat {
  return data.prizes.filter((prize) => save.meetings >= prize.meetings).at(-1)?.hat ?? 'red';
}

/** Ile spotkań brakuje do następnej nagrody; null = wszystkie zdobyte. */
export function meetingsToPrize(
  save: VisitorSave,
  data: VisitorData = VISITOR_DATA,
): number | null {
  const next = data.prizes.find((prize) => prize.meetings > save.meetings);
  return next === undefined ? null : next.meetings - save.meetings;
}

export interface VisitorMeeting {
  readonly save: SaveData;
  /** Ruda i monety razem z nagrodą. */
  readonly ore: number;
  readonly coins: number;
  readonly prize: VisitorPrize | null;
  /** Pierwsze spotkanie w tym miejscu: gracz dostaje pamiątkę (W-174). */
  readonly souvenir: boolean;
}

/**
 * Spotkanie z Czekusiem. Prezent jest raz dziennie, a do nagród liczy się jedno
 * spotkanie dziennie w każdym miejscu, więc wielokrotne dotykanie nic nie daje.
 */
export function meetVisitor(
  save: SaveData,
  place: VisitorPlace,
  today: string,
  data: VisitorData = VISITOR_DATA,
): VisitorMeeting {
  const { visitor } = save;
  if (visitor.met[place] === today) return { save, ore: 0, coins: 0, prize: null, souvenir: false };
  const meetings = visitor.meetings + 1;
  const prize = data.prizes.find((item) => item.meetings === meetings) ?? null;
  const ore = (visitor.lastGift === today ? 0 : data.giftOre) + (prize?.ore ?? 0);
  const coins = prize?.coins ?? 0;
  return {
    save: {
      ...save,
      mine: { ...save.mine, ore: save.mine.ore + ore },
      coins: save.coins + coins,
      visitor: { ...visitor, lastGift: today, meetings, met: { ...visitor.met, [place]: today } },
    },
    ore,
    coins,
    prize,
    souvenir: visitor.met[place] === undefined,
  };
}
