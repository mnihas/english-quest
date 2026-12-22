import Phaser from 'phaser';
import { text } from '../systems/texts';
import { paintShield } from './cardIcons';
import { Hearts } from './hearts';
import { crispText } from './textResolution';
import { MIN_BODY_SIZE, bodySize, bodyStyle } from './textStyles';
const SHIELD_COLOR = 0xaad4ff;
const COMBO_COLOR = '#ffd166';
const SHIELD_TEXT = '#c9c2ff';

/**
 * Górny pasek walki: serca gracza, tarcza z liczbą i „COMBO xN”.
 * Wszystko mieści się w jednej linii, a serca zwężają się na małym ekranie.
 */
export class BattleStatus {
  readonly hearts: Hearts;

  private readonly scene: Phaser.Scene;
  private readonly shieldIcon: Phaser.GameObjects.Graphics;
  private readonly shieldText: Phaser.GameObjects.Text;
  private readonly comboText: Phaser.GameObjects.Text;
  private readonly enemiesLeftText: Phaser.GameObjects.Text;
  private shieldSize = 24;

  constructor(scene: Phaser.Scene, maxHp: number) {
    this.scene = scene;
    this.hearts = new Hearts(scene, maxHp);
    this.shieldIcon = scene.add.graphics();
    this.shieldText = crispText(scene, 0, 0, '0', bodyStyle(24, SHIELD_TEXT))
      .setOrigin(0, 0.5)
      .setPadding(1);
    this.comboText = crispText(scene, 0, 0, text('battle.combo', { n: 0 }), bodyStyle(20, COMBO_COLOR))
      .setOrigin(0, 0.5)
      .setPadding(1);
    this.enemiesLeftText = crispText(
      scene,
      0,
      0,
      text('battle.enemiesLeft', { n: 0 }),
      bodyStyle(22, COMBO_COLOR),
    )
      .setOrigin(0.5, 0.5)
      .setPadding(2);
  }

  /** Układa pasek od lewej krawędzi; `available` to miejsce do przycisków. */
  setRect(left: number, centerY: number, available: number, controlSize: number): void {
    const gap = Math.max(8, Math.round(controlSize * 0.16));
    this.shieldSize = Phaser.Math.Clamp(Math.round(controlSize * 0.46), 18, 30);
    const shieldBlock = this.shieldSize + Math.round(controlSize * 0.55);
    const comboBlock = Math.round(controlSize * 1.45);

    let pixel = Phaser.Math.Clamp(Math.round(controlSize * 0.085), 3, 8);
    while (
      pixel > 2 &&
      this.hearts.widthFor(pixel) + shieldBlock + comboBlock + gap * 2 > available
    ) {
      pixel -= 1;
    }

    const heartsHeight = this.hearts.heightFor(pixel);
    this.hearts.setRect(
      Math.round(left),
      Math.round(centerY - heartsHeight / 2),
      pixel,
    );

    const heartsWidth = this.hearts.widthFor(pixel);
    const shieldX = left + heartsWidth + gap;
    this.shieldIcon.setPosition(shieldX + this.shieldSize / 2, centerY);
    this.shieldIcon.clear();
    paintShield(this.shieldIcon, this.shieldSize, SHIELD_COLOR);

    const shieldFont = bodySize(Phaser.Math.Clamp(Math.round(controlSize * 0.34), 20, 24));
    this.shieldText
      .setFontSize(shieldFont)
      .setPosition(shieldX + this.shieldSize + 4, centerY);

    const comboFont = MIN_BODY_SIZE;
    this.comboText
      .setFontSize(comboFont)
      .setPosition(shieldX + this.shieldSize + 4 + Math.round(controlSize * 0.55), centerY);
  }

  setValues(playerHp: number, shield: number, combo: number): void {
    this.hearts.setValue(playerHp);
    this.shieldText.setText(String(shield));
    this.comboText.setText(text('battle.combo', { n: combo }));
  }

  /** Środek licznika wrogów do pokonania (środek paska górnego). */
  setEnemiesLeftPlace(centerX: number, centerY: number): void {
    this.enemiesLeftText.setPosition(Math.round(centerX), Math.round(centerY));
  }

  /** Liczba wrogów do pokonania; `flash` daje krótkie mignięcie po pokonaniu wroga (W-81). */
  setEnemiesLeft(count: number, flash = false): void {
    this.enemiesLeftText.setText(text('battle.enemiesLeft', { n: count }));
    if (!flash) return;

    this.scene.tweens.killTweensOf(this.enemiesLeftText);
    this.enemiesLeftText.setAlpha(0.15).setScale(1.2);
    this.scene.tweens.add({
      targets: this.enemiesLeftText,
      alpha: 1,
      scale: 1,
      duration: 250,
      ease: 'Quad.easeOut',
    });
  }

  setVisible(visible: boolean): void {
    this.hearts.setVisible(visible);
    this.shieldIcon.setVisible(visible);
    this.shieldText.setVisible(visible);
    this.comboText.setVisible(visible);
    this.enemiesLeftText.setVisible(visible);
  }
}
