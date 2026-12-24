/**
 * Układ ekranów bazaru bez Phasera (UI.md 5.11). Wszystko stoi na polu 960×540
 * na środku ekranu, a paski u góry trzymają się marginesów telefonu.
 */

import { rect, type Rect } from './layout';

/** Górna krawędź lady i miejsce, w którym kończy się jej blat. */
export const COUNTER_TOP = 339;
export const COUNTER_BOTTOM = 384;

export const BUBBLE: Rect = rect(352, 92, 556, 100);
export const PATIENCE_BAR: Rect = rect(352, 200, 340, 22);
export const HAVE_NOT_BUTTON: Rect = rect(800, 392, 148, 60);
export const TEA_BUTTON: Rect = rect(800, 458, 148, 56);
export const HERE_YOU_ARE_BUTTON: Rect = rect(736, 280, 200, 52);

const SHELF = { x: 14, y: 392, step: 98, width: 92, height: 122 } as const;

/** Pola towarów na ladzie, najwyżej osiem. */
export function shelfPlaces(count: number): Rect[] {
  return Array.from({ length: count }, (_, index) =>
    rect(SHELF.x + index * SHELF.step, SHELF.y, SHELF.width, SHELF.height),
  );
}

/** Pola porannej oferty: dwa rzędy po pięć. */
export function offerPlaces(count: number): Rect[] {
  return Array.from({ length: count }, (_, index) =>
    rect(396 + (index % 5) * 110, 112 + Math.floor(index / 5) * 146, 102, 138),
  );
}

export function pricePlaces(count: number): Rect[] {
  return Array.from({ length: count }, (_, index) => rect(22 + index * 310, 410, 296, 80));
}

/** Podane rzeczy leżą na środku lady. */
export function givenPlaces(count: number): Rect[] {
  return Array.from({ length: count }, (_, index) => rect(370 + index * 170, 272, 150, 66));
}
