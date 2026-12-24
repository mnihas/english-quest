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

import { DEFAULT_CHAPTER, isChapter } from './chapters';
import { DEFAULT_LANG, isSupportedLang, type Lang } from './i18n';

/** Język kwestii wroga (kody z `SUPPORTED_LANGS`, W-79, W-93). */
export type EnemyLang = Lang;

/** Język nazw kart, frakcji, efektów i nazw wrogów (W-83, W-93). */
export type CardLang = Lang;

export interface GameSettings {
  /**
   * Język całego interfejsu gry (W-92, W-93): ekran startowy, ustawienia,
   * walka, podpowiedzi, okienka, podsumowania. Domyślnie polski.
   * Ustawienia `enemyCryLang`, `enemyLineLang` i `cardLang` zostają osobno.
   */
  uiLang: Lang;
  /** Czy dźwięk jest włączony (to samo co przycisk wyciszenia w walce). */
  soundEnabled: boolean;
  /** Czy gra muzyka na ekranie głównym (W-153); wyłączony dźwięk wycisza także ją. */
  musicEnabled: boolean;
  /** Głośność muzyki od 1 do `MUSIC_LEVELS` (W-154); wyłączona muzyka pamięta poziom. */
  musicLevel: number;
  /**
   * Czy pokazywać dymki z okrzykami wrogów nad ich głowami.
   *
   * Domyślnie wyłączone: nagranie i tak mówi kwestię, a dymek nachodzi na
   * planszę i dubluje to, co słychać. Gracz może je włączyć w konfiguracji.
   */
  showEnemyBubbles: boolean;
  /**
   * Język okrzyków wrogów (`cries`), W-79.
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
  /**
   * Wybrany rozdział gry 0–8 (W-116). Jest tu, a nie w `SaveData`, bo to wybór,
   * a nie postęp — nie znika przy zaczynaniu od nowa.
   */
  chapter: number;
}

/** Wersja formatu zapisu ustawień. */
export const SETTINGS_VERSION = 1;

/** Klucz w localStorage — osobny od zapisu postępu (`english-quest/save`). */
export const SETTINGS_KEY = 'english-quest/settings';

/** Liczba poziomów głośności muzyki (W-154). */
export const MUSIC_LEVELS = 5;

export const DEFAULT_SETTINGS: Readonly<GameSettings> = {
  uiLang: DEFAULT_LANG,
  soundEnabled: true,
  musicEnabled: true,
  musicLevel: 3,
  showEnemyBubbles: false,
  enemyCryLang: 'pl',
  enemyLineLang: 'pl',
  cardLang: 'pl',
  chapter: DEFAULT_CHAPTER,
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
  return isSupportedLang(value);
}

function isMusicLevel(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= MUSIC_LEVELS;
}

function isCardLang(value: unknown): value is CardLang {
  return isSupportedLang(value);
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
    uiLang: isSupportedLang(value.uiLang) ? value.uiLang : DEFAULT_SETTINGS.uiLang,
    soundEnabled:
      typeof value.soundEnabled === 'boolean'
        ? value.soundEnabled
        : DEFAULT_SETTINGS.soundEnabled,
    musicEnabled:
      typeof value.musicEnabled === 'boolean'
        ? value.musicEnabled
        : DEFAULT_SETTINGS.musicEnabled,
    musicLevel: isMusicLevel(value.musicLevel)
      ? value.musicLevel
      : DEFAULT_SETTINGS.musicLevel,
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
    chapter: isChapter(value.chapter) ? value.chapter : DEFAULT_SETTINGS.chapter,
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

/** Język całego interfejsu gry (W-93). */
export function getUiLang(): Lang {
  return settings.uiLang;
}

/** Zmienia język całego interfejsu gry (od razu zapisuje). */
export function setUiLang(lang: Lang, storage: SettingsStorage | null = defaultStorage()): void {
  settings.uiLang = lang;
  saveSettings(storage);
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

/** Czy muzyka na ekranie głównym jest włączona (W-153). */
export function isMusicEnabled(): boolean {
  return settings.musicEnabled;
}

/** Włącza albo wyłącza muzykę (od razu zapisuje). */
export function setMusicEnabled(value: boolean, storage: SettingsStorage | null = defaultStorage()): void {
  settings.musicEnabled = value;
  saveSettings(storage);
}

/** Poziom głośności muzyki od 1 do `MUSIC_LEVELS` (W-154). */
export function getMusicLevel(): number {
  return settings.musicLevel;
}

/**
 * Zmienia głośność muzyki o jeden poziom (od razu zapisuje). „Ciszej” na poziomie 1
 * wyłącza muzykę, a „głośniej” przy wyłączonej włącza ją na zapamiętanym poziomie.
 */
export function stepMusicLevel(
  direction: 1 | -1,
  storage: SettingsStorage | null = defaultStorage(),
): void {
  if (!settings.musicEnabled) {
    if (direction === 1) setMusicEnabled(true, storage);
    return;
  }
  const level = settings.musicLevel + direction;
  if (level < 1) {
    setMusicEnabled(false, storage);
    return;
  }
  settings.musicLevel = Math.min(MUSIC_LEVELS, level);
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

/** Język okrzyków wrogów (`cries`). */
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

/** Wybrany rozdział gry (W-116). Scena czyta go raz, na początku gry. */
export function getChapter(): number {
  return settings.chapter;
}

/** Zmienia rozdział gry (od razu zapisuje); zły numer niczego nie zmienia. */
export function setChapter(chapter: number, storage: SettingsStorage | null = defaultStorage()): void {
  if (!isChapter(chapter)) return;
  settings.chapter = chapter;
  saveSettings(storage);
}

/** Przywraca ustawienia domyślne i zapisuje je (przydatne w testach i przy resecie postępu). */
export function resetSettings(storage: SettingsStorage | null = defaultStorage()): void {
  Object.assign(settings, DEFAULT_SETTINGS);
  saveSettings(storage);
}

// Ustawienia wczytujemy od razu przy starcie gry, żeby walka i menu widziały zapis.
loadSettings();
