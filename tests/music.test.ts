import { beforeEach, describe, expect, it } from 'vitest';
import { MUSIC_GAINS, MUSIC_LOOP, MUSIC_SOURCE, musicGain, shouldPlayMusic } from '../src/systems/music';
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

  it('każdy poziom głośności jest głośniejszy od poprzedniego, domyślny to 0.35 (W-154)', () => {
    expect(MUSIC_GAINS).toHaveLength(MUSIC_LEVELS);
    expect(MUSIC_GAINS.every((gain, i) => gain > (MUSIC_GAINS[i - 1] ?? 0) && gain <= 1)).toBe(true);
    expect(musicGain()).toBe(0.35);
  });
});
