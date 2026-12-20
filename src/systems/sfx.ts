/**
 * Efekty dźwiękowe gry.
 *
 * Pliki WAV są generowane własnym skryptem `tools/make-sfx.mjs` (styl retro,
 * bez pobierania cudzych dźwięków) i leżą w `public/assets/sfx/`.
 *
 * Ten moduł nie używa Phasera: trzyma tylko nazwy, ścieżki i stan wyciszenia,
 * więc da się go testować i podmienić później na inne dźwięki.
 */

export type SfxName =
  | 'correct'
  | 'wrong'
  | 'special'
  | 'win'
  | 'squash'
  | 'stars'
  | 'comic'
  | 'flight';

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
 * Czy dźwięk jest wyciszony.
 * Trzymane w pamięci (a nie w zapisie gry), bo to ustawienie na teraz —
 * po odświeżeniu gry dźwięk wraca. Po dodaniu `save.ts` można to przenieść do SaveData.
 */
let muted = false;

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
}

/** Przełącza wyciszenie i zwraca nowy stan (`true` = cisza). */
export function toggleMuted(): boolean {
  muted = !muted;
  return muted;
}
