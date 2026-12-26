import type Phaser from 'phaser';
import type { Rect } from '../systems/layout';
import { lampLook, type MineLamp } from '../systems/mineLamp';

/** Pasek lampy; bez limitu czasu (null) znika. */
export function drawLampBar(
  g: Phaser.GameObjects.Graphics,
  place: Rect,
  lamp: MineLamp | null,
  nowMs: number,
): void {
  g.clear();
  if (lamp === null) {
    g.setVisible(false);
    return;
  }
  const { x, y, width, height } = place;
  const { ratio, warning, hidden } = lampLook(lamp, nowMs);
  g.setVisible(!hidden);
  g.fillStyle(0x1b1730, 1);
  g.fillRoundedRect(x, y, width, height, 5);
  g.fillStyle(warning ? 0xffb3c0 : 0xffd166, 1);
  const innerWidth = Math.max(0, (width - 4) * ratio);
  if (innerWidth > 0) {
    g.fillRoundedRect(x + 2, y + 2, innerWidth, Math.max(2, height - 4), 4);
  }
  g.lineStyle(2, 0x8b7fd0, 0.8);
  g.strokeRoundedRect(x, y, width, height, 5);
}
