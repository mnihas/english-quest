import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/systems/chapters';
import { createQuench } from '../src/systems/forge';
import {
  FORGE_DATA,
  FORGE_SENTENCES,
  GAMES,
  HARBOUR_DATA,
  HARBOUR_SENTENCES,
  MINE_DATA,
  forgeSentencesUpToChapter,
  sentencesUpToChapter,
  wordsUpToChapter,
} from '../src/systems/gameData';
import { chapterLessons, gameLock, givesKey, openedGames } from '../src/systems/gameKeys';
import { createHarbourRound, createTrip, finishCast } from '../src/systems/harbour';
import { answerMineRock, startMineRun, type MineContext, type MineRound } from '../src/systems/mine';
import { createRng } from '../src/systems/rng';
import {
  DEMONSTRATIVES_LESSON,
  createEmptySchoolSave,
  finishLesson,
  learnedSentences,
  lessonForGrammar,
  lessonStars,
  type SchoolSave,
} from '../src/systems/school';

const EMPTY = createEmptySchoolSave();
const learn = (...ids: string[]): SchoolSave =>
  ids.reduce((school, id) => finishLesson(school, id, false, '2026-12-26'), EMPTY);
const forge = GAMES.find((game) => game.id === 'forge')!;
const FORMS = ['statement', 'negative', 'question'] as const;

/** Przechodzi lekcje, do których prowadzi kłódka kuźni, aż się otworzy. */
function openForge(chapter: number): SchoolSave {
  let school = EMPTY;
  for (let lock = gameLock(forge, school, chapter); lock !== null; ) {
    school = finishLesson(school, lock.lesson.id, false, '2026-12-26');
    lock = gameLock(forge, school, chapter);
  }
  return school;
}

function mineRounds(school: SchoolSave, chapter: number, seed: number): MineRound[] {
  const context: MineContext = {
    config: MINE_DATA,
    chapter,
    words: wordsUpToChapter(chapter),
    sentences: learnedSentences(school, sentencesUpToChapter(chapter)),
    demonstratives: lessonStars(school, DEMONSTRATIVES_LESSON) > 0,
    progress: {},
    rng: createRng(seed),
  };
  const rounds: MineRound[] = [];
  let run = startMineRun(context);
  while (rounds.length < 60) {
    const round = run.round!;
    rounds.push(round);
    run = answerMineRock(run, context, round.rocks.findIndex((rock) => rock.correct)).run;
  }
  return rounds;
}

describe('gra pyta tylko o gramatykę z ukończonych lekcji (W-188)', () => {
  it('każde zdanie kuźni i przystani ma lekcję', () => {
    for (const { id, lessons } of FORGE_SENTENCES) expect(lessons.length, id).toBeGreaterThan(0);
    for (const { id, lessons } of HARBOUR_SENTENCES) expect(lessons.length, id).toBeGreaterThan(0);
  });

  it('kopalnia po jednej lekcji zestawu nie pyta o nic innego i nie powtarza zdań', () => {
    const sentences = new Map(sentencesUpToChapter(8).map((item) => [item.id, item]));
    for (const chapter of CHAPTERS) {
      for (const lesson of chapterLessons(chapter)) {
        const rounds = mineRounds(learn(lesson.id), chapter, chapter + 1);
        const asked = rounds.flatMap((round) => (round.sentenceId === null ? [] : [round.sentenceId]));
        expect(new Set(asked).size).toBe(asked.length);
        for (const id of asked) {
          expect([lesson.id, null]).toContain(lessonForGrammar(sentences.get(id)!.grammar));
        }
        const pointing = rounds.some((round) => round.demonstrative !== null);
        if (pointing) expect(lesson.id).toBe(DEMONSTRATIVES_LESSON);
      }
    }
    expect(mineRounds(learn(DEMONSTRATIVES_LESSON), 3, 1).some((round) => round.demonstrative !== null)).toBe(true);
  });

  it('Głębina bez znanych zdań daje słowa z trzema znaczeniami i pamięta pudło jako słowo', () => {
    const byId = new Map(HARBOUR_SENTENCES.map((item) => [item.id, item]));
    for (const chapter of CHAPTERS) {
      for (const lesson of chapterLessons(chapter)) {
        const context = {
          config: HARBOUR_DATA,
          chapter,
          words: wordsUpToChapter(chapter),
          sentences: learnedSentences(learn(lesson.id), HARBOUR_SENTENCES),
          progress: {},
          rng: createRng(chapter + 1),
        };
        let trip = createTrip(40, context.rng);
        let words = 0;
        for (let cast = 0; cast < 40; cast += 1) {
          const round = createHarbourRound(context, trip, 'deep');
          expect(round.zone).toBe('deep');
          expect(new Set(round.options).size).toBe(HARBOUR_DATA.choices.deep);
          expect(round.options[round.correct]).toBe(round.meaning);
          if (round.sentence) expect(byId.get(round.sourceId)!.lessons).toEqual([lesson.id]);
          else words += 1;
          trip = finishCast(trip, round, { heard: cast % 4 !== 0, caught: true }, HARBOUR_DATA);
          const missed = trip.missed.find((item) => item.sourceId === round.sourceId);
          if (missed !== undefined) expect(missed.sentence).toBe(round.sentence);
        }
        expect(words).toBeGreaterThan(0);
      }
    }
  });

  it('otwarta kuźnia ma w zestawie dość znanych zdań każdej formy i znane zdanie do hartowania', () => {
    for (const chapter of CHAPTERS) {
      const school = openForge(chapter);
      const known = learnedSentences(school, forgeSentencesUpToChapter(chapter));
      for (const form of FORMS) {
        const own = known.filter((item) => item.unit === chapter && item.form === form);
        expect(own.length, `${String(chapter)} ${form}`).toBeGreaterThanOrEqual(FORGE_DATA.sentencesPerForging);
      }
      const gaps = learnedSentences(school, sentencesUpToChapter(chapter));
      expect(createQuench(gaps, chapter, createRng(1)).sentence.unit).toBe(chapter);
    }
  });

  it('kuźnia w pierwszych zestawach czeka też na lekcje z innych zestawów', () => {
    const own = learn('plural', 'imperative');
    expect(gameLock(forge, own, 0)).toMatchObject({ lesson: { id: 'be' }, n: 2, total: 4 });
    expect(givesKey(own, 0, 'be')).toBe(true);
    expect(givesKey(own, 0, 'plural')).toBe(false);
    expect(givesKey(own, 0, 'can')).toBe(false);
    // Lekcja „be” kończy klucz także w zestawie, z którego nie pochodzi.
    expect(openedGames(learn('questions'), learn('questions', 'be'), 2)).toEqual(['forge']);
  });
});
