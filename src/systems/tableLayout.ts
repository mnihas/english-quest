/**
 * Układ zagranych kart na stole areny (W-191), bez Phasera.
 *
 * Do 5 kart każda ma pole na nazwę i napis o sojuszu. Przy większej liczbie
 * zostaje sam obrazek z efektami, żeby napisy nigdy na siebie nie nachodziły.
 */

/** Najwięcej kart z nazwami; dalej karty zwężają się i pokazują sam obrazek. */
export const NAMED_CARDS = 5;
/** Pole nazwy; „Miedziany” w VT323 20 px ma 72 px. */
export const NAME_WIDTH = 74;
/** Linia VT323 20 px. */
export const MINI_LINE = 20;

const CARD_GAP = 4;
const FRAME_PAD_X = 6;
const FRAME_PAD_Y = 4;
const NAMED_CARD_WIDTH = NAME_WIDTH + 4;
const NAMED_CARD_HEIGHT = 96;
const SMALL_CARD_HEIGHT = 60;
const EFFECT_ROW = 18;

export interface TableRow {
  readonly cardWidth: number;
  readonly cardHeight: number;
  /** Odległość między środkami sąsiednich kart. */
  readonly spacing: number;
  /** Środek pierwszej karty względem środka stołu. */
  readonly firstX: number;
  /** Środek kart od górnej krawędzi stołu. */
  readonly centerY: number;
  /** Bok obrazka: wielokrotność 16 px. */
  readonly artSize: number;
  readonly named: boolean;
}

export function layoutTableRow(
  count: number,
  width: number,
  height: number,
  anyAlly: boolean,
): TableRow {
  const named = count <= NAMED_CARDS;
  const inner = width - FRAME_PAD_X * 2;
  const fit = Math.floor((inner - CARD_GAP * (count - 1)) / Math.max(1, count));
  const cardWidth = Math.min(NAMED_CARD_WIDTH, fit);
  const cardHeight = named ? NAMED_CARD_HEIGHT : SMALL_CARD_HEIGHT;
  const spacing = cardWidth + CARD_GAP;
  // W wąskich kartach efekty mogą zająć dwa wiersze.
  const effects = named ? EFFECT_ROW : EFFECT_ROW * 2;
  const room = height - FRAME_PAD_Y * 2 - MINI_LINE;
  const top = FRAME_PAD_Y + Math.max(0, Math.floor((room - effects - cardHeight) / 2));
  return {
    cardWidth,
    cardHeight,
    spacing,
    firstX: -((count - 1) * spacing) / 2,
    centerY: top + effects + cardHeight / 2,
    artSize: (named && anyAlly) || cardWidth < 52 ? 32 : 48,
    named,
  };
}

/** Dzieli efekty nad kartą na wiersze nie szersze niż karta. */
export function wrapEffects(widths: readonly number[], maxWidth: number, gap: number): number[][] {
  const rows: number[][] = [];
  let used = 0;
  widths.forEach((width, index) => {
    const row = rows[rows.length - 1];
    if (row !== undefined && used + gap + width <= maxWidth) {
      row.push(index);
      used += gap + width;
    } else {
      rows.push([index]);
      used = width;
    }
  });
  return rows;
}
