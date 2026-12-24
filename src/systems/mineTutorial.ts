/**
 * Treść samouczka kopalni „Jak grać?” (W-106).
 *
 * Pięć stron, każda z obrazkiem i jednym krótkim zdaniem. Napisy leżą
 * w texts.json w każdym języku (W-92), a liczby w zdaniach pochodzą
 * z mine.json, nie są wpisane w kod.
 */
import { MINE_DATA } from './gameData';
import type { MineData } from './types';
import { text } from './texts';

export const MINE_TUTORIAL_PAGES = [
  { image: 'read', textKey: 'mine.tutorial.page1' },
  { image: 'deeper', textKey: 'mine.tutorial.page2' },
  { image: 'cracks', textKey: 'mine.tutorial.page3' },
  { image: 'lift', textKey: 'mine.tutorial.page4' },
  { image: 'gold', textKey: 'mine.tutorial.page5' },
] as const;

export type MineTutorialImage = (typeof MINE_TUTORIAL_PAGES)[number]['image'];

export const MINE_TUTORIAL_PAGE_COUNT = MINE_TUTORIAL_PAGES.length;

/** Liczby z mine.json wstawiane w zdania samouczka. */
export type MineTutorialNumbers = Pick<MineData, 'cracksToCollapse' | 'goldEvery' | 'lampFrom'>;

/** Zdanie bieżącej strony samouczka (w bieżącym języku gry). */
export function mineTutorialPageText(
  pageIndex: number,
  data: MineTutorialNumbers = MINE_DATA,
): string {
  const page = MINE_TUTORIAL_PAGES[pageIndex];
  if (page === undefined) return '';
  return text(page.textKey, {
    cracks: data.cracksToCollapse,
    gold: data.goldEvery,
    lamp: data.lampFrom,
  });
}

/** Numer strony ograniczony do dostępnych stron (0 na wejściu). */
export function clampTutorialPage(pageIndex: number, pageCount: number = MINE_TUTORIAL_PAGE_COUNT): number {
  const count = Math.max(1, Math.floor(pageCount));
  const page = Number.isFinite(pageIndex) ? Math.floor(pageIndex) : 0;
  return Math.max(0, Math.min(count - 1, page));
}

export function nextTutorialPage(pageIndex: number, pageCount: number = MINE_TUTORIAL_PAGE_COUNT): number {
  return clampTutorialPage(pageIndex + 1, pageCount);
}

export function prevTutorialPage(pageIndex: number, pageCount: number = MINE_TUTORIAL_PAGE_COUNT): number {
  return clampTutorialPage(pageIndex - 1, pageCount);
}

export function isLastTutorialPage(pageIndex: number, pageCount: number = MINE_TUTORIAL_PAGE_COUNT): boolean {
  return clampTutorialPage(pageIndex, pageCount) >= Math.max(1, Math.floor(pageCount)) - 1;
}
