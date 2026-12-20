import { describe, expect, it } from 'vitest';
import { ENEMY_SOURCE, HERO_SOURCE, assetUrl } from '../src/systems/assets';
import enemyUrl from '../public/assets/kenney-tiny-dungeon/Tiles/tile_0109.png?url';
import heroUrl from '../public/assets/kenney-tiny-dungeon/Tiles/tile_0085.png?url';

/**
 * Grafiki bohatera i wroga pochodzą z paczki Kenney Tiny Dungeon.
 * Test pilnuje, że wskazane pliki naprawdę istnieją (import `?url` nie uda się,
 * gdy pliku brak) i że ścieżki w grze zgadzają się z tym, co leży w `public/`.
 */
describe('grafiki z paczki Kenney', () => {
  it('bohater to kafelek tile_0085.png', () => {
    expect(HERO_SOURCE).toBe('assets/kenney-tiny-dungeon/Tiles/tile_0085.png');
    expect(heroUrl).toContain('tile_0085');
  });

  it('wróg to kafelek tile_0109.png', () => {
    expect(ENEMY_SOURCE).toBe('assets/kenney-tiny-dungeon/Tiles/tile_0109.png');
    expect(enemyUrl).toContain('tile_0109');
  });

  it('assetUrl dokleja adres bazowy bez podwójnych ukośników', () => {
    expect(assetUrl(HERO_SOURCE)).toBe(`${import.meta.env.BASE_URL}${HERO_SOURCE}`);
    expect(assetUrl(HERO_SOURCE)).not.toContain('//assets');
  });
});
