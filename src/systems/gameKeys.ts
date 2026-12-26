/**
 * Klucze do mini gier (W-184, W-185): lekcje zestawu otwierają gry w tym zestawie.
 *
 * Co otwiera grę, mówi pole `lock` w `games.json`: `first` = jedna dowolna lekcja
 * zestawu, `all` = wszystkie. Klucz to gwiazdki lekcji, więc nie da się go stracić.
 * Osobno zapisane są tylko premie za pierwszą grę po otwarciu.
 * Czysty TypeScript bez Phasera.
 */
import { CHAPTERS } from './chapters';
import { GAMES } from './gameData';
import type { SaveData } from './save';
import { LESSONS, findLesson, isLessonReady, lessonStars, type Lesson, type SchoolSave } from './school';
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

/** Kłódka na grze w tym zestawie albo null, gdy gra jest otwarta. */
export function gameLock(game: GameEntry, school: SchoolSave, chapter: number): GameLock | null {
  if (game.lock === null) return null;
  const lessons = chapterLessons(chapter);
  const missing = lessons.filter((lesson) => lessonStars(school, lesson.id) === 0);
  const done = lessons.length - missing.length;
  const total = game.lock === 'all' ? lessons.length : Math.min(1, lessons.length);
  const lesson = missing[0];
  return lesson === undefined || done >= total ? null : { lesson, n: done, total };
}

/** Gry, które otworzyła właśnie skończona lekcja, w jej zestawie. */
export function openedGames(before: SchoolSave, after: SchoolSave, lessonId: string): string[] {
  const { unit } = findLesson(lessonId);
  return GAMES.filter(
    (game) => gameLock(game, before, unit) !== null && gameLock(game, after, unit) === null,
  ).map((game) => game.id);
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
