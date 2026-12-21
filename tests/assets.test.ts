import { describe, expect, it } from 'vitest';
import {
  HERO_SOURCE,
  assetUrl,
  enemySpriteUrl,
  enemyTextureKey,
  voiceAudioKey,
  voiceFileUrl,
  voiceManifestUrl,
} from '../src/systems/assets';
import heroUrl from '../public/assets/kenney-tiny-dungeon/Tiles/tile_0085.png?url';

/**
 * Grafiki bohatera i wrogów pochodzą z paczki Kenney Tiny Dungeon.
 * Test pilnuje, że wskazane pliki naprawdę istnieją (import `?url` nie uda się,
 * gdy pliku brak) i że ścieżki w grze zgadzają się z tym, co leży w `public/`.
 */
describe('grafiki z paczki Kenney', () => {
  it('bohater to kafelek tile_0085.png', () => {
    expect(HERO_SOURCE).toBe('assets/kenney-tiny-dungeon/Tiles/tile_0085.png');
    expect(heroUrl).toContain('tile_0085');
  });

  it('grafiki wrogów biorą się z pola sprite w enemies.json', () => {
    expect(enemySpriteUrl('kenney-tiny-dungeon/Tiles/tile_0108.png')).toBe(
      `${import.meta.env.BASE_URL}assets/kenney-tiny-dungeon/Tiles/tile_0108.png`,
    );
    expect(enemySpriteUrl('kenney-tiny-dungeon/Tiles/tile_0108.png')).not.toContain('assets//');
  });

  it('każdy wróg ma własny klucz tekstury', () => {
    expect(enemyTextureKey('slime')).toBe('enemy-slime');
    expect(enemyTextureKey('werewolf')).not.toBe(enemyTextureKey('slime'));
  });

  it('assetUrl dokleja adres bazowy bez podwójnych ukośników', () => {
    expect(assetUrl(HERO_SOURCE)).toBe(`${import.meta.env.BASE_URL}${HERO_SOURCE}`);
    expect(assetUrl(HERO_SOURCE)).not.toContain('//assets');
  });
});

describe('ścieżki nagrań głosów', () => {
  it('manifest i pliki leżą w katalogu assets/voices', () => {
    expect(voiceManifestUrl()).toBe(`${import.meta.env.BASE_URL}assets/voices/voices.json`);
    expect(voiceFileUrl('slime/cry-1.mp3')).toBe(
      `${import.meta.env.BASE_URL}assets/voices/slime/cry-1.mp3`,
    );
  });

  it('klucz nagrania w Phaserze nie zawiera znaków spoza nazw kluczy', () => {
    expect(voiceAudioKey('slime/cry-1.mp3')).toBe('voice-slime-cry-1-mp3');
    expect(voiceAudioKey('troll/hit-8.mp3')).toBe('voice-troll-hit-8-mp3');
  });
});
