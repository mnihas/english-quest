import { describe, expect, it } from 'vitest';
import { resetSettings, setCardLang, setUiLang } from '../src/systems/settings';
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

  it('od 5 wzwyż odmiana w dopełniaczu, a przy 22–24 znów forma dla 2–4 (W-83)', () => {
    const cases = [
      ['damage', '+1 cios', '+2 ciosy', '+5 ciosów', '+12 ciosów', '+22 ciosy'],
      ['heart', '+1 serce', '+2 serca', '+5 serc', '+12 serc', '+22 serca'],
      ['shield', '+1 tarcza', '+2 tarcze', '+5 tarcz', '+12 tarcz', '+22 tarcze'],
      ['draw', '+1 karta', '+2 karty', '+5 kart', '+12 kart', '+22 karty'],
    ] as const;
    for (const [type, one, two, five, twelve, twentyTwo] of cases) {
      expect(effectLabel(type, 1)).toBe(one);
      expect(effectLabel(type, 2)).toBe(two);
      expect(effectLabel(type, 5)).toBe(five);
      expect(effectLabel(type, 12)).toBe(twelve);
      expect(effectLabel(type, 22)).toBe(twentyTwo);
    }
  });

  it('wylatujące napisy odmieniają się tak samo: 5, 12 i 22', () => {
    expect(popupLabel('shield', 5)).toBe('+5 tarcz');
    expect(popupLabel('heart', 5)).toBe('+5 serc');
    expect(popupLabel('draw', 5)).toBe('+5 kart');
    expect(popupLabel('shield', 12)).toBe('+12 tarcz');
    expect(popupLabel('shield', 22)).toBe('+22 tarcze');
  });

  it('napisy nad miniaturą: minus przy obrażeniach, plus przy resztie', () => {
    expect(popupLabel('damage', 2)).toBe('-2');
    expect(popupLabel('shield', 1)).toBe('+1 tarcza');
    expect(popupLabel('heart', 2)).toBe('+2 serca');
    expect(popupLabel('draw', 2)).toBe('+2 karty');
  });

  it('wylatujące napisy odmieniają się i idą za językiem kart, nie interfejsu (K-9)', () => {
    resetSettings(null);
    setUiLang('en');
    setCardLang('pl');
    expect(popupLabel('shield', 2)).toBe('+2 tarcze');
    expect(popupLabel('heart', 2)).toBe('+2 serca');
    expect(popupLabel('draw', 2)).toBe('+2 karty');

    resetSettings(null);
    setUiLang('pl');
    setCardLang('en');
    expect(popupLabel('shield', 2)).toBe('+2 shields');
    expect(popupLabel('heart', 2)).toBe('+2 hearts');
    expect(popupLabel('draw', 2)).toBe('+2 cards');
    resetSettings(null);
  });
});
