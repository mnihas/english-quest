import type Phaser from 'phaser';
import { text } from '../systems/texts';
import type { VisitorHat } from '../systems/visitorArt';
import type { VisitorFind } from '../systems/findsData';
import { findFullName } from '../systems/visitorFinds';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle, fitLineSize, titleStyle } from './textStyles';
import { dancerTexture, findTexture } from './visitorArtTextures';

const FIND_SCALE = 10;
const VISITOR_SCALE = 4;
const VISITOR_OFFSET = 215;
const RAY_COUNT = 14;
const RAY_LENGTH = 112;
const RAY_TURN_MS = 14_000;
const POP_MS = 420;
const CHEER_MS = 260;
const CONFETTI_FALL = 46;
const CONFETTI_COLORS = [0xffd166, 0x8ef0b0, 0xff9ec4, 0x9ad4ff] as const;
/** Miejsca konfetti względem środka zguby: po bokach promieni, nigdy na napisach. */
const CONFETTI: ReadonlyArray<readonly [number, number]> = [
  [-268, -72], [-236, -28], [-274, 18], [-222, 54], [-250, 84], [-196, -84], [-190, 12],
  [-160, -58], [-166, 76], [-206, -52], [-282, -26], [-140, 96],
  [140, -86], [176, -62], [214, -84], [252, -66], [280, -34], [136, 40], [142, 84],
  [288, 24], [276, 70], [290, 92], [128, -52], [246, -90],
];

export interface MineFindShow {
  readonly find: VisitorFind;
  /** Rzecz, którą gracz już miał: bez promieni i konfetti. */
  readonly again: boolean;
  readonly hat: VisitorHat;
  /** Gdzie szukać następnej zguby; może być pusty. */
  readonly note: string;
}

/** Odkopana zguba w okienku złotej żyły (W-198): świeci, a Czekuś się cieszy. */
export class MineFindView {
  private readonly title: Phaser.GameObjects.Text;
  private readonly name: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly rays: Phaser.GameObjects.Graphics;
  private readonly confetti: Phaser.GameObjects.Graphics;
  private readonly item: Phaser.GameObjects.Image;
  private readonly visitor: Phaser.GameObjects.Image;
  private shown: MineFindShow | null = null;
  private cheer: Phaser.Time.TimerEvent | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
  ) {
    const label = (style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text =>
      crispText(scene, 0, 0, '', style)
        .setOrigin(0.5, 0.5)
        .setPadding(3)
        .setDepth(depth + 1)
        .setVisible(false);
    this.title = label(titleStyle(24, TEXT_COLORS.title, { align: 'center' }));
    this.name = label(bodyStyle(44, TEXT_COLORS.title, { align: 'center' }));
    this.note = label(bodyStyle(26, TEXT_COLORS.body, { align: 'center' }));
    this.rays = scene.add.graphics().setDepth(depth).setVisible(false);
    this.confetti = scene.add.graphics().setDepth(depth).setVisible(false);
    this.item = scene.add.image(0, 0, '__DEFAULT').setDepth(depth + 1).setVisible(false);
    this.visitor = scene.add
      .image(0, 0, '__DEFAULT')
      .setOrigin(0.5, 0.5)
      .setDepth(depth + 1)
      .setVisible(false);
  }

  show(shown: MineFindShow): void {
    this.shown = shown;
    const { find, again, hat, note } = shown;
    this.title.setText(text(again ? 'mine.strike.again' : 'mine.strike.found')).setVisible(true);
    this.name.setText(findFullName(find)).setVisible(true);
    this.note.setText(note).setVisible(note !== '');
    this.item.setTexture(findTexture(this.scene, find)).setScale(FIND_SCALE).setVisible(true);
    this.visitor
      .setTexture(dancerTexture(this.scene, hat, again ? 'down' : 'up'))
      .setScale(VISITOR_SCALE)
      .setVisible(true);
    this.rays.setVisible(!again);
    this.confetti.setVisible(!again);
  }

  /** Ruch zaczyna się po ułożeniu okienka, gdy wszystko ma już swoje miejsce. */
  play(): void {
    if (this.shown === null) return;
    const { again, hat } = this.shown;
    const { tweens, time } = this.scene;
    tweens.add({
      targets: this.item,
      scale: { from: 3, to: FIND_SCALE },
      duration: POP_MS,
      ease: 'Back.easeOut',
    });
    if (again) return;
    tweens.add({ targets: this.rays, angle: 360, duration: RAY_TURN_MS, repeat: -1 });
    tweens.add({
      targets: this.confetti,
      y: { from: this.confetti.y - CONFETTI_FALL, to: this.confetti.y },
      alpha: { from: 0, to: 1 },
      duration: 900,
      ease: 'Quad.easeOut',
    });
    this.wave(hat, true, time);
  }

  hide(): void {
    this.shown = null;
    this.cheer?.remove(false);
    this.cheer = null;
    for (const part of [this.item, this.rays, this.confetti]) this.scene.tweens.killTweensOf(part);
    this.rays.setAngle(0);
    this.confetti.setAlpha(1);
    for (const part of [
      this.title,
      this.name,
      this.note,
      this.rays,
      this.confetti,
      this.item,
      this.visitor,
    ]) {
      part.setVisible(false);
    }
  }

  layout(middle: number, top: number, panelWidth: number): void {
    if (this.shown === null) return;
    const { note } = this.shown;
    const hasNote = note !== '';
    const lineWidth = panelWidth - 40;
    const y = top + (hasNote ? 152 : 164);
    // Po obrocie telefonu konfetti ma stać na nowym miejscu, a nie spadać na stare.
    this.scene.tweens.killTweensOf(this.confetti);
    this.title.setPosition(middle, top + 32);
    this.rays.setPosition(middle, y);
    this.confetti.setPosition(middle, y).setAlpha(1);
    this.item.setPosition(middle, y);
    this.visitor.setPosition(middle + VISITOR_OFFSET, y + 12);
    this.name
      .setFontSize(fitLineSize(this.name.text, lineWidth, 44))
      .setPosition(middle, top + (hasNote ? 274 : 306));
    this.note
      .setFontSize(fitLineSize(note, lineWidth, 26))
      .setPosition(middle, top + 316);
    this.drawRays();
    this.drawConfetti();
  }

  /** Czekuś macha łapkami w górę i w dół. */
  private wave(hat: VisitorHat, up: boolean, time: Phaser.Time.Clock): void {
    this.cheer = time.delayedCall(CHEER_MS, () => {
      this.visitor.setTexture(dancerTexture(this.scene, hat, up ? 'down' : 'up'));
      this.wave(hat, !up, time);
    });
  }

  private drawRays(): void {
    this.rays.clear();
    this.rays.fillStyle(0xffd166, 0.28);
    const half = (Math.PI / RAY_COUNT) * 0.45;
    for (let index = 0; index < RAY_COUNT; index += 1) {
      const angle = (index / RAY_COUNT) * Math.PI * 2;
      this.rays.fillTriangle(
        0,
        0,
        Math.cos(angle - half) * RAY_LENGTH,
        Math.sin(angle - half) * RAY_LENGTH,
        Math.cos(angle + half) * RAY_LENGTH,
        Math.sin(angle + half) * RAY_LENGTH,
      );
    }
  }

  private drawConfetti(): void {
    this.confetti.clear();
    CONFETTI.forEach(([x, y], index) => {
      const flat = index % 2 === 0;
      this.confetti.fillStyle(CONFETTI_COLORS[index % CONFETTI_COLORS.length]!, 1);
      this.confetti.fillRect(x, y, flat ? 12 : 6, flat ? 6 : 12);
    });
  }
}
