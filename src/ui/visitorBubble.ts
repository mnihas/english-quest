import type Phaser from 'phaser';
import { crispText } from './textResolution';
import { bodyStyle } from './textStyles';

const DEPTH = 1000;
const PAD = 12;
/** Dłuższe zdanie zawija się w dymku. */
const TEXT_WIDTH = 280;
const FILL = 0xfff6e4;
const LINE = 0x3f2631;

/** Zdanie do dymka. */
export function speechRow(scene: Phaser.Scene, content: string): Phaser.GameObjects.Text {
  return crispText(scene, 0, 0, content, bodyStyle(26, '#3f2631'));
}

/** Dymek Czekusia z gotowych wierszy; punkt (0, 0) to środek jego dolnej krawędzi. */
export function speechBubble(
  scene: Phaser.Scene,
  rows: readonly Phaser.GameObjects.Text[],
  textWidth = TEXT_WIDTH,
): Phaser.GameObjects.Container {
  for (const row of rows) row.setAlign('center').setWordWrapWidth(textWidth);
  const width = Math.ceil(Math.max(...rows.map((row) => row.width))) + PAD * 2;
  const height = Math.ceil(rows.reduce((sum, row) => sum + row.height, 0)) + PAD;
  const box = scene.add.graphics();
  box.fillStyle(LINE).fillRect(-width / 2 - 3, -height - 3, width + 6, height + 6);
  box.fillStyle(FILL).fillRect(-width / 2, -height, width, height);
  let y = -height + PAD / 2;
  for (const row of rows) {
    row.setOrigin(0.5, 0).setPosition(0, Math.round(y));
    y += row.height;
  }
  return scene.add.container(0, 0, [box, ...rows]).setSize(width, height).setDepth(DEPTH);
}
