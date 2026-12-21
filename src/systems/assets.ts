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
