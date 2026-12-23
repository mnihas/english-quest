/**
 * Układ ekranu wyboru gry (W-97) w stałej rozdzielczości logicznej 960×540.
 *
 * Czyste funkcje bez Phasera — test sprawdza, że pasek krainy, zębatka
 * ustawień i duże pola gier (min. 280×200) mieszczą się na ekranie przy
 * różnych szerokościach i marginesach bezpiecznego obszaru (iPhone).
 */
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect } from './layout';
import type { SafeAreaInsets } from '../ui/safeArea';

export type MenuInsets = SafeAreaInsets;

export const NO_MENU_INSETS: MenuInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export interface MenuLayout {
  width: number;
  height: number;
  /** Pasek krainy: napis „Opanowane X z Y” i cztery odcienie stopni. */
  realm: Rect;
  /** Zębatka ustawień w prawym górnym rogu (min. 44×44). */
  gear: Rect;
  /** Pola gier (min. 280×200), w kolejności z `games.json`. */
  cards: Rect[];
  /** Wewnętrzna szerokość ekranu po odjęciu marginesów bezpieczeństwa i 12 px. */
  safeLeft: number;
  safeRight: number;
}

const MARGIN = 12;
const GEAR_SIZE = 56;
const REALM_HEIGHT = 64;
const CARD_MIN_WIDTH = 280;
const CARD_MIN_HEIGHT = 200;
const CARD_MAX_WIDTH = 360;
/** Góra pola to miejsce na mapie, dół to tabliczka z napisami (W-104). */
const CARD_PREFERRED_HEIGHT = 360;
const GAP = 20;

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
  const safeBottom = h - insets.bottom - MARGIN;

  const gear = rect(safeRight - GEAR_SIZE, safeTop, GEAR_SIZE, GEAR_SIZE);
  const realmWidth = Math.max(0, gear.x - GAP - safeLeft);
  const realm = rect(safeLeft, safeTop, realmWidth, REALM_HEIGHT);

  const count = Math.max(0, Math.floor(cardCount));
  const rows = count === 0 ? 0 : count <= 2 ? 1 : Math.ceil(count / 3);
  const columns = count === 0 ? 0 : Math.ceil(count / Math.max(1, rows));
  const availableWidth = safeRight - safeLeft;
  const availableHeight = safeBottom - (realm.y + realm.height + 24);

  let cardWidth = CARD_MAX_WIDTH;
  if (columns > 0) {
    const fit = Math.floor((availableWidth - GAP * (columns - 1)) / columns);
    cardWidth = Math.max(CARD_MIN_WIDTH, Math.min(CARD_MAX_WIDTH, fit));
  }
  let cardHeight = CARD_PREFERRED_HEIGHT;
  if (rows > 0) {
    const fit = Math.floor((availableHeight - GAP * (rows - 1)) / rows);
    cardHeight = Math.max(CARD_MIN_HEIGHT, Math.min(CARD_PREFERRED_HEIGHT, fit));
  }

  const cards: Rect[] = [];
  if (count > 0) {
    const gridHeight = rows * cardHeight + (rows - 1) * GAP;
    const gridTop = realm.y + realm.height + 24 + Math.max(0, (availableHeight - gridHeight) / 2);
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

  return { width: w, height: h, realm, gear, cards, safeLeft, safeRight };
}
