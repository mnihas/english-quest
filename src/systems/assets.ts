/**
 * Ścieżki do grafik użytych w grze.
 *
 * Trzymamy je w jednym miejscu, żeby później przenieść wybór grafiki do danych
 * (`src/data/*.json`) bez szukania nazw plików po scenach.
 * Pliki leżą w `public/assets/` (paczki Kenney, CC0 — patrz CREDITS.md),
 * a serwer podaje je spod adresu bazowego aplikacji.
 */

/** Bohater: chłopiec w jasnoniebieskiej tunice (kafelek 16×16). */
export const HERO_TEXTURE = 'hero-boy';
export const HERO_SOURCE = 'assets/kenney-tiny-dungeon/Tiles/tile_0085.png';

/** Wróg: pomarańczowy troll/ogr (kafelek 16×16). */
export const ENEMY_TEXTURE = 'enemy-troll';
export const ENEMY_SOURCE = 'assets/kenney-tiny-dungeon/Tiles/tile_0109.png';

/** Skleja ścieżkę pliku z katalogu `public/` z adresem bazowym aplikacji. */
export function assetUrl(source: string): string {
  return `${import.meta.env.BASE_URL}${source}`;
}
