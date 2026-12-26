import type Phaser from 'phaser';
import type { Rect } from '../systems/layout';
import { fallingStoneX } from '../systems/mineLayout';
import type { Rng } from '../systems/rng';
import { COLLAPSE_FALL_MS } from '../systems/timing';

const STONE_COLORS = [0x7b8496, 0x5c6475, 0x969fb0, 0x4a5263];
const STONE_COUNT = 18;

/** Rysy na stropie, jedna za każdą pomyłkę. */
export function drawCracks(g: Phaser.GameObjects.Graphics, marks: readonly Rect[]): void {
  g.clear();
  for (const { x, y, width: w, height: h } of marks) {
    g.lineStyle(4, 0xffb3c0, 0.95);
    g.beginPath();
    g.moveTo(x + w * 0.5, y);
    g.lineTo(x + w * 0.62, y + h * 0.25);
    g.lineTo(x + w * 0.42, y + h * 0.5);
    g.lineTo(x + w * 0.58, y + h * 0.78);
    g.lineTo(x + w * 0.5, y + h);
    g.moveTo(x + w * 0.42, y + h * 0.5);
    g.lineTo(x + w * 0.2, y + h * 0.62);
    g.moveTo(x + w * 0.58, y + h * 0.78);
    g.lineTo(x + w * 0.82, y + h * 0.88);
    g.strokePath();
  }
}

/** Zawalenie stropu: przez ok. 1 s spadają kamienie. */
export class FallingStones {
  private stones: Phaser.GameObjects.Rectangle[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  drop(rng: Rng, onDone: () => void): void {
    const { scene } = this;
    scene.cameras.main.shake(260, 0.008);
    const { width, height } = scene.scale;
    for (let index = 0; index < STONE_COUNT; index += 1) {
      const size = rng.int(10, 22);
      const color = STONE_COLORS[index % STONE_COLORS.length]!;
      const stone = scene.add
        .rectangle(fallingStoneX(rng, width), rng.int(-20, 40), size, size, color)
        .setDepth(1400)
        .setAngle(rng.int(0, 360));
      this.stones.push(stone);
      scene.tweens.add({
        targets: stone,
        y: height + 40,
        angle: stone.angle + rng.int(120, 420),
        duration: rng.int(650, 900),
        delay: rng.int(0, 140),
        ease: 'Quad.easeIn',
        onComplete: () => {
          stone.setVisible(false);
        },
      });
    }
    scene.time.delayedCall(COLLAPSE_FALL_MS, () => {
      this.clear();
      onDone();
    });
  }

  clear(): void {
    for (const stone of this.stones) stone.destroy();
    this.stones = [];
  }
}
