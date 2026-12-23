/**
 * Wspólne czasy (ms) dla ekranów kopalni: chwila po nowym słowie, zanim
 * skały przyjmą dotknięcie i ruszy lampa, oraz zabezpieczenie okienek przed
 * podwójnym dotknięciem. Czyste funkcje bez Phasera — da się testować.
 */
export const NEW_ROUND_INPUT_DELAY_MS = 350;
export const OVERLAY_INPUT_DELAY_MS = 400;
export const COLLAPSE_FALL_MS = 1000;

/** Chwila, od której można przyjmować dotknięcia (teraz + opóźnienie). */
export function inputReadyAt(nowMs: number, delayMs: number): number {
  return nowMs + Math.max(0, Math.round(delayMs));
}

/** Czy minął już czas blokady wejścia. */
export function isInputReady(nowMs: number, readyAtMs: number): boolean {
  return nowMs >= readyAtMs;
}
