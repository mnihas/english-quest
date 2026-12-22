import { beforeEach, describe, expect, it } from 'vitest';
import { SFX_KEYS, SFX_SOURCES, isMuted, setMuted, toggleMuted } from '../src/systems/sfx';
import type { SfxName } from '../src/systems/sfx';
import { isSoundEnabled, setSoundEnabled } from '../src/systems/settings';

/** Pliki WAV z public/ — import `?url` wywali się, gdy któregoś brakuje. */
const files = import.meta.glob('../public/assets/sfx/*.wav', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const names = Object.keys(SFX_KEYS) as SfxName[];

describe('efekty dźwiękowe', () => {
  it('jest osiem: cztery odpowiedzi i cztery efekty trafienia', () => {
    expect(names.sort()).toEqual([
      'comic',
      'correct',
      'flight',
      'special',
      'squash',
      'stars',
      'win',
      'wrong',
    ]);
  });

  it('każdy dźwięk ma własny klucz i ścieżkę w assets/sfx', () => {
    expect(new Set(names.map((name) => SFX_KEYS[name])).size).toBe(names.length);

    const problems: string[] = [];
    for (const name of names) {
      const source = SFX_SOURCES[name];
      if (!source.startsWith('assets/sfx/')) problems.push(`${name}: zła ścieżka ${source}`);
      if (!source.endsWith('.wav')) problems.push(`${name}: to nie WAV (${source})`);
    }
    expect(problems).toEqual([]);
  });

  it('każdy plik WAV naprawdę leży w public/assets/sfx', () => {
    const problems: string[] = [];
    for (const name of names) {
      const path = `../public/${SFX_SOURCES[name]}`;
      if (files[path] === undefined) problems.push(`${name}: brak pliku ${path}`);
    }
    expect(problems).toEqual([]);
  });
});

describe('wyciszenie dźwięku', () => {
  beforeEach(() => {
    setMuted(false);
  });

  it('na początku dźwięk jest włączony', () => {
    expect(isMuted()).toBe(false);
  });

  it('toggleMuted przełącza stan i go zwraca', () => {
    expect(toggleMuted()).toBe(true);
    expect(isMuted()).toBe(true);
    expect(toggleMuted()).toBe(false);
    expect(isMuted()).toBe(false);
  });

  it('setMuted ustawia stan na sztywno', () => {
    setMuted(true);
    expect(isMuted()).toBe(true);
    setMuted(true);
    expect(isMuted()).toBe(true);
  });

  it('wyciszenie to to samo ustawienie co „Dźwięk” w okienku ustawień (W-80)', () => {
    setMuted(true);
    expect(isSoundEnabled()).toBe(false);
    setSoundEnabled(true);
    expect(isMuted()).toBe(false);
    toggleMuted();
    expect(isSoundEnabled()).toBe(false);
  });
});
