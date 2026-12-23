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
import { createEmptyWordProgress } from '../src/systems/wordStages';
import type { WordProgress } from '../src/systems/wordStages';
import rawWords from '../src/data/words.json';

const wordsData = rawWords as unknown as WordsData;

function entry(streak: number, lastWrong: boolean): WordProgress {
  return { ...createEmptyWordProgress(), streak, lastWrong };
}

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
    expect(wordWeight({ nowe: entry(0, false) }, 'nowe')).toBe(4);
    expect(wordWeight({ nowe: entry(1, false) }, 'nowe')).toBe(3);
    expect(wordWeight({ nowe: entry(MASTERY_STREAK, false) }, 'nowe')).toBe(1);
    expect(wordWeight({ nowe: entry(1, true) }, 'nowe')).toBe(6);
  });

  it('słowo jest opanowane po trzech dobrych odpowiedziach z rzędu', () => {
    expect(isMastered({}, 'a')).toBe(false);
    expect(isMastered({ a: entry(2, false) }, 'a')).toBe(false);
    expect(isMastered({ a: entry(3, false) }, 'a')).toBe(true);
  });
});

describe('recordAnswer', () => {
  it('poprawna odpowiedź zwiększa serię, zła ją zeruje', () => {
    const once = recordAnswer({}, 'a', true);
    expect(once.a).toEqual(entry(1, false));

    const twice = recordAnswer(once, 'a', true);
    expect(twice.a).toEqual(entry(2, false));

    const wrong = recordAnswer(twice, 'a', false);
    expect(wrong.a).toEqual(entry(0, true));
  });

  it('nie zmienia starej mapy i nie rusza innych słówek', () => {
    const progress: WordProgressMap = { a: entry(2, false) };
    const next = recordAnswer(progress, 'b', true);

    expect(progress).toEqual({ a: entry(2, false) });
    expect(next.b).toEqual(entry(1, false));
    expect(next.a).toEqual(entry(2, false));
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
    const progress: WordProgressMap = { opanowane: entry(3, false) };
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
    const progress: WordProgressMap = { pomylone: entry(0, true) };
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
