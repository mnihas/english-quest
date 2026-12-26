import { beforeEach, describe, expect, it } from 'vitest';
import type { MineRound } from '../src/systems/mine';
import { answerSpeech, revealContent, wordPairs } from '../src/systems/mineReveal';
import { ALL_WORDS, sentencesUpToChapter } from '../src/systems/gameData';
import { resetSettings } from '../src/systems/settings';

const sentence = sentencesUpToChapter(8)[0]!;
const word: MineRound = {
  level: 1,
  kind: 'word',
  wordId: 'jacket',
  sentenceId: null,
  prompt: 'kurtka',
  answer: 'jacket',
  plural: false,
  demonstrative: null,
  proximity: null,
  rocks: [],
  timeLimitSeconds: null,
};
const gap: MineRound = {
  ...word,
  kind: 'sentence',
  wordId: null,
  sentenceId: sentence.id,
  prompt: 'I ___ a jacket.',
  answer: 'have got',
};

describe('okienko po odpowiedzi w kopalni', () => {
  beforeEach(() => resetSettings(null));

  it('słowo czyta samo, a zdanie w całości bez luki', () => {
    expect(answerSpeech(word, 'jacket')).toBe('jacket');
    expect(answerSpeech(gap, 'have got')).toBe('I have got a jacket.');
  });

  it('słowo pokazuje jako parę, a zdanie z tłumaczeniem', () => {
    expect(revealContent(word, 'jacket', [sentence])).toEqual({
      display: 'kurtka = jacket',
      sub: '',
      speech: 'jacket',
    });
    expect(revealContent(gap, 'have got', [sentence])).toEqual({
      display: 'I have got a jacket.',
      sub: sentence.pl,
      speech: 'I have got a jacket.',
    });
    expect(revealContent(gap, 'have got', []).sub).toBe('');
  });

  it('listy podsumowania pomijają nieznane id', () => {
    const [first, second] = ALL_WORDS;
    expect(wordPairs([second!.id, 'nie-ma', first!.id], ALL_WORDS)).toEqual([
      `${second!.en} = ${second!.pl}`,
      `${first!.en} = ${first!.pl}`,
    ]);
  });
});
