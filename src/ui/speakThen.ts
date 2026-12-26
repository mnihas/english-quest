import type Phaser from 'phaser';
import { isMuted } from '../systems/sfx';
import {
  WORD_RATE_NORMAL,
  estimateSpeechMs,
  isSpeechSupported,
  speakEnglish,
} from '../systems/speech';

/** Zapas, gdy przeglądarka w ogóle nie zacznie mówić. */
const NO_START_MARGIN_MS = 500;
/** Zapas liczony od prawdziwego początku mowy, gdy nie zgłosi jej końca. */
const NO_END_MARGIN_MS = 1500;

/**
 * Czyta tekst po angielsku i woła `onDone` dokładnie raz, gdy mowa się skończy
 * (W-87, W-120). Bez mowy (wyciszenie, stara przeglądarka) woła od razu.
 *
 * Bezpiecznik liczy się od nowa od początku mowy, więc głos, który ruszył
 * z opóźnieniem, nie jest ucinany.
 */
export function speakThen(scene: Phaser.Scene, english: string, onDone: () => void): void {
  let completed = false;
  let safety: Phaser.Time.TimerEvent | null = null;
  const complete = (): void => {
    if (completed) return;
    completed = true;
    safety?.remove(false);
    if (scene.sys.isActive()) onDone();
  };

  if (isMuted() || !isSpeechSupported()) {
    complete();
    return;
  }

  const estimate = estimateSpeechMs(english, WORD_RATE_NORMAL);
  const armSafety = (delay: number): void => {
    if (completed || !scene.sys.isActive()) return;
    safety?.remove(false);
    safety = scene.time.delayedCall(delay, complete);
  };
  const started = speakEnglish(english, {
    rate: WORD_RATE_NORMAL,
    onStart: () => armSafety(estimate + NO_END_MARGIN_MS),
    onEnd: complete,
  });
  if (!started) {
    complete();
    return;
  }
  armSafety(estimate + NO_START_MARGIN_MS);
}
