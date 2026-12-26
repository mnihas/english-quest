import Phaser from 'phaser';
import { HERO_TEXTURE } from '../systems/assets';
import { createRng } from '../systems/rng';
import { getEnemyLineLang } from '../systems/settings';
import { text } from '../systems/texts';
import { OVERLAY_INPUT_DELAY_MS, inputReadyAt, isInputReady } from '../systems/timing';
import { isJokeTime, pickVisitorLine } from '../systems/visitor';
import { VISITOR_ART_SIZE, type VisitorHat } from '../systems/visitorArt';
import { Sketch } from './sketch';
import { speechBubble, speechRow } from './visitorBubble';
import { visitorTexture } from './visitorArtTextures';
import { VisitorVoice, preloadVisitorVoice } from './visitorVoice';

/** Nad całą kopalnią razem z okienkami. */
const DEPTH = 1700;
/** Najpierw niezręczna cisza, potem zdanie. */
const SILENCE_MS = 900;
const RIDE_MS = 4200;
const TALK_CHECK_MS = 250;
const CABIN = { width: 380, height: 320 };
const ACTOR_SCALE = 6;
const FLOOR_HEIGHT = 24;
const PLANK_WIDTH = 38;
const RUNG_GAP = 72;
const RUNG_MS = 420;

/**
 * Czekuś w windzie kopalni (W-179): czasem przed zejściem gracz jedzie z nim windą.
 * On patrzy w sufit i mówi jedno zdanie. Wyprawa rusza dopiero po przejażdżce,
 * więc lampa się nie wypala. Dotknięcie kończy żart od razu.
 */
export class VisitorLift {
  private readonly rng = createRng(Date.now() >>> 0);
  private readonly voice: VisitorVoice;
  private root: Phaser.GameObjects.Container | null = null;
  private timer: Phaser.Time.TimerEvent | null = null;
  private rungs: Phaser.Tweens.Tween | null = null;
  private onArrive: (() => void) | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    preloadVisitorVoice(scene, 'lift');
    this.voice = new VisitorVoice(scene);
    const arrive = (): void => this.arrive();
    scene.scale.on(Phaser.Scale.Events.RESIZE, arrive);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.scale.off(Phaser.Scale.Events.RESIZE, arrive);
      this.timer?.remove();
    });
  }

  /** Losuje, czy Czekuś jedzie razem z graczem; `onArrive` rusza zawsze, od razu albo po jeździe. */
  ride(hat: VisitorHat, onArrive: () => void): void {
    if (!isJokeTime(this.rng, 'lift')) {
      onArrive();
      return;
    }
    this.onArrive = onArrive;
    this.draw(hat);
    this.timer = this.scene.time.delayedCall(SILENCE_MS, () => {
      this.talk();
      this.arriveAfter(RIDE_MS - SILENCE_MS);
    });
  }

  private draw(hat: VisitorHat): void {
    const { scene } = this;
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setDepth(DEPTH);
    const sketch = new Sketch(scene, this.root);
    sketch.box(0, 0, width, height, { fill: 0x0d0b16 });
    const readyAt = inputReadyAt(scene.time.now, OVERLAY_INPUT_DELAY_MS);
    sketch.tap(0, 0, width, height, () => {
      // Rysunek znika dopiero po obsłudze dotknięcia, żeby nie trafiło w to, co pod nim.
      if (isInputReady(scene.time.now, readyAt)) scene.time.delayedCall(0, () => this.arrive());
    });

    const { left, top } = this.cabin();
    this.startShaft(sketch.add(scene.add.graphics()), left, height);
    const floorY = top + CABIN.height - FLOOR_HEIGHT;
    this.drawCabin(sketch, left, top, floorY);
    sketch.image(HERO_TEXTURE, left + 50, floorY, ACTOR_SCALE).setOrigin(0, 1);
    sketch
      .image(visitorTexture(scene, hat, 'up'), left + CABIN.width - 30, floorY + ACTOR_SCALE, ACTOR_SCALE)
      .setOrigin(1, 1);

    const line = { size: 24, align: 'center' as const };
    sketch.box(0, 26, width, 56, { fill: 0x0d0b16, alpha: 0.85 });
    sketch.box(0, height - 52, width, 38, { fill: 0x0d0b16, alpha: 0.85 });
    sketch.text(0, 34, width, 40, text('visitor.lift'), { ...line, color: '#ffd166', title: true });
    sketch.text(0, height - 48, width, 30, text('dance.skip'), {
      ...line,
      size: 22,
      color: '#b4abd8',
    });
  }

  private cabin(): { left: number; top: number } {
    const { width, height } = this.scene.scale;
    return {
      left: Math.round((width - CABIN.width) / 2),
      top: Math.round((height - CABIN.height) / 2),
    };
  }

  /** Belki szybu uciekają w górę, więc widać, że winda jedzie w dół. */
  private startShaft(shaft: Phaser.GameObjects.Graphics, left: number, height: number): void {
    const x = left - 40;
    const width = CABIN.width + 80;
    const draw = (shift: number): void => {
      shaft.clear();
      shaft.fillStyle(0x241f38, 1).fillRect(x, 0, width, height);
      shaft.fillStyle(0x4a3524, 1);
      for (let y = -shift; y < height; y += RUNG_GAP) shaft.fillRect(x, y, width, 12);
      shaft.fillStyle(0x6b4029, 1).fillRect(x, 0, 14, height).fillRect(x + width - 14, 0, 14, height);
      shaft.fillStyle(0x8d8798, 1).fillRect(left + CABIN.width / 2 - 3, 0, 6, height / 2);
    };
    draw(0);
    this.rungs = this.scene.tweens.addCounter({
      from: 0,
      to: RUNG_GAP,
      duration: RUNG_MS,
      repeat: -1,
      onUpdate: (tween) => draw(tween.getValue() ?? 0),
    });
  }

  private drawCabin(sketch: Sketch, left: number, top: number, floorY: number): void {
    const { width, height } = CABIN;
    sketch.box(left, top, width, height, { fill: 0x6b4029 });
    for (let x = PLANK_WIDTH; x < width; x += PLANK_WIDTH) {
      sketch.box(left + x, top, 3, height, { fill: 0x4a2a1b });
    }
    sketch.box(left + width / 2 - 70, top + 16, 140, 60, { fill: 0xffd166, alpha: 0.18 });
    sketch.box(left + width / 2 - 24, top + 12, 48, 16, { fill: 0xffd166 });
    sketch.box(left, floorY, width, FLOOR_HEIGHT, { fill: 0x4a2a1b });
    sketch.box(left, top, width, height, { stroke: 0x9a5f3a, strokeWidth: 12 });
  }

  private talk(): void {
    if (this.root === null) return;
    const line = pickVisitorLine('lift', null, this.rng);
    const bubble = speechBubble(this.scene, [speechRow(this.scene, line[getEnemyLineLang()])]);
    const { left, top } = this.cabin();
    const head = top + CABIN.height - FLOOR_HEIGHT - VISITOR_ART_SIZE * ACTOR_SCALE;
    bubble.setPosition(left + CABIN.width / 2, head - 4);
    this.root.add(bubble);
    this.voice.say('lift', line);
  }

  /** Winda czeka, aż Czekuś skończy mówić. */
  private arriveAfter(delay: number): void {
    this.timer = this.scene.time.delayedCall(delay, () => {
      if (this.voice.isTalking()) this.arriveAfter(TALK_CHECK_MS);
      else this.arrive();
    });
  }

  private arrive(): void {
    const { onArrive } = this;
    if (onArrive === null) return;
    this.onArrive = null;
    this.timer?.remove();
    this.rungs?.stop();
    this.voice.stop();
    this.root?.destroy();
    this.root = null;
    onArrive();
  }
}
