/** Układ albumu „Magiczne ziemniaki” (W-204, UI.md 5.17), bez Phasera. */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect, type SafeAreaInsets } from './layout';

const COLUMNS = 6;
const ROWS = 3;
const MARGIN = 12;
const GAP_X = 8;
const GAP_Y = 6;
const TOP = 72;
const DETAIL_HEIGHT = 60;
const MAX_TILE_WIDTH = 176;

export interface PotatoesLayout {
  readonly back: Rect;
  readonly title: Rect;
  readonly count: Rect;
  /** 17 kartek, a na końcu pole z liczbą złotych. */
  readonly tiles: readonly Rect[];
  readonly detail: Rect;
}

export function layoutPotatoes(width: number, height: number, insets: SafeAreaInsets): PotatoesLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const left = insets.left + MARGIN;
  const right = w - insets.right - MARGIN;
  const gaps = GAP_X * (COLUMNS - 1);
  const tileWidth = Math.min(MAX_TILE_WIDTH, Math.floor((right - left - gaps) / COLUMNS));
  const gridWidth = tileWidth * COLUMNS + gaps;
  const gridLeft = Math.round((left + right - gridWidth) / 2);
  const top = insets.top + TOP;
  const detailY = h - insets.bottom - 8 - DETAIL_HEIGHT;
  const tileHeight = Math.floor((detailY - 6 - top - GAP_Y * (ROWS - 1)) / ROWS);
  return {
    back: rect(left, insets.top + 10, 120, 54),
    title: rect(Math.round(w / 2) - 220, insets.top + 14, 440, 46),
    count: rect(right - 160, insets.top + 14, 160, 46),
    tiles: Array.from({ length: COLUMNS * ROWS }, (_, index) =>
      rect(
        gridLeft + (index % COLUMNS) * (tileWidth + GAP_X),
        top + Math.floor(index / COLUMNS) * (tileHeight + GAP_Y),
        tileWidth,
        tileHeight,
      ),
    ),
    detail: rect(gridLeft, detailY, gridWidth, DETAIL_HEIGHT),
  };
}
