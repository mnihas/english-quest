/**
 * Ustawienia gry, które gracz może zmienić w okienku „Ustawienia” (W-80).
 *
 * Trzymane w `localStorage` pod osobnym kluczem `english-quest/settings`,
 * a nie w `SaveData` (wyjątek od W-42, patrz DECYZJE.md): zmiana wersji zapisu
 * postępu nie kasuje wtedy ustawień i odwrotnie. Gdy `localStorage` nie działa
 * (prywatna karta, zablokowany zapis), gra działa dalej na wartościach
 * domyślnych; uszkodzony zapis albo nieznana wartość pojedynczej pozycji
 * przywraca tylko tę pozycję do wartości domyślnej.
 */

/** Język kwestii wroga: polski albo angielski. */
export type EnemyLang = 'en' | 'pl';

/** Język nazw kart, frakcji, efektów i nazw wrogów (W-83). */
export type CardLang = 'en' | 'pl';

export interface GameSettings {
  /** Czy dźwięk jest włączony (to samo co przycisk wyciszenia w walce). */
  soundEnabled: boolean;
  /**
   * Czy pokazywać dymki z okrzykami wrogów nad ich głowami.
   *
   * Domyślnie wyłączone: nagranie i tak mówi kwestię, a dymek nachodzi na
   * planszę i dubluje to, co słychać. Gracz może je włączyć w konfiguracji.
   */
  showEnemyBubbles: boolean;
  /**
   * Język okrzyków wrogów (`cries` / `criesPl`), W-79.
   *
   * Domyślnie polski: żart po polsku dziecko zrozumie, a angielskiego
   * i tak uczy się na kartach. Zmiana tutaj zmienia język w całej grze.
   */
  enemyCryLang: EnemyLang;
  /**
   * Język kwestii wrogów po trafieniu i przechwałek (W-76, W-77), W-79.
   *
   * Domyślnie polski — tak jak okrzyki. Wybór jest osobny, żeby dało się
   * np. zostawić śmieszne przechwałki po polsku, a okrzyki po angielsku.
   */
  enemyLineLang: EnemyLang;
  /**
   * Język nazw kart, frakcji, podpowiedzi i efektów oraz nazw wrogów (W-83).
   *
   * Domyślnie polski. Przy `'en'` po angielsku są tylko teksty kart i nazwy
   * wrogów; pytania w walce, menu i reszta napisów zostają po polsku.
   */
  cardLang: CardLang;
}

/** Wersja formatu zapisu ustawień. */
export const SETTINGS_VERSION = 1;

/** Klucz w localStorage — osobny od zapisu postępu (`english-quest/save`). */
export const SETTINGS_KEY = 'english-quest/settings';

export const DEFAULT_SETTINGS: Readonly<GameSettings> = {
  soundEnabled: true,
  showEnemyBubbles: false,
  enemyCryLang: 'pl',
  enemyLineLang: 'pl',
  cardLang: 'pl',
};

/** Minimum, które musi umieć magazyn (localStorage albo atrapa w testach). */
export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const settings: GameSettings = { ...DEFAULT_SETTINGS };

/** Domyślny magazyn przeglądarki; null, gdy go nie ma albo jest zablokowany. */
function defaultStorage(): SettingsStorage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function isEnemyLang(value: unknown): value is EnemyLang {
  return value === 'pl' || value === 'en';
}

function isCardLang(value: unknown): value is CardLang {
  return value === 'pl' || value === 'en';
}

/**
 * Zamienia zapisany JSON na poprawne ustawienia.
 *
 * Brak zapisu, zły JSON albo coś, co nie jest obiektem, daje wartości domyślne.
 * Pojedyncze uszkodzone albo nieznane pole (np. `"enemyCryLang": "klingon"`)
 * cofa tylko tę jedną pozycję do wartości domyślnej, resztę zostawia.
 */
export function parseSettings(raw: string | null): GameSettings {
  if (raw === null) return { ...DEFAULT_SETTINGS };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ...DEFAULT_SETTINGS };
  }

  const value = parsed as Partial<Record<keyof GameSettings, unknown>>;
  return {
    soundEnabled:
      typeof value.soundEnabled === 'boolean'
        ? value.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    showEnemyBubbles:
      typeof value.showEnemyBubbles === 'boolean'
        ? value.showEnemyBubbles
        : DEFAULT_SETTINGS.showEnemyBubbles,
    enemyCryLang: isEnemyLang(value.enemyCryLang)
      ? value.enemyCryLang
      : DEFAULT_SETTINGS.enemyCryLang,
    enemyLineLang: isEnemyLang(value.enemyLineLang)
      ? value.enemyLineLang
      : DEFAULT_SETTINGS.enemyLineLang,
    cardLang: isCardLang(value.cardLang)
      ? value.cardLang
      : DEFAULT_SETTINGS.cardLang,
  };
}

/** Bieżące ustawienia (tylko do czytania — kopia zamrożona, więc nie da się jej zmienić). */
export function getSettings(): Readonly<GameSettings> {
  return Object.freeze({ ...settings });
}

/**
 * Wczytuje ustawienia z magazynu i ustawia je jako bieżące.
 * Brak magazynu albo uszkodzony zapis dają wartości domyślne.
 */
export function loadSettings(storage: SettingsStorage | null = defaultStorage()): Readonly<GameSettings> {
  let raw: string | null = null;
  if (storage !== null) {
    try {
      raw = storage.getItem(SETTINGS_KEY);
    } catch {
      raw = null;
    }
  }
  Object.assign(settings, parseSettings(raw));
  return getSettings();
}

/** Zapisuje bieżące ustawienia. Błąd magazynu (np. pełna pamięć) nie psuje gry. */
export function saveSettings(storage: SettingsStorage | null = defaultStorage()): void {
  if (storage === null) return;
  try {
    storage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ version: SETTINGS_VERSION, ...settings }),
    );
  } catch {
    // Brak miejsca albo zablokowany zapis — ustawienia zostają w pamięci.
  }
}

/** Czy dźwięk jest włączony. */
export function isSoundEnabled(): boolean {
  return settings.soundEnabled;
}

/** Włącza albo wyłącza dźwięk (od razu zapisuje). */
export function setSoundEnabled(value: boolean, storage: SettingsStorage | null = defaultStorage()): void {
  settings.soundEnabled = value;
  saveSettings(storage);
}

/** Czy rysować dymki z okrzykami wrogów. */
export function areEnemyBubblesEnabled(): boolean {
  return settings.showEnemyBubbles;
}

/** Włącza albo wyłącza dymki z okrzykami wrogów (od razu zapisuje). */
export function setEnemyBubblesEnabled(value: boolean, storage: SettingsStorage | null = defaultStorage()): void {
  settings.showEnemyBubbles = value;
  saveSettings(storage);
}

/** Język okrzyków wrogów (`cries` albo `criesPl`). */
export function getEnemyCryLang(): EnemyLang {
  return settings.enemyCryLang;
}

/** Zmienia język okrzyków wrogów (od razu zapisuje). */
export function setEnemyCryLang(lang: EnemyLang, storage: SettingsStorage | null = defaultStorage()): void {
  settings.enemyCryLang = lang;
  saveSettings(storage);
}

/** Język kwestii wrogów po trafieniu i przechwałek (W-76, W-77). */
export function getEnemyLineLang(): EnemyLang {
  return settings.enemyLineLang;
}

/** Zmienia język kwestii wrogów po trafieniu i przechwałek (od razu zapisuje). */
export function setEnemyLineLang(lang: EnemyLang, storage: SettingsStorage | null = defaultStorage()): void {
  settings.enemyLineLang = lang;
  saveSettings(storage);
}

/** Język nazw kart, frakcji, efektów i nazw wrogów (W-83). */
export function getCardLang(): CardLang {
  return settings.cardLang;
}

/** Zmienia język nazw kart, frakcji, efektów i nazw wrogów (od razu zapisuje). */
export function setCardLang(lang: CardLang, storage: SettingsStorage | null = defaultStorage()): void {
  settings.cardLang = lang;
  saveSettings(storage);
}

/** Przywraca ustawienia domyślne i zapisuje je (przydatne w testach i przy resecie postępu). */
export function resetSettings(storage: SettingsStorage | null = defaultStorage()): void {
  Object.assign(settings, DEFAULT_SETTINGS);
  saveSettings(storage);
}

// Ustawienia wczytujemy od razu przy starcie gry, żeby walka i menu widziały zapis.
loadSettings();
