/**
 * Losowość z ziarnem (seed).
 *
 * Ten sam seed zawsze daje ten sam ciąg liczb, więc runę można powtórzyć
 * podczas szukania błędów. Czysty TypeScript — bez Phaser, żeby dało się
 * testować w Vitest.
 */

export interface Rng {
  /** Liczba z zakresu [0, 1). */
  next(): number;
  /** Liczba całkowita z zakresu [min, max] (obie granice włącznie). */
  int(min: number, max: number): number;
  /** Losowy element tablicy (tablica nie może być pusta). */
  pick<T>(items: readonly T[]): T;
  /** Nowa tablica z tymi samymi elementami w losowej kolejności. */
  shuffle<T>(items: readonly T[]): T[];
  /** `true` z prawdopodobieństwem `p` (0 = nigdy, 1 = zawsze). */
  chance(p: number): boolean;
}

/**
 * Generator liczb pseudolosowych mulberry32.
 * Szybki, deterministyczny i wystarczająco dobry do gry.
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`rng.int: niepoprawny zakres ${min}..${max}`);
    }
    return min + Math.floor(next() * (max - min + 1));
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError('rng.pick: pusta tablica');
    }
    return items[Math.floor(next() * items.length)]!;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      const temp = result[i]!;
      result[i] = result[j]!;
      result[j] = temp;
    }
    return result;
  };

  const chance = (p: number): boolean => next() < p;

  return { next, int, pick, shuffle, chance };
}
