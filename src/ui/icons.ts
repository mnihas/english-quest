import Phaser from 'phaser';

/**
 * Ikonki do przycisków rysowane kodem (bez plików graficznych).
 * Współrzędne liczone są od środka przycisku: (0, 0) to jego środek.
 */

/** Głośnik z falami — wymowa słówka. */
export function paintSpeakerIcon(
  graphics: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
): void {
  const size = Math.min(width, height);
  const color = 0xf7f3ff;
  const centerX = -size * 0.16;

  // Korpus i „trąbka” głośnika.
  graphics.fillStyle(color, 1);
  graphics.fillRect(centerX - size * 0.34, -size * 0.15, size * 0.2, size * 0.3);
  graphics.fillTriangle(
    centerX - size * 0.16,
    -size * 0.15,
    centerX - size * 0.16,
    size * 0.15,
    centerX + size * 0.1,
    0,
  );

  // Dwie fale dźwięku.
  graphics.lineStyle(Math.max(2, Math.round(size * 0.06)), color, 1);
  for (const radius of [size * 0.2, size * 0.33]) {
    graphics.beginPath();
    graphics.arc(centerX + size * 0.08, 0, radius, -0.9, 0.9, false);
    graphics.strokePath();
  }
}
