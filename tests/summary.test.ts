import { describe, expect, it } from 'vitest';
import {
  EMPTY_BATTLE_SUMMARY,
  afterHit,
} from '../src/systems/summary';

describe('afterHit', () => {
  it('sumuje obrażenia i zapamiętuje najlepsze combo', () => {
    const first = afterHit(EMPTY_BATTLE_SUMMARY, 3, 1);
    const second = afterHit(first, 4, 3);

    expect(first).toEqual({ damageDealt: 3, bestCombo: 1 });
    expect(second).toEqual({ damageDealt: 7, bestCombo: 3 });
  });

  it('nie zmniejsza najlepszego combo', () => {
    const summary = afterHit(EMPTY_BATTLE_SUMMARY, 2, 4);
    const next = afterHit(summary, 1, 1);

    expect(next.bestCombo).toBe(4);
    expect(next.damageDealt).toBe(3);
  });

  it('nie zmienia starego podsumowania', () => {
    const summary = afterHit(EMPTY_BATTLE_SUMMARY, 2, 2);
    afterHit(summary, 5, 5);

    expect(summary).toEqual({ damageDealt: 2, bestCombo: 2 });
  });

  it('pomija ujemne wartości', () => {
    expect(afterHit(EMPTY_BATTLE_SUMMARY, -5, -2)).toBe(EMPTY_BATTLE_SUMMARY);
  });

  it('nie tworzy nowego obiektu, gdy nic się nie zmienia', () => {
    const summary = afterHit(EMPTY_BATTLE_SUMMARY, 2, 2);
    expect(afterHit(summary, 0, 1)).toBe(summary);
  });
});
