import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/systems/chapters';
import { HARBOUR_DATA, HARBOUR_SENTENCES, chapterWords, wordsUpToChapter } from '../src/systems/gameData';
import { chapterLessons } from '../src/systems/gameKeys';
import type { HarbourContext } from '../src/systems/harbour';
import { hasLegendLook, paintLegend } from '../src/systems/legendArt';
import {
  LEGENDS_DATA,
  catchLegend,
  createEmptyLegendsSave,
  createLegendRound,
  createLegendTrip,
  finishLegendCast,
  legendFish,
  legendPart,
  legendProgress,
  nextChapter,
  openLegends,
  parseLegends,
  sanitizeLegendsSave,
} from '../src/systems/legends';
import { createRng } from '../src/systems/rng';
import { createEmptySave, loadSave, writeSave, type SaveData } from '../src/systems/save';
import { finishLesson } from '../src/systems/school';
import { createEmptyWordProgress, recordWordAnswer, type WordStage } from '../src/systems/wordStages';

/** Zapis z tyloma słówkami zestawu na danym stopniu i jego lekcjami. */
function progressSave(
  chapter: number,
  words: number,
  { stage = 'consolidated' as WordStage, lessons = true } = {},
): SaveData {
  const save = createEmptySave();
  for (const word of chapterWords(chapter).slice(0, words)) {
    save.words[word.id] = { ...createEmptyWordProgress(), stage, stageDate: '2026-01-01' };
  }
  if (lessons) {
    for (const lesson of chapterLessons(chapter)) {
      save.school = finishLesson(save.school, lesson.id, false, '2026-01-01');
    }
  }
  return save;
}

const needed = (chapter: number): number => Math.ceil(chapterWords(chapter).length * 0.7);

describe('wielka ryba zestawu (W-194)', () => {
  it('każdy zestaw ma jedną rybę z rysunkiem', () => {
    for (const chapter of CHAPTERS) {
      const { id } = legendFish(chapter);
      expect(hasLegendLook(id)).toBe(true);
      expect(paintLegend(id).data.some((value) => value > 0)).toBe(true);
    }
    expect(() => parseLegends({ ...LEGENDS_DATA, fish: LEGENDS_DATA.fish.slice(1) })).toThrow(/zestaw 0/);
  });

  it('bierze dopiero po lekcjach i 70% utrwalonych słówek', () => {
    for (const chapter of CHAPTERS) {
      const all = needed(chapter);
      expect(legendProgress(progressSave(chapter, all - 1), chapter).state).toBe('growing');
      expect(legendProgress(progressSave(chapter, all, { lessons: false }), chapter).state).toBe('growing');
      expect(legendProgress(progressSave(chapter, all, { stage: 'known' }), chapter).words.n).toBe(0);
      expect(legendProgress(progressSave(chapter, all), chapter).state).toBe('ready');
      expect(legendProgress(progressSave(chapter, all, { stage: 'mastered' }), chapter).state).toBe('ready');
    }
  });

  it('w zestawie 3 potrzeba 2 lekcji i 29 słówek', () => {
    const { lessons, words } = legendProgress(createEmptySave(), 3);
    expect([lessons, words]).toEqual([{ n: 0, total: 2 }, { n: 0, total: 29 }]);
  });

  it('pomyłka po otwarciu nie płoszy ryby', () => {
    const save = openLegends(progressSave(3, needed(3)));
    expect(save.legends.open).toEqual([3]);
    expect(openLegends(save)).toBe(save);
    const words = recordWordAnswer(save.words, chapterWords(3)[0]!.id, false, 'mine', '2026-02-01');
    const after = { ...save, words };
    expect(legendProgress(after, 3).words.n).toBe(needed(3) - 1);
    expect(legendProgress(after, 3).state).toBe('ready');
  });

  it('zapis: stary nie ma pola, uszkodzone wpisy są pomijane', () => {
    expect(sanitizeLegendsSave(undefined)).toEqual(createEmptyLegendsSave());
    expect(sanitizeLegendsSave({ open: [3, 3, 99, 'x'], caught: 5 })).toEqual({ open: [3], caught: [] });
    const stored = new Map<string, string>();
    const storage = {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    };
    writeSave({ ...createEmptySave(), legends: { open: [2], caught: [2] } }, storage);
    expect(loadSave(storage).legends).toEqual({ open: [2], caught: [2] });
  });
});

describe('wielki połów (W-195)', () => {
  const context = (chapter: number): HarbourContext => ({
    config: HARBOUR_DATA,
    chapter,
    words: wordsUpToChapter(chapter),
    sentences: HARBOUR_SENTENCES,
    progress: {},
    rng: createRng(chapter + 1),
  });

  it('pyta tylko o kończony zestaw, a ostatnia część to zdanie', () => {
    for (const chapter of CHAPTERS) {
      const own = new Set(chapterWords(chapter).map((word) => word.id));
      const sentences = new Set(
        HARBOUR_SENTENCES.filter((item) => item.unit === chapter).map((item) => item.id),
      );
      let trip = createLegendTrip();
      for (const part of LEGENDS_DATA.parts) {
        expect(legendPart(trip)).toBe(part);
        // Kilka pudeł w tej samej części: pytania się nie powtarzają.
        for (let miss = 0; miss < 3; miss += 1) {
          const round = createLegendRound(context(chapter), trip);
          expect((round.sentence ? sentences : own).has(round.sourceId)).toBe(true);
          expect(round.sentence).toBe(part.listen === 'deep');
          expect(trip.used).not.toContain(round.sourceId);
          trip = finishLegendCast(trip, round, false);
        }
        trip = finishLegendCast(trip, createLegendRound(context(chapter), trip), true);
      }
      expect(trip.results).toEqual([true, true, true]);
    }
  });

  it('bez zdań z ukończonych lekcji ostatnia część pyta o słowo', () => {
    const trip = { ...createLegendTrip(), results: [true, true] };
    expect(createLegendRound({ ...context(3), sentences: [] }, trip).sentence).toBe(false);
  });

  it('zaprasza do następnego niezakończonego zestawu', () => {
    const caught = catchLegend(createEmptyLegendsSave(), 3);
    expect(catchLegend(caught, 3)).toBe(caught);
    expect(nextChapter(caught, 3)).toBe(4);
    expect(nextChapter({ open: [], caught: [4, 8] }, 8)).toBe(0);
    expect(nextChapter({ open: [], caught: [4, 5] }, 3)).toBe(6);
    expect(nextChapter({ open: [], caught: [...CHAPTERS] }, 3)).toBeNull();
  });
});
