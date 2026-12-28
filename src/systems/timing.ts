/**
 * Wspólne czasy (ms) dla mini gier: chwila po nowym słowie, zanim
 * skały przyjmą dotknięcie i ruszy lampa, oraz zabezpieczenie okienek przed
 * podwójnym dotknięciem. Czyste funkcje bez Phasera — da się testować.
 */
export const NEW_ROUND_INPUT_DELAY_MS = 350;
export const OVERLAY_INPUT_DELAY_MS = 400;
export const COLLAPSE_FALL_MS = 1000;

/** Zjazd po dobrej skale: obraz przesuwa się w górę o tej chwili (W-108). */
export const DESCEND_MS = 300;

/** Po uderzeniu młota `correct` albo `wrong` gra dopiero po tej chwili (W-107). */
export const HIT_FOLLOWUP_MS = 120;

/** Blokada przycisków warsztatu po zakupie, żeby jedno dotknięcie kupiło raz (W-111). */
export const WORKSHOP_BUY_DELAY_MS = 350;

/** Czytanie słowa po dobrej skale zaczyna się po tej chwili od dotknięcia (W-107). */
export const HIT_SPEECH_DELAY_MS = 200;

/** Oddech między końcem wymowy a następnym słowem (W-120). */
export const AFTER_SPEECH_PAUSE_MS = 150;

/** Po uderzeniu w złotą żyłę wynik widać tyle, zanim pojawi się następne słowo (W-196). */
export const STRIKE_RESULT_MS = 1000;

/** Nową zgubę widać o tyle dłużej, żeby gracz zdążył się nacieszyć (W-198). */
export const NEW_FIND_MS = 1000;

/** Dodatkowy czas na przeczytanie, gdzie jest następna zguba (W-196). */
export const STRIKE_NOTE_MS = 1500;

/** Chwila, od której można przyjmować dotknięcia (teraz + opóźnienie). */
export function inputReadyAt(nowMs: number, delayMs: number): number {
  return nowMs + Math.max(0, Math.round(delayMs));
}

/** Czy minął już czas blokady wejścia. */
export function isInputReady(nowMs: number, readyAtMs: number): boolean {
  return nowMs >= readyAtMs;
}
