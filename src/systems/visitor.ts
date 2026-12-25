/**
 * Czekuś, cierpliwy gość (W-167): czasem siedzi na mapie, na widowni areny albo na
 * pomoście przystani. Dotknięty mówi zdanie po angielsku i raz dziennie daje rudę.
 * Czysty TypeScript bez Phasera; rysuje go `ui/visitor.ts`.
 */

import rawVisitor from '../data/visitor.json';
import type { Rng } from './rng';
import type { SaveData } from './save';
import { isDateKey } from './wordStages';

export const VISITOR_PLACES = ['map', 'arena', 'harbour'] as const;
export type VisitorPlace = (typeof VISITOR_PLACES)[number];

/** Zdanie do nauki: zawsze para PL i EN, jak w `sentences.json`. */
export interface VisitorLine {
  readonly en: string;
  readonly pl: string;
}

export interface VisitorData {
  readonly version: number;
  /** Czekuś jest średnio raz na tyle wejść na ekran. */
  readonly oneIn: number;
  /** Ruda za pierwsze spotkanie danego dnia. */
  readonly giftOre: number;
  readonly lines: Readonly<Record<VisitorPlace, readonly VisitorLine[]>>;
}

export const VISITOR_DATA: VisitorData = rawVisitor;

export interface VisitorSave {
  /** Dzień ostatniego prezentu (data lokalna); null = jeszcze żadnego. */
  readonly lastGift: string | null;
}

export function createEmptyVisitorSave(): VisitorSave {
  return { lastGift: null };
}

export function sanitizeVisitorSave(value: unknown): VisitorSave {
  if (typeof value !== 'object' || value === null) return createEmptyVisitorSave();
  const { lastGift } = value as Partial<VisitorSave>;
  return { lastGift: isDateKey(lastGift) ? lastGift : null };
}

export function isVisitorHere(rng: Rng, data: VisitorData = VISITOR_DATA): boolean {
  return rng.chance(1 / data.oneIn);
}

/** Losuje zdanie, inne niż poprzednie. */
export function pickVisitorLine(
  place: VisitorPlace,
  previous: VisitorLine | null,
  rng: Rng,
  data: VisitorData = VISITOR_DATA,
): VisitorLine {
  return rng.pick(data.lines[place].filter((line) => line !== previous));
}

/** Daje prezent najwyżej raz dziennie; `ore` to 0, gdy dziś już był. */
export function takeVisitorGift(
  save: SaveData,
  today: string,
  data: VisitorData = VISITOR_DATA,
): { save: SaveData; ore: number } {
  if (save.visitor.lastGift === today) return { save, ore: 0 };
  return {
    save: {
      ...save,
      mine: { ...save.mine, ore: save.mine.ore + data.giftOre },
      visitor: { lastGift: today },
    },
    ore: data.giftOre,
  };
}
