import type Phaser from 'phaser';
import { placeOfScene } from '../systems/gameScenes';
import { playLog } from '../systems/playLog';

const TICK_MS = 1000;

/**
 * Liczy czas gry na urządzeniu (W-192): co sekundę sprawdza, która scena
 * jest na ekranie. Same sceny zgłaszają tylko początek i koniec rozgrywki.
 */
export function startPlayClock(game: Phaser.Game): void {
  const touch = (): void => playLog.touch();
  // Faza przechwytywania: licznik wie o dotknięciu, zanim zareaguje na nie gra.
  window.addEventListener('pointerdown', touch, true);
  window.addEventListener('keydown', touch, true);
  window.setInterval(() => {
    const scene = document.hidden ? undefined : game.scene.getScenes(true)[0];
    playLog.tick(scene === undefined ? null : placeOfScene(scene.scene.key));
  }, TICK_MS);
  // iPhone może zamknąć ukrytą grę bez ostrzeżenia.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) playLog.save();
  });
  window.addEventListener('pagehide', () => playLog.save());
}
