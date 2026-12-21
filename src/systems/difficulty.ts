/**
 * Rosnąca trudność słówek.
 *
 * Każde słówko ma zapis: ile poprawnych odpowiedzi ma z rzędu i czy ostatnia
 * odpowiedź była zła. Słowo opanowane (3 dobre z rzędu) wypada rzadziej, nowe
 * częściej, a słowo pomylone wraca najczęściej — to naturalna powtórka.
 *
 * Czysty TypeScript bez Phasera, więc wszystko da się sprawdzić w Vitest.
 */

import type { Rng } from './rng';
import type { Word } from './types';

/** Ile dobrych odpowiedzi z rzędu czyni słowo „opanowanym”. */
export const MASTERY_STREAK = 3;

export interface WordProgress {
  /** Ile poprawnych odpowiedzi z rzędu (0 po pomyłce). */
  readonly streak: number;
  /** Czy ostatnia odpowiedź na to słowo była zła. */
  readonly lastWrong: boolean;
}

/** Postęp wszystkich słówek: id słówka → zapis. */
export type WordProgressMap = Record<string, WordProgress>;

/** Czy słówko jest już opanowane (3 dobre odpowiedzi z rzędu). */
export function isMastered(progress: WordProgressMap, wordId: string): boolean {
  return (progress[wordId]?.streak ?? 0) >= MASTERY_STREAK;
}

/**
 * Waga losowania słówka — im większa, tym częściej wypada.
 *
 * - ostatnio pomylone: 6 (najczęstsza powtórka),
 * - nowe (jeszcze nieodpowiedziane): 4,
 * - w trakcie nauki: 3,
 * - opanowane: 1 (rzadka powtórka).
 */
export function wordWeight(progress: WordProgressMap, wordId: string): number {
  const entry = progress[wordId];
  if (entry === undefined) return 4;
  if (entry.lastWrong) return 6;
  if (entry.streak >= MASTERY_STREAK) return 1;
  if (entry.streak > 0) return 3;
  return 4;
}

/** Zapisuje wynik odpowiedzi i zwraca nową mapę postępu (bez zmieniania starej). */
export function recordAnswer(
  progress: WordProgressMap,
  wordId: string,
  correct: boolean,
): WordProgressMap {
  const current = progress[wordId] ?? { streak: 0, lastWrong: false };
  const next: WordProgress = correct
    ? { streak: current.streak + 1, lastWrong: false }
    : { streak: 0, lastWrong: true };

  return { ...progress, [wordId]: next };
}

/**
 * Losuje słówko z wagami. `excludeIds` pozwala nie powtarzać słów w jednej
 * ręce; gdy wykluczone byłoby wszystko, losowanie wraca do pełnej listy.
 */
export function pickWord(
  rng: Rng,
  words: readonly Word[],
  progress: WordProgressMap,
  excludeIds: readonly string[] = [],
): Word {
  if (words.length === 0) {
    throw new RangeError('difficulty: pusta lista słówek');
  }

  const excluded = new Set(excludeIds);
  const withoutExcluded = words.filter((word) => !excluded.has(word.id));
  const pool = withoutExcluded.length > 0 ? withoutExcluded : words;

  const weights = pool.map((word) => wordWeight(progress, word.id));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = rng.next() * total;

  for (let index = 0; index < pool.length; index += 1) {
    roll -= weights[index]!;
    if (roll < 0) return pool[index]!;
  }
  return pool[pool.length - 1]!;
}
