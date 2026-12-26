import { describe, expect, it } from 'vitest';
import { MINE_DATA, chapterWords, sentencesUpToChapter } from '../src/systems/gameData';
import {
  answerMineRock,
  availableMineStarts,
  createEmptyMineState,
  elevatorMineRun,
  goldWordsMissing,
  isGoldenLevel,
  medalFor,
  oreForLevel,
  passedLevelForDeepest,
  roundKindForLevel,
  settleMineRun,
  startMineRun,
  stopsForDeepest,
  timeLimitForLevel,
} from '../src/systems/mine';
import type { MineContext, MineRun } from '../src/systems/mine';
import { createRng } from '../src/systems/rng';
import { createEmptyWordProgress } from '../src/systems/wordStages';
import type { WordProgressMap } from '../src/systems/wordStages';

/** Rozdział 3 bez powtórek: samo zachowanie kopalni, bez losowania 3:1. */
const MINE_WORDS = chapterWords(3);
const MINE_SENTENCES = sentencesUpToChapter(3).filter((sentence) => sentence.unit === 3);

function context(seed = 1, progress: WordProgressMap = {}): MineContext {
  return {
    config: MINE_DATA,
    chapter: 3,
    words: MINE_WORDS,
    sentences: MINE_SENTENCES,
    demonstratives: true,
    progress,
    rng: createRng(seed),
  };
}

function rockIndex(run: MineRun, correct: boolean): number {
  const round = run.round;
  if (round === null) throw new Error('brak rundy');
  return round.rocks.findIndex((rock) => rock.correct === correct);
}

function answer(run: MineRun, ctx: MineContext, correct: boolean) {
  return answerMineRock(run, ctx, rockIndex(run, correct));
}

function masteredProgress(count: number): WordProgressMap {
  const progress: WordProgressMap = {};
  for (const word of MINE_WORDS.slice(0, count)) {
    progress[word.id] = { ...createEmptyWordProgress(), stage: 'mastered' };
  }
  return progress;
}

describe('ruda i złota żyła (W-94)', () => {
  it('ruda to numer poziomu, a na 5, 10, 15… razy 3', () => {
    expect(oreForLevel(1, MINE_DATA)).toBe(1);
    expect(oreForLevel(4, MINE_DATA)).toBe(4);
    expect(oreForLevel(5, MINE_DATA)).toBe(15);
    expect(oreForLevel(10, MINE_DATA)).toBe(30);
    expect(oreForLevel(15, MINE_DATA)).toBe(45);
    expect(isGoldenLevel(5, MINE_DATA)).toBe(true);
    expect(isGoldenLevel(6, MINE_DATA)).toBe(false);
  });

  it('dobra skała dodaje rudę i schodzi poziom niżej', () => {
    const ctx = context(4);
    const run = startMineRun(ctx, 1);
    const result = answer(run, ctx, true);

    expect(result.correct).toBe(true);
    expect(result.oreGained).toBe(1);
    expect(result.golden).toBe(false);
    expect(result.run.level).toBe(2);
    expect(result.run.ore).toBe(1);
    expect(result.run.deepestLevel).toBe(1);
    expect(result.run.round?.level).toBe(2);
  });

  it('piąty poziom daje Złotą żyłę i 15 rudy', () => {
    const ctx = context(5);
    const run = startMineRun(ctx, 5);
    const result = answer(run, ctx, true);

    expect(result.golden).toBe(true);
    expect(result.oreGained).toBe(15);
    expect(result.run.ore).toBe(15);
    expect(result.run.level).toBe(6);
  });
});

describe('pęknięcia i winda (W-94)', () => {
  it('zła skała pęka strop, nie zmienia poziomu i pokazuje dobrą odpowiedź', () => {
    const ctx = context(7);
    const run = startMineRun(ctx, 2);
    const round = run.round!;
    const result = answer(run, ctx, false);

    expect(result.correct).toBe(false);
    expect(result.collapsed).toBe(false);
    expect(result.correctLabel).toBe(round.answer);
    expect(result.correctIndex).toBe(round.rocks.findIndex((rock) => rock.correct));
    expect(result.run.level).toBe(2);
    expect(result.run.cracks).toBe(1);
    expect(result.run.round?.level).toBe(2);
  });

  it('po trzech pęknięciach strop się wali i zostaje połowa rudy (zaokrąglona w górę)', () => {
    const ctx = context(8);
    const start = startMineRun(ctx, 5);
    let run: MineRun = { ...start, ore: 5, cracks: 0 };

    run = answer(run, ctx, false).run;
    expect(run.status).toBe('active');
    run = answer(run, ctx, false).run;
    expect(run.status).toBe('active');
    const third = answer(run, ctx, false);

    expect(third.collapsed).toBe(true);
    expect(third.run.status).toBe('collapsed');
    expect(third.run.cracks).toBe(3);
    expect(third.run.ore).toBe(3);
    expect(third.run.round).toBeNull();
    expect(() => answerMineRock(third.run, ctx, 0)).toThrow(RangeError);
  });

  it('winda zostawia całą rudę i kończy wyprawę', () => {
    const ctx = context(9);
    let run = startMineRun(ctx, 1);
    run = answer(run, ctx, true).run;
    run = answer(run, ctx, true).run;
    expect(run.ore).toBe(3);

    const ended = elevatorMineRun(run);
    expect(ended.status).toBe('elevator');
    expect(ended.ore).toBe(3);
    expect(ended.round).toBeNull();
    expect(ended.level).toBe(3);
  });
});

describe('progi trudności (W-94)', () => {
  it('3 skały do poziomu 10, 4 skały od 11; lampa 10 s od 11', () => {
    const ctx = context(10);
    expect(startMineRun(ctx, 10).round?.rocks).toHaveLength(3);
    expect(startMineRun(ctx, 10).round?.timeLimitSeconds).toBeNull();
    expect(startMineRun(ctx, 11).round?.rocks).toHaveLength(4);
    expect(startMineRun(ctx, 11).round?.timeLimitSeconds).toBe(10);
    expect(timeLimitForLevel(20, 'word', MINE_DATA)).toBe(10);
  });

  it('od 21 na zmianę słowo i zdanie z luką, zdanie ma 20 s', () => {
    expect(roundKindForLevel(20, MINE_DATA)).toBe('word');
    expect(roundKindForLevel(21, MINE_DATA)).toBe('word');
    expect(roundKindForLevel(22, MINE_DATA)).toBe('sentence');
    expect(roundKindForLevel(23, MINE_DATA)).toBe('word');
    expect(roundKindForLevel(24, MINE_DATA)).toBe('sentence');

    const ctx = context(11);
    const sentenceRound = startMineRun(ctx, 22).round!;
    expect(sentenceRound.kind).toBe('sentence');
    expect(sentenceRound.prompt).toContain('___');
    expect(sentenceRound.sentenceId).not.toBeNull();
    expect(sentenceRound.rocks).toHaveLength(4);
    expect(sentenceRound.timeLimitSeconds).toBe(20);
    expect(MINE_SENTENCES.some((sentence) => sentence.id === sentenceRound.sentenceId)).toBe(true);
    expect(sentenceRound.rocks.filter((rock) => rock.correct)).toHaveLength(1);
  });

  it('od 11 błędne skały pochodzą z tego samego tematu', () => {
    const labelToWord = new Map(MINE_WORDS.map((word) => [word.en, word]));
    for (let seed = 1; seed <= 20; seed += 1) {
      const ctx = context(seed);
      const round = startMineRun(ctx, 11).round!;
      const target = MINE_WORDS.find((word) => word.id === round.wordId)!;
      for (const rock of round.rocks) {
        const word = labelToWord.get(rock.label);
        expect(word, rock.label).toBeDefined();
        expect(word?.topic, `${seed}: ${rock.label}`).toBe(target.topic);
      }
    }
  });

  it('na poziomach 6–10 this/these zgadza się z liczbą, a that/those z odległością', () => {
    const seenPlural = new Set<boolean>();
    const near = new Set<string>();
    const far = new Set<string>();

    for (let seed = 1; seed <= 80; seed += 1) {
      const ctx = context(seed);
      const round = startMineRun(ctx, 6).round!;
      const target = MINE_WORDS.find((word) => word.id === round.wordId)!;
      const plural = target.plural === true;
      seenPlural.add(plural);

      expect(round.plural).toBe(plural);
      expect(round.proximity).not.toBeNull();
      expect(round.demonstrative).not.toBeNull();
      const correct = round.answer;
      expect(correct.startsWith(`${round.demonstrative} `)).toBe(true);

      if (round.proximity === 'near') {
        expect(round.demonstrative).toBe(plural ? 'these' : 'this');
        near.add(round.demonstrative!);
      } else {
        expect(round.demonstrative).toBe(plural ? 'those' : 'that');
        far.add(round.demonstrative!);
      }
      expect(new Set(round.rocks.map((rock) => rock.label.toLowerCase())).size).toBe(3);
    }

    expect(seenPlural.has(true)).toBe(true);
    expect(seenPlural.has(false)).toBe(true);
    expect(near).toEqual(new Set(['this', 'these']));
    expect(far).toEqual(new Set(['that', 'those']));
  });

  it('zawsze jest dokładnie jedna dobra skała i brak powtórzonych napisów', () => {
    const levels = [1, 2, 5, 6, 10, 11, 15, 21, 22, 23, 25];
    for (let seed = 1; seed <= 40; seed += 1) {
      for (const level of levels) {
        const ctx = context(seed);
        const round = startMineRun(ctx, level).round!;
        const labels = round.rocks.map((rock) => rock.label.trim().toLowerCase());
        expect(new Set(labels).size, `${seed}/${level}: ${labels.join(', ')}`).toBe(labels.length);
        const correctCount = round.rocks.filter((rock) => rock.correct).length;
        expect(correctCount, `${seed}/${level}`).toBe(1);
        expect(round.rocks.some((rock) => rock.label === round.answer)).toBe(true);
        expect(round.rocks.length).toBe(level >= 11 ? 4 : 3);
      }
    }
  });
});

describe('słowa i powtórki (W-94)', () => {
  it('to samo słowo nie pada dwa razy z rzędu', () => {
    const ctx = context(12);
    let run = startMineRun(ctx, 1);
    let previous: string | null = null;
    for (let step = 0; step < 30; step += 1) {
      const round = run.round!;
      if (round.kind === 'word') {
        expect(round.wordId).not.toBe(previous);
        previous = round.wordId;
      }
      run = answer(run, ctx, true).run;
    }
  });

  it('pomylone słowo wraca w tej samej wyprawie po 2–4 poziomach', () => {
    const ctx = context(13);
    let run = startMineRun(ctx, 1);
    const missed = answer(run, ctx, false);
    const missedId = missed.wordId!;
    run = missed.run;

    expect(missedId).not.toBeNull();
    expect(run.round?.wordId).not.toBe(missedId);
    expect(run.missed).toHaveLength(1);
    const dueLevel = run.missed[0]!.dueLevel;
    expect(dueLevel - 1).toBeGreaterThanOrEqual(2);
    expect(dueLevel - 1).toBeLessThanOrEqual(4);

    let guard = 0;
    while (run.level < dueLevel) {
      run = answer(run, ctx, true).run;
      guard += 1;
      expect(guard).toBeLessThan(10);
    }
    expect(run.round?.wordId).toBe(missedId);
    expect(run.missed).toHaveLength(0);
  });

  it('pomylone słowo nie wpada losowo przed swoim poziomem', () => {
    const ctx = context(14);
    let run = startMineRun(ctx, 1);
    const missed = answer(run, ctx, false);
    const missedId = missed.wordId!;
    run = missed.run;
    const dueLevel = run.missed[0]!.dueLevel;

    while (run.level < dueLevel && run.level < 3) {
      expect(run.round?.wordId).not.toBe(missedId);
      run = answer(run, ctx, true).run;
    }
  });
});

describe('przystanki, rekord, medal i ruda w zapisie (W-95)', () => {
  it('przejście poziomu 5, 10, 15… odblokowuje przystanek', () => {
    expect(stopsForDeepest(4, MINE_DATA)).toEqual([]);
    expect(stopsForDeepest(5, MINE_DATA)).toEqual([5]);
    expect(stopsForDeepest(9, MINE_DATA)).toEqual([5]);
    expect(stopsForDeepest(10, MINE_DATA)).toEqual([5, 10]);
    expect(stopsForDeepest(11, MINE_DATA)).toEqual([5, 10]);
    expect(availableMineStarts(createEmptyMineState(), MINE_DATA)).toEqual([1]);

    const mine = { ...createEmptyMineState(), deepestLevel: 16, stops: [5] };
    expect(availableMineStarts(mine, MINE_DATA)).toEqual([1, 5, 10, 15]);
  });

  it('medale: brązowy za 10, srebrny za 20, złoty za 30 i 20 opanowanych słówek', () => {
    expect(medalFor(9, 100, MINE_DATA)).toBe('none');
    expect(medalFor(10, 0, MINE_DATA)).toBe('bronze');
    expect(medalFor(19, 0, MINE_DATA)).toBe('bronze');
    expect(medalFor(20, 0, MINE_DATA)).toBe('silver');
    expect(medalFor(30, 19, MINE_DATA)).toBe('silver');
    expect(goldWordsMissing(30, 19, MINE_DATA)).toBe(1);
    expect(medalFor(30, 20, MINE_DATA)).toBe('gold');
    expect(goldWordsMissing(30, 20, MINE_DATA)).toBe(0);
    expect(goldWordsMissing(29, 0, MINE_DATA)).toBe(0);
  });

  it('zakończona wyprawa zapisuje rekord, przystanki, rudę i medal', () => {
    const ctx = context(15);
    const start = startMineRun(ctx, 1);
    const finished: MineRun = {
      ...start,
      level: 11,
      deepestLevel: 11,
      ore: 15,
      status: 'elevator',
      round: null,
    };

    const settled = settleMineRun(
      finished,
      createEmptyMineState(),
      MINE_WORDS,
      {},
      MINE_DATA,
    );
    expect(settled.newRecord).toBe(true);
    expect(settled.oreBanked).toBe(15);
    expect(settled.mine).toEqual({
      deepestLevel: 11,
      stops: [5, 10],
      ore: 15,
      bestMedal: 'bronze',
      upgrades: { pickaxe: 0, lamp: 0, support: 0 },
    });
    expect(settled.newStops).toEqual([5, 10]);
    expect(settled.newMedal).toBe(true);
  });

  it('medal złoty czeka na opanowane słówka i pisze, ile brakuje', () => {
    const finished: MineRun = {
      ...startMineRun(context(16), 1),
      level: 31,
      deepestLevel: 31,
      ore: 0,
      status: 'elevator',
      round: null,
    };

    const nearly = settleMineRun(
      finished,
      createEmptyMineState(),
      MINE_WORDS,
      masteredProgress(19),
      MINE_DATA,
    );
    expect(nearly.medal).toBe('silver');
    expect(nearly.goldWordsMissing).toBe(1);

    const golden = settleMineRun(
      finished,
      createEmptyMineState(),
      MINE_WORDS,
      masteredProgress(20),
      MINE_DATA,
    );
    expect(golden.medal).toBe('gold');
    expect(golden.goldWordsMissing).toBe(0);
  });

  it('zdobytego medalu, rekordu, przystanków ani rudy nie da się stracić', () => {
    const previous = {
      deepestLevel: 31,
      stops: [5, 10, 15, 20, 25, 30],
      ore: 40,
      bestMedal: 'gold' as const,
      upgrades: { pickaxe: 2, lamp: 1, support: 2 },
    };
    const finished: MineRun = {
      ...startMineRun(context(17), 1),
      level: 2,
      deepestLevel: 2,
      ore: 1,
      status: 'elevator',
      round: null,
    };
    const settled = settleMineRun(finished, previous, MINE_WORDS, {}, MINE_DATA);

    expect(settled.mine.deepestLevel).toBe(31);
    expect(settled.mine.bestMedal).toBe('gold');
    expect(settled.mine.ore).toBe(41);
    expect(settled.mine.stops).toEqual([5, 10, 15, 20, 25, 30]);
    expect(settled.mine.upgrades).toEqual({ pickaxe: 2, lamp: 1, support: 2 });
    expect(settled.newRecord).toBe(false);
    expect(settled.newMedal).toBe(false);
  });

  it('przerwana wyprawa niczego nie zapisuje', () => {
    const ctx = context(18);
    const active = { ...startMineRun(ctx, 3), ore: 12 };
    const settled = settleMineRun(
      active,
      createEmptyMineState(),
      MINE_WORDS,
      {},
      MINE_DATA,
    );
    expect(settled.mine).toEqual(createEmptyMineState());
    expect(settled.oreBanked).toBe(0);
    expect(settled.newRecord).toBe(false);
  });

  it('poziom przebyty to najgłębszy przebyty poziom, a zawalenie bez trafionej skały nie daje rekordu', () => {
    expect(passedLevelForDeepest(0)).toBe(0);
    expect(passedLevelForDeepest(1)).toBe(1);
    expect(passedLevelForDeepest(10)).toBe(10);
    expect(passedLevelForDeepest(11)).toBe(11);

    const ctx = context(19);
    const start = startMineRun(ctx, 5);
    let run: MineRun = { ...start, ore: 5 };
    run = answer(run, ctx, false).run;
    run = answer(run, ctx, false).run;
    run = answer(run, ctx, false).run;

    expect(run.deepestLevel).toBe(0);
    const settled = settleMineRun(run, createEmptyMineState(), MINE_WORDS, {}, MINE_DATA);
    expect(settled.mine.ore).toBe(3);
    expect(settled.mine.deepestLevel).toBe(0);
    expect(settled.newRecord).toBe(false);
  });

  it('rekord to najgłębszy przebyty poziom: przejście 10 daje rekord 10, przystanki i brązowy medal', () => {
    const ctx = context(20);
    const start = startMineRun(ctx, 10);
    expect(start.deepestLevel).toBe(0);
    const passedTen = answer(start, ctx, true).run;
    expect(passedTen.level).toBe(11);
    expect(passedTen.deepestLevel).toBe(10);

    const settled = settleMineRun(
      elevatorMineRun(passedTen),
      createEmptyMineState(),
      MINE_WORDS,
      {},
      MINE_DATA,
    );
    expect(settled.mine.deepestLevel).toBe(10);
    expect(settled.mine.stops).toEqual([5, 10]);
    expect(settled.mine.bestMedal).toBe('bronze');
    expect(settled.newRecord).toBe(true);
  });

  it('wyprawa bez rozbitej skały nie ustawia rekordu', () => {
    const ctx = context(21);
    const run = elevatorMineRun(startMineRun(ctx, 1));
    const settled = settleMineRun(run, createEmptyMineState(), MINE_WORDS, {}, MINE_DATA);
    expect(settled.mine.deepestLevel).toBe(0);
    expect(settled.newRecord).toBe(false);
    expect(settled.newStops).toEqual([]);
  });
});
