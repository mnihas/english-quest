/**
 * Rozdziały gry (W-116, W-117): numery 0–8, gdzie 0 to „Wstęp”.
 *
 * Arena i kopalnia biorą większość słówek z wybranego rozdziału, a resztę
 * z wcześniejszych. Rozdziałów późniejszych nigdy nie pokazują.
 * Czysty TypeScript bez Phasera, losowanie przez `rng.ts`.
 */

import type { Rng } from './rng';

export const CHAPTERS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

/** Rozdział nowego gracza; do niego trafia też postęp kopalni ze starych zapisów. */
export const DEFAULT_CHAPTER = 3;

/** Szansa na wybrany rozdział; reszta to powtórka wcześniejszych (3:1). */
export const CURRENT_CHAPTER_CHANCE = 3 / 4;

export function isChapter(value: unknown): value is number {
  return typeof value === 'number' && (CHAPTERS as readonly number[]).includes(value);
}

/** Rozdział obok, z zawijaniem: przed 0 jest 8, po 8 jest 0. */
export function stepChapter(chapter: number, step: -1 | 1): number {
  return (chapter + step + CHAPTERS.length) % CHAPTERS.length;
}

/**
 * Wybiera grupę do losowania: wybrany rozdział (3/4) albo wszystkie wcześniejsze
 * razem (1/4). Gdy jedna grupa jest pusta (rozdział 0 albo wykluczenia), zostaje
 * druga; gdy puste są obie, pusta lista.
 */
export function pickChapterGroup<T extends { readonly unit: number }>(
  rng: Rng,
  items: readonly T[],
  chapter: number,
): readonly T[] {
  const current = items.filter((item) => item.unit === chapter);
  const earlier = items.filter((item) => item.unit < chapter);
  if (earlier.length === 0) return current;
  if (current.length === 0) return earlier;
  return rng.chance(CURRENT_CHAPTER_CHANCE) ? current : earlier;
}
