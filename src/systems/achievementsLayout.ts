/** Układ ekranu „Osiągnięcia” (UI.md 5.9), bez Phasera. */

import { ACHIEVEMENT_GROUPS } from './achievements';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect } from './layout';
import type { StatsInsets } from './statsLayout';

export const ACHIEVEMENTS_PER_ROW = 6;
const MARGIN = 14;
const ROWS_TOP = 74;
const LABEL_WIDTH = 104;
const GAP_X = 10;
const GAP_Y = 6;
const DETAIL_HEIGHT = 60;
const MAX_TILE_WIDTH = 170;
const MAX_TILE_HEIGHT = 124;

export interface AchievementsLayout {
  readonly back: Rect;
  readonly title: Rect;
  readonly count: Rect;
  /** Nazwy grup po lewej, od góry. */
  readonly labels: readonly Rect[];
  /** Kafelki: wiersz grupy, a w nim 6 osiągnięć. */
  readonly tiles: readonly (readonly Rect[])[];
  /** Pasek z opisem wybranego osiągnięcia. */
  readonly detail: Rect;
}

export function layoutAchievements(
  width: number,
  height: number,
  insets: StatsInsets,
): AchievementsLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const left = insets.left + MARGIN;
  const right = w - insets.right - MARGIN;
  const { top } = insets;
  const rows = ACHIEVEMENT_GROUPS.length;

  const gaps = (ACHIEVEMENTS_PER_ROW - 1) * GAP_X;
  const tileWidth = Math.min(
    MAX_TILE_WIDTH,
    Math.floor((right - left - LABEL_WIDTH - gaps) / ACHIEVEMENTS_PER_ROW),
  );
  const gridWidth = LABEL_WIDTH + ACHIEVEMENTS_PER_ROW * tileWidth + gaps;
  const gridLeft = Math.round((left + right - gridWidth) / 2);

  const detailY = h - insets.bottom - 10 - DETAIL_HEIGHT;
  const rowsTop = top + ROWS_TOP;
  const space = detailY - 8 - rowsTop - (rows - 1) * GAP_Y;
  const tileHeight = Math.min(MAX_TILE_HEIGHT, Math.floor(space / rows));
  const rowY = (row: number): number => rowsTop + row * (tileHeight + GAP_Y);

  return {
    back: rect(left, top + 10, 120, 54),
    title: rect(Math.round(w / 2) - 200, top + 14, 400, 46),
    count: rect(right - 220, top + 14, 220, 46),
    labels: ACHIEVEMENT_GROUPS.map((_, row) => rect(gridLeft, rowY(row), LABEL_WIDTH, tileHeight)),
    tiles: ACHIEVEMENT_GROUPS.map((_, row) =>
      Array.from({ length: ACHIEVEMENTS_PER_ROW }, (__, column) =>
        rect(
          gridLeft + LABEL_WIDTH + column * (tileWidth + GAP_X),
          rowY(row),
          tileWidth,
          tileHeight,
        ),
      ),
    ),
    detail: rect(gridLeft, detailY, gridWidth, DETAIL_HEIGHT),
  };
}
