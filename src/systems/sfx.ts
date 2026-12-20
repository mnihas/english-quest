/**
 * Efekty dźwiękowe gry.
 *
 * Pliki WAV są generowane własnym skryptem `tools/make-sfx.mjs` (styl retro,
 * bez pobierania cudzych dźwięków) i leżą w `public/assets/sfx/`.
 *
 * Ten moduł nie używa Phasera: trzyma tylko nazwy, ścieżki i stan wyciszenia,
 * więc da się go testować i podmienić później na inne dźwięki.
 */

export type SfxName = 'correct' | 'wrong' | 'special' | 'win';

/** Klucz dźwięku w cache Phasera. */
export const SFX_KEYS: Record<SfxName, string> = {
  correct: 'sfx-correct',
  wrong: 'sfx-wrong',
  special: 'sfx-special',
  win: 'sfx-win',
};

/** Ścieżki plików względem katalogu `public/`. */
export const SFX_SOURCES: Record<SfxName, string> = {
  correct: 'assets/sfx/correct.wav',
  wrong: 'assets/sfx/wrong.wav',
  special: 'assets/sfx/special.wav',
  win: 'assets/sfx/win.wav',
};

/** Głośność efektów (0–1). Muzyka w tle dostanie osobny suwak później.
 *
 * Ustawiona niżej niż maksimum, bo przeglądarki nie pozwalają podnieść głośności
 * mowy (Web Speech API) powyżej 100%: żeby głos wroga był o ~35% głośniejszy
 * od efektów, obniżamy efekty (0,6 / 1,35 ≈ 0,44), a mowę puszczamy na maksimum.
 */
export const SFX_VOLUME = 0.44;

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
