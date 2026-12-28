import { describe, expect, it } from 'vitest';
import { MINE_DATA } from '../src/systems/gameData';
import {
  createStrike,
  stepStrike,
  strikeDig,
  strikeResult,
  type StrikeResult,
} from '../src/systems/mineStrike';

const RULES = MINE_DATA.strike;

describe('uderzenie w złotą żyłę (W-196)', () => {
  it('znacznik chodzi od brzegu do brzegu i nigdy nie wychodzi poza pasek', () => {
    let strike = createStrike(5, MINE_DATA);
    expect(strike.position).toBe(0);
    strike = stepStrike(strike, RULES.sweepMs / 2);
    expect(strike.position).toBeCloseTo(0.5);
    strike = stepStrike(strike, RULES.sweepMs);
    expect(strike.position).toBeCloseTo(0.5);
    expect(strike.direction).toBe(-1);
    for (let i = 0; i < 500; i += 1) {
      strike = stepStrike(strike, 7 + i * 13);
      expect(strike.position).toBeGreaterThanOrEqual(0);
      expect(strike.position).toBeLessThanOrEqual(1);
    }
    expect(stepStrike(strike, Number.NaN)).toBe(strike);
    expect(stepStrike(strike, -5)).toBe(strike);
  });

  it('na głębszych żyłach znacznik przyspiesza, ale tylko do granicy', () => {
    const sweep = (level: number): number => createStrike(level, MINE_DATA).sweepMs;
    expect(sweep(5)).toBe(RULES.sweepMs);
    expect(sweep(10)).toBe(RULES.sweepMs - RULES.fasterMs);
    expect(sweep(500)).toBe(RULES.fastestMs);
    // Złote pole widać pod znacznikiem co najmniej 100 ms także przy największej szybkości.
    expect(RULES.perfectHalf * 2 * RULES.fastestMs).toBeGreaterThanOrEqual(100);
  });

  it.each<[number, StrikeResult]>([
    [0.5, 'perfect'],
    [0.5 + RULES.perfectHalf - 0.001, 'perfect'],
    [0.5 - RULES.perfectHalf - 0.001, 'good'],
    [0.5 + RULES.goodHalf - 0.001, 'good'],
    [0.5 - RULES.goodHalf - 0.001, 'miss'],
    [0, 'miss'],
    [1, 'miss'],
  ])('miejsce %f to „%s”', (position, result) => {
    expect(strikeResult(position, RULES)).toBe(result);
  });

  it('trafienie w środek kopie najgłębiej, a pudło nic nie zabiera', () => {
    expect(strikeDig('perfect', RULES)).toBeGreaterThan(strikeDig('good', RULES));
    expect(strikeDig('good', RULES)).toBeGreaterThan(0);
    expect(strikeDig('miss', RULES)).toBe(0);
  });
});
