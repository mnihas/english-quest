import Phaser from 'phaser';

/**
 * Ikonki do przycisków rysowane kodem (bez plików graficznych).
 * Współrzędne liczone są od środka przycisku: (0, 0) to jego środek.
 */

const ICON_COLOR = 0xf7f3ff;

/** Korpus i „trąbka” głośnika — wspólne dla obu ikon dźwięku. */
function paintSpeakerBody(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
): { centerX: number; size: number } {
  const size = Math.min(width, height);
  const centerX = -size * 0.16;

  graphics.fillStyle(ICON_COLOR, 1);
  graphics.fillRect(centerX - size * 0.34, -size * 0.15, size * 0.2, size * 0.3);
  graphics.fillTriangle(
    centerX - size * 0.16,
    -size * 0.15,
    centerX - size * 0.16,
    size * 0.15,
    centerX + size * 0.1,
    0,
  );

  return { centerX, size };
}

/** Głośnik z falami — wymowa słówka i ikona „dźwięk włączony”. */
export function paintSpeakerIcon(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
): void {
  const { centerX, size } = paintSpeakerBody(graphics, width, height);

  // Dwie fale dźwięku.
  graphics.lineStyle(Math.max(2, Math.round(size * 0.06)), ICON_COLOR, 1);
  for (const radius of [size * 0.2, size * 0.33]) {
    graphics.beginPath();
    graphics.arc(centerX + size * 0.08, 0, radius, -0.9, 0.9, false);
    graphics.strokePath();
  }
}

/** Głośnik przekreślony — dźwięk wyciszony. */
export function paintMutedIcon(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
): void {
  const { centerX, size } = paintSpeakerBody(graphics, width, height);

  const crossX = centerX + size * 0.26;
  const arm = size * 0.16;

  graphics.lineStyle(Math.max(2, Math.round(size * 0.07)), ICON_COLOR, 1);
  graphics.beginPath();
  graphics.moveTo(crossX - arm, -arm);
  graphics.lineTo(crossX + arm, arm);
  graphics.moveTo(crossX + arm, -arm);
  graphics.lineTo(crossX - arm, arm);
  graphics.strokePath();
}
