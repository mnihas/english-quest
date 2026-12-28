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

/** Całe arkusze Kenney 12×11 kafelków 16×16 (CC0): mapa wyspy i rekwizyty kopalni. */
export const TILE_SIZE = 16;
export const TILE_SHEETS = {
  town: { key: 'sheet-town', source: 'assets/kenney-tiny-town/Tilemap/tilemap_packed.png' },
  dungeon: {
    key: 'sheet-dungeon',
    source: 'assets/kenney-tiny-dungeon/Tilemap/tilemap_packed.png',
  },
} as const;

/** Rysunki kuźni w skali 1:1, na ekranie razy 3 (UI.md 5.7 i 5.8). */
export const FORGE_ART = {
  backdrop: { key: 'forge-backdrop', source: 'assets/forge/forge-backdrop.png' },
  house: { key: 'forge-house', source: 'assets/forge/forge-house.png' },
  fire: { key: 'forge-fire', source: 'assets/forge/forge-fire.png', width: 46, height: 34 },
  upgrades: {
    key: 'forge-upgrades',
    source: 'assets/forge/forge-upgrades.png',
    width: 24,
    height: 24,
  },
} as const;

/** Magiczne ziemniaki (W-202): rząd postaci i kolumna teł, w kolejności `POTATO_CARDS`. */
export const POTATO_ART = {
  potatoes: { key: 'potatoes', source: 'assets/potatoes/potatoes.png', width: 44, height: 44 },
  backgrounds: {
    key: 'potato-backgrounds',
    source: 'assets/potatoes/backgrounds.png',
    width: 170,
    height: 62,
  },
} as const;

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
