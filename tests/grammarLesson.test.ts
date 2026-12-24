import { describe, expect, it } from 'vitest';
import {
  LESSON_ANSWERS,
  LESSON_QUESTIONS,
  LESSON_STEPS,
  lessonAnswer,
  lessonHintKey,
  lessonNoteKey,
  lessonSentence,
} from '../src/systems/grammarLesson';
import { layoutGrammarLesson, layoutMineTutorial } from '../src/systems/mineLayout';
import { SAVE_KEY, SAVE_VERSION, loadSave } from '../src/systems/save';
import { SUPPORTED_LANGS } from '../src/systems/i18n';
import { hasText, text } from '../src/systems/texts';

const SCREENS = [
  layoutGrammarLesson(960, 540),
  layoutGrammarLesson(1168.6, 540, { top: 0, right: 59, bottom: 21, left: 59 }),
];

describe('lekcja this / that / these / those (W-122)', () => {
  it('scenki pokazują wszystkie cztery słowa w dobrych zdaniach', () => {
    expect(LESSON_STEPS.map(lessonSentence)).toEqual([
      'This is a key.',
      'That is a key.',
      'These are keys.',
      'Those are keys.',
    ]);
    expect(LESSON_QUESTIONS.map(lessonSentence)).toEqual([
      'That is a mushroom.',
      'These are swords.',
      'Those are bombs.',
    ]);
  });

  it('tylko dobra odpowiedź nie daje podpowiedzi, a podpowiedź mówi, co się nie zgadza', () => {
    for (const scene of LESSON_QUESTIONS) {
      const right = LESSON_ANSWERS.filter((answer) => lessonHintKey(scene, answer) === null);
      expect(right).toEqual([lessonAnswer(scene)]);
    }
    const far = LESSON_QUESTIONS[0]!;
    expect(lessonHintKey(far, 'this')).toBe('mine.lesson.hintFar');
    expect(lessonHintKey(far, 'those')).toBe('mine.lesson.hintOne');
  });

  it('objaśnienia są w każdym języku i mieszczą się obok „Pomiń”', () => {
    for (const layout of SCREENS) {
      for (const lang of SUPPORTED_LANGS) {
        for (const key of [
          ...LESSON_STEPS.map(lessonNoteKey),
          'mine.lesson.hintMany',
          'mine.lesson.hintOne',
          'mine.lesson.hintFar',
          'mine.lesson.hintNear',
          'mine.lesson.question',
          'mine.lesson.end',
        ]) {
          expect(hasText(key)).toBe(true);
          const note = text(key, { n: 3, max: 3 }, lang);
          expect(note.length * 26 * 0.4, `${lang}: ${note}`).toBeLessThanOrEqual(layout.text.width);
        }
      }
    }
  });

  it('przedmioty, bohater i przyciski mieszczą się w okienku', () => {
    for (const l of SCREENS) {
      // Trzy przedmioty: rozstaw 62, każdy 64 px; daleko wszystko razy 0,6.
      expect(l.near.x - 94).toBeGreaterThanOrEqual(l.hero.x + 48);
      expect(l.far.x + 94 * 0.6).toBeLessThanOrEqual(l.scene.x + l.scene.width);
      expect(l.far.x - 94 * 0.6).toBeGreaterThan(l.near.x + 94);
      expect(l.hero.y - 96).toBeGreaterThanOrEqual(l.scene.y);
      for (const button of [l.skip, l.next, l.again, l.done, ...l.answers]) {
        expect(button.width).toBeGreaterThanOrEqual(44);
        expect(button.height).toBeGreaterThanOrEqual(44);
        expect(button.x).toBeGreaterThanOrEqual(l.panel.x);
        expect(button.x + button.width).toBeLessThanOrEqual(l.panel.x + l.panel.width);
        expect(button.y + button.height).toBeLessThanOrEqual(l.panel.y + l.panel.height);
      }
      expect(l.scene.y + l.scene.height).toBeLessThan(l.next.y);
    }
  });

  it('przycisk lekcji w samouczku nie zachodzi na tytuł ani obrazek', () => {
    const l = layoutMineTutorial(960, 540);
    for (const lang of SUPPORTED_LANGS) {
      const titleRight = l.title.x + l.title.width / 2 + (text('mine.tutorial.title', {}, lang).length * 24) / 2;
      expect(titleRight).toBeLessThan(l.lesson.x);
    }
    expect(l.lesson.y + l.lesson.height).toBeLessThanOrEqual(l.image.y);
  });

  it('stary zapis bez pola wczytuje się bez utraty postępu i pokaże lekcję raz', () => {
    const load = (extra: object) =>
      loadSave({
        getItem: (key) =>
          key === SAVE_KEY
            ? JSON.stringify({ version: SAVE_VERSION, mineTutorialSeen: true, mine: { ore: 7 }, ...extra })
            : null,
        setItem: () => undefined,
      });
    expect(load({}).demonstrativesSeen).toBe(false);
    expect(load({}).mine.ore).toBe(7);
    expect(load({ demonstrativesSeen: true }).demonstrativesSeen).toBe(true);
  });
});
