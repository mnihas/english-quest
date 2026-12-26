/**
 * Efekty dźwiękowe gry.
 *
 * Pliki WAV są generowane własnym skryptem `tools/make-sfx.mjs` (styl retro,
 * bez pobierania cudzych dźwięków) i leżą w `public/assets/sfx/`.
 *
 * Ten moduł nie używa Phasera: trzyma tylko nazwy, ścieżki i stan wyciszenia,
 * więc da się go testować i podmienić później na inne dźwięki.
 */

import { isSoundEnabled, setSoundEnabled } from './settings';

export type SfxName =
  | 'correct'
  | 'wrong'
  | 'special'
  | 'win'
  | 'squash'
  | 'stars'
  | 'comic'
  | 'flight'
  | 'hit'
  | 'hitDull'
  | 'bellows'
  | 'quench'
  | 'splash'
  | 'dance';

/** Klucz dźwięku w cache Phasera. */
export const SFX_KEYS: Record<SfxName, string> = {
  correct: 'sfx-correct',
  wrong: 'sfx-wrong',
  special: 'sfx-special',
  win: 'sfx-win',
  squash: 'sfx-squash',
  stars: 'sfx-stars',
  comic: 'sfx-comic',
  flight: 'sfx-flight',
  hit: 'sfx-hit',
  hitDull: 'sfx-hitDull',
  bellows: 'sfx-bellows',
  quench: 'sfx-quench',
  splash: 'sfx-splash',
  dance: 'sfx-dance',
};

/** Ścieżki plików względem katalogu `public/`. */
export const SFX_SOURCES: Record<SfxName, string> = {
  correct: 'assets/sfx/correct.wav',
  wrong: 'assets/sfx/wrong.wav',
  special: 'assets/sfx/special.wav',
  win: 'assets/sfx/win.wav',
  squash: 'assets/sfx/squash.wav',
  stars: 'assets/sfx/stars.wav',
  comic: 'assets/sfx/comic.wav',
  flight: 'assets/sfx/flight.wav',
  hit: 'assets/sfx/hit.wav',
  hitDull: 'assets/sfx/hitDull.wav',
  bellows: 'assets/sfx/bellows.wav',
  quench: 'assets/sfx/quench.wav',
  splash: 'assets/sfx/splash.wav',
  dance: 'assets/sfx/dance.wav',
};

/** Głośność efektów (0–1). Muzyka w tle dostanie osobny suwak później.
 *
 * Efekty grają wyraźnie ciszej niż mowa wroga: pliki WAV są generowane z szczytem
 * 0.22 (−13 dBFS, `tools/make-sfx.mjs`), a tutaj schodzimy jeszcze o kolejne ~10 dB,
 * bo przeglądarki nie pozwalają podnieść mowy (Web Speech API) powyżej 100%.
 * Efekt: ok. −26 dBFS RMS przy mowie −18…−20 dBFS, czyli głos wroga jest głośniejszy.
 */
export const SFX_VOLUME = 0.33;

/**
 * Wyciszenie jest tym samym ustawieniem co „Dźwięk” w okienku ustawień (W-80)
 * i zapisuje się w `localStorage` przez `settings.ts`, więc przetrwa
 * odświeżenie gry i restart sceny.
 */
export function isMuted(): boolean {
  return !isSoundEnabled();
}

export function setMuted(value: boolean): void {
  setSoundEnabled(!value);
}

/** Przełącza wyciszenie i zwraca nowy stan (`true` = cisza). */
export function toggleMuted(): boolean {
  const muted = !isMuted();
  setMuted(muted);
  return muted;
}
