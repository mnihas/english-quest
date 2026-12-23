import Phaser from 'phaser';
import { crispText } from './textResolution';
import { bodySize, bodyStyle } from './textStyles';

export interface FloatingTextConfig {
  x: number;
  y: number;
  label: string;
  color: string;
  fontSize: number;
  /** Dodatkowe przesunięcie w bok, gdy kilka napisów leci naraz. */
  offsetX?: number;
  /** Opóźnienie startu w ms. */
  delayMs?: number;
  /** Skala startowa napisu (np. 1.3); napis zmniejsza się do 1. */
  scaleFrom?: number;
}

/**
 * Wylatujący napis przy celu: „-2” nad wrogiem, „+1 tarcza” przy bohaterze.
 * Unosi się i znika, nie blokuje gry.
 */
export function spawnFloatingText(
  scene: Phaser.Scene,
  config: FloatingTextConfig,
): void {
  const size = bodySize(config.fontSize);
  const label = crispText(scene, config.x + (config.offsetX ?? 0), config.y, config.label, bodyStyle(size, config.color, {
      align: 'center',
    }))
    .setOrigin(0.5)
    .setStroke('#14121f', 6)
    .setPadding(4)
    .setDepth(1500);

  const delay = config.delayMs ?? 0;
  if (delay > 0) label.setAlpha(0);

  if (config.scaleFrom !== undefined) {
    label.setScale(config.scaleFrom);
    scene.tweens.add({
      targets: label,
      scale: 1,
      delay,
      duration: 220,
      ease: 'Quad.easeOut',
    });
  }

  scene.tweens.add({
    targets: label,
    y: label.y - Math.max(26, Math.round(config.fontSize * 2.2)),
    alpha: { from: 1, to: 0 },
    delay,
    duration: 950,
    ease: 'Quad.easeOut',
    onComplete: () => label.destroy(),
  });
}
