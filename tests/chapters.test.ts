import { describe, expect, it } from 'vitest';
import { CHAPTERS, isChapter, pickChapterGroup, stepChapter } from '../src/systems/chapters';
import { pickChapterWord } from '../src/systems/difficulty';
import {
  ALL_WORDS,
  MINE_DATA,
  sentencesUpToChapter,
  wordsUpToChapter,
} from '../src/systems/gameData';
import { answerMineRock, startMineRun } from '../src/systems/mine';
import type { MineContext, MineRound } from '../src/systems/mine';
import { questionById } from '../src/systems/questions';
import { createRng } from '../src/systems/rng';
import { fitBodySize } from '../src/ui/textStyles';

const wordById = new Map(ALL_WORDS.map((word) => [word.id, word]));

/** Bezbłędna wyprawa od poziomu 1; zwraca pytania z kolejnych poziomów. */
function perfectRun(chapter: number, seed: number, levels: number): MineRound[] {
  const context: MineContext = {
    config: MINE_DATA,
    chapter,
    words: wordsUpToChapter(chapter),
    sentences: sentencesUpToChapter(chapter),
    demonstratives: true,
    progress: {},
    rng: createRng(seed),
  };
  let run = startMineRun(context);
  const rounds: MineRound[] = [];
  while (rounds.length < levels) {
    const round = run.round!;
    rounds.push(round);
    run = answerMineRock(run, context, round.rocks.findIndex((rock) => rock.correct)).run;
  }
  return rounds;
}

describe('rozdziały (W-116, W-117)', () => {
  it('numery 0–8 i przechodzenie w kółko', () => {
    expect(CHAPTERS).toHaveLength(9);
    for (const bad of [-1, 9, 2.5, '3', null, undefined, NaN]) expect(isChapter(bad)).toBe(false);
    expect(stepChapter(0, -1)).toBe(8);
    expect(stepChapter(8, 1)).toBe(0);
    expect(stepChapter(3, 1)).toBe(4);
  });

  it('2000 losowań: ok. 3/4 z wybranego rozdziału, reszta z wcześniejszych, nic z późniejszych', () => {
    const rng = createRng(7);
    let current = 0;
    for (let index = 0; index < 2000; index += 1) {
      const word = pickChapterWord(rng, ALL_WORDS, 4, {});
      expect(word.unit).toBeLessThanOrEqual(4);
      if (word.unit === 4) current += 1;
    }
    expect(current / 2000).toBeGreaterThan(0.71);
    expect(current / 2000).toBeLessThan(0.79);
  });

  it('rozdział 0 nie ma powtórek', () => {
    const rng = createRng(3);
    for (let index = 0; index < 200; index += 1) {
      expect(pickChapterWord(rng, ALL_WORDS, 0, {}).unit).toBe(0);
    }
  });

  it('gdy jedna grupa jest wykluczona, losuje z drugiej', () => {
    const rng = createRng(5);
    const words = wordsUpToChapter(2);
    const current = words.filter((word) => word.unit === 2).map((word) => word.id);
    const earlier = words.filter((word) => word.unit < 2).map((word) => word.id);
    for (let index = 0; index < 50; index += 1) {
      expect(pickChapterWord(rng, words, 2, {}, current).unit).toBeLessThan(2);
      expect(pickChapterWord(rng, words, 2, {}, earlier).unit).toBe(2);
    }
    expect(pickChapterGroup(rng, [], 2)).toEqual([]);
  });
});

describe('kopalnia w każdym rozdziale (W-117)', () => {
  for (const chapter of CHAPTERS) {
    it(`rozdział ${String(chapter)}: wyprawy do poziomu 30 mają poprawne skały`, () => {
      for (let seed = 1; seed <= 15; seed += 1) {
        const rounds = perfectRun(chapter, seed, 30);
        for (const round of rounds) {
          const labels = round.rocks.map((rock) => rock.label.toLowerCase());
          expect(new Set(labels).size).toBe(labels.length);
          expect(round.rocks.filter((rock) => rock.correct)).toHaveLength(1);
          if (round.wordId !== null) {
            const word = wordById.get(round.wordId)!;
            expect(word.unit).toBeLessThanOrEqual(chapter);
            const demonstrative =
              round.level >= 6 && round.level <= 10 && word.thing === true && chapter >= 3;
            expect(round.demonstrative !== null).toBe(demonstrative);
            expect(round.proximity !== null).toBe(demonstrative);
          }
        }
        // Od poziomu 21 co drugie pytanie to zdanie z luką.
        expect(rounds.filter((round) => round.kind === 'sentence')).toHaveLength(5);
      }
    });
  }

  it('poziomy 6–10 bez this/that mają 3 skały z tego samego tematu', () => {
    const topicOf = new Map(ALL_WORDS.map((word) => [word.en, word.topic]));
    const sizes = new Map<string, number>();
    for (const word of ALL_WORDS) sizes.set(word.topic, (sizes.get(word.topic) ?? 0) + 1);
    let checked = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      for (const round of perfectRun(7, seed, 10).slice(5)) {
        if (round.demonstrative !== null) continue;
        expect(round.rocks).toHaveLength(3);
        const topic = topicOf.get(round.answer)!;
        if (sizes.get(topic)! < 3) continue;
        for (const rock of round.rocks) expect(topicOf.get(rock.label)).toBe(topic);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe('arena w każdym rozdziale (W-117)', () => {
  it('każde słówko ma pytanie z 4 różnymi odpowiedziami bez późniejszych rozdziałów', () => {
    const unitOf = new Map(ALL_WORDS.map((word) => [word.en, word.unit]));
    for (const chapter of CHAPTERS) {
      const words = wordsUpToChapter(chapter);
      for (const word of words) {
        const question = questionById(createRng(1), { words, sentences: [] }, word.id, 'pl-en')!;
        expect(new Set(question.choices).size).toBe(4);
        for (const choice of question.choices) {
          expect(unitOf.get(choice)).toBeLessThanOrEqual(chapter);
        }
      }
    }
  });
});

describe('długie napisy (W-117)', () => {
  it('najdłuższe słowo mieści się na najwęższej skale, a krótkie mają pełny rozmiar', () => {
    const narrowest = 150 - 28;
    expect(fitBodySize('jacket', narrowest, 26)).toBe(26);
    expect(fitBodySize('in the afternoon', narrowest, 26)).toBe(26);
    for (const word of ALL_WORDS) {
      const size = fitBodySize(word.en, narrowest, 26);
      const longest = Math.max(...word.en.split(' ').map((part) => part.length));
      expect(size).toBeGreaterThanOrEqual(20);
      // Tabliczka na skale ma 20 px zapasu poza szerokością napisu.
      expect(longest * size * 0.4).toBeLessThanOrEqual(150 - 14);
    }
  });
});
