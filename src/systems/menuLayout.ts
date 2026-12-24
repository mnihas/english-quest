/**
 * Układ ekranu głównego (W-109) w stałej rozdzielczości logicznej 960×540.
 *
 * Czyste funkcje bez Phasera — test sprawdza, że górny pasek z tytułem, paskiem
 * krainy i zębatką, duże pola gier (min. 280×200) oraz stopka z wersją mieszczą
 * się na ekranie przy różnych szerokościach i marginesach bezpiecznego obszaru
 * (iPhone). Pola gier kończą się co najmniej 4 px nad wersją.
 */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect } from './layout';
import type { SafeAreaInsets } from '../ui/safeArea';

export type MenuInsets = SafeAreaInsets;

export const NO_MENU_INSETS: MenuInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Wysokość stopki z wersją i buildem na dole ekranu głównego. */
export const VERSION_HEIGHT = 26;
/** Odstęp stopki z wersją od dolnej krawędzi bezpiecznego obszaru. */
export const VERSION_BOTTOM_GAP = 4;

export interface MenuLayout {
  width: number;
  height: number;
  /** Pasek górny: tło z tytułem, „Opanowane X z Y” i paskiem krainy. */
  topBar: Rect;
  /** Miejsce na tytuł „English Quest” po lewej stronie paska. */
  title: Rect;
  /** Rozmiar tytułu: 24 px, a gdy pasek jest za wąski, 16 px. */
  titleSize: number;
  /** Miejsce na napis „Opanowane X z Y” po prawej stronie w linii tytułu. */
  mastered: Rect;
  /** Pasek krainy (cztery odcienie stopni, bez napisu) na dole paska górnego. */
  realm: Rect;
  /** Przycisk rozdziału (150×56) między paskiem a „Postępami” (W-116). */
  chapter: Rect;
  /** Przycisk „Postępy” (150×56) obok zębatki (W-110). */
  progress: Rect;
  /** Zębatka ustawień w prawym górnym rogu (min. 44×44). */
  gear: Rect;
  /** Stopka z wersją i buildem na środku, nad dolnym marginesem. */
  version: Rect;
  /** Pola gier (min. 280×200), w kolejności z `games.json`. */
  cards: Rect[];
  /** Wewnętrzna szerokość ekranu po odjęciu marginesów bezpieczeństwa i 12 px. */
  safeLeft: number;
  safeRight: number;
}

const MARGIN = 12;
const GEAR_SIZE = 56;
const CHAPTER_WIDTH = 150;
const PROGRESS_WIDTH = 150;
const PROGRESS_HEIGHT = 56;
const TOP_BAR_TOP = 8;
const TOP_BAR_HEIGHT = 72;
/** Odstęp między sąsiednimi przyciskami i paskiem górnym. */
const BAR_GEAR_GAP = 12;
const BAR_SIDE_PAD = 14;
const BAR_TOP_PAD = 10;
const REALM_HEIGHT = 18;
const REALM_BOTTOM_PAD = 10;
const TITLE_LINE_HEIGHT = 30;
/** Najdłuższy napis to „Opanowane 52 z 52” (VT323 24 px). */
const MASTERED_WIDTH = 170;
/** Szerokość „English Quest” w Press Start 2P 24 px (13 znaków) z marginesem. */
const TITLE_WIDTH = 318;
const CARD_MIN_WIDTH = 280;
const CARD_MIN_HEIGHT = 200;
const CARD_MAX_WIDTH = 360;
/** Góra pola to miejsce na mapie, dół to tabliczka z napisami (W-104). */
const CARD_PREFERRED_HEIGHT = 360;
const GAP = 20;
/** Pola gier kończą się co najmniej tyle pikseli nad stopką z wersją. */
const CARD_VERSION_GAP = 4;

export function layoutMenu(
  width: number,
  height: number,
  insets: MenuInsets = NO_MENU_INSETS,
  cardCount = 2,
): MenuLayout {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  const safeLeft = insets.left + MARGIN;
  const safeRight = w - insets.right - MARGIN;
  const safeTop = insets.top + MARGIN;

  const gear = rect(safeRight - GEAR_SIZE, safeTop, GEAR_SIZE, GEAR_SIZE);
  const progress = rect(
    gear.x - BAR_GEAR_GAP - PROGRESS_WIDTH,
    safeTop,
    PROGRESS_WIDTH,
    PROGRESS_HEIGHT,
  );
  const chapter = rect(
    progress.x - BAR_GEAR_GAP - CHAPTER_WIDTH,
    safeTop,
    CHAPTER_WIDTH,
    PROGRESS_HEIGHT,
  );
  const topBar = rect(
    safeLeft,
    insets.top + TOP_BAR_TOP,
    Math.max(0, chapter.x - BAR_GEAR_GAP - safeLeft),
    TOP_BAR_HEIGHT,
  );

  const innerLeft = topBar.x + BAR_SIDE_PAD;
  const innerRight = topBar.x + topBar.width - BAR_SIDE_PAD;
  const innerWidth = Math.max(0, innerRight - innerLeft);
  const titleLineY = topBar.y + BAR_TOP_PAD;
  const masteredWidth = MASTERED_WIDTH;
  const title = rect(
    innerLeft,
    titleLineY,
    Math.max(0, innerWidth - masteredWidth - BAR_GEAR_GAP),
    TITLE_LINE_HEIGHT,
  );
  const titleSize = title.width >= TITLE_WIDTH ? 24 : 16;
  const mastered = rect(innerRight - masteredWidth, titleLineY, masteredWidth, TITLE_LINE_HEIGHT);
  const realm = rect(
    innerLeft,
    topBar.y + topBar.height - REALM_BOTTOM_PAD - REALM_HEIGHT,
    innerWidth,
    REALM_HEIGHT,
  );

  const version = rect(
    safeLeft,
    h - insets.bottom - VERSION_BOTTOM_GAP - VERSION_HEIGHT,
    Math.max(0, safeRight - safeLeft),
    VERSION_HEIGHT,
  );

  const count = Math.max(0, Math.floor(cardCount));
  const rows = count === 0 ? 0 : count <= 3 ? 1 : Math.ceil(count / 3);
  const columns = count === 0 ? 0 : Math.ceil(count / Math.max(1, rows));
  const availableWidth = safeRight - safeLeft;
  const gridAreaTop = topBar.y + topBar.height + 24;
  const gridAreaBottom = version.y - CARD_VERSION_GAP;
  const availableHeight = Math.max(0, gridAreaBottom - gridAreaTop);

  let cardWidth = CARD_MAX_WIDTH;
  if (columns > 0) {
    const fit = Math.floor((availableWidth - GAP * (columns - 1)) / columns);
    cardWidth = Math.max(CARD_MIN_WIDTH, Math.min(count > 2 ? 320 : CARD_MAX_WIDTH, fit));
  }
  let cardHeight = CARD_PREFERRED_HEIGHT;
  if (rows > 0) {
    const fit = Math.floor((availableHeight - GAP * (rows - 1)) / rows);
    cardHeight = Math.max(CARD_MIN_HEIGHT, Math.min(CARD_PREFERRED_HEIGHT, fit));
  }

  const cards: Rect[] = [];
  if (count > 0) {
    const gridHeight = rows * cardHeight + (rows - 1) * GAP;
    const gridTop = gridAreaTop + Math.max(0, (availableHeight - gridHeight) / 2);
    let index = 0;
    for (let row = 0; row < rows; row += 1) {
      const inRow = Math.min(columns, count - index);
      const rowWidth = inRow * cardWidth + (inRow - 1) * GAP;
      const rowLeft = safeLeft + Math.max(0, (availableWidth - rowWidth) / 2);
      for (let column = 0; column < inRow; column += 1) {
        cards.push(
          rect(
            Math.round(rowLeft + column * (cardWidth + GAP)),
            Math.round(gridTop + row * (cardHeight + GAP)),
            cardWidth,
            cardHeight,
          ),
        );
        index += 1;
      }
    }
  }

  return { width: w, height: h, topBar, title, titleSize, mastered, realm, chapter, progress, gear, version, cards, safeLeft, safeRight };
}
