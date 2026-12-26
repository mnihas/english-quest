/**
 * Lampa kopalni bez Phasera (W-94): ile czasu zostało i jak to pokazać.
 */

/** Tyle przed końcem pasek zmienia kolor i mruga. */
export const LAMP_WARN_MS = 3000;
/** Po powrocie z tła przeglądarka potrafi podać ogromne delta, więc liczymy najwyżej tyle. */
const MAX_STEP_MS = 100;
const BLINK_MS = 250;

export interface MineLamp {
  readonly totalMs: number;
  readonly remainingMs: number;
}

/** Lampa na jedno pytanie; null, gdy pytanie nie ma limitu czasu. */
export function lightLamp(seconds: number | null): MineLamp | null {
  if (seconds === null || seconds <= 0) return null;
  return { totalMs: seconds * 1000, remainingMs: seconds * 1000 };
}

export function burnLamp(lamp: MineLamp, deltaMs: number): MineLamp {
  const step = Math.min(Math.max(0, deltaMs), MAX_STEP_MS);
  return { ...lamp, remainingMs: Math.max(0, lamp.remainingMs - step) };
}

export interface LampLook {
  /** Jaka część paska świeci, 0–1. */
  readonly ratio: number;
  readonly warning: boolean;
  /** Mrugający pasek w tej chwili znika. */
  readonly hidden: boolean;
}

export function lampLook(lamp: MineLamp, nowMs: number): LampLook {
  const warning = lamp.remainingMs <= LAMP_WARN_MS;
  return {
    ratio: Math.max(0, Math.min(1, lamp.remainingMs / lamp.totalMs)),
    warning,
    hidden: warning && Math.floor(nowMs / BLINK_MS) % 2 === 1,
  };
}
