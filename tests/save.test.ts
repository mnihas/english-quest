import { describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  SAVE_VERSION,
  createEmptySave,
  loadSave,
  updateRecords,
  writeSave,
} from '../src/systems/save';
import type { StorageLike } from '../src/systems/save';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('loadSave', () => {
  it('brak zapisu daje czysty zapis z wersją', () => {
    const save = loadSave(memoryStorage());

    expect(save.version).toBe(SAVE_VERSION);
    expect(save.records).toEqual({ longestCombo: 0, fastestRunMs: null });
    expect(save.words).toEqual({});
  });

  it('czyta zapisany stan', () => {
    const storage = memoryStorage();
    const save = createEmptySave();
    save.records = { longestCombo: 7, fastestRunMs: 123456 };
    save.words = { jacket: { streak: 3, lastWrong: false } };
    save.tutorialSeen = true;
    writeSave(save, storage);

    expect(loadSave(storage)).toEqual(save);
  });

  it('zepsuty JSON i inna wersja dają czysty zapis', () => {
    const broken = memoryStorage();
    broken.setItem(SAVE_KEY, '{to nie json');
    expect(loadSave(broken)).toEqual(createEmptySave());

    const old = memoryStorage();
    old.setItem(SAVE_KEY, JSON.stringify({ version: 999, records: {} }));
    expect(loadSave(old)).toEqual(createEmptySave());
  });

  it('czyta zapis w wersji 1 i dokłada pole tutorialSeen', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        records: { longestCombo: 6, fastestRunMs: 42000 },
        words: { jacket: { streak: 2, lastWrong: false } },
      }),
    );

    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.records).toEqual({ longestCombo: 6, fastestRunMs: 42000 });
    expect(save.words).toEqual({ jacket: { streak: 2, lastWrong: false } });
    expect(save.tutorialSeen).toBe(false);
  });

  it('pomija uszkodzone wpisy słówek i rekordów', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: SAVE_VERSION,
        records: { longestCombo: -3, fastestRunMs: 'szybko' },
        words: {
          dobre: { streak: 2, lastWrong: false },
          zle: { streak: 'duzo', lastWrong: false },
          brak: null,
        },
      }),
    );

    const save = loadSave(storage);
    expect(save.records).toEqual({ longestCombo: 0, fastestRunMs: null });
    expect(save.words).toEqual({ dobre: { streak: 2, lastWrong: false } });
  });
});

describe('writeSave', () => {
  it('nie rzuca, gdy magazyn jest zablokowany', () => {
    const blocked: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error('brak miejsca');
      },
    };

    expect(() => writeSave(createEmptySave(), blocked)).not.toThrow();
  });
});

describe('updateRecords', () => {
  it('pobija najdłuższe combo i najszybszą wygraną', () => {
    const update = updateRecords(
      { longestCombo: 3, fastestRunMs: 120000 },
      { combo: 5, runMs: 90000 },
    );

    expect(update.newCombo).toBe(true);
    expect(update.newFastest).toBe(true);
    expect(update.records).toEqual({ longestCombo: 5, fastestRunMs: 90000 });
  });

  it('nie psuje rekordu gorszym wynikiem', () => {
    const update = updateRecords(
      { longestCombo: 8, fastestRunMs: 60000 },
      { combo: 4, runMs: 90000 },
    );

    expect(update.newCombo).toBe(false);
    expect(update.newFastest).toBe(false);
    expect(update.records).toEqual({ longestCombo: 8, fastestRunMs: 60000 });
  });

  it('pierwsza wygrana zawsze ustanawia rekord czasu', () => {
    const update = updateRecords({ longestCombo: 0, fastestRunMs: null }, { combo: 2, runMs: 5000 });

    expect(update.newFastest).toBe(true);
    expect(update.records.fastestRunMs).toBe(5000);
  });

  it('przegrana nie ustanawia rekordu czasu', () => {
    const update = updateRecords({ longestCombo: 0, fastestRunMs: null }, { combo: 2 });

    expect(update.newFastest).toBe(false);
    expect(update.records.fastestRunMs).toBeNull();
  });
});
