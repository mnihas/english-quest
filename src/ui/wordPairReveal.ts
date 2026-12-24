import Phaser from 'phaser';
import { WRONG_ANSWER_VIEW_MS } from '../systems/battle';
import { speakThen } from './speakThen';

/**
 * Czekanie po pudle: okienko pokazuje i czyta parę „kurtka = jacket” przez
 * co najmniej 2 s (W-87) i do końca wymowy. `onDone` wołane jest raz, dopiero
 * gdy minie i czas, i mowa (albo od razu, gdy mowy nie ma).
 *
 * Sprawdzenie, czy czekanie nadal dotyczy bieżącej pary, zostaje po stronie
 * sceny (numer pary) — dzięki temu stary timer nie zamyka nowego okienka.
 */
export function waitForWordPairReveal(
  scene: Phaser.Scene,
  english: string,
  onDone: () => void,
): void {
  let pairTimeDone = false;
  let speechDone = false;
  let completed = false;

  const tryComplete = (): void => {
    if (completed || !pairTimeDone || !speechDone) return;
    completed = true;
    onDone();
  };

  scene.time.delayedCall(WRONG_ANSWER_VIEW_MS, () => {
    pairTimeDone = true;
    tryComplete();
  });

  speakThen(scene, english, () => {
    speechDone = true;
    tryComplete();
  });
}
