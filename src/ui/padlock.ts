import type Phaser from 'phaser';

const INK = 0x3f2631;
const STEEL = 0xc3cbdc;
const GOLD = 0xffd166;
const GOLD_DARK = 0xb07a1e;

/** Kłódka na zamkniętej grze (W-184): kabłąk i korpus osobno, żeby mogła pęknąć. */
export class Padlock {
  readonly root: Phaser.GameObjects.Container;
  private readonly shackle: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.shackle = scene.add.graphics();
    this.shackle.fillStyle(INK, 1).fillRect(-20, -40, 40, 8);
    this.shackle.fillRect(-24, -36, 14, 36).fillRect(10, -36, 14, 36);
    this.shackle.fillStyle(STEEL, 1).fillRect(-18, -36, 36, 6);
    this.shackle.fillRect(-20, -32, 6, 32).fillRect(14, -32, 6, 32);
    const body = scene.add.graphics();
    body.fillStyle(INK, 1).fillRect(-32, -4, 64, 48);
    body.fillStyle(GOLD_DARK, 1).fillRect(-28, 0, 56, 40);
    body.fillStyle(GOLD, 1).fillRect(-28, 0, 56, 32);
    body.fillStyle(INK, 1).fillRect(-6, 8, 12, 12).fillRect(-3, 18, 6, 12);
    this.root = scene.add.container(0, 0, [this.shackle, body]);
  }

  /** Pokazana kłódka jest zawsze cała, także po wcześniejszym pęknięciu (inny zestaw). */
  setVisible(visible: boolean): void {
    this.scene.tweens.killTweensOf([this.root, this.shackle]);
    this.root.setVisible(visible).setAlpha(1).setScale(1).setAngle(0);
    this.shackle.setPosition(0, 0).setAngle(0);
  }

  setPosition(x: number, y: number): void {
    this.root.setPosition(x, y);
  }

  /** Kłódka drży, otwiera się i znika; `onOpen` w chwili otwarcia. */
  breakOpen(onOpen: () => void): void {
    const { tweens } = this.scene;
    this.root.setVisible(true);
    tweens.add({
      targets: this.root,
      angle: { from: -7, to: 7 },
      duration: 70,
      delay: 500,
      yoyo: true,
      repeat: 4,
      onComplete: () => {
        this.root.setAngle(0);
        onOpen();
        tweens.add({ targets: this.shackle, y: -16, angle: 24, duration: 180, ease: 'Back.easeOut' });
        tweens.add({
          targets: this.root,
          alpha: 0,
          scale: 1.4,
          delay: 450,
          duration: 350,
          onComplete: () => this.root.setVisible(false),
        });
      },
    });
  }
}
