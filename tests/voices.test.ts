import { describe, expect, it } from 'vitest';
import rawEnemies from '../src/data/enemies.json';
import rawManifest from '../public/assets/voices/voices.json';
import { parseEnemies } from '../src/systems/enemies';
import { createRng } from '../src/systems/rng';
import type { EnemiesData } from '../src/systems/types';
import type { EnemyVoiceLine } from '../src/systems/voices';
import {
  buildEnemyTauntLines,
  buildEnemyVoiceLines,
  createEnemyVoiceMemory,
  emptyVoiceManifest,
  loadVoiceManifest,
  parseVoiceManifest,
  pickEnemyTauntLine,
  pickVoiceLine,
  voiceFileFor,
} from '../src/systems/voices';

const enemies = parseEnemies(rawEnemies as unknown as EnemiesData);
const manifest = parseVoiceManifest(rawManifest as unknown);

/** Wszystkie MP3 z katalogu nagrań — import `?url` wywali się, gdy pliku brak. */
const audioFiles = import.meta.glob('../public/assets/voices/**/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Manifest z jednym okrzykiem i jedną kwestią po polsku. */
function sampleManifest(): unknown {
  return {
    version: 1,
    lines: {
      'slime/cry-1': {
        enemy: 'slime',
        file: 'slime/cry-1.mp3',
        lang: 'en',
        text: '[excited] Squish!',
      },
      'slime/hit-1': {
        enemy: 'slime',
        file: 'slime/hit-1.mp3',
        lang: 'pl',
        text: '[sad] Auć!',
      },
    },
  };
}

describe('manifest voices.json', () => {
  it('ma wpis i plik dla każdej kwestii każdego wroga', () => {
    const problems: string[] = [];
    for (const enemy of enemies) {
      for (const line of buildEnemyVoiceLines(enemy)) {
        const file = voiceFileFor(manifest, line);
        if (file === null) {
          problems.push(`${line.key}: brak wpisu w manifeście`);
          continue;
        }
        if (audioFiles[`../public/assets/voices/${file}`] === undefined) {
          problems.push(`${line.key}: brak pliku ${file}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('wpisy manifestu znają tylko istniejących wrogów i właściwy język', () => {
    const ids = new Set(enemies.map((enemy) => enemy.id));
    const problems: string[] = [];
    for (const [key, entry] of manifest.entries) {
      if (!ids.has(entry.enemy)) problems.push(`${key}: nieznany wróg "${entry.enemy}"`);
      if (!key.startsWith(`${entry.enemy}/`)) problems.push(`${key}: klucz nie pasuje do wroga`);
      if (entry.lang !== 'en' && entry.lang !== 'pl') problems.push(`${key}: zły język`);
      if (!/\.mp3$/.test(entry.file)) problems.push(`${key}: plik nie jest MP3`);
    }
    expect(problems).toEqual([]);
  });
});

describe('parseVoiceManifest', () => {
  it('czyta wpisy nagrań', () => {
    const parsed = parseVoiceManifest(sampleManifest());
    expect(parsed.entries.size).toBe(2);
    expect(parsed.entries.get('slime/cry-1')).toEqual({
      enemy: 'slime',
      file: 'slime/cry-1.mp3',
      lang: 'en',
    });
  });

  it('odrzuca manifest bez listy nagrań', () => {
    expect(() => parseVoiceManifest(null)).toThrow(/nie obiekt/);
    expect(() => parseVoiceManifest({ version: 1 })).toThrow(/lines/);
  });

  it('odrzuca wpis bez pliku albo z nieznanym językiem', () => {
    expect(() =>
      parseVoiceManifest({ lines: { 'x/cry-1': { enemy: 'x', lang: 'en' } } }),
    ).toThrow(/file/);
    expect(() =>
      parseVoiceManifest({
        lines: { 'x/cry-1': { enemy: 'x', file: 'x/cry-1.mp3', lang: 'de' } },
      }),
    ).toThrow(/język/);
  });

  it('emptyVoiceManifest nie ma żadnych wpisów', () => {
    expect(emptyVoiceManifest().entries.size).toBe(0);
  });
});

describe('loadVoiceManifest', () => {
  it('zwraca pusty manifest, gdy odpowiedź jest błędem', async () => {
    const fetcher = (() =>
      Promise.resolve({ ok: false, json: () => Promise.resolve({}) })) as unknown as typeof fetch;
    expect((await loadVoiceManifest('voices.json', fetcher)).entries.size).toBe(0);
  });

  it('zwraca pusty manifest, gdy sieć zawiedzie', async () => {
    const fetcher = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
    expect((await loadVoiceManifest('voices.json', fetcher)).entries.size).toBe(0);
  });

  it('czyta poprawny manifest z odpowiedzi', async () => {
    const fetcher = (() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(sampleManifest()),
      })) as unknown as typeof fetch;
    const parsed = await loadVoiceManifest('voices.json', fetcher);
    expect(parsed.entries.get('slime/hit-1')?.file).toBe('slime/hit-1.mp3');
  });
});

describe('buildEnemyVoiceLines', () => {
  const slime = enemies.find((enemy) => enemy.id === 'slime')!;

  it('łączy okrzyki EN i kwestie PL, bez tagów emocji', () => {
    const lines = buildEnemyVoiceLines(slime);
    expect(lines).toHaveLength(slime.cries.length + slime.hitLinesPl.length);

    const cry = lines[0]!;
    expect(cry.key).toBe('slime/cry-1');
    expect(cry.kind).toBe('cry');
    expect(cry.lang).toBe('en');
    expect(cry.text).toBe('Squish!');
    expect(cry.translation).toBe('Plask!');

    const hit = lines.find((line) => line.key === 'slime/hit-1')!;
    expect(hit.kind).toBe('hit');
    expect(hit.lang).toBe('pl');
    expect(hit.text).toBe('Pękłem ze zdziwienia! Auć, mój kształt!');
    expect(hit.translation).toBeNull();
  });

  it('każda kwestia ma unikalny klucz', () => {
    for (const enemy of enemies) {
      const keys = buildEnemyVoiceLines(enemy).map((line) => line.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe('buildEnemyTauntLines', () => {
  it('każdy wróg ma 8 przechwałek z kluczami taunt-1…taunt-8, bez tagów', () => {
    for (const enemy of enemies) {
      const lines = buildEnemyTauntLines(enemy);
      expect(lines).toHaveLength(8);
      expect(lines.map((line) => line.key)).toEqual(
        Array.from({ length: 8 }, (_, index) => `${enemy.id}/taunt-${String(index + 1)}`),
      );
      for (const line of lines) {
        expect(line.kind).toBe('taunt');
        expect(line.lang).toBe('pl');
        expect(line.translation).toBeNull();
        expect(line.text.startsWith('[')).toBe(false);
        expect(line.text.length).toBeGreaterThan(0);
      }
    }
  });

  it('losowanie przechwałki nie powtarza poprzedniej i jest powtarzalne z ziarnem', () => {
    const slime = enemies.find((enemy) => enemy.id === 'slime')!;
    const lines = buildEnemyTauntLines(slime);
    for (let seed = 1; seed <= 50; seed += 1) {
      const picked = pickVoiceLine(createRng(seed), lines, 'slime/taunt-3');
      expect(picked.key).not.toBe('slime/taunt-3');
      expect(picked.kind).toBe('taunt');
    }
    expect(pickVoiceLine(createRng(42), lines)).toEqual(pickVoiceLine(createRng(42), lines));
  });
});

describe('voiceFileFor', () => {
  const slime = enemies.find((enemy) => enemy.id === 'slime')!;
  const lines = buildEnemyVoiceLines(slime);

  it('zwraca plik z manifestu', () => {
    const cry = lines[0]!;
    expect(voiceFileFor(manifest, cry)).toBe('slime/cry-1.mp3');
  });

  it('bez wpisu w manifeście zwraca null (fallback do mowy)', () => {
    expect(voiceFileFor(emptyVoiceManifest(), lines[0]!)).toBeNull();
  });

  it('nie podstawia pliku w innym języku niż kwestia', () => {
    const cry = lines[0]!;
    const wrongLang = parseVoiceManifest({
      lines: { 'slime/cry-1': { enemy: 'slime', file: 'slime/cry-1.mp3', lang: 'pl' } },
    });
    expect(voiceFileFor(wrongLang, cry)).toBeNull();
  });
});

describe('pamięć kwestii wroga (W-77)', () => {
  it('ta sama przechwałka nie pada dwa razy z rzędu, także od pudła do tury wroga', () => {
    for (const enemy of enemies) {
      const taunts = buildEnemyTauntLines(enemy);
      for (let seed = 1; seed <= 50; seed += 1) {
        const memory = createEnemyVoiceMemory();
        const rng = createRng(seed);
        // Najpierw pudło przy karcie, potem tura wroga — wspólna pamięć.
        const afterWrong = pickEnemyTauntLine(memory, rng, enemy);
        const inEnemyTurn = pickEnemyTauntLine(memory, rng, enemy);
        expect(taunts.map((taunt) => taunt.key)).toContain(afterWrong.key);
        expect(taunts.map((taunt) => taunt.key)).toContain(inEnemyTurn.key);
        expect(afterWrong.kind).toBe('taunt');
        expect(inEnemyTurn.key).not.toBe(afterWrong.key);
        expect(memory.lastKey).toBe(inEnemyTurn.key);
      }
    }
  });
});

describe('pickVoiceLine', () => {
  const lines: EnemyVoiceLine[] = [
    { key: 'a', kind: 'cry', lang: 'en', text: 'One!', translation: 'Raz!' },
    { key: 'b', kind: 'cry', lang: 'en', text: 'Two!', translation: 'Dwa!' },
    { key: 'c', kind: 'hit', lang: 'pl', text: 'Trzy!', translation: null },
  ];

  it('losuje kwestię z listy', () => {
    expect(lines).toContain(pickVoiceLine(createRng(7), lines));
  });

  it('nie powtarza kwestii dwa razy z rzędu', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      expect(pickVoiceLine(createRng(seed), lines, 'b').key).not.toBe('b');
    }
  });

  it('przy jednej kwestii zwraca ją, choćby była powtórką', () => {
    expect(pickVoiceLine(createRng(1), [lines[0]!], 'a').key).toBe('a');
  });

  it('przy tym samym ziarnie daje tę samą kwestię', () => {
    expect(pickVoiceLine(createRng(42), lines)).toBe(pickVoiceLine(createRng(42), lines));
  });

  it('bez kwestii rzuca czytelny błąd', () => {
    expect(() => pickVoiceLine(createRng(1), [])).toThrow(RangeError);
  });
});
