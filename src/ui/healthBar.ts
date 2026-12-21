import Phaser from 'phaser';
import { crispText } from './textResolution';

const FONT = '"Courier New", "Lucida Console", monospace';

const TRACK_COLOR = 0x2b2542;
const OUTLINE_COLOR = 0x6f63a8;
const SHADOW_COLOR = 0x0a0913;

/**
 * Pasek życia nad wrogiem (w zadaniu 1.3 dostanie obrażenia).
 * Kolor wypełnienia zmienia się razem ze stanem: zielony → żółty → czerwony.
 */
export class HealthBar {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;

  private width = 160;
  private height = 20;
  private current = 1;
  private max = 1;

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
    this.label = crispText(scene, 0, 0, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
  }

  /** Pozycja lewego górnego rogu paska i jego rozmiar. */
  setRect(x: number, y: number, width: number, height: number): void {
    this.width = Math.max(40, Math.round(width));
    this.height = Math.max(12, Math.round(height));

    this.graphics.setPosition(Math.round(x), Math.round(y));
    this.label
      .setFontSize(Math.max(10, Math.round(this.height * 0.62)))
      .setPosition(Math.round(x + this.width / 2), Math.round(y + this.height / 2));

    this.redraw();
  }

  setValue(current: number, max: number): void {
    this.max = Math.max(1, Math.round(max));
    this.current = Phaser.Math.Clamp(Math.round(current), 0, this.max);
    this.redraw();
  }

  /** Pokazuje albo ukrywa pasek razem z liczbą (np. na ekranie nagrody). */
  setVisible(visible: boolean): void {
    this.graphics.setVisible(visible);
    this.label.setVisible(visible);
  }

  private redraw(): void {
    const width = this.width;
    const height = this.height;
    const inset = 2;
    const trackWidth = width - inset * 2;
    const trackHeight = height - inset * 2;
    const ratio = this.current / this.max;

    this.graphics.clear();

    // Tło i ramka.
    this.graphics.fillStyle(SHADOW_COLOR, 1);
    this.graphics.fillRect(0, 0, width, height);
    this.graphics.fillStyle(TRACK_COLOR, 1);
    this.graphics.fillRect(inset, inset, trackWidth, trackHeight);

    if (ratio > 0) {
      const fillWidth = Math.max(2, Math.round(trackWidth * ratio));
      const fillColor = ratio > 0.5 ? 0x63d98b : ratio > 0.25 ? 0xf0b64a : 0xe0576a;
      this.graphics.fillStyle(fillColor, 1);
      this.graphics.fillRect(inset, inset, fillWidth, trackHeight);
      this.graphics.fillStyle(0xffffff, 0.22);
      this.graphics.fillRect(inset, inset, fillWidth, Math.max(2, Math.round(trackHeight * 0.3)));
    }

    this.graphics.lineStyle(2, OUTLINE_COLOR, 1);
    this.graphics.strokeRect(1, 1, width - 2, height - 2);

    this.label.setText(`${String(this.current)} / ${String(this.max)}`);
  }
}
