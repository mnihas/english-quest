/**
 * Treść animowanej lekcji this / that / these / those (W-122).
 *
 * Najpierw cztery scenki z tym samym przedmiotem (blisko i daleko, jeden i kilka),
 * potem trzy pytania. Zdania są zawsze po angielsku, bo tego uczy lekcja,
 * a objaśnienia leżą w texts.json w każdym języku (W-92).
 * Czysty TypeScript bez Phasera; rysuje `ui/grammarLesson.ts`.
 */
import { demonstrativeFor } from './mine';
import type { Demonstrative, Proximity } from './mine';

export type LessonThing = 'key' | 'mushroom' | 'sword' | 'bomb';

export interface LessonScene {
  readonly thing: LessonThing;
  readonly proximity: Proximity;
  readonly plural: boolean;
}

/** Kolejność scenek: najpierw zmienia się odległość, potem liczba. */
export const LESSON_STEPS: readonly LessonScene[] = [
  { thing: 'key', proximity: 'near', plural: false },
  { thing: 'key', proximity: 'far', plural: false },
  { thing: 'key', proximity: 'near', plural: true },
  { thing: 'key', proximity: 'far', plural: true },
];

export const LESSON_QUESTIONS: readonly LessonScene[] = [
  { thing: 'mushroom', proximity: 'far', plural: false },
  { thing: 'sword', proximity: 'near', plural: true },
  { thing: 'bomb', proximity: 'far', plural: true },
];

export const LESSON_ANSWERS: readonly Demonstrative[] = ['this', 'that', 'these', 'those'];

export const LESSON_GAP = '____';

export function lessonAnswer(scene: LessonScene): Demonstrative {
  return demonstrativeFor(scene.plural, scene.proximity);
}

/** Druga część zdania: „ is a key.” albo „ are keys.”. */
export function lessonRest(scene: LessonScene): string {
  return scene.plural ? ` are ${scene.thing}s.` : ` is a ${scene.thing}.`;
}

/** Całe zdanie, np. „Those are keys.”. */
export function lessonSentence(scene: LessonScene): string {
  const word = lessonAnswer(scene);
  return `${word[0]!.toUpperCase()}${word.slice(1)}${lessonRest(scene)}`;
}

/** Klucz objaśnienia scenki, np. „Daleko, dużo: those”. */
export function lessonNoteKey(scene: LessonScene): `mine.lesson.${Demonstrative}` {
  return `mine.lesson.${lessonAnswer(scene)}`;
}

/** Podpowiedź po złej odpowiedzi: najpierw liczba, potem odległość; null, gdy odpowiedź jest dobra. */
export function lessonHintKey(
  scene: LessonScene,
  answer: Demonstrative,
):
  | 'mine.lesson.hintMany'
  | 'mine.lesson.hintOne'
  | 'mine.lesson.hintFar'
  | 'mine.lesson.hintNear'
  | null {
  if (answer === lessonAnswer(scene)) return null;
  const pluralAnswer = answer === 'these' || answer === 'those';
  if (pluralAnswer !== scene.plural) {
    return scene.plural ? 'mine.lesson.hintMany' : 'mine.lesson.hintOne';
  }
  return scene.proximity === 'far' ? 'mine.lesson.hintFar' : 'mine.lesson.hintNear';
}
