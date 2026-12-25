import Phaser from 'phaser';
import { voiceAudioKey, voiceFileUrl } from '../systems/assets';
import { isMuted } from '../systems/sfx';

/**
 * Ile czekamy na pobranie i zdekodowanie nagrania głosu, zanim wrócimy
 * do mowy przeglądarki. Bez tego wolna sieć zawiesiłaby turę.
 */
const VOICE_LOAD_TIMEOUT_MS = 4000;

/** Odtwarza nagrania głosów (wrogowie, Czekuś), jedno naraz. */
export class VoiceFilePlayer {
  private activeVoice: Phaser.Sound.BaseSound | null = null;
  private pendingLoadCleanups = new Set<() => void>();

  constructor(private readonly scene: Phaser.Scene) {}

  /** Ucina nagranie, które właśnie gra. */
  stop(): void {
    const previous = this.activeVoice;
    this.activeVoice = null;
    previous?.stop();
  }

  /** Zdejmuje nasłuchy ładowania i ucina nagranie. */
  destroy(): void {
    for (const cleanup of [...this.pendingLoadCleanups]) cleanup();
    this.pendingLoadCleanups.clear();
    this.stop();
  }

  /**
   * Leniwe ładowanie nagrania: MP3 wchodzi do pamięci Phasera dopiero, gdy
   * naprawdę wypadnie, i zostaje tam do końca sesji. `fallback` gra, gdy
   * plik się nie pobierze albo pobieranie trwa zbyt długo.
   */
  play(
    file: string,
    isCurrent: () => boolean,
    fallback: () => void,
    onDone: () => void,
  ): void {
    // Bez dźwięku w przeglądarce (np. wyłączony Web Audio) plik nigdy się nie odegra.
    if (this.scene.sound instanceof Phaser.Sound.NoAudioSoundManager) {
      fallback();
      return;
    }

    const key = voiceAudioKey(file);
    if (this.scene.cache.audio.exists(key)) {
      this.startSound(key, onDone);
      return;
    }

    let settled = false;
    const onLoaded = (loadedKey: string): void => {
      if (loadedKey !== key || settled) return;
      settled = true;
      cleanup();
      timer.remove(false);
      if (!isCurrent()) return;
      this.startSound(key, onDone);
    };
    const onError = (failed: { key?: string }): void => {
      if (failed.key !== key || settled) return;
      settled = true;
      cleanup();
      timer.remove(false);
      if (!isCurrent()) return;
      fallback();
    };
    const cleanup = (): void => {
      this.pendingLoadCleanups.delete(cleanup);
      this.scene.load.off(Phaser.Loader.Events.FILE_KEY_COMPLETE + 'audio-' + key, onLoaded);
      this.scene.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    };
    this.pendingLoadCleanups.add(cleanup);

    this.scene.load.on(Phaser.Loader.Events.FILE_KEY_COMPLETE + 'audio-' + key, onLoaded);
    this.scene.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError);
    this.scene.load.audio(key, voiceFileUrl(file));

    const timer = this.scene.time.delayedCall(VOICE_LOAD_TIMEOUT_MS, () => {
      if (settled) return;
      settled = true;
      cleanup();
      if (!isCurrent()) return;
      fallback();
    });

    this.scene.load.start();
  }

  /** Puszcza nagranie z pamięci i woła `onDone` po jego zakończeniu (albo po bezpieczniku). */
  private startSound(key: string, onDone: () => void): void {
    if (isMuted() || !this.scene.cache.audio.exists(key)) {
      onDone();
      return;
    }

    const sound = this.scene.sound.add(key);
    this.activeVoice = sound;

    let finished = false;
    const finish = (): void => {
      if (finished) return;
      finished = true;
      if (this.activeVoice === sound) this.activeVoice = null;
      sound.destroy();
      onDone();
    };
    sound.once(Phaser.Sound.Events.COMPLETE, finish);
    sound.once(Phaser.Sound.Events.STOP, finish);

    // Bezpiecznik: gdy przeglądarka nie zgłosi końca nagrania, i tak idziemy dalej.
    const durationMs =
      Number.isFinite(sound.duration) && sound.duration > 0 ? sound.duration * 1000 + 500 : 8000;
    this.scene.time.delayedCall(durationMs, finish);

    sound.play();
  }
}
