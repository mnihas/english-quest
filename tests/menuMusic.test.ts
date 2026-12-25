import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { musicGain } from '../src/systems/music';
import { resetSettings } from '../src/systems/settings';

vi.mock('phaser', () => ({ default: {} }));

/** Przed pierwszym dotknięciem przeglądarka podaje głośność 1, cokolwiek ustawimy. */
class LockedSound {
  readonly volume = 1;
  isPlaying = false;
  isPaused = false;
  readonly set: number[] = [];
  addMarker(): void {}
  play(): void {
    this.isPlaying = true;
  }
  pause(): void {
    this.isPlaying = false;
    this.isPaused = true;
  }
  resume(): void {
    this.isPlaying = true;
    this.isPaused = false;
  }
  setVolume(value: number): void {
    this.set.push(value);
  }
}

describe('głośność muzyki przed pierwszym dotknięciem (W-164)', () => {
  beforeEach(() => {
    resetSettings(null);
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('narasta od ciszy do głośności z ustawień i nigdy jej nie przekracza', async () => {
    const { pauseMenuMusic, updateMenuMusic } = await import('../src/ui/menuMusic');
    const sound = new LockedSound();
    const scene = {
      sound: { mute: false, add: () => sound },
      cache: { audio: { exists: () => true } },
    } as unknown as Phaser.Scene;

    updateMenuMusic(scene);
    vi.advanceTimersByTime(1000);
    expect(sound.set[0]).toBeLessThan(0.1);
    expect(Math.max(...sound.set)).toBeCloseTo(musicGain(), 5);
    expect(sound.set.at(-1)).toBeCloseTo(musicGain(), 5);

    pauseMenuMusic();
    vi.advanceTimersByTime(1000);
    expect(sound.set.at(-1)).toBe(0);
    expect(sound.isPlaying).toBe(false);
  });
});
