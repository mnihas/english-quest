import Phaser from 'phaser';
import { crispText } from './textResolution';

const FONT = '"Courier New", "Lucida Console", monospace';
const BUBBLE_FILL = 0x1c1830;
const BUBBLE_STROKE = 0xffd166;
const BUBBLE_TEXT = '#f2eeff';

/**
 * Dymek podpowiedzi z cienką strzałką.
 *
 * Używany do pierwszych podpowiedzi w walce i do długiego przytrzymania karty.
 * Dymek stoi nad celem, a strzałka wskazuje dokładnie miejsce na ekranie
 * (np. miecz w rogu karty), więc działa też przy obróconym ekranie.
 */
export class HintBubble {
  private readonly scene: Phaser.Scene;
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.box = scene.add.graphics().setDepth(1000).setVisible(false);
    this.text = crispText(scene, 0, 0, '', {
        fontFamily: FONT,
        fontSize: '16px',
        color: BUBBLE_TEXT,
        align: 'center',
        lineSpacing: 2,
      })
      .setOrigin(0, 0)
      .setPadding(2)
      .setDepth(1001)
      .setVisible(false);
  }

  /**
   * Pokazuje dymek nad celem.
   *
   * @param targetX    punkt, który wskazuje strzałka
   * @param targetY    punkt, który wskazuje strzałka
   * @param bubbleBottom dolna krawędź dymku (zwykle góra karty minus odstęp)
   */
  show(
    label: string,
    targetX: number,
    targetY: number,
    bubbleBottom: number,
    fontSize: number,
    maxWidth: number,
  ): void {
    const margin = 10;
    const pad = Math.max(4, Math.round(fontSize * 0.45));

    this.text
      .setText(label)
      .setFontSize(fontSize)
      .setWordWrapWidth(Math.max(80, maxWidth))
      .setPadding(2)
      .setVisible(true);

    const bounds = this.text.getBounds();
    const boxWidth = Math.round(bounds.width + pad * 2);
    const boxHeight = Math.round(bounds.height + pad * 2);

    const maxLeft = Math.max(margin, this.scene.scale.width - margin - boxWidth);
    const left = Math.round(
      Phaser.Math.Clamp(targetX - boxWidth / 2, margin, maxLeft),
    );
    const top = Math.round(
      Math.max(margin, Math.min(bubbleBottom - boxHeight, this.scene.scale.height - margin - boxHeight)),
    );
    const bottom = top + boxHeight;

    this.text.setPosition(Math.round(left + pad), Math.round(top + pad));

    this.box.clear();
    this.box.fillStyle(BUBBLE_FILL, 0.97);
    this.box.fillRoundedRect(left, top, boxWidth, boxHeight, 8);
    this.box.lineStyle(Math.max(2, Math.round(fontSize * 0.14)), BUBBLE_STROKE, 1);
    this.box.strokeRoundedRect(left, top, boxWidth, boxHeight, 8);
    this.drawArrow(left, bottom, boxWidth, targetX, targetY);
    this.box.setVisible(true);
  }

  hide(): void {
    this.box.setVisible(false);
    this.text.setVisible(false);
    this.box.clear();
  }

  /** Cienka strzałka od dolnej krawędzi dymku do celu. */
  private drawArrow(
    left: number,
    bottom: number,
    boxWidth: number,
    targetX: number,
    targetY: number,
  ): void {
    const startX = Phaser.Math.Clamp(targetX, left + 14, left + boxWidth - 14);
    const startY = bottom;
    const endY = targetY - 4;
    if (endY <= startY + 4) return;

    const angle = Math.atan2(endY - startY, targetX - startX);
    const head = Math.max(7, Math.round((targetY - startY) * 0.16));
    const baseX = targetX - Math.cos(angle) * head;
    const baseY = endY - Math.sin(angle) * head;
    const perp = angle + Math.PI / 2;
    const wing = Math.max(5, Math.round(head * 0.7));

    this.box.lineStyle(3, BUBBLE_STROKE, 1);
    this.box.beginPath();
    this.box.moveTo(startX, startY);
    this.box.lineTo(baseX, baseY);
    this.box.strokePath();

    this.box.fillStyle(BUBBLE_STROKE, 1);
    this.box.fillTriangle(
      targetX,
      endY,
      baseX + Math.cos(perp) * wing,
      baseY + Math.sin(perp) * wing,
      baseX - Math.cos(perp) * wing,
      baseY - Math.sin(perp) * wing,
    );
  }
}
