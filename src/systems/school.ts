/**
 * Szkoła: lekcje gramatyki z `lessons.json`, gwiazdki i lekcja polecana (W-155–W-157).
 *
 * Lekcja to scenki (zdanie, objaśnienie i postacie na scenie), a po nich zadania.
 * Lekcja bez scenek jest dopiero zapowiedziana („Wkrótce”).
 * Czysty TypeScript bez Phasera; rysuje `ui/grammarLesson.ts`.
 */
import rawLessons from '../data/lessons.json';
import type { LocalizedText } from './i18n';
import { isDateKey } from './wordStages';

export const LESSON_SPRITES = [
  'hero', 'man', 'smith', 'chest', 'chestOpen', 'bat', 'ghost', 'spider', 'crab',
  'girl', 'knight', 'sword', 'key', 'mushroom', 'bomb', 'hammer',
  'book', 'umbrella', 'iceCream', 'lemon', 'bag', 'bagGreen', 'cap', 'dog', 'cat', 'ball',
  'bread', 'cheese', 'grapes', 'pizza', 'watch',
] as const;
export type LessonSprite = (typeof LESSON_SPRITES)[number];

/** Postać albo rzecz na scenie; ten sam klucz w następnej scence płynnie się przesuwa. */
export interface LessonActor {
  readonly sprite: LessonSprite;
  /** Środek stóp: od lewej krawędzi i w górę od dołu sceny 680×248. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Ruch w miejscu: podskoki, latanie, bieg tam i z powrotem, taniec albo sen na leżąco. */
  readonly move?: 'hop' | 'fly' | 'run' | 'dance' | 'sleep';
  /** Krótki napis w dymku nad głową: kto mówi albo śpi. Po angielsku. */
  readonly bubble?: string;
}

export interface LessonStep {
  readonly actors: Readonly<Record<string, LessonActor>>;
  /** Zdanie w trzech częściach; `word` jest wyróżnione, a w zadaniu ukryte. */
  readonly before: string;
  readonly word: string;
  readonly after: string;
  readonly note: LocalizedText;
}

export interface LessonTask extends Omit<LessonStep, 'note'> {
  readonly options: readonly string[];
  readonly hint: LocalizedText;
}

export interface Lesson {
  readonly id: string;
  /** Zestaw (rozdział), w którym ten temat się pojawia. */
  readonly unit: number;
  /** Nazwy zagadnienia z pola `grammar` w `sentences.json`. */
  readonly grammar: readonly string[];
  readonly title: LocalizedText;
  readonly sample: string;
  readonly steps: readonly LessonStep[];
  readonly tasks: readonly LessonTask[];
}

export const LESSONS = (rawLessons as unknown as { lessons: readonly Lesson[] }).lessons;
export const DEMONSTRATIVES_LESSON = 'demonstratives';
export const MAX_STARS = 2;
/** Więcej pomyłek nie zmienia już polecenia, a dobre odpowiedzi szybciej je zdejmują. */
const MAX_MISSES = 5;

export type Stars = 0 | 1 | 2;

export interface LessonProgress {
  /**
   * Poziom lekcji: 1 = przerobiona z pomyłkami przed W-206 (nowych już nie ma), 2 = bez pomyłki, 3 = powtórzona bez pomyłki innego dnia.
   * Gwiazdek jest o jedną mniej (W-206); nazwa pola została ze starszych zapisów.
   */
  readonly stars: 1 | 2 | 3;
  /** Dzień pierwszego przejścia bez pomyłki; druga gwiazdka wymaga innego dnia. */
  readonly cleanDate: string | null;
}

export interface SchoolSave {
  readonly lessons: Readonly<Record<string, LessonProgress>>;
  /** Pomyłki w grach w zdaniach z tego tematu, które czekają na powtórkę. */
  readonly misses: Readonly<Record<string, number>>;
}

export function createEmptySchoolSave(): SchoolSave {
  return { lessons: {}, misses: {} };
}

export function findLesson(id: string): Lesson {
  const lesson = LESSONS.find((item) => item.id === id);
  if (lesson === undefined) throw new RangeError(`school: nie ma lekcji "${id}"`);
  return lesson;
}

export function isLessonReady(lesson: Lesson): boolean {
  return lesson.steps.length > 0;
}

export function lessonSentence(step: Pick<LessonStep, 'before' | 'word' | 'after'>): string {
  return `${step.before}${step.word}${step.after}`;
}

export function lessonStars(save: SchoolSave, id: string): Stars {
  return ((save.lessons[id]?.stars ?? 1) - 1) as Stars;
}

/**
 * Lekcja ukończona, czyli przerobiona bez pomyłki: daje klucz i zdania w grach (W-206).
 * Lekcje przerobione z pomyłkami przed W-206 (poziom 1 w zapisie) też się liczą.
 */
export function isLessonDone(save: SchoolSave, id: string): boolean {
  return save.lessons[id] !== undefined;
}

/** Liczby na pole Szkoły na mapie i na jej ekran. */
export function schoolProgress(save: SchoolSave): {
  n: number;
  total: number;
  stars: number;
  maxStars: number;
} {
  const ready = LESSONS.filter(isLessonReady);
  return {
    n: ready.filter((lesson) => isLessonDone(save, lesson.id)).length,
    total: ready.length,
    stars: ready.reduce((sum, lesson) => sum + lessonStars(save, lesson.id), 0),
    maxStars: ready.length * MAX_STARS,
  };
}

/**
 * Wynik lekcji: gwiazdka tylko za wszystkie zadania bez pomyłki, druga za powtórkę
 * bez pomyłki innego dnia (W-206). Lekcja z pomyłkami niczego nie zapisuje poza
 * skasowaniem licznika pomyłek z gier. Gwiazdek nie da się stracić.
 */
export function finishLesson(
  save: SchoolSave,
  id: string,
  clean: boolean,
  today: string,
): SchoolSave {
  const misses = { ...save.misses };
  delete misses[id];
  if (!clean) return { ...save, misses };
  const cleanDate = save.lessons[id]?.cleanDate ?? null;
  const after: LessonProgress =
    cleanDate === null
      ? { stars: 2, cleanDate: today }
      : cleanDate === today
        ? save.lessons[id]!
        : { stars: 3, cleanDate };
  return { lessons: { ...save.lessons, [id]: after }, misses };
}

/** Lekcja o zagadnieniu z pola `grammar` zdania; null, gdy żadna go nie uczy. */
export function lessonForGrammar(grammar: string): string | null {
  return LESSONS.find((lesson) => lesson.grammar.includes(grammar))?.id ?? null;
}

/**
 * Zdania, o które gra może pytać (W-188): tylko z gramatyki, której lekcję gracz
 * ukończył. Zdanie bez lekcji (np. o rodzinie) jest dozwolone zawsze.
 */
export function learnedSentences<
  T extends { readonly lessons: readonly string[] } | { readonly grammar: string },
>(save: SchoolSave, sentences: readonly T[]): T[] {
  return sentences.filter((sentence) => {
    const ids = 'lessons' in sentence ? sentence.lessons : [lessonForGrammar(sentence.grammar)];
    return ids.every((id) => id === null || isLessonDone(save, id));
  });
}

/** Odpowiedź w grze: pomyłka przybliża lekcję do polecenia, dobra odpowiedź oddala. */
export function recordGrammarAnswer(
  save: SchoolSave,
  lessonId: string | null,
  correct: boolean,
): SchoolSave {
  if (lessonId === null) return save;
  const before = save.misses[lessonId] ?? 0;
  const after = Math.max(0, Math.min(MAX_MISSES, before + (correct ? -1 : 1)));
  if (after === before) return save;
  const misses = { ...save.misses, [lessonId]: after };
  if (after === 0) delete misses[lessonId];
  return { ...save, misses };
}

/**
 * Polecana lekcja: najpierw temat z największą liczbą pomyłek, potem pierwsza
 * nieprzerobiona z wybranego zestawu, a na końcu z wcześniejszych. Null = nic do polecenia.
 */
export function recommendedLesson(save: SchoolSave, chapter: number): string | null {
  const ready = LESSONS.filter(isLessonReady);
  const missed = ready
    .filter((lesson) => (save.misses[lesson.id] ?? 0) > 0)
    .sort((a, b) => save.misses[b.id]! - save.misses[a.id]!);
  if (missed[0] !== undefined) return missed[0].id;
  const fresh = ready
    .filter((lesson) => lesson.unit <= chapter && !isLessonDone(save, lesson.id))
    .sort((a, b) => b.unit - a.unit);
  return fresh[0]?.id ?? null;
}

/** Czyta zapis Szkoły; nieznane lekcje i uszkodzone pola są pomijane. */
export function sanitizeSchoolSave(value: unknown): SchoolSave {
  const entry = (typeof value === 'object' && value !== null ? value : {}) as {
    lessons?: Record<string, Partial<LessonProgress> | null> | null;
    misses?: Record<string, unknown> | null;
  };
  const lessons: Record<string, LessonProgress> = {};
  const misses: Record<string, number> = {};
  for (const { id } of LESSONS) {
    const progress = entry.lessons?.[id];
    const stars = progress?.stars;
    if (stars === 1 || stars === 2 || stars === 3) {
      const date = progress?.cleanDate;
      const cleanDate = isDateKey(date) ? date : null;
      // Bez dnia czystego przejścia druga gwiazdka nie dałaby się zdobyć.
      lessons[id] = stars === 2 && cleanDate === null ? { stars: 1, cleanDate } : { stars, cleanDate };
    }
    const count = entry.misses?.[id];
    if (typeof count === 'number' && Number.isInteger(count) && count > 0) {
      misses[id] = Math.min(MAX_MISSES, count);
    }
  }
  return { lessons, misses };
}
