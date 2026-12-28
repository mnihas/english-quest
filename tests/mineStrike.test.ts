import { describe, expect, it } from 'vitest';
import { MINE_DATA } from '../src/systems/gameData';
import {
  createStrike,
  stepStrike,
  strikeDig,
  strikeResult,
  type StrikeResult,
} from '../src/systems/mineStrike';
import { createRng } from '../src/systems/rng';
import { createEmptyVisitorSave, sanitizeVisitorSave } from '../src/systems/visitor';
import { FIND_IDS, digForVisitor } from '../src/systems/visitorFinds';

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

describe('zguby Czekusia (W-196)', () => {
  const rng = createRng(3);

  it('odkopuje je po kolei, a nadmiar siły przechodzi na następną', () => {
    const first = digForVisitor(createEmptyVisitorSave(), 2, 3, rng);
    expect(first).toMatchObject({ found: null, visitor: { dug: 2, finds: [] } });
    const second = digForVisitor(first.visitor, 2, 3, rng);
    expect(second).toMatchObject({
      found: FIND_IDS[0],
      again: false,
      visitor: { dug: 1, finds: [FIND_IDS[0]] },
    });
    expect(digForVisitor(second.visitor, 0, 3, rng)).toMatchObject({ found: null, visitor: { dug: 1 } });
  });

  it('gdy gracz ma już wszystkie, Czekuś gubi którąś jeszcze raz', () => {
    const all = { ...createEmptyVisitorSave(), finds: FIND_IDS };
    const dig = digForVisitor(all, 3, 3, rng);
    expect(dig.again).toBe(true);
    expect(FIND_IDS).toContain(dig.found);
    expect(dig.visitor.finds).toEqual(FIND_IDS);
  });

  it('stary zapis nie ma zgub, a złe wartości są pomijane', () => {
    expect(sanitizeVisitorSave({ meetings: 2 })).toMatchObject({ finds: [], dug: 0 });
    expect(sanitizeVisitorSave({ finds: ['key', 'x', 'key', 'sock'], dug: -4 })).toMatchObject({
      finds: ['sock', 'key'],
      dug: 0,
    });
  });
});
