/**
 * Układ ekranu „Postępy” (W-110) w stałej rozdzielczości logicznej 960×540.
 *
 * Czyste funkcje bez Phasera: test sprawdza, że panele, kafelki słówek,
 * rekordy i tydzień mieszczą się na ekranie przy różnych szerokościach
 * i marginesach bezpiecznego obszaru iPhone'a (W-110).
 * Liczby pochodzą z docs/UI.md 5.4.
 */

import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  bottom,
  rect,
  type Rect,
  type SafeAreaInsets,
  NO_SAFE_INSETS,
} from './layout';



export const STATS_MARGIN = 12;
export const STATS_GAP = 12;
/** Odległość górnej krawędzi paneli od górnej krawędzi bezpiecznego obszaru. */
export const STATS_PANELS_TOP = 76;
/** Szerokość prawej kolumny z rekordami i tygodniem. */
export const RIGHT_PANEL_WIDTH = 310;
/** Wysokość panelu „Rekordy” (tydzień dostaje resztę). */
export const RECORDS_PANEL_HEIGHT = 206;
/** Arena, 3 wiersze kopalni i 2 kuźni. */
export const RECORD_ROWS = 8;
/** Minimalna szerokość kafelka słówka. */
export const TILE_MIN_WIDTH = 106;
export const TILE_GAP = 5;
export const TILE_MIN_HEIGHT = 44;
export const TILE_MAX_HEIGHT = 72;
export const HINT_LINE_HEIGHT = 29;
/** Strzałki zmiany rozdziału i miejsce na nazwę zestawu między nimi (W-119). */
const ARROW_SIZE = 44;
const CHAPTER_TITLE_WIDTH = 124;
/** Przycisk zmiany strony kafelków. */
const PAGER_WIDTH = 72;
const PAGER_HEIGHT = 44;
const PAGER_GAP = 4;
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
  /** Przycisk „Ziemniaki 5/17” obok „Osiągnięć” (W-204). */
  potatoes: Rect;
  /** Przycisk „Osiągnięcia 7/24” w prawym górnym rogu (W-136). */
  achievements: Rect;
  /** Przycisk „Czekuś 3/14” obok „Wstecz” (W-174). */
  trophies: Rect;
  /** Panel słówek (12, 76, 614×452 w 960×540). */
  wordsPanel: Rect;
  /** Panel „Rekordy” (638, 76, 310×206 w 960×540). */
  recordsPanel: Rect;
  /** Panel „Ten tydzień” (638, 294, 310×234 w 960×540). */
  weekPanel: Rect;
  /** Wiersz ze strzałkami, nazwą zestawu i „Opanowane X z Y” na górze panelu słówek. */
  wordsHeader: Rect;
  /** Legenda z liczbą przy każdym stopniu. */
  legend: Rect;
  /** Kafelki pokazanej strony, w kolejności `words.json`. */
  tiles: Rect[];
  /** Strzałki zmiany oglądanego rozdziału i napis między nimi (W-119). */
  previousChapter: Rect;
  chapterTitle: Rect;
  nextChapter: Rect;
  /** Pokazana strona kafelków (od 0), liczba stron i numer pierwszego słówka. */
  page: number;
  pageCount: number;
  firstTile: number;
  /** Przycisk „1/2”, gdy stron jest kilka. */
  pager: Rect | null;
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
  insets: SafeAreaInsets = NO_SAFE_INSETS,
  wordCount = 0,
  wordPage = 0,
): StatsLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const safeLeft = insets.left + STATS_MARGIN;
  const safeRight = w - insets.right - STATS_MARGIN;
  const top = insets.top;

  const back = rect(safeLeft, top + 12, 120, 52);
  const titleCenterY = top + 38;
  const title = rect(Math.round(w / 2 - 88), Math.round(titleCenterY - 20), 176, 40);
  const trophies = rect(safeLeft + 128, top + 9, 168, 58);
  const achievements = rect(safeRight - 160, top + 9, 160, 58);
  const potatoes = rect(achievements.x - 158, top + 9, 152, 58);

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
  const wordsHeader = rect(wordsInnerX, wordsPanel.y + 5, wordsInnerWidth, ARROW_SIZE);
  const previousChapter = rect(wordsInnerX, wordsHeader.y, ARROW_SIZE, ARROW_SIZE);
  const chapterTitle = rect(
    previousChapter.x + ARROW_SIZE,
    wordsHeader.y,
    CHAPTER_TITLE_WIDTH,
    ARROW_SIZE,
  );
  const nextChapter = rect(
    chapterTitle.x + CHAPTER_TITLE_WIDTH,
    wordsHeader.y,
    ARROW_SIZE,
    ARROW_SIZE,
  );
  const legend = rect(wordsInnerX, bottom(wordsHeader) + 1, wordsInnerWidth, 24);
  const tilesTop = legend.y + legend.height + 2;
  const hintTop = bottom(wordsPanel) - 8 - HINT_LINE_HEIGHT * 2;
  const tileAreaHeight = Math.max(0, hintTop - 6 - tilesTop);
  const count = Math.max(0, Math.floor(wordCount));

  // Kolumn i rzędów jest tyle, ile się mieści; reszta słówek idzie na kolejne strony (W-119).
  const columns = Math.max(
    1,
    Math.floor((wordsInnerWidth + TILE_GAP) / (TILE_MIN_WIDTH + TILE_GAP)),
  );
  const maxRows = Math.max(
    1,
    Math.floor((tileAreaHeight + TILE_GAP) / (TILE_MIN_HEIGHT + TILE_GAP)),
  );
  const pageSize = columns * maxRows;
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const page = Math.min(pageCount - 1, Math.max(0, Math.floor(wordPage)));
  const firstTile = page * pageSize;
  const tileCount = Math.min(pageSize, count - firstTile);

  const tileWidth = Math.max(
    1,
    Math.floor((wordsInnerWidth - (columns - 1) * TILE_GAP) / columns),
  );
  // Wysokość z pierwszej strony, żeby kafelki nie rosły na niepełnej ostatniej.
  const rows = Math.min(maxRows, Math.ceil(count / columns));
  const fittedHeight =
    rows > 0 ? Math.floor((tileAreaHeight - (rows - 1) * TILE_GAP) / rows) : TILE_MAX_HEIGHT;
  const tileHeight = Math.max(TILE_MIN_HEIGHT, Math.min(TILE_MAX_HEIGHT, fittedHeight));

  const tiles: Rect[] = [];
  for (let index = 0; index < tileCount; index += 1) {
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

  const pager =
    pageCount > 1
      ? rect(
          wordsInnerX + wordsInnerWidth - PAGER_WIDTH,
          hintTop + Math.round((HINT_LINE_HEIGHT * 2 - PAGER_HEIGHT) / 2),
          PAGER_WIDTH,
          PAGER_HEIGHT,
        )
      : null;
  const hint = rect(
    wordsInnerX,
    hintTop,
    wordsInnerWidth - (pager === null ? 0 : PAGER_WIDTH + PAGER_GAP),
    HINT_LINE_HEIGHT * 2,
  );

  // --- Rekordy: nagłówek i wiersze rozłożone równo w panelu ---
  const recordsTitle = rect(recordsPanel.x + 14, recordsPanel.y + 10, recordsPanel.width - 28, 28);
  const recordRowsTop = bottom(recordsTitle) + 6;
  const recordRowsHeight = Math.max(0, bottom(recordsPanel) - 10 - recordRowsTop);
  const recordRowHeight = Math.floor(recordRowsHeight / RECORD_ROWS);
  const recordRows: Rect[] = [];
  for (let index = 0; index < RECORD_ROWS; index += 1) {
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
    potatoes,
    achievements,
    trophies,
    wordsPanel,
    recordsPanel,
    weekPanel,
    wordsHeader,
    legend,
    tiles,
    previousChapter,
    chapterTitle,
    nextChapter,
    page,
    pageCount,
    firstTile,
    pager,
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
