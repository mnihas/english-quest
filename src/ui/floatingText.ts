import Phaser from 'phaser';
import { crispText } from './textResolution';

const FONT = '"Courier New", "Lucida Console", monospace';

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
}

/**
 * Wylatujący napis przy celu: „-2” nad wrogiem, „+1 tarcza” przy bohaterze.
 * Unosi się i znika, nie blokuje gry.
 */
export function spawnFloatingText(
  scene: Phaser.Scene,
  config: FloatingTextConfig,
): void {
  const label = crispText(scene, config.x + (config.offsetX ?? 0), config.y, config.label, {
      fontFamily: FONT,
      fontSize: `${String(config.fontSize)}px`,
      color: config.color,
      fontStyle: 'bold',
      align: 'center',
    })
    .setOrigin(0.5)
    .setPadding(2)
    .setDepth(1500);

  const delay = config.delayMs ?? 0;
  if (delay > 0) label.setAlpha(0);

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
