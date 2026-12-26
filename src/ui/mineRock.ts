import Phaser from 'phaser';
import { ART_SCALE } from '../systems/pixelBuffer';
import { placeTopLeftHitArea } from './hitArea';
import { rockTexture } from './mineBackdrop';
import { crispText } from './textResolution';
import { TEXT_COLORS, bodyStyle, fitBodySize } from './textStyles';

const ROCK_ACTIVE_BORDER = 0xffd166;
const ROCK_SOLVED_BORDER = 0x8ef0b0;

/** Jedna skała na ekranie kopalni: bryła z kruszcem i ciemna tabliczka z napisem (W-105). */
export class RockView {
  readonly root: Phaser.GameObjects.Container;

  private readonly stone: Phaser.GameObjects.Image;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private width = 150;
  private height = 110;
  private enabled = true;
  private available = true;
  private pressed = false;
  private level = 1;
  private golden = false;
  private solved = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly variant: number,
    private readonly onClick: () => void,
  ) {
    this.stone = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setScale(ART_SCALE);
    this.panel = scene.add.graphics();
    this.label = crispText(scene, 0, 0, '', bodyStyle(26, TEXT_COLORS.body, {
        align: 'center',
      }))
      .setOrigin(0.5, 0.5)
      .setPadding(2);
    this.root = scene.add.container(0, 0, [this.stone, this.panel, this.label]);
    placeTopLeftHitArea(this.root, this.width, this.height);
    this.root.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (!this.enabled || !this.available) return;
      this.pressed = true;
      this.draw();
    });
    this.root.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.draw();
      if (!this.enabled || !this.available) return;
      this.onClick();
    });
    this.root.on(Phaser.Input.Events.POINTER_OUT, () => {
      if (!this.pressed) return;
      this.pressed = false;
      this.draw();
    });
  }

  setDepth(depth: number): void {
    this.root.setDepth(depth);
  }

  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.root.setPosition(Math.round(x), Math.round(y));
    this.refreshStone();
    placeTopLeftHitArea(this.root, this.width, this.height);
    const labelWidth = Math.max(60, this.width - 28);
    this.label
      .setFontSize(fitBodySize(this.label.text, labelWidth, 26))
      .setWordWrapWidth(labelWidth)
      .setPosition(this.width / 2, this.height / 2);
    this.draw();
  }

  /** Wygląd zależy od poziomu, a nie od tego, czy odpowiedź jest dobra. */
  setLook(level: number, golden: boolean): void {
    this.level = level;
    this.golden = golden;
    this.refreshStone();
  }

  /** Dobra odpowiedź: bryła znika, a słowo zostaje w zielonej ramce na czas wymowy (W-120). */
  markSolved(): void {
    this.solved = true;
    this.scene.tweens.killTweensOf(this.stone);
    this.stone.setAlpha(0);
    this.root.setAlpha(1);
    this.draw();
  }

  /** Pozostałe skały przygasają, żeby było widać dobrą odpowiedź. */
  dim(): void {
    this.root.setAlpha(0.4);
  }

  /** Nowa skała wyłania się z ciemności (przezroczystość, bez zmiany miejsca). */
  appear(delay: number): void {
    this.solved = false;
    this.draw();
    this.scene.tweens.killTweensOf(this.stone);
    this.stone.setAlpha(0);
    this.scene.tweens.add({ targets: this.stone, alpha: 1, duration: 180, delay });
  }

  private refreshStone(): void {
    this.stone.setTexture(
      rockTexture(this.scene, this.width, this.height, this.level, this.golden, this.variant),
    );
  }

  setLabel(label: string, available: boolean): void {
    this.available = available;
    const labelWidth = Math.max(60, this.width - 28);
    this.label
      .setText(label)
      .setFontSize(fitBodySize(label, labelWidth, 26))
      .setWordWrapWidth(labelWidth)
      .setPosition(this.width / 2, this.height / 2)
      .setAlpha(available ? 1 : 0.35);
    this.draw();
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.pressed = false;
    this.root.setAlpha(enabled ? 1 : 0.9);
    this.draw();
  }

  setVisible(visible: boolean): void {
    this.root.setVisible(visible);
    if (this.root.input !== null) this.root.input.enabled = visible;
  }

  private draw(): void {
    const w = this.width;
    const h = this.height;
    const plateWidth = Math.min(w - 20, Math.max(84, Math.round(this.label.width) + 28));
    const plateHeight = Math.min(h - 20, Math.max(46, Math.round(this.label.height) + 14));
    const x = Math.round((w - plateWidth) / 2);
    const y = Math.round((h - plateHeight) / 2);
    this.panel.clear();
    if (this.label.text === '') return;
    this.panel.fillStyle(0x14121f, 0.9);
    this.panel.fillRoundedRect(x, y, plateWidth, plateHeight, 8);
    const border = this.pressed ? ROCK_ACTIVE_BORDER : 0x1a1220;
    this.panel.lineStyle(3, this.solved ? ROCK_SOLVED_BORDER : border, 1);
    this.panel.strokeRoundedRect(x, y, plateWidth, plateHeight, 8);
  }
}
