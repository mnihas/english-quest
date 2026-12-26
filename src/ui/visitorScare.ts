import Phaser from 'phaser';
import { createRng } from '../systems/rng';
import { getEnemyLineLang } from '../systems/settings';
import { text } from '../systems/texts';
import { OVERLAY_INPUT_DELAY_MS, inputReadyAt, isInputReady } from '../systems/timing';
import { isJokeTime, pickVisitorLine } from '../systems/visitor';
import { VISITOR_ART_SIZE, type VisitorHat } from '../systems/visitorArt';
import { playSfx } from './sfxPlayer';
import { Sketch } from './sketch';
import { visitorTexture } from './visitorArtTextures';
import { speechBubble, speechRow } from './visitorBubble';
import { VisitorVoice, preloadVisitorVoice } from './visitorVoice';

/** Nad areną, ale pod przyciskiem dźwięku. */
const DEPTH = 1050;
const SCALE = 4;
const WALK_MS = 1300;
const HOP_MS = 160;
const HOP_HEIGHT = 10;
/** Chwila ciszy: wróg patrzy, Czekuś patrzy. */
const STARE_MS = 600;
const SHAKE_MS = 50;
const SHAKES = 7;
const RUN_MS = 650;
const TALK_MS = 2600;
const TALK_CHECK_MS = 250;

export interface ScareOptions {
  readonly hat: VisitorHat;
  readonly enemy: Phaser.GameObjects.Image;
  /** Gdzie Czekuś staje: środek areny i linia ziemi. */
  readonly x: number;
  readonly groundY: number;
  /** Wróg rusza do ucieczki. */
  readonly onRun: () => void;
  readonly onDone: () => void;
}

/**
 * Czekuś straszy wroga (W-181): wchodzi powoli na środek areny, a wróg ucieka.
 * Dotknięcie kończy scenkę od razu; `onDone` rusza dokładnie raz.
 */
export class VisitorScare {
  private readonly rng = createRng(Date.now() >>> 0);
  private readonly voice: VisitorVoice;
  private root: Phaser.GameObjects.Container | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private options: ScareOptions | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    preloadVisitorVoice(scene, 'scare');
    this.voice = new VisitorVoice(scene);
    const finish = (): void => this.finish();
    scene.scale.on(Phaser.Scale.Events.RESIZE, finish);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, finish);
      this.timer?.remove();
    });
  }

  isTime(): boolean {
    return isJokeTime(this.rng, 'scare');
  }

  play(options: ScareOptions): void {
    const { scene } = this;
    const { width, height } = scene.scale;
    this.options = options;
    this.root = scene.add.container(0, 0).setDepth(DEPTH);
    const sketch = new Sketch(scene, this.root);
    const readyAt = inputReadyAt(scene.time.now, OVERLAY_INPUT_DELAY_MS);
    sketch.tap(0, 0, width, height, () => {
      // Scenka znika dopiero po obsłudze dotknięcia, żeby nie trafiło w kartę pod spodem.
      if (isInputReady(scene.time.now, readyAt)) scene.time.delayedCall(0, () => this.finish());
    });
    sketch.text(0, height - 48, width, 30, text('dance.skip'), {
      size: 22,
      align: 'center',
      color: '#b4abd8',
    });
    const visitor = sketch
      .image(visitorTexture(scene, options.hat), -VISITOR_ART_SIZE * SCALE, options.groundY, SCALE)
      .setOrigin(0.5, 1);
    scene.tweens.add({ targets: visitor, x: options.x, duration: WALK_MS });
    scene.tweens.add({
      targets: visitor,
      y: options.groundY - HOP_HEIGHT,
      duration: HOP_MS,
      yoyo: true,
      repeat: Math.floor(WALK_MS / (2 * HOP_MS)) - 1,
    });
    this.after(WALK_MS + STARE_MS, () => this.shake(options));
  }

  private shake({ enemy }: ScareOptions): void {
    playSfx(this.scene, 'comic');
    this.scene.tweens.add({
      targets: enemy,
      x: enemy.x + 6,
      duration: SHAKE_MS,
      yoyo: true,
      repeat: SHAKES - 1,
    });
    this.after(SHAKE_MS * 2 * SHAKES, () => this.run());
  }

  private run(): void {
    const { options, scene } = this;
    if (options === null) return;
    options.onRun();
    options.enemy.setFlipX(true);
    scene.tweens.add({
      targets: options.enemy,
      x: scene.scale.width + options.enemy.displayWidth,
      duration: RUN_MS,
      ease: 'Quad.easeIn',
    });
    this.after(RUN_MS, () => this.talk(options));
  }

  private talk({ x, groundY }: ScareOptions): void {
    const line = pickVisitorLine('scare', null, this.rng);
    const bubble = speechBubble(this.scene, [speechRow(this.scene, line[getEnemyLineLang()])]);
    bubble.setPosition(x, groundY - VISITOR_ART_SIZE * SCALE - 4);
    this.root?.add(bubble);
    this.voice.say('scare', line);
    this.finishAfter(TALK_MS);
  }

  /** Nagroda czeka, aż Czekuś skończy mówić. */
  private finishAfter(delay: number): void {
    this.after(delay, () => {
      if (this.voice.isTalking()) this.finishAfter(TALK_CHECK_MS);
      else this.finish();
    });
  }

  private after(delay: number, step: () => void): void {
    this.timer = this.scene.time.delayedCall(delay, step);
  }

  private finish(): void {
    const { options } = this;
    if (options === null) return;
    this.options = null;
    this.timer?.remove();
    this.voice.stop();
    for (const child of this.root?.list ?? []) this.scene.tweens.killTweensOf(child);
    this.scene.tweens.killTweensOf(options.enemy);
    options.enemy.setFlipX(false);
    this.root?.destroy();
    this.root = null;
    options.onDone();
  }
}
