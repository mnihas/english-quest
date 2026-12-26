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

/** Te same pliki jako data URL (base64), żeby sprawdzić nagłówek WAV i długość dźwięku. */
const inlineFiles = import.meta.glob('../public/assets/sfx/*.wav', {
  eager: true,
  query: '?inline',
  import: 'default',
}) as Record<string, string>;

const names = Object.keys(SFX_KEYS) as SfxName[];

describe('efekty dźwiękowe', () => {
  it('jest czternaście razem z młotem, miechem, hartowaniem, pluskiem i tańcem', () => {
    expect(names.sort()).toEqual([
      'bellows',
      'comic',
      'correct',
      'dance',
      'flight',
      'hit',
      'hitDull',
      'quench',
      'special',
      'splash',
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

  it('hit trwa 180–260 ms, a hitDull 120–180 ms (W-107)', () => {
    const durations = {
      hit: wavDurationMs('hit'),
      hitDull: wavDurationMs('hitDull'),
    };
    expect(durations.hit).toBeGreaterThanOrEqual(180);
    expect(durations.hit).toBeLessThanOrEqual(260);
    expect(durations.hitDull).toBeGreaterThanOrEqual(120);
    expect(durations.hitDull).toBeLessThanOrEqual(180);
  });

  it('bellows trwa 400–600 ms, a quench 500–800 ms (W-132)', () => {
    expect(wavDurationMs('bellows')).toBeGreaterThanOrEqual(400);
    expect(wavDurationMs('bellows')).toBeLessThanOrEqual(600);
    expect(wavDurationMs('quench')).toBeGreaterThanOrEqual(500);
    expect(wavDurationMs('quench')).toBeLessThanOrEqual(800);
  });

  it('splash trwa 200–400 ms (W-143)', () => {
    expect(wavDurationMs('splash')).toBeGreaterThanOrEqual(200);
    expect(wavDurationMs('splash')).toBeLessThanOrEqual(400);
  });
});

/** Długość pliku WAV (ms) z nagłówka: rozmiar danych podzielony przez próbki na sekundę. */
function wavDurationMs(name: SfxName): number {
  const dataUrl = inlineFiles[`../public/${SFX_SOURCES[name]}`] ?? '';
  const comma = dataUrl.indexOf(',');
  if (comma < 0) throw new Error(`brak danych WAV dla ${name}`);
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  const view = new DataView(bytes.buffer);
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bitsPerSample = view.getUint16(34, true);
  const dataSize = view.getUint32(40, true);
  const bytesPerFrame = channels * (bitsPerSample / 8);
  return (dataSize / bytesPerFrame / sampleRate) * 1000;
}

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
