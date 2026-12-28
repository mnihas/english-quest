/**
 * Zguby Czekusia (W-196): rzeczy, które pogubił w kopalni. Dobre uderzenia
 * w złotą żyłę odkopują je po kolei. Czysty TypeScript bez Phasera.
 */

import type { Rng } from './rng';
import type { VisitorSave } from './visitor';

/** W tej kolejności gracz je odkopuje; id to też część klucza napisów. */
export const FIND_IDS = ['sock', 'umbrella', 'cup', 'teddy', 'key', 'pillow', 'chair'] as const;
export type FindId = (typeof FIND_IDS)[number];

export interface VisitorDig {
  readonly visitor: VisitorSave;
  /** Rzecz odkopana tym uderzeniem; null = trzeba kopać dalej. */
  readonly found: FindId | null;
  /** Gracz ma już wszystkie, więc Czekuś zgubił którąś jeszcze raz. */
  readonly again: boolean;
}

/** Dodaje siłę uderzenia; nadmiar przechodzi na następną zgubę. */
export function digForVisitor(
  visitor: VisitorSave,
  power: number,
  needed: number,
  rng: Rng,
): VisitorDig {
  const dug = visitor.dug + power;
  if (dug < needed) return { visitor: { ...visitor, dug }, found: null, again: false };
  const next = FIND_IDS.find((id) => !visitor.finds.includes(id));
  const found = next ?? rng.pick(FIND_IDS);
  const finds = next === undefined ? visitor.finds : [...visitor.finds, next];
  return {
    visitor: { ...visitor, finds, dug: dug - needed },
    found,
    again: next === undefined,
  };
}
