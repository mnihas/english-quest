import type { MineData, MineStrikeData } from './types';

/**
 * Uderzenie w złotą żyłę (W-196): znacznik chodzi po pasku tam i z powrotem,
 * a gracz jednym dotknięciem zatrzymuje go jak najbliżej środka. Trafienie
 * odkopuje zgubę Czekusia (`visitorFinds.ts`), pudło nic nie zabiera.
 * Liczby są w `mine.json`, w polu `strike`.
 */
export interface MineStrike {
  /** Miejsce znacznika na pasku, od 0 do 1. */
  readonly position: number;
  readonly direction: 1 | -1;
  /** Czas przelotu z brzegu na brzeg (ms). */
  readonly sweepMs: number;
}

export type StrikeResult = 'perfect' | 'good' | 'miss';

/** Zaczyna od lewego brzegu; na każdej następnej złotej żyle znacznik jest szybszy. */
export function createStrike(level: number, config: MineData): MineStrike {
  const { sweepMs, fasterMs, fastestMs } = config.strike;
  const veinsBefore = Math.max(0, Math.floor(level / config.goldEvery) - 1);
  return {
    position: 0,
    direction: 1,
    sweepMs: Math.max(fastestMs, sweepMs - veinsBefore * fasterMs),
  };
}

/** Przesuwa znacznik; na brzegu paska zawraca. */
export function stepStrike(strike: MineStrike, deltaMs: number): MineStrike {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return strike;
  // Tam i z powrotem to droga długości 2: 0–1 w prawo, 1–2 w lewo.
  const start = strike.direction === 1 ? strike.position : 2 - strike.position;
  const path = (start + deltaMs / strike.sweepMs) % 2;
  return path <= 1
    ? { ...strike, position: path, direction: 1 }
    : { ...strike, position: 2 - path, direction: -1 };
}

export function strikeResult(position: number, rules: MineStrikeData): StrikeResult {
  const distance = Math.abs(position - 0.5);
  if (distance <= rules.perfectHalf) return 'perfect';
  return distance <= rules.goodHalf ? 'good' : 'miss';
}

/** O ile uderzenie zbliża do zguby Czekusia. */
export function strikeDig(result: StrikeResult, rules: MineStrikeData): number {
  if (result === 'miss') return 0;
  return result === 'perfect' ? rules.perfectDig : rules.goodDig;
}
