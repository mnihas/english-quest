import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { speakThen } from '../src/ui/speakThen';
import mineScene from '../src/scenes/MineScene.ts?raw';

class FakeUtterance {
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly text: string) {}
}

let spoken: FakeUtterance[] = [];
let active = true;

/** Scena tylko z zegarem, na sztucznym czasie Vitest. */
const scene = {
  sys: { isActive: () => active },
  time: {
    delayedCall: (ms: number, callback: () => void) => {
      const timer = setTimeout(callback, ms);
      return { remove: () => clearTimeout(timer) };
    },
  },
} as unknown as Phaser.Scene;

describe('następne słowo czeka na koniec wymowy (W-120)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    spoken = [];
    active = true;
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    vi.stubGlobal('window', {
      speechSynthesis: {
        speaking: false,
        cancel: () => undefined,
        getVoices: () => [],
        speak: (utterance: FakeUtterance) => spoken.push(utterance),
      },
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('woła onDone raz, dopiero po końcu mowy', () => {
    const done = vi.fn();
    speakThen(scene, 'jacket', done);
    spoken[0]!.onstart?.();
    vi.advanceTimersByTime(1500);
    expect(done).not.toHaveBeenCalled();
    spoken[0]!.onend?.();
    vi.advanceTimersByTime(20000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('głos, który ruszył z opóźnieniem, nie jest ucinany', () => {
    const done = vi.fn();
    speakThen(scene, 'jacket', done);
    vi.advanceTimersByTime(1500);
    spoken[0]!.onstart?.();
    vi.advanceTimersByTime(1500);
    expect(done).not.toHaveBeenCalled();
  });

  it('gdy przeglądarka milczy, gra idzie dalej sama', () => {
    const done = vi.fn();
    speakThen(scene, 'jacket', done);
    vi.advanceTimersByTime(3000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('bez mowy woła od razu, a po wyjściu ze sceny wcale', () => {
    const done = vi.fn();
    speakThen(scene, 'jacket', done);
    active = false;
    spoken[0]!.onend?.();
    expect(done).not.toHaveBeenCalled();
    active = true;
    vi.stubGlobal('window', {});
    speakThen(scene, 'jacket', done);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('kopalnia pokazuje nowe słowo dopiero po wymowie dobrej odpowiedzi', () => {
    expect(mineScene).toMatch(/this\.speakAfterHit\([\s\S]*?this\.showRound\(result\.run\.round\)/);
    expect(mineScene).toContain('AFTER_SPEECH_PAUSE_MS, onDone');
  });
});
