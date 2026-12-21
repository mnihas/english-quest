/**
 * Ustawienia gry, które gracz będzie mógł zmienić w okienku konfiguracji.
 *
 * Trzymane w pamięci (jak wyciszenie w `sfx.ts`), bo to ustawienia na teraz —
 * po odświeżeniu gry wracają do wartości domyślnych. Gdy powstanie ekran
 * ustawień, wystarczy czytać i zmieniać je przez funkcje z tego modułu.
 */

export interface GameSettings {
  /**
   * Czy pokazywać dymki z okrzykami wrogów nad ich głowami.
   *
   * Domyślnie wyłączone: nagranie i tak mówi kwestię, a dymek nachodzi na
   * planszę i dubluje to, co słychać. Gracz może je włączyć w konfiguracji.
   */
  showEnemyBubbles: boolean;
}

export const DEFAULT_SETTINGS: Readonly<GameSettings> = {
  showEnemyBubbles: false,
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

/** Przywraca ustawienia domyślne (przydatne w testach i przy resecie postępu). */
export function resetSettings(): void {
  Object.assign(settings, DEFAULT_SETTINGS);
}
