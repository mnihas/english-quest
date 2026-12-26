/**
 * Muzyka ekranu głównego (W-153): nazwa pliku, pętla i głośność.
 *
 * Plik powstaje z własnego skryptu `tools/make-music.mjs` (własna melodia, CC0).
 * Ten moduł nie używa Phasera, odtwarzaniem zajmuje się `src/ui/menuMusic.ts`.
 */

import { MUSIC_LEVELS, getMusicLevel, isMusicEnabled, isSoundEnabled } from './settings';

/** Klucz muzyki w cache Phasera. */
export const MUSIC_KEY = 'music-menu';

/** Ścieżka pliku względem katalogu `public/`. */
export const MUSIC_SOURCE = 'assets/music/menu.mp3';

/**
 * Odcinek pliku grany w kółko (sekundy). MP3 dokłada na początku i końcu chwilę
 * ciszy, więc plik ma z obu stron 0,25 s zapasu z drugiego końca utworu, a pętla
 * to jego środek o długości dokładnie 24 taktów (116 uderzeń na minutę). Dzięki temu nie słychać szwu.
 */
export const MUSIC_LOOP = { start: 0.125, duration: 1440 / 29 } as const;

/** O tyle decybeli różnią się sąsiednie poziomy głośności: każdy krok słychać tak samo. */
const LEVEL_STEP_DB = 3;

/**
 * Głośność (0–1) dla poziomu z ustawień (W-154): 0 to cisza, najwyższy to pełna głośność
 * pliku. Plik ma średnio −20 dBFS, więc domyślny poziom 7 daje ok. −29 dBFS.
 */
export function musicGain(level = getMusicLevel()): number {
  if (level <= 0) return 0;
  return 10 ** (((level - MUSIC_LEVELS) * LEVEL_STEP_DB) / 20);
}

/** Muzyka gra, gdy włączony jest cały dźwięk i sama muzyka. */
export function shouldPlayMusic(): boolean {
  return isSoundEnabled() && isMusicEnabled();
}
