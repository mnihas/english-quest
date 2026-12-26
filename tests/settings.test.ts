import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SETTINGS_KEY,
  SETTINGS_VERSION,
  areEnemyBubblesEnabled,
  getCardLang,
  getChapter,
  getEnemyCryLang,
  getEnemyLineLang,
  getMusicLevel,
  getSettings,
  getUiLang,
  isMusicEnabled,
  isSoundEnabled,
  loadSettings,
  parseSettings,
  resetSettings,
  saveSettings,
  setCardLang,
  setChapter,
  setEnemyBubblesEnabled,
  setEnemyCryLang,
  setEnemyLineLang,
  setMusicEnabled,
  setSoundEnabled,
  setUiLang,
  stepMusicLevel,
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

  it('domyślnie cała gra jest po polsku i dźwięk jest włączony', () => {
    expect(DEFAULT_SETTINGS.uiLang).toBe('pl');
    expect(getUiLang()).toBe('pl');
    expect(getSettings().uiLang).toBe('pl');
  });

  it('język gry zmienia się osobno i zapisuje (W-93)', () => {
    setUiLang('en');
    expect(getUiLang()).toBe('en');
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, uiLang: 'en' });
    expect(getCardLang()).toBe('pl');
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('pl');

    setUiLang('pl');
    expect(getUiLang()).toBe('pl');
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);

    setUiLang('en');
    resetSettings();
    expect(getUiLang()).toBe('pl');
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

  it('domyślnie nazwy kart i wrogów są po polsku (W-83)', () => {
    expect(DEFAULT_SETTINGS.cardLang).toBe('pl');
    expect(getCardLang()).toBe('pl');
    expect(getSettings().cardLang).toBe('pl');
  });

  it('język kart i wrogów zmienia się osobno i zapisuje (W-83)', () => {
    setCardLang('en');
    expect(getCardLang()).toBe('en');
    expect(getEnemyCryLang()).toBe('pl');
    expect(getEnemyLineLang()).toBe('pl');
    expect(getSettings()).toEqual({ ...DEFAULT_SETTINGS, cardLang: 'en' });

    setCardLang('pl');
    expect(getCardLang()).toBe('pl');
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);

    setCardLang('en');
    resetSettings();
    expect(getCardLang()).toBe('pl');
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

    setUiLang('en', storage);
    setSoundEnabled(false, storage);
    setEnemyBubblesEnabled(true, storage);
    setEnemyCryLang('en', storage);
    setEnemyLineLang('pl', storage);
    setCardLang('en', storage);

    expect(storage.getItem('english-quest/save')).toBeNull();
    const raw = storage.getItem(SETTINGS_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!) as Record<string, unknown>;
    expect(parsed.version).toBe(SETTINGS_VERSION);
    expect(parsed).toMatchObject({
      uiLang: 'en',
      soundEnabled: false,
      showEnemyBubbles: true,
      enemyCryLang: 'en',
      enemyLineLang: 'pl',
      cardLang: 'en',
    });

    // Po „odświeżeniu gry” (czysta pamięć) ustawienia wracają z zapisu.
    resetSettings(null);
    expect(isSoundEnabled()).toBe(true);
    const loaded = loadSettings(storage);
    expect(loaded).toEqual({
      uiLang: 'en',
      soundEnabled: false,
      musicEnabled: true,
      musicLevel: 7,
      showEnemyBubbles: true,
      enemyCryLang: 'en',
      enemyLineLang: 'pl',
      cardLang: 'en',
      chapter: 3,
    });
    expect(getSettings().soundEnabled).toBe(false);
  });

  it('loadSettings i saveSettings działają z magazynem podanym z zewnątrz', () => {
    const storage = makeStorage({
      [SETTINGS_KEY]: JSON.stringify({
        version: SETTINGS_VERSION,
        uiLang: 'en',
        soundEnabled: false,
        showEnemyBubbles: true,
        enemyCryLang: 'en',
        enemyLineLang: 'en',
        cardLang: 'en',
      }),
    });

    const loaded = loadSettings(storage);
    expect(loaded.uiLang).toBe('en');
    expect(loaded.soundEnabled).toBe(false);
    expect(loaded.showEnemyBubbles).toBe(true);
    expect(loaded.enemyCryLang).toBe('en');
    expect(loaded.enemyLineLang).toBe('en');
    expect(loaded.cardLang).toBe('en');

    setSoundEnabled(true, storage);
    const saved = JSON.parse(storage.getItem(SETTINGS_KEY)!) as Record<string, unknown>;
    expect(saved.soundEnabled).toBe(true);
    expect(saved.version).toBe(SETTINGS_VERSION);
  });

  it('stare ustawienia bez cardLang i uiLang dostają polski (W-83, W-93)', () => {
    const parsed = parseSettings(
      JSON.stringify({
        version: 1,
        soundEnabled: false,
        showEnemyBubbles: true,
        enemyCryLang: 'en',
        enemyLineLang: 'en',
      }),
    );
    expect(parsed).toEqual({
      uiLang: 'pl',
      soundEnabled: false,
      musicEnabled: true,
      musicLevel: 7,
      showEnemyBubbles: true,
      enemyCryLang: 'en',
      enemyLineLang: 'en',
      cardLang: 'pl',
      chapter: 3,
    });
  });

  it('muzyka jest domyślnie włączona i zapisuje się osobno od dźwięku (W-153)', () => {
    const storage = makeStorage();
    expect(DEFAULT_SETTINGS.musicEnabled).toBe(true);
    setMusicEnabled(false, storage);
    resetSettings(null);
    expect(loadSettings(storage)).toEqual({ ...DEFAULT_SETTINGS, musicEnabled: false });
    expect(isMusicEnabled()).toBe(false);
    expect(isSoundEnabled()).toBe(true);
    expect(parseSettings('{"version":1,"musicEnabled":"nie"}').musicEnabled).toBe(true);
  });

  it('głośność muzyki od 0 do 10 co jeden, 0 wyłącza muzykę (W-154)', () => {
    const storage = makeStorage();
    expect(getMusicLevel()).toBe(7);
    for (let i = 0; i < 5; i += 1) stepMusicLevel(1, storage);
    expect(getMusicLevel()).toBe(10);
    resetSettings(null);
    loadSettings(storage);
    expect(getMusicLevel()).toBe(10);
    for (let level = 9; level >= 0; level -= 1) {
      stepMusicLevel(-1, storage);
      expect(getMusicLevel()).toBe(level);
    }
    stepMusicLevel(-1, storage);
    expect(getMusicLevel()).toBe(0);
    expect(isMusicEnabled()).toBe(false);
    stepMusicLevel(1, storage);
    expect(getMusicLevel()).toBe(1);
    expect(isMusicEnabled()).toBe(true);
  });

  it('wyłączenie i włączenie muzyki wraca do poprzedniej głośności (W-154)', () => {
    setMusicEnabled(false, null);
    expect(getMusicLevel()).toBe(0);
    setMusicEnabled(true, null);
    expect(getMusicLevel()).toBe(7);
    for (const bad of ['0', '11', '2.5', '"4"', 'null']) {
      expect(parseSettings(`{"version":1,"musicLevel":${bad}}`).musicLevel).toBe(7);
    }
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
        uiLang: 'klingon',
        soundEnabled: false,
        showEnemyBubbles: 'tak',
        enemyCryLang: 'klingon',
        enemyLineLang: 'en',
        cardLang: 'klingon',
      }),
    );
    expect(parsed).toEqual({
      uiLang: 'pl',
      soundEnabled: false,
      musicEnabled: true,
      musicLevel: 7,
      showEnemyBubbles: false,
      enemyCryLang: 'pl',
      enemyLineLang: 'en',
      cardLang: 'pl',
      chapter: 3,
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

describe('rozdział gry (W-116)', () => {
  it('domyślnie 3, zapisuje się, a zła wartość daje 3', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    expect(DEFAULT_SETTINGS.chapter).toBe(3);
    setChapter(5, storage);
    expect(loadSettings(storage).chapter).toBe(5);
    setChapter(12, storage);
    expect(getChapter()).toBe(5);
    for (const bad of ['"5"', '9', '-1', '2.5', 'null']) {
      store.set(SETTINGS_KEY, `{"version":1,"uiLang":"en","chapter":${bad}}`);
      expect(loadSettings(storage)).toMatchObject({ chapter: 3, uiLang: 'en' });
    }
    resetSettings();
  });
});
