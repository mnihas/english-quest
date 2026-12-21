import { describe, expect, it } from 'vitest';
import {
  MASTERY_STREAK,
  isMastered,
  pickWord,
  recordAnswer,
  wordWeight,
} from '../src/systems/difficulty';
import type { WordProgressMap } from '../src/systems/difficulty';
import { createRng } from '../src/systems/rng';
import type { Word, WordsData } from '../src/systems/types';
import rawWords from '../src/data/words.json';

const wordsData = rawWords as unknown as WordsData;

function word(id: string): Word {
  return {
    id,
    en: id,
    pl: id,
    unit: 3,
    topic: 'test',
    level: 1,
    icon: null,
  };
}

describe('wordWeight', () => {
  it('nowe słowo ma wagę 4, opanowane 1, pomylone 6', () => {
    expect(wordWeight({}, 'nowe')).toBe(4);
    expect(wordWeight({ nowe: { streak: 0, lastWrong: false } }, 'nowe')).toBe(4);
    expect(wordWeight({ nowe: { streak: 1, lastWrong: false } }, 'nowe')).toBe(3);
    expect(wordWeight({ nowe: { streak: MASTERY_STREAK, lastWrong: false } }, 'nowe')).toBe(1);
    expect(wordWeight({ nowe: { streak: 1, lastWrong: true } }, 'nowe')).toBe(6);
  });

  it('słowo jest opanowane po trzech dobrych odpowiedziach z rzędu', () => {
    expect(isMastered({}, 'a')).toBe(false);
    expect(isMastered({ a: { streak: 2, lastWrong: false } }, 'a')).toBe(false);
    expect(isMastered({ a: { streak: 3, lastWrong: false } }, 'a')).toBe(true);
  });
});

describe('recordAnswer', () => {
  it('poprawna odpowiedź zwiększa serię, zła ją zeruje', () => {
    const once = recordAnswer({}, 'a', true);
    expect(once.a).toEqual({ streak: 1, lastWrong: false });

    const twice = recordAnswer(once, 'a', true);
    expect(twice.a).toEqual({ streak: 2, lastWrong: false });

    const wrong = recordAnswer(twice, 'a', false);
    expect(wrong.a).toEqual({ streak: 0, lastWrong: true });
  });

  it('nie zmienia starej mapy i nie rusza innych słówek', () => {
    const progress: WordProgressMap = { a: { streak: 2, lastWrong: false } };
    const next = recordAnswer(progress, 'b', true);

    expect(progress).toEqual({ a: { streak: 2, lastWrong: false } });
    expect(next.b).toEqual({ streak: 1, lastWrong: false });
    expect(next.a).toEqual({ streak: 2, lastWrong: false });
  });
});

describe('pickWord', () => {
  it('losuje słowo z listy i pomija wykluczone', () => {
    const list = [word('a'), word('b'), word('c')];
    const picked = pickWord(createRng(1), list, {}, ['a', 'b']);
    expect(picked.id).toBe('c');
  });

  it('gdy wykluczone są wszystkie, wraca do pełnej listy', () => {
    const list = [word('a'), word('b')];
    const picked = pickWord(createRng(2), list, {}, ['a', 'b']);
    expect(['a', 'b']).toContain(picked.id);
  });

  it('nowe słowa wypadają częściej niż opanowane', () => {
    const list = [word('nowe'), word('opanowane')];
    const progress: WordProgressMap = { opanowane: { streak: 3, lastWrong: false } };
    const rng = createRng(3);

    let fresh = 0;
    let mastered = 0;
    for (let index = 0; index < 400; index += 1) {
      if (pickWord(rng, list, progress).id === 'nowe') fresh += 1;
      else mastered += 1;
    }

    expect(fresh).toBeGreaterThan(mastered * 2);
  });

  it('pomylone słowo wypada częściej niż nowe', () => {
    const list = [word('pomylone'), word('nowe')];
    const progress: WordProgressMap = { pomylone: { streak: 0, lastWrong: true } };
    const rng = createRng(4);

    let wrong = 0;
    for (let index = 0; index < 400; index += 1) {
      if (pickWord(rng, list, progress).id === 'pomylone') wrong += 1;
    }

    // Waga 6 do 4 — pomylone powinno wypaść wyraźnie częściej.
    expect(wrong).toBeGreaterThan(200);
  });

  it('rzuca błąd przy pustej liście', () => {
    expect(() => pickWord(createRng(5), [], {})).toThrow(RangeError);
  });

  it('w prawdziwych danych losuje istniejące słówko', () => {
    const picked = pickWord(createRng(6), wordsData.words, {});
    expect(wordsData.words.some((item) => item.id === picked.id)).toBe(true);
  });
});
