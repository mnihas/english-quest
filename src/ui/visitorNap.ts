import Phaser from 'phaser';
import { SIGN_HEIGHT } from '../systems/gameCardLayout';
import type { Rect } from '../systems/layout';
import type { Rng } from '../systems/rng';
import { getEnemyLineLang } from '../systems/settings';
import { text } from '../systems/texts';
import { pickVisitorLine } from '../systems/visitor';
import { VISITOR_ART_SIZE, type VisitorHat } from '../systems/visitorArt';
import { speechBubble, speechRow } from './visitorBubble';
import { crispText } from './textResolution';
import { bodyStyle } from './textStyles';
import { visitorTexture } from './visitorArtTextures';
import { VisitorVoice, preloadVisitorVoice } from './visitorVoice';

const SCALE = 4;
const SNORE_MS = 1100;
const STAND_UP_MS = 300;
const TALK_MS = 3500;
const TALK_CHECK_MS = 250;
const LEAVE_MS = 900;
const BUBBLE_MARGIN = 8;

export interface VisitorNapOptions {
  readonly hat: VisitorHat;
  readonly depth: number;
  readonly rng: Rng;
  /** Czy dotknięcie go budzi; nie, gdy gracz przesuwa mapę. */
  readonly canWake: () => boolean;
  readonly onGone: () => void;
}

/**
 * Drzemka na polu gry (W-179): Czekuś leży na tabliczce i zasłania „Graj”.
 * Pierwsze dotknięcie pola tylko go budzi; wtedy wstaje, mówi zdanie i odchodzi,
 * a pole od razu znowu działa.
 */
export class VisitorNap {
  private readonly root: Phaser.GameObjects.Container;
  private readonly image: Phaser.GameObjects.Image;
  private readonly snore: Phaser.GameObjects.Text;
  private readonly cover: Phaser.GameObjects.Zone;
  private readonly voice: VisitorVoice;
  private bubble: Phaser.GameObjects.Container | null = null;
  private card: Rect = { x: 0, y: 0, width: 1, height: 1 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: VisitorNapOptions,
  ) {
    preloadVisitorVoice(scene, 'nap');
    this.voice = new VisitorVoice(scene);
    this.image = scene.add
      .image(0, 0, visitorTexture(scene, options.hat, 'closed'))
      .setScale(SCALE)
      .setAngle(-90);
    this.snore = crispText(scene, 0, 0, text('visitor.zzz'), bodyStyle(30, '#fff6e4'))
      .setOrigin(0.5)
      .setPadding(2)
      .setStroke('#3f2631', 6);
    this.cover = scene.add.zone(0, 0, 1, 1).setOrigin(0, 0).setInteractive();
    this.cover.on(Phaser.Input.Events.POINTER_UP, () => {
      if (options.canWake()) this.wake();
    });
    this.root = scene.add.container(0, 0, [this.image, this.snore, this.cover]).setDepth(options.depth);
    scene.tweens.add({
      targets: this.image,
      scaleX: SCALE * 1.05,
      duration: SNORE_MS,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({
      targets: this.snore,
      alpha: { from: 1, to: 0.35 },
      duration: SNORE_MS,
      yoyo: true,
      repeat: -1,
    });
  }

  /** Pole gry na ekranie; drzemka jedzie razem z nim. */
  setCard(card: Rect): void {
    if (card.width !== this.card.width || card.height !== this.card.height) {
      this.cover.setSize(card.width, card.height);
      this.image.setPosition(card.width / 2, card.height - 58);
      this.snore.setPosition(card.width / 2 + 104, card.height - 74);
    }
    this.card = card;
    this.root.setPosition(card.x, card.y);
    this.placeBubble();
  }

  private wake(): void {
    const { scene, image } = this;
    this.cover.destroy();
    this.snore.destroy();
    scene.tweens.killTweensOf(image);
    image.setTexture(visitorTexture(scene, this.options.hat)).setScale(SCALE);
    scene.tweens.add({
      targets: image,
      angle: 0,
      y: this.standY(),
      duration: STAND_UP_MS,
      ease: 'Back.easeOut',
      onComplete: () => this.talk(),
    });
  }

  /** Wstaje nad tabliczkę, żeby odsłonić napisy. */
  private standY(): number {
    return this.card.height - SIGN_HEIGHT - (VISITOR_ART_SIZE / 2 - 1) * SCALE;
  }

  private talk(): void {
    const line = pickVisitorLine('nap', null, this.options.rng);
    this.bubble = speechBubble(this.scene, [speechRow(this.scene, line[getEnemyLineLang()])]);
    this.placeBubble();
    this.voice.say('nap', line);
    this.leaveAfter(TALK_MS);
  }

  private leaveAfter(delay: number): void {
    this.scene.time.delayedCall(delay, () => {
      if (this.voice.isTalking()) this.leaveAfter(TALK_CHECK_MS);
      else this.leave();
    });
  }

  private leave(): void {
    this.bubble?.destroy();
    this.bubble = null;
    this.scene.tweens.add({
      targets: this.image,
      x: this.image.x - 90,
      alpha: 0,
      duration: LEAVE_MS,
      onComplete: () => {
        this.root.destroy();
        this.options.onGone();
      },
    });
  }

  /** Dymek nad głową, cały na ekranie. */
  private placeBubble(): void {
    const { bubble, card, image } = this;
    if (bubble === null) return;
    const half = bubble.width / 2 + BUBBLE_MARGIN;
    const x = Phaser.Math.Clamp(card.x + image.x, half, this.scene.scale.width - half);
    const top = card.y + image.y - (VISITOR_ART_SIZE / 2) * SCALE;
    bubble.setPosition(Math.round(x), Math.round(Math.max(bubble.height + BUBBLE_MARGIN, top - 8)));
  }
}
