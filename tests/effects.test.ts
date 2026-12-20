import { describe, expect, it } from 'vitest';
import rawEffects from '../src/data/effects.json';
import { parseEffects, pickComicWord, pickHitEffect, pickSpecialEffects } from '../src/systems/effects';
import { createRng } from '../src/systems/rng';
import type { EffectsData, HitEffectId } from '../src/systems/types';

const effects = parseEffects(rawEffects as unknown as EffectsData);

const KNOWN_IDS: readonly HitEffectId[] = ['squash', 'stars', 'comic', 'flight'];

/** Buduje dane z dowolnymi (także błędnymi) wartościami do testów walidacji. */
function data(effectIds: string[], comicWords: string[]): EffectsData {
  return { version: 1, effects: effectIds, comicWords } as unknown as EffectsData;
}

describe('effects.json', () => {
  it('ma cztery znane efekty bez powtórek', () => {
    expect(effects.effects.slice().sort()).toEqual(['comic', 'flight', 'squash', 'stars']);
    for (const id of effects.effects) expect(KNOWN_IDS).toContain(id);
  });

  it('ma napisy do dymku komiksowego, wszystkie niepuste', () => {
    expect(effects.comicWords.length).toBeGreaterThan(0);
    expect(effects.comicWords).toContain('BONK!');
    for (const word of effects.comicWords) expect(word.trim()).not.toBe('');
  });
});

describe('parseEffects', () => {
  it('odrzuca za krótką albo pustą listę efektów', () => {
    expect(() => parseEffects(data([], ['BONK!']))).toThrow(/co najmniej/);
    expect(() => parseEffects(data(['squash'], ['BONK!']))).toThrow(/co najmniej/);
  });

  it('odrzuca nieznany i powtórzony efekt', () => {
    expect(() => parseEffects(data(['squash', 'laser'], ['BONK!']))).toThrow(/nieznany efekt/);
    expect(() => parseEffects(data(['squash', 'squash'], ['BONK!']))).toThrow(/powtórzony efekt/);
  });

  it('odrzuca brak napisów do dymku', () => {
    expect(() => parseEffects(data(['squash', 'stars'], []))).toThrow(/comicWords/);
    expect(() => parseEffects(data(['squash', 'stars'], [' ']))).toThrow(/comicWords/);
  });
});

describe('losowanie efektów', () => {
  it('pickHitEffect zwraca efekt z listy i powtarza wynik przy tym samym ziarnie', () => {
    const first = pickHitEffect(createRng(11), effects.effects);
    const second = pickHitEffect(createRng(11), effects.effects);

    expect(effects.effects).toContain(first);
    expect(first).toBe(second);
  });

  it('cios specjalny dostaje dwa różne efekty', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const [first, second] = pickSpecialEffects(createRng(seed), effects.effects);
      expect(first).not.toBe(second);
    }
  });

  it('comicWord pochodzi z listy w danych', () => {
    const word = pickComicWord(createRng(5), effects.comicWords);
    expect(effects.comicWords).toContain(word);
  });
});
