import { beforeEach, describe, expect, it } from 'vitest';
import { MUSIC_LOOP, MUSIC_SOURCE, musicGain, shouldPlayMusic } from '../src/systems/music';
import { MUSIC_LEVELS, resetSettings, setMusicEnabled, setSoundEnabled } from '../src/systems/settings';

const files = import.meta.glob('../public/assets/music/*.mp3', {
  eager: true,
  query: '?inline',
  import: 'default',
}) as Record<string, string>;

describe('muzyka ekranu głównego (W-153)', () => {
  beforeEach(() => resetSettings(null));

  it('gra tylko przy włączonym dźwięku i włączonej muzyce', () => {
    expect(shouldPlayMusic()).toBe(true);
    setMusicEnabled(false, null);
    expect(shouldPlayMusic()).toBe(false);
    setMusicEnabled(true, null);
    setSoundEnabled(false, null);
    expect(shouldPlayMusic()).toBe(false);
  });

  it('plik leży w grze, a pętla mieści się w nim razem z zapasem', () => {
    const data = files[`../public/${MUSIC_SOURCE}`];
    expect(data).toBeDefined();
    // MP3 ma stałe 80 kb/s, czyli 10 000 bajtów na sekundę.
    const bytes = (data!.length - data!.indexOf(',') - 1) * 0.75;
    expect(bytes / 10_000).toBeGreaterThan(MUSIC_LOOP.start + MUSIC_LOOP.duration + 0.1);
    expect(bytes / 10_000).toBeLessThan(MUSIC_LOOP.duration + 1);
  });

  it('poziom 0 to cisza, 10 pełna głośność, a każdy następny jest głośniejszy (W-154)', () => {
    expect(musicGain(0)).toBe(0);
    expect(musicGain(MUSIC_LEVELS)).toBe(1);
    for (let level = 1; level <= MUSIC_LEVELS; level += 1) {
      expect(musicGain(level)).toBeGreaterThan(musicGain(level - 1));
    }
    expect(musicGain()).toBeCloseTo(0.35, 1);
  });
});
