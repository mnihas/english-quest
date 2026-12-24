/**
 * Układ ekranów kuźni bez Phasera (UI.md 5.7). Środek gry stoi na środku ekranu,
 * a wyjście, miech i postęp trzymają się marginesów telefonu.
 */

import type { Rect } from './layout';

export interface ForgeInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface ForgeFrame {
  readonly width: number;
  readonly height: number;
  /** Środek ekranu w poziomie. */
  readonly centerX: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  /** Góra ekranów na środku (album, wynik): na wysokim ekranie niżej niż `top`. */
  readonly middleTop: number;
}

export const FORGE_HEIGHT = 540;
export const TILE_HEIGHT = 50;
export const TILE_FONT = 32;
/** Szerokość znaku VT323 względem rozmiaru czcionki. */
const CHAR_WIDTH = 0.4;
const TILE_MIN_WIDTH = 76;
const TILE_PADDING = 36;
const TILE_GAP = 12;
const TILE_ROW_MAX = 720;

export function layoutForgeFrame(width: number, height: number, insets: ForgeInsets): ForgeFrame {
  const w = Math.max(960, Math.round(width));
  const h = Math.max(FORGE_HEIGHT, Math.round(height));
  return {
    width: w,
    height: h,
    centerX: Math.round(w / 2),
    left: insets.left,
    right: w - insets.right,
    top: insets.top,
    middleTop: Math.max(insets.top, Math.round((h - FORGE_HEIGHT) / 2)),
  };
}

export interface ForgeTilesLayout {
  readonly tiles: readonly Rect[];
  /** Ciemne tło pod płytkami. */
  readonly tray: Rect;
}

/** Płytki na środku: jeden rząd, a gdy razem mają ponad 720 px, dwa. */
export function layoutForgeTiles(
  labels: readonly string[],
  centerX: number,
  top: number,
): ForgeTilesLayout {
  const widths = labels.map((label) =>
    Math.max(TILE_MIN_WIDTH, Math.ceil(label.length * TILE_FONT * CHAR_WIDTH) + TILE_PADDING),
  );
  const rowWidth = (from: number, to: number): number =>
    widths.slice(from, to).reduce((sum, item) => sum + item, 0) + TILE_GAP * Math.max(0, to - from - 1);

  const oneRow = rowWidth(0, widths.length) <= TILE_ROW_MAX;
  let split = widths.length;
  if (!oneRow) {
    // Podział, przy którym szerszy rząd jest jak najwęższy.
    let best = Number.POSITIVE_INFINITY;
    for (let cut = 1; cut < widths.length; cut += 1) {
      const wider = Math.max(rowWidth(0, cut), rowWidth(cut, widths.length));
      if (wider < best) {
        best = wider;
        split = cut;
      }
    }
  }

  const tiles: Rect[] = [];
  const placeRow = (from: number, to: number, y: number): void => {
    let x = Math.round(centerX - rowWidth(from, to) / 2);
    for (let index = from; index < to; index += 1) {
      const width = widths[index]!;
      tiles.push({ x, y: top + y, width, height: TILE_HEIGHT });
      x += width + TILE_GAP;
    }
  };
  placeRow(0, split, oneRow ? 452 : 426);
  if (!oneRow) placeRow(split, widths.length, 480);

  const trayWidth = Math.max(740, ...[rowWidth(0, split), rowWidth(split, widths.length)].map((w) => w + 20));
  return {
    tiles,
    tray: {
      x: Math.round(centerX - trayWidth / 2),
      y: top + (oneRow ? 440 : 418),
      width: trayWidth,
      height: oneRow ? 74 : 118,
    },
  };
}

export interface IronLayout {
  readonly fontSize: number;
  readonly words: readonly Rect[];
  readonly slots: readonly Rect[];
}

/** Słowa i wolne miejsca na żelazie (540 px); długie zdanie zmniejsza litery. */
export function layoutIron(words: readonly string[], total: number, centerX: number): IronLayout {
  const inner = 516;
  const left = centerX - inner / 2;
  const free = Math.max(0, total - words.length);
  const chars = words.reduce((sum, word) => sum + word.length, 0);
  const wordGap = 14;
  const slotMin = 34;
  const room = inner - words.length * wordGap - free * slotMin;
  const fontSize = Math.max(20, Math.min(TILE_FONT, Math.floor(room / Math.max(1, chars * CHAR_WIDTH))));

  let x = left;
  const placed = words.map((word) => {
    const width = Math.ceil(word.length * fontSize * CHAR_WIDTH) + wordGap;
    const rect = { x, y: 272, width, height: 40 };
    x += width;
    return rect;
  });
  const slotStep = free === 0 ? 0 : Math.min(62, (left + inner - x) / free);
  const slots = Array.from({ length: free }, (_, index) => ({
    x: Math.round(x + 4 + index * slotStep),
    y: 300,
    width: Math.max(16, Math.round(slotStep - 10)),
    height: 5,
  }));
  return { fontSize, words: placed, slots };
}
