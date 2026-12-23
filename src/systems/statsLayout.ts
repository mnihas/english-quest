/**
 * Układ ekranu „Postępy” (W-110) w stałej rozdzielczości logicznej 960×540.
 *
 * Czyste funkcje bez Phasera: test sprawdza, że panele, kafelki słówek,
 * rekordy i tydzień mieszczą się na ekranie przy różnych szerokościach
 * i marginesach bezpiecznego obszaru iPhone'a (W-110).
 * Liczby pochodzą z docs/UI.md 5.4.
 */

import { LOGICAL_HEIGHT, LOGICAL_WIDTH, bottom, rect, type Rect } from './layout';
import type { SafeAreaInsets } from '../ui/safeArea';

export type StatsInsets = SafeAreaInsets;

export const NO_STATS_INSETS: StatsInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export const STATS_MARGIN = 12;
export const STATS_GAP = 12;
/** Odległość górnej krawędzi paneli od górnej krawędzi bezpiecznego obszaru. */
export const STATS_PANELS_TOP = 76;
/** Szerokość prawej kolumny z rekordami i tygodniem. */
export const RIGHT_PANEL_WIDTH = 310;
/** Wysokość panelu „Rekordy” (tydzień dostaje resztę). */
export const RECORDS_PANEL_HEIGHT = 206;
/** Minimalna szerokość kafelka słówka. */
export const TILE_MIN_WIDTH = 106;
export const TILE_GAP = 5;
export const TILE_MIN_HEIGHT = 44;
export const TILE_MAX_HEIGHT = 56;
export const HINT_LINE_HEIGHT = 29;
/** Wysokość słupka dla dnia z największą liczbą dobrych odpowiedzi. */
export const WEEK_BAR_MAX = 84;
/** Wysokość słupka pustego dnia. */
export const WEEK_BAR_EMPTY = 3;
export const WEEK_BAR_WIDTH = 32;
export const WEEK_LABEL_HEIGHT = 22;

export interface StatsLayout {
  width: number;
  height: number;
  /** Przycisk „Wstecz” (120×52). */
  back: Rect;
  /** Miejsce na tytuł „Postępy” na środku (środek w y = 38). */
  title: Rect;
  /** Panel słówek (12, 76, 614×452 w 960×540). */
  wordsPanel: Rect;
  /** Panel „Rekordy” (638, 76, 310×206 w 960×540). */
  recordsPanel: Rect;
  /** Panel „Ten tydzień” (638, 294, 310×234 w 960×540). */
  weekPanel: Rect;
  /** Wiersz „Rozdział 3” i „Opanowane X z Y” na górze panelu słówek. */
  wordsHeader: Rect;
  /** Legenda z liczbą przy każdym stopniu. */
  legend: Rect;
  /** Kafelki słówek w kolejności `words.json`. */
  tiles: Rect[];
  columns: number;
  rows: number;
  tileWidth: number;
  tileHeight: number;
  /** Dwie linie podpowiedzi na dole panelu słówek. */
  hint: Rect;
  /** Nagłówek „Rekordy” i cztery wiersze (nazwa po lewej, wartość po prawej). */
  recordsTitle: Rect;
  recordRows: Rect[];
  /** Nagłówek „Ten tydzień”, suma i siedem kolumn słupków. */
  weekTitle: Rect;
  weekTotal: Rect;
  weekSlots: Rect[];
  /** Linia, od której rosną słupki. */
  weekBarBaseY: number;
  /** Górna krawędź miejsca na liczbę nad najwyższym słupkiem. */
  weekCountMaxY: number;
  /** Górna krawędź napisów dni tygodnia pod słupkami. */
  weekDayLabelY: number;
}

export function layoutStats(
  width: number,
  height: number,
  insets: StatsInsets = NO_STATS_INSETS,
  wordCount = 0,
): StatsLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const safeLeft = insets.left + STATS_MARGIN;
  const safeRight = w - insets.right - STATS_MARGIN;
  const top = insets.top;

  const back = rect(safeLeft, top + 12, 120, 52);
  const titleCenterY = top + 38;
  const title = rect(Math.round(w / 2 - 180), Math.round(titleCenterY - 20), 360, 40);

  const panelsTop = top + STATS_PANELS_TOP;
  const panelHeight = Math.max(0, h - insets.bottom - STATS_MARGIN - panelsTop);
  const rightX = safeRight - RIGHT_PANEL_WIDTH;
  const wordsPanel = rect(
    safeLeft,
    panelsTop,
    Math.max(0, rightX - STATS_GAP - safeLeft),
    panelHeight,
  );
  const recordsHeight = Math.min(RECORDS_PANEL_HEIGHT, Math.max(0, panelHeight - STATS_GAP - 120));
  const weekHeight = Math.max(0, panelHeight - recordsHeight - STATS_GAP);
  const recordsPanel = rect(rightX, panelsTop, RIGHT_PANEL_WIDTH, recordsHeight);
  const weekPanel = rect(
    rightX,
    panelsTop + recordsHeight + STATS_GAP,
    RIGHT_PANEL_WIDTH,
    weekHeight,
  );

  // --- Panel słówek: wiersz z rozdziałem, legenda, kafelki, dwie linie podpowiedzi ---
  const wordsInnerX = wordsPanel.x + 14;
  const wordsInnerWidth = Math.max(0, wordsPanel.width - 28);
  const headerY = wordsPanel.y + 10;
  const wordsHeader = rect(wordsInnerX, headerY, wordsInnerWidth, 28);
  const legend = rect(wordsInnerX, headerY + 28 + 2, wordsInnerWidth, 24);
  const hint = rect(
    wordsInnerX,
    bottom(wordsPanel) - 8 - HINT_LINE_HEIGHT * 2,
    wordsInnerWidth,
    HINT_LINE_HEIGHT * 2,
  );
  const tilesTop = legend.y + legend.height + 4;
  const tilesBottom = hint.y - 6;
  const tileAreaHeight = Math.max(0, tilesBottom - tilesTop);
  const count = Math.max(0, Math.floor(wordCount));
  // W 960 px mieści się 5 kolumn. Gdy bezpieczny obszar zwęża panel (iPhone),
  // kolumn może być więcej, żeby wszystkie kafelki zmieściły się na wysokość.
  let columns = Math.max(
    1,
    Math.floor((wordsInnerWidth + TILE_GAP) / (TILE_MIN_WIDTH + TILE_GAP)),
  );
  const fitsRows = (cols: number): boolean => {
    const rowsNeeded = Math.ceil(count / cols);
    if (rowsNeeded === 0) return true;
    return rowsNeeded * TILE_MIN_HEIGHT + (rowsNeeded - 1) * TILE_GAP <= tileAreaHeight;
  };
  while (count > 0 && !fitsRows(columns) && columns < count) columns += 1;

  const tileWidth = Math.max(
    1,
    Math.floor((wordsInnerWidth - (columns - 1) * TILE_GAP) / columns),
  );
  const rows = count === 0 ? 0 : Math.ceil(count / columns);
  const fittedHeight =
    rows > 0 ? Math.floor((tileAreaHeight - (rows - 1) * TILE_GAP) / rows) : TILE_MAX_HEIGHT;
  const tileHeight = Math.max(TILE_MIN_HEIGHT, Math.min(TILE_MAX_HEIGHT, fittedHeight));

  const tiles: Rect[] = [];
  for (let index = 0; index < count; index += 1) {
    const column = index % columns;
    const row = Math.floor(index / columns);
    tiles.push(
      rect(
        wordsInnerX + column * (tileWidth + TILE_GAP),
        Math.round(tilesTop + row * (tileHeight + TILE_GAP)),
        tileWidth,
        tileHeight,
      ),
    );
  }

  // --- Rekordy: nagłówek i 4 wiersze rozłożone równo w panelu ---
  const recordsTitle = rect(recordsPanel.x + 14, recordsPanel.y + 10, recordsPanel.width - 28, 28);
  const recordRowsTop = bottom(recordsTitle) + 6;
  const recordRowsHeight = Math.max(0, bottom(recordsPanel) - 10 - recordRowsTop);
  const recordRowHeight = Math.floor(recordRowsHeight / 4);
  const recordRows: Rect[] = [];
  for (let index = 0; index < 4; index += 1) {
    recordRows.push(
      rect(
        recordsPanel.x + 14,
        recordRowsTop + index * recordRowHeight,
        recordsPanel.width - 28,
        recordRowHeight,
      ),
    );
  }

  // --- Ten tydzień: nagłówek, suma, 7 słupków i podpisy dni ---
  const weekTitle = rect(weekPanel.x + 14, weekPanel.y + 10, weekPanel.width - 28, 28);
  const weekTotal = rect(weekPanel.x + 14, bottom(weekTitle) + 2, weekPanel.width - 28, 24);
  const weekDayLabelY = bottom(weekPanel) - 8 - WEEK_LABEL_HEIGHT;
  const weekBarBaseY = weekDayLabelY - 4;
  const weekCountMaxY = weekBarBaseY - WEEK_BAR_MAX - 4 - 22;
  const weekInnerLeft = weekPanel.x + 15;
  const weekInnerWidth = Math.max(0, weekPanel.width - 30);
  const step = Math.max(0, (weekInnerWidth - WEEK_BAR_WIDTH) / 6);
  const weekSlots: Rect[] = [];
  const slotTop = weekCountMaxY;
  const slotHeight = Math.max(0, weekDayLabelY + WEEK_LABEL_HEIGHT - slotTop);
  for (let index = 0; index < 7; index += 1) {
    weekSlots.push(
      rect(Math.round(weekInnerLeft + index * step), slotTop, WEEK_BAR_WIDTH, slotHeight),
    );
  }

  return {
    width: w,
    height: h,
    back,
    title,
    wordsPanel,
    recordsPanel,
    weekPanel,
    wordsHeader,
    legend,
    tiles,
    columns,
    rows,
    tileWidth,
    tileHeight,
    hint,
    recordsTitle,
    recordRows,
    weekTitle,
    weekTotal,
    weekSlots,
    weekBarBaseY,
    weekCountMaxY,
    weekDayLabelY,
  };
}

/**
 * Wysokość słupka dnia: pusty dzień ma 3 px, najwyższy 84 px, reszta w proporcji.
 * Zwraca nową liczbę bez zaokrąglania w górę powyżej maksimum.
 */
export function weekBarHeight(count: number, maxCount: number): number {
  const safeCount = Math.max(0, count);
  const safeMax = Math.max(0, maxCount);
  if (safeCount <= 0 || safeMax <= 0) return WEEK_BAR_EMPTY;
  const height = Math.round((safeCount / safeMax) * WEEK_BAR_MAX);
  return Math.max(WEEK_BAR_EMPTY, Math.min(WEEK_BAR_MAX, height));
}
