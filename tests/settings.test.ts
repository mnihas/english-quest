import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  SETTINGS_VERSION,
  areEnemyBubblesEnabled,
  getEnemyCryLang,
  getEnemyLineLang,
  getSettings,
  isSoundEnabled,
  loadSettings,
  parseSettings,
  resetSettings,
  saveSettings,
  setEnemyBubblesEnabled,
  setEnemyCryLang,
  setEnemyLineLang,
  setSoundEnabled,
  type SettingsStorage,
} from '../src/systems/settings';

/** Pamięć w miejsce localStorage do testów. */
function makeStorage(initial: Record<string, string> = {}): SettingsStorage & { data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('ustawienia gry', () => {
  beforeEach(() => {
    resetSettings();
  });

  it('domyślnie dymki wrogów są ukryte, dźwięk włączony', () => {
    expect(DEFAULT_SETTINGS.showEnemyBubbles).toBe(false);
    expect(areEnemyBubblesEnabled()).toBe(false);
    expect(getSettings().showEnemyBubbles).toBe(false);
    expect(DEFAULT_SETTINGS.soundEnabled).toBe(true);
    expect(isSoundEnabled()).toBe(true);
  });

  it('włączenie i wyłączenie dymków zmienia tylko to jedno ustawienie', () => {
    setEnemyBubblesEnabled(true);
    expect(areEnemyBubblesEnabled()).toBe(true);
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, showEnemyBubbles: true });

    setEnemyBubblesEnabled(false);
    expect(areEnemyBubblesEnabled()).toBe(false);
  });

  it('reset przywraca wartości domyślne', () => {
    setEnemyBubblesEnabled(true);
    setSoundEnabled(false);
    resetSettings();
    expect(areEnemyBubblesEnabled()).toBe(false);
    expect(isSoundEnabled()).toBe(true);
  });

  it('domyślnie okrzyki i kwestie wrogów są po polsku (W-79)', () => {
    expect(DEFAULT_SETTINGS.enemyCryLang).toBe('pl');
    expect(DEFAULT_SETTINGS.enemyLineLang).toBe('pl');
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('pl');
    expect(getSettings().enemyCryLang).toBe('pl');
    expect(getSettings().enemyLineLang).toBe('pl');
  });

  it('język okrzyków i kwestii zmienia się osobno (W-79)', () => {
    setEnemyCryLang('en');
    expect(getEnemyCryLang()).toBe('en');
    expect(getEnemyLineLang()).toBe('pl');
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, enemyCryLang: 'en' });

    setEnemyLineLang('en');
    expect(getEnemyCryLang()).toBe('en');
    expect(getEnemyLineLang()).toBe('en');

    setEnemyCryLang('pl');
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('en');

    resetSettings();
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('pl');
  });

  it('getSettings nie pozwala zmienić ustawień z zewnątrz', () => {
    expect(Object.isFrozen(getSettings())).toBe(true);
  });
});

describe('zapis ustawień w localStorage (W-80)', () => {
  beforeEach(() => {
    resetSettings(null);
  });

  it('zapisuje pod osobnym kluczem z polem version i odczytuje z powrotem', () => {
    const storage = makeStorage();

    setSoundEnabled(false, storage);
    setEnemyBubblesEnabled(true, storage);
    setEnemyCryLang('en', storage);
    setEnemyLineLang('pl', storage);

    expect(storage.getItem('english-quest/save')).toBeNull();
    const raw = storage.getItem(SETTINGS_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!) as Record<string, unknown>;
    expect(parsed.version).toBe(SETTINGS_VERSION);
    expect(parsed).toMatchObject({
      soundEnabled: false,
      showEnemyBubbles: true,
      enemyCryLang: 'en',
      enemyLineLang: 'pl',
    });

    // Po „odświeżeniu gry” (czysta pamięć) ustawienia wracają z zapisu.
    resetSettings(null);
    expect(isSoundEnabled()).toBe(true);
    const loaded = loadSettings(storage);
    expect(loaded).toEqual({
      soundEnabled: false,
      showEnemyBubbles: true,
      enemyCryLang: 'en',
      enemyLineLang: 'pl',
    });
    expect(getSettings().soundEnabled).toBe(false);
  });

  it('loadSettings i saveSettings działają z magazynem podanym z zewnątrz', () => {
    const storage = makeStorage({
      [SETTINGS_KEY]: JSON.stringify({
        version: SETTINGS_VERSION,
        soundEnabled: false,
        showEnemyBubbles: true,
        enemyCryLang: 'en',
        enemyLineLang: 'en',
      }),
    });

    const loaded = loadSettings(storage);
    expect(loaded.soundEnabled).toBe(false);
    expect(loaded.showEnemyBubbles).toBe(true);
    expect(loaded.enemyCryLang).toBe('en');
    expect(loaded.enemyLineLang).toBe('en');

    setSoundEnabled(true, storage);
    const saved = JSON.parse(storage.getItem(SETTINGS_KEY)!) as Record<string, unknown>;
    expect(saved.soundEnabled).toBe(true);
    expect(saved.version).toBe(SETTINGS_VERSION);
  });

  it('uszkodzony JSON daje wartości domyślne', () => {
    expect(parseSettings('{to nie jest json')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('42')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('null')).toEqual(DEFAULT_SETTINGS);

    const storage = makeStorage({ [SETTINGS_KEY]: '{zepsuty' });
    const loaded = loadSettings(storage);
    expect(loaded).toEqual(DEFAULT_SETTINGS);
  });

  it('nieznana wartość cofa tylko tę pozycję do domyślnej', () => {
    const parsed = parseSettings(
      JSON.stringify({
        version: 1,
        soundEnabled: false,
        showEnemyBubbles: 'tak',
        enemyCryLang: 'klingon',
        enemyLineLang: 'en',
      }),
    );
    expect(parsed).toEqual({
      soundEnabled: false,
      showEnemyBubbles: false,
      enemyCryLang: 'pl',
      enemyLineLang: 'en',
    });
  });

  it('brak localStorage (albo zablokowany) nie wywala gry i daje domyślne', () => {
    expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
    saveSettings(null);
    expect(isSoundEnabled()).toBe(true);

    const throwing: SettingsStorage = {
      getItem: () => {
        throw new Error('zablokowane');
      },
      setItem: () => {
        throw new Error('zablokowane');
      },
    };
    expect(loadSettings(throwing)).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(throwing)).not.toThrow();
    expect(() => setSoundEnabled(false, throwing)).not.toThrow();
  });
});
