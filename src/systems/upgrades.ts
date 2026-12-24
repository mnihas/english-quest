/**
 * Wspólne zasady kupowania ulepszeń za rudę: warsztat kopalni (W-111)
 * i rozbudowa kuźni (W-129). Czysty TypeScript bez Phasera.
 */

/** Powód, dla którego nie da się kupić następnego poziomu. */
export type UpgradeBlock = 'max' | 'words' | 'ore';

/** Stan jednego ulepszenia: cena, brak rudy, brak słówek i powód blokady. */
export interface LevelOffer {
  /** Kupiony poziom (0 = brak). */
  readonly level: number;
  readonly maxLevel: number;
  readonly nextLevel: number;
  /** Cena następnego poziomu; null = najwyższy poziom. */
  readonly cost: number | null;
  /** Ile opanowanych słówek wymaga następny poziom (0 = nie wymaga). */
  readonly wordsNeeded: number;
  readonly masteredWords: number;
  readonly wordsMissing: number;
  readonly ore: number;
  readonly oreMissing: number;
  /** null = można kupić. */
  readonly blockedBy: UpgradeBlock | null;
  readonly canBuy: boolean;
}

/** Liczba całkowita nie mniejsza niż 0; uszkodzone wartości dają 0. */
export function safeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** Ogranicza poziom do 0..max (uszkodzone wartości dają 0). */
export function clampUpgradeLevel(level: unknown, maxLevel: number): number {
  const max = Math.max(0, Math.floor(maxLevel));
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0) return 0;
  return Math.min(max, level);
}

/**
 * Kolejność sprawdzania: najwyższy poziom, potem słówka, na końcu ruda.
 * Opanowanych słówek wymaga tylko ostatni poziom.
 */
export function levelOffer(
  prices: readonly number[],
  currentLevel: number,
  masteredWordsForTop: number,
  ore: number,
  masteredWords: number,
): LevelOffer {
  const maxLevel = prices.length;
  const level = clampUpgradeLevel(currentLevel, maxLevel);
  const safeOre = safeCount(ore);
  const safeMastered = safeCount(masteredWords);
  const isMax = level >= maxLevel;
  const nextLevel = isMax ? level : level + 1;
  const cost = isMax ? null : (prices[level] ?? 0);
  const wordsNeeded = !isMax && nextLevel === maxLevel ? masteredWordsForTop : 0;
  const wordsMissing = Math.max(0, wordsNeeded - safeMastered);
  const oreMissing = Math.max(0, (cost ?? 0) - safeOre);
  let blockedBy: UpgradeBlock | null = null;
  if (isMax) blockedBy = 'max';
  else if (wordsMissing > 0) blockedBy = 'words';
  else if (oreMissing > 0) blockedBy = 'ore';

  return {
    level,
    maxLevel,
    nextLevel,
    cost,
    wordsNeeded,
    masteredWords: safeMastered,
    wordsMissing,
    ore: safeOre,
    oreMissing,
    blockedBy,
    canBuy: blockedBy === null,
  };
}
