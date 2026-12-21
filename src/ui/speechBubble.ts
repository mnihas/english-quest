import Phaser from 'phaser';
import { crispText } from './textResolution';

const FONT = '"Courier New", "Lucida Console", monospace';

/** Kolor tła i ramki dymku — ciepła żółta ramka jak nazwa wroga. */
const BUBBLE_FILL = 0x1c1830;
const BUBBLE_STROKE = 0xffd166;
const BUBBLE_TEXT = '#f2eeff';

/**
 * Dymek z tekstem nad wrogiem — okrzyk po trafieniu.
 *
 * Rysowany z prostokątów (bez plików graficznych), więc jest ostry na każdym
 * ekranie. Dymek rośnie od swojej prawej dolnej krawędzi w lewo, żeby „wychodził”
 * z pyska wroga, a nie zasłaniał jego paska życia.
 */
export class SpeechBubble {
  private readonly scene: Phaser.Scene;
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.box = scene.add.graphics().setVisible(false);
    this.text = crispText(scene, 0, 0, '', {
        fontFamily: FONT,
        fontSize: '18px',
        color: BUBBLE_TEXT,
        align: 'center',
      })
      .setOrigin(0, 1)
      .setPadding(2)
      .setVisible(false);
  }

  /**
   * Pokazuje okrzyk w dymku.
   *
   * `anchorX`, `bottomY` to prawy dolny róg dymku (przy pysku wroga);
   * dymek rozciąga się w lewo. `maxWidth` ogranicza długi tekst.
   */
  show(label: string, anchorX: number, bottomY: number, fontSize: number, maxWidth: number): void {
    const pad = Math.max(4, Math.round(fontSize * 0.45));
    const margin = 10;

    this.text
      .setText(label)
      .setFontSize(fontSize)
      .setWordWrapWidth(Math.max(80, maxWidth))
      .setPadding(2)
      .setVisible(true)
      .setPosition(0, 0);

    const bounds = this.text.getBounds();
    const boxWidth = Math.round(bounds.width + pad * 2);
    const boxHeight = Math.round(bounds.height + pad * 2);

    const maxLeft = Math.max(margin, this.scene.scale.width - margin - boxWidth);
    const left = Math.round(Phaser.Math.Clamp(anchorX - boxWidth, margin, maxLeft));
    // Dłuższa kwestia rośnie w górę — nie może wyjść poza górną krawędź ekranu.
    const top = Math.round(Math.max(margin, bottomY - boxHeight));
    const shift = top + boxHeight - bottomY;

    this.text.setPosition(Math.round(left + pad), Math.round(bottomY - pad + shift));

    this.box.clear();
    this.box.fillStyle(BUBBLE_FILL, 0.95);
    this.box.fillRect(left, top, boxWidth, boxHeight);
    this.box.lineStyle(Math.max(2, Math.round(fontSize * 0.15)), BUBBLE_STROKE, 1);
    this.box.strokeRect(left, top, boxWidth, boxHeight);
    this.box.setVisible(true);
  }

  hide(): void {
    this.box.setVisible(false);
    this.text.setVisible(false);
  }
}
