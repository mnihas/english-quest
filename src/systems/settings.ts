/**
 * Ustawienia gry, które gracz będzie mógł zmienić w okienku konfiguracji.
 *
 * Trzymane w pamięci (jak wyciszenie w `sfx.ts`), bo to ustawienia na teraz —
 * po odświeżeniu gry wracają do wartości domyślnych. Gdy powstanie ekran
 * ustawień, wystarczy czytać i zmieniać je przez funkcje z tego modułu.
 */

/** Język kwestii wroga: polski albo angielski. */
export type EnemyLang = 'en' | 'pl';

export interface GameSettings {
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
}

export const DEFAULT_SETTINGS: Readonly<GameSettings> = {
  showEnemyBubbles: false,
  enemyCryLang: 'pl',
  enemyLineLang: 'pl',
};

const settings: GameSettings = { ...DEFAULT_SETTINGS };

/** Bieżące ustawienia (tylko do czytania — kopia zamrożona, więc nie da się jej zmienić). */
export function getSettings(): Readonly<GameSettings> {
  return Object.freeze({ ...settings });
}

/** Czy rysować dymki z okrzykami wrogów. */
export function areEnemyBubblesEnabled(): boolean {
  return settings.showEnemyBubbles;
}

/** Włącza albo wyłącza dymki z okrzykami wrogów. */
export function setEnemyBubblesEnabled(value: boolean): void {
  settings.showEnemyBubbles = value;
}

/** Język okrzyków wrogów (`cries` albo `criesPl`). */
export function getEnemyCryLang(): EnemyLang {
  return settings.enemyCryLang;
}

/** Zmienia język okrzyków wrogów. */
export function setEnemyCryLang(lang: EnemyLang): void {
  settings.enemyCryLang = lang;
}

/** Język kwestii wrogów po trafieniu i przechwałek (W-76, W-77). */
export function getEnemyLineLang(): EnemyLang {
  return settings.enemyLineLang;
}

/** Zmienia język kwestii wrogów po trafieniu i przechwałek. */
export function setEnemyLineLang(lang: EnemyLang): void {
  settings.enemyLineLang = lang;
}

/** Przywraca ustawienia domyślne (przydatne w testach i przy resecie postępu). */
export function resetSettings(): void {
  Object.assign(settings, DEFAULT_SETTINGS);
}
