/**
 * Układ okienka „Wybierz rozdział” (W-116) w stałej rozdzielczości logicznej 960×540.
 *
 * Czyste funkcje bez Phasera, liczby z docs/UI.md 5.6. Położenie kafli jest
 * względem ekranu, a wnętrze kafla względem jego lewego górnego rogu.
 */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect } from './layout';
import type { SafeAreaInsets } from '../ui/safeArea';

export const CHAPTER_COLUMNS = 3;
export const CHAPTER_TILE_MIN_WIDTH = 232;

const PANEL_WIDTH = 880;
const PANEL_HEIGHT = 496;
const PANEL_MARGIN = 12;
const SIDE_PAD = 20;
const TILE_WIDTH = 272;
const TILE_HEIGHT = 106;
const TILE_GAP = 12;
const TILE_TOP = 64;
const TILE_ROW_STEP = 116;
const TILE_PAD = 12;
const NUMBER_WIDTH = 34;
const MEDAL_SIZE = 22;

export interface ChapterPickerLayout {
  panel: Rect;
  /** Miejsce na tytuł po lewej i wskazówkę po prawej, w jednej linii. */
  title: Rect;
  hint: Rect;
  tiles: Rect[];
  close: Rect;
  /** Wnętrze kafla (takie samo w każdym), od jego lewego górnego rogu. */
  tileNumber: Rect;
  tileName: Rect;
  tileBar: Rect;
  tileMastered: Rect;
  tileMedal: Rect;
}

export function layoutChapterPicker(
  width: number,
  height: number,
  insets: SafeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 },
  count = 9,
): ChapterPickerLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const safeWidth = w - insets.left - insets.right;
  const safeHeight = h - insets.top - insets.bottom;

  const panelWidth = Math.min(PANEL_WIDTH, safeWidth - PANEL_MARGIN * 2);
  const panel = rect(
    Math.round(insets.left + (safeWidth - panelWidth) / 2),
    Math.round(insets.top + (safeHeight - PANEL_HEIGHT) / 2),
    panelWidth,
    PANEL_HEIGHT,
  );

  const scale = panelWidth / PANEL_WIDTH;
  const inner = panelWidth - SIDE_PAD * 2;
  const tileWidth = Math.max(CHAPTER_TILE_MIN_WIDTH, Math.floor(TILE_WIDTH * scale));
  const gap = Math.min(
    TILE_GAP,
    Math.floor((inner - tileWidth * CHAPTER_COLUMNS) / (CHAPTER_COLUMNS - 1)),
  );
  const tiles = Array.from({ length: count }, (_, index) =>
    rect(
      panel.x + SIDE_PAD + (index % CHAPTER_COLUMNS) * (tileWidth + gap),
      panel.y + TILE_TOP + Math.floor(index / CHAPTER_COLUMNS) * TILE_ROW_STEP,
      tileWidth,
      TILE_HEIGHT,
    ),
  );

  const titleWidth = Math.floor(inner * 0.55);
  const tileInner = tileWidth - TILE_PAD * 2;
  return {
    panel,
    title: rect(panel.x + SIDE_PAD, panel.y + 22, titleWidth, 30),
    hint: rect(panel.x + SIDE_PAD + titleWidth, panel.y + 24, inner - titleWidth, 28),
    tiles,
    close: rect(panel.x + Math.round((panelWidth - 200) / 2), panel.y + 420, 200, 60),
    tileNumber: rect(TILE_PAD, 10, NUMBER_WIDTH, 28),
    tileName: rect(TILE_PAD + NUMBER_WIDTH, 10, tileInner - NUMBER_WIDTH, 28),
    tileBar: rect(TILE_PAD, 46, tileInner, 14),
    tileMastered: rect(TILE_PAD, 70, tileInner - MEDAL_SIZE - 8, 26),
    tileMedal: rect(tileWidth - TILE_PAD - MEDAL_SIZE, 72, MEDAL_SIZE, MEDAL_SIZE),
  };
}
