import { describe, expect, it } from 'vitest';
import lessonView from '../src/ui/grammarLesson.ts?raw';
import { sentencesUpToChapter } from '../src/systems/gameData';
import { SUPPORTED_LANGS, localizedText } from '../src/systems/i18n';
import type { Rect } from '../src/systems/layout';
import { SAVE_KEY, SAVE_VERSION, loadSave } from '../src/systems/save';
import {
  DEMONSTRATIVES_LESSON,
  LESSONS,
  LESSON_SPRITES,
  createEmptySchoolSave,
  finishLesson,
  isLessonDone,
  isLessonReady,
  lessonForGrammar,
  lessonSentence,
  lessonStars,
  recommendedLesson,
  recordGrammarAnswer,
  sanitizeSchoolSave,
  schoolProgress,
} from '../src/systems/school';
import { layoutLesson, layoutLessonAnswers, layoutSchool } from '../src/systems/schoolLayout';
import { text } from '../src/systems/texts';
import { fitLineSize } from '../src/ui/textStyles';

const PHONE = { top: 0, right: 59, bottom: 21, left: 59 };
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };
const SCREENS = [
  [960, 540, NO_INSETS],
  [1168.6, 540, PHONE],
] as const;
const READY = LESSONS.filter(isLessonReady);
const EMPTY = createEmptySchoolSave();

/** Szerokość napisu VT323 po dopasowaniu do pola (najmniejsza czcionka to 20 px). */
const fittedWidth = (label: string, width: number, size: number): number =>
  label.length * fitLineSize(label, width, size) * 0.4;

describe('lekcje w lessons.json (W-156)', () => {
  it('jest 16 różnych lekcji, każda z treścią', () => {
    expect(LESSONS).toHaveLength(16);
    expect(new Set(LESSONS.map((lesson) => lesson.id)).size).toBe(16);
    expect(READY).toHaveLength(16);
  });

  it('każde zadanie ma jedną dobrą odpowiedź wśród 2–4 różnych', () => {
    for (const lesson of READY) {
      expect(lesson.steps.length).toBeGreaterThanOrEqual(4);
      expect(lesson.tasks).toHaveLength(5);
      for (const task of lesson.tasks) {
        const name = `${lesson.id}: ${lessonSentence(task)}`;
        expect(task.options.length, name).toBeGreaterThanOrEqual(2);
        expect(task.options.length, name).toBeLessThanOrEqual(4);
        expect(new Set(task.options).size, name).toBe(task.options.length);
        expect(task.options, name).toContain(task.word);
      }
    }
  });

  it('postacie mieszczą się na scenie', () => {
    const { scene } = layoutLesson(960, 540, NO_INSETS);
    for (const lesson of READY) {
      for (const { actors } of [...lesson.steps, ...lesson.tasks]) {
        for (const actor of Object.values(actors)) {
          expect(LESSON_SPRITES).toContain(actor.sprite);
          // Bieg wychodzi o 12 pikseli postaci w każdą stronę.
          const half = actor.scale * (actor.move === 'run' ? 20 : 8);
          if (actor.bubble !== undefined) {
            expect(actor.y + actor.scale * 17 + 46, lesson.id).toBeLessThanOrEqual(scene.height);
          }
          const lift = actor.move === undefined ? 0 : actor.scale * 7;
          expect(actor.x - half, lesson.id).toBeGreaterThanOrEqual(0);
          expect(actor.x + half, lesson.id).toBeLessThanOrEqual(scene.width);
          const top = actor.y + actor.scale * 16 + (actor.move === 'fly' ? actor.scale * 2 : lift);
          expect(top, lesson.id).toBeLessThanOrEqual(scene.height);
        }
      }
    }
  });

  it('zdania i objaśnienia są w każdym języku i mieszczą się w jednej linii', () => {
    for (const [width, height, insets] of SCREENS) {
      const area = layoutLesson(width, height, insets).text;
      const tile = layoutSchool(width, height, insets, LESSONS.length).tiles[0]!;
      for (const lesson of LESSONS) {
        expect(fittedWidth(lesson.sample, tile.width - 24, 21)).toBeLessThanOrEqual(tile.width - 24);
        for (const lang of SUPPORTED_LANGS) {
          const title = localizedText(lesson.title, lang) ?? '';
          expect(title).not.toBe('');
          expect(fittedWidth(title, tile.width - 24, 26)).toBeLessThanOrEqual(tile.width - 24);
          const notes = [
            ...lesson.steps.map((step) => step.note),
            ...lesson.tasks.map((task) => task.hint),
          ].map((note) => note[lang] ?? '');
          for (const note of notes) {
            expect(note, lesson.id).not.toBe('');
            expect(fittedWidth(note, area.width, 26), note).toBeLessThanOrEqual(area.width);
          }
        }
        for (const step of [...lesson.steps, ...lesson.tasks]) {
          const sentence = lessonSentence(step);
          expect(fittedWidth(sentence, area.width, 40), sentence).toBeLessThanOrEqual(area.width);
        }
      }
      for (const lang of SUPPORTED_LANGS) {
        for (const key of ['stars0', 'stars1', 'stars2', 'question', 'waits']) {
          const note = text(key === 'waits' ? 'keys.waits' : `mine.lesson.${key}`, { n: 5, max: 5 }, lang);
          expect(fittedWidth(note, area.width, 26), note).toBeLessThanOrEqual(area.width);
        }
      }
    }
  });

  it('zagadnienia z lekcji istnieją w zdaniach kopalni', () => {
    const known = new Set(sentencesUpToChapter(99).map((sentence) => sentence.grammar));
    for (const lesson of LESSONS) {
      for (const grammar of lesson.grammar) expect(known.has(grammar), grammar).toBe(true);
    }
    expect(lessonForGrammar('there is / there are')).toBe('thereIs');
    expect(lessonForGrammar('present simple')).toBe('doDoes');
    expect(lessonForGrammar('he/she + -s')).toBe('heShe');
    expect(lessonForGrammar('family')).toBeNull();
  });
});

describe('gwiazdki (W-206)', () => {
  it('tylko bez pomyłki, druga za czystą powtórkę innego dnia', () => {
    let save = finishLesson(EMPTY, 'can', false, '2026-12-25');
    expect(lessonStars(save, 'can')).toBe(0);
    expect(isLessonDone(save, 'can')).toBe(false);
    expect(schoolProgress(save)).toEqual({ n: 0, total: 16, stars: 0, maxStars: 32 });
    save = finishLesson(save, 'can', true, '2026-12-25');
    expect(lessonStars(save, 'can')).toBe(1);
    save = finishLesson(save, 'can', true, '2026-12-25');
    expect(lessonStars(save, 'can')).toBe(1);
    save = finishLesson(save, 'can', false, '2026-12-26');
    expect(lessonStars(save, 'can')).toBe(1);
    save = finishLesson(save, 'can', true, '2026-12-26');
    expect(lessonStars(save, 'can')).toBe(2);
    save = finishLesson(save, 'can', false, '2026-12-27');
    expect(lessonStars(save, 'can')).toBe(2);
    expect(schoolProgress(save)).toEqual({ n: 1, total: 16, stars: 2, maxStars: 32 });
  });
});

describe('lekcja z pomyłkami sprzed W-206', () => {
  it('zostaje ukończona bez gwiazdki, a czyste przejście daje pierwszą', () => {
    const old = sanitizeSchoolSave({ lessons: { can: { stars: 1, cleanDate: null } } });
    expect(isLessonDone(old, 'can')).toBe(true);
    expect(lessonStars(old, 'can')).toBe(0);
    expect(isLessonDone(finishLesson(old, 'can', false, '2026-12-29'), 'can')).toBe(true);
    expect(lessonStars(finishLesson(old, 'can', true, '2026-12-29'), 'can')).toBe(1);
  });
});

describe('polecana lekcja (W-157)', () => {
  it('najpierw temat z pomyłkami, potem nowa lekcja z wybranego zestawu', () => {
    expect(recommendedLesson(EMPTY, 0)).toBe('plural');
    expect(recommendedLesson(EMPTY, 3)).toBe(DEMONSTRATIVES_LESSON);
    expect(recommendedLesson(EMPTY, 4)).toBe('haveGot');
    expect(recommendedLesson(EMPTY, 8)).toBe('continuous');

    let save = recordGrammarAnswer(EMPTY, 'can', false);
    expect(recommendedLesson(save, 8)).toBe('can');
    save = recordGrammarAnswer(save, 'can', true);
    expect(save.misses).toEqual({});
    expect(recordGrammarAnswer(EMPTY, null, false)).toBe(EMPTY);
  });

  it('przejście lekcji kasuje pomyłki', () => {
    const missed = recordGrammarAnswer(EMPTY, 'can', false);
    expect(finishLesson(missed, 'can', false, '2026-12-25').misses).toEqual({});
  });

  it('gdy wszystko przerobione, nic nie poleca', () => {
    const done = READY.reduce((save, { id }) => finishLesson(save, id, true, '2026-12-25'), EMPTY);
    expect(recommendedLesson(done, 8)).toBeNull();
  });
});

describe('zapis Szkoły', () => {
  it('stary zapis bez tego pola zachowuje postęp', () => {
    const save = loadSave({
      getItem: (key) =>
        key === SAVE_KEY ? JSON.stringify({ version: SAVE_VERSION, mine: { ore: 7 } }) : null,
      setItem: () => undefined,
    });
    expect(save.mine.ore).toBe(7);
    expect(save.school).toEqual(EMPTY);
  });

  it('uszkodzone wpisy znikają, dobre zostają', () => {
    expect(
      sanitizeSchoolSave({
        lessons: {
          can: { stars: 3, cleanDate: '2026-12-25' },
          plural: { stars: 9 },
          thereIs: { stars: 2, cleanDate: 'wczoraj' },
          demonstratives: null,
          inna: { stars: 1 },
        },
        misses: { can: 99, plural: -1, inna: 2 },
      }),
    ).toEqual({
      lessons: {
        can: { stars: 3, cleanDate: '2026-12-25' },
        thereIs: { stars: 1, cleanDate: null },
      },
      misses: { can: 5 },
    });
    for (const broken of [null, 5, 'x', { lessons: 1, misses: [] }]) {
      expect(sanitizeSchoolSave(broken)).toEqual(EMPTY);
    }
  });
});

describe('układ Szkoły i lekcji', () => {
  const inside = (inner: Rect, outer: Rect): void => {
    expect(inner.x).toBeGreaterThanOrEqual(outer.x);
    expect(inner.y).toBeGreaterThanOrEqual(outer.y);
    expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
    expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
  };

  it('kafelki i przyciski mieszczą się na ekranie i nie zachodzą na siebie', () => {
    for (const [width, height, insets] of SCREENS) {
      const screen = {
        x: insets.left,
        y: insets.top,
        width: Math.round(width) - insets.left - insets.right,
        height: height - insets.top - insets.bottom,
      };
      const l = layoutSchool(width, height, insets, LESSONS.length);
      for (const tile of l.tiles) {
        inside(tile, screen);
        expect(tile.height).toBeGreaterThanOrEqual(90);
        expect(tile.y).toBeGreaterThanOrEqual(l.back.y + l.back.height);
      }
      expect(l.tiles[1]!.x).toBeGreaterThanOrEqual(l.tiles[0]!.x + l.tiles[0]!.width);
      expect(l.tiles[4]!.y).toBeGreaterThanOrEqual(l.tiles[0]!.y + l.tiles[0]!.height);

      const lesson = layoutLesson(width, height, insets);
      expect(lesson.scene.width).toBe(680);
      expect(lesson.text.x + lesson.text.width).toBeLessThanOrEqual(lesson.skip.x);
      for (const count of [2, 3, 4]) {
        const answers = layoutLessonAnswers(lesson, count);
        for (const area of [...answers, lesson.next, lesson.again, lesson.done, lesson.skip]) {
          inside(area, lesson.panel);
          expect(Math.min(area.width, area.height)).toBeGreaterThanOrEqual(44);
        }
        expect(answers[1]!.x).toBeGreaterThanOrEqual(answers[0]!.x + answers[0]!.width);
      }
    }
  });
});

describe('tempo lekcji (W-156)', () => {
  it('następny ekran pojawia się tylko po „Dalej”', () => {
    expect(lessonView.match(/this\.advance\(\)/g)).toHaveLength(1);
    expect(lessonView).toContain("button(text('mine.tutorial.next'), () => this.advance())");
  });
});
