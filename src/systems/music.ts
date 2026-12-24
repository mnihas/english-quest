/**
 * Muzyka ekranu głównego (W-153): nazwa pliku, pętla i głośność.
 *
 * Plik powstaje z własnego skryptu `tools/make-music.mjs` (własna melodia, CC0).
 * Ten moduł nie używa Phasera, odtwarzaniem zajmuje się `src/ui/menuMusic.ts`.
 */

import { getMusicLevel, isMusicEnabled, isSoundEnabled } from './settings';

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

/**
 * Głośność (0–1) dla poziomów 1–5 z ustawień (W-154), co ok. 5 dB, żeby każdy krok
 * było słychać. Plik ma średnio −20 dBFS, więc domyślny poziom 3 daje ok. −29 dBFS.
 */
export const MUSIC_GAINS: readonly number[] = [0.1, 0.19, 0.35, 0.6, 1];

/** Głośność muzyki dla wybranego poziomu. */
export function musicGain(): number {
  return MUSIC_GAINS[getMusicLevel() - 1] ?? 0.35;
}

/** Muzyka gra, gdy włączony jest cały dźwięk i sama muzyka. */
export function shouldPlayMusic(): boolean {
  return isSoundEnabled() && isMusicEnabled();
}
