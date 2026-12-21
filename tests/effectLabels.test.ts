import { describe, expect, it } from 'vitest';
import { effectLabel, popupLabel } from '../src/ui/effectLabels';

describe('odmiana efektów', () => {
  it('pojedyncze efekty mają liczbę pojedynczą', () => {
    expect(effectLabel('damage', 1)).toBe('+1 cios');
    expect(effectLabel('shield', 1)).toBe('+1 tarcza');
    expect(effectLabel('draw', 1)).toBe('+1 karta');
    expect(effectLabel('heart', 1)).toBe('+1 serce');
  });

  it('większe liczby mają liczbę mnogą', () => {
    expect(effectLabel('damage', 2)).toBe('+2 ciosy');
    expect(effectLabel('shield', 3)).toBe('+3 tarcze');
    expect(effectLabel('draw', 2)).toBe('+2 karty');
    expect(effectLabel('heart', 2)).toBe('+2 serca');
  });

  it('napisy nad miniaturą: minus przy obrażeniach, plus przy resztie', () => {
    expect(popupLabel('damage', 2)).toBe('-2');
    expect(popupLabel('shield', 1)).toBe('+1 tarcza');
    expect(popupLabel('heart', 2)).toBe('+2 serca');
    expect(popupLabel('draw', 2)).toBe('+2 karty');
  });
});
