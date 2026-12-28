/** Lista zgub Czekusia (W-196) z `finds.json`: po 7 na zestaw. Czysty TypeScript bez Phasera. */

import rawFinds from '../data/finds.json';
import type { GoodColor } from './bazaarData';
import { CHAPTERS } from './chapters';

export interface VisitorFind {
  readonly id: string;
  /** Rysunek z `findArt.ts` albo towaru z bazaru. */
  readonly art: string;
  readonly color: GoodColor | null;
  readonly pl: string;
  readonly en: string;
  readonly aboutPl: string;
  readonly aboutEn: string;
}

export interface FindsData {
  readonly version: number;
  /** Ile procent słówek zestawu trzeba utrwalić, żeby dało się odkopać kolejną zgubę. */
  readonly wordsPercent: readonly number[];
  readonly sets: ReadonlyArray<{ readonly unit: number; readonly finds: readonly VisitorFind[] }>;
}

export function parseFinds(data: FindsData): FindsData {
  const { wordsPercent, sets } = data;
  if (wordsPercent[0] !== 0 || wordsPercent.some((n, i) => n > 100 || n < (wordsPercent[i - 1] ?? 0))) {
    throw new RangeError('finds: progi muszą zaczynać się od 0 i nie maleć');
  }
  for (const chapter of CHAPTERS) {
    const own = sets.filter((set) => set.unit === chapter);
    if (own.length !== 1 || own[0]!.finds.length !== wordsPercent.length) {
      throw new RangeError(`finds: zestaw ${String(chapter)} ma złą liczbę zgub`);
    }
  }
  const ids = sets.flatMap((set) => set.finds.map((find) => find.id));
  if (new Set(ids).size !== ids.length) throw new RangeError('finds: powtórzone id');
  return data;
}

export const FINDS_DATA = parseFinds(rawFinds as unknown as FindsData);

export const ALL_FINDS: readonly VisitorFind[] = FINDS_DATA.sets.flatMap((set) => set.finds);

/** Zguby zestawu w kolejności odkopywania. */
export function chapterFinds(chapter: number): readonly VisitorFind[] {
  return FINDS_DATA.sets.find((set) => set.unit === chapter)?.finds ?? [];
}
