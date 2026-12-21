import Phaser from 'phaser';

/**
 * Ikonki na kartach rysowane kodem (bez plików graficznych).
 * Każda funkcja rysuje ikonę w środku (0, 0) i mieści się w kwadracie `size`.
 */

export type CardIconPainter = (
  graphics: Phaser.GameObjects.Graphics,
  size: number,
  color: number,
) => void;

/** Młotek Kowali. */
export const paintHammer: CardIconPainter = (graphics, size, color) => {
  const s = size;
  graphics.lineStyle(Math.max(2, s * 0.16), color, 1);
  graphics.beginPath();
  graphics.moveTo(-s * 0.3, s * 0.32);
  graphics.lineTo(s * 0.12, -s * 0.1);
  graphics.strokePath();

  graphics.fillStyle(color, 1);
  graphics.fillTriangle(
    -s * 0.06,
    -s * 0.36,
    s * 0.38,
    -s * 0.2,
    s * 0.28,
    s * 0.04,
  );
  graphics.fillTriangle(
    -s * 0.06,
    -s * 0.36,
    s * 0.28,
    s * 0.04,
    -s * 0.14,
    -s * 0.16,
  );
};

/** Złota moneta Kupców. */
export const paintCoin: CardIconPainter = (graphics, size, color) => {
  const s = size;
  graphics.fillStyle(color, 1);
  graphics.fillCircle(0, 0, s * 0.42);
  graphics.fillStyle(0x000000, 0.18);
  graphics.fillCircle(0, 0, s * 0.3);
  graphics.fillStyle(color, 1);
  graphics.fillRect(-s * 0.05, -s * 0.2, s * 0.1, s * 0.4);
  graphics.fillRect(-s * 0.2, -s * 0.05, s * 0.4, s * 0.1);
};

/** Tarcza Strażników. */
export const paintShield: CardIconPainter = (graphics, size, color) => {
  const s = size;
  graphics.fillStyle(color, 1);
  graphics.beginPath();
  graphics.moveTo(-s * 0.36, -s * 0.38);
  graphics.lineTo(s * 0.36, -s * 0.38);
  graphics.lineTo(s * 0.3, s * 0.12);
  graphics.lineTo(0, s * 0.42);
  graphics.lineTo(-s * 0.3, s * 0.12);
  graphics.closePath();
  graphics.fillPath();

  graphics.fillStyle(0x000000, 0.2);
  graphics.beginPath();
  graphics.moveTo(-s * 0.18, -s * 0.22);
  graphics.lineTo(s * 0.18, -s * 0.22);
  graphics.lineTo(s * 0.14, s * 0.06);
  graphics.lineTo(0, s * 0.24);
  graphics.lineTo(-s * 0.14, s * 0.06);
  graphics.closePath();
  graphics.fillPath();
};

/** Miecz — obrażenia karty. */
export const paintSword: CardIconPainter = (graphics, size, color) => {
  const s = size;
  graphics.fillStyle(color, 1);
  graphics.fillTriangle(0, -s * 0.46, -s * 0.09, -s * 0.2, s * 0.09, -s * 0.2);
  graphics.fillRect(-s * 0.07, -s * 0.2, s * 0.14, s * 0.46);
  graphics.fillRect(-s * 0.28, s * 0.18, s * 0.56, s * 0.1);
  graphics.fillRect(-s * 0.05, s * 0.28, s * 0.1, s * 0.16);
  graphics.fillCircle(0, s * 0.46, s * 0.07);
};

/** Karta — dobieranie. */
export const paintCard: CardIconPainter = (graphics, size, color) => {
  const s = size;
  graphics.lineStyle(Math.max(2, s * 0.08), color, 1);
  graphics.strokeRoundedRect(-s * 0.3, -s * 0.34, s * 0.42, s * 0.58, s * 0.08);
  graphics.fillStyle(color, 1);
  graphics.fillRoundedRect(-s * 0.1, -s * 0.24, s * 0.42, s * 0.58, s * 0.08);
  graphics.fillStyle(0x000000, 0.2);
  graphics.fillRect(-s * 0.02, -s * 0.1, s * 0.24, s * 0.06);
  graphics.fillRect(-s * 0.02, s * 0.02, s * 0.18, s * 0.06);
};

/** Serce — ozdrowienie. */
export const paintHeart: CardIconPainter = (graphics, size, color) => {
  const s = size;
  graphics.fillStyle(color, 1);
  graphics.fillCircle(-s * 0.16, -s * 0.08, s * 0.2);
  graphics.fillCircle(s * 0.16, -s * 0.08, s * 0.2);
  graphics.fillTriangle(-s * 0.34, -s * 0.02, s * 0.34, -s * 0.02, 0, s * 0.4);
};

/** Czaszka — mocny atak wroga. */
export const paintSkull: CardIconPainter = (graphics, size, color) => {
  const s = size;
  graphics.fillStyle(color, 1);
  graphics.fillCircle(0, -s * 0.1, s * 0.34);
  graphics.fillRect(-s * 0.2, -s * 0.14, s * 0.4, s * 0.3);
  graphics.fillStyle(0x000000, 0.85);
  graphics.fillCircle(-s * 0.14, -s * 0.1, s * 0.1);
  graphics.fillCircle(s * 0.14, -s * 0.1, s * 0.1);
};
