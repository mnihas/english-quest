/**
 * Układ ekranów przystani bez Phasera (UI.md 5.10). Wszystko stoi na polu
 * 960×540 na środku ekranu, a pasek górny trzyma się marginesów telefonu.
 */

import type { HarbourZone } from './harbourData';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, rect, type Rect } from './layout';

export interface HarbourInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface HarbourFrame {
  readonly width: number;
  readonly height: number;
  /** Lewy górny róg środkowego pola 960×540. */
  readonly x: number;
  readonly y: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

/** Linia wody na polu 960×540. */
export const SEA_LEVEL = 196;
/** Pasek górny: przyciski 48 px i odstępy. */
export const HARBOUR_HEADER = 62;
/** Koniec żyłki w czasie słuchania, względem pola 960×540. */
export const ROD_TIP = { x: 264, y: 76 } as const;

export function layoutHarbour(width: number, height: number, insets: HarbourInsets): HarbourFrame {
  const w = Math.max(LOGICAL_WIDTH, Math.round(width));
  const h = Math.max(LOGICAL_HEIGHT, Math.round(height));
  return {
    width: w,
    height: h,
    x: Math.round((w - LOGICAL_WIDTH) / 2),
    y: Math.round((h - LOGICAL_HEIGHT) / 2),
    left: insets.left,
    right: w - insets.right,
    top: insets.top,
  };
}

/** Jak daleko ryba odpływa w bok od swojego miejsca. */
export const FISH_SWAY = 34;

/** Pole jednej ryby z napisem, na polu 960×540; ryba kołysze się o `FISH_SWAY`. */
export function fishPlaces(zone: HarbourZone, count: number): Rect[] {
  if (zone === 'deep') {
    // Zdania są długie, więc każda ryba ma cały wiersz.
    return Array.from({ length: count }, (_, index) => rect(330, 238 + index * 90, 560, 78));
  }
  const width = 236;
  const height = 126;
  if (count <= 3) {
    return [rect(300, 220, width, height), rect(610, 262, width, height), rect(330, 378, width, height)].slice(
      0,
      count,
    );
  }
  return Array.from({ length: count }, (_, index) =>
    rect(300 + (index % 2) * 310, 224 + Math.floor(index / 2) * 144, width, height),
  );
}
