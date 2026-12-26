import { createEmptyMineSave, createEmptyMineState, mineForChapter, withMineChapter } from '../src/systems/mine';
import { describe, expect, it } from 'vitest';
import {
  SAVE_KEY,
  SAVE_VERSION,
  createEmptySave,
  loadSave,
  resetProgress,
  updateRecords,
  writeSave,
} from '../src/systems/save';
import type { StorageLike } from '../src/systems/save';
import { DAYS_KEEP, addRightAnswer, trimDays } from '../src/systems/stats';
import { createEmptyWordProgress } from '../src/systems/wordStages';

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

const emptyEntry = createEmptyWordProgress();

describe('loadSave', () => {
  it('brak zapisu daje czysty zapis z wersją', () => {
    const save = loadSave(memoryStorage());

    expect(save.version).toBe(SAVE_VERSION);
    expect(save.records).toEqual({ longestCombo: 0, fastestRunMs: null });
    expect(save.words).toEqual({});
    expect(save.mine).toEqual({ ore: 0, upgrades: { pickaxe: 0, lamp: 0, support: 0 }, chapters: {} });
    expect(save.days).toEqual({});
  });

  it('czyta zapisany stan', () => {
    const storage = memoryStorage();
    const save = createEmptySave();
    save.records = { longestCombo: 7, fastestRunMs: 123456 };
    save.words = {
      jacket: {
        ...emptyEntry,
        streak: 3,
        lastWrong: false,
        stage: 'consolidated',
        stageDate: '2026-12-22',
        games: ['arena', 'mine'],
        wrongDate: '2026-12-20',
      },
    };
    save.tutorialSeen = true;
    save.mineTutorialSeen = true;
    save.mine = {
      ore: 34,
      upgrades: { pickaxe: 1, lamp: 2, support: 1 },
      chapters: { '3': { deepestLevel: 12, stops: [5, 10], bestMedal: 'bronze' } },
    };
    save.days = { '2026-12-22': 7, '2026-12-23': 3 };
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

  it('czyta zapis w wersji 1 i dokłada tutorialSeen oraz stopnie słówek', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        records: { longestCombo: 6, fastestRunMs: 42000 },
        words: {
          jacket: { streak: 2, lastWrong: false },
          newone: { streak: 0, lastWrong: false },
        },
      }),
    );

    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.records).toEqual({ longestCombo: 6, fastestRunMs: 42000 });
    expect(save.words).toEqual({
      jacket: {
        ...emptyEntry,
        streak: 2,
        lastWrong: false,
        stage: 'known',
        stageDate: null,
        games: ['arena'],
        wrongDate: null,
      },
      newone: {
        ...emptyEntry,
        streak: 0,
        lastWrong: false,
        stage: 'new',
        stageDate: null,
        games: [],
        wrongDate: null,
      },
    });
    expect(save.tutorialSeen).toBe(false);
    expect(save.mineTutorialSeen).toBe(false);
    expect(save.mine).toEqual({ ore: 0, upgrades: { pickaxe: 0, lamp: 0, support: 0 }, chapters: {} });
    expect(save.days).toEqual({});
  });

  it('migruje zapis w wersji 4 bez pola dni: postęp zostaje, dni startują puste', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 4,
        records: { longestCombo: 4, fastestRunMs: null },
        words: {
          shoes: {
            streak: 2,
            lastWrong: false,
            stage: 'consolidated',
            stageDate: '2026-12-22',
            games: ['arena', 'mine'],
            wrongDate: null,
          },
        },
        tutorialSeen: true,
        mineTutorialSeen: true,
        mine: { deepestLevel: 15, stops: [5, 10, 15], ore: 42, bestMedal: 'bronze' },
      }),
    );

    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.words.shoes?.stage).toBe('consolidated');
    expect(save.mineTutorialSeen).toBe(true);
    expect(save.days).toEqual({});
  });

  it('pomija uszkodzone wpisy dni i przycina historię do ostatnich 60 dni', () => {
    const days: Record<string, unknown> = {
      '2026-12-23': 4,
      zla: 2,
      '2026-02-30': 1,
      '2026-12-22': -1,
      '2026-12-21': 3.5,
      '2026-12-20': 'duzo',
    };
    for (let index = 0; index < 70; index += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + index));
      days[date.toISOString().slice(0, 10)] = 1;
    }
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, days }));

    const save = loadSave(storage);
    expect(save.days['2026-12-23']).toBe(4);
    expect(save.days['2026-12-22']).toBeUndefined();
    expect(save.days['2026-12-20']).toBeUndefined();
    expect(save.days.zla).toBeUndefined();
    expect(Object.keys(save.days)).toHaveLength(DAYS_KEEP);
    expect(save.days['2026-03-11']).toBe(1);
  });

  it('dodaje dobrą odpowiedź do dnia i zostawia najnowsze 60 dni', () => {
    const days = {
      '2026-12-22': 2,
      '2026-12-23': 4,
    };
    expect(addRightAnswer(days, '2026-12-23')).toEqual({
      '2026-12-22': 2,
      '2026-12-23': 5,
    });
    expect(addRightAnswer(days, '2026-12-24')).toEqual({
      '2026-12-22': 2,
      '2026-12-23': 4,
      '2026-12-24': 1,
    });
    expect(days).toEqual({ '2026-12-22': 2, '2026-12-23': 4 });

    const many: Record<string, number> = {};
    for (let index = 0; index < 65; index += 1) {
      const date = new Date(Date.UTC(2026, 0, 1 + index));
      many[date.toISOString().slice(0, 10)] = 1;
    }
    const trimmed = addRightAnswer(many, '2026-04-01');
    expect(Object.keys(trimmed)).toHaveLength(DAYS_KEEP);
    expect(trimmed['2026-01-06']).toBeUndefined();
    expect(trimmed['2026-04-01']).toBe(1);
    expect(Object.keys(trimDays(many, 2))).toEqual(['2026-03-05', '2026-03-06']);
  });

  it('migruje zapis w wersji 2: słowa z serią dostają stopnie, kopalnia startuje pusta', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 2,
        records: { longestCombo: 3, fastestRunMs: null },
        words: { shoes: { streak: 1, lastWrong: false } },
        tutorialSeen: true,
      }),
    );

    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.tutorialSeen).toBe(true);
    expect(save.words.shoes).toEqual({
      ...emptyEntry,
      streak: 1,
      lastWrong: false,
      stage: 'known',
      games: ['arena'],
    });
    expect(save.mine).toEqual({ ore: 0, upgrades: { pickaxe: 0, lamp: 0, support: 0 }, chapters: {} });
  });

  it('czyta zapis w wersji 3 bez pola samouczka kopalni: postęp zostaje, flaga daje false', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 3,
        records: { longestCombo: 5, fastestRunMs: 30000 },
        words: {
          shoes: {
            streak: 2,
            lastWrong: false,
            stage: 'consolidated',
            stageDate: '2026-12-22',
            games: ['arena', 'mine'],
            wrongDate: null,
          },
        },
        tutorialSeen: true,
        mine: { deepestLevel: 15, stops: [5, 10, 15], ore: 42, bestMedal: 'bronze' },
      }),
    );

    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.records).toEqual({ longestCombo: 5, fastestRunMs: 30000 });
    expect(save.tutorialSeen).toBe(true);
    expect(save.mineTutorialSeen).toBe(false);
    expect(save.words.shoes?.stage).toBe('consolidated');
    expect(save.mine).toEqual({
      ore: 42,
      upgrades: { pickaxe: 0, lamp: 0, support: 0 },
      chapters: { '3': { deepestLevel: 15, stops: [5, 10, 15], bestMedal: 'bronze' } },
    });
  });

  it('pomija uszkodzone wpisy słówek i rekordów', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: SAVE_VERSION,
        records: { longestCombo: -3, fastestRunMs: 'szybko' },
        words: {
          dobre: {
            streak: 2,
            lastWrong: false,
            stage: 'consolidated',
            stageDate: '2026-12-22',
            games: ['arena'],
            wrongDate: null,
          },
          zle: { streak: 'duzo', lastWrong: false },
          brak: null,
        },
      }),
    );

    const save = loadSave(storage);
    expect(save.records).toEqual({ longestCombo: 0, fastestRunMs: null });
    expect(save.words).toEqual({
      dobre: {
        streak: 2,
        lastWrong: false,
        stage: 'consolidated',
        stageDate: '2026-12-22',
        games: ['arena'],
        wrongDate: null,
      },
    });
  });

  it('naprawia uszkodzone dane kopalni i stopni', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: SAVE_VERSION,
        words: {
          dobre: {
            streak: 1,
            lastWrong: false,
            stage: 'zly-stopien',
            stageDate: 'wczoraj',
            games: ['arena', 'kosmos'],
            wrongDate: 5,
          },
        },
        mine: {
          ore: 3.5,
          chapters: {
            '3': { deepestLevel: -2, stops: [10, 'x', 5, 10], bestMedal: 'diament' },
            '4': 'zepsute',
            '9': { deepestLevel: 5, stops: [5], bestMedal: 'none' },
          },
        },
      }),
    );

    const save = loadSave(storage);
    expect(save.words.dobre).toEqual({
      ...emptyEntry,
      streak: 1,
      lastWrong: false,
      stage: 'known',
      stageDate: null,
      games: ['arena'],
      wrongDate: null,
    });
    expect(save.mine).toEqual({
      ore: 0,
      upgrades: { pickaxe: 0, lamp: 0, support: 0 },
      chapters: { '3': { deepestLevel: 0, stops: [5, 10], bestMedal: 'none' } },
    });
  });

  it('czyta zapis w wersji 5 z ulepszeniami kopalni (W-111)', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 5,
        words: {
          shoes: {
            streak: 2,
            lastWrong: false,
            stage: 'consolidated',
            stageDate: '2026-12-22',
            games: ['arena', 'mine'],
            wrongDate: null,
          },
        },
        mine: {
          deepestLevel: 15,
          stops: [5, 10, 15],
          ore: 42,
          bestMedal: 'bronze',
          upgrades: { pickaxe: 2, lamp: 1, support: 1 },
        },
      }),
    );

    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.words.shoes?.stage).toBe('consolidated');
    expect(save.mine).toEqual({
      ore: 42,
      upgrades: { pickaxe: 2, lamp: 1, support: 1 },
      chapters: { '3': { deepestLevel: 15, stops: [5, 10, 15], bestMedal: 'bronze' } },
    });
  });

  it('naprawia uszkodzone ulepszenia: złe liczby dają 0, za duże najwyższy poziom', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: SAVE_VERSION,
        mine: {
          ore: 100,
          upgrades: { pickaxe: 'duzo', lamp: 99, support: -1 },
        },
      }),
    );

    const save = loadSave(storage);
    expect(save.mine.ore).toBe(100);
    expect(save.mine.upgrades).toEqual({ pickaxe: 0, lamp: 5, support: 0 });
  });
});

describe('postęp kopalni w rozdziałach (W-118)', () => {
  it('zapis w wersji 6: rekord, przystanki i medal przechodzą do rozdziału 3, reszta zostaje', () => {
    const storage = memoryStorage();
    const upgrades = { pickaxe: 1, lamp: 0, support: 2 };
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 6,
        records: { longestCombo: 9, fastestRunMs: null },
        words: { jacket: { ...emptyEntry, streak: 1, stage: 'known' } },
        tutorialSeen: true,
        mineTutorialSeen: true,
        mine: { deepestLevel: 21, stops: [5, 10, 15, 20], ore: 77, bestMedal: 'silver', upgrades },
        days: { '2026-12-23': 3 },
      }),
    );
    const save = loadSave(storage);
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.records.longestCombo).toBe(9);
    expect(save.words.jacket?.stage).toBe('known');
    expect(save.days).toEqual({ '2026-12-23': 3 });
    expect(save.mine).toEqual({
      ore: 77,
      upgrades,
      chapters: { '3': { deepestLevel: 21, stops: [5, 10, 15, 20], bestMedal: 'silver' } },
    });
  });

  it('dwa rozdziały nie mieszają się, a ruda i warsztat są wspólne', () => {
    let mine = createEmptyMineSave();
    mine = withMineChapter(mine, 3, {
      ...mineForChapter(mine, 3), deepestLevel: 12, stops: [5, 10], bestMedal: 'bronze', ore: 50,
    });
    expect(mineForChapter(mine, 4)).toEqual({ ...createEmptyMineState(), ore: 50 });
    mine = withMineChapter(mine, 4, {
      ...mineForChapter(mine, 4), deepestLevel: 2, ore: 30,
      upgrades: { pickaxe: 1, lamp: 0, support: 0 },
    });
    expect(mineForChapter(mine, 3)).toEqual({
      deepestLevel: 12, stops: [5, 10], bestMedal: 'bronze', ore: 30,
      upgrades: { pickaxe: 1, lamp: 0, support: 0 },
    });

    const storage = memoryStorage();
    writeSave({ ...createEmptySave(), mine }, storage);
    expect(loadSave(storage).mine).toEqual(mine);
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

describe('„Zacznij od nowa” (W-112)', () => {
  it('kasuje cały postęp, ale nie rusza ustawień', () => {
    const storage = memoryStorage();
    const played = createEmptySave();
    played.records = { longestCombo: 9, fastestRunMs: 12_000 };
    played.words = { apple: { ...emptyEntry } };
    played.tutorialSeen = true;
    played.mineTutorialSeen = true;
    played.coins = 50;
    played.keyBonuses = ['3:mine'];
    played.days = { '2026-12-20': 4 };
    writeSave(played, storage);
    const settings = '{"version":1,"uiLang":"en"}';
    storage.setItem('english-quest/settings', settings);

    const fresh = resetProgress(storage);

    expect(fresh).toEqual(createEmptySave());
    expect(loadSave(storage)).toEqual(createEmptySave());
    expect(storage.data.get('english-quest/settings')).toBe(settings);
  });

  it('bez magazynu nie wywala gry', () => {
    expect(resetProgress(null)).toEqual(createEmptySave());
  });
});
