/**
 * Klucze do mini gier (W-184, W-185): lekcje zestawu otwierają gry w tym zestawie.
 *
 * Co otwiera grę, mówi pole `lock` w `games.json`: `first` = jedna dowolna lekcja
 * zestawu, `all` = wszystkie. Klucz daje ukończona lekcja, także z pomyłkami (W-206), i nie da się go stracić.
 * Osobno zapisane są tylko premie za pierwszą grę po otwarciu.
 * Czysty TypeScript bez Phasera.
 */
import { CHAPTERS } from './chapters';
import { GAMES, HARBOUR_SENTENCES, sentencesUpToChapter } from './gameData';
import type { SaveData } from './save';
import {
  LESSONS,
  findLesson,
  finishLesson,
  isLessonDone,
  isLessonReady,
  learnedSentences,
  type Lesson,
  type SchoolSave,
} from './school';
import type { GameEntry } from './types';

export interface GameLock {
  /** Lekcja, do której prowadzi kłódka: pierwsza nieprzerobiona. */
  readonly lesson: Lesson;
  /** Ile lekcji gracz już ma z tych, których gra wymaga. */
  readonly n: number;
  readonly total: number;
}

export function chapterLessons(chapter: number): Lesson[] {
  return LESSONS.filter((lesson) => lesson.unit === chapter && isLessonReady(lesson));
}

/** Lekcje, z których otwiera się gra: z zestawu, a po nich brakujące z innych (W-188). */
function lockLessons(game: GameEntry, chapter: number): Lesson[] {
  if (game.lock === null) return [];
  const extra = game.lockExtra[String(chapter)] ?? [];
  return [...chapterLessons(chapter), ...extra.map(findLesson)];
}

/** Kłódka na grze w tym zestawie albo null, gdy gra jest otwarta. */
export function gameLock(game: GameEntry, school: SchoolSave, chapter: number): GameLock | null {
  const lessons = lockLessons(game, chapter);
  const missing = lessons.filter((lesson) => !isLessonDone(school, lesson.id));
  const done = lessons.length - missing.length;
  const total = game.lock === 'all' ? lessons.length : Math.min(1, lessons.length);
  const lesson = missing[0];
  return lesson === undefined || done >= total ? null : { lesson, n: done, total };
}

/** Gry, które otworzyła w tym zestawie właśnie skończona lekcja. */
export function openedGames(before: SchoolSave, after: SchoolSave, chapter: number): string[] {
  return GAMES.filter(
    (game) => gameLock(game, before, chapter) !== null && gameLock(game, after, chapter) === null,
  ).map((game) => game.id);
}

/** Czy bez tej lekcji jakaś gra w zestawie jest jeszcze zamknięta. */
export function givesKey(school: SchoolSave, chapter: number, lessonId: string): boolean {
  if (isLessonDone(school, lessonId)) return false;
  return GAMES.some(
    (game) =>
      gameLock(game, school, chapter) !== null &&
      lockLessons(game, chapter).some((lesson) => lesson.id === lessonId),
  );
}

/**
 * Pierwsza nieprzerobiona lekcja zestawu, po której otwarta kopalnia albo przystań
 * dostanie nowe zdania (W-189); null, gdy żadna już nic nie doda.
 */
export function nextSentenceLesson(
  gameId: string,
  school: SchoolSave,
  chapter: number,
): Lesson | null {
  const known = (save: SchoolSave): number => {
    if (gameId === 'mine') return learnedSentences(save, sentencesUpToChapter(chapter)).length;
    if (gameId !== 'harbour') return 0;
    const sentences = HARBOUR_SENTENCES.filter((item) => item.unit <= chapter);
    return learnedSentences(save, sentences).length;
  };
  const now = known(school);
  const missing = chapterLessons(chapter).filter((item) => !isLessonDone(school, item.id));
  return missing.find((item) => known(finishLesson(school, item.id, false, '')) > now) ?? null;
}

// --- Premia: pierwsza gra po otwarciu daje podwójną nagrodę (W-185) ---

function bonusId(chapter: number, gameId: string): string {
  return `${String(chapter)}:${gameId}`;
}

export function addKeyBonuses(
  bonuses: readonly string[],
  chapter: number,
  gameIds: readonly string[],
): string[] {
  return [...new Set([...bonuses, ...gameIds.map((id) => bonusId(chapter, id))])];
}

export function hasKeyBonus(save: SaveData, chapter: number, gameId: string): boolean {
  return save.keyBonuses.includes(bonusId(chapter, gameId));
}

/**
 * Dokłada drugi raz to, co gracz właśnie zarobił, i zużywa premię.
 * Gra bez zarobku jej nie zużywa, więc `amount` 0 oznacza, że nic się nie zmieniło.
 */
export function payKeyBonus(
  save: SaveData,
  chapter: number,
  gameId: string,
  currency: 'ore' | 'coins',
  earned: number,
): { save: SaveData; amount: number } {
  if (earned <= 0 || !hasKeyBonus(save, chapter, gameId)) return { save, amount: 0 };
  const used = bonusId(chapter, gameId);
  const paid = { ...save, keyBonuses: save.keyBonuses.filter((id) => id !== used) };
  return {
    save:
      currency === 'ore'
        ? { ...paid, mine: { ...save.mine, ore: save.mine.ore + earned } }
        : { ...paid, coins: save.coins + earned },
    amount: earned,
  };
}

/** Czyta premie z zapisu; nieznane gry i zestawy są pomijane. */
export function sanitizeKeyBonuses(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const known = new Set(
    CHAPTERS.flatMap((chapter) =>
      GAMES.filter((game) => game.lock !== null).map((game) => bonusId(chapter, game.id)),
    ),
  );
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && known.has(id)))];
}
