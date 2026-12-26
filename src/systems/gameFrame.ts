/**
 * Wspólna rama ekranów przystani i bazaru bez Phasera: gra stoi na polu 960×540
 * na środku ekranu, a paski górne trzymają się marginesów telefonu.
 */

import { LOGICAL_HEIGHT, LOGICAL_WIDTH, type SafeAreaInsets } from './layout';

export interface GameFrame {
  readonly width: number;
  readonly height: number;
  /** Lewy górny róg środkowego pola 960×540. */
  readonly x: number;
  readonly y: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

export function layoutGameFrame(width: number, height: number, insets: SafeAreaInsets): GameFrame {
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
