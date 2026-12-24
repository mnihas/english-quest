import { describe, expect, it } from 'vitest';
import rawTexts from '../src/data/texts.json';
import { hasText, text } from '../src/systems/texts';
import type { TextsData } from '../src/systems/types';

const data = rawTexts as unknown as TextsData;

describe('text', () => {
  it('zwraca napis i podstawia miejsca', () => {
    expect(text('battle.combo', { n: 3 })).toBe('Seria: 3');
    expect(text('battle.enemyDefeated', { name: 'Śluz' })).toBe('Pokonałeś: Śluz!');
  });

  it('nie zostawia nieznanych miejsc, gdy brakuje wartości', () => {
    expect(text('battle.combo', {})).toBe('Seria: {n}');
  });

  it('nieznany klucz zwraca sam klucz', () => {
    expect(text('nie.ma.takiego')).toBe('nie.ma.takiego');
    expect(hasText('nie.ma.takiego')).toBe(false);
  });

  it('ma klucze potrzebne na ekranach', () => {
    for (const key of [
      'app.title',
      'battle.playHint',
      'battle.critic',
      'battle.combo',
      'battle.hit',
      'battle.playCard',
      'battle.risk',
      'battle.riskMiss',
      'battle.lethal',
      'battle.missPair',
      'battle.reward',
      'battle.record',
      'battle.restart',
      'tutorial.card',
      'tutorial.damage',
      'tutorial.ally',
      'battle.turnStats',
      'battle.deckButton',
      'battle.deckTitle',
      'battle.deckDraw',
      'battle.deckDiscard',
      'battle.deckHand',
      'battle.deckSection',
      'battle.deckEmpty',
      'battle.deckClose',
      'battle.exitTitle',
      'battle.exitBody',
      'battle.exitStay',
      'battle.exitLeave',
      'battle.listen',
      'battle.listenSlow',
      'battle.popupDamage',
      'battle.popupShield',
      'battle.popupHeart',
      'battle.popupDraw',
      'battle.popupAlly',
      'battle.summaryDamage',
      'battle.summaryCombo',
      'faction.kowale',
      'faction.kupcy',
      'faction.straznicy',
    ]) {
      expect(hasText(key)).toBe(true);
    }
  });
});

describe('teksty ekranów', () => {
  it('nie zawierają zakazanych słów: pytanie, błąd, wynik', () => {
    const forbidden = ['pytanie', 'błąd', 'wynik'];
    const problems: string[] = [];

    // „Pytanie” to w kuźni nazwa formy gramatycznej, a nie pytanie do gracza (UI.md 5.7).
    const grammar = ['forge.form.question', 'forge.forms.question'];
    for (const [key, map] of Object.entries(data.texts)) {
      if (grammar.includes(key)) continue;
      for (const [lang, value] of Object.entries(map)) {
        if (lang !== 'pl' || typeof value !== 'string') continue;
        const lower = value.toLowerCase();
        for (const word of forbidden) {
          if (lower.includes(word)) problems.push(`${key}: "${value}" zawiera "${word}"`);
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it('każdy napis jest niepusty w każdym języku', () => {
    for (const [key, map] of Object.entries(data.texts)) {
      for (const [lang, value] of Object.entries(map)) {
        expect(typeof value, `${key}.${lang}`).toBe('string');
        expect((value ?? '').trim(), `${key}.${lang}`).not.toBe('');
      }
    }
  });
});
