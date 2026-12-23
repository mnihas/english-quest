import Phaser from 'phaser';
import {
  voiceAudioKey,
  voiceFileUrl,
  voiceManifestUrl,
} from '../systems/assets';
import { isMuted } from '../systems/sfx';
import { areEnemyBubblesEnabled } from '../systems/settings';
import {
  cancelSpeech,
  estimateSpeechMs,
  isSpeechSupported,
  speakEnglish,
  speakPolish,
} from '../systems/speech';
import type { Enemy } from '../systems/types';
import {
  createEnemyVoiceMemory,
  emptyVoiceManifest,
  getVoiceManifest,
  pickEnemyTauntLine,
  pickEnemyVoiceLine,
  voiceFileFor,
} from '../systems/voices';
import type { EnemyVoiceLine, EnemyVoiceMemory, VoiceManifest } from '../systems/voices';
import type { Rng } from '../systems/rng';
import { SpeechBubble } from './speechBubble';
import { MIN_BODY_SIZE } from './textStyles';

/** Czas trwania odgłosów trafienia (ms) — głos wroga startuje dopiero po nich. */
const CORRECT_SFX_MS = 190;
const SPECIAL_SFX_MS = 325;
/** Chwila ciszy po odgłosie, żeby mowa nie zaczynała się w jej ostatniej nutce. */
const CRY_AFTER_SFX_MS = 30;

/**
 * Bezpiecznik dla mowy (ms): ile czekamy na sygnał, że mowa naprawdę ruszyła.
 * Na iOS bez polskiego głosu `speak()` kończy się ciszą i nie wysyła zdarzeń,
 * więc po tym czasie pokazujemy następną kartę, zamiast czekać bez końca.
 */
const SPEECH_START_TIMEOUT_MS = 1200;

/**
 * Ile czekamy na pobranie i zdekodowanie nagrania głosu, zanim wrócimy
 * do mowy przeglądarki. Bez tego wolna sieć zawiesiłaby turę.
 */
const VOICE_LOAD_TIMEOUT_MS = 4000;

/** Najdłuższy czas przechwałki (ms) — po nim tura gracza rusza mimo wszystko. */
const TAUNT_MAX_MS = 3000;

export interface EnemyVoicePlayerOptions {
  scene: Phaser.Scene;
  enemy: Phaser.GameObjects.Image;
  rng: Rng;
  /** Czy numer tury nadal jest bieżący (stare kwestie są ignorowane). */
  isTurnCurrent: (turn: number) => boolean;
  /** Zgłasza koniec mowy w danej turze. */
  onSpeechDone: (turn: number) => void;
}

/**
 * Głos wroga i jego dymek: nagrania z `voices.json`, awaryjna mowa przeglądarki,
 * ucinanie poprzedniej kwestii i bąbel z tekstem przy pysku wroga (W-76–W-79, W-87).
 *
 * Cała logika walki leży w `systems/`; ten moduł tylko odtwarza kwestie
 * i pilnuje, żeby nowa kwestia nie nakładała się na poprzednią.
 */
export class EnemyVoicePlayer {
  private readonly scene: Phaser.Scene;
  private readonly enemy: Phaser.GameObjects.Image;
  private readonly rng: Rng;
  private readonly isTurnCurrent: (turn: number) => boolean;
  private readonly onSpeechDone: (turn: number) => void;
  private readonly cryBubble: SpeechBubble;

  private cryText: string | null = null;
  private voiceMemory: EnemyVoiceMemory = createEnemyVoiceMemory();
  private voiceGeneration = 0;
  private activeVoice: Phaser.Sound.BaseSound | null = null;
  private tauntFinish: (() => void) | null = null;
  private voiceManifest: VoiceManifest | null = null;
  private pendingLoadCleanups = new Set<() => void>();

  private spriteHalf = 32;
  private layoutGap = 12;
  private cryFont = MIN_BODY_SIZE;
  private cryMaxWidth = 200;

  constructor(options: EnemyVoicePlayerOptions) {
    this.scene = options.scene;
    this.enemy = options.enemy;
    this.rng = options.rng;
    this.isTurnCurrent = options.isTurnCurrent;
    this.onSpeechDone = options.onSpeechDone;

    this.cryBubble = new SpeechBubble(this.scene);

    // Manifest nagrań pobieramy w tle, żeby start walki nie czekał na pliki
    // głosów. Same MP3 wchodzą dopiero przy pierwszym odtworzeniu.
    void getVoiceManifest(voiceManifestUrl()).then((manifest) => {
      this.voiceManifest = manifest;
    });
  }

  /** Ustala położenie i rozmiar dymku (po przeliczeniu układu sceny). */
  setBubbleLayout(spriteHalf: number, layoutGap: number, cryFont: number, cryMaxWidth: number): void {
    this.spriteHalf = spriteHalf;
    this.layoutGap = layoutGap;
    this.cryFont = cryFont;
    this.cryMaxWidth = cryMaxWidth;
    if (this.cryText !== null) this.showCry();
  }

  /**
   * Po trafieniu wróg mówi losową kwestię w języku z ustawień (W-79):
   * okrzyk (`cries` / `criesPl`) albo kwestię z `hitLines*`. Przy angielskim
   * tekście dymek pokazuje polskie tłumaczenie w nawiasie. Kwestia sprzed
   * chwili się nie powtarza.
   *
   * Najpierw leci nagranie z `voices.json`; gdy pliku brak, wracamy do mowy
   * przeglądarki. Głos startuje po odgłosie trafienia, a następna karta
   * czeka na jego koniec (`onSpeechDone`).
   */
  sayCry(enemy: Enemy, special: boolean, turn: number): void {
    const line = pickEnemyVoiceLine(this.voiceMemory, this.rng, enemy);
    // Tag emocji (np. "[sad]") to polecenie dla Seed-TTS, nie tekst dla dziecka.
    this.cryText =
      line.translation === null ? line.text : `${line.text}\n(${line.translation})`;
    this.showCry();

    const isCurrent = (): boolean => this.isTurnCurrent(turn) && this.scene.sys.isActive();
    const onDone = (): void => this.onSpeechDone(turn);

    const delay = (special ? SPECIAL_SFX_MS : CORRECT_SFX_MS) + CRY_AFTER_SFX_MS;
    this.scene.time.delayedCall(delay, () => {
      if (!isCurrent()) return;
      this.cut();
      if (isMuted()) {
        onDone();
        return;
      }
      // Manifest prawie zawsze jest już pobrany (startuje przy wejściu do walki).
      // Gdy go jeszcze nie ma, zostaje mowa przeglądarki — nic nie czeka.
      const file = voiceFileFor(this.voiceManifest ?? emptyVoiceManifest(), line);
      if (file === null) {
        this.speakLineFallback(enemy, line, isCurrent, onDone);
        return;
      }
      this.playVoiceFile(
        file,
        isCurrent,
        () => this.speakLineFallback(enemy, line, isCurrent, onDone),
        onDone,
      );
    });
  }

  /**
   * Po udanym ciosie wroga (bohater stracił serce) wróg mówi losową
   * przechwałkę z `tauntLinesPl` — tym samym głosem co resztę kwestii,
   * bez powtórki sprzed chwili. Gdy nie ma nagrania, mówi syntezator.
   * `onDone` wołane jest po końcu kwestii, przy wyciszeniu albo po 3 s.
   */
  sayTaunt(enemy: Enemy, onDone: () => void): void {
    this.cut();
    const generation = this.voiceGeneration;
    const line = pickEnemyTauntLine(this.voiceMemory, this.rng, enemy);
    // Angielska kwestia ma w dymku polskie tłumaczenie w nawiasie (W-79).
    this.cryText =
      line.translation === null ? line.text : `${line.text}\n(${line.translation})`;
    this.showCry();

    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      if (this.tauntFinish === finish) this.tauntFinish = null;
      if (this.scene.sys.isActive()) onDone();
    };
    this.tauntFinish = finish;
    const isCurrent = (): boolean =>
      !settled && generation === this.voiceGeneration && this.scene.sys.isActive();

    this.scene.time.delayedCall(TAUNT_MAX_MS, finish);

    if (isMuted()) {
      finish();
      return;
    }
    const file = voiceFileFor(this.voiceManifest ?? emptyVoiceManifest(), line);
    if (file === null) {
      this.speakLineFallback(enemy, line, isCurrent, finish);
      return;
    }
    this.playVoiceFile(
      file,
      isCurrent,
      () => this.speakLineFallback(enemy, line, isCurrent, finish),
      finish,
    );
  }

  /** Ucina poprzednią kwestię wroga — nowa kwestia nie może się nakładać (W-77). */
  cut(): void {
    this.voiceGeneration += 1;
    if (this.activeVoice !== null) {
      const previous = this.activeVoice;
      this.activeVoice = null;
      previous.stop();
    }
    cancelSpeech();
  }

  /** Kończy bieżącą przechwałkę, żeby tura ruszyła dalej (np. po wyciszeniu). */
  finishTaunt(): void {
    this.tauntFinish?.();
  }

  /** Chowa dymek i zapomina tekst kwestii. */
  hideCry(): void {
    this.cryText = null;
    this.cryBubble.hide();
  }

  /**
   * Sprząta po scenie: ucina głosy i mowę, zdejmuje nasłuchy ładowania.
   * Dymku nie rusza, bo przy zamykaniu sceny Phaser już go zniszczył.
   */
  destroy(): void {
    for (const cleanup of [...this.pendingLoadCleanups]) cleanup();
    this.pendingLoadCleanups.clear();
    this.cut();
    this.tauntFinish = null;
  }

  /**
   * Leniwe ładowanie nagrania: MP3 wchodzi do pamięci Phasera dopiero, gdy
   * naprawdę wypadnie, i zostaje tam do końca sesji. `fallback` gra, gdy
   * plik się nie pobierze albo pobieranie trwa zbyt długo.
   */
  private playVoiceFile(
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
      this.startVoiceSound(key, onDone);
      return;
    }

    let settled = false;
    const onLoaded = (loadedKey: string): void => {
      if (loadedKey !== key || settled) return;
      settled = true;
      cleanup();
      timer.remove(false);
      if (!isCurrent()) return;
      this.startVoiceSound(key, onDone);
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
  private startVoiceSound(key: string, onDone: () => void): void {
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

  /**
   * Awaryjna mowa przeglądarki, gdy nagrania nie ma. Angielska kwestia idzie
   * głosem en-GB, polska — polskim głosem wroga (płeć i tempo z enemies.json).
   */
  private speakLineFallback(
    enemy: Enemy,
    line: EnemyVoiceLine,
    isCurrent: () => boolean,
    onDone: () => void,
  ): void {
    if (!isSpeechSupported()) {
      onDone();
      return;
    }

    // `started` mówi, czy iOS naprawdę zaczął czytać. Bez tego zdarzenia
    // (brak głosu, zablokowana mowa) nie ma na co czekać.
    let started = false;
    const options = {
      pitch: enemy.voicePitch,
      rate: enemy.voiceRate,
      onStart: () => {
        started = true;
      },
      onEnd: () => onDone(),
    };
    const startedSpeech =
      line.lang === 'en'
        ? speakEnglish(line.text, options)
        : speakPolish(line.text, { ...options, voice: enemy.voice });
    if (!startedSpeech) {
      onDone();
      return;
    }

    this.scene.time.delayedCall(SPEECH_START_TIMEOUT_MS, () => {
      if (!started && isCurrent()) onDone();
    });
    // Bezpiecznik: jeśli mowa ruszyła, ale nie zgłosi końca, i tak idziemy dalej.
    this.scene.time.delayedCall(estimateSpeechMs(line.text, enemy.voiceRate), () => {
      if (isCurrent()) onDone();
    });
  }

  /** Rysuje dymek przy pysku wroga, na wysokości jego głowy. */
  private showCry(): void {
    // Dymki można wyłączyć w ustawieniach — wtedy zostaje samo nagranie głosu.
    if (!areEnemyBubblesEnabled()) {
      this.cryBubble.hide();
      return;
    }
    if (this.cryText === null) return;
    const anchorX = this.enemy.x - this.spriteHalf - this.layoutGap;
    const bottomY = this.enemy.y - Math.round(this.spriteHalf * 0.3);
    this.cryBubble.show(this.cryText, anchorX, bottomY, this.cryFont, this.cryMaxWidth);
  }
}
