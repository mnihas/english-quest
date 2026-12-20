import { describe, expect, it } from 'vitest';
import { createRng } from '../src/systems/rng';

describe('createRng', () => {
  it('to samo ziarno daje ten sam wynik', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const first = Array.from({ length: 20 }, () => a.next());
    const second = Array.from({ length: 20 }, () => b.next());
    expect(first).toEqual(second);
  });

  it('różne ziarna dają różne wyniki', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('next() zwraca liczbę z zakresu [0, 1)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('int() zwraca liczby całkowite z zakresu, granice włącznie', () => {
    const rng = createRng(99);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i += 1) {
      const value = rng.int(3, 5);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThanOrEqual(5);
      seen.add(value);
    }
    expect(seen).toEqual(new Set([3, 4, 5]));
  });

  it('int() z min === max zwraca tę samą liczbę', () => {
    const rng = createRng(5);
    expect(rng.int(4, 4)).toBe(4);
  });

  it('int() odrzuca odwrócony zakres', () => {
    const rng = createRng(5);
    expect(() => rng.int(5, 3)).toThrow(RangeError);
  });

  it('pick() wybiera element z tablicy', () => {
    const rng = createRng(42);
    const cards = ['wilk', 'skrzynia', 'ognisko'];
    for (let i = 0; i < 100; i += 1) {
      expect(cards).toContain(rng.pick(cards));
    }
  });

  it('pick() odrzuca pustą tablicę', () => {
    const rng = createRng(42);
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it('shuffle() zachowuje elementy i nie zmienia oryginału', () => {
    const rng = createRng(2024);
    const items = [1, 2, 3, 4, 5];
    const shuffled = rng.shuffle(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
    expect(shuffled).toHaveLength(items.length);
    expect(shuffled.slice().sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('shuffle() z tym samym ziarnem daje tę samą kolejność', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(createRng(8).shuffle(items)).toEqual(createRng(8).shuffle(items));
  });

  it('chance() respektuje skrajne prawdopodobieństwa', () => {
    const rng = createRng(1234);
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
  });
});
