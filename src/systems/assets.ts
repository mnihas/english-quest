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

/** Kamienne kafelki kopalni (Kenney Tiny Dungeon, CC0) — ściany ze skał. */
export const ROCK_TEXTURES = ['rock-stone-1', 'rock-stone-2', 'rock-stone-3'] as const;
export const ROCK_SOURCES = [
  'assets/kenney-tiny-dungeon/Tiles/tile_0057.png',
  'assets/kenney-tiny-dungeon/Tiles/tile_0058.png',
  'assets/kenney-tiny-dungeon/Tiles/tile_0059.png',
] as const;

/** Klucz tekstury obrazka mini gry na ekranie wyboru (W-97). */
export function gameIconTextureKey(gameId: string): string {
  return `menu-icon-${gameId}`;
}

/** Klucz tekstury wroga w Phaserze — robiony z `id` w enemies.json. */
export function enemyTextureKey(enemyId: string): string {
  return `enemy-${enemyId}`;
}

/** Pełny adres grafiki wroga z pola `sprite` w enemies.json. */
export function enemySpriteUrl(sprite: string): string {
  return assetUrl(`assets/${sprite}`);
}

/** Skleja ścieżkę pliku z katalogu `public/` z adresem bazowym aplikacji. */
export function assetUrl(source: string): string {
  return `${import.meta.env.BASE_URL}${source}`;
}

/** Manifest nagrań głosów wrogów, tworzony przez `scripts/generate-voices.mjs`. */
export function voiceManifestUrl(): string {
  return assetUrl('assets/voices/voices.json');
}

/** Pełny adres nagrania z pola `file` w manifeście głosów. */
export function voiceFileUrl(file: string): string {
  return assetUrl(`assets/voices/${file}`);
}

/** Klucz nagrania w pamięci Phasera (z `file`, np. "slime/cry-1.mp3"). */
export function voiceAudioKey(file: string): string {
  return `voice-${file.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`;
}
